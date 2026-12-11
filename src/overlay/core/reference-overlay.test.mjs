import test from "node:test";
import assert from "node:assert/strict";

import {
  clampRefOpacity,
  clampRefScale,
  clampSplitPos,
  normalizeBlendMode,
  createReferenceState,
  referenceDisplaySize,
  referenceViewportRect,
  convertAnchorMode,
  nudgeReference,
  alignReferenceToRect,
  computeAlignmentDelta,
  buildReferenceAnnotationMeta,
  serializeReferenceForTransport,
  formatReferenceDeltaSummary,
  createReferenceStore,
} from "./reference-overlay.js";

test("reference-overlay: clamps opacity, scale, splitPos, and blend modes safely", () => {
  assert.equal(clampRefOpacity(-0.4), 0);
  assert.equal(clampRefOpacity(1.7), 1);
  assert.equal(clampRefOpacity(0.556), 0.56);
  assert.equal(clampRefOpacity("bad"), 0.5);

  assert.equal(clampRefScale(0.01), 0.1);
  assert.equal(clampRefScale(5.5), 3);
  assert.equal(clampRefScale(0.5), 0.5);
  assert.equal(clampRefScale(NaN), 1);

  assert.equal(clampSplitPos(-10), 2);
  assert.equal(clampSplitPos(120), 98);
  assert.equal(clampSplitPos(42.34), 42.3);

  assert.equal(normalizeBlendMode("difference"), "difference");
  assert.equal(normalizeBlendMode("multiply"), "multiply");
  assert.equal(normalizeBlendMode("unknown"), "normal");
});

test("reference-overlay: computes display size, scroll-anchored viewport rect, and anchor conversions", () => {
  const ref = createReferenceState({
    name: "billing-card@2x.png",
    dataUrl: "data:image/png;base64,AAAA",
    naturalWidth: 1200,
    naturalHeight: 600,
    x: 160,
    y: 900,
    scale: 0.5,
    scrollAnchored: true,
  });

  assert.deepEqual(referenceDisplaySize(ref), { width: 600, height: 300 });

  const vpRect = referenceViewportRect(ref, { x: 0, y: 400 });
  assert.deepEqual(vpRect, {
    left: 160,
    top: 500,
    width: 600,
    height: 300,
    right: 760,
    bottom: 800,
  });

  // Converting from scrollAnchored -> fixed keeps visual position identical on screen
  const asFixed = convertAnchorMode(ref, false, { x: 20, y: 400 });
  assert.equal(asFixed.scrollAnchored, false);
  assert.equal(asFixed.x, 140);
  assert.equal(asFixed.y, 500);

  // Converting back to scrollAnchored restores document coordinates
  const backDoc = convertAnchorMode(asFixed, true, { x: 20, y: 400 });
  assert.equal(backDoc.scrollAnchored, true);
  assert.equal(backDoc.x, 160);
  assert.equal(backDoc.y, 900);

  const nudged = nudgeReference(backDoc, 10, -1);
  assert.equal(nudged.x, 170);
  assert.equal(nudged.y, 899);
});

test("reference-overlay: aligns cleanly to target element rect and computes exact pixel deltas", () => {
  const ref = createReferenceState({
    name: "figma-billing.png",
    dataUrl: "data:image/png;base64,BBBB",
    naturalWidth: 1200,
    naturalHeight: 800,
    scale: 1,
    scrollAnchored: true,
  });

  const targetRect = { left: 120, top: 240, width: 600, height: 380 };
  const aligned = alignReferenceToRect(ref, targetRect, {
    mode: "match-width",
    scroll: { x: 0, y: 500 },
    selector: "article#billing-card",
  });

  assert.equal(aligned.x, 120);
  assert.equal(aligned.y, 740);
  assert.equal(aligned.scale, 0.5);
  assert.equal(aligned.targetSelector, "article#billing-card");

  // Element shifted by +8px X, +12px Y and 20px shorter than reference
  const driftedRect = { left: 128, top: 252, width: 600, height: 380 };
  const delta = computeAlignmentDelta(aligned, driftedRect, { x: 0, y: 500 });
  assert.equal(delta.dx, 8);
  assert.equal(delta.dy, 12);
  assert.equal(delta.dw, 0);
  assert.equal(delta.dh, -20);

  const meta = buildReferenceAnnotationMeta(aligned, driftedRect, { x: 0, y: 500 });
  const wire = serializeReferenceForTransport(meta);
  assert.equal(wire.name, "figma-billing.png");
  assert.equal(wire.displayWidth, 600);
  assert.equal(wire.displayHeight, 400);
  assert.deepEqual(wire.delta, { dx: 8, dy: 12, dw: 0, dh: -20 });
  assert.equal("dataUrl" in wire, false);

  const summary = formatReferenceDeltaSummary(wire);
  assert.match(summary, /figma-billing\.png/);
  assert.match(summary, /600×400 @ 50%/);
  assert.match(summary, /Δpos \+8px, \+12px/);
  assert.match(summary, /Δsize 0px, -20px/);
});

test("reference-overlay: memory persistence store saves, loads, and removes per-page reference", async () => {
  const store = createReferenceStore({ memoryOnly: true });
  const saved = await store.save("http://localhost:3000/#workspace", {
    name: "spec.png",
    dataUrl: "data:image/png;base64,CCCC",
    naturalWidth: 800,
    naturalHeight: 500,
    x: 40,
    y: 120,
    scale: 0.75,
    opacity: 0.6,
    locked: true,
    blendMode: "difference",
  });
  assert.equal(saved.locked, true);

  const loaded = await store.load("http://localhost:3000/?foo=1");
  assert.ok(loaded);
  assert.equal(loaded.name, "spec.png");
  assert.equal(loaded.scale, 0.75);
  assert.equal(loaded.blendMode, "difference");
  assert.equal(loaded.locked, true);

  await store.remove("http://localhost:3000/");
  const afterRemove = await store.load("http://localhost:3000/");
  assert.equal(afterRemove, null);
});
