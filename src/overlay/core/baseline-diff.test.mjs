import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  pageKeyOf,
  clampSplitRatio,
  clampOnionOpacity,
  computeDiffStageRect,
  computePixelDelta,
  pruneBaselines,
  findBaselineForPin,
  createBaselineStore,
} from "./baseline-diff.js";

describe("baseline-diff pure engine", () => {
  it("normalizes page keys by stripping query, hash, and trailing slashes", () => {
    assert.equal(pageKeyOf("http://localhost:3000/dashboard/?tab=1#top"), "http://localhost:3000/dashboard");
    assert.equal(pageKeyOf("http://localhost:3000/"), "http://localhost:3000/");
    assert.equal(pageKeyOf("http://localhost:3000"), "http://localhost:3000/");
    assert.equal(pageKeyOf(""), "/");
  });

  it("clamps split ratio and onion opacity cleanly", () => {
    assert.equal(clampSplitRatio(-0.5), 0);
    assert.equal(clampSplitRatio(1.4), 1);
    assert.equal(clampSplitRatio(0.35), 0.35);
    assert.equal(clampSplitRatio(Number.NaN), 0.5);

    assert.equal(clampOnionOpacity(-1), 0);
    assert.equal(clampOnionOpacity(2), 1);
    assert.equal(clampOnionOpacity(0.42), 0.42);
    assert.equal(clampOnionOpacity("bad"), 0.55);
  });

  it("computes pixel-aligned stage geometry, size deltas, and auto-flipped HUD placement", () => {
    const stage = computeDiffStageRect(
      { left: 200, top: 300, width: 220, height: 48 },
      { width: 260, height: 100, offsetX: 28, offsetY: 28, elWidth: 200, elHeight: 42 },
      { width: 1440, height: 900 }
    );
    assert.equal(stage.left, 172);
    assert.equal(stage.top, 272);
    assert.equal(stage.width, 260);
    assert.equal(stage.height, 100);
    assert.deepEqual(stage.sizeDelta, { dw: 20, dh: 6 });
    assert.equal(stage.hudPlacement, "top");

    // Near top edge of viewport should flip HUD below stage
    const topEdge = computeDiffStageRect(
      { left: 100, top: 32, width: 180, height: 40 },
      { width: 220, height: 80, offsetX: 20, offsetY: 20, elWidth: 180, elHeight: 40 },
      { width: 1440, height: 900 }
    );
    assert.equal(topEdge.hudPlacement, "bottom");
    assert.ok(topEdge.hudTop >= topEdge.top + topEdge.height);
  });

  it("computes perceptual pixel delta accurately and ignores sub-threshold compression noise", () => {
    // 4 pixels identical except 1 pixel with minor 5-unit JPEG jitter (below threshold 22)
    const before = new Uint8ClampedArray([
      200, 20, 36, 255,
      200, 20, 36, 255,
      255, 255, 255, 255,
      20, 22, 27, 255,
    ]);
    const nearIdentical = new Uint8ClampedArray([
      203, 21, 35, 255,
      200, 20, 36, 255,
      252, 252, 252, 255,
      20, 22, 27, 255,
    ]);
    const same = computePixelDelta(before, nearIdentical, { threshold: 22 });
    assert.equal(same.changedPixels, 0);
    assert.equal(same.changedPercent, 0);
    assert.equal(same.diffRgba.length, 16);

    // Change exactly 1 out of 4 pixels from vermilion to emerald green -> 25% delta
    const partial = new Uint8ClampedArray(before);
    partial[0] = 21;
    partial[1] = 128;
    partial[2] = 61;
    const partialRes = computePixelDelta(before, partial, { threshold: 22 });
    assert.equal(partialRes.changedPixels, 1);
    assert.equal(partialRes.totalPixels, 4);
    assert.equal(partialRes.changedPercent, 25);
    assert.ok(partialRes.diffRgba[0] >= 225, "changed pixel highlighted in vermilion/amber");
    assert.ok(partialRes.diffRgba[4] < 100, "unchanged pixel dimmed");
  });

  it("prunes expired baselines and enforces maxPerPage per URL", () => {
    const now = 1_700_000_000_000;
    const rows = [
      { id: "a1", pageKey: "http://localhost:3000/", dataUrl: "data:image/jpeg;base64,1", capturedAt: now - 100 },
      { id: "a2", pageKey: "http://localhost:3000/", dataUrl: "data:image/jpeg;base64,2", capturedAt: now - 200 },
      { id: "a3", pageKey: "http://localhost:3000/", dataUrl: "data:image/jpeg;base64,3", capturedAt: now - 300 },
      { id: "old", pageKey: "http://localhost:3000/", dataUrl: "data:image/jpeg;base64,4", capturedAt: now - 999_999 },
      { id: "b1", pageKey: "http://localhost:3000/other", dataUrl: "data:image/jpeg;base64,5", capturedAt: now - 150 },
    ];
    const kept = pruneBaselines(rows, { maxPerPage: 2, maxAgeMs: 10_000, now });
    assert.deepEqual(
      kept.map((r) => r.id),
      ["a1", "b1", "a2"]
    );
  });

  it("matches baseline to pin by pinId first and falls back to selector", () => {
    const list = [
      { id: "b1", pinId: "pin_1", selector: "#cta" },
      { id: "b2", pinId: "pin_2", selector: "#card" },
    ];
    assert.equal(findBaselineForPin(list, { id: "pin_2", selector: "#cta" })?.id, "b2");
    assert.equal(findBaselineForPin(list, { id: "pin_99", selector: "#cta" })?.id, "b1");
    assert.equal(findBaselineForPin(list, { id: "pin_99", selector: "#missing" }), null);
  });

  it("persists baselines across simulated page reloads and deduplicates per selector", async () => {
    let persisted = [];
    const adapter = {
      async getAll() {
        return JSON.parse(JSON.stringify(persisted));
      },
      async putAll(records) {
        persisted = JSON.parse(JSON.stringify(records));
      },
    };

    const storeBeforeReload = createBaselineStore({ adapter });
    const first = await storeBeforeReload.save({
      pinId: "pin_1",
      pageUrl: "http://localhost:3000/?foo=1",
      selector: "#hero-cta-btn",
      label: "button#hero-cta-btn",
      dataUrl: "data:image/jpeg;base64,AAA",
      width: 240,
      height: 98,
      offsetX: 28,
      offsetY: 28,
      elWidth: 184,
      elHeight: 42,
    });
    assert.ok(first?.id);

    // Updating the same selector replaces previous baseline instead of creating duplicates
    const second = await storeBeforeReload.save({
      pinId: "pin_2",
      pageUrl: "http://localhost:3000/#section",
      selector: "#hero-cta-btn",
      label: "button#hero-cta-btn",
      dataUrl: "data:image/jpeg;base64,BBB",
      width: 240,
      height: 98,
    });

    // Simulate reload: brand-new store instance reading from persisted storage
    const storeAfterReload = createBaselineStore({ adapter });
    const hydrated = await storeAfterReload.listForPage("http://localhost:3000/");
    assert.equal(hydrated.length, 1);
    assert.equal(hydrated[0].id, second.id);
    assert.equal(hydrated[0].dataUrl, "data:image/jpeg;base64,BBB");

    await storeAfterReload.remove(second.id);
    assert.equal((await storeAfterReload.listForPage("http://localhost:3000/")).length, 0);
  });
});
