// SPDX-License-Identifier: MIT
// Pure DOM element magnetic snapping, irreversible screenshot redaction (mosaic/solid),
// and numbered step-arrow payload builder for Vector Draw Studio (D).

const SNAP_CANDIDATE_SELECTOR = [
  "button",
  "a[href]",
  "input:not([type=hidden])",
  "select",
  "textarea",
  "img",
  "video",
  "canvas",
  "article",
  "section",
  "header",
  "nav",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "p",
  "code",
  "pre",
  "table",
  "figure",
  "[data-testid]",
  "[role=button]",
  "[role=dialog]",
  "[id]",
].join(",");

/**
 * Builds a single cached snapshot of visible DOM rects in page coordinates for 60fps snapping
 * without calling getBoundingClientRect() on every pointermove.
 */
export function collectDomSnapTargets(doc, helpers = {}) {
  if (!doc || !doc.body || typeof doc.body.querySelectorAll !== "function") return [];
  const isOverlayNode = helpers.isOverlayNode || (() => false);
  const quickLabel = helpers.quickLabel || ((n) => n.tagName.toLowerCase());
  const cssPath = helpers.cssPath || ((n) => n.tagName.toLowerCase());
  const scrollX = Number.isFinite(helpers.scrollX) ? helpers.scrollX : (typeof window !== "undefined" ? window.scrollX || 0 : 0);
  const scrollY = Number.isFinite(helpers.scrollY) ? helpers.scrollY : (typeof window !== "undefined" ? window.scrollY || 0 : 0);
  const vpW = Number.isFinite(helpers.viewportWidth) ? helpers.viewportWidth : (typeof window !== "undefined" ? window.innerWidth || 1440 : 1440);
  const vpH = Number.isFinite(helpers.viewportHeight) ? helpers.viewportHeight : (typeof window !== "undefined" ? window.innerHeight || 900 : 900);

  const nodes = doc.body.querySelectorAll(SNAP_CANDIDATE_SELECTOR);
  const targets = [];
  const seen = new Set();

  for (let i = 0; i < nodes.length; i += 1) {
    const node = nodes[i];
    if (!node || seen.has(node) || isOverlayNode(node)) continue;
    seen.add(node);
    const rect = node.getBoundingClientRect();
    if (rect.width < 14 || rect.height < 14) continue;
    // Skip elements fully outside viewport with small margin
    if (rect.bottom < -40 || rect.top > vpH + 40 || rect.right < -40 || rect.left > vpW + 40) continue;
    // Skip giant page-wide wrappers
    if (rect.width > vpW * 0.92 && rect.height > vpH * 0.88) continue;

    const x = Math.round(rect.left + scrollX);
    const y = Math.round(rect.top + scrollY);
    const w = Math.round(rect.width);
    const h = Math.round(rect.height);
    targets.push({
      x,
      y,
      w,
      h,
      right: x + w,
      bottom: y + h,
      cx: Math.round(x + w / 2),
      cy: Math.round(y + h / 2),
      area: w * h,
      label: quickLabel(node),
      selector: cssPath(node),
    });
  }

  // Smaller / more specific elements first for tie-breaking when nested inside cards
  targets.sort((a, b) => a.area - b.area);
  return targets;
}

/**
 * Pure magnetic snap solver for a single point against cached DOM target rects.
 * Checks 9 key anchor points (corners, edge midpoints, center) and cardinal edge projections.
 */
