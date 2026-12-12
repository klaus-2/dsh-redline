import { isOverlayNode } from "./dom.js";
import { applyRedactionsToCanvas } from "./draw-snap.js";

export const CAPTURE_PRESETS = Object.freeze({
  fast: { name: "fast", scale: 1, quality: 0.72, maxEdge: 900 },
  balanced: { name: "balanced", scale: 1.5, quality: 0.84, maxEdge: 1280 },
  crisp: { name: "crisp", scale: 2, quality: 0.92, maxEdge: 1680 },
});

export const SHOT_THUMB_EDGE = 420;

export function capturePresetOf(name) {
  return CAPTURE_PRESETS[name] || CAPTURE_PRESETS.balanced;
}

export function shrinkScale(w, h, maxEdge) {
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return 1;
  if (!Number.isFinite(maxEdge) || maxEdge <= 0) return 1;
  const longest = Math.max(w, h);
  return longest > maxEdge ? maxEdge / longest : 1;
}

export function bufferToBase64(buf) {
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

export function pasteWorkerSource() {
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

export async function raceWithTimeout(promise, ms = 4500) {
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

export function loadImageElement(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Image decode failed"));
    img.src = src;
  });
}

export async function shrinkShot(dataUrl, maxEdge = SHOT_THUMB_EDGE, quality = 0.82) {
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

export async function decodePastedImage(fileOrBlob, maxEdge = 1280, quality = 0.84) {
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

export function releasePinShots(pins) {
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

export function loadHtml2Canvas(apiBase = "") {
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

export async function captureElementCrop(el, options = {}) {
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

export async function captureViewportWithSketch(sketchDataUrl, options = {}) {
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
    if (Array.isArray(options.redactions) && options.redactions.length > 0 && width > 0) {
      applyRedactionsToCanvas(canvas, options.redactions, canvas.width / width);
    }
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

export async function captureViewportBackdrop(options = {}) {
  if (typeof globalThis.window === "undefined" || typeof globalThis.document === "undefined") return null;
  const apiBase = options.apiBase || "";
  const timeoutMs = Number.isFinite(options.timeoutMs) ? options.timeoutMs : 4500;
  const h2c = await loadHtml2Canvas(apiBase);
  if (!h2c) return null;

  const width = window.innerWidth;
  const height = window.innerHeight;
  const scrollX = window.scrollX || 0;
  const scrollY = window.scrollY || 0;
  if (width <= 0 || height <= 0) return null;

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

  const targetScale = Number.isFinite(options.scale) ? options.scale : 0.35;
  const renderTask = h2c(document.body, {
    x: scrollX,
    y: scrollY,
    width,
    height,
    windowWidth: width,
    windowHeight: height,
    scrollX: 0,
    scrollY: 0,
    scale: targetScale,
    useCORS: true,
    allowTaint: false,
    logging: false,
    backgroundColor: resolvedBg,
    ignoreElements: (node) => isOverlayNode(node),
  });

  const outcome = await raceWithTimeout(renderTask, timeoutMs);
  if (outcome.status !== "ok" || !outcome.value) return null;
  const canvas = outcome.value;
  return {
    canvas,
    scrollX,
    scrollY,
    width,
    height,
    scale: canvas.width / width,
  };
}

export function pickPointAt(x, y, doc = globalThis.document) {
  if (!doc || typeof doc.elementsFromPoint !== "function") return null;
  const list = doc.elementsFromPoint(x, y);
  for (const el of list) {
    if (!el || el === doc.documentElement || el === doc.body) continue;
    if (isOverlayNode(el)) continue;
    return el;
  }
  return null;
}
