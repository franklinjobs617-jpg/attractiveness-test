import test from "node:test";
import assert from "node:assert/strict";
import { compareReadings, explainReport } from "../site/assets/report-reading.js";

const metric = (id, value, fits, spread = 0) => ({
  id, value, fits, spread, alternateValue: value + spread,
});

test("the closest reference must agree across both crops without a tie", () => {
  const symmetry = metric("symmetry", 0.03, [0.9, 0.92]);
  const spacing = metric("spacing", 1.59, [0.4, 0.38]);
  const proportion = metric("proportion", 0.29, [0.8, 0.86]);
  const data = { low: 7.5, high: 8, metrics: [symmetry, spacing, proportion] };
  assert.equal(explainReport(data).closest, symmetry);
  assert.equal(explainReport({ ...data, high: 7.5 }).single, true);
  const tie = { ...proportion, fits: [0.9, 0.82] };
  assert.equal(explainReport({ ...data, metrics: [symmetry, spacing, tie] }).closest, null);
  const disagreement = { ...proportion, fits: [0.8, 0.94] };
  assert.equal(explainReport({ ...data, metrics: [symmetry, spacing, disagreement] }).closest, null);
  assert.equal(explainReport({ ...data, metrics: [] }).detail, undefined);
});

test("overlapping ranges can have a meaningful metric change, independent from the quality reference", () => {
  const light = {
    low: 7.5, high: 8,
    metrics: [metric("symmetry", 0.03), metric("spacing", 1.59), metric("proportion", 0.29)],
    quality: { caution: false },
  };
  const dark = {
    low: 7.5, high: 8.5,
    metrics: [metric("symmetry", 0.02), metric("spacing", 1.7), metric("proportion", 0.29)],
    quality: { caution: true },
  };
  assert.equal(compareReadings(light, dark).reference, "a");
  assert.equal(compareReadings(dark, light).reference, "b");
  assert.equal(compareReadings(light, light).reference, "either");
  assert.equal(compareReadings(dark, dark).reference, "retake");
  assert.deepEqual(compareReadings(light, dark).rows.map(({ state }) => state), ["close", "changed", "close"]);
  const uncertain = { ...dark, metrics: [metric("spacing", 1.7, [], 0.13)] };
  assert.deepEqual(compareReadings(light, uncertain).rows.map(({ state }) => state), ["missing", "close", "missing"]);
  assert.deepEqual(compareReadings(uncertain, light).rows.map(({ state }) => state), ["missing", "close", "missing"]);
});
