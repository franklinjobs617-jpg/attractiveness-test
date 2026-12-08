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
