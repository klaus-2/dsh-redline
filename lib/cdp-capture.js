// SPDX-License-Identifier: MIT
// Lightweight zero-dependency Chrome DevTools Protocol (CDP) native viewport capture.
// Uses Node's built-in fetch + WebSocket (Node 22+) with loopback-only SSRF protection
// and fast negative-probe caching so non-CDP sessions pay near-zero overhead.

const DEFAULT_CDP_PORTS = [9222, 9223];
const NEGATIVE_PROBE_TTL_MS = 15_000;
const DISCOVERY_TIMEOUT_MS = 350;
const CAPTURE_DEFAULT_TIMEOUT_MS = 4000;

let cachedUnavailableUntil = 0;
let cachedEndpointBase = "";

function isLoopbackHostname(hostname) {
  const host = String(hostname || "").trim().toLowerCase();
  return host === "127.0.0.1" || host === "localhost" || host === "::1" || host === "[::1]";
}

function normalizeLoopbackCdpBase(raw) {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (trimmed === "") return null;
  const candidate = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : /^wss?:\/\//i.test(trimmed)
      ? trimmed.replace(/^ws/i, "http")
      : `http://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (!isLoopbackHostname(parsed.hostname)) return null;
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    return `${parsed.protocol}//${parsed.host}`;
  } catch {
    return null;
  }
}

export function parseCdpEndpoints(env = process.env) {
  const seen = new Set();
  const list = [];
  const push = (raw) => {
    const base = normalizeLoopbackCdpBase(raw);
    if (base && !seen.has(base)) {
      seen.add(base);
      list.push(base);
    }
  };
  if (env && typeof env === "object") {
    for (const key of ["DSH_CDP_URL", "REDLINE_CDP_URL", "CHROME_CDP_URL"]) {
      const value = env[key];
      if (typeof value === "string" && value.trim() !== "") {
        for (const part of value.split(",")) push(part);
      }
    }
    const rawPort = env.DSH_CDP_PORT ?? env.REDLINE_CDP_PORT ?? env.CHROME_CDP_PORT;
    if (rawPort !== undefined) {
      const port = Math.round(Number(rawPort));
      if (Number.isInteger(port) && port >= 1 && port <= 65535) {
        push(`http://127.0.0.1:${port}`);
      }
    }
  }
  for (const port of DEFAULT_CDP_PORTS) {
    push(`http://127.0.0.1:${port}`);
  }
  return list;
}

export function isLoopbackWebSocketUrl(raw) {
  if (typeof raw !== "string" || raw.trim() === "") return false;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "ws:" && parsed.protocol !== "wss:") return false;
    return isLoopbackHostname(parsed.hostname);
  } catch {
    return false;
  }
}

function safeOriginPath(urlStr) {
  try {
    const u = new URL(urlStr);
    return { origin: u.origin, pathname: u.pathname, href: u.href };
  } catch {
    return null;
  }
}

export function pickBestCdpTarget(targets, pageUrl = "") {
  if (!Array.isArray(targets) || targets.length === 0) return null;
  const pages = targets.filter(
    (t) =>
      t !== null &&
      typeof t === "object" &&
      t.type === "page" &&
      isLoopbackWebSocketUrl(t.webSocketDebuggerUrl) &&
      !String(t.url || "").startsWith("devtools://") &&
      !String(t.url || "").startsWith("chrome-extension://")
  );
  if (pages.length === 0) return null;

  const wanted = safeOriginPath(pageUrl);
  if (wanted) {
    const exact = pages.find((t) => t.url === wanted.href);
    if (exact) return exact;
    const samePath = pages.find((t) => {
      const parsed = safeOriginPath(t.url);
      return parsed !== null && parsed.origin === wanted.origin && parsed.pathname === wanted.pathname;
    });
    if (samePath) return samePath;
    const sameOrigin = pages.find((t) => {
      const parsed = safeOriginPath(t.url);
      return parsed !== null && parsed.origin === wanted.origin;
    });
    if (sameOrigin) return sameOrigin;
  }
  return pages[0];
}

