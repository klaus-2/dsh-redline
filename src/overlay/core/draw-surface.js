// SPDX-License-Identifier: MIT
// Virtualized Draw Studio rendering engine: OffscreenCanvas static cache, viewport culling,
// dirty-rect active layer repainting, and 1000 Hz getCoalescedEvents() pointer sampling.

import { itemBBox, clientToPagePoint } from "./draw-engine.js";

export function unionRects(a, b) {
  if (!a) return b ? { x: b.x, y: b.y, w: b.w, h: b.h } : null;
  if (!b) return { x: a.x, y: a.y, w: a.w, h: a.h };
  const x1 = Math.min(a.x, b.x);
  const y1 = Math.min(a.y, b.y);
  const x2 = Math.max(a.x + a.w, b.x + b.w);
  const y2 = Math.max(a.y + a.h, b.y + b.h);
  return { x: x1, y: y1, w: Math.max(0, x2 - x1), h: Math.max(0, y2 - y1) };
}

export function clampRectToViewport(rect, viewportW, viewportH) {
  if (!rect || viewportW <= 0 || viewportH <= 0) return null;
  const x1 = Math.max(0, Math.floor(rect.x));
  const y1 = Math.max(0, Math.floor(rect.y));
  const x2 = Math.min(Math.ceil(viewportW), Math.ceil(rect.x + rect.w));
  const y2 = Math.min(Math.ceil(viewportH), Math.ceil(rect.y + rect.h));
  const w = x2 - x1;
  const h = y2 - y1;
  if (w <= 0 || h <= 0) return null;
  return { x: x1, y: y1, w, h };
}

export function pageRectToViewportDirtyRect(pageRect, scrollX, scrollY, viewportW, viewportH, pad = 6) {
  if (!pageRect) return null;
  const p = Math.max(0, pad);
  return clampRectToViewport(
    {
      x: pageRect.x - scrollX - p,
      y: pageRect.y - scrollY - p,
      w: pageRect.w + p * 2,
      h: pageRect.h + p * 2,
    },
    viewportW,
    viewportH
  );
}

export function rectIntersectsViewport(pageRect, scrollX, scrollY, viewportW, viewportH, margin = 24) {
  if (!pageRect || viewportW <= 0 || viewportH <= 0) return false;
  const vx1 = scrollX - margin;
  const vy1 = scrollY - margin;
  const vx2 = scrollX + viewportW + margin;
  const vy2 = scrollY + viewportH + margin;
  return (
    pageRect.x + pageRect.w >= vx1 &&
    pageRect.x <= vx2 &&
    pageRect.y + pageRect.h >= vy1 &&
    pageRect.y <= vy2
  );
}

