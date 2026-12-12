import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const SRC_ROOT = path.join(ROOT, "src", "overlay");
const CHUNKS_DIR = path.join(ROOT, "lib", "chunks");

// Lightweight core loaded upfront: dock + reticle + pins + pin commenting/inspector/ledger + chunk loader
const CORE_MODULES = [
  "core/chunk-loader.js",
  "core/hotkeys.js",
  "core/i18n.js",
  "core/component-source.js",
  "core/dom.js",
  "core/handoff-context.js",
  "core/geometry.js",
  "core/color-a11y.js",
  "core/css-engine.js",
  "core/state-simulator.js",
  "core/native-capture.js",
  "core/capture.js",
  "core/repro-meta.js",
  "core/baseline-diff.js",
  "core/reference-overlay.js",
  "core/store.js",
  "core/dock-layout.js",
  "core/raf.js",
  "core/layout-cache.js",
  "ui/icons.js",
  "ui/dom-builder.js",
  "ui/toasts.js",
  "ui/reticle.js",
  "ui/magnetic-dock.js",
  "ui/dock.js",
  "ui/pins.js",
  "ui/pin-ledger.js",
  "ui/composer.js",
  "ui/pin-inspector.js",
  "index.js",
];

// Heavy feature modules loaded strictly on demand when activated
const FEATURE_CHUNKS = {
  draw: [
    "core/draw-snap.js",
    "core/draw-engine.js",
    "core/draw-surface.js",
    "ui/draw-studio.js",
  ],
  audit: [
    "core/audit-engine.js",
    "core/time-slice.js",
    "ui/audit-drawer.js",
  ],
  tour: [
    "core/hyperframes.js",
    "ui/tour.js",
  ],
  style: [
    "core/workbench-engine.js",
    "ui/style-inspector.js",
  ],
  repro: [
    "core/repro-recorder.js",
    "ui/repro-card.js",
  ],
  diff: [
    "ui/visual-diff.js",
  ],
  reference: [
    "ui/reference-overlay.js",
  ],
};

const LOCALE_MAP = [
  ["en", "locale/en.json"],
  ["pt", "locale/pt-BR.json"],
  ["es", "locale/es.json"],
  ["fr", "locale/fr.json"],
  ["de", "locale/de.json"],
  ["ja", "locale/ja.json"],
  ["zh", "locale/zh-CN.json"],
  ["ru", "locale/ru.json"],
];

function resolveId(fromId, spec) {
  const baseDir = path.posix.dirname(fromId);
  return path.posix.normalize(path.posix.join(baseDir, spec));
}

