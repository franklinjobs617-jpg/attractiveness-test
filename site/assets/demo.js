import { italiano, swedish, tr } from "./locale.js";
import { describeValue, measureFace } from "./scoring.js";

const decimal = (value) => italiano || swedish ? value.replaceAll(".", ",") : value;
const measure = (id, v) => decimal(describeValue(id, v));

function enableSlider(slider, surface, label) {
  function set(value) {
    slider.value = String(value);
    surface.style.setProperty("--split", slider.value + "%");
    slider.setAttribute("aria-valuetext", tr("{value}% {label} shown", { value: slider.value, label }));
  }
  slider.addEventListener("input", () => set(slider.value));
  slider.disabled = false;
  set(slider.value);
  return set;
}

enableSlider(
  document.querySelector("#retake-slider"),
  document.querySelector("#retake-picture"),
  tr("studio light"),
);

const filters = document.querySelector(".case-filter");
filters.hidden = false;
filters.addEventListener("click", (event) => {
  const choice = event.target.closest("[data-filter]");
  if (!choice) return;
  for (const button of filters.querySelectorAll("button"))
    button.setAttribute("aria-pressed", String(button === choice));
  for (const example of document.querySelectorAll(".portrait-case"))
    example.hidden =
      choice.dataset.filter !== "all" &&
      example.dataset.shape !== choice.dataset.filter;
});

const panel = document.querySelector(".portrait-study");
const stage = document.querySelector("#scan-stage");
const canvas = document.querySelector("#scan-overlay");
const context = canvas.getContext("2d");
const motion = document.querySelector("#study-motion");
const lighting = document.querySelector("#show-lighting");
const lightingSlider = document.querySelector("#hero-lighting-slider");
const pairSample = document.querySelector("#measure-hero-pair");
const scorecardSample = document.querySelector("#open-hero-scorecard");
const count = document.querySelector("#scan-count");
const total = document.querySelector("#scan-total");
const metricName = document.querySelector("#scan-metric");
const value = document.querySelector("#scan-value");
const note = document.querySelector("#scan-note");
const status = document.querySelector("#portrait-status");
const progressBar = document.querySelector(".scan-progress");
const progressSteps = [...progressBar.children];
const portraits = [...panel.querySelectorAll("[data-portrait]")];
const lenses = [...panel.querySelectorAll("[data-lens]")];
const images = [...stage.querySelectorAll("img")];
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const lensNotes = {
  symmetry: "Seven pairs across the brows, nose, mouth and jaw are compared with the fitted centerline.",
  spacing: "The inner-eye gap divided by the average width of the two eyes.",
  proportion: "Nose to mouth, shown as a share of the distance from nose to chin.",
};
const contours = [
  [0, 16, false], [17, 21, false], [22, 26, false],
  [27, 30, false], [31, 35, false], [36, 41, true],
  [42, 47, true], [48, 59, true], [60, 67, true],
];
const links = [
  [0, 36], [16, 45], [22, 27], [21, 27], [39, 30], [42, 30],
  [31, 48], [35, 54], [48, 6], [54, 10], [8, 57],
];
const setLighting = enableSlider(lightingSlider, stage, tr("side light"));
const cache = new Map();
let selected;
let sample;
let selection = 0;
let frame;
let timer;
let playing = false;
let started = false;

function path(points, color, width) {
  if (points.length < 2) return;
  context.beginPath();
  points.forEach(({ x, y }, i) => i ? context.lineTo(x, y) : context.moveTo(x, y));
  context.strokeStyle = color;
  context.lineWidth = width;
  context.stroke();
}

