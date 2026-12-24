import { displayDecimal, italiano, swedish, tr } from "./locale.js";
import { readPhoto, analyze } from "./analysis.js";
import { PhotoIssue } from "./scoring.js";
import { portrait } from "./portrait.js";
import { setupCamera } from "./camera.js";
import { formatPslReading, lookupPsl, matchOutline, measureOutline, outlineDemos, parsePslInput, pslEstimate, shapeNames } from "./face-outline.js";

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
const haircutPreview = id("outline-haircuts");
const haircutOptions = id("outline-haircut-options");
const evidence = id("outline-evidence");
const sampleButtons = [...studio.querySelectorAll("[data-outline-sample]")];
let generation = 0;
let work = Promise.resolve();

function track(event, detail = {}) {
  if (window.fscAnalyticsAllowed !== true) return;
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
  overlay.setAttribute("aria-label", tr("{photo} with the measured jaw outline, cheek and jaw widths, and brow-to-chin length", { photo: source }));
  preview.replaceChildren(overlay);
  previewFrame.hidden = false;
  if (shapePreview) shapePreview.hidden = true;
  caption.textContent = source + tr(" · Measured points and spans");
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
  return tr(shapeNames[primary]) + (alternative ? tr(" or ") + tr(shapeNames[alternative]) : "");
}

function setShapeLink(link, shape, englishPath, alternate = false) {
  if (italiano) {
    link.href = "/it/tagli-capelli-forma-del-viso/#" + shape;
    link.textContent = (alternate ? "Confronta il profilo " : "Tagli per il profilo ") + tr(shapeNames[shape]).toLowerCase();
    return;
  }
  link.href = englishPath + shape;
  if (swedish) {
    link.href = "/sv/frisyr-efter-ansiktsform/#" + shape;
    link.hreflang = "sv";
    link.textContent = (alternate ? "Jämför frisyrer" : "Frisyrtips") + " · " + tr(shapeNames[shape]);
    return;
  }
  link.textContent = alternate ? "Compare " + shapeNames[shape].toLowerCase() + " styles" : shapeNames[shape] + " haircut ideas";
}

