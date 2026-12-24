import { diagnose, beforeDeadline } from "./failure.js";
import { setupFlow, stage } from "./invite-flow.js";
import {setupPlay} from "./portrait-play.js";
import { updateInsights } from "./insights-mode.js";
import { reportEvent } from "./report-events.js";
import { setupChallenge, sharePanel, clearShare } from "./share.js";
import { displayDecimal, italiano, swedish, tr } from "./locale.js";
import { setupCamera } from "./camera.js";
import { portrait } from "./portrait.js";
import { readPhoto, inspectPhoto, prepareAnalysis, analysisReady } from "./analysis.js";
import { PhotoIssue, describeValue } from "./scoring.js";
import { setupPhotoInsights } from "./photo-insights.js";
import { setupProfileCompare } from "./profile.js";
import { compareReadings, explainReport } from "./report-reading.js";
import { setupReportControls } from "./report-controls.js";

const select = (id) => document.getElementById(id);
const drop = select("upload"),
  input = select("photo"),
  report = select("report");
const feedback = select("feedback"),
  compareFeedback = select("compare-feedback");
const marks = select("marks");
let generation = 0,
  results = [],
  observer,
  viewListener,
  drawResult;
let visionQueue = Promise.resolve();
const photoCheck = select("photo-check");
const checkActions = select("photo-check-actions");
const retakeFeedback = select("retake-feedback");
const viewScorecard = select("view-scorecard");
const sampleRejection = select("sample-rejection");
const recoverSample = select("recover-sample");
let photoFailed = false, lastFailure;
function rememberFailure(reason,route){
  photoFailed=true;
  lastFailure=diagnose(reason,route)?{reason,route}:null;
}
window.addEventListener("fsc-measure-off",()=>{lastFailure=null});
function restoreReport(){
  if(!results.length)return;
  report.hidden=false;
  viewScorecard.hidden=false;
}
function failureText(reason) {
  const copy={
    model_timeout:["The model took too long to load. Check your connection and try again. If it persists, reload this page.","Modellen tog för lång tid att ladda. Kontrollera anslutningen och försök igen. Ladda om sidan om problemet kvarstår.","Il modello impiega troppo tempo. Controlla la connessione e riprova. Se necessario, ricarica la pagina."],
    canvas_unavailable:["This device could not prepare the image. Close unused tabs and try a smaller copy.","Enheten kunde inte bearbeta bilden. Stäng oanvända flikar och prova en mindre bild.","Il dispositivo non riesce a elaborare la foto. Chiudi le schede inutilizzate e prova una copia più piccola."],
    decode_timeout:["The photo took too long to open. Try a smaller JPEG.","Det tog för lång tid att öppna bilden. Prova en mindre JPEG-bild.","La foto impiega troppo tempo ad aprirsi. Prova un JPEG più piccolo."],
    analysis:["The image could not be measured. Try a different photo or reload the page.","Bilden kunde inte mätas. Prova ett annat foto eller ladda om sidan.","Non è stato possibile misurare la foto. Prova un’altra foto o ricarica la pagina."],
    file_read:["Could not read that file. Choose a local copy or use the camera.","Kunde inte läsa filen. Välj en lokal kopia eller använd kameran.","File illeggibile. Scegli una copia locale o usa la fotocamera."]
  };
  return copy[reason]?.[swedish?1:italiano?2:0];
}
let pickerRoute = "initial";
let pendingPhoto;
const reportControls = setupReportControls();
const reportDetail = select("report-detail");
const photoInsights = setupPhotoInsights();
const clearProfile = setupProfileCompare(() => results, loadSample, photoInsights);

function prepareOnIntent() {
  if (!navigator.connection?.saveData) prepareAnalysis().catch(() => {});
}

function event(name, extra = {}) {
  if (["test_retry","photo_check_retake_offered","photo_check_score_requested","test_clear","sample_clear"].includes(name)) return reportEvent(name);
  if (window.fscAnalyticsAllowed !== true) return;
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({
    event: name,
    tool_id: "attractiveness_test",
    ...extra,
  });
}

function stopWatching() {
  observer?.disconnect();
  if (viewListener)
    document.removeEventListener("visibilitychange", viewListener);
  viewListener = null;
}

