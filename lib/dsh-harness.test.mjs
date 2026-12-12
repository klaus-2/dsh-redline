import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { createReactStub, fakeClientCtx, jsonResponse, loadClientModule, makeLocalStorage, waitFor } from "../tools/lib/harness.mjs";

import {
  apply,
  startServer,
  pendingBySession,
  globalPending,
  formatContext,
  annotationPins,
  attachPending,
  toStrictJsonValue,
  findNonJsonSerializablePath,
} from "./index.js";

import {
  computeElementGroupRect,
  computeCropBounds,
  sanitizeCssTextForHtml2Canvas,
  isDrawAnnotation,
  resolveViewportShotForPins,
} from "../src/overlay/core/capture.js";

import { normalizeSettingsPatch, DEFAULT_SETTINGS, settingsEqual } from "../src/overlay/core/store.js";

const TINY_JPEG_DATA_URL =
  "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=";
const TINY_PNG_DATA_URL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
const TINY_PNG_DATA_URL_2 =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

function resetPendingState() {
  pendingBySession.clear();
  globalPending.snapshotId = null;
  globalPending.context = null;
  globalPending.sections = null;
  globalPending.snapshot = null;
  globalPending.at = 0;
}

test("toStrictJsonValue strips undefined own properties and normalizes non-finite numbers", () => {
  const dirty = {
    ok: true,
    missing: undefined,
    nan: Number.NaN,
    inf: Number.POSITIVE_INFINITY,
    nested: {
      keep: "yes",
      drop: undefined,
      arr: [1, undefined, Number.NaN, { a: 2, b: undefined }],
    },
  };
  assert.notEqual(findNonJsonSerializablePath(dirty), null);
  const clean = toStrictJsonValue(dirty);
  assert.equal(findNonJsonSerializablePath(clean), null);
  assert.equal("missing" in clean, false);
  assert.equal(clean.nan, null);
  assert.equal(clean.inf, null);
  assert.equal("drop" in clean.nested, false);
  assert.deepEqual(clean.nested.arr, [1, null, null, { a: 2 }]);
});

test("annotationPins never emits undefined own keys and preserves screenshotPath, afterShotPath, pastedShotPath", () => {
  const projected = annotationPins([
    {
      id: "p-comment",
      tag: "button",
      selector: "#buy-now",
      comment: "Adjust padding",
      screenshotPath: "/tmp/attachments/1700000001-crop.jpg",
      afterShotPath: "/tmp/attachments/1700000002-after.jpg",
      pastedShotPath: "/tmp/attachments/1700000003-pasted.png",
      fixes: [{ check: "contrast", prop: "color", before: "#888", after: "#222" }],
    },
    {
      id: "p-draw",
      tag: "canvas",
      selector: "canvas:drawing",
      comment: "Flow sketch",
      stepNotes: [{ step: 1, note: "Click CTA", selector: "#buy-now", label: "button", anchor: "center" }],
      redactionCount: 2,
      screenshotPath: "/tmp/attachments/1700000004-sketch.jpg",
    },
  ]);

  assert.equal(projected.length, 2);
  assert.equal(findNonJsonSerializablePath(projected), null);

  const first = projected[0];
  assert.equal("stepNotes" in first, false, "normal pin must not carry stepNotes: undefined");
  assert.equal("redactionCount" in first, false, "normal pin must not carry redactionCount: undefined");
  assert.equal(first.screenshotPath, "1700000001-crop.jpg");
  assert.equal(first.afterShotPath, "1700000002-after.jpg");
  assert.equal(first.pastedShotPath, "1700000003-pasted.png");
  assert.deepEqual(first.fixes, [{ check: "contrast", prop: "color", before: "#888", after: "#222" }]);

  const second = projected[1];
  assert.equal(second.redactionCount, 2);
  assert.equal(second.stepNotes.length, 1);
  assert.equal(second.stepNotes[0].step, 1);
});