export function clampCdpClipRect(rect, viewport = null) {
  if (!rect || typeof rect !== "object") return null;
  const x = Number(rect.x);
  const y = Number(rect.y);
  const width = Number(rect.width ?? rect.w);
  const height = Number(rect.height ?? rect.h);
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(width) || !Number.isFinite(height)) {
    return null;
  }
  if (width < 4 || height < 4) return null;
  const maxW = Number.isFinite(Number(viewport?.width ?? viewport?.w)) ? Math.max(16, Number(viewport.width ?? viewport.w)) : 16384;
  const maxH = Number.isFinite(Number(viewport?.height ?? viewport?.h)) ? Math.max(16, Number(viewport.height ?? viewport.h)) : 16384;
  const clampedX = Math.max(0, Math.min(maxW - 4, Math.floor(x)));
  const clampedY = Math.max(0, Math.min(maxH - 4, Math.floor(y)));
  const clampedW = Math.max(4, Math.min(maxW - clampedX, Math.ceil(width)));
  const clampedH = Math.max(4, Math.min(maxH - clampedY, Math.ceil(height)));
  const rawScale = Number(rect.scale ?? viewport?.dpr);
  const scale = Number.isFinite(rawScale) ? Math.max(0.5, Math.min(2, rawScale)) : 1;
  return {
    x: clampedX,
    y: clampedY,
    width: clampedW,
    height: clampedH,
    scale
  };
}

function sendCdpCaptureCommand(wsUrl, params, { timeoutMs = CAPTURE_DEFAULT_TIMEOUT_MS, WebSocketImpl = globalThis.WebSocket } = {}) {
  if (typeof WebSocketImpl !== "function") {
    return Promise.resolve({ ok: false, unavailable: true, error: "websocket-unavailable" });
  }
  if (!isLoopbackWebSocketUrl(wsUrl)) {
    return Promise.resolve({ ok: false, unavailable: true, error: "non-loopback-cdp-target" });
  }

  return new Promise((resolve) => {
    let settled = false;
    let ws = null;
    const finish = (res) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        if (ws && (ws.readyState === 0 || ws.readyState === 1)) {
          ws.close();
        }
      } catch {
      }
      resolve(res);
    };

    const timer = setTimeout(() => {
      finish({ ok: false, unavailable: false, error: "cdp-timeout" });
    }, Math.max(400, Math.min(15_000, Number(timeoutMs) || CAPTURE_DEFAULT_TIMEOUT_MS)));

    try {
      ws = new WebSocketImpl(wsUrl);
    } catch (error) {
      finish({ ok: false, unavailable: true, error: String(error?.message ?? error).slice(0, 120) });
      return;
    }

    const onOpen = () => {
      try {
        ws.send(JSON.stringify({ id: 1, method: "Page.captureScreenshot", params }));
      } catch (error) {
        finish({ ok: false, unavailable: false, error: String(error?.message ?? error).slice(0, 120) });
      }
    };

    const onMessage = (ev) => {
      try {
        const raw = typeof ev?.data === "string" ? ev.data : String(ev?.data ?? "");
        const msg = JSON.parse(raw);
        if (msg?.id !== 1) return;
        if (msg.error) {
          finish({ ok: false, unavailable: false, error: String(msg.error.message || "cdp-command-error").slice(0, 120) });
          return;
        }
        const b64 = msg?.result?.data;
        if (typeof b64 !== "string" || b64.length === 0) {
          finish({ ok: false, unavailable: false, error: "cdp-empty-frame" });
          return;
        }
        const mime = params.format === "png" ? "image/png" : "image/jpeg";
        finish({ ok: true, engine: "cdp", dataUrl: `data:${mime};base64,${b64}` });
      } catch {
        // Ignore malformed or unrelated CDP events
      }
    };

    const onError = () => finish({ ok: false, unavailable: true, error: "cdp-socket-error" });
    const onClose = () => finish({ ok: false, unavailable: false, error: "cdp-socket-closed" });

    if (typeof ws.addEventListener === "function") {
      ws.addEventListener("open", onOpen);
      ws.addEventListener("message", onMessage);
      ws.addEventListener("error", onError);
      ws.addEventListener("close", onClose);
    } else {
      ws.onopen = onOpen;
      ws.onmessage = onMessage;
      ws.onerror = onError;
      ws.onclose = onClose;
    }
  });
}

