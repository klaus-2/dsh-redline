import test from "node:test";
import assert from "node:assert/strict";

import {
  normalizeSourcePath,
  parseDebugStack,
  parseLocationString,
  componentNameFromFile,
  formatSourceLocation,
  formatSourceSummary,
  frameworkDisplayName,
  inspectElementSource,
  clearSourceCache,
} from "./component-source.js";
import { detectComponentName } from "./dom.js";
import { formatContext } from "../../../lib/index.js";

function mockEl({ tagName = "BUTTON", attrs = {}, parentElement = null, props = {} } = {}) {
  const attrMap = new Map(Object.entries(attrs));
  return Object.assign(
    {
      nodeType: 1,
      tagName,
      parentElement,
      getAttribute(name) {
        return attrMap.has(name) ? attrMap.get(name) : null;
      },
    },
    props
  );
}

test("component-source: normalizes bundler URLs, Windows/POSIX workspace paths, and filters node_modules", () => {
  assert.equal(
    normalizeSourcePath("webpack-internal:///(app-pages-browser)/./src/components/Button.tsx?t=1730000"),
    "src/components/Button.tsx"
  );
  assert.equal(
    normalizeSourcePath("turbopack:///[project]/app/billing/PlanCard.tsx"),
    "app/billing/PlanCard.tsx"
  );
  assert.equal(
    normalizeSourcePath("http://localhost:3000/@fs/Users/dev/my-app/src/components/Card.vue?v=1234"),
    "src/components/Card.vue"
  );
  assert.equal(
    normalizeSourcePath("C:\\Users\\alice\\repo\\src\\routes\\Checkout.svelte"),
    "src/routes/Checkout.svelte"
  );
  assert.equal(
    normalizeSourcePath("rsc://React/Server/file:///workspace/app/dashboard/page.tsx"),
    "app/dashboard/page.tsx"
  );
  assert.equal(normalizeSourcePath("http://localhost:3000/node_modules/react-dom/cjs/react-dom.development.js"), "");
  assert.equal(componentNameFromFile("src/app/billing/page.tsx"), "BillingPage");
  assert.equal(componentNameFromFile("src/components/upgrade-button.svelte"), "UpgradeButton");
  assert.deepEqual(parseLocationString("src/components/Button.tsx:42:13"), {
    file: "src/components/Button.tsx",
    line: 42,
    column: 13,
  });
});

test("component-source: extracts React 18 __reactFiber$ + _debugSource, unwraps memo/forwardRef, and skips Next internals", () => {
  function UpgradeButton() {}
  const MemoPlanCard = { $$typeof: Symbol.for("react.memo"), type: function PlanCard() {} };
  const ForwardSection = { $$typeof: Symbol.for("react.forward_ref"), render: function BillingSection() {} };
  function InnerLayoutRouter() {}

  const routerFiber = { type: InnerLayoutRouter, return: null };
  const sectionFiber = { type: ForwardSection, return: routerFiber };
  const cardFiber = { type: MemoPlanCard, return: sectionFiber };
  const buttonOwnerFiber = {
    type: UpgradeButton,
    _debugSource: {
      fileName: "/Users/dev/app/src/components/UpgradeButton.tsx",
      lineNumber: 42,
      columnNumber: 9,
    },
    return: cardFiber,
  };
  const hostFiber = {
    type: "button",
    _debugSource: {
      fileName: "/Users/dev/app/src/components/UpgradeButton.tsx",
      lineNumber: 42,
      columnNumber: 9,
    },
    _debugOwner: buttonOwnerFiber,
    return: buttonOwnerFiber,
  };

  const el = mockEl({
    attrs: { "data-testid": "upgrade-workspace-btn" },
    props: { __reactFiber$abc123: hostFiber },
  });

  const src = inspectElementSource(el, { fresh: true, win: {} });
  assert.equal(src.framework, "react");
  assert.equal(src.component, "UpgradeButton");
  assert.equal(src.file, "src/components/UpgradeButton.tsx");
  assert.equal(src.shortFile, "UpgradeButton.tsx");
  assert.equal(src.line, 42);
  assert.equal(src.column, 9);
  assert.equal(src.location, "src/components/UpgradeButton.tsx:42");
  assert.equal(src.shortLocation, "UpgradeButton.tsx:42");
  assert.equal(src.testId, "upgrade-workspace-btn");
  assert.equal(src.testIdAttr, "data-testid");
  assert.deepEqual(src.stack, ["UpgradeButton", "PlanCard", "BillingSection"]);
  assert.equal(detectComponentName(el), "UpgradeButton");
  assert.equal(formatSourceSummary(src), "<UpgradeButton> · UpgradeButton.tsx:42");
});