export function computeItemRenderBounds(item, opts = {}) {
  if (!item) return null;
  const width = Number.isFinite(item.width) ? item.width : 3;
  const selPad = opts.selected ? 14 : 0;

  if (item.type === "stroke") {
    const pts = item.points || [];
    if (!pts.length) return null;
    const b = itemBBox(item);
    const pad = Math.ceil(width / 2) + 5 + selPad;
    return { x: b.x - pad, y: b.y - pad, w: b.w + pad * 2, h: b.h + pad * 2 };
  }

  if (item.type === "line" || item.type === "arrow" || item.type === "stepArrow") {
    let minX = Math.min(item.x1, item.x2);
    let minY = Math.min(item.y1, item.y2);
    let maxX = Math.max(item.x1, item.x2);
    let maxY = Math.max(item.y1, item.y2);

    // Quadratic Bezier curve is always enclosed by the convex hull of (p1, c, p2).
    if (item.curved && Number.isFinite(item.cx) && Number.isFinite(item.cy)) {
      minX = Math.min(minX, item.cx);
      minY = Math.min(minY, item.cy);
      maxX = Math.max(maxX, item.cx);
      maxY = Math.max(maxY, item.cy);
    }

    const headPad = item.type === "line" ? Math.ceil(width / 2) + 4 : Math.max(14, Math.ceil(width * 3.8)) + 4;
    const badgePad = item.type === "stepArrow" ? (item.radius || 14) + 6 : 0;
    const pad = Math.max(headPad, badgePad) + selPad;
    minX -= pad;
    minY -= pad;
    maxX += pad;
    maxY += pad;

    if (item.type === "stepArrow") {
      const cleanNote = String(item.note || "").trim();
      if (cleanNote) {
        const noteLen = Math.min(34, cleanNote.length);
        const noteW = noteLen * 8.5 + 36;
        const r = item.radius || 14;
        const sideDir = item.x2 >= item.x1 ? -1 : 1;
        if (sideDir < 0) {
          minX = Math.min(minX, item.x1 - r - 10 - noteW);
        } else {
          maxX = Math.max(maxX, item.x1 + r + 10 + noteW);
        }
        minY = Math.min(minY, item.y1 - 18);
        maxY = Math.max(maxY, item.y1 + 18);
      }
    }

    return { x: minX, y: minY, w: Math.max(4, maxX - minX), h: Math.max(4, maxY - minY) };
  }

  if (item.type === "rect" || item.type === "ellipse" || item.type === "redact") {
    const b = itemBBox(item);
    const pad = Math.ceil(width / 2) + 5 + selPad;
    return { x: b.x - pad, y: b.y - pad, w: b.w + pad * 2, h: b.h + pad * 2 };
  }

  if (item.type === "step") {
    const r = item.radius || 14;
    const pad = 5 + selPad;
    let minX = item.x - r - pad;
    let minY = item.y - r - pad;
    let maxX = item.x + r + pad;
    let maxY = item.y + r + pad;
    const cleanNote = String(item.note || "").trim();
    if (cleanNote) {
      const noteLen = Math.min(34, cleanNote.length);
      const noteW = noteLen * 8.5 + 36;
      maxX = Math.max(maxX, item.x + r + 10 + noteW);
      minY = Math.min(minY, item.y - 18);
      maxY = Math.max(maxY, item.y + 18);
    }
    return { x: minX, y: minY, w: Math.max(4, maxX - minX), h: Math.max(4, maxY - minY) };
  }

  if (item.type === "text") {
    const text = String(item.text || "");
    const fontSize = item.fontSize || 15;
    const w = Math.max(40, text.length * fontSize * 0.78 + 20);
    const h = Math.ceil(fontSize * 1.6);
    const pad = 4 + selPad;
    return { x: item.x - pad, y: item.y - pad, w: w + pad * 2, h: h + pad * 2 };
  }

  return null;
}

export function computeAngleBadgeBounds(item) {
  if (!item) return null;
  if (item.type !== "line" && item.type !== "arrow" && item.type !== "stepArrow") return null;
  return {
    x: item.x2 + 4,
    y: item.y2 - 34,
    w: 72,
    h: 32,
  };
}

export function computeSnapBounds(snap) {
  if (!snap || !snap.snapped) return null;
  let rect = {
    x: (Number.isFinite(snap.x) ? snap.x : 0) - 22,
    y: (Number.isFinite(snap.y) ? snap.y : 0) - 22,
    w: 44,
    h: 44,
  };
  if (snap.target) {
    const t = snap.target;
    const labelW = Math.max(t.w || 0, 240);
    rect = unionRects(rect, {
      x: (t.x || 0) - 10,
      y: (t.y || 0) - 34,
      w: labelW + 20,
      h: (t.h || 0) + 46,
    });
  }
  if (snap.edgeLine) {
    const e = snap.edgeLine;
    const x1 = Math.min(e.x1, e.x2) - 6;
    const y1 = Math.min(e.y1, e.y2) - 6;
    const x2 = Math.max(e.x1, e.x2) + 6;
    const y2 = Math.max(e.y1, e.y2) + 6;
    rect = unionRects(rect, { x: x1, y: y1, w: x2 - x1, h: y2 - y1 });
  }
  return rect;
}