function transformModule(id, source) {
  let code = source.replace(/\r\n/g, "\n");
  const exported = [];
  const deps = [];

  code = code.replace(
    /^import\s*\{([\s\S]*?)\}\s*from\s*["']([^"']+)["'];?/gm,
    (_match, names, spec) => {
      const targetId = resolveId(id, spec);
      deps.push(targetId);
      const destructured = names
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .map((part) => part.replace(/\s+as\s+/g, ": "))
        .join(", ");
      return `const { ${destructured} } = __req(${JSON.stringify(targetId)});`;
    }
  );

  code = code.replace(/^export\s+(async\s+)?function\s+([A-Za-z0-9_$]+)\s*\(/gm, (_m, asyncKw, name) => {
    exported.push(name);
    return `${asyncKw || ""}function ${name}(`;
  });

  code = code.replace(/^export\s+(const|let)\s+([A-Za-z0-9_$]+)\s*=/gm, (_m, kw, name) => {
    exported.push(name);
    return `${kw} ${name} =`;
  });

  const exportFooter = exported.map((name) => `  exports.${name} = ${name};`).join("\n");
  return {
    id,
    deps,
    body: `  __mods[${JSON.stringify(id)}] = function(__req, exports) {\n${code}\n${exportFooter}\n  };`,
  };
}

function compactCss(raw) {
  return raw
    .replace(/\r\n/g, "\n")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .join("\n");
}

function loadLocaleDict(relPath) {
  const raw = JSON.parse(readFileSync(path.join(ROOT, relPath), "utf8"));
  const cleaned = { ...raw };
  delete cleaned.meta;
  return cleaned;
}

function buildModuleSet(moduleIds, allowedDepsSet, label) {
  const transformed = moduleIds.map((id) => {
    const fullPath = path.join(SRC_ROOT, ...id.split("/"));
    const src = readFileSync(fullPath, "utf8");
    return transformModule(id, src);
  });

  for (const mod of transformed) {
    for (const dep of mod.deps) {
      if (!allowedDepsSet.has(dep)) {
        throw new Error(`Invalid dependency in ${label}: "${mod.id}" imports "${dep}" which is not in ${label} or core.`);
      }
    }
  }

  return transformed.map((m) => m.body).join("\n\n");
}

const css = compactCss(readFileSync(path.join(SRC_ROOT, "styles", "redline.css"), "utf8"));
const coreSet = new Set(CORE_MODULES);
const bundledCoreModules = buildModuleSet(CORE_MODULES, coreSet, "core");

const enEntry = LOCALE_MAP.find(([k]) => k === "en");
const coreLocales = { en: loadLocaleDict(enEntry[1]) };

const coreOutput = `(function () {
  "use strict";
  if (
    typeof window !== "undefined" &&
    window.__LR_LOADED__ === true &&
    globalThis.__LR_RUNTIME__ &&
    typeof globalThis.__LR_RUNTIME__.register === "function" &&
    (typeof document === "undefined" || document.getElementById("dsh-redline-host") !== null)
  ) {
    return;
  }
  const __mods = Object.create(null);
  const __cache = Object.create(null);
  const __loadedChunks = new Set();
  const __locales = Object.create(null);

  function __req(id) {
    if (__cache[id]) return __cache[id];
    const fn = __mods[id];
    if (!fn) throw new Error("Redline module not found: " + id);
    const exports = Object.create(null);
    __cache[id] = exports;
    fn(__req, exports);
    return exports;
  }

  function __registerChunk(chunkName, modMap, extra) {
    if (modMap && typeof modMap === "object") {
      for (const id of Object.keys(modMap)) {
        if (!__mods[id]) __mods[id] = modMap[id];
      }
    }
    if (extra && extra.locales && typeof extra.locales === "object") {
      for (const lang of Object.keys(extra.locales)) {
        __locales[lang] = extra.locales[lang];
      }
    }
    if (typeof chunkName === "string" && chunkName !== "") {
      __loadedChunks.add(chunkName);
    }
  }

  const __runtime = {
    register: __registerChunk,
    hasChunk(name) {
      return __loadedChunks.has(name);
    },
    hasModule(id) {
      return Boolean(__mods[id]);
    },
    req: __req,
    loadedChunks: __loadedChunks,
    locales: __locales,
  };
  globalThis.__LR_RUNTIME__ = __runtime;

  if (Array.isArray(globalThis.__LR_PENDING_CHUNKS__)) {
    for (const pending of globalThis.__LR_PENDING_CHUNKS__) {
      if (Array.isArray(pending)) {
        __registerChunk(pending[0], pending[1], pending[2]);
      }
    }
    globalThis.__LR_PENDING_CHUNKS__.length = 0;
  }

${bundledCoreModules}

  const REDLINE_CSS = ${JSON.stringify(css)};
  const UI_LOCALES = ${JSON.stringify(coreLocales)};
  for (const lang of Object.keys(UI_LOCALES)) {
    __locales[lang] = UI_LOCALES[lang];
  }
  const entry = __req("index.js");
  entry.bootRedlineOverlay({ cssText: REDLINE_CSS, locales: __locales });
})();
`;

new vm.Script(coreOutput, { filename: "lib/overlay.js" });

mkdirSync(CHUNKS_DIR, { recursive: true });
const outPath = path.join(ROOT, "lib", "overlay.js");
writeFileSync(outPath, coreOutput, "utf8");

const chunkSummary = [];

for (const [chunkName, moduleIds] of Object.entries(FEATURE_CHUNKS)) {
  const allowedDeps = new Set([...CORE_MODULES, ...moduleIds]);
  const bundledChunk = buildModuleSet(moduleIds, allowedDeps, `chunk:${chunkName}`);
  const chunkOutput = `(function () {
  "use strict";
  const __mods = Object.create(null);

${bundledChunk}

  const __rt = globalThis.__LR_RUNTIME__;
  if (__rt && typeof __rt.register === "function") {
    __rt.register(${JSON.stringify(chunkName)}, __mods);
  } else {
    (globalThis.__LR_PENDING_CHUNKS__ = globalThis.__LR_PENDING_CHUNKS__ || []).push([${JSON.stringify(chunkName)}, __mods]);
  }
})();
`;
  const relFile = `lib/chunks/${chunkName}.js`;
  new vm.Script(chunkOutput, { filename: relFile });
  writeFileSync(path.join(CHUNKS_DIR, `${chunkName}.js`), chunkOutput, "utf8");
  chunkSummary.push(`${chunkName}=${(chunkOutput.length / 1024).toFixed(1)}KB`);
}

for (const [lang, relPath] of LOCALE_MAP) {
  if (lang === "en") continue;
  const chunkName = `locale-${lang}`;
  const dict = loadLocaleDict(relPath);
  const chunkOutput = `(function () {
  "use strict";
  const __locales = ${JSON.stringify({ [lang]: dict })};
  const __rt = globalThis.__LR_RUNTIME__;
  if (__rt && typeof __rt.register === "function") {
    __rt.register(${JSON.stringify(chunkName)}, null, { locales: __locales });
  } else {
    (globalThis.__LR_PENDING_CHUNKS__ = globalThis.__LR_PENDING_CHUNKS__ || []).push([${JSON.stringify(chunkName)}, null, { locales: __locales }]);
  }
})();
`;
  const relFile = `lib/chunks/${chunkName}.js`;
  new vm.Script(chunkOutput, { filename: relFile });
  writeFileSync(path.join(CHUNKS_DIR, `${chunkName}.js`), chunkOutput, "utf8");
  chunkSummary.push(`${chunkName}=${(chunkOutput.length / 1024).toFixed(1)}KB`);
}

console.log(
  `lib/overlay.js core built: ${coreOutput.length} chars (${(coreOutput.length / 1024).toFixed(1)}KB, ${CORE_MODULES.length} core modules, css ${css.length} chars)`
);
console.log(`lib/chunks built (${chunkSummary.length} chunks): ${chunkSummary.join(", ")}`);
