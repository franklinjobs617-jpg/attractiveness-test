import { displayDecimal, italiano, tr } from "./locale.js";
import { setupCamera } from "./camera.js";
import { portrait } from "./portrait.js";
import { readPhoto, inspectPhoto } from "./analysis.js";
import { PhotoIssue, describeValue } from "./scoring.js";
import { setupProfileCompare } from "./profile.js";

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
let photoFailed = false;
let pickerRoute = "initial";
let pendingPhoto;

function event(name, extra = {}) {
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

const measureLabel = (id, value) => describeValue(id, value).replace(".", italiano ? "," : ".");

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
  const floors = [0.02, 0.08, 0.035];
  const changed = after.data.metrics.map((next, i) => {
    const old = before.data.metrics[i];
    return Math.abs(next.value - old.value) >
      Math.max(floors[i], next.spread + old.spread);
  });
  const moved = after.data.metrics
    .filter((_, i) => changed[i])
    .map((metric) => tr(metric.label).toLowerCase());
  const previousClear = !before.data.quality.caution;
  const latestClear = !after.data.quality.caution;
  const recommendation = select("compare-recommendation");
  const advice = select("compare-advice");
  if (previousClear !== latestClear) {
    const clearer = previousClear ? tr("previous") : tr("latest");
    recommendation.textContent = tr("Use the {photo} photo to measure.", { photo: clearer });
    const warning = previousClear ? after.data.quality : before.data.quality;
    const other = previousClear ? tr("latest") : tr("previous");
    advice.textContent = tr("It passed the quality check. The {other} photo was flagged for {issue}.", { other, issue: tr(warning.label).toLowerCase() });
  } else if (previousClear) {
    recommendation.textContent = tr("Use either photo for measurement.");
    advice.textContent = tr("Both photos passed the quality check.");
  } else {
    recommendation.textContent = tr("Retake before choosing a photo to measure.");
    advice.textContent = tr(after.data.quality.text);
  }
  summary.textContent = moved.length
    ? tr("The largest observable changes were in {metrics}.", { metrics: moved.join(", ") })
    : tr("The three geometry measurements stayed close across these photos.");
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
    const thumbnail = portrait(item.canvas, item.data);
    thumbnail.setAttribute("aria-hidden", "true");
    caption.append(source, range, photoNote);
    figure.append(thumbnail, caption);
    figures.append(figure);
  }
  for (const [i, old] of before.data.metrics.entries()) {
    const row = document.createElement("tr"),
      title = document.createElement("th");
    title.scope = "row";
    title.textContent = tr(old.label);
    row.append(title);
    for (const item of [old, after.data.metrics[i]]) {
      const cell = document.createElement("td");
      cell.textContent = measureLabel(item.id, item.value);
      row.append(cell);
    }
    const change = document.createElement("td");
    change.textContent = changed[i] ? tr("Changed") : tr("Close");
    change.classList.toggle("reading-changed", changed[i]);
    row.append(change);
    rows.append(row);
  }
}

function render() {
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
  select("replace").hidden = isComparison;
  select("another-sample").hidden = isComparison || !isSample;
  viewScorecard.href =
    results.length === 2 ? "#compare-heading" : "#result-heading";
  viewScorecard.hidden = false;
  select("band").textContent = rangeLabel(data);
  select("score-first-crop").textContent = displayDecimal(data.scores[0], 2) + " / 10";
  select("score-second-crop").textContent = displayDecimal(data.scores[1], 2) + " / 10";
  select("result-landmarks").textContent = data.landmarks.length + tr(" landmarks");
  select("insight").textContent = tr(data.insight);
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
    data.metrics.findIndex((metric) => metric.id === latest.metric),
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
  drawResult();
  comparison(results.length === 2 ? results[0] : null, latest);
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
);
setupProfileCompare(() => results);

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

function finish(measured, kind, run, started, status, baseline) {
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
  if (kind === "photo") photoFailed = false;
  render();
  showMessage(status, tr("Scorecard ready."));
  const heading = select(
    results.length === 2 ? "compare-heading" : "result-heading",
  );
  heading.focus({ preventScroll: true });
  heading.scrollIntoView({ block: "start", behavior: "instant" });
  countWhenVisible(heading, run, kind, started, baseline ? 2 : count);
}

function scored(candidate) {
  const { inspection, ...entry } = candidate;
  return { ...entry, data: inspection.score() };
}

function statusFor(route) {
  if (route === "sample-rejection") return sampleRejection;
  return route === "compare"
    ? compareFeedback
    : route === "retake"
      ? retakeFeedback
      : feedback;
}

async function start(entries, kind, route = "initial") {
  const run = ++generation;
  const started = performance.now();
  const status = statusFor(route);
  const baseline = route === "retake" ? pendingPhoto : undefined;
  stopWatching();
  for (const element of [feedback, compareFeedback, retakeFeedback])
    showMessage(element, "");
  if (route === "sample-rejection") recoverSample.hidden = true;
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
      showPhotoCheck({ ...prepared[0], started });
      event("photo_check_retake_offered");
      return;
    }
    if (baseline)
      event("photo_retake_compared", {
        cleared_warning: !prepared[0].inspection.quality.caution,
      });
    finish(
      prepared.map(scored),
      kind,
      run,
      started,
      baseline ? feedback : status,
      baseline && scored(baseline),
    );
  } catch (error) {
    if (run !== generation) return;
    const known = error instanceof PhotoIssue;
    if (kind === "photo") photoFailed = true;
    if (route === "sample-rejection" && known) recoverSample.hidden = false;
    showMessage(
      status,
      known
        ? (route === "sample-rejection" ? tr("No score for this crop. ") : "") +
          tr(error.message)
        : tr("The analysis could not finish on this device. Check your connection to load the tool, then try again."),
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
    photoFailed = true;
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
});
input.addEventListener("change", () => {
  const files = Array.from(input.files);
  const route = pickerRoute;
  input.value = "";
  pickerRoute = "initial";
  chooseFiles(files, route);
});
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

document.querySelectorAll("[data-sample]").forEach((button) =>
  button.addEventListener("click", () => {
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
  }),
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
select("remove").addEventListener("click", () => {
  ++generation;
  stopWatching();
  setBusy(false);
  clearPhotoCheck();
  event(results.at(-1)?.kind === "sample" ? "sample_clear" : "test_clear");
  results = [];
  drawResult = null;
  photoFailed = false;
  select("result-picture").replaceChildren();
  select("observations").replaceChildren();
  select("compare-portraits").replaceChildren();
  select("compare-metrics").replaceChildren();
  for (const id of [
    "insight",
    "band",
    "score-first-crop",
    "score-second-crop",
    "quality-label",
    "quality-text",
    "compare-summary",
  ])
    select(id).textContent = "";
  showMessage(compareFeedback, "");
  viewScorecard.hidden = true;
  report.hidden = true;
  showMessage(feedback, tr("Results cleared. You can choose another photo."));
  input.focus({ preventScroll: true });
  drop.scrollIntoView({ block: "center" });
});
for (const id of ["replace", "compare-next"]) {
  select(id).addEventListener("click", () => {
    chooseFrom(results.at(-1)?.kind === "sample" ? "initial" : "compare");
  });
}
