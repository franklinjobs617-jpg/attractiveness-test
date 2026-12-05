import { setupCamera } from "./camera.js";
import { readPhoto, analyze } from "./analysis.js";
import { PhotoIssue, describeValue } from "./scoring.js";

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
let photoFailed = false,
  selectingFromReport = false;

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

const rangeLabel = ({ low, high }) =>
  low === high ? low.toFixed(1) : low.toFixed(1) + "–" + high.toFixed(1);

function portrait(source, geometry, lines = []) {
  const points = geometry.metrics[0].lines.flat();
  const xs = points.map((p) => p.x * source.width),
    ys = points.map((p) => p.y * source.height);
  const x0 = Math.min(...xs),
    x1 = Math.max(...xs),
    y0 = Math.min(...ys),
    y1 = Math.max(...ys);
  const cropWidth = Math.min(
    source.width,
    source.height * 0.8,
    Math.max((x1 - x0) * 1.64, (y1 - y0) * 1.4),
  );
  const cropHeight = cropWidth / 0.8;
  const sx = Math.max(
    0,
    Math.min(source.width - cropWidth, (x0 + x1 - cropWidth) / 2),
  );
  const sy = Math.max(
    0,
    Math.min(
      source.height - cropHeight,
      (y0 + y1 - cropHeight) / 2 - cropHeight * 0.06,
    ),
  );
  const canvas = document.createElement("canvas");
  canvas.width = 480;
  canvas.height = 600;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(source, sx, sy, cropWidth, cropHeight, 0, 0, 480, 600);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const [index, line] of lines.entries()) {
    const points = line.map((p) => [
      ((p.x * source.width - sx) * 480) / cropWidth,
      ((p.y * source.height - sy) * 600) / cropHeight,
    ]);
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.strokeStyle = "#27233c";
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.strokeStyle = index === 0 ? "#ffdcab" : "#e0f8d6";
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = ctx.strokeStyle;
    for (const [x, y] of points) {
      ctx.beginPath();
      ctx.arc(x, y, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return canvas;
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
  const moved = after.data.metrics
    .filter((next, i) => {
      const old = before.data.metrics[i];
      return (
        Math.abs(next.value - old.value) >
        Math.max(floors[i], next.spread + old.spread)
      );
    })
    .map((metric) => metric.label.toLowerCase());
  let text = moved.length
    ? "The largest observable changes were in " + moved.join(", ") + ". "
    : "The three geometry measurements stayed close across these photos. ";
  if (after.data.quality.caution) text += after.data.quality.text;
  else if (before.data.quality.caution)
    text +=
      "The latest photo is clearer for comparison. Check the photo notes below.";
  else
    text +=
      "Use the same light, distance and expression to compare another shot.";
  summary.textContent = text;
  for (const [label, item] of [
    ["Previous", before],
    ["Latest", after],
  ]) {
    const figure = document.createElement("figure");
    const caption = document.createElement("figcaption");
    const source = document.createElement("strong");
    const range = document.createElement("span");
    const photoNote = document.createElement("small");
    source.textContent = label + (item.label ? " · " + item.label : "");
    range.textContent = rangeLabel(item.data) + " / 10";
    photoNote.textContent = item.data.quality.label;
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
    title.textContent = old.label;
    row.append(title);
    for (const item of [old, after.data.metrics[i]]) {
      const cell = document.createElement("td");
      cell.textContent = describeValue(item.id, item.value);
      row.append(cell);
    }
    rows.append(row);
  }
}

function render() {
  const latest = results.at(-1);
  const { data, canvas, kind, label } = latest;
  select("result-heading").textContent =
    kind === "sample" ? "Sample scorecard" : "Your photo scorecard";
  select("band").textContent = rangeLabel(data);
  select("insight").textContent = data.insight;
  select("quality-label").textContent = data.quality.label;
  select("quality-text").textContent = data.quality.text;
  select("quality").classList.toggle("caution", data.quality.caution);
  const observations = select("observations");
  observations.replaceChildren();
  let active = Math.max(
    0,
    data.metrics.findIndex((metric) => metric.id === latest.metric),
  );
  marks.setAttribute("aria-pressed", "true");
  marks.textContent = "Hide measurement lines";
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
      (label || "Your photo") +
        (annotated
          ? " showing " +
            data.metrics[active].label.toLowerCase() +
            " measurement lines"
          : ""),
    );
    select("result-picture").replaceChildren(preview);
  };
  const buttons = data.metrics.map((metric, i) => {
    const item = document.createElement("li"),
      button = document.createElement("button");
    const name = document.createElement("span"),
      reading = document.createElement("strong"),
      detail = document.createElement("p");
    name.textContent = metric.label;
    reading.textContent = describeValue(metric.id, metric.value);
    detail.textContent = metric.text;
    detail.id = "metric-detail-" + i;
    detail.hidden = i !== active;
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
      marks.textContent = "Hide measurement lines";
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
const sampleLabels = { studio: "Studio light", sidelight: "Side shadow" };
setupCamera((photo) => start([{ file: () => photo }], "photo"));

async function start(entries, kind, fromReport = false) {
  const run = ++generation,
    started = performance.now();
  const status = fromReport ? compareFeedback : feedback;
  const otherStatus = fromReport ? feedback : compareFeedback;
  stopWatching();
  showMessage(otherStatus, "");
  if (photoFailed && kind === "photo") event("test_retry");
  for (const entry of entries)
    event(kind === "sample" ? "sample_start" : "test_start");
  drop.setAttribute("aria-busy", "true");
  showMessage(status, "Finding facial landmarks on this device…");
  try {
    const work = visionQueue.then(async () => {
      const measured = [];
      for (const entry of entries) {
        if (run !== generation) return null;
        const canvas = await readPhoto(await entry.file());
        if (run !== generation) return null;
        measured.push({
          canvas,
          data: await analyze(canvas),
          kind,
          label: entry.label,
          group: entry.group,
          metric: entry.metric,
        });
      }
      return measured;
    });
    visionQueue = work.catch(() => {});
    const measured = await work;
    if (run !== generation) return;
    const previous = results.at(-1);
    results =
      measured.length === 2
        ? measured
        : [
            ...(previous?.kind === kind &&
            (kind !== "sample" ||
              (previous.group && previous.group === measured[0].group))
              ? [previous]
              : []),
            ...measured,
          ];
    if (kind === "photo") photoFailed = false;
    render();
    showMessage(status, "Scorecard ready.");
    const heading = select(
      results.length === 2 ? "compare-heading" : "result-heading",
    );
    heading.focus({ preventScroll: true });
    heading.scrollIntoView({ block: "start", behavior: "instant" });
    countWhenVisible(heading, run, kind, started, measured.length);
  } catch (error) {
    if (run !== generation) return;
    const known = error instanceof PhotoIssue;
    if (kind === "photo") photoFailed = true;
    showMessage(
      status,
      known
        ? error.message
        : "The analysis could not finish on this device. Check your connection to load the tool, then try again.",
      true,
    );
    event(kind === "sample" ? "sample_error" : "test_error", {
      reason: known ? error.code : "engine",
    });
    status.focus({ preventScroll: true });
    status.scrollIntoView({ block: "nearest" });
  } finally {
    if (run === generation) drop.removeAttribute("aria-busy");
  }
}

function chooseFiles(files, fromReport = false) {
  if (!files?.length) return;
  if (files.length > 1) {
    ++generation;
    stopWatching();
    drop.removeAttribute("aria-busy");
    photoFailed = true;
    showMessage(
      fromReport ? compareFeedback : feedback,
      "Choose one photo at a time. Choose the next one after the scorecard appears.",
      true,
    );
    event("test_error", { reason: "multiple_files" });
    return;
  }
  start([{ file: () => files[0] }], "photo", fromReport);
}
input.addEventListener("change", () => {
  const files = Array.from(input.files),
    fromReport = selectingFromReport;
  input.value = "";
  selectingFromReport = false;
  chooseFiles(files, fromReport);
});
input.addEventListener("cancel", () => {
  selectingFromReport = false;
});
document.querySelectorAll("[data-sample]").forEach((button) =>
  button.addEventListener("click", () => {
    const sample = button.dataset.sample;
    const names = sample === "pair" ? ["studio", "sidelight"] : [sample];
    start(
      names.map((name) => ({
        file: () => loadSample(name),
        label: sampleLabels[name] ?? button.dataset.label,
        group: sampleLabels[name] ? "lighting" : undefined,
        metric: button.dataset.metric,
      })),
      "sample",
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
    ? "Hide measurement lines"
    : "Show measurement lines";
  drawResult?.();
});
select("remove").addEventListener("click", () => {
  ++generation;
  stopWatching();
  drop.removeAttribute("aria-busy");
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
    "quality-label",
    "quality-text",
    "compare-summary",
  ])
    select(id).textContent = "";
  showMessage(compareFeedback, "");
  report.hidden = true;
  showMessage(feedback, "Results cleared. You can choose another photo.");
  input.focus({ preventScroll: true });
  drop.scrollIntoView({ block: "center" });
});
select("replace").addEventListener("click", () => {
  selectingFromReport = true;
  input.click();
});
