// SPDX-License-Identifier: MIT
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import {
  FEATURE_CHUNKS,
  LOCALE_CHUNKS,
  ALLOWED_CHUNK_NAMES,
  isAllowedChunkName,
  chunkUrlFor,
  localeChunkNameFor,
  createChunkLoader,
} from "./chunk-loader.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");

function createFakeRuntime() {
  const mods = Object.create(null);
  const loadedChunks = new Set();
  const locales = Object.create(null);
  return {
    register(name, modMap, extra) {
      if (modMap) Object.assign(mods, modMap);
      if (extra?.locales) Object.assign(locales, extra.locales);
      loadedChunks.add(name);
    },
    hasChunk(name) {
      return loadedChunks.has(name);
    },
    hasModule(id) {
      return Boolean(mods[id]);
    },
    req(id) {
      if (!mods[id]) throw new Error(`missing module: ${id}`);
      return mods[id];
    },
    loadedChunks,
    locales,
  };
}

function createFakeDom(onScriptAppended) {
  const appended = [];
  const head = {
    appendChild(node) {
      node.parentNode = head;
      appended.push(node);
      onScriptAppended(node);
      return node;
    },
    removeChild(node) {
      node.parentNode = null;
      node.removed = true;
    },
  };
  return {
    appended,
    document: {
      head,
      createElement(tag) {
        const attrs = Object.create(null);
        return {
          tagName: tag.toUpperCase(),
          src: "",
          async: false,
          onload: null,
          onerror: null,
          parentNode: null,
          removed: false,
          setAttribute(k, v) {
            attrs[k] = v;
          },
          getAttribute(k) {
            return attrs[k] ?? null;
          },
        };
      },
    },
  };
}

test("chunk-loader: strict allowlist blocks unknown and traversal chunk names", () => {
  assert.equal(isAllowedChunkName("draw"), true);
  assert.equal(isAllowedChunkName("audit"), true);
  assert.equal(isAllowedChunkName("tour"), true);
  assert.equal(isAllowedChunkName("html2canvas"), true);
  assert.equal(isAllowedChunkName("locale-pt"), true);
  assert.equal(isAllowedChunkName("../index"), false);
  assert.equal(isAllowedChunkName("audit.js"), false);
  assert.equal(isAllowedChunkName("evil"), false);
  assert.equal(isAllowedChunkName(""), false);

  assert.equal(chunkUrlFor("audit", "http://127.0.0.1:47477/"), "http://127.0.0.1:47477/.lr/chunks/audit.js");
  assert.equal(chunkUrlFor("html2canvas", ""), "/.lr/vendor/html2canvas.min.js");
  assert.equal(chunkUrlFor("../secret", ""), null);

  assert.equal(localeChunkNameFor("en"), null);
  assert.equal(localeChunkNameFor("pt"), "locale-pt");
  assert.equal(localeChunkNameFor("JA"), "locale-ja");
  assert.equal(localeChunkNameFor("xx"), null);
});

test("chunk-loader: direct mode deduplicates concurrent loads, cleans up script tag, and resolves module", async () => {
  const runtime = createFakeRuntime();
  const fakeDom = createFakeDom((script) => {
    setTimeout(() => {
      runtime.register("audit", { "ui/audit-drawer.js": { createAuditDrawer: () => "ok" } });
      script.onload();
    }, 5);
  });

  const loader = createChunkLoader({
    env: { document: fakeDom.document, window: {} },
    runtime,
    apiBase: "http://127.0.0.1:3000",
  });

  const [m1, m2] = await Promise.all([
    loader.loadModule("audit", "ui/audit-drawer.js"),
    loader.loadModule("audit", "ui/audit-drawer.js"),
  ]);

  assert.equal(fakeDom.appended.length, 1);
  assert.equal(fakeDom.appended[0].src, "http://127.0.0.1:3000/.lr/chunks/audit.js");
  assert.equal(fakeDom.appended[0].removed, true);
  assert.equal(m1.createAuditDrawer(), "ok");
  assert.equal(m1, m2);
  assert.equal(loader.isLoaded("audit"), true);
});