export function computeTypingBounds(typing) {
  if (!typing) return null;
  const text = String(typing.text || "");
  const fontSize = typing.fontSize || 15;
  const w = Math.max(48, text.length * fontSize * 0.8 + 28);
  const h = Math.ceil(fontSize * 1.65);
  return { x: typing.x - 4, y: typing.y - 4, w: w + 8, h: h + 8 };
}

export function extractCoalescedPagePoints(ev, scrollX = 0, scrollY = 0, lastPt = null, opts = {}) {
  if (!ev) return { points: [], rawCount: 0, coalescedUsed: false };
  const minDistPx = Number.isFinite(opts.minDistPx) ? opts.minDistPx : 1.25;
  const finalMinDistPx = Number.isFinite(opts.finalMinDistPx) ? opts.finalMinDistPx : 0.5;
  const minDistSq = minDistPx * minDistPx;
  const finalMinDistSq = finalMinDistPx * finalMinDistPx;

  let rawEvents = null;
  let coalescedUsed = false;
  if (typeof ev.getCoalescedEvents === "function") {
    try {
      const list = ev.getCoalescedEvents();
      if (list && list.length > 0) {
        rawEvents = list;
        coalescedUsed = true;
      }
    } catch {
      rawEvents = null;
    }
  }
  if (!rawEvents) {
    rawEvents = [ev];
  }

  const out = [];
  let prev = lastPt && Number.isFinite(lastPt.x) && Number.isFinite(lastPt.y) ? lastPt : null;
  const count = rawEvents.length;

  for (let i = 0; i < count; i++) {
    const sample = rawEvents[i];
    if (!sample || !Number.isFinite(sample.clientX) || !Number.isFinite(sample.clientY)) continue;
    const pt = clientToPagePoint(sample.clientX, sample.clientY, scrollX, scrollY);
    if (!prev) {
      out.push(pt);
      prev = pt;
      continue;
    }
    const dx = pt.x - prev.x;
    const dy = pt.y - prev.y;
    const distSq = dx * dx + dy * dy;
    const isLast = i === count - 1;
    const thresholdSq = isLast ? finalMinDistSq : minDistSq;
    if (distSq >= thresholdSq) {
      out.push(pt);
      prev = pt;
    }
  }

  return {
    points: out,
    rawCount: count,
    coalescedUsed,
  };
}

function defaultCreateOffscreen(pxW, pxH) {
  if (typeof OffscreenCanvas === "function") {
    try {
      const oc = new OffscreenCanvas(pxW, pxH);
      const ctx = oc.getContext("2d");
      if (ctx) return { surface: oc, ctx, isOffscreen: true };
    } catch {
      // Fall through to HTMLCanvasElement fallback
    }
  }
  if (typeof document !== "undefined" && typeof document.createElement === "function") {
    const c = document.createElement("canvas");
    c.width = pxW;
    c.height = pxH;
    const ctx = c.getContext("2d");
    if (ctx) return { surface: c, ctx, isOffscreen: false };
  }
  return null;
}

