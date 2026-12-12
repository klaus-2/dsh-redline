import test from "node:test";
import assert from "node:assert/strict";
import {
  findBestDomSnap,
  findTargetContainingPoint,
  normalizeRedactionRegions,
  computePixelCellSize,
  renderPixelatedFallback,
  applyRedactionsToCanvas,
  buildSketchPayloadSummary,
} from "./draw-snap.js";
import {
  createDrawDocument,
  itemBBox,
  itemHandles,
  drawHit,
  moveDrawItem,
  applyResize,
} from "./draw-engine.js";

const SAMPLE_TARGETS = [
  {
    selector: "button#hero-cta-btn",
    label: "button#hero-cta-btn",
    x: 100,
    y: 200,
    w: 160,
    h: 44,
    right: 260,
    bottom: 244,
    cx: 180,
    cy: 222,
    area: 160 * 44,
  },
  {
    selector: "article#billing-card",
    label: "article#billing-card",
    x: 60,
    y: 120,
    w: 540,
    h: 360,
    right: 600,
    bottom: 480,
    cx: 330,
    cy: 300,
    area: 540 * 360,
  },
];

test("findBestDomSnap snaps to element center, corners, and edges with smallest target priority", () => {
  const centerSnap = findBestDomSnap({ x: 184, y: 226 }, SAMPLE_TARGETS, { threshold: 14 });
  assert.equal(centerSnap.snapped, true);
  assert.equal(centerSnap.target.selector, "button#hero-cta-btn");
  assert.equal(centerSnap.anchor, "center");
  assert.equal(centerSnap.x, 180);
  assert.equal(centerSnap.y, 222);
  assert.equal(centerSnap.guides.length, 2);

  const cornerSnap = findBestDomSnap({ x: 104, y: 203 }, SAMPLE_TARGETS, { threshold: 14 });
  assert.equal(cornerSnap.snapped, true);
  assert.equal(cornerSnap.target.selector, "button#hero-cta-btn");
  assert.equal(cornerSnap.anchor, "top-left");
  assert.equal(cornerSnap.x, 100);
  assert.equal(cornerSnap.y, 200);

  const edgeSnap = findBestDomSnap({ x: 145, y: 204 }, SAMPLE_TARGETS, { threshold: 14 });
  assert.equal(edgeSnap.snapped, true);
  assert.equal(edgeSnap.target.selector, "button#hero-cta-btn");
  assert.equal(edgeSnap.anchor, "top-edge");
  assert.equal(edgeSnap.y, 200);

  const miss = findBestDomSnap({ x: 900, y: 900 }, SAMPLE_TARGETS, { threshold: 14 });
  assert.equal(miss.snapped, false);
  assert.equal(miss.target, null);
});

test("findTargetContainingPoint picks the smallest enclosing DOM element", () => {
  const hit = findTargetContainingPoint({ x: 150, y: 220 }, SAMPLE_TARGETS);
  assert.ok(hit);
  assert.equal(hit.selector, "button#hero-cta-btn");

  const outerHit = findTargetContainingPoint({ x: 420, y: 400 }, SAMPLE_TARGETS);
  assert.ok(outerHit);
  assert.equal(outerHit.selector, "article#billing-card");

  assert.equal(findTargetContainingPoint({ x: 10, y: 10 }, SAMPLE_TARGETS), null);
});

test("normalizeRedactionRegions normalizes inverted boxes and clamps to viewport", () => {
  const items = [
    { type: "redact", x: 300, y: 250, w: -120, h: -40, redactMode: "mosaic" },
    { type: "redact", x: -20, y: 100, w: 80, h: 30, redactMode: "solid" },
    { type: "rect", x: 10, y: 10, w: 40, h: 40 },
  ];
  const regions = normalizeRedactionRegions(items, {
    scrollX: 0,
    scrollY: 100,
    width: 1000,
    height: 600,
  });
  assert.equal(regions.length, 2);
  assert.deepEqual(regions[0], { x: 180, y: 110, w: 120, h: 40, mode: "mosaic" });
  assert.deepEqual(regions[1], { x: 0, y: 0, w: 60, h: 30, mode: "solid" });
});

