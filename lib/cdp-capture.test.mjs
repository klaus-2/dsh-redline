import test from "node:test";
import assert from "node:assert/strict";
import {
  parseCdpEndpoints,
  isLoopbackWebSocketUrl,
  pickBestCdpTarget,
  clampCdpClipRect,
  captureViaCdp,
  resetCdpProbeCache,
} from "./cdp-capture.js";

test("parseCdpEndpoints enforces loopback-only SSRF protection and preserves priority", () => {
  const endpoints = parseCdpEndpoints({
    DSH_CDP_URL: "http://evil.example.com:9222, http://127.0.0.1:9333, ws://localhost:9444",
    REDLINE_CDP_PORT: "9555",
  });

  assert.equal(endpoints.some((u) => u.includes("evil.example.com")), false);
  assert.equal(endpoints[0], "http://127.0.0.1:9333");
  assert.equal(endpoints[1], "http://localhost:9444");
  assert.equal(endpoints[2], "http://127.0.0.1:9555");
  assert.ok(endpoints.includes("http://127.0.0.1:9222"));
  assert.ok(endpoints.includes("http://127.0.0.1:9223"));
});

test("isLoopbackWebSocketUrl accepts only loopback ws/wss URLs", () => {
  assert.equal(isLoopbackWebSocketUrl("ws://127.0.0.1:9222/devtools/page/1"), true);
  assert.equal(isLoopbackWebSocketUrl("ws://localhost:9222/devtools/page/1"), true);
  assert.equal(isLoopbackWebSocketUrl("wss://[::1]:9222/devtools/page/1"), true);
  assert.equal(isLoopbackWebSocketUrl("ws://10.0.0.5:9222/devtools/page/1"), false);
  assert.equal(isLoopbackWebSocketUrl("http://127.0.0.1:9222/devtools/page/1"), false);
  assert.equal(isLoopbackWebSocketUrl("not-a-url"), false);
});

test("pickBestCdpTarget prioritizes exact URL, then pathname, then origin, ignoring extensions and non-loopback targets", () => {
  const targets = [
    { type: "page", url: "devtools://devtools/bundled/inspector.html", webSocketDebuggerUrl: "ws://127.0.0.1:9222/devtools/page/dt" },
    { type: "page", url: "http://127.0.0.1:3000/demo", webSocketDebuggerUrl: "ws://evil.com:9222/devtools/page/ssrf" },
    { type: "page", url: "http://127.0.0.1:3000/other", webSocketDebuggerUrl: "ws://127.0.0.1:9222/devtools/page/origin" },
    { type: "page", url: "http://127.0.0.1:3000/demo?a=1", webSocketDebuggerUrl: "ws://127.0.0.1:9222/devtools/page/path" },
    { type: "page", url: "http://127.0.0.1:3000/demo?a=2", webSocketDebuggerUrl: "ws://127.0.0.1:9222/devtools/page/exact" },
  ];

  assert.equal(pickBestCdpTarget(targets, "http://127.0.0.1:3000/demo?a=2")?.webSocketDebuggerUrl, "ws://127.0.0.1:9222/devtools/page/exact");
  assert.equal(pickBestCdpTarget(targets, "http://127.0.0.1:3000/demo?a=99")?.webSocketDebuggerUrl, "ws://127.0.0.1:9222/devtools/page/path");
  assert.equal(pickBestCdpTarget(targets, "http://127.0.0.1:3000/missing")?.webSocketDebuggerUrl, "ws://127.0.0.1:9222/devtools/page/origin");
});

test("clampCdpClipRect stays strictly inside viewport bounds and rejects degenerate rects", () => {
  assert.equal(clampCdpClipRect({ x: 0, y: 0, width: 2, height: 10 }, { width: 1280, height: 800 }), null);
  const clamped = clampCdpClipRect({ x: -20, y: 798, width: 300, height: 200, scale: 3 }, { width: 1280, height: 800 });
  assert.deepEqual(clamped, { x: 0, y: 796, width: 300, height: 4, scale: 2 });
});

test("captureViaCdp discovers target, invokes Page.captureScreenshot with clip, and caches negative probes", async () => {
  resetCdpProbeCache();
  const sentCommands = [];
  let wsClosed = false;

  class MockWebSocket {
    constructor(url) {
      this.url = url;
      this.readyState = 1;
      this.listeners = new Map();
      queueMicrotask(() => {
        for (const fn of this.listeners.get("open") || []) fn();
      });
    }
    addEventListener(type, fn) {
      if (!this.listeners.has(type)) this.listeners.set(type, []);
      this.listeners.get(type).push(fn);
    }
    send(payload) {
      const parsed = JSON.parse(payload);
      sentCommands.push(parsed);
      queueMicrotask(() => {
        for (const fn of this.listeners.get("message") || []) {
          fn({ data: JSON.stringify({ id: parsed.id, result: { data: "RkFLRV9KUEVH" } }) });
        }
      });
    }
    close() {
      this.readyState = 3;
      wsClosed = true;
    }
  }

  let fetchCalls = 0;
  const mockFetch = async (url) => {
    fetchCalls += 1;
    assert.equal(url, "http://127.0.0.1:9222/json/list");
    return {
      ok: true,
      async json() {
        return [
          {
            type: "page",
            url: "http://127.0.0.1:3000/app",
            webSocketDebuggerUrl: "ws://127.0.0.1:9222/devtools/page/abc",
          },
        ];
      },
    };
  };

  const shot = await captureViaCdp({
    pageUrl: "http://127.0.0.1:3000/app",
    rect: { x: 40, y: 50, width: 220, height: 120, scale: 1.5 },
    viewport: { width: 1440, height: 900, dpr: 2 },
    quality: 86,
    endpoints: ["http://127.0.0.1:9222"],
    fetchImpl: mockFetch,
    WebSocketImpl: MockWebSocket,
  });

  assert.equal(shot.ok, true);
  assert.equal(shot.engine, "cdp");
  assert.equal(shot.clipped, true);
  assert.equal(shot.width, 220);
  assert.equal(shot.height, 120);
  assert.equal(shot.dataUrl, "data:image/jpeg;base64,RkFLRV9KUEVH");
  assert.equal(wsClosed, true);
  assert.equal(sentCommands.length, 1);
  assert.equal(sentCommands[0].method, "Page.captureScreenshot");
  assert.deepEqual(sentCommands[0].params.clip, { x: 40, y: 50, width: 220, height: 120, scale: 1.5 });
  assert.equal(fetchCalls, 1);

  // Verify negative-probe TTL cache prevents repeated network hits when CDP is down
  resetCdpProbeCache();
  let failCalls = 0;
  const failingFetch = async () => {
    failCalls += 1;
    throw new Error("ECONNREFUSED");
  };
  const firstMiss = await captureViaCdp({
    env: {},
    fetchImpl: failingFetch,
    WebSocketImpl: MockWebSocket,
    now: 1000,
  });
  assert.equal(firstMiss.ok, false);
  assert.equal(firstMiss.unavailable, true);
  const callsAfterFirst = failCalls;
  assert.ok(callsAfterFirst >= 1);

  const cachedMiss = await captureViaCdp({
    env: {},
    fetchImpl: failingFetch,
    WebSocketImpl: MockWebSocket,
    now: 5000,
  });
  assert.equal(cachedMiss.ok, false);
  assert.equal(cachedMiss.error, "cdp-unavailable-cached");
  assert.equal(failCalls, callsAfterFirst, "negative cache must avoid re-probing within TTL");
  resetCdpProbeCache();
});
