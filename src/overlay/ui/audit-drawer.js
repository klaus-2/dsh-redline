import { el, clear, svgIcon } from "./dom-builder.js";
import { isOverlayNode, quickLabel, cssPath } from "../core/dom.js";
import { auditElement, groupAuditFindings } from "../core/color-a11y.js";
import {
  BATCH_VIEWPORTS,
  auditFocusOrderDescriptor,
  buildFocusStyleIndex,
  auditFocusVisibleElement,
  auditHeadingHierarchy,
  extractHeadingEntries,
  auditImageClsDescriptor,
  buildBatchMediaOverrideCss,
  isOverflowContainedByAncestor,
  pruneCascadeOverflowFindings,
  mergeBatchAuditFindings,
} from "../core/audit-engine.js";
import { createFrameScheduler } from "../core/raf.js";

const CHECK_TITLE_KEYS = {
  contrast: ["auditCheckContrast", "Low text contrast"],
  focusOrder: ["auditCheckFocusOrder", "Broken focus order (tabindex)"],
  focusVisible: ["auditCheckFocusVisible", "Missing :focus-visible indicator"],
  headingOrder: ["auditCheckHeadingOrder", "Heading hierarchy skipped"],
  imageCls: ["auditCheckImageCls", "Image missing width/height (CLS)"],
  alt: ["auditCheckAlt", "Missing image alt"],
  name: ["auditCheckName", "Button missing aria-label"],
  targetSize: ["auditCheckTargetSize", "Undersized touch target"],
  overflow: ["auditCheckOverflow", "Horizontal overflow"],
  textClipping: ["auditCheckClipping", "Text clipped (WCAG 1.4.4 / 1.4.12)"],
};

