import test from "node:test";
import assert from "node:assert/strict";
import {
  BATCH_VIEWPORTS,
  NON_VISUAL_AUDIT_TAGS,
  auditFocusOrderDescriptor,
  analyzeCssRuleFocusEffect,
  auditFocusVisibleElement,
  auditHeadingHierarchy,
  extractHeadingEntry,
  auditImageClsDescriptor,
  evaluateMediaQueryForWidth,
  isOverflowContainedByAncestor,
  pruneCascadeOverflowFindings,
  mergeBatchAuditFindings,
} from "./audit-engine.js";
import { overflowWidth, applyAuditFixLive, auditElement, effectiveBackgroundColor, groupAuditFindings } from "./color-a11y.js";

test("auditFocusOrderDescriptor flags positive tabindex on native and custom elements", () => {
  const nativeHit = auditFocusOrderDescriptor({
    tag: "button",
    hasTabIndex: true,
    tabIndexAttr: "5",
  });
  assert.equal(nativeHit.check, "focusOrder");
  assert.equal(nativeHit.status, "fail");
  assert.equal(nativeHit.fix.removeAttr, "tabindex");

  const customHit = auditFocusOrderDescriptor({
    tag: "div",
    hasTabIndex: true,
    tabIndexAttr: "2",
  });
  assert.equal(customHit.check, "focusOrder");
  assert.equal(customHit.fix.attr.name, "tabindex");
  assert.equal(customHit.fix.attr.value, "0");

  assert.equal(auditFocusOrderDescriptor({ tag: "button", hasTabIndex: true, tabIndexAttr: "0" }), null);
  assert.equal(auditFocusOrderDescriptor({ tag: "div", hasTabIndex: true, tabIndexAttr: "-1" }), null);
});

test("analyzeCssRuleFocusEffect distinguishes suppressed outlines from visible :focus-visible rules", () => {
  const suppressed = analyzeCssRuleFocusEffect(".btn:focus, .btn:focus-visible", {
    outline: "none",
  });
  assert.deepEqual(suppressed.suppressedFocus, [".btn", ".btn"]);
  assert.deepEqual(suppressed.visibleFocus, []);

  const visibleRing = analyzeCssRuleFocusEffect(".btn:focus-visible", {
    outline: "none",
    "box-shadow": "0 0 0 2px #2563eb",
  });
  assert.deepEqual(visibleRing.visibleFocus, [".btn"]);
  assert.deepEqual(visibleRing.suppressedFocus, []);

  const baseReset = analyzeCssRuleFocusEffect(".flat-btn", {
    outline: "0",
  });
  assert.deepEqual(baseReset.suppressedBase, [".flat-btn"]);
});

test("auditFocusVisibleElement flags outline:none buttons lacking a visible :focus-visible rule", () => {
  const mkBtn = (matchesSet, inlineOutline = "") => ({
    nodeType: 1,
    tagName: "BUTTON",
    style: { outline: inlineOutline, outlineStyle: "" },
    hasAttribute: () => false,
    getAttribute: () => null,
    matches: (sel) => matchesSet.has(sel),
  });

  const index = {
    visibleFocusSelectors: [".good-btn"],
    suppressedFocusSelectors: [".bad-btn"],
    suppressedBaseSelectors: [],
  };

  const bad = auditFocusVisibleElement(mkBtn(new Set([".bad-btn"])), index, { outlineStyle: "none" });
  assert.equal(bad.check, "focusVisible");
  assert.equal(bad.status, "fail");
  assert.equal(bad.fix.css.outline, "2px solid #2563eb");

  const good = auditFocusVisibleElement(mkBtn(new Set([".bad-btn", ".good-btn"])), index, { outlineStyle: "none" });
  assert.equal(good, null);

  const inlineBad = auditFocusVisibleElement(mkBtn(new Set(), "none"), index, { outlineStyle: "none" });
  assert.equal(inlineBad.check, "focusVisible");
});

test("auditHeadingHierarchy catches skipped heading levels (h1 -> h4, h3 -> h5) and duplicate h1", () => {
  const findings = auditHeadingHierarchy([
    { tag: "h1", level: 1, selector: "h1#title", label: "h1#title" },
    { tag: "h4", level: 4, selector: "h4#deep", label: "h4#deep" },
    { tag: "h1", level: 1, selector: "h1#dup", label: "h1#dup" },
  ]);

  assert.equal(findings.length, 2);
  assert.equal(findings[0].check, "headingOrder");
  assert.equal(findings[0].status, "fail");
  assert.equal(findings[0].value, "h1 → h4");
  assert.deepEqual(findings[0].skippedLevels, ["h2", "h3"]);
  assert.equal(findings[0].fix.attrs["aria-level"], "2");

  assert.equal(findings[1].status, "warn");
  assert.equal(findings[1].value, "Duplicate h1");
});