function shapeResult(first, second, demo) {
  const forehead = outlineChoice(tr("How wide is your forehead compared with your cheekbones?"), [
    ["", tr("Skip this step")],
    ["wide", tr("My forehead looks wider")],
    ["similar", tr("They look about the same")],
    ["narrow", tr("My forehead looks narrower")],
  ]);
  const jaw = outlineChoice(tr("What outline can you see at your jaw?"), [
    ["", tr("Skip this step")],
    ["angled", tr("Defined corners")],
    ["rounded", tr("A smooth, rounded curve")],
    ["tapered", tr("A taper toward the chin")],
  ]);
  const correction = document.createElement("details");
  const reveal = document.createElement("summary");
  const hint = document.createElement("p");
  reveal.textContent = tr("Refine the match using your outline");
  hint.textContent = tr("Check the portrait and choose only the features you can see clearly.");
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
    title.textContent = (refined ? tr("Refined match: ") : tr("Photo match: ")) + labelMatch(match);
    evidence.hidden = !refined;
    evidence.textContent = tr("Photo-only match: ") + labelMatch(automatic) +
      (preset ? tr(" · Guide cue: ") + tr(demo.cue) : "");
    meaning.textContent = match.alternative
      ? tr("Both shapes are plausible. Compare the two haircut sections and use the shape you see in the mirror.")
      : tr("Use this outline as a starting point when choosing a haircut.");
    const guidePath = "/guides/hairstyles-for-your-face-shape/#";
    haircutOptions.replaceChildren(id("outline-haircuts-" + match.primary).content.cloneNode(true));
    haircutPreview.hidden = false;
    setShapeLink(guide, match.primary, guidePath);
    otherGuide.hidden = !match.alternative;
    if (match.alternative) {
      setShapeLink(otherGuide, match.alternative, guidePath, true);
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
  [tr("Brow–chin length"), tr("Upper outline"), tr("Jaw span"), tr("Chin span")].forEach((name, i) =>
    addReading(tr(name) + tr(" / cheek span"), displayDecimal(first.values[i], 2) + "×"),
  );
}

const readingLabel = (value, rule) => formatPslReading(value, rule).replace(".", italiano ? "," : ".");

function photoPsl(analysis, first, second) {
  const [symmetry, spacing] = analysis.metrics;
  const a = pslEstimate(symmetry.value, spacing.value, first.values);
  const b = pslEstimate(symmetry.alternateValue, spacing.alternateValue, second.values);
  const low = displayDecimal(Math.min(a.score, b.score), 1);
  const high = displayDecimal(Math.max(a.score, b.score), 1);
  const bandA = lookupPsl(a.score);
  const bandB = lookupPsl(b.score);
  title.textContent = tr("PSL estimate: ") + (low === high ? low : low + "–" + high) + " / 8";
  id("outline-meaning").textContent = bandA === bandB
    ? tr("Use this photo as a baseline. Both crops fall in the {band} band.", { band: tr(bandA.title).toLowerCase() })
    : tr("Check the overlay before reading the band. The two crops fall in different bands on this chart.");
  evidence.textContent = tr("Crop A ") + displayDecimal(a.score, 1) + tr(" · Crop B ") + displayDecimal(b.score, 1) +
    tr(" · Two crops of the same photo");
  evidence.hidden = false;

  const details = document.createElement("dl");
  details.className = "psl-measurements";
  const pointValue = (reading) => 7 * reading.weight * reading.fit;
  let largestChange = 0;
  let changedReading = "";
  for (const [i, firstRead] of a.components.entries()) {
    const secondRead = b.components[i];
    const pointsA = pointValue(firstRead);
    const pointsB = pointValue(secondRead);
    const row = document.createElement("div");
    const term = document.createElement("dt");
    const values = document.createElement("dd");
    const contribution = document.createElement("dd");
    term.textContent = tr(firstRead.label) + " · " + Math.round(firstRead.weight * 100) + tr("% weight");
    values.textContent = "A " + readingLabel(firstRead.value, firstRead) +
      " · B " + readingLabel(secondRead.value, firstRead);
    contribution.textContent = tr("Reference ") + readingLabel(firstRead.target, firstRead) +
      tr(" · Adds ") + displayDecimal(pointsA, 2) + " / " + displayDecimal(pointsB, 2) + tr(" pts (A / B)");
    row.append(term, values, contribution);
    details.append(row);
    const change = Math.abs(pointsA - pointsB);
    if (change > largestChange) {
      largestChange = change;
      changedReading = firstRead.label;
    }
  }
  const insight = document.createElement("p");
  insight.className = "psl-reading-insight";
  insight.textContent = largestChange >= 0.05
    ? tr("The largest change in points across these crops came from {measurement}. Check that part of the overlay before comparing with a retake.", { measurement: tr(changedReading).toLowerCase() })
    : tr("The points from each measurement stayed close across both crops.");
  controls.replaceChildren(insight, details);
  guide.href = "#psl-formula";
  guide.textContent = tr("See how the PSL estimate is calculated");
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
  caption.textContent = tr("Demo portrait · Try Sofia to see the measurements");
  readings.replaceChildren();
  controls.replaceChildren();
  guide.hidden = true;
  otherGuide.hidden = true;
  if (haircutPreview) {
    haircutOptions.replaceChildren();
    haircutPreview.hidden = true;
  }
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
  status.textContent = tr("Checking the photo and measuring on this device…");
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
        throw new PhotoIssue("retake", tr(quality.label) + ". " + tr(quality.text));
      const first = measureOutline(assessment.landmarks, image.width, image.height);
      const second = measureOutline(assessment.alternateLandmarks, image.width, image.height);
      const source = sample ? tr("Demo · ") + sample.name : tr("Your photo");
      id("outline-source").textContent = source;
      id("outline-quality").textContent = tr(quality.label);
      showOutline(image, assessment, first, source);
      if (tool === "face_shape_detector") shapeResult(first, second, sample);
      else photoPsl(assessment, first, second);
      output.hidden = false;
      status.textContent = title.textContent + ".";
      title.focus({ preventScroll: true });
      title.scrollIntoView({ block: tool === "psl_scale" ? "start" : "nearest" });
      track(sample ? "sample_complete" : "test_complete", { duration_ms: Math.round(performance.now() - start) });
    } catch (error) {
      if (current !== generation) return;
      status.textContent = error instanceof PhotoIssue
        ? tr(error.message)
        : tr("The tool couldn’t finish reading the photo. Check your connection and try again.");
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
  const manual = document.createElement("button");
  manual.className = "button primary";
  manual.type = "button";
  manual.id = "manual-open";
  manual.style.cssText = "margin-top:16px;white-space:normal;height:auto;min-height:44px;max-width:100%";
  manual.textContent = italiano ? "Confronta le tue misure senza foto" : swedish ? "Jämför dina mått utan foto" : "Compare my measurements without a photo";
  manual.onclick = async () => {
    manual.disabled = true;
    try {
      const {openManual} = await import("./manual-shape.js");
      openManual(manual, key => tr(shapeNames[key]), setShapeLink);
    } catch {
      manual.disabled = false;
      manual.textContent = italiano ? "Riprova o usa la guida qui sotto" : swedish ? "Försök igen eller följ guiden nedan" : "Retry or use the guide below";
    }
  };
  document.querySelector("#measure-face-shape .outline-section-lead")?.after(manual);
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
    status.textContent = tr("Choose one photo at a time.");
    status.focus();
  }
});
id("outline-again").addEventListener("click", () => file.click());
id("outline-clear").addEventListener("click", () => {
  generation++;
  reset();
  studio.removeAttribute("aria-busy");
  status.textContent = tr("Photo cleared.");
  file.focus();
});
setupCamera((photo) => run(() => photo), null, () => file.click());