function countWhenVisible(heading, generationAtStart, kind, started, count) {
  let intersects = false;
  const check = () => {
    if (
      !intersects ||
      document.visibilityState !== "visible" ||
      generationAtStart !== generation
    )
      return;
    stopWatching();
    if (kind === "photo") {
      stage("complete");
      if(lastFailure)diagnose(lastFailure.reason,lastFailure.route,true);
      lastFailure=null;
    }
    for (let index = 0; index < count; index++) {
      event(kind === "sample" ? "sample_complete" : "test_complete", {
        duration_ms: Math.round(performance.now() - started),
      });
    }
  };
  viewListener = check;
  document.addEventListener("visibilitychange", check);
  observer = new IntersectionObserver((entries) => {
    intersects = entries[0].isIntersecting;
    check();
  });
  observer.observe(heading);
}

function showMessage(element, text, error = false) {
  element.textContent = text;
  element.classList.toggle("error", error);
}

const measureLabel = (id, value) => describeValue(id, value).replace(".", italiano || swedish ? "," : ".");

const rangeLabel = ({ low, high }) =>
  low === high ? displayDecimal(low, 1) : displayDecimal(low, 1) + "–" + displayDecimal(high, 1);

const metricTips = {
  symmetry: tr("For a repeat reading, face the camera straight on so both sides are equally visible."),
  spacing: tr("Keep the camera at eye level and at the same distance for comparisons."),
  proportion: tr("Keep your lips relaxed and leave your whole chin in the frame."),
};

function measurementDetails(metric, index, expanded) {
  const detail = document.createElement("div");
  detail.className = "measurement-details";
  detail.id = "metric-detail-" + index;
  detail.hidden = !expanded;
  const explanation = document.createElement("p");
  explanation.textContent = tr(metric.text);
  const readings = document.createElement("dl");
  for (const [label, value] of [
    [tr("First crop"), measureLabel(metric.id, metric.value)],
    [tr("Second crop"), measureLabel(metric.id, metric.alternateValue)],
    [tr("Formula reference"), measureLabel(metric.id, metric.target)],
    [tr("Score weight"), Math.round(metric.weight * 100) + "%"],
  ]) {
    const row = document.createElement("div");
    const term = document.createElement("dt");
    const reading = document.createElement("dd");
    term.textContent = label;
    reading.textContent = value;
    row.append(term, reading);
    readings.append(row);
  }
  const tip = document.createElement("p");
  tip.className = "measurement-tip";
  tip.textContent = metricTips[metric.id];
  detail.append(explanation, readings, tip);
  return detail;
}