async function discoverCdpTarget({ pageUrl = "", endpoints, fetchImpl = globalThis.fetch, now = Date.now() }) {
  if (typeof fetchImpl !== "function") return null;
  const ordered = [];
  if (cachedEndpointBase !== "" && endpoints.includes(cachedEndpointBase)) {
    ordered.push(cachedEndpointBase);
  }
  for (const ep of endpoints) {
    if (!ordered.includes(ep)) ordered.push(ep);
  }

  for (const base of ordered) {
    try {
      const response = await fetchImpl(`${base}/json/list`, {
        signal: AbortSignal.timeout(DISCOVERY_TIMEOUT_MS),
        headers: { accept: "application/json" }
      });
      if (!response.ok) continue;
      const targets = await response.json().catch(() => null);
      const picked = pickBestCdpTarget(targets, pageUrl);
      if (picked) {
        cachedEndpointBase = base;
        cachedUnavailableUntil = 0;
        return picked;
      }
    } catch {
      // Loopback port closed or timed out; try next candidate
    }
  }
  cachedEndpointBase = "";
  cachedUnavailableUntil = now + NEGATIVE_PROBE_TTL_MS;
  return null;
}

export function resetCdpProbeCache() {
  cachedUnavailableUntil = 0;
  cachedEndpointBase = "";
}

export async function captureViaCdp(options = {}) {
  const now = typeof options.now === "number" ? options.now : Date.now();
  const explicitEndpoints = Array.isArray(options.endpoints) ? options.endpoints : null;
  if (!explicitEndpoints && cachedUnavailableUntil > now) {
    return { ok: false, unavailable: true, error: "cdp-unavailable-cached" };
  }

  const endpoints = explicitEndpoints
    ? explicitEndpoints.map(normalizeLoopbackCdpBase).filter(Boolean)
    : parseCdpEndpoints(options.env ?? process.env);

  if (endpoints.length === 0) {
    return { ok: false, unavailable: true, error: "cdp-no-endpoints" };
  }

  const target = await discoverCdpTarget({
    pageUrl: typeof options.pageUrl === "string" ? options.pageUrl : "",
    endpoints,
    fetchImpl: options.fetchImpl ?? globalThis.fetch,
    now
  });
  if (!target) {
    return { ok: false, unavailable: true, error: "cdp-unavailable" };
  }

  const quality = Number.isFinite(Number(options.quality))
    ? Math.max(40, Math.min(98, Math.round(Number(options.quality))))
    : 84;
  const clip = clampCdpClipRect(options.rect, options.viewport);
  const params = {
    format: "jpeg",
    quality,
    fromSurface: true,
    ...(clip ? { clip } : {})
  };

  const result = await sendCdpCaptureCommand(target.webSocketDebuggerUrl, params, {
    timeoutMs: options.timeoutMs ?? CAPTURE_DEFAULT_TIMEOUT_MS,
    WebSocketImpl: options.WebSocketImpl ?? globalThis.WebSocket
  });
  if (!result.ok) {
    return result;
  }

  return {
    ok: true,
    engine: "cdp",
    dataUrl: result.dataUrl,
    clipped: Boolean(clip),
    width: clip ? clip.width : (Number(options.viewport?.width ?? options.viewport?.w) || null),
    height: clip ? clip.height : (Number(options.viewport?.height ?? options.viewport?.h) || null)
  };
}