test("resolveViewportShotForPins sends full viewport screenshot ONLY in Draw mode (never in Comment/Adjust/Group)", () => {
  assert.equal(isDrawAnnotation({ kind: "comment", tag: "button", selector: "#cta" }), false);
  assert.equal(isDrawAnnotation({ kind: "style", tag: "h1", selector: "h1.hero" }), false);
  assert.equal(isDrawAnnotation({ kind: "group", tag: "div", selector: ".cards" }), false);
  assert.equal(isDrawAnnotation({ kind: "draw", tag: "canvas", selector: "canvas:drawing" }), true);

  // Comment & Adjust modes must NEVER emit a viewport screenshot even if explicitViewportShot is passed
  assert.equal(
    resolveViewportShotForPins(
      [
        { kind: "comment", tag: "button", selector: "#cta", screenshot: TINY_PNG_DATA_URL },
        { kind: "style", tag: "h1", selector: "h1.hero", screenshot: TINY_PNG_DATA_URL, afterShot: TINY_PNG_DATA_URL_2 },
      ],
      { shotsEnabled: true, explicitViewportShot: TINY_JPEG_DATA_URL }
    ),
    null
  );

  // Draw mode emits the full viewport sketch screenshot
  assert.equal(
    resolveViewportShotForPins(
      [{ kind: "draw", tag: "canvas", selector: "canvas:drawing", screenshot: TINY_JPEG_DATA_URL }],
      { shotsEnabled: true }
    ),
    TINY_JPEG_DATA_URL
  );

  // Mixed batch containing a draw pin emits the draw pin's full viewport screenshot
  assert.equal(
    resolveViewportShotForPins(
      [
        { kind: "comment", tag: "button", selector: "#cta", screenshot: TINY_PNG_DATA_URL },
        { kind: "draw", tag: "canvas", selector: "canvas:drawing", screenshot: TINY_JPEG_DATA_URL },
      ],
      { shotsEnabled: true }
    ),
    TINY_JPEG_DATA_URL
  );

  // When screenshots are disabled in host settings, even draw mode returns null
  assert.equal(
    resolveViewportShotForPins(
      [{ kind: "draw", tag: "canvas", selector: "canvas:drawing", screenshot: TINY_JPEG_DATA_URL }],
      { shotsEnabled: false }
    ),
    null
  );
});

