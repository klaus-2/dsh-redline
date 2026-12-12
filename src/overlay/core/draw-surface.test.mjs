// SPDX-License-Identifier: MIT
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  extractCoalescedPagePoints,
  computeItemRenderBounds,
  computeAngleBadgeBounds,
  computeSnapBounds,
  computeTypingBounds,
  pageRectToViewportDirtyRect,
  rectIntersectsViewport,
  unionRects,
  createDrawSurfaceEngine,
} from "./draw-surface.js";
import { createDrawDocument } from "./draw-engine.js";

function createMockCtx() {
  const ops = [];
  return {
    ops,
    save() { ops.push({ op: "save" }); },
    restore() { ops.push({ op: "restore" }); },
    setTransform(a, b, c, d, e, f) { ops.push({ op: "setTransform", a, b, c, d, e, f }); },
    translate(x, y) { ops.push({ op: "translate", x, y }); },
    clearRect(x, y, w, h) { ops.push({ op: "clearRect", x, y, w, h }); },
    beginPath() { ops.push({ op: "beginPath" }); },
    rect(x, y, w, h) { ops.push({ op: "rect", x, y, w, h }); },
    clip() { ops.push({ op: "clip" }); },
    drawImage(src, x, y) { ops.push({ op: "drawImage", src, x, y }); },
  };
}

function createMockOffscreenFactory() {
  const created = [];
  return {
    created,
    createOffscreen(pxW, pxH) {
      const ctx = createMockCtx();
      const surface = { width: pxW, height: pxH, _ctx: ctx };
      created.push(surface);
      return { surface, ctx, isOffscreen: true };
    },
  };
}

describe("extractCoalescedPagePoints (1000 Hz pointer coalescing)", () => {
  it("expands coalesced sub-frame samples, filters micro-jitter, and preserves final endpoint", () => {
    const ev = {
      clientX: 120,
      clientY: 210,
      getCoalescedEvents() {
        return [
          { clientX: 100.2, clientY: 200.1 }, // < 1.25px from lastPt (100, 200) -> skipped
          { clientX: 104, clientY: 202 },     // accepted
          { clientX: 104.4, clientY: 202.2 }, // < 1.25px jitter -> skipped
          { clientX: 112, clientY: 206 },     // accepted
          { clientX: 119.3, clientY: 209.6 }, // accepted
          { clientX: 120, clientY: 210 },     // 0.8px from prev, final sample (>= 0.5px) -> accepted!
        ];
      },
    };

    const res = extractCoalescedPagePoints(ev, 50, 100, { x: 150, y: 300 });
    assert.equal(res.coalescedUsed, true);
    assert.equal(res.rawCount, 6);
    assert.deepEqual(res.points, [
      { x: 154, y: 302 },
      { x: 162, y: 306 },
      { x: 169.3, y: 309.6 },
      { x: 170, y: 310 },
    ]);
  });

  it("falls back cleanly to [ev] when getCoalescedEvents is unavailable or throws", () => {
    const plain = extractCoalescedPagePoints({ clientX: 40, clientY: 60 }, 10, 20, { x: 0, y: 0 });
    assert.equal(plain.coalescedUsed, false);
    assert.equal(plain.rawCount, 1);
    assert.deepEqual(plain.points, [{ x: 50, y: 80 }]);

    const throwing = extractCoalescedPagePoints(
      {
        clientX: 40,
        clientY: 60,
        getCoalescedEvents() {
          throw new Error("unsupported");
        },
      },
      0,
      0,
      null
    );
    assert.equal(throwing.coalescedUsed, false);
    assert.deepEqual(throwing.points, [{ x: 40, y: 60 }]);
  });
});

