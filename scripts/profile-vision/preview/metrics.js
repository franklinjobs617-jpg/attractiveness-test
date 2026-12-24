// Keep the original GTM consent path. These events contain no user, ticket,
// image, preference, measurement or model data. State lasts only for this pair.
const allowed = new Set([
  "photo_sample_open", "photo_sample_ready",
  "photo_compare_open", "photo_pair_ready", "photo_local_complete",
  "photo_priority_changed", "photo_choice_confirmed", "photo_local_fallback",
  "photo_ai_review", "photo_ai_start", "photo_ai_complete", "photo_ai_error",
  "photo_ai_feedback_yes", "photo_ai_feedback_no", "photo_ai_quota",
  "photo_ai_verification_failed", "photo_ai_cancel", "photo_ai_unavailable",
]);

export function comparisonMetrics(page = window) {
  const seen = new Set();
  let kind, sampleOpened = false;
  function send(event, source) {
    if (page.fscAnalyticsAllowed !== true || !allowed.has(event)) return;
    try {
      if (!page.document.querySelector('script[src*="googletagmanager.com/gtm.js"]')) return;
      page.dataLayer?.push({
        event,
        tool_id: source === "sample" ? "profile_sample" : "attractiveness_test",
      });
    } catch {
      // Missing or blocked analytics must not affect comparison or clearing.
    }
  }

  function reset() {
    seen.clear();
    kind = null;
  }
  function sample() {
    if (sampleOpened) return;
    sampleOpened = true;
    send("photo_sample_open", "sample");
  }
  function mark(event) {
    if (kind !== "photo" || !allowed.has(event) || event.startsWith("photo_sample_") || event === "photo_compare_open") return;
    const key = event.startsWith("photo_ai_feedback_") ? "feedback" : event;
    if (seen.has(key)) return;
    seen.add(key);
    send(event, kind);
  }
  return {
    open(source) {
      reset();
      sampleOpened = false;
      if (source === "sample") sample();
      else send("photo_compare_open", "photo");
    },
    sample,
    ready(source) {
      if (source !== "sample" && source !== "photo") return;
      if (source !== kind) reset();
      kind = source;
      if (kind === "sample") {
        sample();
        if (!seen.has("photo_sample_ready")) {
          seen.add("photo_sample_ready");
          send("photo_sample_ready", kind);
        }
      } else mark("photo_pair_ready");
    },
    mark,
    reset,
  };
}
