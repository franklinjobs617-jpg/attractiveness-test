import assert from "node:assert/strict";
import test from "node:test";
import { PHI, compareWithPhi, describeDifference, goldenSample, ratioFromGuides } from "../site/assets/golden-ratio.js";

test("golden ratio compares positive finite lengths in the same unit", () => {
  assert.deepEqual(compareWithPhi(PHI * 100, 100), { ratio: PHI, difference: 0 });
  assert.equal(describeDifference(compareWithPhi(161.8, 100).difference), "Within 0.001 of φ");
  for (const [height, width] of [[0, 1], [1, 0], [-1, 1], [NaN, 1], [8, Infinity], [1e300, 1e-300]]) {
    assert.equal(compareWithPhi(height, width), null);
  }
});

test("photo guides preserve the aspect ratio and reject inverted spans", () => {
  const marked = { hairline: 20, chin: 80, left: 25, right: 75 };
  assert.equal(ratioFromGuides(marked, 720, 900).ratio, 1.5);
  assert.equal(ratioFromGuides({ ...marked, hairline: 90 }, 720, 900), null);
  assert.equal(ratioFromGuides({ ...marked, right: 20 }, 720, 900), null);
  assert.equal(ratioFromGuides(goldenSample.guides, 512, 512).ratio.toFixed(3), "1.571");
});
