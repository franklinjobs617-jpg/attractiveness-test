import { readPhoto, analyze } from "./analysis.js";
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
const visibility = element("phi-visibility");
const undo = element("phi-undo");
const clear = element("phi-clear");
const hairlineSet = controls.querySelector('[data-phi-place="hairline"]');
const manualForm = element("phi-numbers");
const manualHeight = element("phi-height");
const manualWidth = element("phi-width");
const manualResult = element("phi-number-result");
let generation = 0;
let state;

function track(event, attributes = {}) {
  if (window.fscAnalyticsAllowed !== true) return;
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
    line.hidden = !marked.has(key) && !(state?.confirmed && state.active === key && (key !== "hairline" || state.hairlineMoved));
    line.classList.toggle("suggested", !marked.has(key));
    line.style.setProperty("--position", guides[key] + "%");
    line.classList.toggle("current", state?.active === key);
  }
}

function update() {
  const { guides, marked, width, height, sampleMode } = state;
  drawGuides(guides, marked);
  controls.hidden = !state.confirmed;
  visibility.hidden = state.confirmed || sampleMode;
  frame.classList.toggle("phi-active", state.confirmed);
  sliders.forEach((input) => { input.value = guides[input.name]; });
  hairlineSet.disabled = !state.hairlineMoved;
  undo.disabled = state.history.length === 0;
  guideChoice.value = state.active;
  frame.dataset.axis = state.active === "hairline" || state.active === "chin" ? "vertical" : "horizontal";
  readout.hidden = true;
  if (!state.confirmed) {
    guideText.textContent = "Check the edges before placing guides";
    return;
  }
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
  const faceHeight = ((guides.chin - guides.hairline) * height / 100).toFixed(1);
  const faceWidth = ((guides.right - guides.left) * width / 100).toFixed(1);
  element("phi-spans").textContent = `Hairline to chin ${faceHeight} px · Cheek to cheek ${faceWidth} px`;
  notice(sampleMode ? "Sample guides are editable. Choose a guide, then move it." : "Ratio ready. You can still adjust any guide.");
  if (!state.reported) {
    state.reported = true;
    track(sampleMode ? "sample_complete" : "test_complete", { duration_ms: Math.round(performance.now() - state.start) });
  }
}

function begin(media, width, height, sampleMode, start, suggestions = goldenSample.guides) {
  state = {
    width, height, sampleMode, start,
    guides: { ...suggestions },
    confirmed: sampleMode, hairlineMoved: sampleMode, history: [],
    marked: new Set(sampleMode ? markers : []),
    active: markers[0],
  };
  frame.querySelector(".phi-media").replaceWith(media);
  media.className = "phi-media";
  if (!sampleMode) {
    media.setAttribute("role", "img");
    media.setAttribute("aria-label", "Your photo, with editable face measurement guides");
  }
  clear.hidden = false;
  frame.style.width = `min(100%, ${480 * width / height}px)`;
  element("phi-example-label").textContent = sampleMode ? "Sample portrait" : "Your photo";
  update();
  if (sampleMode) guideChoice.focus({ preventScroll: true });
  else element("phi-confirm").focus({ preventScroll: true });
  if (window.matchMedia("(max-width: 740px)").matches) frame.scrollIntoView({ block: "nearest" });
}

function reset() {
  state = undefined;
  controls.hidden = true;
  visibility.hidden = true;
  clear.hidden = true;
  readout.hidden = true;
  frame.classList.remove("phi-active");
  frame.style.removeProperty("width");
  frame.querySelector(".phi-media").replaceWith(original);
  drawGuides(goldenSample.guides, new Set(markers));
  element("phi-example-label").textContent = "Sample portrait";
  guideText.textContent = sampleGuideText;
}

function setGuide(name, value, advance = false) {
  if (!state?.confirmed) return;
  state.history.push({ name, value: state.guides[name], placed: state.marked.has(name) });
  state.guides[name] = Math.min(100, Math.max(0, value));
  state.marked.add(name);
  state.active = (advance ? markers.find((key) => !state.marked.has(key)) : null) ?? name;
  update();
}

frame.addEventListener("click", (event) => {
  if (!state?.confirmed) return;
  const rect = frame.getBoundingClientRect();
  const vertical = frame.dataset.axis === "vertical";
  const percent = vertical ? (event.clientY - rect.top) / rect.height : (event.clientX - rect.left) / rect.width;
  if (state.active === "hairline") state.hairlineMoved = true;
  setGuide(state.active, Math.round(percent * 1000) / 10, true);
});
for (const slider of sliders) slider.addEventListener("change", () => {
  if (!state?.confirmed) return;
  if (slider.name === "hairline") state.hairlineMoved = true;
  state.active = slider.name;
  setGuide(slider.name, slider.valueAsNumber);
});
undo.addEventListener("click", () => {
  const item = state?.history.pop();
  if (!item) return;
  state.guides[item.name] = item.value;
  if (!item.placed) state.marked.delete(item.name);
  state.active = item.name;
  update();
});
element("phi-confirm").addEventListener("click", () => {
  state.confirmed = true;
  update();
  guideChoice.focus({ preventScroll: true });
});
element("phi-obscured").addEventListener("click", () => {
  generation++;
  reset();
  notice("Retake with your hairline, chin and cheeks visible, or enter measurements instead.", true);
  manualResult.textContent = "";
  manualHeight.focus({ preventScroll: true });
  element("phi-manual").scrollIntoView({ block: "nearest" });
});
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
    notice("Checking for one clear face on your device…");
    await new Promise(requestAnimationFrame);
    const check = document.createElement("canvas");
    const scale = Math.min(1, 960 / Math.max(canvas.width, canvas.height));
    check.width = Math.round(canvas.width * scale);
    check.height = Math.round(canvas.height * scale);
    const context = check.getContext("2d");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, check.width, check.height);
    context.drawImage(canvas, 0, 0, check.width, check.height);
    const { quality, landmarks } = await analyze(check);
    if (active !== generation) return;
    if (quality.caution) throw new PhotoIssue("phi_photo_quality", quality.label + ". " + quality.text);
    const pct = (x) => Math.min(100, Math.max(0, Math.round(x * 1000) / 10));
    const left = landmarks.slice(0, 4);
    const right = landmarks.slice(13, 17);
    begin(canvas, canvas.width, canvas.height, false, start, {
      hairline: pct(Math.min(landmarks[19].y, landmarks[24].y) - .09),
      chin: pct(landmarks[8].y),
      left: pct(Math.min(...left.map((p) => p.x))),
      right: pct(Math.max(...right.map((p) => p.x))),
    });
    notice("One face found. Confirm that you can see the measurement edges.");
  } catch (error) {
    if (active !== generation) return;
    notice(error instanceof PhotoIssue ? error.message : "The photo check could not finish. Try again, or enter the lengths directly.", true);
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
function showManualRatio(height, width, label) {
  const value = compareWithPhi(height, width);
  manualResult.textContent = value
    ? `${label} · ${value.ratio.toFixed(3)} : 1 · ${describeDifference(value.difference)}`
    : "Enter two positive lengths in the same unit.";
}

manualForm.addEventListener("input", () => { manualResult.textContent = ""; });
manualForm.addEventListener("submit", (event) => {
  event.preventDefault();
  showManualRatio(manualHeight.valueAsNumber, manualWidth.valueAsNumber, "Your entered measurements");
});
element("phi-number-example").addEventListener("click", () => {
  showManualRatio(161.8, 100, "Example measurements");
});
