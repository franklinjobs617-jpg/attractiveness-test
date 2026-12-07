import { readPhoto, analyze } from "./analysis.js";
import { PhotoIssue } from "./scoring.js";
import { portrait } from "./portrait.js";
import { setupCamera } from "./camera.js";
import { lookupPsl, matchOutline, measureOutline, outlineDemos, pslEstimate, shapeNames } from "./face-outline.js";

const id = (value) => document.getElementById(value);
const studio = id("outline-studio");
const tool = studio.dataset.outlineTool;
const file = id("outline-file");
const output = id("outline-output");
const preview = id("outline-preview");
const original = preview.firstElementChild;
const previewFrame = id("outline-measurement-preview");
const shapePreview = id("shape-preview");
const compareLink = id("outline-compare");
const caption = id("outline-caption");
const title = id("outline-result");
const status = id("outline-status");
const readings = id("outline-readings");
const controls = id("outline-controls");
const guide = id("outline-guide");
const otherGuide = id("outline-other-guide");
const evidence = id("outline-evidence");
const sampleButtons = [...studio.querySelectorAll("[data-outline-sample]")];
let generation = 0;
let work = Promise.resolve();

function track(event, detail = {}) {
  window.dataLayer ??= [];
  window.dataLayer.push({ event, tool_id: tool, ...detail });
}

function addReading(label, value) {
  const row = document.createElement("div");
  const name = document.createElement("dt");
  const reading = document.createElement("dd");
  name.textContent = label;
  reading.textContent = value;
  row.append(name, reading);
  readings.append(row);
}

function showOutline(image, analysis, points, source) {
  const overlay = portrait(image, analysis, points.lines);
  overlay.setAttribute("role", "img");
  overlay.setAttribute("aria-label", source + " with the measured jaw outline, cheek and jaw widths, and brow-to-chin length");
  preview.replaceChildren(overlay);
  previewFrame.hidden = false;
  if (shapePreview) shapePreview.hidden = true;
  caption.textContent = source + " · Measured points and spans";
}

function outlineChoice(question, choices) {
  const field = document.createElement("label");
  field.className = "outline-refine";
  field.textContent = question;
  const select = document.createElement("select");
  for (const [value, label] of choices)
    select.add(new Option(label, value));
  field.append(select);
  return { field, select };
}

function labelMatch({ primary, alternative }) {
  return shapeNames[primary] + (alternative ? " or " + shapeNames[alternative] : "");
}

function shapeResult(first, second, demo) {
  const forehead = outlineChoice("How wide is your forehead compared with your cheekbones?", [
    ["", "Skip this step"],
    ["wide", "My forehead looks wider"],
    ["similar", "They look about the same"],
    ["narrow", "My forehead looks narrower"],
  ]);
  const jaw = outlineChoice("What outline can you see at your jaw?", [
    ["", "Skip this step"],
    ["angled", "Defined corners"],
    ["rounded", "A smooth, rounded curve"],
    ["tapered", "A taper toward the chin"],
  ]);
  const correction = document.createElement("details");
  const reveal = document.createElement("summary");
  const hint = document.createElement("p");
  reveal.textContent = "Refine the match using your outline";
  hint.textContent = "Check the portrait and choose only the features you can see clearly.";
  jaw.select.value = demo?.jaw ?? "";
  correction.open = Boolean(demo?.jaw);
  correction.append(reveal, hint, forehead.field, jaw.field);
  controls.replaceChildren(correction);
  const meaning = id("outline-meaning");
  const automatic = matchOutline(first.values, second.values);

  function update() {
    const refined = Boolean(forehead.select.value || jaw.select.value);
    const preset = demo?.jaw && !forehead.select.value && jaw.select.value === demo.jaw;
    const match = refined ? matchOutline(first.values, second.values, forehead.select.value, jaw.select.value) : automatic;
    title.textContent = (refined ? "Refined match: " : "Photo match: ") + labelMatch(match);
    evidence.hidden = !refined;
    evidence.textContent = "Photo-only match: " + labelMatch(automatic) +
      (preset ? " · Guide cue: " + demo.cue : "");
    meaning.textContent = match.alternative
      ? "Both shapes are plausible. Compare the two haircut sections and use the shape you see in the mirror."
      : "Use this outline as a starting point when choosing a haircut.";
    const guidePath = "/guides/hairstyles-for-your-face-shape/#";
    guide.href = guidePath + match.primary;
    guide.textContent = shapeNames[match.primary] + " haircut ideas";
    otherGuide.hidden = !match.alternative;
    if (match.alternative) {
      otherGuide.href = guidePath + match.alternative;
      otherGuide.textContent = "Compare " + shapeNames[match.alternative].toLowerCase() + " styles";
    }
    compareLink.hidden = false;
    compareLink.dataset.primary = match.primary;
    compareLink.dataset.alternative = match.alternative ?? "";
  }

  correction.addEventListener("change", () => {
    update();
    id("outline-status").textContent = title.textContent + ". " + meaning.textContent;
  });
  guide.hidden = false;
  update();
  ["Brow–chin length", "Upper outline", "Jaw span", "Chin span"].forEach((name, i) =>
    addReading(name + " / cheek span", first.values[i].toFixed(2) + "×"),
  );
}

