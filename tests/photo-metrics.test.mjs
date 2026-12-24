import assert from "node:assert/strict";
import test from "node:test";
import { comparisonMetrics } from "../scripts/profile-vision/preview/metrics.js";
import { formatPhotoMetric } from "../site/assets/photo-metrics.js";

test("positive symmetry differences below half a percentage point remain distinct from zero", () => {
  assert.equal(formatPhotoMetric("symmetry", { value: 0 }), "0%");
  assert.equal(formatPhotoMetric("symmetry", { value: 0.0049 }), "<0.5%");
  assert.equal(formatPhotoMetric("symmetry", { value: 0.005 }), "1%");
  assert.equal(formatPhotoMetric("symmetry", { value: 0.02 }, 0.001), "<0.5%");
  assert.equal(formatPhotoMetric("ratios", { id: "spacing", value: 1.596 }), "1.60×");
});

function analyticsPage() {
  return { fscAnalyticsAllowed: true, document: { querySelector: () => true }, dataLayer: [] };
}

test("comparison metrics accept only fixed names and tool IDs, with no dimensions about users or images", () => {
  const page = analyticsPage();
  const metrics = comparisonMetrics(page);
  const fields = ["photo_local_complete", "photo_priority_changed", "photo_choice_confirmed",
    "photo_ai_review", "photo_ai_start", "photo_ai_complete", "photo_ai_error",
    "photo_ai_feedback_yes", "photo_ai_quota", "photo_ai_verification_failed",
    "photo_ai_cancel", "photo_local_fallback", "photo_ai_unavailable"];
  metrics.open(null);
  metrics.mark("photo_choice_confirmed");
  metrics.ready("unexpected");
  metrics.ready("photo");
  metrics.mark("photo_ai_unsafe");
  for (const event of fields) {
    metrics.mark(event, { email: "example", choice: "A", score: 8 });
    metrics.mark(event);
  }
  metrics.mark("photo_ai_feedback_no");
  assert.deepEqual(page.dataLayer, ["photo_compare_open", "photo_pair_ready", ...fields].map(
    event => ({ event, tool_id: "attractiveness_test" })
  ));
});

test("each new pair counts afresh, edits and sample swaps are not new comparisons", () => {
  const page = analyticsPage();
  const metrics = comparisonMetrics(page);
  metrics.open("sample");
  metrics.sample();
  metrics.ready("sample");
  metrics.ready("sample");
  metrics.mark("photo_ai_start");
  metrics.mark("photo_choice_confirmed");
  metrics.reset();
  metrics.mark("photo_local_complete");
  metrics.ready("photo");
  metrics.ready("photo");
  metrics.mark("photo_ai_feedback_no");
  metrics.mark("photo_ai_feedback_yes");
  metrics.reset();
  metrics.ready("photo");
  metrics.mark("photo_ai_feedback_yes");
  assert.deepEqual(page.dataLayer, [
    { event: "photo_sample_open", tool_id: "profile_sample" },
    { event: "photo_sample_ready", tool_id: "profile_sample" },
    { event: "photo_pair_ready", tool_id: "attractiveness_test" },
    { event: "photo_ai_feedback_no", tool_id: "attractiveness_test" },
    { event: "photo_pair_ready", tool_id: "attractiveness_test" },
    { event: "photo_ai_feedback_yes", tool_id: "attractiveness_test" },
  ]);
});

test("comparison works without GTM or when tracking is blocked", () => {
  const page = analyticsPage();
  page.document.querySelector = () => null;
  const metrics = comparisonMetrics(page);
  metrics.open(null);
  metrics.ready("photo");
  metrics.mark("photo_ai_complete");
  assert.deepEqual(page.dataLayer, []);
  page.document.querySelector = () => true;
  page.dataLayer.push = () => { throw new Error("blocked"); };
  assert.doesNotThrow(() => metrics.mark("photo_ai_start"));
});