export function createDrawSurfaceEngine(deps = {}) {
  const createOffscreen = deps.createOffscreen || defaultCreateOffscreen;
  const renderItem = deps.renderItem || (() => {});
  const renderTyping = deps.renderTyping || (() => {});
  const renderSnap = deps.renderSnap || (() => {});
  const renderAngleBadge = deps.renderAngleBadge || (() => {});

  let cacheSurface = null;
  let cacheCtx = null;
  let cachePxW = 0;
  let cachePxH = 0;
  let usingOffscreenCanvas = false;

  let lastStaticKey = "";
  let lastStaticMeta = null; // { w, h, dpr, sx, sy, isEditing, backdropToken, forComposite, selectedId, excludedId, count, lastId }

  let prevActiveDirtyRect = null;
  let lastActiveViewportKey = "";

  const stats = {
    staticRebuilds: 0,
    staticIncrementalAppends: 0,
    staticBlits: 0,
    staticItemsDrawn: 0,
    staticItemsCulled: 0,
    activeFrames: 0,
    activeSkippedFrames: 0,
    activeDirtyRectCount: 0,
    activeFullClears: 0,
    lastDirtyRectAreaRatio: 0,
    coalescedEventsRead: 0,
    coalescedPointsAccepted: 0,
    usingOffscreenCanvas: false,
  };

  function ensureCacheSurface(pxW, pxH) {
    if (cacheSurface && cacheCtx) {
      if (cachePxW !== pxW || cachePxH !== pxH) {
        cacheSurface.width = pxW;
        cacheSurface.height = pxH;
        cachePxW = pxW;
        cachePxH = pxH;
      }
      return true;
    }
    const created = createOffscreen(pxW, pxH);
    if (!created || !created.surface || !created.ctx) {
      return false;
    }
    cacheSurface = created.surface;
    cacheCtx = created.ctx;
    cachePxW = pxW;
    cachePxH = pxH;
    usingOffscreenCanvas = Boolean(created.isOffscreen);
    stats.usingOffscreenCanvas = usingOffscreenCanvas;
    return true;
  }

  function blitCacheToVisible(staticCtx, pxW, pxH) {
    if (!staticCtx || !cacheSurface) return;
    staticCtx.save();
    staticCtx.setTransform(1, 0, 0, 1, 0, 0);
    staticCtx.clearRect(0, 0, pxW, pxH);
    staticCtx.drawImage(cacheSurface, 0, 0);
    staticCtx.restore();
    stats.staticBlits++;
  }

  function syncStaticLayer(staticCtx, state) {
    if (!staticCtx || !state) return false;
    const {
      items = [],
      docVersion = 0,
      selectedId = null,
      excludedId = null,
      isEditing = false,
      forComposite = false,
      pixelBackdrop = null,
      backdropToken = 0,
      width = 0,
      height = 0,
      dpr = 1,
      scrollX = 0,
      scrollY = 0,
    } = state;

    if (width <= 0 || height <= 0) return false;
    const effectiveSelId = isEditing && !forComposite ? selectedId : null;
    const effectiveExcludedId = isEditing && !forComposite ? excludedId : null;
    const key = [
      width,
      height,
      dpr,
      scrollX,
      scrollY,
      docVersion,
      effectiveSelId || "",
      effectiveExcludedId || "",
      isEditing ? 1 : 0,
      forComposite ? 1 : 0,
      backdropToken,
    ].join("|");

    if (key === lastStaticKey) {
      return false;
    }

    const pxW = Math.max(1, Math.round(width * dpr));
    const pxH = Math.max(1, Math.round(height * dpr));
    const hasCache = ensureCacheSurface(pxW, pxH);

    // Fast-path incremental single-item append onto existing static OffscreenCanvas cache
    const canIncrementalAppend =
      hasCache &&
      lastStaticMeta !== null &&
      lastStaticMeta.w === width &&
      lastStaticMeta.h === height &&
      lastStaticMeta.dpr === dpr &&
      lastStaticMeta.sx === scrollX &&
      lastStaticMeta.sy === scrollY &&
      lastStaticMeta.isEditing === isEditing &&
      lastStaticMeta.forComposite === forComposite &&
      lastStaticMeta.backdropToken === backdropToken &&
      lastStaticMeta.selectedId === null &&
      effectiveSelId === null &&
      lastStaticMeta.excludedId === null &&
      effectiveExcludedId === null &&
      items.length === lastStaticMeta.count + 1 &&
      (lastStaticMeta.count === 0 || items[lastStaticMeta.count - 1]?.id === lastStaticMeta.lastId);

    if (canIncrementalAppend) {
      const addedItem = items[items.length - 1];
      const bounds = computeItemRenderBounds(addedItem, { selected: false });
      if (!bounds || rectIntersectsViewport(bounds, scrollX, scrollY, width, height)) {
        cacheCtx.save();
        cacheCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        cacheCtx.translate(-scrollX, -scrollY);
        renderItem(cacheCtx, addedItem, {
          selected: false,
          forComposite,
          pixelBackdrop,
        });
        cacheCtx.restore();
        stats.staticItemsDrawn++;
        blitCacheToVisible(staticCtx, pxW, pxH);
      } else {
        stats.staticItemsCulled++;
      }
      stats.staticIncrementalAppends++;
      lastStaticKey = key;
      lastStaticMeta = {
        w: width,
        h: height,
        dpr,
        sx: scrollX,
        sy: scrollY,
        isEditing,
        forComposite,
        backdropToken,
        selectedId: effectiveSelId,
        excludedId: effectiveExcludedId,
        count: items.length,
        lastId: addedItem?.id || null,
      };
      return true;
    }

    const targetCtx = hasCache ? cacheCtx : staticCtx;
    targetCtx.save();
    targetCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    targetCtx.clearRect(0, 0, width, height);
    targetCtx.translate(-scrollX, -scrollY);

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (!item || (effectiveExcludedId && item.id === effectiveExcludedId)) continue;
      const isSelected = Boolean(effectiveSelId && item.id === effectiveSelId);
      const bounds = computeItemRenderBounds(item, { selected: isSelected });
      if (bounds && !rectIntersectsViewport(bounds, scrollX, scrollY, width, height)) {
        stats.staticItemsCulled++;
        continue;
      }
      renderItem(targetCtx, item, {
        selected: isSelected,
        forComposite,
        pixelBackdrop,
      });
      stats.staticItemsDrawn++;
    }
    targetCtx.restore();

    if (hasCache) {
      blitCacheToVisible(staticCtx, pxW, pxH);
    }

    stats.staticRebuilds++;
    lastStaticKey = key;
    lastStaticMeta = {
      w: width,
      h: height,
      dpr,
      sx: scrollX,
      sy: scrollY,
      isEditing,
      forComposite,
      backdropToken,
      selectedId: effectiveSelId,
      excludedId: effectiveExcludedId,
      count: items.length,
      lastId: items.length > 0 ? items[items.length - 1]?.id || null : null,
    };
    return true;
  }

  function paintActiveLayer(activeCtx, state) {
    if (!activeCtx || !state) return { dirtyRect: null, painted: false };
    const {
      isEditing = false,
      forComposite = false,
      draftItem = null,
      draftAngleDeg = null,
      activeEditItem = null,
      activeSnap = null,
      typing = null,
      caretVisible = true,
      pixelBackdrop = null,
      width = 0,
      height = 0,
      dpr = 1,
      scrollX = 0,
      scrollY = 0,
    } = state;

    if (width <= 0 || height <= 0) return { dirtyRect: null, painted: false };

    const viewportKey = `${width}|${height}|${dpr}|${scrollX}|${scrollY}`;
    let viewportReset = false;
    if (viewportKey !== lastActiveViewportKey) {
      if (prevActiveDirtyRect) {
        activeCtx.save();
        activeCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        activeCtx.clearRect(0, 0, width, height);
        activeCtx.restore();
        stats.activeFullClears++;
        prevActiveDirtyRect = null;
        viewportReset = true;
      }
      lastActiveViewportKey = viewportKey;
    }

    const showDynamic = Boolean(isEditing && !forComposite);
    const hasDraft = Boolean(showDynamic && draftItem);
    const hasEdit = Boolean(showDynamic && activeEditItem);
    const hasAngle = Boolean(
      hasDraft &&
      typeof draftAngleDeg === "number" &&
      (draftItem.type === "line" || draftItem.type === "arrow" || draftItem.type === "stepArrow")
    );
    const hasSnap = Boolean(showDynamic && activeSnap && activeSnap.snapped);
    const hasTyping = Boolean(showDynamic && typing);

    let nextPageBounds = null;
    if (hasEdit) {
      nextPageBounds = unionRects(nextPageBounds, computeItemRenderBounds(activeEditItem, { selected: true }));
    }
    if (hasDraft) {
      nextPageBounds = unionRects(nextPageBounds, computeItemRenderBounds(draftItem, { selected: false }));
    }
    if (hasAngle) {
      nextPageBounds = unionRects(nextPageBounds, computeAngleBadgeBounds(draftItem));
    }
    if (hasSnap) {
      nextPageBounds = unionRects(nextPageBounds, computeSnapBounds(activeSnap));
    }
    if (hasTyping) {
      nextPageBounds = unionRects(nextPageBounds, computeTypingBounds(typing));
    }

    const nextDirtyRect = pageRectToViewportDirtyRect(nextPageBounds, scrollX, scrollY, width, height, 8);

    if (!nextDirtyRect && !prevActiveDirtyRect) {
      stats.activeSkippedFrames++;
      return { dirtyRect: null, painted: false, viewportReset };
    }

    const damageRect = unionRects(prevActiveDirtyRect, nextDirtyRect);
    if (!damageRect) {
      prevActiveDirtyRect = null;
      return { dirtyRect: null, painted: false, viewportReset };
    }

    activeCtx.save();
    activeCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    activeCtx.clearRect(damageRect.x, damageRect.y, damageRect.w, damageRect.h);

    stats.activeFrames++;
    stats.activeDirtyRectCount++;
    stats.lastDirtyRectAreaRatio = (damageRect.w * damageRect.h) / Math.max(1, width * height);

    if (nextDirtyRect) {
      activeCtx.beginPath();
      activeCtx.rect(damageRect.x, damageRect.y, damageRect.w, damageRect.h);
      activeCtx.clip();
      activeCtx.translate(-scrollX, -scrollY);

      if (hasEdit) {
        renderItem(activeCtx, activeEditItem, {
          selected: true,
          forComposite: false,
          pixelBackdrop,
        });
      }
      if (hasDraft) {
        renderItem(activeCtx, draftItem, {
          selected: false,
          forComposite: false,
          pixelBackdrop,
        });
        if (hasAngle) {
          renderAngleBadge(activeCtx, draftItem, draftAngleDeg);
        }
      }
      if (hasSnap) {
        renderSnap(activeCtx, activeSnap);
      }
      if (hasTyping) {
        renderTyping(activeCtx, typing, caretVisible);
      }
    }

    activeCtx.restore();
    prevActiveDirtyRect = nextDirtyRect;

    return { dirtyRect: damageRect, painted: Boolean(nextDirtyRect), viewportReset };
  }

  function paintFrame(params) {
    const staticUpdated = syncStaticLayer(params.staticCtx, params);
    const activeResult = paintActiveLayer(params.activeCtx, params);
    return { staticUpdated, activeResult };
  }

  function invalidateStatic() {
    lastStaticKey = "";
    lastStaticMeta = null;
  }

  function resetActive(activeCtx, width = 0, height = 0, dpr = 1) {
    if (activeCtx && prevActiveDirtyRect) {
      activeCtx.save();
      activeCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      activeCtx.clearRect(
        prevActiveDirtyRect.x,
        prevActiveDirtyRect.y,
        prevActiveDirtyRect.w,
        prevActiveDirtyRect.h
      );
      activeCtx.restore();
      stats.activeDirtyRectCount++;
    } else if (activeCtx && width > 0 && height > 0 && lastActiveViewportKey !== "") {
      activeCtx.save();
      activeCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      activeCtx.clearRect(0, 0, width, height);
      activeCtx.restore();
    }
    prevActiveDirtyRect = null;
  }

  function recordCoalescedSample(rawCount, acceptedCount) {
    stats.coalescedEventsRead += Number.isFinite(rawCount) ? rawCount : 0;
    stats.coalescedPointsAccepted += Number.isFinite(acceptedCount) ? acceptedCount : 0;
  }

  function dispose() {
    cacheSurface = null;
    cacheCtx = null;
    cachePxW = 0;
    cachePxH = 0;
    lastStaticKey = "";
    lastStaticMeta = null;
    prevActiveDirtyRect = null;
    lastActiveViewportKey = "";
  }

  return {
    syncStaticLayer,
    paintActiveLayer,
    paintFrame,
    invalidateStatic,
    resetActive,
    recordCoalescedSample,
    getStats: () => ({ ...stats }),
    dispose,
  };
}