describe("dirty-rect bounds & viewport culling math", () => {
  it("computes conservative bounds covering curved Bezier control points and step notes", () => {
    const curvedArrow = {
      type: "stepArrow",
      x1: 200,
      y1: 200,
      x2: 400,
      y2: 200,
      cx: 300,
      cy: 80,
      curved: true,
      step: 1,
      note: "Check header contrast",
      width: 4,
    };
    const b = computeItemRenderBounds(curvedArrow, { selected: true });
    assert.ok(b.y < 80, "bounds must enclose the quadratic control point peak");
    assert.ok(b.x < 100, "bounds must enclose the left-side step note pill");
    assert.ok(b.x + b.w > 410, "bounds must enclose the arrowhead and selection handles");
  });

  it("clamps dirty rects to viewport and culls off-screen rects", () => {
    const offscreen = { x: 100, y: 2400, w: 120, h: 80 };
    assert.equal(rectIntersectsViewport(offscreen, 0, 0, 1440, 900), false);
    assert.equal(pageRectToViewportDirtyRect(offscreen, 0, 0, 1440, 900), null);

    const partial = { x: -20, y: 10, w: 60, h: 40 };
    const clamped = pageRectToViewportDirtyRect(partial, 0, 0, 1440, 900, 4);
    assert.deepEqual(clamped, { x: 0, y: 6, w: 44, h: 48 });

    const u = unionRects({ x: 10, y: 20, w: 30, h: 30 }, { x: 50, y: 10, w: 20, h: 60 });
    assert.deepEqual(u, { x: 10, y: 10, w: 60, h: 60 });

    assert.ok(computeAngleBadgeBounds({ type: "arrow", x1: 0, y1: 0, x2: 100, y2: 100 }));
    assert.ok(computeSnapBounds({ snapped: true, x: 50, y: 50, target: { x: 40, y: 40, w: 100, h: 30 } }));
    assert.ok(computeTypingBounds({ x: 100, y: 100, text: "Hello", fontSize: 15 }));
  });
});

