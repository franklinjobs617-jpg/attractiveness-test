import test from "node:test";
import assert from "node:assert/strict";
import {
  checkFaceCount,
  makeScorecard,
  pointGeometry,
  inspectPixels,
} from "../site/assets/scoring.js";

const range = (tilt = 0, imbalance = 0, lightDifference = 0) =>
  makeScorecard({ tilt, imbalance }, { lightDifference });
test("refuses a missing or ambiguous subject", () => {
  assert.throws(
    () => checkFaceCount(0),
    (e) => e.code === "no_face",
  );
  assert.throws(
    () => checkFaceCount(2),
    (e) => e.code === "multiple_faces",
  );
  assert.doesNotThrow(() => checkFaceCount(1));
});
test("range is bounded, stable and worsens with more disturbance", () => {
  assert.equal(range().high, 10);
  assert.equal(range(31, 0.6, 1).low, 1);
  assert.deepEqual(range(3, 0.2, 0.2), range(3, 0.2, 0.2));
  for (const flag of ["tilt", "imbalance", "lightDifference"]) {
    let previous = 10;
    for (let i = 0; i <= 20; i++) {
      const args = { tilt: 0, imbalance: 0, lightDifference: 0 };
      args[flag] = flag === "tilt" ? i * 2 : i / 20;
      const { low, high, notes } = makeScorecard(args, args);
      assert.ok(low <= previous);
      assert.ok(low >= 1 && high <= 10);
      assert.equal(high - low, 1);
      assert.equal(notes.length, 3);
      previous = low;
    }
  }
});
test("projected midpoint is unaffected by uniform scaling", () => {
  const points = Array.from({ length: 68 }, () => ({ x: 60, y: 70 }));
  for (let i = 36; i < 42; i++) points[i] = { x: 30, y: 40 };
  for (let i = 42; i < 48; i++) points[i] = { x: 90, y: 40 };
  const a = pointGeometry(points),
    b = pointGeometry(points.map((p) => ({ x: p.x * 2, y: p.y * 2 })));
  assert.equal(a.tilt, 0);
  assert.equal(a.imbalance, 0);
  assert.equal(a.imbalance, b.imbalance);
});
test("clipped and featureless face patches give recoverable errors", () => {
  const face = {
    leftEye: { x: 30, y: 40 },
    rightEye: { x: 90, y: 40 },
    nose: { x: 60, y: 60 },
    distance: 60,
  };
  for (const [fill, reason] of [
    [0, "exposure"],
    [255, "exposure"],
    [125, "blur"],
  ]) {
    const pixels = new Uint8ClampedArray(120 * 120 * 4).fill(fill);
    assert.throws(
      () => inspectPixels(pixels, 120, 120, face),
      (e) => e.code === reason,
    );
  }
});
