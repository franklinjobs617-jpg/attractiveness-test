import { italiano, swedish, tr } from "./locale.js";
import { comparisons, profiles } from "./shape-atlas.js";

const stage = document.getElementById("shape-preview");
const picture = stage.querySelector(".shape-preview-frame");
const image = picture.querySelector("img");
const shape = document.getElementById("preview-shape-name");
const cue = document.getElementById("preview-shape-cue");
const atlasLink = document.getElementById("preview-atlas-link");
const buttons = [...stage.querySelectorAll("[data-preview-shape]")];
const compareSection = document.getElementById("compare-face-shapes");
const pairButtons = [...compareSection.querySelectorAll("[data-compare-pair]")];
const panels = [...compareSection.querySelectorAll("[data-pair-panel]")];

function showPreview(key) {
  const profile = profiles[key];
  image.src = "/assets/shape-atlas/" + key + ".webp";
  image.alt = tr(profile.alt);
  shape.textContent = tr(profile.label);
  cue.textContent = tr(profile.cue);
  atlasLink.href = "#shape-" + key;
  atlasLink.textContent = swedish ? "Läs mer · " + tr(profile.label) : italiano ? tr(profile.label + " profile") : "Read the " + profile.label.toLowerCase() + " profile";
  picture.dataset.shape = key;
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    for (const animation of image.getAnimations()) animation.cancel();
    image.animate([{ opacity: 0.66 }, { opacity: 1 }], {
      duration: 220,
      easing: "ease-out",
    });
  }
  for (const button of buttons) {
    button.setAttribute("aria-pressed", String(button.dataset.previewShape === key));
  }
}

function showPair(key) {
  for (const button of pairButtons) {
    button.setAttribute("aria-pressed", String(button.dataset.comparePair === key));
  }
  for (const panel of panels) panel.hidden = panel.dataset.pairPanel !== key;
}

for (const button of buttons) {
  button.addEventListener("click", () => showPreview(button.dataset.previewShape));
}
for (const button of pairButtons) {
  button.addEventListener("click", () => showPair(button.dataset.comparePair));
}
stage.querySelector(".shape-preview-tabs").hidden = false;
compareSection.querySelector(".shape-pair-switch").hidden = false;
showPair(comparisons[0].id);

const resultLink = document.getElementById("outline-compare");
resultLink.addEventListener("click", () => {
  const { primary, alternative } = resultLink.dataset;
  const pair = comparisons.find(({ shapes }) => shapes.includes(primary) && shapes.includes(alternative))
    ?? comparisons.find(({ shapes }) => shapes.includes(primary));
  if (pair) showPair(pair.id);
});
