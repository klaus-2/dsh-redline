export const BASELINE_DB_NAME = "dsh-redline-baselines";
export const BASELINE_STORE_NAME = "snapshots";
export const BASELINE_LS_KEY = "rl:baselines:v1";
export const BASELINE_MAX_PER_PAGE = 12;
export const BASELINE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export function pageKeyOf(urlLike) {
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

export function clampSplitRatio(ratio) {
  const num = Number(ratio);
  if (!Number.isFinite(num)) return 0.5;
  return Math.max(0, Math.min(1, num));
}

export function clampOnionOpacity(opacity) {
  const num = Number(opacity);
  if (!Number.isFinite(num)) return 0.55;
  return Math.max(0, Math.min(1, num));
}

export function computeDiffStageRect(liveRect, baseline, viewport = { width: 1280, height: 800 }) {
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

export function computePixelDelta(rgbaBefore, rgbaAfter, options = {}) {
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

export function createBaselineRecord(input = {}) {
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

export function pruneBaselines(list, options = {}) {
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

export function findBaselineForPin(baselines, pin) {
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

export function createBaselineStore(options = {}) {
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
