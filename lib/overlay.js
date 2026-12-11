(function () {
  "use strict";
  const __mods = Object.create(null);
  const __cache = Object.create(null);
  function __req(id) {
    if (__cache[id]) return __cache[id];
    const fn = __mods[id];
    if (!fn) throw new Error("Redline module not found: " + id);
    const exports = Object.create(null);
    __cache[id] = exports;
    fn(__req, exports);
    return exports;
  }

  __mods["core/hotkeys.js"] = function(__req, exports) {
// SPDX-License-Identifier: MIT
// Canonical keyboard shortcut parser, matcher, keycap formatter, and editable-target shield.

const MODIFIER_ORDER = ["ctrl", "alt", "shift", "meta"];
const MODIFIER_LABELS = { ctrl: "Ctrl", alt: "Alt", shift: "Shift", meta: "Meta" };
const KEY_RE = /^[a-z0-9]$/i;
const MAX_SPEC_LEN = 32;

function parseHotkey(spec) {
  if (typeof spec !== "string" || spec.length === 0 || spec.length > 32) return undefined;
  const parts = spec.split("+").map((p) => p.trim()).filter(Boolean);
  if (parts.length === 0) return undefined;
  const rawKey = parts[parts.length - 1];
  if (!/^[a-z0-9]$/i.test(rawKey)) return undefined;
  const order = ["ctrl", "alt", "shift", "meta"];
  const rawMods = parts.slice(0, -1).map((m) => m.toLowerCase());
  const modSet = new Set(rawMods);
  if (modSet.size !== rawMods.length) return undefined;
  for (const mod of modSet) {
    if (!order.includes(mod)) return undefined;
  }
  return {
    key: rawKey.toLowerCase(),
    modifiers: order.filter((m) => modSet.has(m)),
  };
}

function normalizeEventKey(event, hasModifiers) {
  const produced = String(event?.key ?? "").toLowerCase();
  if (!hasModifiers && /^[a-z0-9]$/.test(produced)) return produced;
  const code = String(event?.code ?? "");
  const letter = /^Key([A-Za-z])$/.exec(code);
  if (letter) return letter[1].toLowerCase();
  const digit = /^(?:Digit|Numpad)(\d)$/.exec(code);
  if (digit) return digit[1];
  return produced;
}

function hotkeyMatches(event, hotkeySpec) {
  const parsed = typeof hotkeySpec === "string" ? parseHotkey(hotkeySpec) : hotkeySpec;
  if (!parsed) return false;
  if (Boolean(event?.ctrlKey) !== parsed.modifiers.includes("ctrl")) return false;
  if (Boolean(event?.altKey) !== parsed.modifiers.includes("alt")) return false;
  if (Boolean(event?.shiftKey) !== parsed.modifiers.includes("shift")) return false;
  if (Boolean(event?.metaKey) !== parsed.modifiers.includes("meta")) return false;
  return normalizeEventKey(event, parsed.modifiers.length > 0) === parsed.key;
}

function formatHotkey(hotkeySpec, fallback = "") {
  const parsed = typeof hotkeySpec === "string" ? parseHotkey(hotkeySpec) : hotkeySpec;
  if (!parsed) return String(fallback).toUpperCase();
  const mods = parsed.modifiers.map((m) => MODIFIER_LABELS[m] ?? m);
  return [...mods, parsed.key.toUpperCase()].join("+");
}

function isEditableEventTarget(event) {
  const path = typeof event?.composedPath === "function" ? event.composedPath() : [event?.target];
  for (const node of path) {
    if (!node || typeof node !== "object") continue;
    const tag = typeof node.tagName === "string" ? node.tagName.toUpperCase() : "";
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
    if (node.isContentEditable === true) return true;
  }
  return false;
}

  exports.parseHotkey = parseHotkey;
  exports.normalizeEventKey = normalizeEventKey;
  exports.hotkeyMatches = hotkeyMatches;
  exports.formatHotkey = formatHotkey;
  exports.isEditableEventTarget = isEditableEventTarget;
  };

  __mods["core/i18n.js"] = function(__req, exports) {
// SPDX-License-Identifier: MIT
// Lightweight 8-language translator and Web Speech dictation locale resolver.

const SUPPORTED_LANGUAGES = ["en", "pt", "es", "fr", "de", "ja", "zh", "ru"];

function resolveUiLanguage(raw, navigatorLang = "en") {
  if (typeof raw === "string" && SUPPORTED_LANGUAGES.includes(raw)) return raw;
  const probe = String(raw && raw !== "auto" ? raw : navigatorLang || "en").toLowerCase();
  if (probe.startsWith("pt")) return "pt";
  if (probe.startsWith("es")) return "es";
  if (probe.startsWith("fr")) return "fr";
  if (probe.startsWith("de")) return "de";
  if (probe.startsWith("ja")) return "ja";
  if (probe.startsWith("zh")) return "zh";
  if (probe.startsWith("ru")) return "ru";
  return "en";
}

function dictateLocale(lang, navigatorLang = "en-US") {
  if (lang === "pt") return "pt-BR";
  if (lang === "es") return "es-ES";
  if (lang === "fr") return "fr-FR";
  if (lang === "de") return "de-DE";
  if (lang === "ja") return "ja-JP";
  if (lang === "zh") return "zh-CN";
  if (lang === "ru") return "ru-RU";
  if (lang === "en") return "en-US";
  return navigatorLang || "en-US";
}

function interpolate(template, vars) {
  if (typeof template !== "string") return "";
  if (!vars || typeof vars !== "object") return template;
  return template.replace(/\{(\w+)\}/g, (match, key) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : match
  );
}

function createTranslator(dictionaries, initialLang = "auto", navLang) {
  const browserLang =
    navLang || (typeof navigator !== "undefined" && navigator.language ? navigator.language : "en");
  let activeLang = resolveUiLanguage(initialLang, browserLang);

  function t(key, fallbackOrVars, maybeVars) {
    const dict = dictionaries[activeLang] ?? dictionaries.en ?? {};
    const enDict = dictionaries.en ?? {};
    const fallbackStr = typeof fallbackOrVars === "string" ? fallbackOrVars : key;
    const vars = typeof fallbackOrVars === "string" ? maybeVars : fallbackOrVars;
    const raw = Object.prototype.hasOwnProperty.call(dict, key)
      ? dict[key]
      : Object.prototype.hasOwnProperty.call(enDict, key)
        ? enDict[key]
        : fallbackStr;
    return interpolate(raw, vars);
  }

  t.setLang = (next, nextNav) => {
    activeLang = resolveUiLanguage(next, nextNav || browserLang);
    return activeLang;
  };
  t.getLang = () => activeLang;
  return t;
}

  exports.resolveUiLanguage = resolveUiLanguage;
  exports.dictateLocale = dictateLocale;
  exports.interpolate = interpolate;
  exports.createTranslator = createTranslator;
  exports.SUPPORTED_LANGUAGES = SUPPORTED_LANGUAGES;
  };

  __mods["core/component-source.js"] = function(__req, exports) {
// SPDX-License-Identifier: MIT
// Direct component & source-file mapping engine for React 18/19, Next.js (App/Pages/RSC),
// Vue 2/3 (Vite/Nuxt), Svelte 4/5 (SvelteKit), Astro, Web Components, and test/source attributes.
// Uses a WeakMap hover cache and bounded traversal for zero-layout, sub-millisecond hover sweeps.

const SOURCE_CACHE = typeof WeakMap === "function" ? new WeakMap() : null;

const MAX_DOM_ANCESTORS = 6;
const MAX_FIBER_HOPS = 28;
const MAX_VUE_HOPS = 16;
const MAX_SVELTE_HOPS = 12;
const MAX_STACK_ITEMS = 4;

const TEST_ID_ATTRS = ["data-testid", "data-test-id", "data-cy", "data-qa"];

const INTERNAL_COMPONENT_NAMES = new Set([
  "Fragment",
  "Suspense",
  "SuspenseList",
  "StrictMode",
  "Profiler",
  "Provider",
  "Consumer",
  "ContextProvider",
  "ContextConsumer",
  "Anonymous",
  "anonymous",
  "default",
  "Default",
  "Root",
  "ServerRoot",
  "AppRouter",
  "Router",
  "OuterLayoutRouter",
  "InnerLayoutRouter",
  "InnerScrollAndFocusHandler",
  "ScrollAndFocusHandler",
  "RenderFromTemplateContext",
  "TemplateContext",
  "SegmentBoundary",
  "SegmentViewNode",
  "LayoutRouter",
  "RedirectBoundary",
  "RedirectErrorBoundary",
  "NotFoundBoundary",
  "NotFoundErrorBoundary",
  "ErrorBoundary",
  "ErrorBoundaryHandler",
  "HotReload",
  "ReactDevOverlay",
  "PathnameContextProviderAdapter",
  "SearchParamsContextProviderAdapter",
  "GlobalError",
  "ClientSegmentRoot",
  "ServerInsertedHTMLProvider",
  "HTTPAccessFallbackBoundary",
  "HTTPAccessFallbackErrorBoundary",
  "LoadingBoundary",
  "MetadataBoundary",
  "ViewportBoundary",
  "Transition",
  "TransitionGroup",
  "KeepAlive",
  "Teleport",
  "RouterView",
  "NuxtPage",
  "NuxtLayout",
  "NuxtRoot",
  "ClientOnly",
]);

const INTERNAL_PATH_RE =
  /(?:^|\/)(?:node_modules|@vite|@react-refresh|@id|__vite-browser-external|webpack\/runtime|next\/dist|react-dom|react\/cjs|scheduler\/cjs)\//i;

const SRC_ROOT_RE = /^.*\/(src\/.+)$/;
const TOP_ROOT_RE = /^.*\/((?:app|pages|routes|packages|apps)\/.+)$/;
const SUB_ROOT_RE = /(?:^|\/)((?:components|views|layouts|features|modules|widgets|sections|screens|islands|lib)\/.+)$/;

function safeGet(obj, key) {
  if (!obj || (typeof obj !== "object" && typeof obj !== "function")) return undefined;
  try {
    return obj[key];
  } catch {
    return undefined;
  }
}

function safeAttr(el, name) {
  const getter = safeGet(el, "getAttribute");
  if (typeof getter !== "function") return "";
  try {
    const val = getter.call(el, name);
    return typeof val === "string" ? val.trim() : "";
  } catch {
    return "";
  }
}

function toPosInt(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return null;
  return Math.floor(num);
}

function isUserComponentName(name) {
  if (typeof name !== "string") return false;
  const trimmed = name.trim();
  if (!trimmed || trimmed.length > 80) return false;
  if (trimmed.startsWith("_") || trimmed.startsWith("$")) return false;
  if (INTERNAL_COMPONENT_NAMES.has(trimmed)) return false;
  if (/^(?:Proxy|Bound|Anonymous|Object|Function|Module)\b/.test(trimmed)) return false;
  if (trimmed.includes("-")) return true; // Web component / kebab component
  return /^[A-Z][A-Za-z0-9_$]*$/.test(trimmed);
}

function componentNameFromFile(filePath) {
  if (typeof filePath !== "string" || !filePath) return "";
  const clean = filePath.replace(/\\/g, "/").split(/[?#]/)[0];
  const parts = clean.split("/").filter(Boolean);
  if (!parts.length) return "";
  let stem = parts[parts.length - 1].replace(/\.(?:tsx|ts|jsx|js|mjs|cjs|vue|svelte|astro|mdx)$/i, "");
  if (/^(?:index|page|layout|route|\+page|\+layout)$/i.test(stem) && parts.length >= 2) {
    const parent = parts[parts.length - 2].replace(/^\[+|\]+$/g, "");
    if (parent && parent !== "src" && parent !== "components") {
      stem = `${parent}-${stem.replace(/^\+/, "")}`;
    }
  }
  const normalized = stem
    .replace(/^\+/, "")
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .map((seg) => seg[0].toUpperCase() + seg.slice(1))
    .join("");
  return isUserComponentName(normalized) ? normalized : "";
}

function normalizeSourcePath(rawPath) {
  if (typeof rawPath !== "string") return "";
  let s = rawPath.trim();
  if (!s) return "";

  // Strip surrounding parens or quotes if leaked from stack frames
  s = s.replace(/^[(["'`]+|[)\]"'`]+$/g, "");
  // Strip query string and hash (e.g., ?t=1700000000&v=abc)
  s = s.replace(/[?#].*$/, "");
  // Normalize slashes
  s = s.replace(/\\/g, "/");

  // Strip bundler / runtime prefixes (Turbopack, Webpack, RSC, Vite, file://, http://)
  s = s
    .replace(/^rsc:\/\/React\/[^/]+\//i, "")
    .replace(/^webpack-internal:\/\/\/(?:\([^)]*\)\/)?/i, "")
    .replace(/^webpack:\/\/[^/]*\//i, "")
    .replace(/^turbopack:\/\/\/(?:\[[^\]]+\]\/)?/i, "")
    .replace(/^vite-fs:\//i, "")
    .replace(/^about:\/\/React\/[^/]+\//i, "")
    .replace(/^file:\/\/\/?/i, "")
    .replace(/^https?:\/\/[^/]+\//i, "")
    .replace(/^\/?@fs\//i, "")
    .replace(/^\[project\]\//i, "")
    .replace(/^\(app-pages-browser\)\//i, "")
    .replace(/^\(ssr\)\//i, "")
    .replace(/^\(rsc\)\//i, "")
    .replace(/^\.\//, "");

  // Decode URI-encoded spaces/brackets safely
  try {
    if (s.includes("%")) s = decodeURIComponent(s);
  } catch {
    /* keep raw */
  }

  // Collapse redundant slashes
  s = s.replace(/\/{2,}/g, "/").replace(/^\/+/, "");

  // Ignore internal runtime/vendor paths
  if (!s || INTERNAL_PATH_RE.test(s) || /^_next\/static\/chunks\/(?:webpack|main|framework|polyfills)/i.test(s)) {
    return "";
  }

  // Strip drive letters or machine workspace roots down to repo-relative path
  const prefixed = `/${s}`;
  const srcMatch = SRC_ROOT_RE.exec(prefixed);
  if (srcMatch) return srcMatch[1];
  const topMatch = TOP_ROOT_RE.exec(prefixed);
  if (topMatch) return topMatch[1];
  const subMatch = SUB_ROOT_RE.exec(s);
  if (subMatch) return subMatch[1];

  // Strip leading Windows drive or home/workspace directory prefixes
  s = s.replace(/^[A-Za-z]:\//, "");
  const segments = s.split("/").filter(Boolean);
  if (segments.length > 4) {
    return segments.slice(-3).join("/");
  }
  return segments.join("/");
}

function basenameOfPath(filePath) {
  if (typeof filePath !== "string" || !filePath) return "";
  const clean = filePath.replace(/\\/g, "/");
  const idx = clean.lastIndexOf("/");
  return idx >= 0 ? clean.slice(idx + 1) : clean;
}

function parseLocationString(raw) {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  // Matches path:line:col or path:line (preserving Windows C:\...)
  const match = /^(.+?):(\d+)(?::(\d+))?$/.exec(trimmed);
  if (match) {
    const file = normalizeSourcePath(match[1]);
    if (!file) return null;
    return {
      file,
      line: toPosInt(match[2]),
      column: toPosInt(match[3]),
    };
  }
  const file = normalizeSourcePath(trimmed);
  return file ? { file, line: null, column: null } : null;
}

// Parse React 19 _debugStack (Error or string) across V8, Firefox, Safari, Turbopack, Webpack, Vite
function parseDebugStack(debugStack) {
  const stackText =
    typeof debugStack === "string"
      ? debugStack
      : typeof safeGet(debugStack, "stack") === "string"
        ? safeGet(debugStack, "stack")
        : "";
  if (!stackText) return null;

  const lines = stackText.split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line === "Error" || line.startsWith("Error:")) continue;
    // Skip React internal fake frame markers
    if (line.includes("react_stack_bottom_frame") || line.includes("jsxDEV") || line.includes("createElementWithValidation")) {
      continue;
    }

    let fnName = "";
    let locPart = "";

    // V8: "at Button (http://localhost:3000/src/components/Button.tsx:42:13)"
    // V8 bare: "at http://localhost:3000/src/components/Button.tsx:42:13"
    const v8Named = /^at\s+([^\s(]+)\s+\((.+)\)$/.exec(line);
    if (v8Named) {
      fnName = v8Named[1].replace(/^(?:Object\.|exports\.|__WEBPACK_DEFAULT_EXPORT__)/, "");
      locPart = v8Named[2];
    } else {
      const v8Bare = /^at\s+(.+)$/.exec(line);
      if (v8Bare) {
        locPart = v8Bare[1];
      } else {
        // Firefox / Safari: "Button@http://localhost:3000/src/components/Button.tsx:42:13"
        const ffMatch = /^([^@]*)@(.+)$/.exec(line);
        if (ffMatch) {
          fnName = ffMatch[1].trim();
          locPart = ffMatch[2].trim();
        }
      }
    }

    if (!locPart) continue;
    const locMatch = /^(.+?):(\d+):(\d+)$/.exec(locPart) || /^(.+?):(\d+)$/.exec(locPart);
    if (!locMatch) continue;

    const rawUrl = locMatch[1];
    if (INTERNAL_PATH_RE.test(rawUrl)) continue;
    const file = normalizeSourcePath(rawUrl);
    if (!file) continue;

    const cleanFn = fnName.replace(/^async\s+/, "").split(".").pop() || "";
    return {
      file,
      line: toPosInt(locMatch[2]),
      column: toPosInt(locMatch[3]),
      component: isUserComponentName(cleanFn) ? cleanFn : "",
      rawUrl,
    };
  }
  return null;
}

function unwrapReactTypeName(type) {
  if (!type) return "";
  if (typeof type === "function") {
    return safeGet(type, "displayName") || safeGet(type, "name") || "";
  }
  if (typeof type === "object") {
    const direct = safeGet(type, "displayName") || safeGet(type, "name");
    if (typeof direct === "string" && direct) return direct;
    // React.forwardRef -> type.render
    const render = safeGet(type, "render");
    if (render) {
      const rName = safeGet(render, "displayName") || safeGet(render, "name");
      if (typeof rName === "string" && rName) return rName;
    }
    // React.memo -> type.type
    const inner = safeGet(type, "type");
    if (inner) return unwrapReactTypeName(inner);
  }
  return "";
}

function readFiberDebugLocation(fiber) {
  if (!fiber || typeof fiber !== "object") return null;

  // 1. React 18 & dev plugins: _debugSource
  const dbg = safeGet(fiber, "_debugSource");
  if (dbg && typeof dbg === "object") {
    const rawFile = safeGet(dbg, "fileName");
    const file = normalizeSourcePath(rawFile);
    if (file) {
      return {
        file,
        line: toPosInt(safeGet(dbg, "lineNumber")),
        column: toPosInt(safeGet(dbg, "columnNumber")),
        rawUrl: typeof rawFile === "string" ? rawFile : "",
      };
    }
  }

  // 2. React 19 RSC ReactComponentInfo: debugLocation { fileName, lineNumber, columnNumber } or debugStack
  const dbgLoc = safeGet(fiber, "debugLocation");
  if (dbgLoc && typeof dbgLoc === "object") {
    const rawFile = safeGet(dbgLoc, "fileName") || safeGet(dbgLoc, "file");
    const file = normalizeSourcePath(rawFile);
    if (file) {
      return {
        file,
        line: toPosInt(safeGet(dbgLoc, "lineNumber") ?? safeGet(dbgLoc, "line")),
        column: toPosInt(safeGet(dbgLoc, "columnNumber") ?? safeGet(dbgLoc, "column")),
        rawUrl: typeof rawFile === "string" ? rawFile : "",
      };
    }
  }

  // 3. React 19: _debugStack / debugStack (Error with V8/FF/Safari stack trace)
  const dbgStack = safeGet(fiber, "_debugStack") || safeGet(fiber, "debugStack");
  if (dbgStack) {
    const parsed = parseDebugStack(dbgStack);
    if (parsed) return parsed;
  }

  return null;
}

function isNextRuntimeHint(rawUrl, file, rsc, win) {
  if (rsc) return true;
  if (typeof rawUrl === "string" && (rawUrl.includes("/_next/") || rawUrl.includes("rsc://React/Server"))) {
    return true;
  }
  if (typeof file === "string" && /^(?:app|src\/app|pages|src\/pages)\//.test(file)) {
    return true;
  }
  if (win && typeof win === "object") {
    try {
      if (win.__NEXT_DATA__ || win.next) return true;
      if (win.document?.getElementById?.("__next")) return true;
    } catch {
      /* ignore */
    }
  }
  return false;
}

function findReactFiberOnElement(el) {
  if (!el || typeof el !== "object") return null;
  let keys;
  try {
    keys = Object.keys(el);
  } catch {
    return null;
  }
  for (let i = 0; i < keys.length; i += 1) {
    const k = keys[i];
    if (k.startsWith("__reactFiber$") || k.startsWith("__reactInternalInstance$")) {
      return safeGet(el, k) || null;
    }
  }
  return null;
}

function extractReactSource(el, win) {
  let cur = el;
  let hostFiber = null;
  for (let d = 0; cur && d < MAX_DOM_ANCESTORS; d += 1) {
    hostFiber = findReactFiberOnElement(cur);
    if (hostFiber) break;
    cur = safeGet(cur, "parentElement");
  }
  if (!hostFiber) return null;

  let location = readFiberDebugLocation(hostFiber);
  let component = "";
  let rsc = false;
  const stack = [];
  const seenStack = new Set();

  const pushStack = (name) => {
    if (!isUserComponentName(name) || seenStack.has(name)) return;
    seenStack.add(name);
    if (!component) component = name;
    if (stack.length < MAX_STACK_ITEMS) stack.push(name);
  };

  // First follow _debugOwner chain (captures exact logical author component + React 19 RSC ReactComponentInfo)
  let owner = safeGet(hostFiber, "_debugOwner");
  let ownerHops = 0;
  while (owner && ownerHops < MAX_FIBER_HOPS) {
    const env = safeGet(owner, "env");
    if (typeof env === "string" && /server/i.test(env)) rsc = true;

    const ownerName =
      unwrapReactTypeName(safeGet(owner, "type")) ||
      (typeof safeGet(owner, "name") === "string" ? safeGet(owner, "name") : "");
    pushStack(ownerName);

    if (!location) {
      const ownerLoc = readFiberDebugLocation(owner);
      if (ownerLoc) location = ownerLoc;
    }

    owner = safeGet(owner, "_debugOwner") || safeGet(owner, "owner");
    ownerHops += 1;
  }

  // Then walk fiber.return chain to fill any missing component/location/stack context
  let fiber = safeGet(hostFiber, "return");
  let hops = 0;
  while (fiber && hops < MAX_FIBER_HOPS) {
    const env = safeGet(fiber, "env");
    if (typeof env === "string" && /server/i.test(env)) rsc = true;

    const name = unwrapReactTypeName(safeGet(fiber, "type"));
    pushStack(name);

    if (!location) {
      const fibLoc = readFiberDebugLocation(fiber);
      if (fibLoc) location = fibLoc;
    }

    if (stack.length >= MAX_STACK_ITEMS && location) break;
    fiber = safeGet(fiber, "return");
    hops += 1;
  }

  if (!component && location?.component) {
    pushStack(location.component);
  }
  if (!component && location?.file) {
    const derived = componentNameFromFile(location.file);
    if (derived) pushStack(derived);
  }

  if (!component && !location) return null;

  const framework = isNextRuntimeHint(location?.rawUrl, location?.file, rsc, win) ? "next" : "react";
  return {
    framework,
    component: component || "",
    file: location?.file || "",
    line: location?.line ?? null,
    column: location?.column ?? null,
    rsc,
    stack,
  };
}

function extractVueSource(el) {
  let cur = el;
  let comp = null;
  let vue2 = null;
  let inspectorAttr = "";
  let vnodeLoc = null;

  for (let d = 0; cur && d < MAX_DOM_ANCESTORS; d += 1) {
    if (!inspectorAttr) {
      inspectorAttr = safeAttr(cur, "data-v-inspector");
    }
    if (!vnodeLoc) {
      const vnode = safeGet(cur, "__vnode") || safeGet(cur, "_vnode");
      const start = safeGet(safeGet(vnode, "loc"), "start");
      if (start && toPosInt(safeGet(start, "line"))) {
        vnodeLoc = {
          line: toPosInt(safeGet(start, "line")),
          column: toPosInt(safeGet(start, "column")),
        };
      }
    }
    const v3 = safeGet(cur, "__vueParentComponent");
    if (v3 && typeof v3 === "object") {
      comp = v3;
      break;
    }
    const v2 = safeGet(cur, "__vue__");
    if (v2 && typeof v2 === "object") {
      vue2 = v2;
      break;
    }
    cur = safeGet(cur, "parentElement");
  }

  if (!comp && !vue2 && !inspectorAttr) return null;

  let file = "";
  let line = vnodeLoc?.line ?? null;
  let column = vnodeLoc?.column ?? null;
  let component = "";
  const stack = [];
  const seen = new Set();

  const pushStack = (name) => {
    if (!isUserComponentName(name) || seen.has(name)) return;
    seen.add(name);
    if (!component) component = name;
    if (stack.length < MAX_STACK_ITEMS) stack.push(name);
  };

  if (inspectorAttr) {
    const parsed = parseLocationString(inspectorAttr);
    if (parsed) {
      file = parsed.file;
      if (parsed.line) line = parsed.line;
      if (parsed.column) column = parsed.column;
    }
  }

  if (comp) {
    let node = comp;
    let hops = 0;
    while (node && hops < MAX_VUE_HOPS) {
      const type = safeGet(node, "type");
      const rawFile = safeGet(type, "__file");
      const normFile = normalizeSourcePath(rawFile);
      if (!file && normFile) file = normFile;

      if (!line) {
        const start = safeGet(safeGet(safeGet(node, "vnode"), "loc"), "start");
        const l = toPosInt(safeGet(start, "line"));
        if (l) {
          line = l;
          column = toPosInt(safeGet(start, "column"));
        }
      }

      const explicitName =
        safeGet(type, "name") ||
        safeGet(type, "__name") ||
        safeGet(type, "displayName") ||
        componentNameFromFile(normFile);
      pushStack(explicitName);

      if (stack.length >= MAX_STACK_ITEMS && file) break;
      node = safeGet(node, "parent");
      hops += 1;
    }
  } else if (vue2) {
    let node = vue2;
    let hops = 0;
    while (node && hops < MAX_VUE_HOPS) {
      const opts = safeGet(node, "$options");
      const rawFile = safeGet(opts, "__file");
      const normFile = normalizeSourcePath(rawFile);
      if (!file && normFile) file = normFile;

      const explicitName =
        safeGet(opts, "name") ||
        safeGet(opts, "_componentTag") ||
        componentNameFromFile(normFile);
      pushStack(explicitName);

      if (stack.length >= MAX_STACK_ITEMS && file) break;
      node = safeGet(node, "$parent");
      hops += 1;
    }
  }

  if (!component && file) {
    const derived = componentNameFromFile(file);
    if (derived) pushStack(derived);
  }

  if (!component && !file) return null;

  return {
    framework: "vue",
    component,
    file,
    line,
    column,
    rsc: false,
    stack,
  };
}

function extractSvelteSource(el) {
  let cur = el;
  let meta = null;
  for (let d = 0; cur && d < MAX_DOM_ANCESTORS; d += 1) {
    const candidate = safeGet(cur, "__svelte_meta");
    if (candidate && typeof candidate === "object") {
      meta = candidate;
      break;
    }
    cur = safeGet(cur, "parentElement");
  }
  if (!meta) return null;

  let file = "";
  let line = null;
  let column = null;
  let component = "";
  const stack = [];
  const seen = new Set();

  const pushStack = (name) => {
    if (!isUserComponentName(name) || seen.has(name)) return;
    seen.add(name);
    if (!component) component = name;
    if (stack.length < MAX_STACK_ITEMS) stack.push(name);
  };

  let node = meta;
  let hops = 0;
  while (node && hops < MAX_SVELTE_HOPS) {
    const loc = safeGet(node, "loc");
    const rawFile = safeGet(loc, "file");
    const normFile = normalizeSourcePath(rawFile);
    if (!file && normFile) {
      file = normFile;
      const rawLine = safeGet(loc, "line");
      if (typeof rawLine === "number" && Number.isFinite(rawLine) && rawLine >= 0) {
        // Svelte 4/5 dev loc.line can be 0-based on line 0; normalize 0 -> 1, keep positive integers
        line = rawLine === 0 ? 1 : Math.floor(rawLine);
      }
      const rawCol = safeGet(loc, "column");
      if (typeof rawCol === "number" && Number.isFinite(rawCol) && rawCol >= 0) {
        column = rawCol === 0 ? 1 : Math.floor(rawCol);
      }
    }
    const derived = componentNameFromFile(normFile);
    if (derived) pushStack(derived);
    if (stack.length >= MAX_STACK_ITEMS && file) break;
    node = safeGet(node, "parent");
    hops += 1;
  }

  if (!component && !file) return null;

  return {
    framework: "svelte",
    component,
    file,
    line,
    column,
    rsc: false,
    stack,
  };
}

function extractAttributeSource(el) {
  let cur = el;
  for (let d = 0; cur && d < MAX_DOM_ANCESTORS; d += 1) {
    // Astro dev toolbar attributes
    const astroFile = safeAttr(cur, "data-astro-source-file");
    if (astroFile) {
      const file = normalizeSourcePath(astroFile);
      const locStr = safeAttr(cur, "data-astro-source-loc");
      const [lStr, cStr] = locStr ? locStr.split(":") : [];
      const component = safeAttr(cur, "data-component") || componentNameFromFile(file);
      return {
        framework: "astro",
        component,
        file,
        line: toPosInt(lStr),
        column: toPosInt(cStr),
        rsc: false,
        stack: component ? [component] : [],
      };
    }

    // Generic / Vite-plugin-inspector / SWC source attributes
    const inspectorPath = safeAttr(cur, "data-inspector-relative-path") || safeAttr(cur, "data-source-file");
    if (inspectorPath) {
      const file = normalizeSourcePath(inspectorPath);
      const line = toPosInt(safeAttr(cur, "data-inspector-line") || safeAttr(cur, "data-source-line"));
      const column = toPosInt(safeAttr(cur, "data-inspector-column") || safeAttr(cur, "data-source-column"));
      const component = safeAttr(cur, "data-component") || safeAttr(cur, "data-component-name") || componentNameFromFile(file);
      const fw = file.endsWith(".vue")
        ? "vue"
        : file.endsWith(".svelte")
          ? "svelte"
          : file.endsWith(".astro")
            ? "astro"
            : /\.[jt]sx$/.test(file)
              ? "react"
              : "dom";
      return {
        framework: fw,
        component,
        file,
        line,
        column,
        rsc: false,
        stack: component ? [component] : [],
      };
    }

    const combined = safeAttr(cur, "data-source") || safeAttr(cur, "data-source-loc") || safeAttr(cur, "data-loc");
    if (combined) {
      const parsed = parseLocationString(combined);
      if (parsed) {
        const component = safeAttr(cur, "data-component") || safeAttr(cur, "data-component-name") || componentNameFromFile(parsed.file);
        const fw = parsed.file.endsWith(".vue")
          ? "vue"
          : parsed.file.endsWith(".svelte")
            ? "svelte"
            : parsed.file.endsWith(".astro")
              ? "astro"
              : /\.[jt]sx$/.test(parsed.file)
                ? "react"
                : "dom";
        return {
          framework: fw,
          component,
          file: parsed.file,
          line: parsed.line,
          column: parsed.column,
          rsc: false,
          stack: component ? [component] : [],
        };
      }
    }

    const explicitComp = safeAttr(cur, "data-component") || safeAttr(cur, "data-component-name");
    if (explicitComp) {
      return {
        framework: "dom",
        component: explicitComp.slice(0, 80),
        file: "",
        line: null,
        column: null,
        rsc: false,
        stack: [explicitComp.slice(0, 80)],
      };
    }

    // Custom Element (Web Component)
    const tag = typeof safeGet(cur, "tagName") === "string" ? safeGet(cur, "tagName").toLowerCase() : "";
    if (tag.includes("-")) {
      return {
        framework: "web-component",
        component: tag,
        file: "",
        line: null,
        column: null,
        rsc: false,
        stack: [tag],
      };
    }

    cur = safeGet(cur, "parentElement");
  }
  return null;
}

function extractTestId(el) {
  if (!el) return { testId: "", testIdAttr: "" };
  for (let i = 0; i < TEST_ID_ATTRS.length; i += 1) {
    const attr = TEST_ID_ATTRS[i];
    const val = safeAttr(el, attr);
    if (val) {
      return { testId: val.slice(0, 120), testIdAttr: attr };
    }
  }
  return { testId: "", testIdAttr: "" };
}

function formatSourceLocation(file, line = null, column = null, { includeColumn = false } = {}) {
  if (!file) return "";
  if (Number.isFinite(line) && line > 0) {
    if (includeColumn && Number.isFinite(column) && column > 0) {
      return `${file}:${line}:${column}`;
    }
    return `${file}:${line}`;
  }
  return file;
}

function frameworkDisplayName(framework, rsc = false) {
  switch (framework) {
    case "next":
      return rsc ? "Next.js · RSC" : "Next.js";
    case "react":
      return rsc ? "React · RSC" : "React";
    case "vue":
      return "Vue";
    case "svelte":
      return "Svelte";
    case "astro":
      return "Astro";
    case "web-component":
      return "Web Component";
    default:
      return "";
  }
}

function formatSourceSummary(source) {
  if (!source || typeof source !== "object") return "";
  const comp = source.component ? `<${source.component}>` : "";
  const loc = source.shortLocation || source.location || "";
  if (comp && loc) return `${comp} · ${loc}`;
  if (loc) return loc;
  if (comp) return comp;
  if (source.testId) return `[${source.testIdAttr || "data-testid"}="${source.testId}"]`;
  return "";
}

function hasSourceInfo(source) {
  if (!source || typeof source !== "object") return false;
  return Boolean(source.component || source.file || source.testId);
}

function clearSourceCache(el = null) {
  if (!SOURCE_CACHE) return;
  if (el && typeof el === "object") {
    SOURCE_CACHE.delete(el);
  }
}

function inspectElementSource(el, { fresh = false, win = typeof window !== "undefined" ? window : null } = {}) {
  if (!el || typeof el !== "object") return null;

  if (!fresh && SOURCE_CACHE && SOURCE_CACHE.has(el)) {
    return SOURCE_CACHE.get(el);
  }

  let detected =
    extractReactSource(el, win) ||
    extractVueSource(el) ||
    extractSvelteSource(el) ||
    extractAttributeSource(el);

  const { testId, testIdAttr } = extractTestId(el);

  if (!detected && !testId) {
    if (SOURCE_CACHE) SOURCE_CACHE.set(el, null);
    return null;
  }

  const file = detected?.file || "";
  const shortFile = basenameOfPath(file);
  const line = detected?.line ?? null;
  const column = detected?.column ?? null;
  const location = formatSourceLocation(file, line, column, { includeColumn: false });
  const shortLocation = formatSourceLocation(shortFile, line, column, { includeColumn: false });

  const result = {
    framework: detected?.framework || "dom",
    component: detected?.component || "",
    file,
    shortFile,
    line,
    column,
    location,
    shortLocation,
    testId,
    testIdAttr,
    rsc: Boolean(detected?.rsc),
    stack: Array.isArray(detected?.stack) ? detected.stack.slice(0, MAX_STACK_ITEMS) : [],
  };

  if (SOURCE_CACHE) SOURCE_CACHE.set(el, result);
  return result;
}

  exports.componentNameFromFile = componentNameFromFile;
  exports.normalizeSourcePath = normalizeSourcePath;
  exports.basenameOfPath = basenameOfPath;
  exports.parseLocationString = parseLocationString;
  exports.parseDebugStack = parseDebugStack;
  exports.formatSourceLocation = formatSourceLocation;
  exports.frameworkDisplayName = frameworkDisplayName;
  exports.formatSourceSummary = formatSourceSummary;
  exports.hasSourceInfo = hasSourceInfo;
  exports.clearSourceCache = clearSourceCache;
  exports.inspectElementSource = inspectElementSource;
  };

  __mods["core/dom.js"] = function(__req, exports) {
// SPDX-License-Identifier: MIT
// Semantic DOM selector synthesis, ancestor trail, component detection, and Shadow DOM boundary helpers.

const { inspectElementSource } = __req("core/component-source.js");

const OVERLAY_HOST_ID = "dsh-redline-host";

const UTILITY_CLASS_RE = /^(?:css-[a-z0-9]+|sc-[a-zA-Z0-9]+|jsx-\d+|_[a-zA-Z0-9]{5,}|[a-z]{1,2}-[0-9a-z[\]/]+)$/;
const HASH_ID_RE = /^(?:[0-9a-f]{8,}|:r[0-9a-z]+:|react-.*-\d+|radix-.*|headlessui-.*)$/i;

function escapeIdent(value) {
  const str = String(value ?? "");
  if (typeof CSS !== "undefined" && typeof CSS.escape === "function") {
    return CSS.escape(str);
  }
  return str.replace(/([^\w-])/g, "\\$1");
}

function isOverlayNode(node) {
  let cur = node;
  while (cur) {
    if (cur.id === OVERLAY_HOST_ID || cur.id === "dsh-redline-ref-layer") return true;
    if (cur.dataset && (cur.dataset.dshRedlineForce === "1" || cur.dataset.dshRedlineIgnore === "1")) return true;
    const root = typeof cur.getRootNode === "function" ? cur.getRootNode() : null;
    if (root && root.host && root.host.id === OVERLAY_HOST_ID) return true;
    cur = cur.parentNode || cur.host || null;
  }
  return false;
}

function countSelectorMatches(selector, root = typeof document !== "undefined" ? document : null) {
  if (!selector || !root || typeof root.querySelectorAll !== "function") return 0;
  try {
    return root.querySelectorAll(selector).length;
  } catch {
    return 0;
  }
}

function locate(selector, root = typeof document !== "undefined" ? document : null) {
  if (!selector || !root || typeof root.querySelector !== "function") return null;
  try {
    const found = root.querySelector(selector);
    return found && !isOverlayNode(found) ? found : null;
  } catch {
    return null;
  }
}

function stableClasses(el) {
  if (!el || !el.classList) return [];
  return [...el.classList]
    .filter((c) => c && c.length <= 36 && !c.startsWith("dsh-redline-") && !UTILITY_CLASS_RE.test(c))
    .slice(0, 2);
}

function cssPath(el, root = typeof document !== "undefined" ? document : null) {
  if (!el || el.nodeType !== 1) return "";
  const tag = el.tagName.toLowerCase();

  // 1. Prefer unique data-testid / data-test-id
  for (const attr of ["data-testid", "data-test-id", "data-cy"]) {
    const val = el.getAttribute?.(attr);
    if (val && val.trim()) {
      const sel = `[${attr}="${val.replace(/"/g, '\\"')}"]`;
      if (countSelectorMatches(sel, root) === 1) return sel;
    }
  }

  // 2. Prefer semantic unique #id
  const id = el.getAttribute?.("id");
  if (id && id.trim() && !HASH_ID_RE.test(id.trim())) {
    const sel = `#${escapeIdent(id.trim())}`;
    if (countSelectorMatches(sel, root) === 1) return sel;
  }

  // 3. Build shortest unambiguous path upward
  const segments = [];
  let cur = el;
  let depth = 0;
  while (cur && cur.nodeType === 1 && depth < 7) {
    const cTag = cur.tagName.toLowerCase();
    if (cTag === "html") break;

    const cId = cur.getAttribute?.("id");
    if (cId && cId.trim() && !HASH_ID_RE.test(cId.trim())) {
      const idSeg = `#${escapeIdent(cId.trim())}`;
      segments.unshift(idSeg);
      const candidate = segments.join(" > ");
      if (countSelectorMatches(candidate, root) === 1) return candidate;
      break;
    }

    const classes = stableClasses(cur);
    let seg = classes.length > 0 ? `${cTag}.${classes.map(escapeIdent).join(".")}` : cTag;

    const parent = cur.parentElement;
    if (parent) {
      const siblings = [...parent.children].filter((s) => s.tagName === cur.tagName);
      if (siblings.length > 1) {
        const idx = siblings.indexOf(cur) + 1;
        seg = `${seg}:nth-of-type(${idx})`;
      }
    }

    segments.unshift(seg);
    const candidate = segments.join(" > ");
    if (countSelectorMatches(candidate, root) === 1) return candidate;

    if (cTag === "body") break;
    cur = parent;
    depth += 1;
  }

  return segments.join(" > ") || tag;
}

function quickLabel(el) {
  if (!el || el.nodeType !== 1) return "";
  const tag = el.tagName.toLowerCase();
  const id = el.getAttribute?.("id");
  if (id && id.trim() && !HASH_ID_RE.test(id.trim())) return `${tag}#${id.trim()}`;
  const testId = el.getAttribute?.("data-testid");
  if (testId && testId.trim()) return `${tag}[${testId.trim().slice(0, 22)}]`;
  const classes = stableClasses(el);
  if (classes.length > 0) return `${tag}.${classes[0]}`;
  const aria = el.getAttribute?.("aria-label");
  if (aria && aria.trim()) return `${tag}[${aria.trim().slice(0, 20)}]`;
  return tag;
}

function ancestorTrail(el, maxDepth = 10) {
  const trail = [];
  let cur = el?.parentElement ?? null;
  while (cur && trail.length < maxDepth) {
    const tag = cur.tagName?.toLowerCase?.() ?? "";
    if (tag === "html") break;
    if (!isOverlayNode(cur)) {
      trail.push({
        element: cur,
        label: quickLabel(cur),
        selector: cssPath(cur),
      });
    }
    if (tag === "body") break;
    cur = cur.parentElement;
  }
  return trail;
}

function detectComponentName(el) {
  const source = inspectElementSource(el);
  return source?.component || "";
}

function detectPseudos(el, getStyle = typeof getComputedStyle === "function" ? getComputedStyle : null) {
  if (!el || el.nodeType !== 1 || !getStyle) return [];
  const found = [];
  for (const pseudo of ["::before", "::after"]) {
    try {
      const cs = getStyle(el, pseudo);
      const content = cs?.content;
      if (content && content !== "none" && content !== "normal" && content !== '""' && content !== "''") {
        found.push(pseudo);
      }
    } catch {
      /* ignore */
    }
  }
  return found;
}

function elementTextSnippet(el, maxLen = 140) {
  if (!el) return "";
  const raw = String(el.innerText || el.textContent || "").replace(/\s+/g, " ").trim();
  return raw.length > maxLen ? `${raw.slice(0, maxLen - 1)}…` : raw;
}

function elementRole(el) {
  if (!el || el.nodeType !== 1) return "";
  const explicit = el.getAttribute?.("role");
  if (explicit) return explicit.trim();
  const tag = el.tagName.toLowerCase();
  const IMPLICIT = {
    a: "link",
    button: "button",
    input: "textbox",
    textarea: "textbox",
    select: "combobox",
    img: "img",
    nav: "navigation",
    main: "main",
    header: "banner",
    footer: "contentinfo",
    aside: "complementary",
    h1: "heading",
    h2: "heading",
    h3: "heading",
    h4: "heading",
  };
  return IMPLICIT[tag] || "";
}

function captureViewport(win = typeof window !== "undefined" ? window : null) {
  if (!win) return { width: 0, height: 0, scrollX: 0, scrollY: 0, dpr: 1 };
  return {
    width: Math.round(win.innerWidth || 0),
    height: Math.round(win.innerHeight || 0),
    scrollX: Math.round(win.scrollX || 0),
    scrollY: Math.round(win.scrollY || 0),
    dpr: Number((win.devicePixelRatio || 1).toFixed(2)),
  };
}

  exports.escapeIdent = escapeIdent;
  exports.isOverlayNode = isOverlayNode;
  exports.countSelectorMatches = countSelectorMatches;
  exports.locate = locate;
  exports.cssPath = cssPath;
  exports.quickLabel = quickLabel;
  exports.ancestorTrail = ancestorTrail;
  exports.detectComponentName = detectComponentName;
  exports.detectPseudos = detectPseudos;
  exports.elementTextSnippet = elementTextSnippet;
  exports.elementRole = elementRole;
  exports.captureViewport = captureViewport;
  exports.OVERLAY_HOST_ID = OVERLAY_HOST_ID;
  };

  __mods["core/geometry.js"] = function(__req, exports) {
// SPDX-License-Identifier: MIT
// Pure geometry math: collision-free popover placement, Figma spacing guides, box-model bands, angle snapping, edge clustering.

function roundPx(value) {
  return Math.round(Number(value) || 0);
}

function clampAxis(desired, size, extent, margin = 12) {
  const max = Math.max(margin, extent - size - margin);
  return Math.max(margin, Math.min(max, desired));
}

function boxOfRect(rect) {
  const left = Number(rect?.left) || 0;
  const top = Number(rect?.top) || 0;
  const width = Math.max(0, Number(rect?.width) || 0);
  const height = Math.max(0, Number(rect?.height) || 0);
  return {
    left,
    top,
    width,
    height,
    right: rect?.right != null ? Number(rect.right) : left + width,
    bottom: rect?.bottom != null ? Number(rect.bottom) : top + height,
  };
}

function placePopover(anchorRect, panelSize, viewport, margin = 14) {
  const a = boxOfRect(anchorRect);
  const pw = Math.max(120, Number(panelSize?.width) || 340);
  const ph = Math.max(100, Number(panelSize?.height) || 260);
  const vw = Math.max(320, Number(viewport?.width) || 1280);
  const vh = Math.max(320, Number(viewport?.height) || 800);
  const gap = 14;

  const spaceRight = vw - a.right - margin;
  const spaceLeft = a.left - margin;
  const spaceBottom = vh - a.bottom - margin;
  const spaceTop = a.top - margin;

  let chosen;
  if (spaceRight >= pw + gap) {
    chosen = { side: "right", x: a.right + gap, y: a.top };
  } else if (spaceLeft >= pw + gap) {
    chosen = { side: "left", x: a.left - pw - gap, y: a.top };
  } else if (spaceBottom >= ph + gap) {
    chosen = { side: "bottom", x: a.left + (a.width - pw) / 2, y: a.bottom + gap };
  } else if (spaceTop >= ph + gap) {
    chosen = { side: "top", x: a.left + (a.width - pw) / 2, y: a.top - ph - gap };
  } else if (spaceRight >= spaceLeft) {
    chosen = { side: "right", x: a.right + gap, y: a.top };
  } else {
    chosen = { side: "top", x: a.left + (a.width - pw) / 2, y: a.top - ph - gap };
  }

  return {
    left: Math.round(clampAxis(chosen.x, pw, vw, margin)),
    top: Math.round(clampAxis(chosen.y, ph, vh, margin)),
    side: chosen.side,
  };
}

function overlapCenter(start, end, otherStart, otherEnd) {
  const lo = Math.max(start, otherStart);
  const hi = Math.min(end, otherEnd);
  if (hi > lo) return (lo + hi) / 2;
  return (start + end) / 2;
}

function makeVerticalGuide(side, x, y1, y2, extStart, extEnd) {
  const from = Math.min(y1, y2);
  const to = Math.max(y1, y2);
  const distance = roundPx(to - from);
  if (distance <= 0) return null;
  const extensions = [];
  if (extStart !== undefined && extEnd !== undefined && Math.abs(extEnd - extStart) > 1) {
    extensions.push({
      axis: "h",
      x: Math.min(extStart, extEnd),
      y: y2,
      length: Math.abs(extEnd - extStart),
    });
  }
  return { side, axis: "v", x, start: from, end: to, distance, extensions };
}

function makeHorizontalGuide(side, y, x1, x2, extStart, extEnd) {
  const from = Math.min(x1, x2);
  const to = Math.max(x1, x2);
  const distance = roundPx(to - from);
  if (distance <= 0) return null;
  const extensions = [];
  if (extStart !== undefined && extEnd !== undefined && Math.abs(extEnd - extStart) > 1) {
    extensions.push({
      axis: "v",
      x: x2,
      y: Math.min(extStart, extEnd),
      length: Math.abs(extEnd - extStart),
    });
  }
  return { side, axis: "h", y, start: from, end: to, distance, extensions };
}

function measureBetween(rectA, rectB) {
  const a = boxOfRect(rectA);
  const b = boxOfRect(rectB);
  const guides = [];

  const aInsideB = a.left >= b.left && a.right <= b.right && a.top >= b.top && a.bottom <= b.bottom;
  const bInsideA = b.left >= a.left && b.right <= a.right && b.top >= a.top && b.bottom <= a.bottom;

  if (aInsideB || bInsideA) {
    const inner = aInsideB ? a : b;
    const outer = aInsideB ? b : a;
    const cx = inner.left + inner.width / 2;
    const cy = inner.top + inner.height / 2;
    for (const g of [
      makeVerticalGuide("top", cx, outer.top, inner.top),
      makeVerticalGuide("bottom", cx, inner.bottom, outer.bottom),
      makeHorizontalGuide("left", cy, outer.left, inner.left),
      makeHorizontalGuide("right", cy, inner.right, outer.right),
    ]) {
      if (g) guides.push(g);
    }
    return guides;
  }

  const cx = overlapCenter(a.left, a.right, b.left, b.right);
  const cy = overlapCenter(a.top, a.bottom, b.top, b.bottom);
  const xOverlaps = Math.min(a.right, b.right) > Math.max(a.left, b.left);
  const yOverlaps = Math.min(a.bottom, b.bottom) > Math.max(a.top, b.top);

  if (b.bottom <= a.top) {
    const g = makeVerticalGuide("top", cx, b.bottom, a.top, xOverlaps ? undefined : cx, xOverlaps ? undefined : cx < b.left ? b.left : b.right);
    if (g) guides.push(g);
  } else if (b.top >= a.bottom) {
    const g = makeVerticalGuide("bottom", cx, a.bottom, b.top, xOverlaps ? undefined : cx, xOverlaps ? undefined : cx < b.left ? b.left : b.right);
    if (g) guides.push(g);
  }

  if (b.right <= a.left) {
    const g = makeHorizontalGuide("left", cy, b.right, a.left, yOverlaps ? undefined : cy, yOverlaps ? undefined : cy < b.top ? b.top : b.bottom);
    if (g) guides.push(g);
  } else if (b.left >= a.right) {
    const g = makeHorizontalGuide("right", cy, a.right, b.left, yOverlaps ? undefined : cy, yOverlaps ? undefined : cy < b.top ? b.top : b.bottom);
    if (g) guides.push(g);
  }

  if (guides.length === 0) {
    const td = makeVerticalGuide("top", cx, a.top, b.top);
    const ld = makeHorizontalGuide("left", cy, a.left, b.left);
    if (td) guides.push(td);
    if (ld) guides.push(ld);
  }

  return guides;
}

function toSpacing(guides, targetMeta) {
  if (!Array.isArray(guides) || guides.length === 0) return null;
  const out = {
    to: targetMeta?.label || "",
    selector: targetMeta?.selector || "",
    parent: Boolean(targetMeta?.parent),
  };
  for (const g of guides) {
    if (g && g.side && Number.isFinite(g.distance)) out[g.side] = g.distance;
  }
  return out;
}

function pxNum(value) {
  const n = parseFloat(value);
  return Number.isFinite(n) ? n : 0;
}

function boxModelOf(el, getStyle = typeof getComputedStyle === "function" ? getComputedStyle : null) {
  if (!el || !getStyle) return null;
  const cs = getStyle(el);
  if (!cs) return null;
  return {
    margin: {
      top: pxNum(cs.marginTop),
      right: pxNum(cs.marginRight),
      bottom: pxNum(cs.marginBottom),
      left: pxNum(cs.marginLeft),
    },
    padding: {
      top: pxNum(cs.paddingTop),
      right: pxNum(cs.paddingRight),
      bottom: pxNum(cs.paddingBottom),
      left: pxNum(cs.paddingLeft),
    },
    border: {
      top: pxNum(cs.borderTopWidth),
      right: pxNum(cs.borderRightWidth),
      bottom: pxNum(cs.borderBottomWidth),
      left: pxNum(cs.borderLeftWidth),
    },
    display: cs.display || "",
    flexDirection: cs.flexDirection || "row",
    rowGap: pxNum(cs.rowGap),
    columnGap: pxNum(cs.columnGap),
  };
}

function marginBandsFor(box, model) {
  if (!model) return [];
  const { margin: m } = model;
  const bands = [];
  if (m.top > 0) bands.push({ kind: "margin", side: "top", value: roundPx(m.top), left: box.left, top: box.top - m.top, width: box.width, height: m.top });
  if (m.bottom > 0) bands.push({ kind: "margin", side: "bottom", value: roundPx(m.bottom), left: box.left, top: box.bottom, width: box.width, height: m.bottom });
  if (m.left > 0) bands.push({ kind: "margin", side: "left", value: roundPx(m.left), left: box.left - m.left, top: box.top, width: m.left, height: box.height });
  if (m.right > 0) bands.push({ kind: "margin", side: "right", value: roundPx(m.right), left: box.right, top: box.top, width: m.right, height: box.height });
  return bands;
}

function paddingBandsFor(box, model) {
  if (!model) return [];
  const { padding: p, border: b } = model;
  const il = box.left + b.left;
  const it = box.top + b.top;
  const iw = Math.max(0, box.width - b.left - b.right);
  const ih = Math.max(0, box.height - b.top - b.bottom);
  const bands = [];
  if (p.top > 0) bands.push({ kind: "padding", side: "top", value: roundPx(p.top), left: il, top: it, width: iw, height: p.top });
  if (p.bottom > 0) bands.push({ kind: "padding", side: "bottom", value: roundPx(p.bottom), left: il, top: it + ih - p.bottom, width: iw, height: p.bottom });
  if (p.left > 0) bands.push({ kind: "padding", side: "left", value: roundPx(p.left), left: il, top: it + p.top, width: p.left, height: Math.max(0, ih - p.top - p.bottom) });
  if (p.right > 0) bands.push({ kind: "padding", side: "right", value: roundPx(p.right), left: il + iw - p.right, top: it + p.top, width: p.right, height: Math.max(0, ih - p.top - p.bottom) });
  return bands;
}

function gapBandsFor(el, model) {
  if (!el || !model) return [];
  if (!model.display.includes("flex") && !model.display.includes("grid")) return [];
  if (model.rowGap <= 0 && model.columnGap <= 0) return [];
  const children = [...el.children]
    .map((c) => boxOfRect(c.getBoundingClientRect()))
    .filter((r) => r.width > 0 && r.height > 0);
  if (children.length < 2) return [];
  const bands = [];
  for (let i = 0; i < children.length - 1 && bands.length < 24; i += 1) {
    const a = children[i];
    const b = children[i + 1];
    const sameRow = Math.min(a.bottom, b.bottom) > Math.max(a.top, b.top);
    if (sameRow && b.left > a.right && model.columnGap > 0) {
      const gapW = b.left - a.right;
      if (gapW <= model.columnGap + 4) {
        bands.push({
          kind: "gap",
          side: "column",
          value: roundPx(gapW),
          left: a.right,
          top: Math.max(a.top, b.top),
          width: gapW,
          height: Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top),
        });
      }
    } else if (!sameRow && b.top > a.bottom && model.rowGap > 0) {
      const gapH = b.top - a.bottom;
      if (gapH <= model.rowGap + 4) {
        bands.push({
          kind: "gap",
          side: "row",
          value: roundPx(gapH),
          left: Math.min(a.left, b.left),
          top: a.bottom,
          width: Math.max(a.right, b.right) - Math.min(a.left, b.left),
          height: gapH,
        });
      }
    }
  }
  return bands;
}

function snapAngle(from, to, stepDeg = 15) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.001) return { x: to.x, y: to.y };
  const stepRad = (stepDeg * Math.PI) / 180;
  const snapped = Math.round(Math.atan2(dy, dx) / stepRad) * stepRad;
  return {
    x: from.x + Math.cos(snapped) * dist,
    y: from.y + Math.sin(snapped) * dist,
  };
}

function clusterEdgePins(entries, viewport, margin = 20) {
  const clusters = [];
  const vw = viewport.width || 1280;
  const vh = viewport.height || 800;
  const offscreen = [];

  for (const entry of entries) {
    const { x, y, pin } = entry;
    if (x >= 0 && x <= vw && y >= 0 && y <= vh) continue;
    let side = "bottom";
    let cx = clampAxis(x, 42, vw, margin);
    let cy = clampAxis(y, 28, vh, margin);
    if (y < 0) {
      side = "top";
      cy = margin;
    } else if (y > vh) {
      side = "bottom";
      cy = vh - 40 - margin;
    } else if (x < 0) {
      side = "left";
      cx = margin;
    } else {
      side = "right";
      cx = vw - 48 - margin;
    }
    offscreen.push({ side, x: cx, y: cy, pins: [pin] });
  }

  for (const item of offscreen) {
    const existing = clusters.find((c) => c.side === item.side && Math.hypot(c.x - item.x, c.y - item.y) < 46);
    if (existing) existing.pins.push(item.pins[0]);
    else clusters.push(item);
  }
  return clusters;
}

const ALL_DOCK_SLOTS = [
  "bottom-center",
  "bottom-left",
  "bottom-right",
  "top-center",
  "top-left",
  "top-right",
];

function computeDockRect(dockPos, dockSize, viewport, margin = 16) {
  const vw = Math.max(320, Number(viewport?.width) || 1280);
  const vh = Math.max(240, Number(viewport?.height) || 800);
  const rawW = Math.max(120, Number(dockSize?.width) || 460);
  const width = Math.min(rawW, Math.max(120, vw - margin * 2));
  const height = Math.max(36, Number(dockSize?.height) || 48);

  const isTop = String(dockPos || "").startsWith("top");
  const isLeft = String(dockPos || "").endsWith("left");
  const isRight = String(dockPos || "").endsWith("right");

  const left = isLeft
    ? margin
    : isRight
      ? Math.max(margin, vw - width - margin)
      : Math.max(margin, (vw - width) / 2);

  const top = isTop ? margin : Math.max(margin, vh - height - margin);

  return {
    left: Math.round(left),
    top: Math.round(top),
    width: Math.round(width),
    height: Math.round(height),
  };
}

function pickBestDock(point, dockSize, viewport, currentDock = "bottom-center", margin = 16) {
  const vw = Math.max(320, Number(viewport?.width) || 1280);
  const vh = Math.max(240, Number(viewport?.height) || 800);
  const px = Number(point?.x) || 0;
  const py = Number(point?.y) || 0;
  const hysteresis = 26;

  let best = null;
  for (const slot of ALL_DOCK_SLOTS) {
    const isTop = slot.startsWith("top");
    const isLeft = slot.endsWith("left");
    const isRight = slot.endsWith("right");
    const anchorX = isLeft ? vw * 0.18 : isRight ? vw * 0.82 : vw * 0.5;
    const anchorY = isTop ? vh * 0.16 : vh * 0.84;
    const anchorDist = Math.hypot(px - anchorX, py - anchorY);
    const score = slot === currentDock ? Math.max(0, anchorDist - hysteresis) : anchorDist;
    if (!best || score < best.score) {
      best = { dock: slot, score };
    }
  }

  const rect = computeDockRect(best.dock, dockSize, { width: vw, height: vh }, margin);
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const distance = Math.hypot(px - cx, py - cy);
  const magnetRadius = 260;
  const magnetStrength = Math.max(0, Math.min(1, 1 - distance / magnetRadius));

  return {
    dock: best.dock,
    rect,
    distance: Math.round(distance),
    magnetStrength: Number(magnetStrength.toFixed(3)),
  };
}

function stepDockTilt(currentTilt, dx, dtMs, reducedMotion = false) {
  if (reducedMotion) return 0;
  const REF_DT = 1000 / 60;
  const stepDt = dtMs > 0 ? Math.min(100, Math.max(1, dtMs)) : REF_DT;
  const dtNorm = stepDt / REF_DT;
  const targetTilt = Math.max(-2.2, Math.min(2.2, (dx / dtNorm) * 0.14));
  const decay = Math.pow(0.72, dtNorm);
  const next = currentTilt * decay + targetTilt * (1 - decay);
  return Math.abs(next) < 0.04 ? 0 : next;
}


  exports.roundPx = roundPx;
  exports.clampAxis = clampAxis;
  exports.boxOfRect = boxOfRect;
  exports.placePopover = placePopover;
  exports.measureBetween = measureBetween;
  exports.toSpacing = toSpacing;
  exports.boxModelOf = boxModelOf;
  exports.marginBandsFor = marginBandsFor;
  exports.paddingBandsFor = paddingBandsFor;
  exports.gapBandsFor = gapBandsFor;
  exports.snapAngle = snapAngle;
  exports.clusterEdgePins = clusterEdgePins;
  exports.computeDockRect = computeDockRect;
  exports.pickBestDock = pickBestDock;
  exports.stepDockTilt = stepDockTilt;
  };

  __mods["core/color-a11y.js"] = function(__req, exports) {
// SPDX-License-Identifier: MIT
// WCAG 2.1 contrast math, binary-search minimal color auto-fix, image telemetry, and element accessibility auditor.

function parseColor(value) {
  if (!value || typeof value !== "string") return null;
  const str = value.trim().toLowerCase();
  if (str === "transparent") return { r: 0, g: 0, b: 0, a: 0 };

  if (str.startsWith("#")) {
    const hex = str.slice(1);
    if (hex.length === 3 || hex.length === 4) {
      const r = parseInt(hex[0] + hex[0], 16);
      const g = parseInt(hex[1] + hex[1], 16);
      const b = parseInt(hex[2] + hex[2], 16);
      const a = hex.length === 4 ? parseInt(hex[3] + hex[3], 16) / 255 : 1;
      if ([r, g, b].every(Number.isFinite)) return { r, g, b, a };
    } else if (hex.length === 6 || hex.length === 8) {
      const r = parseInt(hex.slice(0, 2), 16);
      const g = parseInt(hex.slice(2, 4), 16);
      const b = parseInt(hex.slice(4, 6), 16);
      const a = hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1;
      if ([r, g, b].every(Number.isFinite)) return { r, g, b, a };
    }
    return null;
  }

  const m = /^rgba?\(\s*([\d.]+)\s*[,\s]\s*([\d.]+)\s*[,\s]\s*([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/.exec(str);
  if (m) {
    const r = Math.max(0, Math.min(255, Math.round(Number(m[1]))));
    const g = Math.max(0, Math.min(255, Math.round(Number(m[2]))));
    const b = Math.max(0, Math.min(255, Math.round(Number(m[3]))));
    let a = 1;
    if (m[4] !== undefined) {
      a = m[4].endsWith("%") ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
    }
    if ([r, g, b, a].every(Number.isFinite)) return { r, g, b, a: Math.max(0, Math.min(1, a)) };
  }
  return null;
}

function hexOf(color) {
  if (!color) return "#000000";
  const toHex = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
  return `#${toHex(color.r)}${toHex(color.g)}${toHex(color.b)}`;
}

function blendColor(base, target, amount) {
  const t = Math.max(0, Math.min(1, amount));
  return {
    r: Math.round(base.r + (target.r - base.r) * t),
    g: Math.round(base.g + (target.g - base.g) * t),
    b: Math.round(base.b + (target.b - base.b) * t),
    a: 1,
  };
}

function compositeOver(fg, bg) {
  const a = fg.a ?? 1;
  return {
    r: Math.round(fg.r * a + bg.r * (1 - a)),
    g: Math.round(fg.g * a + bg.g * (1 - a)),
    b: Math.round(fg.b * a + bg.b * (1 - a)),
    a: 1,
  };
}

function relativeLuminance(rgb) {
  const chan = (c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * chan(rgb.r) + 0.7152 * chan(rgb.g) + 0.0722 * chan(rgb.b);
}

function contrastRatio(fgInput, bgInput) {
  const fg = typeof fgInput === "string" ? parseColor(fgInput) : fgInput;
  const bg = typeof bgInput === "string" ? parseColor(bgInput) : bgInput;
  if (!fg || !bg) return null;
  const compFg = fg.a < 1 ? compositeOver(fg, bg) : fg;
  const l1 = relativeLuminance(compFg);
  const l2 = relativeLuminance(bg);
  const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  return Math.round(ratio * 100) / 100;
}

function proposeContrastFix(textColorStr, bgColorStr, minRatio = 4.5) {
  const fg = parseColor(textColorStr);
  const bg = parseColor(bgColorStr);
  if (!fg || !bg) return null;

  const beforeRatio = contrastRatio(fg, bg);
  if (beforeRatio === null || beforeRatio >= minRatio) return null;

  const white = { r: 255, g: 255, b: 255, a: 1 };
  const black = { r: 0, g: 0, b: 0, a: 1 };

  const searchToward = (extreme) => {
    if (contrastRatio(extreme, bg) < minRatio) return null;
    let lo = 0;
    let hi = 1;
    let best = extreme;
    for (let i = 0; i < 16; i += 1) {
      const mid = (lo + hi) / 2;
      const cand = blendColor(fg, extreme, mid);
      const r = contrastRatio(cand, bg);
      if (r >= minRatio) {
        best = cand;
        hi = mid;
      } else {
        lo = mid;
      }
    }
    return { color: best, amount: hi, ratio: contrastRatio(best, bg) };
  };

  const towardWhite = searchToward(white);
  const towardBlack = searchToward(black);
  let pick = null;
  if (towardWhite && towardBlack) {
    pick = towardWhite.amount <= towardBlack.amount ? towardWhite : towardBlack;
  } else {
    pick = towardWhite || towardBlack;
  }
  if (!pick) return null;

  return {
    check: "contrast",
    prop: "color",
    before: hexOf(fg),
    after: hexOf(pick.color),
    ratioBefore: beforeRatio,
    ratioAfter: pick.ratio,
  };
}

function effectiveBackgroundColor(el, getStyle = typeof getComputedStyle === "function" ? getComputedStyle : null) {
  const fallback = { r: 17, g: 19, b: 25, a: 1 };
  if (!el || !getStyle) return fallback;
  const stack = [];
  let cur = el;
  while (cur && cur.nodeType === 1) {
    const parsed = parseColor(getStyle(cur).backgroundColor);
    if (parsed && parsed.a > 0) {
      stack.push(parsed);
      if (parsed.a >= 0.99) break;
    }
    cur = cur.parentElement;
  }
  let acc = { r: 255, g: 255, b: 255, a: 1 };
  for (let i = stack.length - 1; i >= 0; i -= 1) {
    acc = compositeOver(stack[i], acc);
  }
  return stack.length > 0 ? acc : fallback;
}

function deriveAltText(descriptor) {
  const aria = String(descriptor?.ariaLabel || "").trim();
  if (aria) return aria;
  const caption = String(descriptor?.figcaption || "").trim();
  if (caption) return caption;
  const title = String(descriptor?.title || "").trim();
  if (title) return title;
  const src = String(descriptor?.src || "").trim();
  if (!src || src.startsWith("data:")) return "Preview graphic";
  const clean = src.split("?")[0].split("#")[0];
  const base = clean.slice(clean.lastIndexOf("/") + 1).replace(/\.[a-z0-9]{2,5}$/i, "");
  const words = base.replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim();
  if (!words) return "Image";
  return words[0].toUpperCase() + words.slice(1);
}

function imageFormatHint(src) {
  const s = String(src || "").trim();
  if (s.startsWith("data:image/svg")) return "SVG";
  if (s.startsWith("data:image/")) {
    const m = /^data:image\/([a-z0-9+.-]+)/i.exec(s);
    return m ? m[1].toUpperCase() : "DATA";
  }
  const clean = s.split("?")[0].split("#")[0];
  const m = /\.([a-z0-9]{2,5})$/i.exec(clean);
  if (!m) return "";
  const ext = m[1].toLowerCase();
  return ext === "jpg" ? "JPEG" : ext.toUpperCase();
}

function imageScaleNote(natural, rendered) {
  if (!natural || !rendered || natural.w <= 0 || natural.h <= 0 || rendered.w <= 0 || rendered.h <= 0) return null;
  const ratioW = rendered.w / natural.w;
  const ratioH = rendered.h / natural.h;
  const maxRatio = Math.max(ratioW, ratioH);
  const minRatio = Math.min(ratioW, ratioH);
  if (maxRatio > 1.25) return { kind: "upscaled", percent: Math.round((maxRatio - 1) * 100) };
  if (minRatio < 0.5) return { kind: "downscaled", percent: Math.round((1 - minRatio) * 100) };
  return null;
}

function overflowWidth(rect, viewportWidth) {
  if (!rect || !Number.isFinite(viewportWidth) || viewportWidth <= 0) return null;
  const right = Number(rect.right ?? rect.left + rect.width);
  if (!Number.isFinite(right)) return null;
  const excess = Math.round(right - viewportWidth);
  return excess > 1 ? excess : null;
}

function proposeTargetSizeFix(rect, display = "") {
  if (!rect) return null;
  const w = Math.round(rect.width || 0);
  const h = Math.round(rect.height || 0);
  if (Math.min(w, h) >= 40) return null;
  const css = {};
  if (w < 40) css["min-width"] = "40px";
  if (h < 40) css["min-height"] = "40px";
  if (display === "inline") {
    css.display = "inline-flex";
    css["align-items"] = "center";
    css["justify-content"] = "center";
  }
  const targetW = Math.max(40, w);
  const targetH = Math.max(40, h);
  const props = Object.keys(css).filter((p) => p === "min-width" || p === "min-height");
  return {
    check: "targetSize",
    prop: props.join(" / ") || "min-height",
    before: `${w}×${h}px`,
    after: `${targetW}×${targetH}px`,
    css,
    summary: `Resize target ${w}×${h}px → ≥${targetW}×${targetH}px`,
  };
}

function proposeOverflowFix(excess, scrollWidth = 0, clientWidth = 0) {
  if (!Number.isFinite(excess) || excess <= 1) return null;
  const css = {
    "max-width": "100%",
    "box-sizing": "border-box",
  };
  if (scrollWidth > clientWidth + 1) {
    css["overflow-x"] = "auto";
  }
  return {
    check: "overflow",
    prop: "max-width",
    before: `+${Math.round(excess)}px overflow`,
    after: "max-width: 100%",
    css,
    summary: `Constrain +${Math.round(excess)}px overflow with max-width: 100%`,
  };
}

function applyAuditFixLive(target, fix, getStyle = typeof getComputedStyle === "function" ? getComputedStyle : null) {
  if (!target || !fix) return { changes: [], edits: {}, revert: () => {} };
  const changes = [];
  const edits = {};
  const undoSteps = [];

  if (fix.attr && typeof fix.attr.name === "string") {
    const { name, value } = fix.attr;
    const had = typeof target.hasAttribute === "function" ? target.hasAttribute(name) : false;
    const prev = typeof target.getAttribute === "function" ? target.getAttribute(name) : null;
    target.setAttribute(name, value);
    changes.push({ prop: `[${name}]`, before: fix.before || prev || "(missing)", after: value });
    undoSteps.push(() => {
      if (had && prev !== null) target.setAttribute(name, prev);
      else target.removeAttribute(name);
    });
  } else if (fix.prop === "alt" || fix.prop === "aria-label") {
    const name = fix.prop;
    const had = typeof target.hasAttribute === "function" ? target.hasAttribute(name) : false;
    const prev = typeof target.getAttribute === "function" ? target.getAttribute(name) : null;
    target.setAttribute(name, fix.after);
    changes.push({ prop: `[${name}]`, before: fix.before || prev || "(missing)", after: fix.after });
    undoSteps.push(() => {
      if (had && prev !== null) target.setAttribute(name, prev);
      else target.removeAttribute(name);
    });
  }

  const cssMap = fix.css && typeof fix.css === "object"
    ? fix.css
    : (!fix.attr && fix.prop && fix.prop !== "alt" && fix.prop !== "aria-label" ? { [fix.prop]: fix.after } : null);

  if (cssMap && target.style) {
    const cs = getStyle ? getStyle(target) : null;
    for (const [prop, afterVal] of Object.entries(cssMap)) {
      const prevInline = target.style.getPropertyValue(prop);
      const prevPrio = target.style.getPropertyPriority(prop);
      const computedBefore =
        (prop === fix.prop && fix.before) ||
        (cs && typeof cs.getPropertyValue === "function" ? cs.getPropertyValue(prop).trim() : "") ||
        prevInline ||
        "auto";
      target.style.setProperty(prop, String(afterVal), "important");
      changes.push({ prop, before: computedBefore, after: String(afterVal) });
      edits[prop] = String(afterVal);
      undoSteps.push(() => {
        if (prevInline) target.style.setProperty(prop, prevInline, prevPrio);
        else target.style.removeProperty(prop);
      });
    }
  }

  return {
    changes,
    edits,
    revert() {
      for (let i = undoSteps.length - 1; i >= 0; i -= 1) {
        undoSteps[i]();
      }
    },
  };
}

function auditElement(el, options = {}) {
  const getStyle = options.getStyle ?? (typeof getComputedStyle === "function" ? getComputedStyle : null);
  const rows = [];
  if (!el || el.nodeType !== 1 || !getStyle) return rows;

  const cs = getStyle(el);
  const tag = el.tagName.toLowerCase();
  const rect = el.getBoundingClientRect();

  // 1. Text contrast (only elements with direct visible text)
  const hasDirectText = [...(el.childNodes || [])].some((n) => n.nodeType === 3 && n.textContent.trim().length > 0);
  if (hasDirectText) {
    const fg = parseColor(cs.color);
    const bg = effectiveBackgroundColor(el, getStyle);
    const ratio = fg ? contrastRatio(fg, bg) : null;
    const fontSize = parseFloat(cs.fontSize) || 14;
    const fontWeight = parseInt(cs.fontWeight, 10) || 400;
    const isLarge = fontSize >= 24 || (fontSize >= 18.66 && fontWeight >= 700);
    const threshold = isLarge ? 3.0 : 4.5;
    if (ratio !== null) {
      const status = ratio >= threshold ? "pass" : ratio >= 3.0 ? "warn" : "fail";
      const fix = status !== "pass" ? proposeContrastFix(cs.color, hexOf(bg), threshold) : null;
      if (fix) {
        fix.css = { color: fix.after };
        fix.summary = `color: ${fix.before} → ${fix.after} (${fix.ratioBefore}:1 → ${fix.ratioAfter}:1)`;
      }
      rows.push({ check: "contrast", status, value: `${ratio}:1`, threshold, fix });
    }
  }

  // 2. Image alt attribute
  if (tag === "img") {
    const hasAlt = el.hasAttribute("alt");
    const altVal = el.getAttribute("alt") ?? "";
    const suggested = deriveAltText({
      src: el.currentSrc || el.getAttribute("src") || "",
      ariaLabel: el.getAttribute("aria-label") || "",
      title: el.getAttribute("title") || "",
      figcaption: el.closest?.("figure")?.querySelector?.("figcaption")?.textContent || "",
    });
    rows.push({
      check: "alt",
      status: hasAlt ? "pass" : "fail",
      value: hasAlt ? altVal || '""' : "missing",
      fix: !hasAlt
        ? {
            check: "alt",
            prop: "alt",
            before: "(missing)",
            after: suggested,
            attr: { name: "alt", value: suggested },
            summary: `alt="${suggested}"`,
          }
        : null,
    });
  }

  // 3. Interactive accessible name & touch target size
  const interactive = /^(button|a|input|select|textarea|summary)$/.test(tag) || el.getAttribute("role") === "button";
  if (interactive) {
    const name = (
      el.getAttribute("aria-label") ||
      el.innerText ||
      el.getAttribute("title") ||
      el.getAttribute("placeholder") ||
      ""
    ).trim();
    const suggestedName = tag === "a" ? "Open link" : tag === "input" ? "Text input" : "Action button";
    rows.push({
      check: "name",
      status: name.length > 0 ? "pass" : "fail",
      value: name ? name.slice(0, 28) : "empty",
      fix: name.length === 0
        ? {
            check: "name",
            prop: "aria-label",
            before: "(empty)",
            after: suggestedName,
            attr: { name: "aria-label", value: suggestedName },
            summary: `aria-label="${suggestedName}"`,
          }
        : null,
    });

    const minDim = Math.min(Math.round(rect.width), Math.round(rect.height));
    const targetStatus = minDim >= 40 ? "pass" : minDim >= 24 ? "warn" : "fail";
    rows.push({
      check: "targetSize",
      status: targetStatus,
      value: `${Math.round(rect.width)}×${Math.round(rect.height)}`,
      fix: targetStatus !== "pass" ? proposeTargetSizeFix(rect, cs.display) : null,
    });
  }

  // 4. Horizontal viewport overflow
  const vw = options.viewportWidth ?? (typeof window !== "undefined" ? window.innerWidth : 0);
  const excess = overflowWidth(rect, vw);
  if (excess !== null && rect.width > 0 && rect.height > 0) {
    rows.push({
      check: "overflow",
      status: "fail",
      value: `+${excess}px`,
      fix: proposeOverflowFix(excess, el.scrollWidth || 0, el.clientWidth || 0),
    });
  }

  // 5. Clipped text container (WCAG 1.4.4 Zoom 200% & WCAG 1.4.12 Text Spacing)
  const ovX = cs.overflowX || cs.overflow || "";
  const ovY = cs.overflowY || cs.overflow || "";
  const clipsY = ovY === "hidden" || ovY === "clip";
  const clipsX = (ovX === "hidden" || ovX === "clip") && cs.textOverflow !== "ellipsis";
  if ((clipsY || clipsX) && rect.width >= 16 && rect.height >= 16 && (el.textContent || "").trim().length > 0) {
    const clipY = clipsY ? Math.round((el.scrollHeight || 0) - (el.clientHeight || 0)) : 0;
    const clipX = clipsX ? Math.round((el.scrollWidth || 0) - (el.clientWidth || 0)) : 0;
    if (clipY > 3 || clipX > 4) {
      const hasFixedH = clipsY && clipY > 3 && cs.height && cs.height !== "auto";
      rows.push({
        check: "textClipping",
        status: "fail",
        value: clipY > 3 ? `+${clipY}px clipped` : `+${clipX}px clipped`,
        fix: {
          check: "textClipping",
          prop: hasFixedH ? "height" : "overflow",
          before: hasFixedH ? `${cs.height} (overflow: ${ovY})` : `overflow: ${ovY || ovX}`,
          after: hasFixedH ? "auto" : "visible",
          css: hasFixedH
            ? { height: "auto", "min-height": cs.height, overflow: "visible" }
            : { overflow: "visible" },
          summary: hasFixedH
            ? `height: ${cs.height} → auto; overflow: visible (WCAG 1.4.4 / 1.4.12)`
            : `overflow: ${ovY || ovX} → visible (WCAG 1.4.4 / 1.4.12)`,
        },
      });
    }
  }

  return rows;
}

function groupAuditFindings(findings) {
  const order = ["contrast", "alt", "name", "targetSize", "overflow", "textClipping", "role"];
  const map = new Map();
  for (const item of findings) {
    if (!item || !item.check) continue;
    if (!map.has(item.check)) map.set(item.check, []);
    map.get(item.check).push(item);
  }
  const groups = [];
  for (const check of order) {
    const items = map.get(check);
    if (items && items.length > 0) groups.push({ check, items, count: items.length });
  }
  return groups;
}

  exports.parseColor = parseColor;
  exports.hexOf = hexOf;
  exports.blendColor = blendColor;
  exports.compositeOver = compositeOver;
  exports.relativeLuminance = relativeLuminance;
  exports.contrastRatio = contrastRatio;
  exports.proposeContrastFix = proposeContrastFix;
  exports.effectiveBackgroundColor = effectiveBackgroundColor;
  exports.deriveAltText = deriveAltText;
  exports.imageFormatHint = imageFormatHint;
  exports.imageScaleNote = imageScaleNote;
  exports.overflowWidth = overflowWidth;
  exports.proposeTargetSizeFix = proposeTargetSizeFix;
  exports.proposeOverflowFix = proposeOverflowFix;
  exports.applyAuditFixLive = applyAuditFixLive;
  exports.auditElement = auditElement;
  exports.groupAuditFindings = groupAuditFindings;
  };

  __mods["core/css-engine.js"] = function(__req, exports) {
const { roundPx } = __req("core/geometry.js");

const EDITABLE_PROPS = Object.freeze([
  "color",
  "background-color",
  "opacity",
  "font-family",
  "font-size",
  "font-weight",
  "line-height",
  "letter-spacing",
  "text-align",
  "text-transform",
  "margin-top",
  "margin-right",
  "margin-bottom",
  "margin-left",
  "padding-top",
  "padding-right",
  "padding-bottom",
  "padding-left",
  "width",
  "height",
  "min-width",
  "max-width",
  "min-height",
  "max-height",
  "display",
  "flex-direction",
  "justify-content",
  "align-items",
  "flex-wrap",
  "gap",
  "grid-template-columns",
  "position",
  "z-index",
  "overflow",
  "border-width",
  "border-style",
  "border-color",
  "border-radius",
  "border-top-left-radius",
  "border-top-right-radius",
  "border-bottom-right-radius",
  "border-bottom-left-radius",
  "box-shadow",
  "transform",
]);

const EDITABLE_SET = new Set(EDITABLE_PROPS);

const FONT_OPTIONS = Object.freeze([
  { label: "Inherit", value: "" },
  { label: "System UI", value: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif' },
  { label: "DM Sans", value: '"DM Sans", system-ui, sans-serif' },
  { label: "Bricolage Grotesque", value: '"Bricolage Grotesque", system-ui, sans-serif' },
  { label: "Plus Jakarta Sans", value: '"Plus Jakarta Sans", system-ui, sans-serif' },
  { label: "Newsreader Serif", value: '"Newsreader", Georgia, serif' },
  { label: "Georgia Serif", value: "Georgia, Cambria, serif" },
  { label: "JetBrains Mono", value: '"JetBrains Mono", ui-monospace, monospace' },
  { label: "Monospace", value: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" },
]);

const FORCE_STATE_CLASSES = Object.freeze({
  hover: "lr-force-hover",
  focus: "lr-force-focus",
  active: "lr-force-active",
});

const UNSAFE_CSS_RE = /url\s*\(|expression\s*\(|@import|behavior\s*:|javascript\s*:|-moz-binding|<\/style|[{}]/i;

function isSafeCssValue(raw) {
  if (raw == null) return false;
  const s = String(raw).trim();
  if (!s || s.length > 400) return false;
  if (s.includes(";")) return false;
  return !UNSAFE_CSS_RE.test(s);
}

function parseNumeric(raw) {
  if (raw == null) return null;
  const s = String(raw).trim();
  if (!s) return null;
  const m = s.match(/^(-?\d+(?:\.\d+)?)\s*(px|rem|em|%|vw|vh|deg|ch|fr)?$/i);
  if (!m) return null;
  const num = Number(m[1]);
  if (!Number.isFinite(num)) return null;
  return { num, unit: (m[2] || "").toLowerCase() };
}

function formatNumeric(num, unit = "px") {
  if (!Number.isFinite(num)) return "";
  const rounded = Math.abs(num) < 1e-6 ? 0 : Math.round(num * 1000) / 1000;
  return `${rounded}${unit}`;
}

function rootFontSizePx(doc = globalThis.document) {
  try {
    const view = doc?.defaultView || globalThis.window;
    const root = doc?.documentElement;
    if (!view || !root) return 16;
    const px = parseFloat(view.getComputedStyle(root).fontSize);
    return Number.isFinite(px) && px > 0 ? px : 16;
  } catch {
    return 16;
  }
}

function pxToRem(px, rootPx = 16) {
  const base = Number.isFinite(rootPx) && rootPx > 0 ? rootPx : 16;
  return Math.round((px / base) * 1000) / 1000;
}

function remToPx(rem, rootPx = 16) {
  const base = Number.isFinite(rootPx) && rootPx > 0 ? rootPx : 16;
  return Math.round(rem * base * 100) / 100;
}

function splitCssList(input, delimiter = ",") {
  const s = String(input || "").trim();
  if (!s) return [];
  const out = [];
  let depth = 0;
  let quote = "";
  let buf = "";
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (quote) {
      buf += ch;
      if (ch === quote && s[i - 1] !== "\\") quote = "";
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      buf += ch;
      continue;
    }
    if (ch === "(") {
      depth++;
      buf += ch;
      continue;
    }
    if (ch === ")") {
      depth = Math.max(0, depth - 1);
      buf += ch;
      continue;
    }
    const isMatch = delimiter === " " ? /\s/.test(ch) : ch === delimiter;
    if (depth === 0 && isMatch) {
      if (buf.trim()) out.push(buf.trim());
      buf = "";
    } else {
      buf += ch;
    }
  }
  if (buf.trim()) out.push(buf.trim());
  return out;
}

function expandFourSide(prefix, rawVal) {
  const parts = splitCssList(rawVal, " ");
  if (!parts.length || parts.length > 4) return [];
  const [a, b = a, c = a, d = b] = parts;
  return [
    [`${prefix}-top`, a],
    [`${prefix}-right`, b],
    [`${prefix}-bottom`, c],
    [`${prefix}-left`, d],
  ];
}

function expandBorderShorthand(rawVal) {
  const parts = splitCssList(rawVal, " ");
  const out = [];
  const styles = new Set(["none", "solid", "dashed", "dotted", "double", "groove", "ridge", "inset", "outset"]);
  for (const part of parts) {
    if (styles.has(part.toLowerCase())) {
      out.push(["border-style", part.toLowerCase()]);
    } else if (/^-?\d/.test(part) || /^(thin|medium|thick)$/i.test(part)) {
      out.push(["border-width", part]);
    } else {
      out.push(["border-color", part]);
    }
  }
  return out;
}

function parseCssDeclarations(text) {
  if (!text || typeof text !== "string") return [];
  let cleaned = text.replace(/\/\*[\s\S]*?\*\//g, "").trim();
  const braceMatch = cleaned.match(/\{([\s\S]*)\}/);
  if (braceMatch) cleaned = braceMatch[1];
  const lines = cleaned.split(/[;\n]+/);
  const result = [];
  for (const line of lines) {
    const idx = line.indexOf(":");
    if (idx <= 0) continue;
    const prop = line.slice(0, idx).trim().toLowerCase();
    const value = line.slice(idx + 1).replace(/!important\s*$/i, "").trim();
    if (!prop || !value || !/^[a-z-]+$/.test(prop)) continue;
    if (!isSafeCssValue(value)) continue;
    result.push([prop, value]);
  }
  return result;
}

function cssPasteEntries(text) {
  const raw = parseCssDeclarations(text);
  const expanded = [];
  for (const [prop, val] of raw) {
    if (prop === "margin") {
      expanded.push(...expandFourSide("margin", val));
    } else if (prop === "padding") {
      expanded.push(...expandFourSide("padding", val));
    } else if (prop === "border") {
      expanded.push(...expandBorderShorthand(val));
    } else if (prop === "background") {
      if (/^(#|rgb|hsl|oklch|var\(|transparent|currentcolor|[a-z]+$)/i.test(val)) {
        expanded.push(["background-color", val]);
      }
    } else if (EDITABLE_SET.has(prop)) {
      expanded.push([prop, val]);
    }
  }
  const dedup = new Map();
  for (const [prop, val] of expanded) {
    if (EDITABLE_SET.has(prop) && isSafeCssValue(val)) {
      dedup.set(prop, val);
    }
  }
  return Array.from(dedup.entries()).map(([prop, value]) => ({ prop, value }));
}

function parseSimpleShadow(raw) {
  const s = String(raw || "").trim();
  if (!s || s === "none") {
    return { enabled: false, inset: false, x: 0, y: 8, blur: 24, spread: 0, color: "rgba(0, 0, 0, 0.25)" };
  }
  const first = splitCssList(s, ",")[0] || s;
  const tokens = splitCssList(first, " ");
  let inset = false;
  let color = "rgba(0, 0, 0, 0.25)";
  const nums = [];
  for (const tok of tokens) {
    if (tok.toLowerCase() === "inset") {
      inset = true;
    } else if (/^-?\d/.test(tok)) {
      const p = parseNumeric(tok);
      nums.push(p ? p.num : 0);
    } else {
      color = tok;
    }
  }
  return {
    enabled: true,
    inset,
    x: nums[0] ?? 0,
    y: nums[1] ?? 0,
    blur: nums[2] ?? 0,
    spread: nums[3] ?? 0,
    color,
  };
}

function serializeSimpleShadow(sh) {
  if (!sh || sh.enabled === false) return "none";
  const parts = [];
  if (sh.inset) parts.push("inset");
  parts.push(formatNumeric(Number(sh.x) || 0, "px"));
  parts.push(formatNumeric(Number(sh.y) || 0, "px"));
  parts.push(formatNumeric(Math.max(0, Number(sh.blur) || 0), "px"));
  parts.push(formatNumeric(Number(sh.spread) || 0, "px"));
  parts.push(sh.color || "rgba(0, 0, 0, 0.25)");
  return parts.join(" ");
}

function parseSimpleTransform(raw) {
  const s = String(raw || "").trim();
  const res = { tx: 0, ty: 0, rotate: 0, scale: 1 };
  if (!s || s === "none") return res;

  const matrixMatch = s.match(/^matrix\(\s*([^)]+)\s*\)$/i);
  if (matrixMatch) {
    const parts = matrixMatch[1].split(",").map((v) => parseFloat(v.trim()));
    if (parts.length === 6 && parts.every(Number.isFinite)) {
      const [a, b, , , tx, ty] = parts;
      res.tx = Math.round(tx * 100) / 100;
      res.ty = Math.round(ty * 100) / 100;
      res.scale = Math.round(Math.hypot(a, b) * 1000) / 1000;
      res.rotate = Math.round((Math.atan2(b, a) * 180) / Math.PI * 10) / 10;
      return res;
    }
  }

  const tr = s.match(/translate\(\s*([^,)]+)(?:,\s*([^)]+))?\)/i);
  if (tr) {
    const px = parseNumeric(tr[1]);
    const py = tr[2] ? parseNumeric(tr[2]) : null;
    if (px) res.tx = px.num;
    if (py) res.ty = py.num;
  }
  const trx = s.match(/translateX\(\s*([^)]+)\)/i);
  if (trx) {
    const px = parseNumeric(trx[1]);
    if (px) res.tx = px.num;
  }
  const tryM = s.match(/translateY\(\s*([^)]+)\)/i);
  if (tryM) {
    const py = parseNumeric(tryM[1]);
    if (py) res.ty = py.num;
  }
  const rot = s.match(/rotate\(\s*([^)]+)\)/i);
  if (rot) {
    const pr = parseNumeric(rot[1]);
    if (pr) res.rotate = pr.num;
  }
  const sc = s.match(/scale\(\s*([^,)]+)/i);
  if (sc) {
    const ps = parseFloat(sc[1]);
    if (Number.isFinite(ps)) res.scale = ps;
  }
  return res;
}

function serializeSimpleTransform(t) {
  if (!t) return "none";
  const tx = Number(t.tx) || 0;
  const ty = Number(t.ty) || 0;
  const rotate = Number(t.rotate) || 0;
  const scale = Number.isFinite(Number(t.scale)) ? Number(t.scale) : 1;
  const parts = [];
  if (Math.abs(tx) > 0.01 || Math.abs(ty) > 0.01) {
    parts.push(`translate(${formatNumeric(tx, "px")}, ${formatNumeric(ty, "px")})`);
  }
  if (Math.abs(rotate) > 0.01) {
    parts.push(`rotate(${formatNumeric(rotate, "deg")})`);
  }
  if (Math.abs(scale - 1) > 0.001) {
    parts.push(`scale(${Math.round(scale * 1000) / 1000})`);
  }
  return parts.length ? parts.join(" ") : "none";
}

function collectCustomProps(el, doc = globalThis.document) {
  const colorTokens = [];
  const tokens = [];
  if (!doc) return { colorTokens, tokens };
  const seen = new Map();

  try {
    const sheets = Array.from(doc.styleSheets || []);
    for (const sheet of sheets) {
      let rules;
      try {
        rules = sheet.cssRules;
      } catch {
        continue;
      }
      if (!rules) continue;
      for (const rule of Array.from(rules)) {
        if (!rule || !rule.style) continue;
        for (let i = 0; i < rule.style.length; i++) {
          const name = rule.style[i];
          if (name && name.startsWith("--") && !name.startsWith("--rl-")) {
            const val = rule.style.getPropertyValue(name).trim();
            if (val && !seen.has(name)) {
              seen.set(name, val);
            }
          }
        }
      }
    }
  } catch {
    // Cross-origin stylesheets are safely skipped
  }

  const target = el || doc.documentElement;
  const cs = target && doc.defaultView ? doc.defaultView.getComputedStyle(target) : null;

  for (const [name, rawVal] of seen.entries()) {
    const resolved = cs ? cs.getPropertyValue(name).trim() || rawVal : rawVal;
    const item = { name, value: resolved, varRef: `var(${name})` };
    tokens.push(item);
    if (/^(#|rgb|hsl|oklch|lch|lab|color\()/i.test(resolved)) {
      colorTokens.push(item);
    }
    if (tokens.length >= 64) break;
  }
  return { colorTokens: colorTokens.slice(0, 18), tokens };
}

function buildCssPatch(pin) {
  if (!pin || typeof pin !== "object") return "";
  const selector = pin.selector || pin.targetSelector || "/* element */";
  const lines = [];

  if (Array.isArray(pin.changes) && pin.changes.length) {
    for (const ch of pin.changes) {
      const prop = ch.prop || ch.property;
      const val = ch.after ?? ch.to ?? ch.value;
      if (prop && val != null && String(val).trim() !== "") {
        lines.push(`  ${prop}: ${String(val).trim()};`);
      }
    }
  } else if (pin.edits && typeof pin.edits === "object") {
    for (const [prop, val] of Object.entries(pin.edits)) {
      if (prop === "__text__") continue;
      if (val != null && String(val).trim() !== "") {
        lines.push(`  ${prop}: ${String(val).trim()};`);
      }
    }
  }

  if (!lines.length) return "";
  const pseudo = pin.pseudo ? pin.pseudo : "";
  return `${selector}${pseudo} {\n${lines.join("\n")}\n}`;
}

function editableTextNode(el) {
  if (!el || el.nodeType !== 1) return null;
  const tag = (el.tagName || "").toLowerCase();
  if (tag === "input" || tag === "textarea" || tag === "select" || tag === "img" || tag === "svg" || tag === "canvas") {
    return null;
  }
  const textNodes = [];
  for (const child of Array.from(el.childNodes || [])) {
    if (child.nodeType === 3 && child.nodeValue && child.nodeValue.trim().length > 0) {
      textNodes.push(child);
    } else if (child.nodeType === 1) {
      return null;
    }
  }
  return textNodes.length === 1 ? textNodes[0] : null;
}

function createLivePatch(el) {
  const view = el?.ownerDocument?.defaultView || globalThis.window;
  const computed = el && view ? view.getComputedStyle(el) : null;
  const initialInline = new Map();
  const initialComputed = new Map();
  const applied = new Map();
  const textNode = editableTextNode(el);
  const initialText = textNode ? textNode.nodeValue : null;
  let currentText = initialText;
  let reverted = false;

  function snapshotProp(prop) {
    if (!initialInline.has(prop)) {
      initialInline.set(prop, {
        value: el.style.getPropertyValue(prop),
        priority: el.style.getPropertyPriority(prop),
      });
    }
    if (!initialComputed.has(prop)) {
      initialComputed.set(prop, computed ? computed.getPropertyValue(prop).trim() : "");
    }
  }

  return {
    element: el,
    canEditText: Boolean(textNode),
    getInitialText: () => initialText,
    getText: () => currentText,
    getComputed(prop) {
      if (!el || !view) return "";
      return view.getComputedStyle(el).getPropertyValue(prop).trim();
    },
    getInitialComputed(prop) {
      snapshotProp(prop);
      return initialComputed.get(prop) || "";
    },
    set(prop, value) {
      if (!el || !prop) return false;
      const val = value == null ? "" : String(value).trim();
      if (val && !isSafeCssValue(val)) return false;
      snapshotProp(prop);
      if (!val) {
        const orig = initialInline.get(prop);
        if (orig && orig.value) {
          el.style.setProperty(prop, orig.value, orig.priority);
        } else {
          el.style.removeProperty(prop);
        }
        applied.delete(prop);
      } else {
        el.style.setProperty(prop, val, "important");
        applied.set(prop, val);
      }
      reverted = false;
      return true;
    },
    setText(next) {
      if (!textNode) return false;
      currentText = String(next ?? "");
      textNode.nodeValue = currentText;
      reverted = false;
      return true;
    },
    applySnapshot(snap) {
      if (!snap || typeof snap !== "object") return;
      for (const prop of Array.from(applied.keys())) {
        if (!(prop in snap.styles)) {
          this.set(prop, "");
        }
      }
      for (const [prop, val] of Object.entries(snap.styles || {})) {
        this.set(prop, val);
      }
      if (textNode && typeof snap.text === "string") {
        this.setText(snap.text);
      }
    },
    snapshot() {
      const styles = {};
      for (const [prop, val] of applied.entries()) {
        styles[prop] = val;
      }
      return { styles, text: currentText };
    },
    diff() {
      const changes = [];
      for (const [prop, after] of applied.entries()) {
        const before = initialComputed.get(prop) || "";
        if (after !== before) {
          changes.push({ prop, before, after });
        }
      }
      if (textNode && currentText !== initialText) {
        changes.push({
          prop: "text-content",
          before: (initialText || "").trim(),
          after: (currentText || "").trim(),
        });
      }
      return changes;
    },
    editsObject() {
      const edits = {};
      for (const [prop, val] of applied.entries()) {
        edits[prop] = val;
      }
      if (textNode && currentText !== initialText) {
        edits.__text__ = currentText;
      }
      return edits;
    },
    hasChanges() {
      return this.diff().length > 0;
    },
    revert() {
      if (reverted || !el) return;
      for (const [prop, orig] of initialInline.entries()) {
        if (orig.value) {
          el.style.setProperty(prop, orig.value, orig.priority);
        } else {
          el.style.removeProperty(prop);
        }
      }
      if (textNode && initialText !== null) {
        textNode.nodeValue = initialText;
        currentText = initialText;
      }
      applied.clear();
      reverted = true;
    },
  };
}

function buildForceRules(el, activeStates, doc = globalThis.document) {
  if (!el || !doc || !activeStates || !activeStates.length) return "";
  const stateMap = {
    hover: { pseudo: ":hover", cls: `.${FORCE_STATE_CLASSES.hover}` },
    focus: { pseudo: ":focus", cls: `.${FORCE_STATE_CLASSES.focus}` },
    active: { pseudo: ":active", cls: `.${FORCE_STATE_CLASSES.active}` },
  };
  const cssOut = [];
  const sheets = Array.from(doc.styleSheets || []);

  for (const sheet of sheets) {
    let rules;
    try {
      rules = sheet.cssRules;
    } catch {
      continue;
    }
    if (!rules) continue;
    for (const rule of Array.from(rules)) {
      if (!rule || rule.type !== 1 || !rule.selectorText) continue;
      for (const st of activeStates) {
        const cfg = stateMap[st];
        if (!cfg || !rule.selectorText.includes(cfg.pseudo)) continue;
        const selectors = splitCssList(rule.selectorText, ",");
        const matched = [];
        for (const sel of selectors) {
          if (!sel.includes(cfg.pseudo)) continue;
          const base = sel.replaceAll(cfg.pseudo, "").trim();
          if (!base) continue;
          try {
            if (el.matches(base)) {
              matched.push(sel.replaceAll(cfg.pseudo, cfg.cls));
            }
          } catch {
            // Invalid compound selector skipped
          }
        }
        if (matched.length && rule.style?.cssText) {
          cssOut.push(`${matched.join(", ")} { ${rule.style.cssText} }`);
        }
      }
    }
  }
  return cssOut.join("\n");
}

function createHistoryStack(initial) {
  const stack = [structuredCloneSafe(initial)];
  let index = 0;

  return {
    push(snapshot) {
      const cloned = structuredCloneSafe(snapshot);
      if (JSON.stringify(cloned) === JSON.stringify(stack[index])) return false;
      stack.splice(index + 1);
      stack.push(cloned);
      if (stack.length > 60) {
        stack.shift();
      }
      index = stack.length - 1;
      return true;
    },
    undo() {
      if (index <= 0) return null;
      index -= 1;
      return structuredCloneSafe(stack[index]);
    },
    redo() {
      if (index >= stack.length - 1) return null;
      index += 1;
      return structuredCloneSafe(stack[index]);
    },
    canUndo: () => index > 0,
    canRedo: () => index < stack.length - 1,
    current: () => structuredCloneSafe(stack[index]),
    size: () => stack.length,
    reset(next) {
      stack.length = 0;
      stack.push(structuredCloneSafe(next));
      index = 0;
    },
  };
}

function structuredCloneSafe(v) {
  return JSON.parse(JSON.stringify(v ?? {}));
}

function roundMetric(n) {
  return roundPx(n);
}

  exports.isSafeCssValue = isSafeCssValue;
  exports.parseNumeric = parseNumeric;
  exports.formatNumeric = formatNumeric;
  exports.rootFontSizePx = rootFontSizePx;
  exports.pxToRem = pxToRem;
  exports.remToPx = remToPx;
  exports.splitCssList = splitCssList;
  exports.parseCssDeclarations = parseCssDeclarations;
  exports.cssPasteEntries = cssPasteEntries;
  exports.parseSimpleShadow = parseSimpleShadow;
  exports.serializeSimpleShadow = serializeSimpleShadow;
  exports.parseSimpleTransform = parseSimpleTransform;
  exports.serializeSimpleTransform = serializeSimpleTransform;
  exports.collectCustomProps = collectCustomProps;
  exports.buildCssPatch = buildCssPatch;
  exports.editableTextNode = editableTextNode;
  exports.createLivePatch = createLivePatch;
  exports.buildForceRules = buildForceRules;
  exports.createHistoryStack = createHistoryStack;
  exports.roundMetric = roundMetric;
  exports.EDITABLE_PROPS = EDITABLE_PROPS;
  exports.FONT_OPTIONS = FONT_OPTIONS;
  exports.FORCE_STATE_CLASSES = FORCE_STATE_CLASSES;
  };

  __mods["core/state-simulator.js"] = function(__req, exports) {
const { splitCssList } = __req("core/css-engine.js");
const { isOverlayNode, quickLabel, cssPath } = __req("core/dom.js");

const INTERACTIVE_STATES = Object.freeze([
  "hover",
  "focus",
  "focus-visible",
  "active",
  "disabled",
]);

const FORCE_STATE_CLASSES = Object.freeze({
  hover: "lr-force-hover",
  focus: "lr-force-focus",
  "focus-visible": "lr-force-focus-visible",
  active: "lr-force-active",
  disabled: "lr-force-disabled",
});

const ZOOM_PRESETS = Object.freeze([1, 1.5, 2]);
const COLOR_SCHEMES = Object.freeze(["auto", "light", "dark"]);

const DEFAULT_ENV_SIM = Object.freeze({
  colorScheme: "auto",
  zoom: 1,
  textSpacing: false,
  reducedMotion: false,
});

const WCAG_TEXT_SPACING_METRICS = Object.freeze({
  lineHeight: "1.5",
  letterSpacing: "0.12em",
  wordSpacing: "0.16em",
  paragraphSpacing: "2em",
});

const STATE_MATCHERS = Object.freeze({
  hover: {
    tokens: [/:hover(?![a-zA-Z0-9_-])/g],
    cls: `.${FORCE_STATE_CLASSES.hover}`,
  },
  focus: {
    tokens: [/:focus(?![a-zA-Z0-9_-])/g],
    cls: `.${FORCE_STATE_CLASSES.focus}`,
  },
  "focus-visible": {
    tokens: [/:focus-visible(?![a-zA-Z0-9_-])/g, /:focus(?![a-zA-Z0-9_-])/g],
    strictTokens: [/:focus-visible(?![a-zA-Z0-9_-])/g],
    cls: `.${FORCE_STATE_CLASSES["focus-visible"]}`,
  },
  active: {
    tokens: [/:active(?![a-zA-Z0-9_-])/g],
    cls: `.${FORCE_STATE_CLASSES.active}`,
  },
  disabled: {
    tokens: [
      /:disabled(?![a-zA-Z0-9_-])/g,
      /\[disabled(?:\s*=\s*(?:""|''|"disabled"|'disabled'|true|"true"|'true'))?\]/gi,
      /\[aria-disabled\s*=\s*(?:"true"|'true'|true)\]/gi,
    ],
    cls: `.${FORCE_STATE_CLASSES.disabled}`,
  },
});

const NATIVE_DISABLEABLE_TAGS = new Set([
  "BUTTON",
  "INPUT",
  "SELECT",
  "TEXTAREA",
  "FIELDSET",
  "OPTGROUP",
  "OPTION",
]);

function normalizeEnvSim(raw) {
  const src = raw && typeof raw === "object" ? raw : {};
  const colorScheme = COLOR_SCHEMES.includes(src.colorScheme) ? src.colorScheme : "auto";
  const rawZoom = Number(src.zoom);
  const zoom = ZOOM_PRESETS.includes(rawZoom)
    ? rawZoom
    : Number.isFinite(rawZoom) && rawZoom >= 1 && rawZoom <= 2.5
      ? Math.round(rawZoom * 100) / 100
      : 1;
  return {
    colorScheme,
    zoom,
    textSpacing: Boolean(src.textSpacing),
    reducedMotion: Boolean(src.reducedMotion),
  };
}

function isEnvSimActive(env) {
  const e = normalizeEnvSim(env);
  return e.colorScheme !== "auto" || e.zoom !== 1 || e.textSpacing || e.reducedMotion;
}

function normalizeForcedStates(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const item of list) {
    const clean = String(item || "").trim().toLowerCase().replace(/^:/, "");
    if (INTERACTIVE_STATES.includes(clean) && !out.includes(clean)) {
      out.push(clean);
    }
  }
  return out;
}

function testAnyRegex(str, list) {
  for (const re of list) {
    re.lastIndex = 0;
    if (re.test(str)) return true;
  }
  return false;
}

function replaceAllRegex(str, list, replacement) {
  let out = str;
  for (const re of list) {
    re.lastIndex = 0;
    out = out.replace(re, replacement);
  }
  return out;
}

/**
 * Pure selector rewriter for single or combined interactive states.
 * Preserves token boundaries so :focus never corrupts :focus-visible or :focus-within.
 */
function rewriteSelectorForStates(selector, activeStates) {
  const states = normalizeForcedStates(activeStates);
  if (!selector || !states.length) return null;

  const sel = String(selector).trim();
  if (!sel) return null;

  // Order focus-visible before focus so compound selectors never collide
  const ordered = [];
  for (const st of ["focus-visible", "hover", "focus", "active", "disabled"]) {
    if (states.includes(st)) ordered.push(st);
  }

  let rewritten = sel;
  let base = sel;
  const hitStates = [];

  for (const st of ordered) {
    const cfg = STATE_MATCHERS[st];
    if (!cfg) continue;
    // For focus-visible alone, rewrite :focus-visible AND plain :focus (since :focus also matches during keyboard focus-visible)
    const tokenList =
      st === "focus-visible" && states.includes("focus")
        ? cfg.strictTokens
        : cfg.tokens;
    if (!testAnyRegex(rewritten, tokenList)) continue;
    hitStates.push(st);
    rewritten = replaceAllRegex(rewritten, tokenList, cfg.cls);
    base = replaceAllRegex(base, tokenList, "");
  }

  if (!hitStates.length) return null;

  // Clean up bare universal/combinator artifacts if stripping pseudo-class left an empty compound segment
  const cleanBase = base
    .replace(/(^|[\s>+~])(?=$|[\s>+~])/g, "$1*")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleanBase || rewritten === sel) return null;
  return { rewritten, base: cleanBase, hitStates };
}

function walkCssRulesRecursive(ruleList, visit, wrappers = []) {
  if (!ruleList) return;
  const arr = Array.from(ruleList);
  for (const rule of arr) {
    if (!rule) continue;
    // StyleRule (type 1)
    if (rule.type === 1 && rule.selectorText) {
      visit(rule, wrappers);
      if (rule.cssRules && rule.cssRules.length) {
        // CSS Nesting children inherit parent selector context — skip raw relative nesting safely unless resolved
      }
      continue;
    }
    // MediaRule (type 4), SupportsRule (type 12), LayerBlockRule (name/condition)
    if (rule.cssRules && rule.cssRules.length) {
      let header = "";
      if (rule.type === 4 && rule.conditionText) {
        header = `@media ${rule.conditionText}`;
      } else if (rule.type === 12 && rule.conditionText) {
        header = `@supports ${rule.conditionText}`;
      } else if (typeof rule.name === "string" && rule.constructor?.name?.includes("Layer")) {
        header = rule.name ? `@layer ${rule.name}` : "@layer";
      }
      walkCssRulesRecursive(rule.cssRules, visit, header ? [...wrappers, header] : wrappers);
    }
  }
}

function wrapRuleText(bodyText, wrappers) {
  let out = bodyText;
  for (let i = wrappers.length - 1; i >= 0; i -= 1) {
    out = `${wrappers[i]} { ${out} }`;
  }
  return out;
}

/**
 * Inspects accessible stylesheets (including nested @media/@supports/@layer rules)
 * and synthesizes forced-state CSS rules matching `el` for all active states.
 */
function buildForcedStateStyles(el, activeStates, doc = globalThis.document) {
  const states = normalizeForcedStates(activeStates);
  const matchedByState = Object.fromEntries(INTERACTIVE_STATES.map((s) => [s, 0]));
  if (!el || !doc || !states.length) {
    return { css: "", matchedByState, totalRules: 0, states };
  }

  const cssOut = [];
  let totalRules = 0;
  const sheets = Array.from(doc.styleSheets || []);

  for (const sheet of sheets) {
    // Ignore our own injected force style sheets
    if (sheet.ownerNode && sheet.ownerNode.dataset && sheet.ownerNode.dataset.rlForce === "1") {
      continue;
    }
    let rules;
    try {
      rules = sheet.cssRules;
    } catch {
      continue;
    }
    if (!rules) continue;

    walkCssRulesRecursive(rules, (rule, wrappers) => {
      if (!rule.style?.cssText) return;
      const selectors = splitCssList(rule.selectorText, ",");
      const matchedSelectors = [];
      const statesForRule = new Set();

      for (const sel of selectors) {
        const res = rewriteSelectorForStates(sel, states);
        if (!res) continue;

        let isMatch = false;
        try {
          if (typeof el.matches === "function" && el.matches(res.base)) {
            isMatch = true;
          }
        } catch {
          // Ignore invalid/unsupported base selector
        }

        // Also support descendant rules like `.card:hover .btn` when forcing state on `.card`
        if (!isMatch && /[\s>+~]/.test(res.base)) {
          const forcedSeg = res.rewritten.split(/[\s>+~]+/).find((part) => part.includes(".lr-force-"));
          if (forcedSeg) {
            const segBase = forcedSeg.replace(/\.lr-force-[a-z-]+/g, "").trim() || "*";
            try {
              if (typeof el.matches === "function" && el.matches(segBase)) {
                isMatch = true;
              }
            } catch {
              // Ignore
            }
          }
        }

        if (isMatch) {
          matchedSelectors.push(res.rewritten);
          for (const st of res.hitStates) statesForRule.add(st);
        }
      }

      if (matchedSelectors.length) {
        totalRules += 1;
        for (const st of statesForRule) {
          matchedByState[st] = (matchedByState[st] || 0) + 1;
        }
        const rawBlock = `${matchedSelectors.join(", ")} { ${rule.style.cssText} }`;
        cssOut.push(wrapRuleText(rawBlock, wrappers));
      }
    });
  }

  return {
    css: cssOut.join("\n"),
    matchedByState,
    totalRules,
    states,
  };
}

/**
 * Evaluates whether a visible focus indicator is present on `el` (WCAG 2.4.7).
 */
function inspectFocusIndicator(el, baselineStyle, doc = globalThis.document) {
  if (!el || !doc?.defaultView) {
    return { hasVisibleRing: false, reason: "unavailable" };
  }
  const cs = doc.defaultView.getComputedStyle(el);
  const outlineWidth = parseFloat(cs.outlineWidth) || 0;
  const outlineVisible =
    cs.outlineStyle && cs.outlineStyle !== "none" && cs.outlineStyle !== "hidden" && outlineWidth > 0;

  if (outlineVisible) {
    return {
      hasVisibleRing: true,
      reason: `outline ${cs.outlineWidth} ${cs.outlineStyle}`,
    };
  }

  if (baselineStyle) {
    if (cs.boxShadow && cs.boxShadow !== "none" && cs.boxShadow !== baselineStyle.boxShadow) {
      return { hasVisibleRing: true, reason: "box-shadow ring" };
    }
    if (cs.borderColor !== baselineStyle.borderColor || cs.backgroundColor !== baselineStyle.backgroundColor) {
      return { hasVisibleRing: true, reason: "surface/border shift" };
    }
  } else if (cs.boxShadow && cs.boxShadow !== "none") {
    return { hasVisibleRing: true, reason: "box-shadow" };
  }

  return { hasVisibleRing: false, reason: "missing-focus-ring" };
}

/**
 * Stateful controller for forcing multiple pseudo-states & native disabled attributes on a target element.
 */
function createElementStateController(doc = globalThis.document) {
  let target = null;
  let forceStyleEl = null;
  let activeStates = new Set();
  let baselineSnapshot = null;
  let savedDisabledAttr = null;
  let savedAriaDisabled = null;
  let lastReport = {
    css: "",
    matchedByState: Object.fromEntries(INTERACTIVE_STATES.map((s) => [s, 0])),
    totalRules: 0,
    states: [],
    focusRing: null,
  };

  function captureBaseline(el) {
    if (!el || !doc?.defaultView) return null;
    const cs = doc.defaultView.getComputedStyle(el);
    return {
      outlineStyle: cs.outlineStyle,
      outlineWidth: cs.outlineWidth,
      boxShadow: cs.boxShadow,
      borderColor: cs.borderColor,
      backgroundColor: cs.backgroundColor,
    };
  }

  function restoreDisabledAttrs(el) {
    if (!el) return;
    if (savedDisabledAttr !== null) {
      if (savedDisabledAttr === false) {
        el.removeAttribute("disabled");
      } else {
        el.setAttribute("disabled", savedDisabledAttr);
      }
      savedDisabledAttr = null;
    }
    if (savedAriaDisabled !== null) {
      if (savedAriaDisabled === false) {
        el.removeAttribute("aria-disabled");
      } else {
        el.setAttribute("aria-disabled", savedAriaDisabled);
      }
      savedAriaDisabled = null;
    }
  }

  function applyDisabledAttrs(el, enabled) {
    if (!el) return;
    if (enabled) {
      if (savedDisabledAttr === null && NATIVE_DISABLEABLE_TAGS.has(el.tagName)) {
        savedDisabledAttr = el.hasAttribute("disabled") ? el.getAttribute("disabled") || "" : false;
        el.setAttribute("disabled", "");
      }
      if (savedAriaDisabled === null) {
        savedAriaDisabled = el.hasAttribute("aria-disabled") ? el.getAttribute("aria-disabled") || "" : false;
        el.setAttribute("aria-disabled", "true");
      }
    } else {
      restoreDisabledAttrs(el);
    }
  }

  function clear() {
    if (target) {
      for (const cls of Object.values(FORCE_STATE_CLASSES)) {
        target.classList.remove(cls);
      }
      target.removeAttribute("data-lr-force-states");
      restoreDisabledAttrs(target);
    }
    if (forceStyleEl) {
      forceStyleEl.remove();
      forceStyleEl = null;
    }
    activeStates.clear();
    baselineSnapshot = null;
    lastReport = {
      css: "",
      matchedByState: Object.fromEntries(INTERACTIVE_STATES.map((s) => [s, 0])),
      totalRules: 0,
      states: [],
      focusRing: null,
    };
  }

  function setTarget(el) {
    if (target === el) return;
    clear();
    target = el || null;
    if (target) {
      baselineSnapshot = captureBaseline(target);
    }
  }

  function sync() {
    if (!target) return lastReport;
    const states = normalizeForcedStates(Array.from(activeStates));

    for (const [key, cls] of Object.entries(FORCE_STATE_CLASSES)) {
      target.classList.toggle(cls, states.includes(key));
    }

    if (states.length) {
      target.setAttribute("data-lr-force-states", states.join(" "));
    } else {
      target.removeAttribute("data-lr-force-states");
    }

    applyDisabledAttrs(target, states.includes("disabled"));

    if (forceStyleEl) {
      forceStyleEl.remove();
      forceStyleEl = null;
    }

    const report = buildForcedStateStyles(target, states, doc);
    if (report.css && doc?.head) {
      forceStyleEl = doc.createElement("style");
      forceStyleEl.dataset.rlForce = "1";
      forceStyleEl.textContent = report.css;
      doc.head.appendChild(forceStyleEl);
    }

    const checkFocus = states.includes("focus-visible") || states.includes("focus");
    const focusRing = checkFocus ? inspectFocusIndicator(target, baselineSnapshot, doc) : null;

    lastReport = {
      ...report,
      focusRing,
    };
    return lastReport;
  }

  return {
    setTarget,
    toggle(st) {
      const clean = normalizeForcedStates([st])[0];
      if (!clean) return lastReport;
      if (activeStates.has(clean)) activeStates.delete(clean);
      else activeStates.add(clean);
      return sync();
    },
    setStates(list) {
      activeStates = new Set(normalizeForcedStates(list));
      return sync();
    },
    has: (st) => activeStates.has(st),
    getStates: () => normalizeForcedStates(Array.from(activeStates)),
    getReport: () => lastReport,
    clear,
  };
}

/**
 * Extracts CSS rules nested under `@media (prefers-color-scheme: dark|light)`
 * so the page simulator can activate native dark/light media queries without DevTools.
 */
function collectPrefersColorSchemeRules(scheme, doc = globalThis.document) {
  if ((scheme !== "dark" && scheme !== "light") || !doc) {
    return { css: "", count: 0 };
  }
  const targetRe = new RegExp(`prefers-color-scheme\\s*:\\s*${scheme}\\b`, "i");
  const blocks = [];
  let count = 0;

  function walk(ruleList) {
    if (!ruleList) return;
    for (const rule of Array.from(ruleList)) {
      if (!rule) continue;
      if (rule.type === 4 && typeof rule.conditionText === "string" && targetRe.test(rule.conditionText)) {
        const inner = Array.from(rule.cssRules || [])
          .map((r) => r.cssText)
          .filter(Boolean);
        if (inner.length) {
          count += inner.length;
          blocks.push(inner.join("\n"));
        }
        continue;
      }
      if (rule.cssRules && rule.cssRules.length) {
        walk(rule.cssRules);
      }
    }
  }

  for (const sheet of Array.from(doc.styleSheets || [])) {
    if (sheet.ownerNode && sheet.ownerNode.id === "dsh-redline-env-style") continue;
    let rules;
    try {
      rules = sheet.cssRules;
    } catch {
      continue;
    }
    walk(rules);
  }

  return { css: blocks.join("\n"), count };
}

/**
 * Generates the scoped stylesheet for Page Environment & WCAG 1.4.4 / 1.4.12 simulation.
 * Strictly scopes rules to `body` so `#dsh-redline-host` (sibling on `<html>`) is never distorted.
 */
function buildPageEnvCss(envInput, options = {}) {
  const env = normalizeEnvSim(envInput);
  const parts = [];

  if (env.colorScheme === "dark" || env.colorScheme === "light") {
    parts.push(`:root { color-scheme: ${env.colorScheme} !important; }`);
    if (options.schemeMediaCss) {
      parts.push(`/* Extracted @media (prefers-color-scheme: ${env.colorScheme}) */\n${options.schemeMediaCss}`);
    }
  }

  if (env.textSpacing) {
    parts.push(
      [
        "/* WCAG 1.4.12 Text Spacing */",
        "body, body *:not(svg):not(svg *):not(script):not(style) {",
        `  line-height: ${WCAG_TEXT_SPACING_METRICS.lineHeight} !important;`,
        `  letter-spacing: ${WCAG_TEXT_SPACING_METRICS.letterSpacing} !important;`,
        `  word-spacing: ${WCAG_TEXT_SPACING_METRICS.wordSpacing} !important;`,
        "}",
        "body p, body li, body blockquote, body dd, body dt {",
        `  margin-bottom: ${WCAG_TEXT_SPACING_METRICS.paragraphSpacing} !important;`,
        "}",
      ].join("\n")
    );
  }

  if (env.reducedMotion) {
    parts.push(
      [
        "/* Simulated prefers-reduced-motion: reduce */",
        "body, body *, body *::before, body *::after {",
        "  animation-duration: 0.01ms !important;",
        "  animation-iteration-count: 1 !important;",
        "  transition-duration: 0.01ms !important;",
        "  scroll-behavior: auto !important;",
        "}",
      ].join("\n")
    );
  }

  return parts.join("\n\n");
}

/**
 * Scans the live document for WCAG 1.4.4 (Reflow / Zoom 200%) & WCAG 1.4.12 (Text Spacing)
 * clipping or horizontal overflow issues.
 */
function scanReflowAndClipping(doc = globalThis.document, maxItems = 12) {
  const win = doc?.defaultView || globalThis.window;
  if (!doc || !doc.body || !win) {
    return { horizontalOverflowPx: 0, clippedCount: 0, clipped: [] };
  }

  const vw = win.innerWidth || doc.documentElement.clientWidth || 0;
  const horizontalOverflowPx = Math.max(0, Math.round((doc.documentElement.scrollWidth || 0) - vw));
  const clipped = [];

  const nodes = doc.body.querySelectorAll("*");
  for (let i = 0; i < nodes.length; i += 1) {
    const node = nodes[i];
    if (!node || isOverlayNode(node)) continue;
    const tag = node.tagName;
    if (tag === "SCRIPT" || tag === "STYLE" || tag === "SVG" || tag === "PATH" || tag === "IFRAME") continue;

    const cs = win.getComputedStyle(node);
    if (!cs || cs.display === "none" || cs.visibility === "hidden") continue;

    const ovX = cs.overflowX || cs.overflow || "";
    const ovY = cs.overflowY || cs.overflow || "";
    const clipsX = ovX === "hidden" || ovX === "clip";
    const clipsY = ovY === "hidden" || ovY === "clip";
    if (!clipsX && !clipsY) continue;

    const text = (node.textContent || "").trim();
    if (!text) continue;

    const rect = node.getBoundingClientRect();
    if (rect.width < 8 || rect.height < 8) continue;

    // Ignore intentional single-line ellipsis truncation on tiny labels unless vertical clipping occurs
    const overflowY = clipsY ? Math.round(node.scrollHeight - node.clientHeight) : 0;
    const overflowX = clipsX && cs.textOverflow !== "ellipsis" ? Math.round(node.scrollWidth - node.clientWidth) : 0;

    if (overflowY > 3 || overflowX > 4) {
      // Avoid double-reporting parent wrappers when an inner child is the actual clipped box
      const parentAlready = clipped.some((c) => c.element && node.contains(c.element));
      if (!parentAlready) {
        clipped.push({
          element: node,
          label: quickLabel(node),
          selector: cssPath(node),
          axis: overflowY > 3 && overflowX > 4 ? "both" : overflowY > 3 ? "vertical" : "horizontal",
          overflowX: Math.max(0, overflowX),
          overflowY: Math.max(0, overflowY),
          height: Math.round(rect.height),
        });
      }
      if (clipped.length >= maxItems) break;
    }
  }

  return {
    horizontalOverflowPx,
    clippedCount: clipped.length,
    clipped,
  };
}

/**
 * Manages page-level Dark/Light, Zoom 200%, WCAG 1.4.12 Text Spacing, and Reduced Motion
 * cleanly while preserving and restoring the host page's exact original DOM attributes/styles.
 */
function createPageEnvController(doc = globalThis.document) {
  let styleEl = null;
  let current = { ...DEFAULT_ENV_SIM };
  let schemeRulesMatched = 0;

  let capturedOriginals = false;
  let origHtmlColorScheme = "";
  let origDataTheme = null;
  let origHadDarkClass = false;
  let origHadLightClass = false;
  let origBodyZoom = "";

  function captureOriginals() {
    if (capturedOriginals || !doc?.documentElement || !doc?.body) return;
    capturedOriginals = true;
    const html = doc.documentElement;
    origHtmlColorScheme = html.style.colorScheme || "";
    origDataTheme = html.hasAttribute("data-theme") ? html.getAttribute("data-theme") : null;
    origHadDarkClass = html.classList.contains("dark");
    origHadLightClass = html.classList.contains("light");
    origBodyZoom = doc.body.style.zoom || "";
  }

  function restoreOriginals() {
    if (!capturedOriginals || !doc?.documentElement || !doc?.body) return;
    const html = doc.documentElement;
    html.style.colorScheme = origHtmlColorScheme;
    if (origDataTheme === null) html.removeAttribute("data-theme");
    else html.setAttribute("data-theme", origDataTheme);
    html.classList.toggle("dark", origHadDarkClass);
    html.classList.toggle("light", origHadLightClass);
    html.removeAttribute("data-lr-page-scheme");
    html.removeAttribute("data-lr-zoom");
    html.removeAttribute("data-lr-text-spacing");
    html.removeAttribute("data-lr-reduced-motion");
    doc.body.style.zoom = origBodyZoom;
    capturedOriginals = false;
  }

  function apply(nextEnv) {
    current = normalizeEnvSim(nextEnv);
    const active = isEnvSimActive(current);

    if (styleEl) {
      styleEl.remove();
      styleEl = null;
    }
    schemeRulesMatched = 0;

    if (!active) {
      restoreOriginals();
      return { env: current, schemeRulesMatched: 0 };
    }

    if (!doc?.documentElement || !doc?.body) {
      return { env: current, schemeRulesMatched: 0 };
    }

    captureOriginals();
    const html = doc.documentElement;

    // 1. Color scheme simulation (native CSSOM @media extraction + color-scheme + root classes/attrs)
    let schemeMediaCss = "";
    if (current.colorScheme === "dark" || current.colorScheme === "light") {
      const extracted = collectPrefersColorSchemeRules(current.colorScheme, doc);
      schemeMediaCss = extracted.css;
      schemeRulesMatched = extracted.count;

      html.style.colorScheme = current.colorScheme;
      html.setAttribute("data-lr-page-scheme", current.colorScheme);
      html.setAttribute("data-theme", current.colorScheme);
      html.classList.toggle("dark", current.colorScheme === "dark");
      html.classList.toggle("light", current.colorScheme === "light");
    } else {
      html.style.colorScheme = origHtmlColorScheme;
      html.removeAttribute("data-lr-page-scheme");
      if (origDataTheme === null) html.removeAttribute("data-theme");
      else html.setAttribute("data-theme", origDataTheme);
      html.classList.toggle("dark", origHadDarkClass);
      html.classList.toggle("light", origHadLightClass);
    }

    // 2. Zoom 150%/200% (WCAG 1.4.4) strictly on document.body so #dsh-redline-host stays 100% crisp
    if (current.zoom !== 1) {
      doc.body.style.zoom = String(current.zoom);
      html.setAttribute("data-lr-zoom", String(Math.round(current.zoom * 100)));
    } else {
      doc.body.style.zoom = origBodyZoom;
      html.removeAttribute("data-lr-zoom");
    }

    // 3. Data attributes for styling hooks & testability
    if (current.textSpacing) html.setAttribute("data-lr-text-spacing", "1");
    else html.removeAttribute("data-lr-text-spacing");

    if (current.reducedMotion) html.setAttribute("data-lr-reduced-motion", "1");
    else html.removeAttribute("data-lr-reduced-motion");

    // 4. Inject scoped CSS sheet
    const cssText = buildPageEnvCss(current, { schemeMediaCss });
    if (cssText && doc.head) {
      styleEl = doc.createElement("style");
      styleEl.id = "dsh-redline-env-style";
      styleEl.textContent = cssText;
      doc.head.appendChild(styleEl);
    }

    return { env: current, schemeRulesMatched };
  }

  return {
    apply,
    getState: () => ({ ...current }),
    getSchemeRulesMatched: () => schemeRulesMatched,
    scanReflow: () => scanReflowAndClipping(doc),
    reset() {
      return apply(DEFAULT_ENV_SIM);
    },
    destroy() {
      apply(DEFAULT_ENV_SIM);
    },
  };
}

/**
 * Builds structured pin simulation context if any element pseudo-state or page environment simulation is active.
 */
function buildPinSimState({ forcedStates = [], envSim = null, reflow = null } = {}) {
  const states = normalizeForcedStates(forcedStates);
  const env = normalizeEnvSim(envSim);
  const envActive = isEnvSimActive(env);
  if (!states.length && !envActive) return null;

  const out = {};
  if (states.length) out.forcedStates = states;
  if (env.colorScheme !== "auto") out.colorScheme = env.colorScheme;
  if (env.zoom !== 1) out.zoom = env.zoom;
  if (env.textSpacing) out.textSpacing = true;
  if (env.reducedMotion) out.reducedMotion = true;
  if (reflow && (reflow.clippedCount > 0 || reflow.horizontalOverflowPx > 0)) {
    out.reflow = {
      clippedCount: Number(reflow.clippedCount) || 0,
      horizontalOverflowPx: Number(reflow.horizontalOverflowPx) || 0,
    };
  }
  return out;
}

function serializeSimStateForTransport(simState) {
  if (!simState || typeof simState !== "object") return null;
  const states = normalizeForcedStates(simState.forcedStates || []);
  const colorScheme = simState.colorScheme === "dark" || simState.colorScheme === "light" ? simState.colorScheme : null;
  const zoomNum = Number(simState.zoom);
  const zoom = Number.isFinite(zoomNum) && zoomNum > 1 && zoomNum <= 3 ? Math.round(zoomNum * 100) / 100 : null;
  const textSpacing = Boolean(simState.textSpacing);
  const reducedMotion = Boolean(simState.reducedMotion);

  if (!states.length && !colorScheme && !zoom && !textSpacing && !reducedMotion) return null;

  const out = {};
  if (states.length) out.forcedStates = states;
  if (colorScheme) out.colorScheme = colorScheme;
  if (zoom) out.zoom = zoom;
  if (textSpacing) out.textSpacing = true;
  if (reducedMotion) out.reducedMotion = true;
  if (simState.reflow && typeof simState.reflow === "object") {
    const cc = Number(simState.reflow.clippedCount) || 0;
    const ox = Number(simState.reflow.horizontalOverflowPx) || 0;
    if (cc > 0 || ox > 0) out.reflow = { clippedCount: cc, horizontalOverflowPx: ox };
  }
  return out;
}

function formatSimStateSummary(simState) {
  const s = serializeSimStateForTransport(simState);
  if (!s) return "";
  const parts = [];
  if (s.forcedStates?.length) {
    parts.push(s.forcedStates.map((st) => `:${st}`).join(" "));
  }
  if (s.colorScheme) {
    parts.push(s.colorScheme === "dark" ? "Dark" : "Light");
  }
  if (s.zoom) {
    parts.push(`Zoom ${Math.round(s.zoom * 100)}%`);
  }
  if (s.textSpacing) {
    parts.push("WCAG 1.4.12 Spacing");
  }
  if (s.reducedMotion) {
    parts.push("Reduced Motion");
  }
  return parts.join(" · ");
}

  exports.normalizeEnvSim = normalizeEnvSim;
  exports.isEnvSimActive = isEnvSimActive;
  exports.normalizeForcedStates = normalizeForcedStates;
  exports.rewriteSelectorForStates = rewriteSelectorForStates;
  exports.buildForcedStateStyles = buildForcedStateStyles;
  exports.inspectFocusIndicator = inspectFocusIndicator;
  exports.createElementStateController = createElementStateController;
  exports.collectPrefersColorSchemeRules = collectPrefersColorSchemeRules;
  exports.buildPageEnvCss = buildPageEnvCss;
  exports.scanReflowAndClipping = scanReflowAndClipping;
  exports.createPageEnvController = createPageEnvController;
  exports.buildPinSimState = buildPinSimState;
  exports.serializeSimStateForTransport = serializeSimStateForTransport;
  exports.formatSimStateSummary = formatSimStateSummary;
  exports.INTERACTIVE_STATES = INTERACTIVE_STATES;
  exports.FORCE_STATE_CLASSES = FORCE_STATE_CLASSES;
  exports.ZOOM_PRESETS = ZOOM_PRESETS;
  exports.COLOR_SCHEMES = COLOR_SCHEMES;
  exports.DEFAULT_ENV_SIM = DEFAULT_ENV_SIM;
  exports.WCAG_TEXT_SPACING_METRICS = WCAG_TEXT_SPACING_METRICS;
  };

  __mods["core/draw-engine.js"] = function(__req, exports) {
const { snapAngle } = __req("core/geometry.js");

const SHAPE_DEFS = Object.freeze([
  { id: "line", icon: "line", labelKey: "drawLine", fallback: "Line" },
  { id: "arrow", icon: "arrow", labelKey: "drawArrow", fallback: "Arrow" },
  { id: "rect", icon: "rect", labelKey: "drawRect", fallback: "Rectangle" },
  { id: "ellipse", icon: "ellipse", labelKey: "drawCircle", fallback: "Ellipse" },
  { id: "step", icon: "step", labelKey: "drawStep", fallback: "Step badge" },
]);

const DRAW_COLORS = Object.freeze([
  { value: "#e11d2e", labelKey: "drawColorRed", name: "Redline" },
  { value: "#f59e0b", labelKey: "drawColorAmber", name: "Amber" },
  { value: "#10b981", labelKey: "drawColorGreen", name: "Emerald" },
  { value: "#3b82f6", labelKey: "drawColorBlue", name: "Cobalt" },
  { value: "#a855f7", labelKey: "drawColorPurple", name: "Violet" },
  { value: "#f5f4f0", labelKey: "drawColorWhite", name: "Chalk" },
]);

const DRAW_WIDTHS = Object.freeze([
  { value: 2, labelKey: "drawWidthThin", fallback: "Thin", dot: 5 },
  { value: 4, labelKey: "drawWidthMed", fallback: "Medium", dot: 8 },
  { value: 7, labelKey: "drawWidthBold", fallback: "Bold", dot: 12 },
]);

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function quadPoint(x1, y1, cx, cy, x2, y2, t) {
  const mt = 1 - t;
  return {
    x: mt * mt * x1 + 2 * mt * t * cx + t * t * x2,
    y: mt * mt * y1 + 2 * mt * t * cy + t * t * y2,
  };
}

function resizeHandleCursor(id) {
  if (!id) return "default";
  if (id === "p1" || id === "p2" || id === "mid" || id === "start" || id === "end" || id === "move") {
    return "move";
  }
  if (id === "n" || id === "s") return "ns-resize";
  if (id === "e" || id === "w") return "ew-resize";
  if (id === "nw" || id === "se") return "nwse-resize";
  if (id === "ne" || id === "sw") return "nesw-resize";
  return "pointer";
}

function itemBBox(item) {
  if (!item) return { x: 0, y: 0, w: 0, h: 0 };
  if (item.type === "stroke") {
    const pts = item.points || [];
    if (!pts.length) return { x: 0, y: 0, w: 0, h: 0 };
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const p of pts) {
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
    }
    return { x: minX, y: minY, w: Math.max(4, maxX - minX), h: Math.max(4, maxY - minY) };
  }
  if (item.type === "line" || item.type === "arrow") {
    let minX = Math.min(item.x1, item.x2);
    let minY = Math.min(item.y1, item.y2);
    let maxX = Math.max(item.x1, item.x2);
    let maxY = Math.max(item.y1, item.y2);
    if (item.curved && Number.isFinite(item.cx) && Number.isFinite(item.cy)) {
      const mid = quadPoint(item.x1, item.y1, item.cx, item.cy, item.x2, item.y2, 0.5);
      minX = Math.min(minX, mid.x);
      minY = Math.min(minY, mid.y);
      maxX = Math.max(maxX, mid.x);
      maxY = Math.max(maxY, mid.y);
    }
    return { x: minX, y: minY, w: Math.max(4, maxX - minX), h: Math.max(4, maxY - minY) };
  }
  if (item.type === "rect" || item.type === "ellipse") {
    const x = item.w >= 0 ? item.x : item.x + item.w;
    const y = item.h >= 0 ? item.y : item.y + item.h;
    return { x, y, w: Math.abs(item.w), h: Math.abs(item.h) };
  }
  if (item.type === "step") {
    const r = item.radius || 14;
    return { x: item.x - r, y: item.y - r, w: r * 2, h: r * 2 };
  }
  if (item.type === "text") {
    const text = String(item.text || "");
    const fontSize = item.fontSize || 15;
    const w = Math.max(24, text.length * (fontSize * 0.58));
    const h = Math.round(fontSize * 1.35);
    return { x: item.x, y: item.y, w, h };
  }
  return { x: 0, y: 0, w: 0, h: 0 };
}

function itemHandles(item) {
  if (!item) return [];
  if (item.type === "line" || item.type === "arrow") {
    let mx = (item.x1 + item.x2) / 2;
    let my = (item.y1 + item.y2) / 2;
    if (item.curved && Number.isFinite(item.cx) && Number.isFinite(item.cy)) {
      mx = (item.x1 + 2 * item.cx + item.x2) / 4;
      my = (item.y1 + 2 * item.cy + item.y2) / 4;
    }
    return [
      { id: "p1", x: item.x1, y: item.y1 },
      { id: "mid", x: mx, y: my },
      { id: "p2", x: item.x2, y: item.y2 },
    ];
  }
  if (item.type === "rect" || item.type === "ellipse") {
    const b = itemBBox(item);
    return [
      { id: "nw", x: b.x, y: b.y },
      { id: "ne", x: b.x + b.w, y: b.y },
      { id: "se", x: b.x + b.w, y: b.y + b.h },
      { id: "sw", x: b.x, y: b.y + b.h },
      { id: "n", x: b.x + b.w / 2, y: b.y },
      { id: "s", x: b.x + b.w / 2, y: b.y + b.h },
      { id: "w", x: b.x, y: b.y + b.h / 2 },
      { id: "e", x: b.x + b.w, y: b.y + b.h / 2 },
    ];
  }
  if (item.type === "step" || item.type === "text") {
    const b = itemBBox(item);
    return [{ id: "move", x: b.x + b.w / 2, y: b.y + b.h / 2 }];
  }
  return [];
}

function hitTestHandle(item, px, py, tol = 11) {
  for (const h of itemHandles(item)) {
    if (Math.hypot(px - h.x, py - h.y) <= tol) {
      return h.id;
    }
  }
  return null;
}

function drawHit(item, px, py, tol = 10) {
  if (!item) return false;
  const pad = Math.max(tol, (item.width || 3) + 5);

  if (item.type === "stroke") {
    const pts = item.points || [];
    if (pts.length === 1) return Math.hypot(px - pts[0].x, py - pts[0].y) <= pad;
    for (let i = 1; i < pts.length; i++) {
      if (distToSegment(px, py, pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y) <= pad) {
        return true;
      }
    }
    return false;
  }

  if (item.type === "line" || item.type === "arrow") {
    if (item.curved && Number.isFinite(item.cx) && Number.isFinite(item.cy)) {
      let prev = { x: item.x1, y: item.y1 };
      for (let i = 1; i <= 20; i++) {
        const cur = quadPoint(item.x1, item.y1, item.cx, item.cy, item.x2, item.y2, i / 20);
        if (distToSegment(px, py, prev.x, prev.y, cur.x, cur.y) <= pad) return true;
        prev = cur;
      }
      return false;
    }
    return distToSegment(px, py, item.x1, item.y1, item.x2, item.y2) <= pad;
  }

  if (item.type === "rect") {
    const b = itemBBox(item);
    const inOuter = px >= b.x - pad && px <= b.x + b.w + pad && py >= b.y - pad && py <= b.y + b.h + pad;
    if (!inOuter) return false;
    if (b.w < pad * 3 || b.h < pad * 3) return true;
    const inInner = px >= b.x + pad && px <= b.x + b.w - pad && py >= b.y + pad && py <= b.y + b.h - pad;
    return !inInner;
  }

  if (item.type === "ellipse") {
    const b = itemBBox(item);
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;
    const rx = Math.max(4, b.w / 2);
    const ry = Math.max(4, b.h / 2);
    const norm = Math.hypot((px - cx) / rx, (py - cy) / ry);
    const tolNorm = pad / Math.min(rx, ry);
    return Math.abs(norm - 1) <= Math.max(0.24, tolNorm);
  }

  if (item.type === "step") {
    const r = (item.radius || 14) + 4;
    return Math.hypot(px - item.x, py - item.y) <= r;
  }

  if (item.type === "text") {
    const b = itemBBox(item);
    return px >= b.x - 4 && px <= b.x + b.w + 4 && py >= b.y - 4 && py <= b.y + b.h + 4;
  }

  return false;
}

function hitTestDraw(items, px, py, tol = 10) {
  if (!Array.isArray(items)) return -1;
  for (let i = items.length - 1; i >= 0; i--) {
    if (drawHit(items[i], px, py, tol)) return i;
  }
  return -1;
}

function moveDrawItem(item, dx, dy) {
  const copy = JSON.parse(JSON.stringify(item));
  if (copy.type === "stroke") {
    copy.points = (copy.points || []).map((p) => ({ x: p.x + dx, y: p.y + dy }));
  } else if (copy.type === "line" || copy.type === "arrow") {
    copy.x1 += dx;
    copy.y1 += dy;
    copy.x2 += dx;
    copy.y2 += dy;
    if (copy.curved && Number.isFinite(copy.cx) && Number.isFinite(copy.cy)) {
      copy.cx += dx;
      copy.cy += dy;
    }
  } else {
    copy.x += dx;
    copy.y += dy;
  }
  return copy;
}

function applyResize(item, handleId, px, py, shiftKey = false) {
  const copy = JSON.parse(JSON.stringify(item));
  if (copy.type === "line" || copy.type === "arrow") {
    if (handleId === "p1" || handleId === "start") {
      const snapped = shiftKey ? snapAngle({ x: copy.x2, y: copy.y2 }, { x: px, y: py }) : { x: px, y: py };
      copy.x1 = snapped.x;
      copy.y1 = snapped.y;
    } else if (handleId === "p2" || handleId === "end") {
      const snapped = shiftKey ? snapAngle({ x: copy.x1, y: copy.y1 }, { x: px, y: py }) : { x: px, y: py };
      copy.x2 = snapped.x;
      copy.y2 = snapped.y;
    } else if (handleId === "mid") {
      // Quadratic Bezier control point so the curve passes directly through (px, py) at t=0.5
      copy.cx = 2 * px - (copy.x1 + copy.x2) / 2;
      copy.cy = 2 * py - (copy.y1 + copy.y2) / 2;
      copy.curved = true;
    }
    return copy;
  }

  if (copy.type === "rect" || copy.type === "ellipse") {
    const b = itemBBox(copy);
    let x1 = b.x;
    let y1 = b.y;
    let x2 = b.x + b.w;
    let y2 = b.y + b.h;
    if (handleId.includes("w")) x1 = px;
    if (handleId.includes("e")) x2 = px;
    if (handleId.includes("n")) y1 = py;
    if (handleId.includes("s")) y2 = py;
    copy.x = Math.min(x1, x2);
    copy.y = Math.min(y1, y2);
    copy.w = Math.max(8, Math.abs(x2 - x1));
    copy.h = Math.max(8, Math.abs(y2 - y1));
    return copy;
  }

  if ((copy.type === "step" || copy.type === "text") && handleId === "move") {
    const b = itemBBox(copy);
    const dx = px - (b.x + b.w / 2);
    const dy = py - (b.y + b.h / 2);
    copy.x += dx;
    copy.y += dy;
  }
  return copy;
}

function drawRoundedRectPath(ctx, x, y, w, h, r) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function renderDrawItem(ctx, item, opts = {}) {
  if (!ctx || !item) return;
  const color = item.color || "#e11d2e";
  const width = item.width || 3;

  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  if (item.type === "stroke") {
    const pts = item.points || [];
    if (pts.length === 1) {
      ctx.beginPath();
      ctx.arc(pts[0].x, pts[0].y, width / 2, 0, Math.PI * 2);
      ctx.fill();
    } else if (pts.length > 1) {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length - 1; i++) {
        const mx = (pts[i].x + pts[i + 1].x) / 2;
        const my = (pts[i].y + pts[i + 1].y) / 2;
        ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
      }
      const last = pts[pts.length - 1];
      ctx.lineTo(last.x, last.y);
      ctx.stroke();
    }
  } else if (item.type === "line" || item.type === "arrow") {
    const isCurved = Boolean(item.curved && Number.isFinite(item.cx) && Number.isFinite(item.cy));
    ctx.beginPath();
    ctx.moveTo(item.x1, item.y1);
    if (isCurved) {
      ctx.quadraticCurveTo(item.cx, item.cy, item.x2, item.y2);
    } else {
      ctx.lineTo(item.x2, item.y2);
    }
    ctx.stroke();

    if (item.type === "arrow") {
      const angle = isCurved
        ? Math.atan2(item.y2 - item.cy, item.x2 - item.cx)
        : Math.atan2(item.y2 - item.y1, item.x2 - item.x1);
      const headLen = Math.max(12, width * 3.6);
      ctx.beginPath();
      ctx.moveTo(item.x2, item.y2);
      ctx.lineTo(item.x2 - headLen * Math.cos(angle - Math.PI / 6.5), item.y2 - headLen * Math.sin(angle - Math.PI / 6.5));
      ctx.lineTo(item.x2 - headLen * Math.cos(angle + Math.PI / 6.5), item.y2 - headLen * Math.sin(angle + Math.PI / 6.5));
      ctx.closePath();
      ctx.fill();
    }
  } else if (item.type === "rect") {
    const b = itemBBox(item);
    drawRoundedRectPath(ctx, b.x, b.y, b.w, b.h, Math.min(10, Math.min(b.w, b.h) * 0.2));
    ctx.save();
    ctx.globalAlpha = 0.08;
    ctx.fill();
    ctx.restore();
    ctx.stroke();
  } else if (item.type === "ellipse") {
    const b = itemBBox(item);
    ctx.beginPath();
    ctx.ellipse(b.x + b.w / 2, b.y + b.h / 2, Math.max(2, b.w / 2), Math.max(2, b.h / 2), 0, 0, Math.PI * 2);
    ctx.save();
    ctx.globalAlpha = 0.08;
    ctx.fill();
    ctx.restore();
    ctx.stroke();
  } else if (item.type === "step") {
    const r = item.radius || 14;
    ctx.beginPath();
    ctx.arc(item.x, item.y, r + 2, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(13, 14, 18, 0.85)";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(item.x, item.y, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.fillStyle = color === "#f5f4f0" || color === "#f59e0b" ? "#111216" : "#ffffff";
    ctx.font = '700 13px "JetBrains Mono", ui-monospace, monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(item.step ?? 1), item.x, item.y + 0.5);
  } else if (item.type === "text") {
    const text = String(item.text || "");
    if (text) {
      const fontSize = item.fontSize || 15;
      ctx.font = `600 ${fontSize}px "DM Sans", "Segoe UI", system-ui, sans-serif`;
      ctx.textAlign = "start";
      ctx.textBaseline = "top";
      ctx.fillStyle = color;
      ctx.fillText(text, item.x, item.y);
    }
  }

  if (opts.selected) {
    ctx.save();
    if (item.type !== "line" && item.type !== "arrow") {
      const b = itemBBox(item);
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 1.25;
      ctx.setLineDash([4, 3]);
      ctx.strokeRect(b.x - 5, b.y - 5, b.w + 10, b.h + 10);
      ctx.setLineDash([]);
    }
    for (const h of itemHandles(item)) {
      if (h.id === "mid") {
        // Distinct diamond curve-bend handle for 3-point lines/arrows
        ctx.save();
        ctx.translate(h.x, h.y);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = "#e11d2e";
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.8;
        ctx.fillRect(-4.5, -4.5, 9, 9);
        ctx.strokeRect(-4.5, -4.5, 9, 9);
        ctx.restore();
      } else if (h.id === "p1" || h.id === "p2") {
        ctx.beginPath();
        ctx.arc(h.x, h.y, 5.5, 0, Math.PI * 2);
        ctx.fillStyle = "#ffffff";
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = "#38bdf8";
        ctx.stroke();
      } else {
        ctx.fillStyle = "#ffffff";
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 1.6;
        ctx.fillRect(h.x - 4, h.y - 4, 8, 8);
        ctx.strokeRect(h.x - 4, h.y - 4, 8, 8);
      }
    }
    ctx.restore();
  }

  ctx.restore();
}

function renderTypingDraft(ctx, typing, caretVisible = true) {
  if (!ctx || !typing) return;
  const fontSize = typing.fontSize || 15;
  ctx.save();
  ctx.font = `600 ${fontSize}px "DM Sans", "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = "start";
  ctx.textBaseline = "top";
  ctx.fillStyle = typing.color || "#e11d2e";
  if (typing.text) {
    ctx.fillText(typing.text, typing.x, typing.y);
  }
  if (caretVisible) {
    const tw = ctx.measureText(typing.text || "").width;
    ctx.fillRect(typing.x + tw + 1.5, typing.y, 1.8, Math.round(fontSize * 1.15));
  }
  ctx.restore();
}

function createDrawDocument() {
  let items = [];
  let selectedId = null;
  let seq = 1;
  const undoStack = [];
  const redoStack = [];

  function snapshot() {
    return JSON.parse(JSON.stringify(items));
  }

  function pushUndo() {
    undoStack.push(snapshot());
    if (undoStack.length > 50) undoStack.shift();
    redoStack.length = 0;
  }

  return {
    getItems: () => items,
    getSelectedId: () => selectedId,
    select(id) {
      selectedId = id ?? null;
    },
    nextStepNumber() {
      let max = 0;
      for (const it of items) {
        if (it.type === "step" && Number.isFinite(it.step)) {
          max = Math.max(max, it.step);
        }
      }
      return max + 1;
    },
    add(item) {
      pushUndo();
      const created = { ...JSON.parse(JSON.stringify(item)), id: item.id || `d_${seq++}` };
      items.push(created);
      return created;
    },
    replaceAll(nextItems, recordHistory = true) {
      if (recordHistory) pushUndo();
      items = JSON.parse(JSON.stringify(nextItems || []));
    },
    update(id, nextItem, recordHistory = true) {
      const idx = items.findIndex((x) => x.id === id);
      if (idx === -1) return false;
      if (recordHistory) pushUndo();
      items[idx] = { ...JSON.parse(JSON.stringify(nextItem)), id };
      return true;
    },
    remove(id) {
      const idx = items.findIndex((x) => x.id === id);
      if (idx === -1) return false;
      pushUndo();
      items.splice(idx, 1);
      if (selectedId === id) selectedId = null;
      return true;
    },
    clear() {
      if (!items.length) return false;
      pushUndo();
      items = [];
      selectedId = null;
      return true;
    },
    undo() {
      if (!undoStack.length) return false;
      redoStack.push(snapshot());
      items = undoStack.pop();
      if (selectedId && !items.some((x) => x.id === selectedId)) selectedId = null;
      return true;
    },
    redo() {
      if (!redoStack.length) return false;
      undoStack.push(snapshot());
      items = redoStack.pop();
      return true;
    },
    canUndo: () => undoStack.length > 0,
    canRedo: () => redoStack.length > 0,
    serialize: () => snapshot(),
  };
}

function shouldShowDrawCanvas({ active = false, itemCount = 0, pinsHidden = false, minimized = false } = {}) {
  if (minimized) return false;
  if (active) return true;
  return !pinsHidden && itemCount > 0;
}

function clientToPagePoint(clientX, clientY, scrollX = 0, scrollY = 0) {
  return {
    x: (Number.isFinite(clientX) ? clientX : 0) + (Number.isFinite(scrollX) ? scrollX : 0),
    y: (Number.isFinite(clientY) ? clientY : 0) + (Number.isFinite(scrollY) ? scrollY : 0),
  };
}


  exports.resizeHandleCursor = resizeHandleCursor;
  exports.itemBBox = itemBBox;
  exports.itemHandles = itemHandles;
  exports.hitTestHandle = hitTestHandle;
  exports.drawHit = drawHit;
  exports.hitTestDraw = hitTestDraw;
  exports.moveDrawItem = moveDrawItem;
  exports.applyResize = applyResize;
  exports.renderDrawItem = renderDrawItem;
  exports.renderTypingDraft = renderTypingDraft;
  exports.createDrawDocument = createDrawDocument;
  exports.shouldShowDrawCanvas = shouldShowDrawCanvas;
  exports.clientToPagePoint = clientToPagePoint;
  exports.SHAPE_DEFS = SHAPE_DEFS;
  exports.DRAW_COLORS = DRAW_COLORS;
  exports.DRAW_WIDTHS = DRAW_WIDTHS;
  };

  __mods["core/capture.js"] = function(__req, exports) {
const { isOverlayNode } = __req("core/dom.js");

const CAPTURE_PRESETS = Object.freeze({
  fast: { name: "fast", scale: 1, quality: 0.72, maxEdge: 900 },
  balanced: { name: "balanced", scale: 1.5, quality: 0.84, maxEdge: 1280 },
  crisp: { name: "crisp", scale: 2, quality: 0.92, maxEdge: 1680 },
});

const SHOT_THUMB_EDGE = 420;

function capturePresetOf(name) {
  return CAPTURE_PRESETS[name] || CAPTURE_PRESETS.balanced;
}

function shrinkScale(w, h, maxEdge) {
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return 1;
  if (!Number.isFinite(maxEdge) || maxEdge <= 0) return 1;
  const longest = Math.max(w, h);
  return longest > maxEdge ? maxEdge / longest : 1;
}

function bufferToBase64(buf) {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  if (typeof globalThis.btoa === "function") {
    return globalThis.btoa(binary);
  }
  return Buffer.from(bytes).toString("base64");
}

function pasteWorkerSource() {
  return `
self.onmessage = async (ev) => {
  try {
    const { blob, maxEdge, quality } = ev.data;
    const bmp = await createImageBitmap(blob);
    const longest = Math.max(bmp.width, bmp.height);
    const scale = longest > maxEdge ? maxEdge / longest : 1;
    const w = Math.max(1, Math.round(bmp.width * scale));
    const h = Math.max(1, Math.round(bmp.height * scale));
    const canvas = new OffscreenCanvas(w, h);
    const ctx = canvas.getContext("2d");
    ctx.drawImage(bmp, 0, 0, w, h);
    const out = await canvas.convertToBlob({ type: "image/jpeg", quality: quality || 0.85 });
    const buf = await out.arrayBuffer();
    self.postMessage({ ok: true, width: w, height: h, mime: "image/jpeg", buffer: buf }, [buf]);
  } catch (err) {
    self.postMessage({ ok: false, error: String(err && err.message || err) });
  }
};
`;
}

async function raceWithTimeout(promise, ms = 4500) {
  let timer = null;
  try {
    const timeoutPromise = new Promise((resolve) => {
      timer = setTimeout(() => resolve({ status: "timeout", value: null }), ms);
    });
    const workPromise = Promise.resolve(promise)
      .then((value) => ({ status: "ok", value }))
      .catch((error) => ({ status: "error", value: null, error }));
    return await Promise.race([workPromise, timeoutPromise]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function readBlobAsDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(reader.error || new Error("FileReader failed"));
    reader.readAsDataURL(blob);
  });
}

function loadImageElement(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Image decode failed"));
    img.src = src;
  });
}

async function shrinkShot(dataUrl, maxEdge = SHOT_THUMB_EDGE, quality = 0.82) {
  if (!dataUrl || typeof globalThis.document === "undefined") return dataUrl || "";
  try {
    const img = await loadImageElement(dataUrl);
    const scale = shrinkScale(img.naturalWidth || img.width, img.naturalHeight || img.height, maxEdge);
    const w = Math.max(1, Math.round((img.naturalWidth || img.width) * scale));
    const h = Math.max(1, Math.round((img.naturalHeight || img.height) * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return dataUrl;
    ctx.drawImage(img, 0, 0, w, h);
    return canvas.toDataURL("image/jpeg", quality);
  } catch {
    return dataUrl;
  }
}

async function decodePastedImage(fileOrBlob, maxEdge = 1280, quality = 0.84) {
  if (!fileOrBlob) return null;
  const rawDataUrl = await readBlobAsDataUrl(fileOrBlob);
  if (typeof globalThis.document === "undefined") {
    return { dataUrl: rawDataUrl, thumbUrl: rawDataUrl, width: 0, height: 0, mime: fileOrBlob.type || "image/png" };
  }
  const img = await loadImageElement(rawDataUrl);
  const w0 = img.naturalWidth || img.width;
  const h0 = img.naturalHeight || img.height;
  const scale = shrinkScale(w0, h0, maxEdge);
  const w = Math.max(1, Math.round(w0 * scale));
  const h = Math.max(1, Math.round(h0 * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return { dataUrl: rawDataUrl, thumbUrl: rawDataUrl, width: w0, height: h0, mime: fileOrBlob.type || "image/png" };
  ctx.drawImage(img, 0, 0, w, h);
  const dataUrl = canvas.toDataURL("image/jpeg", quality);
  const thumbUrl = await shrinkShot(dataUrl, SHOT_THUMB_EDGE, 0.78);
  return { dataUrl, thumbUrl, width: w, height: h, mime: "image/jpeg" };
}

function releasePinShots(pins) {
  if (!Array.isArray(pins) || typeof URL === "undefined" || typeof URL.revokeObjectURL !== "function") return;
  for (const pin of pins) {
    for (const key of ["screenshot", "thumb", "attachment"]) {
      const val = pin?.[key];
      if (typeof val === "string" && val.startsWith("blob:")) {
        try {
          URL.revokeObjectURL(val);
        } catch {
        }
      }
    }
  }
}

let h2cLoader = null;

function loadHtml2Canvas(apiBase = "") {
  if (typeof globalThis.window === "undefined") return Promise.resolve(null);
  if (typeof globalThis.window.html2canvas === "function") {
    return Promise.resolve(globalThis.window.html2canvas);
  }
  if (h2cLoader) return h2cLoader;

  h2cLoader = new Promise((resolve) => {
    const base = String(apiBase || "").replace(/\/+$/, "");
    const script = document.createElement("script");
    script.src = `${base}/.lr/vendor/html2canvas.min.js`;
    script.async = true;
    script.onload = () => resolve(typeof window.html2canvas === "function" ? window.html2canvas : null);
    script.onerror = () => {
      h2cLoader = null;
      resolve(null);
    };
    document.head.appendChild(script);
  });
  return h2cLoader;
}

async function captureElementCrop(el, options = {}) {
  if (!el || typeof globalThis.window === "undefined") return null;
  const preset = capturePresetOf(options.preset || "balanced");
  const apiBase = options.apiBase || "";
  const padding = Number.isFinite(options.padding) ? options.padding : 28;
  const timeoutMs = Number.isFinite(options.timeoutMs) ? options.timeoutMs : 4200;
  const match = options.matchBaseline && typeof options.matchBaseline === "object" ? options.matchBaseline : null;

  const h2c = await loadHtml2Canvas(apiBase);
  if (!h2c) return null;

  const rect = el.getBoundingClientRect();
  const scrollX = window.scrollX || 0;
  const scrollY = window.scrollY || 0;
  const elDocLeft = rect.left + scrollX;
  const elDocTop = rect.top + scrollY;

  let cropX;
  let cropY;
  let cropW;
  let cropH;
  if (match && Number.isFinite(match.width) && Number.isFinite(match.height) && match.width >= 24 && match.height >= 24) {
    const offX = Number.isFinite(match.offsetX) ? match.offsetX : padding;
    const offY = Number.isFinite(match.offsetY) ? match.offsetY : padding;
    cropX = Math.max(0, Math.floor(elDocLeft - offX));
    cropY = Math.max(0, Math.floor(elDocTop - offY));
    cropW = Math.max(24, Math.min(window.innerWidth, Math.ceil(match.width)));
    cropH = Math.max(24, Math.min(window.innerHeight, Math.ceil(match.height)));
  } else {
    cropX = Math.max(0, Math.floor(elDocLeft - padding));
    cropY = Math.max(0, Math.floor(elDocTop - padding));
    cropW = Math.max(24, Math.min(window.innerWidth, Math.ceil(rect.width + padding * 2)));
    cropH = Math.max(24, Math.min(window.innerHeight, Math.ceil(rect.height + padding * 2)));
  }

  const offsetX = Math.round(elDocLeft - cropX);
  const offsetY = Math.round(elDocTop - cropY);
  const elWidth = Math.max(1, Math.round(rect.width));
  const elHeight = Math.max(1, Math.round(rect.height));

  const resolvedBg = (() => {
    try {
      const bodyBg = window.getComputedStyle(document.body)?.backgroundColor;
      if (bodyBg && bodyBg !== "rgba(0, 0, 0, 0)" && bodyBg !== "transparent") return bodyBg;
      const docBg = window.getComputedStyle(document.documentElement)?.backgroundColor;
      if (docBg && docBg !== "rgba(0, 0, 0, 0)" && docBg !== "transparent") return docBg;
    } catch {
    }
    return "#ffffff";
  })();

  const renderTask = h2c(document.body, {
    x: cropX,
    y: cropY,
    width: cropW,
    height: cropH,
    scrollX: 0,
    scrollY: 0,
    scale: Math.min(preset.scale, window.devicePixelRatio || 1.5),
    useCORS: true,
    allowTaint: false,
    logging: false,
    backgroundColor: resolvedBg,
    ignoreElements: (node) => isOverlayNode(node),
  });

  const outcome = await raceWithTimeout(renderTask, timeoutMs);
  if (outcome.status !== "ok" || !outcome.value) return null;

  try {
    const canvas = outcome.value;
    const raw = canvas.toDataURL("image/jpeg", preset.quality);
    const dataUrl = await shrinkShot(raw, preset.maxEdge, preset.quality);
    const thumbUrl = await shrinkShot(dataUrl, SHOT_THUMB_EDGE, 0.78);
    return {
      dataUrl,
      thumbUrl,
      width: cropW,
      height: cropH,
      offsetX,
      offsetY,
      elWidth,
      elHeight,
      padding,
    };
  } catch {
    return null;
  }
}

async function captureViewportWithSketch(sketchDataUrl, options = {}) {
  if (typeof globalThis.window === "undefined" || typeof globalThis.document === "undefined") return null;
  const preset = capturePresetOf(options.preset || "balanced");
  const apiBase = options.apiBase || "";
  const timeoutMs = Number.isFinite(options.timeoutMs) ? options.timeoutMs : 12000;

  const h2c = await loadHtml2Canvas(apiBase);
  if (!h2c) return null;

  const width = window.innerWidth;
  const height = window.innerHeight;
  const renderTask = h2c(document.body, {
    width,
    height,
    windowWidth: width,
    windowHeight: height,
    scrollX: window.scrollX || 0,
    scrollY: window.scrollY || 0,
    scale: Math.min(preset.scale, window.devicePixelRatio || 1.5),
    useCORS: true,
    allowTaint: false,
    logging: false,
    backgroundColor: "#ffffff",
    ignoreElements: (node) => isOverlayNode(node),
  });

  const outcome = await raceWithTimeout(renderTask, timeoutMs);
  if (outcome.status !== "ok" || !outcome.value) return null;

  try {
    const canvas = outcome.value;
    if (typeof sketchDataUrl === "string" && sketchDataUrl !== "") {
      const sketch = await loadImageElement(sketchDataUrl);
      const sketchWidth = sketch.naturalWidth || sketch.width;
      const sketchHeight = sketch.naturalHeight || sketch.height;
      if (sketchWidth > 0 && sketchHeight > 0) {
        const dscale = canvas.width / sketchWidth;
        canvas.getContext("2d").drawImage(sketch, 0, 0, sketchWidth * dscale, sketchHeight * dscale);
      }
    }
    const raw = canvas.toDataURL("image/jpeg", preset.quality);
    const dataUrl = await shrinkShot(raw, preset.maxEdge, preset.quality);
    const thumbUrl = await shrinkShot(dataUrl, SHOT_THUMB_EDGE, 0.78);
    return { dataUrl, thumbUrl, width, height };
  } catch {
    return null;
  }
}

function pickPointAt(x, y, doc = globalThis.document) {
  if (!doc || typeof doc.elementsFromPoint !== "function") return null;
  const list = doc.elementsFromPoint(x, y);
  for (const el of list) {
    if (!el || el === doc.documentElement || el === doc.body) continue;
    if (isOverlayNode(el)) continue;
    return el;
  }
  return null;
}

  exports.capturePresetOf = capturePresetOf;
  exports.shrinkScale = shrinkScale;
  exports.bufferToBase64 = bufferToBase64;
  exports.pasteWorkerSource = pasteWorkerSource;
  exports.raceWithTimeout = raceWithTimeout;
  exports.loadImageElement = loadImageElement;
  exports.shrinkShot = shrinkShot;
  exports.decodePastedImage = decodePastedImage;
  exports.releasePinShots = releasePinShots;
  exports.loadHtml2Canvas = loadHtml2Canvas;
  exports.captureElementCrop = captureElementCrop;
  exports.captureViewportWithSketch = captureViewportWithSketch;
  exports.pickPointAt = pickPointAt;
  exports.CAPTURE_PRESETS = CAPTURE_PRESETS;
  exports.SHOT_THUMB_EDGE = SHOT_THUMB_EDGE;
  };

  __mods["core/repro-recorder.js"] = function(__req, exports) {
const { isOverlayNode, cssPath, quickLabel, captureViewport } = __req("core/dom.js");
const { inspectElementSource } = __req("core/component-source.js");
const { loadHtml2Canvas, raceWithTimeout, shrinkShot } = __req("core/capture.js");

const MIN_REPRO_MS = 3000;
const MAX_REPRO_MS = 8000;
const DEFAULT_REPRO_MS = 5000;
const REPRO_DURATION_PRESETS = Object.freeze([3000, 5000, 8000]);
const MAX_REPRO_EVENTS = 120;
const MAX_REPRO_KEYFRAMES = 6;
const MAX_CLIP_BYTES = 1_200_000;

const SENSITIVE_QUERY_KEYS = new Set([
  "token",
  "access_token",
  "refresh_token",
  "id_token",
  "key",
  "apikey",
  "api_key",
  "secret",
  "auth",
  "authorization",
  "password",
  "passwd",
  "pwd",
  "session",
  "sessionid",
  "sig",
  "signature",
  "code",
]);

const INTERACTIVE_HOVER_TAGS = new Set([
  "A",
  "BUTTON",
  "SUMMARY",
  "SELECT",
  "INPUT",
  "LABEL",
  "DIALOG",
  "DETAILS",
]);

const MODAL_OR_STATE_ATTRS = new Set([
  "open",
  "hidden",
  "aria-expanded",
  "aria-hidden",
  "aria-modal",
  "aria-selected",
  "aria-invalid",
  "data-state",
  "data-open",
  "class",
]);

function clampReproDuration(ms) {
  const num = Math.round(Number(ms));
  if (!Number.isFinite(num)) return DEFAULT_REPRO_MS;
  return Math.max(MIN_REPRO_MS, Math.min(MAX_REPRO_MS, num));
}

function formatReproOffset(tMs) {
  const safe = Math.max(0, Number.isFinite(Number(tMs)) ? Number(tMs) : 0);
  return `+${(safe / 1000).toFixed(2)}s`;
}

function isInternalRedlineUrl(rawUrl) {
  if (typeof rawUrl !== "string" || !rawUrl) return false;
  return /(?:^|\/)\.lr(?:\/|$|\?)/.test(rawUrl);
}

function scrubUrl(rawUrl, baseOrigin = "") {
  if (typeof rawUrl !== "string" || !rawUrl.trim()) return "";
  try {
    const base = baseOrigin || (typeof window !== "undefined" && window.location ? window.location.origin : "http://localhost");
    const parsed = new URL(rawUrl, base);
    const params = new URLSearchParams(parsed.search);
    let mutated = false;
    for (const key of Array.from(params.keys())) {
      const lower = key.toLowerCase();
      if (SENSITIVE_QUERY_KEYS.has(lower) || lower.includes("token") || lower.includes("secret") || lower.includes("password")) {
        params.set(key, "[redacted]");
        mutated = true;
      }
    }
    const qs = mutated ? (params.toString() ? `?${params.toString()}` : "") : parsed.search;
    if (baseOrigin && parsed.origin === baseOrigin) {
      return `${parsed.pathname}${qs}`.slice(0, 260);
    }
    return `${parsed.origin}${parsed.pathname}${qs}`.slice(0, 260);
  } catch {
    return String(rawUrl).replace(/([?&](?:token|key|apikey|api_key|secret|auth|password|sig)=)[^&#]+/gi, "$1[redacted]").slice(0, 260);
  }
}

function formatConsoleArgs(args) {
  const parts = [];
  for (const item of Array.isArray(args) ? args : [args]) {
    if (item === null) {
      parts.push("null");
    } else if (item === undefined) {
      parts.push("undefined");
    } else if (item instanceof Error) {
      parts.push(`${item.name || "Error"}: ${item.message || ""}`.trim());
    } else if (typeof item === "string") {
      parts.push(item);
    } else if (typeof item === "number" || typeof item === "boolean") {
      parts.push(String(item));
    } else if (typeof item === "object") {
      try {
        parts.push(JSON.stringify(item));
      } catch {
        parts.push(Object.prototype.toString.call(item));
      }
    } else {
      parts.push(String(item));
    }
  }
  return parts.join(" ").replace(/[\u0000-\u001f\u007f]+/g, " ").trim().slice(0, 280);
}

function eventPriority(ev) {
  if (!ev || typeof ev !== "object") return 0;
  if (ev.kind === "error" || (ev.kind === "console" && ev.level === "error")) return 5;
  if (ev.kind === "network" && ev.failed) return 5;
  if (ev.kind === "click" || ev.kind === "dblclick") return 4;
  if (ev.kind === "console" && ev.level === "warn") return 3;
  if (ev.kind === "mutation" || ev.kind === "input" || ev.kind === "key") return 2;
  return 1;
}

function coalesceReproEvents(rawEvents, maxEvents = MAX_REPRO_EVENTS) {
  if (!Array.isArray(rawEvents) || rawEvents.length === 0) return [];
  const sorted = [...rawEvents]
    .filter((ev) => ev && typeof ev === "object" && typeof ev.kind === "string")
    .sort((a, b) => (a.tMs || 0) - (b.tMs || 0));

  const merged = [];
  for (const ev of sorted) {
    const prev = merged.length > 0 ? merged[merged.length - 1] : null;
    if (
      prev &&
      ev.kind === "scroll" &&
      prev.kind === "scroll" &&
      Math.abs((ev.tMs || 0) - (prev.endMs ?? prev.tMs ?? 0)) <= 220
    ) {
      const startX = Number.isFinite(prev.fromX) ? prev.fromX : (prev.scrollX || 0);
      const startY = Number.isFinite(prev.fromY) ? prev.fromY : (prev.scrollY || 0);
      const nextX = Number.isFinite(ev.scrollX) ? ev.scrollX : startX;
      const nextY = Number.isFinite(ev.scrollY) ? ev.scrollY : startY;
      const dx = Math.round(nextX - startX);
      const dy = Math.round(nextY - startY);
      prev.fromX = startX;
      prev.fromY = startY;
      prev.scrollX = nextX;
      prev.scrollY = nextY;
      prev.endMs = ev.tMs || prev.tMs;
      prev.deltaX = dx;
      prev.deltaY = dy;
      const dir = Math.abs(dy) >= Math.abs(dx)
        ? dy >= 0 ? `down ${Math.abs(dy)}px` : `up ${Math.abs(dy)}px`
        : dx >= 0 ? `right ${Math.abs(dx)}px` : `left ${Math.abs(dx)}px`;
      prev.detail = `scroll ${dir} (y=${Math.round(nextY)})`;
      continue;
    }

    if (
      prev &&
      ev.kind === "hover" &&
      prev.kind === "hover" &&
      ev.selector &&
      ev.selector === prev.selector &&
      (ev.tMs || 0) - (prev.tMs || 0) <= 280
    ) {
      prev.dwellMs = Math.max(prev.dwellMs || 0, ev.dwellMs || 0);
      continue;
    }

    if (
      prev &&
      ev.kind === "mutation" &&
      prev.kind === "mutation" &&
      ev.selector &&
      ev.selector === prev.selector &&
      ev.detail === prev.detail &&
      (ev.tMs || 0) - (prev.tMs || 0) <= 180
    ) {
      continue;
    }

    merged.push({ ...ev });
  }

  if (merged.length <= maxEvents) return merged;

  // Priority-preserving trim: always keep errors, 4xx/5xx failures, and clicks before trimming noisy low-priority events
  const indexed = merged.map((ev, idx) => ({ ev, idx, prio: eventPriority(ev) }));
  const keepIndices = new Set();
  const byPrioDesc = [...indexed].sort((a, b) => b.prio - a.prio || a.idx - b.idx);
  for (const item of byPrioDesc) {
    if (keepIndices.size >= maxEvents) break;
    keepIndices.add(item.idx);
  }
  return indexed.filter((item) => keepIndices.has(item.idx)).map((item) => item.ev);
}

function detectReproAnomalies(events) {
  if (!Array.isArray(events) || events.length === 0) return [];
  const anomalies = [];
  const seenKeys = new Set();
  const pushUnique = (key, msg) => {
    if (seenKeys.has(key)) return;
    seenKeys.add(key);
    anomalies.push(msg);
  };

  // 1. Rapid repeat clicks / rage clicks on same selector (double-submit or modal toggle race)
  const lastClickBySel = new Map();
  for (const ev of events) {
    if (ev.kind !== "click" && ev.kind !== "dblclick") continue;
    const sel = ev.selector || ev.label || "";
    if (!sel) continue;
    const prev = lastClickBySel.get(sel);
    if (prev && (ev.tMs - prev.tMs) <= 350) {
      const gap = Math.max(1, Math.round(ev.tMs - prev.tMs));
      pushUnique(
        `rapid-click:${sel}`,
        `Rapid repeat click on ${ev.label || sel} (${gap}ms apart)`
      );
    }
    lastClickBySel.set(sel, ev);
  }

  // 2. Overlapping concurrent requests to the same method + endpoint (classic race condition)
  const netEvents = events.filter((ev) => ev.kind === "network" && ev.url);
  for (let i = 0; i < netEvents.length; i += 1) {
    const a = netEvents[i];
    const aStart = Number.isFinite(a.startMs) ? a.startMs : (a.tMs - (a.durationMs || 0));
    const aEnd = Number.isFinite(a.endMs) ? a.endMs : a.tMs;
    const aKey = `${a.method || "GET"} ${a.url}`;
    for (let j = i + 1; j < netEvents.length; j += 1) {
      const b = netEvents[j];
      const bKey = `${b.method || "GET"} ${b.url}`;
      if (aKey !== bKey) continue;
      const bStart = Number.isFinite(b.startMs) ? b.startMs : (b.tMs - (b.durationMs || 0));
      if (bStart <= aEnd && bStart >= aStart) {
        pushUnique(
          `race-net:${aKey}`,
          `Overlapping concurrent requests: ${aKey} (potential race condition)`
        );
      }
    }
  }

  // 3. Failed 4xx/5xx or network error correlated with a recent click
  const clicks = events.filter((ev) => ev.kind === "click" || ev.kind === "dblclick");
  for (const ev of netEvents) {
    if (!ev.failed) continue;
    const trigger = [...clicks].reverse().find((c) => c.tMs <= ev.tMs && ev.tMs - c.tMs <= 1600);
    const statusPart = ev.status ? `HTTP ${ev.status}` : "network failure";
    if (trigger) {
      pushUnique(
        `click-net:${ev.method}:${ev.url}:${ev.status}`,
        `${statusPart} on ${ev.method || "GET"} ${ev.url} (+${Math.round(ev.tMs - trigger.tMs)}ms after clicking ${trigger.label || trigger.selector})`
      );
    } else {
      pushUnique(
        `net-fail:${ev.method}:${ev.url}:${ev.status}`,
        `${statusPart} on ${ev.method || "GET"} ${ev.url}`
      );
    }
  }

  // 4. Console error / runtime exception correlated with interaction
  for (const ev of events) {
    if (ev.kind !== "error" && !(ev.kind === "console" && ev.level === "error")) continue;
    const trigger = [...clicks].reverse().find((c) => c.tMs <= ev.tMs && ev.tMs - c.tMs <= 1500);
    const snippet = String(ev.detail || "Runtime error").slice(0, 96);
    if (trigger) {
      pushUnique(
        `click-err:${snippet}`,
        `Error "${snippet}" (+${Math.round(ev.tMs - trigger.tMs)}ms after clicking ${trigger.label || trigger.selector})`
      );
    }
  }

  // 5. DOM / animation / hover state oscillation (flicker loop)
  const mutBySel = new Map();
  for (const ev of events) {
    if (ev.kind !== "mutation" || !ev.selector) continue;
    const list = mutBySel.get(ev.selector) || [];
    list.push(ev.tMs || 0);
    mutBySel.set(ev.selector, list);
  }
  for (const [sel, times] of mutBySel.entries()) {
    if (times.length >= 3) {
      for (let i = 0; i <= times.length - 3; i += 1) {
        if (times[i + 2] - times[i] <= 800) {
          pushUnique(
            `flicker:${sel}`,
            `Rapid DOM state oscillation on ${sel} (${times.length} mutations in ${Math.round(times[times.length - 1] - times[0])}ms)`
          );
          break;
        }
      }
    }
  }

  return anomalies.slice(0, 6);
}

function summarizeRepro(events, durationMs = 0) {
  const list = Array.isArray(events) ? events : [];
  let clicks = 0;
  let hovers = 0;
  let scrolls = 0;
  let mutations = 0;
  let inputs = 0;
  let keys = 0;
  let consoleErrors = 0;
  let consoleWarns = 0;
  let failedRequests = 0;

  let firstFailureMs = Infinity;
  for (const ev of list) {
    if (ev.kind === "click" || ev.kind === "dblclick") clicks += 1;
    else if (ev.kind === "hover") hovers += 1;
    else if (ev.kind === "scroll") scrolls += 1;
    else if (ev.kind === "mutation") mutations += 1;
    else if (ev.kind === "input") inputs += 1;
    else if (ev.kind === "key") keys += 1;
    else if (ev.kind === "error") {
      consoleErrors += 1;
      firstFailureMs = Math.min(firstFailureMs, ev.tMs || 0);
    } else if (ev.kind === "console") {
      if (ev.level === "error") {
        consoleErrors += 1;
        firstFailureMs = Math.min(firstFailureMs, ev.tMs || 0);
      } else if (ev.level === "warn") {
        consoleWarns += 1;
      }
    } else if (ev.kind === "network" && ev.failed) {
      failedRequests += 1;
      firstFailureMs = Math.min(firstFailureMs, ev.tMs || 0);
    }
  }

  // Pick highest-signal primary target: last click before first failure, else first click, else first hover/mutation
  const clickable = list.filter((ev) => (ev.kind === "click" || ev.kind === "dblclick") && ev.selector);
  let primary = null;
  if (clickable.length > 0) {
    if (Number.isFinite(firstFailureMs)) {
      const beforeFail = [...clickable].reverse().find((ev) => (ev.tMs || 0) <= firstFailureMs);
      primary = beforeFail || clickable[0];
    } else {
      primary = clickable[0];
    }
  } else {
    primary = list.find((ev) => (ev.kind === "hover" || ev.kind === "input" || ev.kind === "mutation") && ev.selector) || null;
  }

  const anomalies = detectReproAnomalies(list);
  const interactions = clicks + hovers + scrolls + inputs + keys;

  return {
    durationMs: Math.max(0, Math.round(durationMs)),
    totalEvents: list.length,
    interactions,
    clicks,
    hovers,
    scrolls,
    mutations,
    inputs,
    keys,
    consoleErrors,
    consoleWarns,
    failedRequests,
    anomalies,
    primaryTarget: primary
      ? {
          selector: primary.selector || "",
          label: primary.label || primary.selector || "",
          component: primary.component || "",
        }
      : null,
  };
}

function formatReproEventLine(ev) {
  const ts = formatReproOffset(ev.tMs);
  if (ev.kind === "network") {
    const status = ev.status ? `HTTP ${ev.status}` : "ERR";
    const dur = Number.isFinite(ev.durationMs) ? ` (${Math.round(ev.durationMs)}ms)` : "";
    const detail = ev.detail ? ` — ${ev.detail}` : "";
    return `${ts} [NET ${status}] ${ev.method || "GET"} ${ev.url || ""}${dur}${detail}`;
  }
  if (ev.kind === "console" || ev.kind === "error") {
    const tag = ev.kind === "error" ? "EXCEPTION" : ev.level === "warn" ? "CONSOLE.WARN" : "CONSOLE.ERROR";
    return `${ts} [${tag}] ${ev.detail || ""}`;
  }
  if (ev.kind === "scroll") {
    return `${ts} [SCROLL] ${ev.detail || `y=${Math.round(ev.scrollY || 0)}`}`;
  }
  if (ev.kind === "mutation") {
    const target = ev.selector ? ` on ${ev.selector}` : "";
    return `${ts} [DOM] ${ev.detail || "state changed"}${target}`;
  }
  const target = ev.label || ev.selector || "";
  const comp = ev.component ? ` <${ev.component}>` : "";
  const extra = ev.detail ? ` · ${ev.detail}` : "";
  const sel = ev.selector && ev.selector !== ev.label ? ` (${ev.selector})` : "";
  return `${ts} [${String(ev.kind || "event").toUpperCase()}] ${target}${comp}${sel}${extra}`;
}

function formatReproMarkdown(repro) {
  if (!repro || typeof repro !== "object") return "";
  const durSec = ((repro.durationMs || 0) / 1000).toFixed(1);
  const sum = repro.summary || summarizeRepro(repro.events || [], repro.durationMs || 0);
  const lines = [
    `### Micro-Repro Trace (${durSec}s · ${repro.captureMode || "trace"})`,
    `Summary: ${sum.interactions} interaction(s), ${sum.consoleErrors} console error(s), ${sum.failedRequests} failed 4xx/5xx request(s), ${sum.mutations} DOM mutation(s).`,
  ];
  if (Array.isArray(sum.anomalies) && sum.anomalies.length > 0) {
    lines.push("", "Detected signals:");
    for (const signal of sum.anomalies) {
      lines.push(`- ${signal}`);
    }
  }
  const events = Array.isArray(repro.events) ? repro.events : [];
  if (events.length > 0) {
    lines.push("", "Timeline:");
    for (const ev of events.slice(0, 60)) {
      lines.push(`- ${formatReproEventLine(ev)}`);
    }
  }
  return lines.join("\n");
}

function serializeReproForTransport(repro) {
  if (!repro || typeof repro !== "object") return null;
  const events = (Array.isArray(repro.events) ? repro.events : []).slice(0, MAX_REPRO_EVENTS).map((ev) => ({
    tMs: Math.max(0, Math.round(Number(ev.tMs) || 0)),
    kind: String(ev.kind || "event").slice(0, 24),
    ...(ev.level ? { level: String(ev.level).slice(0, 16) } : {}),
    ...(ev.selector ? { selector: String(ev.selector).slice(0, 320) } : {}),
    ...(ev.label ? { label: String(ev.label).slice(0, 120) } : {}),
    ...(ev.component ? { component: String(ev.component).slice(0, 80) } : {}),
    ...(ev.detail ? { detail: String(ev.detail).slice(0, 280) } : {}),
    ...(ev.method ? { method: String(ev.method).slice(0, 16) } : {}),
    ...(ev.url ? { url: String(ev.url).slice(0, 260) } : {}),
    ...(Number.isFinite(ev.status) ? { status: Math.round(ev.status) } : {}),
    ...(Number.isFinite(ev.durationMs) ? { durationMs: Math.round(ev.durationMs) } : {}),
    ...(ev.failed ? { failed: true } : {}),
    ...(Number.isFinite(ev.dwellMs) ? { dwellMs: Math.round(ev.dwellMs) } : {}),
    ...(Number.isFinite(ev.scrollY) ? { scrollY: Math.round(ev.scrollY) } : {}),
    ...(Number.isFinite(ev.deltaY) ? { deltaY: Math.round(ev.deltaY) } : {}),
  }));

  const summary = summarizeRepro(events, repro.durationMs || 0);
  const clip =
    repro.clip && typeof repro.clip === "object"
      ? {
          mimeType: String(repro.clip.mimeType || "video/webm").slice(0, 64),
          durationMs: Math.max(0, Math.round(Number(repro.clip.durationMs) || 0)),
          sizeBytes: Math.max(0, Math.round(Number(repro.clip.sizeBytes) || 0)),
          ...(typeof repro.clip.dataUrl === "string" &&
          repro.clip.dataUrl.startsWith("data:video/") &&
          repro.clip.sizeBytes <= MAX_CLIP_BYTES
            ? { dataUrl: repro.clip.dataUrl }
            : {}),
        }
      : null;

  const keyframes = (Array.isArray(repro.keyframes) ? repro.keyframes : [])
    .slice(0, MAX_REPRO_KEYFRAMES)
    .filter((kf) => kf && typeof kf.thumbUrl === "string" && kf.thumbUrl.startsWith("data:image/"))
    .map((kf) => ({
      tMs: Math.max(0, Math.round(Number(kf.tMs) || 0)),
      reason: String(kf.reason || "frame").slice(0, 24),
      label: String(kf.label || "").slice(0, 100),
      thumbUrl: kf.thumbUrl,
    }));

  return {
    id: String(repro.id || `repro_${Date.now()}`).slice(0, 64),
    durationMs: Math.max(0, Math.round(Number(repro.durationMs) || 0)),
    maxDurationMs: clampReproDuration(repro.maxDurationMs || DEFAULT_REPRO_MS),
    captureMode: String(repro.captureMode || "trace").slice(0, 32),
    startedAt: typeof repro.startedAt === "string" ? repro.startedAt.slice(0, 40) : new Date().toISOString(),
    viewport: repro.viewport || null,
    summary,
    events,
    keyframes,
    clip,
  };
}

function releaseReproMedia(item) {
  if (typeof URL === "undefined" || typeof URL.revokeObjectURL !== "function") return;
  const list = Array.isArray(item) ? item : [item];
  for (const entry of list) {
    const repro = entry?.repro || entry;
    const blobUrl = repro?.clip?.blobUrl;
    if (typeof blobUrl === "string" && blobUrl.startsWith("blob:")) {
      try {
        URL.revokeObjectURL(blobUrl);
      } catch {
      }
    }
  }
}

function pickSupportedVideoMime() {
  if (typeof globalThis.MediaRecorder === "undefined" || typeof globalThis.MediaRecorder.isTypeSupported !== "function") {
    return "";
  }
  const candidates = [
    "video/webm;codecs=vp9",
    "video/webm;codecs=vp8",
    "video/webm",
    "video/mp4",
  ];
  for (const mime of candidates) {
    try {
      if (globalThis.MediaRecorder.isTypeSupported(mime)) return mime;
    } catch {
    }
  }
  return "";
}

function supportsTabVideoCapture() {
  return (
    typeof navigator !== "undefined" &&
    Boolean(navigator.mediaDevices) &&
    typeof navigator.mediaDevices.getDisplayMedia === "function" &&
    typeof globalThis.MediaRecorder !== "undefined"
  );
}

function readBlobAsDataUrl(blob) {
  return new Promise((resolve) => {
    try {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => resolve("");
      reader.readAsDataURL(blob);
    } catch {
      resolve("");
    }
  });
}

function isInterestingHoverTarget(el) {
  if (!el || el.nodeType !== 1 || el === document.body || el === document.documentElement) return false;
  if (INTERACTIVE_HOVER_TAGS.has(el.tagName)) return true;
  if (el.getAttribute("role") || el.getAttribute("data-testid") || el.getAttribute("aria-haspopup") || el.getAttribute("aria-expanded") !== null) {
    return true;
  }
  if (el.classList && el.classList.length > 0) {
    try {
      const cs = window.getComputedStyle(el);
      if (cs.cursor === "pointer") return true;
      if (cs.transitionDuration && cs.transitionDuration !== "0s") return true;
    } catch {
    }
  }
  return false;
}

function describeMutation(record) {
  if (!record || !record.target || record.target.nodeType !== 1) return null;
  const el = record.target;
  if (record.type === "attributes") {
    const attr = record.attributeName || "";
    if (!MODAL_OR_STATE_ATTRS.has(attr)) return null;
    if (attr === "class") {
      const cls = String(el.className || "").trim();
      const shortCls = cls ? `.${cls.split(/\s+/).slice(0, 3).join(".")}` : "(cleared)";
      return `class -> ${shortCls}`;
    }
    const val = el.getAttribute(attr);
    return val === null ? `removed [${attr}]` : `${attr}="${String(val).slice(0, 48)}"`;
  }
  if (record.type === "childList") {
    const added = Array.from(record.addedNodes || []).filter((n) => n.nodeType === 1 && !isOverlayNode(n));
    const removed = Array.from(record.removedNodes || []).filter((n) => n.nodeType === 1 && !isOverlayNode(n));
    const notable = added.find((n) => n.tagName === "DIALOG" || n.getAttribute("role") === "dialog" || n.getAttribute("role") === "alert" || n.getAttribute("role") === "tooltip" || /modal|dialog|drawer|toast|popover|menu/i.test(String(n.className || n.id || "")));
    if (notable) return `mounted ${quickLabel(notable)}`;
    const gone = removed.find((n) => n.tagName === "DIALOG" || n.getAttribute("role") === "dialog" || /modal|dialog|drawer|toast|popover|menu/i.test(String(n.className || n.id || "")));
    if (gone) return `unmounted ${quickLabel(gone)}`;
  }
  return null;
}

async function captureKeyframeThumb(apiBase) {
  if (typeof window === "undefined" || typeof document === "undefined") return "";
  try {
    const h2c = await raceWithTimeout(loadHtml2Canvas(apiBase), 700);
    if (h2c.status !== "ok" || typeof h2c.value !== "function") return "";
    const width = window.innerWidth;
    const height = window.innerHeight;
    const task = h2c.value(document.body, {
      x: window.scrollX || 0,
      y: window.scrollY || 0,
      width,
      height,
      windowWidth: width,
      windowHeight: height,
      scrollX: 0,
      scrollY: 0,
      scale: 0.32,
      useCORS: true,
      allowTaint: false,
      logging: false,
      ignoreElements: (node) => isOverlayNode(node),
    });
    const out = await raceWithTimeout(task, 550);
    if (out.status !== "ok" || !out.value) return "";
    const raw = out.value.toDataURL("image/jpeg", 0.58);
    return await shrinkShot(raw, 360, 0.58);
  } catch {
    return "";
  }
}

function createReproRecorder() {
  let active = false;
  let startedAtPerf = 0;
  let startedAtIso = "";
  let maxDurationMs = DEFAULT_REPRO_MS;
  let recordingId = "";
  let apiBase = "";
  let events = [];
  let keyframes = [];
  let keyframeBusy = false;
  let lastKeyframeAt = -10000;
  let tickTimer = null;
  let autoStopTimer = null;
  let startFrameTimer = null;
  let hoverTimer = null;
  let pendingHoverEl = null;
  let onTickCb = null;
  let onEventCb = null;
  let onStopCb = null;
  let anchorTargetRef = null;
  let lastClickedElement = null;
  let firstClickedElement = null;

  // Cleanup handles
  let restoreConsoleError = null;
  let restoreConsoleWarn = null;
  let restoreFetch = null;
  let restoreXhrOpen = null;
  let restoreXhrSend = null;
  let mutationObserver = null;
  let mediaStream = null;
  let mediaRecorder = null;
  let videoChunks = [];
  let videoMime = "";
  let videoClipReady = false;
  let listenersAttached = false;

  const nowOffset = () => Math.max(0, Math.round(performance.now() - startedAtPerf));

  function liveCounts() {
    let interactions = 0;
    let errors = 0;
    let failedNet = 0;
    for (const ev of events) {
      if (ev.kind === "click" || ev.kind === "dblclick" || ev.kind === "hover" || ev.kind === "scroll" || ev.kind === "input" || ev.kind === "key") {
        interactions += 1;
      } else if (ev.kind === "error" || (ev.kind === "console" && ev.level === "error")) {
        errors += 1;
      } else if (ev.kind === "network" && ev.failed) {
        failedNet += 1;
      }
    }
    return {
      elapsedMs: active ? Math.min(maxDurationMs, nowOffset()) : 0,
      maxDurationMs,
      interactions,
      errors,
      failedNet,
      totalEvents: events.length,
      hasTabClip: Boolean(mediaRecorder && mediaRecorder.state === "recording"),
    };
  }

  function pushEvent(ev, { requestFrame = false, frameReason = "event", frameLabel = "" } = {}) {
    if (!active) return;
    const entry = {
      tMs: Number.isFinite(ev.tMs) ? Math.max(0, Math.round(ev.tMs)) : nowOffset(),
      ...ev,
    };
    events.push(entry);
    if (events.length > MAX_REPRO_EVENTS * 2) {
      events = coalesceReproEvents(events, MAX_REPRO_EVENTS);
    }
    if (onEventCb) {
      try {
        onEventCb(entry, liveCounts());
      } catch {
      }
    }
    if (requestFrame) {
      void maybeCaptureKeyframe(frameReason, frameLabel, entry.tMs);
    }
  }

  async function maybeCaptureKeyframe(reason, label, tMs) {
    if (!active || keyframeBusy || keyframes.length >= MAX_REPRO_KEYFRAMES - 1) return;
    const now = performance.now();
    if (reason !== "start" && now - lastKeyframeAt < 900) return;
    keyframeBusy = true;
    lastKeyframeAt = now;
    try {
      const thumbUrl = await captureKeyframeThumb(apiBase);
      if (thumbUrl && (active || reason === "end")) {
        keyframes.push({
          tMs: Math.max(0, Math.round(tMs)),
          reason,
          label: String(label || reason).slice(0, 100),
          thumbUrl,
        });
      }
    } finally {
      keyframeBusy = false;
    }
  }

  function elementMeta(node) {
    if (!node || node.nodeType !== 1 || isOverlayNode(node)) return null;
    const selector = cssPath(node);
    const label = quickLabel(node);
    const source = inspectElementSource(node);
    return {
      selector,
      label,
      component: source?.component || "",
    };
  }

  function onClick(ev) {
    if (!active || isOverlayNode(ev.target)) return;
    const target = ev.target && ev.target.nodeType === 1 ? ev.target : null;
    if (!target) return;
    const meta = elementMeta(target);
    if (!meta) return;
    if (!firstClickedElement) firstClickedElement = target;
    lastClickedElement = target;
    pushEvent(
      {
        kind: ev.type === "dblclick" ? "dblclick" : "click",
        ...meta,
        x: Math.round(ev.clientX || 0),
        y: Math.round(ev.clientY || 0),
      },
      { requestFrame: true, frameReason: "click", frameLabel: meta.label }
    );
  }

  function onPointerOver(ev) {
    if (!active || isOverlayNode(ev.target)) return;
    const raw = ev.target && ev.target.nodeType === 1 ? ev.target : null;
    if (!raw) return;
    const candidate = raw.closest ? raw.closest("button, a, [role='button'], [data-testid], summary, details, .feature-row, .card") || raw : raw;
    if (!candidate || isOverlayNode(candidate) || !isInterestingHoverTarget(candidate)) return;
    if (pendingHoverEl === candidate) return;
    if (hoverTimer) {
      clearTimeout(hoverTimer);
      hoverTimer = null;
    }
    pendingHoverEl = candidate;
    const enteredAt = performance.now();
    hoverTimer = setTimeout(() => {
      hoverTimer = null;
      if (!active || pendingHoverEl !== candidate) return;
      const meta = elementMeta(candidate);
      if (!meta) return;
      pushEvent({
        kind: "hover",
        ...meta,
        dwellMs: Math.round(performance.now() - enteredAt),
      });
    }, 140);
  }

  function onPointerOut(ev) {
    if (pendingHoverEl && ev.target && pendingHoverEl.contains(ev.target)) {
      if (hoverTimer) {
        clearTimeout(hoverTimer);
        hoverTimer = null;
      }
      pendingHoverEl = null;
    }
  }

  function onScroll() {
    if (!active) return;
    pushEvent({
      kind: "scroll",
      scrollX: Math.round(window.scrollX || 0),
      scrollY: Math.round(window.scrollY || 0),
      detail: `scroll (y=${Math.round(window.scrollY || 0)})`,
    });
  }

  function onKeyDown(ev) {
    if (!active || isOverlayNode(ev.target)) return;
    const key = String(ev.key || "");
    if (!["Enter", "Escape", "Tab", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", " "].includes(key)) {
      return;
    }
    const target = ev.target && ev.target.nodeType === 1 ? ev.target : null;
    const meta = target ? elementMeta(target) : { selector: "", label: "", component: "" };
    pushEvent({
      kind: "key",
      ...meta,
      detail: key === " " ? "Space" : key,
    });
  }

  function onInput(ev) {
    if (!active || isOverlayNode(ev.target)) return;
    const target = ev.target && ev.target.nodeType === 1 ? ev.target : null;
    if (!target) return;
    const meta = elementMeta(target);
    if (!meta) return;
    const inputType = String(target.type || "").toLowerCase();
    const isSecret = inputType === "password" || /pass|secret|token|card|cvv/i.test(`${target.name || ""} ${target.id || ""}`);
    const len = typeof target.value === "string" ? target.value.length : 0;
    pushEvent({
      kind: "input",
      ...meta,
      detail: isSecret ? "edited secret field" : `value length=${len}`,
    });
  }

  function onWindowError(ev) {
    if (!active) return;
    const msg = ev?.error ? formatConsoleArgs([ev.error]) : String(ev?.message || "Uncaught error").slice(0, 260);
    pushEvent(
      {
        kind: "error",
        level: "error",
        detail: msg,
      },
      { requestFrame: true, frameReason: "error", frameLabel: msg.slice(0, 48) }
    );
  }

  function onUnhandledRejection(ev) {
    if (!active) return;
    const msg = formatConsoleArgs([ev?.reason || "Unhandled promise rejection"]);
    pushEvent(
      {
        kind: "error",
        level: "error",
        detail: `UnhandledRejection: ${msg}`.slice(0, 280),
      },
      { requestFrame: true, frameReason: "error", frameLabel: "UnhandledRejection" }
    );
  }

  function installInterceptors() {
    if (listenersAttached) return;
    listenersAttached = true;

    document.addEventListener("click", onClick, true);
    document.addEventListener("dblclick", onClick, true);
    document.addEventListener("pointerover", onPointerOver, true);
    document.addEventListener("pointerout", onPointerOut, true);
    document.addEventListener("keydown", onKeyDown, true);
    document.addEventListener("input", onInput, true);
    window.addEventListener("scroll", onScroll, { passive: true, capture: true });
    window.addEventListener("error", onWindowError, true);
    window.addEventListener("unhandledrejection", onUnhandledRejection, true);

    // Console error / warn interception
    const origError = console.error;
    const origWarn = console.warn;
    restoreConsoleError = () => {
      if (console.error === wrappedError) console.error = origError;
    };
    restoreConsoleWarn = () => {
      if (console.warn === wrappedWarn) console.warn = origWarn;
    };
    function wrappedError(...args) {
      try {
        if (active) {
          const msg = formatConsoleArgs(args);
          if (msg) {
            pushEvent(
              { kind: "console", level: "error", detail: msg },
              { requestFrame: true, frameReason: "error", frameLabel: msg.slice(0, 48) }
            );
          }
        }
      } catch {
      }
      return origError.apply(console, args);
    }
    function wrappedWarn(...args) {
      try {
        if (active) {
          const msg = formatConsoleArgs(args);
          if (msg) {
            pushEvent({ kind: "console", level: "warn", detail: msg });
          }
        }
      } catch {
      }
      return origWarn.apply(console, args);
    }
    console.error = wrappedError;
    console.warn = wrappedWarn;

    // Fetch interception (non-invasive, clones body only on 4xx/5xx)
    if (typeof window.fetch === "function") {
      const origFetch = window.fetch;
      const baseOrigin = window.location?.origin || "";
      const wrappedFetch = async function patchedFetch(input, init) {
        const rawUrl = typeof input === "string" ? input : input?.url || "";
        const method = String(init?.method || (typeof input === "object" && input?.method) || "GET").toUpperCase();
        if (!active || isInternalRedlineUrl(rawUrl)) {
          return origFetch.apply(this, arguments);
        }
        const startMs = nowOffset();
        const cleanUrl = scrubUrl(rawUrl, baseOrigin);
        try {
          const res = await origFetch.apply(this, arguments);
          const endMs = nowOffset();
          if (active && res && res.status >= 400) {
            let detail = res.statusText || "";
            try {
              const cloned = res.clone();
              const text = await cloned.text();
              if (text) detail = text.replace(/\s+/g, " ").trim().slice(0, 140);
            } catch {
            }
            pushEvent(
              {
                tMs: endMs,
                startMs,
                endMs,
                kind: "network",
                level: res.status >= 500 ? "error" : "warn",
                method,
                url: cleanUrl,
                status: res.status,
                durationMs: Math.max(0, endMs - startMs),
                failed: true,
                detail,
              },
              { requestFrame: true, frameReason: "network", frameLabel: `${res.status} ${cleanUrl}` }
            );
          } else if (active && res) {
            // Track successful slow/overlapping API requests subtly only if we want race detection on non-asset fetches
            const isApi = /\/api\/|\.json(\?|$)/i.test(cleanUrl) || method !== "GET";
            if (isApi) {
              pushEvent({
                tMs: endMs,
                startMs,
                endMs,
                kind: "network",
                level: "info",
                method,
                url: cleanUrl,
                status: res.status,
                durationMs: Math.max(0, endMs - startMs),
                failed: false,
              });
            }
          }
          return res;
        } catch (err) {
          const endMs = nowOffset();
          if (active) {
            pushEvent(
              {
                tMs: endMs,
                startMs,
                endMs,
                kind: "network",
                level: "error",
                method,
                url: cleanUrl,
                status: 0,
                durationMs: Math.max(0, endMs - startMs),
                failed: true,
                detail: String(err?.message || err || "Network error").slice(0, 140),
              },
              { requestFrame: true, frameReason: "network", frameLabel: `ERR ${cleanUrl}` }
            );
          }
          throw err;
        }
      };
      restoreFetch = () => {
        if (window.fetch === wrappedFetch) window.fetch = origFetch;
      };
      window.fetch = wrappedFetch;
    }

    // XHR interception
    if (typeof window.XMLHttpRequest === "function") {
      const proto = window.XMLHttpRequest.prototype;
      const origOpen = proto.open;
      const origSend = proto.send;
      const baseOrigin = window.location?.origin || "";
      const wrappedOpen = function patchedOpen(method, url) {
        this.__rlReproMeta = { method: String(method || "GET").toUpperCase(), url: String(url || "") };
        return origOpen.apply(this, arguments);
      };
      const wrappedSend = function patchedSend() {
        const meta = this.__rlReproMeta;
        if (active && meta && !isInternalRedlineUrl(meta.url)) {
          const startMs = nowOffset();
          const cleanUrl = scrubUrl(meta.url, baseOrigin);
          const onDone = () => {
            if (!active) return;
            const endMs = nowOffset();
            const status = Number(this.status) || 0;
            if (status >= 400 || status === 0) {
              let detail = this.statusText || "";
              try {
                if (typeof this.responseText === "string" && this.responseText) {
                  detail = this.responseText.replace(/\s+/g, " ").trim().slice(0, 140);
                }
              } catch {
              }
              pushEvent(
                {
                  tMs: endMs,
                  startMs,
                  endMs,
                  kind: "network",
                  level: status >= 500 || status === 0 ? "error" : "warn",
                  method: meta.method,
                  url: cleanUrl,
                  status,
                  durationMs: Math.max(0, endMs - startMs),
                  failed: true,
                  detail,
                },
                { requestFrame: true, frameReason: "network", frameLabel: `${status || "ERR"} ${cleanUrl}` }
              );
            }
          };
          this.addEventListener("load", onDone, { once: true });
          this.addEventListener("error", onDone, { once: true });
          this.addEventListener("timeout", onDone, { once: true });
        }
        return origSend.apply(this, arguments);
      };
      restoreXhrOpen = () => {
        if (proto.open === wrappedOpen) proto.open = origOpen;
      };
      restoreXhrSend = () => {
        if (proto.send === wrappedSend) proto.send = origSend;
      };
      proto.open = wrappedOpen;
      proto.send = wrappedSend;
    }

    // Targeted MutationObserver for modal/animation/state changes
    if (typeof MutationObserver === "function" && document.body) {
      let mutBurst = 0;
      let mutWindowStart = performance.now();
      mutationObserver = new MutationObserver((records) => {
        if (!active) return;
        const now = performance.now();
        if (now - mutWindowStart > 400) {
          mutWindowStart = now;
          mutBurst = 0;
        }
        for (const rec of records) {
          if (mutBurst >= 6) break;
          const node = rec.target;
          if (!node || node.nodeType !== 1 || isOverlayNode(node)) continue;
          const desc = describeMutation(rec);
          if (!desc) continue;
          mutBurst += 1;
          const meta = elementMeta(node);
          if (!meta) continue;
          pushEvent({
            kind: "mutation",
            ...meta,
            detail: desc,
          });
        }
      });
      try {
        mutationObserver.observe(document.body, {
          subtree: true,
          childList: true,
          attributes: true,
          attributeFilter: ["class", "open", "hidden", "aria-expanded", "aria-hidden", "aria-modal", "data-state", "data-open"],
        });
      } catch {
      }
    }
  }

  function teardownInterceptors() {
    if (hoverTimer) {
      clearTimeout(hoverTimer);
      hoverTimer = null;
    }
    pendingHoverEl = null;
    if (tickTimer) {
      clearInterval(tickTimer);
      tickTimer = null;
    }
    if (autoStopTimer) {
      clearTimeout(autoStopTimer);
      autoStopTimer = null;
    }
    if (startFrameTimer) {
      clearTimeout(startFrameTimer);
      startFrameTimer = null;
    }
    if (listenersAttached) {
      listenersAttached = false;
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("dblclick", onClick, true);
      document.removeEventListener("pointerover", onPointerOver, true);
      document.removeEventListener("pointerout", onPointerOut, true);
      document.removeEventListener("keydown", onKeyDown, true);
      document.removeEventListener("input", onInput, true);
      window.removeEventListener("scroll", onScroll, { capture: true });
      window.removeEventListener("error", onWindowError, true);
      window.removeEventListener("unhandledrejection", onUnhandledRejection, true);
    }
    if (restoreConsoleError) {
      restoreConsoleError();
      restoreConsoleError = null;
    }
    if (restoreConsoleWarn) {
      restoreConsoleWarn();
      restoreConsoleWarn = null;
    }
    if (restoreFetch) {
      restoreFetch();
      restoreFetch = null;
    }
    if (restoreXhrOpen) {
      restoreXhrOpen();
      restoreXhrOpen = null;
    }
    if (restoreXhrSend) {
      restoreXhrSend();
      restoreXhrSend = null;
    }
    if (mutationObserver) {
      try {
        mutationObserver.disconnect();
      } catch {
      }
      mutationObserver = null;
    }
  }

  async function attachTabVideoStream() {
    if (!active || !supportsTabVideoCapture()) return false;
    if (mediaRecorder && mediaRecorder.state === "recording") return true;
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: 15, max: 20 } },
        audio: false,
        preferCurrentTab: true,
        selfBrowserSurface: "include",
      });
      if (!active) {
        stream.getTracks().forEach((tr) => tr.stop());
        return false;
      }
      mediaStream = stream;
      videoChunks = [];
      videoMime = pickSupportedVideoMime();
      const opts = { videoBitsPerSecond: 600_000 };
      if (videoMime) opts.mimeType = videoMime;
      mediaRecorder = new MediaRecorder(stream, opts);
      mediaRecorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) videoChunks.push(ev.data);
      };
      const [track] = stream.getVideoTracks();
      if (track) {
        track.addEventListener("ended", () => {
          if (active) void stop();
        }, { once: true });
      }
      mediaRecorder.start(250);
      videoClipReady = true;
      if (onTickCb) onTickCb(liveCounts());
      return true;
    } catch {
      return false;
    }
  }

  async function finalizeVideoClip(durationMs) {
    const rec = mediaRecorder;
    const stream = mediaStream;
    mediaRecorder = null;
    mediaStream = null;

    let clip = null;
    if (rec && rec.state !== "inactive") {
      await new Promise((resolve) => {
        const done = () => resolve();
        rec.addEventListener("stop", done, { once: true });
        try {
          rec.stop();
        } catch {
          resolve();
        }
        setTimeout(resolve, 600);
      });
    }
    if (stream) {
      try {
        stream.getTracks().forEach((tr) => tr.stop());
      } catch {
      }
    }

    if (videoChunks.length > 0) {
      const type = videoMime || videoChunks[0]?.type || "video/webm";
      const blob = new Blob(videoChunks, { type });
      videoChunks = [];
      if (blob.size > 0) {
        const blobUrl = typeof URL !== "undefined" && typeof URL.createObjectURL === "function" ? URL.createObjectURL(blob) : "";
        const dataUrl = blob.size <= MAX_CLIP_BYTES ? await readBlobAsDataUrl(blob) : "";
        clip = {
          mimeType: type,
          durationMs: Math.round(durationMs),
          sizeBytes: blob.size,
          blobUrl,
          dataUrl,
        };
      }
    } else {
      videoChunks = [];
    }
    return clip;
  }

  function scheduleAutoStop() {
    if (autoStopTimer) {
      clearTimeout(autoStopTimer);
      autoStopTimer = null;
    }
    if (!active) return;
    const remaining = Math.max(80, maxDurationMs - nowOffset());
    autoStopTimer = setTimeout(() => {
      if (active) void stop({ autoStopped: true });
    }, remaining);
  }

  async function start(options = {}) {
    if (active) return false;
    maxDurationMs = clampReproDuration(options.maxDurationMs ?? DEFAULT_REPRO_MS);
    apiBase = options.apiBase || "";
    onTickCb = typeof options.onTick === "function" ? options.onTick : null;
    onEventCb = typeof options.onEvent === "function" ? options.onEvent : null;
    onStopCb = typeof options.onStop === "function" ? options.onStop : null;
    anchorTargetRef = options.anchorTarget || null;
    lastClickedElement = null;
    firstClickedElement = null;
    events = [];
    keyframes = [];
    videoChunks = [];
    videoClipReady = false;
    keyframeBusy = false;
    lastKeyframeAt = -10000;

    recordingId = `repro_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    startedAtPerf = performance.now();
    startedAtIso = new Date().toISOString();
    active = true;

    installInterceptors();

    if (options.captureTabClip) {
      await attachTabVideoStream();
    }

    // Defer start keyframe slightly so recording begins with 0ms main-thread lag
    startFrameTimer = setTimeout(() => {
      startFrameTimer = null;
      if (active) void maybeCaptureKeyframe("start", "Start", nowOffset());
    }, 180);

    tickTimer = setInterval(() => {
      if (!active) return;
      if (onTickCb) {
        try {
          onTickCb(liveCounts());
        } catch {
        }
      }
    }, 80);

    scheduleAutoStop();
    if (onTickCb) onTickCb(liveCounts());
    return true;
  }

  function setDuration(nextMs) {
    maxDurationMs = clampReproDuration(nextMs);
    if (active) {
      scheduleAutoStop();
      if (onTickCb) onTickCb(liveCounts());
    }
    return maxDurationMs;
  }

  async function stop({ cancelled = false, autoStopped = false } = {}) {
    if (!active) return null;
    active = false;
    const durationMs = Math.max(100, Math.min(maxDurationMs, nowOffset()));
    teardownInterceptors();

    const clip = cancelled ? (await finalizeVideoClip(0), null) : await finalizeVideoClip(durationMs);

    if (cancelled) {
      events = [];
      keyframes = [];
      if (onStopCb) {
        try {
          onStopCb(null, { cancelled: true, autoStopped });
        } catch {
        }
      }
      return null;
    }

    // Grab an optional quick closing keyframe if we don't have a video clip
    if (!clip && keyframes.length < MAX_REPRO_KEYFRAMES) {
      const endThumb = await captureKeyframeThumb(apiBase);
      if (endThumb) {
        keyframes.push({
          tMs: Math.round(durationMs),
          reason: "end",
          label: "End",
          thumbUrl: endThumb,
        });
      }
    }

    const normalizedEvents = coalesceReproEvents(events, MAX_REPRO_EVENTS);
    const summary = summarizeRepro(normalizedEvents, durationMs);
    const captureMode = clip
      ? "trace+clip"
      : keyframes.length > 0
        ? "trace+keyframes"
        : "trace";

    const repro = {
      id: recordingId,
      durationMs: Math.round(durationMs),
      maxDurationMs,
      captureMode,
      startedAt: startedAtIso,
      viewport: captureViewport(),
      events: normalizedEvents,
      keyframes: keyframes.slice(0, MAX_REPRO_KEYFRAMES),
      clip,
      summary,
      autoStopped: Boolean(autoStopped),
    };

    let primaryTargetEl = null;
    if (summary.primaryTarget?.selector && typeof document !== "undefined") {
      try {
        const matched = document.querySelector(summary.primaryTarget.selector);
        if (matched && matched.isConnected && !isOverlayNode(matched)) {
          primaryTargetEl = matched;
        }
      } catch {
      }
    }

    const inferredEl =
      anchorTargetRef && anchorTargetRef.isConnected
        ? anchorTargetRef
        : primaryTargetEl
          ? primaryTargetEl
          : lastClickedElement && lastClickedElement.isConnected
            ? lastClickedElement
            : firstClickedElement && firstClickedElement.isConnected
              ? firstClickedElement
              : null;

    if (onStopCb) {
      try {
        onStopCb(repro, { cancelled: false, autoStopped, targetElement: inferredEl });
      } catch {
      }
    }
    return { repro, targetElement: inferredEl };
  }

  return {
    start,
    stop,
    cancel: () => stop({ cancelled: true }),
    setDuration,
    enableTabClip: attachTabVideoStream,
    isRecording: () => active,
    hasTabClip: () => videoClipReady,
    getLiveState: liveCounts,
    destroy: () => {
      if (active) {
        void stop({ cancelled: true });
      } else {
        teardownInterceptors();
      }
    },
  };
}

  exports.clampReproDuration = clampReproDuration;
  exports.formatReproOffset = formatReproOffset;
  exports.isInternalRedlineUrl = isInternalRedlineUrl;
  exports.scrubUrl = scrubUrl;
  exports.formatConsoleArgs = formatConsoleArgs;
  exports.coalesceReproEvents = coalesceReproEvents;
  exports.detectReproAnomalies = detectReproAnomalies;
  exports.summarizeRepro = summarizeRepro;
  exports.formatReproEventLine = formatReproEventLine;
  exports.formatReproMarkdown = formatReproMarkdown;
  exports.serializeReproForTransport = serializeReproForTransport;
  exports.releaseReproMedia = releaseReproMedia;
  exports.pickSupportedVideoMime = pickSupportedVideoMime;
  exports.supportsTabVideoCapture = supportsTabVideoCapture;
  exports.createReproRecorder = createReproRecorder;
  exports.MIN_REPRO_MS = MIN_REPRO_MS;
  exports.MAX_REPRO_MS = MAX_REPRO_MS;
  exports.DEFAULT_REPRO_MS = DEFAULT_REPRO_MS;
  exports.REPRO_DURATION_PRESETS = REPRO_DURATION_PRESETS;
  exports.MAX_REPRO_EVENTS = MAX_REPRO_EVENTS;
  exports.MAX_REPRO_KEYFRAMES = MAX_REPRO_KEYFRAMES;
  exports.MAX_CLIP_BYTES = MAX_CLIP_BYTES;
  };

  __mods["core/baseline-diff.js"] = function(__req, exports) {
const BASELINE_DB_NAME = "dsh-redline-baselines";
const BASELINE_STORE_NAME = "snapshots";
const BASELINE_LS_KEY = "rl:baselines:v1";
const BASELINE_MAX_PER_PAGE = 12;
const BASELINE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

function pageKeyOf(urlLike) {
  const raw = typeof urlLike === "string" ? urlLike.trim() : "";
  if (!raw) return "/";
  try {
    const parsed = new URL(raw, "http://localhost");
    const pathname = parsed.pathname.replace(/\/+$/, "") || "/";
    return `${parsed.origin}${pathname}`;
  } catch {
    const clean = raw.split("#")[0].split("?")[0].replace(/\/+$/, "");
    return clean || "/";
  }
}

function clampSplitRatio(ratio) {
  const num = Number(ratio);
  if (!Number.isFinite(num)) return 0.5;
  return Math.max(0, Math.min(1, num));
}

function clampOnionOpacity(opacity) {
  const num = Number(opacity);
  if (!Number.isFinite(num)) return 0.55;
  return Math.max(0, Math.min(1, num));
}

function computeDiffStageRect(liveRect, baseline, viewport = { width: 1280, height: 800 }) {
  const vw = Math.max(320, Number(viewport?.width) || 1280);
  const vh = Math.max(240, Number(viewport?.height) || 800);
  const lr = liveRect || { left: 40, top: 80, width: 200, height: 80 };
  const baseW = Number(baseline?.width) > 0 ? Number(baseline.width) : Math.max(24, Math.ceil(lr.width));
  const baseH = Number(baseline?.height) > 0 ? Number(baseline.height) : Math.max(24, Math.ceil(lr.height));
  const offsetX = Number.isFinite(baseline?.offsetX) ? Number(baseline.offsetX) : Math.max(0, Math.round((baseW - lr.width) / 2));
  const offsetY = Number.isFinite(baseline?.offsetY) ? Number(baseline.offsetY) : Math.max(0, Math.round((baseH - lr.height) / 2));

  const left = Math.round(lr.left - offsetX);
  const top = Math.round(lr.top - offsetY);
  const width = Math.max(24, Math.round(baseW));
  const height = Math.max(24, Math.round(baseH));

  const prevElW = Number(baseline?.elWidth) > 0 ? Number(baseline.elWidth) : Math.round(lr.width);
  const prevElH = Number(baseline?.elHeight) > 0 ? Number(baseline.elHeight) : Math.round(lr.height);
  const dw = Math.round(lr.width - prevElW);
  const dh = Math.round(lr.height - prevElH);

  const hudHeight = 46;
  const dockClearance = 82;
  const roomAbove = top - 12;
  const roomBelow = vh - dockClearance - (top + height) - 12;
  let hudPlacement = "top";
  if (roomAbove >= hudHeight) {
    hudPlacement = "top";
  } else if (roomBelow >= hudHeight) {
    hudPlacement = "bottom";
  } else {
    hudPlacement = roomAbove >= roomBelow ? "top" : "bottom";
  }

  return {
    left,
    top,
    width,
    height,
    offsetX,
    offsetY,
    elWidth: Math.round(lr.width),
    elHeight: Math.round(lr.height),
    sizeDelta: { dw, dh },
    hudPlacement,
    hudTop:
      hudPlacement === "top"
        ? Math.max(10, top - hudHeight - 10)
        : Math.min(vh - dockClearance - hudHeight, top + height + 10),
    hudCenterX: Math.max(16, Math.min(vw - 16, left + width / 2)),
  };
}

function computePixelDelta(rgbaBefore, rgbaAfter, options = {}) {
  const threshold = Number.isFinite(options.threshold) ? Math.max(1, Number(options.threshold)) : 22;
  const len = Math.min(rgbaBefore?.length || 0, rgbaAfter?.length || 0);
  const totalPixels = Math.floor(len / 4);
  if (totalPixels <= 0) {
    return {
      changedPixels: 0,
      totalPixels: 0,
      changedRatio: 0,
      changedPercent: 0,
      maxDelta: 0,
      diffRgba: new Uint8ClampedArray(0),
    };
  }

  const diffRgba = new Uint8ClampedArray(totalPixels * 4);
  const thresholdSq = threshold * threshold;
  let changedPixels = 0;
  let maxDelta = 0;

  for (let p = 0; p < totalPixels; p += 1) {
    const i = p * 4;
    const dr = rgbaAfter[i] - rgbaBefore[i];
    const dg = rgbaAfter[i + 1] - rgbaBefore[i + 1];
    const db = rgbaAfter[i + 2] - rgbaBefore[i + 2];
    const da = rgbaAfter[i + 3] - rgbaBefore[i + 3];

    // Perceptual luminance-weighted color distance squared + alpha sensitivity
    const distSq = 0.299 * dr * dr + 0.587 * dg * dg + 0.114 * db * db + 0.25 * da * da;
    if (distSq > thresholdSq) {
      changedPixels += 1;
      const dist = Math.sqrt(distSq);
      if (dist > maxDelta) maxDelta = dist;
      const intensity = Math.min(1, (dist - threshold) / 140);
      // Crisp vermilion -> warm amber heat highlight for changed pixels
      diffRgba[i] = Math.round(225 + 26 * intensity);
      diffRgba[i + 1] = Math.round(29 + 162 * intensity);
      diffRgba[i + 2] = Math.round(46 - 10 * intensity);
      diffRgba[i + 3] = Math.round(215 + 40 * intensity);
    } else {
      // Dimmed desaturated after-pixel silhouette so changed regions pop immediately
      const luma = Math.round(0.299 * rgbaAfter[i] + 0.587 * rgbaAfter[i + 1] + 0.114 * rgbaAfter[i + 2]);
      const muted = Math.round(14 + luma * 0.22);
      diffRgba[i] = muted;
      diffRgba[i + 1] = muted + 3;
      diffRgba[i + 2] = muted + 8;
      diffRgba[i + 3] = 228;
    }
  }

  const changedRatio = changedPixels / totalPixels;
  return {
    changedPixels,
    totalPixels,
    changedRatio,
    changedPercent: Math.round(changedRatio * 1000) / 10,
    maxDelta: Math.round(maxDelta * 10) / 10,
    diffRgba,
  };
}

function createBaselineRecord(input = {}) {
  const now = Number.isFinite(input.capturedAt) ? Number(input.capturedAt) : Date.now();
  const id = typeof input.id === "string" && input.id ? input.id : `base_${now}_${Math.random().toString(36).slice(2, 7)}`;
  return {
    id,
    pinId: typeof input.pinId === "string" ? input.pinId : "",
    pinIndex: Number.isFinite(input.pinIndex) ? Number(input.pinIndex) : null,
    pageKey: pageKeyOf(input.pageKey || input.pageUrl || ""),
    selector: typeof input.selector === "string" ? input.selector : "",
    label: typeof input.label === "string" ? input.label : "",
    component: typeof input.component === "string" ? input.component : "",
    source: input.source && typeof input.source === "object" ? input.source : null,
    comment: typeof input.comment === "string" ? input.comment : "",
    dataUrl: typeof input.dataUrl === "string" ? input.dataUrl : "",
    thumbUrl: typeof input.thumbUrl === "string" ? input.thumbUrl : "",
    width: Number(input.width) || 0,
    height: Number(input.height) || 0,
    offsetX: Number.isFinite(input.offsetX) ? Number(input.offsetX) : 28,
    offsetY: Number.isFinite(input.offsetY) ? Number(input.offsetY) : 28,
    elWidth: Number(input.elWidth) || 0,
    elHeight: Number(input.elHeight) || 0,
    capturedAt: now,
    viewport: input.viewport && typeof input.viewport === "object" ? input.viewport : null,
  };
}

function pruneBaselines(list, options = {}) {
  const maxPerPage = Number.isFinite(options.maxPerPage) ? Math.max(1, Number(options.maxPerPage)) : BASELINE_MAX_PER_PAGE;
  const maxAgeMs = Number.isFinite(options.maxAgeMs) ? Math.max(1000, Number(options.maxAgeMs)) : BASELINE_MAX_AGE_MS;
  const now = Number.isFinite(options.now) ? Number(options.now) : Date.now();
  if (!Array.isArray(list) || !list.length) return [];

  const valid = list
    .filter((item) => item && typeof item.id === "string" && typeof item.dataUrl === "string" && item.dataUrl)
    .filter((item) => now - (Number(item.capturedAt) || 0) <= maxAgeMs)
    .sort((a, b) => (Number(b.capturedAt) || 0) - (Number(a.capturedAt) || 0));

  const perPageCount = new Map();
  const kept = [];
  for (const item of valid) {
    const key = pageKeyOf(item.pageKey || "/");
    const count = perPageCount.get(key) || 0;
    if (count >= maxPerPage) continue;
    perPageCount.set(key, count + 1);
    kept.push(item);
  }
  return kept;
}

function findBaselineForPin(baselines, pin) {
  if (!Array.isArray(baselines) || !baselines.length || !pin) return null;
  if (pin.id) {
    const byPin = baselines.find((b) => b.pinId === pin.id);
    if (byPin) return byPin;
  }
  if (pin.selector) {
    const bySel = baselines.find((b) => b.selector === pin.selector);
    if (bySel) return bySel;
  }
  return null;
}

function openBaselineDb() {
  if (typeof globalThis.indexedDB === "undefined" || !globalThis.indexedDB) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = globalThis.indexedDB.open(BASELINE_DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(BASELINE_STORE_NAME)) {
          const store = db.createObjectStore(BASELINE_STORE_NAME, { keyPath: "id" });
          store.createIndex("by_pageKey", "pageKey", { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function idbReq(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("IndexedDB request failed"));
  });
}

function createLocalStorageAdapter(storage) {
  return {
    async getAll() {
      try {
        const raw = storage.getItem(BASELINE_LS_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    },
    async putAll(records) {
      const trimmed = pruneBaselines(records, { maxPerPage: 6 });
      try {
        storage.setItem(BASELINE_LS_KEY, JSON.stringify(trimmed));
      } catch {
        // Storage quota full: keep only 2 most recent
        try {
          storage.setItem(BASELINE_LS_KEY, JSON.stringify(trimmed.slice(0, 2)));
        } catch {
        }
      }
    },
  };
}

function createMemoryAdapter() {
  let rows = [];
  return {
    async getAll() {
      return [...rows];
    },
    async putAll(records) {
      rows = [...records];
    },
  };
}

function createBaselineStore(options = {}) {
  const maxPerPage = Number.isFinite(options.maxPerPage) ? Number(options.maxPerPage) : BASELINE_MAX_PER_PAGE;
  const maxAgeMs = Number.isFinite(options.maxAgeMs) ? Number(options.maxAgeMs) : BASELINE_MAX_AGE_MS;
  const customAdapter = options.adapter || null;

  let dbPromise = null;
  let fallbackAdapter = null;

  function getFallback() {
    if (fallbackAdapter) return fallbackAdapter;
    if (customAdapter) {
      fallbackAdapter = customAdapter;
      return fallbackAdapter;
    }
    try {
      if (typeof globalThis.localStorage !== "undefined" && globalThis.localStorage) {
        fallbackAdapter = createLocalStorageAdapter(globalThis.localStorage);
        return fallbackAdapter;
      }
    } catch {
    }
    fallbackAdapter = createMemoryAdapter();
    return fallbackAdapter;
  }

  async function getDb() {
    if (customAdapter) return null;
    if (!dbPromise) dbPromise = openBaselineDb();
    return dbPromise;
  }

  async function readAll() {
    const db = await getDb();
    if (db) {
      try {
        const tx = db.transaction(BASELINE_STORE_NAME, "readonly");
        const all = await idbReq(tx.objectStore(BASELINE_STORE_NAME).getAll());
        return Array.isArray(all) ? all : [];
      } catch {
        // Fall through to fallback adapter
      }
    }
    return getFallback().getAll();
  }

  async function writeAll(records) {
    const pruned = pruneBaselines(records, { maxPerPage, maxAgeMs });
    const db = await getDb();
    if (db) {
      try {
        const tx = db.transaction(BASELINE_STORE_NAME, "readwrite");
        const store = tx.objectStore(BASELINE_STORE_NAME);
        await idbReq(store.clear());
        for (const rec of pruned) {
          store.put(rec);
        }
        await new Promise((resolve, reject) => {
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error || new Error("IDB commit failed"));
          tx.onabort = () => reject(tx.error || new Error("IDB abort"));
        });
        return pruned;
      } catch {
        // Fall through to fallback adapter
      }
    }
    await getFallback().putAll(pruned);
    return pruned;
  }

  return {
    async listForPage(urlOrKey) {
      const key = pageKeyOf(urlOrKey);
      const all = pruneBaselines(await readAll(), { maxPerPage, maxAgeMs });
      return all.filter((r) => pageKeyOf(r.pageKey) === key);
    },

    async save(input) {
      const record = createBaselineRecord(input);
      if (!record.dataUrl) return null;
      const existing = await readAll();
      // Replace prior baseline for the exact same pinId or same pageKey+selector so we don't duplicate clutter
      const filtered = existing.filter(
        (r) =>
          r.id !== record.id &&
          !(record.pinId && r.pinId === record.pinId) &&
          !(record.selector && pageKeyOf(r.pageKey) === record.pageKey && r.selector === record.selector)
      );
      filtered.unshift(record);
      const saved = await writeAll(filtered);
      return saved.find((r) => r.id === record.id) || record;
    },

    async remove(id) {
      if (!id) return false;
      const existing = await readAll();
      const next = existing.filter((r) => r.id !== id && r.pinId !== id);
      if (next.length === existing.length) return false;
      await writeAll(next);
      return true;
    },

    async clearPage(urlOrKey) {
      const key = pageKeyOf(urlOrKey);
      const existing = await readAll();
      const next = existing.filter((r) => pageKeyOf(r.pageKey) !== key);
      await writeAll(next);
      return true;
    },
  };
}

  exports.pageKeyOf = pageKeyOf;
  exports.clampSplitRatio = clampSplitRatio;
  exports.clampOnionOpacity = clampOnionOpacity;
  exports.computeDiffStageRect = computeDiffStageRect;
  exports.computePixelDelta = computePixelDelta;
  exports.createBaselineRecord = createBaselineRecord;
  exports.pruneBaselines = pruneBaselines;
  exports.findBaselineForPin = findBaselineForPin;
  exports.createBaselineStore = createBaselineStore;
  exports.BASELINE_DB_NAME = BASELINE_DB_NAME;
  exports.BASELINE_STORE_NAME = BASELINE_STORE_NAME;
  exports.BASELINE_LS_KEY = BASELINE_LS_KEY;
  exports.BASELINE_MAX_PER_PAGE = BASELINE_MAX_PER_PAGE;
  exports.BASELINE_MAX_AGE_MS = BASELINE_MAX_AGE_MS;
  };

  __mods["core/reference-overlay.js"] = function(__req, exports) {
const { pageKeyOf } = __req("core/baseline-diff.js");

const REF_LAYER_ID = "dsh-redline-ref-layer";
const REF_BLEND_MODES = Object.freeze(["normal", "difference", "multiply"]);
const REF_SCALE_PRESETS = Object.freeze([
  { id: "0.5", label: "@2x", scale: 0.5 },
  { id: "1", label: "1×", scale: 1 },
  { id: "1.5", label: "1.5×", scale: 1.5 },
]);

const MIN_REF_SCALE = 0.1;
const MAX_REF_SCALE = 3;
const DEFAULT_REF_OPACITY = 0.5;
const DEFAULT_REF_SCALE = 1;
const MAX_REF_IMAGE_DIM = 2400;

const DB_NAME = "dsh-redline-references";
const DB_VERSION = 1;
const STORE_NAME = "references";

function clampRefOpacity(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return DEFAULT_REF_OPACITY;
  return Math.max(0, Math.min(1, Math.round(num * 100) / 100));
}

function clampRefScale(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return DEFAULT_REF_SCALE;
  return Math.max(MIN_REF_SCALE, Math.min(MAX_REF_SCALE, Math.round(num * 1000) / 1000));
}

function clampSplitPos(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 50;
  return Math.max(2, Math.min(98, Math.round(num * 10) / 10));
}

function normalizeBlendMode(mode) {
  return REF_BLEND_MODES.includes(mode) ? mode : "normal";
}

function createReferenceState(input = {}) {
  const naturalWidth = Math.max(1, Math.round(Number(input.naturalWidth) || 1));
  const naturalHeight = Math.max(1, Math.round(Number(input.naturalHeight) || 1));
  return {
    id: typeof input.id === "string" && input.id ? input.id : `ref_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    pageKey: typeof input.pageKey === "string" ? input.pageKey : "",
    name: String(input.name || "reference-mockup.png").slice(0, 120),
    dataUrl: typeof input.dataUrl === "string" ? input.dataUrl : "",
    thumbUrl: typeof input.thumbUrl === "string" ? input.thumbUrl : "",
    naturalWidth,
    naturalHeight,
    x: Number.isFinite(Number(input.x)) ? Math.round(Number(input.x)) : 0,
    y: Number.isFinite(Number(input.y)) ? Math.round(Number(input.y)) : 0,
    scale: clampRefScale(input.scale ?? DEFAULT_REF_SCALE),
    opacity: clampRefOpacity(input.opacity ?? DEFAULT_REF_OPACITY),
    locked: Boolean(input.locked),
    visible: input.visible !== false,
    scrollAnchored: input.scrollAnchored !== false,
    blendMode: normalizeBlendMode(input.blendMode),
    splitEnabled: Boolean(input.splitEnabled),
    splitPos: clampSplitPos(input.splitPos ?? 50),
    invert: Boolean(input.invert),
    targetSelector: typeof input.targetSelector === "string" ? input.targetSelector.slice(0, 320) : "",
    createdAt: typeof input.createdAt === "string" ? input.createdAt : new Date().toISOString(),
  };
}

function referenceDisplaySize(ref) {
  if (!ref) return { width: 0, height: 0 };
  const s = clampRefScale(ref.scale);
  return {
    width: Math.max(1, Math.round((Number(ref.naturalWidth) || 1) * s)),
    height: Math.max(1, Math.round((Number(ref.naturalHeight) || 1) * s)),
  };
}

function referenceViewportRect(ref, scroll = { x: 0, y: 0 }) {
  if (!ref) return { left: 0, top: 0, width: 0, height: 0, right: 0, bottom: 0 };
  const { width, height } = referenceDisplaySize(ref);
  const sx = Number(scroll?.x) || 0;
  const sy = Number(scroll?.y) || 0;
  const left = ref.scrollAnchored !== false ? Math.round(ref.x - sx) : Math.round(ref.x);
  const top = ref.scrollAnchored !== false ? Math.round(ref.y - sy) : Math.round(ref.y);
  return {
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
  };
}

function convertAnchorMode(ref, nextScrollAnchored, scroll = { x: 0, y: 0 }) {
  if (!ref) return ref;
  const cur = ref.scrollAnchored !== false;
  const next = Boolean(nextScrollAnchored);
  if (cur === next) return ref;
  const sx = Number(scroll?.x) || 0;
  const sy = Number(scroll?.y) || 0;
  return {
    ...ref,
    scrollAnchored: next,
    x: next ? Math.round(ref.x + sx) : Math.round(ref.x - sx),
    y: next ? Math.round(ref.y + sy) : Math.round(ref.y - sy),
  };
}

function nudgeReference(ref, dx, dy) {
  if (!ref) return ref;
  return {
    ...ref,
    x: Math.round((Number(ref.x) || 0) + (Number(dx) || 0)),
    y: Math.round((Number(ref.y) || 0) + (Number(dy) || 0)),
  };
}

function alignReferenceToRect(ref, rect, { mode = "match-width", scroll = { x: 0, y: 0 }, selector = "" } = {}) {
  if (!ref || !rect) return ref;
  const sx = ref.scrollAnchored !== false ? Number(scroll?.x) || 0 : 0;
  const sy = ref.scrollAnchored !== false ? Number(scroll?.y) || 0 : 0;
  const targetLeft = Math.round((Number(rect.left) || 0) + sx);
  const targetTop = Math.round((Number(rect.top) || 0) + sy);
  const targetW = Math.max(1, Number(rect.width) || 1);
  const targetH = Math.max(1, Number(rect.height) || 1);
  const natW = Math.max(1, Number(ref.naturalWidth) || 1);
  const natH = Math.max(1, Number(ref.naturalHeight) || 1);

  let nextScale = clampRefScale(ref.scale);
  let nextX = targetLeft;
  let nextY = targetTop;

  if (mode === "match-width" || mode === "fit-width") {
    nextScale = clampRefScale(targetW / natW);
    nextX = targetLeft;
    nextY = targetTop;
  } else if (mode === "center") {
    const dispW = natW * nextScale;
    const dispH = natH * nextScale;
    nextX = Math.round(targetLeft + (targetW - dispW) / 2);
    nextY = Math.round(targetTop + (targetH - dispH) / 2);
  } else if (mode === "contain") {
    nextScale = clampRefScale(Math.min(targetW / natW, targetH / natH));
    const dispW = natW * nextScale;
    const dispH = natH * nextScale;
    nextX = Math.round(targetLeft + (targetW - dispW) / 2);
    nextY = Math.round(targetTop + (targetH - dispH) / 2);
  }

  return {
    ...ref,
    x: nextX,
    y: nextY,
    scale: nextScale,
    targetSelector: selector || ref.targetSelector || "",
  };
}

function computeAlignmentDelta(ref, elementRect, scroll = { x: 0, y: 0 }) {
  if (!ref || !elementRect) return null;
  const refRect = referenceViewportRect(ref, scroll);
  const elLeft = Math.round(Number(elementRect.left) || 0);
  const elTop = Math.round(Number(elementRect.top) || 0);
  const elWidth = Math.round(Number(elementRect.width) || 0);
  const elHeight = Math.round(Number(elementRect.height) || 0);
  return {
    dx: Math.round(elLeft - refRect.left),
    dy: Math.round(elTop - refRect.top),
    dw: Math.round(elWidth - refRect.width),
    dh: Math.round(elHeight - refRect.height),
    refRect,
    elementRect: { left: elLeft, top: elTop, width: elWidth, height: elHeight },
  };
}

function buildReferenceAnnotationMeta(ref, elementRect, scroll = { x: 0, y: 0 }) {
  if (!ref) return null;
  const disp = referenceDisplaySize(ref);
  const delta = elementRect ? computeAlignmentDelta(ref, elementRect, scroll) : null;
  return {
    name: String(ref.name || "reference-mockup.png").slice(0, 120),
    naturalWidth: ref.naturalWidth,
    naturalHeight: ref.naturalHeight,
    displayWidth: disp.width,
    displayHeight: disp.height,
    x: Math.round(ref.x || 0),
    y: Math.round(ref.y || 0),
    scale: clampRefScale(ref.scale),
    opacity: clampRefOpacity(ref.opacity),
    blendMode: normalizeBlendMode(ref.blendMode),
    scrollAnchored: ref.scrollAnchored !== false,
    delta: delta
      ? {
          dx: delta.dx,
          dy: delta.dy,
          dw: delta.dw,
          dh: delta.dh,
        }
      : null,
  };
}

function serializeReferenceForTransport(meta) {
  if (!meta || typeof meta !== "object") return null;
  const out = {
    name: String(meta.name || "reference-mockup.png").slice(0, 120),
    naturalWidth: Math.max(1, Math.round(Number(meta.naturalWidth) || 1)),
    naturalHeight: Math.max(1, Math.round(Number(meta.naturalHeight) || 1)),
    displayWidth: Math.max(1, Math.round(Number(meta.displayWidth) || 1)),
    displayHeight: Math.max(1, Math.round(Number(meta.displayHeight) || 1)),
    x: Math.round(Number(meta.x) || 0),
    y: Math.round(Number(meta.y) || 0),
    scale: clampRefScale(meta.scale),
    opacity: clampRefOpacity(meta.opacity),
    blendMode: normalizeBlendMode(meta.blendMode),
    scrollAnchored: meta.scrollAnchored !== false,
  };
  if (meta.delta && typeof meta.delta === "object") {
    out.delta = {
      dx: Math.round(Number(meta.delta.dx) || 0),
      dy: Math.round(Number(meta.delta.dy) || 0),
      dw: Math.round(Number(meta.delta.dw) || 0),
      dh: Math.round(Number(meta.delta.dh) || 0),
    };
  }
  return out;
}

function formatReferenceDeltaSummary(meta) {
  if (!meta) return "";
  const pct = Math.round(clampRefScale(meta.scale) * 100);
  const op = Math.round(clampRefOpacity(meta.opacity) * 100);
  const parts = [`${meta.name} (${meta.displayWidth}×${meta.displayHeight} @ ${pct}%, ${op}% ${meta.blendMode})`];
  if (meta.delta) {
    const fmt = (n) => (n > 0 ? `+${n}` : `${n}`);
    parts.push(`Δpos ${fmt(meta.delta.dx)}px, ${fmt(meta.delta.dy)}px · Δsize ${fmt(meta.delta.dw)}px, ${fmt(meta.delta.dh)}px`);
  }
  return parts.join(" · ");
}

function decodeReferenceImageBlob(fileOrBlob, fallbackName = "pasted-mockup.png") {
  return new Promise((resolve) => {
    if (!fileOrBlob || typeof FileReader === "undefined") {
      resolve(null);
      return;
    }
    const name =
      typeof fileOrBlob.name === "string" && fileOrBlob.name.trim()
        ? fileOrBlob.name.trim().slice(0, 120)
        : fallbackName;
    const reader = new FileReader();
    reader.onload = () => {
      const rawUrl = typeof reader.result === "string" ? reader.result : "";
      if (!rawUrl.startsWith("data:image/")) {
        resolve(null);
        return;
      }
      const img = new Image();
      img.onload = () => {
        const naturalWidth = Math.max(1, img.naturalWidth || img.width || 800);
        const naturalHeight = Math.max(1, img.naturalHeight || img.height || 600);
        // Normalize oversized bitmaps into crisp bounded PNG/WebP dataUrls while keeping SVG crisp
        let dataUrl = rawUrl;
        let thumbUrl = rawUrl;
        try {
          const isSvg = rawUrl.startsWith("data:image/svg+xml");
          const maxDim = Math.max(naturalWidth, naturalHeight);
          if (!isSvg && maxDim > MAX_REF_IMAGE_DIM) {
            const ratio = MAX_REF_IMAGE_DIM / maxDim;
            const cw = Math.max(1, Math.round(naturalWidth * ratio));
            const ch = Math.max(1, Math.round(naturalHeight * ratio));
            const canvas = document.createElement("canvas");
            canvas.width = cw;
            canvas.height = ch;
            const ctx = canvas.getContext("2d");
            if (ctx) {
              ctx.drawImage(img, 0, 0, cw, ch);
              dataUrl = canvas.toDataURL("image/png");
            }
          }
          // Generate compact thumbnail for Inspector/HUD preview
          const tRatio = Math.min(1, 240 / maxDim);
          const tw = Math.max(1, Math.round(naturalWidth * tRatio));
          const th = Math.max(1, Math.round(naturalHeight * tRatio));
          const tCanvas = document.createElement("canvas");
          tCanvas.width = tw;
          tCanvas.height = th;
          const tCtx = tCanvas.getContext("2d");
          if (tCtx) {
            tCtx.drawImage(img, 0, 0, tw, th);
            thumbUrl = tCanvas.toDataURL("image/jpeg", 0.72);
          }
        } catch {
          // Keep original dataUrl if canvas export is unavailable
        }
        resolve({
          name,
          dataUrl,
          thumbUrl,
          naturalWidth,
          naturalHeight,
        });
      };
      img.onerror = () => resolve(null);
      img.src = rawUrl;
    };
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(fileOrBlob);
  });
}

function decodeReferenceDataUrl(dataUrl, name = "figma-spec.svg") {
  return new Promise((resolve) => {
    if (typeof dataUrl !== "string" || !dataUrl.startsWith("data:image/")) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.onload = () => {
      const naturalWidth = Math.max(1, img.naturalWidth || img.width || 600);
      const naturalHeight = Math.max(1, img.naturalHeight || img.height || 360);
      resolve({
        name: String(name || "figma-spec.png").slice(0, 120),
        dataUrl,
        thumbUrl: dataUrl,
        naturalWidth,
        naturalHeight,
      });
    };
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

function createReferenceStore({ memoryOnly = false } = {}) {
  const mem = new Map();
  let dbPromise = null;

  function openDb() {
    if (memoryOnly || typeof indexedDB === "undefined") return Promise.resolve(null);
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME, { keyPath: "pageKey" });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
    return dbPromise;
  }

  async function save(pageUrl, refState) {
    const key = pageKeyOf(pageUrl || "");
    if (!refState || !refState.dataUrl) return null;
    const record = createReferenceState({ ...refState, pageKey: key });
    mem.set(key, record);
    const db = await openDb();
    if (!db) return record;
    return await new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).put(record);
        tx.oncomplete = () => resolve(record);
        tx.onerror = () => resolve(record);
      } catch {
        resolve(record);
      }
    });
  }

  async function load(pageUrl) {
    const key = pageKeyOf(pageUrl || "");
    const db = await openDb();
    if (!db) return mem.get(key) || null;
    return await new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, "readonly");
        const req = tx.objectStore(STORE_NAME).get(key);
        req.onsuccess = () => {
          const val = req.result ? createReferenceState(req.result) : mem.get(key) || null;
          if (val) mem.set(key, val);
          resolve(val);
        };
        req.onerror = () => resolve(mem.get(key) || null);
      } catch {
        resolve(mem.get(key) || null);
      }
    });
  }

  async function remove(pageUrl) {
    const key = pageKeyOf(pageUrl || "");
    mem.delete(key);
    const db = await openDb();
    if (!db) return true;
    return await new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).delete(key);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch {
        resolve(false);
      }
    });
  }

  return { save, load, remove };
}

  exports.clampRefOpacity = clampRefOpacity;
  exports.clampRefScale = clampRefScale;
  exports.clampSplitPos = clampSplitPos;
  exports.normalizeBlendMode = normalizeBlendMode;
  exports.createReferenceState = createReferenceState;
  exports.referenceDisplaySize = referenceDisplaySize;
  exports.referenceViewportRect = referenceViewportRect;
  exports.convertAnchorMode = convertAnchorMode;
  exports.nudgeReference = nudgeReference;
  exports.alignReferenceToRect = alignReferenceToRect;
  exports.computeAlignmentDelta = computeAlignmentDelta;
  exports.buildReferenceAnnotationMeta = buildReferenceAnnotationMeta;
  exports.serializeReferenceForTransport = serializeReferenceForTransport;
  exports.formatReferenceDeltaSummary = formatReferenceDeltaSummary;
  exports.decodeReferenceImageBlob = decodeReferenceImageBlob;
  exports.decodeReferenceDataUrl = decodeReferenceDataUrl;
  exports.createReferenceStore = createReferenceStore;
  exports.REF_LAYER_ID = REF_LAYER_ID;
  exports.REF_BLEND_MODES = REF_BLEND_MODES;
  exports.REF_SCALE_PRESETS = REF_SCALE_PRESETS;
  exports.MIN_REF_SCALE = MIN_REF_SCALE;
  exports.MAX_REF_SCALE = MAX_REF_SCALE;
  exports.DEFAULT_REF_OPACITY = DEFAULT_REF_OPACITY;
  exports.DEFAULT_REF_SCALE = DEFAULT_REF_SCALE;
  exports.MAX_REF_IMAGE_DIM = MAX_REF_IMAGE_DIM;
  };

  __mods["core/store.js"] = function(__req, exports) {
const TOOLBAR_DOCKS = Object.freeze([
  "bottom-center",
  "bottom-left",
  "bottom-right",
  "top-center",
  "top-left",
  "top-right",
]);

const DEFAULT_SETTINGS = Object.freeze({
  theme: "dark",
  lang: "auto",
  dock: "bottom-center",
  drawDock: "top-center",
  hideToolbar: false,
  capturePreset: "balanced",
  viewportPresets: [390, 768, 1280, 1440],
  hotkeys: {
    comment: "c",
    adjust: "v",
    draw: "d",
    group: "g",
    ruler: "r",
    audit: "a",
    ledger: "l",
    repro: "b",
    reference: "o",
    states: "s",
    hidePins: "h",
    escape: "Escape",
  },
  tourSeen: false,
});

const LEGACY_DRAW_DOCK_MAP = Object.freeze({
  left: "top-left",
  top: "top-center",
  right: "top-right",
  bottom: "bottom-center",
});

function stripDockPrefix(value) {
  if (typeof value !== "string") return "";
  return value.startsWith("dock-") ? value.slice(5) : value;
}

function normalizeViewportPresets(list) {
  const fallback = [390, 768, 1280, 1440];
  if (!Array.isArray(list)) return [...fallback];
  const nums = list
    .map((v) => Math.round(Number(v)))
    .filter((v) => Number.isFinite(v) && v >= 320 && v <= 2560);
  const unique = Array.from(new Set(nums)).sort((a, b) => a - b);
  return unique.length ? unique : [...fallback];
}

function normalizeToolbarDock(dock) {
  const clean = stripDockPrefix(dock);
  return TOOLBAR_DOCKS.includes(clean) ? clean : DEFAULT_SETTINGS.dock;
}

function normalizeDrawDock(dock) {
  const clean = stripDockPrefix(dock);
  if (TOOLBAR_DOCKS.includes(clean)) return clean;
  if (Object.prototype.hasOwnProperty.call(LEGACY_DRAW_DOCK_MAP, clean)) {
    return LEGACY_DRAW_DOCK_MAP[clean];
  }
  return DEFAULT_SETTINGS.drawDock;
}

function normalizeTheme(theme) {
  if (theme === "light" || theme === "hc" || theme === "dark") return theme;
  if (theme === "high-contrast" || theme === "contrast") return "hc";
  return DEFAULT_SETTINGS.theme;
}

function isOverlaySuspended(state) {
  if (!state) return false;
  return Boolean(state.minimized || state.tourOpen);
}

function mergeNormalizedSettings(base, patch = {}) {
  const src = patch && typeof patch === "object" ? patch : {};
  const merged = {
    ...base,
    ...src,
    hotkeys: {
      ...base.hotkeys,
      ...(src.keys || {}),
      ...(src.hotkeys || {}),
    },
  };
  merged.theme = normalizeTheme(merged.theme);
  const rawDock = src.dock !== undefined ? src.dock : src.toolbarDock !== undefined ? src.toolbarDock : merged.dock;
  merged.dock = normalizeToolbarDock(rawDock);
  const rawDrawDock = src.drawDock !== undefined ? src.drawDock : merged.drawDock;
  merged.drawDock = normalizeDrawDock(rawDrawDock);
  merged.hideToolbar = typeof merged.hideToolbar === "boolean" ? merged.hideToolbar : false;
  if (src.tourDone !== undefined && src.tourSeen === undefined) {
    merged.tourSeen = Boolean(src.tourDone);
  }
  merged.viewportPresets = normalizeViewportPresets(merged.viewportPresets);
  return merged;
}

function hasPreloadedSettings(cfg) {
  if (!cfg || typeof cfg !== "object") return false;
  const s = cfg.settings;
  return Boolean(s && typeof s === "object" && Object.keys(s).length > 0);
}

function normalizeSettingsPatch(base, patch = {}) {
  return mergeNormalizedSettings(base || DEFAULT_SETTINGS, patch);
}

function settingsEqual(a, b) {
  if (a === b) return true;
  if (!a || !b) return false;
  if (
    a.theme !== b.theme ||
    a.lang !== b.lang ||
    a.dock !== b.dock ||
    a.drawDock !== b.drawDock ||
    Boolean(a.hideToolbar) !== Boolean(b.hideToolbar) ||
    a.capturePreset !== b.capturePreset ||
    Boolean(a.tourSeen) !== Boolean(b.tourSeen)
  ) {
    return false;
  }
  const ap = Array.isArray(a.viewportPresets) ? a.viewportPresets : [];
  const bp = Array.isArray(b.viewportPresets) ? b.viewportPresets : [];
  if (ap.length !== bp.length || ap.some((v, i) => v !== bp[i])) return false;
  const ah = a.hotkeys || {};
  const bh = b.hotkeys || {};
  const keys = new Set([...Object.keys(ah), ...Object.keys(bh)]);
  for (const k of keys) {
    if (ah[k] !== bh[k]) return false;
  }
  return true;
}

function createStore(initial = {}) {
  const mergedSettings = mergeNormalizedSettings(DEFAULT_SETTINGS, initial.settings || {});
  const initialMinimized =
    initial.minimized !== undefined ? Boolean(initial.minimized) : Boolean(mergedSettings.hideToolbar);

  let state = {
    mode: "idle", // idle | comment | adjust | group | draw | audit
    rulerOn: false,
    altMeasure: false,
    pinsHidden: false,
    minimized: initialMinimized,
    tourOpen: false,
    ledgerOpen: false,
    ledgerFilter: "all", // all | open | resolved
    viewportMenuOpen: false,
    moreMenuOpen: false,
    viewportWidth: null,
    spotlightPinId: null,
    selectedPinId: null,
    hoveredPinId: null,
    auditFilter: "all",
    auditScanning: false,
    auditProgress: 0,
    auditFindings: [],
    groupSelection: [],
    pins: Array.isArray(initial.pins) ? initial.pins : [],
    baselines: Array.isArray(initial.baselines) ? initial.baselines : [],
    activeDiffId: null,
    reproRecording: false,
    reproDurationMs: 5000,
    reproElapsedMs: 0,
    reproCounts: { interactions: 0, errors: 0, failedNet: 0, hasTabClip: false },
    pendingRepro: null,
    referenceOpen: false,
    referenceActive: false,
    referenceLocked: false,
    referenceVisible: true,
    referenceMeta: null,
    envSim: { colorScheme: "auto", zoom: 1, textSpacing: false, reducedMotion: false },
    envSchemeRules: 0,
    envReflow: { horizontalOverflowPx: 0, clippedCount: 0, clipped: [] },
    settings: mergedSettings,
    toasts: [],
    ...initial,
    minimized: initialMinimized,
    settings: mergedSettings,
  };

  const listeners = new Set();

  function emit(changedKeys) {
    for (const fn of listeners) {
      try {
        fn(state, changedKeys);
      } catch {
        // Isolate subscriber errors
      }
    }
  }

  return {
    getState: () => state,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    setState(patch) {
      const next = typeof patch === "function" ? patch(state) : patch;
      if (!next || typeof next !== "object") return state;
      const changed = [];
      for (const key of Object.keys(next)) {
        if (state[key] !== next[key]) changed.push(key);
      }
      if (!changed.length) return state;
      state = { ...state, ...next };
      emit(changed);
      return state;
    },
    updateSettings(patch) {
      const merged = mergeNormalizedSettings(state.settings, patch);
      state = { ...state, settings: merged };
      emit(["settings"]);
      return merged;
    },
    upsertPin(pin) {
      const idx = state.pins.findIndex((p) => p.id === pin.id);
      const nextPins = [...state.pins];
      if (idx === -1) {
        nextPins.push(pin);
      } else {
        nextPins[idx] = { ...nextPins[idx], ...pin };
      }
      state = { ...state, pins: nextPins };
      emit(["pins"]);
      return pin;
    },
    removePin(id) {
      const idx = state.pins.findIndex((p) => p.id === id);
      if (idx === -1) return null;
      const removed = state.pins[idx];
      const nextPins = state.pins.filter((p) => p.id !== id);
      const nextSelected = state.selectedPinId === id ? null : state.selectedPinId;
      const nextSpot = state.spotlightPinId === id ? null : state.spotlightPinId;
      state = { ...state, pins: nextPins, selectedPinId: nextSelected, spotlightPinId: nextSpot };
      emit(["pins", "selectedPinId", "spotlightPinId"]);
      return { pin: removed, index: idx };
    },
    restorePin(pin, index) {
      if (!pin || state.pins.some((p) => p.id === pin.id)) return;
      const nextPins = [...state.pins];
      const at = Number.isFinite(index) ? Math.max(0, Math.min(nextPins.length, index)) : nextPins.length;
      nextPins.splice(at, 0, pin);
      state = { ...state, pins: nextPins };
      emit(["pins"]);
    },
    setBaselines(list) {
      const next = Array.isArray(list) ? list : [];
      const activeExists = state.activeDiffId && next.some((b) => b.id === state.activeDiffId);
      state = {
        ...state,
        baselines: next,
        activeDiffId: activeExists ? state.activeDiffId : null,
      };
      emit(["baselines", "activeDiffId"]);
      return next;
    },
    upsertBaseline(record) {
      if (!record || !record.id) return null;
      const filtered = state.baselines.filter(
        (b) =>
          b.id !== record.id &&
          !(record.pinId && b.pinId === record.pinId) &&
          !(record.selector && b.selector === record.selector)
      );
      const next = [record, ...filtered];
      state = { ...state, baselines: next };
      emit(["baselines"]);
      return record;
    },
    removeBaseline(id) {
      if (!id) return false;
      const next = state.baselines.filter((b) => b.id !== id && b.pinId !== id);
      if (next.length === state.baselines.length) return false;
      const nextActive = state.activeDiffId === id ? null : state.activeDiffId;
      state = { ...state, baselines: next, activeDiffId: nextActive };
      emit(["baselines", "activeDiffId"]);
      return true;
    },
    resetTransient() {
      state = {
        ...state,
        mode: "idle",
        selectedPinId: null,
        spotlightPinId: null,
        activeDiffId: null,
        viewportMenuOpen: false,
        moreMenuOpen: false,
        groupSelection: [],
      };
      emit(["mode", "selectedPinId", "spotlightPinId", "activeDiffId", "viewportMenuOpen", "moreMenuOpen", "groupSelection"]);
    },
  };
}

  exports.normalizeViewportPresets = normalizeViewportPresets;
  exports.normalizeToolbarDock = normalizeToolbarDock;
  exports.normalizeDrawDock = normalizeDrawDock;
  exports.normalizeTheme = normalizeTheme;
  exports.isOverlaySuspended = isOverlaySuspended;
  exports.hasPreloadedSettings = hasPreloadedSettings;
  exports.normalizeSettingsPatch = normalizeSettingsPatch;
  exports.settingsEqual = settingsEqual;
  exports.createStore = createStore;
  exports.TOOLBAR_DOCKS = TOOLBAR_DOCKS;
  exports.DEFAULT_SETTINGS = DEFAULT_SETTINGS;
  };

  __mods["core/dock-layout.js"] = function(__req, exports) {
/**
 * Pure responsive layout engine for the floating Redline Atelier dock bar.
 * Computes locale-aware width budgets and selects the optimal density tier
 * (`full` | `compact-desktop` | `tablet` | `mobile`) so the dock never clips
 * or overflows horizontally across desktop, tablet, webview panes, and phones.
 */

const DOCK_TIERS = Object.freeze(["full", "compact-desktop", "tablet", "mobile"]);

/**
 * Counts effective visual character units for a label (CJK glyphs count ~1.7x Latin).
 */
function estimateTextUnits(text) {
  const s = String(text || "");
  let units = 0;
  for (const ch of s) {
    const cp = ch.codePointAt(0) || 0;
    units += cp > 0x2e80 ? 1.7 : 1;
  }
  return units;
}

/**
 * Returns the next more-compact tier, or null if already at the most compact tier (`mobile`).
 */
function nextCompactTier(tier) {
  const idx = DOCK_TIERS.indexOf(tier);
  if (idx < 0 || idx >= DOCK_TIERS.length - 1) return null;
  return DOCK_TIERS[idx + 1];
}

/**
 * Resolves the most conservative true visible viewport width across window, visualViewport,
 * documentElement, and fixed overlay root so Electron webviews, scrollbars, and sites with
 * horizontal overflow never overestimate usable width.
 */
function resolveEffectiveViewportWidth({
  innerWidth = 0,
  clientWidth = 0,
  visualViewportWidth = 0,
  rootWidth = 0,
} = {}) {
  const candidates = [innerWidth, clientWidth, visualViewportWidth, rootWidth]
    .map((n) => Number(n))
    .filter((n) => Number.isFinite(n) && n >= 200);
  if (candidates.length === 0) return 1280;
  return Math.max(240, Math.floor(Math.min(...candidates)));
}

/**
 * Resolves the responsive tier and layout capabilities for the dock bar.
 * Accepts an optional `forcedTier` (used by the DOM-measured overflow self-correction guard).
 */
function resolveDockLayout({
  viewportWidth = 1280,
  primaryLabels = ["Comment", "Style", "Draw", "Repro"],
  hasDiff = false,
  vpTag = "",
  isRecording = false,
  edgeMargin = 20,
  forcedTier = null,
} = {}) {
  const vw = Math.max(240, Math.floor(Number(viewportWidth) || 1280));
  const available = Math.max(220, vw - edgeMargin * 2);

  const labelUnits = Array.isArray(primaryLabels)
    ? primaryLabels.reduce((acc, lbl) => acc + estimateTextUnits(lbl), 0)
    : 22;
  const vpTagUnits = vpTag ? estimateTextUnits(vpTag) : 0;

  const diffExtra = hasDiff ? 56 : 0;
  const vpTagExtra = vpTagUnits > 0 ? Math.round(vpTagUnits * 8 + 20) : 0;
  const recExtra = isRecording ? 32 : 0;

  // Tier 1: Full desktop (grip + brand + labels + kbd chips + all tools), calibrated for fallback system fonts
  const fullRequired = Math.round(770 + labelUnits * 8.8 + diffExtra + vpTagExtra + recExtra);

  // Tier 2: Compact desktop / large tablet landscape (hides kbd chips, tighter padding, keeps full text labels)
  const compactRequired = Math.round(625 + labelUnits * 8.4 + diffExtra + vpTagExtra + recExtra);

  // Tier 3: Tablet (icon-only primary track ~564px measured, drag via brand mark, all tools remain directly on dock)
  const tabletRequired = Math.round(
    584 + (hasDiff ? 48 : 0) + (vpTagUnits > 0 ? Math.round(vpTagUnits * 7.5 + 16) : 0) + recExtra
  );

  let tier = "mobile";
  if (forcedTier && DOCK_TIERS.includes(forcedTier)) {
    tier = forcedTier;
  } else if (available >= fullRequired) {
    tier = "full";
  } else if (available >= compactRequired) {
    tier = "compact-desktop";
  } else if (available >= tabletRequired) {
    tier = "tablet";
  } else {
    tier = "mobile";
  }

  return {
    tier,
    availableWidth: available,
    showGrip: tier === "full" || tier === "compact-desktop",
    showPrimaryLabels: tier === "full" || tier === "compact-desktop",
    showKbd: tier === "full",
    showVpTagText: tier !== "mobile" && Boolean(vpTag),
    useOverflowMenu: tier === "mobile",
    centerHorizontalDock: tier === "mobile" || vw <= 680,
    compactMobile: vw <= 380,
    budgets: {
      full: fullRequired,
      compactDesktop: compactRequired,
      tablet: tabletRequired,
    },
  };
}

/**
 * Returns whether any tool currently placed inside the mobile "More" overflow menu is active,
 * plus an optional numeric badge count (e.g., pending visual diff baselines).
 */
function getOverflowActivity({
  mode = "idle",
  rulerOn = false,
  referenceOpen = false,
  referenceActive = false,
  pinsHidden = false,
  activeDiffId = null,
  baselineCount = 0,
} = {}) {
  const active = Boolean(
    mode === "group" ||
      mode === "audit" ||
      mode === "reference-snap" ||
      rulerOn ||
      referenceOpen ||
      referenceActive ||
      pinsHidden ||
      activeDiffId
  );
  return {
    hasActiveTool: active,
    hasPendingDiff: Number(baselineCount) > 0,
  };
}

/**
 * Computes horizontally clamped fixed positioning for a dock-anchored popover menu.
 */
function computeAnchoredPopoverPosition({
  anchorRect,
  menuWidth,
  viewportWidth,
  viewportHeight,
  isTop = false,
  margin = 10,
  gap = 8,
}) {
  const vw = Math.max(240, Number(viewportWidth) || 1280);
  const vh = Math.max(240, Number(viewportHeight) || 800);
  const clampedWidth = Math.min(Math.max(180, Number(menuWidth) || 280), vw - margin * 2);
  const anchorCenterX = anchorRect
    ? (Number(anchorRect.left) || 0) + (Number(anchorRect.width) || 0) / 2
    : vw / 2;
  const left = Math.max(margin, Math.min(vw - clampedWidth - margin, anchorCenterX - clampedWidth / 2));

  const pos = {
    width: Math.round(clampedWidth),
    left: Math.round(left),
  };
  if (isTop) {
    pos.top = Math.round(Math.max(margin, (Number(anchorRect?.bottom) || 56) + gap));
  } else {
    pos.bottom = Math.round(Math.max(margin, vh - (Number(anchorRect?.top) || vh - 56) + gap));
  }
  return pos;
}

  exports.estimateTextUnits = estimateTextUnits;
  exports.nextCompactTier = nextCompactTier;
  exports.resolveEffectiveViewportWidth = resolveEffectiveViewportWidth;
  exports.resolveDockLayout = resolveDockLayout;
  exports.getOverflowActivity = getOverflowActivity;
  exports.computeAnchoredPopoverPosition = computeAnchoredPopoverPosition;
  exports.DOCK_TIERS = DOCK_TIERS;
  };

  __mods["core/hyperframes.js"] = function(__req, exports) {
// SPDX-License-Identifier: MIT
// Deterministic Remotion/Hyperframes-compatible motion & timeline engine for Redline Atelier tours and promo reels.

const HYPERFRAMES_FPS = 30;

function clampVal(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

const EASING = {
  linear: (t) => t,
  easeOutCubic: (t) => 1 - Math.pow(1 - clampVal(t, 0, 1), 3),
  easeOutQuart: (t) => 1 - Math.pow(1 - clampVal(t, 0, 1), 4),
  easeOutExpo: (t) => {
    const x = clampVal(t, 0, 1);
    return x >= 1 ? 1 : 1 - Math.pow(2, -10 * x);
  },
  easeInOutCubic: (t) => {
    const x = clampVal(t, 0, 1);
    return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  },
};

function hfInterpolate(frame, inputRange, outputRange, options = {}) {
  if (!Array.isArray(inputRange) || !Array.isArray(outputRange) || inputRange.length < 2) {
    return Number(outputRange?.[0]) || 0;
  }
  const extrapolateLeft = options.extrapolateLeft || "clamp";
  const extrapolateRight = options.extrapolateRight || "clamp";
  const easing = typeof options.easing === "function" ? options.easing : EASING.linear;

  const n = Math.min(inputRange.length, outputRange.length);
  const f = Number(frame) || 0;

  if (f <= inputRange[0]) {
    if (extrapolateLeft === "clamp") return outputRange[0];
    const span = inputRange[1] - inputRange[0] || 1;
    const rawT = (f - inputRange[0]) / span;
    return outputRange[0] + rawT * (outputRange[1] - outputRange[0]);
  }

  if (f >= inputRange[n - 1]) {
    if (extrapolateRight === "clamp") return outputRange[n - 1];
    const span = inputRange[n - 1] - inputRange[n - 2] || 1;
    const rawT = (f - inputRange[n - 2]) / span;
    return outputRange[n - 2] + rawT * (outputRange[n - 1] - outputRange[n - 2]);
  }

  for (let i = 0; i < n - 1; i += 1) {
    const inStart = inputRange[i];
    const inEnd = inputRange[i + 1];
    if (f >= inStart && f <= inEnd) {
      const span = inEnd - inStart;
      const rawT = span === 0 ? 1 : (f - inStart) / span;
      const eased = easing(clampVal(rawT, 0, 1));
      return outputRange[i] + eased * (outputRange[i + 1] - outputRange[i]);
    }
  }

  return outputRange[n - 1];
}

function hfSpring({ frame, fps = HYPERFRAMES_FPS, delay = 0, config = {} }) {
  const localFrame = (Number(frame) || 0) - (Number(delay) || 0);
  if (localFrame <= 0) return 0;

  const damping = Number(config.damping) > 0 ? Number(config.damping) : 16;
  const stiffness = Number(config.stiffness) > 0 ? Number(config.stiffness) : 170;
  const mass = Number(config.mass) > 0 ? Number(config.mass) : 1;

  const t = localFrame / Math.max(1, Number(fps) || HYPERFRAMES_FPS);
  const omega0 = Math.sqrt(stiffness / mass);
  const zeta = damping / (2 * Math.sqrt(stiffness * mass));

  let value;
  if (zeta < 1) {
    const omegaD = omega0 * Math.sqrt(1 - zeta * zeta);
    const envelope = Math.exp(-zeta * omega0 * t);
    value = 1 - envelope * (Math.cos(omegaD * t) + ((zeta * omega0) / omegaD) * Math.sin(omegaD * t));
  } else if (Math.abs(zeta - 1) < 1e-4) {
    value = 1 - Math.exp(-omega0 * t) * (1 + omega0 * t);
  } else {
    const s1 = -omega0 * (zeta - Math.sqrt(zeta * zeta - 1));
    const s2 = -omega0 * (zeta + Math.sqrt(zeta * zeta - 1));
    const c2 = s1 / (s1 - s2);
    const c1 = 1 - c2;
    value = 1 - (c1 * Math.exp(s1 * t) + c2 * Math.exp(s2 * t));
  }

  if (Math.abs(1 - value) < 0.001 && t > 0.35) return 1;
  return Number(value.toFixed(4));
}

const PROMO_SCENES = [
  { id: "hero", label: "01 Intro", from: 0, duration: 110 },
  { id: "pin", label: "02 Pin & Context", from: 110, duration: 155 },
  { id: "style", label: "03 Style Workbench", from: 265, duration: 160 },
  { id: "audit-draw", label: "04 A11y & Draw", from: 425, duration: 160 },
  { id: "handoff", label: "05 Dock & Handoff", from: 585, duration: 135 },
];

const PROMO_DURATION_FRAMES = PROMO_SCENES.reduce((acc, s) => Math.max(acc, s.from + s.duration), 0);

const TOUR_CHAPTERS = [
  { id: "pin", index: 0, key: "C", mode: "comment", duration: 150 },
  { id: "style", index: 1, key: "V", mode: "adjust", duration: 150 },
  { id: "audit-draw", index: 2, key: "A", mode: "audit", duration: 165 },
  { id: "handoff", index: 3, key: "L", mode: "ledger", duration: 145 },
];

function resolveScene(frame, scenes = PROMO_SCENES) {
  const list = Array.isArray(scenes) && scenes.length ? scenes : PROMO_SCENES;
  const total = list.reduce((acc, s) => Math.max(acc, s.from + s.duration), 1);
  const f = clampVal(Number(frame) || 0, 0, total - 1);

  let idx = list.length - 1;
  for (let i = 0; i < list.length; i += 1) {
    if (f >= list[i].from && f < list[i].from + list[i].duration) {
      idx = i;
      break;
    }
  }

  const scene = list[idx];
  const localFrame = clampVal(f - scene.from, 0, Math.max(0, scene.duration - 1));
  const progress = scene.duration > 1 ? localFrame / (scene.duration - 1) : 1;
  const enter = hfInterpolate(localFrame, [0, 14], [0, 1], { easing: EASING.easeOutCubic });
  const exit = hfInterpolate(localFrame, [Math.max(1, scene.duration - 12), scene.duration - 1], [1, 0], {
    easing: EASING.easeInOutCubic,
  });

  return {
    index: idx,
    scene,
    frame: f,
    localFrame,
    progress,
    enter,
    exit: idx === list.length - 1 ? 1 : exit,
  };
}

function formatTimecode(frame, fps = HYPERFRAMES_FPS) {
  const safeFps = Math.max(1, Number(fps) || HYPERFRAMES_FPS);
  const secs = Math.max(0, (Number(frame) || 0) / safeFps);
  const mins = Math.floor(secs / 60);
  const rem = secs - mins * 60;
  return `${String(mins).padStart(2, "0")}:${rem.toFixed(1).padStart(4, "0")}`;
}

  exports.clampVal = clampVal;
  exports.hfInterpolate = hfInterpolate;
  exports.hfSpring = hfSpring;
  exports.resolveScene = resolveScene;
  exports.formatTimecode = formatTimecode;
  exports.HYPERFRAMES_FPS = HYPERFRAMES_FPS;
  exports.EASING = EASING;
  exports.PROMO_SCENES = PROMO_SCENES;
  exports.PROMO_DURATION_FRAMES = PROMO_DURATION_FRAMES;
  exports.TOUR_CHAPTERS = TOUR_CHAPTERS;
  };

  __mods["core/raf.js"] = function(__req, exports) {
// SPDX-License-Identifier: MIT
// Frame-capped rAF scheduler: one commit per interval, a guaranteed trailing frame, and zero rAF while idle.

function createFrameScheduler(fn, fps = 60, deps = {}) {
  const requestFrame = deps.requestAnimationFrame || ((cb) => requestAnimationFrame(cb));
  const cancelFrame = deps.cancelAnimationFrame || ((id) => cancelAnimationFrame(id));
  const minInterval = Number.isFinite(fps) && fps > 0 ? 1000 / fps - 1 : 0;

  let lastRun = null;
  let pending = false;
  let rafId = 0;

  function commit(ts) {
    const dt = lastRun !== null && ts >= lastRun ? ts - lastRun : 0;
    lastRun = ts;
    fn(ts, dt);
  }

  function frame(ts) {
    rafId = 0;
    const throttled = minInterval > 0 && lastRun !== null && ts >= lastRun && ts - lastRun < minInterval;
    if (!throttled) {
      pending = false;
      commit(ts);
      return;
    }
    rafId = requestFrame(frame);
  }

  function schedule() {
    if (pending) return;
    pending = true;
    rafId = requestFrame(frame);
  }

  function cancel() {
    if (rafId) cancelFrame(rafId);
    rafId = 0;
    pending = false;
    lastRun = null;
  }

  return {
    schedule,
    flush(ts) {
      if (!pending) return;
      if (rafId) cancelFrame(rafId);
      rafId = 0;
      pending = false;
      commit(ts !== undefined ? ts : lastRun !== null ? lastRun : 0);
    },
    cancel,
    isPending() {
      return pending;
    },
  };
}

  exports.createFrameScheduler = createFrameScheduler;
  };

  __mods["ui/icons.js"] = function(__req, exports) {
const ICONS = Object.freeze({
  brand: '<path d="M5 19L19 5M14 5h5v5M5 10V5h5M19 14v5h-5"/>',
  grip: '<circle cx="9" cy="6" r="1.3" fill="currentColor" stroke="none"/><circle cx="15" cy="6" r="1.3" fill="currentColor" stroke="none"/><circle cx="9" cy="12" r="1.3" fill="currentColor" stroke="none"/><circle cx="15" cy="12" r="1.3" fill="currentColor" stroke="none"/><circle cx="9" cy="18" r="1.3" fill="currentColor" stroke="none"/><circle cx="15" cy="18" r="1.3" fill="currentColor" stroke="none"/>',
  comment: '<path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8Z"/>',
  sliders: '<line x1="4" y1="7" x2="20" y2="7"/><circle cx="9" cy="7" r="2.2"/><line x1="4" y1="17" x2="20" y2="17"/><circle cx="15" cy="17" r="2.2"/>',
  draw: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  group: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><path d="M14 17.5h7M17.5 14v7"/>',
  ruler: '<path d="M21.3 8.7 15.3 2.7a1 1 0 0 0-1.4 0L2.7 13.9a1 1 0 0 0 0 1.4l6 6a1 1 0 0 0 1.4 0l11.2-11.2a1 1 0 0 0 0-1.4Z"/><path d="m7.5 9.5 2 2M10.5 6.5l2 2M13.5 12.5l2 2"/>',
  audit: '<path d="M12 3 4 7v5c0 5 3.5 8.5 8 9.8 4.5-1.3 8-4.8 8-9.8V7l-8-4Z"/><path d="m9.5 12.2 1.8 1.8 3.7-4"/>',
  ledger: '<path d="M4 6h16M4 12h10M4 18h13"/><circle cx="18.5" cy="12" r="2"/>',
  viewport: '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>',
  themeDark: '<path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8Z"/>',
  themeLight: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  themeHc: '<circle cx="12" cy="12" r="9"/><path d="M12 3v18a9 9 0 0 0 0-18Z" fill="currentColor" stroke="none"/>',
  eye: '<path d="M2 12s3.8-7 10-7 10 7 10 7-3.8 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="M17.9 17.9A10.1 10.1 0 0 1 12 19c-6.2 0-10-7-10-7a18.5 18.5 0 0 1 5.1-5.9M9.9 4.2A9.1 9.1 0 0 1 12 4c6.2 0 10 7 10 7a18.5 18.5 0 0 1-2.2 3.2"/><path d="m2 2 20 20"/>',
  minimize: '<path d="M5 12h14"/>',
  close: '<path d="M18 6 6 18M6 6l12 12"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
  mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 19v3"/>',
  undo: '<path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13"/>',
  redo: '<path d="M21 7v6h-6"/><path d="M3 17a9 9 0 0 1 9-9 9 9 0 0 1 6 2.3L21 13"/>',
  copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>',
  focus: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
  duplicate: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  edit: '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.1 2.1 0 0 1 3 3L12 15l-4 1 1-4Z"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7.1-7.1l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7.1 7.1l1.7-1.7"/>',
  unlink: '<path d="m18.8 12.2 1.7-1.7a5 5 0 0 0-7.1-7.1l-1.7 1.7M5.2 11.8l-1.7 1.7a5 5 0 0 0 7.1 7.1l1.7-1.7M2 2l20 20"/>',
  eyedropper: '<path d="m2 22 1-1h3l9-9"/><path d="M3 21v-3l9-9"/><path d="m15 6 3.4-3.4a2.1 2.1 0 1 1 3 3L18 9l.4.4a2.1 2.1 0 1 1-3 3l-3.8-3.8a2.1 2.1 0 1 1 3-3Z"/>',
  pointer: '<path d="m4 4 7 17 2.5-7.5L21 11Z"/>',
  arrow: '<path d="M5 19 19 5M10 5h9v9"/>',
  line: '<path d="M5 19 19 5"/>',
  rect: '<rect x="4" y="5" width="16" height="14" rx="2"/>',
  ellipse: '<ellipse cx="12" cy="12" rx="9" ry="6.5"/>',
  step: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M10 10l2-2"/>',
  text: '<path d="M4 7V4h16v3M9 20h6M12 4v16"/>',
  eraser: '<path d="m7 21-4.3-4.3a2 2 0 0 1 0-2.8l9.9-9.9a2 2 0 0 1 2.8 0l5.9 5.9a2 2 0 0 1 0 2.8L13 21Z"/><path d="M22 21H7"/>',
  chevronDown: '<path d="m6 9 6 6 6-6"/>',
  spark: '<path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2Z"/>',
  compare: '<rect x="3" y="4" width="18" height="16" rx="2"/><line x1="12" y1="2" x2="12" y2="22"/><path d="m9 10-2 2 2 2M15 10l2 2-2 2"/>',
  layers: '<path d="m12 2 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5"/><path d="m3 17 9 5 9-5"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-2.6-6.4L21 8"/><path d="M21 3v5h-5"/>',
  record: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4" fill="currentColor" stroke="none"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" stroke="none"/>',
  video: '<rect x="2.5" y="6" width="14" height="12" rx="2"/><path d="m16.5 10.5 5-3v9l-5-3Z"/>',
  activity: '<path d="M3 12h4l2.5-6 5 12 2.5-6H21"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  unlock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.4-2"/>',
  upload: '<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="m21 15-5-5L5 20"/>',
  more: '<circle cx="5.5" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="18.5" cy="12" r="1.6" fill="currentColor" stroke="none"/>',
});

  exports.ICONS = ICONS;
  };

  __mods["ui/dom-builder.js"] = function(__req, exports) {
const { ICONS } = __req("ui/icons.js");

const SVG_NS = "http://www.w3.org/2000/svg";

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  if (attrs && typeof attrs === "object") {
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === "class" || k === "className") {
        node.className = String(v);
      } else if (k === "text") {
        node.textContent = String(v);
      } else if (k === "style" && typeof v === "object") {
        Object.assign(node.style, v);
      } else if (k === "dataset" && typeof v === "object") {
        for (const [dk, dv] of Object.entries(v)) {
          if (dv != null) node.dataset[dk] = String(dv);
        }
      } else if (k.startsWith("on") && typeof v === "function") {
        node.addEventListener(k.slice(2).toLowerCase(), v);
      } else if (v === true) {
        node.setAttribute(k, "");
      } else {
        node.setAttribute(k, String(v));
      }
    }
  }
  const list = Array.isArray(children) ? children : [children];
  for (const child of list) {
    if (child == null || child === false) continue;
    if (typeof child === "string" || typeof child === "number") {
      node.appendChild(document.createTextNode(String(child)));
    } else {
      node.appendChild(child);
    }
  }
  return node;
}

function clear(node) {
  if (!node) return;
  while (node.firstChild) node.removeChild(node.firstChild);
}

function svgIcon(name, size = 16) {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", String(size));
  svg.setAttribute("height", String(size));
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.8");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = ICONS[name] || ICONS.spark;
  return svg;
}

function makeDraggable(card, handle, onMoved) {
  if (!card || !handle) return () => {};
  let dragging = false;
  let startX = 0;
  let startY = 0;
  let origLeft = 0;
  let origTop = 0;

  function onDown(ev) {
    if (ev.button !== 0) return;
    if (ev.target.closest("button, input, textarea, select")) return;
    dragging = true;
    const rect = card.getBoundingClientRect();
    startX = ev.clientX;
    startY = ev.clientY;
    origLeft = rect.left;
    origTop = rect.top;
    card.style.right = "auto";
    card.style.bottom = "auto";
    card.style.left = `${origLeft}px`;
    card.style.top = `${origTop}px`;
    window.addEventListener("pointermove", onMove, true);
    window.addEventListener("pointerup", onUp, true);
    ev.preventDefault();
  }

  function onMove(ev) {
    if (!dragging) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const w = card.offsetWidth || 320;
    const h = card.offsetHeight || 200;
    const nextLeft = Math.max(8, Math.min(vw - w - 8, origLeft + (ev.clientX - startX)));
    const nextTop = Math.max(8, Math.min(vh - Math.min(h, 80) - 8, origTop + (ev.clientY - startY)));
    card.style.left = `${Math.round(nextLeft)}px`;
    card.style.top = `${Math.round(nextTop)}px`;
    if (onMoved) onMoved(nextLeft, nextTop);
  }

  function onUp() {
    if (!dragging) return;
    dragging = false;
    window.removeEventListener("pointermove", onMove, true);
    window.removeEventListener("pointerup", onUp, true);
  }

  handle.addEventListener("pointerdown", onDown);
  return () => {
    handle.removeEventListener("pointerdown", onDown);
    window.removeEventListener("pointermove", onMove, true);
    window.removeEventListener("pointerup", onUp, true);
  };
}

function installScrub(labelEl, getVal, setVal, step = 1, onCommit) {
  if (!labelEl) return;
  labelEl.addEventListener("pointerdown", (ev) => {
    if (ev.button !== 0) return;
    const startX = ev.clientX;
    const startVal = Number(getVal()) || 0;
    let changed = false;
    ev.preventDefault();
    const onMove = (mEv) => {
      const mult = mEv.shiftKey ? 10 : mEv.altKey ? 0.1 : 1;
      const dx = Math.round((mEv.clientX - startX) / 2);
      const next = Math.round((startVal + dx * step * mult) * 100) / 100;
      changed = true;
      setVal(next);
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove, true);
      window.removeEventListener("pointerup", onUp, true);
      if (changed && typeof onCommit === "function") onCommit();
    };
    window.addEventListener("pointermove", onMove, true);
    window.addEventListener("pointerup", onUp, true);
  });
}

function installInputScrub(inputEl, { getVal, setVal, onCommit, step = 1, min = -Infinity, max = Infinity }) {
  if (!inputEl) return;
  const DRAG_THRESHOLD = 3;

  inputEl.addEventListener("pointerdown", (ev) => {
    if (ev.button !== 0) return;
    // If already focused for typing, let normal text selection work unless dragged from edge
    const wasFocused = document.activeElement === inputEl || (inputEl.getRootNode && inputEl.getRootNode().activeElement === inputEl);
    if (wasFocused) return;

    const startX = ev.clientX;
    const startVal = Number(getVal()) || 0;
    let scrubbing = false;
    let prevCursor = "";

    ev.preventDefault();

    const onMove = (mEv) => {
      const rawDx = mEv.clientX - startX;
      if (!scrubbing && Math.abs(rawDx) < DRAG_THRESHOLD) return;
      if (!scrubbing) {
        scrubbing = true;
        inputEl.classList.add("is-scrubbing");
        prevCursor = document.body.style.cursor;
        document.body.style.cursor = "ew-resize";
      }
      const mult = mEv.shiftKey ? 10 : mEv.altKey ? 0.1 : 1;
      const dx = Math.round(rawDx / 2);
      const rawNext = Math.round((startVal + dx * step * mult) * 100) / 100;
      const clamped = Math.max(min, Math.min(max, rawNext));
      setVal(clamped);
    };

    const onUp = () => {
      window.removeEventListener("pointermove", onMove, true);
      window.removeEventListener("pointerup", onUp, true);
      if (scrubbing) {
        inputEl.classList.remove("is-scrubbing");
        document.body.style.cursor = prevCursor;
        if (typeof onCommit === "function") onCommit();
      } else {
        inputEl.focus();
        if (typeof inputEl.select === "function") inputEl.select();
      }
    };

    window.addEventListener("pointermove", onMove, true);
    window.addEventListener("pointerup", onUp, true);
  });

  inputEl.addEventListener("keydown", (ev) => {
    if (ev.key !== "ArrowUp" && ev.key !== "ArrowDown") return;
    ev.preventDefault();
    const dir = ev.key === "ArrowUp" ? 1 : -1;
    const mult = ev.shiftKey ? 10 : ev.altKey ? 0.1 : 1;
    const cur = Number(getVal()) || 0;
    const rawNext = Math.round((cur + dir * step * mult) * 100) / 100;
    const clamped = Math.max(min, Math.min(max, rawNext));
    setVal(clamped);
    if (typeof onCommit === "function") onCommit();
  });
}

async function copyText(text) {
  const str = String(text || "");
  if (!str) return false;
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      await navigator.clipboard.writeText(str);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = str;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
    return true;
  } catch {
    return false;
  }
}

  exports.el = el;
  exports.clear = clear;
  exports.svgIcon = svgIcon;
  exports.makeDraggable = makeDraggable;
  exports.installScrub = installScrub;
  exports.installInputScrub = installInputScrub;
  exports.copyText = copyText;
  };

  __mods["ui/tour-toasts.js"] = function(__req, exports) {
const { el, clear, svgIcon } = __req("ui/dom-builder.js");
const { HYPERFRAMES_FPS, EASING, TOUR_CHAPTERS, hfInterpolate, hfSpring, formatTimecode } = __req("core/hyperframes.js");
const { createFrameScheduler } = __req("core/raf.js");

function createToastManager(root) {
  const stack = el("div", { class: "rl-toast-stack", role: "status", "aria-live": "polite" });
  root.appendChild(stack);
  let seq = 1;
  const active = new Map();

  function dismiss(id) {
    const entry = active.get(id);
    if (!entry) return;
    clearTimeout(entry.timer);
    entry.node.remove();
    active.delete(id);
  }

  function show(message, opts = {}) {
    const id = seq++;
    const duration = Number.isFinite(opts.duration) ? opts.duration : opts.action ? 5200 : 2800;
    const node = el("div", { class: "rl-toast" }, [
      el("span", { text: message }),
      opts.action
        ? el("button", {
            class: "rl-toast-action",
            type: "button",
            text: opts.actionLabel || "Undo",
            onClick: () => {
              dismiss(id);
              opts.action();
            },
          })
        : null,
    ]);
    stack.appendChild(node);
    const timer = setTimeout(() => dismiss(id), duration);
    active.set(id, { node, timer });
    while (active.size > 3) {
      const oldest = active.keys().next().value;
      dismiss(oldest);
    }
    return id;
  }

  return {
    show,
    dismiss,
    destroy() {
      for (const id of Array.from(active.keys())) dismiss(id);
      stack.remove();
    },
  };
}

function buildPinStage(t) {
  const card = el("div", { class: "rl-hf-mock-card" }, [
    el("div", { class: "rl-hf-mock-head" }, [
      el("div", {}, [
        el("div", { class: "rl-hf-mock-title", text: "Atelier Studio Team" }),
        el("div", { class: "rl-hf-mock-sub", text: t("tourMockSub", "Unlimited browser redlines & diffs") }),
      ]),
      el("div", { class: "rl-hf-mock-price", text: "$28/mo" }),
    ]),
    el("div", { class: "rl-hf-mock-lines" }, [
      el("div", { class: "rl-hf-skel", style: { width: "86%" } }),
      el("div", { class: "rl-hf-skel", style: { width: "64%" } }),
    ]),
    el("div", { class: "rl-hf-mock-cta-wrap" }, [
      el("div", { class: "rl-hf-mock-btn", text: t("tourMockCta", "Upgrade Workspace") }),
      el("div", { class: "rl-hf-reticle" }, [
        el("span", { class: "rl-hf-reticle-tag", text: "#hero-cta-btn · 154×34" }),
      ]),
      el("div", { class: "rl-hf-pin-dot", text: "1" }),
    ]),
  ]);

  const typedText = el("span", { class: "rl-hf-typed" });
  const sentBadge = el("span", { class: "rl-hf-sent-badge", text: t("tourSentBadge", "Sent to Agent") });
  const popover = el("div", { class: "rl-hf-popover" }, [
    el("div", { class: "rl-hf-pop-top" }, [
      el("span", { class: "rl-hf-pop-kicker", text: "PIN #01 · BUTTON" }),
      sentBadge,
    ]),
    el("div", { class: "rl-hf-pop-input" }, [typedText, el("span", { class: "rl-hf-caret" })]),
    el("div", { class: "rl-hf-pop-meta" }, [
      el("span", { text: t("tourDomMeta", "DOM + 2x Screenshot") }),
      el("span", { class: "rl-hf-pop-send", text: `${t("sendBtn", "Send")} ↵` }),
    ]),
  ]);

  const cursor = el("div", { class: "rl-hf-cursor", "aria-hidden": "true" }, [svgIcon("pointer", 18)]);
  const wrap = el("div", { class: "rl-hf-scene rl-hf-scene-pin" }, [card, popover, cursor]);
  const note = t("tourSampleNote", "Raise button contrast & radius to 12px");

  return {
    node: wrap,
    update(f) {
      const cx = hfInterpolate(f, [0, 32, 72, 118], [26, 128, 128, 354], { easing: EASING.easeInOutCubic });
      const cy = hfInterpolate(f, [0, 32, 72, 118], [32, 166, 166, 164], { easing: EASING.easeInOutCubic });
      cursor.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0)`;

      const reticleOp = hfInterpolate(f, [24, 34], [0, 1], { easing: EASING.easeOutCubic });
      const reticle = card.querySelector(".rl-hf-reticle");
      reticle.style.opacity = reticleOp.toFixed(3);

      const pinScale = hfSpring({ frame: f, fps: HYPERFRAMES_FPS, delay: 36, config: { damping: 12, stiffness: 220 } });
      const pin = card.querySelector(".rl-hf-pin-dot");
      pin.style.opacity = Math.min(1, pinScale * 1.4).toFixed(3);
      pin.style.transform = `scale(${Math.max(0.01, pinScale).toFixed(3)})`;

      const popSpring = hfSpring({ frame: f, fps: HYPERFRAMES_FPS, delay: 44, config: { damping: 16, stiffness: 185 } });
      popover.style.opacity = Math.min(1, popSpring).toFixed(3);
      popover.style.transform = `translate3d(0, ${((1 - popSpring) * 14).toFixed(1)}px, 0) scale(${(0.95 + popSpring * 0.05).toFixed(3)})`;

      const chars = Math.floor(hfInterpolate(f, [52, 108], [0, note.length]));
      typedText.textContent = note.slice(0, chars);

      const sentOp = hfSpring({ frame: f, fps: HYPERFRAMES_FPS, delay: 118, config: { damping: 14, stiffness: 200 } });
      sentBadge.style.opacity = Math.min(1, sentOp).toFixed(3);
      sentBadge.style.transform = `scale(${(0.86 + sentOp * 0.14).toFixed(3)})`;
    },
  };
}

function buildStyleStage(t) {
  const previewBtn = el("div", { class: "rl-hf-live-btn", text: t("tourMockCta", "Upgrade Workspace") });
  const diffLine1 = el("div", { class: "rl-hf-diff-row" });
  const diffLine2 = el("div", { class: "rl-hf-diff-row" });
  const leftPane = el("div", { class: "rl-hf-style-left" }, [
    el("div", { class: "rl-hf-mini-label", text: t("tourLiveElement", "LIVE ELEMENT") }),
    el("div", { class: "rl-hf-live-box" }, [previewBtn]),
    el("div", { class: "rl-hf-diff-card" }, [
      el("div", { class: "rl-hf-diff-head", text: t("tourCssBeforeAfter", "CSS BEFORE → AFTER") }),
      diffLine1,
      diffLine2,
    ]),
  ]);

  const padTop = el("span", { class: "rl-hf-bm-val", text: "10" });
  const padRight = el("span", { class: "rl-hf-bm-val is-scrub", text: "18" });
  const padBottom = el("span", { class: "rl-hf-bm-val", text: "10" });
  const padLeft = el("span", { class: "rl-hf-bm-val is-scrub", text: "18" });
  const padCore = el("span", { class: "rl-hf-bm-core", text: "164×38" });
  const scrubBadge = el("div", { class: "rl-hf-scrub-pill", text: `↔ ${t("tourDragScrub", "Drag to scrub")}` });

  const rightPane = el("div", { class: "rl-hf-style-right" }, [
    el("div", { class: "rl-hf-wb-head" }, [
      el("span", { text: t("tourBoxModelStudio", "BOX-MODEL STUDIO") }),
      scrubBadge,
    ]),
    el("div", { class: "rl-hf-bm-margin" }, [
      el("span", { class: "rl-hf-bm-cap is-amber", text: `${t("marginQ", "MARGIN").toUpperCase()} (PX)` }),
      el("div", { class: "rl-hf-bm-pad" }, [
        el("span", { class: "rl-hf-bm-cap is-emerald", text: `${t("paddingQ", "PADDING").toUpperCase()} (PX)` }),
        el("div", { class: "rl-hf-bm-grid" }, [
          el("span"), padTop, el("span"),
          padLeft, padCore, padRight,
          el("span"), padBottom, el("span"),
        ]),
      ]),
    ]),
  ]);

  const wrap = el("div", { class: "rl-hf-scene rl-hf-scene-style" }, [leftPane, rightPane]);

  return {
    node: wrap,
    update(f) {
      const pxX = Math.round(hfInterpolate(f, [18, 86, 126], [14, 30, 26], { easing: EASING.easeInOutCubic }));
      const pxY = Math.round(hfInterpolate(f, [18, 86, 126], [9, 14, 12], { easing: EASING.easeInOutCubic }));
      const rad = Math.round(hfInterpolate(f, [40, 110], [8, 16], { easing: EASING.easeOutCubic }));

      previewBtn.style.padding = `${pxY}px ${pxX}px`;
      previewBtn.style.borderRadius = `${rad}px`;

      padTop.textContent = String(pxY);
      padBottom.textContent = String(pxY);
      padLeft.textContent = String(pxX);
      padRight.textContent = String(pxX);
      padCore.textContent = `${136 + pxX * 2}×${20 + pxY * 2}`;

      const scrubbing = f >= 18 && f <= 94;
      padRight.classList.toggle("is-active", scrubbing);
      padLeft.classList.toggle("is-active", scrubbing);
      scrubBadge.style.opacity = scrubbing ? "1" : "0.55";

      diffLine1.textContent = `padding: 9px 14px → ${pxY}px ${pxX}px`;
      diffLine2.textContent = `border-radius: 8px → ${rad}px`;
    },
  };
}

function buildAuditDrawStage(t) {
  const sampleText = el("div", { class: "rl-hf-a11y-sample", text: t("tourSampleBilling", "Quarterly billing summary") });
  const ratioPill = el("span", { class: "rl-hf-ratio-pill is-fail", text: "2.1:1 FAIL" });
  const fixBtn = el("span", { class: "rl-hf-fix-btn", text: t("fixAndPin", "Fix & Pin") });
  const leftPane = el("div", { class: "rl-hf-audit-pane" }, [
    el("div", { class: "rl-hf-wb-head" }, [
      el("span", { text: t("tourLiveAudit", "LIVE A11Y AUDIT") }),
      ratioPill,
    ]),
    el("div", { class: "rl-hf-a11y-card" }, [
      sampleText,
      el("div", { class: "rl-hf-a11y-row" }, [
        el("span", { class: "rl-hf-a11y-meta", text: "WCAG AA · #b8bcc4" }),
        fixBtn,
      ]),
    ]),
  ]);

  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 240 165");
  svg.setAttribute("class", "rl-hf-draw-svg");

  const guide = document.createElementNS(ns, "path");
  guide.setAttribute("class", "rl-hf-draw-guide");
  const curve = document.createElementNS(ns, "path");
  curve.setAttribute("class", "rl-hf-draw-curve");
  const head = document.createElementNS(ns, "polygon");
  head.setAttribute("class", "rl-hf-draw-head");
  const hStart = document.createElementNS(ns, "circle");
  const hMid = document.createElementNS(ns, "circle");
  const hEnd = document.createElementNS(ns, "circle");
  [hStart, hMid, hEnd].forEach((c) => {
    c.setAttribute("r", "4.5");
    c.setAttribute("class", "rl-hf-handle");
  });
  hMid.classList.add("is-mid");

  svg.append(guide, curve, head, hStart, hMid, hEnd);

  const canvasText = el("div", { class: "rl-hf-canvas-text" });
  const rightPane = el("div", { class: "rl-hf-draw-pane" }, [
    el("div", { class: "rl-hf-wb-head" }, [
      el("span", { text: t("tourVectorText", "3-POINT VECTOR & TEXT") }),
      el("span", { class: "rl-hf-mini-tag", text: t("drawTool", "Draw") }),
    ]),
    el("div", { class: "rl-hf-draw-stage" }, [svg, canvasText]),
  ]);

  const wrap = el("div", { class: "rl-hf-scene rl-hf-scene-audit" }, [leftPane, rightPane]);
  const labelStr = t("tourSampleCanvasLabel", "Raise contrast AA+");

  return {
    node: wrap,
    update(f) {
      const fixed = f >= 62;
      const fixT = hfInterpolate(f, [58, 74], [0, 1], { easing: EASING.easeOutCubic });
      const lum = Math.round(hfInterpolate(fixT, [0, 1], [184, 24]));
      sampleText.style.color = `rgb(${lum}, ${lum + 2}, ${lum + 6})`;
      ratioPill.textContent = fixed ? "12.4:1 AAA" : "2.1:1 FAIL";
      ratioPill.classList.toggle("is-pass", fixed);
      ratioPill.classList.toggle("is-fail", !fixed);
      fixBtn.textContent = fixed ? t("tourAppliedBadge", "Applied ✓") : t("fixAndPin", "Fix & Pin");
      fixBtn.classList.toggle("is-done", fixed);

      // Animate 3-point curved arrow bend + live canvas text typing
      const drawP = hfInterpolate(f, [12, 54], [0, 1], { easing: EASING.easeOutCubic });
      const bendY = hfInterpolate(f, [54, 108], [88, 34], { easing: EASING.easeInOutCubic });
      const x1 = 36;
      const y1 = 124;
      const x2 = 36 + (196 - 36) * drawP;
      const y2 = 124 + (62 - 124) * drawP;
      const cx = 114;
      const cy = bendY;

      curve.setAttribute("d", `M ${x1} ${y1} Q ${cx} ${cy} ${x2.toFixed(1)} ${y2.toFixed(1)}`);
      guide.setAttribute("d", `M ${x1} ${y1} L ${cx} ${cy} L ${x2.toFixed(1)} ${y2.toFixed(1)}`);
      guide.style.opacity = f >= 46 ? "0.45" : "0";

      const angle = Math.atan2(y2 - cy, x2 - cx);
      const sz = 10 * Math.min(1, drawP * 2);
      const p1x = x2 - sz * Math.cos(angle - 0.5);
      const p1y = y2 - sz * Math.sin(angle - 0.5);
      const p2x = x2 - sz * Math.cos(angle + 0.5);
      const p2y = y2 - sz * Math.sin(angle + 0.5);
      head.setAttribute("points", `${x2.toFixed(1)},${y2.toFixed(1)} ${p1x.toFixed(1)},${p1y.toFixed(1)} ${p2x.toFixed(1)},${p2y.toFixed(1)}`);

      hStart.setAttribute("cx", String(x1));
      hStart.setAttribute("cy", String(y1));
      hMid.setAttribute("cx", String(cx));
      hMid.setAttribute("cy", String(cy.toFixed(1)));
      hEnd.setAttribute("cx", x2.toFixed(1));
      hEnd.setAttribute("cy", y2.toFixed(1));
      const hOp = hfInterpolate(f, [44, 56], [0, 1]);
      hStart.style.opacity = hOp.toFixed(2);
      hMid.style.opacity = hOp.toFixed(2);
      hEnd.style.opacity = hOp.toFixed(2);

      const tChars = Math.floor(hfInterpolate(f, [92, 142], [0, labelStr.length]));
      canvasText.style.opacity = f >= 88 ? "1" : "0";
      canvasText.textContent = labelStr.slice(0, tChars) + (f >= 88 && f < 145 ? "|" : "");
    },
  };
}

function buildHandoffStage(t) {
  const ghost = el("div", { class: "rl-hf-dock-ghost" }, [
    el("span", { class: "rl-hf-ghost-label", text: t("mainToolbarDockTopRight", "Top right").toUpperCase() }),
  ]);
  const dock = el("div", { class: "rl-hf-mini-dock" }, [
    el("span", { class: "rl-hf-dock-brand" }),
    el("span", { class: "rl-hf-dock-pill is-on" }),
    el("span", { class: "rl-hf-dock-pill" }),
    el("span", { class: "rl-hf-dock-pill" }),
    el("span", { class: "rl-hf-dock-pill" }),
  ]);
  const tether = el("div", { class: "rl-hf-tether" });

  const leftPane = el("div", { class: "rl-hf-dock-stage" }, [
    el("div", { class: "rl-hf-mini-label", text: t("tourMagneticSnap", "MAGNETIC ISLAND SNAP") }),
    ghost,
    tether,
    dock,
  ]);

  const jsonLines = [
    '{ "tool": "dsh-redline",',
    '  "selector": "#hero-cta-btn",',
    '  "cssDiff": { "padding": "12px 26px" },',
    '  "a11yFix": "AA 12.4:1 applied",',
    '  "screenshot": "1440x900@2x" }',
  ];
  const payloadBox = el("pre", { class: "rl-hf-json-body" });
  const rightPane = el("div", { class: "rl-hf-json-pane" }, [
    el("div", { class: "rl-hf-wb-head" }, [
      el("span", { text: t("tourAgentHandoff", "AGENT HANDOFF") }),
      el("span", { class: "rl-hf-ratio-pill is-pass", text: t("tourSyncedBadge", "SYNCED") }),
    ]),
    payloadBox,
  ]);

  const wrap = el("div", { class: "rl-hf-scene rl-hf-scene-handoff" }, [leftPane, rightPane]);

  return {
    node: wrap,
    update(f) {
      // Dock starts bottom-center (x:66, y:148), drags toward top-right (x:112, y:36), then springs into slot
      const dragging = f >= 18 && f < 78;
      const settled = f >= 78;
      const dragT = hfInterpolate(f, [18, 74], [0, 1], { easing: EASING.easeInOutCubic });
      const snapS = hfSpring({ frame: f, fps: HYPERFRAMES_FPS, delay: 76, config: { damping: 14, stiffness: 210 } });

      let dx = 52;
      let dy = 148;
      if (dragging) {
        dx = hfInterpolate(dragT, [0, 1], [52, 92]);
        dy = hfInterpolate(dragT, [0, 1], [148, 56]);
      } else if (settled) {
        dx = 92 + (108 - 92) * snapS;
        dy = 56 + (34 - 56) * snapS;
      }
      const scale = dragging ? 1.05 : 1;
      dock.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(${scale})`;
      dock.classList.toggle("is-dragging", dragging);

      const ghostOp = dragging ? hfInterpolate(f, [24, 34], [0, 1]) : hfInterpolate(f, [76, 86], [1, 0]);
      ghost.style.opacity = Math.max(0, ghostOp).toFixed(3);
      tether.style.opacity = (ghostOp * 0.8).toFixed(3);

      const visibleLines = Math.max(1, Math.min(jsonLines.length, Math.floor(hfInterpolate(f, [20, 108], [1, jsonLines.length + 0.6]))));
      payloadBox.textContent = jsonLines.slice(0, visibleLines).join("\n");
    },
  };
}

function createTour(root, { t, actions, onFinish }) {
  function getChapters() {
    return [
      {
        ...TOUR_CHAPTERS[0],
        tab: t("tourTab1", "01 Pin"),
        kicker: t("tourKicker1", "01 / POINT & ANNOTATE"),
        title: t("tourStep1Title", "Point at any element, drop a numbered redline pin"),
        desc: t(
          "tourStep1Desc",
          "Press C to lock onto live DOM nodes, dictate or type feedback, and stream selector + 2× screenshot context straight to your coding agent."
        ),
        tryLabel: t("tourTryPin", "Try Pin Mode (C)"),
        runTry: () => actions?.toggleMode?.("comment"),
        buildStage: () => buildPinStage(t),
      },
      {
        ...TOUR_CHAPTERS[1],
        tab: t("tourTab2", "02 Style"),
        kicker: t("tourKicker2", "02 / BOX-MODEL STUDIO"),
        title: t("tourStep2Title", "Drag-to-scrub spacing & edit live CSS diffs"),
        desc: t(
          "tourStep2Desc",
          "Press V to open the Style Workbench—drag directly on Margin/Padding fields to scrub pixels in real time and emit exact before/after CSS diffs."
        ),
        tryLabel: t("tourTryStyle", "Try Style Workbench (V)"),
        runTry: () => actions?.toggleMode?.("adjust"),
        buildStage: () => buildStyleStage(t),
      },
      {
        ...TOUR_CHAPTERS[2],
        tab: t("tourTab3", "03 Audit & Draw"),
        kicker: t("tourKicker3", "03 / LIVE A11Y & 3-POINT VECTOR"),
        title: t("tourStep3Title", "Apply live A11y fixes & sketch directly on canvas"),
        desc: t(
          "tourStep3Desc",
          "Click Fix & Pin in the Audit Drawer (A) to preview contrast fixes live on the page, or press D for 3-point curved arrows and direct canvas text."
        ),
        tryLabel: t("tourTryAudit", "Run A11y Audit (A)"),
        runTry: () => actions?.toggleMode?.("audit"),
        buildStage: () => buildAuditDrawStage(t),
      },
      {
        ...TOUR_CHAPTERS[3],
        tab: t("tourTab4", "04 Dock & Agent"),
        kicker: t("tourKicker4", "04 / MAGNETIC ISLAND & HANDOFF"),
        title: t("tourStep4Title", "Snap the drafting island anywhere, ship clean JSON"),
        desc: t(
          "tourStep4Desc",
          "Drag the floating dock with frosted landing previews to any screen edge, and manage every pin, fix, and vector sketch in the Pin Ledger (L)."
        ),
        tryLabel: t("tourTryLedger", "Open Pin Ledger (L)"),
        runTry: () => actions?.toggleLedger?.(),
        buildStage: () => buildHandoffStage(t),
      },
    ];
  }

  let backdrop = null;
  let chapterIdx = 0;
  let localFrame = 0;
  let playing = true;
  let stageCtrl = null;
  let progressFill = null;
  let timecodeEl = null;
  let playBtn = null;

  const prefersReducedMotion = () =>
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function stopLoop() {
    loop.cancel();
  }

  function syncFrameUI() {
    const ch = getChapters()[chapterIdx];
    const dur = Math.max(1, ch.duration);
    if (stageCtrl) stageCtrl.update(localFrame);
    if (progressFill) {
      progressFill.style.width = `${Math.min(100, (localFrame / (dur - 1)) * 100).toFixed(2)}%`;
    }
    if (timecodeEl) {
      timecodeEl.textContent = `${formatTimecode(localFrame, HYPERFRAMES_FPS)} / ${formatTimecode(dur, HYPERFRAMES_FPS)}`;
    }
  }

  function tick(_ts, dt) {
    if (!backdrop || !playing || document.hidden) return;
    const chapters = getChapters();
    const ch = chapters[chapterIdx];
    localFrame += (Math.min(100, dt) / 1000) * HYPERFRAMES_FPS;
    if (localFrame >= ch.duration) {
      if (chapterIdx < chapters.length - 1) {
        chapterIdx += 1;
        localFrame = 0;
        render();
        return;
      }
      localFrame = 0;
    }
    syncFrameUI();
    loop.schedule();
  }

  const loop = createFrameScheduler(tick, HYPERFRAMES_FPS);

  function startLoop() {
    stopLoop();
    if (!playing || !backdrop || document.hidden) return;
    loop.schedule();
  }

  function onTourVisibilityChange() {
    if (document.hidden) stopLoop();
    else if (playing && backdrop) startLoop();
  }

  function setPlaying(next) {
    playing = Boolean(next);
    if (playBtn) {
      playBtn.textContent = playing ? t("pause", "Pause") : t("play", "Play");
      playBtn.setAttribute("aria-pressed", playing ? "true" : "false");
    }
    if (playing) startLoop();
    else stopLoop();
  }

  function selectChapter(idx, opts = {}) {
    const chapters = getChapters();
    chapterIdx = Math.max(0, Math.min(chapters.length - 1, idx));
    const ch = chapters[chapterIdx];
    localFrame = Number.isFinite(opts.frame)
      ? Math.max(0, Math.min(ch.duration - 1, opts.frame))
      : prefersReducedMotion()
        ? Math.floor(ch.duration * 0.7)
        : 0;
    render();
  }

  function onTourKeyDown(ev) {
    if (!backdrop) return;
    const len = getChapters().length;
    if (ev.key === "ArrowRight") {
      ev.preventDefault();
      selectChapter((chapterIdx + 1) % len);
    } else if (ev.key === "ArrowLeft") {
      ev.preventDefault();
      selectChapter((chapterIdx - 1 + len) % len);
    } else if (ev.key === " " && ev.target?.tagName !== "BUTTON") {
      ev.preventDefault();
      setPlaying(!playing);
    }
  }

  function render(animateEnter = false) {
    if (!backdrop) return;
    stopLoop();
    clear(backdrop);

    const chapters = getChapters();
    const ch = chapters[chapterIdx];
    const isLast = chapterIdx === chapters.length - 1;
    stageCtrl = ch.buildStage();

    timecodeEl = el("span", { class: "rl-tour-timecode" });
    progressFill = el("div", { class: "rl-tour-scrub-fill" });

    const scrubber = el(
      "div",
      {
        class: "rl-tour-scrub-track",
        role: "slider",
        "aria-label": t("tourTimeline", "Preview timeline"),
        "aria-valuemin": "0",
        "aria-valuemax": String(ch.duration),
        tabindex: "0",
        onClick: (ev) => {
          const rect = scrubber.getBoundingClientRect();
          const ratio = Math.max(0, Math.min(1, (ev.clientX - rect.left) / Math.max(1, rect.width)));
          localFrame = Math.round(ratio * (ch.duration - 1));
          syncFrameUI();
        },
      },
      [progressFill]
    );

    playBtn = el("button", {
      class: "rl-tour-play-btn",
      type: "button",
      "aria-pressed": playing ? "true" : "false",
      text: playing ? t("pause", "Pause") : t("play", "Play"),
      onClick: () => setPlaying(!playing),
    });

    const tabs = el(
      "div",
      { class: "rl-tour-tabs", role: "tablist" },
      chapters.map((item, i) =>
        el("button", {
          class: `rl-tour-tab${i === chapterIdx ? " is-active" : ""}`,
          type: "button",
          role: "tab",
          "aria-selected": i === chapterIdx ? "true" : "false",
          text: item.tab,
          onClick: () => selectChapter(i),
        })
      )
    );

    const card = el(
      "div",
      {
        class: `rl-tour-card${animateEnter ? " is-entering" : ""}`,
        role: "dialog",
        "aria-modal": "true",
        "aria-label": t("tourDialogLabel", "Redline Atelier Product Tour"),
        onClick: (ev) => ev.stopPropagation(),
      },
      [
        el("div", { class: "rl-tour-topbar" }, [
          el("div", { class: "rl-tour-brand-row" }, [
            el("span", { class: "rl-tour-emblem" }, [svgIcon("brand", 12)]),
            el("span", { class: "rl-tour-kicker", text: ch.kicker }),
          ]),
          el("div", { class: "rl-tour-top-right" }, [
            timecodeEl,
            el(
              "button",
              {
                class: "rl-icon-btn",
                type: "button",
                title: t("close", "Close"),
                onClick: close,
              },
              [svgIcon("close", 15)]
            ),
          ]),
        ]),

        el("div", { class: "rl-tour-stage-shell" }, [
          stageCtrl.node,
          el("div", { class: "rl-tour-transport" }, [playBtn, scrubber]),
        ]),

        tabs,

        el("div", { class: "rl-tour-copy" }, [
          el("div", { class: "rl-tour-title", text: ch.title }),
          el("div", { class: "rl-tour-desc", text: ch.desc }),
        ]),

        el("div", { class: "rl-tour-footer" }, [
          el("div", { class: "rl-tour-footer-left" }, [
            el("button", {
              class: "rl-btn is-ghost is-sm",
              type: "button",
              text: t("skip", "Skip"),
              onClick: close,
            }),
            actions
              ? el("button", {
                  class: "rl-btn is-sm rl-tour-try-btn",
                  type: "button",
                  text: ch.tryLabel,
                  onClick: () => {
                    close();
                    ch.runTry();
                  },
                })
              : null,
          ]),
          el("div", { class: "rl-tour-footer-right" }, [
            chapterIdx > 0
              ? el("button", {
                  class: "rl-btn is-sm",
                  type: "button",
                  text: t("back", "Back"),
                  onClick: () => selectChapter(chapterIdx - 1),
                })
              : null,
            el("button", {
              class: "rl-btn is-primary is-sm",
              type: "button",
              text: isLast ? t("tourStart", "Start redlining") : t("next", "Next"),
              onClick: () => {
                if (isLast) close();
                else selectChapter(chapterIdx + 1);
              },
            }),
          ]),
        ]),
      ]
    );

    backdrop.appendChild(card);
    syncFrameUI();
    if (playing) startLoop();
  }

  function open(startIdx = 0) {
    if (backdrop) {
      selectChapter(startIdx);
      return;
    }
    const chapters = getChapters();
    chapterIdx = Math.max(0, Math.min(chapters.length - 1, startIdx));
    playing = !prefersReducedMotion();
    localFrame = playing ? 0 : Math.floor(chapters[chapterIdx].duration * 0.7);
    backdrop = el("div", {
      class: "rl-tour-backdrop",
      onClick: close,
    });
    root.appendChild(backdrop);
    window.addEventListener("keydown", onTourKeyDown, true);
    document.addEventListener("visibilitychange", onTourVisibilityChange);
    render(true);
  }

  function close() {
    if (!backdrop) return;
    stopLoop();
    window.removeEventListener("keydown", onTourKeyDown, true);
    document.removeEventListener("visibilitychange", onTourVisibilityChange);
    backdrop.remove();
    backdrop = null;
    stageCtrl = null;
    if (onFinish) onFinish();
  }

  function seek(idx, frame) {
    if (!backdrop) open(idx);
    setPlaying(false);
    selectChapter(idx, { frame });
  }

  return {
    open,
    close,
    seek,
    refresh: () => {
      if (backdrop) render(false);
    },
    setChapter: selectChapter,
    isOpen: () => Boolean(backdrop),
  };
}

  exports.createToastManager = createToastManager;
  exports.createTour = createTour;
  };

  __mods["ui/reticle.js"] = function(__req, exports) {
const { el, clear } = __req("ui/dom-builder.js");
const { quickLabel } = __req("core/dom.js");
const { inspectElementSource } = __req("core/component-source.js");
const { roundPx, boxModelOf, marginBandsFor, paddingBandsFor, gapBandsFor, measureBetween } = __req("core/geometry.js");

function createReticle(root) {
  const layer = el("div", { class: "rl-reticle-layer" });
  const bandsBox = el("div");
  const guidesBox = el("div");
  const groupBox = el("div");
  const reticle = el("div", { class: "rl-reticle", style: { display: "none" } }, [
    el("span", { class: "rl-bracket nw" }),
    el("span", { class: "rl-bracket ne" }),
    el("span", { class: "rl-bracket sw" }),
    el("span", { class: "rl-bracket se" }),
  ]);
  const loupe = el("div", { class: "rl-loupe", style: { display: "none" } });

  layer.appendChild(bandsBox);
  layer.appendChild(groupBox);
  layer.appendChild(reticle);
  layer.appendChild(guidesBox);
  layer.appendChild(loupe);
  root.appendChild(layer);

  function hide() {
    reticle.style.display = "none";
    loupe.style.display = "none";
    clear(bandsBox);
    clear(guidesBox);
  }

  function renderBand(band, cls) {
    if (band.width < 1 || band.height < 1) return;
    const showVal = band.value >= 4 && ((band.width >= 18 && band.height >= 12) || (band.height >= 18 && band.width >= 12));
    bandsBox.appendChild(
      el("div", {
        class: `rl-band ${cls}`,
        text: showVal ? String(band.value) : "",
        style: {
          left: `${Math.round(band.left)}px`,
          top: `${Math.round(band.top)}px`,
          width: `${Math.round(band.width)}px`,
          height: `${Math.round(band.height)}px`,
        },
      })
    );
  }

  function showHover(target, opts = {}) {
    if (!target || typeof target.getBoundingClientRect !== "function") {
      hide();
      return;
    }
    const r = target.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) {
      hide();
      return;
    }

    reticle.style.display = "block";
    reticle.classList.toggle("is-group", opts.mode === "group");
    reticle.style.left = `${Math.round(r.left)}px`;
    reticle.style.top = `${Math.round(r.top)}px`;
    reticle.style.width = `${Math.round(r.width)}px`;
    reticle.style.height = `${Math.round(r.height)}px`;

    // Dual-row optical Loupe HUD
    clear(loupe);
    const label = quickLabel(target);
    const source = inspectElementSource(target);
    const comp = source?.component || "";
    const shortLoc = source?.shortLocation || "";
    const cs = window.getComputedStyle(target);
    const fontSize = cs ? cs.fontSize : "";
    const dims = `${roundPx(r.width)} × ${roundPx(r.height)} px`;

    const row1 = el("div", { class: "rl-loupe-row1" }, [
      el("span", { text: label }),
      comp ? el("span", { class: "rl-loupe-comp", text: `· <${comp}>` }) : null,
    ]);
    const row2 = el("div", { class: "rl-loupe-row2" }, [
      shortLoc ? el("span", { class: "rl-loupe-src", text: shortLoc }) : null,
      source?.rsc ? el("span", { class: "rl-loupe-rsc", text: "RSC" }) : null,
      el("span", { text: dims }),
      fontSize ? el("span", { text: `· ${fontSize}` }) : null,
    ]);
    loupe.appendChild(row1);
    loupe.appendChild(row2);
    loupe.style.display = "flex";

    const loupeH = 46;
    const row1Chars = label.length + (comp ? comp.length + 5 : 0);
    const row2Chars = dims.length + (fontSize ? fontSize.length + 3 : 0) + (shortLoc ? shortLoc.length + 4 : 0) + (source?.rsc ? 5 : 0);
    const loupeW = Math.min(390, Math.max(160, Math.max(row1Chars, row2Chars) * 6.9 + 28));
    let lx = r.left;
    let ly = r.top - loupeH - 8;
    if (ly < 8) ly = r.bottom + 8;
    if (ly + loupeH > window.innerHeight - 8) ly = Math.max(8, r.top + 8);
    if (lx + loupeW > window.innerWidth - 8) lx = Math.max(8, window.innerWidth - loupeW - 8);
    if (lx < 8) lx = 8;
    loupe.style.left = `${Math.round(lx)}px`;
    loupe.style.top = `${Math.round(ly)}px`;

    // Box-Model overlay bands when rulerOn or adjust mode
    clear(bandsBox);
    if (opts.rulerOn || opts.mode === "adjust") {
      const bm = boxModelOf(target);
      if (bm) {
        for (const b of marginBandsFor(r, bm)) renderBand(b, "rl-band-margin");
        for (const b of paddingBandsFor(r, bm)) renderBand(b, "rl-band-padding");
        for (const b of gapBandsFor(target, bm)) renderBand(b, "rl-band-gap");
      }
    }

    // Alt-hold Figma-style spacing guides against reference element
    clear(guidesBox);
    if (opts.measureRef && opts.measureRef !== target && typeof opts.measureRef.getBoundingClientRect === "function") {
      const refRect = opts.measureRef.getBoundingClientRect();
      const segs = measureBetween(r, refRect);
      for (const seg of segs) {
        if (seg.axis === "h") {
          const w = Math.max(1, seg.end - seg.start);
          guidesBox.appendChild(
            el("div", {
              class: "rl-guide",
              style: { left: `${Math.round(seg.start)}px`, top: `${Math.round(seg.y)}px`, width: `${Math.round(w)}px`, height: "1.5px" },
            })
          );
          guidesBox.appendChild(
            el("div", {
              class: "rl-guide-label",
              text: `${seg.distance}px`,
              style: { left: `${Math.round((seg.start + seg.end) / 2)}px`, top: `${Math.round(seg.y)}px` },
            })
          );
        } else {
          const h = Math.max(1, seg.end - seg.start);
          guidesBox.appendChild(
            el("div", {
              class: "rl-guide",
              style: { left: `${Math.round(seg.x)}px`, top: `${Math.round(seg.start)}px`, width: "1.5px", height: `${Math.round(h)}px` },
            })
          );
          guidesBox.appendChild(
            el("div", {
              class: "rl-guide-label",
              text: `${seg.distance}px`,
              style: { left: `${Math.round(seg.x)}px`, top: `${Math.round((seg.start + seg.end) / 2)}px` },
            })
          );
        }
      }
    }
  }

  function renderGroupSelection(elements = []) {
    clear(groupBox);
    elements.forEach((node, i) => {
      if (!node || typeof node.getBoundingClientRect !== "function") return;
      const r = node.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) return;
      groupBox.appendChild(
        el("div", {
          class: "rl-group-outline",
          style: {
            left: `${Math.round(r.left)}px`,
            top: `${Math.round(r.top)}px`,
            width: `${Math.round(r.width)}px`,
            height: `${Math.round(r.height)}px`,
          },
        }, [el("span", { class: "rl-group-index", text: String(i + 1) })])
      );
    });
  }

  function pulseElement(target, variant = "") {
    if (!target || typeof target.getBoundingClientRect !== "function") return;
    const r = target.getBoundingClientRect();
    const ring = el("div", {
      class: variant === "fix" ? "rl-radar-ring is-fix" : "rl-radar-ring",
      style: {
        left: `${Math.round(r.left - 4)}px`,
        top: `${Math.round(r.top - 4)}px`,
        width: `${Math.round(r.width + 8)}px`,
        height: `${Math.round(r.height + 8)}px`,
      },
    });
    layer.appendChild(ring);
    setTimeout(() => ring.remove(), 880);
  }

  return {
    showHover,
    hide,
    renderGroupSelection,
    pulseElement,
    destroy() {
      layer.remove();
    },
  };
}

  exports.createReticle = createReticle;
  };

  __mods["ui/magnetic-dock.js"] = function(__req, exports) {
const { el } = __req("ui/dom-builder.js");
const { TOOLBAR_DOCKS } = __req("core/store.js");
const { computeDockRect, stepDockTilt } = __req("core/geometry.js");
const { createFrameScheduler } = __req("core/raf.js");

const DOCK_LABEL_KEYS = {
  "top-left": ["mainToolbarDockTopLeft", "Top left"],
  "top-center": ["mainToolbarDockTopCenter", "Top center"],
  "top-right": ["mainToolbarDockTopRight", "Top right"],
  "bottom-left": ["mainToolbarDockBottomLeft", "Bottom left"],
  "bottom-center": ["mainToolbarDockBottomCenter", "Bottom center"],
  "bottom-right": ["mainToolbarDockBottomRight", "Bottom right"],
};

const DOCK_HYSTERESIS = 26;
const MAGNET_RADIUS = 260;
const TETHER_BASE_WIDTH = 1000;
const MOVE_LISTENER_OPTS = { capture: true, passive: true };
const PASSIVE_LISTENER_OPTS = { passive: true };

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function createMagneticDockController(
  root,
  {
    wrap,
    inner,
    barEl,
    getDock,
    setDock,
    defaultDock = "bottom-center",
    t,
    getAvoidDock = null,
    onDragStart = null,
    onDragEnd = null,
  }
) {
  const dropzones = el("div", { class: "rl-dropzones", "aria-hidden": "true" });
  const dropScrim = el("div", { class: "rl-drop-scrim" });
  dropzones.appendChild(dropScrim);

  const tetherLine = el("div", { class: "rl-dock-tether-line" });
  const tetherEndDot = el("div", { class: "rl-dock-tether-dot" });
  dropzones.appendChild(tetherLine);
  dropzones.appendChild(tetherEndDot);

  const zoneMap = new Map();
  for (const pos of TOOLBAR_DOCKS) {
    const z = el("div", { class: "rl-dropzone", dataset: { dock: pos } }, [
      el("span", { class: "rl-dropzone-rail" }),
    ]);
    zoneMap.set(pos, z);
    dropzones.appendChild(z);
  }

  const ghostLabel = el("span", { class: "rl-dock-ghost-label", text: "" });
  const ghostSlotLabels = new Map();
  const ghostLabelStack = el("span", { class: "rl-dock-ghost-label-stack" });
  for (const pos of TOOLBAR_DOCKS) {
    const slotSpan = el("span", { class: "rl-dock-ghost-slot-label", text: "" });
    ghostSlotLabels.set(pos, slotSpan);
    ghostLabelStack.appendChild(slotSpan);
  }
  const ghost = el("div", { class: "rl-dock-ghost" }, [
    el("span", { class: "rl-ghost-corner is-tl" }),
    el("span", { class: "rl-ghost-corner is-tr" }),
    el("span", { class: "rl-ghost-corner is-bl" }),
    el("span", { class: "rl-ghost-corner is-br" }),
    el("div", { class: "rl-dock-ghost-wire" }, [
      el("span", { class: "rl-ghost-block is-brand" }),
      el("span", { class: "rl-ghost-block is-track" }),
      ghostLabelStack,
      ghostLabel,
      el("span", { class: "rl-ghost-block is-utils" }),
    ]),
  ]);
  dropzones.appendChild(ghost);
  root.appendChild(dropzones);

  let dragging = false;
  let settleTimer = null;
  let landedTimer = null;
  let settleEndHandler = null;
  let activeDragCleanup = null;

  function emitDragEvent(isDraggingNow) {
    if (typeof window === "undefined" || typeof window.dispatchEvent !== "function" || typeof CustomEvent !== "function") {
      return;
    }
    try {
      window.dispatchEvent(new CustomEvent("dsh-redline:drag", { detail: { dragging: isDraggingNow } }));
    } catch {
      // Ignore in restricted environments
    }
  }

  function dockLabelText(pos) {
    const pair = DOCK_LABEL_KEYS[pos];
    if (!pair) return pos;
    return t(pair[0], pair[1]);
  }

  function buildDockTable(barSize, vpWidth, vpHeight) {
    const vw = Math.max(320, Number(vpWidth) || 1280);
    const vh = Math.max(240, Number(vpHeight) || 800);
    const vp = { width: vw, height: vh };
    const avoid = typeof getAvoidDock === "function" ? getAvoidDock() : null;
    const avoidIsTop = avoid ? avoid.startsWith("top-") : null;

    return TOOLBAR_DOCKS.map((slot) => {
      const isTop = slot.startsWith("top");
      const isLeft = slot.endsWith("left");
      const isRight = slot.endsWith("right");
      const baseRect = computeDockRect(slot, barSize, vp);
      const rect =
        avoid && isTop === avoidIsTop
          ? {
              ...baseRect,
              top: isTop
                ? Math.min(vh - barSize.height - 16, baseRect.top + 92)
                : Math.max(16, baseRect.top - 92),
            }
          : baseRect;
      const label = dockLabelText(slot);
      const ghostSlotLabel = ghostSlotLabels.get(slot) || null;
      if (ghostSlotLabel && ghostSlotLabel.textContent !== label) {
        ghostSlotLabel.textContent = label;
      }
      return {
        dock: slot,
        anchorX: isLeft ? vw * 0.18 : isRight ? vw * 0.82 : vw * 0.5,
        anchorY: isTop ? vh * 0.16 : vh * 0.84,
        baseCx: baseRect.left + baseRect.width / 2,
        baseCy: baseRect.top + baseRect.height / 2,
        rect,
        targetCx: rect.left + rect.width / 2,
        targetCy: rect.top + rect.height / 2,
        label,
        zoneNode: zoneMap.get(slot) || null,
        ghostSlotLabel,
      };
    });
  }

  function cancelSettleTimers() {
    if (settleEndHandler) {
      inner.removeEventListener("transitionend", settleEndHandler);
      settleEndHandler = null;
    }
    if (settleTimer) {
      clearTimeout(settleTimer);
      settleTimer = null;
    }
    if (landedTimer) {
      clearTimeout(landedTimer);
      landedTimer = null;
    }
  }

  function triggerLandedPulse() {
    barEl.classList.remove("is-landed");
    void barEl.offsetWidth;
    barEl.classList.add("is-landed");
    landedTimer = setTimeout(() => {
      barEl.classList.remove("is-landed");
      landedTimer = null;
    }, 320);
  }

  function playFlipSettle(fromRect, targetDock, { fromScale = 1.02, pulse = true } = {}) {
    cancelSettleTimers();
    inner.style.transition = "none";
    inner.style.transform = "";
    wrap.classList.remove("is-dragging-dock", "is-settling-dock");
    barEl.classList.remove("is-landed");

    if (getDock() !== targetDock) {
      setDock(targetDock);
    } else {
      wrap.dataset.dock = targetDock;
    }

    if (prefersReducedMotion() || !fromRect) {
      return;
    }

    const toRect = barEl.getBoundingClientRect();
    const fromCx = fromRect.left + fromRect.width / 2;
    const fromCy = fromRect.top + fromRect.height / 2;
    const toCx = toRect.left + toRect.width / 2;
    const toCy = toRect.top + toRect.height / 2;
    const dx = Math.round(fromCx - toCx);
    const dy = Math.round(fromCy - toCy);
    const dist = Math.hypot(dx, dy);

    if (dist < 1.5 && Math.abs(fromScale - 1) < 0.005) {
      if (pulse) triggerLandedPulse();
      return;
    }

    const duration = Math.round(Math.max(240, Math.min(350, 220 + dist * 0.14)));

    wrap.classList.add("is-settling-dock");
    inner.style.transition = "none";
    inner.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(${fromScale})`;
    void inner.offsetHeight;

    inner.style.transition = `transform ${duration}ms cubic-bezier(0.22, 1, 0.36, 1)`;
    inner.style.transform = "translate3d(0, 0, 0) scale(1)";

    let finished = false;
    let thisSettleTimer = null;
    const finish = () => {
      if (finished) return;
      finished = true;
      inner.removeEventListener("transitionend", onEnd);
      if (settleEndHandler === onEnd) settleEndHandler = null;
      if (settleTimer === thisSettleTimer) {
        clearTimeout(thisSettleTimer);
        settleTimer = null;
      }
      inner.style.transition = "";
      inner.style.transform = "";
      wrap.classList.remove("is-settling-dock");
      if (pulse) triggerLandedPulse();
    };

    const onEnd = (ev) => {
      if (ev.target === inner && ev.propertyName === "transform") finish();
    };
    inner.addEventListener("transitionend", onEnd);
    settleEndHandler = onEnd;
    thisSettleTimer = setTimeout(finish, duration + 60);
    settleTimer = thisSettleTimer;
  }

  function animateDockTo(targetDock = defaultDock) {
    if (dragging) return;
    const cur = getDock();
    if (cur === targetDock) {
      triggerLandedPulse();
      return;
    }
    const fromRect = barEl.getBoundingClientRect();
    playFlipSettle(fromRect, targetDock, { fromScale: 1, pulse: true });
  }

  function startDrag(ev, { immediate = false } = {}) {
    if (ev.button !== 0 || dragging) return;
    if (!immediate && ev.target.closest("button, input, a, select")) return;

    const startX = ev.clientX;
    const startY = ev.clientY;
    const activePointerId = typeof ev.pointerId === "number" ? ev.pointerId : null;
    const startDock = getDock();
    const startRect = barEl.getBoundingClientRect();
    const barSize = { width: Math.round(startRect.width), height: Math.round(startRect.height) };
    const halfBarW = barSize.width / 2;
    const halfBarH = barSize.height / 2;
    const threshold = immediate ? 3 : 5;
    const reducedMotion = prefersReducedMotion();
    const dragScale = reducedMotion ? 1 : 1.02;
    const dragScaleStr = dragScale.toFixed(3);

    let vpWidth = window.innerWidth;
    let vpHeight = window.innerHeight;
    let maxLeft = Math.max(8, vpWidth - barSize.width - 8);
    let maxTop = Math.max(8, vpHeight - barSize.height - 8);
    let dockTable = buildDockTable(barSize, vpWidth, vpHeight);
    let bestEntry = dockTable.find((entry) => entry.dock === startDock) || dockTable[0];

    let engaged = false;
    let pointerCaptured = false;
    let pointerX = startX;
    let pointerY = startY;
    let prevPointerX = startX;
    let tiltDeg = 0;
    const dragScheduler = createFrameScheduler(renderDragFrame, 0);

    let lastInnerTransform = "";
    let lastGhostWidth = "";
    let lastGhostHeight = "";
    let lastGhostDock = "";
    let lastGhostTransform = "";
    let activeGhostSlotLabel = null;
    let ghostInstantState = 0;
    let lastTetherAlpha = "";
    let lastTetherLineTransform = "";
    let lastTetherDotTransform = "";

    function positionGhost(entry, instant = false) {
      const { rect, dock: dockPos, label, ghostSlotLabel } = entry;
      const w = `${rect.width}px`;
      const h = `${rect.height}px`;
      if (w !== lastGhostWidth) {
        lastGhostWidth = w;
        ghost.style.width = w;
      }
      if (h !== lastGhostHeight) {
        lastGhostHeight = h;
        ghost.style.height = h;
      }
      if (dockPos !== lastGhostDock) {
        lastGhostDock = dockPos;
        if (activeGhostSlotLabel) activeGhostSlotLabel.classList.remove("is-active");
        if (ghostSlotLabel) ghostSlotLabel.classList.add("is-active");
        activeGhostSlotLabel = ghostSlotLabel;
        ghostLabel.textContent = label;
      }
      const nextTransform = `translate3d(${rect.left}px, ${rect.top}px, 0)`;
      if (instant) {
        ghost.classList.add("is-instant");
        ghostInstantState = 1;
      }
      if (nextTransform !== lastGhostTransform) {
        lastGhostTransform = nextTransform;
        ghost.style.transform = nextTransform;
      }
    }

    function updateTether(fromCx, fromCy, toCx, toCy) {
      const dx = toCx - fromCx;
      const dy = toCy - fromCy;
      const dist = Math.hypot(dx, dy);
      const alpha = Math.max(0, Math.min(0.68, (dist - 36) / 140));
      const opacity = alpha.toFixed(2);
      if (opacity !== lastTetherAlpha) {
        lastTetherAlpha = opacity;
        tetherLine.style.opacity = opacity;
        tetherEndDot.style.opacity = opacity;
      }
      if (alpha <= 0.01) return;

      const lineTransform = `translate3d(${fromCx.toFixed(1)}px, ${fromCy.toFixed(1)}px, 0) rotate(${Math.atan2(dy, dx).toFixed(4)}rad) scaleX(${(dist / TETHER_BASE_WIDTH).toFixed(4)})`;
      if (lineTransform !== lastTetherLineTransform) {
        lastTetherLineTransform = lineTransform;
        tetherLine.style.transform = lineTransform;
      }
      const dotTransform = `translate3d(${(toCx - 3.5).toFixed(1)}px, ${(toCy - 3.5).toFixed(1)}px, 0)`;
      if (dotTransform !== lastTetherDotTransform) {
        lastTetherDotTransform = dotTransform;
        tetherEndDot.style.transform = dotTransform;
      }
    }

    function syncViewportMetrics() {
      vpWidth = window.innerWidth;
      vpHeight = window.innerHeight;
      maxLeft = Math.max(8, vpWidth - barSize.width - 8);
      maxTop = Math.max(8, vpHeight - barSize.height - 8);
      dockTable = buildDockTable(barSize, vpWidth, vpHeight);
      bestEntry = dockTable.find((entry) => entry.dock === bestEntry.dock) || dockTable[0];
    }

    function engageDrag() {
      engaged = true;
      dragging = true;
      cancelSettleTimers();
      barEl.classList.remove("is-landed");
      if (onDragStart) onDragStart();
      emitDragEvent(true);

      wrap.classList.remove("is-settling-dock");
      wrap.classList.add("is-dragging-dock");
      inner.style.transition = "none";

      syncViewportMetrics();
      bestEntry = dockTable.find((entry) => entry.dock === startDock) || dockTable[0];
      for (const slotSpan of ghostSlotLabels.values()) {
        slotSpan.classList.remove("is-active");
      }
      positionGhost(bestEntry, true);
      for (const [pos, node] of zoneMap.entries()) {
        node.classList.toggle("is-hot", pos === bestEntry.dock);
      }
      dropzones.classList.add("is-dragging");

      if (activePointerId !== null && typeof dropScrim.setPointerCapture === "function") {
        try {
          dropScrim.setPointerCapture(activePointerId);
          pointerCaptured = true;
        } catch {
          pointerCaptured = false;
        }
      }

      dragScheduler.schedule();
    }

    function renderDragFrame(_ts, dt) {
      if (!engaged) return;

      if (ghostInstantState === 1) {
        ghostInstantState = 2;
      } else if (ghostInstantState === 2) {
        ghostInstantState = 0;
        ghost.classList.remove("is-instant");
      }

      const desiredLeft = startRect.left + (pointerX - startX);
      const desiredTop = startRect.top + (pointerY - startY);
      const clampedLeft = desiredLeft < 8 ? 8 : desiredLeft > maxLeft ? maxLeft : desiredLeft;
      const clampedTop = desiredTop < 8 ? 8 : desiredTop > maxTop ? maxTop : desiredTop;

      const centerX = clampedLeft + halfBarW;
      const centerY = clampedTop + halfBarH;

      let chosen = dockTable[0];
      let bestScore = Infinity;
      const currentDock = bestEntry.dock;
      for (let i = 0; i < dockTable.length; i += 1) {
        const entry = dockTable[i];
        const anchorDist = Math.hypot(pointerX - entry.anchorX, pointerY - entry.anchorY);
        const score = entry.dock === currentDock ? Math.max(0, anchorDist - DOCK_HYSTERESIS) : anchorDist;
        if (score < bestScore) {
          bestScore = score;
          chosen = entry;
        }
      }

      if (chosen !== bestEntry) {
        if (bestEntry.zoneNode) bestEntry.zoneNode.classList.remove("is-hot");
        if (chosen.zoneNode) chosen.zoneNode.classList.add("is-hot");
        bestEntry = chosen;
        positionGhost(bestEntry, false);
      }

      const distToBase = Math.hypot(pointerX - bestEntry.baseCx, pointerY - bestEntry.baseCy);
      const magnetStrength = Math.max(0, Math.min(1, 1 - distToBase / MAGNET_RADIUS));
      const pullFactor = magnetStrength > 0.3 ? (magnetStrength - 0.3) * 0.22 : 0;

      const pulledLeft = clampedLeft + (bestEntry.targetCx - centerX) * pullFactor;
      const pulledTop = clampedTop + (bestEntry.targetCy - centerY) * pullFactor;

      const tx = pulledLeft - startRect.left;
      const ty = pulledTop - startRect.top;

      tiltDeg = stepDockTilt(tiltDeg, pointerX - prevPointerX, dt, reducedMotion);
      prevPointerX = pointerX;

      const nextInnerTransform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(${dragScaleStr}) rotate(${tiltDeg.toFixed(2)}deg)`;
      if (nextInnerTransform !== lastInnerTransform) {
        lastInnerTransform = nextInnerTransform;
        inner.style.transform = nextInnerTransform;
      }

      updateTether(pulledLeft + halfBarW, pulledTop + halfBarH, bestEntry.targetCx, bestEntry.targetCy);

      if (Math.abs(tiltDeg) > 0.05) {
        dragScheduler.schedule();
      }
    }

    function teardown(commit) {
      window.removeEventListener("pointermove", onMove, MOVE_LISTENER_OPTS);
      window.removeEventListener("pointerup", onUp, true);
      window.removeEventListener("pointercancel", onCancel, true);
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("blur", onCancel);
      window.removeEventListener("resize", onResize, PASSIVE_LISTENER_OPTS);
      activeDragCleanup = null;

      if (pointerCaptured && activePointerId !== null && typeof dropScrim.releasePointerCapture === "function") {
        try {
          dropScrim.releasePointerCapture(activePointerId);
        } catch {
          // Ignore if browser already released capture
        }
        pointerCaptured = false;
      }

      if (!engaged) {
        dragScheduler.cancel();
        return;
      }
      if (commit) dragScheduler.flush();

      const dropRect = barEl.getBoundingClientRect();
      dragScheduler.cancel();
      engaged = false;
      dragging = false;
      emitDragEvent(false);

      ghost.classList.remove("is-instant");
      dropzones.classList.remove("is-dragging");
      tetherLine.style.opacity = "0";
      tetherEndDot.style.opacity = "0";
      if (bestEntry?.zoneNode) bestEntry.zoneNode.classList.remove("is-hot");

      const finalDock = commit ? bestEntry.dock : startDock;
      playFlipSettle(dropRect, finalDock, { fromScale: dragScale, pulse: commit });
      if (onDragEnd) onDragEnd(finalDock, commit);
    }

    const onMove = (mEv) => {
      pointerX = mEv.clientX;
      pointerY = mEv.clientY;
      if (!engaged) {
        if (Math.hypot(pointerX - startX, pointerY - startY) < threshold) return;
        engageDrag();
      }
      dragScheduler.schedule();
    };

    const onResize = () => {
      if (!engaged) return;
      syncViewportMetrics();
      positionGhost(bestEntry, true);
      dragScheduler.schedule();
    };

    const onUp = () => teardown(true);
    const onCancel = () => teardown(false);
    const onKeyDown = (kEv) => {
      if (kEv.key === "Escape") {
        kEv.preventDefault();
        kEv.stopPropagation();
        teardown(false);
      }
    };

    activeDragCleanup = () => teardown(false);
    window.addEventListener("pointermove", onMove, MOVE_LISTENER_OPTS);
    window.addEventListener("pointerup", onUp, true);
    window.addEventListener("pointercancel", onCancel, true);
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("blur", onCancel);
    window.addEventListener("resize", onResize, PASSIVE_LISTENER_OPTS);
  }

  return {
    startDrag,
    animateDockTo,
    triggerLandedPulse,
    isDragging: () => dragging,
    destroy() {
      if (activeDragCleanup) activeDragCleanup();
      cancelSettleTimers();
      dropzones.remove();
    },
  };
}

  exports.createMagneticDockController = createMagneticDockController;
  };

  __mods["ui/dock.js"] = function(__req, exports) {
const { el, clear, svgIcon } = __req("ui/dom-builder.js");
const { formatHotkey } = __req("core/hotkeys.js");
const { createMagneticDockController } = __req("ui/magnetic-dock.js");
const { createFrameScheduler } = __req("core/raf.js");
const { resolveDockLayout, nextCompactTier, resolveEffectiveViewportWidth, getOverflowActivity, computeAnchoredPopoverPosition } = __req("core/dock-layout.js");
const { REPRO_DURATION_PRESETS, supportsTabVideoCapture } = __req("core/repro-recorder.js");
const { ZOOM_PRESETS, isEnvSimActive, formatSimStateSummary } = __req("core/state-simulator.js");

function createDock(root, { store, t, actions }) {
  const wrap = el("div", { class: "rl-dock-wrap" });
  const inner = el("div", { class: "rl-dock-inner" });
  const ribbonSlot = el("div", { class: "rl-ribbon-slot" });
  const dockEl = el("div", {
    class: "rl-dock",
    role: "toolbar",
    "aria-label": t("toolbarAria", "Redline Atelier Toolbar"),
  });
  inner.appendChild(ribbonSlot);
  inner.appendChild(dockEl);
  wrap.appendChild(inner);
  root.appendChild(wrap);

  const puck = el("button", {
    class: "rl-puck",
    type: "button",
    style: { display: "none" },
    onClick: () => actions.setMinimized(false),
  });
  root.appendChild(puck);

  let vpMenu = null;
  let vpAnchorBtn = null;
  let moreMenu = null;
  let moreAnchorBtn = null;
  let hudRefs = null;
  let dockRecTimerEl = null;
  let lastDockRenderKey = "";
  let lastResolvedTier = "";
  let lastLayoutVw = 0;
  let destroyed = false;

  function getViewportWidth() {
    if (typeof window === "undefined") return 1280;
    const vv = window.visualViewport;
    const rootRect = typeof root?.getBoundingClientRect === "function" ? root.getBoundingClientRect() : null;
    return resolveEffectiveViewportWidth({
      innerWidth: window.innerWidth,
      clientWidth: document.documentElement?.clientWidth,
      visualViewportWidth: vv?.width,
      rootWidth: rootRect?.width,
    });
  }

  function closeVpMenu() {
    if (vpMenu) {
      vpMenu.remove();
      vpMenu = null;
    }
  }

  function closeMoreMenu() {
    if (moreMenu) {
      moreMenu.remove();
      moreMenu = null;
    }
  }

  function closeMenus() {
    closeVpMenu();
    closeMoreMenu();
  }

  const magnetic = createMagneticDockController(root, {
    wrap,
    inner,
    barEl: dockEl,
    getDock: () => store.getState().settings.dock,
    setDock: (nextDock) => actions.setDock(nextDock),
    defaultDock: "bottom-center",
    t,
    onDragStart: () => {
      closeMenus();
      const st = store.getState();
      if (st.viewportMenuOpen || st.moreMenuOpen) {
        store.setState({ viewportMenuOpen: false, moreMenuOpen: false });
      }
    },
  });

  dockEl.addEventListener("pointerdown", (ev) => {
    if (ev.target === dockEl || ev.target.closest(".rl-brand-mark")) {
      magnetic.startDrag(ev, { immediate: false });
    }
  });

  function updateReproHudInPlace(state) {
    if (!hudRefs) return;
    const durMs = Math.max(3000, Number(state.reproDurationMs) || 5000);
    const elapsedMs = Math.max(0, Math.min(durMs, Number(state.reproElapsedMs) || 0));
    const pct = Math.min(100, Math.round((elapsedMs / durMs) * 100));
    const counts = state.reproCounts || { interactions: 0, errors: 0, failedNet: 0, hasTabClip: false };

    hudRefs.timerEl.textContent = `${(elapsedMs / 1000).toFixed(1)}s / ${Math.round(durMs / 1000)}s`;
    hudRefs.progressFill.style.width = `${pct}%`;

    for (const item of hudRefs.presetBtns) {
      item.btn.classList.toggle("is-active", durMs === item.ms);
    }

    hudRefs.actCountEl.textContent = t("reproLiveAct", "{n} act", { n: counts.interactions || 0 });
    if (counts.errors > 0) {
      hudRefs.errCountEl.textContent = `· ${counts.errors} err`;
      hudRefs.errCountEl.style.display = "";
    } else {
      hudRefs.errCountEl.style.display = "none";
    }
    if (counts.failedNet > 0) {
      hudRefs.netCountEl.textContent = `· ${counts.failedNet} net`;
      hudRefs.netCountEl.style.display = "";
    } else {
      hudRefs.netCountEl.style.display = "none";
    }

    if (hudRefs.clipBtn && hudRefs.clipLabelEl) {
      hudRefs.clipBtn.classList.toggle("is-clip-on", Boolean(counts.hasTabClip));
      hudRefs.clipLabelEl.textContent = counts.hasTabClip
        ? t("reproClipOn", "Clip ON")
        : t("reproAddClip", "+ Clip");
    }
    if (dockRecTimerEl) {
      dockRecTimerEl.textContent = `${(elapsedMs / 1000).toFixed(1)}s`;
    }
  }

  function renderRibbon(state) {
    const {
      mode,
      rulerOn,
      groupSelection,
      viewportWidth,
      reproRecording,
    } = state;

    if (reproRecording) {
      if (hudRefs && hudRefs.rootEl.isConnected) {
        updateReproHudInPlace(state);
        return;
      }
      clear(ribbonSlot);
      const presetBtns = REPRO_DURATION_PRESETS.map((ms) => {
        const btn = el("button", {
          class: "rl-repro-preset",
          type: "button",
          text: `${Math.round(ms / 1000)}s`,
          onClick: () => actions.setReproDuration(ms),
        });
        return { ms, btn };
      });
      const presetWrap = el(
        "div",
        { class: "rl-repro-presets", role: "group", "aria-label": t("reproDurationAria", "Clip duration") },
        presetBtns.map((p) => p.btn)
      );

      const timerEl = el("span", { class: "rl-repro-timer rl-mono" });
      const actCountEl = el("span");
      const errCountEl = el("span", { class: "is-danger", style: { display: "none" } });
      const netCountEl = el("span", { class: "is-danger", style: { display: "none" } });
      const progressFill = el("div", { class: "rl-repro-progress-fill" });

      const canTabClip = supportsTabVideoCapture();
      const clipLabelEl = canTabClip ? el("span") : null;
      const clipBtn = canTabClip
        ? el(
            "button",
            {
              class: "rl-ribbon-action",
              type: "button",
              title: t("reproTabClipTitle", "Optionally record browser tab video clip"),
              onClick: () => actions.enableReproTabClip(),
            },
            [svgIcon("video", 12), clipLabelEl]
          )
        : null;

      const hud = el("div", { class: "rl-ribbon rl-repro-hud", role: "status", "aria-live": "polite" }, [
        el("div", { class: "rl-repro-hud-row" }, [
          el("span", { class: "rl-rec-indicator" }, [
            el("span", { class: "rl-rec-dot" }),
            el("span", { text: "REC" }),
          ]),
          timerEl,
          presetWrap,
          el("span", { class: "rl-repro-live-counts rl-mono" }, [actCountEl, errCountEl, netCountEl]),
          clipBtn,
          el(
            "button",
            {
              class: "rl-ribbon-action is-primary",
              type: "button",
              onClick: () => actions.stopReproRecording(),
            },
            [svgIcon("stop", 11), el("span", { text: t("reproStopAttach", "Stop & Attach") })]
          ),
          el("button", {
            class: "rl-ribbon-action",
            type: "button",
            title: t("cancel", "Cancel"),
            text: "Esc",
            onClick: () => actions.cancelReproRecording(),
          }),
        ]),
        el("div", { class: "rl-repro-progress-track" }, [progressFill]),
      ]);
      hudRefs = {
        rootEl: hud,
        timerEl,
        presetBtns,
        actCountEl,
        errCountEl,
        netCountEl,
        clipBtn,
        clipLabelEl,
        progressFill,
      };
      ribbonSlot.appendChild(hud);
      updateReproHudInPlace(state);
      return;
    }

    hudRefs = null;
    clear(ribbonSlot);
    if (state.viewportMenuOpen || state.moreMenuOpen) return;

    let tag = "";
    let hint = "";
    let extraBtn = null;

    if (mode === "repro-pick") {
      tag = t("modeReproPick", "Attach Repro");
      hint = t("hintReproPick", "Click any element to attach the captured micro-repro · Esc cancels");
    } else if (mode === "reference-snap") {
      tag = t("modeRefSnap", "Align Mockup");
      hint = t("hintRefSnap", "Click any element to align the reference overlay over it · Esc cancels");
    } else if (mode === "comment") {
      tag = t("modeComment", "Comment");
      hint = t("hintComment", "Click any element to drop a pin · Hold Alt to measure");
    } else if (mode === "adjust") {
      tag = t("modeAdjust", "Style Workbench");
      hint = t("hintAdjust", "Click an element to inspect Box Model, Tokens & CSS");
    } else if (mode === "group") {
      tag = `${t("modeGroup", "Group")} (${groupSelection.length})`;
      hint = t("hintGroup", "Select multiple elements, then annotate them together");
      if (groupSelection.length >= 2) {
        extraBtn = el("button", {
          class: "rl-ribbon-action is-primary",
          type: "button",
          text: t("groupConfirm", "Comment on {n}", { n: groupSelection.length }),
          onClick: () => actions.confirmGroup(),
        });
      }
    } else if (mode === "draw") {
      tag = t("modeDraw", "Draw Studio");
      hint = t("hintDraw", "Sketch callouts · Hold Shift for 15° snap · Esc to exit");
    } else if (mode === "audit") {
      tag = t("modeAudit", "A11y Audit");
      hint = t("hintAudit", "Review contrast, alt text, tap targets & overflow");
    } else if (rulerOn) {
      tag = t("ruler", "Optical Ruler");
      hint = t("hintRuler", "Hover elements to inspect Margin, Padding & Flex Gaps");
    } else if (isEnvSimActive(state.envSim) || viewportWidth) {
      const simSummary = formatSimStateSummary(state.envSim);
      const parts = [];
      if (viewportWidth) parts.push(`${viewportWidth}px`);
      if (simSummary) parts.push(simSummary);
      const reflow = state.envReflow || { clippedCount: 0, horizontalOverflowPx: 0 };
      if (reflow.clippedCount > 0) {
        parts.push(t("simClippedShort", "{n} clipped", { n: reflow.clippedCount }));
      }
      tag = t("simRibbonTag", "State Sim");
      hint = parts.join(" · ");
      extraBtn = el("button", {
        class: "rl-ribbon-action",
        type: "button",
        text: t("reset", "Reset"),
        onClick: () => actions.resetAllSimulations(),
      });
    } else {
      return;
    }

    const bar = el("div", { class: "rl-ribbon" }, [
      el("span", { class: "rl-ribbon-tag", text: tag }),
      el("span", { class: "rl-ribbon-sep", text: "·" }),
      el("span", { class: "rl-ribbon-hint", text: hint }),
      extraBtn,
      mode !== "idle" || rulerOn
        ? el("button", {
            class: "rl-ribbon-action",
            type: "button",
            text: "Esc",
            onClick: () => actions.exitMode(),
          })
        : null,
    ]);
    ribbonSlot.appendChild(bar);
  }

  function renderVpMenu(state) {
    closeVpMenu();
    if (!state.viewportMenuOpen || !vpAnchorBtn || magnetic.isDragging()) return;
    const rect = vpAnchorBtn.getBoundingClientRect();
    const isTop = state.settings.dock.startsWith("top");
    const env = state.envSim || { colorScheme: "auto", zoom: 1, textSpacing: false, reducedMotion: false };
    const reflow = state.envReflow || { horizontalOverflowPx: 0, clippedCount: 0, clipped: [] };
    const anySimActive = Boolean(state.viewportWidth || isEnvSimActive(env));

    const menu = el("div", {
      class: "rl-vp-menu is-env-studio",
      role: "dialog",
      "aria-label": t("simStudioTitle", "States & WCAG Simulator"),
    });

    // Header
    menu.appendChild(
      el("div", { class: "rl-env-head" }, [
        el("span", { class: "rl-env-title", text: t("simStudioTitle", "States & WCAG Simulator") }),
        anySimActive
          ? el("button", {
              class: "rl-env-reset-btn",
              type: "button",
              text: t("reset", "Reset"),
              onClick: () => actions.resetAllSimulations(),
            })
          : null,
      ])
    );

    // 1. Page Color Scheme (Auto | Light | Dark)
    const schemeRow = el("div", { class: "rl-env-seg", role: "group", "aria-label": t("simColorSchemeLabel", "Page color scheme") });
    for (const sc of [
      { id: "auto", label: t("simSchemeAutoOpt", "Auto") },
      { id: "light", label: t("simSchemeLight", "Light") },
      { id: "dark", label: t("simSchemeDark", "Dark") },
    ]) {
      schemeRow.appendChild(
        el("button", {
          class: `rl-env-seg-btn${env.colorScheme === sc.id ? " is-active" : ""}`,
          type: "button",
          "aria-pressed": String(env.colorScheme === sc.id),
          text: sc.label,
          onClick: () => actions.updateEnvSim({ colorScheme: sc.id }),
        })
      );
    }
    const schemeMeta =
      env.colorScheme !== "auto"
        ? state.envSchemeRules > 0
          ? t("simSchemeRulesApplied", "{n} native @media rule(s) active", { n: state.envSchemeRules })
          : t("simSchemeTokenApplied", "color-scheme & root theme active")
        : "";
    menu.appendChild(
      el("div", { class: "rl-env-group" }, [
        el("div", { class: "rl-env-label-row" }, [
          el("span", { class: "rl-env-label", text: t("simColorSchemeLabel", "Page Color Scheme") }),
          schemeMeta ? el("span", { class: "rl-env-meta", text: schemeMeta }) : null,
        ]),
        schemeRow,
      ])
    );

    // 2. Zoom / Resize Text (WCAG 1.4.4)
    const zoomRow = el("div", { class: "rl-env-seg", role: "group", "aria-label": t("simZoomLabel", "Page Zoom (WCAG 1.4.4)") });
    for (const z of ZOOM_PRESETS) {
      zoomRow.appendChild(
        el("button", {
          class: `rl-env-seg-btn rl-mono${env.zoom === z ? " is-active" : ""}`,
          type: "button",
          "aria-pressed": String(env.zoom === z),
          text: `${Math.round(z * 100)}%`,
          onClick: () => actions.updateEnvSim({ zoom: z }),
        })
      );
    }
    menu.appendChild(
      el("div", { class: "rl-env-group" }, [
        el("div", { class: "rl-env-label-row" }, [
          el("span", { class: "rl-env-label", text: t("simZoomLabel", "Zoom / Reflow") }),
          el("span", { class: "rl-env-meta rl-mono", text: "WCAG 1.4.4" }),
        ]),
        zoomRow,
      ])
    );

    // 3. WCAG 1.4.12 Text Spacing & Reduced Motion toggles
    menu.appendChild(
      el("div", { class: "rl-env-group" }, [
        el("button", {
          class: `rl-env-toggle-row${env.textSpacing ? " is-active" : ""}`,
          type: "button",
          "aria-pressed": String(Boolean(env.textSpacing)),
          onClick: () => actions.updateEnvSim({ textSpacing: !env.textSpacing }),
        }, [
          el("div", { class: "rl-env-toggle-copy" }, [
            el("span", { class: "rl-env-toggle-title", text: t("simTextSpacingTitle", "Text Spacing (WCAG 1.4.12)") }),
            el("span", { class: "rl-env-toggle-sub rl-mono", text: "1.5× line · 0.12em · 0.16em word" }),
          ]),
          el("span", { class: "rl-env-switch", text: env.textSpacing ? t("toggleOn", "On") : t("toggleOff", "Off") }),
        ]),
        el("button", {
          class: `rl-env-toggle-row${env.reducedMotion ? " is-active" : ""}`,
          type: "button",
          "aria-pressed": String(Boolean(env.reducedMotion)),
          onClick: () => actions.updateEnvSim({ reducedMotion: !env.reducedMotion }),
        }, [
          el("div", { class: "rl-env-toggle-copy" }, [
            el("span", { class: "rl-env-toggle-title", text: t("simReducedMotionTitle", "Reduced Motion") }),
            el("span", { class: "rl-env-toggle-sub rl-mono", text: "prefers-reduced-motion: reduce" }),
          ]),
          el("span", { class: "rl-env-switch", text: env.reducedMotion ? t("toggleOn", "On") : t("toggleOff", "Off") }),
        ]),
      ])
    );

    // 4. Live Reflow & Clipping Diagnostics (when Zoom > 100%, Text Spacing, or Viewport Width active)
    if (env.zoom > 1 || env.textSpacing || state.viewportWidth) {
      const hasIssues = reflow.clippedCount > 0 || reflow.horizontalOverflowPx > 0;
      const diagChildren = [
        el("div", { class: "rl-env-diag-head" }, [
          el("span", {
            class: `rl-env-diag-status${hasIssues ? " is-warn" : " is-ok"}`,
            text: hasIssues
              ? t("simReflowIssues", "{c} clipped · {x}px horiz. overflow", {
                  c: reflow.clippedCount,
                  x: reflow.horizontalOverflowPx,
                })
              : t("simReflowClean", "Clean reflow · 0 clipped"),
          }),
          el("button", {
            class: "rl-env-link-btn",
            type: "button",
            text: t("simOpenAudit", "A11y Audit"),
            onClick: () => {
              store.setState({ viewportMenuOpen: false });
              actions.toggleMode("audit");
            },
          }),
        ]),
      ];
      if (Array.isArray(reflow.clipped) && reflow.clipped.length > 0) {
        const list = el("div", { class: "rl-env-clipped-list" });
        for (const item of reflow.clipped.slice(0, 3)) {
          list.appendChild(
            el("button", {
              class: "rl-env-clipped-item",
              type: "button",
              title: item.selector,
              onMouseenter: () => item.element && actions.highlightElement(item.element),
              onMouseleave: () => actions.clearHighlight(),
              onClick: () => {
                store.setState({ viewportMenuOpen: false });
                if (item.element) {
                  item.element.scrollIntoView({ behavior: "smooth", block: "center" });
                  actions.pulseElement(item.element);
                  actions.openStyleWorkbench(item.element);
                }
              },
            }, [
              el("span", { class: "rl-env-clipped-lbl rl-mono", text: item.label }),
              el("span", {
                class: "rl-env-clipped-ov rl-mono",
                text: item.overflowY > 0 ? `+${item.overflowY}px Y` : `+${item.overflowX}px X`,
              }),
            ])
          );
        }
        diagChildren.push(list);
      }
      menu.appendChild(el("div", { class: "rl-env-diag" }, diagChildren));
    }

    // 5. Responsive Viewport Width Presets
    const vpSeg = el("div", { class: "rl-env-vp-grid", role: "group", "aria-label": t("viewportLabel", "Preview width") });
    const presets = [
      { label: "100%", width: null },
      ...state.settings.viewportPresets.map((w) => ({ label: `${w}`, width: w })),
    ];
    for (const p of presets) {
      const selected = state.viewportWidth === p.width;
      vpSeg.appendChild(
        el("button", {
          class: `rl-env-seg-btn rl-mono${selected ? " is-active" : ""}`,
          type: "button",
          "aria-pressed": String(selected),
          text: p.label,
          onClick: () => actions.setViewport(p.width),
        })
      );
    }
    menu.appendChild(
      el("div", { class: "rl-env-group" }, [
        el("div", { class: "rl-env-label-row" }, [
          el("span", { class: "rl-env-label", text: t("viewportLabel", "Preview Width") }),
          el("span", { class: "rl-env-meta rl-mono", text: state.viewportWidth ? `${state.viewportWidth}px` : "100%" }),
        ]),
        vpSeg,
      ])
    );

    const vw = getViewportWidth();
    const dockRect = dockEl.getBoundingClientRect();
    const useDockAnchor = vw <= 540 && dockRect.width > 0;
    const pos = computeAnchoredPopoverPosition({
      anchorRect: useDockAnchor ? dockRect : rect,
      menuWidth: useDockAnchor ? Math.min(360, Math.max(300, Math.round(dockRect.width))) : 324,
      viewportWidth: vw,
      viewportHeight: window.innerHeight || 800,
      isTop,
    });
    menu.style.width = `${pos.width}px`;
    menu.style.left = `${pos.left}px`;
    if (isTop) {
      menu.style.top = `${pos.top}px`;
    } else {
      menu.style.bottom = `${pos.bottom}px`;
    }

    vpMenu = menu;
    root.appendChild(menu);
  }

  function renderMoreMenu(state, layout) {
    closeMoreMenu();
    if (!state.moreMenuOpen || !layout?.useOverflowMenu || !moreAnchorBtn || magnetic.isDragging()) {
      return;
    }
    const rect = moreAnchorBtn.getBoundingClientRect();
    const isTop = state.settings.dock.startsWith("top");
    const hk = state.settings.hotkeys;
    const baselineCount = Array.isArray(state.baselines) ? state.baselines.length : 0;

    const menu = el("div", {
      class: "rl-dock-more-menu",
      role: "dialog",
      "aria-label": t("dockMoreToolsTitle", "More Tools"),
    });

    menu.appendChild(
      el("div", { class: "rl-more-head" }, [
        el("span", { class: "rl-env-title", text: t("dockMoreToolsTitle", "More Tools") }),
        el("button", {
          class: "rl-icon-btn",
          type: "button",
          "aria-label": t("close", "Close"),
          onClick: () => store.setState({ moreMenuOpen: false }),
        }, [svgIcon("close", 13)]),
      ])
    );

    const grid = el("div", { class: "rl-more-grid" });
    const makeTile = ({ icon, label, sub, active, passive, badge, onClick, keepOpen = false }) =>
      el(
        "button",
        {
          class: `rl-more-tile${active ? " is-active" : passive ? " is-passive" : ""}`,
          type: "button",
          "aria-pressed": String(Boolean(active || passive)),
          onClick: () => {
            if (!keepOpen) store.setState({ moreMenuOpen: false });
            onClick();
          },
        },
        [
          el("span", { class: "rl-more-tile-ico" }, [svgIcon(icon, 15)]),
          el("span", { class: "rl-more-tile-copy" }, [
            el("span", { class: "rl-more-tile-label", text: label }),
            sub ? el("span", { class: "rl-more-tile-sub rl-mono", text: sub }) : null,
          ]),
          badge ? el("span", { class: "rl-more-tile-badge rl-mono", text: badge }) : null,
        ]
      );

    grid.appendChild(
      makeTile({
        icon: "group",
        label: t("modeGroup", "Group"),
        sub: formatHotkey(hk.group),
        active: state.mode === "group",
        onClick: () => actions.toggleMode("group"),
      })
    );
    grid.appendChild(
      makeTile({
        icon: "ruler",
        label: t("ruler", "Ruler"),
        sub: formatHotkey(hk.ruler),
        passive: state.rulerOn,
        onClick: () => actions.toggleRuler(),
      })
    );
    grid.appendChild(
      makeTile({
        icon: "audit",
        label: t("modeAudit", "A11y Audit"),
        sub: formatHotkey(hk.audit),
        active: state.mode === "audit",
        onClick: () => actions.toggleMode("audit"),
      })
    );
    grid.appendChild(
      makeTile({
        icon: "layers",
        label: t("refTitle", "Reference"),
        sub: formatHotkey(hk.reference || "o"),
        active: Boolean(state.referenceOpen || state.mode === "reference-snap"),
        passive: Boolean(!state.referenceOpen && state.referenceActive),
        onClick: () => actions.toggleReferenceOverlay(),
      })
    );
    if (baselineCount > 0) {
      grid.appendChild(
        makeTile({
          icon: "compare",
          label: t("diffShort", "Diff"),
          active: Boolean(state.activeDiffId),
          badge: String(baselineCount),
          onClick: () => actions.toggleVisualDiff(),
        })
      );
    }
    const themeIcon =
      state.settings.theme === "light" ? "themeLight" : state.settings.theme === "hc" ? "themeHc" : "themeDark";
    grid.appendChild(
      makeTile({
        icon: themeIcon,
        label: t("theme", "Theme"),
        sub: themeDisplayName(state.settings.theme),
        keepOpen: true,
        onClick: () => actions.cycleTheme(),
      })
    );
    grid.appendChild(
      makeTile({
        icon: state.pinsHidden ? "eyeOff" : "eye",
        label: t("eyeTitle", "Show/hide pins"),
        sub: formatHotkey(hk.hidePins),
        passive: state.pinsHidden,
        onClick: () => actions.togglePinsHidden(),
      })
    );

    menu.appendChild(grid);

    const vw = getViewportWidth();
    const dockRect = dockEl.getBoundingClientRect();
    const anchor = dockRect.width > 0 ? dockRect : rect;
    const pos = computeAnchoredPopoverPosition({
      anchorRect: anchor,
      menuWidth: dockRect.width > 0 ? Math.min(360, Math.max(296, Math.round(dockRect.width))) : 320,
      viewportWidth: vw,
      viewportHeight: window.innerHeight || 800,
      isTop,
    });
    menu.style.width = `${pos.width}px`;
    menu.style.left = `${pos.left}px`;
    if (isTop) {
      menu.style.top = `${pos.top}px`;
    } else {
      menu.style.bottom = `${pos.bottom}px`;
    }

    moreMenu = menu;
    root.appendChild(menu);
  }

  function themeDisplayName(theme) {
    if (theme === "light") return t("themeLight", "Light");
    if (theme === "hc") return t("themeContrast", "High contrast");
    return t("themeDark", "Dark");
  }

  function applyDockLayoutAttrs(layout) {
    wrap.dataset.tier = layout.tier;
    wrap.dataset.centerMobile = layout.centerHorizontalDock ? "1" : "0";
    wrap.dataset.compactMobile = layout.compactMobile ? "1" : "0";
    dockEl.dataset.tier = layout.tier;
  }

  function measureDockOverflow(maxAllowed) {
    const rectW = typeof dockEl.getBoundingClientRect === "function" ? dockEl.getBoundingClientRect().width : 0;
    const scrollW = dockEl.scrollWidth || 0;
    const offsetW = dockEl.offsetWidth || 0;
    const clientW = dockEl.clientWidth || 0;
    const effectiveW = Math.ceil(Math.max(rectW, scrollW, offsetW));
    return effectiveW > maxAllowed || (clientW > 0 && scrollW > clientW + 1);
  }

  function populateDockContents(state, layout, { openCount, baselineCount, envActive, vpShortTag }) {
    const { settings, mode, rulerOn, pinsHidden, activeDiffId, ledgerOpen, viewportWidth } = state;

    dockRecTimerEl = null;
    moreAnchorBtn = null;
    clear(dockEl);

    const grip = el(
      "button",
      {
        class: "rl-grip",
        type: "button",
        title: t("dragDock", "Drag to move toolbar · Double-click to recenter"),
        "aria-label": t("toolbarMoveAria", "Move toolbar"),
      },
      [svgIcon("grip", 14)]
    );
    grip.addEventListener("pointerdown", (ev) => {
      ev.preventDefault();
      magnetic.startDrag(ev, { immediate: true });
    });
    grip.addEventListener("dblclick", (ev) => {
      ev.preventDefault();
      magnetic.animateDockTo("bottom-center");
    });

    const brand = el(
      "div",
      {
        class: "rl-brand-mark",
        title: t("dragDockBrand", "Redline Atelier · Drag to move"),
      },
      [svgIcon("brand", 14)]
    );

    const hk = settings.hotkeys;
    const showRecText = Boolean(state.reproRecording || layout.showPrimaryLabels);
    const recBtnText = showRecText
      ? el("span", {
          class: "rl-btn-text",
          text: state.reproRecording
            ? `${((state.reproElapsedMs || 0) / 1000).toFixed(1)}s`
            : t("reproTool", "Repro"),
        })
      : null;
    if (state.reproRecording && recBtnText) {
      dockRecTimerEl = recBtnText;
    }

    const primaryTrack = el(
      "div",
      { class: "rl-seg-track", role: "group", "aria-label": t("primaryToolsAria", "Primary Tools") },
      [
        toolBtn({
          icon: "comment",
          iconOnly: !layout.showPrimaryLabels,
          label: layout.showPrimaryLabels ? t("commentTool", "Comment") : "",
          kbd: layout.showKbd ? formatHotkey(hk.comment) : "",
          active: mode === "comment",
          title: `${t("commentTool", "Comment")} (${formatHotkey(hk.comment)})`,
          onClick: () => actions.toggleMode("comment"),
        }),
        toolBtn({
          icon: "sliders",
          iconOnly: !layout.showPrimaryLabels,
          label: layout.showPrimaryLabels ? t("adjustTool", "Style") : "",
          kbd: layout.showKbd ? formatHotkey(hk.adjust) : "",
          active: mode === "adjust",
          title: `${t("modeAdjust", "Style Workbench")} (${formatHotkey(hk.adjust)})`,
          onClick: () => actions.toggleMode("adjust"),
        }),
        toolBtn({
          icon: "draw",
          iconOnly: !layout.showPrimaryLabels,
          label: layout.showPrimaryLabels ? t("drawTool", "Draw") : "",
          kbd: layout.showKbd ? formatHotkey(hk.draw) : "",
          active: mode === "draw",
          title: `${t("modeDraw", "Draw Studio")} (${formatHotkey(hk.draw)})`,
          onClick: () => actions.toggleMode("draw"),
        }),
        el(
          "button",
          {
            class: `rl-tool-btn rl-rec-btn${!showRecText ? " is-icon" : ""}${state.reproRecording ? " is-recording" : mode === "repro-pick" ? " is-active" : ""}`,
            type: "button",
            title: state.reproRecording
              ? `${t("reproStopAttach", "Stop & Attach")} (${formatHotkey(hk.repro || "b")})`
              : `${t("toolReproTitle", "Record Bug Micro-Repro (3–8s + Trace)")} (${formatHotkey(hk.repro || "b")})`,
            "aria-label": state.reproRecording
              ? t("reproStopAttach", "Stop & Attach")
              : t("toolReproTitle", "Record Bug Micro-Repro (3–8s + Trace)"),
            "aria-pressed": String(Boolean(state.reproRecording || mode === "repro-pick")),
            onClick: () => {
              if (state.reproRecording) {
                actions.stopReproRecording();
              } else {
                actions.startReproRecording();
              }
            },
          },
          [
            state.reproRecording
              ? el("span", { class: "rl-rec-dot" })
              : svgIcon("record", 15),
            recBtnText,
            !state.reproRecording && layout.showKbd
              ? el("span", { class: "rl-kbd", text: formatHotkey(hk.repro || "b") })
              : null,
          ]
        ),
      ]
    );

    const ledgerBtn = el(
      "button",
      {
        class: `rl-tool-btn has-count${ledgerOpen ? " is-passive" : ""}`,
        type: "button",
        title: `${t("toolLedger", "Pin Ledger")} (${formatHotkey(hk.ledger)})`,
        "aria-label": `${t("toolLedger", "Pin Ledger")} (${openCount})`,
        "aria-pressed": String(Boolean(ledgerOpen)),
        onClick: () => actions.toggleLedger(),
      },
      [svgIcon("ledger", 15), el("span", { class: "rl-count", text: String(openCount) })]
    );

    vpAnchorBtn = toolBtn({
      icon: "viewport",
      iconOnly: !layout.showVpTagText,
      label: layout.showVpTagText ? vpShortTag : "",
      passive: Boolean(viewportWidth || envActive || state.viewportMenuOpen),
      title: `${t("simStudioTitle", "States & WCAG Simulator")} (${formatHotkey(hk.states || "s")})`,
      onClick: () => actions.toggleEnvMenu(),
    });
    if (!layout.showVpTagText && (viewportWidth || envActive)) {
      vpAnchorBtn.appendChild(el("span", { class: "rl-tool-dot", "aria-hidden": "true" }));
    }

    const minBtn = toolBtn({
      icon: "minimize",
      iconOnly: true,
      title: t("toolbarHideTitle", "Hide toolbar"),
      onClick: () => actions.setMinimized(true),
    });

    if (layout.showGrip) {
      dockEl.appendChild(grip);
    }
    dockEl.appendChild(brand);
    dockEl.appendChild(primaryTrack);

    if (!layout.useOverflowMenu) {
      const groupBtn = toolBtn({
        icon: "group",
        iconOnly: true,
        active: mode === "group",
        title: `${t("toolGroup", "Multi-element group")} (${formatHotkey(hk.group)})`,
        onClick: () => actions.toggleMode("group"),
      });
      const rulerBtn = toolBtn({
        icon: "ruler",
        iconOnly: true,
        passive: rulerOn,
        title: `${t("toolRuler", "Optical Box-Model Ruler")} (${formatHotkey(hk.ruler)})`,
        onClick: () => actions.toggleRuler(),
      });
      const auditBtn = toolBtn({
        icon: "audit",
        iconOnly: true,
        active: mode === "audit",
        title: `${t("toolAudit", "Page A11y & Overflow Audit")} (${formatHotkey(hk.audit)})`,
        onClick: () => actions.toggleMode("audit"),
      });
      const refBtn = toolBtn({
        icon: "layers",
        iconOnly: true,
        active: Boolean(state.referenceOpen || mode === "reference-snap"),
        passive: Boolean(!state.referenceOpen && state.referenceActive),
        title: `${t("toolReference", "Figma / Reference Overlay (Onion-Skin)")} (${formatHotkey(hk.reference || "o")})`,
        onClick: () => actions.toggleReferenceOverlay(),
      });
      if (state.referenceActive) {
        refBtn.classList.add("has-ref-active");
      }
      const diffBtn =
        baselineCount > 0
          ? el(
              "button",
              {
                class: `rl-tool-btn has-count has-diff-ready${activeDiffId ? " is-active" : ""}`,
                type: "button",
                title: t("toolVisualDiff", "Before / After Visual Diff ({n} baseline)", { n: baselineCount }),
                "aria-label": t("toolVisualDiff", "Before / After Visual Diff ({n} baseline)", { n: baselineCount }),
                "aria-pressed": String(Boolean(activeDiffId)),
                onClick: () => actions.toggleVisualDiff(),
              },
              [svgIcon("compare", 15), el("span", { class: "rl-count is-diff", text: String(baselineCount) })]
            )
          : null;
      const themeIcon =
        settings.theme === "light" ? "themeLight" : settings.theme === "hc" ? "themeHc" : "themeDark";
      const themeBtn = toolBtn({
        icon: themeIcon,
        iconOnly: true,
        title: t("toolThemeCycle", "Theme: {theme} (click to cycle)", {
          theme: themeDisplayName(settings.theme),
        }),
        onClick: () => actions.cycleTheme(),
      });
      const hideBtn = toolBtn({
        icon: pinsHidden ? "eyeOff" : "eye",
        iconOnly: true,
        passive: pinsHidden,
        title: `${t("eyeTitle", "Show/hide pins")} (${formatHotkey(hk.hidePins)})`,
        onClick: () => actions.togglePinsHidden(),
      });

      dockEl.appendChild(el("span", { class: "rl-divider" }));
      dockEl.appendChild(groupBtn);
      dockEl.appendChild(rulerBtn);
      dockEl.appendChild(auditBtn);
      dockEl.appendChild(refBtn);
      dockEl.appendChild(ledgerBtn);
      if (diffBtn) dockEl.appendChild(diffBtn);
      dockEl.appendChild(el("span", { class: "rl-divider" }));
      dockEl.appendChild(vpAnchorBtn);
      dockEl.appendChild(themeBtn);
      dockEl.appendChild(hideBtn);
      dockEl.appendChild(minBtn);
    } else {
      const overflowAct = getOverflowActivity({
        mode,
        rulerOn,
        referenceOpen: state.referenceOpen,
        referenceActive: state.referenceActive,
        pinsHidden,
        activeDiffId,
        baselineCount,
      });
      moreAnchorBtn = el(
        "button",
        {
          class: `rl-tool-btn is-icon rl-more-btn${state.moreMenuOpen || overflowAct.hasActiveTool ? " is-passive" : ""}`,
          type: "button",
          title: t("dockMoreToolsTitle", "More Tools"),
          "aria-label": t("dockMoreToolsTitle", "More Tools"),
          "aria-expanded": String(Boolean(state.moreMenuOpen)),
          onClick: () => actions.toggleMoreMenu(),
        },
        [
          svgIcon("more", 15),
          overflowAct.hasActiveTool || overflowAct.hasPendingDiff
            ? el("span", {
                class: `rl-tool-dot${!overflowAct.hasActiveTool && overflowAct.hasPendingDiff ? " is-diff" : ""}`,
                "aria-hidden": "true",
              })
            : null,
        ]
      );

      dockEl.appendChild(ledgerBtn);
      dockEl.appendChild(vpAnchorBtn);
      dockEl.appendChild(moreAnchorBtn);
      dockEl.appendChild(minBtn);
    }
  }

  function render() {
    if (destroyed || magnetic.isDragging()) return;
    const state = store.getState();
    const { settings, mode, rulerOn, pinsHidden, minimized, pins, baselines, activeDiffId, ledgerOpen, viewportWidth } = state;
    const openCount = pins.filter((p) => !p.resolved && p.kind !== "draw").length;
    const baselineCount = Array.isArray(baselines) ? baselines.length : 0;

    dockEl.setAttribute("aria-label", t("toolbarAria", "Redline Atelier Toolbar"));

    if (minimized) {
      hudRefs = null;
      dockRecTimerEl = null;
      lastDockRenderKey = "";
      lastResolvedTier = "";
      lastLayoutVw = 0;
      wrap.style.display = "none";
      closeMenus();
      clear(puck);
      puck.style.display = "flex";
      puck.setAttribute("title", t("toolbarHiddenTitle", "Show toolbar"));
      puck.appendChild(el("span", { class: "rl-brand-mark" }, [svgIcon("brand", 13)]));
      puck.appendChild(el("span", { text: "Redline" }));
      if (openCount > 0) {
        puck.appendChild(el("span", { class: "rl-count", text: String(openCount) }));
      }
      return;
    }

    puck.style.display = "none";
    wrap.style.display = "flex";
    wrap.dataset.dock = settings.dock;

    const envActive = isEnvSimActive(state.envSim);
    const vpShortTag = state.envSim?.zoom > 1
      ? `${Math.round(state.envSim.zoom * 100)}%`
      : state.envSim?.textSpacing
        ? "1.4.12"
        : state.envSim?.colorScheme && state.envSim.colorScheme !== "auto"
          ? state.envSim.colorScheme === "dark" ? t("simSchemeDark", "Dark") : t("simSchemeLight", "Light")
          : viewportWidth
            ? `${viewportWidth}`
            : "";

    const primaryLabels = [
      t("commentTool", "Comment"),
      t("adjustTool", "Style"),
      t("drawTool", "Draw"),
      t("reproTool", "Repro"),
    ];
    const vw = getViewportWidth();
    const layoutArgs = {
      viewportWidth: vw,
      primaryLabels,
      hasDiff: baselineCount > 0,
      vpTag: vpShortTag,
      isRecording: Boolean(state.reproRecording),
      edgeMargin: vw <= 680 ? 12 : 20,
    };
    const nominalLayout = resolveDockLayout(layoutArgs);
    const isCornerDocked =
      !nominalLayout.centerHorizontalDock &&
      (settings.dock.endsWith("-left") || settings.dock.endsWith("-right"));
    const maxAllowed = Math.max(240, vw - (isCornerDocked ? 32 : 20));

    const dockKey = JSON.stringify([
      nominalLayout.tier,
      nominalLayout.compactMobile,
      nominalLayout.centerHorizontalDock,
      settings.dock,
      settings.theme,
      settings.language,
      settings.hotkeys,
      mode,
      rulerOn,
      pinsHidden,
      openCount,
      baselineCount,
      activeDiffId,
      ledgerOpen,
      viewportWidth,
      state.viewportMenuOpen,
      state.moreMenuOpen,
      state.reproRecording,
      state.referenceOpen,
      state.referenceActive,
      state.referenceLocked,
      state.envSim,
      state.envSchemeRules,
      state.envReflow?.clippedCount || 0,
      state.envReflow?.horizontalOverflowPx || 0,
    ]);

    const cacheStillValid =
      dockKey === lastDockRenderKey &&
      dockEl.childElementCount > 0 &&
      !measureDockOverflow(maxAllowed) &&
      (lastResolvedTier === nominalLayout.tier || vw <= lastLayoutVw);

    if (cacheStillValid) {
      renderRibbon(state);
      if (state.reproRecording && dockRecTimerEl) {
        dockRecTimerEl.textContent = `${((state.reproElapsedMs || 0) / 1000).toFixed(1)}s`;
      }
      const activeLayout =
        lastResolvedTier && lastResolvedTier !== nominalLayout.tier
          ? resolveDockLayout({ ...layoutArgs, forcedTier: lastResolvedTier })
          : nominalLayout;
      if (!activeLayout.useOverflowMenu && state.moreMenuOpen) {
        closeMoreMenu();
        store.setState({ moreMenuOpen: false });
        return;
      }
      if (state.viewportMenuOpen) renderVpMenu(state);
      if (state.moreMenuOpen) renderMoreMenu(state, activeLayout);
      return;
    }

    let layout = nominalLayout;
    applyDockLayoutAttrs(layout);
    populateDockContents(state, layout, { openCount, baselineCount, envActive, vpShortTag });

    // Measured-DOM zero-clipping guard: if actual rendered width (e.g. fallback system font
    // under strict site CSP or OS text scaling) still exceeds the visible pane, step down tiers.
    for (let guard = 0; guard < 4; guard += 1) {
      const corner =
        !layout.centerHorizontalDock &&
        (settings.dock.endsWith("-left") || settings.dock.endsWith("-right"));
      const allowed = Math.max(240, vw - (corner ? 32 : 20));
      if (!measureDockOverflow(allowed)) break;
      const steppedTier = nextCompactTier(layout.tier);
      if (steppedTier) {
        layout = resolveDockLayout({ ...layoutArgs, forcedTier: steppedTier });
        applyDockLayoutAttrs(layout);
        populateDockContents(state, layout, { openCount, baselineCount, envActive, vpShortTag });
      } else if (!layout.compactMobile) {
        layout = { ...layout, compactMobile: true, centerHorizontalDock: true };
        applyDockLayoutAttrs(layout);
        break;
      } else {
        break;
      }
    }

    lastDockRenderKey = dockKey;
    lastResolvedTier = layout.tier;
    lastLayoutVw = vw;

    // Auto-close overflow tray if viewport expanded past mobile tier
    if (!layout.useOverflowMenu && state.moreMenuOpen) {
      closeMoreMenu();
      store.setState({ moreMenuOpen: false });
      return;
    }

    renderRibbon(state);
    renderVpMenu(state);
    renderMoreMenu(state, layout);
  }

  function toolBtn({ icon, label, kbd, iconOnly, active, passive, title, onClick }) {
    const classes = ["rl-tool-btn"];
    if (iconOnly) classes.push("is-icon");
    if (active) classes.push("is-active");
    else if (passive) classes.push("is-passive");

    return el(
      "button",
      {
        class: classes.join(" "),
        type: "button",
        title: title || label || "",
        "aria-label": title || label || icon,
        "aria-pressed": String(Boolean(active || passive)),
        onClick,
      },
      [
        svgIcon(icon, 15),
        !iconOnly && label ? el("span", { class: "rl-btn-text", text: label }) : null,
        !iconOnly && kbd ? el("span", { class: "rl-kbd", text: kbd }) : null,
      ]
    );
  }

  const resizeScheduler = createFrameScheduler(() => {
    render();
  });
  const onViewportResize = () => {
    if (!destroyed) resizeScheduler.schedule();
  };
  let resizeObserver = null;
  if (typeof window !== "undefined") {
    window.addEventListener("resize", onViewportResize, { passive: true });
    window.visualViewport?.addEventListener?.("resize", onViewportResize, { passive: true });
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(onViewportResize);
      if (root instanceof Element) resizeObserver.observe(root);
      if (document.documentElement) resizeObserver.observe(document.documentElement);
    }
    if (document.fonts?.ready && typeof document.fonts.ready.then === "function") {
      document.fonts.ready.then(onViewportResize).catch(() => {});
    }
  }

  const unsub = store.subscribe(render);
  render();

  return {
    render,
    closeVpMenu: closeMenus,
    animateDockTo: (target) => magnetic.animateDockTo(target),
    isDragging: () => magnetic.isDragging(),
    destroy() {
      destroyed = true;
      resizeScheduler.cancel();
      if (resizeObserver) {
        resizeObserver.disconnect();
        resizeObserver = null;
      }
      if (typeof window !== "undefined") {
        window.removeEventListener("resize", onViewportResize);
        window.visualViewport?.removeEventListener?.("resize", onViewportResize);
      }
      magnetic.destroy();
      unsub();
      closeMenus();
      wrap.remove();
      puck.remove();
    },
  };
}

  exports.createDock = createDock;
  };

  __mods["ui/pins.js"] = function(__req, exports) {
const { el, clear } = __req("ui/dom-builder.js");
const { locate, quickLabel, cssPath } = __req("core/dom.js");
const { pickPointAt } = __req("core/capture.js");
const { clusterEdgePins } = __req("core/geometry.js");
const { createFrameScheduler } = __req("core/raf.js");

function createPinsLayer(root, { store, t, actions }) {
  const tr = typeof t === "function" ? t : (_k, fb) => fb || _k;
  const layer = el("div", { class: "rl-pins-layer" });
  const spotlightEl = el("div", { class: "rl-spotlight", style: { display: "none" } });
  const pinsWrap = el("div");
  const compassWrap = el("div");
  const previewCard = el("div", { class: "rl-pin-preview", style: { display: "none" } });

  layer.appendChild(spotlightEl);
  layer.appendChild(pinsWrap);
  layer.appendChild(compassWrap);
  layer.appendChild(previewCard);
  root.appendChild(layer);

  function resolvePinTarget(pin) {
    if (!pin) return null;
    if (pin.selector) {
      const found = locate(pin.selector);
      if (found) return found;
    }
    return null;
  }

  function pinCoords(pin) {
    const target = resolvePinTarget(pin);
    if (target) {
      const r = target.getBoundingClientRect();
      const rx = Number.isFinite(pin.relX) ? pin.relX : 0.92;
      const ry = Number.isFinite(pin.relY) ? pin.relY : 0.12;
      return {
        x: r.left + r.width * rx,
        y: r.top + r.height * ry,
        rect: r,
        target,
      };
    }
    return {
      x: (pin.pageX ?? 100) - (window.scrollX || 0),
      y: (pin.pageY ?? 100) - (window.scrollY || 0),
      rect: null,
      target: null,
    };
  }

  function showPreview(pin, x, y) {
    clear(previewCard);
    const title = pin.label || pin.selector || `#${pin.index || ""}`;
    const body =
      pin.comment ||
      (Array.isArray(pin.changes) && pin.changes.length
        ? tr("cssChangesCount", "{n} CSS change(s)", { n: pin.changes.length })
        : pin.kind === "group"
        ? tr("groupedElementsCount", "{n} elements grouped", { n: (pin.selectors || []).length })
        : tr("annotationPinLabel", "Annotation pin"));

    previewCard.appendChild(el("div", { class: "rl-pin-preview-title", text: title }));
    previewCard.appendChild(el("div", { class: "rl-pin-preview-body", text: body }));
    if (pin.repro) {
      const rs = pin.repro.summary || {};
      const dur = ((pin.repro.durationMs || 0) / 1000).toFixed(1);
      previewCard.appendChild(
        el("div", {
          class: "rl-pin-preview-repro",
          text: `REC ${dur}s · ${rs.interactions || 0} act${rs.consoleErrors ? ` · ${rs.consoleErrors} err` : ""}${rs.failedRequests ? ` · ${rs.failedRequests} 4xx/5xx` : ""}`,
        })
      );
    }
    previewCard.style.display = "block";

    const pw = 230;
    const left = Math.max(10, Math.min(window.innerWidth - pw - 10, x + 16));
    const top = Math.max(10, Math.min(window.innerHeight - 76, y - 42));
    previewCard.style.left = `${Math.round(left)}px`;
    previewCard.style.top = `${Math.round(top)}px`;
  }

  function hidePreview() {
    previewCard.style.display = "none";
  }

  function startPinDrag(ev, pin, btn) {
    if (ev.button !== 0) return;
    const startX = ev.clientX;
    const startY = ev.clientY;
    let moved = false;

    const onMove = (mEv) => {
      if (!moved && Math.hypot(mEv.clientX - startX, mEv.clientY - startY) < 6) return;
      moved = true;
      hidePreview();
      btn.style.left = `${Math.round(mEv.clientX)}px`;
      btn.style.top = `${Math.round(mEv.clientY)}px`;
    };

    const onUp = (uEv) => {
      window.removeEventListener("pointermove", onMove, true);
      window.removeEventListener("pointerup", onUp, true);
      if (!moved) {
        actions.selectPin(pin.id);
        return;
      }
      const nextTarget = pickPointAt(uEv.clientX, uEv.clientY);
      if (nextTarget) {
        const r = nextTarget.getBoundingClientRect();
        const relX = r.width > 0 ? Math.max(0.05, Math.min(0.98, (uEv.clientX - r.left) / r.width)) : 0.5;
        const relY = r.height > 0 ? Math.max(0.05, Math.min(0.95, (uEv.clientY - r.top) / r.height)) : 0.5;
        actions.reanchorPin(pin.id, {
          selector: cssPath(nextTarget),
          label: quickLabel(nextTarget),
          relX,
          relY,
          pageX: Math.round(uEv.clientX + (window.scrollX || 0)),
          pageY: Math.round(uEv.clientY + (window.scrollY || 0)),
        });
      }
    };

    window.addEventListener("pointermove", onMove, true);
    window.addEventListener("pointerup", onUp, true);
  }

  function render() {
    const state = store.getState();
    clear(pinsWrap);
    clear(compassWrap);
    hidePreview();

    if (state.pinsHidden || state.minimized) {
      spotlightEl.style.display = "none";
      return;
    }

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const offscreen = [];

    if (state.spotlightPinId) {
      const spPin = state.pins.find((p) => p.id === state.spotlightPinId);
      const spPos = spPin ? pinCoords(spPin) : null;
      if (spPos && spPos.rect) {
        spotlightEl.style.display = "block";
        spotlightEl.style.left = `${Math.round(spPos.rect.left - 6)}px`;
        spotlightEl.style.top = `${Math.round(spPos.rect.top - 6)}px`;
        spotlightEl.style.width = `${Math.round(spPos.rect.width + 12)}px`;
        spotlightEl.style.height = `${Math.round(spPos.rect.height + 12)}px`;
      } else {
        spotlightEl.style.display = "none";
      }
    } else {
      spotlightEl.style.display = "none";
    }

    state.pins.forEach((pin, i) => {
      if (pin.kind === "draw") return;
      const num = pin.index || i + 1;
      const pos = pinCoords(pin);
      const inView = pos.x >= 8 && pos.x <= vw - 8 && pos.y >= 8 && pos.y <= vh - 8;

      if (!inView) {
        offscreen.push({ pin, num, x: pos.x, y: pos.y });
        return;
      }

      const cls = ["rl-pin"];
      if (pin.kind === "style") cls.push("is-style");
      if (pin.kind === "group") cls.push("is-group");
      if (pin.resolved) cls.push("is-resolved");
      if (pin.repro) cls.push("has-repro");
      if (state.selectedPinId === pin.id) cls.push("is-selected");

      const btn = el("button", {
        class: cls.join(" "),
        type: "button",
        "aria-label": tr("pinAriaLabel", "Pin {n}: {label}", { n: num, label: pin.label || pin.selector || "" }),
        style: {
          left: `${Math.round(pos.x)}px`,
          top: `${Math.round(pos.y)}px`,
        },
        onMouseenter: () => showPreview(pin, pos.x, pos.y),
        onMouseleave: hidePreview,
      }, [
        el("span", { class: "rl-pin-head" }, [
          el("span", { class: "rl-pin-num", text: String(num) }),
        ]),
      ]);

      btn.addEventListener("pointerdown", (ev) => startPinDrag(ev, pin, btn));
      pinsWrap.appendChild(btn);
    });

    const clusters = clusterEdgePins(offscreen, { width: vw, height: vh });
    for (const cluster of clusters) {
      const arrow =
        cluster.side === "top"
          ? "↑"
          : cluster.side === "bottom"
          ? "↓"
          : cluster.side === "left"
          ? "←"
          : "→";
      const firstPin = cluster.pins[0];
      const label =
        cluster.pins.length === 1
          ? `${arrow} #${firstPin.index || 1}`
          : `${arrow} ${tr("pinsCount", "{n} pins", { n: cluster.pins.length })}`;

      compassWrap.appendChild(
        el("button", {
          class: "rl-compass",
          type: "button",
          text: label,
          style: {
            left: `${Math.round(cluster.x)}px`,
            top: `${Math.round(cluster.y)}px`,
          },
          onClick: () => actions.jumpToPin(firstPin.id),
        })
      );
    }
  }

  const renderScheduler = createFrameScheduler(render, 60);

  function scheduleRender() {
    const state = store.getState();
    if (state.pinsHidden || state.minimized || !state.pins.some((p) => p.kind !== "draw")) return;
    renderScheduler.schedule();
  }

  window.addEventListener("scroll", scheduleRender, { passive: true, capture: true });
  window.addEventListener("resize", scheduleRender, { passive: true });
  const unsub = store.subscribe(() => {
    renderScheduler.cancel();
    render();
  });
  render();

  return {
    render,
    destroy() {
      unsub();
      renderScheduler.cancel();
      window.removeEventListener("scroll", scheduleRender, { capture: true });
      window.removeEventListener("resize", scheduleRender);
      layer.remove();
    },
  };
}

  exports.createPinsLayer = createPinsLayer;
  };

  __mods["ui/pin-ledger.js"] = function(__req, exports) {
const { el, clear, svgIcon } = __req("ui/dom-builder.js");
const { locate } = __req("core/dom.js");
const { formatSourceSummary } = __req("core/component-source.js");
const { findBaselineForPin } = __req("core/baseline-diff.js");
const { formatSimStateSummary } = __req("core/state-simulator.js");

function createPinLedger(root, { store, t, actions }) {
  let drawerEl = null;

  function close() {
    if (drawerEl) {
      drawerEl.remove();
      drawerEl = null;
    }
  }

  function render() {
    const state = store.getState();
    if (!state.ledgerOpen || state.minimized) {
      close();
      return;
    }

    if (!drawerEl) {
      drawerEl = el("aside", { class: "rl-drawer", role: "region", "aria-label": t("ledgerTitle", "Pin Ledger") });
      root.appendChild(drawerEl);
    }

    clear(drawerEl);

    const allPins = (state.pins || []).filter((p) => p.kind !== "draw");
    const openPins = allPins.filter((p) => !p.resolved);
    const resolvedPins = allPins.filter((p) => p.resolved);
    const baselines = Array.isArray(state.baselines) ? state.baselines : [];
    const filter = state.ledgerFilter || "all";
    const visible =
      filter === "open" ? openPins : filter === "resolved" ? resolvedPins : allPins;

    const head = el("div", { class: "rl-drawer-head" }, [
      el("div", { class: "rl-drawer-title" }, [
        svgIcon("ledger", 16),
        el("span", { text: t("ledgerTitle", "Pin Ledger") }),
        el("span", { class: "rl-mono", style: { fontSize: "12px", color: "var(--rl-text-dim)" }, text: `${openPins.length}/${allPins.length}` }),
      ]),
      el("div", { class: "rl-pop-actions" }, [
        el("button", {
          class: "rl-icon-btn",
          type: "button",
          title: t("close", "Close"),
          onClick: () => store.setState({ ledgerOpen: false }),
        }, [svgIcon("close", 15)]),
      ]),
    ]);

    const tabs = el("div", { class: "rl-drawer-tabs", role: "tablist" }, [
      filterTab("all", `${t("all", "All")} (${allPins.length})`, filter),
      filterTab("open", `${t("open", "Open")} (${openPins.length})`, filter),
      filterTab("resolved", `${t("resolvedStatus", "Resolved")} (${resolvedPins.length})`, filter),
      filterTab("baselines", `${t("diffTabBaselines", "Diffs")} (${baselines.length})`, filter),
    ]);

    const body = el("div", { class: "rl-drawer-body" });

    if (filter === "baselines") {
      if (!baselines.length) {
        body.appendChild(
          el("div", { class: "rl-empty-state" }, [
            svgIcon("compare", 22),
            el("div", { style: { fontWeight: "600", color: "var(--rl-text)" }, text: t("diffEmptyTitle", "No saved baselines yet") }),
            el("div", { style: { fontSize: "12px" }, text: t("diffEmptyHint", "Drop a pin or style edit to save a Before snapshot automatically. After reload, compare Before vs After live.") }),
          ])
        );
      } else {
        for (const base of baselines) {
          const isCurrent = state.activeDiffId === base.id;
          const srcText = formatSourceSummary(base.source) || (base.component ? `<${base.component}>` : "");
          const capturedTime = base.capturedAt ? new Date(base.capturedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "";
          const item = el(
            "div",
            {
              class: `rl-list-item${isCurrent ? " is-selected" : ""}`,
              onMouseenter: () => {
                const target = base.selector ? locate(base.selector) : null;
                if (target) actions.highlightElement(target);
              },
              onMouseleave: () => actions.clearHighlight(),
            },
            [
              el("div", { class: "rl-baseline-card" }, [
                base.thumbUrl || base.dataUrl
                  ? el("img", {
                      class: "rl-baseline-thumb",
                      src: base.thumbUrl || base.dataUrl,
                      alt: t("diffBeforeAlt", "Before baseline snapshot"),
                    })
                  : null,
                el("div", { class: "rl-baseline-info" }, [
                  el("div", { class: "rl-list-top" }, [
                    el("span", {
                      style: {
                        fontSize: "12.5px",
                        fontWeight: "600",
                        color: "var(--rl-text)",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      },
                      text: base.label || base.selector || t("pseudoElement", "Element"),
                    }),
                    el("div", { class: "rl-pop-actions" }, [
                      el("button", {
                        class: "rl-icon-btn",
                        type: "button",
                        title: t("diffAcceptTitle", "Mark fix verified and clear baseline"),
                        onClick: () => actions.acceptBaseline(base.id),
                      }, [svgIcon("check", 14)]),
                      el("button", {
                        class: "rl-icon-btn is-danger",
                        type: "button",
                        title: t("delete", "Delete"),
                        onClick: () => actions.deleteBaseline(base.id),
                      }, [svgIcon("trash", 14)]),
                    ]),
                  ]),
                  srcText ? el("div", { class: "rl-list-source", title: base.source?.location || srcText, text: srcText }) : null,
                  base.comment ? el("div", { class: "rl-list-text", text: base.comment }) : null,
                ]),
              ]),
              el("div", { class: "rl-list-foot" }, [
                el("span", {
                  class: "rl-mono",
                  text: `${base.elWidth || base.width}×${base.elHeight || base.height}px${capturedTime ? ` · ${capturedTime}` : ""}`,
                }),
                el("button", {
                  class: `rl-btn is-sm${isCurrent ? "" : " is-primary"}`,
                  type: "button",
                  onClick: () => {
                    if (isCurrent) {
                      actions.closeVisualDiff();
                    } else {
                      store.setState({ ledgerOpen: false });
                      actions.openVisualDiff(base.id);
                    }
                  },
                }, [svgIcon("compare", 13), el("span", { text: isCurrent ? t("close", "Close") : t("diffCompare", "Compare") })]),
              ]),
            ]
          );
          body.appendChild(item);
        }
      }
    } else if (!visible.length) {
      body.appendChild(
        el("div", { class: "rl-empty-state" }, [
          svgIcon("comment", 22),
          el("div", { style: { fontWeight: "600", color: "var(--rl-text)" }, text: t("ledgerEmpty", "No pins in this view") }),
          el("div", { style: { fontSize: "12px" }, text: t("ledgerEmptyHint", "Press C to annotate any element or V to record live CSS edits.") }),
        ])
      );
    } else {
      visible.forEach((pin, idx) => {
        const num = pin.index || idx + 1;
        const idxCls = ["rl-list-idx"];
        if (pin.resolved) idxCls.push("is-resolved");
        else if (pin.kind === "style") idxCls.push("is-style");
        const matchedBaseline = findBaselineForPin(baselines, pin);

        const summary =
          pin.comment ||
          (Array.isArray(pin.changes) && pin.changes.length
            ? pin.changes.map((c) => `${c.prop}: ${c.after}`).slice(0, 2).join(" · ")
            : pin.kind === "group"
            ? t("groupedElementsCount", "{n} elements grouped", { n: (pin.selectors || []).length })
            : t("annotationFallback", "Annotation"));

        const item = el("div", {
          class: `rl-list-item${state.selectedPinId === pin.id ? " is-selected" : ""}`,
          onMouseenter: () => {
            const target = pin.selector ? locate(pin.selector) : null;
            if (target) actions.highlightElement(target);
          },
          onMouseleave: () => actions.clearHighlight(),
        }, [
          el("div", { class: "rl-list-top" }, [
            el("button", {
              class: "rl-list-label",
              type: "button",
              onClick: () => actions.jumpToPin(pin.id),
            }, [
              el("span", { class: idxCls.join(" "), text: String(num) }),
              el("span", {
                style: { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
                text: pin.label || pin.selector || t("pseudoElement", "Element"),
              }),
            ]),
            el("div", { class: "rl-pop-actions" }, [
              el("button", {
                class: `rl-icon-btn${pin.resolved ? " is-active" : ""}`,
                type: "button",
                title: pin.resolved ? t("reopen", "Reopen") : t("resolve", "Resolve"),
                onClick: () => actions.toggleResolvePin(pin.id),
              }, [svgIcon("check", 14)]),
              el("button", {
                class: "rl-icon-btn is-danger",
                type: "button",
                title: t("delete", "Delete"),
                onClick: () => actions.deletePin(pin.id),
              }, [svgIcon("trash", 14)]),
            ]),
          ]),
          (() => {
            const srcText = formatSourceSummary(pin.source) || (pin.component ? `<${pin.component}>` : "");
            return srcText
              ? el("div", { class: "rl-list-source", title: pin.source?.location || srcText, text: srcText })
              : null;
          })(),
          el("div", { class: "rl-list-text", text: summary }),
          pin.reference
            ? (() => {
                const d = pin.reference.delta;
                const fmt = (n) => (n > 0 ? `+${n}` : `${n}`);
                const deltaStr = d ? ` · Δ${fmt(d.dx)},${fmt(d.dy)}px` : "";
                return el("div", { class: "rl-ref-ledger-tag" }, [
                  svgIcon("layers", 12),
                  el("span", { text: `${pin.reference.name}${deltaStr}` }),
                ]);
              })()
            : null,
          (() => {
            const simText = formatSimStateSummary(pin.simState);
            return simText
              ? el("div", { class: "rl-sim-ledger-tag" }, [
                  svgIcon("viewport", 12),
                  el("span", { text: simText }),
                ])
              : null;
          })(),
          pin.repro
            ? (() => {
                const rs = pin.repro.summary || {};
                const dur = ((pin.repro.durationMs || 0) / 1000).toFixed(1);
                const issues = (rs.consoleErrors || 0) + (rs.failedRequests || 0);
                return el("div", { class: `rl-repro-ledger-tag${issues > 0 ? " has-issues" : ""}` }, [
                  svgIcon(pin.repro.clip ? "video" : "activity", 12),
                  el("span", {
                    text: `${dur}s · ${rs.interactions || 0} act${rs.consoleErrors ? ` · ${rs.consoleErrors} err` : ""}${rs.failedRequests ? ` · ${rs.failedRequests} net` : ""}`,
                  }),
                ]);
              })()
            : null,
          el("div", { class: "rl-list-foot" }, [
            el("span", {
              class: "rl-mono",
              text: `${t(
                pin.kind === "style" ? "pinKindStyle" : pin.kind === "group" ? "pinKindGroup" : "pinKindComment",
                pin.kind || "comment"
              )}${pin.changes?.length ? ` · ${pin.changes.length} Δ` : ""}`,
            }),
            el("div", { style: { display: "flex", alignItems: "center", gap: "4px" } }, [
              matchedBaseline
                ? el("button", {
                    class: "rl-btn is-ghost is-sm",
                    type: "button",
                    title: t("diffCompareBeforeAfter", "Compare Before / After"),
                    onClick: () => {
                      store.setState({ ledgerOpen: false });
                      actions.openVisualDiff(matchedBaseline.id);
                    },
                  }, [svgIcon("compare", 12), el("span", { text: t("diffShort", "Diff") })])
                : null,
              el("button", {
                class: "rl-btn is-ghost is-sm",
                type: "button",
                text: t("inspect", "Inspect"),
                onClick: () => actions.jumpToPin(pin.id),
              }),
            ]),
          ]),
        ]);

        body.appendChild(item);
      });
    }

    drawerEl.appendChild(head);
    drawerEl.appendChild(tabs);
    drawerEl.appendChild(body);
  }

  function filterTab(id, label, current) {
    return el("button", {
      class: `rl-filter-tab${current === id ? " is-active" : ""}`,
      type: "button",
      role: "tab",
      "aria-selected": String(current === id),
      text: label,
      onClick: () => store.setState({ ledgerFilter: id }),
    });
  }

  const unsub = store.subscribe(render);
  render();

  return {
    render,
    close,
    destroy() {
      unsub();
      close();
    },
  };
}

  exports.createPinLedger = createPinLedger;
  };

  __mods["ui/repro-card.js"] = function(__req, exports) {
const { el, clear, svgIcon, copyText } = __req("ui/dom-builder.js");
const { formatReproOffset, formatReproMarkdown, summarizeRepro } = __req("core/repro-recorder.js");

function isIssueEvent(ev) {
  if (!ev) return false;
  if (ev.kind === "error") return true;
  if (ev.kind === "console" && (ev.level === "error" || ev.level === "warn")) return true;
  if (ev.kind === "network" && ev.failed) return true;
  return false;
}

function isActionEvent(ev) {
  if (!ev) return false;
  return (
    ev.kind === "click" ||
    ev.kind === "dblclick" ||
    ev.kind === "hover" ||
    ev.kind === "scroll" ||
    ev.kind === "input" ||
    ev.kind === "key" ||
    ev.kind === "mutation"
  );
}

function badgeMetaForEvent(ev) {
  if (ev.kind === "network") {
    const code = ev.status ? String(ev.status) : "ERR";
    return {
      text: `NET ${code}`,
      tone: ev.failed ? "is-net-fail" : "is-net",
    };
  }
  if (ev.kind === "error" || (ev.kind === "console" && ev.level === "error")) {
    return { text: "ERR", tone: "is-error" };
  }
  if (ev.kind === "console" && ev.level === "warn") {
    return { text: "WARN", tone: "is-warn" };
  }
  if (ev.kind === "click" || ev.kind === "dblclick") {
    return { text: ev.kind === "dblclick" ? "DBL" : "CLICK", tone: "is-action" };
  }
  if (ev.kind === "hover") return { text: "HOVER", tone: "is-subtle" };
  if (ev.kind === "scroll") return { text: "SCROLL", tone: "is-subtle" };
  if (ev.kind === "mutation") return { text: "DOM", tone: "is-dom" };
  if (ev.kind === "input") return { text: "INPUT", tone: "is-action" };
  if (ev.kind === "key") return { text: "KEY", tone: "is-subtle" };
  return { text: String(ev.kind || "EV").toUpperCase().slice(0, 6), tone: "is-subtle" };
}

function eventBodyText(ev) {
  if (ev.kind === "network") {
    const dur = Number.isFinite(ev.durationMs) ? ` · ${Math.round(ev.durationMs)}ms` : "";
    const detail = ev.detail ? ` — ${ev.detail}` : "";
    return `${ev.method || "GET"} ${ev.url || ""}${dur}${detail}`;
  }
  if (ev.kind === "console" || ev.kind === "error") {
    return ev.detail || "Runtime error";
  }
  if (ev.kind === "scroll") {
    return ev.detail || `y=${Math.round(ev.scrollY || 0)}`;
  }
  if (ev.kind === "mutation") {
    const target = ev.label || ev.selector || "";
    return target ? `${ev.detail || "state changed"} · ${target}` : ev.detail || "state changed";
  }
  const target = ev.label || ev.selector || "";
  const extra = ev.detail ? ` · ${ev.detail}` : "";
  return `${target}${extra}`.trim() || ev.kind;
}

function formatBytes(bytes) {
  const n = Number(bytes) || 0;
  if (n <= 0) return "";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

function buildReproCard(repro, {
  t,
  compact = false,
  onCopy,
  onRemove,
  onRerecord,
  onHighlightSelector,
  onClearHighlight,
} = {}) {
  if (!repro || typeof repro !== "object") return null;
  const tr = typeof t === "function" ? t : (_k, fb) => fb || _k;
  const events = Array.isArray(repro.events) ? repro.events : [];
  const summary = repro.summary || summarizeRepro(events, repro.durationMs || 0);
  const durSec = ((repro.durationMs || summary.durationMs || 0) / 1000).toFixed(1);
  const clipSrc = repro.clip?.blobUrl || repro.clip?.dataUrl || repro.clip?.url || "";
  const keyframes = Array.isArray(repro.keyframes) ? repro.keyframes.filter((k) => k && k.thumbUrl) : [];

  const issueCount = events.filter(isIssueEvent).length;
  const actionCount = events.filter(isActionEvent).length;
  let activeFilter = issueCount > 0 && compact ? "issues" : "all";
  let selectedFrameIdx = keyframes.length > 0 ? keyframes.length - 1 : -1;

  const card = el("div", { class: `rl-repro-card${compact ? " is-compact" : ""}` });

  const modeBadgeText = clipSrc
    ? tr("reproModeClip", "Clip + Trace")
    : keyframes.length > 0
      ? tr("reproModeFrames", "Frames + Trace")
      : tr("reproModeTrace", "Trace");

  const headerActions = el("div", { class: "rl-repro-head-actions" }, [
    el(
      "button",
      {
        class: "rl-icon-btn",
        type: "button",
        title: tr("reproCopyTrace", "Copy repro timeline"),
        "aria-label": tr("reproCopyTrace", "Copy repro timeline"),
        onClick: async () => {
          const md = formatReproMarkdown(repro);
          await copyText(md);
          if (typeof onCopy === "function") onCopy(md);
        },
      },
      [svgIcon("copy", 13)]
    ),
    typeof onRerecord === "function"
      ? el(
          "button",
          {
            class: "rl-icon-btn",
            type: "button",
            title: tr("reproRerecord", "Record again"),
            "aria-label": tr("reproRerecord", "Record again"),
            onClick: () => onRerecord(),
          },
          [svgIcon("refresh", 13)]
        )
      : null,
    typeof onRemove === "function"
      ? el(
          "button",
          {
            class: "rl-icon-btn is-danger",
            type: "button",
            title: tr("reproRemove", "Remove micro-repro"),
            "aria-label": tr("reproRemove", "Remove micro-repro"),
            onClick: () => onRemove(),
          },
          [svgIcon("close", 13)]
        )
      : null,
  ]);

  const head = el("div", { class: "rl-repro-head" }, [
    el("div", { class: "rl-repro-title-row" }, [
      el("span", { class: "rl-repro-badge" }, [
        svgIcon(clipSrc ? "video" : "activity", 12),
        el("span", { text: `${durSec}s` }),
      ]),
      el("span", { class: "rl-repro-mode", text: modeBadgeText }),
    ]),
    headerActions,
  ]);
  card.appendChild(head);

  // Metric counters strip
  const stats = el("div", { class: "rl-repro-stats" }, [
    el("span", {
      class: "rl-repro-stat",
      text: tr("reproStatActions", "{n} actions", { n: summary.interactions || 0 }),
    }),
    summary.mutations > 0
      ? el("span", {
          class: "rl-repro-stat",
          text: tr("reproStatDom", "{n} DOM", { n: summary.mutations }),
        })
      : null,
    el("span", {
      class: `rl-repro-stat${summary.consoleErrors > 0 ? " is-danger" : ""}`,
      text: tr("reproStatErrors", "{n} err", { n: summary.consoleErrors || 0 }),
    }),
    el("span", {
      class: `rl-repro-stat${summary.failedRequests > 0 ? " is-danger" : ""}`,
      text: tr("reproStatNet", "{n} 4xx/5xx", { n: summary.failedRequests || 0 }),
    }),
  ]);
  card.appendChild(stats);

  // Tab Video Clip Player OR Interactive Keyframe Filmstrip
  if (clipSrc) {
    const sizeText = formatBytes(repro.clip?.sizeBytes);
    const videoEl = el("video", {
      class: "rl-repro-video",
      src: clipSrc,
      controls: true,
      playsinline: true,
      muted: true,
      preload: "metadata",
    });
    card.appendChild(
      el("div", { class: "rl-repro-media" }, [
        videoEl,
        sizeText
          ? el("div", { class: "rl-repro-media-meta", text: `WebM · ${durSec}s · ${sizeText}` })
          : null,
      ])
    );
  } else if (keyframes.length > 0) {
    const filmWrap = el("div", { class: "rl-repro-filmstrip-wrap" });
    const stageSlot = el("div", { class: "rl-repro-frame-stage" });
    const stripRow = el("div", { class: "rl-repro-filmstrip" });

    function renderFilmstrip() {
      clear(stageSlot);
      clear(stripRow);
      const activeFrame = keyframes[selectedFrameIdx] || keyframes[0];
      if (activeFrame) {
        stageSlot.appendChild(
          el("div", { class: "rl-repro-stage-inner" }, [
            el("img", {
              src: activeFrame.thumbUrl,
              alt: activeFrame.label || tr("reproKeyframeAlt", "Captured repro keyframe"),
            }),
            el("span", {
              class: "rl-repro-stage-tag",
              text: `${formatReproOffset(activeFrame.tMs)}${activeFrame.label ? ` · ${activeFrame.label}` : ""}`,
            }),
          ])
        );
      }
      if (keyframes.length > 1) {
        keyframes.forEach((kf, idx) => {
          stripRow.appendChild(
            el(
              "button",
              {
                class: `rl-repro-thumb${idx === selectedFrameIdx ? " is-active" : ""}`,
                type: "button",
                title: `${formatReproOffset(kf.tMs)} ${kf.label || ""}`.trim(),
                onClick: () => {
                  selectedFrameIdx = idx;
                  renderFilmstrip();
                },
              },
              [
                el("img", { src: kf.thumbUrl, alt: formatReproOffset(kf.tMs) }),
                el("span", { class: "rl-repro-thumb-ts", text: formatReproOffset(kf.tMs) }),
              ]
            )
          );
        });
      }
    }

    renderFilmstrip();
    filmWrap.appendChild(stageSlot);
    if (keyframes.length > 1) filmWrap.appendChild(stripRow);
    card.appendChild(filmWrap);
  }

  // Detected Race Conditions / Bug Anomalies
  if (Array.isArray(summary.anomalies) && summary.anomalies.length > 0) {
    const anomWrap = el("div", { class: "rl-repro-anomalies" }, [
      el("div", {
        class: "rl-repro-anomalies-title",
        text: tr("reproSignalsTitle", "Detected signals"),
      }),
      ...summary.anomalies.slice(0, 3).map((msg) =>
        el("div", { class: "rl-repro-anomaly-item", text: msg })
      ),
    ]);
    card.appendChild(anomWrap);
  }

  // Filterable Chronological Timeline
  const timelineWrap = el("div", { class: "rl-repro-timeline-wrap" });
  const filterRow = el("div", { class: "rl-repro-filters", role: "tablist" });
  const listEl = el("div", { class: "rl-repro-list" });

  function renderTimeline() {
    clear(filterRow);
    clear(listEl);

    const tabs = [
      { id: "all", label: `${tr("all", "All")} (${events.length})` },
      { id: "issues", label: `${tr("reproFilterIssues", "Errors & Net")} (${issueCount})` },
      { id: "actions", label: `${tr("reproFilterActions", "Actions")} (${actionCount})` },
    ];
    for (const tab of tabs) {
      filterRow.appendChild(
        el("button", {
          class: `rl-repro-filter${activeFilter === tab.id ? " is-active" : ""}`,
          type: "button",
          role: "tab",
          "aria-selected": String(activeFilter === tab.id),
          text: tab.label,
          onClick: () => {
            activeFilter = tab.id;
            renderTimeline();
          },
        })
      );
    }

    const filtered =
      activeFilter === "issues"
        ? events.filter(isIssueEvent)
        : activeFilter === "actions"
          ? events.filter(isActionEvent)
          : events;

    if (!filtered.length) {
      listEl.appendChild(
        el("div", {
          class: "rl-repro-empty",
          text: tr("reproTimelineEmpty", "No events in this filter."),
        })
      );
      return;
    }

    for (const ev of filtered.slice(0, 40)) {
      const badge = badgeMetaForEvent(ev);
      const bodyTxt = eventBodyText(ev);
      const row = el(
        "div",
        {
          class: `rl-repro-ev ${badge.tone}`,
          title: ev.selector ? `${bodyTxt} (${ev.selector})` : bodyTxt,
          onMouseenter: () => {
            if (ev.selector && typeof onHighlightSelector === "function") {
              onHighlightSelector(ev.selector);
            }
          },
          onMouseleave: () => {
            if (typeof onClearHighlight === "function") onClearHighlight();
          },
        },
        [
          el("span", { class: "rl-repro-ts", text: formatReproOffset(ev.tMs) }),
          el("span", { class: `rl-repro-kind ${badge.tone}`, text: badge.text }),
          el("span", { class: "rl-repro-msg", text: bodyTxt }),
        ]
      );
      listEl.appendChild(row);
    }
  }

  renderTimeline();
  timelineWrap.appendChild(filterRow);
  timelineWrap.appendChild(listEl);
  card.appendChild(timelineWrap);

  return card;
}

  exports.buildReproCard = buildReproCard;
  };

  __mods["ui/composer.js"] = function(__req, exports) {
const { el, clear, svgIcon, makeDraggable } = __req("ui/dom-builder.js");
const { quickLabel, cssPath, detectPseudos } = __req("core/dom.js");
const { inspectElementSource, frameworkDisplayName, formatSourceSummary } = __req("core/component-source.js");
const { placePopover, boxModelOf, roundPx } = __req("core/geometry.js");
const { decodePastedImage } = __req("core/capture.js");
const { dictateLocale } = __req("core/i18n.js");
const { releaseReproMedia } = __req("core/repro-recorder.js");
const { formatReferenceDeltaSummary } = __req("core/reference-overlay.js");
const { formatSimStateSummary } = __req("core/state-simulator.js");
const { buildReproCard } = __req("ui/repro-card.js");

const MAX_CHARS = 300;

const QUICK_TEMPLATE_DEFS = [
  { id: "spacing", labelKey: "tmplSpacingLabel", fallbackLabel: "Tighten spacing", textKey: "tmplSpacingText", fallbackText: "Tighten padding and alignment here to match surrounding rhythm." },
  { id: "contrast", labelKey: "tmplContrastLabel", fallbackLabel: "Fix contrast", textKey: "tmplContrastText", fallbackText: "Increase text contrast to pass WCAG AA (4.5:1+)." },
  { id: "copy", labelKey: "tmplCopyLabel", fallbackLabel: "Refine copy", textKey: "tmplCopyText", fallbackText: "Shorten and clarify this copy for quicker scannability." },
  { id: "responsive", labelKey: "tmplMobileLabel", fallbackLabel: "Mobile wrap", textKey: "tmplMobileText", fallbackText: "Check mobile wrapping and prevent horizontal overflow." },
];

function createComposer(root, { t, lang, getSimState, onSubmit, onCancel, onRecordRepro, onCopyTrace, onHighlightSelector, onClearHighlight }) {
  let card = null;
  let cleanupDrag = null;
  let recognition = null;
  let dictating = false;

  function close() {
    stopDictation();
    if (cleanupDrag) {
      cleanupDrag();
      cleanupDrag = null;
    }
    if (card) {
      card.remove();
      card = null;
    }
  }

  function stopDictation() {
    if (recognition) {
      try {
        recognition.stop();
      } catch {
        // Ignore stop errors
      }
      recognition = null;
    }
    dictating = false;
  }

  function open({ target, groupElements = [], clickPoint, repro = null, reference = null, draftComment = "" }) {
    close();
    const isGroup = groupElements.length >= 2;
    const anchorEl = isGroup ? groupElements[0] : target;
    if (!anchorEl) return;

    const label = isGroup
      ? t("groupedElementsCount", "{n} elements grouped", { n: groupElements.length })
      : quickLabel(anchorEl);
    const source = isGroup ? null : inspectElementSource(anchorEl, { fresh: true });
    const comp = source?.component || null;
    const sourceSummary = formatSourceSummary(source);
    const pseudos = isGroup ? { before: false, after: false } : detectPseudos(anchorEl);
    const bm = boxModelOf(anchorEl);
    const fmtBox = (b) => b ? `${roundPx(b.top)}/${roundPx(b.right)}/${roundPx(b.bottom)}/${roundPx(b.left)}px` : "0px";
    const spacingText = bm ? `M ${fmtBox(bm.margin)} · P ${fmtBox(bm.padding)}` : "M 0px · P 0px";

    let selectedPseudo = "";
    let includeSpacing = false;
    let attachment = null;
    let attachedRepro = repro || null;
    let attachedReference = reference || null;
    let attachedSimState = typeof getSimState === "function" ? getSimState() : null;

    card = el("section", { class: "rl-card", role: "dialog", "aria-label": t("composerTitle", "New Redline Note") });

    const head = el("div", { class: "rl-pop-head" }, [
      el("div", { class: "rl-pop-title-wrap" }, [
        el("div", { class: "rl-pop-title", text: isGroup ? t("groupNoteTitle", "Group Feedback") : t("commentTitle", "Redline Note") }),
        el("div", {
          class: "rl-pop-sub",
          title: source?.location || label,
          text: sourceSummary ? `${label} · ${sourceSummary}` : label,
        }),
      ]),
      el("div", { class: "rl-pop-actions" }, [
        el("button", {
          class: "rl-icon-btn",
          type: "button",
          title: t("close", "Close"),
          onClick: () => {
            close();
            if (onCancel) onCancel();
          },
        }, [svgIcon("close", 15)]),
      ]),
    ]);

    const body = el("div", { class: "rl-pop-body" });

    // Direct Source Mapping strip when component / file:line / testId is detected
    if (source && (source.location || source.component || source.testId)) {
      const fwText = frameworkDisplayName(source.framework, source.rsc);
      body.appendChild(
        el("div", { class: "rl-source-strip" }, [
          el("div", { class: "rl-source-ident" }, [
            fwText ? el("span", { class: `rl-source-fw is-${source.framework}`, text: fwText }) : null,
            source.component ? el("span", { class: "rl-source-comp", text: `<${source.component}>` }) : null,
          ]),
          source.location
            ? el("div", { class: "rl-source-loc", title: source.location, text: source.location })
            : source.testId
              ? el("div", { class: "rl-source-meta", text: `${source.testIdAttr}="${source.testId}"` })
              : null,
        ])
      );
    }

    // Scope row: pseudo toggle + spacing context toggle
    const scopeRow = el("div", { class: "rl-scope-row" });
    if (!isGroup && (pseudos.before || pseudos.after)) {
      const seg = el("div", { class: "rl-seg-sm" });
      const opts = [
        { val: "", label: t("pseudoElement", "Element") },
        ...(pseudos.before ? [{ val: "::before", label: "::before" }] : []),
        ...(pseudos.after ? [{ val: "::after", label: "::after" }] : []),
      ];
      const btns = [];
      for (const opt of opts) {
        const b = el("button", {
          class: `rl-seg-btn${opt.val === "" ? " is-active" : ""}`,
          type: "button",
          text: opt.label,
          onClick: () => {
            selectedPseudo = opt.val;
            btns.forEach((x) => x.classList.toggle("is-active", x === b));
          },
        });
        btns.push(b);
        seg.appendChild(b);
      }
      scopeRow.appendChild(seg);
    }

    const spacingBtn = el("button", {
      class: "rl-btn is-sm",
      type: "button",
      title: spacingText,
      text: `+ ${t("attachSpacing", "Box spacing")}`,
      onClick: () => {
        includeSpacing = !includeSpacing;
        spacingBtn.classList.toggle("is-primary", includeSpacing);
      },
    });
    scopeRow.appendChild(spacingBtn);

    if (typeof onRecordRepro === "function") {
      const reproBtn = el(
        "button",
        {
          class: `rl-btn is-sm${attachedRepro ? " is-primary" : ""}`,
          type: "button",
          title: t("toolReproTitle", "Record Bug Micro-Repro (3–8s + Trace)"),
          onClick: () => {
            const currentDraft = textarea.value;
            close();
            onRecordRepro({
              target: anchorEl,
              groupElements: isGroup ? [...groupElements] : [],
              clickPoint,
              draftComment: currentDraft,
            });
          },
        },
        [
          svgIcon("record", 12),
          el("span", {
            text: attachedRepro ? t("reproRerecord", "Record again") : t("reproAttachBtn", "Record Repro"),
          }),
        ]
      );
      scopeRow.appendChild(reproBtn);
    }

    body.appendChild(scopeRow);

    // Quick intent templates
    const tmplRow = el("div", { class: "rl-templates" });
    for (const tmpl of QUICK_TEMPLATE_DEFS) {
      const tmplText = t(tmpl.textKey, tmpl.fallbackText);
      tmplRow.appendChild(
        el("button", {
          class: "rl-tmpl-btn",
          type: "button",
          text: t(tmpl.labelKey, tmpl.fallbackLabel),
          onClick: () => {
            textarea.value = textarea.value ? `${textarea.value.trim()} ${tmplText}` : tmplText;
            updateCharMeter();
            textarea.focus();
          },
        })
      );
    }
    body.appendChild(tmplRow);

    // Textarea + bottom 300-char hairline progress bar
    const textarea = el("textarea", {
      class: "rl-textarea",
      placeholder: t("composerPlaceholder", "Describe the change for your agent… (Ctrl/⌘+Enter to send, paste screenshot)"),
      rows: "3",
    });
    const charBar = el("div", { class: "rl-char-bar" });
    const charCount = el("span", { class: "rl-mono", style: { fontSize: "11px", color: "var(--rl-text-muted)" }, text: `0/${MAX_CHARS}` });

    const taShell = el("div", { class: "rl-textarea-shell" }, [
      textarea,
      el("div", { class: "rl-char-track" }, [charBar]),
    ]);
    body.appendChild(taShell);

    const attachSlot = el("div");
    body.appendChild(attachSlot);

    const refSlot = el("div");
    body.appendChild(refSlot);

    const simSlot = el("div");
    body.appendChild(simSlot);

    const reproSlot = el("div");
    body.appendChild(reproSlot);

    function renderSimStrip() {
      clear(simSlot);
      const summary = formatSimStateSummary(attachedSimState);
      if (!summary) return;
      simSlot.appendChild(
        el("div", { class: "rl-sim-pin-strip" }, [
          el("div", { class: "rl-sim-pin-strip-head" }, [
            svgIcon("viewport", 12),
            el("span", { text: t("simPinContextLabel", "Simulated State") }),
          ]),
          el("div", {
            class: "rl-sim-pin-strip-meta rl-mono",
            text: summary,
          }),
        ])
      );
    }

    function renderReferenceStrip() {
      clear(refSlot);
      if (!attachedReference) return;
      refSlot.appendChild(
        el("div", { class: "rl-ref-pin-strip" }, [
          el("div", { class: "rl-ref-pin-strip-head" }, [
            el("span", { class: "rl-ref-pin-strip-title" }, [
              svgIcon("layers", 12),
              el("span", { text: t("refContextLabel", "Figma / Reference Alignment") }),
            ]),
            el(
              "button",
              {
                class: "rl-icon-btn",
                type: "button",
                title: t("refDetachContext", "Detach reference context"),
                "aria-label": t("refDetachContext", "Detach reference context"),
                onClick: () => {
                  attachedReference = null;
                  renderReferenceStrip();
                },
              },
              [svgIcon("close", 12)]
            ),
          ]),
          el("div", {
            class: "rl-ref-pin-strip-meta rl-mono",
            text: formatReferenceDeltaSummary(attachedReference),
          }),
        ])
      );
    }

    function renderRepro() {
      clear(reproSlot);
      if (!attachedRepro) return;
      const reproCard = buildReproCard(attachedRepro, {
        t,
        compact: true,
        onCopy: () => {
          if (typeof onCopyTrace === "function") onCopyTrace();
        },
        onRemove: () => {
          releaseReproMedia(attachedRepro);
          attachedRepro = null;
          renderRepro();
        },
        onRerecord:
          typeof onRecordRepro === "function"
            ? () => {
                const currentDraft = textarea.value;
                releaseReproMedia(attachedRepro);
                close();
                onRecordRepro({
                  target: anchorEl,
                  groupElements: isGroup ? [...groupElements] : [],
                  clickPoint,
                  draftComment: currentDraft,
                });
              }
            : null,
        onHighlightSelector,
        onClearHighlight,
      });
      if (reproCard) reproSlot.appendChild(reproCard);
    }

    function renderAttachment() {
      clear(attachSlot);
      if (!attachment) return;
      attachSlot.appendChild(
        el("div", { class: "rl-attach-preview" }, [
          el("img", { src: attachment.thumbUrl || attachment.dataUrl, alt: t("pastedReferenceAlt", "Pasted reference") }),
          el("button", {
            class: "rl-attach-remove",
            type: "button",
            title: t("removeImage", "Remove image"),
            onClick: () => {
              attachment = null;
              renderAttachment();
            },
          }, [svgIcon("close", 13)]),
        ])
      );
    }

    function updateCharMeter() {
      const len = textarea.value.length;
      const pct = Math.min(100, Math.round((len / MAX_CHARS) * 100));
      charBar.style.width = `${pct}%`;
      charBar.classList.toggle("is-warn", len >= MAX_CHARS * 0.8 && len <= MAX_CHARS);
      charBar.classList.toggle("is-over", len > MAX_CHARS);
      charCount.textContent = `${len}/${MAX_CHARS}`;
      charCount.style.color = len > MAX_CHARS ? "var(--rl-danger)" : "var(--rl-text-muted)";
    }

    textarea.addEventListener("input", updateCharMeter);

    textarea.addEventListener("paste", async (ev) => {
      const items = ev.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type && item.type.startsWith("image/")) {
          const blob = item.getAsFile();
          if (!blob) continue;
          ev.preventDefault();
          const decoded = await decodePastedImage(blob);
          if (decoded) {
            attachment = decoded;
            renderAttachment();
          }
          break;
        }
      }
    });

    textarea.addEventListener("keydown", (ev) => {
      if ((ev.metaKey || ev.ctrlKey) && ev.key === "Enter") {
        ev.preventDefault();
        submit();
      }
    });

    // Voice dictation button (if Web Speech API is available)
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    const micBtn = SpeechRec
      ? el("button", {
          class: "rl-icon-btn",
          type: "button",
          title: t("dictate", "Voice dictation"),
          onClick: () => {
            if (dictating) {
              stopDictation();
              micBtn.classList.remove("is-active");
              return;
            }
            try {
              recognition = new SpeechRec();
              recognition.lang = dictateLocale(lang ? lang() : "en");
              recognition.interimResults = false;
              recognition.onresult = (resEv) => {
                const text = resEv.results?.[0]?.[0]?.transcript || "";
                if (text) {
                  textarea.value = textarea.value ? `${textarea.value.trim()} ${text}` : text;
                  updateCharMeter();
                }
              };
              recognition.onend = () => {
                dictating = false;
                micBtn.classList.remove("is-active");
              };
              recognition.onerror = () => {
                dictating = false;
                micBtn.classList.remove("is-active");
              };
              dictating = true;
              micBtn.classList.add("is-active");
              recognition.start();
            } catch {
              dictating = false;
            }
          },
        }, [svgIcon("mic", 15)])
      : null;

    function submit() {
      let comment = textarea.value.trim();
      if (!comment && !attachment && !attachedRepro && !attachedReference) {
        textarea.focus();
        return;
      }
      if (!comment && attachedRepro) {
        const s = attachedRepro.summary || {};
        const dur = ((attachedRepro.durationMs || 0) / 1000).toFixed(1);
        comment = t("reproAutoComment", "Bug micro-repro ({s}s · {act} actions, {err} errors, {net} 4xx/5xx)", {
          s: dur,
          act: s.interactions || 0,
          err: s.consoleErrors || 0,
          net: s.failedRequests || 0,
        });
      } else if (!comment && attachedReference) {
        comment = t("refAutoComment", "Alignment divergence vs {name}: {summary}", {
          name: attachedReference.name,
          summary: formatReferenceDeltaSummary(attachedReference),
        });
      }
      const rect = anchorEl.getBoundingClientRect();
      const relX =
        clickPoint && rect.width > 0
          ? Math.max(0.05, Math.min(0.96, (clickPoint.x - rect.left) / rect.width))
          : 0.92;
      const relY =
        clickPoint && rect.height > 0
          ? Math.max(0.05, Math.min(0.95, (clickPoint.y - rect.top) / rect.height))
          : 0.14;

      const payload = {
        kind: isGroup ? "group" : "comment",
        target: anchorEl,
        groupElements: isGroup ? [...groupElements] : [],
        selector: cssPath(anchorEl),
        selectors: isGroup ? groupElements.map((n) => cssPath(n)) : [cssPath(anchorEl)],
        label,
        component: comp,
        source: isGroup ? inspectElementSource(anchorEl, { fresh: true }) : source,
        sources: isGroup ? groupElements.map((n) => inspectElementSource(n, { fresh: true })) : undefined,
        pseudo: selectedPseudo,
        comment: includeSpacing ? `${comment}\n[Box: ${spacingText}]` : comment,
        attachment: attachment ? attachment.dataUrl : null,
        thumb: attachment ? attachment.thumbUrl : null,
        repro: attachedRepro || null,
        reference: attachedReference || null,
        simState: attachedSimState || null,
        relX,
        relY,
        pageX: Math.round((clickPoint?.x ?? rect.right) + (window.scrollX || 0)),
        pageY: Math.round((clickPoint?.y ?? rect.top) + (window.scrollY || 0)),
      };

      close();
      if (onSubmit) onSubmit(payload);
    }

    const foot = el("div", { class: "rl-pop-foot" }, [
      el("div", { style: { display: "flex", alignItems: "center", gap: "8px" } }, [
        micBtn,
        charCount,
      ]),
      el("div", { style: { display: "flex", alignItems: "center", gap: "6px" } }, [
        el("button", {
          class: "rl-btn is-ghost is-sm",
          type: "button",
          text: t("cancel", "Cancel"),
          onClick: () => {
            close();
            if (onCancel) onCancel();
          },
        }),
        el("button", {
          class: "rl-btn is-primary is-sm",
          type: "button",
          onClick: submit,
        }, [svgIcon("send", 13), el("span", { text: t("sendPin", "Send Pin") })]),
      ]),
    ]);

    card.appendChild(head);
    card.appendChild(body);
    card.appendChild(foot);
    root.appendChild(card);

    if (draftComment) {
      textarea.value = draftComment;
      updateCharMeter();
    }
    renderReferenceStrip();
    renderSimStrip();
    renderRepro();

    const hasExtraStrip = Boolean(attachedReference || attachedSimState);
    const cardW = attachedRepro ? 396 : 356;
    const cardMaxH = Math.min(
      attachedRepro ? 536 : hasExtraStrip ? 476 : 380,
      Math.max(300, window.innerHeight - 118)
    );
    const pos = placePopover(
      anchorEl.getBoundingClientRect(),
      { width: cardW, height: cardMaxH },
      { width: window.innerWidth, height: Math.max(320, window.innerHeight - 98) }
    );
    if (attachedRepro) card.classList.add("is-wide");
    card.style.maxHeight = `${Math.round(cardMaxH)}px`;
    card.style.left = `${Math.round(pos.left)}px`;
    card.style.top = `${Math.round(Math.max(12, Math.min(pos.top, window.innerHeight - 96 - cardMaxH)))}px`;

    cleanupDrag = makeDraggable(card, head);
    setTimeout(() => textarea.focus(), 20);
  }

  return {
    open,
    close,
    isOpen: () => Boolean(card),
  };
}

  exports.createComposer = createComposer;
  };

  __mods["ui/pin-inspector.js"] = function(__req, exports) {
const { el, clear, svgIcon, makeDraggable, copyText } = __req("ui/dom-builder.js");
const { locate, ancestorTrail, quickLabel } = __req("core/dom.js");
const { inspectElementSource, frameworkDisplayName, hasSourceInfo } = __req("core/component-source.js");
const { placePopover, roundPx } = __req("core/geometry.js");
const { buildCssPatch } = __req("core/css-engine.js");
const { auditElement, imageFormatHint, imageScaleNote } = __req("core/color-a11y.js");
const { buildReproCard } = __req("ui/repro-card.js");
const { formatReferenceDeltaSummary } = __req("core/reference-overlay.js");
const { formatSimStateSummary } = __req("core/state-simulator.js");

function createPinInspector(root, { store, t, actions }) {
  let card = null;
  let cleanupDrag = null;
  let previewRevert = null;

  function revertPreview() {
    if (previewRevert) {
      previewRevert();
      previewRevert = null;
    }
  }

  function close() {
    revertPreview();
    if (cleanupDrag) {
      cleanupDrag();
      cleanupDrag = null;
    }
    if (card) {
      card.remove();
      card = null;
    }
  }

  function open(pinId) {
    close();
    const state = store.getState();
    const pin = state.pins.find((p) => p.id === pinId);
    if (!pin) return;

    const target = pin.selector ? locate(pin.selector) : null;
    let editingComment = false;

    card = el("section", {
      class: "rl-card",
      role: "dialog",
      "aria-label": t("pinNumberLabel", "Pin #{n}", { n: pin.index || "" }),
    });

    function renderContent() {
      if (!card) return;
      const latest = store.getState().pins.find((p) => p.id === pinId);
      if (!latest) {
        close();
        return;
      }
      clear(card);

      const kindLabel = t(
        latest.kind === "style" ? "pinKindStyle" : latest.kind === "group" ? "pinKindGroup" : "pinKindComment",
        latest.kind || "comment"
      );

      const head = el("div", { class: "rl-pop-head" }, [
        el("div", { class: "rl-pop-title-wrap" }, [
          el("div", {
            class: "rl-pop-title",
            text: `#${latest.index || 1} · ${latest.label || latest.selector || t("pinWord", "Pin")}`,
          }),
          el("div", {
            class: "rl-pop-sub",
            text: `${kindLabel}${latest.pseudo || ""}${latest.resolved ? ` · ${t("resolvedStatus", "Resolved")}` : ""}`,
          }),
        ]),
        el("div", { class: "rl-pop-actions" }, [
          el("button", {
            class: `rl-icon-btn${store.getState().spotlightPinId === latest.id ? " is-active" : ""}`,
            type: "button",
            title: t("spotlight", "Toggle Focus Spotlight"),
            onClick: () => {
              actions.toggleSpotlight(latest.id);
              renderContent();
            },
          }, [svgIcon("focus", 15)]),
          el("button", {
            class: "rl-icon-btn",
            type: "button",
            title: t("duplicate", "Duplicate pin"),
            onClick: () => actions.duplicatePin(latest.id),
          }, [svgIcon("duplicate", 14)]),
          el("button", {
            class: "rl-icon-btn",
            type: "button",
            title: t("close", "Close"),
            onClick: () => {
              close();
              store.setState({ selectedPinId: null, spotlightPinId: null });
            },
          }, [svgIcon("close", 15)]),
        ]),
      ]);

      const body = el("div", { class: "rl-pop-body" });

      const liveTarget = latest.selector ? locate(latest.selector) : target;

      // Clickable DOM Ancestor Breadcrumb Trail (outermost -> target)
      if (liveTarget) {
        const parents = ancestorTrail(liveTarget, 3).reverse();
        const trail = [...parents, { element: liveTarget, label: quickLabel(liveTarget), selector: latest.selector || "" }];
        if (trail.length) {
          const crumbWrap = el("div", { class: "rl-breadcrumbs" });
          trail.forEach((step, idx) => {
            if (idx > 0) crumbWrap.appendChild(el("span", { class: "rl-crumb-sep", text: "›" }));
            const isLeaf = idx === trail.length - 1;
            crumbWrap.appendChild(
              el("button", {
                class: `rl-crumb${isLeaf ? " is-leaf" : ""}`,
                type: "button",
                text: step.label,
                title: step.selector,
                onMouseenter: () => actions.highlightElement(step.element),
                onMouseleave: () => actions.clearHighlight(),
                onClick: () => {
                  const nextSource = inspectElementSource(step.element, { fresh: true });
                  actions.reanchorPin(latest.id, {
                    selector: step.selector,
                    label: quickLabel(step.element),
                    component: nextSource?.component || null,
                    source: nextSource,
                  });
                  actions.pulseElement(step.element);
                  renderContent();
                },
              })
            );
          });
          body.appendChild(crumbWrap);
        }
      }

      // Direct Component & Source-File Mapping card
      const pinSource = hasSourceInfo(latest.source)
        ? latest.source
        : liveTarget
          ? inspectElementSource(liveTarget)
          : latest.component
            ? { framework: "dom", component: latest.component, file: "", location: "", shortLocation: "", testId: "", stack: [] }
            : null;
      const copyableSource = pinSource?.location || (pinSource?.component ? `<${pinSource.component}>` : "");

      if (pinSource && hasSourceInfo(pinSource)) {
        const fwLabel = frameworkDisplayName(pinSource.framework, pinSource.rsc);
        const stackText =
          Array.isArray(pinSource.stack) && pinSource.stack.length > 1
            ? pinSource.stack.join(" ‹ ")
            : "";
        body.appendChild(
          el("div", { class: "rl-source-card" }, [
            el("div", { class: "rl-source-head" }, [
              el("div", { class: "rl-source-ident" }, [
                fwLabel ? el("span", { class: `rl-source-fw is-${pinSource.framework}`, text: fwLabel }) : null,
                pinSource.component
                  ? el("span", { class: "rl-source-comp", text: `<${pinSource.component}>` })
                  : el("span", { class: "rl-source-comp", text: t("sourceLocation", "Source location") }),
              ]),
              copyableSource
                ? el("button", {
                    class: "rl-icon-btn",
                    type: "button",
                    title: `${t("copySource", "Copy source")} (${copyableSource})`,
                    onClick: async () => {
                      await copyText(copyableSource);
                      actions.toast(t("copiedSource", "Source location copied"));
                    },
                  }, [svgIcon("copy", 13)])
                : null,
            ]),
            pinSource.location
              ? el("div", { class: "rl-source-loc", title: pinSource.location, text: pinSource.location })
              : null,
            pinSource.testId
              ? el("div", {
                  class: "rl-source-meta",
                  text: `${pinSource.testIdAttr || "data-testid"}="${pinSource.testId}"`,
                })
              : null,
            stackText
              ? el("div", {
                  class: "rl-source-stack",
                  title: t("componentStack", "Component stack"),
                  text: stackText,
                })
              : null,
          ])
        );
      }

      // Comment display or inline editor
      if (editingComment) {
        const ta = el("textarea", { class: "rl-textarea", rows: "3" });
        ta.value = latest.comment || "";
        const editBox = el("div", { class: "rl-textarea-shell" }, [ta]);
        const row = el("div", { style: { display: "flex", justifyContent: "flex-end", gap: "6px" } }, [
          el("button", {
            class: "rl-btn is-ghost is-sm",
            type: "button",
            text: t("cancel", "Cancel"),
            onClick: () => {
              editingComment = false;
              renderContent();
            },
          }),
          el("button", {
            class: "rl-btn is-primary is-sm",
            type: "button",
            text: t("save", "Save"),
            onClick: () => {
              actions.updatePinComment(latest.id, ta.value.trim());
              editingComment = false;
              renderContent();
            },
          }),
        ]);
        body.appendChild(editBox);
        body.appendChild(row);
      } else {
        const noteCard = el("div", { class: "rl-diag-card" }, [
          el("div", { class: "rl-diag-head" }, [
            el("span", { text: t("note", "Feedback Note") }),
            el("button", {
              class: "rl-icon-btn",
              type: "button",
              title: t("editNote", "Edit comment"),
              onClick: () => {
                editingComment = true;
                renderContent();
              },
            }, [svgIcon("edit", 14)]),
          ]),
          el("div", {
            style: { fontSize: "12.5px", color: "var(--rl-text)", whiteSpace: "pre-wrap" },
            text: latest.comment || t("noComment", "(No note attached)"),
          }),
        ]);
        body.appendChild(noteCard);
      }

      // Attached / captured screenshot thumbnail
      const imgSrc = latest.thumb || latest.attachment || latest.screenshot;
      if (imgSrc) {
        body.appendChild(
          el("div", { class: "rl-attach-preview" }, [
            el("img", { src: imgSrc, alt: t("capturedPinContextAlt", "Captured pin context") }),
          ])
        );
      }

      // Attached Reference Alignment metadata
      if (latest.reference) {
        body.appendChild(
          el("div", { class: "rl-ref-pin-strip" }, [
            el("div", { class: "rl-ref-pin-strip-head" }, [
              el("span", { class: "rl-ref-pin-strip-title" }, [
                svgIcon("layers", 12),
                el("span", { text: t("refContextLabel", "Figma / Reference Alignment") }),
              ]),
            ]),
            el("div", {
              class: "rl-ref-pin-strip-meta rl-mono",
              text: formatReferenceDeltaSummary(latest.reference),
            }),
          ])
        );
      }

      // Captured Interactive / WCAG Simulated State metadata
      const simSummary = formatSimStateSummary(latest.simState);
      if (simSummary) {
        body.appendChild(
          el("div", { class: "rl-sim-pin-strip" }, [
            el("div", { class: "rl-sim-pin-strip-head" }, [
              svgIcon("viewport", 12),
              el("span", { text: t("simPinContextLabel", "Simulated State") }),
            ]),
            el("div", {
              class: "rl-sim-pin-strip-meta rl-mono",
              text: simSummary,
            }),
          ])
        );
      }

      // Micro-Repro Bug Trace / Clip Card
      if (latest.repro) {
        const reproCard = buildReproCard(latest.repro, {
          t,
          compact: false,
          onCopy: () => actions.toast(t("reproCopied", "Micro-repro timeline copied")),
          onRerecord: () => {
            close();
            actions.startReproRecording({ pinId: latest.id, anchorTarget: liveTarget || null });
          },
          onRemove: () => {
            actions.removePinRepro(latest.id);
            renderContent();
          },
          onHighlightSelector: (sel) => {
            const node = locate(sel);
            if (node) actions.highlightElement(node);
          },
          onClearHighlight: () => actions.clearHighlight(),
        });
        if (reproCard) body.appendChild(reproCard);
      }

      // CSS Diff Table + Copy CSS / Copy Selector
      const patchCss = buildCssPatch(latest);
      if (Array.isArray(latest.changes) && latest.changes.length) {
        const table = el("div", { class: "rl-diff-table" });
        for (const ch of latest.changes) {
          table.appendChild(
            el("div", { class: "rl-diff-row" }, [
              el("span", { class: "rl-diff-prop", text: ch.prop }),
              el("span", { class: "rl-diff-vals" }, [
                ch.before ? el("span", { class: "rl-diff-before", text: ch.before }) : null,
                el("span", { class: "rl-diff-after", text: ch.after }),
              ]),
            ])
          );
        }
        body.appendChild(table);
      }

      // Copy & Visual Diff utility row
      const matchedBaseline = typeof actions.findBaselineForPin === "function" ? actions.findBaselineForPin(latest) : null;
      const copyRow = el("div", { style: { display: "flex", gap: "6px", flexWrap: "wrap", flexShrink: "0" } }, [
        matchedBaseline
          ? el("button", {
              class: "rl-btn is-primary is-sm",
              type: "button",
              onClick: () => {
                close();
                actions.openVisualDiff(matchedBaseline.id);
              },
            }, [svgIcon("compare", 13), el("span", { text: t("diffCompareBeforeAfter", "Compare Before / After") })])
          : null,
        copyableSource
          ? el("button", {
              class: "rl-btn is-sm",
              type: "button",
              title: copyableSource,
              onClick: async () => {
                await copyText(copyableSource);
                actions.toast(t("copiedSource", "Source location copied"));
              },
            }, [svgIcon("copy", 13), el("span", { text: t("copySource", "Copy source") })])
          : null,
        el("button", {
          class: "rl-btn is-sm",
          type: "button",
          onClick: async () => {
            await copyText(latest.selector || "");
            actions.toast(t("copiedSelector", "Selector copied"));
          },
        }, [svgIcon("copy", 13), el("span", { text: t("copySelector", "Copy selector") })]),
        patchCss
          ? el("button", {
              class: "rl-btn is-sm",
              type: "button",
              onClick: async () => {
                await copyText(patchCss);
                actions.toast(t("copiedCss", "CSS patch copied"));
              },
            }, [svgIcon("copy", 13), el("span", { text: t("copyCss", "Copy CSS") })])
          : null,
        liveTarget
          ? el("button", {
              class: "rl-btn is-sm",
              type: "button",
              onClick: () => {
                close();
                actions.openStyleWorkbench(liveTarget);
              },
            }, [svgIcon("sliders", 13), el("span", { text: t("tweakStyle", "Tweak CSS") })])
          : null,
        el("button", {
          class: "rl-btn is-sm",
          type: "button",
          onClick: () => {
            close();
            actions.startReproRecording({ pinId: latest.id, anchorTarget: liveTarget || null });
          },
        }, [
          svgIcon("record", 13),
          el("span", {
            text: latest.repro ? t("reproRerecord", "Record again") : t("reproAttachBtn", "Record Repro"),
          }),
        ]),
      ]);
      body.appendChild(copyRow);

      // Image Telemetry if target is <img>
      if (target && target.tagName === "IMG") {
        const r = target.getBoundingClientRect();
        const nat = { w: target.naturalWidth || 0, h: target.naturalHeight || 0 };
        const ren = { w: roundPx(r.width), h: roundPx(r.height) };
        const fmt = imageFormatHint(target.currentSrc || target.src || "");
        const scaleNote = imageScaleNote(nat, ren);
        const scaleStr = scaleNote
          ? ` · ${t(scaleNote.kind === "upscaled" ? "imgScaleUpscaled" : "imgScaleDownscaled", scaleNote.kind)} ${scaleNote.percent}%`
          : "";
        body.appendChild(
          el("div", { class: "rl-diag-card" }, [
            el("div", { class: "rl-diag-head" }, [
              el("span", { text: t("imgDetails", "Image details") }),
              el("span", { class: "rl-mono", style: { fontSize: "11px", color: "var(--rl-sky)" }, text: fmt || "IMG" }),
            ]),
            el("div", {
              class: "rl-diag-meta",
              text: t("imgTelemetryLine", "Natural {nw}×{nh} · Rendered {rw}×{rh}{scale}", {
                nw: nat.w,
                nh: nat.h,
                rw: ren.w,
                rh: ren.h,
                scale: scaleStr,
              }),
            }),
          ])
        );
      }

      // Inline A11y Diagnostics with Preview -> Apply / Discard
      if (target) {
        const findings = auditElement(target).filter((r) => r.status !== "pass");
        if (findings.length) {
          for (const f of findings.slice(0, 2)) {
            const titleMap = {
              contrast: t("auditCheckContrast", "Low text contrast"),
              alt: t("auditCheckAlt", "Missing image alt"),
              name: t("auditCheckName", "Missing accessible name"),
              targetSize: t("auditCheckTargetSize", "Undersized touch target"),
              overflow: t("auditCheckOverflow", "Horizontal overflow"),
              textClipping: t("auditCheckClipping", "Text clipped (WCAG 1.4.4 / 1.4.12)"),
            };
            const detail = f.fix
              ? `${f.fix.prop}: ${f.fix.before} → ${f.fix.after}`
              : t("auditMeasured", "Measured {val}", { val: f.value });
            const diagCard = el("div", { class: "rl-diag-card" }, [
              el("div", { class: "rl-diag-head" }, [
                el("span", { style: { color: "var(--rl-amber)" }, text: titleMap[f.check] || f.check }),
                el("span", { class: "rl-mono", style: { fontSize: "11px" }, text: f.value || "" }),
              ]),
              el("div", { class: "rl-diag-meta", text: detail }),
            ]);

            if (f.fix) {
              const fixRow = el("div", { style: { display: "flex", gap: "6px" } });
              const previewBtn = el("button", {
                class: "rl-btn is-sm",
                type: "button",
                text: t("previewFix", "Preview fix"),
                onClick: () => {
                  revertPreview();
                  const undoFn = actions.previewAuditFix(target, f);
                  previewRevert = undoFn;
                  clear(fixRow);
                  fixRow.appendChild(
                    el("button", {
                      class: "rl-btn is-primary is-sm",
                      type: "button",
                      text: t("applyFix", "Apply & Pin"),
                      onClick: () => {
                        previewRevert = null;
                        actions.commitAuditFix(target, f);
                        renderContent();
                      },
                    })
                  );
                  fixRow.appendChild(
                    el("button", {
                      class: "rl-btn is-ghost is-sm",
                      type: "button",
                      text: t("discard", "Discard"),
                      onClick: () => {
                        revertPreview();
                        renderContent();
                      },
                    })
                  );
                },
              });
              fixRow.appendChild(previewBtn);
              diagCard.appendChild(fixRow);
            }
            body.appendChild(diagCard);
          }
        }
      }

      const foot = el("div", { class: "rl-pop-foot" }, [
        el("button", {
          class: `rl-btn is-sm${latest.resolved ? "" : " is-primary"}`,
          type: "button",
          onClick: () => {
            actions.toggleResolvePin(latest.id);
            renderContent();
          },
        }, [
          svgIcon("check", 13),
          el("span", { text: latest.resolved ? t("reopen", "Reopen") : t("resolve", "Resolve") }),
        ]),
        el("button", {
          class: "rl-btn is-ghost is-sm",
          type: "button",
          style: { color: "var(--rl-danger)" },
          onClick: () => {
            close();
            actions.deletePin(latest.id);
          },
        }, [svgIcon("trash", 13), el("span", { text: t("delete", "Delete") })]),
      ]);

      card.appendChild(head);
      card.appendChild(body);
      card.appendChild(foot);

      if (cleanupDrag) cleanupDrag();
      cleanupDrag = makeDraggable(card, head);
    }

    root.appendChild(card);
    renderContent();

    const hasRepro = Boolean(pin.repro);
    if (hasRepro) card.classList.add("is-wide");
    const anchorRect = target
      ? target.getBoundingClientRect()
      : { left: 120, top: 120, right: 160, bottom: 160, width: 40, height: 40 };
    const cardW = hasRepro ? 396 : 356;
    const cardH = Math.min(hasRepro ? 560 : 480, Math.max(320, window.innerHeight - 118));
    const pos = placePopover(
      anchorRect,
      { width: cardW, height: cardH },
      { width: window.innerWidth, height: Math.max(340, window.innerHeight - 98) }
    );
    card.style.maxHeight = `${Math.round(cardH)}px`;
    card.style.left = `${Math.round(pos.left)}px`;
    card.style.top = `${Math.round(Math.max(12, Math.min(pos.top, window.innerHeight - 96 - cardH)))}px`;
  }

  return {
    open,
    close,
    refresh: () => {
      const id = store.getState().selectedPinId;
      if (card && id) open(id);
    },
    isOpen: () => Boolean(card),
  };
}

  exports.createPinInspector = createPinInspector;
  };

  __mods["ui/style-inspector.js"] = function(__req, exports) {
const { el, clear, svgIcon, makeDraggable, installScrub, installInputScrub } = __req("ui/dom-builder.js");
const { quickLabel, cssPath } = __req("core/dom.js");
const { inspectElementSource, formatSourceSummary } = __req("core/component-source.js");
const { placePopover, roundPx } = __req("core/geometry.js");
const { parseColor, hexOf } = __req("core/color-a11y.js");
const { FONT_OPTIONS, parseNumeric, formatNumeric, rootFontSizePx, pxToRem, remToPx, cssPasteEntries, parseSimpleShadow, serializeSimpleShadow, parseSimpleTransform, serializeSimpleTransform, collectCustomProps, createLivePatch, createHistoryStack } = __req("core/css-engine.js");
const { INTERACTIVE_STATES, createElementStateController, buildPinSimState, formatSimStateSummary } = __req("core/state-simulator.js");

function createStyleInspector(root, { t, onConfirm, onCancel, onToast, getEnvSim, onUpdateEnvSim }) {
  let card = null;
  let cleanupDrag = null;
  let livePatch = null;
  let activeTarget = null;
  const stateCtrl = createElementStateController(document);

  function close(revert = true) {
    if (revert && livePatch) {
      livePatch.revert();
    }
    stateCtrl.clear();
    if (cleanupDrag) {
      cleanupDrag();
      cleanupDrag = null;
    }
    if (card) {
      card.remove();
      card = null;
    }
    livePatch = null;
    activeTarget = null;
  }

  function open(target) {
    close(true);
    if (!target || target.nodeType !== 1) return;
    activeTarget = target;
    stateCtrl.setTarget(target);
    livePatch = createLivePatch(target);
    const history = createHistoryStack(livePatch.snapshot());
    const tokens = collectCustomProps(target);
    const rootPx = rootFontSizePx();
    const label = quickLabel(target);
    const source = inspectElementSource(target, { fresh: true });
    const sourceSummary = formatSourceSummary(source);

    let activeTab = "visual"; // visual | layout | type
    let unit = "px"; // px | rem
    let searchQuery = "";
    let linkMargin = false;
    let linkPadding = false;
    let noteText = "";

    card = el("section", {
      class: "rl-card is-workbench",
      role: "dialog",
      "aria-label": t("styleWorkbench", "Style Workbench"),
    });

    // Live CSS Paste anywhere on the workbench
    card.addEventListener("paste", (ev) => {
      const targetNode = ev.target;
      if (targetNode && (targetNode.tagName === "INPUT" || targetNode.tagName === "TEXTAREA")) {
        const text = ev.clipboardData?.getData("text/plain") || "";
        if (!text.includes(":")) return;
        const parsed = cssPasteEntries(text);
        if (parsed.length >= 2 || text.includes(";")) {
          ev.preventDefault();
          for (const entry of parsed) {
            livePatch.set(entry.prop, entry.value);
          }
          history.push(livePatch.snapshot());
          if (onToast) onToast(t("cssPastedApplied", "{n} adjustments applied", { n: parsed.length }));
          renderBody();
          updateMeta();
        }
        return;
      }
      const text = ev.clipboardData?.getData("text/plain") || "";
      const parsed = cssPasteEntries(text);
      if (parsed.length) {
        ev.preventDefault();
        for (const entry of parsed) {
          livePatch.set(entry.prop, entry.value);
        }
        history.push(livePatch.snapshot());
        if (onToast) onToast(t("cssPastedApplied", "{n} adjustments applied", { n: parsed.length }));
        renderBody();
        updateMeta();
      }
    });

    const diffBadge = el("span", { class: "rl-diff-badge", text: "0 Δ" });
    const undoBtn = el("button", {
      class: "rl-icon-btn",
      type: "button",
      title: t("undo", "Undo"),
      onClick: () => {
        const prev = history.undo();
        if (prev) {
          livePatch.applySnapshot(prev);
          renderBody();
          updateMeta();
        }
      },
    }, [svgIcon("undo", 14)]);

    const redoBtn = el("button", {
      class: "rl-icon-btn",
      type: "button",
      title: t("redo", "Redo"),
      onClick: () => {
        const next = history.redo();
        if (next) {
          livePatch.applySnapshot(next);
          renderBody();
          updateMeta();
        }
      },
    }, [svgIcon("redo", 14)]);

    const head = el("div", { class: "rl-pop-head" }, [
      el("div", { class: "rl-pop-title-wrap" }, [
        el("div", { class: "rl-pop-title", text: t("styleWorkbench", "Style Workbench") }),
        el("div", {
          class: "rl-pop-sub",
          title: source?.location || label,
          text: sourceSummary ? `${label} · ${sourceSummary}` : label,
        }),
      ]),
      el("div", { class: "rl-pop-actions" }, [
        diffBadge,
        undoBtn,
        redoBtn,
        el("button", {
          class: "rl-icon-btn",
          type: "button",
          title: t("close", "Close"),
          onClick: () => {
            close(true);
            if (onCancel) onCancel();
          },
        }, [svgIcon("close", 15)]),
      ]),
    ]);

    // Toolbar: Complete Interactive States (:hover, :focus, :focus-visible, :active, :disabled) + px/rem toggle
    const forceWrap = el("div", {
      class: "rl-seg-sm rl-state-seg",
      role: "group",
      "aria-label": t("simStatesAria", "Force interactive states"),
    });
    const stateDiagEl = el("div", { class: "rl-state-diag", style: { display: "none" } });

    function updateStateDiagnostics() {
      const report = stateCtrl.getReport();
      if (!report.states.length) {
        stateDiagEl.style.display = "none";
        clear(stateDiagEl);
        return;
      }
      stateDiagEl.style.display = "flex";
      clear(stateDiagEl);
      const ruleText =
        report.totalRules > 0
          ? t("simMatchedRules", "{n} CSS rule(s) matched", { n: report.totalRules })
          : t("simNoMatchedRules", "0 CSS rules matched");
      stateDiagEl.appendChild(el("span", { class: "rl-mono", text: ruleText }));
      if (report.focusRing) {
        if (report.focusRing.hasVisibleRing) {
          stateDiagEl.appendChild(
            el("span", {
              class: "rl-state-ok",
              text: `· ${t("simFocusRingOk", "Focus ring")} (${report.focusRing.reason})`,
            })
          );
        } else {
          stateDiagEl.appendChild(
            el("span", {
              class: "rl-state-warn",
              text: `· ${t("simFocusRingMissing", "No visible focus ring (WCAG 2.4.7)")}`,
            })
          );
        }
      }
    }

    const stateBtns = {};
    for (const st of INTERACTIVE_STATES) {
      const shortLabel = st === "focus-visible" ? ":focus-vis" : `:${st}`;
      const b = el("button", {
        class: "rl-seg-btn",
        type: "button",
        title: `:${st}`,
        "aria-label": t("simForceStateAria", "Force :{state} state", { state: st }),
        "aria-pressed": "false",
        text: shortLabel,
        onClick: () => {
          stateCtrl.toggle(st);
          const isOn = stateCtrl.has(st);
          b.classList.toggle("is-active", isOn);
          b.setAttribute("aria-pressed", String(isOn));
          updateStateDiagnostics();
          renderBody();
        },
      });
      stateBtns[st] = b;
      forceWrap.appendChild(b);
    }

    const unitWrap = el("div", { class: "rl-seg-sm" });
    const pxBtn = el("button", {
      class: "rl-seg-btn is-active",
      type: "button",
      text: "px",
      onClick: () => {
        unit = "px";
        pxBtn.classList.add("is-active");
        remBtn.classList.remove("is-active");
        renderBody();
      },
    });
    const remBtn = el("button", {
      class: "rl-seg-btn",
      type: "button",
      text: "rem",
      onClick: () => {
        unit = "rem";
        remBtn.classList.add("is-active");
        pxBtn.classList.remove("is-active");
        renderBody();
      },
    });
    unitWrap.appendChild(pxBtn);
    unitWrap.appendChild(remBtn);

    // Quick Page Environment Toggles (Dark/Light, Zoom 200%, WCAG 1.4.12 Text Spacing)
    const envQuickBar = el("div", { class: "rl-env-quick-bar" });
    function syncEnvQuickButtons() {
      if (!getEnvSim || !onUpdateEnvSim) {
        envQuickBar.style.display = "none";
        return;
      }
      clear(envQuickBar);
      const env = getEnvSim();
      const mkQuick = (label, active, title, onClick) =>
        el("button", {
          class: `rl-env-pill-btn${active ? " is-active" : ""}`,
          type: "button",
          title,
          "aria-pressed": String(Boolean(active)),
          text: label,
          onClick: () => {
            onClick();
            syncEnvQuickButtons();
            renderBody();
          },
        });

      envQuickBar.appendChild(
        mkQuick(
          env.colorScheme === "dark"
            ? t("simSchemeDark", "Dark")
            : env.colorScheme === "light"
              ? t("simSchemeLight", "Light")
              : t("simSchemeAuto", "Dark/Light"),
          env.colorScheme !== "auto",
          t("simSchemeCycleHint", "Cycle page color scheme (Auto → Dark → Light)"),
          () => {
            const next = env.colorScheme === "auto" ? "dark" : env.colorScheme === "dark" ? "light" : "auto";
            onUpdateEnvSim({ colorScheme: next });
          }
        )
      );
      envQuickBar.appendChild(
        mkQuick(
          env.zoom === 2 ? "200%" : env.zoom === 1.5 ? "150%" : t("simZoom200Short", "Zoom 200%"),
          env.zoom > 1,
          t("simZoomHint", "Test WCAG 1.4.4 Resize Text / Zoom 200%"),
          () => {
            const nextZoom = env.zoom === 1 ? 2 : env.zoom === 2 ? 1.5 : 1;
            onUpdateEnvSim({ zoom: nextZoom });
          }
        )
      );
      envQuickBar.appendChild(
        mkQuick(
          t("simTextSpacingShort", "WCAG 1.4.12"),
          env.textSpacing,
          t("simTextSpacingHint", "Test WCAG 1.4.12 Text Spacing (1.5× line, 0.12em letter, 0.16em word)"),
          () => {
            onUpdateEnvSim({ textSpacing: !env.textSpacing });
          }
        )
      );
    }
    syncEnvQuickButtons();

    const toolbar = el("div", { class: "rl-insp-toolbar is-stacked" }, [
      forceWrap,
      stateDiagEl,
      el("div", { class: "rl-insp-toolbar-row" }, [envQuickBar, unitWrap]),
    ]);

    // 3-Tab Switcher
    const tabBtns = {};
    const tabsRow = el("div", { class: "rl-insp-tabs", role: "tablist" }, [
      makeTab("visual", t("tabVisual", "Visual")),
      makeTab("layout", t("tabLayout", "Layout")),
      makeTab("type", t("tabTypeFx", "Type & FX")),
    ]);

    function makeTab(id, title) {
      const btn = el("button", {
        class: `rl-tab-btn${activeTab === id ? " is-active" : ""}`,
        type: "button",
        role: "tab",
        text: title,
        onClick: () => {
          activeTab = id;
          for (const [k, node] of Object.entries(tabBtns)) {
            node.classList.toggle("is-active", k === id);
          }
          renderBody();
        },
      });
      tabBtns[id] = btn;
      return btn;
    }

    // Global property search
    const searchInput = el("input", {
      class: "rl-input",
      type: "search",
      placeholder: t("searchProps", "Filter properties (e.g. padding, radius, shadow)…"),
      onInput: (ev) => {
        searchQuery = ev.target.value.trim().toLowerCase();
        renderBody();
      },
    });
    const searchRow = el("div", { class: "rl-search-row" }, [searchInput]);

    const body = el("div", { class: "rl-pop-body" });

    // Footer with optional note + Cancel / Confirm
    const noteInput = el("input", {
      class: "rl-input",
      type: "text",
      placeholder: t("styleNotePlaceholder", "Optional note for agent…"),
      style: { flex: "1" },
      onInput: (ev) => {
        noteText = ev.target.value;
      },
    });

    const confirmBtn = el("button", {
      class: "rl-btn is-primary is-sm",
      type: "button",
      onClick: () => {
        const changes = livePatch.diff();
        const edits = livePatch.editsObject();
        const forcedStates = stateCtrl.getStates();
        const envSim = typeof getEnvSim === "function" ? getEnvSim() : null;
        const simState = buildPinSimState({ forcedStates, envSim });
        const stateSummary = simState ? formatSimStateSummary(simState) : "";
        const rect = activeTarget.getBoundingClientRect();
        const payload = {
          kind: "style",
          target: activeTarget,
          selector: cssPath(activeTarget),
          pseudo: forcedStates.length === 1 ? `:${forcedStates[0]}` : "",
          label,
          component: source?.component || null,
          source,
          simState,
          comment:
            noteText.trim() ||
            (changes.length
              ? t("styleAdjustedComment", "Adjusted {n} style property(ies)", { n: changes.length })
              : stateSummary
                ? t("styleStateNote", "State inspection ({state})", { state: stateSummary })
                : t("styleInspectionNote", "Style inspection note")),
          changes,
          edits,
          relX: 0.92,
          relY: 0.14,
          pageX: Math.round(rect.right + (window.scrollX || 0)),
          pageY: Math.round(rect.top + (window.scrollY || 0)),
        };
        close(false);
        if (onConfirm) onConfirm(payload);
      },
    }, [svgIcon("check", 13), el("span", { text: t("confirmPin", "Confirm & Pin") })]);

    const foot = el("div", { class: "rl-pop-foot", style: { flexDirection: "column", alignItems: "stretch", gap: "8px" } }, [
      noteInput,
      el("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center" } }, [
        el("button", {
          class: "rl-btn is-ghost is-sm",
          type: "button",
          text: t("cancelRevert", "Cancel & Revert"),
          onClick: () => {
            close(true);
            if (onCancel) onCancel();
          },
        }),
        confirmBtn,
      ]),
    ]);

    card.appendChild(head);
    card.appendChild(toolbar);
    card.appendChild(tabsRow);
    card.appendChild(searchRow);
    card.appendChild(body);
    card.appendChild(foot);
    root.appendChild(card);

    function updateMeta() {
      const count = livePatch.diff().length;
      diffBadge.textContent = `${count} Δ`;
      undoBtn.disabled = !history.canUndo();
      redoBtn.disabled = !history.canRedo();
    }

    function applyProp(prop, val, commitHistory = true) {
      livePatch.set(prop, val);
      if (commitHistory) history.push(livePatch.snapshot());
      updateMeta();
    }

    function isChanged(prop) {
      return livePatch.diff().some((d) => d.prop === prop);
    }

    function displayLength(prop) {
      const raw = livePatch.getComputed(prop);
      const p = parseNumeric(raw);
      if (!p) return raw || "";
      if (unit === "rem" && p.unit === "px") {
        return formatNumeric(pxToRem(p.num, rootPx), "rem");
      }
      if (unit === "px" && p.unit === "rem") {
        return formatNumeric(remToPx(p.num, rootPx), "px");
      }
      return formatNumeric(p.num, p.unit || unit);
    }

    function normalizeLengthInput(raw) {
      const s = String(raw || "").trim();
      if (!s) return "";
      if (/^-?\d+(\.\d+)?$/.test(s)) return `${s}${unit}`;
      return s;
    }

    function matchesSearch(...keywords) {
      if (!searchQuery) return true;
      return keywords.some((k) => String(k).toLowerCase().includes(searchQuery));
    }

    function numericField(prop, title, step = 1) {
      const val = displayLength(prop);
      const labelNode = el("label", { class: `rl-field-label${isChanged(prop) ? " is-changed" : ""}` }, [
        el("span", { text: title }),
      ]);
      const input = el("input", {
        class: "rl-input rl-mono",
        type: "text",
        value: val,
        onChange: () => {
          applyProp(prop, normalizeLengthInput(input.value));
          labelNode.classList.toggle("is-changed", isChanged(prop));
        },
      });
      installScrub(
        labelNode,
        () => {
          const p = parseNumeric(input.value);
          return p ? p.num : 0;
        },
        (nextNum) => {
          const formatted = formatNumeric(nextNum, unit);
          input.value = formatted;
          applyProp(prop, formatted, false);
          labelNode.classList.toggle("is-changed", isChanged(prop));
        },
        unit === "rem" ? 0.125 : step
      );
      labelNode.addEventListener("pointerup", () => history.push(livePatch.snapshot()));
      return el("div", { class: "rl-field" }, [labelNode, input]);
    }

    function colorField(prop, title) {
      const current = livePatch.getComputed(prop);
      const parsed = parseColor(current);
      const hex = parsed ? hexOf(parsed) : "#000000";
      const labelNode = el("label", { class: `rl-field-label${isChanged(prop) ? " is-changed" : ""}` }, [
        el("span", { text: title }),
      ]);
      const swatch = el("input", {
        class: "rl-swatch-input",
        type: "color",
        value: hex,
        onInput: () => {
          textIn.value = swatch.value;
          applyProp(prop, swatch.value, false);
          labelNode.classList.toggle("is-changed", isChanged(prop));
        },
        onChange: () => history.push(livePatch.snapshot()),
      });
      const textIn = el("input", {
        class: "rl-input rl-mono",
        type: "text",
        value: hex,
        onChange: () => {
          const v = textIn.value.trim();
          applyProp(prop, v);
          const p = parseColor(v);
          if (p) swatch.value = hexOf(p);
          labelNode.classList.toggle("is-changed", isChanged(prop));
        },
      });

      const eyeBtn =
        typeof window.EyeDropper === "function"
          ? el("button", {
              class: "rl-icon-btn",
              type: "button",
              title: t("eyedropper", "Pick a color from the page"),
              onClick: async () => {
                try {
                  const picked = await new window.EyeDropper().open();
                  if (picked?.sRGBHex) {
                    swatch.value = picked.sRGBHex;
                    textIn.value = picked.sRGBHex;
                    applyProp(prop, picked.sRGBHex);
                    labelNode.classList.toggle("is-changed", isChanged(prop));
                  }
                } catch {
                  // Cancelled eyedropper
                }
              },
            }, [svgIcon("eyedropper", 14)])
          : null;

      const tokenStrip =
        tokens.colorTokens.length > 0
          ? el(
              "div",
              { class: "rl-token-strip" },
              tokens.colorTokens.slice(0, 10).map((tok) =>
                el("button", {
                  class: "rl-token-chip",
                  type: "button",
                  title: `${tok.name}: ${tok.value}`,
                  style: { background: tok.value },
                  onClick: () => {
                    textIn.value = tok.varRef;
                    const pTok = parseColor(tok.value);
                    if (pTok) swatch.value = hexOf(pTok);
                    applyProp(prop, tok.varRef);
                    labelNode.classList.toggle("is-changed", isChanged(prop));
                  },
                })
              )
            )
          : null;

      return el("div", { class: "rl-field" }, [
        labelNode,
        el("div", { class: "rl-color-row" }, [swatch, textIn, eyeBtn]),
        tokenStrip,
      ]);
    }

    function selectField(prop, title, options) {
      const cur = livePatch.getComputed(prop);
      const labelNode = el("label", { class: `rl-field-label${isChanged(prop) ? " is-changed" : ""}` }, [
        el("span", { text: title }),
      ]);
      const sel = el("select", {
        class: "rl-select",
        onChange: () => {
          applyProp(prop, sel.value);
          labelNode.classList.toggle("is-changed", isChanged(prop));
        },
      });
      for (const opt of options) {
        const val = typeof opt === "string" ? opt : opt.value;
        const text = typeof opt === "string" ? opt : opt.label;
        const o = el("option", { value: val, text });
        if (val && cur.toLowerCase().includes(val.toLowerCase().split(",")[0].replace(/"/g, ""))) {
          o.selected = true;
        }
        sel.appendChild(o);
      }
      return el("div", { class: "rl-field" }, [labelNode, sel]);
    }

    function buildVisualSections() {
      const nodes = [];

      // Direct Text Editor
      if (livePatch.canEditText && matchesSearch("text", "copy", "content", "label")) {
        const textInput = el("input", {
          class: "rl-input",
          type: "text",
          value: livePatch.getText() || "",
          onInput: () => {
            livePatch.setText(textInput.value);
            updateMeta();
          },
          onChange: () => history.push(livePatch.snapshot()),
        });
        nodes.push(
          el("div", { class: "rl-section" }, [
            el("div", { class: "rl-section-head", text: t("directText", "Text Content") }),
            textInput,
          ])
        );
      }

      // Color & Surface
      if (matchesSearch("color", "background", "fill", "opacity", "token")) {
        const opVal = Math.round((parseFloat(livePatch.getComputed("opacity")) || 1) * 100);
        const opReadout = el("span", { class: "rl-mono", text: `${opVal}%` });
        const opRange = el("input", {
          class: "rl-range",
          type: "range",
          min: "0",
          max: "100",
          value: String(opVal),
          onInput: () => {
            opReadout.textContent = `${opRange.value}%`;
            applyProp("opacity", String(Number(opRange.value) / 100), false);
          },
          onChange: () => history.push(livePatch.snapshot()),
        });

        nodes.push(
          el("div", { class: "rl-section" }, [
            el("div", { class: "rl-section-head", text: t("surfaceColor", "Color & Tokens") }),
            colorField("color", t("prop.color", "Text color")),
            colorField("background-color", t("prop.background-color", "Background")),
            el("div", { class: "rl-field" }, [
              el("div", { class: "rl-field-label" }, [el("span", { text: t("prop.opacity", "Opacity") }), opReadout]),
              el("div", { class: "rl-range-row" }, [opRange]),
            ]),
          ])
        );
      }

      // Border & Radius
      if (matchesSearch("border", "radius", "corner", "stroke")) {
        nodes.push(
          el("div", { class: "rl-section" }, [
            el("div", { class: "rl-section-head", text: t("borderRadius", "Border & Radius") }),
            el("div", { class: "rl-grid-2" }, [
              numericField("border-radius", t("prop.border-radius", "Border radius")),
              numericField("border-width", t("prop.border-width", "Border width")),
            ]),
            el("div", { class: "rl-grid-2" }, [
              selectField("border-style", t("prop.border-style", "Border style"), ["none", "solid", "dashed", "dotted"]),
              colorField("border-color", t("prop.border-color", "Border color")),
            ]),
          ])
        );
      }

      // Structured Box Shadow
      if (matchesSearch("shadow", "elevation", "glow", "box-shadow")) {
        const sh = parseSimpleShadow(livePatch.getComputed("box-shadow"));
        const commitShadow = () => applyProp("box-shadow", serializeSimpleShadow(sh));
        const toggleBtn = el("button", {
          class: `rl-btn is-sm${sh.enabled ? " is-primary" : ""}`,
          type: "button",
          text: sh.enabled ? t("toggleOn", "On") : t("toggleOff", "Off"),
          onClick: () => {
            sh.enabled = !sh.enabled;
            toggleBtn.textContent = sh.enabled ? t("toggleOn", "On") : t("toggleOff", "Off");
            toggleBtn.classList.toggle("is-primary", sh.enabled);
            commitShadow();
          },
        });
        const mkNum = (key, lbl) => {
          const inp = el("input", {
            class: "rl-input rl-mono",
            type: "number",
            value: String(sh[key]),
            onInput: () => {
              sh.enabled = true;
              sh[key] = Number(inp.value) || 0;
              commitShadow();
            },
          });
          return el("div", { class: "rl-field" }, [el("span", { class: "rl-field-label", text: lbl }), inp]);
        };
        nodes.push(
          el("div", { class: "rl-section" }, [
            el("div", { class: "rl-section-head" }, [el("span", { text: t("elevationShadow", "Elevation Shadow") }), toggleBtn]),
            el("div", { class: "rl-grid-2" }, [mkNum("x", t("shadowSX", "Offset X")), mkNum("y", t("shadowSY", "Offset Y"))]),
            el("div", { class: "rl-grid-2" }, [mkNum("blur", t("shadowBlur", "Blur")), mkNum("spread", t("shadowSpread", "Spread"))]),
          ])
        );
      }

      return nodes;
    }

    function buildLayoutSections() {
      const nodes = [];

      // Interactive Visual CSS Box-Model Diagram!
      if (matchesSearch("margin", "padding", "box", "spacing", "model")) {
        const SIDES = ["top", "right", "bottom", "left"];
        const rect = activeTarget.getBoundingClientRect();
        const coreEl = el("div", { class: "rl-bm-core", text: `${roundPx(rect.width)}×${roundPx(rect.height)}` });
        const sideInputs = { margin: {}, padding: {} };
        const scrubStep = unit === "rem" ? 0.125 : 1;

        const refreshCoreDims = () => {
          const r = activeTarget.getBoundingClientRect();
          coreEl.textContent = `${roundPx(r.width)}×${roundPx(r.height)}`;
        };

        const applyBoxValue = (prefix, side, nextNum, allSides, commitHistory) => {
          const safeNum = prefix === "padding" ? Math.max(0, nextNum) : nextNum;
          const formatted = formatNumeric(safeNum, unit);
          const displayNum = String(safeNum);
          if (allSides) {
            for (const s of SIDES) {
              const pName = `${prefix}-${s}`;
              livePatch.set(pName, formatted);
              const peer = sideInputs[prefix][s];
              if (peer) {
                peer.value = displayNum;
                peer.classList.toggle("is-changed", isChanged(pName));
              }
            }
            if (commitHistory) history.push(livePatch.snapshot());
            updateMeta();
          } else {
            const pName = `${prefix}-${side}`;
            applyProp(pName, formatted, commitHistory);
            const peer = sideInputs[prefix][side];
            if (peer) {
              peer.value = displayNum;
              peer.classList.toggle("is-changed", isChanged(pName));
            }
          }
          refreshCoreDims();
        };

        const mkBmInput = (prefix, side, linked) => {
          const prop = `${prefix}-${side}`;
          const p = parseNumeric(livePatch.getComputed(prop));
          const val = p ? (unit === "rem" ? pxToRem(p.num, rootPx) : roundPx(p.num)) : 0;
          const inp = el("input", {
            class: `rl-bm-input${isChanged(prop) ? " is-changed" : ""}`,
            type: "text",
            value: String(val),
            title: t("boxScrubHint", "{prop} — drag left/right to scrub, click to type", { prop: t(`prop.${prop}`, prop) }),
            "aria-label": t(`prop.${prop}`, prop),
            onChange: () => {
              const parsed = parseNumeric(normalizeLengthInput(inp.value));
              if (parsed) {
                applyBoxValue(prefix, side, parsed.num, linked(), true);
              } else {
                const normalized = normalizeLengthInput(inp.value);
                if (linked()) {
                  for (const s of SIDES) livePatch.set(`${prefix}-${s}`, normalized);
                  history.push(livePatch.snapshot());
                  updateMeta();
                  renderBody();
                } else {
                  applyProp(prop, normalized);
                  inp.classList.toggle("is-changed", isChanged(prop));
                  refreshCoreDims();
                }
              }
            },
          });

          installInputScrub(inp, {
            getVal: () => {
              const parsed = parseNumeric(inp.value);
              return parsed ? parsed.num : 0;
            },
            setVal: (nextNum) => applyBoxValue(prefix, side, nextNum, linked(), false),
            onCommit: () => {
              history.push(livePatch.snapshot());
              updateMeta();
            },
            step: scrubStep,
            min: prefix === "padding" ? 0 : -Infinity,
          });

          sideInputs[prefix][side] = inp;
          return inp;
        };

        const mLinkBtn = el("button", {
          class: `rl-icon-btn${linkMargin ? " is-active" : ""}`,
          type: "button",
          title: t("linkMarginSides", "Link all margin sides"),
          onClick: () => {
            linkMargin = !linkMargin;
            renderBody();
          },
        }, [svgIcon(linkMargin ? "link" : "unlink", 13)]);

        const pLinkBtn = el("button", {
          class: `rl-icon-btn${linkPadding ? " is-active" : ""}`,
          type: "button",
          title: t("linkPaddingSides", "Link all padding sides"),
          onClick: () => {
            linkPadding = !linkPadding;
            renderBody();
          },
        }, [svgIcon(linkPadding ? "link" : "unlink", 13)]);

        const marginTag = el("span", {
          class: "rl-bm-tag is-scrubbable",
          title: t("scrubMarginHint", "Drag left/right to scrub all margin sides"),
          text: `${t("marginQ", "Margin")} (${unit})`,
        });
        installScrub(
          marginTag,
          () => {
            const p = parseNumeric(sideInputs.margin.top?.value);
            return p ? p.num : 0;
          },
          (nextNum) => applyBoxValue("margin", "top", nextNum, true, false),
          scrubStep,
          () => {
            history.push(livePatch.snapshot());
            updateMeta();
          }
        );

        const paddingTag = el("span", {
          class: "rl-bm-tag is-scrubbable",
          title: t("scrubPaddingHint", "Drag left/right to scrub all padding sides"),
          text: `${t("paddingQ", "Padding")} (${unit})`,
        });
        installScrub(
          paddingTag,
          () => {
            const p = parseNumeric(sideInputs.padding.top?.value);
            return p ? p.num : 0;
          },
          (nextNum) => applyBoxValue("padding", "top", Math.max(0, nextNum), true, false),
          scrubStep,
          () => {
            history.push(livePatch.snapshot());
            updateMeta();
          }
        );

        const diagram = el("div", { class: "rl-boxmodel" }, [
          el("div", { style: { width: "100%", display: "flex", justifyContent: "space-between", alignItems: "center" } }, [
            marginTag,
            mLinkBtn,
          ]),
          mkBmInput("margin", "top", () => linkMargin),
          el("div", { class: "rl-bm-mid" }, [
            mkBmInput("margin", "left", () => linkMargin),
            el("div", { class: "rl-bm-pad-frame" }, [
              el("div", { style: { width: "100%", display: "flex", justifyContent: "space-between", alignItems: "center" } }, [
                paddingTag,
                pLinkBtn,
              ]),
              mkBmInput("padding", "top", () => linkPadding),
              el("div", { class: "rl-bm-mid" }, [
                mkBmInput("padding", "left", () => linkPadding),
                coreEl,
                mkBmInput("padding", "right", () => linkPadding),
              ]),
              mkBmInput("padding", "bottom", () => linkPadding),
            ]),
            mkBmInput("margin", "right", () => linkMargin),
          ]),
          mkBmInput("margin", "bottom", () => linkMargin),
        ]);

        nodes.push(
          el("div", { class: "rl-section" }, [
            el("div", { class: "rl-section-head", text: t("visualBoxModel", "Interactive Box Model") }),
            diagram,
          ])
        );
      }

      // Dimensions
      if (matchesSearch("width", "height", "size", "min", "max")) {
        nodes.push(
          el("div", { class: "rl-section" }, [
            el("div", { class: "rl-section-head", text: t("dimensions", "Dimensions") }),
            el("div", { class: "rl-grid-2" }, [
              numericField("width", t("prop.width", "Width")),
              numericField("height", t("prop.height", "Height")),
              numericField("min-width", t("prop.min-width", "Min width")),
              numericField("max-width", t("prop.max-width", "Max width")),
            ]),
          ])
        );
      }

      // Display, Flex/Grid, Gap, Position
      if (matchesSearch("display", "flex", "grid", "gap", "align", "justify", "position", "z-index", "overflow")) {
        nodes.push(
          el("div", { class: "rl-section" }, [
            el("div", { class: "rl-section-head", text: t("layoutFlow", "Layout & Flow") }),
            el("div", { class: "rl-grid-2" }, [
              selectField("display", t("prop.display", "Display"), ["block", "flex", "inline-flex", "grid", "inline-block", "none"]),
              numericField("gap", t("prop.gap", "Gap")),
              selectField("flex-direction", t("prop.flex-direction", "Flex direction"), ["row", "column", "row-reverse", "column-reverse"]),
              selectField("align-items", t("prop.align-items", "Align items"), ["stretch", "flex-start", "center", "flex-end", "baseline"]),
              selectField("justify-content", t("prop.justify-content", "Justify content"), ["flex-start", "center", "flex-end", "space-between", "space-around"]),
              selectField("overflow", t("prop.overflow", "Overflow"), ["visible", "hidden", "auto", "clip"]),
              selectField("position", t("prop.position", "Position"), ["static", "relative", "absolute", "fixed", "sticky"]),
              numericField("z-index", t("prop.z-index", "Z-Index"), 1),
            ]),
          ])
        );
      }

      return nodes;
    }

    function buildTypeFxSections() {
      const nodes = [];

      // Typography
      if (matchesSearch("font", "type", "size", "weight", "line", "letter", "align", "case", "typography")) {
        const curAlign = livePatch.getComputed("text-align");
        const alignSeg = el("div", { class: "rl-seg-sm", style: { width: "100%", display: "grid", gridTemplateColumns: "repeat(4, 1fr)" } });
        const alignBtns = [];
        const alignDefs = [
          { val: "left", key: "alignL", fb: "L", titleKey: "alignLeft", titleFb: "Align left" },
          { val: "center", key: "alignC", fb: "C", titleKey: "alignCenter", titleFb: "Align center" },
          { val: "right", key: "alignR", fb: "R", titleKey: "alignRight", titleFb: "Align right" },
          { val: "justify", key: "alignJ", fb: "J", titleKey: "alignJustify", titleFb: "Align justify" },
        ];
        for (const a of alignDefs) {
          const b = el("button", {
            class: `rl-seg-btn${curAlign === a.val ? " is-active" : ""}`,
            type: "button",
            text: t(a.key, a.fb),
            title: t(a.titleKey, a.titleFb),
            onClick: () => {
              applyProp("text-align", a.val);
              alignBtns.forEach((x) => x.classList.toggle("is-active", x === b));
            },
          });
          alignBtns.push(b);
          alignSeg.appendChild(b);
        }

        nodes.push(
          el("div", { class: "rl-section" }, [
            el("div", { class: "rl-section-head", text: t("typography", "Typography") }),
            selectField("font-family", t("prop.font-family", "Font"), FONT_OPTIONS),
            el("div", { class: "rl-grid-2" }, [
              numericField("font-size", t("prop.font-size", "Font size")),
              selectField("font-weight", t("prop.font-weight", "Weight"), ["300", "400", "500", "600", "700", "800"]),
              numericField("line-height", t("prop.line-height", "Line height")),
              numericField("letter-spacing", t("prop.letter-spacing", "Letter spacing")),
            ]),
            el("div", { class: "rl-grid-2" }, [
              el("div", { class: "rl-field" }, [el("span", { class: "rl-field-label", text: t("prop.text-align", "Alignment") }), alignSeg]),
              selectField("text-transform", t("prop.text-transform", "Case"), ["none", "uppercase", "lowercase", "capitalize"]),
            ]),
          ])
        );
      }

      // Structured Transform FX
      if (matchesSearch("transform", "rotate", "scale", "translate", "move", "fx")) {
        const tr = parseSimpleTransform(livePatch.getComputed("transform"));
        const commitTr = () => applyProp("transform", serializeSimpleTransform(tr));
        const mkTr = (key, lbl, step = 1) => {
          const inp = el("input", {
            class: "rl-input rl-mono",
            type: "number",
            step: String(step),
            value: String(tr[key]),
            onInput: () => {
              tr[key] = Number(inp.value) || 0;
              commitTr();
            },
          });
          return el("div", { class: "rl-field" }, [el("span", { class: "rl-field-label", text: lbl }), inp]);
        };

        nodes.push(
          el("div", { class: "rl-section" }, [
            el("div", { class: "rl-section-head" }, [
              el("span", { text: t("transformFx", "Transform FX") }),
              el("button", {
                class: "rl-btn is-ghost is-sm",
                type: "button",
                text: t("reset", "Reset"),
                onClick: () => {
                  tr.tx = 0;
                  tr.ty = 0;
                  tr.rotate = 0;
                  tr.scale = 1;
                  commitTr();
                  renderBody();
                },
              }),
            ]),
            el("div", { class: "rl-grid-2" }, [
              mkTr("tx", `${t("tfTX", "Move X")} (px)`, 1),
              mkTr("ty", `${t("tfTY", "Move Y")} (px)`, 1),
              mkTr("rotate", `${t("tfRot", "Rotate")} (deg)`, 1),
              mkTr("scale", t("tfScale", "Scale"), 0.05),
            ]),
          ])
        );
      }

      return nodes;
    }

    function renderBody() {
      clear(body);
      let sections = [];
      if (searchQuery) {
        sections = [...buildVisualSections(), ...buildLayoutSections(), ...buildTypeFxSections()];
      } else if (activeTab === "visual") {
        sections = buildVisualSections();
      } else if (activeTab === "layout") {
        sections = buildLayoutSections();
      } else {
        sections = buildTypeFxSections();
      }

      if (!sections.length) {
        body.appendChild(
          el("div", { class: "rl-empty-state" }, [
            el("div", { text: t("noPropMatches", "No matching CSS properties") }),
          ])
        );
        return;
      }
      for (const s of sections) body.appendChild(s);
    }

    renderBody();
    updateMeta();

    const panelH = Math.min(560, Math.max(400, window.innerHeight - 124));
    const pos = placePopover(
      target.getBoundingClientRect(),
      { width: 392, height: panelH },
      { width: window.innerWidth, height: Math.max(420, window.innerHeight - 108) }
    );
    card.style.left = `${Math.round(pos.left)}px`;
    card.style.top = `${Math.round(Math.max(12, Math.min(pos.top, window.innerHeight - 112 - panelH)))}px`;

    cleanupDrag = makeDraggable(card, head);
  }

  return {
    open,
    close,
    isOpen: () => Boolean(card),
  };
}

  exports.createStyleInspector = createStyleInspector;
  };

  __mods["ui/audit-drawer.js"] = function(__req, exports) {
const { el, clear, svgIcon } = __req("ui/dom-builder.js");
const { isOverlayNode, quickLabel, cssPath } = __req("core/dom.js");
const { auditElement, groupAuditFindings } = __req("core/color-a11y.js");
const { createFrameScheduler } = __req("core/raf.js");

const CHECK_TITLE_KEYS = {
  contrast: ["auditCheckContrast", "Low text contrast"],
  alt: ["auditCheckAlt", "Missing image alt"],
  name: ["auditCheckName", "Missing accessible name"],
  targetSize: ["auditCheckTargetSize", "Undersized touch target"],
  overflow: ["auditCheckOverflow", "Horizontal overflow"],
  textClipping: ["auditCheckClipping", "Text clipped (WCAG 1.4.4 / 1.4.12)"],
};

function createAuditDrawer(root, { store, t, actions }) {
  let drawerEl = null;
  let cancelToken = 0;
  let scanScheduler = null;
  let rescanRaf = 0;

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
    if (store.getState().auditScanning) {
      store.setState({ auditScanning: false });
    }
  }

  function close() {
    stopScan();
    if (drawerEl) {
      drawerEl.remove();
      drawerEl = null;
    }
  }

  function runScan() {
    if (scanScheduler) {
      scanScheduler.cancel();
      scanScheduler = null;
    }
    if (rescanRaf) {
      cancelAnimationFrame(rescanRaf);
      rescanRaf = 0;
    }
    const token = ++cancelToken;
    const allNodes = Array.from(document.body.querySelectorAll("*")).filter((node) => !isOverlayNode(node));
    const total = Math.max(1, allNodes.length);
    const collected = [];
    let cursor = 0;
    let lastProgress = 0;
    let lastProgressTs = null;

    store.setState({ auditScanning: true, auditProgress: 0, auditFindings: [] });

    const scheduler = createFrameScheduler(step, 60);
    scanScheduler = scheduler;

    function step(ts) {
      if (token !== cancelToken) return;
      const end = Math.min(allNodes.length, cursor + 45);
      for (; cursor < end; cursor++) {
        const node = allNodes[cursor];
        const rect = node.getBoundingClientRect();
        if (rect.width === 0 && rect.height === 0) continue;
        const rows = auditElement(node);
        for (const r of rows) {
          if (r.status === "pass") continue;
          const titleMeta = CHECK_TITLE_KEYS[r.check];
          collected.push({
            ...r,
            element: node,
            label: quickLabel(node),
            selector: cssPath(node),
            title: titleMeta ? t(titleMeta[0], titleMeta[1]) : r.check,
            detail: r.fix
              ? (r.check === "targetSize"
                  ? t("auditFixTargetSummary", "Resize target {before} → ≥{after}", { before: r.fix.before, after: r.fix.after })
                  : r.check === "overflow"
                  ? t("auditFixOverflowSummary", "Constrain {excess} overflow ({after})", { excess: r.value || r.fix.before, after: r.fix.after })
                  : (r.fix.summary || t("auditFixPropSummary", "Fix {prop}: {before} → {after}", { prop: r.fix.prop, before: r.fix.before, after: r.fix.after })))
              : t("auditMeasured", "Measured {val}", { val: r.value }),
          });
        }
      }
      const progress = Math.min(100, Math.round((cursor / total) * 100));
      if (cursor < allNodes.length) {
        if (progress !== lastProgress && (lastProgressTs === null || ts - lastProgressTs >= 50 || ts < lastProgressTs)) {
          lastProgress = progress;
          lastProgressTs = ts;
          store.setState({ auditProgress: progress });
        }
        scheduler.schedule();
      } else {
        store.setState({
          auditScanning: false,
          auditProgress: 100,
          auditFindings: collected,
        });
        if (scanScheduler === scheduler) scanScheduler = null;
      }
    }

    scheduler.schedule();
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

    const findings = state.auditFindings || [];
    const groupedArr = groupAuditFindings(findings);
    const byCheck = Object.fromEntries(groupedArr.map((g) => [g.check, g.items]));
    const filter = state.auditFilter || "all";
    const overflowAndClip = [...(byCheck.overflow || []), ...(byCheck.textClipping || [])];
    const visible =
      filter === "all" ? findings : filter === "overflow" ? overflowAndClip : byCheck[filter] || [];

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
              class: "rl-btn is-sm",
              type: "button",
              text: t("rescan", "Rescan"),
              onClick: runScan,
            }),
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

    const tabs = el("div", { class: "rl-drawer-tabs", role: "tablist" }, [
      catTab("all", t("all", "All"), findings.length, filter),
      catTab("contrast", t("a11yAuditGroupContrast", "Contrast"), (byCheck.contrast || []).length, filter),
      catTab("alt", t("auditTabAlt", "Alt"), (byCheck.alt || []).length, filter),
      catTab("targetSize", t("auditTabTarget", "Target"), (byCheck.targetSize || []).length, filter),
      catTab("overflow", t("auditTabOverflow", "Overflow"), overflowAndClip.length, filter),
    ]);

    const body = el("div", { class: "rl-drawer-body" });

    if (state.auditScanning) {
      body.appendChild(
        el("div", { class: "rl-empty-state" }, [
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
    } else {
      for (const item of visible) {
        const severityColor = item.status === "fail" ? "var(--rl-ink)" : "var(--rl-amber)";
        const swatchPair = item.check === "contrast" && item.fix
          ? el("span", { class: "rl-swatch-pair", "aria-hidden": "true" }, [
              el("span", { class: "rl-swatch-dot", style: { background: item.fix.before } }),
              el("span", { class: "rl-swatch-arrow", text: "→" }),
              el("span", { class: "rl-swatch-dot", style: { background: item.fix.after } }),
            ])
          : null;
        body.appendChild(
          el("div", {
            class: "rl-list-item",
            onMouseenter: () => item.element && actions.highlightElement(item.element),
            onMouseleave: () => actions.clearHighlight(),
          }, [
            el("div", { class: "rl-list-top" }, [
              el("span", { style: { fontWeight: "600", color: severityColor, fontSize: "12px" }, text: item.title }),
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
                        runScan();
                      });
                    },
                  })
                : null,
            ]),
          ])
        );
      }
    }

    drawerEl.appendChild(head);
    if (progressBar) drawerEl.appendChild(progressBar);
    drawerEl.appendChild(tabs);
    drawerEl.appendChild(body);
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
    if (changed.some((k) => ["mode", "minimized", "settings", "auditScanning", "auditProgress", "auditFindings", "auditFilter"].includes(k))) {
      render();
    }
  });

  return {
    runScan,
    render,
    close,
    destroy() {
      unsub();
      close();
    },
  };
}

  exports.createAuditDrawer = createAuditDrawer;
  };

  __mods["ui/draw-studio.js"] = function(__req, exports) {
const { el, clear, svgIcon } = __req("ui/dom-builder.js");
const { createFrameScheduler } = __req("core/raf.js");
const { snapAngle } = __req("core/geometry.js");
const { createMagneticDockController } = __req("ui/magnetic-dock.js");
const { SHAPE_DEFS, DRAW_COLORS, DRAW_WIDTHS, hitTestHandle, hitTestDraw, resizeHandleCursor, moveDrawItem, applyResize, renderDrawItem, renderTypingDraft, createDrawDocument, shouldShowDrawCanvas, clientToPagePoint } = __req("core/draw-engine.js");

const SHAPE_IDS = new Set(SHAPE_DEFS.map((s) => s.id));

function createDrawStudio(root, { store, t, actions, onSend, onClose }) {
  const doc = createDrawDocument();
  let canvas = null;
  let ctx = null;
  let isEditing = false;
  let sending = false;
  let barWrap = null;
  let barInner = null;
  let bar = null;
  let magnetic = null;
  let menu = null;
  let openMenuKind = null; // null | "shapes" | "color" | "width"
  let typing = null; // { x, y, color, width, text }
  let caretVisible = true;
  let caretTimer = null;
  const redrawScheduler = createFrameScheduler(redraw, 60);

  let activeTool = "stroke";
  let lastShape = "arrow";
  let activeColor = DRAW_COLORS[0].value;
  let activeWidth = DRAW_WIDTHS[1].value;

  let draftItem = null;
  let draftAngleDeg = null;
  let dragMode = null; // null | draw | move | resize
  let resizeHandle = null;
  let dragStart = null;
  let dragOrigItem = null;

  let openMenuAnchor = null;

  function closeMenu() {
    if (menu) {
      menu.remove();
      menu = null;
    }
    if (openMenuAnchor) {
      openMenuAnchor.setAttribute("aria-expanded", "false");
      openMenuAnchor = null;
    }
    openMenuKind = null;
  }

  function syncDrawDockAttrs() {
    if (!barWrap) return;
    const settings = store.getState().settings;
    const drawDock = settings.drawDock || "top-center";
    const mainDock = settings.dock || "bottom-center";
    const sameEdge = drawDock.startsWith("top-") === mainDock.startsWith("top-");
    barWrap.dataset.dock = drawDock;
    barWrap.dataset.sameSlot = sameEdge ? "true" : "false";
  }

  function resizeCanvas() {
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    ctx = canvas.getContext("2d");
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    redraw();
  }

  function toPagePoint(ev) {
    return clientToPagePoint(ev.clientX, ev.clientY, window.scrollX || 0, window.scrollY || 0);
  }

  function scheduleRedraw() {
    if (!canvas || (!isEditing && doc.getItems().length === 0)) return;
    redrawScheduler.schedule();
  }

  function redraw() {
    if (!ctx || !canvas) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const sx = window.scrollX || 0;
    const sy = window.scrollY || 0;
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.translate(-sx, -sy);
    const selId = isEditing ? doc.getSelectedId() : null;
    for (const item of doc.getItems()) {
      renderDrawItem(ctx, item, { selected: isEditing && item.id === selId });
    }
    if (isEditing && draftItem) {
      renderDrawItem(ctx, draftItem, { selected: false });
      if (typeof draftAngleDeg === "number" && (draftItem.type === "line" || draftItem.type === "arrow")) {
        ctx.save();
        const label = `${draftAngleDeg}°`;
        ctx.font = '600 11px "JetBrains Mono", ui-monospace, monospace';
        const tw = ctx.measureText(label).width;
        const bx = draftItem.x2 + 12;
        const by = draftItem.y2 - 26;
        ctx.fillStyle = "rgba(14, 15, 19, 0.9)";
        ctx.fillRect(bx - 5, by - 4, tw + 10, 20);
        ctx.fillStyle = "#f3f2ee";
        ctx.textBaseline = "top";
        ctx.fillText(label, bx, by);
        ctx.restore();
      }
    }
    if (isEditing && typing) {
      renderTypingDraft(ctx, typing, caretVisible);
    }
    ctx.restore();
  }

  function stopCaretBlink() {
    if (caretTimer !== null) {
      clearInterval(caretTimer);
      caretTimer = null;
    }
    caretVisible = true;
  }

  function startCaretBlink() {
    stopCaretBlink();
    caretVisible = true;
    caretTimer = setInterval(() => {
      if (!typing) {
        stopCaretBlink();
        return;
      }
      caretVisible = !caretVisible;
      redraw();
    }, 530);
  }

  function commitTyping() {
    if (!typing) return;
    const draft = typing;
    typing = null;
    stopCaretBlink();
    if (draft.text !== "") {
      doc.add({
        type: "text",
        x: draft.x,
        y: draft.y,
        text: draft.text,
        color: draft.color,
        width: draft.width,
      });
      renderBar();
    }
    redraw();
  }

  function cancelTyping() {
    if (!typing) return;
    typing = null;
    stopCaretBlink();
    redraw();
  }

  function eraseAt(x, y) {
    const idx = hitTestDraw(doc.getItems(), x, y, 12);
    if (idx === -1) return false;
    doc.remove(doc.getItems()[idx].id);
    redraw();
    renderBar();
    return true;
  }

  function updateCursorAt(x, y) {
    if (!canvas) return;
    if (activeTool !== null) {
      canvas.style.cursor = activeTool === "text" ? "text" : "crosshair";
      return;
    }
    const items = doc.getItems();
    const selItem = items.find((it) => it.id === doc.getSelectedId());
    if (selItem) {
      const h = hitTestHandle(selItem, x, y);
      if (h) {
        canvas.style.cursor = resizeHandleCursor(h);
        return;
      }
    }
    canvas.style.cursor = hitTestDraw(items, x, y) !== -1 ? "move" : "default";
  }

  function onPointerDown(ev) {
    if (!isEditing || ev.button !== 0 || (magnetic && magnetic.isDragging())) return;
    if (menu) {
      closeMenu();
      return;
    }
    const { x, y } = toPagePoint(ev);
    if (activeTool !== "text" && typing !== null) {
      commitTyping();
    }

    if (activeTool === "eraser") {
      eraseAt(x, y);
      return;
    }

    if (activeTool === "step") {
      const created = doc.add({
        type: "step",
        x,
        y,
        step: doc.nextStepNumber(),
        color: activeColor,
        width: activeWidth,
      });
      doc.select(created.id);
      redraw();
      renderBar();
      return;
    }

    if (activeTool === "text") {
      ev.preventDefault();
      if (typing !== null) commitTyping();
      doc.select(null);
      typing = { x, y, color: activeColor, width: activeWidth, text: "" };
      if (canvas) canvas.focus({ preventScroll: true });
      startCaretBlink();
      redraw();
      return;
    }

    if (activeTool === null) {
      const items = doc.getItems();
      const selItem = items.find((it) => it.id === doc.getSelectedId());
      if (selItem) {
        const handle = hitTestHandle(selItem, x, y, 12);
        if (handle) {
          dragMode = "resize";
          resizeHandle = handle;
          dragStart = { x, y };
          dragOrigItem = JSON.parse(JSON.stringify(selItem));
          return;
        }
      }
      const hitIdx = hitTestDraw(items, x, y);
      if (hitIdx !== -1) {
        const hit = items[hitIdx];
        doc.select(hit.id);
        dragMode = "move";
        dragStart = { x, y };
        dragOrigItem = JSON.parse(JSON.stringify(hit));
        redraw();
        return;
      }
      doc.select(null);
      redraw();
      return;
    }

    dragMode = "draw";
    dragStart = { x, y };
    draftAngleDeg = null;
    if (activeTool === "stroke") {
      draftItem = { type: "stroke", points: [{ x, y }], color: activeColor, width: activeWidth };
    } else if (activeTool === "line" || activeTool === "arrow") {
      draftItem = { type: activeTool, x1: x, y1: y, x2: x, y2: y, color: activeColor, width: activeWidth };
    } else if (activeTool === "rect" || activeTool === "ellipse") {
      draftItem = { type: activeTool, x, y, w: 0, h: 0, color: activeColor, width: activeWidth };
    }
    redraw();
  }

  function onPointerMove(ev) {
    if (!isEditing || (magnetic && magnetic.isDragging())) return;
    const { x, y } = toPagePoint(ev);

    if (activeTool === "eraser" && ev.buttons === 1) {
      eraseAt(x, y);
      return;
    }

    if (!dragMode) {
      updateCursorAt(x, y);
      return;
    }

    if (dragMode === "draw" && draftItem) {
      if (draftItem.type === "stroke") {
        draftItem.points.push({ x, y });
      } else if (draftItem.type === "line" || draftItem.type === "arrow") {
        if (ev.shiftKey) {
          const snapped = snapAngle({ x: draftItem.x1, y: draftItem.y1 }, { x, y });
          draftItem.x2 = snapped.x;
          draftItem.y2 = snapped.y;
          draftAngleDeg = Math.round(
            ((Math.atan2(snapped.y - draftItem.y1, snapped.x - draftItem.x1) * 180) / Math.PI + 360) % 360
          );
        } else {
          draftItem.x2 = x;
          draftItem.y2 = y;
          draftAngleDeg = null;
        }
      } else if (draftItem.type === "rect" || draftItem.type === "ellipse") {
        draftItem.w = x - draftItem.x;
        draftItem.h = y - draftItem.y;
      }
      scheduleRedraw();
    } else if (dragMode === "move" && dragOrigItem && dragStart) {
      const moved = moveDrawItem(dragOrigItem, x - dragStart.x, y - dragStart.y);
      doc.update(dragOrigItem.id, moved, false);
      scheduleRedraw();
    } else if (dragMode === "resize" && dragOrigItem && resizeHandle) {
      const resized = applyResize(dragOrigItem, resizeHandle, x, y, ev.shiftKey);
      doc.update(dragOrigItem.id, resized, false);
      scheduleRedraw();
    }
  }

  function onPointerUp() {
    if (!dragMode) return;
    if (dragMode === "draw" && draftItem) {
      const tooSmall =
        (draftItem.type === "stroke" && (draftItem.points || []).length < 2) ||
        ((draftItem.type === "line" || draftItem.type === "arrow") &&
          Math.hypot(draftItem.x2 - draftItem.x1, draftItem.y2 - draftItem.y1) < 5) ||
        ((draftItem.type === "rect" || draftItem.type === "ellipse") &&
          Math.abs(draftItem.w) < 5 &&
          Math.abs(draftItem.h) < 5);

      if (!tooSmall) {
        const created = doc.add(draftItem);
        doc.select(created.id);
        activeTool = null;
      }
      draftItem = null;
      draftAngleDeg = null;
      renderBar();
    } else if ((dragMode === "move" || dragMode === "resize") && dragOrigItem) {
      const current = doc.getItems().find((it) => it.id === dragOrigItem.id);
      if (current) {
        doc.update(dragOrigItem.id, dragOrigItem, false);
        doc.update(dragOrigItem.id, current, true);
        renderBar();
      }
    }
    dragMode = null;
    resizeHandle = null;
    dragStart = null;
    dragOrigItem = null;
    redrawScheduler.cancel();
    redraw();
  }

  function onKeyDown(ev) {
    if (!isEditing || !canvas) return;
    if (typing !== null) {
      if (!ev.ctrlKey && !ev.metaKey && !ev.altKey) {
        ev.preventDefault();
        ev.stopPropagation();
        if (ev.key === "Enter") {
          commitTyping();
        } else if (ev.key === "Escape") {
          cancelTyping();
        } else if (ev.key === "Backspace") {
          typing.text = Array.from(typing.text).slice(0, -1).join("");
          startCaretBlink();
          redraw();
        } else if (ev.key.length === 1) {
          typing.text += ev.key;
          startCaretBlink();
          redraw();
        }
      }
      return;
    }
    if ((ev.key === "Delete" || ev.key === "Backspace") && doc.getSelectedId()) {
      ev.preventDefault();
      doc.remove(doc.getSelectedId());
      redraw();
      renderBar();
    } else if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === "z") {
      ev.preventDefault();
      if (ev.shiftKey) doc.redo();
      else doc.undo();
      redraw();
      renderBar();
    }
  }

  function openFlyout(kind, anchor, rows, onPick, activeValue) {
    if (openMenuKind === kind) {
      closeMenu();
      return;
    }
    closeMenu();
    openMenuKind = kind;
    openMenuAnchor = anchor;
    if (anchor) anchor.setAttribute("aria-expanded", "true");
    menu = el("div", { class: "rl-dmenu", role: "menu" });

    for (const row of rows) {
      const isActive = row.value === activeValue;
      menu.appendChild(
        el(
          "button",
          {
            class: `rl-dmenu-item${isActive ? " is-active" : ""}`,
            type: "button",
            role: "menuitem",
            onClick: () => {
              closeMenu();
              onPick(row.value);
            },
          },
          [
            row.icon ? svgIcon(row.icon, 15) : null,
            row.color ? el("span", { class: "rl-dcolor-dot", style: { background: row.color } }) : null,
            row.width ? el("span", { class: "rl-dwidth-line", style: { height: `${row.width}px` } }) : null,
            el("span", { text: row.label }),
          ]
        )
      );
    }

    root.appendChild(menu);
    const ar = anchor.getBoundingClientRect();
    const mw = menu.offsetWidth || 156;
    const mh = menu.offsetHeight || 190;
    const left = Math.max(10, Math.min(window.innerWidth - mw - 10, ar.left + ar.width / 2 - mw / 2));
    const drawDock = store.getState().settings.drawDock || "top-center";
    const preferUp = drawDock.startsWith("bottom");
    const top = preferUp
      ? ar.top - mh - 8 >= 10
        ? ar.top - mh - 8
        : Math.min(window.innerHeight - mh - 10, ar.bottom + 8)
      : ar.bottom + 8 + mh < window.innerHeight
        ? ar.bottom + 8
        : Math.max(10, ar.top - mh - 8);
    menu.style.left = `${Math.round(left)}px`;
    menu.style.top = `${Math.round(top)}px`;
  }

  function renderBar() {
    if (!bar || (magnetic && magnetic.isDragging())) return;
    syncDrawDockAttrs();
    bar.setAttribute("aria-label", t("drawStudioAria", "Vector Drawing Studio"));
    clear(bar);

    const activeShapeDef = SHAPE_DEFS.find((s) => s.id === activeTool);
    const displayShapeDef = activeShapeDef || SHAPE_DEFS.find((s) => s.id === lastShape) || SHAPE_DEFS[1];
    const isShapeActive = Boolean(activeShapeDef);

    const toggleSimpleTool = (toolId) => {
      closeMenu();
      commitTyping();
      activeTool = activeTool === toolId ? null : toolId;
      doc.select(null);
      redraw();
      renderBar();
    };

    const grip = el(
      "button",
      {
        class: "rl-grip",
        type: "button",
        title: t("dragDrawDock", "Drag to move draw bar · Double-click to recenter"),
        "aria-label": t("drawDockMoveAria", "Move drawing toolbar"),
      },
      [svgIcon("grip", 14)]
    );
    grip.addEventListener("pointerdown", (ev) => {
      ev.preventDefault();
      if (magnetic) magnetic.startDrag(ev, { immediate: true });
    });
    grip.addEventListener("dblclick", (ev) => {
      ev.preventDefault();
      if (magnetic) magnetic.animateDockTo("top-center");
    });

    const toolGroup = el("div", { class: "rl-seg-track" });

    toolGroup.appendChild(
      el(
        "button",
        {
          class: `rl-tool-btn is-icon${activeTool === "stroke" ? " is-active" : ""}`,
          type: "button",
          title: t("drawBrush", "Brush"),
          "aria-label": t("drawBrush", "Brush"),
          onClick: () => toggleSimpleTool("stroke"),
        },
        [svgIcon("draw", 15)]
      )
    );

    const shapesBtn = el(
      "button",
      {
        class: `rl-tool-btn rl-tool-grouped${isShapeActive ? " is-active" : ""}`,
        type: "button",
        title: t("drawShapes", "Shapes"),
        "aria-label": t("drawShapes", "Shapes"),
        "aria-haspopup": "menu",
        "aria-expanded": String(openMenuKind === "shapes"),
        onClick: () => {
          commitTyping();
          openFlyout(
            "shapes",
            shapesBtn,
            SHAPE_DEFS.map((def) => ({
              value: def.id,
              icon: def.icon,
              label: t(def.labelKey, def.fallback),
            })),
            (picked) => {
              lastShape = picked;
              activeTool = picked;
              doc.select(null);
              redraw();
              renderBar();
            },
            isShapeActive ? activeTool : null
          );
        },
      },
      [svgIcon(displayShapeDef.icon, 15), el("span", { class: "rl-dchev" }, [svgIcon("chevronDown", 11)])]
    );
    toolGroup.appendChild(shapesBtn);

    toolGroup.appendChild(
      el(
        "button",
        {
          class: `rl-tool-btn is-icon${activeTool === "eraser" ? " is-active" : ""}`,
          type: "button",
          title: t("drawErase", "Erase"),
          "aria-label": t("drawErase", "Erase"),
          onClick: () => toggleSimpleTool("eraser"),
        },
        [svgIcon("eraser", 15)]
      )
    );

    toolGroup.appendChild(
      el(
        "button",
        {
          class: `rl-tool-btn is-icon${activeTool === "text" ? " is-active" : ""}`,
          type: "button",
          title: t("drawText", "Text"),
          "aria-label": t("drawText", "Text"),
          onClick: () => toggleSimpleTool("text"),
        },
        [svgIcon("text", 15)]
      )
    );

    toolGroup.appendChild(
      el(
        "button",
        {
          class: `rl-tool-btn is-icon${activeTool === null ? " is-active" : ""}`,
          type: "button",
          title: t("drawSelect", "Select & adjust points"),
          "aria-label": t("drawSelect", "Select & adjust points"),
          onClick: () => {
            closeMenu();
            commitTyping();
            activeTool = null;
            renderBar();
          },
        },
        [svgIcon("pointer", 15)]
      )
    );

    const colorBtn = el(
      "button",
      {
        class: "rl-tool-btn rl-tool-grouped",
        type: "button",
        title: t("drawColor", "Color"),
        "aria-label": t("drawColor", "Color"),
        "aria-haspopup": "menu",
        onClick: () => {
          openFlyout(
            "color",
            colorBtn,
            DRAW_COLORS.map((c) => ({ value: c.value, color: c.value, label: t(c.labelKey, c.name) })),
            (val) => {
              activeColor = val;
              if (typing) {
                typing.color = val;
                redraw();
              }
              renderBar();
            },
            activeColor
          );
        },
      },
      [
        el("span", { class: "rl-dcolor-dot", style: { background: activeColor } }),
        el("span", { class: "rl-dchev" }, [svgIcon("chevronDown", 11)]),
      ]
    );

    const widthBtn = el(
      "button",
      {
        class: "rl-tool-btn rl-tool-grouped",
        type: "button",
        title: t("drawWidth", "Thickness"),
        "aria-label": t("drawWidth", "Thickness"),
        "aria-haspopup": "menu",
        onClick: () => {
          openFlyout(
            "width",
            widthBtn,
            DRAW_WIDTHS.map((w) => ({ value: w.value, width: w.value, label: t(w.labelKey, w.fallback) })),
            (val) => {
              activeWidth = val;
              renderBar();
            },
            activeWidth
          );
        },
      },
      [
        el("span", { class: "rl-dwidth-line", style: { width: "16px", height: `${activeWidth}px` } }),
        el("span", { class: "rl-dchev" }, [svgIcon("chevronDown", 11)]),
      ]
    );

    const undoBtn = el(
      "button",
      {
        class: "rl-icon-btn",
        type: "button",
        disabled: !doc.canUndo(),
        title: t("drawUndo", "Undo"),
        "aria-label": t("drawUndo", "Undo"),
        onClick: () => {
          closeMenu();
          commitTyping();
          doc.undo();
          redraw();
          renderBar();
        },
      },
      [svgIcon("undo", 15)]
    );

    const redoBtn = el(
      "button",
      {
        class: "rl-icon-btn",
        type: "button",
        disabled: !doc.canRedo(),
        title: t("drawRedo", "Redo"),
        "aria-label": t("drawRedo", "Redo"),
        onClick: () => {
          closeMenu();
          commitTyping();
          doc.redo();
          redraw();
          renderBar();
        },
      },
      [svgIcon("redo", 15)]
    );

    const clearBtn = el(
      "button",
      {
        class: "rl-icon-btn is-danger",
        type: "button",
        disabled: doc.getItems().length === 0,
        title: t("drawClear", "Clear drawings"),
        "aria-label": t("drawClear", "Clear drawings"),
        onClick: () => {
          closeMenu();
          cancelTyping();
          doc.clear();
          redraw();
          renderBar();
        },
      },
      [svgIcon("trash", 15)]
    );

    const sendBtn = el(
      "button",
      {
        class: "rl-btn is-primary is-sm",
        type: "button",
        disabled: sending || (doc.getItems().length === 0 && !typing?.text),
        onClick: () => {
          if (sending) return;
          closeMenu();
          commitTyping();
          const items = doc.serialize();
          doc.select(null);
          redraw();
          const dataUrl = canvas ? canvas.toDataURL("image/png") : "";
          sending = true;
          renderBar();
          Promise.resolve(onSend ? onSend({ items, dataUrl, width: window.innerWidth, height: window.innerHeight }) : undefined)
            .catch(() => {})
            .finally(() => {
              sending = false;
              renderBar();
            });
        },
      },
      [svgIcon("send", 13), el("span", { text: t("sendSketch", "Send Sketch") })]
    );

    const closeBtn = el(
      "button",
      {
        class: "rl-icon-btn",
        type: "button",
        title: t("drawExit", "Exit canvas"),
        "aria-label": t("drawExit", "Exit canvas"),
        onClick: () => {
          closeMenu();
          commitTyping();
          if (onClose) onClose();
        },
      },
      [svgIcon("close", 15)]
    );

    bar.appendChild(grip);
    bar.appendChild(toolGroup);
    bar.appendChild(el("span", { class: "rl-divider" }));
    bar.appendChild(colorBtn);
    bar.appendChild(widthBtn);
    bar.appendChild(el("span", { class: "rl-divider" }));
    bar.appendChild(undoBtn);
    bar.appendChild(redoBtn);
    bar.appendChild(clearBtn);
    bar.appendChild(sendBtn);
    bar.appendChild(closeBtn);

    if (canvas) {
      canvas.style.cursor = activeTool === null ? "default" : activeTool === "text" ? "text" : "crosshair";
    }
  }

  function ensureCanvas() {
    if (canvas) return;
    canvas = el("canvas", { class: "rl-draw-canvas", tabindex: "-1" });
    root.appendChild(canvas);
    window.addEventListener("resize", resizeCanvas);
    window.addEventListener("scroll", scheduleRedraw, { passive: true, capture: true });
    resizeCanvas();
  }

  function removeCanvas() {
    redrawScheduler.cancel();
    if (!canvas) return;
    canvas.removeEventListener("pointerdown", onPointerDown);
    canvas.remove();
    canvas = null;
    ctx = null;
    window.removeEventListener("resize", resizeCanvas);
    window.removeEventListener("scroll", scheduleRedraw, { capture: true });
  }

  function syncCanvasVisibility() {
    const st = store.getState();
    const visible = shouldShowDrawCanvas({
      active: isEditing,
      itemCount: doc.getItems().length,
      pinsHidden: Boolean(st.pinsHidden),
      minimized: Boolean(st.minimized),
    });
    if (!visible) {
      removeCanvas();
      return;
    }
    ensureCanvas();
    canvas.classList.toggle("is-passive", !isEditing);
    if (!isEditing) {
      canvas.style.cursor = "default";
    } else {
      canvas.style.cursor = activeTool === null ? "default" : activeTool === "text" ? "text" : "crosshair";
    }
    redraw();
  }

  function open() {
    if (isEditing) return;
    isEditing = true;
    ensureCanvas();
    canvas.classList.remove("is-passive");
    canvas.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove, { capture: true, passive: true });
    window.addEventListener("pointerup", onPointerUp, true);
    window.addEventListener("keydown", onKeyDown, true);

    barWrap = el("div", { class: "rl-draw-wrap" });
    barInner = el("div", { class: "rl-draw-inner" });
    bar = el("div", {
      class: "rl-draw-bar",
      role: "toolbar",
      "aria-label": t("drawStudioAria", "Vector Drawing Studio"),
    });
    barInner.appendChild(bar);
    barWrap.appendChild(barInner);

    magnetic = createMagneticDockController(root, {
      wrap: barWrap,
      inner: barInner,
      barEl: bar,
      getDock: () => store.getState().settings.drawDock || "top-center",
      setDock: (nextDock) => {
        if (actions && typeof actions.setDrawDock === "function") {
          actions.setDrawDock(nextDock);
        } else {
          store.updateSettings({ drawDock: nextDock });
        }
      },
      defaultDock: "top-center",
      t,
      getAvoidDock: () => store.getState().settings.dock,
      onDragStart: () => {
        closeMenu();
        commitTyping();
      },
      onDragEnd: () => {
        syncDrawDockAttrs();
      },
    });

    bar.addEventListener("pointerdown", (ev) => {
      if (ev.target === bar) {
        magnetic.startDrag(ev, { immediate: false });
      }
    });

    root.appendChild(barWrap);
    renderBar();
    redraw();
  }

  function close() {
    closeMenu();
    commitTyping();
    draftItem = null;
    draftAngleDeg = null;
    dragMode = null;
    resizeHandle = null;
    dragStart = null;
    dragOrigItem = null;
    doc.select(null);
    isEditing = false;

    if (magnetic) {
      magnetic.destroy();
      magnetic = null;
    }
    if (canvas) {
      canvas.removeEventListener("pointerdown", onPointerDown);
    }
    if (barWrap) {
      barWrap.remove();
      barWrap = null;
      barInner = null;
      bar = null;
    }
    window.removeEventListener("pointermove", onPointerMove, true);
    window.removeEventListener("pointerup", onPointerUp, true);
    window.removeEventListener("keydown", onKeyDown, true);
    redrawScheduler.cancel();
    syncCanvasVisibility();
  }

  const unsub = store.subscribe((st, changed) => {
    if (changed.includes("mode") || changed.includes("minimized")) {
      if (st.mode === "draw" && !st.minimized) open();
      else close();
      return;
    }
    if (changed.includes("pinsHidden")) {
      syncCanvasVisibility();
      return;
    }
    if (changed.includes("settings") && barWrap) {
      syncDrawDockAttrs();
      renderBar();
    }
  });

  return {
    open,
    close,
    isTyping: () => typing !== null,
    getDocument: () => doc,
    animateDrawDockTo: (target) => magnetic && magnetic.animateDockTo(target),
    setTool: (tool) => {
      commitTyping();
      if (SHAPE_IDS.has(tool)) lastShape = tool;
      activeTool = tool;
      renderBar();
    },
    destroy() {
      unsub();
      close();
      removeCanvas();
    },
  };
}

  exports.createDrawStudio = createDrawStudio;
  };

  __mods["ui/visual-diff.js"] = function(__req, exports) {
const { el, clear, svgIcon } = __req("ui/dom-builder.js");
const { locate } = __req("core/dom.js");
const { captureElementCrop, loadImageElement } = __req("core/capture.js");
const { createFrameScheduler } = __req("core/raf.js");
const { clampSplitRatio, clampOnionOpacity, computeDiffStageRect, computePixelDelta } = __req("core/baseline-diff.js");

const DIFF_SAMPLE_MAX_EDGE = 420;

function createVisualDiff(root, { store, t, actions, apiBase = "" }) {
  let layer = null;
  let stageEl = null;
  let beforeImg = null;
  let elBox = null;
  let diffCanvas = null;
  let dividerEl = null;
  let beforeCorner = null;
  let afterCorner = null;
  let hudEl = null;
  let readoutEl = null;
  let deltaBadgeEl = null;
  let onionRangeEl = null;
  let blinkBtnEl = null;
  let modeBtns = {};

  let activeBaseline = null;
  let activeTarget = null;
  let compareMode = "split"; // split | onion | diff
  let splitRatio = 0.5;
  let onionOpacity = 0.55;
  let blinkActive = false;
  let lastStageRect = null;
  let dragPointerId = null;
  let pendingClientX = 0;
  let dragRafId = 0;
  let pixelDeltaInfo = null; // { changedPercent, changedPixels, totalPixels, diffRgba, width, height }
  let computingDelta = false;
  let computeToken = 0;
  let resizeObserver = null;

  const positionScheduler = createFrameScheduler(syncStageGeometry, 60);

  function isOpen() {
    return Boolean(layer && activeBaseline);
  }

  function applyVisualState() {
    if (!stageEl || !beforeImg || !dividerEl) return;
    const width = lastStageRect?.width || stageEl.offsetWidth || 200;

    stageEl.dataset.diffMode = compareMode;

    if (compareMode === "split") {
      const ratio = blinkActive ? 1 : splitRatio;
      const rightInsetPct = (1 - ratio) * 100;
      const dividerX = Math.round(ratio * width);
      beforeImg.style.display = "block";
      beforeImg.style.opacity = "1";
      beforeImg.style.clipPath = `inset(0 ${rightInsetPct.toFixed(3)}% 0 0)`;
      dividerEl.style.display = "block";
      dividerEl.style.transform = `translate3d(${dividerX}px, 0, 0)`;
      if (diffCanvas) diffCanvas.style.display = "none";
      if (beforeCorner) beforeCorner.style.opacity = ratio < 0.14 ? "0" : "1";
      if (afterCorner) afterCorner.style.opacity = ratio > 0.86 ? "0" : "1";
      if (readoutEl) readoutEl.textContent = `${Math.round(ratio * 100)}%`;
    } else if (compareMode === "onion") {
      const alpha = blinkActive ? 1 : onionOpacity;
      beforeImg.style.display = "block";
      beforeImg.style.clipPath = "none";
      beforeImg.style.opacity = alpha.toFixed(3);
      dividerEl.style.display = "none";
      if (diffCanvas) diffCanvas.style.display = "none";
      if (beforeCorner) beforeCorner.style.opacity = alpha > 0.08 ? "1" : "0.35";
      if (afterCorner) afterCorner.style.opacity = alpha < 0.92 ? "1" : "0.35";
      if (readoutEl) readoutEl.textContent = `${Math.round(alpha * 100)}%`;
      if (onionRangeEl) onionRangeEl.value = String(Math.round(onionOpacity * 100));
    } else {
      // Pixel Diff heatmap mode
      beforeImg.style.display = pixelDeltaInfo ? "none" : "block";
      beforeImg.style.clipPath = "none";
      beforeImg.style.opacity = pixelDeltaInfo ? "0" : "0.45";
      dividerEl.style.display = "none";
      if (diffCanvas) diffCanvas.style.display = pixelDeltaInfo ? "block" : "none";
      if (beforeCorner) beforeCorner.style.opacity = "0";
      if (afterCorner) afterCorner.style.opacity = "0";
      if (readoutEl) {
        readoutEl.textContent = computingDelta
          ? t("diffComputing", "Analyzing…")
          : pixelDeltaInfo
            ? `Δ ${pixelDeltaInfo.changedPercent.toFixed(1)}%`
            : "—";
      }
    }

    if (blinkBtnEl) {
      blinkBtnEl.classList.toggle("is-active", blinkActive);
      blinkBtnEl.setAttribute("aria-pressed", String(blinkActive));
    }
    if (deltaBadgeEl) {
      if (computingDelta) {
        deltaBadgeEl.textContent = "Δ …";
        deltaBadgeEl.dataset.state = "loading";
      } else if (pixelDeltaInfo) {
        const pct = pixelDeltaInfo.changedPercent;
        deltaBadgeEl.textContent = pct === 0 ? t("diffExactMatch", "0.0% match") : `Δ ${pct.toFixed(1)}%`;
        deltaBadgeEl.dataset.state = pct === 0 ? "match" : "changed";
      } else {
        deltaBadgeEl.textContent = "";
        deltaBadgeEl.dataset.state = "idle";
      }
    }
  }

  function syncStageGeometry() {
    if (!isOpen() || !stageEl || !hudEl) return;
    const liveEl = activeTarget && activeTarget.isConnected ? activeTarget : locate(activeBaseline.selector);
    if (!liveEl) return;
    activeTarget = liveEl;

    const liveRect = liveEl.getBoundingClientRect();
    const stageRect = computeDiffStageRect(liveRect, activeBaseline, {
      width: window.innerWidth,
      height: window.innerHeight,
    });
    lastStageRect = stageRect;

    stageEl.style.transform = `translate3d(${stageRect.left}px, ${stageRect.top}px, 0)`;
    stageEl.style.width = `${stageRect.width}px`;
    stageEl.style.height = `${stageRect.height}px`;

    if (elBox) {
      elBox.style.transform = `translate3d(${stageRect.offsetX}px, ${stageRect.offsetY}px, 0)`;
      elBox.style.width = `${stageRect.elWidth}px`;
      elBox.style.height = `${stageRect.elHeight}px`;
    }

    // Align floating HUD cleanly with stage left edge while staying inside viewport
    const hudW = hudEl.offsetWidth || 440;
    const preferredLeft = stageRect.width >= hudW ? Math.round(stageRect.hudCenterX - hudW / 2) : stageRect.left;
    const hudLeft = Math.max(12, Math.min(window.innerWidth - hudW - 12, preferredLeft));
    hudEl.style.transform = `translate3d(${hudLeft}px, ${Math.round(stageRect.hudTop)}px, 0)`;

    applyVisualState();
  }

  async function computeLivePixelDelta() {
    if (!isOpen() || !activeBaseline?.dataUrl) return null;
    const liveEl = activeTarget && activeTarget.isConnected ? activeTarget : locate(activeBaseline.selector);
    if (!liveEl) return null;

    const token = ++computeToken;
    computingDelta = true;
    applyVisualState();

    try {
      const afterShot = await captureElementCrop(liveEl, {
        apiBase,
        preset: store.getState().settings.capturePreset,
        matchBaseline: activeBaseline,
        timeoutMs: 4500,
      });
      if (token !== computeToken || !isOpen() || !afterShot?.dataUrl) {
        return null;
      }

      const [imgBefore, imgAfter] = await Promise.all([
        loadImageElement(activeBaseline.dataUrl),
        loadImageElement(afterShot.dataUrl),
      ]);
      if (token !== computeToken || !isOpen()) return null;

      const natW = Math.max(1, imgBefore.naturalWidth || activeBaseline.width || 120);
      const natH = Math.max(1, imgBefore.naturalHeight || activeBaseline.height || 60);
      const longest = Math.max(natW, natH);
      const scale = longest > DIFF_SAMPLE_MAX_EDGE ? DIFF_SAMPLE_MAX_EDGE / longest : 1;
      const w = Math.max(8, Math.round(natW * scale));
      const h = Math.max(8, Math.round(natH * scale));

      const cBefore = document.createElement("canvas");
      cBefore.width = w;
      cBefore.height = h;
      const ctxB = cBefore.getContext("2d", { willReadFrequently: true });
      ctxB.drawImage(imgBefore, 0, 0, w, h);
      const dataB = ctxB.getImageData(0, 0, w, h).data;

      const cAfter = document.createElement("canvas");
      cAfter.width = w;
      cAfter.height = h;
      const ctxA = cAfter.getContext("2d", { willReadFrequently: true });
      ctxA.drawImage(imgAfter, 0, 0, w, h);
      const dataA = ctxA.getImageData(0, 0, w, h).data;

      const result = computePixelDelta(dataB, dataA, { threshold: 22 });
      if (token !== computeToken || !isOpen()) return null;

      pixelDeltaInfo = { ...result, width: w, height: h };
      if (diffCanvas) {
        diffCanvas.width = w;
        diffCanvas.height = h;
        const dctx = diffCanvas.getContext("2d");
        if (dctx && result.diffRgba.length === w * h * 4) {
          const imgData = new ImageData(result.diffRgba, w, h);
          dctx.putImageData(imgData, 0, 0);
        }
      }
      return pixelDeltaInfo;
    } catch {
      return null;
    } finally {
      if (token === computeToken) {
        computingDelta = false;
        applyVisualState();
      }
    }
  }

  function setMode(nextMode) {
    if (nextMode !== "split" && nextMode !== "onion" && nextMode !== "diff") return;
    compareMode = nextMode;
    blinkActive = false;
    rebuildHudControls();
    applyVisualState();
    if (nextMode === "diff" && !pixelDeltaInfo && !computingDelta) {
      void computeLivePixelDelta();
    }
  }

  function updateSplitFromClientX(clientX) {
    if (!lastStageRect || lastStageRect.width <= 0) return;
    const raw = (clientX - lastStageRect.left) / lastStageRect.width;
    splitRatio = clampSplitRatio(raw);
    blinkActive = false;
    applyVisualState();
  }

  function onStagePointerDown(ev) {
    if (compareMode !== "split" || ev.button !== 0) return;
    ev.preventDefault();
    ev.stopPropagation();
    dragPointerId = ev.pointerId;
    pendingClientX = ev.clientX;
    if (stageEl && typeof stageEl.setPointerCapture === "function") {
      try {
        stageEl.setPointerCapture(ev.pointerId);
      } catch {
      }
    }
    stageEl.classList.add("is-scrubbing");
    updateSplitFromClientX(ev.clientX);
  }

  function onStagePointerMove(ev) {
    if (dragPointerId === null || ev.pointerId !== dragPointerId) return;
    pendingClientX = ev.clientX;
    if (!dragRafId) {
      dragRafId = window.requestAnimationFrame(() => {
        dragRafId = 0;
        if (dragPointerId !== null) {
          updateSplitFromClientX(pendingClientX);
        }
      });
    }
  }

  function onStagePointerUp(ev) {
    if (dragPointerId === null || ev.pointerId !== dragPointerId) return;
    if (dragRafId) {
      window.cancelAnimationFrame(dragRafId);
      dragRafId = 0;
    }
    updateSplitFromClientX(ev.clientX);
    dragPointerId = null;
    if (stageEl) {
      stageEl.classList.remove("is-scrubbing");
      if (typeof stageEl.releasePointerCapture === "function") {
        try {
          stageEl.releasePointerCapture(ev.pointerId);
        } catch {
        }
      }
    }
  }

  function onKeyDown(ev) {
    if (!isOpen()) return;
    const tag = ev.target?.tagName;
    if (tag === "TEXTAREA" || (tag === "INPUT" && ev.target?.type !== "range")) return;

    if (ev.key === "Escape") {
      ev.preventDefault();
      ev.stopPropagation();
      actions.closeVisualDiff();
      return;
    }
    if (ev.key === "1") {
      ev.preventDefault();
      setMode("split");
    } else if (ev.key === "2") {
      ev.preventDefault();
      setMode("onion");
    } else if (ev.key === "3") {
      ev.preventDefault();
      setMode("diff");
    } else if (ev.key === " ") {
      ev.preventDefault();
      blinkActive = !blinkActive;
      applyVisualState();
    } else if (ev.key === "ArrowLeft" || ev.key === "ArrowRight") {
      ev.preventDefault();
      const step = ev.shiftKey ? 0.1 : 0.02;
      const dir = ev.key === "ArrowRight" ? 1 : -1;
      blinkActive = false;
      if (compareMode === "split") {
        splitRatio = clampSplitRatio(splitRatio + dir * step);
      } else if (compareMode === "onion") {
        onionOpacity = clampOnionOpacity(onionOpacity + dir * step);
      }
      applyVisualState();
    }
  }

  const onViewportChange = () => positionScheduler.schedule();

  function rebuildHudControls() {
    if (!hudEl || !activeBaseline) return;
    clear(hudEl);
    modeBtns = {};
    onionRangeEl = null;
    blinkBtnEl = null;

    const titleText = activeBaseline.label || activeBaseline.selector || t("diffTitle", "Visual Diff");
    const sizeDelta = lastStageRect?.sizeDelta;
    const hasSizeDelta = sizeDelta && (sizeDelta.dw !== 0 || sizeDelta.dh !== 0);
    const sizeText = hasSizeDelta
      ? `${sizeDelta.dw >= 0 ? "+" : ""}${sizeDelta.dw}×${sizeDelta.dh >= 0 ? "+" : ""}${sizeDelta.dh}px`
      : "";

    const seg = el("div", { class: "rl-seg-sm", role: "tablist", "aria-label": t("diffModesAria", "Comparison modes") });
    const modes = [
      { id: "split", label: t("diffModeSplit", "Split") },
      { id: "onion", label: t("diffModeOnion", "Onion") },
      { id: "diff", label: t("diffModePixel", "Diff") },
    ];
    for (const m of modes) {
      const btn = el("button", {
        class: `rl-seg-btn${compareMode === m.id ? " is-active" : ""}`,
        type: "button",
        role: "tab",
        "aria-selected": String(compareMode === m.id),
        text: m.label,
        onClick: () => setMode(m.id),
      });
      modeBtns[m.id] = btn;
      seg.appendChild(btn);
    }

    readoutEl = el("span", { class: "rl-diff-readout", text: "" });
    deltaBadgeEl = el("span", { class: "rl-diff-delta", text: "" });

    const controlCluster = el("div", { class: "rl-diff-controls" });
    if (compareMode === "onion") {
      onionRangeEl = el("input", {
        class: "rl-diff-range",
        type: "range",
        min: "0",
        max: "100",
        step: "1",
        value: String(Math.round(onionOpacity * 100)),
        "aria-label": t("diffOpacityAria", "Baseline opacity"),
        onInput: (ev) => {
          onionOpacity = clampOnionOpacity(Number(ev.target.value) / 100);
          blinkActive = false;
          applyVisualState();
        },
      });
      controlCluster.appendChild(onionRangeEl);
      controlCluster.appendChild(readoutEl);
    } else if (compareMode === "split") {
      controlCluster.appendChild(readoutEl);
    } else {
      controlCluster.appendChild(readoutEl);
      controlCluster.appendChild(
        el("button", {
          class: "rl-icon-btn",
          type: "button",
          title: t("diffRescan", "Recalculate pixel diff"),
          onClick: () => {
            pixelDeltaInfo = null;
            void computeLivePixelDelta();
          },
        }, [svgIcon("refresh", 13)])
      );
    }

    if (compareMode !== "diff") {
      blinkBtnEl = el("button", {
        class: `rl-btn is-sm${blinkActive ? " is-active" : ""}`,
        type: "button",
        title: t("diffBlinkHint", "Toggle full Before snapshot (Space)"),
        text: t("diffBlink", "Before"),
        onClick: () => {
          blinkActive = !blinkActive;
          applyVisualState();
        },
      });
      controlCluster.appendChild(blinkBtnEl);
    }

    const metaWrap = el("div", { class: "rl-diff-meta" }, [
      el("span", { class: "rl-diff-title", title: titleText, text: titleText }),
      sizeText ? el("span", { class: "rl-diff-size-delta", text: sizeText }) : null,
      compareMode !== "diff" ? deltaBadgeEl : null,
    ]);

    const actionsWrap = el("div", { class: "rl-diff-actions" }, [
      el("button", {
        class: "rl-btn is-sm rl-diff-accept",
        type: "button",
        title: t("diffAcceptTitle", "Mark fix verified and clear baseline"),
        onClick: () => actions.acceptBaseline(activeBaseline.id),
      }, [svgIcon("check", 13), el("span", { text: t("diffAccept", "Accept") })]),
      el("button", {
        class: "rl-btn is-sm",
        type: "button",
        title: t("diffFollowUpTitle", "Add follow-up note on this element"),
        onClick: () => {
          const targetEl = activeTarget && activeTarget.isConnected ? activeTarget : locate(activeBaseline.selector);
          actions.closeVisualDiff();
          if (targetEl) actions.openComposerForTarget(targetEl);
        },
      }, [svgIcon("comment", 13), el("span", { text: t("diffFollowUp", "Note") })]),
      el("button", {
        class: "rl-icon-btn",
        type: "button",
        title: `${t("close", "Close")} (Esc)`,
        onClick: () => actions.closeVisualDiff(),
      }, [svgIcon("close", 14)]),
    ]);

    hudEl.appendChild(metaWrap);
    hudEl.appendChild(seg);
    hudEl.appendChild(controlCluster);
    hudEl.appendChild(actionsWrap);

    if (lastStageRect) {
      const hudW = hudEl.offsetWidth || 440;
      const preferredLeft = lastStageRect.width >= hudW ? Math.round(lastStageRect.hudCenterX - hudW / 2) : lastStageRect.left;
      const hudLeft = Math.max(12, Math.min(window.innerWidth - hudW - 12, preferredLeft));
      hudEl.style.transform = `translate3d(${hudLeft}px, ${Math.round(lastStageRect.hudTop)}px, 0)`;
    }
  }

  function close() {
    computeToken += 1;
    computingDelta = false;
    pixelDeltaInfo = null;
    dragPointerId = null;
    if (dragRafId) {
      window.cancelAnimationFrame(dragRafId);
      dragRafId = 0;
    }
    positionScheduler.cancel();
    window.removeEventListener("scroll", onViewportChange, true);
    window.removeEventListener("resize", onViewportChange);
    window.removeEventListener("keydown", onKeyDown, true);
    if (resizeObserver) {
      try {
        resizeObserver.disconnect();
      } catch {
      }
      resizeObserver = null;
    }
    if (layer) {
      layer.remove();
      layer = null;
    }
    stageEl = null;
    beforeImg = null;
    elBox = null;
    diffCanvas = null;
    dividerEl = null;
    beforeCorner = null;
    afterCorner = null;
    hudEl = null;
    readoutEl = null;
    deltaBadgeEl = null;
    onionRangeEl = null;
    blinkBtnEl = null;
    modeBtns = {};
    activeBaseline = null;
    activeTarget = null;
    lastStageRect = null;
    blinkActive = false;
  }

  function open(baseline, options = {}) {
    close();
    if (!baseline || !baseline.dataUrl) return false;
    const targetEl = baseline.selector ? locate(baseline.selector) : null;
    if (!targetEl) {
      actions.toast(t("diffTargetMissing", "Element not found on this page"));
      return false;
    }

    activeBaseline = baseline;
    activeTarget = targetEl;
    compareMode = options.mode === "onion" || options.mode === "diff" ? options.mode : "split";
    splitRatio = clampSplitRatio(options.splitRatio ?? 0.5);
    onionOpacity = clampOnionOpacity(options.onionOpacity ?? 0.55);
    blinkActive = false;

    if (typeof targetEl.scrollIntoView === "function") {
      const r = targetEl.getBoundingClientRect();
      if (r.top < 72 || r.bottom > window.innerHeight - 96) {
        targetEl.scrollIntoView({ behavior: "instant", block: "center" });
      }
    }

    layer = el("div", {
      class: "rl-diff-layer",
      role: "dialog",
      "aria-label": t("diffTitle", "Before / After Visual Diff"),
    });

    stageEl = el("div", {
      class: "rl-diff-stage",
      "data-diff-mode": compareMode,
    });
    stageEl.addEventListener("pointerdown", onStagePointerDown);
    stageEl.addEventListener("pointermove", onStagePointerMove);
    stageEl.addEventListener("pointerup", onStagePointerUp);
    stageEl.addEventListener("pointercancel", onStagePointerUp);

    beforeImg = el("img", {
      class: "rl-diff-before-img",
      src: baseline.dataUrl,
      alt: t("diffBeforeAlt", "Before baseline snapshot"),
      draggable: "false",
    });

    diffCanvas = el("canvas", {
      class: "rl-diff-canvas",
      style: { display: "none" },
    });

    elBox = el("div", { class: "rl-diff-el-box" });

    beforeCorner = el("span", {
      class: "rl-diff-corner is-before",
      text: t("diffBeforeLabel", "Before"),
    });
    afterCorner = el("span", {
      class: "rl-diff-corner is-after",
      text: t("diffAfterLabel", "After · Live"),
    });

    dividerEl = el("div", { class: "rl-diff-divider" }, [
      el("div", { class: "rl-diff-handle", "aria-hidden": "true" }, [svgIcon("compare", 14)]),
    ]);

    stageEl.appendChild(beforeImg);
    stageEl.appendChild(diffCanvas);
    stageEl.appendChild(elBox);
    stageEl.appendChild(beforeCorner);
    stageEl.appendChild(afterCorner);
    stageEl.appendChild(dividerEl);

    hudEl = el("div", { class: "rl-diff-hud" });

    layer.appendChild(stageEl);
    layer.appendChild(hudEl);
    root.appendChild(layer);

    rebuildHudControls();
    syncStageGeometry();
    rebuildHudControls();
    syncStageGeometry();

    window.addEventListener("scroll", onViewportChange, { passive: true, capture: true });
    window.addEventListener("resize", onViewportChange, { passive: true });
    window.addEventListener("keydown", onKeyDown, true);

    if (typeof ResizeObserver === "function") {
      try {
        resizeObserver = new ResizeObserver(() => positionScheduler.schedule());
        resizeObserver.observe(targetEl);
      } catch {
      }
    }

    // Compute real pixel delta asynchronously so both the badge and Diff tab are ready seamlessly
    void computeLivePixelDelta();
    return true;
  }

  return {
    open,
    close,
    isOpen,
    setMode,
    setSplitRatio(val) {
      splitRatio = clampSplitRatio(val);
      blinkActive = false;
      applyVisualState();
    },
    setOnionOpacity(val) {
      onionOpacity = clampOnionOpacity(val);
      blinkActive = false;
      applyVisualState();
    },
    getState: () => ({
      open: isOpen(),
      mode: compareMode,
      splitRatio,
      onionOpacity,
      blinkActive,
      baselineId: activeBaseline?.id || null,
      pixelDelta: pixelDeltaInfo
        ? {
            changedPercent: pixelDeltaInfo.changedPercent,
            changedPixels: pixelDeltaInfo.changedPixels,
            totalPixels: pixelDeltaInfo.totalPixels,
          }
        : null,
    }),
    refresh() {
      if (isOpen()) {
        rebuildHudControls();
        syncStageGeometry();
      }
    },
    destroy() {
      close();
    },
  };
}

  exports.createVisualDiff = createVisualDiff;
  };

  __mods["ui/reference-overlay.js"] = function(__req, exports) {
const { el, clear, svgIcon, makeDraggable } = __req("ui/dom-builder.js");
const { REF_LAYER_ID, REF_SCALE_PRESETS, clampRefOpacity, clampRefScale, clampSplitPos, normalizeBlendMode, createReferenceState, referenceDisplaySize, referenceViewportRect, convertAnchorMode, nudgeReference, alignReferenceToRect, buildReferenceAnnotationMeta, decodeReferenceImageBlob, decodeReferenceDataUrl, createReferenceStore } = __req("core/reference-overlay.js");
const { isEditableEventTarget } = __req("core/hotkeys.js");

const REF_CHROME_ID = `${REF_LAYER_ID}-chrome`;

const LIGHT_LAYER_CSS = `
#${REF_LAYER_ID} {
  position: fixed;
  top: 0;
  left: 0;
  z-index: 2147483638;
  transform-origin: 0 0;
  will-change: transform;
  pointer-events: none;
  overflow: hidden;
  user-select: none;
  box-sizing: border-box;
}
#${REF_LAYER_ID} .dsh-ref-img {
  width: 100%;
  height: 100%;
  display: block;
  object-fit: fill;
  pointer-events: none;
  user-select: none;
  -webkit-user-drag: none;
  will-change: opacity, clip-path;
}
#${REF_CHROME_ID} {
  position: fixed;
  top: 0;
  left: 0;
  z-index: 2147483639;
  transform-origin: 0 0;
  will-change: transform;
  box-sizing: border-box;
  pointer-events: none;
  overflow: visible;
  user-select: none;
}
#${REF_CHROME_ID}.is-unlocked {
  pointer-events: auto;
  cursor: grab;
  outline: 1.5px dashed rgba(225, 29, 46, 0.9);
  outline-offset: 1px;
  box-shadow: 0 0 0 1px rgba(15, 17, 23, 0.45);
}
#${REF_CHROME_ID}.is-unlocked.is-dragging {
  cursor: grabbing;
}
#${REF_CHROME_ID} .dsh-ref-coord {
  position: absolute;
  top: -26px;
  left: 0;
  padding: 2px 8px;
  border-radius: 6px;
  background: rgba(15, 17, 23, 0.92);
  border: 1px solid rgba(255, 255, 255, 0.16);
  color: #f4f6fb;
  font: 600 11px/1.4 ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  pointer-events: none;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.28);
}
#${REF_CHROME_ID} .dsh-ref-handle {
  position: absolute;
  width: 12px;
  height: 12px;
  border-radius: 3px;
  background: #ffffff;
  border: 2px solid #e11d2e;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.35);
  pointer-events: auto;
  touch-action: none;
}
#${REF_CHROME_ID} .dsh-ref-handle[data-corner="nw"] { top: -6px; left: -6px; cursor: nwse-resize; }
#${REF_CHROME_ID} .dsh-ref-handle[data-corner="ne"] { top: -6px; right: -6px; cursor: nesw-resize; }
#${REF_CHROME_ID} .dsh-ref-handle[data-corner="sw"] { bottom: -6px; left: -6px; cursor: nesw-resize; }
#${REF_CHROME_ID} .dsh-ref-handle[data-corner="se"] { bottom: -6px; right: -6px; cursor: nwse-resize; }
#${REF_CHROME_ID} .dsh-ref-split-line {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 2px;
  margin-left: -1px;
  background: #e11d2e;
  box-shadow: 0 0 0 1px rgba(15, 17, 23, 0.45);
  pointer-events: auto;
  cursor: ew-resize;
  touch-action: none;
}
#${REF_CHROME_ID} .dsh-ref-split-knob {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 24px;
  height: 36px;
  border-radius: 8px;
  background: #13151b;
  border: 1.5px solid #e11d2e;
  color: #ffffff;
  display: grid;
  place-items: center;
  font: 700 10px/1 ui-monospace, monospace;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.38);
}
`;

function currentScroll() {
  return {
    x: window.scrollX || window.pageXOffset || 0,
    y: window.scrollY || window.pageYOffset || 0,
  };
}

function createReferenceOverlay(root, { store, t, actions, toasts, pageUrl }) {
  const persistence = createReferenceStore();
  let ref = null;
  let panel = null;
  let dropBanner = null;
  let cleanupDrag = null;
  let fileInput = null;
  let panelRefs = null;
  let persistTimer = null;
  let rafScrollId = 0;

  // Dual Light-DOM layers directly under <html>:
  // 1) layerEl holds the mockup image + direct CSS mix-blend-mode (difference/multiply) so it blends against real page pixels
  // 2) frameEl (chrome) holds the outline, coordinate badge, resize handles, and split wipe knob un-inverted
  let layerStyleEl = null;
  let layerEl = null;
  let frameEl = null;
  let imgEl = null;
  let coordEl = null;
  let splitLineEl = null;
  let handleEls = [];
  let activeDrag = null;

  function ensureLightLayer() {
    if (!layerStyleEl && typeof document !== "undefined") {
      layerStyleEl = document.createElement("style");
      layerStyleEl.id = `${REF_LAYER_ID}-style`;
      layerStyleEl.dataset.dshRedlineIgnore = "1";
      layerStyleEl.textContent = LIGHT_LAYER_CSS;
      (document.head || document.documentElement).appendChild(layerStyleEl);
    }
    if (!layerEl && typeof document !== "undefined") {
      layerEl = document.createElement("div");
      layerEl.id = REF_LAYER_ID;
      layerEl.dataset.dshRedlineIgnore = "1";
      layerEl.setAttribute("aria-hidden", "true");
      document.documentElement.appendChild(layerEl);
    }
    if (!frameEl && typeof document !== "undefined") {
      frameEl = document.createElement("div");
      frameEl.id = REF_CHROME_ID;
      frameEl.dataset.dshRedlineIgnore = "1";
      frameEl.setAttribute("aria-hidden", "true");
      frameEl.addEventListener("pointerdown", startMoveDrag);
      document.documentElement.appendChild(frameEl);
    }
  }

  function removeLightLayer() {
    if (layerEl) {
      layerEl.remove();
      layerEl = null;
    }
    if (frameEl) {
      frameEl.remove();
      frameEl = null;
    }
    if (layerStyleEl) {
      layerStyleEl.remove();
      layerStyleEl = null;
    }
    imgEl = null;
    coordEl = null;
    splitLineEl = null;
    handleEls = [];
  }

  function syncStoreMeta() {
    store.setState({
      referenceActive: Boolean(ref),
      referenceLocked: Boolean(ref && ref.locked),
      referenceVisible: Boolean(ref ? ref.visible : true),
      referenceMeta: ref
        ? {
            name: ref.name,
            naturalWidth: ref.naturalWidth,
            naturalHeight: ref.naturalHeight,
            scale: ref.scale,
            opacity: ref.opacity,
            blendMode: ref.blendMode,
            locked: ref.locked,
            visible: ref.visible,
          }
        : null,
    });
  }

  function schedulePersist() {
    if (persistTimer) clearTimeout(persistTimer);
    if (!ref) return;
    const snapshot = { ...ref };
    persistTimer = setTimeout(() => {
      persistTimer = null;
      void persistence.save(pageUrl(), snapshot);
    }, 180);
  }

  function updateStageTransform() {
    if (!ref || !layerEl || !frameEl || !imgEl) return;
    const scroll = currentScroll();
    const rect = referenceViewportRect(ref, scroll);
    const display = ref.visible ? "block" : "none";
    const xform = `translate3d(${rect.left}px, ${rect.top}px, 0)`;
    const blend = normalizeBlendMode(ref.blendMode);

    layerEl.style.display = display;
    layerEl.style.transform = xform;
    layerEl.style.width = `${rect.width}px`;
    layerEl.style.height = `${rect.height}px`;
    layerEl.style.mixBlendMode = blend;

    frameEl.style.display = display;
    frameEl.style.transform = xform;
    frameEl.style.width = `${rect.width}px`;
    frameEl.style.height = `${rect.height}px`;
    frameEl.classList.toggle("is-unlocked", !ref.locked && ref.visible);

    imgEl.style.opacity = String(clampRefOpacity(ref.opacity));
    imgEl.style.filter = ref.invert ? "invert(1)" : "";
    imgEl.style.clipPath = ref.splitEnabled
      ? `inset(0 ${Math.max(0, 100 - clampSplitPos(ref.splitPos))}% 0 0)`
      : "";

    if (coordEl) {
      coordEl.style.display = !ref.locked && ref.visible ? "block" : "none";
      coordEl.textContent = `X ${Math.round(ref.x)} · Y ${Math.round(ref.y)} · ${Math.round(ref.scale * 100)}%`;
    }

    for (const h of handleEls) {
      h.style.display = !ref.locked && ref.visible ? "block" : "none";
    }

    if (splitLineEl) {
      splitLineEl.style.display = ref.splitEnabled && ref.visible ? "block" : "none";
      splitLineEl.style.left = `${clampSplitPos(ref.splitPos)}%`;
    }
  }

  function mountStage() {
    if (!ref) {
      if (layerEl) {
        layerEl.innerHTML = "";
        layerEl.style.display = "none";
      }
      if (frameEl) {
        frameEl.innerHTML = "";
        frameEl.style.display = "none";
        frameEl.classList.remove("is-unlocked", "is-dragging");
      }
      imgEl = null;
      coordEl = null;
      splitLineEl = null;
      handleEls = [];
      return;
    }
    ensureLightLayer();
    if (!imgEl || imgEl.src !== ref.dataUrl) {
      layerEl.innerHTML = "";
      frameEl.innerHTML = "";

      imgEl = document.createElement("img");
      imgEl.className = "dsh-ref-img";
      imgEl.alt = ref.name || "Reference mockup";
      imgEl.draggable = false;
      imgEl.src = ref.dataUrl;
      layerEl.appendChild(imgEl);

      coordEl = document.createElement("div");
      coordEl.className = "dsh-ref-coord";
      frameEl.appendChild(coordEl);

      handleEls = ["nw", "ne", "sw", "se"].map((corner) => {
        const h = document.createElement("div");
        h.className = "dsh-ref-handle";
        h.dataset.corner = corner;
        h.addEventListener("pointerdown", (ev) => startCornerResize(ev, corner));
        frameEl.appendChild(h);
        return h;
      });

      splitLineEl = document.createElement("div");
      splitLineEl.className = "dsh-ref-split-line";
      const knob = document.createElement("div");
      knob.className = "dsh-ref-split-knob";
      knob.textContent = "⇄";
      splitLineEl.appendChild(knob);
      splitLineEl.addEventListener("pointerdown", startSplitDrag);
      frameEl.appendChild(splitLineEl);
    }
    updateStageTransform();
  }

  function startMoveDrag(ev) {
    if (!ref || ref.locked || !ref.visible) return;
    if (ev.button !== 0) return;
    if (ev.target.classList.contains("dsh-ref-handle") || ev.target.closest(".dsh-ref-split-line")) return;
    ev.preventDefault();
    ev.stopPropagation();
    activeDrag = {
      type: "move",
      startX: ev.clientX,
      startY: ev.clientY,
      origX: ref.x,
      origY: ref.y,
    };
    frameEl?.classList.add("is-dragging");
    window.addEventListener("pointermove", onStagePointerMove, true);
    window.addEventListener("pointerup", onStagePointerUp, true);
  }

  function startCornerResize(ev, corner) {
    if (!ref || ref.locked || !ref.visible) return;
    if (ev.button !== 0) return;
    ev.preventDefault();
    ev.stopPropagation();
    const disp = referenceDisplaySize(ref);
    activeDrag = {
      type: "resize",
      corner,
      startX: ev.clientX,
      startY: ev.clientY,
      origX: ref.x,
      origY: ref.y,
      origW: disp.width,
      origH: disp.height,
      natW: ref.naturalWidth,
      natH: ref.naturalHeight,
    };
    window.addEventListener("pointermove", onStagePointerMove, true);
    window.addEventListener("pointerup", onStagePointerUp, true);
  }

  function startSplitDrag(ev) {
    if (!ref || !ref.splitEnabled || !ref.visible) return;
    if (ev.button !== 0) return;
    ev.preventDefault();
    ev.stopPropagation();
    activeDrag = { type: "split" };
    window.addEventListener("pointermove", onStagePointerMove, true);
    window.addEventListener("pointerup", onStagePointerUp, true);
  }

  function onStagePointerMove(ev) {
    if (!activeDrag || !ref) return;
    if (activeDrag.type === "move") {
      const dx = ev.clientX - activeDrag.startX;
      const dy = ev.clientY - activeDrag.startY;
      ref = {
        ...ref,
        x: Math.round(activeDrag.origX + dx),
        y: Math.round(activeDrag.origY + dy),
      };
      updateStageTransform();
      syncPanelInPlace();
    } else if (activeDrag.type === "resize") {
      const dx = ev.clientX - activeDrag.startX;
      const isLeft = activeDrag.corner === "nw" || activeDrag.corner === "sw";
      const isTop = activeDrag.corner === "nw" || activeDrag.corner === "ne";
      const nextW = Math.max(40, activeDrag.origW + (isLeft ? -dx : dx));
      const nextScale = clampRefScale(nextW / activeDrag.natW);
      const actualW = Math.round(activeDrag.natW * nextScale);
      const actualH = Math.round(activeDrag.natH * nextScale);
      ref = {
        ...ref,
        scale: nextScale,
        x: isLeft ? Math.round(activeDrag.origX + (activeDrag.origW - actualW)) : activeDrag.origX,
        y: isTop ? Math.round(activeDrag.origY + (activeDrag.origH - actualH)) : activeDrag.origY,
      };
      updateStageTransform();
      syncPanelInPlace();
    } else if (activeDrag.type === "split") {
      const vp = referenceViewportRect(ref, currentScroll());
      if (vp.width > 0) {
        const pct = ((ev.clientX - vp.left) / vp.width) * 100;
        ref = { ...ref, splitPos: clampSplitPos(pct) };
        updateStageTransform();
        syncPanelInPlace();
      }
    }
  }

  function onStagePointerUp() {
    if (!activeDrag) return;
    activeDrag = null;
    frameEl?.classList.remove("is-dragging");
    window.removeEventListener("pointermove", onStagePointerMove, true);
    window.removeEventListener("pointerup", onStagePointerUp, true);
    syncStoreMeta();
    schedulePersist();
  }

  function applyPatch(patch, { rebuildPanel = false } = {}) {
    if (!ref) return;
    ref = createReferenceState({ ...ref, ...patch });
    mountStage();
    syncStoreMeta();
    schedulePersist();
    if (rebuildPanel) {
      renderPanel();
    } else {
      syncPanelInPlace();
    }
  }

  async function loadImageObject(decoded, { alignTarget = null, alignMode = "match-width", selector = "" } = {}) {
    if (!decoded || !decoded.dataUrl) {
      toasts?.show(t("refInvalidImage", "Could not read image — paste or drop a PNG, JPEG, WebP, or SVG"));
      return null;
    }
    const scroll = currentScroll();
    let initialScale = 1;
    // Smart auto-fit if mockup is wider than viewport on first drop
    if (!alignTarget && decoded.naturalWidth > window.innerWidth * 0.92) {
      initialScale = clampRefScale((window.innerWidth * 0.85) / decoded.naturalWidth);
    }
    const dispW = Math.round(decoded.naturalWidth * initialScale);
    const defaultX = Math.max(0, Math.round((window.innerWidth - dispW) / 2) + scroll.x);
    const defaultY = Math.round(scroll.y + 72);

    let nextRef = createReferenceState({
      name: decoded.name,
      dataUrl: decoded.dataUrl,
      thumbUrl: decoded.thumbUrl || decoded.dataUrl,
      naturalWidth: decoded.naturalWidth,
      naturalHeight: decoded.naturalHeight,
      x: defaultX,
      y: defaultY,
      scale: initialScale,
      opacity: 0.52,
      locked: false,
      visible: true,
      scrollAnchored: true,
      blendMode: "normal",
      splitEnabled: false,
      splitPos: 50,
    });

    if (alignTarget && typeof alignTarget.getBoundingClientRect === "function") {
      const rect = alignTarget.getBoundingClientRect();
      nextRef = alignReferenceToRect(nextRef, rect, {
        mode: alignMode,
        scroll,
        selector,
      });
    }

    ref = nextRef;
    mountStage();
    syncStoreMeta();
    void persistence.save(pageUrl(), ref);
    store.setState({ referenceOpen: true });
    renderPanel();
    toasts?.show(
      t("refLoaded", "Reference loaded ({w}×{h}) · Drag or nudge with arrows", {
        w: ref.naturalWidth,
        h: ref.naturalHeight,
      })
    );
    return ref;
  }

  async function loadFromFile(file, opts = {}) {
    if (!file) return null;
    const decoded = await decodeReferenceImageBlob(file, file.name || "reference-mockup.png");
    return loadImageObject(decoded, opts);
  }

  async function loadFromDataUrl(dataUrl, { name = "figma-spec.svg", targetSelector = "", alignMode = "match-width" } = {}) {
    const decoded = await decodeReferenceDataUrl(dataUrl, name);
    let alignTarget = null;
    if (targetSelector && typeof document !== "undefined") {
      try {
        alignTarget = document.querySelector(targetSelector);
      } catch {
      }
    }
    if (alignTarget && typeof alignTarget.scrollIntoView === "function") {
      const r = alignTarget.getBoundingClientRect();
      if (r.top < 60 || r.bottom > window.innerHeight - 80) {
        alignTarget.scrollIntoView({ behavior: "instant", block: "center" });
      }
    }
    return loadImageObject(decoded, { alignTarget, alignMode, selector: targetSelector });
  }

  function alignToElement(targetEl, selector = "", mode = "match-width") {
    if (!ref || !targetEl || typeof targetEl.getBoundingClientRect !== "function") return;
    const rect = targetEl.getBoundingClientRect();
    ref = alignReferenceToRect(ref, rect, {
      mode,
      scroll: currentScroll(),
      selector,
    });
    mountStage();
    syncStoreMeta();
    schedulePersist();
    syncPanelInPlace();
    toasts?.show(t("refAligned", "Mockup aligned to element"));
  }

  function clearReference() {
    ref = null;
    mountStage();
    syncStoreMeta();
    void persistence.remove(pageUrl());
    renderPanel();
    toasts?.show(t("refRemoved", "Reference overlay cleared"));
  }

  function syncPanelInPlace() {
    if (!panelRefs || !ref) return;
    const pctOpacity = Math.round(clampRefOpacity(ref.opacity) * 100);
    const pctScale = Math.round(clampRefScale(ref.scale) * 100);
    const disp = referenceDisplaySize(ref);

    panelRefs.opacityVal.textContent = `${pctOpacity}%`;
    panelRefs.opacityRange.value = String(pctOpacity);
    panelRefs.scaleVal.textContent = `${pctScale}%`;
    panelRefs.scaleRange.value = String(pctScale);
    panelRefs.sizeReadout.textContent = `${disp.width}×${disp.height}`;

    if (document.activeElement !== panelRefs.xInput) {
      panelRefs.xInput.value = String(Math.round(ref.x));
    }
    if (document.activeElement !== panelRefs.yInput) {
      panelRefs.yInput.value = String(Math.round(ref.y));
    }

    panelRefs.lockBtn.classList.toggle("is-locked", ref.locked);
    panelRefs.lockBtn.setAttribute("aria-pressed", String(Boolean(ref.locked)));
    clear(panelRefs.lockIconSlot);
    panelRefs.lockIconSlot.appendChild(svgIcon(ref.locked ? "lock" : "unlock", 13));
    panelRefs.lockText.textContent = ref.locked
      ? t("refLocked", "Locked (Click-Through)")
      : t("refUnlocked", "Unlocked (Move / Scale)");

    panelRefs.visBtn.setAttribute("aria-pressed", String(Boolean(ref.visible)));
    clear(panelRefs.visBtn);
    panelRefs.visBtn.appendChild(svgIcon(ref.visible ? "eye" : "eyeOff", 14));

    for (const item of panelRefs.blendBtns) {
      const active = ref.blendMode === item.mode;
      item.btn.classList.toggle("is-active", active);
      item.btn.setAttribute("aria-pressed", String(active));
    }

    panelRefs.splitToggle.classList.toggle("is-active", ref.splitEnabled);
    panelRefs.splitToggle.setAttribute("aria-pressed", String(Boolean(ref.splitEnabled)));
    panelRefs.splitRow.style.display = ref.splitEnabled ? "flex" : "none";
    panelRefs.splitVal.textContent = `${Math.round(ref.splitPos)}%`;
    panelRefs.splitRange.value = String(Math.round(ref.splitPos));

    panelRefs.anchorBtn.classList.toggle("is-active", !ref.scrollAnchored);
    panelRefs.anchorBtn.textContent = ref.scrollAnchored
      ? t("refAnchorScroll", "Scroll-Anchored")
      : t("refAnchorFixed", "Viewport-Fixed");
  }

  function closePanel() {
    if (cleanupDrag) {
      cleanupDrag();
      cleanupDrag = null;
    }
    if (panel) {
      panel.remove();
      panel = null;
    }
    panelRefs = null;
  }

  function ensureFileInput() {
    if (!fileInput) {
      fileInput = el("input", {
        type: "file",
        accept: "image/png,image/jpeg,image/webp,image/svg+xml,image/gif",
        style: { display: "none" },
      });
      fileInput.addEventListener("change", () => {
        const file = fileInput.files?.[0];
        fileInput.value = "";
        if (file) void loadFromFile(file);
      });
      root.appendChild(fileInput);
    }
    return fileInput;
  }

  function renderPanel() {
    const state = store.getState();
    if (!state.referenceOpen || state.minimized) {
      closePanel();
      return;
    }

    const prevLeft = panel ? panel.style.left : "";
    const prevTop = panel ? panel.style.top : "";
    closePanel();

    panel = el("section", {
      class: "rl-card rl-ref-panel",
      role: "dialog",
      "aria-label": t("refTitle", "Reference Overlay"),
    });

    const head = el("div", { class: "rl-pop-head" }, [
      el("div", { class: "rl-pop-title-wrap" }, [
        el("div", { class: "rl-pop-title", text: t("refTitle", "Reference Overlay") }),
        el("div", {
          class: "rl-pop-sub",
          text: ref
            ? `${ref.name} · ${ref.naturalWidth}×${ref.naturalHeight}`
            : t("refSubtitle", "Onion-Skin · Figma / Design Mockup"),
        }),
      ]),
      el("div", { class: "rl-pop-actions" }, [
        el(
          "button",
          {
            class: "rl-icon-btn",
            type: "button",
            title: t("close", "Close"),
            "aria-label": t("close", "Close"),
            onClick: () => store.setState({ referenceOpen: false }),
          },
          [svgIcon("close", 15)]
        ),
      ]),
    ]);

    const body = el("div", { class: "rl-pop-body rl-ref-body" });

    if (!ref) {
      const dropZone = el(
        "button",
        {
          class: "rl-ref-dropzone",
          type: "button",
          onClick: () => ensureFileInput().click(),
        },
        [
          el("span", { class: "rl-ref-drop-icon" }, [svgIcon("upload", 20)]),
          el("strong", { text: t("refDropTitle", "Paste (Ctrl+V), drop, or choose mockup") }),
          el("span", {
            class: "rl-ref-drop-hint",
            text: t("refDropHint", "PNG, WebP, JPEG or SVG · Align pixel-by-pixel over the live page"),
          }),
        ]
      );
      body.appendChild(dropZone);

      const hostSamples = Array.isArray(window.__LR_REFERENCE_SAMPLES__) ? window.__LR_REFERENCE_SAMPLES__ : [];
      if (hostSamples.length > 0) {
        const samplesWrap = el("div", { class: "rl-ref-samples" }, [
          el("div", { class: "rl-ref-samples-label", text: t("refSamplesLabel", "Quick demo Figma specs") }),
          el(
            "div",
            { class: "rl-ref-samples-list" },
            hostSamples.slice(0, 3).map((sample) =>
              el(
                "button",
                {
                  class: "rl-btn is-sm rl-ref-sample-btn",
                  type: "button",
                  onClick: () =>
                    void loadFromDataUrl(sample.dataUrl, {
                      name: sample.name || "figma-spec.svg",
                      targetSelector: sample.targetSelector || "",
                      alignMode: sample.alignMode || "match-width",
                    }),
                },
                [svgIcon("layers", 13), el("span", { text: sample.label || sample.name })]
              )
            )
          ),
        ]);
        body.appendChild(samplesWrap);
      }
    } else {
      // Active Reference Controls
      const visBtn = el(
        "button",
        {
          class: "rl-icon-btn",
          type: "button",
          title: t("refToggleVis", "Show / hide mockup"),
          "aria-label": t("refToggleVis", "Show / hide mockup"),
          onClick: () => applyPatch({ visible: !ref.visible }),
        },
        [svgIcon(ref.visible ? "eye" : "eyeOff", 14)]
      );

      const replaceBtn = el(
        "button",
        {
          class: "rl-icon-btn",
          type: "button",
          title: t("refReplace", "Replace image"),
          "aria-label": t("refReplace", "Replace image"),
          onClick: () => ensureFileInput().click(),
        },
        [svgIcon("upload", 14)]
      );

      const removeBtn = el(
        "button",
        {
          class: "rl-icon-btn",
          type: "button",
          title: t("refRemove", "Remove mockup"),
          "aria-label": t("refRemove", "Remove mockup"),
          style: { color: "var(--rl-danger)" },
          onClick: clearReference,
        },
        [svgIcon("trash", 14)]
      );

      const sizeReadout = el("span", { class: "rl-mono rl-ref-size-readout" });

      const assetBar = el("div", { class: "rl-ref-asset-bar" }, [
        el("img", {
          class: "rl-ref-thumb",
          src: ref.thumbUrl || ref.dataUrl,
          alt: ref.name,
        }),
        el("div", { class: "rl-ref-asset-info" }, [
          el("div", { class: "rl-ref-asset-name", title: ref.name, text: ref.name }),
          sizeReadout,
        ]),
        el("div", { class: "rl-ref-asset-actions" }, [visBtn, replaceBtn, removeBtn]),
      ]);

      const lockIconSlot = el("span", { class: "rl-ref-btn-icon" });
      const lockText = el("span");
      const lockBtn = el(
        "button",
        {
          class: "rl-btn is-sm rl-ref-lock-btn",
          type: "button",
          onClick: () => applyPatch({ locked: !ref.locked }),
        },
        [lockIconSlot, lockText]
      );

      const annotateBtn = el(
        "button",
        {
          class: "rl-btn is-primary is-sm rl-ref-annotate-btn",
          type: "button",
          onClick: () => {
            if (!ref.locked) applyPatch({ locked: true });
            actions.startReferenceDivergencePin();
          },
        },
        [svgIcon("comment", 13), el("span", { text: t("refAnnotate", "Annotate Divergence") })]
      );

      const primaryActions = el("div", { class: "rl-ref-primary-row" }, [lockBtn, annotateBtn]);

      // Opacity row
      const opacityVal = el("span", { class: "rl-mono rl-ref-val" });
      const opacityRange = el("input", {
        class: "rl-range rl-ref-range",
        type: "range",
        min: "0",
        max: "100",
        step: "1",
        "aria-label": t("refOpacity", "Opacity"),
      });
      opacityRange.addEventListener("input", () => {
        applyPatch({ opacity: Number(opacityRange.value) / 100 });
      });

      const opacityBlock = el("div", { class: "rl-ref-ctrl" }, [
        el("div", { class: "rl-ref-ctrl-head" }, [
          el("span", { text: t("refOpacity", "Opacity") }),
          el("div", { class: "rl-ref-quick-chips" }, [
            ...[25, 50, 75, 100].map((v) =>
              el("button", {
                class: "rl-ref-mini-btn",
                type: "button",
                text: `${v}%`,
                onClick: () => applyPatch({ opacity: v / 100 }),
              })
            ),
            opacityVal,
          ]),
        ]),
        opacityRange,
      ]);

      // Scale row
      const scaleVal = el("span", { class: "rl-mono rl-ref-val" });
      const scaleRange = el("input", {
        class: "rl-range rl-ref-range",
        type: "range",
        min: "10",
        max: "250",
        step: "1",
        "aria-label": t("refScale", "Scale"),
      });
      scaleRange.addEventListener("input", () => {
        applyPatch({ scale: Number(scaleRange.value) / 100 });
      });

      const scaleBlock = el("div", { class: "rl-ref-ctrl" }, [
        el("div", { class: "rl-ref-ctrl-head" }, [
          el("span", { text: t("refScale", "Scale") }),
          el("div", { class: "rl-ref-quick-chips" }, [
            ...REF_SCALE_PRESETS.map((preset) =>
              el("button", {
                class: "rl-ref-mini-btn",
                type: "button",
                text: preset.label,
                onClick: () => applyPatch({ scale: preset.scale }),
              })
            ),
            el("button", {
              class: "rl-ref-mini-btn",
              type: "button",
              text: t("refFitWidth", "Fit"),
              onClick: () => {
                const s = clampRefScale(window.innerWidth / Math.max(1, ref.naturalWidth));
                const scroll = currentScroll();
                applyPatch({ scale: s, x: ref.scrollAnchored ? scroll.x : 0 });
              },
            }),
            scaleVal,
          ]),
        ]),
        scaleRange,
      ]);

      // Compare Blend Mode & Split Curtain
      const blendDefs = [
        { mode: "normal", label: t("refModeOnion", "Onion") },
        { mode: "difference", label: t("refModeDiff", "Diff") },
        { mode: "multiply", label: t("refModeMultiply", "Multiply") },
      ];
      const blendBtns = blendDefs.map((def) => {
        const btn = el("button", {
          class: "rl-seg-btn",
          type: "button",
          text: def.label,
          onClick: () => applyPatch({ blendMode: def.mode }),
        });
        return { mode: def.mode, btn };
      });

      const splitToggle = el(
        "button",
        {
          class: "rl-btn is-sm rl-ref-split-btn",
          type: "button",
          onClick: () => applyPatch({ splitEnabled: !ref.splitEnabled }),
        },
        [svgIcon("compare", 12), el("span", { text: t("refSplit", "Split") })]
      );

      const splitVal = el("span", { class: "rl-mono rl-ref-val" });
      const splitRange = el("input", {
        class: "rl-range rl-ref-range",
        type: "range",
        min: "2",
        max: "98",
        step: "1",
        "aria-label": t("refSplitPos", "Split position"),
      });
      splitRange.addEventListener("input", () => {
        applyPatch({ splitPos: Number(splitRange.value) });
      });
      const splitRow = el("div", { class: "rl-ref-split-row" }, [
        el("span", { class: "rl-ref-split-label", text: t("refSplitCurtain", "Curtain") }),
        splitRange,
        splitVal,
      ]);

      const compareBlock = el("div", { class: "rl-ref-ctrl" }, [
        el("div", { class: "rl-ref-compare-row" }, [
          el(
            "div",
            { class: "rl-seg-sm", role: "group", "aria-label": t("refBlendAria", "Comparison blend mode") },
            blendBtns.map((b) => b.btn)
          ),
          splitToggle,
        ]),
        splitRow,
      ]);

      // Position X / Y + Anchor + Snap to Element
      const xInput = el("input", {
        class: "rl-ref-num-input",
        type: "number",
        step: "1",
        "aria-label": "X",
      });
      const yInput = el("input", {
        class: "rl-ref-num-input",
        type: "number",
        step: "1",
        "aria-label": "Y",
      });
      xInput.addEventListener("change", () => {
        const val = Number(xInput.value);
        if (Number.isFinite(val)) applyPatch({ x: Math.round(val) });
      });
      yInput.addEventListener("change", () => {
        const val = Number(yInput.value);
        if (Number.isFinite(val)) applyPatch({ y: Math.round(val) });
      });

      const anchorBtn = el("button", {
        class: "rl-btn is-sm rl-ref-anchor-btn",
        type: "button",
        onClick: () => {
          ref = convertAnchorMode(ref, !ref.scrollAnchored, currentScroll());
          mountStage();
          syncStoreMeta();
          schedulePersist();
          syncPanelInPlace();
        },
      });

      const snapBtn = el(
        "button",
        {
          class: "rl-btn is-sm",
          type: "button",
          title: t("refSnapTitle", "Click any page element to align the mockup over it"),
          onClick: () => actions.startReferenceSnapPick(),
        },
        [svgIcon("focus", 13), el("span", { text: t("refSnapElement", "Snap to Element") })]
      );

      const resetBtn = el("button", {
        class: "rl-btn is-ghost is-sm",
        type: "button",
        text: t("reset", "Reset"),
        onClick: () => {
          const scroll = currentScroll();
          applyPatch({
            x: scroll.x,
            y: scroll.y + 72,
            scale: 1,
            opacity: 0.52,
            blendMode: "normal",
            splitEnabled: false,
            splitPos: 50,
            locked: false,
            visible: true,
          });
        },
      });

      const posBlock = el("div", { class: "rl-ref-pos-block" }, [
        el("div", { class: "rl-ref-xy-row" }, [
          el("label", { class: "rl-ref-xy-field" }, [el("span", { text: "X" }), xInput]),
          el("label", { class: "rl-ref-xy-field" }, [el("span", { text: "Y" }), yInput]),
          anchorBtn,
        ]),
        el("div", { class: "rl-ref-util-row" }, [snapBtn, resetBtn]),
        el("div", {
          class: "rl-ref-nudge-hint",
          text: t("refNudgeHint", "Arrows nudge 1px · Shift+Arrows 10px when unlocked"),
        }),
      ]);

      body.appendChild(assetBar);
      body.appendChild(primaryActions);
      body.appendChild(opacityBlock);
      body.appendChild(scaleBlock);
      body.appendChild(compareBlock);
      body.appendChild(posBlock);

      panelRefs = {
        sizeReadout,
        opacityVal,
        opacityRange,
        scaleVal,
        scaleRange,
        xInput,
        yInput,
        lockBtn,
        lockIconSlot,
        lockText,
        visBtn,
        blendBtns,
        splitToggle,
        splitRow,
        splitVal,
        splitRange,
        anchorBtn,
      };
    }

    panel.appendChild(head);
    panel.appendChild(body);
    root.appendChild(panel);

    const panelW = Math.min(340, Math.max(280, window.innerWidth - 24));
    const defaultTop = window.innerWidth <= 520 ? 14 : 72;
    const maxH = Math.min(580, Math.max(280, window.innerHeight - defaultTop - 92));
    panel.style.maxHeight = `${Math.round(maxH)}px`;
    if (prevLeft && prevTop) {
      panel.style.left = prevLeft;
      panel.style.top = prevTop;
    } else {
      panel.style.left = `${Math.max(12, window.innerWidth - panelW - 16)}px`;
      panel.style.top = `${defaultTop}px`;
    }

    cleanupDrag = makeDraggable(panel, head);
    if (ref) syncPanelInPlace();
  }

  function showDropBanner(show) {
    if (show) {
      if (!dropBanner) {
        dropBanner = el("div", { class: "rl-ref-drop-overlay" }, [
          el("div", { class: "rl-ref-drop-callout" }, [
            svgIcon("upload", 22),
            el("span", { text: t("refDropActive", "Drop design mockup to mount Onion-Skin overlay") }),
          ]),
        ]);
        root.appendChild(dropBanner);
      }
    } else if (dropBanner) {
      dropBanner.remove();
      dropBanner = null;
    }
  }

  function onScrollOrResize() {
    if (!ref || !ref.visible) return;
    if (rafScrollId) return;
    rafScrollId = requestAnimationFrame(() => {
      rafScrollId = 0;
      updateStageTransform();
    });
  }

  function onPaste(ev) {
    const state = store.getState();
    if (!state.referenceOpen || state.minimized) return;
    if (isEditableEventTarget(ev)) return;
    const items = ev.clipboardData?.items;
    if (!items) return;
    for (const item of Array.from(items)) {
      if (item.type && item.type.startsWith("image/")) {
        const blob = item.getAsFile();
        if (!blob) continue;
        ev.preventDefault();
        void loadFromFile(blob);
        return;
      }
    }
  }

  let dragDepth = 0;
  function hasImageFileDrag(ev) {
    const types = ev.dataTransfer?.types;
    return Boolean(types && Array.from(types).includes("Files"));
  }

  function onDragEnter(ev) {
    const state = store.getState();
    if (!state.referenceOpen || state.minimized || !hasImageFileDrag(ev)) return;
    dragDepth += 1;
    showDropBanner(true);
  }

  function onDragOver(ev) {
    const state = store.getState();
    if (!state.referenceOpen || state.minimized || !hasImageFileDrag(ev)) return;
    ev.preventDefault();
  }

  function onDragLeave(ev) {
    const state = store.getState();
    if (!state.referenceOpen || !hasImageFileDrag(ev)) return;
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) showDropBanner(false);
  }

  function onDrop(ev) {
    const state = store.getState();
    dragDepth = 0;
    showDropBanner(false);
    if (!state.referenceOpen || state.minimized) return;
    const files = ev.dataTransfer?.files;
    if (!files || !files.length) return;
    const imageFile = Array.from(files).find((f) => f.type && f.type.startsWith("image/"));
    if (!imageFile) return;
    ev.preventDefault();
    void loadFromFile(imageFile);
  }

  function onKeyDown(ev) {
    const state = store.getState();
    if (!ref || !ref.visible || ref.locked || state.minimized) return;
    if (isEditableEventTarget(ev)) return;
    if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
    const step = ev.shiftKey ? 10 : 1;
    let dx = 0;
    let dy = 0;
    if (ev.key === "ArrowLeft") dx = -step;
    else if (ev.key === "ArrowRight") dx = step;
    else if (ev.key === "ArrowUp") dy = -step;
    else if (ev.key === "ArrowDown") dy = step;
    else return;
    ev.preventDefault();
    ref = nudgeReference(ref, dx, dy);
    updateStageTransform();
    syncPanelInPlace();
    schedulePersist();
  }

  async function hydrate() {
    const saved = await persistence.load(pageUrl());
    if (saved && saved.dataUrl) {
      ref = saved;
      mountStage();
      syncStoreMeta();
      if (store.getState().referenceOpen) renderPanel();
    }
  }

  const unsub = store.subscribe((state, changed) => {
    if (changed.includes("referenceOpen") || changed.includes("minimized")) {
      if (state.minimized && layerEl) {
        layerEl.style.display = "none";
      } else if (layerEl) {
        layerEl.style.display = "";
      }
      renderPanel();
    }
  });

  window.addEventListener("scroll", onScrollOrResize, { passive: true });
  window.addEventListener("resize", onScrollOrResize, { passive: true });
  window.addEventListener("paste", onPaste);
  window.addEventListener("dragenter", onDragEnter);
  window.addEventListener("dragover", onDragOver);
  window.addEventListener("dragleave", onDragLeave);
  window.addEventListener("drop", onDrop);
  window.addEventListener("keydown", onKeyDown, true);

  return {
    hydrate,
    open: () => store.setState({ referenceOpen: true }),
    close: () => store.setState({ referenceOpen: false }),
    toggle: () => store.setState({ referenceOpen: !store.getState().referenceOpen }),
    isOpen: () => Boolean(panel),
    hasReference: () => Boolean(ref),
    getReference: () => ref,
    getAnnotationMetaForElement: (targetEl) => {
      if (!ref || !ref.visible) return null;
      const rect = targetEl && typeof targetEl.getBoundingClientRect === "function"
        ? targetEl.getBoundingClientRect()
        : null;
      return buildReferenceAnnotationMeta(ref, rect, currentScroll());
    },
    loadFromFile,
    loadFromDataUrl,
    alignToElement,
    setLocked: (locked) => applyPatch({ locked: Boolean(locked) }),
    setOpacity: (opacity) => applyPatch({ opacity }),
    setScale: (scale) => applyPatch({ scale }),
    setBlendMode: (blendMode) => applyPatch({ blendMode }),
    setSplit: (enabled, splitPos) =>
      applyPatch({
        splitEnabled: Boolean(enabled),
        ...(splitPos !== undefined ? { splitPos } : {}),
      }),
    clear: clearReference,
    refresh: () => {
      mountStage();
      if (panel) renderPanel();
    },
    destroy() {
      unsub();
      if (persistTimer) clearTimeout(persistTimer);
      if (rafScrollId) cancelAnimationFrame(rafScrollId);
      onStagePointerUp();
      closePanel();
      showDropBanner(false);
      if (fileInput) {
        fileInput.remove();
        fileInput = null;
      }
      removeLightLayer();
      window.removeEventListener("scroll", onScrollOrResize);
      window.removeEventListener("resize", onScrollOrResize);
      window.removeEventListener("paste", onPaste);
      window.removeEventListener("dragenter", onDragEnter);
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("dragleave", onDragLeave);
      window.removeEventListener("drop", onDrop);
      window.removeEventListener("keydown", onKeyDown, true);
    },
  };
}

  exports.createReferenceOverlay = createReferenceOverlay;
  };

  __mods["index.js"] = function(__req, exports) {
const { OVERLAY_HOST_ID, isOverlayNode, locate, cssPath, quickLabel, captureViewport } = __req("core/dom.js");
const { inspectElementSource } = __req("core/component-source.js");
const { hotkeyMatches, isEditableEventTarget } = __req("core/hotkeys.js");
const { createTranslator, resolveUiLanguage } = __req("core/i18n.js");
const { captureElementCrop, captureViewportWithSketch, pickPointAt, releasePinShots } = __req("core/capture.js");
const { createBaselineStore, pageKeyOf, findBaselineForPin } = __req("core/baseline-diff.js");
const { applyAuditFixLive } = __req("core/color-a11y.js");
const { createReproRecorder, serializeReproForTransport, releaseReproMedia, DEFAULT_REPRO_MS, clampReproDuration } = __req("core/repro-recorder.js");
const { createStore, isOverlaySuspended, hasPreloadedSettings, normalizeSettingsPatch, settingsEqual } = __req("core/store.js");
const { createFrameScheduler } = __req("core/raf.js");
const { createToastManager, createTour } = __req("ui/tour-toasts.js");
const { createReticle } = __req("ui/reticle.js");
const { createDock } = __req("ui/dock.js");
const { createPinsLayer } = __req("ui/pins.js");
const { createPinLedger } = __req("ui/pin-ledger.js");
const { createComposer } = __req("ui/composer.js");
const { createPinInspector } = __req("ui/pin-inspector.js");
const { createStyleInspector } = __req("ui/style-inspector.js");
const { createAuditDrawer } = __req("ui/audit-drawer.js");
const { createDrawStudio } = __req("ui/draw-studio.js");
const { createVisualDiff } = __req("ui/visual-diff.js");
const { createReferenceOverlay } = __req("ui/reference-overlay.js");
const { serializeReferenceForTransport } = __req("core/reference-overlay.js");
const { DEFAULT_ENV_SIM, createPageEnvController, buildPinSimState, serializeSimStateForTransport, isEnvSimActive } = __req("core/state-simulator.js");

const THEMES = ["dark", "light", "hc"];

function createBridgeClient() {
  return {
    async send(type, payload) {
      try {
        if (window.__LR_BRIDGE__ && typeof window.__LR_BRIDGE__.send === "function") {
          return await window.__LR_BRIDGE__.send(type, payload);
        }
      } catch {
      }
      return null;
    },
  };
}

function bootRedlineOverlay({ cssText = "", locales = {} } = {}) {
  if (typeof window === "undefined" || typeof document === "undefined") return null;
  if (window.__LR_LOADED__) return null;
  window.__LR_LOADED__ = true;

  const cfg = window.__LR__ || {};
  const bridge = createBridgeClient();

  const initialLang = resolveUiLanguage(cfg.settings?.lang || "auto", navigator.language);
  const t = createTranslator(locales, initialLang);

  const store = createStore({
    settings: cfg.settings || {},
    pins: [],
  });

  let host = document.getElementById(OVERLAY_HOST_ID);
  if (!host) {
    host = document.createElement("div");
    host.id = OVERLAY_HOST_ID;
    document.documentElement.appendChild(host);
  }
  const shadow = host.shadowRoot || host.attachShadow({ mode: "open" });
  const styleEl = document.createElement("style");
  styleEl.textContent = cssText;
  shadow.appendChild(styleEl);

  const root = document.createElement("div");
  root.id = "rl-root";
  root.dataset.theme = store.getState().settings.theme;
  const preloadedSettings = hasPreloadedSettings(cfg);
  let revealTimer = 0;
  function revealRoot() {
    if (revealTimer) {
      clearTimeout(revealTimer);
      revealTimer = 0;
    }
    if (root.style.visibility === "hidden") {
      root.style.visibility = "";
    }
  }
  if (!preloadedSettings && window.__LR_BRIDGE__) {
    root.style.visibility = "hidden";
    revealTimer = window.setTimeout(revealRoot, 180);
  }
  shadow.appendChild(root);

  let pinSeq = 1;
  let lastHoverEl = null;
  let lockedRefEl = null;
  const hoverScheduler = createFrameScheduler(updateHover, 60);
  let lastPointer = { x: 0, y: 0 };
  const currentPageKey = pageKeyOf(cfg.pageUrl || window.location.href);
  const baselineStore = createBaselineStore();
  let pendingStyleBaselinePromise = null;
  let pendingStyleBaselineTarget = null;
  let baselineSavedInSession = false;
  const reproRecorder = createReproRecorder();
  const pageEnv = createPageEnvController(document);
  let reflowScanRaf = 0;
  let pendingReproContext = null;

  const toasts = createToastManager(root);
  const reticle = createReticle(root);

  function syncTheme() {
    root.dataset.theme = store.getState().settings.theme;
  }

  function persistSettings(patch) {
    const next = store.updateSettings(patch);
    syncTheme();
    bridge.send("settings.update", {
      ...next,
      toolbarDock: `dock-${next.dock}`,
      drawDock: `dock-${next.drawDock}`,
      theme: next.theme === "hc" ? "contrast" : next.theme,
      tourDone: Boolean(next.tourSeen),
    });
  }

  function persistAnnotations(pinsOverride, { cleared = false } = {}) {
    const pins = pinsOverride || store.getState().pins;
    const payload = {
      pageUrl: cfg.pageUrl || window.location.href,
      viewport: captureViewport(),
      cleared: cleared && pins.length === 0,
      annotations: pins.map((p) => ({
        id: p.id,
        index: p.index,
        kind: p.kind,
        selector: p.selector,
        selectors: p.selectors,
        label: p.label,
        component: p.component,
        source: p.source || null,
        sources: Array.isArray(p.sources) ? p.sources : undefined,
        pseudo: p.pseudo,
        comment: p.comment,
        changes: p.changes,
        edits: p.edits,
        resolved: Boolean(p.resolved),
        relX: p.relX,
        relY: p.relY,
        pageX: p.pageX,
        pageY: p.pageY,
        screenshot: p.screenshot || p.attachment || null,
        repro: p.repro ? serializeReproForTransport(p.repro) : null,
        reference: p.reference ? serializeReferenceForTransport(p.reference) : null,
        simState: p.simState ? serializeSimStateForTransport(p.simState) : null,
        createdAt: p.createdAt,
      })),
    };
    return bridge.send("annotations.submit", payload);
  }

  function nextPinIndex() {
    let max = 0;
    for (const p of store.getState().pins) {
      if (p.kind === "draw") continue;
      max = Math.max(max, p.index || 0);
    }
    return max + 1;
  }

  async function saveBaselineSnapshot(target, meta, shot) {
    if (!shot || !shot.dataUrl) return null;
    const selector = meta?.selector || (target ? cssPath(target) : "");
    if (!selector || selector === "canvas:drawing") return null;
    baselineSavedInSession = true;
    const record = await baselineStore.save({
      pinId: meta?.pinId || meta?.id || "",
      pinIndex: Number.isFinite(meta?.pinIndex ?? meta?.index) ? Number(meta?.pinIndex ?? meta?.index) : null,
      pageKey: currentPageKey,
      selector,
      label: meta?.label || (target ? quickLabel(target) : selector),
      component: meta?.component || meta?.source?.component || "",
      source: meta?.source || null,
      comment: meta?.comment || "",
      dataUrl: shot.dataUrl,
      thumbUrl: shot.thumbUrl || shot.dataUrl,
      width: shot.width,
      height: shot.height,
      offsetX: shot.offsetX,
      offsetY: shot.offsetY,
      elWidth: shot.elWidth,
      elHeight: shot.elHeight,
      viewport: captureViewport(),
    });
    if (record) {
      store.upsertBaseline(record);
    }
    return record;
  }

  function primePreEditBaseline(target) {
    pendingStyleBaselineTarget = target || null;
    if (!target) {
      pendingStyleBaselinePromise = null;
      return;
    }
    pendingStyleBaselinePromise = captureElementCrop(target, {
      apiBase: cfg.apiBase || "",
      preset: store.getState().settings.capturePreset,
    }).catch(() => null);
  }

  async function addPinFromDraft(draft) {
    const id = `pin_${Date.now()}_${pinSeq++}`;
    const index = nextPinIndex();
    const resolvedSource =
      draft.source !== undefined
        ? draft.source
        : draft.target
          ? inspectElementSource(draft.target, { fresh: true })
          : null;
    const pin = {
      id,
      index,
      kind: draft.kind || "comment",
      tag: typeof draft.tag === "string" ? draft.tag : undefined,
      selector: draft.selector,
      selectors: draft.selectors || [draft.selector],
      label: draft.label,
      component: draft.component || resolvedSource?.component || null,
      source: resolvedSource || null,
      sources: Array.isArray(draft.sources) ? draft.sources : undefined,
      pseudo: draft.pseudo || "",
      comment: draft.comment || "",
      changes: draft.changes || [],
      edits: draft.edits || {},
      attachment: draft.attachment || null,
      thumb: draft.thumb || null,
      screenshot: draft.attachment || null,
      repro: draft.repro || null,
      reference: draft.reference || null,
      simState:
        draft.simState !== undefined
          ? draft.simState
          : buildPinSimState({
              envSim: store.getState().envSim,
              reflow: store.getState().envReflow,
            }),
      resolved: false,
      relX: draft.relX ?? 0.92,
      relY: draft.relY ?? 0.14,
      pageX: draft.pageX ?? 0,
      pageY: draft.pageY ?? 0,
      createdAt: new Date().toISOString(),
    };

    store.upsertPin(pin);
    ensureDeliveredPoll();
    if (!draft.silentToast) {
      toasts.show(t("pinSaved", "Pin #{n} sent to agent", { n: index }));
    }

    let capturedShot = null;
    if (!pin.screenshot && draft.target) {
      capturedShot = await captureElementCrop(draft.target, {
        apiBase: cfg.apiBase || "",
        preset: store.getState().settings.capturePreset,
      });
      if (capturedShot) {
        store.upsertPin({ id, screenshot: capturedShot.dataUrl, thumb: capturedShot.thumbUrl });
      }
    }

    const baselineShot = draft.baselineShot || capturedShot;
    if (pin.kind !== "draw" && baselineShot && draft.target) {
      void saveBaselineSnapshot(draft.target, pin, baselineShot);
    }

    await persistAnnotations();
    return pin;
  }

  function scheduleReflowScan() {
    if (reflowScanRaf) cancelAnimationFrame(reflowScanRaf);
    reflowScanRaf = requestAnimationFrame(() => {
      reflowScanRaf = 0;
      const st = store.getState();
      if (isEnvSimActive(st.envSim) || st.viewportWidth) {
        store.setState({ envReflow: pageEnv.scanReflow() });
      } else if (st.envReflow.clippedCount > 0 || st.envReflow.horizontalOverflowPx > 0) {
        store.setState({ envReflow: { horizontalOverflowPx: 0, clippedCount: 0, clipped: [] } });
      }
    });
  }

  function applyEnvSim(patch) {
    const prev = store.getState().envSim || DEFAULT_ENV_SIM;
    const next = { ...prev, ...(patch && typeof patch === "object" ? patch : {}) };
    const result = pageEnv.apply(next);
    store.setState({
      envSim: result.env,
      envSchemeRules: result.schemeRulesMatched,
    });
    scheduleReflowScan();
    return result;
  }

  function applyViewportWidth(width) {
    store.setState({ viewportWidth: width });
    if (width) {
      host.setAttribute("data-lr-viewport", String(width));
      document.documentElement.style.maxWidth = `${width}px`;
      document.documentElement.style.marginInline = "auto";
      document.documentElement.style.boxShadow = "0 0 0 1px rgba(225, 29, 46, 0.35)";
    } else {
      host.removeAttribute("data-lr-viewport");
      document.documentElement.style.maxWidth = "";
      document.documentElement.style.marginInline = "";
      document.documentElement.style.boxShadow = "";
    }
    scheduleReflowScan();
  }

  const composer = createComposer(root, {
    t,
    lang: () => t.getLang(),
    getSimState: () =>
      buildPinSimState({
        envSim: store.getState().envSim,
        reflow: store.getState().envReflow,
      }),
    onSubmit: async (payload) => {
      store.setState({ mode: "idle", groupSelection: [], pendingRepro: null });
      reticle.renderGroupSelection([]);
      reticle.hide();
      await addPinFromDraft(payload);
    },
    onCancel: () => {
      reticle.hide();
    },
    onRecordRepro: (ctx) => {
      void actions.startReproRecording({ composerContext: ctx, anchorTarget: ctx?.target || null });
    },
    onCopyTrace: () => {
      toasts.show(t("reproCopied", "Micro-repro timeline copied"));
    },
    onHighlightSelector: (sel) => {
      const node = locate(sel);
      if (node) reticle.showHover(node, { rulerOn: true });
    },
    onClearHighlight: () => {
      reticle.hide();
    },
  });

  const styleInspector = createStyleInspector(root, {
    t,
    onToast: (msg) => toasts.show(msg),
    getEnvSim: () => store.getState().envSim,
    onUpdateEnvSim: (patch) => applyEnvSim(patch),
    onConfirm: async (payload) => {
      store.setState({ mode: "idle" });
      reticle.hide();
      const baselineShot =
        pendingStyleBaselineTarget === payload.target && pendingStyleBaselinePromise
          ? await pendingStyleBaselinePromise
          : null;
      pendingStyleBaselinePromise = null;
      pendingStyleBaselineTarget = null;
      await addPinFromDraft({ ...payload, baselineShot });
    },
    onCancel: () => {
      pendingStyleBaselinePromise = null;
      pendingStyleBaselineTarget = null;
      reticle.hide();
    },
  });

  const liveFixReverts = new Map();

  function previewAuditFix(target, finding) {
    if (!target || !finding || !finding.fix) return () => {};
    return applyAuditFixLive(target, finding.fix).revert;
  }

  async function commitAuditFix(target, finding) {
    if (!target || !finding || !finding.fix) return null;
    const preFixShot = await captureElementCrop(target, {
      apiBase: cfg.apiBase || "",
      preset: store.getState().settings.capturePreset,
    }).catch(() => null);
    const applied = applyAuditFixLive(target, finding.fix);
    const { prop, after, summary } = finding.fix;

    reticle.hide();
    if (typeof target.scrollIntoView === "function") {
      target.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    reticle.pulseElement(target, "fix");
    setTimeout(() => reticle.pulseElement(target, "fix"), 300);

    const rect = target.getBoundingClientRect();
    const fixSource = inspectElementSource(target, { fresh: true });
    const pin = await addPinFromDraft({
      kind: "style",
      target,
      selector: cssPath(target),
      label: quickLabel(target),
      component: fixSource?.component || null,
      source: fixSource,
      comment: t("auditLiveFixComment", "A11y live fix ({check}): {detail}", {
        check: finding.check || prop,
        detail: summary || `${prop} → ${after}`,
      }),
      changes: applied.changes,
      edits: applied.edits,
      baselineShot: preFixShot,
      silentToast: true,
      relX: 0.92,
      relY: 0.14,
      pageX: Math.round(rect.right + (window.scrollX || 0)),
      pageY: Math.round(rect.top + (window.scrollY || 0)),
    });

    if (pin && pin.id) {
      liveFixReverts.set(pin.id, { target, fix: finding.fix, revert: applied.revert });
      toasts.show(t("liveFixApplied", "Live fix applied ({prop}) · Pin #{n}", { prop, n: pin.index }), {
        actionLabel: t("undo", "Undo"),
        action: () => {
          applied.revert();
          liveFixReverts.delete(pin.id);
          store.removePin(pin.id);
          persistAnnotations(undefined, { cleared: true });
          if (store.getState().mode === "audit") auditDrawer.runScan();
        },
      });
    }
    return pin;
  }

  const actions = {
    toggleMode(nextMode) {
      composer.close();
      styleInspector.close(true);
      pinInspector.close();
      visualDiff.close();
      const cur = store.getState().mode;
      const mode = cur === nextMode ? "idle" : nextMode;
      store.setState({
        mode,
        selectedPinId: null,
        spotlightPinId: null,
        activeDiffId: null,
        viewportMenuOpen: false,
        moreMenuOpen: false,
        ledgerOpen: mode === "audit" ? false : store.getState().ledgerOpen,
        groupSelection: [],
      });
      reticle.renderGroupSelection([]);
      reticle.hide();
    },
    exitMode() {
      if (reproRecorder.isRecording()) {
        void actions.cancelReproRecording();
        return;
      }
      const prevPending = store.getState().pendingRepro;
      if (prevPending) releaseReproMedia(prevPending);
      composer.close();
      styleInspector.close(true);
      pinInspector.close();
      visualDiff.close();
      store.setState({
        mode: "idle",
        rulerOn: false,
        selectedPinId: null,
        spotlightPinId: null,
        activeDiffId: null,
        viewportMenuOpen: false,
        moreMenuOpen: false,
        groupSelection: [],
        pendingRepro: null,
      });
      reticle.renderGroupSelection([]);
      reticle.hide();
    },
    async startReproRecording(options = {}) {
      if (reproRecorder.isRecording()) return false;
      composer.close();
      styleInspector.close(true);
      pinInspector.close();
      visualDiff.close();
      reticle.hide();

      const prevPending = store.getState().pendingRepro;
      if (prevPending) releaseReproMedia(prevPending);

      const durationMs = clampReproDuration(options.maxDurationMs ?? store.getState().reproDurationMs ?? DEFAULT_REPRO_MS);
      pendingReproContext = {
        pinId: options.pinId || null,
        composerContext: options.composerContext || null,
      };

      store.setState({
        mode: "idle",
        rulerOn: false,
        selectedPinId: null,
        spotlightPinId: null,
        activeDiffId: null,
        viewportMenuOpen: false,
        moreMenuOpen: false,
        ledgerOpen: false,
        pendingRepro: null,
        reproRecording: true,
        reproDurationMs: durationMs,
        reproElapsedMs: 0,
        reproCounts: { interactions: 0, errors: 0, failedNet: 0, hasTabClip: false },
      });

      await reproRecorder.start({
        maxDurationMs: durationMs,
        apiBase: cfg.apiBase || "",
        captureTabClip: Boolean(options.captureTabClip),
        anchorTarget: options.anchorTarget || null,
        onTick: (live) => {
          store.setState({
            reproElapsedMs: live.elapsedMs,
            reproDurationMs: live.maxDurationMs,
            reproCounts: {
              interactions: live.interactions,
              errors: live.errors,
              failedNet: live.failedNet,
              hasTabClip: live.hasTabClip,
            },
          });
        },
        onStop: (repro, meta = {}) => {
          const ctx = pendingReproContext;
          pendingReproContext = null;
          store.setState({
            reproRecording: false,
            reproElapsedMs: 0,
          });
          if (meta.cancelled || !repro) return;

          const durSec = ((repro.durationMs || 0) / 1000).toFixed(1);
          const s = repro.summary || {};
          const summaryMsg = t("reproCapturedToast", "Captured {s}s repro · {act} actions, {err} err, {net} 4xx/5xx", {
            s: durSec,
            act: s.interactions || 0,
            err: s.consoleErrors || 0,
            net: s.failedRequests || 0,
          });

          if (ctx && ctx.pinId) {
            const existing = store.getState().pins.find((p) => p.id === ctx.pinId);
            if (existing) {
              if (existing.repro) releaseReproMedia(existing.repro);
              store.upsertPin({ id: ctx.pinId, repro });
              void persistAnnotations();
              toasts.show(summaryMsg);
              actions.selectPin(ctx.pinId);
              return;
            }
          }

          if (ctx && ctx.composerContext && ctx.composerContext.target && ctx.composerContext.target.isConnected) {
            toasts.show(summaryMsg);
            composer.open({
              target: ctx.composerContext.target,
              groupElements: ctx.composerContext.groupElements || [],
              clickPoint: ctx.composerContext.clickPoint,
              draftComment: ctx.composerContext.draftComment || "",
              repro,
            });
            return;
          }

          const inferredTarget =
            meta.targetElement && meta.targetElement.isConnected
              ? meta.targetElement
              : repro.summary?.primaryTarget?.selector
                ? locate(repro.summary.primaryTarget.selector)
                : null;

          if (inferredTarget && inferredTarget.isConnected) {
            toasts.show(summaryMsg);
            reticle.pulseElement(inferredTarget);
            composer.open({ target: inferredTarget, repro });
          } else {
            store.setState({ mode: "repro-pick", pendingRepro: repro });
            toasts.show(t("reproPickTargetToast", "{summary} — click any element to attach", { summary: summaryMsg }));
          }
        },
      });
      return true;
    },
    async stopReproRecording() {
      if (!reproRecorder.isRecording()) return null;
      return await reproRecorder.stop();
    },
    async cancelReproRecording() {
      pendingReproContext = null;
      if (reproRecorder.isRecording()) {
        await reproRecorder.cancel();
      }
      store.setState({
        reproRecording: false,
        reproElapsedMs: 0,
      });
      toasts.show(t("reproCancelledToast", "Micro-repro cancelled"));
    },
    setReproDuration(ms) {
      const next = reproRecorder.setDuration(ms);
      store.setState({ reproDurationMs: next });
      return next;
    },
    async enableReproTabClip() {
      if (!reproRecorder.isRecording()) return false;
      const ok = await reproRecorder.enableTabClip();
      if (ok) {
        toasts.show(t("reproClipStartedToast", "Tab video clip recording active"));
      } else {
        toasts.show(t("reproClipFallbackToast", "Tab video skipped · capturing interaction trace & keyframes"));
      }
      return ok;
    },
    removePinRepro(id) {
      const existing = store.getState().pins.find((p) => p.id === id);
      if (!existing || !existing.repro) return;
      releaseReproMedia(existing.repro);
      store.upsertPin({ id, repro: null });
      void persistAnnotations();
    },
    toggleRuler() {
      const next = !store.getState().rulerOn;
      store.setState({ rulerOn: next });
      if (!next) reticle.hide();
    },
    toggleLedger() {
      const st = store.getState();
      const next = !st.ledgerOpen;
      store.setState({
        ledgerOpen: next,
        mode: next && st.mode === "audit" ? "idle" : st.mode,
      });
    },
    togglePinsHidden() {
      store.setState({ pinsHidden: !store.getState().pinsHidden });
    },
    setMinimized(val) {
      if (val) {
        composer.close();
        styleInspector.close(true);
        pinInspector.close();
        visualDiff.close();
        reticle.hide();
      }
      store.setState({
        minimized: Boolean(val),
        viewportMenuOpen: false,
        moreMenuOpen: false,
        activeDiffId: val ? null : store.getState().activeDiffId,
      });
    },
    setDock(dock) {
      persistSettings({ dock });
    },
    setDrawDock(drawDock) {
      persistSettings({ drawDock });
    },
    setViewport(width) {
      applyViewportWidth(width);
    },
    toggleEnvMenu() {
      const next = !store.getState().viewportMenuOpen;
      store.setState({ viewportMenuOpen: next, moreMenuOpen: false });
      if (next) scheduleReflowScan();
    },
    toggleMoreMenu() {
      const next = !store.getState().moreMenuOpen;
      store.setState({ moreMenuOpen: next, viewportMenuOpen: false });
    },
    updateEnvSim(patch) {
      applyEnvSim(patch);
    },
    resetAllSimulations() {
      applyViewportWidth(null);
      applyEnvSim(DEFAULT_ENV_SIM);
      toasts.show(t("simResetToast", "Page state simulations reset"));
    },
    cycleTheme() {
      const cur = store.getState().settings.theme;
      const next = THEMES[(THEMES.indexOf(cur) + 1) % THEMES.length];
      persistSettings({ theme: next });
      const names = {
        dark: t("themeNameDark", "Obsidian Studio"),
        light: t("themeNameLight", "Alabaster Paper"),
        hc: t("themeNameHc", "High Contrast AAA"),
      };
      toasts.show(t("themeChanged", "Theme: {name}", { name: names[next] }));
    },
    confirmGroup() {
      const list = store.getState().groupSelection;
      if (list.length < 2) return;
      composer.open({ target: list[0], groupElements: list });
    },
    selectPin(id) {
      composer.close();
      styleInspector.close(true);
      store.setState({ selectedPinId: id });
      pinInspector.open(id);
    },
    jumpToPin(id) {
      const pin = store.getState().pins.find((p) => p.id === id);
      if (!pin) return;
      const target = pin.selector ? locate(pin.selector) : null;
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "center" });
        reticle.pulseElement(target);
      }
      actions.selectPin(id);
    },
    reanchorPin(id, patch) {
      store.upsertPin({ id, ...patch });
      persistAnnotations();
    },
    updatePinComment(id, comment) {
      store.upsertPin({ id, comment });
      persistAnnotations();
    },
    toggleResolvePin(id) {
      const pin = store.getState().pins.find((p) => p.id === id);
      if (!pin) return;
      store.upsertPin({ id, resolved: !pin.resolved });
      persistAnnotations();
    },
    toggleSpotlight(id) {
      const cur = store.getState().spotlightPinId;
      store.setState({ spotlightPinId: cur === id ? null : id });
    },
    duplicatePin(id) {
      const orig = store.getState().pins.find((p) => p.id === id);
      if (!orig) return;
      const nextIndex = nextPinIndex();
      const copy = {
        ...JSON.parse(JSON.stringify(orig)),
        id: `pin_${Date.now()}_${pinSeq++}`,
        index: nextIndex,
        relX: Math.min(0.96, (orig.relX ?? 0.9) + 0.04),
        relY: Math.min(0.94, (orig.relY ?? 0.14) + 0.04),
        createdAt: new Date().toISOString(),
      };
      store.upsertPin(copy);
      persistAnnotations();
      toasts.show(t("duplicatedPinToast", "Duplicated as Pin #{n}", { n: nextIndex }));
    },
    deletePin(id) {
      const removed = store.removePin(id);
      if (!removed) return;
      const liveEntry = liveFixReverts.get(id);
      if (liveEntry) {
        liveEntry.revert();
        liveFixReverts.delete(id);
        if (store.getState().mode === "audit") auditDrawer.runScan();
      }
      persistAnnotations(undefined, { cleared: true });
      toasts.show(t("deletedPinToast", "Deleted Pin #{n}", { n: removed.pin.index || "" }), {
        actionLabel: t("undo", "Undo"),
        action: () => {
          if (liveEntry && liveEntry.target && liveEntry.fix) {
            const reapplied = applyAuditFixLive(liveEntry.target, liveEntry.fix);
            liveFixReverts.set(id, { target: liveEntry.target, fix: liveEntry.fix, revert: reapplied.revert });
          }
          store.restorePin(removed.pin, removed.index);
          persistAnnotations();
          if (store.getState().mode === "audit") auditDrawer.runScan();
        },
      });
    },
    openStyleWorkbench(target) {
      composer.close();
      pinInspector.close();
      visualDiff.close();
      reticle.hide();
      store.setState({ mode: "adjust", selectedPinId: null, activeDiffId: null });
      primePreEditBaseline(target);
      styleInspector.open(target);
    },
    openComposerForTarget(target) {
      if (!target) return;
      styleInspector.close(true);
      pinInspector.close();
      visualDiff.close();
      reticle.hide();
      store.setState({ mode: "comment", selectedPinId: null, activeDiffId: null });
      composer.open({ target });
    },
    openVisualDiff(idOrBaseline, options = {}) {
      const st = store.getState();
      const list = st.baselines || [];
      let baseline = null;
      if (idOrBaseline && typeof idOrBaseline === "object" && idOrBaseline.dataUrl) {
        baseline = idOrBaseline;
      } else if (typeof idOrBaseline === "string" && idOrBaseline) {
        baseline =
          list.find((b) => b.id === idOrBaseline || b.pinId === idOrBaseline || b.selector === idOrBaseline) ||
          null;
      } else {
        baseline = list.find((b) => b.selector && locate(b.selector)) || list[0] || null;
      }
      if (!baseline) {
        toasts.show(t("diffNoBaselines", "No saved baselines on this page yet"));
        return false;
      }
      composer.close();
      styleInspector.close(true);
      pinInspector.close();
      reticle.hide();
      const opened = visualDiff.open(baseline, options);
      store.setState({
        mode: "idle",
        selectedPinId: null,
        spotlightPinId: null,
        activeDiffId: opened ? baseline.id : null,
      });
      return opened;
    },
    closeVisualDiff() {
      visualDiff.close();
      store.setState({ activeDiffId: null });
    },
    toggleVisualDiff() {
      const st = store.getState();
      if (visualDiff.isOpen()) {
        actions.closeVisualDiff();
        return;
      }
      const list = st.baselines || [];
      if (list.length === 0) {
        toasts.show(t("diffNoBaselines", "No saved baselines on this page yet"));
        return;
      }
      const match = list.find((b) => b.selector && locate(b.selector)) || list[0];
      actions.openVisualDiff(match.id);
    },
    async acceptBaseline(id) {
      const st = store.getState();
      const baseline = (st.baselines || []).find((b) => b.id === id || b.pinId === id);
      if (!baseline) return false;
      visualDiff.close();
      store.removeBaseline(baseline.id);
      await baselineStore.remove(baseline.id);
      if (baseline.pinId) {
        const pin = store.getState().pins.find((p) => p.id === baseline.pinId);
        if (pin && !pin.resolved) {
          store.upsertPin({ id: pin.id, resolved: true });
          void persistAnnotations();
        }
      }
      toasts.show(t("diffAcceptedToast", "Fix verified · baseline cleared"));
      return true;
    },
    async deleteBaseline(id) {
      if (!id) return false;
      if (store.getState().activeDiffId === id) {
        visualDiff.close();
      }
      store.removeBaseline(id);
      await baselineStore.remove(id);
      return true;
    },
    async captureBaseline(target, meta = {}) {
      if (!target) return null;
      const shot = await captureElementCrop(target, {
        apiBase: cfg.apiBase || "",
        preset: store.getState().settings.capturePreset,
      });
      if (!shot) return null;
      const src = inspectElementSource(target, { fresh: true });
      const rec = await saveBaselineSnapshot(
        target,
        {
          selector: cssPath(target),
          label: quickLabel(target),
          component: src?.component || "",
          source: src,
          ...meta,
        },
        shot
      );
      if (rec) {
        toasts.show(t("baselineCapturedToast", "Baseline snapshot saved"));
      }
      return rec;
    },
    toggleReferenceOverlay() {
      referenceOverlay.toggle();
    },
    openReferenceOverlay() {
      referenceOverlay.open();
    },
    loadReferenceDataUrl(dataUrl, options = {}) {
      return referenceOverlay.loadFromDataUrl(dataUrl, options);
    },
    startReferenceSnapPick() {
      composer.close();
      styleInspector.close(true);
      pinInspector.close();
      visualDiff.close();
      reticle.hide();
      store.setState({ mode: "reference-snap", selectedPinId: null, activeDiffId: null });
      toasts.show(t("hintRefSnap", "Click any element to align the reference overlay over it · Esc cancels"));
    },
    startReferenceDivergencePin() {
      composer.close();
      styleInspector.close(true);
      pinInspector.close();
      visualDiff.close();
      reticle.hide();
      store.setState({ mode: "comment", selectedPinId: null, activeDiffId: null });
      toasts.show(t("refAnnotateHint", "Reference locked · Click any misaligned element to drop a pin"));
    },
    findBaselineForPin: (pin) => findBaselineForPin(store.getState().baselines, pin),
    highlightElement(target) {
      if (target) reticle.showHover(target, { rulerOn: true });
    },
    clearHighlight() {
      reticle.hide();
    },
    pulseElement(target) {
      reticle.pulseElement(target);
    },
    previewAuditFix,
    commitAuditFix,
    toast: (msg, opts) => toasts.show(msg, opts),
  };

  const pinInspector = createPinInspector(root, { store, t, actions });
  const dock = createDock(root, { store, t, actions });
  const pinsLayer = createPinsLayer(root, { store, t, actions });
  const pinLedger = createPinLedger(root, { store, t, actions });
  const auditDrawer = createAuditDrawer(root, { store, t, actions });
  const visualDiff = createVisualDiff(root, { store, t, actions, apiBase: cfg.apiBase || "" });
  const referenceOverlay = createReferenceOverlay(root, {
    store,
    t,
    actions,
    toasts,
    pageUrl: () => cfg.pageUrl || window.location.href,
  });
  async function submitSketchAsAnnotation(sketch) {
    const shot = await captureViewportWithSketch(sketch.dataUrl, {
      apiBase: cfg.apiBase || "",
      preset: store.getState().settings.capturePreset,
    });
    await addPinFromDraft({
      kind: "draw",
      tag: "canvas",
      label: t("drawTool", "Draw"),
      selector: "canvas:drawing",
      component: "canvas",
      comment: "",
      changes: [],
      edits: {},
      attachment: shot?.dataUrl || sketch.dataUrl || null,
      thumb: shot?.thumbUrl || null,
      silentToast: true,
      relX: 0.92,
      relY: 0.14,
      pageX: Math.round((sketch.width || window.innerWidth) * 0.92),
      pageY: Math.round((sketch.height || window.innerHeight) * 0.14),
    });
  }

  const drawStudio = createDrawStudio(root, {
    store,
    t,
    actions,
    onSend: async (sketch) => {
      try {
        await submitSketchAsAnnotation(sketch);
        await bridge.send("drawings.save", {
          pageUrl: cfg.pageUrl || window.location.href,
          viewport: captureViewport(),
          items: sketch.items,
          image: sketch.dataUrl,
        });
        drawStudio.getDocument().clear();
        toasts.show(t("sketchSent", "Sketch sent to agent"));
        actions.exitMode();
      } catch (error) {
        toasts.show(`${t("saveFailed", "Failed to save: ")}${String(error?.message ?? error).slice(0, 80)}`);
      }
    },
    onClose: () => actions.exitMode(),
  });

  const tour = createTour(root, {
    t,
    actions,
    onFinish: () => {
      store.setState({ tourOpen: false });
      persistSettings({ tourSeen: true });
    },
  });

  function shouldTrackHover(state) {
    return (
      !dock.isDragging() &&
      !isOverlaySuspended(state) &&
      !state.reproRecording &&
      !composer.isOpen() &&
      !styleInspector.isOpen() &&
      !visualDiff.isOpen() &&
      state.mode !== "draw" &&
      (state.mode === "comment" ||
        state.mode === "repro-pick" ||
        state.mode === "reference-snap" ||
        state.mode === "adjust" ||
        state.mode === "group" ||
        state.rulerOn)
    );
  }

  function updateHover() {
    const state = store.getState();
    if (!shouldTrackHover(state)) return;

    const target = pickPointAt(lastPointer.x, lastPointer.y);
    lastHoverEl = target;
    if (!target) {
      reticle.hide();
      return;
    }
    reticle.showHover(target, {
      mode: state.mode,
      rulerOn: state.rulerOn,
      measureRef: state.altMeasure ? lockedRefEl || target.parentElement : null,
    });
  }

  function onMouseMove(ev) {
    if (dock.isDragging()) return;
    lastPointer.x = ev.clientX;
    lastPointer.y = ev.clientY;
    if (!shouldTrackHover(store.getState())) return;
    hoverScheduler.schedule();
  }

  function onClickCapture(ev) {
    const state = store.getState();
    if (isOverlaySuspended(state) || state.mode === "draw" || visualDiff.isOpen()) return;
    if (isOverlayNode(ev.target)) return;

    if (state.viewportMenuOpen || state.moreMenuOpen) {
      store.setState({ viewportMenuOpen: false, moreMenuOpen: false });
    }

    if (state.mode === "reference-snap") {
      ev.preventDefault();
      ev.stopPropagation();
      const target = pickPointAt(ev.clientX, ev.clientY);
      if (!target) return;
      reticle.hide();
      referenceOverlay.alignToElement(target, cssPath(target), "match-width");
      store.setState({ mode: "idle" });
    } else if (state.mode === "repro-pick") {
      ev.preventDefault();
      ev.stopPropagation();
      const target = pickPointAt(ev.clientX, ev.clientY);
      if (!target) return;
      const repro = state.pendingRepro;
      store.setState({ mode: "idle", pendingRepro: null });
      lockedRefEl = target;
      composer.open({
        target,
        clickPoint: { x: ev.clientX, y: ev.clientY },
        repro,
        reference: referenceOverlay.getAnnotationMetaForElement(target),
      });
    } else if (state.mode === "comment") {
      ev.preventDefault();
      ev.stopPropagation();
      const target = pickPointAt(ev.clientX, ev.clientY);
      if (!target) return;
      lockedRefEl = target;
      composer.open({
        target,
        clickPoint: { x: ev.clientX, y: ev.clientY },
        reference: referenceOverlay.getAnnotationMetaForElement(target),
      });
    } else if (state.mode === "adjust") {
      ev.preventDefault();
      ev.stopPropagation();
      const target = pickPointAt(ev.clientX, ev.clientY);
      if (!target) return;
      lockedRefEl = target;
      primePreEditBaseline(target);
      styleInspector.open(target);
    } else if (state.mode === "group") {
      ev.preventDefault();
      ev.stopPropagation();
      const target = pickPointAt(ev.clientX, ev.clientY);
      if (!target) return;
      const cur = state.groupSelection || [];
      const exists = cur.includes(target);
      const next = exists ? cur.filter((x) => x !== target) : [...cur, target];
      store.setState({ groupSelection: next });
      reticle.renderGroupSelection(next);
    }
  }

  function onKeyDown(ev) {
    if (drawStudio.isTyping() || visualDiff.isOpen()) return;
    const state = store.getState();
    if (ev.key === "Alt") {
      if (!state.altMeasure) {
        store.setState({ altMeasure: true });
        if (lastHoverEl) updateHover();
      }
      return;
    }

    if (ev.key === "Escape") {
      if (state.reproRecording) {
        ev.preventDefault();
        void actions.cancelReproRecording();
        return;
      }
      if (tour.isOpen()) {
        tour.close();
        return;
      }
      if (
        composer.isOpen() ||
        styleInspector.isOpen() ||
        pinInspector.isOpen() ||
        visualDiff.isOpen() ||
        state.mode !== "idle" ||
        state.rulerOn ||
        state.viewportMenuOpen ||
        state.moreMenuOpen
      ) {
        ev.preventDefault();
        actions.exitMode();
      } else if (state.referenceOpen) {
        ev.preventDefault();
        store.setState({ referenceOpen: false });
      } else if (state.ledgerOpen) {
        store.setState({ ledgerOpen: false });
      }
      return;
    }

    if (isEditableEventTarget(ev)) return;
    if (state.minimized || tour.isOpen()) return;
    if (ev.metaKey || ev.ctrlKey || ev.altKey) return;

    const hk = state.settings.hotkeys;
    if (hotkeyMatches(ev, hk.repro || "b")) {
      ev.preventDefault();
      if (state.reproRecording) {
        void actions.stopReproRecording();
      } else {
        void actions.startReproRecording();
      }
    } else if (hotkeyMatches(ev, hk.reference || "o")) {
      ev.preventDefault();
      actions.toggleReferenceOverlay();
    } else if (hotkeyMatches(ev, hk.states || "s")) {
      ev.preventDefault();
      actions.toggleEnvMenu();
    } else if (hotkeyMatches(ev, hk.comment)) {
      ev.preventDefault();
      actions.toggleMode("comment");
    } else if (hotkeyMatches(ev, hk.adjust)) {
      ev.preventDefault();
      actions.toggleMode("adjust");
    } else if (hotkeyMatches(ev, hk.draw)) {
      ev.preventDefault();
      actions.toggleMode("draw");
    } else if (hotkeyMatches(ev, hk.group)) {
      ev.preventDefault();
      actions.toggleMode("group");
    } else if (hotkeyMatches(ev, hk.ruler)) {
      ev.preventDefault();
      actions.toggleRuler();
    } else if (hotkeyMatches(ev, hk.audit)) {
      ev.preventDefault();
      actions.toggleMode("audit");
    } else if (hotkeyMatches(ev, hk.ledger)) {
      ev.preventDefault();
      actions.toggleLedger();
    } else if (hotkeyMatches(ev, hk.hidePins)) {
      ev.preventDefault();
      actions.togglePinsHidden();
    }
  }

  function onKeyUp(ev) {
    if (ev.key === "Alt" && store.getState().altMeasure) {
      store.setState({ altMeasure: false });
      if (lastHoverEl) updateHover();
    }
  }

  function applyExternalSettings(rawSettings) {
    if (!rawSettings || typeof rawSettings !== "object") return false;
    const prevState = store.getState();
    const prevSettings = prevState.settings;
    const prevLang = t.getLang();
    const candidate = normalizeSettingsPatch(prevSettings, rawSettings);
    const nextLang = resolveUiLanguage(candidate.lang, navigator.language);
    const langChanged = nextLang !== prevLang;
    const settingsChanged = !settingsEqual(prevSettings, candidate);
    const hideChanged =
      typeof rawSettings.hideToolbar === "boolean" &&
      rawSettings.hideToolbar !== prevSettings.hideToolbar;
    if (!langChanged && !settingsChanged && !hideChanged) return false;
    if (langChanged) {
      t.setLang(nextLang);
    }
    store.updateSettings(rawSettings);
    if (hideChanged) {
      store.setState({ minimized: Boolean(rawSettings.hideToolbar) });
    }
    syncTheme();
    dock.render();
    pinsLayer.render();
    pinLedger.render();
    auditDrawer.render();
    pinInspector.refresh();
    visualDiff.refresh();
    referenceOverlay.refresh();
    tour.refresh();
    return true;
  }

  let syncInFlight = false;
  async function syncStateFromBridge({ hydratePins = false } = {}) {
    if (syncInFlight) return null;
    syncInFlight = true;
    try {
      const res = await bridge.send("state.get", { pageUrl: cfg.pageUrl || window.location.href });
      if (!res || typeof res !== "object") return res;
      const incoming =
        res.settings && typeof res.settings === "object"
          ? { ...res.settings }
          : typeof res.lang === "string"
            ? { lang: res.lang }
            : null;
      if (incoming) {
        if (typeof res.lang === "string" && incoming.lang === undefined) {
          incoming.lang = res.lang;
        }
        applyExternalSettings(incoming);
      }
      if (hydratePins) {
        const existing = Array.isArray(res.annotations) ? res.annotations : [];
        if (existing.length) {
          let maxIdx = 0;
          const hydrated = existing.map((a, i) => {
            const index = Number.isFinite(a.index) ? a.index : i + 1;
            maxIdx = Math.max(maxIdx, index);
            return { ...a, id: a.id || `pin_init_${i + 1}`, index };
          });
          pinSeq = maxIdx + 1;
          store.setState({ pins: hydrated });
        }
      }
      return res;
    } finally {
      syncInFlight = false;
      revealRoot();
    }
  }

  function onWindowMessage(ev) {
    const data = ev.data;
    if (!data || data.source !== "dsh-redline") return;
    if (data.type === "locate" && typeof data.selector === "string") {
      const target = locate(data.selector);
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "center" });
        reticle.pulseElement(target);
      }
    } else if (data.type === "settings.sync" && data.settings && typeof data.settings === "object") {
      applyExternalSettings(data.settings);
    }
  }

  const onWindowFocus = () => {
    void syncStateFromBridge();
  };
  const onVisibilityChange = () => {
    if (!document.hidden) void syncStateFromBridge();
  };

  window.addEventListener("mousemove", onMouseMove, { passive: true });
  document.addEventListener("click", onClickCapture, true);
  window.addEventListener("keydown", onKeyDown, true);
  window.addEventListener("keyup", onKeyUp, true);
  window.addEventListener("message", onWindowMessage);
  window.addEventListener("focus", onWindowFocus);
  document.addEventListener("visibilitychange", onVisibilityChange);

  let deliveredPollTimer = null;
  function stopDeliveredPoll() {
    if (deliveredPollTimer === null) return;
    clearInterval(deliveredPollTimer);
    deliveredPollTimer = null;
  }
  function ensureDeliveredPoll() {
    if (deliveredPollTimer !== null) return;
    deliveredPollTimer = setInterval(() => {
      void pollDelivered();
    }, 2500);
  }
  async function pollDelivered() {
    const pins = store.getState().pins;
    if (pins.length === 0) {
      stopDeliveredPoll();
      return;
    }
    const res = await bridge.send("state.get", { pageUrl: cfg.pageUrl || window.location.href });
    if (!res || typeof res !== "object") return;
    const delivered = new Set(Array.isArray(res.deliveredIds) ? res.deliveredIds : []);
    const pending = new Set(Array.isArray(res.pendingIds) ? res.pendingIds : []);
    let removed = 0;
    for (const pin of pins) {
      if (pin.resolved === true) continue;
      if (!delivered.has(pin.id) && (pending.has(pin.id) || Date.now() - (pin.createdAt ? Date.parse(pin.createdAt) : 0) < 6000)) continue;
      if (store.removePin(pin.id)) removed += 1;
    }
    if (removed === 0) return;
    toasts.show(t("deliveredToast", "Annotations delivered to the agent with your message"));
    if (store.getState().pins.length === 0) stopDeliveredPoll();
  }

  async function hydrateBaselinesOnBoot() {
    try {
      const saved = await baselineStore.listForPage(currentPageKey);
      if (!saved.length) return;
      store.setBaselines(saved);
      if (baselineSavedInSession || store.getState().minimized) return;
      const firstMatch = saved.find((b) => b.selector && locate(b.selector));
      if (!firstMatch) return;
      toasts.show(t("baselinesReadyToast", "{n} baseline snapshot(s) ready to compare", { n: saved.length }), {
        actionLabel: t("diffCompare", "Compare"),
        action: () => actions.openVisualDiff(firstMatch.id),
        timeout: 6500,
      });
    } catch {
    }
  }

  void hydrateBaselinesOnBoot();
  void referenceOverlay.hydrate();

  void syncStateFromBridge({ hydratePins: true }).then((res) => {
    if (!res || typeof res !== "object") return;
    if (Array.isArray(res.annotations) && res.annotations.length > 0) {
      ensureDeliveredPoll();
    }
  });
  const api = {
    store,
    actions,
    tour,
    visualDiff,
    reproRecorder,
    referenceOverlay,
    pageEnv,
    applySettings: applyExternalSettings,
    syncSettings: () => syncStateFromBridge(),
    openTour: (chapterIdx = 0) => {
      store.setState({ tourOpen: true });
      tour.open(chapterIdx);
    },
    destroy() {
      if (reflowScanRaf) {
        cancelAnimationFrame(reflowScanRaf);
        reflowScanRaf = 0;
      }
      pageEnv.destroy();
      reproRecorder.destroy();
      referenceOverlay.destroy();
      stopDeliveredPoll();
      revealRoot();
      window.removeEventListener("mousemove", onMouseMove);
      hoverScheduler.cancel();
      document.removeEventListener("click", onClickCapture, true);
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("keyup", onKeyUp, true);
      window.removeEventListener("message", onWindowMessage);
      window.removeEventListener("focus", onWindowFocus);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      releasePinShots(store.getState().pins);
      releaseReproMedia(store.getState().pins);
      releaseReproMedia(store.getState().pendingRepro);
      applyViewportWidth(null);
      dock.destroy();
      pinsLayer.destroy();
      pinLedger.destroy();
      auditDrawer.destroy();
      drawStudio.destroy();
      visualDiff.destroy();
      reticle.destroy();
      tour.close();
      toasts.destroy();
      composer.close();
      pinInspector.close();
      styleInspector.close(true);
      host.remove();
      window.__LR_LOADED__ = false;
    },
  };

  window.__LR_OVERLAY__ = api;
  return api;
}

  exports.bootRedlineOverlay = bootRedlineOverlay;
  };

  const REDLINE_CSS = "@import url(\"https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@500;600;700&family=DM+Sans:ital,opsz,wght@0,9..40,400;0,9..40,500;0,9..40,600;0,9..40,700&family=JetBrains+Mono:wght@400;500;600&display=swap\");\n\n:host {\n  all: initial;\n  position: fixed;\n  inset: 0;\n  z-index: 2147483640;\n  pointer-events: none;\n  font-family: \"DM Sans\", system-ui, -apple-system, sans-serif;\n  font-size: 13px;\n  line-height: 1.45;\n  -webkit-text-size-adjust: 100%;\n  text-size-adjust: 100%;\n  -webkit-font-smoothing: antialiased;\n  text-rendering: optimizeLegibility;\n}\n\n#rl-root {\n  --rl-font-display: \"Bricolage Grotesque\", \"DM Sans\", system-ui, sans-serif;\n  --rl-font-sans: \"DM Sans\", system-ui, -apple-system, sans-serif;\n  --rl-font-mono: \"JetBrains Mono\", ui-monospace, SFMono-Regular, Menlo, monospace;\n\n  --rl-bg: rgba(16, 18, 23, 0.94);\n  --rl-bg-solid: #13151b;\n  --rl-surface: #1b1e26;\n  --rl-surface-hover: #242834;\n  --rl-recessed: #0e1015;\n  --rl-border: rgba(255, 255, 255, 0.1);\n  --rl-border-strong: rgba(255, 255, 255, 0.18);\n  --rl-specular: inset 0 1px 0 rgba(255, 255, 255, 0.08);\n  --rl-text: #f3f2ee;\n  --rl-text-dim: #9ba1ae;\n  --rl-text-muted: #6d7382;\n\n  --rl-ink: #e11d2e;\n  --rl-ink-hover: #f02e3f;\n  --rl-ink-soft: rgba(225, 29, 46, 0.16);\n  --rl-ink-fg: #ffffff;\n\n  --rl-amber: #f59e0b;\n  --rl-amber-soft: rgba(245, 158, 11, 0.18);\n  --rl-emerald: #22c55e;\n  --rl-emerald-soft: rgba(34, 197, 94, 0.16);\n  --rl-sky: #38bdf8;\n  --rl-sky-soft: rgba(56, 189, 248, 0.16);\n  --rl-danger: #f43f5e;\n\n  --rl-shadow-island: 0 20px 50px -12px rgba(0, 0, 0, 0.68), 0 4px 16px -4px rgba(0, 0, 0, 0.45), 0 0 0 1px rgba(255, 255, 255, 0.06);\n  --rl-shadow-card: 0 24px 60px -14px rgba(0, 0, 0, 0.72), 0 6px 20px -6px rgba(0, 0, 0, 0.48);\n  --rl-radius-island: 16px;\n  --rl-radius-card: 14px;\n  --rl-radius-ctrl: 9px;\n\n  --rl-ease: cubic-bezier(0.22, 1, 0.36, 1);\n  --rl-spring: cubic-bezier(0.34, 1.4, 0.64, 1);\n\n  position: fixed;\n  inset: 0;\n  pointer-events: none;\n  color: var(--rl-text);\n  font-family: var(--rl-font-sans);\n  font-size: 13px;\n  line-height: 1.45;\n}\n\n#rl-root[data-theme=\"light\"] {\n  --rl-bg: rgba(250, 249, 246, 0.96);\n  --rl-bg-solid: #faf9f6;\n  --rl-surface: #ffffff;\n  --rl-surface-hover: #f1efe9;\n  --rl-recessed: #edeae2;\n  --rl-border: rgba(21, 23, 28, 0.11);\n  --rl-border-strong: rgba(21, 23, 28, 0.22);\n  --rl-specular: inset 0 1px 0 rgba(255, 255, 255, 0.85);\n  --rl-text: #15171c;\n  --rl-text-dim: #545a68;\n  --rl-text-muted: #767d8c;\n\n  --rl-ink: #c81424;\n  --rl-ink-hover: #a60e1c;\n  --rl-ink-soft: rgba(200, 20, 36, 0.12);\n  --rl-ink-fg: #ffffff;\n\n  --rl-amber: #d97706;\n  --rl-amber-soft: rgba(217, 119, 6, 0.15);\n  --rl-emerald: #15803d;\n  --rl-emerald-soft: rgba(21, 128, 61, 0.13);\n  --rl-sky: #0284c7;\n  --rl-sky-soft: rgba(2, 132, 199, 0.14);\n  --rl-danger: #be123c;\n\n  --rl-shadow-island: 0 18px 44px -10px rgba(17, 20, 28, 0.18), 0 4px 14px -4px rgba(17, 20, 28, 0.1), 0 0 0 1px rgba(21, 23, 28, 0.08);\n  --rl-shadow-card: 0 24px 56px -12px rgba(17, 20, 28, 0.22), 0 6px 18px -6px rgba(17, 20, 28, 0.12);\n}\n\n#rl-root[data-theme=\"hc\"] {\n  --rl-bg: #000000;\n  --rl-bg-solid: #000000;\n  --rl-surface: #0c0d10;\n  --rl-surface-hover: #1c1e26;\n  --rl-recessed: #000000;\n  --rl-border: #ffffff;\n  --rl-border-strong: #ffffff;\n  --rl-specular: none;\n  --rl-text: #ffffff;\n  --rl-text-dim: #e5e7eb;\n  --rl-text-muted: #d1d5db;\n\n  --rl-ink: #ff3b4a;\n  --rl-ink-hover: #ff616e;\n  --rl-ink-soft: rgba(255, 59, 74, 0.28);\n  --rl-ink-fg: #000000;\n\n  --rl-amber: #ffd166;\n  --rl-amber-soft: rgba(255, 209, 102, 0.25);\n  --rl-emerald: #4ade80;\n  --rl-emerald-soft: rgba(74, 222, 128, 0.25);\n  --rl-sky: #7dd3fc;\n  --rl-sky-soft: rgba(125, 211, 252, 0.25);\n  --rl-danger: #ff6b81;\n\n  --rl-shadow-island: 0 0 0 2px #ffffff, 0 18px 40px rgba(0, 0, 0, 0.9);\n  --rl-shadow-card: 0 0 0 2px #ffffff, 0 20px 44px rgba(0, 0, 0, 0.92);\n}\n\n:where(#rl-root *, #rl-root *::before, #rl-root *::after) {\n  box-sizing: border-box;\n}\n\n#rl-root svg {\n  width: 16px;\n  height: 16px;\n  flex-shrink: 0;\n  display: block;\n}\n\n:where(#rl-root button, #rl-root input, #rl-root textarea, #rl-root select) {\n  font-family: inherit;\n  color: inherit;\n}\n\n:where(#rl-root button) {\n  cursor: pointer;\n  border: 0;\n  background: transparent;\n  padding: 0;\n}\n\n#rl-root :focus-visible {\n  outline: 2px solid var(--rl-ink);\n  outline-offset: 2px;\n}\n\n.rl-mono {\n  font-family: var(--rl-font-mono);\n  font-variant-numeric: tabular-nums;\n}\n\n.rl-sr-only {\n  position: absolute;\n  width: 1px;\n  height: 1px;\n  overflow: hidden;\n  clip: rect(0, 0, 0, 0);\n  white-space: nowrap;\n}\n\n@keyframes rl-enter-up {\n  from { opacity: 0; transform: translateY(10px) scale(0.97); }\n  to { opacity: 1; transform: translateY(0) scale(1); }\n}\n\n@keyframes rl-enter-right {\n  from { opacity: 0; transform: translateX(20px); }\n  to { opacity: 1; transform: translateX(0); }\n}\n\n@keyframes rl-pin-pop {\n  0% { opacity: 0; transform: translate(-50%, -100%) scale(0.45); }\n  70% { opacity: 1; transform: translate(-50%, -100%) scale(1.08); }\n  100% { opacity: 1; transform: translate(-50%, -100%) scale(1); }\n}\n\n@keyframes rl-radar {\n  0% { opacity: 0.9; transform: scale(0.92); }\n  100% { opacity: 0; transform: scale(1.38); }\n}\n\n@keyframes rl-ribbon-in {\n  from { opacity: 0; transform: translateY(5px); }\n  to { opacity: 1; transform: translateY(0); }\n}\n\n.rl-dropzones {\n  position: fixed;\n  inset: 0;\n  pointer-events: none;\n  z-index: 64;\n  opacity: 0;\n  visibility: hidden;\n  contain: strict;\n  transition: opacity 180ms var(--rl-ease), visibility 0s linear 180ms;\n}\n\n.rl-dropzones.is-dragging {\n  opacity: 1;\n  visibility: visible;\n  transition: none;\n}\n\n.rl-drop-scrim {\n  position: fixed;\n  inset: 0;\n  background: rgba(9, 11, 15, 0.1);\n  opacity: 0;\n  will-change: opacity;\n  contain: strict;\n  transition: opacity 160ms var(--rl-ease);\n}\n\n#rl-root[data-theme=\"light\"] .rl-drop-scrim {\n  background: rgba(21, 23, 28, 0.05);\n}\n\n.rl-dropzones.is-dragging .rl-drop-scrim {\n  opacity: 1;\n  pointer-events: auto;\n  touch-action: none;\n  user-select: none;\n  -webkit-user-select: none;\n  cursor: grabbing;\n  transition: none;\n}\n\n.rl-dock-tether-line {\n  position: fixed;\n  top: 0;\n  left: 0;\n  width: 1000px;\n  height: 1.5px;\n  transform-origin: 0 50%;\n  background: color-mix(in srgb, var(--rl-ink) 64%, transparent);\n  opacity: 0;\n  contain: strict;\n  visibility: hidden;\n  will-change: transform, opacity;\n  pointer-events: none;\n}\n\n.rl-dock-wrap.is-dragging-dock ~ .rl-dropzones .rl-dock-tether-line,\n.rl-dropzones.is-dragging .rl-dock-tether-line {\n  visibility: visible;\n}\n\n.rl-dock-tether-dot {\n  position: fixed;\n  top: 0;\n  left: 0;\n  width: 7px;\n  height: 7px;\n  border-radius: 50%;\n  background: var(--rl-ink);\n  opacity: 0;\n  contain: strict;\n  will-change: transform, opacity;\n  pointer-events: none;\n}\n\n.rl-dropzone {\n  position: fixed;\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  width: 96px;\n  height: 14px;\n  opacity: 0;\n  contain: layout style;\n  transition: opacity 200ms var(--rl-ease), transform 200ms var(--rl-ease);\n}\n\n.rl-dropzone-rail {\n  width: 60px;\n  height: 5px;\n  border-radius: 999px;\n  background: rgba(16, 18, 23, 0.34);\n  border: 1px solid rgba(255, 255, 255, 0.38);\n  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.22);\n  transition: width 200ms var(--rl-ease), background 180ms var(--rl-ease), opacity 180ms var(--rl-ease), transform 200ms var(--rl-ease);\n}\n\n.rl-dropzones.is-dragging .rl-dropzone {\n  opacity: 0.85;\n  transition: none;\n  will-change: opacity;\n}\n\n.rl-dropzone.is-hot {\n  opacity: 0 !important;\n}\n\n.rl-dropzone[data-dock=\"bottom-center\"] { bottom: 26px; left: 50%; transform: translateX(-50%); }\n.rl-dropzone[data-dock=\"bottom-left\"]   { bottom: 26px; left: 32px; justify-content: flex-start; }\n.rl-dropzone[data-dock=\"bottom-right\"]  { bottom: 26px; right: 32px; justify-content: flex-end; }\n.rl-dropzone[data-dock=\"top-center\"]    { top: 26px; left: 50%; transform: translateX(-50%); }\n.rl-dropzone[data-dock=\"top-left\"]      { top: 26px; left: 32px; justify-content: flex-start; }\n.rl-dropzone[data-dock=\"top-right\"]     { top: 26px; right: 32px; justify-content: flex-end; }\n\n.rl-dock-ghost {\n  position: fixed;\n  top: 0;\n  left: 0;\n  border-radius: var(--rl-radius-island);\n  border: 1.5px dashed color-mix(in srgb, var(--rl-ink) 84%, transparent);\n  background: linear-gradient(\n    180deg,\n    rgba(225, 29, 46, 0.14) 0%,\n    rgba(19, 21, 27, 0.34) 100%\n  );\n  backdrop-filter: blur(10px) saturate(140%);\n  box-shadow:\n    0 0 0 1px color-mix(in srgb, var(--rl-ink) 34%, transparent),\n    0 14px 36px -10px color-mix(in srgb, var(--rl-ink) 38%, transparent),\n    inset 0 1px 0 rgba(255, 255, 255, 0.18);\n  opacity: 0;\n  contain: layout style;\n  will-change: transform, opacity;\n  transition: transform 240ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms var(--rl-ease);\n}\n\n#rl-root[data-theme=\"light\"] .rl-dock-ghost {\n  background: linear-gradient(\n    180deg,\n    rgba(200, 20, 36, 0.1) 0%,\n    rgba(255, 255, 255, 0.56) 100%\n  );\n}\n\n#rl-root[data-theme=\"hc\"] .rl-dock-ghost {\n  background: rgba(0, 0, 0, 0.78);\n  border: 2px dashed var(--rl-ink);\n}\n\n.rl-dropzones.is-dragging .rl-dock-ghost {\n  opacity: 1;\n  backdrop-filter: none;\n  -webkit-backdrop-filter: none;\n  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.18);\n  transition: transform 240ms cubic-bezier(0.22, 1, 0.36, 1);\n}\n\n.rl-dock-ghost.is-instant {\n  transition: none !important;\n}\n\n.rl-ghost-corner {\n  position: absolute;\n  width: 9px;\n  height: 9px;\n  border-color: var(--rl-ink);\n  border-style: solid;\n  border-width: 0;\n  pointer-events: none;\n  opacity: 0.92;\n}\n\n.rl-ghost-corner.is-tl { top: -2px; left: -2px; border-top-width: 2px; border-left-width: 2px; border-top-left-radius: 6px; }\n.rl-ghost-corner.is-tr { top: -2px; right: -2px; border-top-width: 2px; border-right-width: 2px; border-top-right-radius: 6px; }\n.rl-ghost-corner.is-bl { bottom: -2px; left: -2px; border-bottom-width: 2px; border-left-width: 2px; border-bottom-left-radius: 6px; }\n.rl-ghost-corner.is-br { bottom: -2px; right: -2px; border-bottom-width: 2px; border-right-width: 2px; border-bottom-right-radius: 6px; }\n\n.rl-dock-ghost-wire {\n  width: 100%;\n  height: 100%;\n  padding: 0 12px;\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 10px;\n}\n\n.rl-ghost-block {\n  height: 22px;\n  border-radius: 7px;\n  background: color-mix(in srgb, var(--rl-ink) 14%, transparent);\n  border: 1px solid color-mix(in srgb, var(--rl-ink) 18%, transparent);\n  flex-shrink: 0;\n}\n\n.rl-ghost-block.is-brand {\n  width: 24px;\n  border-radius: 7px;\n}\n\n.rl-ghost-block.is-track {\n  flex: 1;\n  max-width: 140px;\n  opacity: 0.65;\n}\n\n.rl-ghost-block.is-utils {\n  flex: 1;\n  max-width: 120px;\n  opacity: 0.55;\n}\n\n.rl-dock-ghost-label-stack {\n  position: relative;\n  width: 122px;\n  height: 22px;\n  flex-shrink: 0;\n  contain: layout style;\n}\n\n.rl-dock-ghost-slot-label {\n  position: absolute;\n  inset: 0;\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  font-family: var(--rl-font-mono);\n  font-size: 11px;\n  font-weight: 600;\n  letter-spacing: 0.04em;\n  color: var(--rl-text);\n  background: var(--rl-bg-solid);\n  border: 1px solid color-mix(in srgb, var(--rl-ink) 45%, var(--rl-border));\n  border-radius: 7px;\n  padding: 0 9px;\n  white-space: nowrap;\n  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.24);\n  opacity: 0;\n  will-change: opacity;\n  pointer-events: none;\n}\n\n.rl-dock-ghost-slot-label.is-active {\n  opacity: 1;\n}\n\n#rl-root[data-theme=\"light\"] .rl-dock-ghost-slot-label {\n  box-shadow: 0 4px 12px rgba(21, 23, 28, 0.12);\n}\n\n.rl-dock-ghost-label {\n  display: none;\n}\n\n.rl-dock-wrap {\n  position: fixed;\n  z-index: 60;\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  max-width: calc(100% - 16px);\n  width: max-content;\n  pointer-events: none;\n}\n\n.rl-dock-inner {\n  display: flex;\n  flex-direction: inherit;\n  align-items: inherit;\n  gap: 7px;\n  max-width: 100%;\n  min-width: 0;\n  pointer-events: none;\n  contain: layout style;\n  will-change: transform;\n}\n\n.rl-dock-wrap[data-dock=\"bottom-center\"] { bottom: max(16px, calc(10px + env(safe-area-inset-bottom, 0px))); left: 50%; transform: translateX(-50%); }\n.rl-dock-wrap[data-dock=\"bottom-left\"]   { bottom: max(16px, calc(10px + env(safe-area-inset-bottom, 0px))); left: 16px; align-items: flex-start; }\n.rl-dock-wrap[data-dock=\"bottom-right\"]  { bottom: max(16px, calc(10px + env(safe-area-inset-bottom, 0px))); right: 16px; align-items: flex-end; }\n.rl-dock-wrap[data-dock=\"top-center\"]    { top: max(16px, calc(10px + env(safe-area-inset-top, 0px))); left: 50%; transform: translateX(-50%); flex-direction: column-reverse; }\n.rl-dock-wrap[data-dock=\"top-left\"]      { top: max(16px, calc(10px + env(safe-area-inset-top, 0px))); left: 16px; align-items: flex-start; flex-direction: column-reverse; }\n.rl-dock-wrap[data-dock=\"top-right\"]     { top: max(16px, calc(10px + env(safe-area-inset-top, 0px))); right: 16px; align-items: flex-end; flex-direction: column-reverse; }\n\n.rl-dock-wrap[data-center-mobile=\"1\"][data-dock^=\"bottom-\"] {\n  bottom: max(10px, calc(6px + env(safe-area-inset-bottom, 0px)));\n  left: 50%;\n  right: auto;\n  transform: translateX(-50%);\n  align-items: center;\n}\n\n.rl-dock-wrap[data-center-mobile=\"1\"][data-dock^=\"top-\"] {\n  top: max(10px, calc(6px + env(safe-area-inset-top, 0px)));\n  left: 50%;\n  right: auto;\n  transform: translateX(-50%);\n  align-items: center;\n}\n\n.rl-ribbon-slot {\n  display: flex;\n  justify-content: inherit;\n  min-width: 0;\n  max-width: 100%;\n  transition: opacity 150ms var(--rl-ease), transform 180ms var(--rl-ease);\n}\n\n.rl-dock-wrap.is-dragging-dock .rl-ribbon-slot {\n  opacity: 0;\n  transform: scale(0.96);\n  pointer-events: none;\n  transition: none;\n}\n\n.rl-dock-wrap.is-dragging-dock .rl-ribbon {\n  backdrop-filter: none;\n  -webkit-backdrop-filter: none;\n}\n\n.rl-ribbon {\n  pointer-events: auto;\n  display: flex;\n  align-items: center;\n  gap: 10px;\n  padding: 5px 10px 5px 12px;\n  border-radius: 10px;\n  background: var(--rl-bg);\n  backdrop-filter: blur(18px) saturate(150%);\n  border: 1px solid var(--rl-border);\n  box-shadow: var(--rl-shadow-island), var(--rl-specular);\n  font-size: 12px;\n  color: var(--rl-text-dim);\n  animation: rl-ribbon-in 180ms var(--rl-ease);\n  max-width: min(92vw, 560px);\n}\n\n.rl-ribbon-tag {\n  font-family: var(--rl-font-mono);\n  font-size: 11px;\n  font-weight: 600;\n  text-transform: uppercase;\n  letter-spacing: 0.06em;\n  color: var(--rl-ink);\n  white-space: nowrap;\n}\n\n.rl-ribbon-sep {\n  color: var(--rl-text-muted);\n}\n\n.rl-ribbon-hint {\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\n\n.rl-ribbon-action {\n  margin-left: 4px;\n  padding: 3px 8px;\n  border-radius: 6px;\n  background: var(--rl-surface);\n  border: 1px solid var(--rl-border);\n  color: var(--rl-text);\n  font-size: 11px;\n  font-weight: 600;\n  white-space: nowrap;\n  transition: background 140ms var(--rl-ease), border-color 140ms var(--rl-ease);\n}\n\n.rl-ribbon-action:hover {\n  background: var(--rl-surface-hover);\n  border-color: var(--rl-border-strong);\n}\n\n.rl-ribbon-action.is-primary {\n  background: var(--rl-ink);\n  border-color: transparent;\n  color: var(--rl-ink-fg);\n}\n\n.rl-dock {\n  pointer-events: auto;\n  display: flex;\n  align-items: center;\n  gap: 6px;\n  max-width: 100%;\n  padding: 6px 8px;\n  border-radius: var(--rl-radius-island);\n  background: var(--rl-bg);\n  backdrop-filter: blur(22px) saturate(165%);\n  border: 1px solid var(--rl-border);\n  box-shadow: var(--rl-shadow-island), var(--rl-specular);\n  user-select: none;\n  animation: rl-enter-up 240ms var(--rl-ease);\n  transition: box-shadow 200ms var(--rl-ease), border-color 200ms var(--rl-ease), opacity 180ms var(--rl-ease);\n}\n\n.rl-dock-wrap.is-dragging-dock {\n  z-index: 75;\n}\n\n.rl-dock-wrap.is-dragging-dock .rl-dock,\n.rl-dock-wrap.is-dragging-dock .rl-dock *,\n.rl-draw-wrap.is-dragging-dock .rl-draw-bar,\n.rl-draw-wrap.is-dragging-dock .rl-draw-bar * {\n  pointer-events: none;\n}\n\n.rl-dock-wrap.is-dragging-dock .rl-dock {\n  cursor: grabbing;\n  background: var(--rl-bg-solid);\n  backdrop-filter: none;\n  -webkit-backdrop-filter: none;\n  border-color: color-mix(in srgb, var(--rl-ink) 55%, var(--rl-border-strong));\n  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.18);\n  animation: none;\n  transition: none;\n}\n\n#rl-root[data-theme=\"light\"] .rl-dock-wrap.is-dragging-dock .rl-dock {\n  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.18);\n}\n\n.rl-dock-wrap.is-dragging-dock .rl-grip {\n  cursor: grabbing;\n  color: var(--rl-ink);\n  background: var(--rl-ink-soft);\n  transition: none;\n}\n\n.rl-dock.is-landed {\n  animation: rl-dock-land 300ms var(--rl-ease);\n}\n\n@keyframes rl-dock-land {\n  0% {\n    box-shadow:\n      0 0 0 3px color-mix(in srgb, var(--rl-ink) 45%, transparent),\n      var(--rl-shadow-island),\n      var(--rl-specular);\n    border-color: var(--rl-ink);\n  }\n  100% {\n    box-shadow: var(--rl-shadow-island), var(--rl-specular);\n    border-color: var(--rl-border);\n  }\n}\n\n.rl-grip {\n  width: 22px;\n  height: 34px;\n  display: grid;\n  place-items: center;\n  color: var(--rl-text-muted);\n  cursor: grab;\n  touch-action: none;\n  border-radius: 7px;\n  transition: color 140ms var(--rl-ease), background 140ms var(--rl-ease), transform 140ms var(--rl-ease);\n}\n\n.rl-grip:hover {\n  color: var(--rl-text);\n  background: var(--rl-surface);\n}\n\n.rl-grip:active {\n  cursor: grabbing;\n}\n\n.rl-brand-mark {\n  cursor: grab;\n  touch-action: none;\n  width: 26px;\n  height: 26px;\n  border-radius: 8px;\n  background: linear-gradient(135deg, var(--rl-ink), #c73221);\n  color: #ffffff;\n  display: grid;\n  place-items: center;\n  flex-shrink: 0;\n  box-shadow: 0 4px 12px rgba(225, 29, 46, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.25);\n}\n\n.rl-brand-mark svg {\n  width: 14px;\n  height: 14px;\n}\n\n.rl-seg-track {\n  display: flex;\n  align-items: center;\n  gap: 2px;\n  padding: 3px;\n  border-radius: 11px;\n  background: var(--rl-recessed);\n  border: 1px solid var(--rl-border);\n}\n\n.rl-tool-btn {\n  position: relative;\n  height: 32px;\n  padding: 0 10px;\n  border-radius: 8px;\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  gap: 6px;\n  font-size: 12.5px;\n  font-weight: 500;\n  color: var(--rl-text-dim);\n  white-space: nowrap;\n  transition: background 150ms var(--rl-ease), color 150ms var(--rl-ease), box-shadow 150ms var(--rl-ease), transform 120ms var(--rl-ease);\n}\n\n.rl-tool-btn:hover {\n  background: var(--rl-surface-hover);\n  color: var(--rl-text);\n}\n\n.rl-tool-btn:active {\n  transform: scale(0.97);\n}\n\n.rl-tool-btn.is-icon {\n  width: 32px;\n  padding: 0;\n}\n\n.rl-tool-btn.is-active {\n  background: var(--rl-ink);\n  color: var(--rl-ink-fg);\n  box-shadow: 0 4px 14px rgba(225, 29, 46, 0.36), inset 0 1px 0 rgba(255, 255, 255, 0.22);\n}\n\n.rl-tool-btn.is-active:hover {\n  background: var(--rl-ink-hover);\n  color: var(--rl-ink-fg);\n}\n\n.rl-tool-btn.is-passive {\n  background: var(--rl-surface);\n  color: var(--rl-text);\n  box-shadow: inset 0 0 0 1px var(--rl-border-strong);\n}\n\n.rl-tool-btn .rl-kbd {\n  font-family: var(--rl-font-mono);\n  font-size: 10px;\n  opacity: 0.65;\n  padding: 1px 4px;\n  border-radius: 4px;\n  background: rgba(255, 255, 255, 0.07);\n}\n\n#rl-root[data-theme=\"light\"] .rl-tool-btn .rl-kbd {\n  background: rgba(21, 23, 28, 0.07);\n}\n\n.rl-tool-btn.is-active .rl-kbd {\n  background: rgba(0, 0, 0, 0.22);\n  color: var(--rl-ink-fg);\n  opacity: 0.9;\n}\n\n.rl-count {\n  font-family: var(--rl-font-mono);\n  font-variant-numeric: tabular-nums;\n  font-size: 11px;\n  font-weight: 600;\n  color: var(--rl-ink);\n  min-width: 14px;\n  text-align: center;\n}\n\n.rl-tool-btn.is-active .rl-count {\n  color: var(--rl-ink-fg);\n}\n\n.rl-divider {\n  width: 1px;\n  height: 20px;\n  background: var(--rl-border);\n  margin: 0 2px;\n  flex-shrink: 0;\n}\n\n.rl-vp-menu {\n  position: fixed;\n  z-index: 70;\n  pointer-events: auto;\n  width: 210px;\n  padding: 6px;\n  border-radius: 12px;\n  background: var(--rl-bg);\n  backdrop-filter: blur(20px);\n  border: 1px solid var(--rl-border);\n  box-shadow: var(--rl-shadow-card), var(--rl-specular);\n  display: flex;\n  flex-direction: column;\n  gap: 2px;\n  animation: rl-enter-up 150ms var(--rl-ease);\n}\n\n.rl-vp-item {\n  width: 100%;\n  padding: 7px 10px;\n  border-radius: 8px;\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  font-size: 12.5px;\n  color: var(--rl-text-dim);\n  transition: background 120ms var(--rl-ease), color 120ms var(--rl-ease);\n}\n\n.rl-vp-item:hover {\n  background: var(--rl-surface-hover);\n  color: var(--rl-text);\n}\n\n.rl-vp-item.is-selected {\n  background: var(--rl-ink-soft);\n  color: var(--rl-ink);\n  font-weight: 600;\n}\n\n.rl-puck {\n  position: fixed;\n  bottom: 18px;\n  right: 18px;\n  z-index: 65;\n  pointer-events: auto;\n  height: 40px;\n  padding: 0 14px 0 10px;\n  border-radius: 12px;\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  background: var(--rl-bg);\n  backdrop-filter: blur(18px);\n  border: 1px solid var(--rl-border);\n  box-shadow: var(--rl-shadow-island), var(--rl-specular);\n  color: var(--rl-text);\n  font-size: 12.5px;\n  font-weight: 600;\n  animation: rl-enter-up 180ms var(--rl-ease);\n  transition: transform 150ms var(--rl-ease), border-color 150ms var(--rl-ease);\n}\n\n.rl-puck:hover {\n  transform: translateY(-2px);\n  border-color: var(--rl-ink);\n}\n\n.rl-reticle-layer {\n  position: fixed;\n  inset: 0;\n  pointer-events: none;\n  z-index: 20;\n}\n\n.rl-reticle {\n  position: fixed;\n  border: 1px solid var(--rl-ink);\n  background: rgba(225, 29, 46, 0.06);\n  pointer-events: none;\n  transition: top 70ms linear, left 70ms linear, width 70ms linear, height 70ms linear;\n}\n\n.rl-reticle.is-group {\n  border-color: var(--rl-sky);\n  background: rgba(56, 189, 248, 0.08);\n}\n\n.rl-bracket {\n  position: absolute;\n  width: 9px;\n  height: 9px;\n  border-color: var(--rl-ink);\n  border-style: solid;\n  border-width: 0;\n}\n\n.rl-reticle.is-group .rl-bracket {\n  border-color: var(--rl-sky);\n}\n\n.rl-bracket.nw { top: -2px; left: -2px; border-top-width: 2.5px; border-left-width: 2.5px; }\n.rl-bracket.ne { top: -2px; right: -2px; border-top-width: 2.5px; border-right-width: 2.5px; }\n.rl-bracket.sw { bottom: -2px; left: -2px; border-bottom-width: 2.5px; border-left-width: 2.5px; }\n.rl-bracket.se { bottom: -2px; right: -2px; border-bottom-width: 2.5px; border-right-width: 2.5px; }\n\n.rl-loupe {\n  position: fixed;\n  padding: 5px 9px;\n  border-radius: 8px;\n  background: var(--rl-bg-solid);\n  border: 1px solid var(--rl-border-strong);\n  box-shadow: 0 10px 26px rgba(0, 0, 0, 0.45);\n  display: flex;\n  flex-direction: column;\n  gap: 1px;\n  max-width: 390px;\n  pointer-events: none;\n}\n\n.rl-loupe-row1 {\n  display: flex;\n  align-items: center;\n  gap: 6px;\n  font-family: var(--rl-font-mono);\n  font-size: 11px;\n  font-weight: 600;\n  color: var(--rl-text);\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\n\n.rl-loupe-comp {\n  color: var(--rl-sky);\n  font-weight: 500;\n}\n\n.rl-loupe-src {\n  color: var(--rl-emerald);\n  font-weight: 600;\n  padding: 0 5px;\n  border-radius: 4px;\n  background: rgba(34, 197, 94, 0.14);\n  overflow: hidden;\n  text-overflow: ellipsis;\n  max-width: 220px;\n}\n\n.rl-loupe-rsc {\n  color: var(--rl-amber);\n  font-weight: 700;\n  font-size: 9.5px;\n  padding: 0 4px;\n  border-radius: 4px;\n  background: rgba(245, 158, 11, 0.14);\n}\n\n.rl-loupe-row2 {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  font-family: var(--rl-font-mono);\n  font-size: 10.5px;\n  color: var(--rl-text-dim);\n}\n\n.rl-band {\n  position: fixed;\n  pointer-events: none;\n  display: grid;\n  place-items: center;\n  font-family: var(--rl-font-mono);\n  font-size: 9.5px;\n  font-weight: 600;\n}\n\n.rl-band-margin {\n  background: rgba(245, 158, 11, 0.22);\n  color: #fbbf24;\n}\n\n.rl-band-padding {\n  background: rgba(34, 197, 94, 0.2);\n  color: #4ade80;\n}\n\n.rl-band-gap {\n  background: repeating-linear-gradient(\n    -45deg,\n    rgba(168, 85, 247, 0.22),\n    rgba(168, 85, 247, 0.22) 4px,\n    rgba(168, 85, 247, 0.08) 4px,\n    rgba(168, 85, 247, 0.08) 8px\n  );\n  color: #d8b4fe;\n}\n\n.rl-guide {\n  position: fixed;\n  background: var(--rl-ink);\n  pointer-events: none;\n}\n\n.rl-guide-ext {\n  position: fixed;\n  border-color: rgba(225, 29, 46, 0.45);\n  pointer-events: none;\n}\n\n.rl-guide-label {\n  position: fixed;\n  padding: 2px 5px;\n  border-radius: 4px;\n  background: var(--rl-ink);\n  color: #ffffff;\n  font-family: var(--rl-font-mono);\n  font-size: 10px;\n  font-weight: 600;\n  transform: translate(-50%, -50%);\n  pointer-events: none;\n  white-space: nowrap;\n}\n\n.rl-radar-ring {\n  position: fixed;\n  border: 2px solid var(--rl-ink);\n  border-radius: 8px;\n  pointer-events: none;\n  animation: rl-radar 750ms var(--rl-ease) forwards;\n}\n\n.rl-radar-ring.is-fix {\n  border-color: var(--rl-emerald);\n  background: rgba(34, 197, 94, 0.12);\n  box-shadow: 0 0 0 4px rgba(34, 197, 94, 0.2);\n}\n\n.rl-group-outline {\n  position: fixed;\n  border: 1.5px solid var(--rl-sky);\n  background: rgba(56, 189, 248, 0.1);\n  border-radius: 4px;\n  pointer-events: none;\n}\n\n.rl-group-index {\n  position: absolute;\n  top: -10px;\n  left: -10px;\n  width: 20px;\n  height: 20px;\n  border-radius: 6px;\n  background: var(--rl-sky);\n  color: #09131d;\n  font-family: var(--rl-font-mono);\n  font-size: 10.5px;\n  font-weight: 700;\n  display: grid;\n  place-items: center;\n}\n\n.rl-pins-layer {\n  position: fixed;\n  inset: 0;\n  pointer-events: none;\n  z-index: 35;\n  will-change: transform;\n}\n\n.rl-spotlight {\n  position: fixed;\n  border-radius: 8px;\n  box-shadow: 0 0 0 9999px rgba(7, 9, 13, 0.62), 0 0 0 2px var(--rl-ink);\n  pointer-events: none;\n  z-index: 25;\n  transition: all 220ms var(--rl-ease);\n}\n\n.rl-pin {\n  position: fixed;\n  pointer-events: auto;\n  transform: translate(-50%, -100%);\n  width: 28px;\n  height: 32px;\n  display: grid;\n  place-items: start center;\n  cursor: pointer;\n  animation: rl-pin-pop 280ms var(--rl-spring);\n  transition: transform 150ms var(--rl-ease), filter 150ms var(--rl-ease);\n}\n\n.rl-pin:hover {\n  transform: translate(-50%, -106%) scale(1.08);\n  z-index: 5;\n}\n\n.rl-pin-head {\n  width: 26px;\n  height: 26px;\n  border-radius: 9px 9px 9px 2px;\n  transform: rotate(-45deg);\n  background: var(--rl-ink);\n  border: 2px solid #ffffff;\n  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.45), 0 0 0 1px rgba(0, 0, 0, 0.25);\n  display: grid;\n  place-items: center;\n  transition: background 150ms var(--rl-ease), box-shadow 150ms var(--rl-ease);\n}\n\n.rl-pin-num {\n  transform: rotate(45deg);\n  font-family: var(--rl-font-mono);\n  font-size: 11px;\n  font-weight: 700;\n  color: #ffffff;\n  line-height: 1;\n}\n\n.rl-pin.is-style .rl-pin-head {\n  background: var(--rl-amber);\n}\n\n.rl-pin.is-style .rl-pin-num {\n  color: #151208;\n}\n\n.rl-pin.is-group .rl-pin-head {\n  background: var(--rl-sky);\n}\n\n.rl-pin.is-group .rl-pin-num {\n  color: #071724;\n}\n\n.rl-pin.is-resolved .rl-pin-head {\n  background: var(--rl-emerald);\n  opacity: 0.72;\n}\n\n.rl-pin.is-selected .rl-pin-head {\n  box-shadow: 0 0 0 4px rgba(225, 29, 46, 0.35), 0 8px 20px rgba(0, 0, 0, 0.55);\n}\n\n.rl-pin-preview {\n  position: fixed;\n  z-index: 55;\n  pointer-events: none;\n  max-width: 250px;\n  padding: 8px 11px;\n  border-radius: 10px;\n  background: var(--rl-bg-solid);\n  border: 1px solid var(--rl-border-strong);\n  box-shadow: var(--rl-shadow-card);\n  animation: rl-enter-up 140ms var(--rl-ease);\n}\n\n.rl-pin-preview-title {\n  font-family: var(--rl-font-mono);\n  font-size: 11px;\n  color: var(--rl-ink);\n  font-weight: 600;\n  margin-bottom: 3px;\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\n\n.rl-pin-preview-body {\n  font-size: 12px;\n  color: var(--rl-text);\n  display: -webkit-box;\n  -webkit-line-clamp: 2;\n  -webkit-box-orient: vertical;\n  overflow: hidden;\n}\n\n.rl-compass {\n  position: fixed;\n  z-index: 42;\n  pointer-events: auto;\n  padding: 5px 10px;\n  border-radius: 9px;\n  background: var(--rl-bg);\n  backdrop-filter: blur(16px);\n  border: 1px solid var(--rl-border-strong);\n  box-shadow: var(--rl-shadow-island);\n  display: flex;\n  align-items: center;\n  gap: 6px;\n  font-family: var(--rl-font-mono);\n  font-size: 11px;\n  font-weight: 600;\n  color: var(--rl-text);\n  transition: border-color 140ms var(--rl-ease), transform 140ms var(--rl-ease);\n}\n\n.rl-compass:hover {\n  border-color: var(--rl-ink);\n  transform: scale(1.04);\n}\n\n.rl-card {\n  position: fixed;\n  z-index: 65;\n  pointer-events: auto;\n  width: 356px;\n  max-width: calc(100vw - 24px);\n  max-height: calc(100vh - 118px);\n  display: flex;\n  flex-direction: column;\n  border-radius: var(--rl-radius-card);\n  background: var(--rl-bg);\n  backdrop-filter: blur(24px) saturate(165%);\n  border: 1px solid var(--rl-border);\n  box-shadow: var(--rl-shadow-card), var(--rl-specular);\n  overflow: hidden;\n  contain: layout style;\n  animation: rl-enter-up 200ms var(--rl-ease);\n}\n\n.rl-card.is-workbench {\n  width: 392px;\n  max-height: min(560px, calc(100vh - 124px));\n}\n\n.rl-pop-head {\n  flex-shrink: 0;\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 8px;\n  padding: 11px 12px 10px 14px;\n  border-bottom: 1px solid var(--rl-border);\n  background: rgba(255, 255, 255, 0.02);\n  cursor: move;\n  user-select: none;\n}\n\n.rl-pop-title-wrap {\n  min-width: 0;\n  display: flex;\n  flex-direction: column;\n  gap: 2px;\n}\n\n.rl-pop-title {\n  font-family: var(--rl-font-display);\n  font-size: 14px;\n  font-weight: 600;\n  color: var(--rl-text);\n  letter-spacing: -0.01em;\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\n\n.rl-pop-sub {\n  font-family: var(--rl-font-mono);\n  font-size: 11px;\n  color: var(--rl-text-dim);\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\n\n.rl-pop-actions {\n  display: flex;\n  align-items: center;\n  gap: 4px;\n  flex-shrink: 0;\n}\n\n.rl-icon-btn {\n  width: 28px;\n  height: 28px;\n  border-radius: 7px;\n  display: grid;\n  place-items: center;\n  color: var(--rl-text-dim);\n  transition: background 130ms var(--rl-ease), color 130ms var(--rl-ease);\n}\n\n.rl-icon-btn:hover {\n  background: var(--rl-surface-hover);\n  color: var(--rl-text);\n}\n\n.rl-icon-btn.is-active {\n  background: var(--rl-ink-soft);\n  color: var(--rl-ink);\n}\n\n.rl-icon-btn.is-danger:hover {\n  background: rgba(244, 63, 94, 0.16);\n  color: var(--rl-danger);\n}\n\n.rl-icon-btn:disabled {\n  opacity: 0.35;\n  cursor: not-allowed;\n}\n\n.rl-pop-body {\n  min-height: 0;\n  flex: 1;\n  overflow-y: auto;\n  padding: 12px 14px;\n  display: flex;\n  flex-direction: column;\n  gap: 11px;\n}\n\n.rl-pop-body::-webkit-scrollbar,\n.rl-drawer-body::-webkit-scrollbar {\n  width: 6px;\n}\n\n.rl-pop-body::-webkit-scrollbar-thumb,\n.rl-drawer-body::-webkit-scrollbar-thumb {\n  background: var(--rl-border-strong);\n  border-radius: 6px;\n}\n\n.rl-pop-foot {\n  flex-shrink: 0;\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 8px;\n  padding: 10px 14px;\n  border-top: 1px solid var(--rl-border);\n  background: rgba(0, 0, 0, 0.14);\n}\n\n#rl-root[data-theme=\"light\"] .rl-pop-foot {\n  background: rgba(21, 23, 28, 0.03);\n}\n\n.rl-btn {\n  height: 32px;\n  padding: 0 12px;\n  border-radius: 8px;\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  gap: 6px;\n  font-size: 12.5px;\n  font-weight: 600;\n  background: var(--rl-surface);\n  border: 1px solid var(--rl-border);\n  color: var(--rl-text);\n  transition: background 140ms var(--rl-ease), border-color 140ms var(--rl-ease), transform 100ms var(--rl-ease);\n}\n\n.rl-btn:hover {\n  background: var(--rl-surface-hover);\n  border-color: var(--rl-border-strong);\n}\n\n.rl-btn:active {\n  transform: scale(0.98);\n}\n\n.rl-btn.is-primary {\n  background: var(--rl-ink);\n  border-color: transparent;\n  color: var(--rl-ink-fg);\n  box-shadow: 0 4px 14px rgba(225, 29, 46, 0.32);\n}\n\n.rl-btn.is-primary:hover {\n  background: var(--rl-ink-hover);\n}\n\n.rl-btn.is-sm {\n  height: 26px;\n  padding: 0 9px;\n  font-size: 11.5px;\n  border-radius: 7px;\n}\n\n.rl-btn.is-ghost {\n  background: transparent;\n  border-color: transparent;\n  color: var(--rl-text-dim);\n}\n\n.rl-btn.is-ghost:hover {\n  background: var(--rl-surface);\n  color: var(--rl-text);\n}\n\n.rl-scope-row {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 8px;\n  flex-shrink: 0;\n}\n\n.rl-seg-sm {\n  display: inline-flex;\n  align-items: center;\n  gap: 2px;\n  padding: 2px;\n  border-radius: 8px;\n  background: var(--rl-recessed);\n  border: 1px solid var(--rl-border);\n}\n\n.rl-seg-btn {\n  height: 24px;\n  padding: 0 8px;\n  border-radius: 6px;\n  font-size: 11px;\n  font-weight: 600;\n  color: var(--rl-text-dim);\n  transition: background 130ms var(--rl-ease), color 130ms var(--rl-ease);\n}\n\n.rl-seg-btn:hover {\n  color: var(--rl-text);\n}\n\n.rl-seg-btn.is-active {\n  background: var(--rl-surface-hover);\n  color: var(--rl-text);\n  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.25);\n}\n\n.rl-templates {\n  display: flex;\n  flex-wrap: wrap;\n  gap: 5px;\n  flex-shrink: 0;\n}\n\n.rl-tmpl-btn {\n  padding: 4px 8px;\n  border-radius: 7px;\n  background: var(--rl-surface);\n  border: 1px solid var(--rl-border);\n  font-size: 11.5px;\n  color: var(--rl-text-dim);\n  transition: border-color 130ms var(--rl-ease), color 130ms var(--rl-ease), background 130ms var(--rl-ease);\n}\n\n.rl-tmpl-btn:hover {\n  border-color: var(--rl-ink);\n  color: var(--rl-text);\n  background: var(--rl-ink-soft);\n}\n\n.rl-textarea-shell {\n  position: relative;\n  border-radius: 10px;\n  background: var(--rl-recessed);\n  border: 1px solid var(--rl-border);\n  overflow: hidden;\n  transition: border-color 140ms var(--rl-ease);\n}\n\n.rl-textarea-shell:focus-within {\n  border-color: var(--rl-ink);\n}\n\n.rl-textarea {\n  width: 100%;\n  min-height: 78px;\n  max-height: 180px;\n  padding: 10px 11px 12px;\n  border: 0;\n  background: transparent;\n  color: var(--rl-text);\n  font-size: 13px;\n  line-height: 1.5;\n  resize: vertical;\n  outline: none;\n}\n\n.rl-textarea::placeholder {\n  color: var(--rl-text-muted);\n}\n\n.rl-char-track {\n  height: 2.5px;\n  width: 100%;\n  background: rgba(255, 255, 255, 0.06);\n}\n\n.rl-char-bar {\n  height: 100%;\n  width: 0%;\n  background: var(--rl-ink);\n  transition: width 120ms var(--rl-ease), background 160ms var(--rl-ease);\n}\n\n.rl-char-bar.is-warn {\n  background: var(--rl-amber);\n}\n\n.rl-char-bar.is-over {\n  background: var(--rl-danger);\n}\n\n.rl-attach-preview {\n  position: relative;\n  border-radius: 9px;\n  overflow: hidden;\n  border: 1px solid var(--rl-border);\n  background: var(--rl-recessed);\n}\n\n.rl-attach-preview img {\n  display: block;\n  width: 100%;\n  max-height: 132px;\n  object-fit: cover;\n}\n\n.rl-attach-remove {\n  position: absolute;\n  top: 6px;\n  right: 6px;\n  width: 24px;\n  height: 24px;\n  border-radius: 6px;\n  background: rgba(12, 14, 18, 0.85);\n  color: #ffffff;\n  display: grid;\n  place-items: center;\n}\n\n.rl-breadcrumbs {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 3px;\n  padding: 6px 8px;\n  border-radius: 8px;\n  background: var(--rl-recessed);\n  border: 1px solid var(--rl-border);\n  flex-shrink: 0;\n}\n\n.rl-crumb {\n  font-family: var(--rl-font-mono);\n  font-size: 11px;\n  color: var(--rl-text-dim);\n  padding: 2px 5px;\n  border-radius: 5px;\n}\n\n.rl-crumb:hover {\n  background: var(--rl-surface-hover);\n  color: var(--rl-text);\n}\n\n.rl-crumb.is-leaf {\n  color: var(--rl-ink);\n  font-weight: 600;\n}\n\n.rl-crumb-sep {\n  color: var(--rl-text-muted);\n  font-size: 10px;\n}\n\n.rl-source-strip {\n  display: flex;\n  flex-direction: column;\n  gap: 3px;\n  padding: 6px 9px;\n  border-radius: 8px;\n  background: var(--rl-recessed);\n  border: 1px solid var(--rl-border);\n  font-family: var(--rl-font-mono);\n  font-size: 11px;\n  min-width: 0;\n  flex-shrink: 0;\n}\n\n.rl-source-card {\n  display: flex;\n  flex-direction: column;\n  gap: 4px;\n  padding: 8px 10px;\n  border-radius: 9px;\n  background: var(--rl-recessed);\n  border: 1px solid var(--rl-border);\n  flex-shrink: 0;\n}\n\n.rl-source-head {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 6px;\n  min-width: 0;\n}\n\n.rl-source-ident {\n  display: flex;\n  align-items: center;\n  gap: 6px;\n  min-width: 0;\n  overflow: hidden;\n}\n\n.rl-source-fw {\n  flex-shrink: 0;\n  padding: 1px 6px;\n  border-radius: 5px;\n  font-family: var(--rl-font-mono);\n  font-size: 9.5px;\n  font-weight: 700;\n  letter-spacing: 0.04em;\n  text-transform: uppercase;\n  background: var(--rl-surface-hover);\n  color: var(--rl-text);\n  border: 1px solid var(--rl-border);\n}\n\n.rl-source-fw.is-react {\n  color: #38bdf8;\n  border-color: rgba(56, 189, 248, 0.35);\n  background: rgba(56, 189, 248, 0.12);\n}\n\n.rl-source-fw.is-next {\n  color: var(--rl-text);\n  border-color: var(--rl-border-strong);\n  background: var(--rl-surface-hover);\n}\n\n.rl-source-fw.is-vue {\n  color: #4ade80;\n  border-color: rgba(74, 222, 128, 0.35);\n  background: rgba(34, 197, 94, 0.12);\n}\n\n.rl-source-fw.is-svelte {\n  color: #fb923c;\n  border-color: rgba(251, 146, 60, 0.35);\n  background: rgba(249, 115, 22, 0.14);\n}\n\n.rl-source-fw.is-astro {\n  color: #c084fc;\n  border-color: rgba(192, 132, 252, 0.35);\n  background: rgba(168, 85, 247, 0.14);\n}\n\n#rl-root[data-theme=\"light\"] .rl-source-fw.is-react { color: #0369a1; background: rgba(3, 105, 161, 0.1); }\n#rl-root[data-theme=\"light\"] .rl-source-fw.is-vue { color: #15803d; background: rgba(21, 128, 61, 0.1); }\n#rl-root[data-theme=\"light\"] .rl-source-fw.is-svelte { color: #c2410c; background: rgba(194, 65, 12, 0.1); }\n#rl-root[data-theme=\"light\"] .rl-source-fw.is-astro { color: #7e22ce; background: rgba(126, 34, 206, 0.1); }\n\n.rl-source-comp {\n  font-family: var(--rl-font-mono);\n  font-size: 11.5px;\n  font-weight: 600;\n  color: var(--rl-sky);\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\n\n.rl-source-loc {\n  font-family: var(--rl-font-mono);\n  font-size: 11px;\n  color: var(--rl-text);\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n  min-width: 0;\n}\n\n.rl-source-meta {\n  font-family: var(--rl-font-mono);\n  font-size: 10.5px;\n  color: var(--rl-emerald);\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\n\n.rl-source-stack {\n  font-family: var(--rl-font-mono);\n  font-size: 10px;\n  color: var(--rl-text-dim);\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\n\n.rl-list-source {\n  font-family: var(--rl-font-mono);\n  font-size: 10.5px;\n  color: var(--rl-sky);\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n  margin-top: -2px;\n}\n\n.rl-diff-table {\n  display: flex;\n  flex-direction: column;\n  gap: 5px;\n  padding: 8px 10px;\n  border-radius: 9px;\n  background: var(--rl-recessed);\n  border: 1px solid var(--rl-border);\n  flex-shrink: 0;\n}\n\n.rl-diff-row {\n  display: grid;\n  grid-template-columns: minmax(86px, auto) 1fr;\n  gap: 8px;\n  font-family: var(--rl-font-mono);\n  font-size: 11px;\n  align-items: baseline;\n}\n\n.rl-diff-prop {\n  color: var(--rl-sky);\n}\n\n.rl-diff-vals {\n  color: var(--rl-text);\n  overflow-wrap: anywhere;\n}\n\n.rl-diff-before {\n  color: var(--rl-text-muted);\n  text-decoration: line-through;\n  margin-right: 6px;\n}\n\n.rl-diff-after {\n  color: var(--rl-emerald);\n  font-weight: 600;\n}\n\n.rl-diag-card {\n  padding: 9px 10px;\n  border-radius: 9px;\n  background: var(--rl-surface);\n  border: 1px solid var(--rl-border);\n  display: flex;\n  flex-direction: column;\n  gap: 7px;\n  flex-shrink: 0;\n}\n\n.rl-diag-head {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 8px;\n  font-size: 12px;\n  font-weight: 600;\n}\n\n.rl-diag-meta {\n  font-family: var(--rl-font-mono);\n  font-size: 11px;\n  color: var(--rl-text-dim);\n}\n\n.rl-insp-toolbar {\n  flex-shrink: 0;\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 6px;\n  padding: 8px 14px;\n  border-bottom: 1px solid var(--rl-border);\n  background: var(--rl-recessed);\n}\n\n.rl-insp-tabs {\n  flex-shrink: 0;\n  display: grid;\n  grid-template-columns: repeat(3, 1fr);\n  gap: 4px;\n  padding: 6px 14px;\n  border-bottom: 1px solid var(--rl-border);\n}\n\n.rl-tab-btn {\n  height: 30px;\n  border-radius: 8px;\n  font-size: 12px;\n  font-weight: 600;\n  color: var(--rl-text-dim);\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  gap: 5px;\n  transition: background 140ms var(--rl-ease), color 140ms var(--rl-ease);\n}\n\n.rl-tab-btn:hover {\n  color: var(--rl-text);\n  background: var(--rl-surface);\n}\n\n.rl-tab-btn.is-active {\n  background: var(--rl-surface-hover);\n  color: var(--rl-text);\n  box-shadow: inset 0 0 0 1px var(--rl-border-strong);\n}\n\n.rl-search-row {\n  flex-shrink: 0;\n  padding: 8px 14px 0;\n}\n\n.rl-input,\n.rl-select {\n  width: 100%;\n  height: 30px;\n  padding: 0 9px;\n  border-radius: 7px;\n  background: var(--rl-recessed);\n  border: 1px solid var(--rl-border);\n  color: var(--rl-text);\n  font-size: 12px;\n  outline: none;\n  transition: border-color 130ms var(--rl-ease);\n}\n\n.rl-input:focus,\n.rl-select:focus {\n  border-color: var(--rl-ink);\n}\n\n.rl-section {\n  flex-shrink: 0;\n  display: flex;\n  flex-direction: column;\n  gap: 8px;\n  padding: 10px 11px;\n  border-radius: 10px;\n  background: var(--rl-surface);\n  border: 1px solid var(--rl-border);\n}\n\n.rl-section-head {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  font-size: 11px;\n  font-weight: 700;\n  text-transform: uppercase;\n  letter-spacing: 0.06em;\n  color: var(--rl-text-dim);\n}\n\n.rl-grid-2 {\n  display: grid;\n  grid-template-columns: 1fr 1fr;\n  gap: 8px;\n}\n\n.rl-grid-3 {\n  display: grid;\n  grid-template-columns: repeat(3, 1fr);\n  gap: 6px;\n}\n\n.rl-field {\n  display: flex;\n  flex-direction: column;\n  gap: 4px;\n  min-width: 0;\n}\n\n.rl-field-label {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  font-size: 11px;\n  color: var(--rl-text-dim);\n  cursor: ew-resize;\n  user-select: none;\n}\n\n.rl-field-label.is-changed {\n  color: var(--rl-ink);\n  font-weight: 600;\n}\n\n.rl-color-row {\n  display: flex;\n  align-items: center;\n  gap: 6px;\n}\n\n.rl-swatch-input {\n  width: 30px;\n  height: 30px;\n  padding: 2px;\n  border-radius: 7px;\n  border: 1px solid var(--rl-border-strong);\n  background: var(--rl-recessed);\n  cursor: pointer;\n  flex-shrink: 0;\n}\n\n.rl-token-strip {\n  display: flex;\n  flex-wrap: wrap;\n  gap: 5px;\n  margin-top: 2px;\n}\n\n.rl-token-chip {\n  width: 20px;\n  height: 20px;\n  border-radius: 5px;\n  border: 1.5px solid rgba(255, 255, 255, 0.25);\n  transition: transform 120ms var(--rl-ease), border-color 120ms var(--rl-ease);\n}\n\n.rl-token-chip:hover {\n  transform: scale(1.18);\n  border-color: var(--rl-text);\n}\n\n.rl-range-row {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n}\n\n.rl-range {\n  flex: 1;\n  accent-color: var(--rl-ink);\n}\n\n.rl-boxmodel {\n  position: relative;\n  border-radius: 10px;\n  padding: 10px 12px 12px;\n  background: rgba(245, 158, 11, 0.1);\n  border: 1px dashed rgba(245, 158, 11, 0.55);\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  gap: 6px;\n}\n\n.rl-bm-tag {\n  align-self: flex-start;\n  font-family: var(--rl-font-mono);\n  font-size: 9.5px;\n  font-weight: 700;\n  letter-spacing: 0.06em;\n  text-transform: uppercase;\n  color: var(--rl-amber);\n}\n\n.rl-bm-tag.is-scrubbable {\n  cursor: ew-resize;\n  user-select: none;\n}\n\n.rl-bm-pad-frame {\n  width: 100%;\n  border-radius: 8px;\n  padding: 8px 10px 10px;\n  background: rgba(34, 197, 94, 0.1);\n  border: 1px solid rgba(34, 197, 94, 0.5);\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  gap: 6px;\n}\n\n.rl-bm-pad-frame .rl-bm-tag {\n  color: var(--rl-emerald);\n}\n\n.rl-bm-mid {\n  width: 100%;\n  display: grid;\n  grid-template-columns: 52px 1fr 52px;\n  align-items: center;\n  gap: 6px;\n}\n\n.rl-bm-core {\n  height: 34px;\n  border-radius: 6px;\n  background: var(--rl-recessed);\n  border: 1px solid var(--rl-border-strong);\n  display: grid;\n  place-items: center;\n  font-family: var(--rl-font-mono);\n  font-size: 11px;\n  font-weight: 600;\n  color: var(--rl-sky);\n  font-variant-numeric: tabular-nums;\n}\n\n.rl-bm-input {\n  width: 52px;\n  height: 24px;\n  padding: 0 4px;\n  border-radius: 5px;\n  background: var(--rl-bg-solid);\n  border: 1px solid var(--rl-border-strong);\n  text-align: center;\n  font-family: var(--rl-font-mono);\n  font-size: 11px;\n  font-variant-numeric: tabular-nums;\n  color: var(--rl-text);\n  outline: none;\n  cursor: ew-resize;\n  user-select: none;\n  transition: border-color 120ms var(--rl-ease), background 120ms var(--rl-ease), box-shadow 120ms var(--rl-ease);\n}\n\n.rl-bm-input:hover {\n  border-color: var(--rl-ink);\n  background: var(--rl-surface-hover);\n}\n\n.rl-bm-input:focus {\n  border-color: var(--rl-ink);\n  cursor: text;\n  user-select: text;\n}\n\n.rl-bm-input.is-scrubbing {\n  border-color: var(--rl-ink);\n  background: var(--rl-ink-soft);\n  color: var(--rl-ink);\n  box-shadow: 0 0 0 2px rgba(225, 29, 46, 0.22);\n  cursor: ew-resize;\n}\n\n.rl-bm-input.is-changed {\n  border-color: var(--rl-ink);\n  color: var(--rl-ink);\n  font-weight: 600;\n}\n\n.rl-diff-badge {\n  font-family: var(--rl-font-mono);\n  font-size: 11px;\n  font-weight: 700;\n  color: var(--rl-ink);\n}\n\n.rl-drawer {\n  position: fixed;\n  top: 16px;\n  right: 16px;\n  bottom: 84px;\n  width: min(416px, calc(100vw - 24px));\n  max-width: calc(100vw - 24px);\n  z-index: 62;\n  pointer-events: auto;\n  display: flex;\n  flex-direction: column;\n  border-radius: 16px;\n  background: var(--rl-bg);\n  backdrop-filter: blur(24px) saturate(165%);\n  border: 1px solid var(--rl-border);\n  box-shadow: var(--rl-shadow-card), var(--rl-specular);\n  overflow: hidden;\n  contain: layout style;\n  animation: rl-enter-right 220ms var(--rl-ease);\n}\n\n.rl-drawer-head {\n  flex-shrink: 0;\n  min-width: 0;\n  padding: 12px 14px 10px;\n  border-bottom: 1px solid var(--rl-border);\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 8px;\n}\n\n.rl-drawer-title {\n  min-width: 0;\n  font-family: var(--rl-font-display);\n  font-size: 14.5px;\n  font-weight: 700;\n  letter-spacing: -0.015em;\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  overflow: hidden;\n}\n\n.rl-drawer-title span {\n  min-width: 0;\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n\n.rl-drawer-tabs {\n  flex-shrink: 0;\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 4px;\n  padding: 8px 12px;\n  border-bottom: 1px solid var(--rl-border);\n  background: var(--rl-recessed);\n  overflow-x: hidden;\n}\n\n.rl-filter-tab {\n  height: 26px;\n  padding: 0 8px;\n  border-radius: 7px;\n  font-size: 11px;\n  font-weight: 600;\n  color: var(--rl-text-dim);\n  white-space: nowrap;\n  display: inline-flex;\n  align-items: center;\n  gap: 4px;\n  flex-shrink: 0;\n  font-variant-numeric: tabular-nums;\n  transition: background 130ms var(--rl-ease), color 130ms var(--rl-ease);\n}\n\n.rl-tab-count {\n  font-family: var(--rl-font-mono);\n  font-size: 10.5px;\n  font-weight: 600;\n  opacity: 0.72;\n}\n\n.rl-filter-tab.is-active .rl-tab-count {\n  color: var(--rl-ink);\n  opacity: 1;\n}\n\n.rl-filter-tab:hover {\n  color: var(--rl-text);\n  background: var(--rl-surface);\n}\n\n.rl-filter-tab.is-active {\n  background: var(--rl-surface-hover);\n  color: var(--rl-text);\n  box-shadow: inset 0 0 0 1px var(--rl-border-strong);\n}\n\n.rl-drawer-body {\n  min-height: 0;\n  flex: 1;\n  overflow-x: hidden;\n  overflow-y: auto;\n  scrollbar-width: thin;\n  padding: 10px 12px;\n  display: flex;\n  flex-direction: column;\n  gap: 8px;\n}\n\n.rl-list-item {\n  flex-shrink: 0;\n  min-width: 0;\n  padding: 10px 11px;\n  border-radius: 10px;\n  background: var(--rl-surface);\n  border: 1px solid var(--rl-border);\n  display: flex;\n  flex-direction: column;\n  gap: 6px;\n  overflow: hidden;\n  transition: border-color 140ms var(--rl-ease), background 140ms var(--rl-ease);\n}\n\n.rl-list-item:hover {\n  border-color: var(--rl-border-strong);\n  background: var(--rl-surface-hover);\n}\n\n.rl-list-item.is-selected {\n  border-color: var(--rl-ink);\n}\n\n.rl-list-top {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  flex-wrap: wrap;\n  gap: 4px 8px;\n  min-width: 0;\n}\n\n.rl-list-label {\n  display: flex;\n  align-items: center;\n  gap: 7px;\n  min-width: 0;\n  font-family: var(--rl-font-mono);\n  font-size: 11.5px;\n  font-weight: 600;\n  color: var(--rl-text);\n}\n\n.rl-list-selector {\n  font-size: 11px;\n  color: var(--rl-sky);\n  min-width: 0;\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n\n.rl-audit-detail {\n  display: flex;\n  align-items: center;\n  flex-wrap: wrap;\n  gap: 6px;\n}\n\n.rl-swatch-pair {\n  display: inline-flex;\n  align-items: center;\n  gap: 4px;\n  flex-shrink: 0;\n}\n\n.rl-swatch-dot {\n  width: 11px;\n  height: 11px;\n  border-radius: 3px;\n  border: 1px solid var(--rl-border-strong);\n  display: inline-block;\n}\n\n.rl-swatch-arrow {\n  font-size: 10px;\n  color: var(--rl-text-muted);\n}\n\n.rl-list-idx {\n  width: 20px;\n  height: 20px;\n  border-radius: 6px;\n  background: var(--rl-ink);\n  color: #ffffff;\n  font-size: 10.5px;\n  display: grid;\n  place-items: center;\n  flex-shrink: 0;\n}\n\n.rl-list-idx.is-style {\n  background: var(--rl-amber);\n  color: #141007;\n}\n\n.rl-list-idx.is-resolved {\n  background: var(--rl-emerald);\n}\n\n.rl-list-text {\n  font-size: 12.5px;\n  color: var(--rl-text-dim);\n  line-height: 1.45;\n  overflow-wrap: anywhere;\n  min-width: 0;\n}\n\n.rl-list-foot {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  flex-wrap: wrap;\n  gap: 6px 8px;\n  font-size: 11px;\n  color: var(--rl-text-muted);\n}\n\n.rl-progress-bar {\n  height: 3px;\n  width: 100%;\n  background: var(--rl-recessed);\n  overflow: hidden;\n  flex-shrink: 0;\n}\n\n.rl-progress-fill {\n  height: 100%;\n  background: var(--rl-ink);\n  transition: width 140ms linear;\n}\n\n.rl-empty-state {\n  padding: 36px 16px;\n  text-align: center;\n  color: var(--rl-text-dim);\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  gap: 8px;\n}\n\n.rl-draw-canvas {\n  position: fixed;\n  inset: 0;\n  z-index: 50;\n  pointer-events: auto;\n  cursor: crosshair;\n  outline: none;\n}\n\n.rl-draw-canvas.is-passive {\n  z-index: 30;\n  pointer-events: none;\n  cursor: default;\n}\n\n.rl-draw-wrap {\n  position: fixed;\n  z-index: 68;\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  pointer-events: none;\n}\n\n.rl-draw-inner {\n  display: flex;\n  flex-direction: inherit;\n  align-items: inherit;\n  pointer-events: none;\n  contain: layout style;\n  will-change: transform;\n}\n\n.rl-draw-wrap[data-dock=\"top-center\"]    { top: 16px; left: 50%; transform: translateX(-50%); }\n.rl-draw-wrap[data-dock=\"top-left\"]      { top: 16px; left: 16px; align-items: flex-start; }\n.rl-draw-wrap[data-dock=\"top-right\"]     { top: 16px; right: 16px; align-items: flex-end; }\n.rl-draw-wrap[data-dock=\"bottom-center\"] { bottom: 16px; left: 50%; transform: translateX(-50%); }\n.rl-draw-wrap[data-dock=\"bottom-left\"]   { bottom: 16px; left: 16px; align-items: flex-start; }\n.rl-draw-wrap[data-dock=\"bottom-right\"]  { bottom: 16px; right: 16px; align-items: flex-end; }\n\n.rl-draw-wrap[data-same-slot=\"true\"][data-dock^=\"top-\"]    { top: 108px; }\n.rl-draw-wrap[data-same-slot=\"true\"][data-dock^=\"bottom-\"] { bottom: 108px; }\n\n.rl-draw-wrap.is-dragging-dock {\n  z-index: 75;\n}\n\n.rl-draw-bar {\n  pointer-events: auto;\n  display: flex;\n  align-items: center;\n  gap: 6px;\n  padding: 6px 9px;\n  border-radius: 14px;\n  background: var(--rl-bg);\n  backdrop-filter: blur(22px) saturate(165%);\n  border: 1px solid var(--rl-border);\n  box-shadow: var(--rl-shadow-island), var(--rl-specular);\n  max-width: calc(100vw - 24px);\n  overflow-x: auto;\n  user-select: none;\n  animation: rl-enter-up 180ms var(--rl-ease);\n  transition: box-shadow 200ms var(--rl-ease), border-color 200ms var(--rl-ease), opacity 180ms var(--rl-ease);\n}\n\n.rl-draw-wrap.is-dragging-dock .rl-draw-bar {\n  cursor: grabbing;\n  background: var(--rl-bg-solid);\n  backdrop-filter: none;\n  -webkit-backdrop-filter: none;\n  border-color: color-mix(in srgb, var(--rl-ink) 55%, var(--rl-border-strong));\n  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.18);\n  animation: none;\n  transition: none;\n}\n\n#rl-root[data-theme=\"light\"] .rl-draw-wrap.is-dragging-dock .rl-draw-bar {\n  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.18);\n}\n\n.rl-draw-wrap.is-dragging-dock .rl-grip {\n  cursor: grabbing;\n  color: var(--rl-ink);\n  background: var(--rl-ink-soft);\n  transition: none;\n}\n\n.rl-draw-bar.is-landed {\n  animation: rl-dock-land 300ms var(--rl-ease);\n}\n\n.rl-swatch-btn {\n  width: 22px;\n  height: 22px;\n  border-radius: 6px;\n  border: 2px solid transparent;\n  display: grid;\n  place-items: center;\n  transition: transform 120ms var(--rl-ease), border-color 120ms var(--rl-ease);\n}\n\n.rl-swatch-btn:hover {\n  transform: scale(1.12);\n}\n\n.rl-swatch-btn.is-active {\n  border-color: #ffffff;\n  box-shadow: 0 0 0 1.5px var(--rl-ink);\n}\n\n.rl-width-btn {\n  width: 26px;\n  height: 26px;\n  border-radius: 7px;\n  display: grid;\n  place-items: center;\n  color: var(--rl-text-dim);\n}\n\n.rl-width-btn:hover {\n  background: var(--rl-surface-hover);\n}\n\n.rl-width-btn.is-active {\n  background: var(--rl-surface-hover);\n  box-shadow: inset 0 0 0 1px var(--rl-border-strong);\n}\n\n.rl-width-dot {\n  border-radius: 50%;\n  background: var(--rl-text);\n}\n\n.rl-tool-grouped {\n  padding: 0 7px 0 8px;\n  gap: 4px;\n}\n\n.rl-dchev {\n  display: inline-flex;\n  align-items: center;\n  opacity: 0.7;\n}\n\n.rl-dchev svg {\n  width: 11px !important;\n  height: 11px !important;\n}\n\n.rl-dcolor-dot {\n  width: 14px;\n  height: 14px;\n  border-radius: 4px;\n  border: 1.5px solid rgba(255, 255, 255, 0.28);\n  flex-shrink: 0;\n  display: inline-block;\n}\n\n.rl-dwidth-line {\n  width: 18px;\n  border-radius: 99px;\n  background: var(--rl-text);\n  flex-shrink: 0;\n  display: inline-block;\n}\n\n.rl-dmenu {\n  position: fixed;\n  z-index: 76;\n  pointer-events: auto;\n  min-width: 158px;\n  padding: 5px;\n  border-radius: 12px;\n  background: var(--rl-bg);\n  backdrop-filter: blur(22px) saturate(160%);\n  border: 1px solid var(--rl-border-strong);\n  box-shadow: var(--rl-shadow-card), var(--rl-specular);\n  display: flex;\n  flex-direction: column;\n  gap: 2px;\n  animation: rl-enter-up 140ms var(--rl-ease);\n}\n\n.rl-dmenu-item {\n  width: 100%;\n  height: 32px;\n  padding: 0 10px;\n  border-radius: 8px;\n  display: flex;\n  align-items: center;\n  gap: 9px;\n  font-size: 12.5px;\n  font-weight: 500;\n  color: var(--rl-text-dim);\n  text-align: left;\n  transition: background 120ms var(--rl-ease), color 120ms var(--rl-ease);\n}\n\n.rl-dmenu-item:hover {\n  background: var(--rl-surface-hover);\n  color: var(--rl-text);\n}\n\n.rl-dmenu-item.is-active {\n  background: var(--rl-ink-soft);\n  color: var(--rl-ink);\n  font-weight: 600;\n}\n\n.rl-tour-backdrop {\n  position: fixed;\n  inset: 0;\n  z-index: 80;\n  pointer-events: auto;\n  background: rgba(7, 9, 13, 0.64);\n  backdrop-filter: blur(8px);\n  display: grid;\n  place-items: center;\n  padding: 20px;\n}\n\n.rl-tour-card {\n  width: min(660px, calc(100vw - 24px));\n  max-width: 100%;\n  max-height: calc(100vh - 32px);\n  overflow-y: auto;\n  border-radius: 18px;\n  background: var(--rl-bg-solid);\n  border: 1px solid var(--rl-border-strong);\n  box-shadow: var(--rl-shadow-card), var(--rl-specular);\n  padding: 18px 20px 18px;\n  display: flex;\n  flex-direction: column;\n  gap: 13px;\n}\n\n.rl-tour-card.is-entering {\n  animation: rl-enter-up 220ms var(--rl-ease);\n}\n\n.rl-tour-topbar {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 12px;\n}\n\n.rl-tour-brand-row {\n  display: inline-flex;\n  align-items: center;\n  gap: 8px;\n  min-width: 0;\n}\n\n.rl-tour-emblem {\n  width: 22px;\n  height: 22px;\n  border-radius: 6px;\n  background: var(--rl-ink);\n  color: var(--rl-ink-fg);\n  display: grid;\n  place-items: center;\n  flex: none;\n}\n\n.rl-tour-top-right {\n  display: inline-flex;\n  align-items: center;\n  gap: 10px;\n}\n\n.rl-tour-timecode {\n  font-family: var(--rl-font-mono);\n  font-size: 11px;\n  font-variant-numeric: tabular-nums;\n  color: var(--rl-text-muted);\n  white-space: nowrap;\n}\n\n.rl-tour-kicker {\n  font-family: var(--rl-font-mono);\n  font-size: 11px;\n  font-weight: 600;\n  color: var(--rl-ink);\n  letter-spacing: 0.06em;\n  text-transform: uppercase;\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\n\n.rl-tour-stage-shell {\n  border-radius: 13px;\n  border: 1px solid var(--rl-border-strong);\n  background: #0c0e13;\n  overflow: hidden;\n  display: flex;\n  flex-direction: column;\n  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.06);\n}\n\n.rl-hf-scene {\n  position: relative;\n  height: 244px;\n  width: 100%;\n  overflow: hidden;\n  background-color: #0d1016;\n  background-image:\n    radial-gradient(480px 220px at 85% 0%, rgba(225, 29, 46, 0.14), transparent 65%),\n    radial-gradient(rgba(255, 255, 255, 0.08) 1px, transparent 0);\n  background-size: auto, 18px 18px;\n  color: #f3f5f8;\n  user-select: none;\n}\n\n.rl-hf-mock-card {\n  position: absolute;\n  left: 22px;\n  top: 22px;\n  width: 288px;\n  background: #f6f4ef;\n  color: #14161b;\n  border-radius: 12px;\n  padding: 14px 16px;\n  border: 1px solid rgba(20, 22, 27, 0.14);\n  box-shadow: 0 18px 40px -16px rgba(0, 0, 0, 0.65);\n}\n\n.rl-hf-mock-head {\n  display: flex;\n  justify-content: space-between;\n  align-items: flex-start;\n  gap: 8px;\n}\n\n.rl-hf-mock-title {\n  font-family: var(--rl-font-display);\n  font-size: 14px;\n  font-weight: 700;\n  letter-spacing: -0.02em;\n}\n\n.rl-hf-mock-sub {\n  font-size: 11px;\n  color: #5a606d;\n  margin-top: 2px;\n}\n\n.rl-hf-mock-price {\n  font-family: var(--rl-font-mono);\n  font-size: 12px;\n  font-weight: 700;\n  color: #14161b;\n}\n\n.rl-hf-mock-lines {\n  margin-top: 12px;\n  display: flex;\n  flex-direction: column;\n  gap: 6px;\n}\n\n.rl-hf-skel {\n  height: 7px;\n  border-radius: 4px;\n  background: #e2dfd7;\n}\n\n.rl-hf-mock-cta-wrap {\n  position: relative;\n  margin-top: 16px;\n  display: inline-block;\n}\n\n.rl-hf-mock-btn {\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  padding: 8px 15px;\n  border-radius: 8px;\n  background: #c81424;\n  color: #ffffff;\n  font-size: 12px;\n  font-weight: 600;\n}\n\n.rl-hf-reticle {\n  position: absolute;\n  inset: -4px;\n  border: 1.5px solid #f02e3f;\n  border-radius: 11px;\n  background: rgba(225, 29, 46, 0.08);\n  opacity: 0;\n  pointer-events: none;\n}\n\n.rl-hf-reticle-tag {\n  position: absolute;\n  left: 0;\n  top: -21px;\n  padding: 2px 6px;\n  border-radius: 5px;\n  background: #e11d2e;\n  color: #ffffff;\n  font-family: var(--rl-font-mono);\n  font-size: 9.5px;\n  font-weight: 600;\n  white-space: nowrap;\n}\n\n.rl-hf-pin-dot {\n  position: absolute;\n  right: -11px;\n  top: -11px;\n  width: 24px;\n  height: 24px;\n  border-radius: 999px;\n  background: #e11d2e;\n  color: #ffffff;\n  border: 2px solid #ffffff;\n  box-shadow: 0 6px 14px rgba(225, 29, 46, 0.5);\n  display: grid;\n  place-items: center;\n  font-family: var(--rl-font-mono);\n  font-size: 11px;\n  font-weight: 700;\n  opacity: 0;\n}\n\n.rl-hf-popover {\n  position: absolute;\n  right: 20px;\n  top: 40px;\n  width: 264px;\n  background: #171a22;\n  border: 1px solid rgba(255, 255, 255, 0.14);\n  border-radius: 12px;\n  padding: 12px;\n  box-shadow: 0 20px 44px rgba(0, 0, 0, 0.55);\n  display: flex;\n  flex-direction: column;\n  gap: 8px;\n  opacity: 0;\n}\n\n.rl-hf-pop-top {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 6px;\n}\n\n.rl-hf-pop-kicker {\n  font-family: var(--rl-font-mono);\n  font-size: 10px;\n  color: #ff5c6c;\n  font-weight: 600;\n}\n\n.rl-hf-sent-badge {\n  font-family: var(--rl-font-mono);\n  font-size: 9.5px;\n  font-weight: 600;\n  padding: 2px 6px;\n  border-radius: 5px;\n  background: rgba(34, 197, 94, 0.16);\n  color: #4ade80;\n  border: 1px solid rgba(34, 197, 94, 0.35);\n  opacity: 0;\n}\n\n.rl-hf-pop-input {\n  min-height: 44px;\n  border-radius: 8px;\n  background: #101218;\n  border: 1px solid rgba(255, 255, 255, 0.1);\n  padding: 8px 9px;\n  font-size: 12px;\n  color: #f3f5f8;\n  line-height: 1.4;\n}\n\n.rl-hf-caret {\n  display: inline-block;\n  width: 1.5px;\n  height: 12px;\n  background: #f02e3f;\n  vertical-align: -2px;\n  margin-left: 2px;\n}\n\n.rl-hf-pop-meta {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  font-family: var(--rl-font-mono);\n  font-size: 10px;\n  color: #9ba3b4;\n}\n\n.rl-hf-pop-send {\n  padding: 3px 8px;\n  border-radius: 6px;\n  background: #e11d2e;\n  color: #ffffff;\n  font-weight: 600;\n}\n\n.rl-hf-cursor {\n  position: absolute;\n  left: 0;\n  top: 0;\n  color: #ffffff;\n  filter: drop-shadow(0 3px 6px rgba(0, 0, 0, 0.65));\n  pointer-events: none;\n  z-index: 5;\n}\n\n.rl-hf-scene-style,\n.rl-hf-scene-audit,\n.rl-hf-scene-handoff {\n  display: grid;\n  grid-template-columns: minmax(0, 1fr) minmax(0, 1.05fr);\n  gap: 14px;\n  padding: 16px 18px;\n  align-items: stretch;\n}\n\n.rl-hf-style-left,\n.rl-hf-style-right,\n.rl-hf-audit-pane,\n.rl-hf-draw-pane,\n.rl-hf-dock-stage,\n.rl-hf-json-pane {\n  background: #141720;\n  border: 1px solid rgba(255, 255, 255, 0.1);\n  border-radius: 11px;\n  padding: 12px;\n  display: flex;\n  flex-direction: column;\n  justify-content: space-between;\n  gap: 8px;\n  min-width: 0;\n}\n\n.rl-hf-mini-label,\n.rl-hf-wb-head {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 6px;\n  font-family: var(--rl-font-mono);\n  font-size: 10px;\n  font-weight: 600;\n  color: #9ba3b4;\n  letter-spacing: 0.05em;\n}\n\n.rl-hf-live-box {\n  flex: 1;\n  border-radius: 8px;\n  background: #f6f4ef;\n  display: grid;\n  place-items: center;\n  padding: 10px;\n}\n\n.rl-hf-live-btn {\n  background: #c81424;\n  color: #ffffff;\n  font-size: 12.5px;\n  font-weight: 600;\n  white-space: nowrap;\n  box-shadow: 0 8px 18px -6px rgba(200, 20, 36, 0.5);\n}\n\n.rl-hf-diff-card {\n  border-radius: 8px;\n  background: #0d1016;\n  border: 1px solid rgba(255, 255, 255, 0.08);\n  padding: 8px 10px;\n  display: flex;\n  flex-direction: column;\n  gap: 3px;\n}\n\n.rl-hf-diff-head {\n  font-family: var(--rl-font-mono);\n  font-size: 9px;\n  color: #6f778a;\n  letter-spacing: 0.05em;\n}\n\n.rl-hf-diff-row {\n  font-family: var(--rl-font-mono);\n  font-size: 10.5px;\n  color: #7dd3fc;\n  font-variant-numeric: tabular-nums;\n}\n\n.rl-hf-scrub-pill {\n  padding: 2px 6px;\n  border-radius: 5px;\n  background: rgba(225, 29, 46, 0.16);\n  color: #ff6b7a;\n  font-size: 9.5px;\n  transition: opacity 150ms ease;\n}\n\n.rl-hf-bm-margin {\n  flex: 1;\n  border-radius: 9px;\n  border: 1px dashed rgba(245, 158, 11, 0.55);\n  background: rgba(245, 158, 11, 0.09);\n  padding: 8px 10px 10px;\n  display: flex;\n  flex-direction: column;\n  gap: 6px;\n}\n\n.rl-hf-bm-pad {\n  flex: 1;\n  border-radius: 8px;\n  border: 1px solid rgba(34, 197, 94, 0.5);\n  background: rgba(34, 197, 94, 0.11);\n  padding: 8px;\n  display: flex;\n  flex-direction: column;\n  justify-content: space-between;\n  gap: 6px;\n}\n\n.rl-hf-bm-cap {\n  font-family: var(--rl-font-mono);\n  font-size: 9px;\n  font-weight: 700;\n  letter-spacing: 0.06em;\n}\n.rl-hf-bm-cap.is-amber { color: #fbbf24; }\n.rl-hf-bm-cap.is-emerald { color: #4ade80; }\n\n.rl-hf-bm-grid {\n  display: grid;\n  grid-template-columns: 1fr auto 1fr;\n  align-items: center;\n  justify-items: center;\n  gap: 5px;\n}\n\n.rl-hf-bm-val {\n  min-width: 34px;\n  padding: 3px 6px;\n  border-radius: 5px;\n  background: #10131a;\n  border: 1px solid rgba(255, 255, 255, 0.14);\n  font-family: var(--rl-font-mono);\n  font-size: 11px;\n  font-variant-numeric: tabular-nums;\n  color: #f3f5f8;\n  text-align: center;\n}\n\n.rl-hf-bm-val.is-active {\n  border-color: #f02e3f;\n  box-shadow: 0 0 0 2px rgba(225, 29, 46, 0.35);\n  color: #ffffff;\n}\n\n.rl-hf-bm-core {\n  padding: 5px 8px;\n  border-radius: 5px;\n  background: #0d1016;\n  border: 1px solid rgba(56, 189, 248, 0.35);\n  font-family: var(--rl-font-mono);\n  font-size: 10.5px;\n  font-weight: 600;\n  font-variant-numeric: tabular-nums;\n  color: #38bdf8;\n}\n\n.rl-hf-ratio-pill {\n  padding: 2px 6px;\n  border-radius: 5px;\n  font-family: var(--rl-font-mono);\n  font-size: 9.5px;\n  font-weight: 700;\n}\n.rl-hf-ratio-pill.is-fail {\n  background: rgba(239, 68, 68, 0.16);\n  color: #f87171;\n  border: 1px solid rgba(239, 68, 68, 0.35);\n}\n.rl-hf-ratio-pill.is-pass {\n  background: rgba(34, 197, 94, 0.16);\n  color: #4ade80;\n  border: 1px solid rgba(34, 197, 94, 0.35);\n}\n\n.rl-hf-a11y-card {\n  flex: 1;\n  border-radius: 9px;\n  background: #ffffff;\n  padding: 14px;\n  display: flex;\n  flex-direction: column;\n  justify-content: space-between;\n  gap: 14px;\n}\n\n.rl-hf-a11y-sample {\n  font-family: var(--rl-font-display);\n  font-size: 16px;\n  font-weight: 700;\n  letter-spacing: -0.02em;\n}\n\n.rl-hf-a11y-row {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 8px;\n  padding-top: 10px;\n  border-top: 1px solid rgba(20, 22, 27, 0.1);\n}\n\n.rl-hf-a11y-meta {\n  font-family: var(--rl-font-mono);\n  font-size: 10px;\n  color: #6b7280;\n}\n\n.rl-hf-fix-btn {\n  padding: 4px 10px;\n  border-radius: 6px;\n  background: #e11d2e;\n  color: #ffffff;\n  font-size: 11px;\n  font-weight: 600;\n  transition: background 180ms ease;\n}\n.rl-hf-fix-btn.is-done {\n  background: #15803d;\n}\n\n.rl-hf-mini-tag {\n  padding: 2px 6px;\n  border-radius: 5px;\n  background: rgba(255, 255, 255, 0.08);\n  color: #cbd5e1;\n  font-size: 9.5px;\n}\n\n.rl-hf-draw-stage {\n  position: relative;\n  flex: 1;\n  min-height: 146px;\n  border-radius: 9px;\n  background: #0b0e14;\n  border: 1px solid rgba(255, 255, 255, 0.08);\n  overflow: hidden;\n}\n\n#rl-root .rl-hf-draw-svg {\n  position: absolute;\n  inset: 0;\n  width: 100%;\n  height: 100%;\n  display: block;\n}\n\n.rl-hf-draw-guide {\n  fill: none;\n  stroke: #94a3b8;\n  stroke-width: 1.2;\n  stroke-dasharray: 4 4;\n}\n\n.rl-hf-draw-curve {\n  fill: none;\n  stroke: #e11d2e;\n  stroke-width: 3.2;\n  stroke-linecap: round;\n}\n\n.rl-hf-draw-head {\n  fill: #e11d2e;\n}\n\n.rl-hf-handle {\n  fill: #ffffff;\n  stroke: #e11d2e;\n  stroke-width: 2;\n}\n.rl-hf-handle.is-mid {\n  fill: #fbbf24;\n  stroke: #11141c;\n}\n\n.rl-hf-canvas-text {\n  position: absolute;\n  left: 16px;\n  top: 16px;\n  font-family: var(--rl-font-display);\n  font-size: 13px;\n  font-weight: 700;\n  color: #ffffff;\n  background: rgba(225, 29, 46, 0.16);\n  border: 1px dashed rgba(225, 29, 46, 0.7);\n  border-radius: 6px;\n  padding: 3px 7px;\n  pointer-events: none;\n}\n\n.rl-hf-dock-stage {\n  position: relative;\n  overflow: hidden;\n  background:\n    radial-gradient(rgba(255, 255, 255, 0.08) 1px, transparent 0),\n    #0e1118;\n  background-size: 14px 14px;\n}\n\n.rl-hf-dock-ghost {\n  position: absolute;\n  left: 108px;\n  top: 34px;\n  width: 132px;\n  height: 30px;\n  border-radius: 10px;\n  border: 1.5px dashed rgba(240, 46, 63, 0.85);\n  background: rgba(225, 29, 46, 0.14);\n  backdrop-filter: blur(6px);\n  display: grid;\n  place-items: center;\n  opacity: 0;\n}\n\n.rl-hf-ghost-label {\n  font-family: var(--rl-font-mono);\n  font-size: 8.5px;\n  font-weight: 700;\n  letter-spacing: 0.08em;\n  color: #ff7a86;\n}\n\n.rl-hf-tether {\n  position: absolute;\n  left: 118px;\n  top: 64px;\n  width: 2px;\n  height: 76px;\n  border-left: 1.5px dashed rgba(240, 46, 63, 0.7);\n  transform: rotate(22deg);\n  transform-origin: top left;\n  opacity: 0;\n}\n\n.rl-hf-mini-dock {\n  position: absolute;\n  left: 0;\n  top: 0;\n  width: 132px;\n  height: 30px;\n  border-radius: 10px;\n  background: rgba(24, 28, 38, 0.96);\n  border: 1px solid rgba(255, 255, 255, 0.18);\n  box-shadow: 0 12px 26px rgba(0, 0, 0, 0.55);\n  padding: 0 8px;\n  display: flex;\n  align-items: center;\n  gap: 6px;\n}\n\n.rl-hf-mini-dock.is-dragging {\n  border-color: rgba(240, 46, 63, 0.85);\n  box-shadow: 0 16px 32px rgba(0, 0, 0, 0.65), 0 0 0 2px rgba(225, 29, 46, 0.25);\n}\n\n.rl-hf-dock-brand {\n  width: 14px;\n  height: 14px;\n  border-radius: 4px;\n  background: #e11d2e;\n}\n\n.rl-hf-dock-pill {\n  flex: 1;\n  height: 12px;\n  border-radius: 4px;\n  background: rgba(255, 255, 255, 0.1);\n}\n.rl-hf-dock-pill.is-on {\n  background: rgba(225, 29, 46, 0.45);\n}\n\n.rl-hf-json-body {\n  margin: 0;\n  flex: 1;\n  border-radius: 8px;\n  background: #0b0e14;\n  border: 1px solid rgba(255, 255, 255, 0.08);\n  padding: 10px 11px;\n  font-family: var(--rl-font-mono);\n  font-size: 10.5px;\n  line-height: 1.65;\n  color: #cbd5e1;\n  overflow: hidden;\n  white-space: pre-wrap;\n}\n\n.rl-tour-transport {\n  display: flex;\n  align-items: center;\n  gap: 10px;\n  padding: 8px 12px;\n  background: #12151d;\n  border-top: 1px solid rgba(255, 255, 255, 0.08);\n}\n\n.rl-tour-play-btn {\n  padding: 3px 9px;\n  border-radius: 6px;\n  border: 1px solid rgba(255, 255, 255, 0.14);\n  background: rgba(255, 255, 255, 0.06);\n  color: #f3f5f8;\n  font-family: var(--rl-font-mono);\n  font-size: 10.5px;\n  font-weight: 600;\n  cursor: pointer;\n  flex: none;\n}\n.rl-tour-play-btn:hover {\n  background: rgba(255, 255, 255, 0.14);\n}\n\n.rl-tour-scrub-track {\n  flex: 1;\n  height: 6px;\n  border-radius: 999px;\n  background: rgba(255, 255, 255, 0.12);\n  overflow: hidden;\n  cursor: pointer;\n}\n\n.rl-tour-scrub-fill {\n  height: 100%;\n  width: 0%;\n  background: linear-gradient(90deg, #e11d2e, #ff5c6c);\n  border-radius: 999px;\n}\n\n.rl-tour-tabs {\n  display: grid;\n  grid-template-columns: repeat(4, minmax(0, 1fr));\n  gap: 6px;\n}\n\n.rl-tour-tab {\n  padding: 7px 8px;\n  border-radius: 8px;\n  border: 1px solid var(--rl-border);\n  background: var(--rl-surface);\n  color: var(--rl-text-dim);\n  font-family: var(--rl-font-mono);\n  font-size: 11px;\n  font-weight: 600;\n  cursor: pointer;\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n  transition: border-color 140ms ease, background 140ms ease, color 140ms ease;\n}\n.rl-tour-tab:hover {\n  color: var(--rl-text);\n  border-color: var(--rl-border-strong);\n}\n.rl-tour-tab.is-active {\n  background: var(--rl-ink-soft);\n  border-color: var(--rl-ink);\n  color: var(--rl-ink);\n}\n\n.rl-tour-copy {\n  display: flex;\n  flex-direction: column;\n  gap: 5px;\n}\n\n.rl-tour-title {\n  font-family: var(--rl-font-display);\n  font-size: 18.5px;\n  font-weight: 700;\n  letter-spacing: -0.02em;\n  color: var(--rl-text);\n}\n\n.rl-tour-desc {\n  font-size: 13px;\n  color: var(--rl-text-dim);\n  line-height: 1.52;\n}\n\n.rl-tour-footer {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  flex-wrap: wrap;\n  gap: 8px;\n  padding-top: 6px;\n  border-top: 1px solid var(--rl-border);\n}\n\n.rl-tour-footer-left,\n.rl-tour-footer-right {\n  display: flex;\n  align-items: center;\n  gap: 6px;\n}\n\n.rl-tour-try-btn {\n  border-color: var(--rl-border-strong);\n}\n\n@media (max-width: 680px) {\n  .rl-tour-backdrop {\n    padding: 12px;\n  }\n  .rl-tour-card {\n    padding: 14px;\n    gap: 10px;\n  }\n  .rl-hf-scene {\n    height: auto;\n    min-height: 204px;\n  }\n  .rl-hf-scene-pin {\n    height: 220px;\n  }\n  .rl-hf-mock-card {\n    left: 10px;\n    top: 12px;\n    width: 196px;\n    padding: 10px;\n  }\n  .rl-hf-popover {\n    right: 10px;\n    top: 58px;\n    width: 178px;\n    padding: 8px;\n  }\n  .rl-hf-scene-style,\n  .rl-hf-scene-audit,\n  .rl-hf-scene-handoff {\n    grid-template-columns: 1fr;\n    padding: 10px;\n    gap: 8px;\n  }\n  .rl-hf-draw-stage {\n    min-height: 112px;\n  }\n  .rl-hf-style-left .rl-hf-diff-card,\n  .rl-hf-dock-stage {\n    display: none;\n  }\n  .rl-tour-tabs {\n    grid-template-columns: repeat(2, minmax(0, 1fr));\n  }\n}\n\n.rl-toast-stack {\n  position: fixed;\n  top: 18px;\n  left: 50%;\n  transform: translateX(-50%);\n  z-index: 85;\n  pointer-events: none;\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  gap: 8px;\n}\n\n.rl-toast {\n  pointer-events: auto;\n  display: flex;\n  align-items: center;\n  gap: 10px;\n  padding: 9px 13px;\n  border-radius: 10px;\n  background: var(--rl-bg-solid);\n  border: 1px solid var(--rl-border-strong);\n  box-shadow: var(--rl-shadow-island);\n  font-size: 12.5px;\n  color: var(--rl-text);\n  animation: rl-enter-up 180ms var(--rl-ease);\n}\n\n.rl-toast-action {\n  padding: 3px 8px;\n  border-radius: 6px;\n  background: var(--rl-ink);\n  color: var(--rl-ink-fg);\n  font-size: 11.5px;\n  font-weight: 600;\n}\n\n/* ==========================================================================\n   BEFORE / AFTER VISUAL DIFF COMPARATOR (SPLIT CURTAIN · ONION · PIXEL DIFF)\n   ========================================================================== */\n\n.rl-diff-layer {\n  position: fixed;\n  inset: 0;\n  pointer-events: none;\n  z-index: 60;\n}\n\n.rl-diff-stage {\n  position: fixed;\n  top: 0;\n  left: 0;\n  pointer-events: auto;\n  border-radius: 10px;\n  overflow: hidden;\n  border: 1.5px solid var(--rl-ink);\n  box-shadow: 0 0 0 3px var(--rl-ink-soft), 0 18px 46px rgba(0, 0, 0, 0.38);\n  user-select: none;\n  touch-action: none;\n  will-change: transform;\n  contain: layout style;\n}\n\n.rl-diff-stage[data-diff-mode=\"split\"] {\n  cursor: ew-resize;\n}\n\n.rl-diff-stage.is-scrubbing {\n  box-shadow: 0 0 0 4px var(--rl-ink-soft), 0 22px 52px rgba(0, 0, 0, 0.45);\n}\n\n.rl-diff-before-img,\n.rl-diff-canvas {\n  position: absolute;\n  inset: 0;\n  width: 100%;\n  height: 100%;\n  display: block;\n  object-fit: fill;\n  pointer-events: none;\n  user-select: none;\n  will-change: clip-path, opacity;\n}\n\n.rl-diff-el-box {\n  position: absolute;\n  top: 0;\n  left: 0;\n  pointer-events: none;\n  border: 1px dashed rgba(225, 29, 46, 0.52);\n  border-radius: 4px;\n}\n\n.rl-diff-divider {\n  position: absolute;\n  top: 0;\n  bottom: 0;\n  left: 0;\n  width: 2px;\n  margin-left: -1px;\n  background: var(--rl-ink);\n  box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.65), 0 0 14px rgba(225, 29, 46, 0.65);\n  pointer-events: none;\n  will-change: transform;\n}\n\n.rl-diff-handle {\n  position: absolute;\n  top: 50%;\n  left: 50%;\n  transform: translate(-50%, -50%);\n  width: 30px;\n  height: 30px;\n  border-radius: 999px;\n  background: var(--rl-ink);\n  color: var(--rl-ink-fg);\n  border: 2px solid #ffffff;\n  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.4);\n  display: grid;\n  place-items: center;\n}\n\n.rl-diff-corner {\n  position: absolute;\n  top: 5px;\n  padding: 1.5px 6px;\n  border-radius: 5px;\n  font-family: var(--rl-font-mono);\n  font-size: 9px;\n  font-weight: 700;\n  letter-spacing: 0.05em;\n  text-transform: uppercase;\n  pointer-events: none;\n  transition: opacity 110ms var(--rl-ease);\n}\n\n.rl-diff-corner.is-before {\n  left: 6px;\n  background: rgba(16, 18, 24, 0.86);\n  color: #ffffff;\n  border: 1px solid rgba(255, 255, 255, 0.16);\n}\n\n.rl-diff-corner.is-after {\n  right: 6px;\n  background: rgba(225, 29, 46, 0.9);\n  color: #ffffff;\n  border: 1px solid rgba(255, 255, 255, 0.2);\n}\n\n.rl-diff-hud {\n  position: fixed;\n  top: 0;\n  left: 0;\n  pointer-events: auto;\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  max-width: calc(100vw - 24px);\n  padding: 5px 8px 5px 11px;\n  border-radius: 12px;\n  background: var(--rl-bg-solid);\n  border: 1px solid var(--rl-border-strong);\n  box-shadow: var(--rl-shadow-island);\n  color: var(--rl-text);\n  will-change: transform;\n}\n\n.rl-diff-meta {\n  display: flex;\n  align-items: center;\n  gap: 6px;\n  min-width: 0;\n}\n\n.rl-diff-title {\n  max-width: 165px;\n  font-family: var(--rl-font-mono);\n  font-size: 11.5px;\n  font-weight: 600;\n  color: var(--rl-text);\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\n\n.rl-diff-size-delta {\n  flex-shrink: 0;\n  padding: 1px 5px;\n  border-radius: 5px;\n  font-family: var(--rl-font-mono);\n  font-size: 10px;\n  font-variant-numeric: tabular-nums;\n  background: rgba(245, 158, 11, 0.14);\n  color: var(--rl-amber);\n  border: 1px solid rgba(245, 158, 11, 0.32);\n}\n\n.rl-diff-delta {\n  flex-shrink: 0;\n  font-family: var(--rl-font-mono);\n  font-size: 10.5px;\n  font-weight: 600;\n  font-variant-numeric: tabular-nums;\n  padding: 1px 6px;\n  border-radius: 5px;\n  display: none;\n}\n\n.rl-diff-delta[data-state=\"loading\"] {\n  display: inline-block;\n  color: var(--rl-text-dim);\n  background: var(--rl-recessed);\n}\n\n.rl-diff-delta[data-state=\"match\"] {\n  display: inline-block;\n  color: var(--rl-emerald);\n  background: rgba(16, 185, 129, 0.14);\n}\n\n.rl-diff-delta[data-state=\"changed\"] {\n  display: inline-block;\n  color: var(--rl-amber);\n  background: rgba(245, 158, 11, 0.14);\n}\n\n.rl-diff-controls {\n  display: flex;\n  align-items: center;\n  gap: 6px;\n  flex-shrink: 0;\n}\n\n.rl-diff-readout {\n  min-width: 38px;\n  text-align: right;\n  font-family: var(--rl-font-mono);\n  font-size: 11.5px;\n  font-weight: 600;\n  font-variant-numeric: tabular-nums;\n  color: var(--rl-text);\n}\n\n.rl-diff-range {\n  width: 82px;\n  height: 4px;\n  accent-color: var(--rl-ink);\n  cursor: pointer;\n}\n\n.rl-diff-actions {\n  display: flex;\n  align-items: center;\n  gap: 5px;\n  padding-left: 6px;\n  border-left: 1px solid var(--rl-border);\n  flex-shrink: 0;\n}\n\n.rl-diff-accept {\n  background: rgba(16, 185, 129, 0.16);\n  border-color: rgba(16, 185, 129, 0.38);\n  color: var(--rl-emerald);\n}\n\n.rl-diff-accept:hover {\n  background: rgba(16, 185, 129, 0.25);\n  border-color: var(--rl-emerald);\n}\n\n.rl-diff-hud .rl-btn.is-active {\n  background: var(--rl-ink-soft);\n  border-color: var(--rl-ink);\n  color: var(--rl-ink);\n}\n\n.rl-baseline-card {\n  display: flex;\n  gap: 9px;\n  align-items: center;\n}\n\n.rl-baseline-thumb {\n  width: 56px;\n  height: 40px;\n  border-radius: 6px;\n  object-fit: cover;\n  border: 1px solid var(--rl-border);\n  background: var(--rl-recessed);\n  flex-shrink: 0;\n}\n\n.rl-baseline-info {\n  min-width: 0;\n  flex: 1;\n  display: flex;\n  flex-direction: column;\n  gap: 2px;\n}\n\n.rl-tool-btn.has-diff-ready {\n  border-color: rgba(245, 158, 11, 0.45);\n}\n\n.rl-tool-btn.has-diff-ready .rl-count.is-diff {\n  background: var(--rl-amber);\n  color: #111318;\n}\n\n/* --- Micro-Repro Bug Recording HUD & Timeline Card --- */\n\n@keyframes rl-rec-pulse {\n  0%, 100% {\n    opacity: 1;\n    transform: scale(1);\n    box-shadow: 0 0 0 0 rgba(225, 29, 46, 0.65);\n  }\n  50% {\n    opacity: 0.72;\n    transform: scale(0.92);\n    box-shadow: 0 0 0 5px rgba(225, 29, 46, 0);\n  }\n}\n\n.rl-card.is-wide {\n  width: 396px;\n}\n\n.rl-rec-dot {\n  width: 8px;\n  height: 8px;\n  border-radius: 50%;\n  background: #ff2b43;\n  flex-shrink: 0;\n  animation: rl-rec-pulse 1.1s ease-in-out infinite;\n}\n\n.rl-tool-btn.rl-rec-btn.is-recording {\n  background: rgba(225, 29, 46, 0.22);\n  border-color: rgba(225, 29, 46, 0.62);\n  color: #ffffff;\n  font-variant-numeric: tabular-nums;\n}\n\n#rl-root[data-theme=\"light\"] .rl-tool-btn.rl-rec-btn.is-recording {\n  background: rgba(200, 20, 36, 0.14);\n  color: var(--rl-ink);\n}\n\n.rl-ribbon.rl-repro-hud {\n  flex-direction: column;\n  align-items: stretch;\n  gap: 0;\n  padding: 0;\n  overflow: hidden;\n  max-width: min(96vw, 720px);\n  background: var(--rl-bg-solid);\n  border-color: rgba(225, 29, 46, 0.5);\n}\n\n.rl-repro-hud-row {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  padding: 7px 10px;\n  flex-wrap: nowrap;\n}\n\n.rl-repro-hud .rl-ribbon-action {\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  gap: 5px;\n  height: 24px;\n  margin-left: 0;\n  padding: 0 9px;\n  white-space: nowrap;\n  flex-shrink: 0;\n}\n\n.rl-rec-indicator {\n  display: inline-flex;\n  align-items: center;\n  gap: 5px;\n  font-family: var(--rl-font-mono);\n  font-size: 10.5px;\n  font-weight: 700;\n  letter-spacing: 0.06em;\n  color: #ff4d61;\n}\n\n#rl-root[data-theme=\"light\"] .rl-rec-indicator {\n  color: var(--rl-ink);\n}\n\n.rl-repro-timer {\n  font-size: 11.5px;\n  font-weight: 600;\n  font-variant-numeric: tabular-nums;\n  color: var(--rl-text);\n  white-space: nowrap;\n}\n\n.rl-repro-presets {\n  display: inline-flex;\n  align-items: center;\n  gap: 2px;\n  padding: 2px;\n  border-radius: 7px;\n  background: var(--rl-recessed);\n  border: 1px solid var(--rl-border);\n}\n\n.rl-repro-preset {\n  height: 20px;\n  padding: 0 6px;\n  border-radius: 5px;\n  font-family: var(--rl-font-mono);\n  font-size: 10.5px;\n  font-weight: 600;\n  color: var(--rl-text-dim);\n  transition: background 120ms var(--rl-ease), color 120ms var(--rl-ease);\n}\n\n.rl-repro-preset:hover {\n  color: var(--rl-text);\n}\n\n.rl-repro-preset.is-active {\n  background: var(--rl-ink);\n  color: #ffffff;\n}\n\n.rl-repro-live-counts {\n  display: inline-flex;\n  align-items: center;\n  gap: 5px;\n  font-size: 11px;\n  color: var(--rl-text-dim);\n  white-space: nowrap;\n}\n\n.rl-repro-live-counts .is-danger {\n  color: var(--rl-danger);\n  font-weight: 600;\n}\n\n.rl-ribbon-action.is-clip-on {\n  background: rgba(16, 185, 129, 0.16);\n  border-color: rgba(16, 185, 129, 0.42);\n  color: var(--rl-emerald);\n}\n\n.rl-repro-progress-track {\n  height: 3px;\n  width: 100%;\n  background: var(--rl-recessed);\n}\n\n.rl-repro-progress-fill {\n  height: 100%;\n  background: var(--rl-ink);\n  transition: width 80ms linear;\n}\n\n/* Repro Card inside Composer & Pin Inspector */\n.rl-repro-card {\n  display: flex;\n  flex-direction: column;\n  gap: 8px;\n  padding: 10px 11px;\n  border-radius: 10px;\n  background: var(--rl-recessed);\n  border: 1px solid var(--rl-border);\n  flex-shrink: 0;\n}\n\n.rl-repro-head {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 8px;\n}\n\n.rl-repro-title-row {\n  display: inline-flex;\n  align-items: center;\n  gap: 7px;\n  min-width: 0;\n}\n\n.rl-repro-badge {\n  display: inline-flex;\n  align-items: center;\n  gap: 5px;\n  height: 22px;\n  padding: 0 8px;\n  border-radius: 6px;\n  background: var(--rl-ink-soft);\n  border: 1px solid rgba(225, 29, 46, 0.35);\n  color: var(--rl-ink);\n  font-family: var(--rl-font-mono);\n  font-size: 11px;\n  font-weight: 700;\n  font-variant-numeric: tabular-nums;\n}\n\n.rl-repro-mode {\n  font-size: 11.5px;\n  font-weight: 600;\n  color: var(--rl-text);\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\n\n.rl-repro-head-actions {\n  display: inline-flex;\n  align-items: center;\n  gap: 2px;\n}\n\n.rl-repro-stats {\n  display: flex;\n  flex-wrap: wrap;\n  gap: 5px;\n}\n\n.rl-repro-stat {\n  padding: 2px 7px;\n  border-radius: 6px;\n  background: var(--rl-surface);\n  border: 1px solid var(--rl-border);\n  font-family: var(--rl-font-mono);\n  font-size: 10.5px;\n  color: var(--rl-text-dim);\n  font-variant-numeric: tabular-nums;\n}\n\n.rl-repro-stat.is-danger {\n  background: rgba(244, 63, 94, 0.14);\n  border-color: rgba(244, 63, 94, 0.35);\n  color: var(--rl-danger);\n  font-weight: 600;\n}\n\n.rl-repro-media {\n  display: flex;\n  flex-direction: column;\n  gap: 4px;\n}\n\n.rl-repro-video {\n  width: 100%;\n  max-height: 170px;\n  border-radius: 8px;\n  border: 1px solid var(--rl-border);\n  background: #0a0c10;\n  display: block;\n}\n\n.rl-repro-media-meta {\n  font-family: var(--rl-font-mono);\n  font-size: 10px;\n  color: var(--rl-text-muted);\n  text-align: right;\n}\n\n.rl-repro-filmstrip-wrap {\n  display: flex;\n  flex-direction: column;\n  gap: 6px;\n}\n\n.rl-repro-stage-inner {\n  position: relative;\n  border-radius: 8px;\n  overflow: hidden;\n  border: 1px solid var(--rl-border);\n  background: #0a0c10;\n}\n\n.rl-repro-stage-inner img {\n  width: 100%;\n  max-height: 124px;\n  object-fit: cover;\n  display: block;\n}\n\n.rl-repro-card.is-compact .rl-repro-stage-inner img {\n  max-height: 92px;\n}\n\n.rl-repro-stage-tag {\n  position: absolute;\n  left: 6px;\n  bottom: 6px;\n  padding: 2px 6px;\n  border-radius: 5px;\n  background: rgba(11, 13, 18, 0.82);\n  color: #f4f6fb;\n  font-family: var(--rl-font-mono);\n  font-size: 10px;\n  font-weight: 600;\n}\n\n.rl-repro-filmstrip {\n  display: flex;\n  gap: 5px;\n  overflow-x: auto;\n  padding-bottom: 2px;\n}\n\n.rl-repro-thumb {\n  position: relative;\n  flex: 0 0 64px;\n  height: 40px;\n  border-radius: 6px;\n  overflow: hidden;\n  border: 1.5px solid var(--rl-border);\n  background: #0b0d12;\n  padding: 0;\n  cursor: pointer;\n  transition: border-color 120ms var(--rl-ease), transform 120ms var(--rl-ease);\n}\n\n.rl-repro-thumb:hover {\n  border-color: var(--rl-border-strong);\n}\n\n.rl-repro-thumb.is-active {\n  border-color: var(--rl-ink);\n}\n\n.rl-repro-thumb img {\n  width: 100%;\n  height: 100%;\n  object-fit: cover;\n  display: block;\n}\n\n.rl-repro-thumb-ts {\n  position: absolute;\n  right: 2px;\n  bottom: 2px;\n  padding: 0 3px;\n  border-radius: 3px;\n  background: rgba(11, 13, 18, 0.8);\n  color: #ffffff;\n  font-family: var(--rl-font-mono);\n  font-size: 8.5px;\n  line-height: 1.3;\n}\n\n.rl-repro-anomalies {\n  display: flex;\n  flex-direction: column;\n  gap: 4px;\n  padding: 8px 9px;\n  border-radius: 8px;\n  background: rgba(244, 63, 94, 0.1);\n  border: 1px solid rgba(244, 63, 94, 0.28);\n}\n\n#rl-root[data-theme=\"light\"] .rl-repro-anomalies {\n  background: rgba(200, 20, 36, 0.06);\n  border-color: rgba(200, 20, 36, 0.22);\n}\n\n.rl-repro-anomalies-title {\n  font-family: var(--rl-font-mono);\n  font-size: 10px;\n  font-weight: 700;\n  text-transform: uppercase;\n  letter-spacing: 0.05em;\n  color: var(--rl-danger);\n}\n\n.rl-repro-anomaly-item {\n  font-size: 11.5px;\n  line-height: 1.35;\n  color: var(--rl-text);\n}\n\n.rl-repro-timeline-wrap {\n  display: flex;\n  flex-direction: column;\n  gap: 6px;\n}\n\n.rl-repro-filters {\n  display: flex;\n  gap: 4px;\n}\n\n.rl-repro-filter {\n  height: 23px;\n  padding: 0 8px;\n  border-radius: 6px;\n  background: var(--rl-surface);\n  border: 1px solid var(--rl-border);\n  font-size: 11px;\n  font-weight: 600;\n  color: var(--rl-text-dim);\n  transition: background 120ms var(--rl-ease), color 120ms var(--rl-ease), border-color 120ms var(--rl-ease);\n}\n\n.rl-repro-filter:hover {\n  color: var(--rl-text);\n}\n\n.rl-repro-filter.is-active {\n  background: var(--rl-surface-hover);\n  border-color: var(--rl-border-strong);\n  color: var(--rl-text);\n}\n\n.rl-repro-list {\n  max-height: 168px;\n  overflow-y: auto;\n  display: flex;\n  flex-direction: column;\n  gap: 3px;\n  padding-right: 2px;\n}\n\n.rl-repro-card.is-compact .rl-repro-list {\n  max-height: 128px;\n}\n\n.rl-repro-list::-webkit-scrollbar {\n  width: 5px;\n}\n\n.rl-repro-list::-webkit-scrollbar-thumb {\n  background: var(--rl-border-strong);\n  border-radius: 5px;\n}\n\n.rl-repro-empty {\n  font-size: 11.5px;\n  color: var(--rl-text-muted);\n  padding: 6px 2px;\n}\n\n.rl-repro-ev {\n  display: grid;\n  grid-template-columns: 44px auto minmax(0, 1fr);\n  align-items: baseline;\n  gap: 6px;\n  padding: 4px 6px;\n  border-radius: 6px;\n  background: var(--rl-surface);\n  border: 1px solid transparent;\n  font-size: 11px;\n  line-height: 1.35;\n}\n\n.rl-repro-ev:hover {\n  border-color: var(--rl-border-strong);\n}\n\n.rl-repro-ev.is-error,\n.rl-repro-ev.is-net-fail {\n  background: rgba(244, 63, 94, 0.1);\n  border-color: rgba(244, 63, 94, 0.25);\n}\n\n.rl-repro-ev.is-warn {\n  background: rgba(245, 158, 11, 0.1);\n  border-color: rgba(245, 158, 11, 0.24);\n}\n\n.rl-repro-ts {\n  font-family: var(--rl-font-mono);\n  font-size: 10px;\n  color: var(--rl-text-muted);\n  font-variant-numeric: tabular-nums;\n}\n\n.rl-repro-kind {\n  font-family: var(--rl-font-mono);\n  font-size: 9.5px;\n  font-weight: 700;\n  padding: 1px 4px;\n  border-radius: 4px;\n  background: var(--rl-recessed);\n  color: var(--rl-text-dim);\n  white-space: nowrap;\n}\n\n.rl-repro-kind.is-error,\n.rl-repro-kind.is-net-fail {\n  background: rgba(244, 63, 94, 0.2);\n  color: var(--rl-danger);\n}\n\n.rl-repro-kind.is-warn {\n  background: rgba(245, 158, 11, 0.2);\n  color: var(--rl-amber);\n}\n\n.rl-repro-kind.is-action {\n  background: rgba(56, 189, 248, 0.16);\n  color: var(--rl-sky);\n}\n\n.rl-repro-kind.is-dom {\n  background: rgba(168, 85, 247, 0.16);\n  color: #c084fc;\n}\n\n#rl-root[data-theme=\"light\"] .rl-repro-kind.is-dom {\n  color: #7e22ce;\n}\n\n.rl-repro-msg {\n  color: var(--rl-text);\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n\n/* Ledger & Pin Repro Indicators */\n.rl-repro-ledger-tag {\n  display: inline-flex;\n  align-items: center;\n  gap: 5px;\n  align-self: flex-start;\n  padding: 2px 7px;\n  border-radius: 6px;\n  background: var(--rl-surface);\n  border: 1px solid var(--rl-border);\n  font-family: var(--rl-font-mono);\n  font-size: 10.5px;\n  color: var(--rl-text-dim);\n  font-variant-numeric: tabular-nums;\n}\n\n.rl-repro-ledger-tag.has-issues {\n  background: rgba(244, 63, 94, 0.12);\n  border-color: rgba(244, 63, 94, 0.3);\n  color: var(--rl-danger);\n}\n\n.rl-pin.has-repro::after {\n  content: \"\";\n  position: absolute;\n  top: -1px;\n  right: -1px;\n  width: 8px;\n  height: 8px;\n  border-radius: 50%;\n  background: #ff2b43;\n  border: 1.5px solid #ffffff;\n  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.4);\n}\n\n.rl-pin-preview-repro {\n  margin-top: 4px;\n  padding-top: 4px;\n  border-top: 1px solid var(--rl-border);\n  font-family: var(--rl-font-mono);\n  font-size: 10px;\n  color: var(--rl-ink);\n  font-weight: 600;\n}\n\n/* --- Figma / Reference Overlay (Onion-Skin) Studio Panel & Indicators --- */\n\n.rl-tool-btn.has-ref-active {\n  border-color: rgba(56, 189, 248, 0.45);\n}\n\n.rl-ref-panel {\n  width: min(340px, calc(100vw - 24px));\n  z-index: 66;\n}\n\n.rl-ref-body {\n  display: flex;\n  flex-direction: column;\n  gap: 10px;\n}\n\n.rl-ref-dropzone {\n  width: 100%;\n  padding: 20px 14px;\n  border-radius: 10px;\n  border: 1.5px dashed var(--rl-border-strong);\n  background: var(--rl-recessed);\n  color: var(--rl-text);\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  text-align: center;\n  gap: 6px;\n  cursor: pointer;\n  transition: border-color 140ms var(--rl-ease), background 140ms var(--rl-ease);\n}\n\n.rl-ref-dropzone:hover {\n  border-color: var(--rl-ink);\n  background: var(--rl-surface);\n}\n\n.rl-ref-drop-icon {\n  width: 36px;\n  height: 36px;\n  border-radius: 10px;\n  background: var(--rl-ink-soft);\n  color: var(--rl-ink);\n  display: grid;\n  place-items: center;\n}\n\n.rl-ref-dropzone strong {\n  font-size: 12.5px;\n  font-weight: 600;\n  color: var(--rl-text);\n}\n\n.rl-ref-drop-hint {\n  font-size: 11px;\n  color: var(--rl-text-muted);\n  line-height: 1.4;\n}\n\n.rl-ref-samples {\n  display: flex;\n  flex-direction: column;\n  gap: 6px;\n  padding-top: 4px;\n  border-top: 1px solid var(--rl-border);\n}\n\n.rl-ref-samples-label {\n  font-size: 11px;\n  font-weight: 600;\n  color: var(--rl-text-dim);\n}\n\n.rl-ref-samples-list {\n  display: flex;\n  flex-direction: column;\n  gap: 5px;\n}\n\n.rl-ref-sample-btn {\n  justify-content: flex-start;\n  width: 100%;\n}\n\n.rl-ref-asset-bar {\n  display: flex;\n  align-items: center;\n  gap: 9px;\n  padding: 7px 8px;\n  border-radius: 9px;\n  background: var(--rl-recessed);\n  border: 1px solid var(--rl-border);\n}\n\n.rl-ref-thumb {\n  width: 44px;\n  height: 32px;\n  border-radius: 6px;\n  object-fit: cover;\n  border: 1px solid var(--rl-border);\n  background: #0a0c10;\n  flex-shrink: 0;\n}\n\n.rl-ref-asset-info {\n  min-width: 0;\n  flex: 1;\n  display: flex;\n  flex-direction: column;\n  gap: 2px;\n}\n\n.rl-ref-asset-name {\n  font-size: 12px;\n  font-weight: 600;\n  color: var(--rl-text);\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\n\n.rl-ref-size-readout {\n  font-size: 10.5px;\n  color: var(--rl-text-muted);\n  font-variant-numeric: tabular-nums;\n}\n\n.rl-ref-asset-actions {\n  display: inline-flex;\n  align-items: center;\n  gap: 2px;\n  flex-shrink: 0;\n}\n\n.rl-ref-primary-row {\n  display: grid;\n  grid-template-columns: 1fr;\n  gap: 6px;\n}\n\n.rl-ref-lock-btn,\n.rl-ref-annotate-btn {\n  width: 100%;\n  justify-content: center;\n  padding: 0 11px;\n  font-size: 12px;\n  white-space: nowrap;\n}\n\n.rl-ref-btn-icon {\n  display: inline-flex;\n  align-items: center;\n  flex-shrink: 0;\n}\n\n.rl-ref-lock-btn.is-locked {\n  background: rgba(16, 185, 129, 0.16);\n  border-color: rgba(16, 185, 129, 0.42);\n  color: var(--rl-emerald);\n}\n\n.rl-ref-ctrl {\n  display: flex;\n  flex-direction: column;\n  gap: 5px;\n}\n\n.rl-ref-ctrl-head {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 6px;\n  font-size: 11.5px;\n  font-weight: 600;\n  color: var(--rl-text-dim);\n}\n\n.rl-ref-quick-chips {\n  display: inline-flex;\n  align-items: center;\n  gap: 3px;\n}\n\n.rl-ref-mini-btn {\n  height: 20px;\n  padding: 0 5px;\n  border-radius: 5px;\n  background: var(--rl-surface);\n  border: 1px solid var(--rl-border);\n  font-family: var(--rl-font-mono);\n  font-size: 10px;\n  font-weight: 600;\n  color: var(--rl-text-dim);\n  transition: background 120ms var(--rl-ease), color 120ms var(--rl-ease), border-color 120ms var(--rl-ease);\n}\n\n.rl-ref-mini-btn:hover {\n  background: var(--rl-surface-hover);\n  border-color: var(--rl-border-strong);\n  color: var(--rl-text);\n}\n\n.rl-ref-val {\n  min-width: 34px;\n  text-align: right;\n  font-size: 11px;\n  font-weight: 600;\n  color: var(--rl-text);\n  font-variant-numeric: tabular-nums;\n}\n\n.rl-ref-range {\n  width: 100%;\n  accent-color: var(--rl-ink);\n  cursor: pointer;\n}\n\n.rl-ref-compare-row {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 6px;\n}\n\n.rl-ref-split-btn.is-active,\n.rl-ref-anchor-btn.is-active {\n  background: var(--rl-surface-hover);\n  border-color: var(--rl-ink);\n  color: var(--rl-text);\n}\n\n.rl-ref-split-row {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  padding-top: 2px;\n}\n\n.rl-ref-split-label {\n  font-size: 11px;\n  color: var(--rl-text-muted);\n  white-space: nowrap;\n}\n\n.rl-ref-pos-block {\n  display: flex;\n  flex-direction: column;\n  gap: 6px;\n  padding-top: 6px;\n  border-top: 1px solid var(--rl-border);\n}\n\n.rl-ref-xy-row {\n  display: grid;\n  grid-template-columns: 1fr 1fr auto;\n  gap: 6px;\n  align-items: center;\n}\n\n.rl-ref-xy-field {\n  display: flex;\n  align-items: center;\n  gap: 5px;\n  height: 28px;\n  padding: 0 7px;\n  border-radius: 7px;\n  background: var(--rl-recessed);\n  border: 1px solid var(--rl-border);\n  font-family: var(--rl-font-mono);\n  font-size: 11px;\n  color: var(--rl-text-muted);\n}\n\n.rl-ref-num-input {\n  width: 100%;\n  min-width: 0;\n  background: transparent;\n  border: 0;\n  outline: none;\n  color: var(--rl-text);\n  font-family: var(--rl-font-mono);\n  font-size: 11.5px;\n  font-variant-numeric: tabular-nums;\n}\n\n.rl-ref-util-row {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 6px;\n}\n\n.rl-ref-nudge-hint {\n  font-size: 10.5px;\n  color: var(--rl-text-muted);\n}\n\n.rl-ref-drop-overlay {\n  position: fixed;\n  inset: 14px;\n  z-index: 95;\n  border-radius: 16px;\n  border: 2px dashed var(--rl-ink);\n  background: rgba(15, 17, 23, 0.72);\n  backdrop-filter: blur(8px);\n  display: grid;\n  place-items: center;\n  pointer-events: none;\n}\n\n.rl-ref-drop-callout {\n  display: inline-flex;\n  align-items: center;\n  gap: 10px;\n  padding: 12px 18px;\n  border-radius: 12px;\n  background: var(--rl-bg-solid);\n  border: 1px solid var(--rl-border-strong);\n  color: var(--rl-text);\n  font-size: 13.5px;\n  font-weight: 600;\n  box-shadow: var(--rl-shadow-card);\n}\n\n.rl-ref-pin-strip {\n  display: flex;\n  flex-direction: column;\n  gap: 4px;\n  padding: 8px 10px;\n  border-radius: 8px;\n  background: rgba(56, 189, 248, 0.1);\n  border: 1px solid rgba(56, 189, 248, 0.28);\n}\n\n#rl-root[data-theme=\"light\"] .rl-ref-pin-strip {\n  background: rgba(3, 105, 161, 0.06);\n  border-color: rgba(3, 105, 161, 0.22);\n}\n\n.rl-ref-pin-strip-head {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 6px;\n}\n\n.rl-ref-pin-strip-title {\n  display: inline-flex;\n  align-items: center;\n  gap: 5px;\n  font-size: 11px;\n  font-weight: 700;\n  color: var(--rl-sky);\n}\n\n.rl-ref-pin-strip-meta {\n  font-size: 10.5px;\n  line-height: 1.4;\n  color: var(--rl-text);\n  font-variant-numeric: tabular-nums;\n  overflow-wrap: anywhere;\n}\n\n.rl-ref-ledger-tag {\n  display: inline-flex;\n  align-items: center;\n  gap: 5px;\n  align-self: flex-start;\n  max-width: 100%;\n  padding: 2px 7px;\n  border-radius: 6px;\n  background: rgba(56, 189, 248, 0.12);\n  border: 1px solid rgba(56, 189, 248, 0.28);\n  font-family: var(--rl-font-mono);\n  font-size: 10.5px;\n  color: var(--rl-sky);\n  font-variant-numeric: tabular-nums;\n}\n\n.rl-ref-ledger-tag span {\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n\n/* Complete Interactive States & WCAG 1.4.4 / 1.4.12 Simulator */\n.rl-insp-toolbar.is-stacked {\n  flex-direction: column;\n  align-items: stretch;\n  gap: 6px;\n}\n\n.rl-insp-toolbar-row {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 6px;\n}\n\n.rl-state-seg {\n  width: 100%;\n  min-width: 0;\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 2px;\n}\n\n.rl-state-seg .rl-seg-btn {\n  flex: 1 1 auto;\n  padding: 0 5px;\n  font-size: 10.5px;\n  font-family: var(--rl-font-mono);\n  white-space: nowrap;\n}\n\n.rl-state-diag {\n  display: flex;\n  align-items: center;\n  flex-wrap: wrap;\n  gap: 5px;\n  font-size: 11px;\n  color: var(--rl-text-dim);\n  padding: 2px 2px 0;\n}\n\n.rl-state-ok {\n  color: var(--rl-emerald, #22c55e);\n  font-weight: 600;\n}\n\n.rl-state-warn {\n  color: var(--rl-amber, #f59e0b);\n  font-weight: 600;\n}\n\n.rl-env-quick-bar {\n  flex: 1;\n  min-width: 0;\n  display: grid;\n  grid-template-columns: repeat(3, minmax(0, 1fr));\n  gap: 4px;\n}\n\n.rl-env-pill-btn {\n  height: 24px;\n  padding: 0 7px;\n  border-radius: 6px;\n  border: 1px solid var(--rl-border);\n  background: var(--rl-surface);\n  color: var(--rl-text-dim);\n  font-family: var(--rl-font-mono);\n  font-size: 10.5px;\n  font-weight: 600;\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n  transition: background 120ms var(--rl-ease), color 120ms var(--rl-ease), border-color 120ms var(--rl-ease);\n}\n\n.rl-env-pill-btn:hover {\n  background: var(--rl-surface-hover);\n  color: var(--rl-text);\n}\n\n.rl-env-pill-btn.is-active {\n  background: var(--rl-ink-soft);\n  border-color: var(--rl-ink);\n  color: var(--rl-ink);\n}\n\n.rl-vp-menu.is-env-studio {\n  width: min(328px, calc(100vw - 24px));\n  padding: 12px;\n  gap: 10px;\n  max-height: min(74vh, 520px);\n  overflow-y: auto;\n}\n\n.rl-env-head {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 8px;\n}\n\n.rl-env-title {\n  font-size: 12.5px;\n  font-weight: 700;\n  color: var(--rl-text);\n  letter-spacing: -0.01em;\n}\n\n.rl-env-reset-btn {\n  height: 22px;\n  padding: 0 8px;\n  border-radius: 6px;\n  border: 1px solid var(--rl-border);\n  background: var(--rl-surface);\n  color: var(--rl-text-dim);\n  font-size: 11px;\n  font-weight: 600;\n  transition: background 120ms var(--rl-ease), color 120ms var(--rl-ease);\n}\n\n.rl-env-reset-btn:hover {\n  background: var(--rl-ink-soft);\n  color: var(--rl-ink);\n  border-color: var(--rl-ink);\n}\n\n.rl-env-group {\n  display: flex;\n  flex-direction: column;\n  gap: 5px;\n}\n\n.rl-env-label-row {\n  display: flex;\n  align-items: baseline;\n  justify-content: space-between;\n  gap: 8px;\n}\n\n.rl-env-label {\n  font-size: 11px;\n  font-weight: 600;\n  color: var(--rl-text-dim);\n}\n\n.rl-env-meta {\n  font-size: 10px;\n  color: var(--rl-text-muted);\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\n\n.rl-env-seg {\n  display: grid;\n  grid-template-columns: repeat(3, minmax(0, 1fr));\n  gap: 3px;\n  padding: 3px;\n  border-radius: 9px;\n  background: var(--rl-recessed);\n  border: 1px solid var(--rl-border);\n}\n\n.rl-env-vp-grid {\n  display: grid;\n  grid-template-columns: repeat(5, minmax(0, 1fr));\n  gap: 3px;\n  padding: 3px;\n  border-radius: 9px;\n  background: var(--rl-recessed);\n  border: 1px solid var(--rl-border);\n}\n\n.rl-env-seg-btn {\n  height: 26px;\n  padding: 0 4px;\n  border-radius: 6px;\n  font-size: 11.5px;\n  font-weight: 600;\n  color: var(--rl-text-dim);\n  white-space: nowrap;\n  font-variant-numeric: tabular-nums;\n  transition: background 120ms var(--rl-ease), color 120ms var(--rl-ease);\n}\n\n.rl-env-seg-btn:hover {\n  color: var(--rl-text);\n  background: var(--rl-surface);\n}\n\n.rl-env-seg-btn.is-active {\n  background: var(--rl-ink);\n  color: #ffffff;\n}\n\n.rl-env-toggle-row {\n  width: 100%;\n  padding: 7px 9px;\n  border-radius: 8px;\n  border: 1px solid var(--rl-border);\n  background: var(--rl-recessed);\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 8px;\n  text-align: left;\n  transition: background 120ms var(--rl-ease), border-color 120ms var(--rl-ease);\n}\n\n.rl-env-toggle-row:hover {\n  background: var(--rl-surface);\n}\n\n.rl-env-toggle-row.is-active {\n  border-color: var(--rl-ink);\n  background: var(--rl-ink-soft);\n}\n\n.rl-env-toggle-copy {\n  display: flex;\n  flex-direction: column;\n  gap: 2px;\n  min-width: 0;\n}\n\n.rl-env-toggle-title {\n  font-size: 11.5px;\n  font-weight: 600;\n  color: var(--rl-text);\n}\n\n.rl-env-toggle-sub {\n  font-size: 10px;\n  color: var(--rl-text-muted);\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n\n.rl-env-switch {\n  flex-shrink: 0;\n  padding: 2px 7px;\n  border-radius: 5px;\n  font-family: var(--rl-font-mono);\n  font-size: 10.5px;\n  font-weight: 700;\n  background: var(--rl-surface);\n  color: var(--rl-text-dim);\n}\n\n.rl-env-toggle-row.is-active .rl-env-switch {\n  background: var(--rl-ink);\n  color: #ffffff;\n}\n\n.rl-env-diag {\n  display: flex;\n  flex-direction: column;\n  gap: 6px;\n  padding: 8px 9px;\n  border-radius: 8px;\n  background: var(--rl-recessed);\n  border: 1px solid var(--rl-border);\n}\n\n.rl-env-diag-head {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 8px;\n}\n\n.rl-env-diag-status {\n  font-size: 11px;\n  font-weight: 600;\n  font-variant-numeric: tabular-nums;\n}\n\n.rl-env-diag-status.is-ok {\n  color: var(--rl-emerald, #22c55e);\n}\n\n.rl-env-diag-status.is-warn {\n  color: var(--rl-amber, #f59e0b);\n}\n\n.rl-env-link-btn {\n  font-size: 11px;\n  font-weight: 600;\n  color: var(--rl-sky, #38bdf8);\n  white-space: nowrap;\n}\n\n.rl-env-link-btn:hover {\n  text-decoration: underline;\n}\n\n.rl-env-clipped-list {\n  display: flex;\n  flex-direction: column;\n  gap: 3px;\n}\n\n.rl-env-clipped-item {\n  width: 100%;\n  padding: 4px 7px;\n  border-radius: 6px;\n  background: var(--rl-surface);\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 6px;\n  font-size: 10.5px;\n  color: var(--rl-text);\n  transition: background 120ms var(--rl-ease);\n}\n\n.rl-env-clipped-item:hover {\n  background: var(--rl-surface-hover);\n}\n\n.rl-env-clipped-lbl {\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n\n.rl-env-clipped-ov {\n  flex-shrink: 0;\n  color: var(--rl-amber, #f59e0b);\n  font-weight: 600;\n  font-variant-numeric: tabular-nums;\n}\n\n.rl-sim-pin-strip {\n  display: flex;\n  flex-direction: column;\n  gap: 3px;\n  padding: 7px 9px;\n  border-radius: 8px;\n  background: rgba(245, 158, 11, 0.1);\n  border: 1px solid rgba(245, 158, 11, 0.28);\n}\n\n#rl-root[data-theme=\"light\"] .rl-sim-pin-strip {\n  background: rgba(180, 83, 9, 0.06);\n  border-color: rgba(180, 83, 9, 0.24);\n}\n\n.rl-sim-pin-strip-head {\n  display: inline-flex;\n  align-items: center;\n  gap: 5px;\n  font-size: 11px;\n  font-weight: 700;\n  color: var(--rl-amber, #f59e0b);\n}\n\n.rl-sim-pin-strip-meta {\n  font-size: 10.5px;\n  line-height: 1.4;\n  color: var(--rl-text);\n  font-variant-numeric: tabular-nums;\n  overflow-wrap: anywhere;\n}\n\n.rl-sim-ledger-tag {\n  display: inline-flex;\n  align-items: center;\n  gap: 5px;\n  align-self: flex-start;\n  max-width: 100%;\n  padding: 2px 7px;\n  border-radius: 6px;\n  background: rgba(245, 158, 11, 0.12);\n  border: 1px solid rgba(245, 158, 11, 0.28);\n  font-family: var(--rl-font-mono);\n  font-size: 10.5px;\n  color: var(--rl-amber, #f59e0b);\n  font-variant-numeric: tabular-nums;\n}\n\n.rl-sim-ledger-tag span {\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n\n/* Responsive Multi-Tier Dock Densities & Mobile Overflow Tray */\n.rl-dock-wrap[data-tier=\"compact-desktop\"] .rl-dock {\n  gap: 4px;\n  padding: 5px 7px;\n}\n\n.rl-dock-wrap[data-tier=\"compact-desktop\"] .rl-tool-btn {\n  padding: 0 8px;\n  gap: 5px;\n  font-size: 12px;\n}\n\n.rl-dock-wrap[data-tier=\"compact-desktop\"] .rl-tool-btn.is-icon {\n  width: 31px;\n  padding: 0;\n}\n\n.rl-dock-wrap[data-tier=\"tablet\"] .rl-dock {\n  gap: 4px;\n  padding: 5px 7px;\n}\n\n.rl-dock-wrap[data-tier=\"tablet\"] .rl-seg-track {\n  gap: 2px;\n  padding: 2px;\n}\n\n.rl-dock-wrap[data-tier=\"tablet\"] .rl-tool-btn {\n  height: 34px;\n  padding: 0 7px;\n  gap: 4px;\n  font-size: 12px;\n}\n\n.rl-dock-wrap[data-tier=\"tablet\"] .rl-tool-btn.is-icon {\n  width: 34px;\n  padding: 0;\n}\n\n.rl-dock-wrap[data-tier=\"tablet\"] .rl-divider {\n  margin: 0 1px;\n  height: 18px;\n}\n\n.rl-dock-wrap[data-tier=\"mobile\"] .rl-dock {\n  gap: 4px;\n  padding: 5px 6px;\n}\n\n.rl-dock-wrap[data-tier=\"mobile\"] .rl-seg-track {\n  gap: 2px;\n  padding: 2px;\n}\n\n.rl-dock-wrap[data-tier=\"mobile\"] .rl-tool-btn {\n  height: 34px;\n  padding: 0 7px;\n  gap: 4px;\n  font-size: 11.5px;\n  flex-shrink: 0;\n}\n\n.rl-dock-wrap[data-tier=\"mobile\"] .rl-tool-btn.is-icon {\n  width: 34px;\n  padding: 0;\n}\n\n.rl-dock-wrap[data-tier=\"mobile\"] .rl-tool-btn.has-count {\n  padding: 0 7px;\n}\n\n.rl-dock-wrap[data-tier=\"mobile\"] .rl-brand-mark {\n  width: 26px;\n  height: 26px;\n}\n\n.rl-dock-wrap[data-compact-mobile=\"1\"] .rl-dock {\n  gap: 2px;\n  padding: 4px 4px;\n}\n\n.rl-dock-wrap[data-compact-mobile=\"1\"] .rl-seg-track {\n  gap: 1px;\n  padding: 1px;\n}\n\n.rl-dock-wrap[data-compact-mobile=\"1\"] .rl-tool-btn {\n  height: 30px;\n  padding: 0 4px;\n  gap: 2px;\n}\n\n.rl-dock-wrap[data-compact-mobile=\"1\"] .rl-tool-btn.is-icon {\n  width: 28px;\n  padding: 0;\n}\n\n.rl-dock-wrap[data-compact-mobile=\"1\"] .rl-brand-mark {\n  width: 22px;\n  height: 22px;\n  border-radius: 7px;\n}\n\n.rl-dock-wrap[data-compact-mobile=\"1\"] .rl-dock {\n  flex-wrap: wrap;\n  justify-content: center;\n  row-gap: 2px;\n}\n\n.rl-tool-dot {\n  position: absolute;\n  top: 4px;\n  right: 4px;\n  width: 6px;\n  height: 6px;\n  border-radius: 999px;\n  background: var(--rl-ink);\n  box-shadow: 0 0 0 1.5px var(--rl-bg-solid);\n  pointer-events: none;\n}\n\n.rl-tool-dot.is-diff {\n  background: var(--rl-amber, #f59e0b);\n}\n\n.rl-dock-more-menu {\n  position: fixed;\n  z-index: 70;\n  pointer-events: auto;\n  padding: 10px;\n  border-radius: 14px;\n  background: var(--rl-bg);\n  backdrop-filter: blur(22px) saturate(165%);\n  border: 1px solid var(--rl-border-strong);\n  box-shadow: var(--rl-shadow-card), var(--rl-specular);\n  display: flex;\n  flex-direction: column;\n  gap: 9px;\n  max-height: min(64vh, 420px);\n  overflow-y: auto;\n  animation: rl-pop-in 150ms var(--rl-ease);\n}\n\n.rl-more-head {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 8px;\n  padding: 0 2px;\n}\n\n.rl-more-grid {\n  display: grid;\n  grid-template-columns: repeat(2, minmax(0, 1fr));\n  gap: 6px;\n}\n\n.rl-more-tile {\n  min-height: 42px;\n  padding: 7px 9px;\n  border-radius: 10px;\n  border: 1px solid var(--rl-border);\n  background: var(--rl-recessed);\n  color: var(--rl-text);\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  text-align: left;\n  min-width: 0;\n  transition: background 130ms var(--rl-ease), border-color 130ms var(--rl-ease), transform 110ms var(--rl-ease);\n}\n\n.rl-more-tile:hover {\n  background: var(--rl-surface-hover);\n  border-color: var(--rl-border-strong);\n}\n\n.rl-more-tile:active {\n  transform: scale(0.98);\n}\n\n.rl-more-tile.is-active {\n  background: var(--rl-ink);\n  border-color: transparent;\n  color: var(--rl-ink-fg);\n}\n\n.rl-more-tile.is-passive {\n  background: var(--rl-ink-soft);\n  border-color: var(--rl-ink);\n}\n\n.rl-more-tile-ico {\n  width: 24px;\n  height: 24px;\n  border-radius: 7px;\n  background: var(--rl-surface);\n  display: grid;\n  place-items: center;\n  flex-shrink: 0;\n  color: var(--rl-text-dim);\n}\n\n.rl-more-tile.is-active .rl-more-tile-ico {\n  background: rgba(255, 255, 255, 0.18);\n  color: var(--rl-ink-fg);\n}\n\n.rl-more-tile.is-passive .rl-more-tile-ico {\n  color: var(--rl-ink);\n}\n\n.rl-more-tile-copy {\n  display: flex;\n  flex-direction: column;\n  gap: 1px;\n  min-width: 0;\n  flex: 1;\n}\n\n.rl-more-tile-label {\n  font-size: 11.5px;\n  font-weight: 600;\n  line-height: 1.2;\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\n\n.rl-more-tile-sub {\n  font-size: 10px;\n  color: var(--rl-text-muted);\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\n\n.rl-more-tile.is-active .rl-more-tile-sub {\n  color: rgba(255, 255, 255, 0.8);\n}\n\n.rl-more-tile-badge {\n  flex-shrink: 0;\n  min-width: 18px;\n  height: 18px;\n  padding: 0 5px;\n  border-radius: 999px;\n  background: var(--rl-amber, #f59e0b);\n  color: #14161b;\n  font-size: 10.5px;\n  font-weight: 700;\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n}\n\n@media (max-width: 680px) {\n  .rl-ribbon {\n    max-width: calc(100% - 16px);\n    gap: 6px;\n    padding: 5px 8px 5px 10px;\n    font-size: 11.5px;\n  }\n\n  .rl-ribbon.rl-repro-hud {\n    max-width: calc(100% - 16px);\n  }\n\n  .rl-repro-hud-row {\n    flex-wrap: wrap;\n    justify-content: center;\n    gap: 5px;\n    padding: 6px 8px;\n  }\n\n  .rl-repro-live-counts {\n    display: none;\n  }\n\n  .rl-tool-btn.rl-rec-btn.is-recording {\n    width: auto;\n    padding: 0 7px;\n  }\n\n  .rl-drawer {\n    top: auto;\n    left: 10px;\n    right: 10px;\n    bottom: 72px;\n    width: auto;\n    max-width: none;\n    height: min(56vh, 460px);\n  }\n\n  .rl-drawer-head {\n    padding: 10px 12px 9px;\n  }\n\n  .rl-drawer-title {\n    font-size: 13.5px;\n  }\n\n  .rl-drawer-tabs {\n    padding: 7px 10px;\n    gap: 4px;\n  }\n\n  .rl-filter-tab {\n    padding: 0 7px;\n    font-size: 11px;\n  }\n\n  .rl-drawer-body {\n    padding: 8px 10px;\n  }\n\n  .rl-card,\n  .rl-card.is-wide,\n  .rl-card.is-workbench {\n    width: calc(100vw - 20px);\n    left: 10px !important;\n    max-height: calc(100vh - 110px);\n  }\n\n  .rl-draw-wrap[data-dock^=\"top-\"] {\n    top: 10px;\n    left: 10px;\n    right: 10px;\n    transform: none;\n  }\n\n  .rl-draw-wrap[data-dock^=\"bottom-\"] {\n    bottom: 76px;\n    left: 10px;\n    right: 10px;\n    transform: none;\n  }\n\n  .rl-draw-bar {\n    max-width: 100%;\n    flex-wrap: wrap;\n    justify-content: center;\n    gap: 5px;\n    row-gap: 6px;\n    padding: 6px 8px;\n  }\n}\n\n#rl-root .rl-dock-wrap.is-dragging-dock .rl-dock-inner,\n#rl-root .rl-draw-wrap.is-dragging-dock .rl-draw-inner {\n  transition: none;\n}\n\n@media (prefers-reduced-motion: reduce) {\n  #rl-root *,\n  #rl-root *::before,\n  #rl-root *::after {\n    animation-duration: 0.01ms !important;\n    transition-duration: 0.01ms !important;\n  }\n}\n";
  const UI_LOCALES = {"en":{"pickHint":"Click any element to attach a prompt · Esc cancels","adjustHint":"Click an element to adjust · Esc cancels","commentTool":"Comment","commentTitle":"Comment","adjustTool":"Adjust","adjustTitle":"Adjust","composerPlaceholder":"What should change here?","sendTitle":"Save annotation (Enter)","shotOn":"Screenshot attached","composerClose":"Close and cancel the comment","pasteTooLarge":"Image too large (max 4 MB)","pasteRemove":"Remove attached image","charCountHint":"Recommended up to 300 characters","undo":"Undo","pseudoElement":"Element","cssPastedApplied":"{n} adjustments applied","cssPastedIgnored":"{n} values ignored","eyedropper":"Pick a color from the page","eyedropperPickHint":"Sample the color from the capture (approximate) · Esc cancels","eyedropperFail":"Could not capture the page to pick a color","templatesLabel":"Templates","templateAlignDesign":"Align with the design","templateReduceSpacing":"Reduce spacing","templateIncreaseContrast":"Increase contrast","templateFixOverflow":"Fix overflow","templateExplainWhy":"Explain why this is a problem","attachesTo":"attaches to the session chat","savedHint":"Saved. Use Send on the card above the composer to dispatch","saveFailed":"Failed to save: ","editComment":"Edit the comment…","saveEdit":"Save edit","resolved":"Resolve","reopen":"Reopen","del":"Delete","pinStale":"Target not found. The pin is stale. Drag the marker to re-anchor.","ambiguousSelectorWarning":"This selector matches {n} elements on the page.","ambiguousSelectorDetail":"Selector: {selector}","focusMode":"Focus","focusModeExit":"Exit focus","focusModeActive":"Focusing: {label}. Press Esc to exit.","focusModeDismiss":"Dismiss focus mode","duplicatePin":"Duplicate","duplicateHint":"Click an element to duplicate this pin. Press Esc to cancel.","duplicateDone":"Pin duplicated.","pinDimensions":"Dimensions","ancestorTrail":"Click an ancestor to re-anchor","copyCss":"Copy CSS","cssCopied":"CSS copied to clipboard","cssCopyFailed":"Could not copy CSS","copySelector":"Copy selector","selectorCopied":"Selector copied","tokenSuggestions":"Design tokens","a11yTitle":"Accessibility","imgDetails":"Image details","unitToggle":"Toggle px / rem","viewportCustomHint":"200–4000 px","viewportCustomAdd":"Save custom width","viewportCustomInvalid":"Width must be between 200 and 4000 px","dictateTitle":"Dictate the comment","dictateListening":"Listening…","dictateDenied":"Microphone access was denied","dictateError":"Dictation failed","dictateUnsupported":"Dictation is not supported in this browser","tourSkip":"Skip","tourNext":"Next","tourFinish":"Finish","tourComment":"Comment mode: point at any element and write what should change.","tourAdjust":"Adjust mode: edit styles live with undo and redo.","tourDraw":"Draw mode: sketch over the page with brush and eraser.","tourSend":"Send the comment and the pending counter appears here until the agent resolves it.","imgDetailsFormat":"Format","imgDetailsSize":"Natural → rendered","imgDetailsUpscaled":"Served smaller than displayed ({p}% larger)","imgDetailsDownscaled":"Served larger than displayed ({p}% smaller)","imgDetailsAltMissing":"Missing alt attribute","a11yContrast":"Text contrast","a11yAccessibleName":"Accessible name","a11yImgAlt":"Image alt","a11yRole":"Role","a11yTargetSize":"Target size","a11yPass":"Pass","a11yFail":"Fail","a11yWarn":"Warn","a11yUnknown":"Unknown","a11yNotApplicable":"n/a","a11yFixApply":"Apply","a11yFixDiscard":"Discard","a11yFixContrastProposal":"Contrast {before} → {after} (ratio {ratioBefore} → {ratioAfter})","a11yFixAltProposal":"Alt text: {value}","a11yFixApplied":"Fix applied.","a11yFixDiscarded":"Fix discarded.","pinDeleted":"Annotation deleted.","a11yNoAutoFix":"No automatic fix for this check.","a11yFixContrastUnavailable":"This background cannot reach a 4.5:1 contrast ratio. Change the background instead.","auditFixComment":"Accessibility fix (text contrast)","auditFixCommentAlt":"Accessibility fix (image alt text)","groupBtn":"Group","groupHint":"Click elements to group, then press Enter","groupCreated":"Group created","viewportLabel":"Preview width","viewportReset":"Full width","rulerOnTitle":"Ruler on: hold Alt to measure","rulerOffTitle":"Ruler off","rulerAria":"Ruler","rulerAnchorHint":"Hold Alt and hover to measure · C to comment · Esc to clear","rulerMeasureSuffix":"Alt to measure","rulerParent":"Parent","rulerSpacingTitle":"Don't send the spacing","rulerSpacingAria":"Remove spacing","inspectorStates":"States","quality":"Capture quality","qualityDesc":"JPEG quality and maximum size of the crops","qualityLight":"Light","qualityStandard":"Standard","qualityHigh":"High","timeout":"Capture timeout (s)","timeoutDesc":"Seconds before a slow capture falls back to a simplified crop. 0 waits forever.","captureRunning":"Capturing the page…","captureSimplified":"Capturing without images…","captureCancel":"Cancel","captureTimeoutFallback":"The capture took too long; trying without images","captureTimeoutFailed":"The capture did not finish in time","auditCancel":"Cancel","auditPartial":"Partial results; the audit was interrupted","auditLimit":"Audit element limit","auditLimitDesc":"Maximum elements checked by the page audit (50 to 2000)","drawDock":"Drawing dock position","drawDockDesc":"Where the drawing toolbar docks","drawDockLeft":"Left (vertical)","drawDockTop":"Top (horizontal)","drawDockRight":"Right (vertical)","drawDockBottom":"Bottom (above the main dock)","toolbarDock":"Toolbar position","toolbarDockDesc":"Where the main toolbar docks","toolbarHide":"Hide the main toolbar","toolbarHideDesc":"Collapse the toolbar into a small grip","mainToolbarDock":"Toolbar position","mainToolbarDockDesc":"Where the main toolbar docks","mainToolbarDockBottomLeft":"Bottom left","mainToolbarDockBottomCenter":"Bottom center","mainToolbarDockBottomRight":"Bottom right","mainToolbarDockTopLeft":"Top left","mainToolbarDockTopCenter":"Top center","mainToolbarDockTopRight":"Top right","mainToolbarHide":"Hide the main toolbar","mainToolbarHideDesc":"Collapse the toolbar into a small grip","inspectorFilterPlaceholder":"Filter properties","inspectorFilterNoResults":"No properties match this filter","inspectorFilterClear":"Clear the filter","viewPending":"View pending annotations","sendNow":"Send the annotations to the agent now","sendBtn":"Send","discard":"Discard annotations","removePin":"Remove this pin","noComment":"(no comment)","panelClose":"Close (discards the preview)","commentOptional":"Comment (optional when there are adjustments)","cancelBtn":"Cancel","confirmBtn":"✓ Confirm","resetPrefix":"Restore · ","dragHint":"drag to adjust","presets":"presets","linkOn":"Unlink values","linkOff":"Link values","rawHint":"raw value (CSS syntax)","adjustSaved":"Adjustments saved. They attach to your next prompt.","deliveredToast":"Annotations delivered to the agent with your message","secText":"Text","secFill":"Fill","secTypography":"Typography","secSize":"Size & layout","secSpacing":"Spacing","secBorder":"Border","secConstraints":"Constraints & position","secEffects":"Effects","sizeWH":"Width × Height","marginQ":"Margin","paddingQ":"Padding","radiusQ":"Border radius","styleBold":"Bold","styleItalic":"Italic","styleUnderline":"Underline","shadowSX":"Offset X","shadowSY":"Offset Y","shadowBlur":"Blur","shadowSpread":"Spread","shadowColor":"Color","shadowInset":"Inset","tfTX":"Move X","tfTY":"Move Y","tfSX":"Scale X","tfSY":"Scale Y","tfRot":"Rotate","alignL":"L","alignC":"C","alignR":"R","alignJ":"J","prop.color":"Text color","prop.background-color":"Background","prop.opacity":"Opacity","prop.font-family":"Font","prop.font-weight":"Weight","prop.font-style":"Font style","prop.font-size":"Font size","prop.line-height":"Line height","prop.letter-spacing":"Letter spacing","prop.text-align":"Alignment","prop.text-decoration":"Decoration","prop.text-transform":"Case","prop.width":"Width","prop.height":"Height","prop.min-width":"Min width","prop.max-width":"Max width","prop.min-height":"Min height","prop.max-height":"Max height","prop.display":"Display","prop.position":"Position","prop.top":"Top","prop.right":"Right","prop.bottom":"Bottom","prop.left":"Left","prop.z-index":"Layer","prop.flex-direction":"Flex direction","prop.flex-wrap":"Flex wrap","prop.justify-content":"Justify content","prop.align-items":"Align items","prop.align-content":"Align content","prop.gap":"Gap","prop.row-gap":"Row gap","prop.column-gap":"Column gap","prop.overflow":"Overflow","prop.margin-top":"Margin top","prop.margin-right":"Margin right","prop.margin-bottom":"Margin bottom","prop.margin-left":"Margin left","prop.padding-top":"Padding top","prop.padding-right":"Padding right","prop.padding-bottom":"Padding bottom","prop.padding-left":"Padding left","prop.border-width":"Border width","prop.border-style":"Border style","prop.border-color":"Border color","prop.border-radius":"Border radius","prop.box-shadow":"Shadow","prop.transform":"Transform","drawTool":"Draw","drawTitle":"Free canvas","drawHint":"Draw over the page. Esc exits.","drawBrush":"Brush","drawErase":"Erase","drawText":"Text","drawRect":"Rectangle","drawCircle":"Ellipse","drawArrow":"Arrow","drawClear":"Clear drawings","drawExit":"Exit canvas","drawBlack":"Black","drawRed":"Red, for corrections","drawBlue":"Blue, for highlights","drawGreen":"Green","drawShapes":"Shapes","drawLine":"Line","drawStep":"Step","drawUndo":"Undo","drawRedo":"Redo","adjustUndo":"Undo","adjustRedo":"Redo","drawSend":"Add to chat","drawColor":"Color","drawWidth":"Thickness","drawThin":"Thin","drawMedium":"Medium","drawThick":"Thick","drawSentHint":"Added to chat. It follows your next message.","drawShotFail":"Could not capture the screen","drawWhite":"White","eyeTitle":"Show/hide pins","statusTitle":"Live Review active","toolbarMoveTitle":"Move toolbar (drag or click to dock · double-click to reset)","toolbarMoveAria":"Move toolbar","toolbarHiddenTitle":"Show toolbar","toolbarHideTitle":"Hide toolbar","toolbarDockedToast":"Toolbar docked {position}","pendingTitle":"Annotations waiting for your next prompt in the chat","pendingCount":"{n} pending","restoredPins":"Redline: {n} pin(s) restored","a11yAuditPage":"Page accessibility audit","a11yAuditScanned":"Scanned {scanned} elements, {findings} findings","a11yAuditNoIssues":"No accessibility issues found in the scanned elements.","a11yAuditGroupContrast":"Contrast","a11yAuditGroupName":"Accessible name","a11yAuditGroupAlt":"Image alt","a11yAuditGroupRole":"Role","a11yAuditGroupTargetSize":"Target size","a11yAuditGroupOverflow":"Horizontal overflow","a11yAuditIssuesCount":"{n} issues","title":"Point at elements on the page — the agent fixes the code","lang":"Language","langDesc":"Overlay and chat card language. Auto follows this app.","auto":"Auto (follow the app)","theme":"Theme","themeDesc":"How the overlay looks on the page","themeDark":"Dark","themeLight":"Light","themeContrast":"High contrast","hotkeys":"Shortcuts","hotkeyComment":"Comment mode key","hotkeyAdjust":"Adjust mode key","hotkeyDraw":"Draw mode key","capture":"Click here and press a key","duplicateKey":"That shortcut is already used by another mode. Pick a different one.","screenshot":"Screenshot","screenshotDesc":"Attach a cropped screenshot of the marked region with each pin","pad":"Context padding (px)","links":"Project","repo":"GitHub repository","issues":"Report an issue","saveError":"The settings were not saved","notLoaded":"The settings could not be read from the service, so they were not changed","unreachable":"Redline service unreachable","savedNote":"Saved","panelDrag":"Drag to move · double-click to reset","tplTitle":"Comment templates","tplDesc":"One-click messages inserted into the comment composer. Changes apply on save.","tplAdd":"Add template","tplEdit":"Edit","tplRemove":"Remove","tplSave":"Save","tplCancel":"Cancel","tplEmpty":"No custom templates - the built-in ones are used.","tplReset":"Restore defaults","tplPlaceholder":"Template text","tourReplay":"Show the tour again","tourReplayDesc":"The intro tour returns on the next page the overlay injects.","hotkeyHidePins":"Hide pins key","reservedKey":"\"{k}\" is reserved by the browser or the app and never reaches the page.","supportTitle":"Star the project on GitHub","supportMessage":"If the overlay saves you time, a ⭐ on GitHub takes seconds and helps other people find it.","starAction":"Star on GitHub","supportThanks":"Thank you! Every star helps the project reach more people.","supportDismiss":"Dismiss","update.title":"Updates","update.checking":"Checking for updates…","update.current":"You have the latest version.","update.available":"Version {version} is available.","update.installing":"Installing {version}…","update.restart":"Version {version} is installed. Restart the harness to finish.","update.manual":"Version {version} is available. This copy was not installed from npm; update it from Settings → Plugins.","update.failed":"Update check failed: {error}","update.version":"Version {version}","update.check":"Check for updates","update.install":"Update now","update.notes":"Release notes","update.whatsNew":"What's new","whatsNew.title":"What's new in {version}","whatsNew.close":"Close","whatsNew.star":"Enjoying Redline? ","whatsNew.starLink":"Star it on GitHub","whatsNew.starDismiss":"Don't ask again","support.star":"⭐","support.thanks":"Thank you! Every star helps the project reach more people.","alignCenter":"Align center","alignJustify":"Align justify","alignLeft":"Align left","alignRight":"Align right","all":"All","annotationFallback":"Annotation","annotationPinLabel":"Annotation pin","applyFix":"Apply & Pin","attachSpacing":"Box spacing","auditCheckAlt":"Missing image alt","auditCheckContrast":"Low text contrast","auditCheckName":"Missing accessible name","auditCheckOverflow":"Horizontal overflow","auditCheckTargetSize":"Undersized touch target","auditClean":"No issues in this category","auditCleanHint":"All scanned elements passed this check.","auditFixOverflowSummary":"Constrain {excess} overflow ({after})","auditFixPropSummary":"Fix {prop}: {before} → {after}","auditFixTargetSummary":"Resize target {before} → ≥{after}","auditLiveFixComment":"A11y live fix ({check}): {detail}","auditMeasured":"Measured {val}","auditScanningProgress":"Scanning DOM… {p}%","auditTabAlt":"Alt","auditTabOverflow":"Overflow","auditTabTarget":"Target","auditTitle":"A11y & Overflow Audit","back":"Back","borderRadius":"Border & Radius","boxScrubHint":"{prop} — drag left/right to scrub, click to type","cancel":"Cancel","cancelRevert":"Cancel & Revert","capturedPinContextAlt":"Captured pin context","close":"Close","composerTitle":"New Redline Note","confirmPin":"Confirm & Pin","copiedCss":"CSS patch copied","copiedSelector":"Selector copied","cssChangesCount":"{n} CSS change(s)","delete":"Delete","deletedPinToast":"Deleted Pin #{n}","dictate":"Voice dictation","dimensions":"Dimensions","directText":"Text Content","dragDock":"Drag to move toolbar · Double-click to recenter","dragDockBrand":"Redline Atelier · Drag to move","dragDrawDock":"Drag to move draw bar · Double-click to recenter","drawColorAmber":"Amber","drawColorBlue":"Cobalt","drawColorGreen":"Emerald","drawColorPurple":"Violet","drawColorRed":"Vermilion","drawColorWhite":"Chalk","drawDockMoveAria":"Move drawing toolbar","drawSelect":"Select & adjust points","drawStudioAria":"Vector Drawing Studio","drawWidthBold":"Bold","drawWidthMed":"Medium","drawWidthThin":"Thin","duplicate":"Duplicate pin","duplicatedPinToast":"Duplicated as Pin #{n}","editNote":"Edit comment","elevationShadow":"Elevation Shadow","fixAndPin":"Fix & Pin","groupConfirm":"Comment on {n}","groupedElementsCount":"{n} elements grouped","groupNoteTitle":"Group Feedback","hintAdjust":"Click an element to inspect Box Model, Tokens & CSS","hintAudit":"Review contrast, alt text, tap targets & overflow","hintComment":"Click any element to drop a pin · Hold Alt to measure","hintDraw":"Sketch callouts · Hold Shift for 15° snap · Esc to exit","hintGroup":"Select multiple elements, then annotate them together","hintRuler":"Hover elements to inspect Margin, Padding & Flex Gaps","hintViewport":"Preview viewport width active","imgScaleDownscaled":"downscaled","imgScaleUpscaled":"upscaled","imgTelemetryLine":"Natural {nw}×{nh} · Rendered {rw}×{rh}{scale}","inspect":"Inspect","jump":"Jump","layoutFlow":"Layout & Flow","ledgerEmpty":"No pins in this view","ledgerEmptyHint":"Press C to annotate any element or V to record live CSS edits.","ledgerTitle":"Pin Ledger","linkMarginSides":"Link all margin sides","linkPaddingSides":"Link all padding sides","liveFixApplied":"Live fix applied ({prop}) · Pin #{n}","modeAdjust":"Style Workbench","modeAudit":"A11y Audit","modeComment":"Comment","modeDraw":"Draw Studio","modeGroup":"Group","next":"Next","noPropMatches":"No matching CSS properties","note":"Feedback Note","open":"Open","pastedReferenceAlt":"Pasted reference","pause":"Pause","pinAriaLabel":"Pin {n}: {label}","pinKindComment":"comment","pinKindGroup":"group","pinKindStyle":"style","pinNumberLabel":"Pin #{n}","pinSaved":"Pin #{n} sent to agent","pinWord":"Pin","pinsCount":"{n} pins","play":"Play","previewFix":"Preview fix","primaryToolsAria":"Primary Tools","redo":"Redo","removeImage":"Remove image","rescan":"Rescan","reset":"Reset","resolve":"Resolve","resolvedStatus":"Resolved","ruler":"Optical Ruler","save":"Save","scrubMarginHint":"Drag left/right to scrub all margin sides","scrubPaddingHint":"Drag left/right to scrub all padding sides","searchProps":"Filter properties (e.g. padding, radius, shadow)…","sendPin":"Send Pin","sendSketch":"Send Sketch","sketchSent":"Sketch sent to agent","skip":"Skip","spotlight":"Toggle Focus Spotlight","styleAdjustedComment":"Adjusted {n} style property(ies)","styleInspectionNote":"Style inspection note","styleNotePlaceholder":"Optional note for agent…","styleWorkbench":"Style Workbench","surfaceColor":"Color & Tokens","tabLayout":"Layout","tabTypeFx":"Type & FX","tabVisual":"Visual","tfScale":"Scale","themeChanged":"Theme: {name}","themeNameDark":"Obsidian Studio","themeNameHc":"High Contrast AAA","themeNameLight":"Alabaster Paper","tmplContrastLabel":"Fix contrast","tmplContrastText":"Increase text contrast to pass WCAG AA (4.5:1+).","tmplCopyLabel":"Refine copy","tmplCopyText":"Shorten and clarify this copy for quicker scannability.","tmplMobileLabel":"Mobile wrap","tmplMobileText":"Check mobile wrapping and prevent horizontal overflow.","tmplSpacingLabel":"Tighten spacing","tmplSpacingText":"Tighten padding and alignment here to match surrounding rhythm.","toggleOff":"Off","toggleOn":"On","toolAudit":"Page A11y & Overflow Audit","toolbarAria":"Redline Atelier Toolbar","toolGroup":"Multi-element group","toolLedger":"Pin Ledger","toolRuler":"Optical Box-Model Ruler","toolThemeCycle":"Theme: {theme} (click to cycle)","tourAgentHandoff":"AGENT HANDOFF","tourAppliedBadge":"Applied ✓","tourBoxModelStudio":"BOX-MODEL STUDIO","tourCssBeforeAfter":"CSS BEFORE → AFTER","tourDialogLabel":"Redline Atelier Product Tour","tourDomMeta":"DOM + 2x Screenshot","tourDragScrub":"Drag to scrub","tourKicker1":"01 / POINT & ANNOTATE","tourKicker2":"02 / BOX-MODEL STUDIO","tourKicker3":"03 / LIVE A11Y & 3-POINT VECTOR","tourKicker4":"04 / MAGNETIC ISLAND & HANDOFF","tourLiveAudit":"LIVE A11Y AUDIT","tourLiveElement":"LIVE ELEMENT","tourMagneticSnap":"MAGNETIC ISLAND SNAP","tourMockCta":"Upgrade Workspace","tourMockSub":"Unlimited browser redlines & diffs","tourSampleBilling":"Quarterly billing summary","tourSampleCanvasLabel":"Raise contrast AA+","tourSampleNote":"Raise button contrast & radius to 12px","tourSentBadge":"Sent to Agent","tourStart":"Start redlining","tourStep1Desc":"Press C to lock onto live DOM nodes, dictate or type feedback, and stream selector + 2× screenshot context straight to your coding agent.","tourStep1Title":"Point at any element, drop a numbered redline pin","tourStep2Desc":"Press V to open the Style Workbench—drag directly on Margin/Padding fields to scrub pixels in real time and emit exact before/after CSS diffs.","tourStep2Title":"Drag-to-scrub spacing & edit live CSS diffs","tourStep3Desc":"Click Fix & Pin in the Audit Drawer (A) to preview contrast fixes live on the page, or press D for 3-point curved arrows and direct canvas text.","tourStep3Title":"Apply live A11y fixes & sketch directly on canvas","tourStep4Desc":"Drag the floating dock with frosted landing previews to any screen edge, and manage every pin, fix, and vector sketch in the Pin Ledger (L).","tourStep4Title":"Snap the drafting island anywhere, ship clean JSON","tourSyncedBadge":"SYNCED","tourTab1":"01 Pin","tourTab2":"02 Style","tourTab3":"03 Audit & Draw","tourTab4":"04 Dock & Agent","tourTimeline":"Preview timeline","tourTryAudit":"Run A11y Audit (A)","tourTryLedger":"Open Pin Ledger (L)","tourTryPin":"Try Pin Mode (C)","tourTryStyle":"Try Style Workbench (V)","tourVectorText":"3-POINT VECTOR & TEXT","transformFx":"Transform FX","tweakStyle":"Tweak CSS","typography":"Typography","visualBoxModel":"Interactive Box Model","vpDesktop":"Desktop","vpLaptop":"Laptop","vpMobile":"Mobile","vpTablet":"Tablet","componentStack":"Component stack","copiedSource":"Source location copied","copySource":"Copy source","sourceLocation":"Source location","baselineCapturedToast":"Baseline snapshot saved","baselinesReadyToast":"{n} baseline snapshot(s) ready to compare","diffAccept":"Accept","diffAcceptTitle":"Mark fix verified and clear baseline","diffAcceptedToast":"Fix verified · baseline cleared","diffAfterLabel":"After · Live","diffBeforeAlt":"Before baseline snapshot","diffBeforeLabel":"Before","diffBlink":"Before","diffBlinkHint":"Toggle full Before snapshot (Space)","diffCompare":"Compare","diffCompareBeforeAfter":"Compare Before / After","diffComputing":"Analyzing…","diffEmptyHint":"Drop a pin or style edit to save a Before snapshot automatically. After reload, compare Before vs After live.","diffEmptyTitle":"No saved baselines yet","diffExactMatch":"0.0% match","diffFollowUp":"Note","diffFollowUpTitle":"Add follow-up note on this element","diffModeOnion":"Onion","diffModePixel":"Diff","diffModeSplit":"Split","diffModesAria":"Comparison modes","diffNoBaselines":"No saved baselines on this page yet","diffOpacityAria":"Baseline opacity","diffRescan":"Recalculate pixel diff","diffShort":"Diff","diffTabBaselines":"Diffs","diffTargetMissing":"Element not found on this page","diffTitle":"Before / After Visual Diff","toolVisualDiff":"Before / After Visual Diff ({n} baseline)","reproTool":"Repro","toolReproTitle":"Record Bug Micro-Repro (3–8s + Trace)","reproDurationAria":"Clip duration","reproLiveAct":"{n} act","reproTabClipTitle":"Optionally record browser tab video clip","reproClipOn":"Clip ON","reproAddClip":"+ Clip","reproStopAttach":"Stop & Attach","modeReproPick":"Attach Repro","hintReproPick":"Click any element to attach the captured micro-repro · Esc cancels","reproAttachBtn":"Record Repro","reproRerecord":"Record again","reproRemove":"Remove micro-repro","reproCopyTrace":"Copy repro timeline","reproCopied":"Micro-repro timeline copied","reproModeClip":"Clip + Trace","reproModeFrames":"Frames + Trace","reproModeTrace":"Trace","reproStatActions":"{n} actions","reproStatDom":"{n} DOM","reproStatErrors":"{n} err","reproStatNet":"{n} 4xx/5xx","reproKeyframeAlt":"Captured repro keyframe","reproSignalsTitle":"Detected signals","reproFilterIssues":"Errors & Net","reproFilterActions":"Actions","reproTimelineEmpty":"No events in this filter.","reproAutoComment":"Bug micro-repro ({s}s · {act} actions, {err} errors, {net} 4xx/5xx)","reproCapturedToast":"Captured {s}s repro · {act} actions, {err} err, {net} 4xx/5xx","reproPickTargetToast":"{summary} — click any element to attach","reproCancelledToast":"Micro-repro cancelled","reproClipStartedToast":"Tab video clip recording active","reproClipFallbackToast":"Tab video skipped · capturing interaction trace & keyframes","toolReference":"Figma / Reference Overlay (Onion-Skin)","modeRefSnap":"Align Mockup","hintRefSnap":"Click any element to align the reference overlay over it · Esc cancels","refTitle":"Reference Overlay","refSubtitle":"Onion-Skin · Figma / Design Mockup","refDropTitle":"Paste (Ctrl+V), drop, or choose mockup","refDropHint":"PNG, WebP, JPEG or SVG · Align pixel-by-pixel over the live page","refDropActive":"Drop design mockup to mount Onion-Skin overlay","refSamplesLabel":"Quick demo Figma specs","refInvalidImage":"Could not read image — paste or drop a PNG, JPEG, WebP, or SVG","refLoaded":"Reference loaded ({w}×{h}) · Drag or nudge with arrows","refAligned":"Mockup aligned to element","refRemoved":"Reference overlay cleared","refToggleVis":"Show / hide mockup","refReplace":"Replace image","refRemove":"Remove mockup","refLocked":"Locked (Click-Through)","refUnlocked":"Unlocked (Move / Scale)","refAnnotate":"Annotate Divergence","refAnnotateHint":"Reference locked · Click any misaligned element to drop a pin","refOpacity":"Opacity","refScale":"Scale","refFitWidth":"Fit","refModeOnion":"Onion","refModeDiff":"Diff","refModeMultiply":"Multiply","refSplit":"Split","refSplitPos":"Split position","refSplitCurtain":"Curtain","refBlendAria":"Comparison blend mode","refAnchorScroll":"Scroll-Anchored","refAnchorFixed":"Viewport-Fixed","refSnapTitle":"Click any page element to align the mockup over it","refSnapElement":"Snap to Element","refNudgeHint":"Arrows nudge 1px · Shift+Arrows 10px when unlocked","refContextLabel":"Figma / Reference Alignment","refDetachContext":"Detach reference context","refAutoComment":"Alignment divergence vs {name}: {summary}","simStatesAria":"Force interactive states","simMatchedRules":"{n} CSS rule(s) matched","simNoMatchedRules":"0 CSS rules matched","simFocusRingOk":"Focus ring","simFocusRingMissing":"No visible focus ring (WCAG 2.4.7)","simForceStateAria":"Force :{state} state","simSchemeDark":"Dark","simSchemeLight":"Light","simSchemeAuto":"Dark/Light","simSchemeAutoOpt":"Auto","simSchemeCycleHint":"Cycle page color scheme (Auto → Dark → Light)","simZoom200Short":"Zoom 200%","simZoomHint":"Test WCAG 1.4.4 Resize Text / Zoom 200%","simTextSpacingShort":"WCAG 1.4.12","simTextSpacingHint":"Test WCAG 1.4.12 Text Spacing (1.5× line, 0.12em letter, 0.16em word)","styleStateNote":"State inspection ({state})","simClippedShort":"{n} clipped","simRibbonTag":"State Sim","simStudioTitle":"States & WCAG Simulator","simColorSchemeLabel":"Page Color Scheme","simSchemeRulesApplied":"{n} native @media rule(s) active","simSchemeTokenApplied":"color-scheme & root theme active","simZoomLabel":"Zoom / Reflow","simTextSpacingTitle":"Text Spacing (WCAG 1.4.12)","simReducedMotionTitle":"Reduced Motion","simReflowIssues":"{c} clipped · {x}px horiz. overflow","simReflowClean":"Clean reflow · 0 clipped","simOpenAudit":"A11y Audit","simResetToast":"Page state simulations reset","simPinContextLabel":"Simulated State","auditCheckClipping":"Text clipped (WCAG 1.4.4 / 1.4.12)","dockMoreToolsTitle":"More Tools"},"pt":{"pickHint":"Clique em qualquer elemento para fixar um prompt · Esc cancela","adjustHint":"Clique em um elemento para ajustar · Esc cancela","commentTool":"Comentar","commentTitle":"Comentar","adjustTool":"Ajustar","adjustTitle":"Ajustar","composerPlaceholder":"O que deve mudar aqui?","sendTitle":"Guardar anotação (Enter)","shotOn":"Screenshot anexada","composerClose":"Fechar e cancelar o comentário","pasteTooLarge":"Imagem grande demais (máx. 4 MB)","pasteRemove":"Remover imagem anexada","charCountHint":"Recomendado até 300 caracteres","undo":"Desfazer","pseudoElement":"Elemento","cssPastedApplied":"{n} ajustes aplicados","cssPastedIgnored":"{n} valores ignorados","eyedropper":"Escolher uma cor da página","eyedropperPickHint":"Amostre a cor na captura (aproximada) · Esc cancela","eyedropperFail":"Não foi possível capturar a página para escolher a cor","templatesLabel":"Modelos","templateAlignDesign":"Alinhar com o design","templateReduceSpacing":"Reduzir espaçamento","templateIncreaseContrast":"Aumentar o contraste","templateFixOverflow":"Corrigir overflow","templateExplainWhy":"Explicar por que isto é um problema","attachesTo":"anexa ao chat da sessão","savedHint":"Guardada. Use Enviar no card acima do composer para despachar","saveFailed":"Falha ao guardar: ","editComment":"Editar o comentário…","saveEdit":"Salvar edição","resolved":"✓ Resolvido","reopen":"Reabrir","del":"Excluir","pinStale":"Alvo não encontrado. O pin está obsoleto. Arraste o marcador para reancorar.","ambiguousSelectorWarning":"Este seletor corresponde a {n} elementos na página.","ambiguousSelectorDetail":"Seletor: {selector}","focusMode":"Foco","focusModeExit":"Sair do foco","focusModeActive":"Foco: {label}. Pressione Esc para sair.","focusModeDismiss":"Dispensar modo de foco","duplicatePin":"Duplicar","duplicateHint":"Clique em um elemento para duplicar este pin. Pressione Esc para cancelar.","duplicateDone":"Pin duplicado.","pinDimensions":"Dimensões","ancestorTrail":"Clique em um ancestral para reancorar","copyCss":"Copiar CSS","cssCopied":"CSS copiado para a área de transferência","cssCopyFailed":"Não foi possível copiar o CSS","copySelector":"Copiar seletor","selectorCopied":"Seletor copiado","tokenSuggestions":"Tokens de design","a11yTitle":"Acessibilidade","imgDetails":"Detalhes da imagem","unitToggle":"Alternar px / rem","viewportCustomHint":"200–4000 px","viewportCustomAdd":"Salvar largura própria","viewportCustomInvalid":"A largura deve ficar entre 200 e 4000 px","dictateTitle":"Ditar o comentário","dictateListening":"Ouvindo…","dictateDenied":"O acesso ao microfone foi negado","dictateError":"Falha no ditado","dictateUnsupported":"Este navegador não oferece ditado","tourSkip":"Pular","tourNext":"Próximo","tourFinish":"Concluir","tourComment":"Modo comentário: aponte para qualquer elemento e escreva o que deve mudar.","tourAdjust":"Modo ajuste: edite estilos ao vivo com desfazer e refazer.","tourDraw":"Modo desenho: rabisque sobre a página com pincel e borracha.","tourSend":"Envie o comentário e o contador de pendentes aparece aqui até o agente resolver.","imgDetailsFormat":"Formato","imgDetailsSize":"Natural → renderizado","imgDetailsUpscaled":"Servida menor que o exibido ({p}% maior)","imgDetailsDownscaled":"Servida maior que o exibido ({p}% menor)","imgDetailsAltMissing":"Sem atributo alt","a11yContrast":"Contraste do texto","a11yAccessibleName":"Nome acessível","a11yImgAlt":"Alt da imagem","a11yRole":"Papel","a11yTargetSize":"Tamanho do alvo","a11yPass":"Passa","a11yFail":"Falha","a11yWarn":"Atenção","a11yUnknown":"Desconhecido","a11yNotApplicable":"n/a","a11yFixApply":"Aplicar","a11yFixDiscard":"Descartar","a11yFixContrastProposal":"Contraste {before} → {after} (razão {ratioBefore} → {ratioAfter})","a11yFixAltProposal":"Texto alternativo: {value}","a11yFixApplied":"Correção aplicada.","a11yFixDiscarded":"Correção descartada.","pinDeleted":"Anotação excluída.","a11yNoAutoFix":"Sem correção automática para esta verificação.","a11yFixContrastUnavailable":"Este fundo não atinge uma razão de contraste de 4,5:1. Altere o fundo.","auditFixComment":"Correção de acessibilidade (contraste do texto)","auditFixCommentAlt":"Correção de acessibilidade (texto alternativo da imagem)","groupBtn":"Agrupar","groupHint":"Clique nos elementos para agrupar, depois pressione Enter","groupCreated":"Grupo criado","viewportLabel":"Largura do preview","viewportReset":"Largura total","rulerOnTitle":"Régua ligada: segure Alt para medir","rulerOffTitle":"Régua desligada","rulerAria":"Régua","rulerAnchorHint":"Segure Alt e passe o mouse para medir · C comenta · Esc limpa","rulerMeasureSuffix":"Alt para medir","rulerParent":"Pai","rulerSpacingTitle":"Não enviar o espaçamento","rulerSpacingAria":"Remover espaçamento","inspectorStates":"Estados","quality":"Qualidade da captura","qualityDesc":"Qualidade JPEG e tamanho máximo dos recortes","qualityLight":"Leve","qualityStandard":"Padrão","qualityHigh":"Alta","timeout":"Tempo limite da captura (s)","timeoutDesc":"Segundos antes de uma captura lenta tentar o recorte simplificado. 0 espera para sempre.","captureRunning":"Capturando a página…","captureSimplified":"Capturando sem imagens…","captureCancel":"Cancelar","captureTimeoutFallback":"A captura demorou; tentando sem imagens","captureTimeoutFailed":"A captura não terminou a tempo","auditCancel":"Cancelar","auditPartial":"Resultado parcial; a auditoria foi interrompida","auditLimit":"Limite de elementos auditados","auditLimitDesc":"Máximo de elementos verificados pela auditoria da página (50 a 2000)","drawDock":"Posição da barra de desenho","drawDockDesc":"Onde a barra de desenho fica ancorada","drawDockLeft":"Esquerda (vertical)","drawDockTop":"Topo (horizontal)","drawDockRight":"Direita (vertical)","drawDockBottom":"Embaixo (acima da barra principal)","toolbarDock":"Posição da barra principal","toolbarDockDesc":"Onde a barra principal fica ancorada","toolbarHide":"Ocultar a barra principal","toolbarHideDesc":"Recolher a barra em uma alça pequena","mainToolbarDock":"Posição da barra principal","mainToolbarDockDesc":"Onde a barra principal fica ancorada","mainToolbarDockBottomLeft":"Inferior esquerdo","mainToolbarDockBottomCenter":"Inferior central","mainToolbarDockBottomRight":"Inferior direito","mainToolbarDockTopLeft":"Superior esquerdo","mainToolbarDockTopCenter":"Superior central","mainToolbarDockTopRight":"Superior direito","mainToolbarHide":"Ocultar a barra principal","mainToolbarHideDesc":"Recolher a barra em uma alça pequena","inspectorFilterPlaceholder":"Filtrar propriedades","inspectorFilterNoResults":"Nenhuma propriedade corresponde ao filtro","inspectorFilterClear":"Limpar o filtro","viewPending":"Ver as anotações pendentes","sendNow":"Enviar as anotações ao agente agora","sendBtn":"Enviar","discard":"Descartar anotações","removePin":"Remover este pin","noComment":"(sem comentário)","panelClose":"Fechar (descarta o preview)","commentOptional":"Comentário (opcional quando há ajustes)","cancelBtn":"Cancelar","confirmBtn":"✓ Confirmar","resetPrefix":"Restaurar · ","dragHint":"arraste para ajustar","presets":"predefinições","linkOn":"Desvincular valores","linkOff":"Vincular valores","rawHint":"valor bruto (sintaxe CSS)","adjustSaved":"Ajustes guardados. Anexam ao seu próximo prompt.","deliveredToast":"Anotações entregues ao agente com sua mensagem","secText":"Texto","secFill":"Preenchimento","secTypography":"Tipografia","secSize":"Tamanho e layout","secSpacing":"Espaçamento","secBorder":"Borda","secConstraints":"Restrições e posição","secEffects":"Efeitos","sizeWH":"Largura × Altura","marginQ":"Margem","paddingQ":"Padding","radiusQ":"Raio da borda","styleBold":"Negrito","styleItalic":"Itálico","styleUnderline":"Sublinhado","shadowSX":"Deslocamento X","shadowSY":"Deslocamento Y","shadowBlur":"Desfoque","shadowSpread":"Espalhar","shadowColor":"Cor","shadowInset":"Interna","tfTX":"Deslocar X","tfTY":"Deslocar Y","tfSX":"Escala X","tfSY":"Escala Y","tfRot":"Rotação","alignL":"E","alignC":"C","alignR":"D","alignJ":"J","prop.color":"Cor do texto","prop.background-color":"Cor de fundo","prop.opacity":"Opacidade","prop.font-family":"Fonte","prop.font-weight":"Peso","prop.font-style":"Estilo da fonte","prop.font-size":"Tamanho da fonte","prop.line-height":"Altura da linha","prop.letter-spacing":"Entre letras","prop.text-align":"Alinhamento","prop.text-decoration":"Decoração","prop.text-transform":"Maiúsculas","prop.width":"Largura","prop.height":"Altura","prop.min-width":"Largura mín.","prop.max-width":"Largura máx.","prop.min-height":"Altura mín.","prop.max-height":"Altura máx.","prop.display":"Display","prop.position":"Posição","prop.top":"Topo","prop.right":"Direita","prop.bottom":"Baixo","prop.left":"Esquerda","prop.z-index":"Camada","prop.flex-direction":"Direção do flex","prop.flex-wrap":"Quebra do flex","prop.justify-content":"Justificar","prop.align-items":"Alinhar itens","prop.align-content":"Alinhar conteúdo","prop.gap":"Espaço","prop.row-gap":"Entre linhas","prop.column-gap":"Entre colunas","prop.overflow":"Overflow","prop.margin-top":"Margem topo","prop.margin-right":"Margem direita","prop.margin-bottom":"Margem baixo","prop.margin-left":"Margem esquerda","prop.padding-top":"Padding topo","prop.padding-right":"Padding direita","prop.padding-bottom":"Padding baixo","prop.padding-left":"Padding esquerda","prop.border-width":"Espessura da borda","prop.border-style":"Estilo da borda","prop.border-color":"Cor da borda","prop.border-radius":"Raio da borda","prop.box-shadow":"Sombra","prop.transform":"Transformação","drawTool":"Desenhar","drawTitle":"Canvas livre","drawHint":"Desenhe sobre a página. Esc sai.","drawBrush":"Pincel","drawErase":"Apagar","drawText":"Texto","drawRect":"Retângulo","drawCircle":"Elipse","drawArrow":"Seta","drawClear":"Limpar desenhos","drawExit":"Sair do canvas","drawBlack":"Preto","drawRed":"Vermelho, para correções","drawBlue":"Azul, para destaques","drawGreen":"Verde","drawShapes":"Formas","drawLine":"Linha","drawStep":"Passo","drawUndo":"Desfazer","drawRedo":"Refazer","adjustUndo":"Desfazer","adjustRedo":"Refazer","drawSend":"Adicionar ao chat","drawColor":"Cor","drawWidth":"Espessura","drawThin":"Fina","drawMedium":"Média","drawThick":"Grossa","drawSentHint":"Adicionado ao chat. Segue com a sua próxima mensagem.","drawShotFail":"Não foi possível capturar a tela","drawWhite":"Branco","eyeTitle":"Mostrar/ocultar pins","statusTitle":"Live Review ativo","toolbarMoveTitle":"Mover a barra (arraste ou clique para ancorar · duplo clique para restaurar)","toolbarMoveAria":"Mover a barra","toolbarHiddenTitle":"Mostrar a barra","toolbarHideTitle":"Ocultar a barra","toolbarDockedToast":"Barra ancorada: {position}","pendingTitle":"Anotações aguardando seu próximo prompt no chat","pendingCount":"{n} pendente(s)","restoredPins":"Redline: {n} pin(s) restaurado(s)","a11yAuditPage":"Auditoria de acessibilidade da página","a11yAuditScanned":"Analisados {scanned} elementos, {findings} problemas","a11yAuditNoIssues":"Nenhum problema de acessibilidade encontrado nos elementos analisados.","a11yAuditGroupContrast":"Contraste","a11yAuditGroupName":"Nome acessível","a11yAuditGroupAlt":"Texto alternativo da imagem","a11yAuditGroupRole":"Função","a11yAuditGroupTargetSize":"Tamanho do alvo","a11yAuditGroupOverflow":"Transbordo horizontal","a11yAuditIssuesCount":"{n} problemas","title":"Aponte para elementos da página — o agente corrige o código","lang":"Idioma","langDesc":"Idioma do overlay e do card no chat. Auto segue este aplicativo.","auto":"Automático (segue o app)","theme":"Tema","themeDesc":"Como o overlay fica na página","themeDark":"Escuro","themeLight":"Claro","themeContrast":"Alto contraste","hotkeys":"Atalhos","hotkeyComment":"Tecla do modo comentário","hotkeyAdjust":"Tecla do modo ajuste","hotkeyDraw":"Tecla do modo desenho","capture":"Clique aqui e pressione uma tecla","duplicateKey":"Esse atalho já é usado por outro modo. Escolha outro.","screenshot":"Screenshot","screenshotDesc":"Anexa um recorte da região marcada a cada pin","pad":"Margem de contexto (px)","links":"Projeto","repo":"Repositório no GitHub","issues":"Reportar um problema","saveError":"As configurações não foram salvas","notLoaded":"As configurações não puderam ser lidas do serviço, então não foram alteradas","unreachable":"Serviço do Redline inacessível","savedNote":"Salvo","panelDrag":"Arraste para mover · duplo clique para voltar ao padrão","tplTitle":"Modelos de comentário","tplDesc":"Mensagens inseridas com um clique no compositor. As alterações valem após salvar.","tplAdd":"Adicionar modelo","tplEdit":"Editar","tplRemove":"Remover","tplSave":"Salvar","tplCancel":"Cancelar","tplEmpty":"Nenhum modelo personalizado - os padrão são usados.","tplReset":"Restaurar padrão","tplPlaceholder":"Texto do modelo","tourReplay":"Ver o tour novamente","tourReplayDesc":"O tour volta na próxima página em que o overlay for injetado.","hotkeyHidePins":"Tecla de ocultar pins","reservedKey":"\"{k}\" é reservado pelo navegador ou pelo app e nunca chega à página.","supportTitle":"Dar estrela ao projeto no GitHub","supportMessage":"Se o overlay te poupa tempo, uma ⭐ no GitHub leva segundos e ajuda outras pessoas a encontrá-lo.","starAction":"Dar uma estrela","supportThanks":"Obrigado! Cada estrela ajuda o projeto a chegar em mais pessoas.","supportDismiss":"Dispensar","update.title":"Atualizações","update.checking":"Verificando atualizações…","update.current":"Você já tem a versão mais recente.","update.available":"A versão {version} está disponível.","update.installing":"Instalando {version}…","update.restart":"A versão {version} está instalada. Reinicie o harness para concluir.","update.manual":"A versão {version} está disponível. Esta cópia não foi instalada pelo npm; atualize em Settings → Plugins.","update.failed":"Falha ao verificar atualizações: {error}","update.version":"Versão {version}","update.check":"Verificar atualizações","update.install":"Atualizar agora","update.notes":"Notas da versão","update.whatsNew":"Novidades","whatsNew.title":"Novidades da versão {version}","whatsNew.close":"Fechar","whatsNew.star":"Gostando do Redline? ","whatsNew.starLink":"Deixe uma estrela no GitHub","whatsNew.starDismiss":"Não perguntar novamente","support.star":"⭐","support.thanks":"Obrigado! Cada estrela ajuda o projeto a chegar em mais pessoas.","alignCenter":"Alinhar ao centro","alignJustify":"Justificar","alignLeft":"Alinhar à esquerda","alignRight":"Alinhar à direita","all":"Todos","annotationFallback":"Anotação","annotationPinLabel":"Pin de anotação","applyFix":"Aplicar e fixar","attachSpacing":"Espaçamento da caixa","auditCheckAlt":"Texto alt ausente na imagem","auditCheckContrast":"Contraste de texto baixo","auditCheckName":"Nome acessível ausente","auditCheckOverflow":"Overflow horizontal","auditCheckTargetSize":"Alvo de toque pequeno demais","auditClean":"Nenhum problema nesta categoria","auditCleanHint":"Todos os elementos analisados passaram nesta verificação.","auditFixOverflowSummary":"Conter overflow de {excess} ({after})","auditFixPropSummary":"Corrigir {prop}: {before} → {after}","auditFixTargetSummary":"Redimensionar alvo {before} → ≥{after}","auditLiveFixComment":"Correção ao vivo de A11y ({check}): {detail}","auditMeasured":"Medido {val}","auditScanningProgress":"Analisando DOM… {p}%","auditTabAlt":"Alt","auditTabOverflow":"Overflow","auditTabTarget":"Alvo","auditTitle":"Auditoria de A11y e Overflow","back":"Voltar","borderRadius":"Borda e Raio","boxScrubHint":"{prop} — arraste para a esquerda/direita para ajustar ou clique para digitar","cancel":"Cancelar","cancelRevert":"Cancelar e reverter","capturedPinContextAlt":"Contexto capturado do pin","close":"Fechar","composerTitle":"Nova nota Redline","confirmPin":"Confirmar e fixar","copiedCss":"Patch CSS copiado","copiedSelector":"Seletor copiado","cssChangesCount":"{n} alteração(ões) de CSS","delete":"Excluir","deletedPinToast":"Pin #{n} excluído","dictate":"Ditado por voz","dimensions":"Dimensões","directText":"Conteúdo de texto","dragDock":"Arraste para mover a barra · Duplo clique para centralizar","dragDockBrand":"Redline Atelier · Arraste para mover","dragDrawDock":"Arraste para mover a barra de desenho · Duplo clique para centralizar","drawColorAmber":"Âmbar","drawColorBlue":"Cobalto","drawColorGreen":"Esmeralda","drawColorPurple":"Violeta","drawColorRed":"Vermelhão","drawColorWhite":"Giz","drawDockMoveAria":"Mover barra de desenho","drawSelect":"Selecionar e ajustar pontos","drawStudioAria":"Estúdio de desenho vetorial","drawWidthBold":"Grossa","drawWidthMed":"Média","drawWidthThin":"Fina","duplicate":"Duplicar pin","duplicatedPinToast":"Duplicado como Pin #{n}","editNote":"Editar comentário","elevationShadow":"Sombra e elevação","fixAndPin":"Corrigir e fixar","groupConfirm":"Comentar em {n}","groupedElementsCount":"{n} elementos agrupados","groupNoteTitle":"Feedback em grupo","hintAdjust":"Clique em um elemento para inspecionar Box Model, Tokens e CSS","hintAudit":"Revise contraste, texto alt, alvos de toque e overflow","hintComment":"Clique em qualquer elemento para fixar um pin · Segure Alt para medir","hintDraw":"Rabiscos vetoriais · Segure Shift para ângulo de 15° · Esc sai","hintGroup":"Selecione vários elementos e anote todos juntos","hintRuler":"Passe o mouse para inspecionar Margin, Padding e Flex Gaps","hintViewport":"Largura de preview ativa","imgScaleDownscaled":"reduzida","imgScaleUpscaled":"ampliada","imgTelemetryLine":"Natural {nw}×{nh} · Renderizada {rw}×{rh}{scale}","inspect":"Inspecionar","jump":"Ir até","layoutFlow":"Layout e fluxo","ledgerEmpty":"Nenhum pin nesta visualização","ledgerEmptyHint":"Pressione C para anotar um elemento ou V para gravar edições de CSS ao vivo.","ledgerTitle":"Registro de pins","linkMarginSides":"Vincular todos os lados da margem","linkPaddingSides":"Vincular todos os lados do padding","liveFixApplied":"Correção ao vivo aplicada ({prop}) · Pin #{n}","modeAdjust":"Bancada de estilos","modeAudit":"Auditoria A11y","modeComment":"Comentar","modeDraw":"Estúdio de desenho","modeGroup":"Agrupar","next":"Próximo","noPropMatches":"Nenhuma propriedade CSS encontrada","note":"Nota de feedback","open":"Abertos","pastedReferenceAlt":"Referência colada","pause":"Pausar","pinAriaLabel":"Pin {n}: {label}","pinKindComment":"comentário","pinKindGroup":"grupo","pinKindStyle":"estilo","pinNumberLabel":"Pin #{n}","pinSaved":"Pin #{n} enviado ao agente","pinWord":"Pin","pinsCount":"{n} pins","play":"Reproduzir","previewFix":"Pré-visualizar correção","primaryToolsAria":"Ferramentas principais","redo":"Refazer","removeImage":"Remover imagem","rescan":"Reanalisar","reset":"Restaurar","resolve":"Resolver","resolvedStatus":"Resolvido","ruler":"Régua óptica","save":"Salvar","scrubMarginHint":"Arraste para a esquerda/direita para ajustar todas as margens","scrubPaddingHint":"Arraste para a esquerda/direita para ajustar todos os paddings","searchProps":"Filtrar propriedades (ex: padding, radius, shadow)…","sendPin":"Enviar pin","sendSketch":"Enviar rascunho","sketchSent":"Rascunho enviado ao agente","skip":"Pular","spotlight":"Alternar destaque de foco","styleAdjustedComment":"{n} propriedade(s) de estilo ajustada(s)","styleInspectionNote":"Nota de inspeção de estilo","styleNotePlaceholder":"Nota opcional para o agente…","styleWorkbench":"Bancada de estilos","surfaceColor":"Cores e tokens","tabLayout":"Layout","tabTypeFx":"Tipo e FX","tabVisual":"Visual","tfScale":"Escala","themeChanged":"Tema: {name}","themeNameDark":"Obsidian Studio","themeNameHc":"Alto Contraste AAA","themeNameLight":"Alabaster Paper","tmplContrastLabel":"Corrigir contraste","tmplContrastText":"Aumentar o contraste do texto para passar em WCAG AA (4.5:1+).","tmplCopyLabel":"Refinar texto","tmplCopyText":"Encurtar e esclarecer este texto para facilitar a leitura rápida.","tmplMobileLabel":"Quebra mobile","tmplMobileText":"Verificar quebra de linha no mobile e evitar overflow horizontal.","tmplSpacingLabel":"Ajustar espaçamento","tmplSpacingText":"Ajustar o padding e o alinhamento aqui para combinar com o ritmo ao redor.","toggleOff":"Desligado","toggleOn":"Ligado","toolAudit":"Auditoria de A11y e Overflow da página","toolbarAria":"Barra de ferramentas Redline Atelier","toolGroup":"Grupo de múltiplos elementos","toolLedger":"Registro de pins","toolRuler":"Régua óptica de Box-Model","toolThemeCycle":"Tema: {theme} (clique para alternar)","tourAgentHandoff":"ENTREGA AO AGENTE","tourAppliedBadge":"Aplicado ✓","tourBoxModelStudio":"ESTÚDIO BOX-MODEL","tourCssBeforeAfter":"CSS ANTES → DEPOIS","tourDialogLabel":"Tour do produto Redline Atelier","tourDomMeta":"DOM + Screenshot 2x","tourDragScrub":"Arraste para ajustar","tourKicker1":"01 / APONTE E ANOTE","tourKicker2":"02 / ESTÚDIO BOX-MODEL","tourKicker3":"03 / A11Y AO VIVO E VETOR 3 PONTOS","tourKicker4":"04 / ILHA MAGNÉTICA E ENTREGA","tourLiveAudit":"AUDITORIA A11Y AO VIVO","tourLiveElement":"ELEMENTO AO VIVO","tourMagneticSnap":"ENCAIXE MAGNÉTICO","tourMockCta":"Atualizar plano","tourMockSub":"Redlines e diffs ilimitados no navegador","tourSampleBilling":"Resumo de faturamento trimestral","tourSampleCanvasLabel":"Elevar contraste AA+","tourSampleNote":"Aumentar contraste do botão e raio para 12px","tourSentBadge":"Enviado ao agente","tourStart":"Começar a revisar","tourStep1Desc":"Pressione C para mirar elementos reais do DOM, dite ou digite o feedback e envie seletor + captura 2× direto para seu agente de código.","tourStep1Title":"Aponte para qualquer elemento e solte um pin numerado","tourStep2Desc":"Pressione V para abrir a Bancada de Estilos — arraste diretamente sobre Margin/Padding para ajustar pixels em tempo real e gerar diffs CSS exatos.","tourStep2Title":"Arraste para ajustar espaçamentos e edite diffs CSS ao vivo","tourStep3Desc":"Clique em Corrigir e fixar na Auditoria (A) para aplicar contraste ao vivo na página, ou pressione D para setas curvas de 3 pontos e texto direto no canvas.","tourStep3Title":"Aplique correções de A11y ao vivo e desenhe no canvas","tourStep4Desc":"Arraste a barra flutuante com preview fosco para qualquer borda da tela e gerencie cada pin, correção e rascunho no Registro de Pins (L).","tourStep4Title":"Encaixe a ilha onde quiser e envie JSON limpo","tourSyncedBadge":"SINCRONIZADO","tourTab1":"01 Pin","tourTab2":"02 Estilo","tourTab3":"03 A11y e Desenho","tourTab4":"04 Barra e Agente","tourTimeline":"Linha do tempo do preview","tourTryAudit":"Abrir Auditoria A11y (A)","tourTryLedger":"Abrir Registro de Pins (L)","tourTryPin":"Testar Modo Pin (C)","tourTryStyle":"Testar Bancada de Estilos (V)","tourVectorText":"VETOR 3 PONTOS E TEXTO","transformFx":"Transformações FX","tweakStyle":"Ajustar CSS","typography":"Tipografia","visualBoxModel":"Box Model interativo","vpDesktop":"Desktop","vpLaptop":"Notebook","vpMobile":"Celular","vpTablet":"Tablet","componentStack":"Pilha de componentes","copiedSource":"Origem copiada","copySource":"Copiar origem","sourceLocation":"Código-fonte","baselineCapturedToast":"Snapshot de baseline salvo","baselinesReadyToast":"{n} baseline(s) pronto(s) para comparar","diffAccept":"Aceitar","diffAcceptTitle":"Confirmar correção e limpar baseline","diffAcceptedToast":"Correção validada · baseline limpo","diffAfterLabel":"Depois · Ao vivo","diffBeforeAlt":"Snapshot de baseline Antes","diffBeforeLabel":"Antes","diffBlink":"Antes","diffBlinkHint":"Alternar snapshot Antes completo (Espaço)","diffCompare":"Comparar","diffCompareBeforeAfter":"Comparar Antes / Depois","diffComputing":"Analisando…","diffEmptyHint":"Crie um pin ou ajuste de estilo para salvar um snapshot Antes automaticamente. Ao recarregar, compare Antes e Depois ao vivo.","diffEmptyTitle":"Nenhum baseline salvo ainda","diffExactMatch":"0,0% igual","diffFollowUp":"Nota","diffFollowUpTitle":"Adicionar nova nota neste elemento","diffModeOnion":"Onion","diffModePixel":"Diff","diffModeSplit":"Split","diffModesAria":"Modos de comparação","diffNoBaselines":"Nenhum baseline salvo nesta página ainda","diffOpacityAria":"Opacidade do baseline","diffRescan":"Recalcular diff de pixels","diffShort":"Diff","diffTabBaselines":"Diffs","diffTargetMissing":"Elemento não encontrado nesta página","diffTitle":"Diff Visual Antes / Depois","toolVisualDiff":"Diff Visual Antes / Depois ({n} baseline)","reproTool":"Repro","toolReproTitle":"Gravar Micro-Repro de Bug (3–8s + Trace)","reproDurationAria":"Duração do clipe","reproLiveAct":"{n} ações","reproTabClipTitle":"Opcionalmente gravar clipe de vídeo da aba","reproClipOn":"Vídeo ON","reproAddClip":"+ Vídeo","reproStopAttach":"Parar e Anexar","modeReproPick":"Anexar Repro","hintReproPick":"Clique em qualquer elemento para anexar o micro-repro · Esc cancela","reproAttachBtn":"Gravar Repro","reproRerecord":"Gravar novamente","reproRemove":"Remover micro-repro","reproCopyTrace":"Copiar timeline do repro","reproCopied":"Timeline do micro-repro copiada","reproModeClip":"Vídeo + Trace","reproModeFrames":"Frames + Trace","reproModeTrace":"Trace","reproStatActions":"{n} ações","reproStatDom":"{n} DOM","reproStatErrors":"{n} erros","reproStatNet":"{n} 4xx/5xx","reproKeyframeAlt":"Keyframe capturado do repro","reproSignalsTitle":"Sinais detectados","reproFilterIssues":"Erros e Rede","reproFilterActions":"Ações","reproTimelineEmpty":"Nenhum evento neste filtro.","reproAutoComment":"Micro-repro de bug ({s}s · {act} ações, {err} erros, {net} 4xx/5xx)","reproCapturedToast":"Repro de {s}s capturado · {act} ações, {err} erros, {net} 4xx/5xx","reproPickTargetToast":"{summary} — clique em um elemento para anexar","reproCancelledToast":"Micro-repro cancelado","reproClipStartedToast":"Gravação de vídeo da aba ativa","reproClipFallbackToast":"Vídeo da aba pulado · capturando trace de interações e keyframes","toolReference":"Figma / Reference Overlay (Onion-Skin)","modeRefSnap":"Alinhar Mockup","hintRefSnap":"Clique em qualquer elemento para alinhar o mockup sobre ele · Esc cancela","refTitle":"Reference Overlay","refSubtitle":"Onion-Skin · Mockup Figma / Design","refDropTitle":"Cole (Ctrl+V), arraste ou escolha o mockup","refDropHint":"PNG, WebP, JPEG ou SVG · Confira alinhamento pixel a pixel sobre a página","refDropActive":"Solte o mockup de design para montar o Onion-Skin","refSamplesLabel":"Specs Figma de demonstração","refInvalidImage":"Não foi possível ler a imagem — cole ou arraste PNG, JPEG, WebP ou SVG","refLoaded":"Referência carregada ({w}×{h}) · Arraste ou mova com as setas","refAligned":"Mockup alinhado ao elemento","refRemoved":"Reference overlay removido","refToggleVis":"Mostrar / ocultar mockup","refReplace":"Trocar imagem","refRemove":"Remover mockup","refLocked":"Travado (Click-Through)","refUnlocked":"Destravado (Mover / Escala)","refAnnotate":"Anotar Divergência","refAnnotateHint":"Referência travada · Clique em qualquer elemento desalinhado para criar um pin","refOpacity":"Opacidade","refScale":"Escala","refFitWidth":"Ajustar","refModeOnion":"Onion","refModeDiff":"Diff","refModeMultiply":"Multiply","refSplit":"Cortina","refSplitPos":"Posição da cortina","refSplitCurtain":"Divisão","refBlendAria":"Modo de mesclagem","refAnchorScroll":"Fixo na Página","refAnchorFixed":"Fixo na Tela","refSnapTitle":"Clique em um elemento da página para alinhar o mockup sobre ele","refSnapElement":"Alinhar ao Elemento","refNudgeHint":"Setas movem 1px · Shift+Setas 10px quando destravado","refContextLabel":"Alinhamento Figma / Referência","refDetachContext":"Remover contexto da referência","refAutoComment":"Divergência de alinhamento vs {name}: {summary}","simStatesAria":"Forçar estados interativos","simMatchedRules":"{n} regra(s) CSS encontrada(s)","simNoMatchedRules":"0 regras CSS encontradas","simFocusRingOk":"Anel de foco","simFocusRingMissing":"Sem anel de foco visível (WCAG 2.4.7)","simForceStateAria":"Forçar estado :{state}","simSchemeDark":"Escuro","simSchemeLight":"Claro","simSchemeAuto":"Escuro/Claro","simSchemeAutoOpt":"Auto","simSchemeCycleHint":"Alternar esquema de cor da página (Auto → Escuro → Claro)","simZoom200Short":"Zoom 200%","simZoomHint":"Testar WCAG 1.4.4 Redimensionamento / Zoom 200%","simTextSpacingShort":"WCAG 1.4.12","simTextSpacingHint":"Testar WCAG 1.4.12 Espaçamento de Texto (linha 1.5×, letra 0.12em, palavra 0.16em)","styleStateNote":"Inspeção de estado ({state})","simClippedShort":"{n} cortado(s)","simRibbonTag":"Sim. Estado","simStudioTitle":"Estados & Simulador WCAG","simColorSchemeLabel":"Esquema de Cor da Página","simSchemeRulesApplied":"{n} regra(s) @media nativa(s) ativa(s)","simSchemeTokenApplied":"color-scheme e tema raiz ativos","simZoomLabel":"Zoom / Reflow","simTextSpacingTitle":"Espaçamento de Texto (WCAG 1.4.12)","simReducedMotionTitle":"Movimento Reduzido","simReflowIssues":"{c} cortado(s) · {x}px overflow horiz.","simReflowClean":"Reflow limpo · 0 cortados","simOpenAudit":"Auditoria A11y","simResetToast":"Simulações de estado da página redefinidas","simPinContextLabel":"Estado Simulado","auditCheckClipping":"Texto cortado (WCAG 1.4.4 / 1.4.12)","dockMoreToolsTitle":"Mais Ferramentas"},"es":{"pickHint":"Haz clic en cualquier elemento para adjuntar un prompt · Esc cancela","adjustHint":"Haz clic en un elemento para ajustar · Esc cancela","commentTool":"Comentar","commentTitle":"Comentar","adjustTool":"Ajustar","adjustTitle":"Ajustar","composerPlaceholder":"¿Qué debería cambiar aquí?","sendTitle":"Guardar anotación (Enter)","shotOn":"Captura adjunta","composerClose":"Cerrar y cancelar el comentario","pasteTooLarge":"Imagen demasiado grande (máx. 4 MB)","pasteRemove":"Quitar imagen adjunta","charCountHint":"Se recomiendan hasta 300 caracteres","undo":"Deshacer","pseudoElement":"Elemento","cssPastedApplied":"{n} ajustes aplicados","cssPastedIgnored":"{n} valores ignorados","eyedropper":"Elegir un color de la página","eyedropperPickHint":"Toma una muestra de color de la captura (aprox.) · Esc cancela","eyedropperFail":"No se pudo capturar la página para elegir un color","templatesLabel":"Plantillas","templateAlignDesign":"Alinear con el diseño","templateReduceSpacing":"Reducir espaciado","templateIncreaseContrast":"Aumentar contraste","templateFixOverflow":"Corregir desbordamiento","templateExplainWhy":"Explicar por qué esto es un problema","attachesTo":"se adjunta al chat de la sesión","savedHint":"Guardado. Usa Enviar en la tarjeta encima del compositor para despachar","saveFailed":"Error al guardar: ","editComment":"Editar el comentario…","saveEdit":"Guardar edición","resolved":"Resolver","reopen":"Reabrir","del":"Eliminar","pinStale":"Objetivo no encontrado. El pin está obsoleto. Arrastra el marcador para reanclarlo.","ambiguousSelectorWarning":"Este selector coincide con {n} elementos en la página.","ambiguousSelectorDetail":"Selector: {selector}","focusMode":"Enfoque","focusModeExit":"Salir del enfoque","focusModeActive":"Enfocando: {label}. Pulsa Esc para salir.","focusModeDismiss":"Cerrar modo de enfoque","duplicatePin":"Duplicar","duplicateHint":"Haz clic en un elemento para duplicar este pin. Pulsa Esc para cancelar.","duplicateDone":"Pin duplicado.","pinDimensions":"Dimensiones","ancestorTrail":"Haz clic en un ancestro para reanclar","copyCss":"Copiar CSS","cssCopied":"CSS copiado al portapapeles","cssCopyFailed":"No se pudo copiar el CSS","copySelector":"Copiar selector","selectorCopied":"Selector copiado","tokenSuggestions":"Tokens de diseño","a11yTitle":"Accesibilidad","imgDetails":"Detalles de la imagen","unitToggle":"Alternar px / rem","viewportCustomHint":"200–4000 px","viewportCustomAdd":"Guardar ancho personalizado","viewportCustomInvalid":"El ancho debe estar entre 200 y 4000 px","dictateTitle":"Dictar el comentario","dictateListening":"Escuchando…","dictateDenied":"Se denegó el acceso al micrófono","dictateError":"Error en el dictado","dictateUnsupported":"El dictado no es compatible con este navegador","tourSkip":"Omitir","tourNext":"Siguiente","tourFinish":"Finalizar","tourComment":"Modo comentario: apunta a cualquier elemento y escribe qué debe cambiar.","tourAdjust":"Modo ajuste: edita estilos en vivo con deshacer y rehacer.","tourDraw":"Modo dibujo: dibuja sobre la página con pincel y borrador.","tourSend":"Envía el comentario y el contador de pendientes aparecerá aquí hasta que el agente lo resuelva.","imgDetailsFormat":"Formato","imgDetailsSize":"Natural → renderizado","imgDetailsUpscaled":"Servida más pequeña que lo mostrado ({p}% más grande)","imgDetailsDownscaled":"Servida más grande que lo mostrado ({p}% más pequeña)","imgDetailsAltMissing":"Falta el atributo alt","a11yContrast":"Contraste de texto","a11yAccessibleName":"Nombre accesible","a11yImgAlt":"Alt de imagen","a11yRole":"Rol","a11yTargetSize":"Tamaño del objetivo","a11yPass":"Correcto","a11yFail":"Error","a11yWarn":"Aviso","a11yUnknown":"Desconocido","a11yNotApplicable":"n/d","a11yFixApply":"Aplicar","a11yFixDiscard":"Descartar","a11yFixContrastProposal":"Contraste {before} → {after} (relación {ratioBefore} → {ratioAfter})","a11yFixAltProposal":"Texto alternativo: {value}","a11yFixApplied":"Corrección aplicada.","a11yFixDiscarded":"Corrección descartada.","pinDeleted":"Anotación eliminada.","a11yNoAutoFix":"No hay corrección automática para esta comprobación.","a11yFixContrastUnavailable":"Este fondo no puede alcanzar un contraste de 4.5:1. Cambia el fondo.","auditFixComment":"Corrección de accesibilidad (contraste de texto)","auditFixCommentAlt":"Corrección de accesibilidad (texto alt de imagen)","groupBtn":"Agrupar","groupHint":"Haz clic en los elementos para agrupar y pulsa Enter","groupCreated":"Grupo creado","viewportLabel":"Ancho de vista previa","viewportReset":"Ancho completo","rulerOnTitle":"Regla activada: mantén Alt para medir","rulerOffTitle":"Regla desactivada","rulerAria":"Regla","rulerAnchorHint":"Mantén Alt y pasa el cursor para medir · C comenta · Esc limpia","rulerMeasureSuffix":"Alt para medir","rulerParent":"Padre","rulerSpacingTitle":"No enviar el espaciado","rulerSpacingAria":"Quitar espaciado","inspectorStates":"Estados","quality":"Calidad de captura","qualityDesc":"Calidad JPEG y tamaño máximo de los recortes","qualityLight":"Ligera","qualityStandard":"Estándar","qualityHigh":"Alta","timeout":"Tiempo límite de captura (s)","timeoutDesc":"Segundos antes de que una captura lenta use recorte simplificado. 0 espera sin límite.","captureRunning":"Capturando la página…","captureSimplified":"Capturando sin imágenes…","captureCancel":"Cancelar","captureTimeoutFallback":"La captura tardó demasiado; probando sin imágenes","captureTimeoutFailed":"La captura no terminó a tiempo","auditCancel":"Cancelar","auditPartial":"Resultados parciales; la auditoría fue interrumpida","auditLimit":"Límite de elementos auditados","auditLimitDesc":"Máximo de elementos comprobados por la auditoría de página (50 a 2000)","drawDock":"Posición de la barra de dibujo","drawDockDesc":"Dónde se acopla la barra de herramientas de dibujo","drawDockLeft":"Izquierda (vertical)","drawDockTop":"Arriba (horizontal)","drawDockRight":"Derecha (vertical)","drawDockBottom":"Abajo (encima de la barra principal)","toolbarDock":"Posición de la barra principal","toolbarDockDesc":"Dónde se acopla la barra de herramientas principal","toolbarHide":"Ocultar barra principal","toolbarHideDesc":"Contraer la barra en una pequeña pestaña","mainToolbarDock":"Posición de la barra principal","mainToolbarDockDesc":"Dónde se acopla la barra de herramientas principal","mainToolbarDockBottomLeft":"Inferior izquierda","mainToolbarDockBottomCenter":"Inferior centro","mainToolbarDockBottomRight":"Inferior derecha","mainToolbarDockTopLeft":"Superior izquierda","mainToolbarDockTopCenter":"Superior centro","mainToolbarDockTopRight":"Superior derecha","mainToolbarHide":"Ocultar barra principal","mainToolbarHideDesc":"Contraer la barra en una pequeña pestaña","inspectorFilterPlaceholder":"Filtrar propiedades","inspectorFilterNoResults":"Ninguna propiedad coincide con este filtro","inspectorFilterClear":"Limpiar filtro","viewPending":"Ver anotaciones pendientes","sendNow":"Enviar anotaciones al agente ahora","sendBtn":"Enviar","discard":"Descartar anotaciones","removePin":"Quitar este pin","noComment":"(sin comentario)","panelClose":"Cerrar (descarta la vista previa)","commentOptional":"Comentario (opcional cuando hay ajustes)","cancelBtn":"Cancelar","confirmBtn":"✓ Confirmar","resetPrefix":"Restaurar · ","dragHint":"arrastra para ajustar","presets":"preajustes","linkOn":"Desvincular valores","linkOff":"Vincular valores","rawHint":"valor bruto (sintaxis CSS)","adjustSaved":"Ajustes guardados. Se adjuntan a tu próximo prompt.","deliveredToast":"Anotaciones enviadas al agente con tu mensaje","secText":"Texto","secFill":"Relleno","secTypography":"Tipografía","secSize":"Tamaño y diseño","secSpacing":"Espaciado","secBorder":"Borde","secConstraints":"Restricciones y posición","secEffects":"Efectos","sizeWH":"Ancho × Alto","marginQ":"Margen","paddingQ":"Relleno interior","radiusQ":"Radio de borde","styleBold":"Negrita","styleItalic":"Cursiva","styleUnderline":"Subrayado","shadowSX":"Desplazamiento X","shadowSY":"Desplazamiento Y","shadowBlur":"Desenfoque","shadowSpread":"Expansión","shadowColor":"Color","shadowInset":"Interior","tfTX":"Mover X","tfTY":"Mover Y","tfSX":"Escala X","tfSY":"Escala Y","tfRot":"Rotar","alignL":"I","alignC":"C","alignR":"D","alignJ":"J","prop.color":"Color del texto","prop.background-color":"Fondo","prop.opacity":"Opacidad","prop.font-family":"Fuente","prop.font-weight":"Peso","prop.font-style":"Estilo de fuente","prop.font-size":"Tamaño de fuente","prop.line-height":"Altura de línea","prop.letter-spacing":"Espaciado entre letras","prop.text-align":"Alineación","prop.text-decoration":"Decoración","prop.text-transform":"Mayúsculas","prop.width":"Ancho","prop.height":"Alto","prop.min-width":"Ancho mín.","prop.max-width":"Ancho máx.","prop.min-height":"Alto mín.","prop.max-height":"Alto máx.","prop.display":"Visualización","prop.position":"Posición","prop.top":"Arriba","prop.right":"Derecha","prop.bottom":"Abajo","prop.left":"Izquierda","prop.z-index":"Capa","prop.flex-direction":"Dirección flex","prop.flex-wrap":"Ajuste flex","prop.justify-content":"Justificar contenido","prop.align-items":"Alinear elementos","prop.align-content":"Alinear contenido","prop.gap":"Separación","prop.row-gap":"Separación de filas","prop.column-gap":"Separación de columnas","prop.overflow":"Desbordamiento","prop.margin-top":"Margen superior","prop.margin-right":"Margen derecho","prop.margin-bottom":"Margen inferior","prop.margin-left":"Margen izquierdo","prop.padding-top":"Padding superior","prop.padding-right":"Padding derecho","prop.padding-bottom":"Padding inferior","prop.padding-left":"Padding izquierdo","prop.border-width":"Grosor de borde","prop.border-style":"Estilo de borde","prop.border-color":"Color de borde","prop.border-radius":"Radio de borde","prop.box-shadow":"Sombra","prop.transform":"Transformación","drawTool":"Dibujar","drawTitle":"Lienzo libre","drawHint":"Dibuja sobre la página. Esc para salir.","drawBrush":"Pincel","drawErase":"Borrar","drawText":"Texto","drawRect":"Rectángulo","drawCircle":"Elipse","drawArrow":"Flecha","drawClear":"Borrar dibujos","drawExit":"Salir del lienzo","drawBlack":"Negro","drawRed":"Rojo, para correcciones","drawBlue":"Azul, para destacar","drawGreen":"Verde","drawShapes":"Formas","drawLine":"Línea","drawStep":"Paso","drawUndo":"Deshacer","drawRedo":"Rehacer","adjustUndo":"Deshacer","adjustRedo":"Rehacer","drawSend":"Añadir al chat","drawColor":"Color","drawWidth":"Grosor","drawThin":"Fino","drawMedium":"Medio","drawThick":"Grueso","drawSentHint":"Añadido al chat. Se enviará con tu próximo mensaje.","drawShotFail":"No se pudo capturar la pantalla","drawWhite":"Blanco","eyeTitle":"Mostrar/ocultar pines","statusTitle":"Live Review activo","toolbarMoveTitle":"Mover barra (arrastra o haz clic para acoplar · doble clic para restablecer)","toolbarMoveAria":"Mover barra","toolbarHiddenTitle":"Mostrar barra","toolbarHideTitle":"Ocultar barra","toolbarDockedToast":"Barra acoplada: {position}","pendingTitle":"Anotaciones esperando tu próximo prompt en el chat","pendingCount":"{n} pendiente(s)","restoredPins":"Redline: {n} pin(es) restaurado(s)","a11yAuditPage":"Auditoría de accesibilidad de la página","a11yAuditScanned":"Analizados {scanned} elementos, {findings} hallazgos","a11yAuditNoIssues":"No se encontraron problemas de accesibilidad en los elementos analizados.","a11yAuditGroupContrast":"Contraste","a11yAuditGroupName":"Nombre accesible","a11yAuditGroupAlt":"Alt de imagen","a11yAuditGroupRole":"Rol","a11yAuditGroupTargetSize":"Tamaño del objetivo","a11yAuditGroupOverflow":"Desbordamiento horizontal","a11yAuditIssuesCount":"{n} problemas","title":"Apunta a elementos de la página — el agente corrige el código","lang":"Idioma","langDesc":"Idioma del overlay y de la tarjeta en el chat. Automático sigue a la app.","auto":"Automático (seguir la app)","theme":"Tema","themeDesc":"Apariencia del overlay en la página","themeDark":"Oscuro","themeLight":"Claro","themeContrast":"Alto contraste","hotkeys":"Atajos","hotkeyComment":"Tecla del modo comentario","hotkeyAdjust":"Tecla del modo ajuste","hotkeyDraw":"Tecla del modo dibujo","capture":"Haz clic aquí y pulsa una tecla","duplicateKey":"Ese atajo ya está usado por otro modo. Elige otro.","screenshot":"Captura de pantalla","screenshotDesc":"Adjunta una captura recortada de la región marcada con cada pin","pad":"Margen de contexto (px)","links":"Proyecto","repo":"Repositorio en GitHub","issues":"Informar de un problema","saveError":"No se guardaron los ajustes","notLoaded":"No se pudieron leer los ajustes del servicio, así que no se modificaron","unreachable":"Servicio Redline inaccesible","savedNote":"Guardado","panelDrag":"Arrastra para mover · doble clic para restablecer","tplTitle":"Plantillas de comentario","tplDesc":"Mensajes en un clic para el compositor. Los cambios se aplican al guardar.","tplAdd":"Añadir plantilla","tplEdit":"Editar","tplRemove":"Quitar","tplSave":"Guardar","tplCancel":"Cancelar","tplEmpty":"Sin plantillas personalizadas: se usan las integradas.","tplReset":"Restaurar predeterminadas","tplPlaceholder":"Texto de la plantilla","tourReplay":"Mostrar el recorrido de nuevo","tourReplayDesc":"El recorrido aparecerá en la próxima página donde se inyecte el overlay.","hotkeyHidePins":"Tecla para ocultar pines","reservedKey":"\"{k}\" está reservada por el navegador o la app y nunca llega a la página.","supportTitle":"Dar estrella al proyecto en GitHub","supportMessage":"Si el overlay te ahorra tiempo, una ⭐ en GitHub toma segundos y ayuda a otros a encontrarlo.","starAction":"Dar estrella en GitHub","supportThanks":"¡Gracias! Cada estrella ayuda a que el proyecto llegue a más personas.","supportDismiss":"Descartar","update.title":"Actualizaciones","update.checking":"Buscando actualizaciones…","update.current":"Tienes la última versión.","update.available":"La versión {version} está disponible.","update.installing":"Instalando {version}…","update.restart":"La versión {version} está instalada. Reinicia el harness para terminar.","update.manual":"La versión {version} está disponible. Esta copia no se instaló desde npm; actualízala en Ajustes → Complementos.","update.failed":"Error al buscar actualizaciones: {error}","update.version":"Versión {version}","update.check":"Buscar actualizaciones","update.install":"Actualizar ahora","update.notes":"Notas de la versión","update.whatsNew":"Novedades","whatsNew.title":"Novedades en {version}","whatsNew.close":"Cerrar","whatsNew.star":"¿Te gusta Redline? ","whatsNew.starLink":"Dale una estrella en GitHub","whatsNew.starDismiss":"No volver a preguntar","support.star":"⭐","support.thanks":"¡Gracias! Cada estrella ayuda a que el proyecto llegue a más personas.","alignCenter":"Alinear al centro","alignJustify":"Justificar","alignLeft":"Alinear a la izquierda","alignRight":"Alinear a la derecha","all":"Todos","annotationFallback":"Anotación","annotationPinLabel":"Pin de anotación","applyFix":"Aplicar y fijar","attachSpacing":"Espaciado de caja","auditCheckAlt":"Falta texto alt en la imagen","auditCheckContrast":"Contraste de texto bajo","auditCheckName":"Falta nombre accesible","auditCheckOverflow":"Desbordamiento horizontal","auditCheckTargetSize":"Objetivo táctil demasiado pequeño","auditClean":"Sin problemas en esta categoría","auditCleanHint":"Todos los elementos analizados superaron esta comprobación.","auditFixOverflowSummary":"Contener desborde de {excess} ({after})","auditFixPropSummary":"Corregir {prop}: {before} → {after}","auditFixTargetSummary":"Redimensionar objetivo {before} → ≥{after}","auditLiveFixComment":"Corrección A11y en vivo ({check}): {detail}","auditMeasured":"Medido {val}","auditScanningProgress":"Analizando DOM… {p}%","auditTabAlt":"Alt","auditTabOverflow":"Desborde","auditTabTarget":"Objetivo","auditTitle":"Auditoría A11y y desbordamiento","back":"Atrás","borderRadius":"Borde y radio","boxScrubHint":"{prop} — arrastra izquierda/derecha para ajustar, clic para escribir","cancel":"Cancelar","cancelRevert":"Cancelar y revertir","capturedPinContextAlt":"Contexto capturado del pin","close":"Cerrar","composerTitle":"Nueva nota Redline","confirmPin":"Confirmar y fijar","copiedCss":"Parche CSS copiado","copiedSelector":"Selector copiado","cssChangesCount":"{n} cambio(s) de CSS","delete":"Eliminar","deletedPinToast":"Pin #{n} eliminado","dictate":"Dictado por voz","dimensions":"Dimensiones","directText":"Contenido de texto","dragDock":"Arrastra para mover la barra · Doble clic para centrar","dragDockBrand":"Redline Atelier · Arrastra para mover","dragDrawDock":"Arrastra para mover la barra de dibujo · Doble clic para centrar","drawColorAmber":"Ámbar","drawColorBlue":"Cobalto","drawColorGreen":"Esmeralda","drawColorPurple":"Violeta","drawColorRed":"Bermellón","drawColorWhite":"Tiza","drawDockMoveAria":"Mover barra de dibujo","drawSelect":"Seleccionar y ajustar puntos","drawStudioAria":"Estudio de dibujo vectorial","drawWidthBold":"Grueso","drawWidthMed":"Medio","drawWidthThin":"Fino","duplicate":"Duplicar pin","duplicatedPinToast":"Duplicado como Pin #{n}","editNote":"Editar comentario","elevationShadow":"Sombra y elevación","fixAndPin":"Corregir y fijar","groupConfirm":"Comentar en {n}","groupedElementsCount":"{n} elementos agrupados","groupNoteTitle":"Comentarios del grupo","hintAdjust":"Haz clic en un elemento para inspeccionar Box Model, Tokens y CSS","hintAudit":"Revisa contraste, texto alt, áreas táctiles y desbordamiento","hintComment":"Haz clic en cualquier elemento para fijar un pin · Mantén Alt para medir","hintDraw":"Bocetos vectoriales · Mantén Shift para ángulos de 15° · Esc sale","hintGroup":"Selecciona varios elementos y anótalos juntos","hintRuler":"Pasa el cursor para ver Margin, Padding y Flex Gaps","hintViewport":"Ancho de vista previa activo","imgScaleDownscaled":"reducida","imgScaleUpscaled":"ampliada","imgTelemetryLine":"Natural {nw}×{nh} · Renderizada {rw}×{rh}{scale}","inspect":"Inspeccionar","jump":"Ir","layoutFlow":"Diseño y flujo","ledgerEmpty":"No hay pines en esta vista","ledgerEmptyHint":"Pulsa C para anotar cualquier elemento o V para grabar cambios CSS en vivo.","ledgerTitle":"Registro de pines","linkMarginSides":"Vincular todos los lados del margen","linkPaddingSides":"Vincular todos los lados del padding","liveFixApplied":"Corrección en vivo aplicada ({prop}) · Pin #{n}","modeAdjust":"Taller de estilos","modeAudit":"Auditoría A11y","modeComment":"Comentar","modeDraw":"Estudio de dibujo","modeGroup":"Agrupar","next":"Siguiente","noPropMatches":"No hay propiedades CSS coincidentes","note":"Nota de feedback","open":"Abiertos","pastedReferenceAlt":"Referencia pegada","pause":"Pausar","pinAriaLabel":"Pin {n}: {label}","pinKindComment":"comentario","pinKindGroup":"grupo","pinKindStyle":"estilo","pinNumberLabel":"Pin #{n}","pinSaved":"Pin #{n} enviado al agente","pinWord":"Pin","pinsCount":"{n} pines","play":"Reproducir","previewFix":"Previsualizar corrección","primaryToolsAria":"Herramientas principales","redo":"Rehacer","removeImage":"Quitar imagen","rescan":"Reanalizar","reset":"Restablecer","resolve":"Resolver","resolvedStatus":"Resuelto","ruler":"Regla óptica","save":"Guardar","scrubMarginHint":"Arrastra izquierda/derecha para ajustar todos los márgenes","scrubPaddingHint":"Arrastra izquierda/derecha para ajustar todos los paddings","searchProps":"Filtrar propiedades (ej. padding, radius, shadow)…","sendPin":"Enviar pin","sendSketch":"Enviar boceto","sketchSent":"Boceto enviado al agente","skip":"Omitir","spotlight":"Alternar foco destacado","styleAdjustedComment":"{n} propiedad(es) de estilo ajustada(s)","styleInspectionNote":"Nota de inspección de estilo","styleNotePlaceholder":"Nota opcional para el agente…","styleWorkbench":"Taller de estilos","surfaceColor":"Color y tokens","tabLayout":"Diseño","tabTypeFx":"Texto y FX","tabVisual":"Visual","tfScale":"Escala","themeChanged":"Tema: {name}","themeNameDark":"Obsidian Studio","themeNameHc":"Alto Contraste AAA","themeNameLight":"Alabaster Paper","tmplContrastLabel":"Mejorar contraste","tmplContrastText":"Aumentar el contraste del texto para cumplir WCAG AA (4.5:1+).","tmplCopyLabel":"Pulir texto","tmplCopyText":"Acortar y aclarar este texto para facilitar su lectura rápida.","tmplMobileLabel":"Ajuste móvil","tmplMobileText":"Comprobar el ajuste de línea en móvil y evitar desbordamiento horizontal.","tmplSpacingLabel":"Ajustar espaciado","tmplSpacingText":"Ajustar el padding y la alineación aquí para igualar el ritmo visual.","toggleOff":"No","toggleOn":"Sí","toolAudit":"Auditoría A11y y desbordamiento de página","toolbarAria":"Barra de herramientas Redline Atelier","toolGroup":"Grupo de varios elementos","toolLedger":"Registro de pines","toolRuler":"Regla óptica de Box-Model","toolThemeCycle":"Tema: {theme} (clic para cambiar)","tourAgentHandoff":"ENTREGA AL AGENTE","tourAppliedBadge":"Aplicado ✓","tourBoxModelStudio":"ESTUDIO BOX-MODEL","tourCssBeforeAfter":"CSS ANTES → DESPUÉS","tourDialogLabel":"Recorrido del producto Redline Atelier","tourDomMeta":"DOM + Captura 2x","tourDragScrub":"Arrastra para ajustar","tourKicker1":"01 / APUNTA Y ANOTA","tourKicker2":"02 / ESTUDIO BOX-MODEL","tourKicker3":"03 / A11Y EN VIVO Y VECTOR 3 PUNTOS","tourKicker4":"04 / ISLA MAGNÉTICA Y ENTREGA","tourLiveAudit":"AUDITORÍA A11Y EN VIVO","tourLiveElement":"ELEMENTO EN VIVO","tourMagneticSnap":"ANCLAJE MAGNÉTICO","tourMockCta":"Mejorar espacio","tourMockSub":"Redlines y diffs ilimitados en el navegador","tourSampleBilling":"Resumen de facturación trimestral","tourSampleCanvasLabel":"Subir contraste AA+","tourSampleNote":"Aumentar contraste del botón y radio a 12px","tourSentBadge":"Enviado al agente","tourStart":"Empezar a revisar","tourStep1Desc":"Pulsa C para fijar nodos DOM reales, dicta o escribe comentarios y envía el selector + captura 2× directamente a tu agente de código.","tourStep1Title":"Apunta a cualquier elemento y coloca un pin numerado","tourStep2Desc":"Pulsa V para abrir el Taller de Estilos: arrastra sobre Margin/Padding para ajustar píxeles en tiempo real y generar diffs CSS exactos.","tourStep2Title":"Arrastra para ajustar espaciado y edita diffs CSS en vivo","tourStep3Desc":"Haz clic en Corregir y fijar en la Auditoría (A) para aplicar contraste en vivo o pulsa D para flechas curvas de 3 puntos y texto en el lienzo.","tourStep3Title":"Aplica correcciones A11y en vivo y dibuja en el lienzo","tourStep4Desc":"Arrastra la barra flotante con vista previa translúcida a cualquier borde y gestiona cada pin, corrección y boceto en el Registro (L).","tourStep4Title":"Acopla la barra donde quieras y entrega JSON limpio","tourSyncedBadge":"SINCRONIZADO","tourTab1":"01 Pin","tourTab2":"02 Estilos","tourTab3":"03 A11y y Dibujo","tourTab4":"04 Barra y Agente","tourTimeline":"Línea de tiempo de vista previa","tourTryAudit":"Abrir Auditoría A11y (A)","tourTryLedger":"Abrir Registro de Pines (L)","tourTryPin":"Probar Modo Pin (C)","tourTryStyle":"Abrir Taller de Estilos (V)","tourVectorText":"VECTOR 3 PUNTOS Y TEXTO","transformFx":"Efectos de transformación","tweakStyle":"Ajustar CSS","typography":"Tipografía","visualBoxModel":"Box Model interactivo","vpDesktop":"Escritorio","vpLaptop":"Portátil","vpMobile":"Móvil","vpTablet":"Tableta","componentStack":"Pila de componentes","copiedSource":"Ubicación de origen copiada","copySource":"Copiar origen","sourceLocation":"Código fuente","baselineCapturedToast":"Snapshot de referencia guardado","baselinesReadyToast":"{n} referencia(s) lista(s) para comparar","diffAccept":"Aceptar","diffAcceptTitle":"Marcar corrección verificada y limpiar referencia","diffAcceptedToast":"Corrección verificada · referencia limpiada","diffAfterLabel":"Después · En vivo","diffBeforeAlt":"Captura de referencia Antes","diffBeforeLabel":"Antes","diffBlink":"Antes","diffBlinkHint":"Alternar captura Antes completa (Espacio)","diffCompare":"Comparar","diffCompareBeforeAfter":"Comparar Antes / Después","diffComputing":"Analizando…","diffEmptyHint":"Crea un pin o ajuste de estilo para guardar automáticamente una captura Antes. Al recargar, compara Antes y Después en vivo.","diffEmptyTitle":"Aún no hay referencias guardadas","diffExactMatch":"0,0% igual","diffFollowUp":"Nota","diffFollowUpTitle":"Añadir nota de seguimiento en este elemento","diffModeOnion":"Cebolla","diffModePixel":"Diff","diffModeSplit":"Dividir","diffModesAria":"Modos de comparación","diffNoBaselines":"Aún no hay referencias guardadas en esta página","diffOpacityAria":"Opacidad de referencia","diffRescan":"Recalcular diff de píxeles","diffShort":"Diff","diffTabBaselines":"Diffs","diffTargetMissing":"Elemento no encontrado en esta página","diffTitle":"Diff Visual Antes / Después","toolVisualDiff":"Diff Visual Antes / Después ({n} referencia)","reproTool":"Repro","toolReproTitle":"Grabar Micro-Repro de Bug (3–8s + Trace)","reproDurationAria":"Duración del clip","reproLiveAct":"{n} acc","reproTabClipTitle":"Grabar opcionalmente vídeo de la pestaña","reproClipOn":"Clip ON","reproAddClip":"+ Clip","reproStopAttach":"Detener y Adjuntar","modeReproPick":"Adjuntar Repro","hintReproPick":"Haz clic en cualquier elemento para adjuntar el micro-repro · Esc cancela","reproAttachBtn":"Grabar Repro","reproRerecord":"Grabar de nuevo","reproRemove":"Quitar micro-repro","reproCopyTrace":"Copiar línea de tiempo","reproCopied":"Línea de tiempo copiada","reproModeClip":"Clip + Trace","reproModeFrames":"Frames + Trace","reproModeTrace":"Trace","reproStatActions":"{n} acciones","reproStatDom":"{n} DOM","reproStatErrors":"{n} err","reproStatNet":"{n} 4xx/5xx","reproKeyframeAlt":"Fotograma capturado del repro","reproSignalsTitle":"Señales detectadas","reproFilterIssues":"Errores y Red","reproFilterActions":"Acciones","reproTimelineEmpty":"No hay eventos en este filtro.","reproAutoComment":"Micro-repro de bug ({s}s · {act} acciones, {err} errores, {net} 4xx/5xx)","reproCapturedToast":"Repro de {s}s capturado · {act} acciones, {err} err, {net} 4xx/5xx","reproPickTargetToast":"{summary} — haz clic en un elemento para adjuntar","reproCancelledToast":"Micro-repro cancelado","reproClipStartedToast":"Grabación de vídeo de pestaña activa","reproClipFallbackToast":"Vídeo omitido · capturando trace de interacciones y fotogramas","toolReference":"Figma / Reference Overlay (Onion-Skin)","modeRefSnap":"Alinear Mockup","hintRefSnap":"Haz clic en cualquier elemento para alinear el mockup sobre él · Esc cancela","refTitle":"Reference Overlay","refSubtitle":"Onion-Skin · Mockup Figma / Diseño","refDropTitle":"Pega (Ctrl+V), arrastra o elige un mockup","refDropHint":"PNG, WebP, JPEG o SVG · Verifica la alineación píxel a píxel sobre la página","refDropActive":"Suelta el mockup de diseño para montar el Onion-Skin","refSamplesLabel":"Specs Figma de demostración","refInvalidImage":"No se pudo leer la imagen — pega o arrastra PNG, JPEG, WebP o SVG","refLoaded":"Referencia cargada ({w}×{h}) · Arrastra o ajusta con las flechas","refAligned":"Mockup alineado al elemento","refRemoved":"Reference overlay eliminado","refToggleVis":"Mostrar / ocultar mockup","refReplace":"Cambiar imagen","refRemove":"Eliminar mockup","refLocked":"Bloqueado (Click-Through)","refUnlocked":"Desbloqueado (Mover / Escala)","refAnnotate":"Anotar Divergencia","refAnnotateHint":"Referencia bloqueada · Haz clic en un elemento desalineado para fijar un pin","refOpacity":"Opacidad","refScale":"Escala","refFitWidth":"Ajustar","refModeOnion":"Onion","refModeDiff":"Diff","refModeMultiply":"Multiply","refSplit":"Dividir","refSplitPos":"Posición de división","refSplitCurtain":"Cortina","refBlendAria":"Modo de fusión","refAnchorScroll":"Anclado al Scroll","refAnchorFixed":"Fijo en Pantalla","refSnapTitle":"Haz clic en un elemento para alinear el mockup sobre él","refSnapElement":"Ajustar al Elemento","refNudgeHint":"Flechas mueven 1px · Shift+Flechas 10px al desbloquear","refContextLabel":"Alineación Figma / Referencia","refDetachContext":"Quitar contexto de referencia","refAutoComment":"Divergencia de alineación frente a {name}: {summary}","simStatesAria":"Forzar estados interactivos","simMatchedRules":"{n} regla(s) CSS aplicada(s)","simNoMatchedRules":"0 reglas CSS encontradas","simFocusRingOk":"Anillo de foco","simFocusRingMissing":"Sin anillo de foco visible (WCAG 2.4.7)","simForceStateAria":"Forzar estado :{state}","simSchemeDark":"Oscuro","simSchemeLight":"Claro","simSchemeAuto":"Oscuro/Claro","simSchemeAutoOpt":"Auto","simSchemeCycleHint":"Cambiar esquema de color (Auto → Oscuro → Claro)","simZoom200Short":"Zoom 200%","simZoomHint":"Probar WCAG 1.4.4 Redimensionar texto / Zoom 200%","simTextSpacingShort":"WCAG 1.4.12","simTextSpacingHint":"Probar WCAG 1.4.12 Espaciado de texto (1.5× línea, 0.12em letra, 0.16em palabra)","styleStateNote":"Inspección de estado ({state})","simClippedShort":"{n} recortado(s)","simRibbonTag":"Sim. Estado","simStudioTitle":"Estados y Simulador WCAG","simColorSchemeLabel":"Esquema de Color","simSchemeRulesApplied":"{n} regla(s) @media nativa(s) activa(s)","simSchemeTokenApplied":"color-scheme y tema raíz activos","simZoomLabel":"Zoom / Reflow","simTextSpacingTitle":"Espaciado de Texto (WCAG 1.4.12)","simReducedMotionTitle":"Movimiento Reducido","simReflowIssues":"{c} recortado(s) · {x}px desborde horiz.","simReflowClean":"Reflow limpio · 0 recortados","simOpenAudit":"Auditoría A11y","simResetToast":"Simulaciones de estado restablecidas","simPinContextLabel":"Estado Simulado","auditCheckClipping":"Texto recortado (WCAG 1.4.4 / 1.4.12)","dockMoreToolsTitle":"Más Herramientas"},"fr":{"pickHint":"Cliquez sur un élément pour joindre un prompt · Échap annule","adjustHint":"Cliquez sur un élément pour ajuster · Échap annule","commentTool":"Commenter","commentTitle":"Commenter","adjustTool":"Ajuster","adjustTitle":"Ajuster","composerPlaceholder":"Que faut-il changer ici ?","sendTitle":"Enregistrer l'annotation (Entrée)","shotOn":"Capture jointe","composerClose":"Fermer et annuler le commentaire","pasteTooLarge":"Image trop volumineuse (max. 4 Mo)","pasteRemove":"Supprimer l'image jointe","charCountHint":"Jusqu'à 300 caractères recommandés","undo":"Annuler","pseudoElement":"Élément","cssPastedApplied":"{n} ajustements appliqués","cssPastedIgnored":"{n} valeurs ignorées","eyedropper":"Pipette de couleur sur la page","eyedropperPickHint":"Échantillonnez une couleur sur la capture (approx.) · Échap annule","eyedropperFail":"Impossible de capturer la page pour choisir une couleur","templatesLabel":"Modèles","templateAlignDesign":"Aligner avec la maquette","templateReduceSpacing":"Réduire l'espacement","templateIncreaseContrast":"Augmenter le contraste","templateFixOverflow":"Corriger le débordement","templateExplainWhy":"Expliquer pourquoi c'est un problème","attachesTo":"s'attache au chat de la session","savedHint":"Enregistré. Utilisez Envoyer sur la carte au-dessus du champ pour expédier","saveFailed":"Échec de l'enregistrement : ","editComment":"Modifier le commentaire…","saveEdit":"Enregistrer","resolved":"Résoudre","reopen":"Rouvrir","del":"Supprimer","pinStale":"Cible introuvable. L'épingle est obsolète. Glissez le repère pour la réancrer.","ambiguousSelectorWarning":"Ce sélecteur correspond à {n} éléments sur la page.","ambiguousSelectorDetail":"Sélecteur : {selector}","focusMode":"Focus","focusModeExit":"Quitter le focus","focusModeActive":"Focus sur : {label}. Échap pour quitter.","focusModeDismiss":"Fermer le mode focus","duplicatePin":"Dupliquer","duplicateHint":"Cliquez sur un élément pour dupliquer cette épingle. Échap annule.","duplicateDone":"Épingle dupliquée.","pinDimensions":"Dimensions","ancestorTrail":"Cliquez sur un parent pour réancrer","copyCss":"Copier le CSS","cssCopied":"CSS copié dans le presse-papiers","cssCopyFailed":"Impossible de copier le CSS","copySelector":"Copier le sélecteur","selectorCopied":"Sélecteur copié","tokenSuggestions":"Tokens de design","a11yTitle":"Accessibilité","imgDetails":"Détails de l'image","unitToggle":"Basculer px / rem","viewportCustomHint":"200–4000 px","viewportCustomAdd":"Enregistrer la largeur personnalisée","viewportCustomInvalid":"La largeur doit être comprise entre 200 et 4000 px","dictateTitle":"Dicter le commentaire","dictateListening":"Écoute…","dictateDenied":"Accès au microphone refusé","dictateError":"Échec de la dictée","dictateUnsupported":"La dictée n'est pas prise en charge par ce navigateur","tourSkip":"Passer","tourNext":"Suivant","tourFinish":"Terminer","tourComment":"Mode commentaire : pointez un élément et indiquez ce qui doit changer.","tourAdjust":"Mode ajustement : éditez les styles en direct avec annuler/rétablir.","tourDraw":"Mode dessin : annotez la page au pinceau et à la gomme.","tourSend":"Envoyez le commentaire et le compteur en attente reste ici jusqu'à sa résolution.","imgDetailsFormat":"Format","imgDetailsSize":"Naturelle → affichée","imgDetailsUpscaled":"Servie plus petite qu'affichée ({p}% plus grande)","imgDetailsDownscaled":"Servie plus grande qu'affichée ({p}% plus petite)","imgDetailsAltMissing":"Attribut alt manquant","a11yContrast":"Contraste du texte","a11yAccessibleName":"Nom accessible","a11yImgAlt":"Alt de l'image","a11yRole":"Rôle","a11yTargetSize":"Taille de cible","a11yPass":"Valide","a11yFail":"Échec","a11yWarn":"Attention","a11yUnknown":"Inconnu","a11yNotApplicable":"n/a","a11yFixApply":"Appliquer","a11yFixDiscard":"Ignorer","a11yFixContrastProposal":"Contraste {before} → {after} (ratio {ratioBefore} → {ratioAfter})","a11yFixAltProposal":"Texte alternatif : {value}","a11yFixApplied":"Correction appliquée.","a11yFixDiscarded":"Correction ignorée.","pinDeleted":"Annotation supprimée.","a11yNoAutoFix":"Pas de correction automatique pour ce contrôle.","a11yFixContrastUnavailable":"Cet arrière-plan ne peut pas atteindre un ratio 4.5:1. Modifiez plutôt le fond.","auditFixComment":"Correction d'accessibilité (contraste du texte)","auditFixCommentAlt":"Correction d'accessibilité (texte alt de l'image)","groupBtn":"Grouper","groupHint":"Cliquez sur les éléments à grouper puis appuyez sur Entrée","groupCreated":"Groupe créé","viewportLabel":"Largeur d'aperçu","viewportReset":"Pleine largeur","rulerOnTitle":"Règle active : maintenez Alt pour mesurer","rulerOffTitle":"Règle désactivée","rulerAria":"Règle","rulerAnchorHint":"Maintenez Alt et survolez pour mesurer · C commente · Échap efface","rulerMeasureSuffix":"Alt pour mesurer","rulerParent":"Parent","rulerSpacingTitle":"Ne pas envoyer l'espacement","rulerSpacingAria":"Supprimer l'espacement","inspectorStates":"États","quality":"Qualité de capture","qualityDesc":"Qualité JPEG et taille maximale des recadrages","qualityLight":"Légère","qualityStandard":"Standard","qualityHigh":"Élevée","timeout":"Délai de capture (s)","timeoutDesc":"Secondes avant de basculer vers un recadrage simplifié. 0 attend indéfiniment.","captureRunning":"Capture de la page…","captureSimplified":"Capture sans images…","captureCancel":"Annuler","captureTimeoutFallback":"Capture trop longue ; nouvelle tentative sans images","captureTimeoutFailed":"La capture n'a pas abouti à temps","auditCancel":"Annuler","auditPartial":"Résultats partiels ; l'audit a été interrompu","auditLimit":"Limite d'éléments audités","auditLimitDesc":"Nombre maximal d'éléments vérifiés par l'audit (50 à 2000)","drawDock":"Position de la barre de dessin","drawDockDesc":"Emplacement d'ancrage de la barre d'outils de dessin","drawDockLeft":"Gauche (vertical)","drawDockTop":"Haut (horizontal)","drawDockRight":"Droite (vertical)","drawDockBottom":"Bas (au-dessus de la barre principale)","toolbarDock":"Position de la barre principale","toolbarDockDesc":"Emplacement d'ancrage de la barre principale","toolbarHide":"Masquer la barre principale","toolbarHideDesc":"Réduire la barre en une petite poignée","mainToolbarDock":"Position de la barre principale","mainToolbarDockDesc":"Emplacement d'ancrage de la barre principale","mainToolbarDockBottomLeft":"Bas gauche","mainToolbarDockBottomCenter":"Bas centre","mainToolbarDockBottomRight":"Bas droite","mainToolbarDockTopLeft":"Haut gauche","mainToolbarDockTopCenter":"Haut centre","mainToolbarDockTopRight":"Haut droite","mainToolbarHide":"Masquer la barre principale","mainToolbarHideDesc":"Réduire la barre en une petite poignée","inspectorFilterPlaceholder":"Filtrer les propriétés","inspectorFilterNoResults":"Aucune propriété ne correspond à ce filtre","inspectorFilterClear":"Effacer le filtre","viewPending":"Voir les annotations en attente","sendNow":"Envoyer les annotations à l'agent maintenant","sendBtn":"Envoyer","discard":"Rejeter les annotations","removePin":"Supprimer cette épingle","noComment":"(sans commentaire)","panelClose":"Fermer (annule l'aperçu)","commentOptional":"Commentaire (facultatif s'il y a des ajustements)","cancelBtn":"Annuler","confirmBtn":"✓ Confirmer","resetPrefix":"Restaurer · ","dragHint":"glisser pour ajuster","presets":"préréglages","linkOn":"Délier les valeurs","linkOff":"Lier les valeurs","rawHint":"valeur brute (syntaxe CSS)","adjustSaved":"Ajustements enregistrés. Ils accompagneront votre prochain prompt.","deliveredToast":"Annotations transmises à l'agent avec votre message","secText":"Texte","secFill":"Remplissage","secTypography":"Typographie","secSize":"Taille et disposition","secSpacing":"Espacement","secBorder":"Bordure","secConstraints":"Contraintes et position","secEffects":"Effets","sizeWH":"Largeur × Hauteur","marginQ":"Marge","paddingQ":"Marge interne","radiusQ":"Rayon de bordure","styleBold":"Gras","styleItalic":"Italique","styleUnderline":"Souligné","shadowSX":"Décalage X","shadowSY":"Décalage Y","shadowBlur":"Flou","shadowSpread":"Étendue","shadowColor":"Couleur","shadowInset":"Interne","tfTX":"Déplacer X","tfTY":"Déplacer Y","tfSX":"Échelle X","tfSY":"Échelle Y","tfRot":"Rotation","alignL":"G","alignC":"C","alignR":"D","alignJ":"J","prop.color":"Couleur du texte","prop.background-color":"Arrière-plan","prop.opacity":"Opacité","prop.font-family":"Police","prop.font-weight":"Graisse","prop.font-style":"Style de police","prop.font-size":"Taille de police","prop.line-height":"Hauteur de ligne","prop.letter-spacing":"Espacement des lettres","prop.text-align":"Alignement","prop.text-decoration":"Décoration","prop.text-transform":"Casse","prop.width":"Largeur","prop.height":"Hauteur","prop.min-width":"Largeur min.","prop.max-width":"Largeur max.","prop.min-height":"Hauteur min.","prop.max-height":"Hauteur max.","prop.display":"Affichage","prop.position":"Position","prop.top":"Haut","prop.right":"Droite","prop.bottom":"Bas","prop.left":"Gauche","prop.z-index":"Plan (z-index)","prop.flex-direction":"Direction flex","prop.flex-wrap":"Retour flex","prop.justify-content":"Justifier le contenu","prop.align-items":"Aligner les éléments","prop.align-content":"Aligner le contenu","prop.gap":"Écart","prop.row-gap":"Écart de ligne","prop.column-gap":"Écart de colonne","prop.overflow":"Débordement","prop.margin-top":"Marge haut","prop.margin-right":"Marge droite","prop.margin-bottom":"Marge bas","prop.margin-left":"Marge gauche","prop.padding-top":"Padding haut","prop.padding-right":"Padding droite","prop.padding-bottom":"Padding bas","prop.padding-left":"Padding gauche","prop.border-width":"Épaisseur bordure","prop.border-style":"Style bordure","prop.border-color":"Couleur bordure","prop.border-radius":"Rayon bordure","prop.box-shadow":"Ombre","prop.transform":"Transformation","drawTool":"Dessiner","drawTitle":"Canevas libre","drawHint":"Dessinez sur la page. Échap pour quitter.","drawBrush":"Pinceau","drawErase":"Gomme","drawText":"Texte","drawRect":"Rectangle","drawCircle":"Ellipse","drawArrow":"Flèche","drawClear":"Effacer les dessins","drawExit":"Quitter le canevas","drawBlack":"Noir","drawRed":"Rouge, pour les corrections","drawBlue":"Bleu, pour souligner","drawGreen":"Vert","drawShapes":"Formes","drawLine":"Ligne","drawStep":"Étape","drawUndo":"Annuler","drawRedo":"Rétablir","adjustUndo":"Annuler","adjustRedo":"Rétablir","drawSend":"Ajouter au chat","drawColor":"Couleur","drawWidth":"Épaisseur","drawThin":"Fin","drawMedium":"Moyen","drawThick":"Épais","drawSentHint":"Ajouté au chat. Il accompagnera votre prochain message.","drawShotFail":"Impossible de capturer l'écran","drawWhite":"Blanc","eyeTitle":"Afficher/masquer les épingles","statusTitle":"Live Review actif","toolbarMoveTitle":"Déplacer la barre (glisser ou cliquer pour ancrer · double-clic pour centrer)","toolbarMoveAria":"Déplacer la barre","toolbarHiddenTitle":"Afficher la barre","toolbarHideTitle":"Masquer la barre","toolbarDockedToast":"Barre ancrée : {position}","pendingTitle":"Annotations en attente de votre prochain prompt","pendingCount":"{n} en attente","restoredPins":"Redline : {n} épingle(s) restaurée(s)","a11yAuditPage":"Audit d'accessibilité de la page","a11yAuditScanned":"{scanned} éléments analysés, {findings} constats","a11yAuditNoIssues":"Aucun problème d'accessibilité détecté sur les éléments analysés.","a11yAuditGroupContrast":"Contraste","a11yAuditGroupName":"Nom accessible","a11yAuditGroupAlt":"Alt de l'image","a11yAuditGroupRole":"Rôle","a11yAuditGroupTargetSize":"Taille de cible","a11yAuditGroupOverflow":"Débordement horizontal","a11yAuditIssuesCount":"{n} problèmes","title":"Pointez les éléments de la page — l'agent corrige le code","lang":"Langue","langDesc":"Langue de l'overlay et de la carte chat. Auto suit l'application.","auto":"Auto (suivre l'app)","theme":"Thème","themeDesc":"Apparence de l'overlay sur la page","themeDark":"Sombre","themeLight":"Clair","themeContrast":"Contraste élevé","hotkeys":"Raccourcis","hotkeyComment":"Touche mode commentaire","hotkeyAdjust":"Touche mode ajustement","hotkeyDraw":"Touche mode dessin","capture":"Cliquez ici et appuyez sur une touche","duplicateKey":"Ce raccourci est déjà utilisé par un autre mode. Choisissez-en un autre.","screenshot":"Capture d'écran","screenshotDesc":"Joindre une capture recadrée de la zone marquée à chaque épingle","pad":"Marge de contexte (px)","links":"Projet","repo":"Dépôt GitHub","issues":"Signaler un problème","saveError":"Les paramètres n'ont pas été enregistrés","notLoaded":"Impossible de lire les paramètres depuis le service, rien n'a été modifié","unreachable":"Service Redline inaccessible","savedNote":"Enregistré","panelDrag":"Glisser pour déplacer · double-clic pour réinitialiser","tplTitle":"Modèles de commentaire","tplDesc":"Messages insérés en un clic dans le compositeur. Effectif à l'enregistrement.","tplAdd":"Ajouter un modèle","tplEdit":"Modifier","tplRemove":"Supprimer","tplSave":"Enregistrer","tplCancel":"Annuler","tplEmpty":"Aucun modèle personnalisé — les modèles intégrés sont utilisés.","tplReset":"Rétablir par défaut","tplPlaceholder":"Texte du modèle","tourReplay":"Revoir le tour guidé","tourReplayDesc":"Le tour réapparaîtra sur la prochaine page où l'overlay sera injecté.","hotkeyHidePins":"Touche pour masquer les épingles","reservedKey":"« {k} » est réservée par le navigateur ou l'application.","supportTitle":"Ajouter une étoile sur GitHub","supportMessage":"Si l'overlay vous fait gagner du temps, une ⭐ sur GitHub prend quelques secondes et aide d'autres personnes à le découvrir.","starAction":"Étoiler sur GitHub","supportThanks":"Merci ! Chaque étoile aide le projet à rayonner davantage.","supportDismiss":"Ignorer","update.title":"Mises à jour","update.checking":"Recherche de mises à jour…","update.current":"Vous disposez de la dernière version.","update.available":"La version {version} est disponible.","update.installing":"Installation de {version}…","update.restart":"Version {version} installée. Redémarrez le harness pour finaliser.","update.manual":"La version {version} est disponible. Cette copie n'a pas été installée via npm ; mettez à jour dans Paramètres → Plugins.","update.failed":"Échec de vérification des mises à jour : {error}","update.version":"Version {version}","update.check":"Vérifier les mises à jour","update.install":"Mettre à jour","update.notes":"Notes de version","update.whatsNew":"Nouveautés","whatsNew.title":"Nouveautés de la version {version}","whatsNew.close":"Fermer","whatsNew.star":"Vous aimez Redline ? ","whatsNew.starLink":"Mettez une étoile sur GitHub","whatsNew.starDismiss":"Ne plus demander","support.star":"⭐","support.thanks":"Merci ! Chaque étoile aide le projet à rayonner davantage.","alignCenter":"Aligner au centre","alignJustify":"Justifier","alignLeft":"Aligner à gauche","alignRight":"Aligner à droite","all":"Tout","annotationFallback":"Annotation","annotationPinLabel":"Épingle d'annotation","applyFix":"Appliquer et épingler","attachSpacing":"Espacement de boîte","auditCheckAlt":"Texte alt d'image manquant","auditCheckContrast":"Contraste du texte insuffisant","auditCheckName":"Nom accessible manquant","auditCheckOverflow":"Débordement horizontal","auditCheckTargetSize":"Zone tactile trop petite","auditClean":"Aucun problème dans cette catégorie","auditCleanHint":"Tous les éléments analysés ont réussi ce contrôle.","auditFixOverflowSummary":"Contenir le débordement {excess} ({after})","auditFixPropSummary":"Corriger {prop} : {before} → {after}","auditFixTargetSummary":"Redimensionner la cible {before} → ≥{after}","auditLiveFixComment":"Correction A11y en direct ({check}) : {detail}","auditMeasured":"Mesuré {val}","auditScanningProgress":"Analyse du DOM… {p}%","auditTabAlt":"Alt","auditTabOverflow":"Débord.","auditTabTarget":"Cible","auditTitle":"Audit A11y et débordement","back":"Retour","borderRadius":"Bordure et rayon","boxScrubHint":"{prop} — glisser gauche/droite pour ajuster, cliquer pour saisir","cancel":"Annuler","cancelRevert":"Annuler et rétablir","capturedPinContextAlt":"Contexte capturé de l'épingle","close":"Fermer","composerTitle":"Nouvelle note Redline","confirmPin":"Confirmer et épingler","copiedCss":"Correctif CSS copié","copiedSelector":"Sélecteur copié","cssChangesCount":"{n} modification(s) CSS","delete":"Supprimer","deletedPinToast":"Épingle #{n} supprimée","dictate":"Dictée vocale","dimensions":"Dimensions","directText":"Contenu texte","dragDock":"Glisser pour déplacer · Double-clic pour centrer","dragDockBrand":"Redline Atelier · Glisser pour déplacer","dragDrawDock":"Glisser pour déplacer la barre de dessin · Double-clic pour centrer","drawColorAmber":"Ambre","drawColorBlue":"Cobalt","drawColorGreen":"Émeraude","drawColorPurple":"Violet","drawColorRed":"Vermillon","drawColorWhite":"Craie","drawDockMoveAria":"Déplacer la barre de dessin","drawSelect":"Sélectionner et ajuster les points","drawStudioAria":"Studio de dessin vectoriel","drawWidthBold":"Épais","drawWidthMed":"Moyen","drawWidthThin":"Fin","duplicate":"Dupliquer l'épingle","duplicatedPinToast":"Dupliquée en Épingle #{n}","editNote":"Modifier le commentaire","elevationShadow":"Ombre et élévation","fixAndPin":"Corriger et épingler","groupConfirm":"Commenter ({n})","groupedElementsCount":"{n} éléments groupés","groupNoteTitle":"Retour de groupe","hintAdjust":"Cliquez sur un élément pour inspecter Box Model, Tokens et CSS","hintAudit":"Vérifiez contraste, texte alt, zones tactiles et débordement","hintComment":"Cliquez sur un élément pour poser une épingle · Maintenez Alt pour mesurer","hintDraw":"Croquis vectoriels · Maintenez Maj pour 15° · Échap pour quitter","hintGroup":"Sélectionnez plusieurs éléments pour les annoter ensemble","hintRuler":"Survolez pour inspecter Margin, Padding et Flex Gaps","hintViewport":"Largeur d'aperçu active","imgScaleDownscaled":"réduite","imgScaleUpscaled":"agrandie","imgTelemetryLine":"Naturelle {nw}×{nh} · Affichée {rw}×{rh}{scale}","inspect":"Inspecter","jump":"Atteindre","layoutFlow":"Mise en page et flux","ledgerEmpty":"Aucune épingle dans cette vue","ledgerEmptyHint":"Appuyez sur C pour annoter un élément ou V pour enregistrer des diffs CSS.","ledgerTitle":"Registre des épingles","linkMarginSides":"Lier tous les côtés de marge","linkPaddingSides":"Lier tous les côtés de padding","liveFixApplied":"Correctif en direct appliqué ({prop}) · Épingle #{n}","modeAdjust":"Atelier styles","modeAudit":"Audit A11y","modeComment":"Commenter","modeDraw":"Studio dessin","modeGroup":"Grouper","next":"Suivant","noPropMatches":"Aucune propriété CSS correspondante","note":"Note de retour","open":"Ouvertes","pastedReferenceAlt":"Référence collée","pause":"Pause","pinAriaLabel":"Épingle {n} : {label}","pinKindComment":"commentaire","pinKindGroup":"groupe","pinKindStyle":"style","pinNumberLabel":"Épingle #{n}","pinSaved":"Épingle #{n} envoyée à l'agent","pinWord":"Épingle","pinsCount":"{n} épingles","play":"Lire","previewFix":"Aperçu du correctif","primaryToolsAria":"Outils principaux","redo":"Rétablir","removeImage":"Supprimer l'image","rescan":"Réanalyser","reset":"Réinitialiser","resolve":"Résoudre","resolvedStatus":"Résolu","ruler":"Règle optique","save":"Enregistrer","scrubMarginHint":"Glisser gauche/droite pour ajuster toutes les marges","scrubPaddingHint":"Glisser gauche/droite pour ajuster tous les paddings","searchProps":"Filtrer les propriétés (ex. padding, radius, shadow)…","sendPin":"Envoyer l'épingle","sendSketch":"Envoyer le croquis","sketchSent":"Croquis envoyé à l'agent","skip":"Passer","spotlight":"Basculer le projecteur de focus","styleAdjustedComment":"{n} propriété(s) de style ajustée(s)","styleInspectionNote":"Note d'inspection de style","styleNotePlaceholder":"Note facultative pour l'agent…","styleWorkbench":"Atelier styles","surfaceColor":"Couleurs et tokens","tabLayout":"Mise en page","tabTypeFx":"Typo et FX","tabVisual":"Visuel","tfScale":"Échelle","themeChanged":"Thème : {name}","themeNameDark":"Obsidian Studio","themeNameHc":"Contraste élevé AAA","themeNameLight":"Alabaster Paper","tmplContrastLabel":"Corriger contraste","tmplContrastText":"Augmenter le contraste du texte pour valider WCAG AA (4.5:1+).","tmplCopyLabel":"Affiner le texte","tmplCopyText":"Raccourcir et clarifier ce texte pour une lecture plus rapide.","tmplMobileLabel":"Retour mobile","tmplMobileText":"Vérifier les retours à la ligne sur mobile et éviter tout débordement horizontal.","tmplSpacingLabel":"Resserrer l'espacement","tmplSpacingText":"Ajuster le padding et l'alignement ici pour harmoniser le rythme visuel.","toggleOff":"Non","toggleOn":"Oui","toolAudit":"Audit A11y et débordement de la page","toolbarAria":"Barre d'outils Redline Atelier","toolGroup":"Groupe multi-éléments","toolLedger":"Registre des épingles","toolRuler":"Règle optique Box-Model","toolThemeCycle":"Thème : {theme} (cliquer pour changer)","tourAgentHandoff":"TRANSFERT AGENT","tourAppliedBadge":"Appliqué ✓","tourBoxModelStudio":"STUDIO BOX-MODEL","tourCssBeforeAfter":"CSS AVANT → APRÈS","tourDialogLabel":"Visite guidée Redline Atelier","tourDomMeta":"DOM + Capture 2x","tourDragScrub":"Glisser pour ajuster","tourKicker1":"01 / POINTER ET ANNOTER","tourKicker2":"02 / STUDIO BOX-MODEL","tourKicker3":"03 / A11Y EN DIRECT ET VECTEUR 3 POINTS","tourKicker4":"04 / ÎLOT MAGNÉTIQUE ET TRANSFERT","tourLiveAudit":"AUDIT A11Y EN DIRECT","tourLiveElement":"ÉLÉMENT EN DIRECT","tourMagneticSnap":"ANCRAGE MAGNÉTIQUE","tourMockCta":"Passer à Pro","tourMockSub":"Annotations et diffs illimités dans le navigateur","tourSampleBilling":"Résumé de facturation trimestrielle","tourSampleCanvasLabel":"Relever le contraste AA+","tourSampleNote":"Augmenter le contraste du bouton et le rayon à 12px","tourSentBadge":"Envoyé à l'agent","tourStart":"Commencer la revue","tourStep1Desc":"Appuyez sur C pour cibler un nœud DOM réel, dictez ou saisissez votre retour et envoyez sélecteur + capture 2× directement à votre agent.","tourStep1Title":"Pointez un élément et posez une épingle numérotée","tourStep2Desc":"Appuyez sur V pour ouvrir l'Atelier Styles : glissez directement sur Margin/Padding pour régler au pixel près et générer des diffs CSS exacts.","tourStep2Title":"Glissez pour régler l'espacement et éditez le CSS en direct","tourStep3Desc":"Cliquez sur Corriger et épingler dans l'Audit (A) pour tester le contraste en direct, ou appuyez sur D pour des flèches courbes 3 points et du texte sur le canevas.","tourStep3Title":"Appliquez les correctifs A11y en direct et dessinez sur le canevas","tourStep4Desc":"Glissez l'îlot flottant avec aperçu dépoli sur n'importe quel bord et gérez chaque épingle, correctif et croquis dans le Registre (L).","tourStep4Title":"Ancrez la barre partout et livrez un JSON propre","tourSyncedBadge":"SYNCHRONISÉ","tourTab1":"01 Épingle","tourTab2":"02 Styles","tourTab3":"03 Audit et Dessin","tourTab4":"04 Barre et Agent","tourTimeline":"Frise d'aperçu","tourTryAudit":"Lancer l'Audit A11y (A)","tourTryLedger":"Ouvrir le Registre (L)","tourTryPin":"Essayer le Mode Épingle (C)","tourTryStyle":"Ouvrir l'Atelier Styles (V)","tourVectorText":"VECTEUR 3 POINTS ET TEXTE","transformFx":"Transformations FX","tweakStyle":"Ajuster le CSS","typography":"Typographie","visualBoxModel":"Box Model interactif","vpDesktop":"Bureau","vpLaptop":"Portable","vpMobile":"Mobile","vpTablet":"Tablette","componentStack":"Pile de composants","copiedSource":"Emplacement source copié","copySource":"Copier la source","sourceLocation":"Code source","baselineCapturedToast":"Capture de référence enregistrée","baselinesReadyToast":"{n} capture(s) de référence prête(s) à comparer","diffAccept":"Valider","diffAcceptTitle":"Marquer le correctif vérifié et effacer la référence","diffAcceptedToast":"Correctif validé · référence effacée","diffAfterLabel":"Après · Direct","diffBeforeAlt":"Capture de référence Avant","diffBeforeLabel":"Avant","diffBlink":"Avant","diffBlinkHint":"Basculer la capture Avant complète (Espace)","diffCompare":"Comparer","diffCompareBeforeAfter":"Comparer Avant / Après","diffComputing":"Analyse…","diffEmptyHint":"Placez une épingle ou modifiez le style pour enregistrer automatiquement un aperçu Avant. Après rechargement, comparez en direct.","diffEmptyTitle":"Aucune référence enregistrée","diffExactMatch":"0,0 % identique","diffFollowUp":"Note","diffFollowUpTitle":"Ajouter une note de suivi sur cet élément","diffModeOnion":"Calque","diffModePixel":"Diff","diffModeSplit":"Rideau","diffModesAria":"Modes de comparaison","diffNoBaselines":"Aucune référence enregistrée sur cette page","diffOpacityAria":"Opacité de référence","diffRescan":"Recalculer le diff de pixels","diffShort":"Diff","diffTabBaselines":"Diffs","diffTargetMissing":"Élément introuvable sur cette page","diffTitle":"Diff Visuel Avant / Après","toolVisualDiff":"Diff Visuel Avant / Après ({n} référence)","reproTool":"Repro","toolReproTitle":"Enregistrer un Micro-Repro de Bug (3–8s + Trace)","reproDurationAria":"Durée du clip","reproLiveAct":"{n} act","reproTabClipTitle":"Enregistrer en option un clip vidéo de l'onglet","reproClipOn":"Clip ON","reproAddClip":"+ Clip","reproStopAttach":"Arrêter et Joindre","modeReproPick":"Joindre Repro","hintReproPick":"Cliquez sur un élément pour joindre le micro-repro · Échap annule","reproAttachBtn":"Enregistrer Repro","reproRerecord":"Réenregistrer","reproRemove":"Retirer le micro-repro","reproCopyTrace":"Copier la timeline","reproCopied":"Timeline du micro-repro copiée","reproModeClip":"Clip + Trace","reproModeFrames":"Images + Trace","reproModeTrace":"Trace","reproStatActions":"{n} actions","reproStatDom":"{n} DOM","reproStatErrors":"{n} err","reproStatNet":"{n} 4xx/5xx","reproKeyframeAlt":"Image clé capturée","reproSignalsTitle":"Signaux détectés","reproFilterIssues":"Erreurs & Réseau","reproFilterActions":"Actions","reproTimelineEmpty":"Aucun événement dans ce filtre.","reproAutoComment":"Micro-repro de bug ({s}s · {act} actions, {err} erreurs, {net} 4xx/5xx)","reproCapturedToast":"Repro {s}s capturé · {act} actions, {err} err, {net} 4xx/5xx","reproPickTargetToast":"{summary} — cliquez sur un élément pour joindre","reproCancelledToast":"Micro-repro annulé","reproClipStartedToast":"Enregistrement vidéo de l'onglet actif","reproClipFallbackToast":"Vidéo ignorée · capture du trace et des images clés","toolReference":"Figma / Reference Overlay (Onion-Skin)","modeRefSnap":"Aligner la maquette","hintRefSnap":"Cliquez sur un élément pour aligner la maquette dessus · Échap annule","refTitle":"Reference Overlay","refSubtitle":"Onion-Skin · Maquette Figma / Design","refDropTitle":"Collez (Ctrl+V), déposez ou choisissez une maquette","refDropHint":"PNG, WebP, JPEG ou SVG · Vérifiez l'alignement au pixel près sur la page","refDropActive":"Déposez la maquette pour activer le calque Onion-Skin","refSamplesLabel":"Specs Figma de démonstration","refInvalidImage":"Image illisible — collez ou déposez un PNG, JPEG, WebP ou SVG","refLoaded":"Référence chargée ({w}×{h}) · Glissez ou ajustez aux flèches","refAligned":"Maquette alignée sur l'élément","refRemoved":"Reference overlay effacé","refToggleVis":"Afficher / masquer la maquette","refReplace":"Remplacer l'image","refRemove":"Supprimer la maquette","refLocked":"Verrouillé (Click-Through)","refUnlocked":"Déverrouillé (Déplacer / Échelle)","refAnnotate":"Annoter un écart","refAnnotateHint":"Référence verrouillée · Cliquez sur un élément décalé pour poser un pin","refOpacity":"Opacité","refScale":"Échelle","refFitWidth":"Ajuster","refModeOnion":"Onion","refModeDiff":"Diff","refModeMultiply":"Multiply","refSplit":"Rideau","refSplitPos":"Position du rideau","refSplitCurtain":"Rideau","refBlendAria":"Mode de fusion","refAnchorScroll":"Ancré au scroll","refAnchorFixed":"Fixe à l'écran","refSnapTitle":"Cliquez sur un élément pour y aligner la maquette","refSnapElement":"Aligner à l'élément","refNudgeHint":"Flèches 1px · Maj+Flèches 10px une fois déverrouillé","refContextLabel":"Alignement Figma / Référence","refDetachContext":"Détacher le contexte de référence","refAutoComment":"Écart d'alignement vs {name} : {summary}","simStatesAria":"Forcer les états interactifs","simMatchedRules":"{n} règle(s) CSS trouvée(s)","simNoMatchedRules":"0 règle CSS trouvée","simFocusRingOk":"Anneau de focus","simFocusRingMissing":"Aucun anneau de focus visible (WCAG 2.4.7)","simForceStateAria":"Forcer l’état :{state}","simSchemeDark":"Sombre","simSchemeLight":"Clair","simSchemeAuto":"Sombre/Clair","simSchemeAutoOpt":"Auto","simSchemeCycleHint":"Changer le thème de la page (Auto → Sombre → Clair)","simZoom200Short":"Zoom 200%","simZoomHint":"Tester WCAG 1.4.4 Zoom 200%","simTextSpacingShort":"WCAG 1.4.12","simTextSpacingHint":"Tester WCAG 1.4.12 Espacement du texte (1.5× ligne, 0.12em lettre, 0.16em mot)","styleStateNote":"Inspection d’état ({state})","simClippedShort":"{n} tronqué(s)","simRibbonTag":"Sim. État","simStudioTitle":"États & Simulateur WCAG","simColorSchemeLabel":"Thème de la Page","simSchemeRulesApplied":"{n} règle(s) @media active(s)","simSchemeTokenApplied":"color-scheme et thème racine actifs","simZoomLabel":"Zoom / Reflow","simTextSpacingTitle":"Espacement du texte (WCAG 1.4.12)","simReducedMotionTitle":"Mouvement réduit","simReflowIssues":"{c} tronqué(s) · {x}px débord. horiz.","simReflowClean":"Reflow propre · 0 tronqué","simOpenAudit":"Audit A11y","simResetToast":"Simulations d’état réinitialisées","simPinContextLabel":"État Simulé","auditCheckClipping":"Texte tronqué (WCAG 1.4.4 / 1.4.12)","dockMoreToolsTitle":"Plus d’outils"},"de":{"pickHint":"Klicke auf ein Element für einen Hinweis · Esc bricht ab","adjustHint":"Klicke auf ein Element zum Anpassen · Esc bricht ab","commentTool":"Kommentar","commentTitle":"Kommentar","adjustTool":"Anpassen","adjustTitle":"Anpassen","composerPlaceholder":"Was soll sich hier ändern?","sendTitle":"Annotation speichern (Enter)","shotOn":"Screenshot angehängt","composerClose":"Schließen und Kommentar verwerfen","pasteTooLarge":"Bild zu groß (max. 4 MB)","pasteRemove":"Angehängtes Bild entfernen","charCountHint":"Empfohlen: bis zu 300 Zeichen","undo":"Rückgängig","pseudoElement":"Element","cssPastedApplied":"{n} Anpassungen angewendet","cssPastedIgnored":"{n} Werte ignoriert","eyedropper":"Farbe von der Seite aufnehmen","eyedropperPickHint":"Farbe aus der Aufnahme wählen (ca.) · Esc bricht ab","eyedropperFail":"Seite konnte für die Farbauswahl nicht aufgenommen werden","templatesLabel":"Vorlagen","templateAlignDesign":"Am Design ausrichten","templateReduceSpacing":"Abstand verringern","templateIncreaseContrast":"Kontrast erhöhen","templateFixOverflow":"Überlauf beheben","templateExplainWhy":"Erklären, warum dies ein Problem ist","attachesTo":"wird an den Sitzungs-Chat angehängt","savedHint":"Gespeichert. Nutze Senden auf der Karte über dem Eingabefeld","saveFailed":"Speichern fehlgeschlagen: ","editComment":"Kommentar bearbeiten…","saveEdit":"Änderung speichern","resolved":"Erledigen","reopen":"Wieder öffnen","del":"Löschen","pinStale":"Ziel nicht gefunden. Pin ist veraltet. Ziehe die Markierung zum Neuverankern.","ambiguousSelectorWarning":"Dieser Selektor passt auf {n} Elemente auf der Seite.","ambiguousSelectorDetail":"Selektor: {selector}","focusMode":"Fokus","focusModeExit":"Fokus beenden","focusModeActive":"Fokus: {label}. Esc zum Beenden.","focusModeDismiss":"Fokusmodus schließen","duplicatePin":"Duplizieren","duplicateHint":"Klicke auf ein Element, um diesen Pin zu duplizieren. Esc bricht ab.","duplicateDone":"Pin dupliziert.","pinDimensions":"Abmessungen","ancestorTrail":"Auf ein übergeordnetes Element klicken zum Neuverankern","copyCss":"CSS kopieren","cssCopied":"CSS in die Zwischenablage kopiert","cssCopyFailed":"CSS konnte nicht kopiert werden","copySelector":"Selektor kopieren","selectorCopied":"Selektor kopiert","tokenSuggestions":"Design-Tokens","a11yTitle":"Barrierefreiheit","imgDetails":"Bilddetails","unitToggle":"px / rem umschalten","viewportCustomHint":"200–4000 px","viewportCustomAdd":"Eigene Breite speichern","viewportCustomInvalid":"Breite muss zwischen 200 und 4000 px liegen","dictateTitle":"Kommentar diktieren","dictateListening":"Hört zu…","dictateDenied":"Mikrofonzugriff wurde verweigert","dictateError":"Diktat fehlgeschlagen","dictateUnsupported":"Diktieren wird in diesem Browser nicht unterstützt","tourSkip":"Überspringen","tourNext":"Weiter","tourFinish":"Fertig","tourComment":"Kommentarmodus: Zeige auf ein Element und schreibe, was sich ändern soll.","tourAdjust":"Anpassungsmodus: Bearbeite Stile live mit Rückgängig und Wiederholen.","tourDraw":"Zeichenmodus: Skizziere mit Pinsel und Radierer auf der Seite.","tourSend":"Sende den Kommentar – der Zähler bleibt hier, bis der Agent ihn erledigt.","imgDetailsFormat":"Format","imgDetailsSize":"Original → gerendert","imgDetailsUpscaled":"Kleiner geliefert als angezeigt ({p}% größer)","imgDetailsDownscaled":"Größer geliefert als angezeigt ({p}% kleiner)","imgDetailsAltMissing":"Alt-Attribut fehlt","a11yContrast":"Textkontrast","a11yAccessibleName":"Barrierefreier Name","a11yImgAlt":"Bild-Alt","a11yRole":"Rolle","a11yTargetSize":"Klickzielgröße","a11yPass":"OK","a11yFail":"Fehler","a11yWarn":"Hinweis","a11yUnknown":"Unbekannt","a11yNotApplicable":"k. A.","a11yFixApply":"Anwenden","a11yFixDiscard":"Verwerfen","a11yFixContrastProposal":"Kontrast {before} → {after} (Verhältnis {ratioBefore} → {ratioAfter})","a11yFixAltProposal":"Alt-Text: {value}","a11yFixApplied":"Korrektur angewendet.","a11yFixDiscarded":"Korrektur verworfen.","pinDeleted":"Annotation gelöscht.","a11yNoAutoFix":"Keine automatische Korrektur für diese Prüfung.","a11yFixContrastUnavailable":"Dieser Hintergrund erreicht kein Kontrastverhältnis von 4,5:1. Ändere stattdessen den Hintergrund.","auditFixComment":"Barrierefreiheits-Korrektur (Textkontrast)","auditFixCommentAlt":"Barrierefreiheits-Korrektur (Bild-Alt-Text)","groupBtn":"Gruppieren","groupHint":"Elemente zum Gruppieren anklicken, dann Enter drücken","groupCreated":"Gruppe erstellt","viewportLabel":"Vorschaubreite","viewportReset":"Volle Breite","rulerOnTitle":"Lineal aktiv: Alt halten zum Messen","rulerOffTitle":"Lineal aus","rulerAria":"Lineal","rulerAnchorHint":"Alt halten & schweben zum Messen · C kommentiert · Esc löscht","rulerMeasureSuffix":"Alt zum Messen","rulerParent":"Elternelement","rulerSpacingTitle":"Abstand nicht senden","rulerSpacingAria":"Abstand entfernen","inspectorStates":"Zustände","quality":"Aufnahmequalität","qualityDesc":"JPEG-Qualität und maximale Größe der Ausschnitte","qualityLight":"Leicht","qualityStandard":"Standard","qualityHigh":"Hoch","timeout":"Aufnahme-Timeout (s)","timeoutDesc":"Sekunden, bevor eine langsame Aufnahme vereinfacht wird. 0 wartet unbegrenzt.","captureRunning":"Seite wird aufgenommen…","captureSimplified":"Aufnahme ohne Bilder…","captureCancel":"Abbrechen","captureTimeoutFallback":"Aufnahme dauerte zu lange; versuche ohne Bilder","captureTimeoutFailed":"Aufnahme wurde nicht rechtzeitig abgeschlossen","auditCancel":"Abbrechen","auditPartial":"Teilergebnisse; Audit wurde unterbrochen","auditLimit":"Elementlimit für Audit","auditLimitDesc":"Maximale Elementzahl für das Seitenaudit (50 bis 2000)","drawDock":"Position der Zeichenleiste","drawDockDesc":"Wo die Zeichenwerkzeugleiste andockt","drawDockLeft":"Links (vertikal)","drawDockTop":"Oben (horizontal)","drawDockRight":"Rechts (vertikal)","drawDockBottom":"Unten (über der Hauptleiste)","toolbarDock":"Position der Hauptleiste","toolbarDockDesc":"Wo die Hauptwerkzeugleiste andockt","toolbarHide":"Hauptleiste ausblenden","toolbarHideDesc":"Leiste auf einen kleinen Griff reduzieren","mainToolbarDock":"Position der Hauptleiste","mainToolbarDockDesc":"Wo die Hauptwerkzeugleiste andockt","mainToolbarDockBottomLeft":"Unten links","mainToolbarDockBottomCenter":"Unten Mitte","mainToolbarDockBottomRight":"Unten rechts","mainToolbarDockTopLeft":"Oben links","mainToolbarDockTopCenter":"Oben Mitte","mainToolbarDockTopRight":"Oben rechts","mainToolbarHide":"Hauptleiste ausblenden","mainToolbarHideDesc":"Leiste auf einen kleinen Griff reduzieren","inspectorFilterPlaceholder":"Eigenschaften filtern","inspectorFilterNoResults":"Keine passenden Eigenschaften gefunden","inspectorFilterClear":"Filter löschen","viewPending":"Offene Annotationen anzeigen","sendNow":"Annotationen jetzt an den Agenten senden","sendBtn":"Senden","discard":"Annotationen verwerfen","removePin":"Diesen Pin entfernen","noComment":"(kein Kommentar)","panelClose":"Schließen (verwirft Vorschau)","commentOptional":"Kommentar (optional bei Stilanpassungen)","cancelBtn":"Abbrechen","confirmBtn":"✓ Bestätigen","resetPrefix":"Zurücksetzen · ","dragHint":"ziehen zum Anpassen","presets":"Vorlagen","linkOn":"Werte entkoppeln","linkOff":"Werte koppeln","rawHint":"Rohwert (CSS-Syntax)","adjustSaved":"Anpassungen gespeichert. Sie werden an deinen nächsten Prompt angehängt.","deliveredToast":"Annotationen mit deiner Nachricht an den Agenten gesendet","secText":"Text","secFill":"Füllung","secTypography":"Typografie","secSize":"Größe & Layout","secSpacing":"Abstand","secBorder":"Rahmen","secConstraints":"Grenzen & Position","secEffects":"Effekte","sizeWH":"Breite × Höhe","marginQ":"Außenabstand","paddingQ":"Innenabstand","radiusQ":"Eckenradius","styleBold":"Fett","styleItalic":"Kursiv","styleUnderline":"Unterstrichen","shadowSX":"Versatz X","shadowSY":"Versatz Y","shadowBlur":"Weichzeichnung","shadowSpread":"Ausbreitung","shadowColor":"Farbe","shadowInset":"Innen","tfTX":"Verschieben X","tfTY":"Verschieben Y","tfSX":"Skalieren X","tfSY":"Skalieren Y","tfRot":"Drehen","alignL":"L","alignC":"M","alignR":"R","alignJ":"B","prop.color":"Textfarbe","prop.background-color":"Hintergrund","prop.opacity":"Deckkraft","prop.font-family":"Schriftart","prop.font-weight":"Schriftstärke","prop.font-style":"Schriftstil","prop.font-size":"Schriftgröße","prop.line-height":"Zeilenhöhe","prop.letter-spacing":"Zeichenabstand","prop.text-align":"Ausrichtung","prop.text-decoration":"Dekoration","prop.text-transform":"Groß-/Kleinschreibung","prop.width":"Breite","prop.height":"Höhe","prop.min-width":"Min. Breite","prop.max-width":"Max. Breite","prop.min-height":"Min. Höhe","prop.max-height":"Max. Höhe","prop.display":"Anzeige","prop.position":"Position","prop.top":"Oben","prop.right":"Rechts","prop.bottom":"Unten","prop.left":"Links","prop.z-index":"Ebene","prop.flex-direction":"Flex-Richtung","prop.flex-wrap":"Flex-Umbruch","prop.justify-content":"Hauptachse","prop.align-items":"Querachse","prop.align-content":"Inhaltsausrichtung","prop.gap":"Lücke","prop.row-gap":"Zeilenabstand","prop.column-gap":"Spaltenabstand","prop.overflow":"Überlauf","prop.margin-top":"Außenabstand oben","prop.margin-right":"Außenabstand rechts","prop.margin-bottom":"Außenabstand unten","prop.margin-left":"Außenabstand links","prop.padding-top":"Innenabstand oben","prop.padding-right":"Innenabstand rechts","prop.padding-bottom":"Innenabstand unten","prop.padding-left":"Innenabstand links","prop.border-width":"Rahmenbreite","prop.border-style":"Rahmenstil","prop.border-color":"Rahmenfarbe","prop.border-radius":"Eckenradius","prop.box-shadow":"Schatten","prop.transform":"Transformation","drawTool":"Zeichnen","drawTitle":"Freie Zeichenfläche","drawHint":"Über die Seite zeichnen. Esc beendet.","drawBrush":"Pinsel","drawErase":"Radierer","drawText":"Text","drawRect":"Rechteck","drawCircle":"Ellipse","drawArrow":"Pfeil","drawClear":"Zeichnungen löschen","drawExit":"Zeichenfläche verlassen","drawBlack":"Schwarz","drawRed":"Rot, für Korrekturen","drawBlue":"Blau, für Hervorhebungen","drawGreen":"Grün","drawShapes":"Formen","drawLine":"Linie","drawStep":"Schritt","drawUndo":"Rückgängig","drawRedo":"Wiederholen","adjustUndo":"Rückgängig","adjustRedo":"Wiederholen","drawSend":"Zum Chat hinzufügen","drawColor":"Farbe","drawWidth":"Stärke","drawThin":"Dünn","drawMedium":"Mittel","drawThick":"Stark","drawSentHint":"Zum Chat hinzugefügt. Wird mit deiner nächsten Nachricht gesendet.","drawShotFail":"Bildschirm konnte nicht aufgenommen werden","drawWhite":"Weiß","eyeTitle":"Pins ein-/ausblenden","statusTitle":"Live Review aktiv","toolbarMoveTitle":"Leiste bewegen (ziehen oder klicken zum Andocken · Doppelklick zum Zurücksetzen)","toolbarMoveAria":"Leiste bewegen","toolbarHiddenTitle":"Leiste einblenden","toolbarHideTitle":"Leiste ausblenden","toolbarDockedToast":"Leiste angedockt: {position}","pendingTitle":"Annotationen warten auf deinen nächsten Prompt im Chat","pendingCount":"{n} offen","restoredPins":"Redline: {n} Pin(s) wiederhergestellt","a11yAuditPage":"Barrierefreiheits-Audit der Seite","a11yAuditScanned":"{scanned} Elemente geprüft, {findings} Funde","a11yAuditNoIssues":"Keine Barrierefreiheitsprobleme in den geprüften Elementen gefunden.","a11yAuditGroupContrast":"Kontrast","a11yAuditGroupName":"Barrierefreier Name","a11yAuditGroupAlt":"Bild-Alt","a11yAuditGroupRole":"Rolle","a11yAuditGroupTargetSize":"Zielgröße","a11yAuditGroupOverflow":"Horizontaler Überlauf","a11yAuditIssuesCount":"{n} Probleme","title":"Zeige auf Seitenelemente — der Agent korrigiert den Code","lang":"Sprache","langDesc":"Sprache für Overlay und Chat-Karte. Auto folgt der App.","auto":"Auto (App-Sprache)","theme":"Design","themeDesc":"Aussehen des Overlays auf der Seite","themeDark":"Dunkel","themeLight":"Hell","themeContrast":"Hoher Kontrast","hotkeys":"Tastenkürzel","hotkeyComment":"Taste für Kommentarmodus","hotkeyAdjust":"Taste für Anpassungsmodus","hotkeyDraw":"Taste für Zeichenmodus","capture":"Hier klicken und Taste drücken","duplicateKey":"Dieses Kürzel wird bereits von einem anderen Modus verwendet.","screenshot":"Screenshot","screenshotDesc":"Jedem Pin einen zugeschnittenen Screenshot des Bereichs anhängen","pad":"Kontextabstand (px)","links":"Projekt","repo":"GitHub-Repository","issues":"Problem melden","saveError":"Einstellungen wurden nicht gespeichert","notLoaded":"Einstellungen konnten nicht gelesen werden und blieben unverändert","unreachable":"Redline-Dienst nicht erreichbar","savedNote":"Gespeichert","panelDrag":"Ziehen zum Verschieben · Doppelklick zum Zurücksetzen","tplTitle":"Kommentarvorlagen","tplDesc":"Ein-Klick-Texte für den Kommentar-Editor. Änderungen gelten nach dem Speichern.","tplAdd":"Vorlage hinzufügen","tplEdit":"Bearbeiten","tplRemove":"Entfernen","tplSave":"Speichern","tplCancel":"Abbrechen","tplEmpty":"Keine eigenen Vorlagen – Standardvorlagen werden genutzt.","tplReset":"Standard wiederherstellen","tplPlaceholder":"Vorlagentext","tourReplay":"Tour erneut anzeigen","tourReplayDesc":"Die Einführungstour erscheint auf der nächsten Seite mit Overlay.","hotkeyHidePins":"Taste zum Ausblenden von Pins","reservedKey":"„{k}“ ist vom Browser oder der App reserviert.","supportTitle":"Projekt auf GitHub mit Stern markieren","supportMessage":"Wenn dir das Overlay Zeit spart, dauert ein ⭐ auf GitHub nur Sekunden und hilft anderen.","starAction":"Stern auf GitHub","supportThanks":"Danke! Jeder Stern hilft dem Projekt, mehr Menschen zu erreichen.","supportDismiss":"Schließen","update.title":"Updates","update.checking":"Suche nach Updates…","update.current":"Du nutzt die neueste Version.","update.available":"Version {version} ist verfügbar.","update.installing":"Installiere {version}…","update.restart":"Version {version} installiert. Starte den Harness neu.","update.manual":"Version {version} verfügbar. Nicht via npm installiert; aktualisiere unter Einstellungen → Plugins.","update.failed":"Update-Prüfung fehlgeschlagen: {error}","update.version":"Version {version}","update.check":"Nach Updates suchen","update.install":"Jetzt aktualisieren","update.notes":"Versionshinweise","update.whatsNew":"Neuigkeiten","whatsNew.title":"Neu in {version}","whatsNew.close":"Schließen","whatsNew.star":"Gefällt dir Redline? ","whatsNew.starLink":"Gib einen Stern auf GitHub","whatsNew.starDismiss":"Nicht mehr fragen","support.star":"⭐","support.thanks":"Danke! Jeder Stern hilft dem Projekt, mehr Menschen zu erreichen.","alignCenter":"Zentriert","alignJustify":"Blocksatz","alignLeft":"Linksbündig","alignRight":"Rechtsbündig","all":"Alle","annotationFallback":"Annotation","annotationPinLabel":"Annotations-Pin","applyFix":"Anwenden & Pinnen","attachSpacing":"Box-Abstände","auditCheckAlt":"Fehlender Bild-Alt-Text","auditCheckContrast":"Geringer Textkontrast","auditCheckName":"Fehlender barrierefreier Name","auditCheckOverflow":"Horizontaler Überlauf","auditCheckTargetSize":"Klickziel zu klein","auditClean":"Keine Probleme in dieser Kategorie","auditCleanHint":"Alle geprüften Elemente haben diesen Test bestanden.","auditFixOverflowSummary":"Überlauf {excess} begrenzen ({after})","auditFixPropSummary":"Behebe {prop}: {before} → {after}","auditFixTargetSummary":"Klickziel anpassen {before} → ≥{after}","auditLiveFixComment":"Live-A11y-Fix ({check}): {detail}","auditMeasured":"Gemessen {val}","auditScanningProgress":"DOM wird geprüft… {p}%","auditTabAlt":"Alt","auditTabOverflow":"Überlauf","auditTabTarget":"Ziel","auditTitle":"A11y- & Überlauf-Audit","back":"Zurück","borderRadius":"Rahmen & Radius","boxScrubHint":"{prop} — links/rechts ziehen zum Anpassen, klicken zum Tippen","cancel":"Abbrechen","cancelRevert":"Abbrechen & Zurücksetzen","capturedPinContextAlt":"Aufgenommener Pin-Kontext","close":"Schließen","composerTitle":"Neue Redline-Notiz","confirmPin":"Bestätigen & Pinnen","copiedCss":"CSS-Patch kopiert","copiedSelector":"Selektor kopiert","cssChangesCount":"{n} CSS-Änderung(en)","delete":"Löschen","deletedPinToast":"Pin #{n} gelöscht","dictate":"Sprachdiktat","dimensions":"Abmessungen","directText":"Textinhalt","dragDock":"Ziehen zum Verschieben · Doppelklick zentriert","dragDockBrand":"Redline Atelier · Ziehen zum Verschieben","dragDrawDock":"Ziehen zum Verschieben der Zeichenleiste · Doppelklick zentriert","drawColorAmber":"Bernstein","drawColorBlue":"Kobalt","drawColorGreen":"Smaragd","drawColorPurple":"Violett","drawColorRed":"Zinnober","drawColorWhite":"Kreide","drawDockMoveAria":"Zeichenleiste verschieben","drawSelect":"Punkte auswählen & anpassen","drawStudioAria":"Vektor-Zeichenstudio","drawWidthBold":"Stark","drawWidthMed":"Mittel","drawWidthThin":"Dünn","duplicate":"Pin duplizieren","duplicatedPinToast":"Dupliziert als Pin #{n}","editNote":"Kommentar bearbeiten","elevationShadow":"Schatten & Höhe","fixAndPin":"Beheben & Pinnen","groupConfirm":"{n} kommentieren","groupedElementsCount":"{n} Elemente gruppiert","groupNoteTitle":"Gruppen-Feedback","hintAdjust":"Element anklicken für Box-Model, Tokens & CSS","hintAudit":"Kontrast, Alt-Text, Klickziele & Überlauf prüfen","hintComment":"Beliebiges Element anklicken · Alt halten zum Messen","hintDraw":"Vektor-Skizzen · Shift für 15°-Raster · Esc beendet","hintGroup":"Mehrere Elemente auswählen und gemeinsam annotieren","hintRuler":"Über Elemente fahren für Margin, Padding & Flex-Gaps","hintViewport":"Vorschau-Viewport aktiv","imgScaleDownscaled":"verkleinert","imgScaleUpscaled":"vergrößert","imgTelemetryLine":"Original {nw}×{nh} · Gerendert {rw}×{rh}{scale}","inspect":"Inspizieren","jump":"Springen","layoutFlow":"Layout & Fluss","ledgerEmpty":"Keine Pins in dieser Ansicht","ledgerEmptyHint":"Drücke C zum Annotieren oder V für Live-CSS-Bearbeitungen.","ledgerTitle":"Pin-Übersicht","linkMarginSides":"Alle Außenabstände koppeln","linkPaddingSides":"Alle Innenabstände koppeln","liveFixApplied":"Live-Fix angewendet ({prop}) · Pin #{n}","modeAdjust":"Style-Werkbank","modeAudit":"A11y-Audit","modeComment":"Kommentar","modeDraw":"Zeichenstudio","modeGroup":"Gruppe","next":"Weiter","noPropMatches":"Keine passenden CSS-Eigenschaften","note":"Feedback-Notiz","open":"Offen","pastedReferenceAlt":"Eingefügte Referenz","pause":"Pause","pinAriaLabel":"Pin {n}: {label}","pinKindComment":"Kommentar","pinKindGroup":"Gruppe","pinKindStyle":"Stil","pinNumberLabel":"Pin #{n}","pinSaved":"Pin #{n} an Agent gesendet","pinWord":"Pin","pinsCount":"{n} Pins","play":"Abspielen","previewFix":"Vorschau","primaryToolsAria":"Hauptwerkzeuge","redo":"Wiederholen","removeImage":"Bild entfernen","rescan":"Neu prüfen","reset":"Zurücksetzen","resolve":"Erledigen","resolvedStatus":"Erledigt","ruler":"Optisches Lineal","save":"Speichern","scrubMarginHint":"Links/rechts ziehen für alle Außenabstände","scrubPaddingHint":"Links/rechts ziehen für alle Innenabstände","searchProps":"Eigenschaften filtern (z. B. padding, radius, shadow)…","sendPin":"Pin senden","sendSketch":"Skizze senden","sketchSent":"Skizze an Agent gesendet","skip":"Überspringen","spotlight":"Fokus-Spotlight umschalten","styleAdjustedComment":"{n} Stileigenschaft(en) angepasst","styleInspectionNote":"Stil-Inspektionsnotiz","styleNotePlaceholder":"Optionale Notiz für den Agenten…","styleWorkbench":"Style-Werkbank","surfaceColor":"Farben & Tokens","tabLayout":"Layout","tabTypeFx":"Typo & FX","tabVisual":"Visuell","tfScale":"Skalierung","themeChanged":"Design: {name}","themeNameDark":"Obsidian Studio","themeNameHc":"Hoher Kontrast AAA","themeNameLight":"Alabaster Paper","tmplContrastLabel":"Kontrast beheben","tmplContrastText":"Textkontrast für WCAG AA (4,5:1+) erhöhen.","tmplCopyLabel":"Text schärfen","tmplCopyText":"Text kürzen und klarer formulieren für schnelleres Erfassen.","tmplMobileLabel":"Mobil-Umbruch","tmplMobileText":"Zeilenumbruch mobil prüfen und horizontalen Überlauf verhindern.","tmplSpacingLabel":"Abstand straffen","tmplSpacingText":"Innenabstand und Ausrichtung an den umliegenden Rhythmus anpassen.","toggleOff":"Aus","toggleOn":"An","toolAudit":"A11y- & Überlauf-Audit der Seite","toolbarAria":"Redline Atelier Werkzeugleiste","toolGroup":"Mehrfach-Auswahl gruppieren","toolLedger":"Pin-Übersicht","toolRuler":"Optisches Box-Model-Lineal","toolThemeCycle":"Design: {theme} (klicken zum Wechseln)","tourAgentHandoff":"AGENT-ÜBERGABE","tourAppliedBadge":"Angewendet ✓","tourBoxModelStudio":"BOX-MODEL-STUDIO","tourCssBeforeAfter":"CSS VORHER → NACHHER","tourDialogLabel":"Redline Atelier Produkttour","tourDomMeta":"DOM + 2x Screenshot","tourDragScrub":"Ziehen zum Anpassen","tourKicker1":"01 / ZEIGEN & ANNOTIEREN","tourKicker2":"02 / BOX-MODEL-STUDIO","tourKicker3":"03 / LIVE-A11Y & 3-PUNKT-VEKTOR","tourKicker4":"04 / MAGNET-INSEL & ÜBERGABE","tourLiveAudit":"LIVE-A11Y-AUDIT","tourLiveElement":"LIVE-ELEMENT","tourMagneticSnap":"MAGNETISCHES ANDOCKEN","tourMockCta":"Workspace upgraden","tourMockSub":"Unbegrenzte Browser-Redlines & Diffs","tourSampleBilling":"Quartalsabrechnung Übersicht","tourSampleCanvasLabel":"Kontrast auf AA+ erhöhen","tourSampleNote":"Button-Kontrast erhöhen & Radius auf 12px","tourSentBadge":"An Agent gesendet","tourStart":"Redlining starten","tourStep1Desc":"Drücke C für echte DOM-Knoten, diktiere oder schreibe Feedback und sende Selektor + 2× Screenshot direkt an deinen Coding-Agenten.","tourStep1Title":"Auf jedes Element zeigen & nummerierten Pin setzen","tourStep2Desc":"Drücke V für die Style-Werkbank – ziehe direkt auf Margin/Padding-Feldern für Live-Pixel und exakte Vorher/Nachher-CSS-Diffs.","tourStep2Title":"Abstände per Ziehen anpassen & Live-CSS-Diffs bearbeiten","tourStep3Desc":"Klicke im Audit (A) auf Beheben & Pinnen für Live-Kontrastfixes oder drücke D für 3-Punkt-Kurvenpfeile und Direkttext auf der Zeichenfläche.","tourStep3Title":"A11y-Fixes live anwenden & direkt auf der Fläche skizzieren","tourStep4Desc":"Ziehe die schwebende Leiste mit milchglasartiger Vorschau an jeden Rand und verwalte alle Pins, Fixes und Skizzen in der Übersicht (L).","tourStep4Title":"Leiste überall magnetisch andocken & sauberes JSON liefern","tourSyncedBadge":"SYNCHRON","tourTab1":"01 Pin","tourTab2":"02 Stil","tourTab3":"03 Audit & Zeichnen","tourTab4":"04 Dock & Agent","tourTimeline":"Vorschau-Zeitleiste","tourTryAudit":"A11y-Audit öffnen (A)","tourTryLedger":"Pin-Übersicht öffnen (L)","tourTryPin":"Pin-Modus testen (C)","tourTryStyle":"Style-Werkbank öffnen (V)","tourVectorText":"3-PUNKT-VEKTOR & TEXT","transformFx":"Transform-FX","tweakStyle":"CSS anpassen","typography":"Typografie","visualBoxModel":"Interaktives Box-Model","vpDesktop":"Desktop","vpLaptop":"Laptop","vpMobile":"Mobil","vpTablet":"Tablet","componentStack":"Komponenten-Stack","copiedSource":"Quellposition kopiert","copySource":"Quelle kopieren","sourceLocation":"Quellcode","baselineCapturedToast":"Baseline-Snapshot gespeichert","baselinesReadyToast":"{n} Baseline-Snapshot(s) zum Vergleichen bereit","diffAccept":"Akzeptieren","diffAcceptTitle":"Fix als geprüft markieren und Baseline löschen","diffAcceptedToast":"Fix bestätigt · Baseline gelöscht","diffAfterLabel":"Nachher · Live","diffBeforeAlt":"Vorher-Baseline-Snapshot","diffBeforeLabel":"Vorher","diffBlink":"Vorher","diffBlinkHint":"Vollständigen Vorher-Snapshot umschalten (Leertaste)","diffCompare":"Vergleichen","diffCompareBeforeAfter":"Vorher / Nachher vergleichen","diffComputing":"Analysiere…","diffEmptyHint":"Setze einen Pin oder ändere Stile, um automatisch einen Vorher-Snapshot zu speichern. Nach dem Neuladen live vergleichen.","diffEmptyTitle":"Noch keine Baselines gespeichert","diffExactMatch":"0,0% identisch","diffFollowUp":"Notiz","diffFollowUpTitle":"Folgenotiz zu diesem Element hinzufügen","diffModeOnion":"Onion","diffModePixel":"Diff","diffModeSplit":"Split","diffModesAria":"Vergleichsmodi","diffNoBaselines":"Auf dieser Seite sind noch keine Baselines gespeichert","diffOpacityAria":"Baseline-Deckkraft","diffRescan":"Pixel-Diff neu berechnen","diffShort":"Diff","diffTabBaselines":"Diffs","diffTargetMissing":"Element auf dieser Seite nicht gefunden","diffTitle":"Vorher / Nachher Visual Diff","toolVisualDiff":"Vorher / Nachher Visual Diff ({n} Baseline)","reproTool":"Repro","toolReproTitle":"Bug-Mikro-Repro aufnehmen (3–8s + Trace)","reproDurationAria":"Clip-Dauer","reproLiveAct":"{n} Akt.","reproTabClipTitle":"Optional Tab-Videoclip aufnehmen","reproClipOn":"Clip AN","reproAddClip":"+ Clip","reproStopAttach":"Stopp & Anhängen","modeReproPick":"Repro anhängen","hintReproPick":"Element anklicken, um Mikro-Repro anzuhängen · Esc bricht ab","reproAttachBtn":"Repro aufnehmen","reproRerecord":"Neu aufnehmen","reproRemove":"Mikro-Repro entfernen","reproCopyTrace":"Repro-Timeline kopieren","reproCopied":"Mikro-Repro-Timeline kopiert","reproModeClip":"Clip + Trace","reproModeFrames":"Frames + Trace","reproModeTrace":"Trace","reproStatActions":"{n} Aktionen","reproStatDom":"{n} DOM","reproStatErrors":"{n} Fehler","reproStatNet":"{n} 4xx/5xx","reproKeyframeAlt":"Erfasster Repro-Keyframe","reproSignalsTitle":"Erkannte Signale","reproFilterIssues":"Fehler & Netz","reproFilterActions":"Aktionen","reproTimelineEmpty":"Keine Ereignisse in diesem Filter.","reproAutoComment":"Bug-Mikro-Repro ({s}s · {act} Aktionen, {err} Fehler, {net} 4xx/5xx)","reproCapturedToast":"{s}s Repro erfasst · {act} Aktionen, {err} Fehler, {net} 4xx/5xx","reproPickTargetToast":"{summary} — Element zum Anhängen anklicken","reproCancelledToast":"Mikro-Repro abgebrochen","reproClipStartedToast":"Tab-Videoaufnahme aktiv","reproClipFallbackToast":"Tab-Video übersprungen · Interaktions-Trace & Keyframes aktiv","toolReference":"Figma / Reference Overlay (Onion-Skin)","modeRefSnap":"Mockup ausrichten","hintRefSnap":"Element anklicken, um das Mockup darüber auszurichten · Esc bricht ab","refTitle":"Reference Overlay","refSubtitle":"Onion-Skin · Figma / Design-Mockup","refDropTitle":"Einfügen (Strg+V), ablegen oder Mockup wählen","refDropHint":"PNG, WebP, JPEG oder SVG · Pixelgenau über der Live-Seite prüfen","refDropActive":"Design-Mockup ablegen, um Onion-Skin zu laden","refSamplesLabel":"Demo-Figma-Specs","refInvalidImage":"Bild nicht lesbar — PNG, JPEG, WebP oder SVG einfügen oder ablegen","refLoaded":"Referenz geladen ({w}×{h}) · Ziehen oder per Pfeiltasten justieren","refAligned":"Mockup am Element ausgerichtet","refRemoved":"Reference Overlay entfernt","refToggleVis":"Mockup ein-/ausblenden","refReplace":"Bild ersetzen","refRemove":"Mockup entfernen","refLocked":"Gesperrt (Click-Through)","refUnlocked":"Entsperrt (Bewegen / Skala)","refAnnotate":"Abweichung markieren","refAnnotateHint":"Referenz gesperrt · Abweichendes Element anklicken, um einen Pin zu setzen","refOpacity":"Deckkraft","refScale":"Skala","refFitWidth":"Anpassen","refModeOnion":"Onion","refModeDiff":"Diff","refModeMultiply":"Multiply","refSplit":"Split","refSplitPos":"Split-Position","refSplitCurtain":"Vorhang","refBlendAria":"Mischmodus","refAnchorScroll":"Mit Seite scrollen","refAnchorFixed":"Im Viewport fixiert","refSnapTitle":"Element anklicken, um das Mockup genau darüber auszurichten","refSnapElement":"An Element ausrichten","refNudgeHint":"Pfeile 1px · Umschalt+Pfeile 10px im entsperrten Zustand","refContextLabel":"Figma / Referenz-Abgleich","refDetachContext":"Referenzkontext entfernen","refAutoComment":"Ausrichtungsabweichung vs. {name}: {summary}","simStatesAria":"Interaktive Zustände erzwingen","simMatchedRules":"{n} CSS-Regel(n) aktiv","simNoMatchedRules":"0 CSS-Regeln gefunden","simFocusRingOk":"Fokusring","simFocusRingMissing":"Kein sichtbarer Fokusring (WCAG 2.4.7)","simForceStateAria":"Zustand :{state} erzwingen","simSchemeDark":"Dunkel","simSchemeLight":"Hell","simSchemeAuto":"Dunkel/Hell","simSchemeAutoOpt":"Auto","simSchemeCycleHint":"Farbschema der Seite wechseln (Auto → Dunkel → Hell)","simZoom200Short":"Zoom 200%","simZoomHint":"WCAG 1.4.4 Textgröße / Zoom 200% testen","simTextSpacingShort":"WCAG 1.4.12","simTextSpacingHint":"WCAG 1.4.12 Textabstand testen (1.5× Zeile, 0.12em Zeichen, 0.16em Wort)","styleStateNote":"Zustandsprüfung ({state})","simClippedShort":"{n} abgeschnitten","simRibbonTag":"Zustands-Sim","simStudioTitle":"Zustände & WCAG-Simulator","simColorSchemeLabel":"Seiten-Farbschema","simSchemeRulesApplied":"{n} native @media-Regel(n) aktiv","simSchemeTokenApplied":"color-scheme & Root-Theme aktiv","simZoomLabel":"Zoom / Reflow","simTextSpacingTitle":"Textabstand (WCAG 1.4.12)","simReducedMotionTitle":"Reduzierte Bewegung","simReflowIssues":"{c} abgeschnitten · {x}px horiz. Überlauf","simReflowClean":"Sauberer Reflow · 0 abgeschnitten","simOpenAudit":"A11y-Audit","simResetToast":"Zustandssimulationen zurückgesetzt","simPinContextLabel":"Simulierter Zustand","auditCheckClipping":"Text abgeschnitten (WCAG 1.4.4 / 1.4.12)","dockMoreToolsTitle":"Weitere Werkzeuge"},"ja":{"pickHint":"任意の要素をクリックしてプロンプトを追加 · Esc でキャンセル","adjustHint":"調整したい要素をクリック · Esc でキャンセル","commentTool":"コメント","commentTitle":"コメント","adjustTool":"調整","adjustTitle":"調整","composerPlaceholder":"ここをどう変更しますか？","sendTitle":"アノテーションを保存 (Enter)","shotOn":"スクリーンショット添付済み","composerClose":"閉じてコメントをキャンセル","pasteTooLarge":"画像が大きすぎます（最大 4 MB）","pasteRemove":"添付画像を削除","charCountHint":"300文字以内を推奨","undo":"元に戻す","pseudoElement":"要素","cssPastedApplied":"{n} 件の調整を適用しました","cssPastedIgnored":"{n} 個の値を無視しました","eyedropper":"ページから色を抽出","eyedropperPickHint":"キャプチャから色をサンプル（近似） · Esc でキャンセル","eyedropperFail":"色抽出用のページキャプチャに失敗しました","templatesLabel":"テンプレート","templateAlignDesign":"デザインに揃える","templateReduceSpacing":"余白を詰める","templateIncreaseContrast":"コントラストを上げる","templateFixOverflow":"オーバーフローを修正","templateExplainWhy":"問題である理由を説明","attachesTo":"セッションチャットに添付されます","savedHint":"保存しました。入力欄上のカードの「送信」で送れます","saveFailed":"保存に失敗しました: ","editComment":"コメントを編集…","saveEdit":"編集を保存","resolved":"解決済みにする","reopen":"再開","del":"削除","pinStale":"対象要素が見つかりません。ピンが古くなっています。マーカーをドラッグして再固定してください。","ambiguousSelectorWarning":"このセレクタはページ上の {n} 個の要素に一致します。","ambiguousSelectorDetail":"セレクタ: {selector}","focusMode":"フォーカス","focusModeExit":"フォーカス終了","focusModeActive":"フォーカス中: {label}。Esc で終了。","focusModeDismiss":"フォーカスモードを閉じる","duplicatePin":"複製","duplicateHint":"このピンを複製する要素をクリック。Esc でキャンセル。","duplicateDone":"ピンを複製しました。","pinDimensions":"サイズ","ancestorTrail":"親要素をクリックして再固定","copyCss":"CSS をコピー","cssCopied":"CSS をクリップボードにコピーしました","cssCopyFailed":"CSS をコピーできませんでした","copySelector":"セレクタをコピー","selectorCopied":"セレクタをコピーしました","tokenSuggestions":"デザイントークン","a11yTitle":"アクセシビリティ","imgDetails":"画像の詳細","unitToggle":"px / rem を切り替え","viewportCustomHint":"200–4000 px","viewportCustomAdd":"カスタム幅を保存","viewportCustomInvalid":"幅は 200〜4000 px の範囲で指定してください","dictateTitle":"音声でコメントを入力","dictateListening":"聞き取り中…","dictateDenied":"マイクへのアクセスが拒否されました","dictateError":"音声入力に失敗しました","dictateUnsupported":"このブラウザは音声入力に対応していません","tourSkip":"スキップ","tourNext":"次へ","tourFinish":"完了","tourComment":"コメントモード：要素を指して変更内容を書き込めます。","tourAdjust":"調整モード：元に戻す・やり直し付きでスタイルをライブ編集できます。","tourDraw":"描画モード：ブラシや消しゴムでページ上に直接スケッチできます。","tourSend":"コメントを送ると、エージェントが解決するまでここに保留件数が表示されます。","imgDetailsFormat":"形式","imgDetailsSize":"オリジナル → 表示サイズ","imgDetailsUpscaled":"表示より小さい解像度で配信（{p}% 拡大）","imgDetailsDownscaled":"表示より大きい解像度で配信（{p}% 縮小）","imgDetailsAltMissing":"alt 属性がありません","a11yContrast":"テキストコントラスト","a11yAccessibleName":"アクセシブル名","a11yImgAlt":"画像の alt","a11yRole":"ロール","a11yTargetSize":"ターゲットサイズ","a11yPass":"合格","a11yFail":"不合格","a11yWarn":"警告","a11yUnknown":"不明","a11yNotApplicable":"対象外","a11yFixApply":"適用","a11yFixDiscard":"破棄","a11yFixContrastProposal":"コントラスト {before} → {after}（比率 {ratioBefore} → {ratioAfter}）","a11yFixAltProposal":"代替テキスト: {value}","a11yFixApplied":"修正を適用しました。","a11yFixDiscarded":"修正を破棄しました。","pinDeleted":"アノテーションを削除しました。","a11yNoAutoFix":"このチェックには自動修正がありません。","a11yFixContrastUnavailable":"この背景色では 4.5:1 のコントラスト比を達成できません。背景を変更してください。","auditFixComment":"アクセシビリティ修正（テキストコントラスト）","auditFixCommentAlt":"アクセシビリティ修正（画像の代替テキスト）","groupBtn":"グループ","groupHint":"要素をクリックして選択し、Enter で確定","groupCreated":"グループを作成しました","viewportLabel":"プレビュー幅","viewportReset":"全幅","rulerOnTitle":"ルーラーON：Alt キーを押しながら計測","rulerOffTitle":"ルーラーOFF","rulerAria":"ルーラー","rulerAnchorHint":"Alt を押しながらホバーで計測 · C でコメント · Esc でクリア","rulerMeasureSuffix":"Alt で計測","rulerParent":"親要素","rulerSpacingTitle":"余白情報を送信しない","rulerSpacingAria":"余白情報を削除","inspectorStates":"状態","quality":"キャプチャ品質","qualityDesc":"JPEG 品質と切り抜き画像の最大サイズ","qualityLight":"軽量","qualityStandard":"標準","qualityHigh":"高画質","timeout":"キャプチャタイムアウト (秒)","timeoutDesc":"処理が遅い場合に簡易切り抜きへ切り替えるまでの秒数。0 は無制限。","captureRunning":"ページをキャプチャ中…","captureSimplified":"画像なしでキャプチャ中…","captureCancel":"キャンセル","captureTimeoutFallback":"キャプチャがタイムアウトしました。画像なしで再試行中","captureTimeoutFailed":"キャプチャが時間内に完了しませんでした","auditCancel":"キャンセル","auditPartial":"一部結果のみ：監査が中断されました","auditLimit":"監査要素の上限","auditLimitDesc":"ページ監査でチェックする最大要素数（50〜2000）","drawDock":"描画バーの位置","drawDockDesc":"描画ツールバーをドッキングする場所","drawDockLeft":"左（縦）","drawDockTop":"上（横）","drawDockRight":"右（縦）","drawDockBottom":"下（メインバーの上）","toolbarDock":"ツールバーの位置","toolbarDockDesc":"メインツールバーをドッキングする場所","toolbarHide":"メインツールバーを隠す","toolbarHideDesc":"ツールバーを小さなハンドルに折りたたむ","mainToolbarDock":"ツールバーの位置","mainToolbarDockDesc":"メインツールバーをドッキングする場所","mainToolbarDockBottomLeft":"左下","mainToolbarDockBottomCenter":"下中央","mainToolbarDockBottomRight":"右下","mainToolbarDockTopLeft":"左上","mainToolbarDockTopCenter":"上中央","mainToolbarDockTopRight":"右上","mainToolbarHide":"メインツールバーを隠す","mainToolbarHideDesc":"ツールバーを小さなハンドルに折りたたむ","inspectorFilterPlaceholder":"プロパティを絞り込み","inspectorFilterNoResults":"一致するプロパティがありません","inspectorFilterClear":"フィルターをクリア","viewPending":"保留中のアノテーションを表示","sendNow":"今すぐエージェントにアノテーションを送信","sendBtn":"送信","discard":"アノテーションを破棄","removePin":"このピンを削除","noComment":"（コメントなし）","panelClose":"閉じる（プレビューを破棄）","commentOptional":"コメント（スタイル調整がある場合は任意）","cancelBtn":"キャンセル","confirmBtn":"✓ 確定","resetPrefix":"元に戻す · ","dragHint":"ドラッグで調整","presets":"プリセット","linkOn":"リンク解除","linkOff":"値をリンク","rawHint":"生の値（CSS 構文）","adjustSaved":"調整を保存しました。次のプロンプトに添付されます。","deliveredToast":"メッセージとともにアノテーションを送信しました","secText":"テキスト","secFill":"塗りつぶし","secTypography":"タイポグラフィ","secSize":"サイズとレイアウト","secSpacing":"余白","secBorder":"枠線","secConstraints":"制約と配置","secEffects":"エフェクト","sizeWH":"幅 × 高さ","marginQ":"マージン","paddingQ":"パディング","radiusQ":"角丸","styleBold":"太字","styleItalic":"斜体","styleUnderline":"下線","shadowSX":"オフセット X","shadowSY":"オフセット Y","shadowBlur":"ぼかし","shadowSpread":"広がり","shadowColor":"色","shadowInset":"内側","tfTX":"移動 X","tfTY":"移動 Y","tfSX":"拡大 X","tfSY":"拡大 Y","tfRot":"回転","alignL":"左","alignC":"中","alignR":"右","alignJ":"両","prop.color":"文字色","prop.background-color":"背景色","prop.opacity":"不透明度","prop.font-family":"フォント","prop.font-weight":"太さ","prop.font-style":"フォントスタイル","prop.font-size":"文字サイズ","prop.line-height":"行間","prop.letter-spacing":"文字間隔","prop.text-align":"揃え","prop.text-decoration":"装飾","prop.text-transform":"大文字/小文字","prop.width":"幅","prop.height":"高さ","prop.min-width":"最小幅","prop.max-width":"最大幅","prop.min-height":"最小高さ","prop.max-height":"最大高さ","prop.display":"表示形式","prop.position":"配置","prop.top":"上","prop.right":"右","prop.bottom":"下","prop.left":"左","prop.z-index":"重なり順","prop.flex-direction":"Flex 方向","prop.flex-wrap":"Flex 折り返し","prop.justify-content":"主軸揃え","prop.align-items":"交差軸揃え","prop.align-content":"複数行揃え","prop.gap":"間隔","prop.row-gap":"行間隔","prop.column-gap":"列間隔","prop.overflow":"オーバーフロー","prop.margin-top":"上マージン","prop.margin-right":"右マージン","prop.margin-bottom":"下マージン","prop.margin-left":"左マージン","prop.padding-top":"上パディング","prop.padding-right":"右パディング","prop.padding-bottom":"下パディング","prop.padding-left":"左パディング","prop.border-width":"枠線の太さ","prop.border-style":"枠線の種類","prop.border-color":"枠線の色","prop.border-radius":"角丸","prop.box-shadow":"影","prop.transform":"変形","drawTool":"描画","drawTitle":"自由キャンバス","drawHint":"ページ上に描画します。Esc で終了。","drawBrush":"ブラシ","drawErase":"消しゴム","drawText":"テキスト","drawRect":"長方形","drawCircle":"楕円","drawArrow":"矢印","drawClear":"描画をクリア","drawExit":"キャンバスを終了","drawBlack":"黒","drawRed":"赤（修正用）","drawBlue":"青（強調用）","drawGreen":"緑","drawShapes":"図形","drawLine":"直線","drawStep":"ステップ","drawUndo":"元に戻す","drawRedo":"やり直し","adjustUndo":"元に戻す","adjustRedo":"やり直し","drawSend":"チャットに追加","drawColor":"色","drawWidth":"太さ","drawThin":"細い","drawMedium":"標準","drawThick":"太い","drawSentHint":"チャットに追加しました。次のメッセージと一緒に送信されます。","drawShotFail":"画面をキャプチャできませんでした","drawWhite":"白","eyeTitle":"ピンの表示/非表示","statusTitle":"Live Review 稼働中","toolbarMoveTitle":"ツールバーを移動（ドラッグまたはクリックで固定 · ダブルクリックでリセット）","toolbarMoveAria":"ツールバーを移動","toolbarHiddenTitle":"ツールバーを表示","toolbarHideTitle":"ツールバーを隠す","toolbarDockedToast":"ツールバーを固定しました：{position}","pendingTitle":"次のチャットプロンプトを待機中のアノテーション","pendingCount":"{n} 件保留","restoredPins":"Redline: {n} 件のピンを復元しました","a11yAuditPage":"ページのアクセシビリティ監査","a11yAuditScanned":"{scanned} 要素を検査、{findings} 件検出","a11yAuditNoIssues":"検査した要素にアクセシビリティの問題は見つかりませんでした。","a11yAuditGroupContrast":"コントラスト","a11yAuditGroupName":"アクセシブル名","a11yAuditGroupAlt":"画像の alt","a11yAuditGroupRole":"ロール","a11yAuditGroupTargetSize":"ターゲットサイズ","a11yAuditGroupOverflow":"水平オーバーフロー","a11yAuditIssuesCount":"{n} 件の問題","title":"ページ上の要素を指すだけで、エージェントがコードを修正","lang":"言語","langDesc":"オーバーレイとチャットカードの言語。自動はアプリ設定に従います。","auto":"自動（アプリに従う）","theme":"テーマ","themeDesc":"ページ上でのオーバーレイの見た目","themeDark":"ダーク","themeLight":"ライト","themeContrast":"ハイコントラスト","hotkeys":"ショートカット","hotkeyComment":"コメントモードキー","hotkeyAdjust":"調整モードキー","hotkeyDraw":"描画モードキー","capture":"ここをクリックしてキーを押してください","duplicateKey":"このショートカットは他のモードで使用中です。","screenshot":"スクリーンショット","screenshotDesc":"各ピンにマーク領域の切り抜きスクリーンショットを添付","pad":"コンテキスト余白 (px)","links":"プロジェクト","repo":"GitHub リポジトリ","issues":"不具合を報告","saveError":"設定を保存できませんでした","notLoaded":"サービスから設定を読み込めなかったため変更されませんでした","unreachable":"Redline サービスに接続できません","savedNote":"保存済み","panelDrag":"ドラッグで移動 · ダブルクリックでリセット","tplTitle":"コメントテンプレート","tplDesc":"コメント欄へワンクリック挿入する定型文。保存後に反映されます。","tplAdd":"テンプレートを追加","tplEdit":"編集","tplRemove":"削除","tplSave":"保存","tplCancel":"キャンセル","tplEmpty":"カスタムテンプレートはありません（組み込みを使用）。","tplReset":"デフォルトに戻す","tplPlaceholder":"テンプレート文","tourReplay":"ツアーを再表示","tourReplayDesc":"次にオーバーレイが読み込まれたページでツアーが表示されます。","hotkeyHidePins":"ピン非表示キー","reservedKey":"「{k}」はブラウザまたはアプリで予約されているため使用できません。","supportTitle":"GitHub でスターを付ける","supportMessage":"Redline が作業の短縮に役立ったら、GitHub で ⭐ を付けて応援してもらえると励みになります。","starAction":"GitHub でスター","supportThanks":"ありがとうございます！スターがプロジェクトを広める力になります。","supportDismiss":"閉じる","update.title":"アップデート","update.checking":"更新を確認中…","update.current":"最新バージョンです。","update.available":"バージョン {version} が利用可能です。","update.installing":"{version} をインストール中…","update.restart":"バージョン {version} をインストールしました。ハーネスを再起動してください。","update.manual":"バージョン {version} が利用可能です。npm 経由ではないため、設定 → プラグインから更新してください。","update.failed":"更新確認に失敗しました: {error}","update.version":"バージョン {version}","update.check":"更新を確認","update.install":"今すぐ更新","update.notes":"リリースノート","update.whatsNew":"新機能","whatsNew.title":"{version} の新機能","whatsNew.close":"閉じる","whatsNew.star":"Redline を気に入りましたか？ ","whatsNew.starLink":"GitHub でスターを付ける","whatsNew.starDismiss":"今後表示しない","support.star":"⭐","support.thanks":"ありがとうございます！スターがプロジェクトを広める力になります。","alignCenter":"中央揃え","alignJustify":"両端揃え","alignLeft":"左揃え","alignRight":"右揃え","all":"すべて","annotationFallback":"アノテーション","annotationPinLabel":"アノテーションピン","applyFix":"適用してピン留め","attachSpacing":"ボックス余白","auditCheckAlt":"画像の alt テキスト不足","auditCheckContrast":"テキストのコントラスト不足","auditCheckName":"アクセシブル名がありません","auditCheckOverflow":"水平オーバーフロー","auditCheckTargetSize":"タップ領域が小さすぎます","auditClean":"このカテゴリに問題はありません","auditCleanHint":"検査したすべての要素がこのチェックに合格しました。","auditFixOverflowSummary":"{excess} のオーバーフローを制限（{after}）","auditFixPropSummary":"{prop} を修正：{before} → {after}","auditFixTargetSummary":"ターゲットをリサイズ {before} → ≥{after}","auditLiveFixComment":"A11y ライブ修正 ({check}): {detail}","auditMeasured":"実測 {val}","auditScanningProgress":"DOM を検査中… {p}%","auditTabAlt":"Alt","auditTabOverflow":"オーバーフロー","auditTabTarget":"ターゲット","auditTitle":"A11y・オーバーフロー監査","back":"戻る","borderRadius":"枠線と角丸","boxScrubHint":"{prop} — 左右ドラッグで調整、クリックで入力","cancel":"キャンセル","cancelRevert":"キャンセルして戻す","capturedPinContextAlt":"キャプチャされたピンコンテキスト","close":"閉じる","composerTitle":"新しい Redline メモ","confirmPin":"確定してピン留め","copiedCss":"CSS パッチをコピーしました","copiedSelector":"セレクタをコピーしました","cssChangesCount":"{n} 件の CSS 変更","delete":"削除","deletedPinToast":"ピン #{n} を削除しました","dictate":"音声入力","dimensions":"サイズ","directText":"テキスト内容","dragDock":"ドラッグで移動 · ダブルクリックで中央に戻す","dragDockBrand":"Redline Atelier · ドラッグで移動","dragDrawDock":"ドラッグで描画バーを移動 · ダブルクリックで中央に戻す","drawColorAmber":"アンバー","drawColorBlue":"コバルト","drawColorGreen":"エメラルド","drawColorPurple":"バイオレット","drawColorRed":"バーミリオン","drawColorWhite":"チョーク","drawDockMoveAria":"描画バーを移動","drawSelect":"ポイントを選択・調整","drawStudioAria":"ベクター描画スタジオ","drawWidthBold":"太い","drawWidthMed":"標準","drawWidthThin":"細い","duplicate":"ピンを複製","duplicatedPinToast":"ピン #{n} として複製しました","editNote":"コメントを編集","elevationShadow":"影とエレベーション","fixAndPin":"修正してピン留め","groupConfirm":"{n} 件にコメント","groupedElementsCount":"{n} 要素をグループ化","groupNoteTitle":"グループフィードバック","hintAdjust":"要素をクリックして Box Model・トークン・CSS を確認","hintAudit":"コントラスト・alt・タップ領域・オーバーフローを検査","hintComment":"要素をクリックしてピン配置 · Alt 押下で距離を計測","hintDraw":"ベクター描画 · Shift 押下で15°スナップ · Esc で終了","hintGroup":"複数の要素を選んでまとめてアノテーション","hintRuler":"ホバーして Margin・Padding・Flex Gap を確認","hintViewport":"プレビュー幅が有効です","imgScaleDownscaled":"縮小表示","imgScaleUpscaled":"拡大表示","imgTelemetryLine":"オリジナル {nw}×{nh} · 表示 {rw}×{rh}{scale}","inspect":"検査","jump":"移動","layoutFlow":"レイアウトとフロー","ledgerEmpty":"このビューにピンはありません","ledgerEmptyHint":"C で要素にコメント、V でライブ CSS 編集を記録できます。","ledgerTitle":"ピン一覧","linkMarginSides":"すべてのマージン辺をリンク","linkPaddingSides":"すべてのパディング辺をリンク","liveFixApplied":"ライブ修正を適用 ({prop}) · ピン #{n}","modeAdjust":"スタイルワークベンチ","modeAudit":"A11y 監査","modeComment":"コメント","modeDraw":"描画スタジオ","modeGroup":"グループ","next":"次へ","noPropMatches":"一致する CSS プロパティがありません","note":"フィードバックメモ","open":"未解決","pastedReferenceAlt":"貼り付けた参照画像","pause":"一時停止","pinAriaLabel":"ピン {n}: {label}","pinKindComment":"コメント","pinKindGroup":"グループ","pinKindStyle":"スタイル","pinNumberLabel":"ピン #{n}","pinSaved":"ピン #{n} をエージェントへ送信しました","pinWord":"ピン","pinsCount":"{n} 件のピン","play":"再生","previewFix":"修正をプレビュー","primaryToolsAria":"メインツール","redo":"やり直し","removeImage":"画像を削除","rescan":"再スキャン","reset":"リセット","resolve":"解決","resolvedStatus":"解決済み","ruler":"光学ルーラー","save":"保存","scrubMarginHint":"左右ドラッグですべてのマージンを一括調整","scrubPaddingHint":"左右ドラッグですべてのパディングを一括調整","searchProps":"プロパティを検索（例: padding, radius, shadow）…","sendPin":"ピンを送信","sendSketch":"スケッチを送信","sketchSent":"スケッチをエージェントへ送信しました","skip":"スキップ","spotlight":"フォーカススポットライト切替","styleAdjustedComment":"{n} 件のスタイルプロパティを調整","styleInspectionNote":"スタイル検査メモ","styleNotePlaceholder":"エージェントへの補足メモ（任意）…","styleWorkbench":"スタイルワークベンチ","surfaceColor":"カラーとトークン","tabLayout":"レイアウト","tabTypeFx":"文字と FX","tabVisual":"ビジュアル","tfScale":"スケール","themeChanged":"テーマ: {name}","themeNameDark":"オブシディアン・スタジオ","themeNameHc":"ハイコントラスト AAA","themeNameLight":"アラバスター・ペーパー","tmplContrastLabel":"コントラスト修正","tmplContrastText":"WCAG AA（4.5:1 以上）を満たすよう文字コントラストを高めてください。","tmplCopyLabel":"文言を洗練","tmplCopyText":"素早く読み取れるよう、この文言を簡潔で分かりやすく整えてください。","tmplMobileLabel":"モバイル折り返し","tmplMobileText":"モバイル幅での折り返しを確認し、水平オーバーフローを防いでください。","tmplSpacingLabel":"余白を調整","tmplSpacingText":"周囲のリズムに合うよう、パディングと配置を整えてください。","toggleOff":"オフ","toggleOn":"オン","toolAudit":"ページの A11y・オーバーフロー監査","toolbarAria":"Redline Atelier ツールバー","toolGroup":"複数要素グループ","toolLedger":"ピン一覧","toolRuler":"光学 Box-Model ルーラー","toolThemeCycle":"テーマ: {theme}（クリックで切替）","tourAgentHandoff":"エージェント連携","tourAppliedBadge":"適用済み ✓","tourBoxModelStudio":"BOX-MODEL スタジオ","tourCssBeforeAfter":"CSS 変更前後","tourDialogLabel":"Redline Atelier プロダクトツアー","tourDomMeta":"DOM + 2x スクリーンショット","tourDragScrub":"ドラッグで調整","tourKicker1":"01 / 指してアノテーション","tourKicker2":"02 / BOX-MODEL スタジオ","tourKicker3":"03 / ライブ A11Y と 3点ベクター","tourKicker4":"04 / マグネットドックと連携","tourLiveAudit":"ライブ A11Y 監査","tourLiveElement":"ライブ要素","tourMagneticSnap":"マグネット吸着","tourMockCta":"ワークスペースをアップグレード","tourMockSub":"無制限のブラウザ修正指示と CSS 差分","tourSampleBilling":"四半期ごとの請求サマリー","tourSampleCanvasLabel":"コントラストを AA+ へ","tourSampleNote":"ボタンのコントラストを上げ角丸を 12px に","tourSentBadge":"エージェントへ送信済み","tourStart":"レビューを始める","tourStep1Desc":"C キーで実際の DOM ノードを指定し、音声またはテキストで入力すると、セレクタと 2× スクリーンショットがそのままエージェントへ届きます。","tourStep1Title":"任意の要素を指して番号付きピンを配置","tourStep2Desc":"V キーでスタイルワークベンチを開き、Margin/Padding 上を直接ドラッグしてリアルタイムに調整。正確な変更前後 CSS 差分を出力します。","tourStep2Title":"ドラッグで余白を調整しライブ CSS 差分を生成","tourStep3Desc":"監査ドロワー (A) の「修正してピン留め」でページ上にコントラスト修正を即時適用。D キーで 3 点曲線矢印やキャンバス直接テキスト描画もできます。","tourStep3Title":"A11y 修正をライブ適用しキャンバスへ直接描画","tourStep4Desc":"すりガラスの着地プレビュー付きでドックを画面の好きな位置へ吸着でき、すべてのピン・修正・スケッチをピン一覧 (L) で管理できます。","tourStep4Title":"好きな位置へマグネット固定しクリーンな JSON を出力","tourSyncedBadge":"同期済み","tourTab1":"01 ピン","tourTab2":"02 スタイル","tourTab3":"03 監査と描画","tourTab4":"04 ドックと連携","tourTimeline":"プレビュータイムライン","tourTryAudit":"A11y 監査を実行 (A)","tourTryLedger":"ピン一覧を開く (L)","tourTryPin":"ピンモードを試す (C)","tourTryStyle":"スタイルワークベンチを試す (V)","tourVectorText":"3点ベクターとテキスト","transformFx":"変形 FX","tweakStyle":"CSS を調整","typography":"タイポグラフィ","visualBoxModel":"インタラクティブ Box Model","vpDesktop":"デスクトップ","vpLaptop":"ノート PC","vpMobile":"モバイル","vpTablet":"タブレット","componentStack":"コンポーネントスタック","copiedSource":"ソース位置をコピーしました","copySource":"ソースをコピー","sourceLocation":"ソース位置","baselineCapturedToast":"ベースラインスナップショットを保存しました","baselinesReadyToast":"{n} 件のベースラインを比較できます","diffAccept":"承認","diffAcceptTitle":"修正を承認してベースラインを削除","diffAcceptedToast":"修正を確認しました · ベースライン削除済み","diffAfterLabel":"変更後 · ライブ","diffBeforeAlt":"変更前のベースラインスナップショット","diffBeforeLabel":"変更前","diffBlink":"変更前","diffBlinkHint":"変更前スナップショットを切替 (Space)","diffCompare":"比較","diffCompareBeforeAfter":"変更前 / 変更後を比較","diffComputing":"解析中…","diffEmptyHint":"ピンやスタイル編集を行うと変更前スナップショットが自動保存され、リロード後にライブ比較できます。","diffEmptyTitle":"保存済みベースラインはありません","diffExactMatch":"0.0% 一致","diffFollowUp":"メモ","diffFollowUpTitle":"この要素に追加メモを残す","diffModeOnion":"オニオン","diffModePixel":"差分","diffModeSplit":"分割","diffModesAria":"比較モード","diffNoBaselines":"このページに保存済みベースラインはありません","diffOpacityAria":"ベースライン不透明度","diffRescan":"ピクセル差分を再計算","diffShort":"差分","diffTabBaselines":"差分","diffTargetMissing":"このページで要素が見つかりません","diffTitle":"変更前 / 変更後 ビジュアル差分","toolVisualDiff":"変更前 / 変更後 ビジュアル差分 ({n} 件)","reproTool":"再現録画","toolReproTitle":"バグ再現マイクロ録画 (3〜8秒 + トレース)","reproDurationAria":"クリップの長さ","reproLiveAct":"{n} 操作","reproTabClipTitle":"オプションでタブ動画クリップを録画","reproClipOn":"動画 ON","reproAddClip":"+ 動画","reproStopAttach":"停止して添付","modeReproPick":"再現を添付","hintReproPick":"要素をクリックしてマイクロ再現を添付 · Esc でキャンセル","reproAttachBtn":"再現を録画","reproRerecord":"再録画","reproRemove":"マイクロ再現を削除","reproCopyTrace":"タイムラインをコピー","reproCopied":"マイクロ再現タイムラインをコピーしました","reproModeClip":"動画 + トレース","reproModeFrames":"フレーム + トレース","reproModeTrace":"トレース","reproStatActions":"{n} 操作","reproStatDom":"{n} DOM","reproStatErrors":"{n} エラー","reproStatNet":"{n} 4xx/5xx","reproKeyframeAlt":"キャプチャされた再現キーフレーム","reproSignalsTitle":"検出されたシグナル","reproFilterIssues":"エラー・通信","reproFilterActions":"操作","reproTimelineEmpty":"このフィルターにイベントはありません。","reproAutoComment":"バグ再現 ({s}秒 · {act} 操作, {err} エラー, {net} 4xx/5xx)","reproCapturedToast":"{s}秒の再現を取得 · {act} 操作, {err} エラー, {net} 4xx/5xx","reproPickTargetToast":"{summary} — 添付する要素をクリック","reproCancelledToast":"マイクロ再現をキャンセルしました","reproClipStartedToast":"タブ動画クリップの録画を開始しました","reproClipFallbackToast":"タブ動画をスキップ · 操作トレースとキーフレームを記録中","toolReference":"Figma / リファレンス重ね合わせ (Onion-Skin)","modeRefSnap":"モックアップ整列","hintRefSnap":"要素をクリックしてモックアップを重ね合わせます · Escでキャンセル","refTitle":"リファレンス重ね合わせ","refSubtitle":"Onion-Skin · Figma / デザインモックアップ","refDropTitle":"貼り付け (Ctrl+V)、ドロップ、または選択","refDropHint":"PNG / WebP / JPEG / SVG · ページ上でピクセル単位に比較","refDropActive":"デザインモックアップをドロップして Onion-Skin を表示","refSamplesLabel":"デモ用 Figma スペック","refInvalidImage":"画像を読み込めませんでした — PNG / JPEG / WebP / SVG を指定してください","refLoaded":"リファレンス読込完了 ({w}×{h}) · ドラッグまたは矢印キーで微調整","refAligned":"モックアップを要素に整列しました","refRemoved":"リファレンス重ね合わせをクリアしました","refToggleVis":"モックアップの表示切替","refReplace":"画像を差し替え","refRemove":"モックアップを削除","refLocked":"ロック中 (クリック透過)","refUnlocked":"ロック解除 (移動・拡大縮小)","refAnnotate":"差分をピン注釈","refAnnotateHint":"リファレンスをロックしました · ズレのある要素をクリックしてピン留め","refOpacity":"不透明度","refScale":"スケール","refFitWidth":"幅に合わせる","refModeOnion":"オニオン","refModeDiff":"差分","refModeMultiply":"乗算","refSplit":"分割","refSplitPos":"分割位置","refSplitCurtain":"カーテン","refBlendAria":"ブレンド比較モード","refAnchorScroll":"スクロール追従","refAnchorFixed":"画面固定","refSnapTitle":"ページ上の要素をクリックしてモックアップをぴったり重ねます","refSnapElement":"要素に吸着","refNudgeHint":"ロック解除中は矢印で1px · Shift+矢印で10px移動","refContextLabel":"Figma / リファレンス整合性","refDetachContext":"リファレンス情報を外す","refAutoComment":"{name} とのレイアウト差分: {summary}","simStatesAria":"インタラクティブ状態を強制","simMatchedRules":"{n} 件の CSS ルールが一致","simNoMatchedRules":"一致する CSS ルールなし","simFocusRingOk":"フォーカスリング","simFocusRingMissing":"可視フォーカスリングなし (WCAG 2.4.7)","simForceStateAria":":{state} 状態を強制","simSchemeDark":"ダーク","simSchemeLight":"ライト","simSchemeAuto":"ダーク/ライト","simSchemeAutoOpt":"自動","simSchemeCycleHint":"ページの配色を切替 (自動 → ダーク → ライト)","simZoom200Short":"ズーム 200%","simZoomHint":"WCAG 1.4.4 テキストのサイズ変更 / ズーム 200% を検証","simTextSpacingShort":"WCAG 1.4.12","simTextSpacingHint":"WCAG 1.4.12 テキストの間隔を検証 (行高 1.5×・字間 0.12em・語間 0.16em)","styleStateNote":"状態検証 ({state})","simClippedShort":"{n} 件切れ","simRibbonTag":"状態シミュ","simStudioTitle":"状態 & WCAG シミュレーター","simColorSchemeLabel":"ページの配色","simSchemeRulesApplied":"{n} 件の @media ルール適用中","simSchemeTokenApplied":"color-scheme とルートテーマ適用中","simZoomLabel":"ズーム / リフロー","simTextSpacingTitle":"テキスト間隔 (WCAG 1.4.12)","simReducedMotionTitle":"モーション軽減","simReflowIssues":"{c} 件切れ · 横溢れ {x}px","simReflowClean":"リフロー正常 · 切れ 0 件","simOpenAudit":"A11y 監査","simResetToast":"状態シミュレーションをリセットしました","simPinContextLabel":"シミュレート状態","auditCheckClipping":"テキスト切れ (WCAG 1.4.4 / 1.4.12)","dockMoreToolsTitle":"その他のツール"},"zh":{"pickHint":"点击页面元素以附加提示 · Esc 取消","adjustHint":"点击要调整的元素 · Esc 取消","commentTool":"评论","commentTitle":"评论","adjustTool":"调整","adjustTitle":"调整","composerPlaceholder":"这里要改什么？","sendTitle":"保存标注 (Enter)","shotOn":"已附加截图","composerClose":"关闭并取消评论","pasteTooLarge":"图片过大（上限 4 MB）","pasteRemove":"移除附加图片","charCountHint":"建议不超过 300 个字符","undo":"撤销","pseudoElement":"元素","cssPastedApplied":"已应用 {n} 项调整","cssPastedIgnored":"忽略 {n} 个值","eyedropper":"从页面取色","eyedropperPickHint":"在截图上取样颜色（近似值） · Esc 取消","eyedropperFail":"无法截取页面来取色","templatesLabel":"模板","templateAlignDesign":"与设计对齐","templateReduceSpacing":"减少间距","templateIncreaseContrast":"提高对比度","templateFixOverflow":"修复溢出","templateExplainWhy":"说明为什么这是个问题","attachesTo":"附加到会话聊天","savedHint":"已保存。使用 composer 上方卡片的发送按钮派发","saveFailed":"保存失败：","editComment":"编辑评论…","saveEdit":"保存编辑","resolved":"标记已解决","reopen":"重新打开","del":"删除","pinStale":"未找到目标。图钉已失效。拖动标记以重新锚定。","ambiguousSelectorWarning":"此选择器匹配页面上的 {n} 个元素。","ambiguousSelectorDetail":"选择器：{selector}","focusMode":"聚焦","focusModeExit":"退出聚焦","focusModeActive":"聚焦中：{label}。按 Esc 退出。","focusModeDismiss":"关闭聚焦模式","duplicatePin":"复制","duplicateHint":"点击某个元素以复制此 pin。按 Esc 取消。","duplicateDone":"Pin 已复制。","pinDimensions":"尺寸","ancestorTrail":"点击祖先元素重新锚定","copyCss":"复制 CSS","cssCopied":"CSS 已复制到剪贴板","cssCopyFailed":"无法复制 CSS","copySelector":"复制选择器","selectorCopied":"选择器已复制","tokenSuggestions":"设计令牌","a11yTitle":"无障碍","imgDetails":"图片详情","unitToggle":"切换 px / rem","viewportCustomHint":"200–4000 px","viewportCustomAdd":"保存自定义宽度","viewportCustomInvalid":"宽度必须在 200 到 4000 px 之间","dictateTitle":"口述评论","dictateListening":"正在聆听…","dictateDenied":"麦克风访问被拒绝","dictateError":"口述失败","dictateUnsupported":"此浏览器不支持口述","tourSkip":"跳过","tourNext":"下一步","tourFinish":"完成","tourComment":"评论模式：指向任意元素并写下要修改的内容。","tourAdjust":"调整模式：实时编辑样式，支持撤销与重做。","tourDraw":"绘制模式：用画笔和橡皮在页面上涂画。","tourSend":"发送评论后，待处理计数会显示在这里，直到智能体处理完成。","imgDetailsFormat":"格式","imgDetailsSize":"原始 → 渲染","imgDetailsUpscaled":"原图小于显示尺寸（放大 {p}%）","imgDetailsDownscaled":"原图大于显示尺寸（缩小 {p}%）","imgDetailsAltMissing":"缺少 alt 属性","a11yContrast":"文字对比度","a11yAccessibleName":"可访问名称","a11yImgAlt":"图片 alt","a11yRole":"角色","a11yTargetSize":"目标尺寸","a11yPass":"通过","a11yFail":"未通过","a11yWarn":"警告","a11yUnknown":"未知","a11yNotApplicable":"不适用","a11yFixApply":"应用","a11yFixDiscard":"放弃","a11yFixContrastProposal":"对比度 {before} → {after}（比值 {ratioBefore} → {ratioAfter}）","a11yFixAltProposal":"替代文本：{value}","a11yFixApplied":"修复已应用。","a11yFixDiscarded":"修复已放弃。","pinDeleted":"批注已删除。","a11yNoAutoFix":"此检查没有自动修复。","a11yFixContrastUnavailable":"此背景无法达到 4.5:1 对比度。请改为调整背景。","auditFixComment":"无障碍修复（文本对比度）","auditFixCommentAlt":"无障碍修复（图片替代文本）","groupBtn":"成组","groupHint":"点击要成组的元素，然后按 Enter","groupCreated":"组已创建","viewportLabel":"预览宽度","viewportReset":"全宽","rulerOnTitle":"标尺已开启：按住 Alt 测量","rulerOffTitle":"标尺已关闭","rulerAria":"标尺","rulerAnchorHint":"按住 Alt 并悬停以测量 · C 评论 · Esc 清除","rulerMeasureSuffix":"按 Alt 测量","rulerParent":"父元素","rulerSpacingTitle":"不发送间距","rulerSpacingAria":"移除间距","inspectorStates":"状态","quality":"截图质量","qualityDesc":"JPEG 质量与裁剪的最大尺寸","qualityLight":"轻量","qualityStandard":"标准","qualityHigh":"高","timeout":"截图超时（秒）","timeoutDesc":"慢截图回退到简化裁剪前的等待秒数。0 表示一直等待。","captureRunning":"正在截取页面…","captureSimplified":"正在截取（不含图片）…","captureCancel":"取消","captureTimeoutFallback":"截图超时，正在尝试不含图片","captureTimeoutFailed":"截图未按时完成","auditCancel":"取消","auditPartial":"部分结果；审计已中断","auditLimit":"审计元素上限","auditLimitDesc":"页面审计检查的最大元素数（50 到 2000）","drawDock":"绘图工具栏位置","drawDockDesc":"绘图工具栏停靠的位置","drawDockLeft":"左侧（垂直）","drawDockTop":"顶部（水平）","drawDockRight":"右侧（垂直）","drawDockBottom":"底部（主栏上方）","toolbarDock":"主工具栏位置","toolbarDockDesc":"主工具栏停靠的位置","toolbarHide":"隐藏主工具栏","toolbarHideDesc":"将工具栏收起为一个小手柄","mainToolbarDock":"主工具栏位置","mainToolbarDockDesc":"主工具栏停靠的位置","mainToolbarDockBottomLeft":"左下","mainToolbarDockBottomCenter":"下中","mainToolbarDockBottomRight":"右下","mainToolbarDockTopLeft":"左上","mainToolbarDockTopCenter":"上中","mainToolbarDockTopRight":"右上","mainToolbarHide":"隐藏主工具栏","mainToolbarHideDesc":"将工具栏收起为一个小手柄","inspectorFilterPlaceholder":"筛选属性","inspectorFilterNoResults":"没有匹配的属性","inspectorFilterClear":"清除筛选","viewPending":"查看待发送标注","sendNow":"立即把标注发送给智能体","sendBtn":"发送","discard":"丢弃标注","removePin":"移除此标注","noComment":"（无评论）","panelClose":"关闭（放弃预览）","commentOptional":"评论（有调整时可选）","cancelBtn":"取消","confirmBtn":"✓ 确认","resetPrefix":"恢复 · ","dragHint":"拖动调整","presets":"预设","linkOn":"取消关联","linkOff":"关联数值","rawHint":"原始值（CSS 语法）","adjustSaved":"调整已保存。将附加到你的下一个提示。","deliveredToast":"标注已随消息发送给智能体","secText":"文本","secFill":"填充","secTypography":"排版","secSize":"尺寸与布局","secSpacing":"间距","secBorder":"边框","secConstraints":"约束与定位","secEffects":"效果","sizeWH":"宽 × 高","marginQ":"外边距","paddingQ":"内边距","radiusQ":"圆角","styleBold":"粗体","styleItalic":"斜体","styleUnderline":"下划线","shadowSX":"水平偏移","shadowSY":"垂直偏移","shadowBlur":"模糊","shadowSpread":"扩展","shadowColor":"颜色","shadowInset":"内阴影","tfTX":"水平位移","tfTY":"垂直位移","tfSX":"水平缩放","tfSY":"垂直缩放","tfRot":"旋转","alignL":"左","alignC":"中","alignR":"右","alignJ":"两端","prop.color":"文字颜色","prop.background-color":"背景色","prop.opacity":"不透明度","prop.font-family":"字体","prop.font-weight":"字重","prop.font-style":"字形","prop.font-size":"字号","prop.line-height":"行高","prop.letter-spacing":"字间距","prop.text-align":"对齐","prop.text-decoration":"文本装饰","prop.text-transform":"大小写转换","prop.width":"宽度","prop.height":"高度","prop.min-width":"最小宽度","prop.max-width":"最大宽度","prop.min-height":"最小高度","prop.max-height":"最大高度","prop.display":"显示","prop.position":"定位","prop.top":"上","prop.right":"右","prop.bottom":"下","prop.left":"左","prop.z-index":"层级","prop.flex-direction":"Flex 方向","prop.flex-wrap":"Flex 换行","prop.justify-content":"主轴对齐","prop.align-items":"交叉轴对齐","prop.align-content":"内容对齐","prop.gap":"间距","prop.row-gap":"行间距","prop.column-gap":"列间距","prop.overflow":"溢出","prop.margin-top":"上外边距","prop.margin-right":"右外边距","prop.margin-bottom":"下外边距","prop.margin-left":"左外边距","prop.padding-top":"上内边距","prop.padding-right":"右内边距","prop.padding-bottom":"下内边距","prop.padding-left":"左内边距","prop.border-width":"边框宽度","prop.border-style":"边框样式","prop.border-color":"边框颜色","prop.border-radius":"圆角","prop.box-shadow":"阴影","prop.transform":"变换","drawTool":"绘制","drawTitle":"自由画布","drawHint":"在页面上绘制。Esc 退出。","drawBrush":"画笔","drawErase":"擦除","drawText":"文本","drawRect":"矩形","drawCircle":"椭圆","drawArrow":"箭头","drawClear":"清空绘图","drawExit":"退出画布","drawBlack":"黑色","drawRed":"红色，修改","drawBlue":"蓝色，强调","drawGreen":"绿色","drawShapes":"形状","drawLine":"直线","drawStep":"步骤","drawUndo":"撤销","drawRedo":"重做","adjustUndo":"撤销","adjustRedo":"重做","drawSend":"添加到聊天","drawColor":"颜色","drawWidth":"粗细","drawThin":"细","drawMedium":"中","drawThick":"粗","drawSentHint":"已添加到聊天。将随你的下一条消息发送。","drawShotFail":"无法截取屏幕","drawWhite":"白色","eyeTitle":"显示/隐藏图钉","statusTitle":"Live Review 运行中","toolbarMoveTitle":"移动工具栏（拖动或点击停靠 · 双击重置）","toolbarMoveAria":"移动工具栏","toolbarHiddenTitle":"显示工具栏","toolbarHideTitle":"隐藏工具栏","toolbarDockedToast":"工具栏已停靠：{position}","pendingTitle":"标注将随你的下一条消息发送","pendingCount":"{n} 条待发送","restoredPins":"Redline: 已恢复 {n} 个图钉","a11yAuditPage":"页面无障碍审计","a11yAuditScanned":"已扫描 {scanned} 个元素，{findings} 个问题","a11yAuditNoIssues":"在已扫描的元素中未发现无障碍问题。","a11yAuditGroupContrast":"对比度","a11yAuditGroupName":"可访问名称","a11yAuditGroupAlt":"图片替代文本","a11yAuditGroupRole":"角色","a11yAuditGroupTargetSize":"目标尺寸","a11yAuditGroupOverflow":"水平溢出","a11yAuditIssuesCount":"{n} 个问题","title":"指向页面元素 — 智能体直接改代码","lang":"语言","langDesc":"浮层与聊天卡片语言。自动跟随本应用。","auto":"自动（跟随应用）","theme":"主题","themeDesc":"浮层在页面上的外观","themeDark":"深色","themeLight":"浅色","themeContrast":"高对比度","hotkeys":"快捷键","hotkeyComment":"评论模式键","hotkeyAdjust":"调整模式键","hotkeyDraw":"绘制模式键","capture":"点击后按下按键","duplicateKey":"该快捷键已被其他模式使用。请选择另一个。","screenshot":"截图","screenshotDesc":"为每个标注附加标记区域的裁剪截图","pad":"上下文边距（px）","links":"项目","repo":"GitHub 仓库","issues":"报告问题","saveError":"设置未保存","notLoaded":"无法从服务读取设置，因此未作更改","unreachable":"Redline 服务不可达","savedNote":"已保存","panelDrag":"拖动移动 · 双击恢复默认位置","tplTitle":"评论模板","tplDesc":"一键插入评论输入框的消息。保存后生效。","tplAdd":"添加模板","tplEdit":"编辑","tplRemove":"删除","tplSave":"保存","tplCancel":"取消","tplEmpty":"暂无自定义模板 - 使用内置模板。","tplReset":"恢复默认","tplPlaceholder":"模板文本","tourReplay":"再次显示引导","tourReplayDesc":"引导会在下一个注入浮层的页面重新出现。","hotkeyHidePins":"隐藏标注键","reservedKey":"“{k}”被浏览器或应用保留，无法到达页面。","supportTitle":"在 GitHub 上为项目加星","supportMessage":"如果这个浮层帮你省了时间，去 GitHub 点个 ⭐ 只需几秒，还能帮更多人发现它。","starAction":"GitHub 加星","supportThanks":"感谢支持！每一颗 Star 都能让项目帮到更多人。","supportDismiss":"关闭","update.title":"更新","update.checking":"正在检查更新…","update.current":"您已是最新版本。","update.available":"有新版本 {version} 可用。","update.installing":"正在安装 {version}…","update.restart":"{version} 已安装。重启 harness 以完成更新。","update.manual":"有新版本 {version} 可用。此副本并非通过 npm 安装；请在设置 → 插件中更新。","update.failed":"检查更新失败：{error}","update.version":"版本 {version}","update.check":"检查更新","update.install":"立即更新","update.notes":"版本说明","update.whatsNew":"新功能","whatsNew.title":"{version} 的新功能","whatsNew.close":"关闭","whatsNew.star":"喜欢 Redline 吗？ ","whatsNew.starLink":"去 GitHub 点个 Star","whatsNew.starDismiss":"不再询问","support.star":"⭐","support.thanks":"感谢支持！每一颗 Star 都能让项目帮到更多人。","alignCenter":"居中对齐","alignJustify":"两端对齐","alignLeft":"左对齐","alignRight":"右对齐","all":"全部","annotationFallback":"批注","annotationPinLabel":"批注图钉","applyFix":"应用并固定","attachSpacing":"盒模型间距","auditCheckAlt":"缺少图片替代文本","auditCheckContrast":"文本对比度不足","auditCheckName":"缺少可访问名称","auditCheckOverflow":"水平溢出","auditCheckTargetSize":"点击目标尺寸过小","auditClean":"此分类无问题","auditCleanHint":"所有已扫描元素均通过此项检查。","auditFixOverflowSummary":"限制 {excess} 溢出（{after}）","auditFixPropSummary":"修复 {prop}：{before} → {after}","auditFixTargetSummary":"调整目标尺寸 {before} → ≥{after}","auditLiveFixComment":"无障碍实时修复（{check}）：{detail}","auditMeasured":"实测 {val}","auditScanningProgress":"正在扫描 DOM… {p}%","auditTabAlt":"替代文本","auditTabOverflow":"溢出","auditTabTarget":"目标尺寸","auditTitle":"无障碍与溢出审计","back":"上一步","borderRadius":"边框与圆角","boxScrubHint":"{prop} — 左右拖动微调，点击输入数值","cancel":"取消","cancelRevert":"取消并还原","capturedPinContextAlt":"已捕获的图钉上下文","close":"关闭","composerTitle":"新建 Redline 批注","confirmPin":"确认并固定","copiedCss":"已复制 CSS 补丁","copiedSelector":"已复制选择器","cssChangesCount":"{n} 项 CSS 修改","delete":"删除","deletedPinToast":"已删除图钉 #{n}","dictate":"语音口述","dimensions":"尺寸","directText":"文本内容","dragDock":"拖动移动工具栏 · 双击居中重置","dragDockBrand":"Redline Atelier · 拖动移动","dragDrawDock":"拖动移动绘图栏 · 双击居中重置","drawColorAmber":"琥珀黄","drawColorBlue":"钴蓝","drawColorGreen":"翠绿","drawColorPurple":"紫罗兰","drawColorRed":"朱红","drawColorWhite":"粉笔白","drawDockMoveAria":"移动绘图工具栏","drawSelect":"选择并调整控制点","drawStudioAria":"矢量绘图工作室","drawWidthBold":"粗","drawWidthMed":"中","drawWidthThin":"细","duplicate":"复制图钉","duplicatedPinToast":"已复制为图钉 #{n}","editNote":"编辑评论","elevationShadow":"阴影与层级","fixAndPin":"修复并固定","groupConfirm":"批量批注 {n} 项","groupedElementsCount":"已成组 {n} 个元素","groupNoteTitle":"成组反馈","hintAdjust":"点击元素以检查盒模型、设计令牌和 CSS","hintAudit":"检查对比度、图片 Alt、触控目标与水平溢出","hintComment":"点击任意元素放置图钉 · 按住 Alt 测量间距","hintDraw":"矢量批注绘图 · 按住 Shift 以 15° 对齐 · Esc 退出","hintGroup":"选择多个元素并统一添加批注","hintRuler":"悬停元素查看外边距、内边距与 Flex 间距","hintViewport":"预览视口宽度已激活","imgScaleDownscaled":"缩小显示","imgScaleUpscaled":"放大显示","imgTelemetryLine":"原始 {nw}×{nh} · 渲染 {rw}×{rh}{scale}","inspect":"检查","jump":"定位","layoutFlow":"布局与流式排版","ledgerEmpty":"当前视图暂无图钉","ledgerEmptyHint":"按 C 批注任意元素，或按 V 记录实时 CSS 修改。","ledgerTitle":"图钉清单","linkMarginSides":"关联所有外边距方向","linkPaddingSides":"关联所有内边距方向","liveFixApplied":"已应用实时修复（{prop}）· 图钉 #{n}","modeAdjust":"样式工作台","modeAudit":"无障碍审计","modeComment":"评论","modeDraw":"绘图工作室","modeGroup":"成组","next":"下一步","noPropMatches":"没有匹配的 CSS 属性","note":"反馈说明","open":"未解决","pastedReferenceAlt":"粘贴的参考图","pause":"暂停","pinAriaLabel":"图钉 {n}：{label}","pinKindComment":"评论","pinKindGroup":"成组","pinKindStyle":"样式","pinNumberLabel":"图钉 #{n}","pinSaved":"图钉 #{n} 已发送给智能体","pinWord":"图钉","pinsCount":"{n} 个图钉","play":"播放","previewFix":"预览修复","primaryToolsAria":"主要工具","redo":"重做","removeImage":"移除图片","rescan":"重新扫描","reset":"重置","resolve":"标记已解决","resolvedStatus":"已解决","ruler":"光学标尺","save":"保存","scrubMarginHint":"左右拖动同时调整所有外边距","scrubPaddingHint":"左右拖动同时调整所有内边距","searchProps":"筛选属性（例如 padding、radius、shadow）…","sendPin":"发送图钉","sendSketch":"发送草图","sketchSent":"草图已发送给智能体","skip":"跳过","spotlight":"切换聚焦聚光灯","styleAdjustedComment":"已调整 {n} 项样式属性","styleInspectionNote":"样式检查备注","styleNotePlaceholder":"给智能体的可选说明…","styleWorkbench":"样式工作台","surfaceColor":"颜色与令牌","tabLayout":"布局","tabTypeFx":"排版与特效","tabVisual":"外观","tfScale":"缩放","themeChanged":"主题：{name}","themeNameDark":"曜石暗黑","themeNameHc":"高对比度 AAA","themeNameLight":"雪花纸白","tmplContrastLabel":"修复对比度","tmplContrastText":"提高文本对比度以达到 WCAG AA 标准（4.5:1 以上）。","tmplCopyLabel":"精简文案","tmplCopyText":"精简并优化此处文案，使其更易于快速浏览。","tmplMobileLabel":"移动端换行","tmplMobileText":"检查移动端换行布局，避免出现水平溢出。","tmplSpacingLabel":"收紧间距","tmplSpacingText":"收紧此处的内边距和对齐方式，使其与周围视觉节奏保持一致。","toggleOff":"关","toggleOn":"开","toolAudit":"页面无障碍与溢出审计","toolbarAria":"Redline Atelier 工具栏","toolGroup":"多元素成组批注","toolLedger":"图钉清单","toolRuler":"光学盒模型标尺","toolThemeCycle":"主题：{theme}（点击切换）","tourAgentHandoff":"智能体交付","tourAppliedBadge":"已应用 ✓","tourBoxModelStudio":"盒模型工作室","tourCssBeforeAfter":"CSS 修改前后对比","tourDialogLabel":"Redline Atelier 产品导览","tourDomMeta":"DOM + 2x 截图","tourDragScrub":"拖动微调","tourKicker1":"01 / 指向与批注","tourKicker2":"02 / 盒模型工作室","tourKicker3":"03 / 实时无障碍与三点矢量","tourKicker4":"04 / 磁吸浮岛与交付","tourLiveAudit":"实时无障碍审计","tourLiveElement":"实时页面元素","tourMagneticSnap":"磁吸边缘停靠","tourMockCta":"升级工作区","tourMockSub":"无限浏览器红线批注与样式差异","tourSampleBilling":"季度账单摘要","tourSampleCanvasLabel":"提升对比度至 AA+","tourSampleNote":"提高按钮对比度并将圆角改为 12px","tourSentBadge":"已发给智能体","tourStart":"开始批注","tourStep1Desc":"按 C 锁定真实 DOM 节点，语音或输入反馈意见，将选择器与 2× 高清截图上下文直接发送给编程智能体。","tourStep1Title":"指向任意元素，放置编号红线图钉","tourStep2Desc":"按 V 打开样式工作台——直接在 Margin/Padding 数值上拖动实时微调像素，并输出精确的修改前后 CSS 差异。","tourStep2Title":"拖动微调间距并实时编辑 CSS 差异","tourStep3Desc":"在审计抽屉（A）中点击“修复并固定”即可在页面实时预览对比度修复，或按 D 绘制三点曲线箭头与画布直输文本。","tourStep3Title":"实时应用无障碍修复并在画布直接批注","tourStep4Desc":"借助磨砂落点预览将浮岛拖动至屏幕任意边缘，并在图钉清单（L）中统一管理每个图钉、修复和矢量草图。","tourStep4Title":"随处磁吸停靠，输出结构化 JSON","tourSyncedBadge":"已同步","tourTab1":"01 图钉","tourTab2":"02 样式","tourTab3":"03 审计与绘图","tourTab4":"04 停靠与交付","tourTimeline":"预览时间轴","tourTryAudit":"运行无障碍审计 (A)","tourTryLedger":"打开图钉清单 (L)","tourTryPin":"体验图钉模式 (C)","tourTryStyle":"体验样式工作台 (V)","tourVectorText":"三点矢量与文本","transformFx":"变换特效","tweakStyle":"微调 CSS","typography":"排版","visualBoxModel":"交互式盒模型","vpDesktop":"桌面端","vpLaptop":"笔记本","vpMobile":"手机端","vpTablet":"平板","componentStack":"组件栈","copiedSource":"已复制源码位置","copySource":"复制源码","sourceLocation":"源码位置","baselineCapturedToast":"已保存基线快照","baselinesReadyToast":"有 {n} 个基线快照可供对比","diffAccept":"确认通过","diffAcceptTitle":"确认修复并清除基线快照","diffAcceptedToast":"已验证修复 · 基线已清除","diffAfterLabel":"修改后 · 实时","diffBeforeAlt":"修改前基线快照","diffBeforeLabel":"修改前","diffBlink":"修改前","diffBlinkHint":"切换完整修改前快照 (空格)","diffCompare":"对比","diffCompareBeforeAfter":"对比修改前 / 后","diffComputing":"分析中…","diffEmptyHint":"添加标记或调整样式时会自动保存修改前快照；页面刷新后可直接实时对比。","diffEmptyTitle":"暂无已保存的基线快照","diffExactMatch":"0.0% 一致","diffFollowUp":"补充","diffFollowUpTitle":"为此元素添加后续批注","diffModeOnion":"洋葱皮","diffModePixel":"像素差","diffModeSplit":"分屏","diffModesAria":"对比模式","diffNoBaselines":"当前页面暂无已保存的基线快照","diffOpacityAria":"基线不透明度","diffRescan":"重新计算像素差异","diffShort":"对比","diffTabBaselines":"对比","diffTargetMissing":"当前页面未找到该元素","diffTitle":"修改前 / 修改后 视觉对比","toolVisualDiff":"修改前 / 修改后 视觉对比 ({n} 个基线)","reproTool":"微复现","toolReproTitle":"录制 Bug 微复现 (3–8秒 + 交互轨迹)","reproDurationAria":"录制时长","reproLiveAct":"{n} 操作","reproTabClipTitle":"可选录制标签页短视频片段","reproClipOn":"视频已开","reproAddClip":"+ 视频","reproStopAttach":"停止并附加","modeReproPick":"附加复现","hintReproPick":"点击任意元素以附加微复现轨迹 · Esc 取消","reproAttachBtn":"录制微复现","reproRerecord":"重新录制","reproRemove":"移除微复现","reproCopyTrace":"复制复现时间线","reproCopied":"已复制微复现时间线","reproModeClip":"视频 + 轨迹","reproModeFrames":"关键帧 + 轨迹","reproModeTrace":"交互轨迹","reproStatActions":"{n} 操作","reproStatDom":"{n} DOM","reproStatErrors":"{n} 错误","reproStatNet":"{n} 4xx/5xx","reproKeyframeAlt":"捕获的复现关键帧","reproSignalsTitle":"检测到的异常信号","reproFilterIssues":"错误与网络","reproFilterActions":"交互操作","reproTimelineEmpty":"当前筛选下暂无事件。","reproAutoComment":"Bug 微复现 ({s}秒 · {act} 操作, {err} 错误, {net} 4xx/5xx)","reproCapturedToast":"已捕获 {s}秒复现 · {act} 操作, {err} 错误, {net} 4xx/5xx","reproPickTargetToast":"{summary} — 点击任意元素进行附加","reproCancelledToast":"已取消微复现录制","reproClipStartedToast":"标签页视频片段录制已开启","reproClipFallbackToast":"已跳过视频 · 正在捕获交互轨迹与关键帧","toolReference":"Figma / 设计稿叠层对比 (Onion-Skin)","modeRefSnap":"对齐设计稿","hintRefSnap":"点击任意元素以将设计稿精确对齐到该区域 · Esc 取消","refTitle":"设计稿叠层","refSubtitle":"Onion-Skin · Figma / 视觉参考稿","refDropTitle":"粘贴 (Ctrl+V)、拖入或选择设计稿","refDropHint":"支持 PNG、WebP、JPEG 或 SVG · 逐像素比对真实页面","refDropActive":"释放设计稿以开启 Onion-Skin 叠层比对","refSamplesLabel":"快速体验 Figma 示例稿","refInvalidImage":"无法读取图片 — 请粘贴或拖入 PNG、JPEG、WebP 或 SVG","refLoaded":"参考稿已加载 ({w}×{h}) · 可拖动或使用方向键微调","refAligned":"设计稿已对齐到目标元素","refRemoved":"已清除设计稿叠层","refToggleVis":"显示 / 隐藏设计稿","refReplace":"替换图片","refRemove":"移除设计稿","refLocked":"已锁定 (点击穿透)","refUnlocked":"未锁定 (移动 / 缩放)","refAnnotate":"标注视觉差异","refAnnotateHint":"设计稿已锁定 · 点击偏差元素即可添加标注 Pin","refOpacity":"透明度","refScale":"缩放","refFitWidth":"适配","refModeOnion":"叠层","refModeDiff":"差值","refModeMultiply":"正片叠底","refSplit":"分屏","refSplitPos":"分屏卷帘位置","refSplitCurtain":"卷帘","refBlendAria":"叠层混合模式","refAnchorScroll":"跟随页面滚动","refAnchorFixed":"固定视口","refSnapTitle":"点击页面元素以将设计稿对齐到其边界","refSnapElement":"吸附到元素","refNudgeHint":"解锁时方向键微调 1px · Shift+方向键 10px","refContextLabel":"Figma / 设计稿对齐信息","refDetachContext":"移除设计稿上下文","refAutoComment":"与 {name} 存在对齐差异：{summary}","simStatesAria":"强制交互状态","simMatchedRules":"匹配 {n} 条 CSS 规则","simNoMatchedRules":"匹配 0 条 CSS 规则","simFocusRingOk":"焦点环","simFocusRingMissing":"缺少可见焦点环 (WCAG 2.4.7)","simForceStateAria":"强制 :{state} 状态","simSchemeDark":"深色","simSchemeLight":"浅色","simSchemeAuto":"深色/浅色","simSchemeAutoOpt":"自动","simSchemeCycleHint":"切换页面配色 (自动 → 深色 → 浅色)","simZoom200Short":"缩放 200%","simZoomHint":"测试 WCAG 1.4.4 文本缩放 / 200% 缩放","simTextSpacingShort":"WCAG 1.4.12","simTextSpacingHint":"测试 WCAG 1.4.12 文本间距 (1.5× 行高, 0.12em 字距, 0.16em 词距)","styleStateNote":"状态检查 ({state})","simClippedShort":"{n} 处截断","simRibbonTag":"状态模拟","simStudioTitle":"状态与 WCAG 模拟器","simColorSchemeLabel":"页面配色方案","simSchemeRulesApplied":"已应用 {n} 条原生 @media 规则","simSchemeTokenApplied":"已启用 color-scheme 与根主题","simZoomLabel":"缩放 / 重排","simTextSpacingTitle":"文本间距 (WCAG 1.4.12)","simReducedMotionTitle":"减少动态效果","simReflowIssues":"{c} 处截断 · 横向溢出 {x}px","simReflowClean":"重排正常 · 0 处截断","simOpenAudit":"无障碍审计","simResetToast":"已重置页面状态模拟","simPinContextLabel":"模拟状态","auditCheckClipping":"文本被截断 (WCAG 1.4.4 / 1.4.12)","dockMoreToolsTitle":"更多工具"},"ru":{"pickHint":"Кликните по элементу, чтобы привязать замечание · Esc: отмена","adjustHint":"Кликните по элементу, чтобы поправить стиль · Esc: отмена","commentTool":"Комментарий","commentTitle":"Комментарий","adjustTool":"Стили","adjustTitle":"Правка стилей","composerPlaceholder":"Что здесь поменять?","sendTitle":"Сохранить аннотацию (Enter)","shotOn":"Скриншот приложен","composerClose":"Закрыть и отменить комментарий","pasteTooLarge":"Изображение слишком большое (макс. 4 МБ)","pasteRemove":"Убрать приложенное изображение","charCountHint":"Рекомендуется до 300 символов","undo":"Отменить","pseudoElement":"Элемент","cssPastedApplied":"Применено настроек: {n}","cssPastedIgnored":"Пропущено значений: {n}","eyedropper":"Взять цвет со страницы","eyedropperPickHint":"Возьмите цвет со снимка (приблизительно) · Esc отмена","eyedropperFail":"Не удалось снять страницу для выбора цвета","templatesLabel":"Шаблоны","templateAlignDesign":"Выровнять по дизайну","templateReduceSpacing":"Уменьшить отступы","templateIncreaseContrast":"Повысить контраст","templateFixOverflow":"Починить переполнение","templateExplainWhy":"Объясни, почему это проблема","attachesTo":"прикрепляется к чату сессии","savedHint":"Сохранено. Нажмите «Отправить» на карточке над полем ввода","saveFailed":"Не удалось сохранить: ","editComment":"Изменить комментарий…","saveEdit":"Сохранить правку","resolved":"Закрыть","reopen":"Вернуть","del":"Удалить","pinStale":"Элемент не найден. Метка устарела. Перетащите маркер, чтобы закрепить её заново.","ambiguousSelectorWarning":"Этот селектор находит на странице элементов: {n}.","ambiguousSelectorDetail":"Селектор: {selector}","focusMode":"Фокус","focusModeExit":"Выйти из фокуса","focusModeActive":"В фокусе: {label}. Esc: выход.","focusModeDismiss":"Скрыть режим фокуса","duplicatePin":"Дублировать","duplicateHint":"Кликните по элементу, чтобы продублировать метку. Esc: отмена.","duplicateDone":"Метка продублирована.","pinDimensions":"Размеры","ancestorTrail":"Кликните по предку, чтобы закрепить заново","copyCss":"Копировать CSS","cssCopied":"CSS скопирован","cssCopyFailed":"Не удалось скопировать CSS","copySelector":"Копировать селектор","selectorCopied":"Селектор скопирован","tokenSuggestions":"Токены дизайна","a11yTitle":"Доступность","imgDetails":"Данные изображения","unitToggle":"Переключить px / rem","viewportCustomHint":"200–4000 px","viewportCustomAdd":"Сохранить свою ширину","viewportCustomInvalid":"Ширина должна быть от 200 до 4000 px","dictateTitle":"Надиктовать комментарий","dictateListening":"Слушаю…","dictateDenied":"Доступ к микрофону запрещён","dictateError":"Не удалось распознать речь","dictateUnsupported":"Диктовка не поддерживается этим браузером","tourSkip":"Пропустить","tourNext":"Далее","tourFinish":"Готово","tourComment":"Режим комментария: укажите элемент и напишите, что поменять.","tourAdjust":"Режим стилей: правьте стили вживую, с отменой и повтором.","tourDraw":"Режим рисования: рисуйте по странице кистью и ластиком.","tourSend":"Отправьте комментарий, и счётчик очереди появится здесь, пока агент его не закроет.","imgDetailsFormat":"Формат","imgDetailsSize":"Исходный → отрисованный","imgDetailsUpscaled":"Файл меньше отображаемого (на экране на {p}% больше)","imgDetailsDownscaled":"Файл больше отображаемого (на экране на {p}% меньше)","imgDetailsAltMissing":"Нет атрибута alt","a11yContrast":"Контраст текста","a11yAccessibleName":"Доступное имя","a11yImgAlt":"Alt изображения","a11yRole":"Роль","a11yTargetSize":"Размер цели","a11yPass":"ОК","a11yFail":"Провал","a11yWarn":"Внимание","a11yUnknown":"Неизвестно","a11yNotApplicable":"н/д","a11yFixApply":"Применить","a11yFixDiscard":"Отклонить","a11yFixContrastProposal":"Контраст {before} → {after} (отношение {ratioBefore} → {ratioAfter})","a11yFixAltProposal":"Alt-текст: {value}","a11yFixApplied":"Исправление применено.","a11yFixDiscarded":"Исправление отклонено.","pinDeleted":"Аннотация удалена.","a11yNoAutoFix":"Автоматического исправления для этой проверки нет.","a11yFixContrastUnavailable":"С этим фоном контраст 4.5:1 не набрать. Меняйте фон.","auditFixComment":"Исправление доступности (контраст текста)","auditFixCommentAlt":"Исправление доступности (alt-текст изображения)","groupBtn":"Группа","groupHint":"Кликайте по элементам, потом нажмите Enter","groupCreated":"Группа создана","viewportLabel":"Ширина превью","viewportReset":"Во всю ширину","rulerOnTitle":"Линейка включена: удерживайте Alt для измерения","rulerOffTitle":"Линейка выключена","rulerAria":"Линейка","rulerAnchorHint":"Удерживайте Alt и наводите курсор для измерения · C комментирует · Esc очищает","rulerMeasureSuffix":"Alt для измерения","rulerParent":"Родитель","rulerSpacingTitle":"Не отправлять расстояния","rulerSpacingAria":"Убрать расстояния","inspectorStates":"Состояния","quality":"Качество захвата","qualityDesc":"Качество JPEG и максимальный размер фрагментов","qualityLight":"Лёгкое","qualityStandard":"Обычное","qualityHigh":"Высокое","timeout":"Таймаут захвата (с)","timeoutDesc":"Сколько ждать медленную съёмку перед упрощённым фрагментом. При 0 ожидание не ограничено.","captureRunning":"Снимаю страницу…","captureSimplified":"Снимаю без изображений…","captureCancel":"Отмена","captureTimeoutFallback":"Съёмка заняла слишком много времени; пробую без изображений","captureTimeoutFailed":"Съёмка не успела завершиться","auditCancel":"Отмена","auditPartial":"Частичные результаты: аудит прерван","auditLimit":"Лимит элементов аудита","auditLimitDesc":"Сколько элементов проверяет аудит страницы (50–2000)","drawDock":"Позиция панели рисования","drawDockDesc":"Где закреплены инструменты рисования","drawDockLeft":"Слева (вертикально)","drawDockTop":"Сверху (горизонтально)","drawDockRight":"Справа (вертикально)","drawDockBottom":"Снизу (над основной панелью)","toolbarDock":"Позиция основной панели","toolbarDockDesc":"Где закреплена основная панель","toolbarHide":"Скрыть основную панель","toolbarHideDesc":"Свернуть панель в небольшую ручку","mainToolbarDock":"Позиция основной панели","mainToolbarDockDesc":"Где закреплена основная панель","mainToolbarDockBottomLeft":"Снизу слева","mainToolbarDockBottomCenter":"Снизу по центру","mainToolbarDockBottomRight":"Снизу справа","mainToolbarDockTopLeft":"Сверху слева","mainToolbarDockTopCenter":"Сверху по центру","mainToolbarDockTopRight":"Сверху справа","mainToolbarHide":"Скрыть основную панель","mainToolbarHideDesc":"Свернуть панель в небольшую ручку","inspectorFilterPlaceholder":"Фильтр свойств","inspectorFilterNoResults":"Ничего не подходит под фильтр","inspectorFilterClear":"Сбросить фильтр","viewPending":"Посмотреть ожидающие аннотации","sendNow":"Отправить аннотации агенту сейчас","sendBtn":"Отправить","discard":"Отбросить аннотации","removePin":"Убрать эту метку","noComment":"(без комментария)","panelClose":"Закрыть (превью будет отброшено)","commentOptional":"Комментарий (не обязателен, если есть правки)","cancelBtn":"Отмена","confirmBtn":"✓ Подтвердить","resetPrefix":"Сбросить · ","dragHint":"тяните, чтобы настроить","presets":"пресеты","linkOn":"Разъединить значения","linkOff":"Связать значения","rawHint":"сырое значение (синтаксис CSS)","adjustSaved":"Правки сохранены. Прикрепятся к следующему сообщению.","deliveredToast":"Аннотации отправлены агенту вместе с сообщением","secText":"Текст","secFill":"Фон и заливка","secTypography":"Типографика","secSize":"Размер и раскладка","secSpacing":"Отступы","secBorder":"Рамка","secConstraints":"Габариты и позиция","secEffects":"Эффекты","sizeWH":"Ширина × Высота","marginQ":"Внешний отступ","paddingQ":"Внутренний отступ","radiusQ":"Радиус рамки","styleBold":"Жирный","styleItalic":"Курсив","styleUnderline":"Подчёркнутый","shadowSX":"Смещение X","shadowSY":"Смещение Y","shadowBlur":"Размытие","shadowSpread":"Растяжение","shadowColor":"Цвет","shadowInset":"Внутренняя","tfTX":"Сдвиг X","tfTY":"Сдвиг Y","tfSX":"Масштаб X","tfSY":"Масштаб Y","tfRot":"Поворот","alignL":"L","alignC":"C","alignR":"R","alignJ":"J","prop.color":"Цвет текста","prop.background-color":"Фон","prop.opacity":"Прозрачность","prop.font-family":"Шрифт","prop.font-weight":"Насыщенность","prop.font-style":"Стиль шрифта","prop.font-size":"Размер шрифта","prop.line-height":"Межстрочный интервал","prop.letter-spacing":"Трекинг","prop.text-align":"Выравнивание","prop.text-decoration":"Оформление","prop.text-transform":"Регистр","prop.width":"Ширина","prop.height":"Высота","prop.min-width":"Мин. ширина","prop.max-width":"Макс. ширина","prop.min-height":"Мин. высота","prop.max-height":"Макс. высота","prop.display":"Отображение","prop.position":"Позиционирование","prop.top":"Сверху","prop.right":"Справа","prop.bottom":"Снизу","prop.left":"Слева","prop.z-index":"Слой","prop.flex-direction":"Направление flex","prop.flex-wrap":"Перенос flex","prop.justify-content":"По главной оси","prop.align-items":"По поперечной оси","prop.align-content":"Распределение строк","prop.gap":"Промежуток","prop.row-gap":"Промежуток по строкам","prop.column-gap":"Промежуток по колонкам","prop.overflow":"Переполнение","prop.margin-top":"Отступ сверху","prop.margin-right":"Отступ справа","prop.margin-bottom":"Отступ снизу","prop.margin-left":"Отступ слева","prop.padding-top":"Внутр. отступ сверху","prop.padding-right":"Внутр. отступ справа","prop.padding-bottom":"Внутр. отступ снизу","prop.padding-left":"Внутр. отступ слева","prop.border-width":"Толщина рамки","prop.border-style":"Стиль рамки","prop.border-color":"Цвет рамки","prop.border-radius":"Радиус рамки","prop.box-shadow":"Тень","prop.transform":"Трансформация","drawTool":"Рисовать","drawTitle":"Свободный холст","drawHint":"Рисуйте по странице. Esc: выход.","drawBrush":"Кисть","drawErase":"Ластик","drawText":"Текст","drawRect":"Прямоугольник","drawCircle":"Эллипс","drawArrow":"Стрелка","drawClear":"Очистить рисунки","drawExit":"Выйти из холста","drawBlack":"Чёрный","drawRed":"Красный (для правок)","drawBlue":"Синий (для акцентов)","drawGreen":"Зелёный","drawShapes":"Фигуры","drawLine":"Линия","drawStep":"Шаг","drawUndo":"Отменить","drawRedo":"Повторить","adjustUndo":"Отменить","adjustRedo":"Повторить","drawSend":"Добавить в чат","drawColor":"Цвет","drawWidth":"Толщина","drawThin":"Тонкая","drawMedium":"Средняя","drawThick":"Толстая","drawSentHint":"Добавлено в чат. Уйдёт вместе со следующим сообщением.","drawShotFail":"Не удалось снять экран","drawWhite":"Белый","eyeTitle":"Показать/скрыть метки","statusTitle":"Live Review активен","toolbarMoveTitle":"Переместить панель (перетащите или щёлкните, чтобы пристыковать · двойной клик: сброс)","toolbarMoveAria":"Переместить панель","toolbarHiddenTitle":"Показать панель","toolbarHideTitle":"Скрыть панель","toolbarDockedToast":"Панель пристыкована: {position}","pendingTitle":"Аннотации ждут следующего сообщения в чате","pendingCount":"{n} в очереди","restoredPins":"Redline: восстановлено меток: {n}","a11yAuditPage":"Аудит доступности страницы","a11yAuditScanned":"Проверено элементов: {scanned}, находок: {findings}","a11yAuditNoIssues":"В проверенных элементах проблем доступности не найдено.","a11yAuditGroupContrast":"Контраст","a11yAuditGroupName":"Доступное имя","a11yAuditGroupAlt":"Alt изображения","a11yAuditGroupRole":"Роль","a11yAuditGroupTargetSize":"Размер цели","a11yAuditGroupOverflow":"Горизонтальное переполнение","a11yAuditIssuesCount":"Находок: {n}","title":"Указывайте на элементы страницы — агент правит код","lang":"Язык","langDesc":"Язык оверлея и карточки в чате. «Авто» следует за приложением.","auto":"Авто (как в приложении)","theme":"Тема","themeDesc":"Как оверлей выглядит на странице","themeDark":"Тёмная","themeLight":"Светлая","themeContrast":"Высокий контраст","hotkeys":"Горячие клавиши","hotkeyComment":"Клавиша режима комментария","hotkeyAdjust":"Клавиша режима стилей","hotkeyDraw":"Клавиша режима рисования","capture":"Кликните здесь и нажмите клавишу","duplicateKey":"Эта комбинация уже занята другим режимом. Выберите другую.","screenshot":"Скриншот","screenshotDesc":"Прикладывать обрезанный скриншот размеченной области к каждой метке","pad":"Отступ контекста (px)","links":"Проект","repo":"Репозиторий на GitHub","issues":"Сообщить о проблеме","saveError":"Настройки не сохранены","notLoaded":"Не удалось прочитать настройки из сервиса, поэтому ничего не изменено","unreachable":"Сервис Redline недоступен","savedNote":"Сохранено","panelDrag":"Тяните, чтобы сдвинуть · двойной клик: сброс","tplTitle":"Шаблоны комментариев","tplDesc":"Готовые фразы для поля комментария. Изменения применяются при сохранении.","tplAdd":"Добавить шаблон","tplEdit":"Изменить","tplRemove":"Удалить","tplSave":"Сохранить","tplCancel":"Отмена","tplEmpty":"Своих шаблонов нет, поэтому используются встроенные.","tplReset":"Вернуть стандартные","tplPlaceholder":"Текст шаблона","tourReplay":"Показать тур заново","tourReplayDesc":"Тур вернётся на следующей странице, куда внедрится оверлей.","hotkeyHidePins":"Клавиша скрытия меток","reservedKey":"Клавишу «{k}» перехватывает браузер или приложение, и до страницы она не доходит.","supportTitle":"Поставьте звезду проекту на GitHub","supportMessage":"Если оверлей экономит вам время, ⭐ на GitHub займёт секунды и поможет другим найти проект.","starAction":"Поставить звезду","supportThanks":"Спасибо! Каждая звезда помогает проекту.","supportDismiss":"Скрыть","update.title":"Обновления","update.checking":"Проверяю обновления…","update.current":"У вас последняя версия.","update.available":"Доступна версия {version}.","update.installing":"Ставлю {version}…","update.restart":"Версия {version} установлена. Перезапустите harness.","update.manual":"Доступна версия {version}. Эта копия установлена не из npm; обновите её через «Settings → Plugins».","update.failed":"Проверка обновлений не удалась: {error}","update.version":"Версия {version}","update.check":"Проверить обновления","update.install":"Обновить","update.notes":"Заметки о релизе","update.whatsNew":"Что нового","whatsNew.title":"Что нового в {version}","whatsNew.close":"Закрыть","whatsNew.star":"Нравится Redline? ","whatsNew.starLink":"Поставить звезду на GitHub","whatsNew.starDismiss":"Больше не спрашивать","support.star":"⭐","support.thanks":"Спасибо! Каждая звезда помогает проекту.","alignCenter":"По центру","alignJustify":"По ширине","alignLeft":"По левому краю","alignRight":"По правому краю","all":"Все","annotationFallback":"Аннотация","annotationPinLabel":"Метка аннотации","applyFix":"Применить и закрепить","attachSpacing":"Отступы блока","auditCheckAlt":"Отсутствует alt у изображения","auditCheckContrast":"Низкий контраст текста","auditCheckName":"Отсутствует доступное имя","auditCheckOverflow":"Горизонтальное переполнение","auditCheckTargetSize":"Слишком маленькая область нажатия","auditClean":"В этой категории проблем нет","auditCleanHint":"Все проверенные элементы прошли эту проверку.","auditFixOverflowSummary":"Ограничить переполнение {excess} ({after})","auditFixPropSummary":"Исправить {prop}: {before} → {after}","auditFixTargetSummary":"Увеличить цель {before} → ≥{after}","auditLiveFixComment":"Живое исправление A11y ({check}): {detail}","auditMeasured":"Измерено {val}","auditScanningProgress":"Сканирование DOM… {p}%","auditTabAlt":"Alt","auditTabOverflow":"Переполнение","auditTabTarget":"Цели","auditTitle":"Аудит A11y и переполнения","back":"Назад","borderRadius":"Рамка и скругление","boxScrubHint":"{prop} — тяните влево/вправо или нажмите для ввода","cancel":"Отмена","cancelRevert":"Отменить и вернуть","capturedPinContextAlt":"Снимок контекста метки","close":"Закрыть","composerTitle":"Новая заметка Redline","confirmPin":"Подтвердить и закрепить","copiedCss":"CSS-патч скопирован","copiedSelector":"Селектор скопирован","cssChangesCount":"Правок CSS: {n}","delete":"Удалить","deletedPinToast":"Метка #{n} удалена","dictate":"Голосовая диктовка","dimensions":"Размеры","directText":"Текст элемента","dragDock":"Перетащите панель · Двойной клик: по центру","dragDockBrand":"Redline Atelier · Перетащите для перемещения","dragDrawDock":"Перетащите панель рисования · Двойной клик: по центру","drawColorAmber":"Янтарный","drawColorBlue":"Кобальт","drawColorGreen":"Изумрудный","drawColorPurple":"Фиолетовый","drawColorRed":"Киноварь","drawColorWhite":"Мел","drawDockMoveAria":"Переместить панель рисования","drawSelect":"Выбор и настройка точек","drawStudioAria":"Студия векторного рисования","drawWidthBold":"Толстая","drawWidthMed":"Средняя","drawWidthThin":"Тонкая","duplicate":"Дублировать метку","duplicatedPinToast":"Продублировано как метка #{n}","editNote":"Изменить комментарий","elevationShadow":"Тень и высота","fixAndPin":"Исправить и закрепить","groupConfirm":"Комментарий к {n}","groupedElementsCount":"Сгруппировано элементов: {n}","groupNoteTitle":"Групповой отзыв","hintAdjust":"Кликните элемент для инспекции Box Model, токенов и CSS","hintAudit":"Проверьте контраст, alt-текст, размер целей и переполнение","hintComment":"Кликните любой элемент для метки · Alt для замера","hintDraw":"Векторные заметки · Shift для шага 15° · Esc: выход","hintGroup":"Выберите несколько элементов и прокомментируйте вместе","hintRuler":"Наведите на элементы, чтобы увидеть Margin, Padding и Gap","hintViewport":"Активна ширина превью","imgScaleDownscaled":"уменьшено","imgScaleUpscaled":"увеличено","imgTelemetryLine":"Исходный {nw}×{nh} · Отрисован {rw}×{rh}{scale}","inspect":"Инспектировать","jump":"Перейти","layoutFlow":"Раскладка и поток","ledgerEmpty":"В этом представлении нет меток","ledgerEmptyHint":"Нажмите C для комментария к элементу или V для живой правки CSS.","ledgerTitle":"Журнал меток","linkMarginSides":"Связать все стороны внешнего отступа","linkPaddingSides":"Связать все стороны внутреннего отступа","liveFixApplied":"Живое исправление применено ({prop}) · Метка #{n}","modeAdjust":"Мастерская стилей","modeAudit":"Аудит A11y","modeComment":"Комментарий","modeDraw":"Студия рисования","modeGroup":"Группа","next":"Далее","noPropMatches":"Подходящих CSS-свойств нет","note":"Заметка","open":"Открытые","pastedReferenceAlt":"Вставленный референс","pause":"Пауза","pinAriaLabel":"Метка {n}: {label}","pinKindComment":"комментарий","pinKindGroup":"группа","pinKindStyle":"стиль","pinNumberLabel":"Метка #{n}","pinSaved":"Метка #{n} отправлена агенту","pinWord":"Метка","pinsCount":"Меток: {n}","play":"Воспроизвести","previewFix":"Предпросмотр правки","primaryToolsAria":"Основные инструменты","redo":"Повторить","removeImage":"Удалить изображение","rescan":"Пересканировать","reset":"Сбросить","resolve":"Закрыть","resolvedStatus":"Решено","ruler":"Оптическая линейка","save":"Сохранить","scrubMarginHint":"Тяните влево/вправо, чтобы изменить все внешние отступы","scrubPaddingHint":"Тяните влево/вправо, чтобы изменить все внутренние отступы","searchProps":"Фильтр свойств (padding, radius, shadow)…","sendPin":"Отправить метку","sendSketch":"Отправить эскиз","sketchSent":"Эскиз отправлен агенту","skip":"Пропустить","spotlight":"Переключить фокус-подсветку","styleAdjustedComment":"Изменено свойств стиля: {n}","styleInspectionNote":"Заметка по стилю","styleNotePlaceholder":"Необязательная заметка для агента…","styleWorkbench":"Мастерская стилей","surfaceColor":"Цвета и токены","tabLayout":"Макет","tabTypeFx":"Текст и FX","tabVisual":"Вид","tfScale":"Масштаб","themeChanged":"Тема: {name}","themeNameDark":"Обсидиан Студия","themeNameHc":"Высокий контраст AAA","themeNameLight":"Алебастр","tmplContrastLabel":"Поправить контраст","tmplContrastText":"Повысить контраст текста до стандарта WCAG AA (4.5:1+).","tmplCopyLabel":"Улучшить текст","tmplCopyText":"Сократить и прояснить текст для более быстрого чтения.","tmplMobileLabel":"Мобильный перенос","tmplMobileText":"Проверить перенос на мобильных экранах и убрать горизонтальное переполнение.","tmplSpacingLabel":"Выровнять отступы","tmplSpacingText":"Подтянуть отступы и выравнивание в соответствии с окружающим ритмом.","toggleOff":"Выкл","toggleOn":"Вкл","toolAudit":"Аудит A11y и переполнения страницы","toolbarAria":"Панель Redline Atelier","toolGroup":"Группа элементов","toolLedger":"Журнал меток","toolRuler":"Оптическая линейка Box-Model","toolThemeCycle":"Тема: {theme} (кликните для смены)","tourAgentHandoff":"ПЕРЕДАЧА АГЕНТУ","tourAppliedBadge":"Применено ✓","tourBoxModelStudio":"СТУДИЯ BOX-MODEL","tourCssBeforeAfter":"CSS ДО → ПОСЛЕ","tourDialogLabel":"Обзор продукта Redline Atelier","tourDomMeta":"DOM + 2x скриншот","tourDragScrub":"Тяните для правки","tourKicker1":"01 / УКАЖИТЕ И ПРОКОММЕНТИРУЙТЕ","tourKicker2":"02 / СТУДИЯ BOX-MODEL","tourKicker3":"03 / ЖИВОЙ A11Y И 3-ТОЧЕЧНЫЙ ВЕКТОР","tourKicker4":"04 / МАГНИТНАЯ ПАНЕЛЬ И JSON","tourLiveAudit":"ЖИВОЙ A11Y-АУДИТ","tourLiveElement":"ЖИВОЙ ЭЛЕМЕНТ","tourMagneticSnap":"МАГНИТНАЯ ПРИВЯЗКА","tourMockCta":"Улучшить тариф","tourMockSub":"Безлимитные ревью и CSS-диффы в браузере","tourSampleBilling":"Квартальная сводка счетов","tourSampleCanvasLabel":"Поднять контраст AA+","tourSampleNote":"Увеличить контраст кнопки и скругление до 12px","tourSentBadge":"Отправлено агенту","tourStart":"Начать ревью","tourStep1Desc":"Нажмите C, чтобы выбрать узел DOM, продиктовать или ввести правку и передать селектор со скриншотом 2× напрямую агенту.","tourStep1Title":"Укажите на элемент и поставьте нумерованную метку","tourStep2Desc":"Нажмите V для мастерской стилей — тяните значения Margin/Padding мышью в реальном времени и формируйте точные CSS-диффы.","tourStep2Title":"Тяните отступы и редактируйте CSS-диффы вживую","tourStep3Desc":"Нажмите «Исправить и закрепить» в аудите (A) для мгновенной правки контраста на странице или D для 3-точечных стрелок и текста на холсте.","tourStep3Title":"Применяйте A11y-правки вживую и рисуйте на холсте","tourStep4Desc":"Перетащите плавающую панель с предпросмотром стыковки к любому краю и управляйте метками, правками и эскизами в Журнале (L).","tourStep4Title":"Пристыкуйте панель в любом месте и передайте чистый JSON","tourSyncedBadge":"СИНХРОНИЗИРОВАНО","tourTab1":"01 Метка","tourTab2":"02 Стили","tourTab3":"03 Аудит и Холст","tourTab4":"04 Панель и Агент","tourTimeline":"Шкала предпросмотра","tourTryAudit":"Открыть аудит A11y (A)","tourTryLedger":"Открыть журнал меток (L)","tourTryPin":"Попробовать метки (C)","tourTryStyle":"Открыть мастерскую стилей (V)","tourVectorText":"3-ТОЧЕЧНЫЙ ВЕКТОР И ТЕКСТ","transformFx":"Эффекты трансформации","tweakStyle":"Править CSS","typography":"Типографика","visualBoxModel":"Интерактивный Box Model","vpDesktop":"Десктоп","vpLaptop":"Ноутбук","vpMobile":"Смартфон","vpTablet":"Планшет","componentStack":"Стек компонентов","copiedSource":"Путь к исходнику скопирован","copySource":"Копировать исходник","sourceLocation":"Исходный код","baselineCapturedToast":"Базовый снимок сохранён","baselinesReadyToast":"Готово базовых снимков для сравнения: {n}","diffAccept":"Принять","diffAcceptTitle":"Подтвердить правку и очистить базовый снимок","diffAcceptedToast":"Правка подтверждена · снимок очищен","diffAfterLabel":"После · Живой DOM","diffBeforeAlt":"Базовый снимок До","diffBeforeLabel":"До","diffBlink":"До","diffBlinkHint":"Показать полный снимок До (Пробел)","diffCompare":"Сравнить","diffCompareBeforeAfter":"Сравнить До / После","diffComputing":"Анализ…","diffEmptyHint":"Поставьте пин или измените стиль, чтобы автоматически сохранить снимок До. После перезагрузки сравните До и После на месте.","diffEmptyTitle":"Сохранённых базовых снимков нет","diffExactMatch":"0,0% совпад.","diffFollowUp":"Заметка","diffFollowUpTitle":"Добавить новую заметку к элементу","diffModeOnion":"Калька","diffModePixel":"Пиксели","diffModeSplit":"Шторка","diffModesAria":"Режимы сравнения","diffNoBaselines":"На этой странице пока нет базовых снимков","diffOpacityAria":"Прозрачность снимка До","diffRescan":"Пересчитать разницу пикселей","diffShort":"Diff","diffTabBaselines":"Diff","diffTargetMissing":"Элемент не найден на странице","diffTitle":"Визуальный Diff До / После","toolVisualDiff":"Визуальный Diff До / После ({n})","reproTool":"Репро","toolReproTitle":"Записать микро-репро бага (3–8с + трассировка)","reproDurationAria":"Длительность клипа","reproLiveAct":"{n} действ.","reproTabClipTitle":"Опционально записать видеоклип вкладки","reproClipOn":"Клип ВКЛ","reproAddClip":"+ Клип","reproStopAttach":"Стоп и прикрепить","modeReproPick":"Прикрепить репро","hintReproPick":"Кликните по любому элементу, чтобы прикрепить репро · Esc отмена","reproAttachBtn":"Записать репро","reproRerecord":"Записать снова","reproRemove":"Удалить микро-репро","reproCopyTrace":"Скопировать таймлайн","reproCopied":"Таймлайн микро-репро скопирован","reproModeClip":"Клип + Трассировка","reproModeFrames":"Кадры + Трассировка","reproModeTrace":"Трассировка","reproStatActions":"{n} действ.","reproStatDom":"{n} DOM","reproStatErrors":"{n} ош.","reproStatNet":"{n} 4xx/5xx","reproKeyframeAlt":"Захваченный ключевой кадр","reproSignalsTitle":"Обнаруженные сигналы","reproFilterIssues":"Ошибки и сеть","reproFilterActions":"Действия","reproTimelineEmpty":"В этом фильтре нет событий.","reproAutoComment":"Микро-репро бага ({s}с · {act} действ., {err} ош., {net} 4xx/5xx)","reproCapturedToast":"Записано {s}с репро · {act} действ., {err} ош., {net} 4xx/5xx","reproPickTargetToast":"{summary} — кликните по элементу для прикрепления","reproCancelledToast":"Запись микро-репро отменена","reproClipStartedToast":"Запись видео вкладки активна","reproClipFallbackToast":"Видео пропущено · запись трассировки и кадров","toolReference":"Figma / Референс-оверлей (Onion-Skin)","modeRefSnap":"Выровнять макет","hintRefSnap":"Кликните по элементу, чтобы выровнять макет поверх него · Esc отмена","refTitle":"Референс-оверлей","refSubtitle":"Onion-Skin · Макет Figma / Дизайн","refDropTitle":"Вставьте (Ctrl+V), перетащите или выберите макет","refDropHint":"PNG, WebP, JPEG или SVG · Сверка выравнивания пиксель в пиксель","refDropActive":"Отпустите макет, чтобы включить слой Onion-Skin","refSamplesLabel":"Демо-макеты Figma","refInvalidImage":"Не удалось прочитать изображение — вставьте PNG, JPEG, WebP или SVG","refLoaded":"Референс загружен ({w}×{h}) · Перетаскивайте или двигайте стрелками","refAligned":"Макет выровнен по элементу","refRemoved":"Референс-оверлей очищен","refToggleVis":"Показать / скрыть макет","refReplace":"Заменить изображение","refRemove":"Удалить макет","refLocked":"Закреплён (Click-Through)","refUnlocked":"Свободен (Движение / Масштаб)","refAnnotate":"Отметить расхождение","refAnnotateHint":"Референс закреплён · Кликните по смещённому элементу для пина","refOpacity":"Прозрачность","refScale":"Масштаб","refFitWidth":"По ширине","refModeOnion":"Onion","refModeDiff":"Diff","refModeMultiply":"Multiply","refSplit":"Шторка","refSplitPos":"Позиция шторки","refSplitCurtain":"Шторка","refBlendAria":"Режим наложения","refAnchorScroll":"Привязка к странице","refAnchorFixed":"Фикс. во вьюпорте","refSnapTitle":"Кликните по элементу страницы, чтобы совместить с ним макет","refSnapElement":"Привязать к элементу","refNudgeHint":"Стрелки: 1px · Shift+Стрелки: 10px пока не закреплён","refContextLabel":"Сверка с Figma / Референсом","refDetachContext":"Открепить контекст референса","refAutoComment":"Расхождение выравнивания с {name}: {summary}","simStatesAria":"Принудительные состояния","simMatchedRules":"Найдено правил CSS: {n}","simNoMatchedRules":"0 совпадений CSS","simFocusRingOk":"Кольцо фокуса","simFocusRingMissing":"Нет видимого фокуса (WCAG 2.4.7)","simForceStateAria":"Включить состояние :{state}","simSchemeDark":"Тёмная","simSchemeLight":"Светлая","simSchemeAuto":"Тёмная/Светлая","simSchemeAutoOpt":"Авто","simSchemeCycleHint":"Сменить цветовую схему (Авто → Тёмная → Светлая)","simZoom200Short":"Масштаб 200%","simZoomHint":"Проверить WCAG 1.4.4 Масштаб 200%","simTextSpacingShort":"WCAG 1.4.12","simTextSpacingHint":"Проверить WCAG 1.4.12 Интервалы текста (строка 1.5×, буквы 0.12em, слова 0.16em)","styleStateNote":"Проверка состояния ({state})","simClippedShort":"обрезано: {n}","simRibbonTag":"Сим. сост.","simStudioTitle":"Состояния и WCAG-симулятор","simColorSchemeLabel":"Цветовая схема","simSchemeRulesApplied":"Активно @media правил: {n}","simSchemeTokenApplied":"Активен color-scheme и корневая тема","simZoomLabel":"Масштаб / Рефлоу","simTextSpacingTitle":"Интервалы текста (WCAG 1.4.12)","simReducedMotionTitle":"Уменьшение движения","simReflowIssues":"обрезано: {c} · гориз. переполнение {x}px","simReflowClean":"Чистый рефлоу · 0 обрезаний","simOpenAudit":"Аудит A11y","simResetToast":"Симуляции состояний сброшены","simPinContextLabel":"Симуляция","auditCheckClipping":"Обрезка текста (WCAG 1.4.4 / 1.4.12)","dockMoreToolsTitle":"Ещё инструменты"}};
  const entry = __req("index.js");
  entry.bootRedlineOverlay({ cssText: REDLINE_CSS, locales: UI_LOCALES });
})();