export function findBestDomSnap(point, targets, options = {}) {
  if (!point || !Array.isArray(targets) || targets.length === 0) {
    return { snapped: false, x: point?.x ?? 0, y: point?.y ?? 0, anchor: null, target: null, guides: [] };
  }

  const threshold = Number.isFinite(options.threshold) ? options.threshold : 14;
  const px = Number(point.x);
  const py = Number(point.y);
  let best = null;

  for (let i = 0; i < targets.length; i += 1) {
    const t = targets[i];
    // Fast AABB reject
    if (px < t.x - threshold || px > t.right + threshold || py < t.y - threshold || py > t.bottom + threshold) {
      continue;
    }

    const anchors = [
      { id: "center", x: t.cx, y: t.cy, bias: 0 },
      { id: "top-center", x: t.cx, y: t.y, bias: 0.4 },
      { id: "bottom-center", x: t.cx, y: t.bottom, bias: 0.4 },
      { id: "left-center", x: t.x, y: t.cy, bias: 0.4 },
      { id: "right-center", x: t.right, y: t.cy, bias: 0.4 },
      { id: "top-left", x: t.x, y: t.y, bias: 0.8 },
      { id: "top-right", x: t.right, y: t.y, bias: 0.8 },
      { id: "bottom-left", x: t.x, y: t.bottom, bias: 0.8 },
      { id: "bottom-right", x: t.right, y: t.bottom, bias: 0.8 },
    ];

    for (let j = 0; j < anchors.length; j += 1) {
      const a = anchors[j];
      const dist = Math.hypot(px - a.x, py - a.y);
      if (dist <= threshold) {
        const score = dist + a.bias;
        if (!best || score < best.score) {
          best = {
            score,
            dist,
            x: a.x,
            y: a.y,
            anchor: a.id,
            target: t,
          };
        }
      }
    }

    // Edge projections (when pointer glides near a vertical or horizontal element edge)
    const inY = py >= t.y && py <= t.bottom;
    const inX = px >= t.x && px <= t.right;
    if (inY) {
      const dLeft = Math.abs(px - t.x);
      if (dLeft <= threshold) {
        const score = dLeft + 4.5;
        if (!best || score < best.score) {
          best = { score, dist: dLeft, x: t.x, y: py, anchor: "left-edge", target: t };
        }
      }
      const dRight = Math.abs(px - t.right);
      if (dRight <= threshold) {
        const score = dRight + 4.5;
        if (!best || score < best.score) {
          best = { score, dist: dRight, x: t.right, y: py, anchor: "right-edge", target: t };
        }
      }
    }
    if (inX) {
      const dTop = Math.abs(py - t.y);
      if (dTop <= threshold) {
        const score = dTop + 4.5;
        if (!best || score < best.score) {
          best = { score, dist: dTop, x: px, y: t.y, anchor: "top-edge", target: t };
        }
      }
      const dBottom = Math.abs(py - t.bottom);
      if (dBottom <= threshold) {
        const score = dBottom + 4.5;
        if (!best || score < best.score) {
          best = { score, dist: dBottom, x: px, y: t.bottom, anchor: "bottom-edge", target: t };
        }
      }
    }
  }

  if (!best) {
    return { snapped: false, x: px, y: py, anchor: null, target: null, guides: [] };
  }

  const guides = [];
  if (best.anchor === "center" || best.anchor === "top-center" || best.anchor === "bottom-center") {
    guides.push({ axis: "x", pos: best.target.cx, from: best.target.y - 10, to: best.target.bottom + 10 });
  }
  if (best.anchor === "center" || best.anchor === "left-center" || best.anchor === "right-center") {
    guides.push({ axis: "y", pos: best.target.cy, from: best.target.x - 10, to: best.target.right + 10 });
  }

  return {
    snapped: true,
    x: best.x,
    y: best.y,
    anchor: best.anchor,
    target: best.target,
    guides,
  };
}

/**
 * Finds the smallest DOM target directly containing `point` (for 1-click element redaction / bounding).
 */
export function findTargetContainingPoint(point, targets) {
  if (!point || !Array.isArray(targets)) return null;
  for (let i = 0; i < targets.length; i += 1) {
    const t = targets[i];
    if (point.x >= t.x && point.x <= t.right && point.y >= t.y && point.y <= t.bottom) {
      return t;
    }
  }
  return null;
}

/**
 * Renders magnetic DOM snap feedback (element highlight, guide lines, anchor diamond, and compact badge).
 */