function render(progress = 1, metric, showSweep = false) {
  const { points, ordered, bounds } = sample;
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.lineCap = "round";
  context.lineJoin = "round";
  const number = Math.round(points.length * progress);
  if (+count.textContent !== number) count.textContent = number;
  const revealed = new Set(ordered.slice(0, number));
  const meshColor = metric ? "#f3f3ba50" : "#f1f5cba0";
  for (const [first, last, closed] of contours) {
    const section = points.slice(first, last + 1);
    const dots = section.filter((point) => revealed.has(point));
    if (closed && dots.length === section.length) dots.push(dots[0]);
    path(dots, meshColor, 1.25);
  }
  for (const indices of links) {
    const line = indices.map((index) => points[index]);
    if (line.every((point) => revealed.has(point))) path(line, meshColor, 1);
  }
  context.fillStyle = metric ? "#eaf5b879" : "#ebffa0";
  for (const { x, y } of revealed) {
    context.beginPath();
    context.arc(x, y, metric ? 2.25 : 3, 0, Math.PI * 2);
    context.fill();
  }
  if (showSweep && progress < 1) {
    const y = (ordered[Math.max(0, number - 1)]).y;
    const [x0, x1] = bounds;
    context.save();
    context.shadowColor = "#e2f477";
    context.shadowBlur = 14;
    path([{ x: x0 - 10, y }, { x: x1 + 10, y }], "#f2ffa7dd", 2);
    context.restore();
  }
  if (!metric) return;
  for (const [i, line] of metric.lines.entries()) {
    const color = i === 0 ? "#f0ff9c" : "#f5eed1";
    path(line, "#262a20ca", 5.5);
    path(line, color, i === 0 ? 2.9 : 2.15);
    context.fillStyle = color;
    for (const { x, y } of [line[0], line.at(-1)]) {
      context.beginPath();
      context.arc(x, y, 3.7, 0, Math.PI * 2);
      context.fill();
    }
  }
  const reading = measure(metric.id, metric.value);
  const line = metric.lines[metric.id === "spacing" ? 1 : 0];
  const x = (line[0].x + line.at(-1).x) / 2;
  const y = Math.min(...line.map((point) => point.y)) - 17;
  context.save();
  context.font = "600 25px monospace";
  context.textAlign = "center";
  context.textBaseline = "middle";
  const width = context.measureText(reading).width + 22;
  const left = Math.min(canvas.width - width - 10, Math.max(10, x - width / 2));
  context.fillStyle = "#252820ed";
  context.fillRect(left, y - 35, width, 35);
  context.fillStyle = "#f0ff9c";
  context.fillText(reading, left + width / 2, y - 17);
  context.restore();
}

function mode(view) {
  panel.dataset.view = view;
  canvas.hidden = view === "lighting";
  lightingSlider.hidden = view !== "lighting";
  lighting.textContent = view === "lighting" ? tr("Back to scan") : tr("Compare lighting");
}

function readout(title, reading, description) {
  metricName.textContent = tr(title);
  value.textContent = reading;
  note.textContent = tr(description);
}

function highlight(id) {
  for (const button of lenses)
    button.setAttribute("aria-pressed", String(button.dataset.lens === id));
}

function showProgress(step) {
  progressSteps.forEach((segment, index) =>
    segment.classList.toggle("complete", index <= step),
  );
}

function showOverview() {
  mode("measurements");
  highlight("");
  render();
  showProgress(4);
  readout(
    "Sample geometry score",
    decimal(selected.dataset.score) + " / 10",
    "Three readings, one score range. Open the scorecard to see the two crops, the formula weights and photo guidance.",
  );
}

function showMetric(metric, announce = false) {
  mode("measurements");
  highlight(metric.id);
  render(1, metric);
  showProgress(sample.metrics.indexOf(metric) + 1);
  const reading = measure(metric.id, metric.value);
  readout(metric.label, reading, lensNotes[metric.id]);
  if (announce) status.textContent = tr(metric.label) + " " + reading + ". " + tr(lensNotes[metric.id]);
}

function pause() {
  started = true;
  playing = false;
  clearTimeout(timer);
  cancelAnimationFrame(frame);
  motion.textContent = tr("Replay scan");
}

function play() {
  if (playing || reduced.matches || !sample) return;
  started = true;
  playing = true;
  motion.textContent = tr("Pause scan");
  mode("measurements");
  highlight("");
  showProgress(0);
  readout("Mapping facial landmarks", "", "Tracing the contours used for this sample analysis.");
  const start = performance.now();
  function advance(index) {
    if (index === sample.metrics.length) {
      showOverview();
      pause();
      return;
    }
    showMetric(sample.metrics[index]);
    timer = setTimeout(() => advance(index + 1), 1200);
  }
  function tick(now) {
    const progress = Math.min(1, (now - start) / 1050);
    render(progress, undefined, true);
    if (progress < 1) frame = requestAnimationFrame(tick);
    else advance(0);
  }
  render(0, undefined, true);
  frame = requestAnimationFrame(tick);
}