test("applyRedactionsToCanvas destroys pixels for both solid and mosaic regions", () => {
  const ops = [];
  const ctx = {
    save() {},
    restore() {},
    beginPath() {},
    moveTo() {},
    lineTo() {},
    stroke() {},
    rect(...args) { ops.push(["rect", args]); },
    clip() {},
    fillRect(...args) { ops.push(["fillRect", args]); },
    strokeRect(...args) { ops.push(["strokeRect", args]); },
    fillText(text) { ops.push(["fillText", text]); },
    drawImage() { ops.push(["drawImage"]); },
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    font: "",
    textAlign: "",
    textBaseline: "",
    imageSmoothingEnabled: true,
  };
  const canvas = {
    width: 800,
    height: 600,
    getContext() { return ctx; },
  };
  const applied = applyRedactionsToCanvas(
    canvas,
    [
      { x: 100, y: 50, w: 160, h: 32, mode: "solid" },
      { x: 300, y: 120, w: 100, h: 28, mode: "mosaic" },
    ],
    2
  );
  assert.equal(applied, 2);
  assert.ok(ops.some(([op]) => op === "fillRect"));
  assert.ok(ops.some(([op, val]) => op === "fillText" && val === "REDACTED"));

  // Adaptive pixel cell sizing: compact 24px token -> 8px square cells; large 120px card -> 11px
  assert.equal(computePixelCellSize(160, 24, 1), 8);
  assert.equal(computePixelCellSize(320, 48, 2), 16);
  assert.equal(computePixelCellSize(300, 120, 1), 11);

  const filledCells = [];
  const fbCtx = {
    save() {},
    restore() {},
    beginPath() {},
    moveTo() {},
    lineTo() {},
    stroke() {},
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    fillRect(x, y, w, h) { filledCells.push({ x, y, w, h, color: this.fillStyle }); },
  };
  renderPixelatedFallback(fbCtx, 0, 0, 80, 24, { bg: "rgb(255, 255, 255)", ink: "rgb(20, 22, 27)" });
  assert.ok(filledCells.length >= 24);
  assert.ok(new Set(filledCells.map((c) => c.color)).size >= 3);
});

test("buildSketchPayloadSummary emits sorted numbered items with selectors and redaction count", () => {
  const summary = buildSketchPayloadSummary([
    { type: "redact", x: 10, y: 10, w: 100, h: 24, redactMode: "mosaic" },
    {
      type: "stepArrow",
      step: 2,
      note: "Align price with card heading",
      targetSelector: "#billing-card .plan-price",
      targetLabel: "#billing-card .plan-price",
      targetAnchor: "left",
    },
    {
      type: "stepArrow",
      step: 1,
      note: "Increase CTA hover contrast",
      targetSelector: "button#hero-cta-btn",
      targetLabel: "button#hero-cta-btn",
      targetAnchor: "top-left",
    },
    {
      type: "step",
      step: 3,
      note: "",
      targetSelector: "#check-item-2",
      targetLabel: "#check-item-2",
    },
  ]);

  assert.equal(summary.redactionCount, 1);
  assert.equal(summary.stepNotes.length, 3);
  assert.equal(summary.stepNotes[0].step, 1);
  assert.equal(summary.stepNotes[0].selector, "button#hero-cta-btn");
  assert.equal(summary.stepNotes[1].step, 2);
  assert.equal(summary.stepNotes[2].step, 3);
  assert.match(summary.comment, /1\. \[button#hero-cta-btn\] Increase CTA hover contrast/);
  assert.match(summary.comment, /2\. \[#billing-card \.plan-price\] Align price with card heading/);
  assert.match(summary.comment, /3\. \[#check-item-2\]/);
  assert.match(summary.comment, /1 sensitive region redacted/);
});

test("draw-engine supports stepArrow and redact hit-testing, curving, moving, and auto-renumbering", () => {
  const doc = createDrawDocument();
  const s1 = doc.add({
    type: "stepArrow",
    step: doc.nextStepNumber(),
    x1: 40,
    y1: 40,
    x2: 180,
    y2: 120,
    note: "Fix button spacing",
    color: "#e63946",
    width: 3,
  });
  const s2 = doc.add({
    type: "stepArrow",
    step: doc.nextStepNumber(),
    x1: 220,
    y1: 50,
    x2: 340,
    y2: 140,
    note: "Check heading scale",
    color: "#e63946",
    width: 3,
  });
  const red = doc.add({
    type: "redact",
    x: 50,
    y: 200,
    w: 140,
    h: 36,
    redactMode: "mosaic",
  });

  assert.equal(s1.step, 1);
  assert.equal(s2.step, 2);
  assert.equal(doc.nextStepNumber(), 3);

  assert.equal(drawHit(s1, 40, 40), true);
  assert.equal(drawHit(red, 100, 218), true);
  assert.equal(drawHit(red, 10, 10), false);

  const handles = itemHandles(s1);
  assert.deepEqual(
    handles.map((h) => h.id),
    ["p1", "mid", "p2"]
  );

  const curved = applyResize(s1, "mid", 120, 20);
  assert.equal(curved.curved, true);
  assert.equal(Number.isFinite(curved.cx), true);
  assert.equal(Number.isFinite(curved.cy), true);

  const moved = moveDrawItem(s1, 15, 25);
  assert.equal(moved.x1, 55);
  assert.equal(moved.y1, 65);
  assert.equal(moved.x2, 195);
  assert.equal(moved.y2, 145);

  const box = itemBBox(red);
  assert.equal(box.w, 140);
  assert.equal(box.h, 36);

  // Removing step 1 auto-renumbers remaining step 2 -> 1
  doc.remove(s1.id);
  assert.equal(doc.getItems().find((it) => it.id === s2.id).step, 1);
  assert.equal(doc.nextStepNumber(), 2);
});