function comparison(before, after) {
  const summary = select("compare-summary"),
    figures = select("compare-portraits"),
    rows = select("compare-metrics");
  figures.replaceChildren();
  rows.replaceChildren();
  select("comparison").hidden = !before;
  if (!before) return;
  const { rows: readings, reference } = compareReadings(before.data, after.data);
  const moved = readings.filter(({ state }) => state === "changed");
  const incomplete = readings.some(({ state }) => state === "missing");
  const recommendation = select("compare-recommendation");
  const advice = select("compare-advice");
  recommendation.textContent = moved.length
    ? tr("{metric} changed from {before} to {after}.", {
        metric: tr(moved[0].previous.label),
        before: measureLabel(moved[0].previous.id, moved[0].previous.value),
        after: measureLabel(moved[0].latest.id, moved[0].latest.value),
      })
    : incomplete ? tr("Some measurements are missing from this comparison.")
      : tr("Both photos gave similar readings.");
  if (reference === "a" || reference === "b") {
    const clearer = reference === "a" ? tr("previous") : tr("latest");
    const other = reference === "a" ? tr("latest") : tr("previous");
    const warning = reference === "a" ? after.data.quality : before.data.quality;
    advice.textContent = tr("Use the {photo} photo to measure.", { photo: clearer }) + " " +
      tr("It passed the quality check. The {other} photo was flagged for {issue}.", { other, issue: tr(warning.label).toLowerCase() });
  } else if (reference === "either") {
    advice.textContent = tr("Use either photo for measurement.") + " " + tr("Both photos passed the quality check.");
  } else if (reference === "retake") {
    advice.textContent = tr("Retake before choosing a photo to measure.") + " " + tr(after.data.quality.text);
  } else advice.textContent = "";
  summary.textContent = moved.length > 1
    ? tr("Other changed readings: {metrics}.", { metrics: moved.slice(1).map(({ previous }) => tr(previous.label)).join(", ") })
    : !moved.length && !incomplete
      ? tr("The three geometry measurements stayed close across these photos.")
      : "";
  select("compare-next-step").textContent = moved.length
    ? tr("For your next comparison, change only one thing, such as the direction of the light.")
    : tr("A higher endpoint does not make a photo a better measurement.");
  select("compare-ranges").textContent = tr("{previous} {a} / 10 · {latest} {b} / 10", {
    previous: before.label || tr("Previous"),
    latest: after.label || tr("Latest"),
    a: rangeLabel(before.data),
    b: rangeLabel(after.data),
  });
  const draw = [];
  for (const [label, item] of [
    [tr("Previous"), before],
    [tr("Latest"), after],
  ]) {
    const figure = document.createElement("figure");
    const caption = document.createElement("figcaption");
    const source = document.createElement("strong");
    const range = document.createElement("span");
    const photoNote = document.createElement("small");
    source.textContent = label + (item.label ? " · " + item.label : "");
    range.textContent = rangeLabel(item.data) + " / 10";
    photoNote.textContent = tr(item.data.quality.label);
    caption.append(source, range, photoNote);
    figure.append(caption);
    const drawPhoto = (id) => {
      const metric = item.data.metrics.find((entry) => entry.id === id);
      const thumbnail = portrait(item.canvas, item.data, metric?.lines ?? []);
      thumbnail.setAttribute("role", "img");
      thumbnail.setAttribute("aria-label", metric
        ? tr("{photo} showing {measurement} measurement lines", { photo: label, measurement: tr(metric.label).toLowerCase() })
        : label);
      figure.firstElementChild === caption ? figure.prepend(thumbnail) : figure.firstElementChild.replaceWith(thumbnail);
    };
    drawPhoto(moved[0]?.previous.id ?? readings[0]?.previous.id);
    draw.push(drawPhoto);
    figures.append(figure);
  }
  const metricButtons = [];
  for (const { previous, beforeValue, latest, state } of readings) {
    const row = document.createElement("tr");
    const title = document.createElement("th");
    const button = document.createElement("button");
    title.scope = "row";
    button.type = "button";
    button.className = "text-button";
    button.textContent = tr(previous.label);
    button.setAttribute("aria-pressed", String(previous.id === (moved[0]?.previous.id ?? readings[0]?.previous.id)));
    button.addEventListener("click", () => {
      draw.forEach((preview) => preview(previous.id));
      metricButtons.forEach((other) => other.setAttribute("aria-pressed", String(other === button)));
      reportControls.details();
    });
    metricButtons.push(button);
    title.append(button);
    row.append(title);
    for (const value of [beforeValue, latest?.value]) {
      const cell = document.createElement("td");
      cell.textContent = Number.isFinite(value) ? measureLabel(previous.id, value) : "—";
      row.append(cell);
    }
    const change = document.createElement("td");
    change.textContent = state === "changed" ? tr("Changed") : state === "close" ? swedish ? "Liknande" : tr("Close") : "—";
    change.classList.toggle("reading-changed", state === "changed");
    row.append(change);
    rows.append(row);
  }
}