export function renderSnapOverlay(ctx, snap) {
  if (!ctx || !snap || !snap.snapped || !snap.target) return;
  const t = snap.target;

  ctx.save();
  // Highlight snapped DOM element boundary
  ctx.strokeStyle = "rgba(56, 189, 248, 0.85)";
  ctx.lineWidth = 1.25;
  ctx.setLineDash([4, 3]);
  ctx.strokeRect(t.x - 0.5, t.y - 0.5, t.w + 1, t.h + 1);
  ctx.setLineDash([]);

  // Center/axis alignment guides
  if (Array.isArray(snap.guides) && snap.guides.length > 0) {
    ctx.strokeStyle = "rgba(56, 189, 248, 0.55)";
    ctx.lineWidth = 1;
    for (const g of snap.guides) {
      ctx.beginPath();
      if (g.axis === "x") {
        ctx.moveTo(g.pos, g.from);
        ctx.lineTo(g.pos, g.to);
      } else {
        ctx.moveTo(g.from, g.pos);
        ctx.lineTo(g.to, g.pos);
      }
      ctx.stroke();
    }
  }

  // Magnetic snap anchor reticle
  ctx.save();
  ctx.translate(snap.x, snap.y);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = "#38bdf8";
  ctx.strokeStyle = "#0b0d12";
  ctx.lineWidth = 1.6;
  ctx.fillRect(-4, -4, 8, 8);
  ctx.strokeRect(-4, -4, 8, 8);
  ctx.restore();

  // Compact monospace snap label
  const shortLabel = String(t.label || t.selector || "").slice(0, 26);
  const anchorText = String(snap.anchor || "").replace("-center", "").replace("-edge", "");
  const badge = shortLabel ? `${shortLabel} · ${anchorText}` : anchorText;
  if (badge) {
    ctx.font = '600 10.5px "JetBrains Mono", ui-monospace, monospace';
    const tw = ctx.measureText(badge).width;
    const bx = snap.x + 10;
    const by = snap.y - 24;
    ctx.fillStyle = "rgba(11, 13, 18, 0.92)";
    ctx.strokeStyle = "rgba(56, 189, 248, 0.55)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.rect(bx - 5, by - 3, tw + 10, 18);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#e0f2fe";
    ctx.textAlign = "start";
    ctx.textBaseline = "top";
    ctx.fillText(badge, bx, by);
  }
  ctx.restore();
}

/**
 * Converts redact vector items from page coordinates into clamped viewport pixel boxes
 * ready for irreversible pixel redaction on the captured screenshot canvas.
 */
export function normalizeRedactionRegions(items, viewport = {}) {
  if (!Array.isArray(items) || !items.length) return [];
  const scrollX = Number.isFinite(viewport.scrollX) ? viewport.scrollX : 0;
  const scrollY = Number.isFinite(viewport.scrollY) ? viewport.scrollY : 0;
  const vpW = Number.isFinite(viewport.width) ? viewport.width : Infinity;
  const vpH = Number.isFinite(viewport.height) ? viewport.height : Infinity;
  const regions = [];

  for (const it of items) {
    if (!it || it.type !== "redact") continue;
    const rawX = it.w >= 0 ? it.x : it.x + it.w;
    const rawY = it.h >= 0 ? it.y : it.y + it.h;
    const rawW = Math.abs(it.w || 0);
    const rawH = Math.abs(it.h || 0);
    if (rawW < 4 || rawH < 4) continue;

    const vx = Math.max(0, Math.floor(rawX - scrollX));
    const vy = Math.max(0, Math.floor(rawY - scrollY));
    const vr = Math.min(vpW, Math.ceil(rawX + rawW - scrollX));
    const vb = Math.min(vpH, Math.ceil(rawY + rawH - scrollY));
    const vw = Math.round(vr - vx);
    const vh = Math.round(vb - vy);
    if (vw < 4 || vh < 4) continue;

    regions.push({
      x: vx,
      y: vy,
      w: vw,
      h: vh,
      mode: it.redactMode === "solid" ? "solid" : "mosaic",
    });
  }
  return regions;
}

/**
 * Computes an adaptive square mosaic cell size (in target pixels) so compact tokens/emails
 * show 3-4+ crisp rows of chunky square pixels while larger cards get bold 9-11px blocks.
 */
export function computePixelCellSize(w, h, scale = 1) {
  const s = Number.isFinite(scale) && scale > 0 ? scale : 1;
  const minCssDim = Math.min(Math.abs(w || 0), Math.abs(h || 0)) / s;
  const cssCell = Math.max(6, Math.min(11, Math.round(minCssDim / 3.2)));
  return Math.max(5, Math.round(cssCell * s));
}

/**
 * Renders a crisp, color-true pixelated mosaic block effect from a source canvas into `ctx`.
 * Downsamples with area averaging then scales back nearest-neighbor with subtle pixel seams.
 */