async function choosePortrait(button) {
  const request = ++selection;
  const { portrait, shadow, person, pair } = button.dataset;
  if (!cache.has(button)) {
    const sources = [portrait, shadow].map((id) => "/assets/" + id + ".webp");
    const ready = Promise.all([
      fetch("/assets/" + portrait + "-landmarks.json").then((response) => {
        if (!response.ok) throw new Error("Sample unavailable");
        return response.json();
      }),
      ...sources.map((source) => {
        const image = new Image();
        image.src = source;
        return image.decode();
      }),
    ]).then(([landmarks]) => {
      if (landmarks.length !== 68) throw new Error("Incomplete sample");
      const points = landmarks.map(([x, y]) => ({ x: x * canvas.width, y: y * canvas.height }));
      return {
        sources,
        points,
        metrics: measureFace(points),
        ordered: [...points].sort((a, b) => a.y - b.y),
        bounds: [Math.min(...points.map((p) => p.x)), Math.max(...points.map((p) => p.x))],
      };
    }).catch((error) => {
      cache.delete(button);
      throw error;
    });
    cache.set(button, ready);
  }
  const next = await cache.get(button);
  if (request !== selection) return;
  pause();
  selected = button;
  sample = next;
  for (const [i, img] of images.entries()) {
    if (img.getAttribute("src") !== sample.sources[i]) img.src = sample.sources[i];
    img.alt = tr(i ? "{person} in side light, generated edit" : "{person} in even light, generated portrait", { person });
  }
  for (const choice of portraits)
    choice.setAttribute("aria-pressed", String(choice === button));
  for (const [i, lens] of lenses.entries()) {
    const { id, value } = sample.metrics[i];
    lens.querySelector("strong").textContent = measure(id, value);
  }
  pairSample.dataset.sample = pair;
  scorecardSample.dataset.sample = portrait;
  total.textContent = " / " + tr("{count} points", { count: sample.points.length });
  showOverview();
}

async function init() {
  if (!context) return;
  lightingSlider.hidden = true;
  await choosePortrait(portraits[0]);
  started = false;
  count.parentElement.hidden = false;
  progressBar.hidden = false;
  motion.textContent = tr("Play scan");
  motion.hidden = reduced.matches;
  lighting.hidden = false;
  lenses[0].parentElement.hidden = false;
  for (const button of portraits) {
    button.disabled = false;
    button.addEventListener("click", () => {
      pause();
      choosePortrait(button).catch(() => status.textContent = tr("Sample unavailable. Try again."));
    });
  }
  for (const [i, lens] of lenses.entries()) {
    lens.addEventListener("click", () => {
      pause();
      showMetric(sample.metrics[i], true);
    });
  }
  motion.addEventListener("click", () => playing ? pause() : play());
  lighting.addEventListener("click", () => {
    pause();
    if (panel.dataset.view === "lighting") {
      showOverview();
      return;
    }
    mode("lighting");
    highlight("");
    showProgress(-1);
    setLighting(50);
    readout("Same face, different light", "", "Drag across the portrait to see how side shadow changes what’s visible.");
    lightingSlider.focus({ preventScroll: true });
  });
  pairSample.addEventListener("focus", pause);
  scorecardSample.addEventListener("focus", pause);
  reduced.addEventListener("change", () => {
    pause();
    motion.hidden = reduced.matches;
    if (reduced.matches && panel.dataset.view !== "lighting") showOverview();
  });
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting && playing) pause();
    if (entry.isIntersecting && !started && !document.hidden) play();
  }, { threshold: 0.3 });
  observer.observe(stage);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && playing) pause();
  });
}

init().catch(() => {
  // The example photo and the button that runs a sample remain available.
});