function render(preferences) {
  const latest = results.at(-1);
  const { data, canvas, kind, label } = latest;
  const isSample = kind === "sample";
  select("result-heading").textContent = isSample
    ? tr("Sample scorecard")
    : tr("Your photo scorecard");
  const identity = select("result-sample");
  identity.hidden = !isSample || !label;
  identity.textContent = isSample && label ? tr("Sample portrait · ") + label : "";
  for (const id of ["replace", "compare-next"])
    select(id).textContent = isSample
      ? tr("Test my photo")
      : tr("Compare another photo");
  select("compare-samples").hidden = !isSample;
  const isComparison = results.length === 2;
  const reading = explainReport(data);
  select("replace").hidden = isComparison;
  select("replace").classList.toggle("primary", isSample || data.quality.caution);
  select("replace").classList.toggle("secondary", !isSample && !data.quality.caution);
  if (!isSample && data.quality.caution) select("replace").textContent = tr("Retake and compare");
  reportDetail.hidden = isSample || data.quality.caution || !reading.detail;
  reportDetail.classList.toggle("secondary", isComparison);
  reportDetail.classList.toggle("primary", !isComparison);
  select("another-sample").hidden = isComparison || !isSample;
  select("report-next-jump").hidden = isSample;
  viewScorecard.href =
    results.length === 2 ? "#compare-heading" : "#result-heading";
  viewScorecard.hidden = false;
  select("band").textContent = rangeLabel(data);
  sharePanel(document.querySelector(".report-primary-actions"), isSample ? "sample" : "photo");
  select("score-first-crop").textContent = displayDecimal(data.scores[0], 2) + " / 10";
  select("score-second-crop").textContent = displayDecimal(data.scores[1], 2) + " / 10";
  select("result-landmarks").textContent = data.landmarks.length + tr(" landmarks");
  select("report-meaning").textContent = reading.single
    ? tr("Both crops agree. Higher scores mean a closer match to our geometry references. They cannot predict how others see you.")
    : tr("A higher score means a closer match to our geometry references. It cannot predict how other people see you.");
  const observationsById = {
    symmetry: "Paired features differ by about {value} of the distance between your eyes.",
    spacing: "The inner eye corners are about {value} one eye’s width apart.",
    proportion: "The nose-to-mouth segment is about {value} of the nose-to-chin distance.",
  };
  select("insight").textContent = reading.closest
    ? tr(observationsById[reading.closest.id], { value: measureLabel(reading.closest.id, reading.closest.value) })
    : reading.detail ? tr("{metric} in this crop: {value}.", {
        metric: tr(reading.detail.label), value: measureLabel(reading.detail.id, reading.detail.value),
      }) : "";
  const qualityLabel = select("quality-label");
  qualityLabel.textContent = tr(data.quality.label);
  qualityLabel.hidden = !data.quality.caution;
  select("quality-text").textContent = data.quality.caution
    ? tr(data.quality.text)
    : tr("This photo is clear enough to use for measurement.");
  select("quality").classList.toggle("caution", data.quality.caution);
  const observations = select("observations");
  observations.replaceChildren();
  let active = Math.max(
    0,
    data.metrics.findIndex((metric) => metric.id === (latest.metric ?? reading.detail?.id)),
  );
  marks.setAttribute("aria-pressed", "true");
  marks.textContent = tr("Hide measurement lines");
  drawResult = () => {
    const annotated = marks.getAttribute("aria-pressed") === "true";
    const preview = portrait(
      canvas,
      data,
      annotated ? data.metrics[active].lines : [],
    );
    preview.setAttribute("role", "img");
    preview.setAttribute(
      "aria-label",
      annotated
        ? tr("{photo} showing {measurement} measurement lines", {
            photo: label || tr("Your photo"),
            measurement: tr(data.metrics[active].label).toLowerCase(),
          })
        : label || tr("Your photo"),
    );
    select("result-picture").replaceChildren(preview);
  };
  const buttons = data.metrics.map((metric, i) => {
    const item = document.createElement("li"),
      button = document.createElement("button");
    const name = document.createElement("span"),
      reading = document.createElement("strong");
    const detail = measurementDetails(metric, i, i === active);
    name.textContent = tr(metric.label);
    reading.textContent = measureLabel(metric.id, metric.value);
    button.type = "button";
    button.setAttribute("aria-expanded", String(i === active));
    button.setAttribute("aria-controls", detail.id);
    button.append(name, reading);
    item.append(button, detail);
    observations.append(item);
    button.addEventListener("click", () => {
      active = i;
      for (const [index, other] of buttons.entries()) {
        other.setAttribute("aria-expanded", String(index === i));
        select("metric-detail-" + index).hidden = index !== i;
      }
      marks.setAttribute("aria-pressed", "true");
      marks.textContent = tr("Hide measurement lines");
      drawResult();
    });
    return button;
  });
  reportDetail.onclick = () => {
    const index = data.metrics.findIndex((metric) => metric.id === reading.detail?.id);
    const button = buttons[index];
    if (!button) return;
    reportControls.details();
    button.click();
    button.focus({ preventScroll: true });
    button.scrollIntoView({ block: "center", behavior: "instant" });
  };
  drawResult();
  comparison(results.length === 2 ? results[0] : null, latest);
  photoInsights.show(results, preferences);
  report.hidden = false;
}