test("auditImageClsDescriptor flags images lacking width/height attrs and aspect-ratio", () => {
  const hit = auditImageClsDescriptor({
    hasWidthAttr: false,
    hasHeightAttr: false,
    cssAspectRatio: "auto",
    naturalWidth: 400,
    naturalHeight: 120,
    renderedWidth: 320,
    renderedHeight: 96,
  });
  assert.equal(hit.check, "imageCls");
  assert.equal(hit.status, "fail");
  assert.deepEqual(hit.fix.attrs, { width: "400", height: "120" });

  // Passes when explicit width & height attributes exist
  assert.equal(
    auditImageClsDescriptor({
      hasWidthAttr: true,
      hasHeightAttr: true,
      widthAttr: "400",
      heightAttr: "120",
      cssAspectRatio: "auto",
      naturalWidth: 400,
      naturalHeight: 120,
      renderedWidth: 320,
      renderedHeight: 96,
    }),
    null
  );

  // Passes when CSS aspect-ratio is explicitly declared
  assert.equal(
    auditImageClsDescriptor({
      hasWidthAttr: false,
      hasHeightAttr: false,
      cssAspectRatio: "16 / 9",
      naturalWidth: 800,
      naturalHeight: 450,
      renderedWidth: 320,
      renderedHeight: 180,
    }),
    null
  );
});

test("overflowWidth supports constrained 390px viewport bounds and auditElement catches unlabeled icon button", () => {
  assert.equal(overflowWidth({ left: 525, right: 980, width: 455 }, { left: 525, right: 915, width: 390 }), 65);
  assert.equal(overflowWidth({ left: 540, right: 880, width: 340 }, { left: 525, right: 915, width: 390 }), null);

  const iconBtn = {
    nodeType: 1,
    tagName: "BUTTON",
    id: "qa-unlabeled-icon-btn",
    innerText: "",
    textContent: "",
    childNodes: [],
    getBoundingClientRect: () => ({ left: 10, right: 50, top: 10, bottom: 50, width: 40, height: 40 }),
    hasAttribute: () => false,
    getAttribute: (name) => (name === "data-testid" ? "share-report-btn" : null),
    querySelector: () => null,
  };
  const rows = auditElement(iconBtn, {
    viewportWidth: 1440,
    getStyle: () => ({ color: "#111", backgroundColor: "#fff", fontSize: "14px", fontWeight: "400", display: "grid", overflowX: "visible", overflowY: "visible" }),
  });
  const nameRow = rows.find((r) => r.check === "name");
  assert.equal(nameRow.status, "fail");
  assert.equal(nameRow.fix.attr.name, "aria-label");
  assert.equal(nameRow.fix.attr.value, "Share report btn");
});

test("applyAuditFixLive supports multi-attr CLS fixes and removeAttr tabindex fixes with full revert", () => {
  const attrs = new Map([["tabindex", "5"]]);
  const el = {
    hasAttribute: (k) => attrs.has(k),
    getAttribute: (k) => (attrs.has(k) ? attrs.get(k) : null),
    setAttribute: (k, v) => attrs.set(k, String(v)),
    removeAttribute: (k) => attrs.delete(k),
  };

  const removed = applyAuditFixLive(el, { check: "focusOrder", prop: "tabindex", removeAttr: "tabindex", before: 'tabindex="5"' });
  assert.equal(attrs.has("tabindex"), false);
  assert.equal(removed.changes[0].after, "(removed)");
  removed.revert();
  assert.equal(attrs.get("tabindex"), "5");

  const clsApplied = applyAuditFixLive(el, {
    check: "imageCls",
    prop: "width / height",
    attrs: { width: "400", height: "120" },
  });
  assert.equal(attrs.get("width"), "400");
  assert.equal(attrs.get("height"), "120");
  clsApplied.revert();
  assert.equal(attrs.has("width"), false);
  assert.equal(attrs.has("height"), false);
});