test("Comment/Adjust end-to-end submit -> attachPending -> user/message sends ONLY per-pin crops (no viewport screenshot)", async () => {
  resetPendingState();
  const server = await startServer({ port: 0 });
  const base = `http://127.0.0.1:${server.port}`;

  try {
    const submitRes = await fetch(`${base}/.lr/bridge`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: base },
      body: JSON.stringify({
        type: "annotations.submit",
        payload: {
          pageUrl: "http://127.0.0.1:3000/demo",
          pageTitle: "Checkout Demo",
          screenshot: null,
          viewport: { w: 1440, h: 900, scrollX: 0, scrollY: 120 },
          annotations: [
            {
              id: "pin-1",
              kind: "comment",
              tag: "button",
              label: "button.cta",
              selector: "main button.cta",
              comment: "Fix button spacing and contrast",
              shot: TINY_PNG_DATA_URL,
              pastedShot: TINY_PNG_DATA_URL_2,
              // Attempted forgery must be stripped by server:
              screenshotPath: "/etc/passwd",
              pastedShotPath: "/etc/shadow",
              afterShotPath: "/etc/hosts",
            },
            {
              id: "pin-2",
              kind: "style",
              tag: "h1",
              label: "h1.hero",
              selector: "main h1.hero",
              comment: "Style live tweak",
              shot: TINY_PNG_DATA_URL,
              afterShot: TINY_PNG_DATA_URL_2,
              changes: [{ prop: "font-size", before: "32px", after: "40px" }],
            },
          ],
        },
      }),
    });

    assert.equal(submitRes.status, 200);
    const submitJson = await submitRes.json();
    assert.equal(submitJson.ok, true);
    assert.equal(submitJson.count, 2);

    // Trigger attachPending exactly as DeepSeek Harness agent/pre-step does
    const userMsg = { id: "u-1", role: "user", source: { kind: "user", rpcId: "rpc-1" }, content: [{ type: "text", text: "Apply fixes" }] };
    const entered = await attachPending({ id: "sess-dsh-1" }, undefined, [userMsg], async () => ({
      kind: "enter",
      messages: [userMsg],
    }));

    assert.equal(entered.kind, "enter");
    assert.equal(entered.messages.length, 2);

    const annotation = entered.messages[1];
    assert.equal(annotation.role, "user");
    assert.equal(annotation.source.kind, "dsh-redline");
    assert.equal(annotation.source.pageTitle, "Checkout Demo");

    // STRICT JSON-SERIALIZABILITY INVARIANT (prevents DSH 'carries non-JSON-serializable data' failure)
    const badPath = findNonJsonSerializablePath(annotation);
    assert.equal(badPath, null, `annotation must be strictly JSON-serializable, found issue at ${badPath}`);

    // Comment/Adjust mode: NO viewport screenshot; per-pin crops preserved and forged paths ignored
    assert.equal(annotation.source.screenshotPath, "");
    assert.equal(annotation.source.pins.length, 2);

    const [p1, p2] = annotation.source.pins;
    assert.equal(p1.tag, "button");
    assert.match(p1.screenshotPath, /^[0-9]+-[a-f0-9]+\.png$/);
    assert.match(p1.pastedShotPath, /^[0-9]+-[a-f0-9]+\.png$/);
    assert.notEqual(p1.screenshotPath, "passwd");
    assert.notEqual(p1.pastedShotPath, "shadow");
    assert.equal(p1.afterShotPath, "");
    assert.equal("stepNotes" in p1, false);
    assert.equal("redactionCount" in p1, false);

    assert.equal(p2.tag, "h1");
    assert.match(p2.screenshotPath, /^[0-9]+-[a-f0-9]+\.png$/);
    assert.match(p2.afterShotPath, /^[0-9]+-[a-f0-9]+\.png$/);

    // Context text omits Viewport screenshot and includes pin crops + afterShot + pastedShot
    const promptText = annotation.content[0].text;
    assert.equal(promptText.includes("Viewport screenshot:"), false);
    assert.ok(promptText.includes("Screenshot (cropped around the target):"));
    assert.ok(promptText.includes("After screenshot (cropped around the target):"));
    assert.ok(promptText.includes("User-provided image:"));
  } finally {
    await new Promise((resolve) => server.close(resolve));
    resetPendingState();
  }
});