describe("createDrawSurfaceEngine (OffscreenCanvas static cache + dirty rects)", () => {
  it("culls off-screen vectors on initial build and performs ZERO static rebuilds during 60 active pointermove frames", () => {
    const doc = createDrawDocument();
    // 60 visible items + 20 off-screen items (below 900px viewport)
    for (let i = 0; i < 60; i++) {
      doc.add({
        type: "rect",
        x: 40 + (i % 10) * 120,
        y: 40 + Math.floor(i / 10) * 120,
        w: 80,
        h: 60,
        color: "#e11d2e",
        width: 3,
      });
    }
    for (let i = 0; i < 20; i++) {
      doc.add({
        type: "rect",
        x: 60 + (i % 5) * 140,
        y: 1800 + Math.floor(i / 5) * 120,
        w: 90,
        h: 60,
        color: "#3b82f6",
        width: 3,
      });
    }

    const offscreenFactory = createMockOffscreenFactory();
    const renderedStaticIds = [];
    const renderedActiveTypes = [];
    const staticCtx = createMockCtx();
    const activeCtx = createMockCtx();

    const engine = createDrawSurfaceEngine({
      createOffscreen: offscreenFactory.createOffscreen,
      renderItem(ctx, item) {
        if (ctx === activeCtx) renderedActiveTypes.push(item.type);
        else renderedStaticIds.push(item.id);
      },
    });

    // Frame 0: initial build with 80 committed items (60 visible, 20 off-screen)
    const f0 = engine.paintFrame({
      staticCtx,
      activeCtx,
      items: doc.getItems(),
      docVersion: doc.getVersion(),
      selectedId: null,
      isEditing: true,
      width: 1440,
      height: 900,
      dpr: 2,
      scrollX: 0,
      scrollY: 0,
    });

    assert.equal(f0.staticUpdated, true);
    assert.equal(renderedStaticIds.length, 60);
    const s0 = engine.getStats();
    assert.equal(s0.usingOffscreenCanvas, true);
    assert.equal(s0.staticRebuilds, 1);
    assert.equal(s0.staticItemsDrawn, 60);
    assert.equal(s0.staticItemsCulled, 20);
    assert.equal(s0.activeSkippedFrames, 1);
    assert.equal(offscreenFactory.created.length, 1);

    // Simulate 60 consecutive 120-240 Hz pointermove frames drawing a freehand stroke
    const draftStroke = {
      type: "stroke",
      color: "#10b981",
      width: 4,
      points: [{ x: 300, y: 300 }],
    };
    activeCtx.ops.length = 0;

    for (let f = 1; f <= 60; f++) {
      draftStroke.points.push({ x: 300 + f * 2, y: 300 + Math.sin(f * 0.2) * 20 });
      const res = engine.paintFrame({
        staticCtx,
        activeCtx,
        items: doc.getItems(),
        docVersion: doc.getVersion(),
        selectedId: null,
        isEditing: true,
        draftItem: draftStroke,
        width: 1440,
        height: 900,
        dpr: 2,
        scrollX: 0,
        scrollY: 0,
      });
      assert.equal(res.staticUpdated, false, `frame ${f} must NOT rebuild static cache`);
      assert.ok(res.activeResult.dirtyRect, `frame ${f} must compute dirty rect`);
      assert.ok(res.activeResult.dirtyRect.w < 260 && res.activeResult.dirtyRect.h < 120);
    }

    const s1 = engine.getStats();
    assert.equal(s1.staticRebuilds, 1, "zero static rebuilds across all 60 active frames");
    assert.equal(s1.staticItemsDrawn, 60, "committed items were never re-rendered during drag");
    assert.equal(s1.activeFrames, 60);
    assert.equal(s1.activeFullClears, 0, "never full-viewport cleared active canvas during stroke");
    assert.ok(s1.lastDirtyRectAreaRatio < 0.05, "dirty rect is a tiny fraction of viewport");

    const clearOps = activeCtx.ops.filter((o) => o.op === "clearRect");
    assert.equal(clearOps.length, 60);
    for (const op of clearOps) {
      assert.ok(op.w < 1440 && op.h < 900, "every clearRect must be a tight dirty rect");
    }

    // Incremental single-item append fast-path when committing unselected stroke
    doc.add(draftStroke);
    const fCommit = engine.paintFrame({
      staticCtx,
      activeCtx,
      items: doc.getItems(),
      docVersion: doc.getVersion(),
      selectedId: null,
      isEditing: true,
      draftItem: null,
      width: 1440,
      height: 900,
      dpr: 2,
      scrollX: 0,
      scrollY: 0,
    });
    assert.equal(fCommit.staticUpdated, true);
    const s2 = engine.getStats();
    assert.equal(s2.staticIncrementalAppends, 1, "single unselected append should bake incrementally onto OffscreenCanvas");
    assert.equal(s2.staticRebuilds, 1, "incremental append avoided full static rebuild");
    assert.equal(s2.staticItemsDrawn, 61, "only the 1 new item was drawn onto static cache");
  });

  it("rebuilds static cache ONCE on drag-start exclusion and ZERO times during 30 move frames", () => {
    const doc = createDrawDocument();
    const first = doc.add({ type: "rect", x: 100, y: 100, w: 80, h: 60, color: "#e11d2e", width: 3 });
    for (let i = 0; i < 49; i++) {
      doc.add({ type: "rect", x: 220 + (i % 8) * 100, y: 100 + Math.floor(i / 8) * 90, w: 60, h: 50, color: "#3b82f6", width: 3 });
    }
    doc.select(first.id);

    const offscreenFactory = createMockOffscreenFactory();
    const staticCtx = createMockCtx();
    const activeCtx = createMockCtx();
    const engine = createDrawSurfaceEngine({ createOffscreen: offscreenFactory.createOffscreen });

    // Initial render
    engine.paintFrame({
      staticCtx,
      activeCtx,
      items: doc.getItems(),
      docVersion: doc.getVersion(),
      selectedId: first.id,
      isEditing: true,
      width: 1440,
      height: 900,
      dpr: 1,
      scrollX: 0,
      scrollY: 0,
    });
    assert.equal(engine.getStats().staticRebuilds, 1);

    // Drag start: exclude dragged item once, then move 30 frames on active layer
    for (let step = 0; step < 30; step++) {
      engine.paintFrame({
        staticCtx,
        activeCtx,
        items: doc.getItems(),
        docVersion: doc.getVersion(),
        selectedId: first.id,
        excludedId: first.id,
        activeEditItem: { ...first, x: first.x + step * 5, y: first.y + step * 3 },
        isEditing: true,
        width: 1440,
        height: 900,
        dpr: 1,
        scrollX: 0,
        scrollY: 0,
      });
    }

    const stats = engine.getStats();
    assert.equal(stats.staticRebuilds, 2, "only 1 static rebuild on drag start across 30 move frames");
    assert.equal(stats.activeFrames, 30);
    assert.equal(stats.activeFullClears, 0);
  });
});