test("chunk-loader: client mode injects chunks and html2canvas via CSP-safe bridge without DOM script tags", async () => {
  const runtime = createFakeRuntime();
  const fakeWin = {};
  const fakeDom = createFakeDom(() => {
    throw new Error("should not inject DOM script tags when client bridge succeeds");
  });
  const sent = [];
  const bridge = {
    mode: "client",
    async send(type, payload) {
      sent.push({ type, payload });
      if (payload.name === "draw") {
        runtime.register("draw", { "ui/draw-studio.js": { createDrawStudio: () => "drawn" } });
        return { ok: true, name: "draw" };
      }
      if (payload.name === "html2canvas") {
        fakeWin.html2canvas = () => Promise.resolve(null);
        return { ok: true, name: "html2canvas" };
      }
      return { ok: false };
    },
  };

  const loader = createChunkLoader({
    env: { document: fakeDom.document, window: fakeWin },
    runtime,
    bridge,
  });

  const drawMod = await loader.loadModule("draw", "ui/draw-studio.js");
  assert.equal(drawMod.createDrawStudio(), "drawn");

  const h2cOk = await loader.load("html2canvas");
  assert.equal(h2cOk, true);
  assert.equal(loader.isLoaded("html2canvas"), true);
  assert.deepEqual(sent, [
    { type: "chunk.load", payload: { name: "draw" } },
    { type: "chunk.load", payload: { name: "html2canvas" } },
  ]);
});

test("chunk-loader: locale chunk triggers onLocaleLoaded callback and retries cleanly after failure", async () => {
  const runtime = createFakeRuntime();
  let attempts = 0;
  const loadedLocales = [];
  const fakeDom = createFakeDom((script) => {
    attempts += 1;
    setTimeout(() => {
      if (attempts === 1) {
        script.onerror();
      } else {
        runtime.register("locale-pt", null, { locales: { pt: { comment: "Comentar" } } });
        script.onload();
      }
    }, 2);
  });

  const loader = createChunkLoader({
    env: { document: fakeDom.document, window: {} },
    runtime,
    onLocaleLoaded: (lang, dict) => loadedLocales.push({ lang, dict }),
  });

  assert.equal(await loader.loadLocale("pt"), false);
  assert.equal(await loader.loadLocale("pt"), true);
  assert.equal(attempts, 2);
  assert.deepEqual(loadedLocales, [{ lang: "pt", dict: { comment: "Comentar" } }]);
});

test("built overlay bundle separates heavy modules and non-English locales into valid lazy chunks", () => {
  const corePath = path.join(ROOT, "lib", "overlay.js");
  assert.equal(existsSync(corePath), true, "lib/overlay.js must exist");
  const coreSrc = readFileSync(corePath, "utf8");

  // Core bundle must be dramatically smaller than the original 1.28 MB monolith (~50% reduction)
  assert.ok(
    coreSrc.length < 700_000,
    `Expected core lib/overlay.js < 700KB, got ${(coreSrc.length / 1024).toFixed(1)}KB`
  );

  // Heavy modules must NOT be statically embedded in core
  const forbiddenInCore = [
    '"ui/draw-studio.js"',
    '"ui/audit-drawer.js"',
    '"ui/tour.js"',
    '"ui/style-inspector.js"',
    '"core/repro-recorder.js"',
    '"ui/repro-card.js"',
    '"ui/visual-diff.js"',
    '"ui/reference-overlay.js"',
  ];
  for (const modId of forbiddenInCore) {
    assert.equal(
      coreSrc.includes(`__mods[${modId}]`),
      false,
      `Heavy module ${modId} must not be embedded in core lib/overlay.js`
    );
  }

  // Every feature and locale chunk must exist and parse cleanly as valid JS
  for (const name of [...FEATURE_CHUNKS, ...LOCALE_CHUNKS]) {
    const chunkFile = path.join(ROOT, "lib", "chunks", `${name}.js`);
    assert.equal(existsSync(chunkFile), true, `Missing chunk file: lib/chunks/${name}.js`);
    const chunkSrc = readFileSync(chunkFile, "utf8");
    assert.ok(chunkSrc.length > 50, `Chunk ${name} should be non-empty`);
    assert.doesNotThrow(() => new vm.Script(chunkSrc, { filename: `lib/chunks/${name}.js` }));
  }

  assert.equal(ALLOWED_CHUNK_NAMES.length, FEATURE_CHUNKS.length + LOCALE_CHUNKS.length + 1);
});
