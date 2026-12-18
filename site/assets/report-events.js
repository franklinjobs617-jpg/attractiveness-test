// Events already delivered by the GTM tool trigger must never use this path.
const events = new Set(["report_feedback","report_action","report_summary_view","report_choices_view",
  "profile_decision","test_retry","photo_check_retake_offered","photo_check_score_requested","test_clear","sample_clear"]);
const allowed = {
  area:["profile","report"], answer:["yes","partly","no"],
  reason:["score_meaning","next_step","comparison","haircut","accuracy","privacy","other"],
  action:["measurements","profile","haircut","done","retake"], order:["first","later"],
  outcome:["decided","neither","undecided","both"], report_mode:["single","comparison","profile"],
  report_source:["sample","photo"]
};
export function reportEvent(event, result = null, fields = {}) {
  if (!events.has(event)) return false;
  const locale = document.documentElement.lang.slice(0,2);
  const params = {tool_id:"attractiveness_test",report_version:"2.6",language:["sv","it"].includes(locale)?locale:"en"};
  const candidates = {...fields, report_source:result?.kind, report_mode:result?.mode};
  for (const [key,values] of Object.entries(allowed))
    if (values.includes(candidates[key])) params[key] = candidates[key];
  if (document.querySelector('meta[name="robots"][content*="noindex"]')) {
    (window.faceScorecardReportEvents ??= []).push({event,...params});
    return false;
  }
  if (window.fscAnalyticsAllowed !== true || typeof window.gtag !== "function") return false;
  try {
    window.gtag("event",event,{send_to:"G-98LJG0BNMW",...params});
    return true;
  } catch { return false; }
}
export function feedbackText(queued) {
  const copy = {
    sv:["Svaret skickades inte. Analys är inte tillgänglig eller är avstängd.","Tack! Ditt svar har lagts i kö för statistik."],
    it:["Risposta non inviata. Analisi disattivata o non disponibile.","Grazie! Risposta in coda per le statistiche."],
    en:["Feedback not sent. Analytics is off or unavailable.","Thank you! Feedback queued for analytics."]
  };
  return (copy[document.documentElement.lang.slice(0,2)] || copy.en)[Number(queued)];
}