async function loadSample(name) {
  const response = await fetch("/assets/" + name + ".webp");
  if (!response.ok) throw new Error("Sample unavailable");
  return response.blob();
}

async function croppedSample() {
  const original = await readPhoto(await loadSample("atlas"));
  const crop = document.createElement("canvas");
  crop.width = original.width;
  crop.height = Math.round(original.height * 0.34);
  crop.getContext("2d").drawImage(original, 0, crop.height - original.height);
  return new Promise((resolve, reject) =>
    crop.toBlob((image) => image ? resolve(image) : reject(new Error("Sample unavailable"))),
  );
}
const samplePairs = {
  pair: ["studio", "sidelight"],
  "hero-pair": ["atlas", "atlas-shadow"],
  "play-pair": ["atlas-shadow","atlas"],
};
const sampleLabels = {
  atlas: tr("Arun in even light"),
  studio: tr("Sofia in even light"),
  sidelight: tr("Sofia in side light"),
  "atlas-shadow": tr("Arun in side light"),
};
setupCamera(
  (photo, retake) =>
    start([{ file: () => photo }], "photo", retake ? "retake" : "initial"),
  select("retake-camera"),
  (retake) => chooseFrom(retake ? "retake" : "initial"),
  (reason,retake)=>diagnose(reason,retake?"retake":"initial"),
);
function clearPhotoCheck() {
  pendingPhoto = undefined;
  photoCheck.hidden = true;
  select("photo-check-preview").replaceChildren();
  showMessage(retakeFeedback, "");
}

function showPhotoCheck(candidate) {
  pendingPhoto = candidate;
  select("photo-check-preview").replaceChildren(candidate.canvas);
  select("photo-check-title").textContent = tr(candidate.inspection.quality.label);
  select("photo-check-advice").textContent = tr(candidate.inspection.quality.text);
  photoCheck.hidden = false;
  select("photo-check-title").focus({ preventScroll: true });
  photoCheck.scrollIntoView({ block: "nearest", behavior: "instant" });
}

function setBusy(busy) {
  if (busy) {
    drop.setAttribute("aria-busy", "true");
    viewScorecard.hidden = true;
  } else drop.removeAttribute("aria-busy");
  checkActions.disabled = busy;
}

function finish(measured, kind, run, started, status, baseline, preferences) {
  const previous = results.at(-1);
  const count = measured.length;
  const combine =
    previous?.kind === kind &&
    (kind !== "sample" ||
      (previous.group && previous.group === measured[0].group));
  results = baseline
    ? [
        { ...baseline, label: tr("Original photo") },
        { ...measured[0], label: tr("Retake") },
      ]
    : count === 2
      ? measured
      : [...(combine ? [previous] : []), ...measured];
  clearPhotoCheck();
  resetResultView();
  if (kind === "photo") photoFailed = false;
  render(combine && !baseline && count === 1 ? preferences : undefined);
  updateInsights(kind);
  reportControls.open(kind, results.length === 2);
  showMessage(status, tr("Scorecard ready."));
  const heading = select(
    results.length === 2 ? "compare-heading" : "result-heading",
  );
  // Let the new section settle below the fold before moving the viewport.
  // A new selection or a reset must never be interrupted by a stale scroll.
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (run !== generation || report.hidden) return;
    heading.focus({ preventScroll: true });
    heading.scrollIntoView({ block: "start", behavior: "instant" });
    countWhenVisible(heading, run, kind, started, baseline ? 2 : count);
  }));
}

function scored(candidate) {
  const { inspection, ...entry } = candidate;
  return { ...entry, data: inspection.score() };
}

function statusFor(route) {
  if (route === "sample-rejection") return sampleRejection;
  return route === "retake" ? retakeFeedback : feedback;
}