test("component-source: extracts React 19 _debugStack (V8 & Safari) and Next.js RSC owner boundaries", () => {
  const v8Stack = [
    "Error: react-stack-top-frame",
    "    at jsxDEV (http://localhost:3000/node_modules/react/cjs/react-jsx-dev-runtime.development.js:244:10)",
    "    at PlanHeading (http://localhost:3000/_next/static/chunks/app/billing/PlanCard.tsx:18:11)",
    "    at BillingPage (http://localhost:3000/_next/static/chunks/app/billing/page.tsx:55:5)",
  ].join("\n");

  const parsedV8 = parseDebugStack(new Error());
  assert.ok(parsedV8 === null || typeof parsedV8.file === "string");

  const hostFiber = {
    type: "h3",
    _debugStack: { stack: v8Stack },
    _debugOwner: {
      name: "PlanHeading",
      env: "Server",
      debugStack: { stack: v8Stack },
      owner: {
        name: "BillingPage",
        env: "Server",
      },
    },
    return: null,
  };

  const el = mockEl({ tagName: "H3", props: { __reactFiber$r19: hostFiber } });
  const src = inspectElementSource(el, { fresh: true, win: {} });
  assert.equal(src.framework, "next");
  assert.equal(src.rsc, true);
  assert.equal(src.component, "PlanHeading");
  assert.equal(src.file, "app/billing/PlanCard.tsx");
  assert.equal(src.line, 18);
  assert.equal(src.column, 11);
  assert.deepEqual(src.stack, ["PlanHeading", "BillingPage"]);
  assert.equal(frameworkDisplayName(src.framework, src.rsc), "Next.js · RSC");

  // Firefox / Safari format check
  const ffParsed = parseDebugStack(
    "HeroButton@http://localhost:5173/src/components/HeroButton.tsx?t=999:73:4\nApp@http://localhost:5173/src/App.tsx:12:2"
  );
  assert.deepEqual(
    { file: ffParsed.file, line: ffParsed.line, column: ffParsed.column, component: ffParsed.component },
    { file: "src/components/HeroButton.tsx", line: 73, column: 4, component: "HeroButton" }
  );
});

test("component-source: extracts Vue 3 __vueParentComponent, data-v-inspector, <script setup> basename, and Vue 2 __vue__", () => {
  const nuxtPage = { type: { name: "NuxtPage" }, parent: null };
  const releaseView = { type: { __file: "/workspace/src/views/ReleaseBoard.vue" }, parent: nuxtPage };
  const checklistCard = {
    type: { __name: "ReleaseChecklist", __file: "/workspace/src/components/ReleaseChecklist.vue" },
    parent: releaseView,
  };

  const vue3El = mockEl({
    tagName: "ARTICLE",
    attrs: {
      "data-v-inspector": "src/components/ReleaseChecklist.vue:27:5",
      "data-testid": "release-checklist-card",
    },
    props: {
      __vueParentComponent: checklistCard,
    },
  });

  const v3Src = inspectElementSource(vue3El, { fresh: true });
  assert.equal(v3Src.framework, "vue");
  assert.equal(v3Src.component, "ReleaseChecklist");
  assert.equal(v3Src.file, "src/components/ReleaseChecklist.vue");
  assert.equal(v3Src.line, 27);
  assert.equal(v3Src.column, 5);
  assert.equal(v3Src.testId, "release-checklist-card");
  assert.deepEqual(v3Src.stack, ["ReleaseChecklist", "ReleaseBoard"]);

  const vue2El = mockEl({
    tagName: "DIV",
    props: {
      __vue__: {
        $options: { name: "LegacyModal", __file: "src/legacy/LegacyModal.vue" },
        $parent: null,
      },
    },
  });
  const v2Src = inspectElementSource(vue2El, { fresh: true });
  assert.equal(v2Src.framework, "vue");
  assert.equal(v2Src.component, "LegacyModal");
  assert.equal(v2Src.file, "src/legacy/LegacyModal.vue");
});