export function renderPixelatedMosaicFromSource(ctx, sourceCanvas, srcRect, dstRect, cellPx) {
  if (!ctx || !sourceCanvas || !srcRect || !dstRect) return false;
  const dw = Math.max(1, Math.round(dstRect.w));
  const dh = Math.max(1, Math.round(dstRect.h));
  const sw = Math.max(1, srcRect.w);
  const sh = Math.max(1, srcRect.h);
  const cell = Math.max(4, Math.round(cellPx || 8));
  const cols = Math.max(2, Math.round(dw / cell));
  const rows = Math.max(2, Math.round(dh / cell));

  const off = typeof document !== "undefined" ? document.createElement("canvas") : null;
  if (!off) return false;
  off.width = cols;
  off.height = rows;
  const octx = off.getContext("2d");
  if (!octx) return false;

  octx.imageSmoothingEnabled = true;
  if ("imageSmoothingQuality" in octx) octx.imageSmoothingQuality = "medium";
  octx.drawImage(sourceCanvas, srcRect.x, srcRect.y, sw, sh, 0, 0, cols, rows);

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(off, 0, 0, cols, rows, dstRect.x, dstRect.y, dw, dh);

  // Subtle crisp 1px pixel lattice seams so square mosaic cells read clearly even over light/flat areas
  const stepX = dw / cols;
  const stepY = dh / rows;
  if (stepX >= 5 && stepY >= 5) {
    ctx.strokeStyle = "rgba(15, 23, 42, 0.08)";
    ctx.lineWidth = Math.max(0.75, Math.min(1.5, cell * 0.1));
    ctx.beginPath();
    for (let c = 1; c < cols; c += 1) {
      const gx = dstRect.x + Math.round(c * stepX) + 0.5;
      ctx.moveTo(gx, dstRect.y);
      ctx.lineTo(gx, dstRect.y + dh);
    }
    for (let r = 1; r < rows; r += 1) {
      const gy = dstRect.y + Math.round(r * stepY) + 0.5;
      ctx.moveTo(dstRect.x, gy);
      ctx.lineTo(dstRect.x + dw, gy);
    }
    ctx.stroke();
  }
  ctx.restore();
  return true;
}

function parseRgbCss(str, fallback) {
  if (typeof str !== "string") return fallback;
  const m = str.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/i);
  if (!m) return fallback;
  const a = m[4] !== undefined ? Number(m[4]) : 1;
  if (!Number.isFinite(a) || a < 0.05) return fallback;
  return [Math.round(Number(m[1])), Math.round(Number(m[2])), Math.round(Number(m[3]))];
}

function mixRgb(a, b, t) {
  const k = Math.max(0, Math.min(1, t));
  return `rgb(${Math.round(a[0] + (b[0] - a[0]) * k)}, ${Math.round(a[1] + (b[1] - a[1]) * k)}, ${Math.round(a[2] + (b[2] - a[2]) * k)})`;
}

/**
 * Instant 0ms pixel-mosaic preview synthesized from the underlying element's real surface & ink
 * colors while the viewport pixel backdrop warms up.
 */
export function renderPixelatedFallback(ctx, x, y, w, h, palette = null) {
  if (!ctx || w < 2 || h < 2) return;
  const bg = parseRgbCss(palette?.bg, [242, 240, 234]);
  const ink = parseRgbCss(palette?.ink, [42, 46, 58]);
  const cell = computePixelCellSize(w, h, 1);
  const cols = Math.max(2, Math.ceil(w / cell));
  const rows = Math.max(2, Math.ceil(h / cell));
  const tones = [
    mixRgb(bg, ink, 0.06),
    mixRgb(bg, ink, 0.16),
    mixRgb(bg, ink, 0.30),
    mixRgb(bg, ink, 0.48),
    mixRgb(bg, ink, 0.22),
  ];

  ctx.save();
  for (let r = 0; r < rows; r += 1) {
    // Slightly higher ink density in the middle rows to mimic redacted text pixels
    const centerRowBoost = rows >= 3 && r > 0 && r < rows - 1 ? 1 : 0;
    for (let c = 0; c < cols; c += 1) {
      const hVal = Math.abs(((r * 53 + c * 29 + centerRowBoost * 11) ^ (r * 7 + c * 13))) % tones.length;
      const toneIdx = centerRowBoost && hVal === 0 ? 3 : hVal;
      ctx.fillStyle = tones[toneIdx];
      ctx.fillRect(x + c * cell, y + r * cell, cell, cell);
    }
  }
  ctx.strokeStyle = "rgba(15, 23, 42, 0.08)";
  ctx.lineWidth = 0.75;
  ctx.beginPath();
  for (let c = 1; c < cols; c += 1) {
    const gx = x + c * cell + 0.5;
    ctx.moveTo(gx, y);
    ctx.lineTo(gx, y + h);
  }
  for (let r = 1; r < rows; r += 1) {
    const gy = y + r * cell + 0.5;
    ctx.moveTo(x, gy);
    ctx.lineTo(x + w, gy);
  }
  ctx.stroke();
  ctx.restore();
}