async function start(entries, kind, route = "initial") {
  const run = ++generation;
  const started = performance.now();
  const status = statusFor(route);
  const baseline = route === "retake" ? pendingPhoto : undefined;
  const preferences = route === "compare" ? photoInsights.selection() : undefined;
  stopWatching();
  // Retain the last usable report until the replacement is validated.
  report.hidden=true;
  let phase="file_read";
  if (route !== "retake") clearPhotoCheck();
  for (const element of [feedback, compareFeedback, retakeFeedback])
    showMessage(element, "");
  if (route === "sample-rejection") recoverSample.hidden = true;
  if (kind === "photo") stage("start");
  if (photoFailed && kind === "photo") event("test_retry");
  for (const entry of entries)
    event(kind === "sample" ? "sample_start" : "test_start");
  setBusy(true);
  showMessage(
    status,
    kind === "sample"
      ? tr("Finding facial landmarks on this device…")
      : tr("Checking your photo on this device…"),
  );
  try {
    const work = visionQueue.then(async () => {
      const prepared = [];
      for (const entry of entries) {
        if (run !== generation) return null;
        const canvas = await readPhoto(await entry.file());
        if (run !== generation) return null;
        if (!analysisReady()) {
          showMessage(status, swedish ? "Laddar modellen på enheten…" : italiano ? "Caricamento del modello locale…" : "Loading the on-device model…");
          phase="model_load";
          await beforeDeadline(prepareAnalysis(),25000,new PhotoIssue("model_timeout",failureText("model_timeout")));
          if (run !== generation) return null;
        }
        showMessage(status, swedish ? "Mäter ansiktets detaljer…" : italiano ? "Misurazione dei tratti del viso…" : "Measuring facial features…");
        phase="analysis";
        prepared.push({
          canvas,
          inspection: await inspectPhoto(canvas),
          kind,
          label: entry.label,
          group: entry.group,
          metric: entry.metric,
        });
      }
      return prepared;
    });
    visionQueue = work.catch(() => {});
    const prepared = await work;
    if (run !== generation) return;
    if (
      kind === "photo" &&
      route === "initial" &&
      prepared[0].inspection.quality.caution
    ) {
      photoFailed = false;
      showMessage(status, "");
      restoreReport();
      showPhotoCheck({ ...prepared[0], started });
      event("photo_check_retake_offered");
      return;
    }
    if (baseline)
      event("photo_retake_compared", {
        cleared_warning: !prepared[0].inspection.quality.caution,
      });
    const measured=prepared.map(scored);
    phase="render";
    finish(
      measured,
      kind,
      run,
      started,
      baseline ? feedback : status,
      baseline && scored(baseline),
      preferences,
    );
  } catch (error) {
    if (run !== generation) return;
    if(phase==="render"){results=[];resetResultView()}
    else restoreReport();
    const known = error instanceof PhotoIssue;
    const reason=known?error.code:phase;
    if (kind === "photo") rememberFailure(reason,route);
    if (route === "sample-rejection" && known) recoverSample.hidden = false;
    showMessage(
      status,
      failureText(reason) || (known
        ? (route === "sample-rejection" ? tr("No score for this crop. ") : "") +
          tr(error.message)
        : tr("The analysis could not finish on this device. Check your connection to load the tool, then try again.")),
      true,
    );
    event(kind === "sample" ? "sample_error" : "test_error", {
      reason: known ? error.code : "engine",
    });
    status.focus({ preventScroll: true });
    status.scrollIntoView({ block: "nearest" });
  } finally {
    if (run === generation) setBusy(false);
  }
}

function chooseFiles(files, route = "initial") {
  if (!files?.length) return;
  if (files.length > 1) {
    ++generation;
    stopWatching();
    setBusy(false);
    restoreReport();
    rememberFailure("multiple_files",route);
    showMessage(
      statusFor(route),
      tr("Choose one photo at a time. Choose the next one after the scorecard appears."),
      true,
    );
    event("test_error", { reason: "multiple_files" });
    return;
  }
  start([{ file: () => files[0] }], "photo", route);
}
input.addEventListener("click", (event) => {
  if (event.isTrusted) pickerRoute = "initial";
  prepareOnIntent();
});
function useSelection() {
  const files = Array.from(input.files);
  const route = pickerRoute;
  input.value = "";
  pickerRoute = "initial";
  chooseFiles(files, route);
}
input.addEventListener("change", useSelection);
input.addEventListener("cancel", () => {
  pickerRoute = "initial";
});

