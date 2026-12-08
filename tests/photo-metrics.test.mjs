import assert from "node:assert/strict";
import test from "node:test";
import { formatPhotoMetric } from "../site/assets/photo-metrics.js";

test("positive symmetry differences below half a percentage point remain distinct from zero", () => {
  assert.equal(formatPhotoMetric("symmetry", { value: 0 }), "0%");
  assert.equal(formatPhotoMetric("symmetry", { value: 0.0049 }), "<0.5%");
  assert.equal(formatPhotoMetric("symmetry", { value: 0.005 }), "1%");
  assert.equal(formatPhotoMetric("symmetry", { value: 0.02 }, 0.001), "<0.5%");
  assert.equal(formatPhotoMetric("ratios", { id: "spacing", value: 1.596 }), "1.60×");
});
