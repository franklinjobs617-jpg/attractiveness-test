import { tr } from "./locale.js";
import { reportEvent, feedbackText } from "./report-events.js";

const select = (id) => document.getElementById(id);

export function setupReportControls() {
  const options = select("report-options");
  const form = select("report-feedback-form");
  const reason = select("report-feedback-reason");
  const feedback = select("report-feedback");
  const message = select("report-feedback-message");
  const done = select("report-done-message");
  const compareDetails = select("comparison-details");
  let result, first, answered, observer, checkVisibility;

  function action(actionName) {
    if (!result) return;
    reportEvent("report_action", result, { action: actionName, order: first ? "later" : "first" });
    first = true;
  }

  function stop() {
    observer?.disconnect();
    if (checkVisibility) document.removeEventListener("visibilitychange", checkVisibility);
  }

  function clear() {
    stop();
    result = null;
    options.hidden = false;
    done.hidden = true;
    form.reset();
    form.hidden = false;
    reason.hidden = true;
    feedback.open = false;
    message.textContent = "";
    compareDetails.open = false;
    first = answered = false;
  }

  function open(kind, compared) {
    clear();
    result = { kind, mode: compared ? "comparison" : "single" };
    options.parentElement.hidden = kind === "sample";
    const groups = [
      {
        name: "report_summary_view",
        targets: select("report").classList.contains("no-score") ? [select(compared ? "compare-heading" : "result-heading")] : compared
          ? [select("compare-heading"), select("compare-ranges")]
          : [select("result-heading"), select("band")],
      },
      { name: "report_choices_view", targets: kind === "photo" ? [options] : [] },
    ];
    const visible = new Set();
    checkVisibility = () => {
      if (document.visibilityState !== "visible" || !result) return;
      for (const group of groups) {
        if (!group.targets.length || !group.targets.every((node) => visible.has(node))) continue;
        reportEvent(group.name, result);
        for (const node of group.targets) observer.unobserve(node);
        group.targets = [];
      }
    };
    observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) visible.add(entry.target);
        else visible.delete(entry.target);
      }
      checkVisibility();
    });
    for (const { targets } of groups)
      for (const node of targets) observer.observe(node);
    document.addEventListener("visibilitychange", checkVisibility);
  }

  function details() {
    action("measurements");
  }

  document.querySelector("#comparison-details > summary").addEventListener("click", () => {
    if (!compareDetails.open) details();
  });
  document.querySelector("#report a[href='#measurement-breakdown']").addEventListener("click", details);
  document.querySelectorAll("#report [data-open-profile]").forEach((button) =>
    button.addEventListener("click", () => action("profile")));
  document.querySelector("[data-report-hair]").addEventListener("click", () => action("haircut"));
  select("report-done").addEventListener("click", () => {
    action("done");
    options.hidden = true;
    done.hidden = false;
    done.focus();
  });
  form.addEventListener("change", () => {
    reason.hidden = !["partly", "no"].includes(form.elements.answer.value);
    if (reason.hidden) form.elements.reason.value = "";
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (answered || !result) return;
    const answer = form.elements.answer.value;
    if (!["yes", "partly", "no"].includes(answer)) return;
    const value = form.elements.reason.value;
    const detail = ["score_meaning", "next_step", "comparison", "haircut", "accuracy", "privacy", "other"].includes(value)
      ? { reason: value }
      : {};
    const queued = reportEvent("report_feedback", result, { area: "report", answer, ...detail });
    answered = true;
    form.hidden = true;
    message.textContent = feedbackText(queued);
  });
  return { open, clear, action, details };
}