function chooseFrom(route) {
  pickerRoute = route;
  input.click();
}
select("retake-photo").addEventListener("click", () => chooseFrom("retake"));
select("keep-photo").addEventListener("click", () => {
  if (!pendingPhoto) return;
  const { started } = pendingPhoto;
  event("photo_check_score_requested");
  finish([scored(pendingPhoto)], "photo", generation, started, feedback);
});
select("discard-photo").addEventListener("click", () => {
  clearPhotoCheck();
  showMessage(feedback, tr("Photo cleared. You can choose another."));
  input.focus({ preventScroll: true });
});

function useSample(button) {
  prepareOnIntent();
  const sample = button.dataset.sample;
  const names = samplePairs[sample] ?? [sample];
  start(
    names.map((name) => ({
      file: name === "tight-crop" ? croppedSample : () => loadSample(name),
      label: sampleLabels[name] ?? button.dataset.label,
      group: button.hasAttribute("data-fresh-sample")
        ? undefined
        : name.startsWith("atlas")
          ? "atlas"
          : sampleLabels[name]
            ? "studio"
            : undefined,
      metric: button.dataset.metric,
    })),
    "sample",
    sample === "tight-crop" ? "sample-rejection" : "initial",
  );
}
document.querySelectorAll("[data-sample]").forEach((button) =>
  button.addEventListener("click", () => useSample(button)),
);

for (const name of ["dragover", "drop"])
  window.addEventListener(name, (e) => {
    if (e.dataTransfer?.types.includes("Files")) e.preventDefault();
  });
let depth = 0;
drop.addEventListener("dragenter", (e) => {
  e.preventDefault();
  depth++;
  drop.classList.add("dragging");
});
drop.addEventListener("dragleave", () => {
  if (--depth <= 0) {
    depth = 0;
    drop.classList.remove("dragging");
  }
});
drop.addEventListener("drop", (e) => {
  e.preventDefault();
  depth = 0;
  drop.classList.remove("dragging");
  chooseFiles(Array.from(e.dataTransfer.files));
});

marks.addEventListener("click", () => {
  const show = marks.getAttribute("aria-pressed") !== "true";
  marks.setAttribute("aria-pressed", String(show));
  marks.textContent = show
    ? tr("Hide measurement lines")
    : tr("Show measurement lines");
  drawResult?.();
});
function resetResultView() {
  clearShare();
  clearProfile();
  photoInsights.clear();
  reportControls.clear();
  drawResult = reportDetail.onclick = null;
  for (const id of ["result-picture", "observations", "compare-portraits", "compare-metrics"])
    select(id).replaceChildren();
  for (const id of [
    "insight", "band", "report-meaning", "score-first-crop", "score-second-crop",
    "quality-label", "quality-text", "compare-summary", "compare-recommendation",
    "compare-advice", "compare-ranges", "compare-next-step",
  ]) select(id).textContent = "";
  viewScorecard.hidden = true;
  select("comparison").hidden = true;
  report.hidden = true;
}

select("remove").addEventListener("click", () => {
  ++generation;
  stopWatching();
  setBusy(false);
  clearPhotoCheck();
  event(results.at(-1)?.kind === "sample" ? "sample_clear" : "test_clear");
  results = [];
  photoFailed = false;
  lastFailure=null;
  resetResultView();
  showMessage(feedback, tr("Results cleared. You can choose another photo."));
  input.focus({ preventScroll: true });
  drop.scrollIntoView({ block: "center" });
});
for (const id of ["replace", "compare-next"]) {
  select(id).addEventListener("click", () => {
    const isPhoto = results.at(-1)?.kind === "photo";
    if (isPhoto) reportControls.action("retake");
    chooseFrom(isPhoto ? "compare" : "initial");
  });
}

setupFlow();
// Stop the early listeners before consuming the last choice. Do not
// synthesize another click or change event (including analytics listeners).
document.dispatchEvent(new Event("scorecard-ready"));
const waiting = document.querySelector("[data-start-pending]");
if (waiting) {
  waiting.removeAttribute("data-start-pending");
  if (waiting === input) useSelection();
  else if (waiting.matches("button[data-sample]")) useSample(waiting);
}
setupChallenge();
setupPlay(useSample);