test("/redline-send attaches ONLY pin crop in Comment/Adjust mode and attaches full viewport screenshot in Draw mode", async () => {
  resetPendingState();
  const registeredCommands = new Map();
  const savedImages = [];
  const followups = [];
  const cleanups = [];

  const mockCtx = {
    agents: null,
    effect(fn) {
      cleanups.push(fn);
    },
    connection: { fetch: { register() {} } },
    systemPrompt: { section() {} },
    on() {},
    commands: {
      register(cmd) {
        registeredCommands.set(cmd.name, cmd);
      },
    },
    attachments: {
      async saveImage(img) {
        savedImages.push(img);
        return { id: `att-${savedImages.length}`, name: img.name, mediaType: img.mediaType };
      },
    },
  };

  await apply(mockCtx);
  try {
    const cmd = registeredCommands.get("redline-send");
    assert.ok(cmd, "redline-send command must be registered");

    const server = await startServer({ port: 0 });
    const base = `http://127.0.0.1:${server.port}`;
    try {
      // 1) Comment mode: screenshot is null, only pin crop is attached
      const commentSubmit = await fetch(`${base}/.lr/bridge`, {
        method: "POST",
        headers: { "content-type": "application/json", origin: base },
        body: JSON.stringify({
          type: "annotations.submit",
          payload: {
            pageUrl: "http://127.0.0.1:3000/test",
            pageTitle: "Comment Page",
            screenshot: null,
            annotations: [
              {
                id: "send-comment-1",
                kind: "comment",
                tag: "section",
                selector: "section.pricing",
                comment: "Align pricing cards",
                shot: TINY_PNG_DATA_URL,
              },
            ],
          },
        }),
      });
      assert.equal(commentSubmit.status, 200);

      const commentRes = await cmd.handler({
        agent: {
          id: "sess-cmd-comment",
          followup(msg) {
            followups.push(msg);
          },
        },
        rawInput: "Please prioritize mobile",
      });
      assert.equal(commentRes.kind, "success");
      assert.equal(followups.length, 1);
      const commentMsg = followups[0];
      assert.equal(findNonJsonSerializablePath(commentMsg), null);
      assert.equal(commentMsg.source.screenshotPath, "");
      assert.match(commentMsg.source.pins[0].screenshotPath, /^[0-9]+-[a-f0-9]+\.png$/);
      const commentImageParts = commentMsg.content.filter((c) => c.type === "image");
      assert.equal(commentImageParts.length, 1);
      assert.equal(commentImageParts[0].attachment.name, "live-review-pin-1.png");

      // 2) Draw mode: full viewport sketch screenshot is sent and deduplicated cleanly
      const drawSubmit = await fetch(`${base}/.lr/bridge`, {
        method: "POST",
        headers: { "content-type": "application/json", origin: base },
        body: JSON.stringify({
          type: "annotations.submit",
          payload: {
            pageUrl: "http://127.0.0.1:3000/test",
            pageTitle: "Draw Page",
            screenshot: TINY_JPEG_DATA_URL,
            annotations: [
              {
                id: "send-draw-1",
                kind: "draw",
                tag: "canvas",
                selector: "canvas:drawing",
                comment: "Move CTA left",
                shot: TINY_JPEG_DATA_URL,
              },
            ],
          },
        }),
      });
      assert.equal(drawSubmit.status, 200);

      const drawRes = await cmd.handler({
        agent: {
          id: "sess-cmd-draw",
          followup(msg) {
            followups.push(msg);
          },
        },
        rawInput: "",
      });
      assert.equal(drawRes.kind, "success");
      assert.equal(followups.length, 2);
      const drawMsg = followups[1];
      assert.equal(findNonJsonSerializablePath(drawMsg), null);
      assert.match(drawMsg.source.screenshotPath, /^[0-9]+-[a-f0-9]+\.jpg$/);
      assert.ok(drawMsg.content[0].text.includes("Viewport screenshot:"));
      assert.equal(drawMsg.content[0].text.includes("Screenshot (cropped around the target):"), false);
      const drawImageParts = drawMsg.content.filter((c) => c.type === "image");
      assert.equal(drawImageParts.length, 1);
      assert.equal(drawImageParts[0].attachment.name, "live-review-viewport.jpg");
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  } finally {
    for (const fn of cleanups) {
      try {
        const stop = fn();
        if (typeof stop === "function") stop();
      } catch {}
    }
    resetPendingState();
  }
});

test("capture helpers compute union group rects, scrolled crop bounds, and sanitize modern CSS color functions", () => {
  const elA = { getBoundingClientRect: () => ({ left: 100, top: 200, right: 260, bottom: 260, width: 160, height: 60 }) };
  const elB = { getBoundingClientRect: () => ({ left: 220, top: 240, right: 420, bottom: 340, width: 200, height: 100 }) };
  const union = computeElementGroupRect([elA, elB]);
  assert.deepEqual(union, { left: 100, top: 200, right: 420, bottom: 340, width: 320, height: 140 });

  const bounds = computeCropBounds(
    union,
    { width: 1440, height: 900, scrollX: 0, scrollY: 500, docWidth: 1440, docHeight: 2400 },
    { padding: 72 }
  );
  assert.equal(bounds.cropX, 28);
  assert.equal(bounds.cropY, 628);
  assert.equal(bounds.cropW, 464);
  assert.equal(bounds.cropH, 284);
  assert.equal(bounds.offsetX, 72);
  assert.equal(bounds.offsetY, 72);
  assert.deepEqual(bounds.viewportRect, { x: 100, y: 200, w: 320, h: 140, padding: 72 });

  const modernCss = "background: oklch(0.65 0.21 25); color: color-mix(in oklch, oklch(0.9 0.05 240) 80%, transparent);";
  const sanitized = sanitizeCssTextForHtml2Canvas(modernCss);
  assert.equal(/\b(?:oklch|color-mix)\s*\(/i.test(sanitized), false);
});

test("overlay store normalizes host capture settings (screenshot, cropPad, captureQuality, captureTimeout)", () => {
  const patched = normalizeSettingsPatch(DEFAULT_SETTINGS, {
    screenshot: false,
    cropPad: 120,
    captureQuality: "alta",
    captureTimeout: 25,
  });
  assert.equal(patched.screenshot, false);
  assert.equal(patched.cropPad, 120);
  assert.equal(patched.captureQuality, "alta");
  assert.equal(patched.capturePreset, "crisp");
  assert.equal(patched.captureTimeout, 25);

  const clamped = normalizeSettingsPatch(DEFAULT_SETTINGS, {
    cropPad: 999,
    captureTimeout: -5,
    captureQuality: "leve",
  });
  assert.equal(clamped.cropPad, 200);
  assert.equal(clamped.captureTimeout, 0);
  assert.equal(clamped.capturePreset, "fast");
  assert.equal(settingsEqual(patched, clamped), false);
});

test("lib/client.js preserves DeepSeek Harness card & bridge contracts and gates viewport capture to Draw mode", async () => {
  const rootDir = path.dirname(fileURLToPath(import.meta.url));
  const clientSrc = await readFile(path.join(rootDir, "client.js"), "utf8");
  assert.ok(clientSrc.includes("function RedlineAnnotationsCard"), "RedlineAnnotationsCard must remain intact");
  assert.ok(clientSrc.includes("function redlineNodeDefinition"), "redlineNodeDefinition must remain intact");
  assert.ok(clientSrc.includes("function captureWebviewNativeFrame"), "native webview.capturePage bridge handler must be wired");
  assert.ok(clientSrc.includes('message?.type === "capture.viewport"'), "drainBridge must intercept capture.viewport natively");
  assert.ok(clientSrc.includes("function enrichSubmitWithNativeCapture"), "native webview capturePage enrichment must be wired");
  assert.ok(clientSrc.includes("const needsViewport = hasDrawPin &&"), "native viewport capture must only run for Draw mode");
  assert.ok(clientSrc.includes("pin.screenshotPath !== viewportName"), "RedlineAnnotationsCard must avoid duplicating draw viewport shot");
  assert.ok(clientSrc.includes("afterShotPath"), "RedlineAnnotationsCard must support afterShotPath");
  assert.ok(clientSrc.includes("payload.deferShotEnrich === true"), "optimistic submit must bypass blocking native enrichment");
  assert.ok(clientSrc.includes("notifyPendingChanged()"), "bridge submits must notify PendingCommentsCard immediately");
});

test("formatContext never renders 'Target selector: undefined' or empty 'Target: <>' for normalized pins", () => {
  const ctxWithValidPin = formatContext({
    pageUrl: "http://127.0.0.1:3000/demo",
    pageTitle: "Demo",
    pins: [
      {
        index: 1,
        kind: "comment",
        tag: "button",
        selector: "main > section > button.cta",
        comment: "Fix padding",
      },
    ],
  });
  assert.ok(ctxWithValidPin.text.includes("Target: <button>"));
  assert.ok(ctxWithValidPin.text.includes("Target selector: main > section > button.cta"));
  assert.equal(ctxWithValidPin.text.includes("Target selector: undefined"), false);

  const ctxWithMissingSelector = formatContext({
    pageUrl: "http://127.0.0.1:3000/demo",
    pageTitle: "Demo",
    pins: [
      {
        index: 2,
        kind: "style",
        tag: "",
        selector: undefined,
        comment: "Tweak margin",
      },
    ],
  });
  assert.equal(ctxWithMissingSelector.text.includes("Target selector: undefined"), false);
  assert.equal(ctxWithMissingSelector.text.includes("undefined"), false);
});

test("/.lr/bridge handles capture.viewport gracefully (HTTP 200) and still rejects unknown bridge types", async () => {
  const server = await startServer({ port: 0 });
  const base = `http://127.0.0.1:${server.port}`;
  try {
    const capRes = await fetch(`${base}/.lr/bridge`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: base },
      body: JSON.stringify({
        type: "capture.viewport",
        payload: {
          pageUrl: `${base}/demo`,
          rect: { x: 10, y: 10, width: 200, height: 100 },
          viewport: { width: 1280, height: 800, dpr: 1 },
          quality: 84,
          timeoutMs: 800,
        },
      }),
    });
    assert.equal(capRes.status, 200);
    const capJson = await capRes.json();
    assert.equal(capJson.ok, true);
    assert.equal(findNonJsonSerializablePath(capJson), null);

    const badRes = await fetch(`${base}/.lr/bridge`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: base },
      body: JSON.stringify({ type: "nosuch.message", payload: {} }),
    });
    assert.equal(badRes.status, 400);
    const badJson = await badRes.json();
    assert.equal(badJson.ok, false);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("DeepSeek Harness client mode: sequential features (style -> submit + did-start-loading re-injection -> repro -> audit -> draw) all load cleanly", async () => {
  const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const clientPath = path.join(rootDir, "lib", "client.js");
  const overlaySrc = await readFile(path.join(rootDir, "lib", "overlay.js"), "utf8");
  const bridgeSrc = await readFile(path.join(rootDir, "lib", "bridge.js"), "utf8");
  const chunkSources = {
    style: await readFile(path.join(rootDir, "lib", "chunks", "style.js"), "utf8"),
    repro: await readFile(path.join(rootDir, "lib", "chunks", "repro.js"), "utf8"),
    audit: await readFile(path.join(rootDir, "lib", "chunks", "audit.js"), "utf8"),
    draw: await readFile(path.join(rootDir, "lib", "chunks", "draw.js"), "utf8"),
  };

  // Simulated guest page with a live runtime + mounted #dsh-redline-host after initial boot
  const registeredMods = Object.create(null);
  const registeredChunks = new Set();
  const initialRuntime = {
    register(name, modMap) {
      if (modMap) Object.assign(registeredMods, modMap);
      registeredChunks.add(name);
    },
    hasChunk: (name) => registeredChunks.has(name),
    hasModule: (id) => Boolean(registeredMods[id]),
    req: (id) => registeredMods[id],
    loadedChunks: registeredChunks,
    locales: Object.create(null),
  };

  const guestWindow = { __LR__: {} };
  let hostMounted = false;
  const guestSandbox = {
    window: guestWindow,
    document: {
      readyState: "complete",
      getElementById(id) {
        return id === "dsh-redline-host" && hostMounted ? { id } : null;
      },
    },
    localStorage: makeLocalStorage(),
    setTimeout,
    clearTimeout,
    console: { log() {}, warn() {}, error() {}, info() {} },
  };
  guestSandbox.globalThis = guestSandbox;
  vm.createContext(guestSandbox);

  const listeners = {};
  let bundleExecutions = 0;
  class FakeWebview {}
  const webview = new FakeWebview();
  webview.dataset = { liveReviewWired: undefined };
  webview.getAttribute = (name) => (name === "src" ? "https://app.example/" : null);
  webview.getURL = () => "https://app.example/";
  webview.addEventListener = (type, handler) => {
    listeners[type] = handler;
  };
  webview.executeJavaScript = async (code) => {
    if (code.includes("window.__LR__ = Object.assign")) {
      bundleExecutions += 1;
      if (bundleExecutions === 1) {
        // First injection: execute prefix + real bridge.js, then simulate live mounted overlay + runtime
        const overlayOffset = code.indexOf("(function () {\n  \"use strict\";");
        const prefixAndBridge = overlayOffset > 0 ? code.slice(0, overlayOffset) : code;
        vm.runInContext(prefixAndBridge, guestSandbox, { filename: "initial-bridge.js" });
        guestWindow.__LR_LOADED__ = true;
        guestSandbox.__LR_RUNTIME__ = initialRuntime;
        hostMounted = true;
        return null;
      }
      // Subsequent re-injections execute the FULL real bundle (prefix + bridge.js + built overlay.js)
      vm.runInContext(code, guestSandbox, { filename: `reinject-${bundleExecutions}.js` });
      return null;
    }
    return vm.runInContext(code, guestSandbox, { filename: "guest-eval.js" });
  };

  const documentStub = {
    createElement: () => ({ style: {}, dataset: {}, setAttribute() {}, appendChild() {}, remove() {} }),
    head: { appendChild() {} },
    body: { appendChild() {} },
    documentElement: {},
    readyState: "complete",
    querySelector: () => null,
    querySelectorAll: (selector) => (typeof selector === "string" && selector.includes("webview") ? [webview] : []),
    addEventListener() {},
    removeEventListener() {},
  };

  const intervals = [];
  const { module } = loadClientModule(clientPath, {
    react: createReactStub().React,
    localStorage: makeLocalStorage(),
    document: documentStub,
    sandbox: {
      Element: FakeWebview,
      MutationObserver: class { observe() {} },
      setInterval: (fn, ms) => {
        const id = setInterval(fn, ms);
        intervals.push(id);
        return id;
      },
      clearInterval,
    },
    console: { log() {}, warn() {}, error() {}, info() {}, debug() {} },
    fetch: async (url) => {
      const target = String(url);
      if (target.includes("/api/dsh-redline.secret")) return jsonResponse({ ok: true, secret: "s".repeat(64) });
      if (target.endsWith("/.lr/health")) return jsonResponse({ ok: true, name: "dsh-redline", port: 47477 });
      if (target.endsWith("/.lr/settings")) return jsonResponse({ ok: true, settings: { lang: "pt", screenshot: true } });
      if (target.endsWith("/.lr/overlay.js")) return new Response(overlaySrc, { status: 200, headers: { "content-type": "text/javascript" } });
      if (target.endsWith("/.lr/bridge.js")) return new Response(bridgeSrc, { status: 200, headers: { "content-type": "text/javascript" } });
      for (const [name, src] of Object.entries(chunkSources)) {
        if (target.endsWith(`/.lr/chunks/${name}.js`)) {
          return new Response(src, { status: 200, headers: { "content-type": "text/javascript" } });
        }
      }
      if (target.endsWith("/.lr/bridge")) return jsonResponse({ ok: true, count: 1 });
      return jsonResponse({ ok: true });
    },
  });

  try {
    const client = fakeClientCtx({});
    module.apply(client.ctx);
    client.resolve();
    listeners["dom-ready"]?.();
    await waitFor(() => bundleExecutions >= 1 && guestWindow.__LR_BRIDGE__?.mode === "client", 4000);

    // 1. User opens Style Workbench ("ajustar") and submits a card
    const styleRes = await guestWindow.__LR_BRIDGE__.send("chunk.load", { name: "style" });
    assert.equal(styleRes.ok, true);
    assert.equal(initialRuntime.hasChunk("style"), true);
    assert.equal(initialRuntime.hasModule("ui/style-inspector.js"), true);

    const submitRes = await guestWindow.__LR_BRIDGE__.send("annotations.submit", {
      pageUrl: "https://app.example/",
      annotations: [{ id: "pin-1", kind: "style", selector: "button.cta" }],
    });
    assert.equal(submitRes.ok, true);

    // 2. Simulate Electron subframe / html2canvas iframe firing did-start-loading -> recovery re-injection
    listeners["did-start-loading"]?.();
    await waitFor(() => bundleExecutions >= 2, 4000);
    assert.equal(
      guestSandbox.__LR_RUNTIME__,
      initialRuntime,
      "recovery re-injection must preserve the live __LR_RUNTIME__ instance"
    );

    // 3. User now opens Repro, A11y Audit, and Draw Studio sequentially — ALL must succeed
    const reproRes = await guestWindow.__LR_BRIDGE__.send("chunk.load", { name: "repro" });
    assert.equal(reproRes.ok, true);
    assert.equal(initialRuntime.hasChunk("repro"), true);
    assert.equal(initialRuntime.hasModule("core/repro-recorder.js"), true);

    const auditRes = await guestWindow.__LR_BRIDGE__.send("chunk.load", { name: "audit" });
    assert.equal(auditRes.ok, true);
    assert.equal(initialRuntime.hasChunk("audit"), true);
    assert.equal(initialRuntime.hasModule("ui/audit-drawer.js"), true);

    const drawRes = await guestWindow.__LR_BRIDGE__.send("chunk.load", { name: "draw" });
    assert.equal(drawRes.ok, true);
    assert.equal(initialRuntime.hasChunk("draw"), true);
    assert.equal(initialRuntime.hasModule("ui/draw-studio.js"), true);
  } finally {
    for (const id of intervals) clearInterval(id);
  }
});