// Separate from the GTM tool events. Never include the entered score, band or photo.
for (const [selector, eventName] of [
  [".shape-manual-entry", "shape_manual_open"],
  ['.psl-lookup-hint a[href="#psl-score-conversion"]', "psl_scale_help_open"],
]) {
  studio.querySelector(selector)?.addEventListener("click", () => {
    if (window.fscAnalyticsAllowed !== true || typeof window.gtag !== "function" ||
        document.querySelector('meta[name="robots"][content*="noindex"]')) return;
    try {
      window.gtag("event", eventName, { send_to: "G-98LJG0BNMW", tool_id: tool });
    } catch { /* Navigation works without analytics. */ }
  });
}

const form = id("psl-lookup");
if (form) {
  const field = id("psl-number");
  const result = id("psl-lookup-result");
  const examples = id("psl-examples");
  const presets = [...examples.querySelectorAll("[data-example]")];
  const chart = id("psl-lookup-chart");
  let selectedExample = null;
  let selectedRow = null;
  function selectExample(button) {
    selectedExample = button;
    for (const item of presets) item.setAttribute("aria-pressed", String(item === button));
  }
  const links = [...document.querySelectorAll("[data-psl-band]")];
  const highlightBand = (min) => {
    selectedRow?.removeAttribute("aria-current");
    selectedRow = min ? id("psl-band-" + min) : null;
    selectedRow?.setAttribute("aria-current", "true");
    for (const link of links) {
      if (link.dataset.pslBand === String(min)) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    }
  };
  function invalidScore() {
    field.setAttribute("aria-invalid", "true");
    highlightBand();
    result.textContent = tr("Enter a score from 1 to 8, with up to one decimal place.");
  }
  field.addEventListener("input", () => {
    selectExample(null);
    field.removeAttribute("aria-invalid");
    result.textContent = "";
    highlightBand();
  });
  field.addEventListener("invalid", invalidScore);
  examples.hidden = false;

  function showBand(eventName) {
    const score = parsePslInput(field.value, italiano);
    const band = lookupPsl(score);
    if (!band) {
      invalidScore();
      field.focus();
      return;
    }
    field.removeAttribute("aria-invalid");
    result.textContent = displayDecimal(score, 1) + " · " + tr(band.title) + " (" + (italiano ? band.label.replaceAll(".", ",") : band.label) + "). " + tr(band.text);
    highlightBand(band.min);
    track(eventName);
  }

  for (const button of presets) {
    button.addEventListener("click", () => {
      field.value = displayDecimal(Number(button.dataset.example), 1);
      selectExample(button);
      showBand("psl_lookup_sample_complete");
    });
  }
  chart.addEventListener("click", (event) => {
    if (!selectedRow || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    // Keep the selected band out of the URL and any analytics page location.
    event.preventDefault();
    selectedRow.tabIndex = -1;
    selectedRow.focus({preventScroll:true});
    selectedRow.scrollIntoView({block:"center"});
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    showBand(selectedExample ? "psl_lookup_sample_complete" : "psl_lookup_complete");
  });
}
