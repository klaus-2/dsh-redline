// SPDX-License-Identifier: MIT
// On-demand lazy chunk loader for heavy Redline overlay modules, locales, and vendored html2canvas.
// Supports both Direct mode (<script src>) and Electron Client mode (CSP-safe bridge executeJavaScript).

export const FEATURE_CHUNKS = Object.freeze([
  "draw",
  "audit",
  "tour",
  "style",
  "repro",
  "diff",
  "reference",
]);

export const LOCALE_CHUNKS = Object.freeze([
  "locale-pt",
  "locale-es",
  "locale-fr",
  "locale-de",
  "locale-ja",
  "locale-zh",
  "locale-ru",
]);

export const VENDOR_CHUNKS = Object.freeze(["html2canvas"]);

export const ALLOWED_CHUNK_NAMES = Object.freeze([
  ...FEATURE_CHUNKS,
  ...LOCALE_CHUNKS,
  ...VENDOR_CHUNKS,
]);

const ALLOWED_SET = new Set(ALLOWED_CHUNK_NAMES);

export function isAllowedChunkName(name) {
  return typeof name === "string" && ALLOWED_SET.has(name);
}

export function chunkUrlFor(name, apiBase = "") {
  if (!isAllowedChunkName(name)) return null;
  const base = String(apiBase || "").replace(/\/+$/, "");
  if (name === "html2canvas") {
    return `${base}/.lr/vendor/html2canvas.min.js`;
  }
  return `${base}/.lr/chunks/${name}.js`;
}

export function localeChunkNameFor(lang) {
  const normalized = String(lang || "").toLowerCase();
  if (!normalized || normalized === "en") return null;
  const candidate = `locale-${normalized}`;
  return ALLOWED_SET.has(candidate) ? candidate : null;
}

/**
 * Resolves the shared overlay runtime registry installed by lib/overlay.js (or a custom test stub).
 */
export function getOverlayRuntime(env = globalThis) {
  return env && env.__LR_RUNTIME__ && typeof env.__LR_RUNTIME__.register === "function"
    ? env.__LR_RUNTIME__
    : null;
}

/**
 * Creates a deduplicated, CSP-resilient on-demand chunk loader.
 */
export function createChunkLoader(options = {}) {
  const env = options.env || globalThis;
  const runtime = options.runtime || getOverlayRuntime(env);
  const bridge = options.bridge || null;
  const apiBase = String(options.apiBase || "").replace(/\/+$/, "");
  const timeoutMs =
    Number.isFinite(options.timeoutMs) && options.timeoutMs > 0 ? options.timeoutMs : 15000;
  const onLocaleLoaded = typeof options.onLocaleLoaded === "function" ? options.onLocaleLoaded : null;

  const inFlight = new Map();
  const loadedLocal = new Set();

  function isLoaded(name) {
    if (!isAllowedChunkName(name)) return false;
    if (name === "html2canvas") {
      return typeof env?.window?.html2canvas === "function" || typeof env?.html2canvas === "function";
    }
    if (runtime && typeof runtime.hasChunk === "function" && runtime.hasChunk(name)) {
      return true;
    }
    return loadedLocal.has(name);
  }

  function hasModule(moduleId) {
    if (!runtime || typeof runtime.hasModule !== "function") return false;
    return Boolean(runtime.hasModule(moduleId));
  }

  function requireModule(moduleId) {
    if (!runtime || typeof runtime.req !== "function") {
      throw new Error(`Overlay runtime unavailable for module: ${moduleId}`);
    }
    return runtime.req(moduleId);
  }

  function loadViaScriptTag(name) {
    const doc = env?.document;
    const url = chunkUrlFor(name, apiBase);
    if (!doc || !url) return Promise.resolve(false);

    return new Promise((resolve) => {
      let settled = false;
      let timer = null;
      const script = doc.createElement("script");
      script.src = url;
      script.async = true;
      script.setAttribute("data-lr-chunk", name);

      const finish = (ok) => {
        if (settled) return;
        settled = true;
        if (timer !== null) {
          clearTimeout(timer);
          timer = null;
        }
        script.onload = null;
        script.onerror = null;
        if (script.parentNode) {
          try {
            script.parentNode.removeChild(script);
          } catch {
            // Ignore cleanup errors
          }
        }
        resolve(Boolean(ok));
      };

      timer = setTimeout(() => finish(isLoaded(name)), timeoutMs);
      script.onload = () => {
        const ok = name === "html2canvas" ? isLoaded(name) : isLoaded(name) || true;
        if (ok) loadedLocal.add(name);
        finish(ok);
      };
      script.onerror = () => finish(false);

      const target = doc.head || doc.documentElement || doc.body;
      if (!target) {
        finish(false);
        return;
      }
      target.appendChild(script);
    });
  }

  async function loadViaClientBridge(name) {
    if (!bridge || typeof bridge.send !== "function") return false;
    try {
      const res = await bridge.send("chunk.load", { name });
      if (res && res.ok !== false) {
        if (name !== "html2canvas" || isLoaded(name)) {
          loadedLocal.add(name);
          return true;
        }
      }
      return isLoaded(name);
    } catch {
      return false;
    }
  }

  async function load(name) {
    if (!isAllowedChunkName(name)) return false;
    if (isLoaded(name)) return true;

    const existing = inFlight.get(name);
    if (existing) return existing;

    const task = (async () => {
      const preferClientBridge = Boolean(
        bridge && bridge.mode === "client" && typeof bridge.send === "function"
      );

      let ok = false;
      if (preferClientBridge) {
        ok = await loadViaClientBridge(name);
        // Fallback to script tag only if client bridge did not handle chunk.load
        if (!ok && env?.document) {
          ok = await loadViaScriptTag(name);
        }
      } else {
        ok = await loadViaScriptTag(name);
      }

      if (ok && name.startsWith("locale-") && onLocaleLoaded && runtime?.locales) {
        const lang = name.slice("locale-".length);
        const dict = runtime.locales[lang];
        if (dict) onLocaleLoaded(lang, dict);
      }
      return ok;
    })();

    inFlight.set(name, task);
    try {
      return await task;
    } finally {
      inFlight.delete(name);
    }
  }

  async function loadModule(chunkName, moduleId) {
    if (hasModule(moduleId)) {
      return requireModule(moduleId);
    }
    const ok = await load(chunkName);
    if (!ok || !hasModule(moduleId)) return null;
    return requireModule(moduleId);
  }

  async function loadLocale(lang) {
    const chunkName = localeChunkNameFor(lang);
    if (!chunkName) return true;
    return load(chunkName);
  }

  return {
    isLoaded,
    hasModule,
    requireModule,
    load,
    loadModule,
    loadLocale,
    getLoadedChunks() {
      const names = new Set(loadedLocal);
      if (runtime && runtime.loadedChunks) {
        for (const n of runtime.loadedChunks) names.add(n);
      }
      if (isLoaded("html2canvas")) names.add("html2canvas");
      return Array.from(names);
    },
  };
}
