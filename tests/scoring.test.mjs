import test from "node:test";
import assert from "node:assert/strict";
import {
  checkFaceCount,
  makeScorecard,
  measureFace,
  pointGeometry,
  inspectPixels,
} from "../site/assets/scoring.js";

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
const quality = { tilt: 0, turn: 0, lightDifference: 0 };
const pass = (score) =>
  ["symmetry", "spacing", "proportion"].map((id) => ({
    id,
    value: score,
    score,
  }));
test("range reflects the two reads and ignores the photo-quality penalty", () => {
  const result = makeScorecard([pass(0.7), pass(0.66)], quality);
  const shadow = makeScorecard([pass(0.7), pass(0.66)], {
    ...quality,
    lightDifference: 1.1,
  });
  assert.deepEqual([result.low, result.high], [6.5, 7.5]);
  assert.deepEqual(result.scores.map((score) => score.toFixed(2)), ["7.30", "6.94"]);
  assert.deepEqual([shadow.low, shadow.high], [result.low, result.high]);
  assert.deepEqual(shadow.scores, result.scores);
  assert.equal(shadow.quality.label, "Strong side shadow");
  assert.deepEqual(
    [
      makeScorecard([pass(1), pass(1)], quality).low,
      makeScorecard([pass(0), pass(0)], quality).high,
    ],
    [10, 1],
  );
});

test("geometric readings are invariant under in-plane rotation and scale", () => {
  const points = Array.from({ length: 68 }, (_, i) => ({
    x: 50 + i * 1.1,
    y: 80 + i * 0.5,
  }));
  for (let i = 36; i < 42; i++) points[i] = { x: 28 + (i - 36) * 2, y: 40 };
  for (let i = 42; i < 48; i++) points[i] = { x: 78 + (i - 42) * 2, y: 45 };
  points[33] = { x: 62, y: 70 };
  points[62] = { x: 63, y: 86 };
  points[8] = { x: 60, y: 125 };
  const theta = 0.3;
  const transformed = points.map(({ x, y }) => ({
    x: 2 * (x * Math.cos(theta) - y * Math.sin(theta)) + 100,
    y: 2 * (x * Math.sin(theta) + y * Math.cos(theta)) + 80,
  }));
  const a = measureFace(points),
    b = measureFace(transformed);
  a.forEach((metric, i) =>
    assert.ok(Math.abs(metric.value - b[i].value) < 1e-9),
  );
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