test("evaluateMediaQueryForWidth handles max-width, min-width, and Level 4 range queries", () => {
  assert.equal(evaluateMediaQueryForWidth("(max-width: 900px)", 390), true);
  assert.equal(evaluateMediaQueryForWidth("(max-width: 900px)", 1440), false);
  assert.equal(evaluateMediaQueryForWidth("(min-width: 768px) and (max-width: 1200px)", 390), false);
  assert.equal(evaluateMediaQueryForWidth("(width <= 640px)", 390), true);
  assert.equal(evaluateMediaQueryForWidth("(prefers-color-scheme: dark)", 390), null);
});

test("mergeBatchAuditFindings groups Mobile 390px, Desktop 1440px, and Both cleanly", () => {
  assert.equal(BATCH_VIEWPORTS[0].width, 390);
  assert.equal(BATCH_VIEWPORTS[1].width, 1440);

  const merged = mergeBatchAuditFindings(
    [
      { selector: "#ribbon", check: "overflow", status: "fail", value: "+65px" },
      { selector: "#caption", check: "contrast", status: "fail", value: "1.9:1" },
    ],
    [
      { selector: "#caption", check: "contrast", status: "fail", value: "1.9:1" },
      { selector: "#desktop-nav", check: "targetSize", status: "warn", value: "32×32" },
    ]
  );

  assert.equal(merged.counts.total, 3);
  assert.equal(merged.counts.mobileOnly, 1);
  assert.equal(merged.counts.desktopOnly, 1);
  assert.equal(merged.counts.both, 1);
  assert.equal(merged.counts.mobileTotal, 2);
  assert.equal(merged.counts.desktopTotal, 2);
  assert.equal(merged.groups.mobile[0].selector, "#ribbon");
  assert.equal(merged.groups.desktop[0].selector, "#desktop-nav");
  assert.equal(merged.groups.both[0].selector, "#caption");

  const grouped = groupAuditFindings(merged.findings);
  assert.ok(grouped.some((g) => g.check === "overflow"));
  assert.ok(grouped.some((g) => g.check === "contrast"));
});

test("pruneCascadeOverflowFindings isolates root-cause 390px overflow culprit from stretched grid siblings", () => {
  const grid = { id: "grid", parentElement: null, children: [] };
  const victimCard = { id: "victimCard", parentElement: grid, children: [] };
  const victimP = { id: "victimP", parentElement: victimCard, children: [] };
  const culpritCard = { id: "culpritCard", parentElement: grid, children: [] };
  const ribbon = { id: "ribbon", parentElement: culpritCard, children: [] };
  const ribbonChild = { id: "ribbonChild", parentElement: ribbon, children: [] };
  grid.children = [victimCard, culpritCard];
  victimCard.children = [victimP];
  culpritCard.children = [ribbon];
  ribbon.children = [ribbonChild];

  const attachContains = (node) => {
    node.contains = (target) => {
      if (target === node) return true;
      return node.children.some((c) => c.contains(target));
    };
    node.children.forEach(attachContains);
  };
  attachContains(grid);

  const raw = [
    { element: grid, selector: ".qa-grid", check: "overflow", value: "+95px", _overflowMeta: { minWidthPx: 0, explicitWidthPx: 0, nowrap: false, replacedMedia: false, rectWidth: 485, scrollWidth: 485, clientWidth: 485 } },
    { element: victimCard, selector: ".qa-card:nth-child(1)", check: "overflow", value: "+95px", _overflowMeta: { minWidthPx: 0, explicitWidthPx: 0, nowrap: false, replacedMedia: false, rectWidth: 485, scrollWidth: 485, clientWidth: 485 } },
    { element: victimP, selector: "p#qa-contrast-target", check: "overflow", value: "+75px", _overflowMeta: { minWidthPx: 0, explicitWidthPx: 0, nowrap: false, replacedMedia: false, rectWidth: 445, scrollWidth: 445, clientWidth: 445 } },
    { element: culpritCard, selector: ".qa-card:nth-child(6)", check: "overflow", value: "+95px", _overflowMeta: { minWidthPx: 0, explicitWidthPx: 0, nowrap: false, replacedMedia: false, rectWidth: 485, scrollWidth: 485, clientWidth: 485 } },
    { element: ribbon, selector: "div#qa-mobile-overflow-ribbon", check: "overflow", value: "+95px", _overflowMeta: { minWidthPx: 440, explicitWidthPx: 0, nowrap: true, replacedMedia: false, rectWidth: 440, scrollWidth: 440, clientWidth: 440 } },
    { element: ribbonChild, selector: "div#qa-mobile-overflow-ribbon > span", check: "overflow", value: "+95px", _overflowMeta: { minWidthPx: 0, explicitWidthPx: 0, nowrap: true, replacedMedia: false, rectWidth: 92, scrollWidth: 92, clientWidth: 92 } },
  ];

  const pruned = pruneCascadeOverflowFindings(raw, 390);
  assert.equal(pruned.length, 1);
  assert.equal(pruned[0].selector, "div#qa-mobile-overflow-ribbon");
});

