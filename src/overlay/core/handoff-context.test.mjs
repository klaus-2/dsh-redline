import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_ERROR_WINDOW_MS,
  redactSensitiveText,
  scrubHandoffUrl,
  extractMinimalHtmlSubtree,
  findSemanticRegionSelector,
  extractRelevantClassesAndTokens,
  mergeRecentErrors,
  createPassiveErrorMonitor,
} from "./handoff-context.js";

function makeFakeElement(tag, { attrs = {}, classes = [], children = [], parent = null, isOverlay = false } = {}) {
  const attrMap = new Map(Object.entries(attrs));
  const resolvedClasses =
    classes.length > 0
      ? classes
      : typeof attrMap.get("class") === "string"
        ? attrMap.get("class").split(/\s+/).filter(Boolean)
        : [];
  if (resolvedClasses.length > 0 && !attrMap.has("class")) {
    attrMap.set("class", resolvedClasses.join(" "));
  }
  const el = {
    nodeType: 1,
    tagName: tag.toUpperCase(),
    classList: resolvedClasses,
    childNodes: children,
    parentElement: parent,
    id: isOverlay ? "dsh-redline-host" : attrMap.get("id") || "",
    hasAttribute: (k) => attrMap.has(k),
    getAttribute: (k) => (attrMap.has(k) ? attrMap.get(k) : null),
    closest: (sel) => (isOverlay && sel.includes("dsh-redline") ? el : null),
    get textContent() {
      return children.map((c) => c.textContent || "").join(" ");
    },
  };
  for (const child of children) {
    if (child && child.nodeType === 1) child.parentElement = el;
  }
  return el;
}

function makeFakeText(value) {
  return { nodeType: 3, textContent: value };
}

test("redactSensitiveText and scrubHandoffUrl strip bearer tokens, API keys, JWTs, and sensitive query params", () => {
  const dirty =
    "Auth failed with Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTYifQ.sig123456 and sk-live-abcdef1234567890 password=supersecret";
  const clean = redactSensitiveText(dirty);
  assert.equal(clean.includes("eyJhbGciOi"), false);
  assert.equal(clean.includes("sk-live-abcdef"), false);
  assert.equal(clean.includes("supersecret"), false);
  assert.ok(clean.includes("Bearer [redacted]"));
  assert.ok(clean.includes("[redacted-key]"));

  const url = scrubHandoffUrl(
    "https://app.example.com/api/checkout?plan=team&api_key=AIzaSySecretKey1234567890&token=tok_abc",
    "https://app.example.com"
  );
  assert.equal(url.includes("AIzaSySecretKey"), false);
  assert.equal(url.includes("tok_abc"), false);
  assert.ok(url.includes("plan=team"));
  assert.ok(url.includes("api_key=%5Bredacted%5D") || url.includes("api_key=[redacted]"));
});

test("extractMinimalHtmlSubtree strips scripts, overlay nodes, SVG paths, data URIs, and internal classes", () => {
  const parent = makeFakeElement("article", {
    attrs: { id: "plan-team", "data-testid": "pricing-card" },
    classes: ["pricing-card", "is-featured", "dsh-redline-highlight"],
  });
  const svgIcon = makeFakeElement("svg", {
    attrs: { class: "icon-check" },
    children: [makeFakeElement("path", { attrs: { d: "M0 0 L999 999 ".repeat(40) } })],
  });
  const img = makeFakeElement("img", {
    attrs: { src: "data:image/png;base64,AAAA".repeat(20), alt: "Badge" },
  });
  const script = makeFakeElement("script", { children: [makeFakeText("alert(1)")] });
  const overlayNode = makeFakeElement("div", { isOverlay: true, children: [makeFakeText("redline-internal")] });
  const btn = makeFakeElement("button", {
    attrs: {
      id: "cta-upgrade",
      type: "button",
      style: "color: var(--brand-vermilion); background: var(--surface-card);",
      "data-state": "ready",
    },
    classes: ["btn-primary", "dsh-redline-selected", "lr-active"],
    children: [svgIcon, img, script, overlayNode, makeFakeText("Upgrade   Workspace")],
    parent,
  });

  const { html, parentTag } = extractMinimalHtmlSubtree(btn, { maxHtmlChars: 560 });
  assert.ok(parentTag.includes('<article id="plan-team"'));
  assert.equal(parentTag.includes("dsh-redline-highlight"), false);
  assert.ok(html.includes('<button id="cta-upgrade"'));
  assert.ok(html.includes('class="btn-primary"'));
  assert.equal(html.includes("dsh-redline-selected"), false);
  assert.equal(html.includes("lr-active"), false);
  assert.ok(html.includes("<svg class=\"icon-check\">…</svg>"));
  assert.ok(html.includes('src="[data-uri]"'));
  assert.equal(html.includes("<script"), false);
  assert.equal(html.includes("redline-internal"), false);
  assert.ok(html.includes("Upgrade Workspace"));

  const { classes, tokens } = extractRelevantClassesAndTokens(btn);
  assert.deepEqual(classes, ["btn-primary"]);
  assert.ok(tokens.some((t) => t.startsWith("--brand-vermilion")));
  assert.ok(tokens.some((t) => t.startsWith("--surface-card")));
});

test("findSemanticRegionSelector resolves the shared semantic card container for nested sibling elements", () => {
  const heading = makeFakeElement("h3", { children: [makeFakeText("Team Plan")] });
  const headWrap = makeFakeElement("div", { classes: ["card-head"], children: [heading] });
  const cta = makeFakeElement("button", { attrs: { id: "upgrade-btn" }, classes: ["btn-primary"] });
  const actionWrap = makeFakeElement("div", { classes: ["card-actions"], children: [cta] });
  const card = makeFakeElement("article", {
    attrs: { id: "plan-team" },
    classes: ["pricing-card"],
    children: [headWrap, actionWrap],
  });
  assert.ok(card);
  assert.equal(findSemanticRegionSelector(heading), "article#plan-team");
  assert.equal(findSemanticRegionSelector(cta), "article#plan-team");
});

