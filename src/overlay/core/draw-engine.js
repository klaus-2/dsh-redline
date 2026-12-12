import { snapAngle } from "./geometry.js";
import {
  computePixelCellSize,
  renderPixelatedMosaicFromSource,
  renderPixelatedFallback,
} from "./draw-snap.js";

export const SHAPE_DEFS = Object.freeze([
  { id: "line", icon: "line", labelKey: "drawLine", fallback: "Line" },
  { id: "arrow", icon: "arrow", labelKey: "drawArrow", fallback: "Arrow" },
  { id: "stepArrow", icon: "stepArrow", labelKey: "drawStepArrow", fallback: "Numbered arrow" },
  { id: "rect", icon: "rect", labelKey: "drawRect", fallback: "Rectangle" },
  { id: "ellipse", icon: "ellipse", labelKey: "drawCircle", fallback: "Ellipse" },
  { id: "step", icon: "step", labelKey: "drawStep", fallback: "Step badge" },
]);

export const DRAW_COLORS = Object.freeze([
  { value: "#e11d2e", labelKey: "drawColorRed", name: "Redline" },
  { value: "#f59e0b", labelKey: "drawColorAmber", name: "Amber" },
  { value: "#10b981", labelKey: "drawColorGreen", name: "Emerald" },
  { value: "#3b82f6", labelKey: "drawColorBlue", name: "Cobalt" },
  { value: "#a855f7", labelKey: "drawColorPurple", name: "Violet" },
  { value: "#f5f4f0", labelKey: "drawColorWhite", name: "Chalk" },
]);