test("memoized isOverflowContainedByAncestor and effectiveBackgroundColor avoid redundant ancestor walks while preserving clipping-parent accuracy", () => {
  assert.equal(NON_VISUAL_AUDIT_TAGS.has("script"), true);
  assert.equal(NON_VISUAL_AUDIT_TAGS.has("div"), false);

  const body = { nodeType: 1, tagName: "BODY", parentElement: null };
  const wrapper = { nodeType: 1, tagName: "DIV", parentElement: body };
  const clipper = { nodeType: 1, tagName: "DIV", parentElement: wrapper };
  const child = { nodeType: 1, tagName: "SPAN", parentElement: clipper };
  const grandchild = { nodeType: 1, tagName: "STRONG", parentElement: child };

  const styles = new Map([
    [body, { overflowX: "visible", backgroundColor: "rgb(255, 255, 255)" }],
    [wrapper, { overflowX: "visible", backgroundColor: "rgba(0, 0, 0, 0)" }],
    [clipper, { overflowX: "hidden", backgroundColor: "rgb(20, 22, 27)" }],
    [child, { overflowX: "visible", backgroundColor: "rgba(0, 0, 0, 0)" }],
    [grandchild, { overflowX: "visible", backgroundColor: "rgba(0, 0, 0, 0)" }],
  ]);

  let styleReads = 0;
  const getStyle = (el) => {
    styleReads += 1;
    return styles.get(el);
  };
  const getRect = () => ({ left: 0, right: 360, width: 360, height: 100 });
  const bounds = { left: 0, right: 390, width: 390 };
  const containCache = new WeakMap();

  // Document-order scan: parent visited before children!
  // clipper itself has no clipping ancestor -> false, yet its child MUST still detect clipper as clipping!
  assert.equal(isOverflowContainedByAncestor(wrapper, bounds, getStyle, { getRect, cache: containCache }), false);
  assert.equal(isOverflowContainedByAncestor(clipper, bounds, getStyle, { getRect, cache: containCache }), false);
  assert.equal(isOverflowContainedByAncestor(child, bounds, getStyle, { getRect, cache: containCache }), true);
  assert.equal(isOverflowContainedByAncestor(grandchild, bounds, getStyle, { getRect, cache: containCache }), true);
  // Wrapper & clipper were only read once each thanks to WeakMap memoization
  assert.ok(styleReads <= 4, `expected <= 4 style reads with WeakMap cache, got ${styleReads}`);

  // effectiveBackgroundColor with bgCache returns exact opaque parent bg with minimal walks
  let bgReads = 0;
  const bgGetStyle = (el) => {
    bgReads += 1;
    return styles.get(el);
  };
  const bgCache = new WeakMap();
  const c1 = effectiveBackgroundColor(clipper, bgGetStyle, bgCache);
  const c2 = effectiveBackgroundColor(child, bgGetStyle, bgCache);
  const c3 = effectiveBackgroundColor(grandchild, bgGetStyle, bgCache);
  assert.deepEqual(c1, { r: 20, g: 22, b: 27, a: 1 });
  assert.deepEqual(c2, { r: 20, g: 22, b: 27, a: 1 });
  assert.deepEqual(c3, { r: 20, g: 22, b: 27, a: 1 });
  assert.equal(bgReads, 3, "each element in chain should be queried at most once when bgCache is warm");

  // Single-node extractHeadingEntry handles h1..h6 and role="heading"
  const h3 = {
    nodeType: 1,
    tagName: "H3",
    textContent: "Section Title",
    getAttribute: () => null,
  };
  const entry = extractHeadingEntry(h3, { rect: { width: 200, height: 28 }, quickLabel: () => "h3", cssPath: () => "h3" });
  assert.equal(entry.level, 3);
  assert.equal(entry.selector, "h3");
});