test("createPassiveErrorMonitor captures console, runtime, fetch, and XHR errors within 10s, skips /.lr/, redacts secrets, and cleans up", async () => {
  let clock = 100_000;
  const listeners = new Map();
  const origConsoleErrors = [];
  const fakeConsole = {
    error: (...args) => origConsoleErrors.push(args),
  };
  const fakeFetchCalls = [];
  const fakeWindow = {
    location: { origin: "http://127.0.0.1:3000" },
    addEventListener: (type, fn) => {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
    },
    removeEventListener: (type, fn) => {
      listeners.get(type)?.delete(fn);
    },
    fetch: async (url) => {
      fakeFetchCalls.push(url);
      if (String(url).includes("/.lr/")) return { ok: true, status: 500, statusText: "Internal", url };
      if (String(url).includes("/api/checkout")) return { ok: false, status: 422, statusText: "Unprocessable Entity", url };
      if (String(url).includes("/api/down")) throw new Error("Failed to fetch with Bearer secret_xyz_999");
      return { ok: true, status: 200, statusText: "OK", url };
    },
  };

  class FakeXHR {
    constructor() {
      this._listeners = new Map();
      this.status = 200;
      this.statusText = "OK";
      this.responseURL = "";
    }
    addEventListener(type, fn) {
      if (!this._listeners.has(type)) this._listeners.set(type, new Set());
      this._listeners.get(type).add(fn);
    }
    removeEventListener(type, fn) {
      this._listeners.get(type)?.delete(fn);
    }
    open(method, url) {
      this._url = url;
    }
    send() {
      this.responseURL = this._url;
      for (const fn of this._listeners.get("loadend") || []) fn();
    }
  }

  const monitor = createPassiveErrorMonitor({
    windowMs: DEFAULT_ERROR_WINDOW_MS,
    now: () => clock,
    targetWindow: fakeWindow,
    targetConsole: fakeConsole,
    targetXhrProto: FakeXHR.prototype,
  });

  // 1) Old error outside 10s window (at t=100_000, queried later at t=115_000 -> 15s old -> excluded!)
  fakeConsole.error("Stale error from 15s ago");

  // 2) Recent errors within 10s window (t=110_000 .. 114_500)
  clock = 110_000;
  fakeConsole.error("Coupon validation failed with api_key=sk-live-secret1234567890");
  fakeConsole.error("Coupon validation failed with api_key=sk-live-secret1234567890"); // duplicate -> count: 2
  fakeConsole.error("[dsh-redline] internal diagnostic must be ignored");

  clock = 112_000;
  await fakeWindow.fetch("/.lr/bridge", { method: "POST" }); // internal -> skipped
  await fakeWindow.fetch("/api/checkout?token=secret_tok_1&coupon=SAVE50", { method: "POST" }); // 422 -> captured
  await assert.rejects(() => fakeWindow.fetch("/api/down", { method: "GET" })); // network throw -> captured

  clock = 113_500;
  const xhr = new FakeXHR();
  xhr.status = 503;
  xhr.statusText = "Service Unavailable";
  xhr.open("GET", "/api/inventory?secret=my_pw");
  xhr.send();

  clock = 114_000;
  for (const fn of listeners.get("error") || []) {
    fn({ message: "TypeError: Cannot read properties of undefined", filename: "http://127.0.0.1:3000/app.js", lineno: 42 });
  }

  clock = 115_000;
  const recent = monitor.getRecentErrors();
  assert.equal(recent.some((e) => e.message.includes("Stale error")), false, "errors older than 10s must be excluded");
  assert.equal(recent.some((e) => e.message.includes("[dsh-redline]")), false, "internal redline logs must be ignored");
  assert.equal(recent.some((e) => (e.url || "").includes("/.lr/")), false, "internal /.lr/ calls must be ignored");

  const consoleErr = recent.find((e) => e.kind === "console");
  assert.ok(consoleErr);
  assert.equal(consoleErr.count, 2);
  assert.equal(consoleErr.message.includes("sk-live-secret"), false);

  const checkoutErr = recent.find((e) => e.kind === "network" && e.status === 422);
  assert.ok(checkoutErr);
  assert.equal(checkoutErr.method, "POST");
  assert.equal(checkoutErr.url.includes("secret_tok_1"), false);
  assert.ok(checkoutErr.url.includes("coupon=SAVE50"));

  const downErr = recent.find((e) => e.kind === "network" && e.status === 0);
  assert.ok(downErr);
  assert.equal(downErr.message.includes("secret_xyz_999"), false);

  const xhrErr = recent.find((e) => e.kind === "network" && e.status === 503);
  assert.ok(xhrErr);
  assert.equal(xhrErr.url.includes("my_pw"), false);

  const runtimeErr = recent.find((e) => e.kind === "runtime");
  assert.ok(runtimeErr);
  assert.ok(runtimeErr.source.includes("/app.js:42"));

  // Merge helper deduplicates cleanly
  const merged = mergeRecentErrors(recent, [consoleErr]);
  assert.equal(merged.length, recent.length);

  // Destroy restores globals cleanly
  monitor.destroy();
  assert.equal(fakeConsole.error.name, "error");
  assert.equal(listeners.get("error").size, 0);
  assert.equal(listeners.get("unhandledrejection").size, 0);
});
