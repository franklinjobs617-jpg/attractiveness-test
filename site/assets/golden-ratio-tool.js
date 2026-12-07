import { readPhoto } from "./analysis.js";
import { PhotoIssue } from "./scoring.js";
import { compareWithPhi, describeDifference, goldenSample, guideNames, ratioFromGuides } from "./golden-ratio.js";

const element = (id) => document.getElementById(id);
const upload = element("phi-file");
const sample = element("phi-sample");
const status = element("phi-status");
const frame = element("phi-frame");
const original = element("phi-original");
const controls = element("phi-adjust");
const readout = element("phi-readout");
const guideChoice = element("phi-guide-choice");
const guideText = element("phi-next-guide");
const sampleGuideText = guideText.textContent;
const guideLines = [...frame.querySelectorAll("[data-phi-line]")];
const sliders = [...controls.querySelectorAll("input[type=range]")];
const markers = Object.keys(guideNames);
let generation = 0;
let state;

function track(event, attributes = {}) {
  window.dataLayer ??= [];
  window.dataLayer.push({ event, tool_id: "golden_ratio_face", ...attributes });
}

function notice(message, error = false) {
  status.textContent = message;
  status.classList.toggle("error", error);
}

function drawGuides(guides, marked) {
  for (const line of guideLines) {
    const key = line.dataset.phiLine;
    line.hidden = !marked.has(key);
    line.style.setProperty("--position", guides[key] + "%");
    line.classList.toggle("current", state?.active === key);
  }
}

function update() {
  const { guides, marked, width, height, sampleMode } = state;
  drawGuides(guides, marked);
  sliders.forEach((input) => { input.value = guides[input.name]; });
  guideChoice.value = state.active;
  frame.dataset.axis = state.active === "hairline" || state.active === "chin" ? "vertical" : "horizontal";
  readout.hidden = true;
  if (marked.size < markers.length) {
    guideText.textContent = `Place the ${guideNames[state.active].toLowerCase()} guide`;
    notice(`${guideText.textContent}. ${marked.size} of 4 placed.`);
    return;
  }
  const result = ratioFromGuides(guides, width, height);
  if (!result) {
    notice("Place the hairline above the chin and the left cheek to the left of the right cheek.", true);
    return;
  }
  guideText.textContent = "Face length ÷ cheek width";
  readout.hidden = false;
  element("phi-ratio").textContent = result.ratio.toFixed(3) + " : 1";
  element("phi-difference").textContent = describeDifference(result.difference);
  element("phi-spans").textContent =
    `${((guides.chin - guides.hairline) * height / 100).toFixed(1)} ÷ ${((guides.right - guides.left) * width / 100).toFixed(1)} image pixels`;
  notice(sampleMode ? "Sample guides are editable. Choose a guide, then move it." : "Ratio ready. You can still adjust any guide.");
  if (!state.reported) {
    state.reported = true;
    track(sampleMode ? "sample_complete" : "test_complete", { duration_ms: Math.round(performance.now() - state.start) });
  }
}

function begin(media, width, height, sampleMode, start) {
  state = {
    width, height, sampleMode, start,
    guides: sampleMode ? { ...goldenSample.guides } : { hairline: 20, chin: 80, left: 25, right: 75 },
    marked: new Set(sampleMode ? markers : []),
    active: markers[0],
  };
  frame.querySelector(".phi-media").replaceWith(media);
  media.className = "phi-media";
  if (!sampleMode) {
    media.setAttribute("role", "img");
    media.setAttribute("aria-label", "Your photo, with editable face measurement guides");
  }
  controls.hidden = false;
  frame.classList.add("phi-active");
  frame.style.width = `min(100%, ${480 * width / height}px)`;
  element("phi-example-label").textContent = sampleMode ? "Sample portrait" : "Your photo";
  update();
  controls.querySelector("select").focus({ preventScroll: true });
  if (window.matchMedia("(max-width: 740px)").matches) frame.scrollIntoView({ block: "nearest" });
}

function reset() {
  state = undefined;
  controls.hidden = true;
  readout.hidden = true;
  frame.classList.remove("phi-active");
  frame.style.removeProperty("width");
  frame.querySelector(".phi-media").replaceWith(original);
  drawGuides(goldenSample.guides, new Set(markers));
  element("phi-example-label").textContent = "Sample portrait";
  guideText.textContent = sampleGuideText;
}

function setGuide(name, value, advance = false) {
  if (!state) return;
  state.guides[name] = Math.min(100, Math.max(0, value));
  state.marked.add(name);
  state.active = (advance ? markers.find((key) => !state.marked.has(key)) : null) ?? name;
  update();
}

frame.addEventListener("click", (event) => {
  if (!state) return;
  const rect = frame.getBoundingClientRect();
  const vertical = frame.dataset.axis === "vertical";
  const percent = vertical ? (event.clientY - rect.top) / rect.height : (event.clientX - rect.left) / rect.width;
  setGuide(state.active, Math.round(percent * 1000) / 10, true);
});
for (const slider of sliders) slider.addEventListener("input", () => setGuide(slider.name, slider.valueAsNumber));
for (const button of controls.querySelectorAll("[data-phi-place]")) {
  button.addEventListener("click", () => setGuide(button.dataset.phiPlace, state.guides[button.dataset.phiPlace], true));
}
guideChoice.addEventListener("change", () => {
  state.active = guideChoice.value;
  update();
});

async function open(file) {
  const active = ++generation;
  const start = performance.now();
  track("test_start");
  reset();
  notice("Opening photo…");
  try {
    const canvas = await readPhoto(file, { preserveImage: true });
    if (active !== generation) return;
    if (Math.min(canvas.width, canvas.height) < 160) throw new PhotoIssue("small_image", "Choose a larger portrait, at least 160 pixels on each side.");
    begin(canvas, canvas.width, canvas.height, false, start);
  } catch (error) {
    if (active !== generation) return;
    notice(error instanceof PhotoIssue ? error.message : "The photo could not be opened. Try another file.", true);
    track("test_error", { reason: error instanceof PhotoIssue ? error.code : "engine" });
  }
}

upload.addEventListener("change", () => {
  const file = upload.files[0];
  upload.value = "";
  if (file) open(file);
});
element("phi-drop").addEventListener("dragover", (event) => event.preventDefault());
element("phi-drop").addEventListener("drop", (event) => {
  event.preventDefault();
  const files = event.dataTransfer.files;
  if (files.length === 1) open(files[0]);
  else if (files.length > 1) notice("Choose one photo at a time.", true);
});
sample.addEventListener("click", () => {
  generation++;
  const start = performance.now();
  track("sample_start");
  begin(original, goldenSample.size, goldenSample.size, true, start);
});
element("phi-clear").addEventListener("click", () => {
  generation++;
  reset();
  notice("Photo cleared.");
  upload.focus();
});
element("phi-numbers").addEventListener("submit", (event) => {
  event.preventDefault();
  const value = compareWithPhi(element("phi-height").valueAsNumber, element("phi-width").valueAsNumber);
  element("phi-number-result").textContent = value
    ? `${value.ratio.toFixed(3)} : 1 · ${describeDifference(value.difference)}`
    : "Enter two positive lengths in the same unit.";
});