export const DRAW_WIDTHS = Object.freeze([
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

export function resizeHandleCursor(id) {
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

export function itemBBox(item) {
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
  if (item.type === "line" || item.type === "arrow" || item.type === "stepArrow") {
    const pad = item.type === "stepArrow" ? (item.radius || 14) : 0;
    let minX = Math.min(item.x1 - pad, item.x2);
    let minY = Math.min(item.y1 - pad, item.y2);
    let maxX = Math.max(item.x1 + pad, item.x2);
    let maxY = Math.max(item.y1 + pad, item.y2);
    if (item.curved && Number.isFinite(item.cx) && Number.isFinite(item.cy)) {
      const mid = quadPoint(item.x1, item.y1, item.cx, item.cy, item.x2, item.y2, 0.5);
      minX = Math.min(minX, mid.x);
      minY = Math.min(minY, mid.y);
      maxX = Math.max(maxX, mid.x);
      maxY = Math.max(maxY, mid.y);
    }
    return { x: minX, y: minY, w: Math.max(4, maxX - minX), h: Math.max(4, maxY - minY) };
  }
  if (item.type === "rect" || item.type === "ellipse" || item.type === "redact") {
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

export function itemHandles(item) {
  if (!item) return [];
  if (item.type === "line" || item.type === "arrow" || item.type === "stepArrow") {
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
  if (item.type === "rect" || item.type === "ellipse" || item.type === "redact") {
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

export function hitTestHandle(item, px, py, tol = 11) {
  for (const h of itemHandles(item)) {
    if (Math.hypot(px - h.x, py - h.y) <= tol) {
      return h.id;
    }
  }
  return null;
}

export function drawHit(item, px, py, tol = 10) {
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

  if (item.type === "line" || item.type === "arrow" || item.type === "stepArrow") {
    if (item.type === "stepArrow") {
      const r = (item.radius || 14) + 5;
      if (Math.hypot(px - item.x1, py - item.y1) <= r) return true;
    }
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

  if (item.type === "redact") {
    const b = itemBBox(item);
    return px >= b.x - 4 && px <= b.x + b.w + 4 && py >= b.y - 4 && py <= b.y + b.h + 4;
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

export function hitTestDraw(items, px, py, tol = 10) {
  if (!Array.isArray(items)) return -1;
  for (let i = items.length - 1; i >= 0; i--) {
    if (drawHit(items[i], px, py, tol)) return i;
  }
  return -1;
}

export function moveDrawItem(item, dx, dy) {
  const copy = JSON.parse(JSON.stringify(item));
  if (copy.type === "stroke") {
    copy.points = (copy.points || []).map((p) => ({ x: p.x + dx, y: p.y + dy }));
  } else if (copy.type === "line" || copy.type === "arrow" || copy.type === "stepArrow") {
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

export function applyResize(item, handleId, px, py, shiftKey = false) {
  const copy = JSON.parse(JSON.stringify(item));
  if (copy.type === "line" || copy.type === "arrow" || copy.type === "stepArrow") {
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

  if (copy.type === "rect" || copy.type === "ellipse" || copy.type === "redact") {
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

function renderStepBadgeAndNote(ctx, cx, cy, stepNum, color, radius, noteText, sideDir = 1) {
  const r = radius || 14;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r + 2, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(13, 14, 18, 0.9)";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.fillStyle = color === "#f5f4f0" || color === "#f59e0b" ? "#111216" : "#ffffff";
  ctx.font = '700 13px "JetBrains Mono", ui-monospace, monospace';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(stepNum), cx, cy + 0.5);

  const cleanNote = String(noteText || "").trim();
  if (cleanNote) {
    const label = cleanNote.length > 34 ? `${cleanNote.slice(0, 33)}…` : cleanNote;
    ctx.font = '600 11.5px "DM Sans", "Segoe UI", system-ui, sans-serif';
    const tw = ctx.measureText(label).width;
    const padX = 8;
    const boxW = tw + padX * 2;
    const boxH = 22;
    const gap = r + 6;
    const bx = sideDir < 0 ? cx - gap - boxW : cx + gap;
    const by = cy - boxH / 2;
    drawRoundedRectPath(ctx, bx, by, boxW, boxH, 6);
    ctx.fillStyle = "rgba(13, 15, 20, 0.92)";
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.25;
    ctx.stroke();
    ctx.fillStyle = "#f5f4f0";
    ctx.textAlign = "start";
    ctx.textBaseline = "middle";
    ctx.fillText(label, bx + padX, cy + 0.5);
  }
  ctx.restore();
}

export function renderDrawItem(ctx, item, opts = {}) {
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
  } else if (item.type === "line" || item.type === "arrow" || item.type === "stepArrow") {
    const isCurved = Boolean(item.curved && Number.isFinite(item.cx) && Number.isFinite(item.cy));
    ctx.beginPath();
    ctx.moveTo(item.x1, item.y1);
    if (isCurved) {
      ctx.quadraticCurveTo(item.cx, item.cy, item.x2, item.y2);
    } else {
      ctx.lineTo(item.x2, item.y2);
    }
    ctx.stroke();

    if (item.type === "arrow" || item.type === "stepArrow") {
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

    if (item.type === "stepArrow") {
      renderStepBadgeAndNote(ctx, item.x1, item.y1, item.step ?? 1, color, item.radius || 14, item.note, item.x2 >= item.x1 ? -1 : 1);
    }
  } else if (item.type === "redact") {
    const b = itemBBox(item);
    if (opts.forComposite) {
      // Underlying captured screenshot pixels are already irreversibly pixelated/blacked out.
      // Draw only a subtle crisp privacy frame on the overlay composite layer.
      ctx.save();
      drawRoundedRectPath(ctx, b.x, b.y, b.w, b.h, 5);
      ctx.strokeStyle = "rgba(15, 23, 42, 0.22)";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    } else {
      ctx.save();
      drawRoundedRectPath(ctx, b.x, b.y, b.w, b.h, 6);
      ctx.clip();
      if (item.redactMode === "solid") {
        ctx.fillStyle = "#0e1016";
        ctx.fillRect(b.x, b.y, b.w, b.h);
        if (b.w >= 52 && b.h >= 18) {
          ctx.fillStyle = "rgba(243, 242, 238, 0.72)";
          ctx.font = '700 9.5px "JetBrains Mono", ui-monospace, monospace';
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("REDACTED", b.x + b.w / 2, b.y + b.h / 2);
        }
      } else {
        // Real-color live pixelized mosaic using the cached viewport backdrop (with instant adaptive fallback)
        const backdrop = opts.pixelBackdrop;
        let renderedReal = false;
        if (backdrop && backdrop.canvas && backdrop.scale > 0) {
          const sx = (b.x - backdrop.scrollX) * backdrop.scale;
          const sy = (b.y - backdrop.scrollY) * backdrop.scale;
          const sw = b.w * backdrop.scale;
          const sh = b.h * backdrop.scale;
          const clampedX = Math.max(0, Math.min(backdrop.canvas.width - 1, sx));
          const clampedY = Math.max(0, Math.min(backdrop.canvas.height - 1, sy));
          const clampedW = Math.min(backdrop.canvas.width - clampedX, sw - Math.max(0, clampedX - sx));
          const clampedH = Math.min(backdrop.canvas.height - clampedY, sh - Math.max(0, clampedY - sy));
          if (clampedW >= 1 && clampedH >= 1) {
            const cellPx = computePixelCellSize(b.w, b.h, 1);
            renderedReal = renderPixelatedMosaicFromSource(
              ctx,
              backdrop.canvas,
              { x: clampedX, y: clampedY, w: clampedW, h: clampedH },
              { x: b.x, y: b.y, w: b.w, h: b.h },
              cellPx
            );
          }
        }
        if (!renderedReal) {
          renderPixelatedFallback(ctx, b.x, b.y, b.w, b.h, item.samplePalette || null);
        }
      }
      ctx.restore();
      ctx.save();
      drawRoundedRectPath(ctx, b.x, b.y, b.w, b.h, 6);
      ctx.strokeStyle = opts.selected ? "rgba(56, 189, 248, 0.85)" : "rgba(15, 23, 42, 0.28)";
      ctx.lineWidth = opts.selected ? 1.5 : 1;
      if (item.redactMode === "solid" || opts.selected) ctx.setLineDash([4, 3]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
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
    renderStepBadgeAndNote(ctx, item.x, item.y, item.step ?? 1, color, item.radius || 14, item.note, 1);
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
    if (item.type !== "line" && item.type !== "arrow" && item.type !== "stepArrow") {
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
      } else if (item.type === "stepArrow" && h.id === "p1") {
        ctx.beginPath();
        ctx.arc(h.x, h.y, (item.radius || 14) + 3.5, 0, Math.PI * 2);
        ctx.lineWidth = 2;
        ctx.strokeStyle = "#38bdf8";
        ctx.stroke();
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

export function renderTypingDraft(ctx, typing, caretVisible = true) {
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

export function createDrawDocument() {
  let items = [];
  let selectedId = null;
  let seq = 1;
  let version = 1;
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
    getVersion: () => version,
    select(id) {
      const next = id ?? null;
      if (selectedId !== next) {
        selectedId = next;
        version++;
      }
    },
    nextStepNumber() {
      let max = 0;
      for (const it of items) {
        if ((it.type === "step" || it.type === "stepArrow") && Number.isFinite(it.step)) {
          max = Math.max(max, it.step);
        }
      }
      return max + 1;
    },
    add(item) {
      pushUndo();
      const created = { ...JSON.parse(JSON.stringify(item)), id: item.id || `d_${seq++}` };
      items.push(created);
      version++;
      return created;
    },
    replaceAll(nextItems, recordHistory = true) {
      if (recordHistory) pushUndo();
      items = JSON.parse(JSON.stringify(nextItems || []));
      version++;
    },
    update(id, nextItem, recordHistory = true) {
      const idx = items.findIndex((x) => x.id === id);
      if (idx === -1) return false;
      if (recordHistory) pushUndo();
      items[idx] = { ...JSON.parse(JSON.stringify(nextItem)), id };
      version++;
      return true;
    },
    remove(id) {
      const idx = items.findIndex((x) => x.id === id);
      if (idx === -1) return false;
      pushUndo();
      const removed = items[idx];
      items.splice(idx, 1);
      if (removed && (removed.type === "step" || removed.type === "stepArrow")) {
        let num = 1;
        for (const it of items) {
          if (it.type === "step" || it.type === "stepArrow") {
            it.step = num++;
          }
        }
      }
      if (selectedId === id) selectedId = null;
      version++;
      return true;
    },
    clear() {
      if (!items.length) return false;
      pushUndo();
      items = [];
      selectedId = null;
      version++;
      return true;
    },
    undo() {
      if (!undoStack.length) return false;
      redoStack.push(snapshot());
      items = undoStack.pop();
      if (selectedId && !items.some((x) => x.id === selectedId)) selectedId = null;
      version++;
      return true;
    },
    redo() {
      if (!redoStack.length) return false;
      undoStack.push(snapshot());
      items = redoStack.pop();
      version++;
      return true;
    },
    canUndo: () => undoStack.length > 0,
    canRedo: () => redoStack.length > 0,
    serialize: () => snapshot(),
  };
}

export function shouldShowDrawCanvas({ active = false, itemCount = 0, pinsHidden = false, minimized = false } = {}) {
  if (minimized) return false;
  if (active) return true;
  return !pinsHidden && itemCount > 0;
}

export function clientToPagePoint(clientX, clientY, scrollX = 0, scrollY = 0) {
  return {
    x: (Number.isFinite(clientX) ? clientX : 0) + (Number.isFinite(scrollX) ? scrollX : 0),
    y: (Number.isFinite(clientY) ? clientY : 0) + (Number.isFinite(scrollY) ? scrollY : 0),
  };
}

