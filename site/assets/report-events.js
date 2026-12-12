// Existing GTM events retain their existing path. Evaluate these candidate events
// in the noindex preview only, until consent-aware production mapping is tested.
const preview = document.querySelector('meta[name="robots"][content="noindex, nofollow"]')
  && !document.querySelector('script[src*="googletagmanager.com/gtm.js"]');

export function reportEvent(event, result = null, fields = {}) {
  if (!preview) return;
  window.faceScorecardReportEvents ??= [];
  window.faceScorecardReportEvents.push({
    event,
    tool_id: "attractiveness_test",
    report_version: "2.1",
    language: document.documentElement.lang === "it" ? "it" : "en",
    ...(result && { source: result.kind, report_mode: result.mode }),
    ...fields,
  });
}