function waitFrames(count = 2) {
  return new Promise((resolve) => {
    let left = Math.max(1, count);
    const tick = () => {
      left -= 1;
      if (left <= 0) resolve();
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

function activeViewportBounds(explicitWidth) {
  const docEl = document.documentElement;
  const docRect = docEl.getBoundingClientRect();
  if (Number.isFinite(explicitWidth) && explicitWidth > 0) {
    const left = Math.round(docRect.left);
    return { left, right: left + explicitWidth, width: explicitWidth };
  }
  const width = Math.round(window.innerWidth || docRect.width || 0);
  return { left: 0, right: width, width };
}

export function createAuditDrawer(root, { store, t, actions }) {
  let drawerEl = null;
  let cancelToken = 0;
  let scanScheduler = null;
  let rescanRaf = 0;
  let activeBatchRestore = null;

  function restoreBatchViewport() {
    if (typeof activeBatchRestore === "function") {
      const fn = activeBatchRestore;
      activeBatchRestore = null;
      try {
        fn();
      } catch {
        // Ignore cleanup errors
      }
    }
  }

  function stopScan() {
    cancelToken += 1;
    if (scanScheduler) {
      scanScheduler.cancel();
      scanScheduler = null;
    }
    if (rescanRaf) {
      cancelAnimationFrame(rescanRaf);
      rescanRaf = 0;
    }
    restoreBatchViewport();
    if (store.getState().auditScanning) {
      store.setState({ auditScanning: false, auditPhase: "" });
    }
  }

  function close() {
    stopScan();
    if (drawerEl) {
      drawerEl.remove();
      drawerEl = null;
    }
  }

  function formatFinding(row, node, extra = {}) {
    const titleMeta = CHECK_TITLE_KEYS[row.check];
    const element = row.element || node || null;
    const label = row.label || (element ? quickLabel(element) : "");
    const selector = row.selector || (element ? cssPath(element) : "");
    let detail = "";
    if (row.fix) {
      if (row.check === "targetSize") {
        detail = t("auditFixTargetSummary", "Resize target {before} → ≥{after}", { before: row.fix.before, after: row.fix.after });
      } else if (row.check === "overflow") {
        detail = t("auditFixOverflowSummary", "Constrain {excess} overflow ({after})", { excess: row.value || row.fix.before, after: row.fix.after });
      } else {
        detail = row.fix.summary || t("auditFixPropSummary", "Fix {prop}: {before} → {after}", { prop: row.fix.prop, before: row.fix.before, after: row.fix.after });
      }
    } else {
      detail = t("auditMeasured", "Measured {val}", { val: row.value });
    }

    return {
      ...row,
      ...extra,
      element,
      label,
      selector,
      title: titleMeta ? t(titleMeta[0], titleMeta[1]) : row.check,
      detail,
    };
  }

  function scanPassAsync({ token, viewportBounds, progressStart = 0, progressEnd = 100, focusIndex }) {
    return new Promise((resolve) => {
      const allNodes = Array.from(document.body.querySelectorAll("*")).filter((node) => !isOverlayNode(node));
      const total = Math.max(1, allNodes.length);
      const collected = [];

      // Document-order heading hierarchy check
      const headingEntries = extractHeadingEntries(allNodes, { quickLabel, cssPath });
      const headingFindings = auditHeadingHierarchy(headingEntries);
      for (const hf of headingFindings) {
        collected.push(formatFinding(hf, hf.element));
      }

      let cursor = 0;
      let lastProgress = progressStart;
      let lastProgressTs = null;

      const scheduler = createFrameScheduler(step, 60);
      scanScheduler = scheduler;

      function step(ts) {
        if (token !== cancelToken) {
          resolve(null);
          return;
        }
        const end = Math.min(allNodes.length, cursor + 45);
        for (; cursor < end; cursor += 1) {
          const node = allNodes[cursor];
          const rect = node.getBoundingClientRect();
          if (rect.width === 0 && rect.height === 0) continue;

          const cs = getComputedStyle(node);
          const tag = node.tagName.toLowerCase();
          const contained = isOverflowContainedByAncestor(node, viewportBounds, getComputedStyle);

          // 1. Existing WCAG contrast, alt, accessible name, target size, viewport overflow, text clipping
          const rows = auditElement(node, {
            viewportBounds,
            viewportWidth: viewportBounds.width,
            overflowContained: contained,
          });
          for (const r of rows) {
            if (r.status === "pass") continue;
            const extra =
              r.check === "overflow"
                ? {
                    _overflowMeta: {
                      minWidthPx: parseFloat(cs.minWidth) || 0,
                      explicitWidthPx: node.style?.width ? parseFloat(cs.width) || 0 : 0,
                      nowrap: cs.whiteSpace === "nowrap" || cs.whiteSpace === "pre",
                      replacedMedia: /^(img|video|canvas|iframe|table|pre|svg)$/.test(tag),
                      rectWidth: Math.round(rect.width),
                      scrollWidth: Math.round(node.scrollWidth || 0),
                      clientWidth: Math.round(node.clientWidth || 0),
                    },
                  }
                : {};
            collected.push(formatFinding(r, node, extra));
          }

          // 2. Broken focus order (positive tabindex > 0)
          if (node.hasAttribute("tabindex")) {
            const fo = auditFocusOrderDescriptor({
              tag,
              hasHref: node.hasAttribute("href"),
              inputType: node.getAttribute("type") || "",
              hasTabIndex: true,
              tabIndexAttr: node.getAttribute("tabindex"),
            });
            if (fo) collected.push(formatFinding(fo, node));
          }

          // 3. Missing :focus-visible indicator
          const fv = auditFocusVisibleElement(node, focusIndex, cs);
          if (fv) collected.push(formatFinding(fv, node));

          // 4. Images without explicit width/height dimensions (CLS)
          if (tag === "img") {
            const clsFinding = auditImageClsDescriptor({
              hasWidthAttr: node.hasAttribute("width"),
              hasHeightAttr: node.hasAttribute("height"),
              widthAttr: node.getAttribute("width"),
              heightAttr: node.getAttribute("height"),
              cssAspectRatio: cs.aspectRatio,
              naturalWidth: node.naturalWidth,
              naturalHeight: node.naturalHeight,
              renderedWidth: rect.width,
              renderedHeight: rect.height,
              position: cs.position,
            });
            if (clsFinding) collected.push(formatFinding(clsFinding, node));
          }
        }

        const ratio = cursor / total;
        const progress = Math.min(progressEnd, Math.round(progressStart + ratio * (progressEnd - progressStart)));
        if (cursor < allNodes.length) {
          if (progress !== lastProgress && (lastProgressTs === null || ts - lastProgressTs >= 50 || ts < lastProgressTs)) {
            lastProgress = progress;
            lastProgressTs = ts;
            store.setState({ auditProgress: progress });
          }
          scheduler.schedule();
        } else {
          if (scanScheduler === scheduler) scanScheduler = null;
          const rawOverflow = collected.filter((f) => f.check === "overflow");
          const nonOverflow = collected.filter((f) => f.check !== "overflow");
          const prunedOverflow = pruneCascadeOverflowFindings(rawOverflow, viewportBounds.width).map((f) => {
            const cleaned = { ...f };
            delete cleaned._overflowMeta;
            return cleaned;
          });
          resolve([...nonOverflow, ...prunedOverflow]);
        }
      }

      scheduler.schedule();
    });
  }

  async function runScan() {
    stopScan();
    const token = ++cancelToken;
    const activeVp = store.getState().viewportWidth;
    const viewportBounds = activeViewportBounds(activeVp);
    const focusIndex = buildFocusStyleIndex(document);

    store.setState({
      auditMode: "single",
      auditBpFilter: "all",
      auditBatchCounts: null,
      auditPhase: "",
      auditScanning: true,
      auditProgress: 0,
      auditFindings: [],
    });

    const collected = await scanPassAsync({
      token,
      viewportBounds,
      progressStart: 0,
      progressEnd: 100,
      focusIndex,
    });
    if (token !== cancelToken || !collected) return;

    store.setState({
      auditScanning: false,
      auditProgress: 100,
      auditPhase: "",
      auditFindings: collected,
    });
  }

  async function runBatchScan() {
    stopScan();
    const token = ++cancelToken;
    const docEl = document.documentElement;
    const saved = {
      width: docEl.style.width,
      maxWidth: docEl.style.maxWidth,
      marginInline: docEl.style.marginInline,
      boxShadow: docEl.style.boxShadow,
      scrollX: window.scrollX || 0,
      scrollY: window.scrollY || 0,
    };

    let overrideStyleEl = null;
    const removeOverrideStyle = () => {
      if (overrideStyleEl && overrideStyleEl.parentNode) {
        overrideStyleEl.parentNode.removeChild(overrideStyleEl);
      }
      overrideStyleEl = null;
    };

    activeBatchRestore = () => {
      removeOverrideStyle();
      docEl.style.width = saved.width;
      docEl.style.maxWidth = saved.maxWidth;
      docEl.style.marginInline = saved.marginInline;
      docEl.style.boxShadow = saved.boxShadow;
      window.scrollTo(saved.scrollX, saved.scrollY);
    };

    store.setState({
      auditMode: "batch",
      auditBpFilter: "all",
      auditBatchCounts: null,
      auditScanning: true,
      auditProgress: 0,
      auditFindings: [],
      auditPhase: t("auditBatchPhaseMobile", "Scanning Mobile (390px)…"),
    });

    try {
      const focusIndex = buildFocusStyleIndex(document);
      const mobileVp = BATCH_VIEWPORTS[0];
      const desktopVp = BATCH_VIEWPORTS[1];

      // Pass 1: Mobile 390px
      const mobileMediaCss = buildBatchMediaOverrideCss(document, mobileVp.width);
      if (mobileMediaCss) {
        overrideStyleEl = document.createElement("style");
        overrideStyleEl.setAttribute("data-rl-batch-vp", String(mobileVp.width));
        overrideStyleEl.textContent = mobileMediaCss;
        (document.head || document.documentElement).appendChild(overrideStyleEl);
      }
      docEl.style.width = `${mobileVp.width}px`;
      docEl.style.maxWidth = `${mobileVp.width}px`;
      docEl.style.marginInline = "auto";
      docEl.style.boxShadow = "none";

      await waitFrames(2);
      if (token !== cancelToken) return;

      const mobileBounds = activeViewportBounds(mobileVp.width);
      const mobileFindings = await scanPassAsync({
        token,
        viewportBounds: mobileBounds,
        progressStart: 0,
        progressEnd: 50,
        focusIndex,
      });
      if (token !== cancelToken || !mobileFindings) return;

      // Pass 2: Desktop 1440px
      removeOverrideStyle();
      store.setState({
        auditProgress: 52,
        auditPhase: t("auditBatchPhaseDesktop", "Scanning Desktop (1440px)…"),
      });

      const naturalWidth = Math.round(window.innerWidth || desktopVp.width);
      if (naturalWidth >= 1280) {
        docEl.style.width = "";
        docEl.style.maxWidth = "";
        docEl.style.marginInline = "";
        docEl.style.boxShadow = "";
      } else {
        docEl.style.width = `${desktopVp.width}px`;
        docEl.style.maxWidth = `${desktopVp.width}px`;
        docEl.style.marginInline = "0";
        docEl.style.boxShadow = "none";
      }

      await waitFrames(2);
      if (token !== cancelToken) return;

      const desktopTargetWidth = naturalWidth >= 1280 ? naturalWidth : desktopVp.width;
      const desktopBounds = activeViewportBounds(desktopTargetWidth);
      const desktopFindings = await scanPassAsync({
        token,
        viewportBounds: desktopBounds,
        progressStart: 52,
        progressEnd: 100,
        focusIndex,
      });
      if (token !== cancelToken || !desktopFindings) return;

      const merged = mergeBatchAuditFindings(mobileFindings, desktopFindings);
      restoreBatchViewport();
      await waitFrames(1);
      if (token !== cancelToken) return;

      store.setState({
        auditScanning: false,
        auditProgress: 100,
        auditPhase: "",
        auditMode: "batch",
        auditBatchCounts: merged.counts,
        auditFindings: merged.findings,
      });
    } finally {
      restoreBatchViewport();
    }
  }

  function triggerActiveRescan() {
    if (store.getState().auditMode === "batch") {
      void runBatchScan();
    } else {
      void runScan();
    }
  }

  function renderFindingCard(item, isBatch) {
    const severityColor = item.status === "fail" ? "var(--rl-ink)" : "var(--rl-amber)";
    const swatchPair =
      item.check === "contrast" && item.fix
        ? el("span", { class: "rl-swatch-pair", "aria-hidden": "true" }, [
            el("span", { class: "rl-swatch-dot", style: { background: item.fix.before } }),
            el("span", { class: "rl-swatch-arrow", text: "→" }),
            el("span", { class: "rl-swatch-dot", style: { background: item.fix.after } }),
          ])
        : null;

    const bpTag = isBatch && item.bpScope
      ? el("span", {
          class: `rl-bp-tag is-${item.bpScope}`,
          text: item.bpScope === "mobile" ? "390px" : item.bpScope === "desktop" ? "1440px" : "390 + 1440",
        })
      : null;

    const isMobileOnly = isBatch && item.bpScope === "mobile";

    return el(
      "div",
      {
        class: "rl-list-item",
        onMouseenter: () => item.element && actions.highlightElement(item.element),
        onMouseleave: () => actions.clearHighlight(),
      },
      [
        el("div", { class: "rl-list-top rl-audit-card-top" }, [
          el("div", { class: "rl-audit-title-row" }, [
            el("span", { style: { fontWeight: "600", color: severityColor, fontSize: "12px" }, text: item.title }),
            bpTag,
          ]),
          el("span", { class: "rl-mono", style: { fontSize: "11px", color: "var(--rl-text-dim)", flexShrink: "0" }, text: item.value || "" }),
        ]),
        el("div", {
          class: "rl-mono rl-list-selector",
          title: item.selector || item.label || "",
          text: item.label || item.selector || "",
        }),
        el("div", { class: "rl-list-text rl-audit-detail" }, [
          swatchPair,
          el("span", { text: item.detail || "" }),
        ]),
        el("div", { class: "rl-list-foot" }, [
          el("div", { class: "rl-audit-foot-left" }, [
            el("button", {
              class: "rl-btn is-sm",
              type: "button",
              text: t("jump", "Jump"),
              onClick: () => {
                if (item.element) {
                  item.element.scrollIntoView({ behavior: "smooth", block: "center" });
                  actions.pulseElement(item.element);
                }
              },
            }),
            isMobileOnly
              ? el("button", {
                  class: "rl-btn is-sm",
                  type: "button",
                  text: t("auditPreviewMobile", "Preview 390px"),
                  onClick: () => {
                    actions.setViewport(390);
                    requestAnimationFrame(() => {
                      if (item.element) {
                        item.element.scrollIntoView({ behavior: "smooth", block: "center" });
                        actions.pulseElement(item.element);
                      }
                    });
                  },
                })
              : null,
          ]),
          item.fix
            ? el("button", {
                class: "rl-btn is-primary is-sm",
                type: "button",
                text: t("fixAndPin", "Fix & Pin"),
                onClick: () => {
                  actions.commitAuditFix(item.element, item);
                  if (rescanRaf) cancelAnimationFrame(rescanRaf);
                  rescanRaf = requestAnimationFrame(() => {
                    rescanRaf = 0;
                    if (!drawerEl) return;
                    triggerActiveRescan();
                  });
                },
              })
            : null,
        ]),
      ]
    );
  }

  function render() {
    const state = store.getState();
    if (state.mode !== "audit" || state.minimized) {
      close();
      return;
    }

    if (!drawerEl) {
      drawerEl = el("aside", { class: "rl-drawer", role: "region", "aria-label": t("auditTitle", "A11y & Overflow Audit") });
      root.appendChild(drawerEl);
    }

    clear(drawerEl);

    const allFindings = state.auditFindings || [];
    const isBatch = state.auditMode === "batch";
    const bpFilter = state.auditBpFilter || "all";

    const bpFiltered = isBatch && bpFilter !== "all"
      ? allFindings.filter((f) =>
          bpFilter === "mobile"
            ? f.bpScope === "mobile" || f.bpScope === "both"
            : bpFilter === "desktop"
            ? f.bpScope === "desktop" || f.bpScope === "both"
            : f.bpScope === "both"
        )
      : allFindings;

    const groupedArr = groupAuditFindings(bpFiltered);
    const byCheck = Object.fromEntries(groupedArr.map((g) => [g.check, g.items]));
    const filter = state.auditFilter || "all";

    const focusItems = [...(byCheck.focusOrder || []), ...(byCheck.focusVisible || [])];
    const headingItems = byCheck.headingOrder || [];
    const mediaItems = [...(byCheck.imageCls || []), ...(byCheck.alt || [])];
    const nameItems = byCheck.name || [];
    const targetItems = byCheck.targetSize || [];
    const overflowItems = [...(byCheck.overflow || []), ...(byCheck.textClipping || [])];

    const categoryMap = {
      all: bpFiltered,
      contrast: byCheck.contrast || [],
      focus: focusItems,
      headingOrder: headingItems,
      media: mediaItems,
      name: nameItems,
      targetSize: targetItems,
      overflow: overflowItems,
    };
    const visible = categoryMap[filter] || bpFiltered;

    const head = el("div", { class: "rl-drawer-head" }, [
      el("div", { class: "rl-drawer-title" }, [
        svgIcon("audit", 16),
        el("span", { text: t("auditTitle", "A11y & Overflow Audit") }),
      ]),
      el("div", { class: "rl-pop-actions" }, [
        state.auditScanning
          ? el("button", {
              class: "rl-btn is-sm",
              type: "button",
              text: t("cancel", "Cancel"),
              onClick: stopScan,
            })
          : el("button", {
              class: `rl-btn is-sm${isBatch ? " is-primary" : ""}`,
              type: "button",
              title: t("auditBatchTitle", "Scan Mobile (390px) and Desktop (1440px) together"),
              text: t("auditBatchBtn", "390 + 1440"),
              onClick: runBatchScan,
            }),
        !state.auditScanning
          ? el("button", {
              class: "rl-btn is-sm",
              type: "button",
              text: t("rescan", "Rescan"),
              onClick: runScan,
            })
          : null,
        el("button", {
          class: "rl-icon-btn",
          type: "button",
          title: t("close", "Close"),
          onClick: () => actions.exitMode(),
        }, [svgIcon("close", 15)]),
      ]),
    ]);

    const progressBar = state.auditScanning
      ? el("div", { class: "rl-progress-bar" }, [
          el("div", { class: "rl-progress-fill", style: { width: `${state.auditProgress}%` } }),
        ])
      : null;

    const counts = state.auditBatchCounts;
    const bpBar =
      isBatch && counts && !state.auditScanning
        ? el("div", { class: "rl-audit-bp-bar", role: "group", "aria-label": t("auditBatchGroupLabel", "Viewport Breakpoints") }, [
            bpPill("all", t("all", "All"), counts.total, bpFilter),
            bpPill("mobile", "390px", counts.mobileTotal, bpFilter, counts.mobileOnly),
            bpPill("desktop", "1440px", counts.desktopTotal, bpFilter, counts.desktopOnly),
            bpPill("both", t("auditBpBoth", "Both"), counts.both, bpFilter),
          ])
        : null;

    const tabs = el("div", { class: "rl-drawer-tabs", role: "tablist" }, [
      catTab("all", t("all", "All"), bpFiltered.length, filter),
      catTab("contrast", t("a11yAuditGroupContrast", "Contrast"), (byCheck.contrast || []).length, filter),
      catTab("focus", t("auditTabFocus", "Focus"), focusItems.length, filter),
      catTab("headingOrder", t("auditTabHeadings", "Headings"), headingItems.length, filter),
      catTab("media", t("auditTabMedia", "CLS / Alt"), mediaItems.length, filter),
      catTab("name", t("auditTabNames", "Names"), nameItems.length, filter),
      catTab("targetSize", t("auditTabTarget", "Target"), targetItems.length, filter),
      catTab("overflow", t("auditTabOverflow", "Overflow"), overflowItems.length, filter),
    ]);

    const body = el("div", { class: "rl-drawer-body" });

    if (state.auditScanning) {
      body.appendChild(
        el("div", { class: "rl-empty-state" }, [
          state.auditPhase ? el("div", { class: "rl-audit-phase", text: state.auditPhase }) : null,
          el("div", { class: "rl-mono", text: t("auditScanningProgress", "Scanning DOM… {p}%", { p: state.auditProgress }) }),
        ])
      );
    } else if (!visible.length) {
      body.appendChild(
        el("div", { class: "rl-empty-state" }, [
          svgIcon("check", 22),
          el("div", { style: { fontWeight: "600", color: "var(--rl-text)" }, text: t("auditClean", "No issues in this category") }),
          el("div", { style: { fontSize: "12px" }, text: t("auditCleanHint", "All scanned elements passed this check.") }),
        ])
      );
    } else if (isBatch) {
      const mobileOnly = visible.filter((f) => f.bpScope === "mobile");
      const desktopOnly = visible.filter((f) => f.bpScope === "desktop");
      const bothBp = visible.filter((f) => f.bpScope === "both");

      const sections = [
        {
          id: "mobile",
          label: t("auditGroupMobile", "Mobile · 390px only"),
          items: mobileOnly,
          previewWidth: 390,
        },
        {
          id: "desktop",
          label: t("auditGroupDesktop", "Desktop · 1440px only"),
          items: desktopOnly,
          previewWidth: null,
        },
        {
          id: "both",
          label: t("auditGroupBoth", "Both · 390px & 1440px"),
          items: bothBp,
          previewWidth: null,
        },
      ];

      for (const sec of sections) {
        if (!sec.items.length) continue;
        body.appendChild(
          el("div", { class: `rl-audit-group-head is-${sec.id}` }, [
            el("div", { class: "rl-audit-group-title" }, [
              el("span", { text: sec.label }),
              el("span", { class: "rl-tab-count", text: String(sec.items.length) }),
            ]),
            sec.previewWidth
              ? el("button", {
                  class: "rl-audit-group-act",
                  type: "button",
                  text: store.getState().viewportWidth === 390
                    ? t("auditResetViewport", "Reset 1440px")
                    : t("auditPreviewMobile", "Preview 390px"),
                  onClick: () => {
                    if (store.getState().viewportWidth === 390) actions.setViewport(null);
                    else actions.setViewport(390);
                    render();
                  },
                })
              : null,
          ])
        );
        for (const item of sec.items) {
          body.appendChild(renderFindingCard(item, true));
        }
      }
    } else {
      for (const item of visible) {
        body.appendChild(renderFindingCard(item, false));
      }
    }

    drawerEl.appendChild(head);
    if (progressBar) drawerEl.appendChild(progressBar);
    if (bpBar) drawerEl.appendChild(bpBar);
    drawerEl.appendChild(tabs);
    drawerEl.appendChild(body);
  }

  function bpPill(id, label, count, current, uniqueCount) {
    const suffix = uniqueCount > 0 ? `${count} (${uniqueCount}!)` : String(count);
    return el(
      "button",
      {
        class: `rl-audit-bp-btn${current === id ? " is-active" : ""}`,
        type: "button",
        "aria-pressed": current === id ? "true" : "false",
        onClick: () => store.setState({ auditBpFilter: id }),
      },
      [
        el("span", { text: label }),
        el("span", { class: "rl-tab-count", text: suffix }),
      ]
    );
  }

  function catTab(id, label, count, current) {
    return el("button", {
      class: `rl-filter-tab${current === id ? " is-active" : ""}`,
      type: "button",
      role: "tab",
      "aria-selected": current === id ? "true" : "false",
      onClick: () => store.setState({ auditFilter: id }),
    }, [
      el("span", { text: label }),
      el("span", { class: "rl-tab-count", text: String(count) }),
    ]);
  }

  const unsub = store.subscribe((st, changed) => {
    if (changed.includes("mode") && st.mode === "audit") {
      render();
      runScan();
      return;
    }
    if (
      changed.some((k) =>
        [
          "mode",
          "minimized",
          "settings",
          "auditScanning",
          "auditProgress",
          "auditFindings",
          "auditFilter",
          "auditMode",
          "auditBpFilter",
          "auditBatchCounts",
          "auditPhase",
          "viewportWidth",
        ].includes(k)
      )
    ) {
      render();
    }
  });

  return {
    runScan,
    runBatchScan,
    render,
    close,
    destroy() {
      unsub();
      close();
    },
  };
}
