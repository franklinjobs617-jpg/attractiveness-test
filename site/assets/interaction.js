const disclosures = [...document.querySelectorAll("[data-site-disclosure]")];

document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  const opened = disclosures.find((item) => item.open && item.contains(document.activeElement))
    ?? disclosures.find((item) => item.open);
  if (!opened) return;
  opened.open = false;
  opened.querySelector("summary").focus();
});
document.addEventListener("click", (event) => {
  for (const item of disclosures) {
    if (!item.open) continue;
    if (!item.contains(event.target) || event.target.closest("a")) item.open = false;
  }
});
document.addEventListener("focusin", (event) => {
  for (const item of disclosures)
    if (item.open && !item.contains(event.target)) item.open = false;
});

// Measure only a click on a named entry point, never a sample completion.
for (const [selector, name, tool] of [
  ['#faq-face-card + dd a[href="#try-samples-title"]', "face_card_sample_open", "attractiveness_test"],
  ["#symmetry-try-sample", "symmetry_guide_example_open", "facial_symmetry_test"],
]) {
  document.querySelector(selector)?.addEventListener("click", () => {
    if (window.fscAnalyticsAllowed !== true || typeof window.gtag !== "function" ||
        document.querySelector('meta[name="robots"][content*="noindex"]')) return;
    try {
      window.gtag("event", name, { send_to: "G-98LJG0BNMW", tool_id: tool });
    } catch { /* Follow the link even if measurement fails. */ }
  });
}