/**
 * Irreversibly pixelates (crisp color-true square mosaic) or blacks out sensitive regions
 * directly on a captured HTMLCanvasElement before exporting JPEG/PNG to the agent.
 */
export function applyRedactionsToCanvas(canvas, regions, scale = 1) {
  if (!canvas || !Array.isArray(regions) || !regions.length) return 0;
  const ctx = canvas.getContext("2d");
  if (!ctx) return 0;
  const s = Number.isFinite(scale) && scale > 0 ? scale : 1;
  let applied = 0;

  for (const reg of regions) {
    const rx = Math.max(0, Math.floor(reg.x * s));
    const ry = Math.max(0, Math.floor(reg.y * s));
    const rw = Math.min(canvas.width - rx, Math.ceil(reg.w * s));
    const rh = Math.min(canvas.height - ry, Math.ceil(reg.h * s));
    if (rw < 4 || rh < 4) continue;

    ctx.save();
    if (reg.mode === "solid") {
      ctx.fillStyle = "#0e1016";
      ctx.fillRect(rx, ry, rw, rh);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
      ctx.lineWidth = Math.max(1, Math.round(s));
      ctx.strokeRect(rx + 0.5, ry + 0.5, rw - 1, rh - 1);
      if (rw >= 54 * s && rh >= 18 * s) {
        ctx.fillStyle = "rgba(243, 242, 238, 0.55)";
        ctx.font = `700 ${Math.max(9, Math.round(10 * s))}px "JetBrains Mono", ui-monospace, monospace`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("REDACTED", rx + rw / 2, ry + rh / 2);
      }
    } else {
      const cellPx = computePixelCellSize(rw, rh, s);
      const rendered = renderPixelatedMosaicFromSource(
        ctx,
        canvas,
        { x: rx, y: ry, w: rw, h: rh },
        { x: rx, y: ry, w: rw, h: rh },
        cellPx
      );
      if (!rendered) {
        renderPixelatedFallback(ctx, rx, ry, rw, rh);
      }
      ctx.strokeStyle = "rgba(15, 23, 42, 0.22)";
      ctx.lineWidth = Math.max(1, Math.round(s * 0.8));
      ctx.strokeRect(rx + 0.5, ry + 0.5, rw - 1, rh - 1);
    }
    ctx.restore();
    applied += 1;
  }
  return applied;
}

/**
 * Extracts numbered step & stepArrow items sorted by step number and builds a clean
 * structured agent payload + numbered Markdown checklist comment.
 */
export function buildSketchPayloadSummary(items = []) {
  const list = Array.isArray(items) ? items : [];
  const stepNotes = [];
  let redactionCount = 0;

  for (const it of list) {
    if (!it) continue;
    if (it.type === "redact") {
      redactionCount += 1;
      continue;
    }
    if (it.type === "step" || it.type === "stepArrow") {
      const step = Number.isFinite(Number(it.step)) ? Math.max(1, Math.round(Number(it.step))) : stepNotes.length + 1;
      const note = String(it.note || "").trim();
      const selector = String(it.targetSelector || "").trim();
      const label = String(it.targetLabel || "").trim();
      const anchor = String(it.targetAnchor || "").trim();
      stepNotes.push({
        id: it.id || "",
        type: it.type,
        step,
        note,
        selector,
        label,
        anchor,
      });
    }
  }

  stepNotes.sort((a, b) => a.step - b.step);

  const lines = [];
  for (const entry of stepNotes) {
    const targetPrefix = entry.label || entry.selector ? `[${entry.label || entry.selector}] ` : "";
    const text = entry.note || "(annotated step)";
    lines.push(`${entry.step}. ${targetPrefix}${text}`);
  }
  if (redactionCount > 0) {
    lines.push(
      redactionCount === 1
        ? "[Privacy] 1 sensitive region redacted before capture."
        : `[Privacy] ${redactionCount} sensitive regions redacted before capture.`
    );
  }

  return {
    stepNotes,
    redactionCount,
    comment: lines.join("\n"),
  };
}