test("component-source: extracts Svelte 4/5 __svelte_meta, Astro attributes, custom elements, and test IDs", () => {
  const svelteEl = mockEl({
    tagName: "DIV",
    attrs: { "data-cy": "metric-turnaround" },
    props: {
      __svelte_meta: {
        loc: { file: "src/lib/components/MetricTile.svelte", line: 19, column: 4 },
        parent: {
          loc: { file: "src/routes/MetricsStrip.svelte", line: 8, column: 2 },
          parent: null,
        },
      },
    },
  });

  const svelteSrc = inspectElementSource(svelteEl, { fresh: true });
  assert.equal(svelteSrc.framework, "svelte");
  assert.equal(svelteSrc.component, "MetricTile");
  assert.equal(svelteSrc.file, "src/lib/components/MetricTile.svelte");
  assert.equal(svelteSrc.line, 19);
  assert.equal(svelteSrc.column, 4);
  assert.equal(svelteSrc.testId, "metric-turnaround");
  assert.equal(svelteSrc.testIdAttr, "data-cy");
  assert.deepEqual(svelteSrc.stack, ["MetricTile", "MetricsStrip"]);

  const astroEl = mockEl({
    tagName: "SECTION",
    attrs: {
      "data-astro-source-file": "/repo/src/components/HeroBanner.astro",
      "data-astro-source-loc": "14:6",
    },
  });
  const astroSrc = inspectElementSource(astroEl, { fresh: true });
  assert.equal(astroSrc.framework, "astro");
  assert.equal(astroSrc.component, "HeroBanner");
  assert.equal(astroSrc.location, "src/components/HeroBanner.astro:14");

  const customEl = mockEl({ tagName: "ACME-PRICING-CARD" });
  const customSrc = inspectElementSource(customEl, { fresh: true });
  assert.equal(customSrc.framework, "web-component");
  assert.equal(customSrc.component, "acme-pricing-card");
});

test("component-source: WeakMap caching, fresh invalidation, and throwing Proxy resilience", () => {
  const el = mockEl({
    attrs: { "data-source": "src/components/Alert.tsx:10:2" },
  });
  const first = inspectElementSource(el);
  const second = inspectElementSource(el);
  assert.strictEqual(first, second);
  assert.equal(first.location, "src/components/Alert.tsx:10");

  clearSourceCache(el);
  const third = inspectElementSource(el);
  assert.notStrictEqual(first, third);
  assert.equal(third.location, "src/components/Alert.tsx:10");

  const hostileProxy = new Proxy(
    {},
    {
      ownKeys() {
        throw new Error("cross-origin");
      },
      get() {
        throw new Error("cross-origin");
      },
    }
  );
  assert.equal(inspectElementSource(hostileProxy, { fresh: true }), null);
  assert.equal(formatSourceLocation("src/App.tsx", 12, 4, { includeColumn: true }), "src/App.tsx:12:4");
});

test("lib/index formatContext: emits sanitized Component, Source file:line:col, Component stack, and Test ID", () => {
  const { text } = formatContext({
    pageUrl: "http://localhost:3000/",
    pageTitle: "Playground",
    pins: [
      {
        id: "p1",
        tag: "button",
        selector: '[data-testid="upgrade-workspace-btn"]',
        label: "button#hero-cta-btn",
        component: "UpgradeButton",
        source: {
          framework: "next",
          component: "UpgradeButton\nInjected",
          file: "src/components/PlanCard.tsx",
          shortFile: "PlanCard.tsx",
          line: 42,
          column: 8,
          location: "src/components/PlanCard.tsx:42",
          shortLocation: "PlanCard.tsx:42",
          testId: "upgrade-workspace-btn",
          testIdAttr: "data-testid",
          rsc: true,
          stack: ["UpgradeButton", "PlanCard", "BillingSection"],
        },
        comment: "Increase button radius to 12px",
      },
    ],
  });

  assert.ok(text.includes("Component: <UpgradeButton Injected> (Next.js · RSC)"));
  assert.ok(text.includes("Source: src/components/PlanCard.tsx:42:8"));
  assert.ok(text.includes("Component stack: UpgradeButton < PlanCard < BillingSection"));
  assert.ok(text.includes('Test ID: data-testid="upgrade-workspace-btn"'));
});