function photoPsl(analysis, first, second) {
  const [symmetry, spacing] = analysis.metrics;
  const a = pslEstimate(symmetry.value, spacing.value, first.values);
  const b = pslEstimate(symmetry.alternateValue, spacing.alternateValue, second.values);
  const low = Math.min(a.score, b.score).toFixed(1);
  const high = Math.max(a.score, b.score).toFixed(1);
  const bandA = lookupPsl(a.score);
  const bandB = lookupPsl(b.score);
  title.textContent = "PSL estimate: " + (low === high ? low : low + "–" + high) + " / 8";
  id("outline-meaning").textContent = (bandA === bandB
    ? bandA.title + ". "
    : "The two crops land in different bands. ") +
    "Scores reflect fit to this site’s four geometry references.";
  a.components.forEach((item, i) => {
    const value = i === 0 ? (item.value * 100).toFixed(1) + "%" : item.value.toFixed(2) + "×";
    addReading(item.label + " · " + Math.round(item.weight * 100) + "% weight", value);
  });
  guide.href = "#psl-formula";
  guide.textContent = "See how the PSL estimate is calculated";
  guide.hidden = false;
}

function reset() {
  output.hidden = true;
  preview.replaceChildren(original);
  if (shapePreview) {
    shapePreview.hidden = false;
    previewFrame.hidden = true;
    compareLink.hidden = true;
  }
  caption.textContent = "Demo portrait · Try Sofia to see the measurements";
  readings.replaceChildren();
  controls.replaceChildren();
  guide.hidden = true;
  otherGuide.hidden = true;
  evidence.hidden = true;
  evidence.textContent = "";
  for (const button of sampleButtons) button.setAttribute("aria-pressed", "false");
  for (const idValue of ["outline-result", "outline-meaning", "outline-quality", "outline-source"])
    id(idValue).textContent = "";
}

function run(load, sampleButton) {
  const current = ++generation;
  const start = performance.now();
  reset();
  const sample = sampleButton && outlineDemos[sampleButton.dataset.outlineSample];
  sampleButton?.setAttribute("aria-pressed", "true");
  studio.setAttribute("aria-busy", "true");
  status.textContent = "Checking the photo and measuring on this device…";
  track(sample ? "sample_start" : "test_start");
  work = work.catch(() => {}).then(async () => {
    try {
      if (current !== generation) return;
      const image = await readPhoto(await load());
      if (current !== generation) return;
      const assessment = await analyze(image);
      if (current !== generation) return;
      const quality = assessment.quality;
      if (quality.caution)
        throw new PhotoIssue("retake", quality.label + ". " + quality.text);
      const first = measureOutline(assessment.landmarks, image.width, image.height);
      const second = measureOutline(assessment.alternateLandmarks, image.width, image.height);
      const source = sample ? "Demo · " + sample.name : "Your photo";
      id("outline-source").textContent = source;
      id("outline-quality").textContent = quality.label;
      showOutline(image, assessment, first, source);
      if (tool === "face_shape_detector") shapeResult(first, second, sample);
      else photoPsl(assessment, first, second);
      output.hidden = false;
      status.textContent = title.textContent + ".";
      title.focus({ preventScroll: true });
      title.scrollIntoView({ block: "nearest" });
      track(sample ? "sample_complete" : "test_complete", { duration_ms: Math.round(performance.now() - start) });
    } catch (error) {
      if (current !== generation) return;
      status.textContent = error instanceof PhotoIssue
        ? error.message
        : "The tool couldn’t finish reading the photo. Check your connection and try again.";
      status.focus();
      track(sample ? "sample_error" : "test_error", { reason: error instanceof PhotoIssue ? error.code : "engine" });
    } finally {
      if (current === generation) studio.removeAttribute("aria-busy");
    }
  });
}

file.addEventListener("change", () => {
  const chosen = file.files[0];
  file.value = "";
  if (chosen) run(() => chosen);
});
for (const button of sampleButtons)
  button.addEventListener("click", () => run(async () => {
    const response = await fetch("/assets/" + button.dataset.outlineSample + ".webp");
    if (!response.ok) throw new Error("Sample unavailable");
    return response.blob();
  }, button));
if (tool === "face_shape_detector") {
  const demo = new URLSearchParams(window.location.search).get("demo");
  sampleButtons.find((button) => button.dataset.outlineSample === demo)?.click();
}
const drop = id("outline-drop");
for (const eventName of ["dragover", "drop"])
  drop.addEventListener(eventName, (event) => event.preventDefault());
drop.addEventListener("drop", (event) => {
  const files = event.dataTransfer.files;
  if (files.length === 1) run(() => files[0]);
  else if (files.length > 1) {
    status.textContent = "Choose one photo at a time.";
    status.focus();
  }
});
id("outline-again").addEventListener("click", () => file.click());
id("outline-clear").addEventListener("click", () => {
  generation++;
  reset();
  studio.removeAttribute("aria-busy");
  status.textContent = "Photo cleared.";
  file.focus();
});
setupCamera((photo) => run(() => photo), null, () => file.click());

const form = id("psl-lookup");
if (form) {
  const field = id("psl-number");
  const result = id("psl-lookup-result");
  field.addEventListener("input", () => { result.textContent = ""; });
  field.addEventListener("invalid", () => { result.textContent = "Enter a score from 1 to 8, with up to one decimal place."; });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const band = lookupPsl(field.valueAsNumber);
    if (!band) {
      result.textContent = "Enter a score from 1 to 8.";
      field.focus();
      return;
    }
    result.textContent = field.valueAsNumber.toFixed(1) + " · " + band.title + ". " + band.text;
    track("psl_lookup_complete");
  });
}
