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

export function componentNameFromFile(filePath) {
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

export function normalizeSourcePath(rawPath) {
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

export function basenameOfPath(filePath) {
  if (typeof filePath !== "string" || !filePath) return "";
  const clean = filePath.replace(/\\/g, "/");
  const idx = clean.lastIndexOf("/");
  return idx >= 0 ? clean.slice(idx + 1) : clean;
}

export function parseLocationString(raw) {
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
export function parseDebugStack(debugStack) {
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

export function formatSourceLocation(file, line = null, column = null, { includeColumn = false } = {}) {
  if (!file) return "";
  if (Number.isFinite(line) && line > 0) {
    if (includeColumn && Number.isFinite(column) && column > 0) {
      return `${file}:${line}:${column}`;
    }
    return `${file}:${line}`;
  }
  return file;
}

export function frameworkDisplayName(framework, rsc = false) {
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

export function formatSourceSummary(source) {
  if (!source || typeof source !== "object") return "";
  const comp = source.component ? `<${source.component}>` : "";
  const loc = source.shortLocation || source.location || "";
  if (comp && loc) return `${comp} · ${loc}`;
  if (loc) return loc;
  if (comp) return comp;
  if (source.testId) return `[${source.testIdAttr || "data-testid"}="${source.testId}"]`;
  return "";
}

export function hasSourceInfo(source) {
  if (!source || typeof source !== "object") return false;
  return Boolean(source.component || source.file || source.testId);
}

export function clearSourceCache(el = null) {
  if (!SOURCE_CACHE) return;
  if (el && typeof el === "object") {
    SOURCE_CACHE.delete(el);
  }
}

export function inspectElementSource(el, { fresh = false, win = typeof window !== "undefined" ? window : null } = {}) {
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
