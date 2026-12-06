import { measureFace } from "./scoring.js";
const stage = document.querySelector("#scan-stage");
const canvas = document.querySelector("#scan-overlay");
const replay = document.querySelector("#show-landmarks");
const status = document.querySelector("#scan-label");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const context = canvas.getContext("2d");
const duration = 1450;
let frame;
const contours = [
  [0, 16, false],
  [17, 21, false],
  [22, 26, false],
  [27, 30, false],
  [31, 35, false],
  [36, 41, true],
  [42, 47, true],
  [48, 59, true],
  [60, 67, true],
];

function draw(points, progress) {
  const w = canvas.width,
    h = canvas.height;
  context.clearRect(0, 0, w, h);
  const revealed = Math.round(points.length * Math.min(1, progress * 1.7));
  context.lineWidth = 2.1;
  context.lineJoin = "round";
  context.lineCap = "round";
  context.shadowColor = "#171330";
  context.shadowBlur = 3;
  if (progress > 0.4) {
    const alpha = Math.min(0.94, (progress - 0.4) * 2.5);
    context.strokeStyle = "rgba(231,220,255," + alpha + ")";
    for (const [start, last, closed] of contours) {
      const end = Math.min(last, revealed - 1);
      if (end <= start) continue;
      context.beginPath();
      for (let i = start; i <= end; i++) {
        const [x, y] = points[i];
        if (i === start) context.moveTo(x * w, y * h);
        else context.lineTo(x * w, y * h);
      }
      if (closed && end === last) context.closePath();
      context.stroke();
    }
    context.beginPath();
    context.setLineDash([6, 7]);
    for (const [index, point] of [points[27], points[8]].entries()) {
      const [x, y] = point;
      if (index === 0) context.moveTo(x * w, y * h);
      else context.lineTo(x * w, y * h);
    }
    context.strokeStyle = "rgba(255,216,161," + alpha + ")";
    context.stroke();
    context.setLineDash([]);
  }
  context.fillStyle = "#e6fbba";
  for (const [x, y] of points.slice(0, revealed)) {
    context.beginPath();
    context.arc(x * w, y * h, 3.1, 0, Math.PI * 2);
    context.fill();
  }
  context.shadowBlur = 0;
}

const panel = document.querySelector(".portrait-study");
const showLighting = document.querySelector("#show-lighting");
const lightingSlider = document.querySelector("#hero-lighting-slider");
const motion = document.querySelector("#study-motion");
const portraits = [...panel.querySelectorAll("[data-portrait]")];
const studyImages = [
  panel.querySelector(".study-original"),
  panel.querySelector(".study-shadow"),
];
const singleSample = document.querySelector("#try-hero-sample");
const pairSample = document.querySelector("#measure-hero-pair");
const explanation = document.querySelector("#scan-description");
const viewButtons = [...panel.querySelectorAll("[data-lens]")];
const lensNotes = {
  symmetry:
    "Follow the centerline and the pairs across the brows, nose, mouth and jaw.",
  spacing:
    "Compare the gap between the inner eye corners with the width of each eye.",
  proportion:
    "Read the nose-to-mouth share of the full distance from the nose to the chin.",
};

function drawLens(metric) {
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.lineCap = "round";
  for (const [i, line] of metric.lines.entries()) {
    context.beginPath();
    for (const [j, point] of line.entries()) {
      if (j === 0) context.moveTo(point.x, point.y);
      else context.lineTo(point.x, point.y);
    }
    context.strokeStyle = "#1d204a";
    context.lineWidth = 6;
    context.stroke();
    context.strokeStyle = i === 0 ? "#fff2b8" : "#e0dbff";
    context.lineWidth = 3;
    context.stroke();
    for (const p of line) {
      context.beginPath();
      context.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
      context.fillStyle = context.strokeStyle;
      context.fill();
    }
  }
}

function enableSlider(slider, surface, label) {
  function set(value, announce = true) {
    slider.value = String(value);
    surface.style.setProperty("--split", slider.value + "%");
    if (announce)
      slider.setAttribute(
        "aria-valuetext",
        slider.value + "% " + label + " shown",
      );
  }
  slider.addEventListener("input", () => set(slider.value));
  slider.disabled = false;
  set(slider.value);
  return set;
}

const setLighting = enableSlider(lightingSlider, stage, "side light");
enableSlider(
  document.querySelector("#retake-slider"),
  document.querySelector("#retake-picture"),
  "studio light",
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

async function enable() {
  if (!context) return;
  const loaded = new Map();
  let current = portraits[0];
  let selection = 0;
  let demoRun = 0;
  let demoPlaying = false;
  let hasStarted = false;
  let points, metrics;

  function load(choice) {
    if (!loaded.has(choice)) {
      const { portrait, shadow } = choice.dataset;
      const sources = [portrait, shadow].map((id) => "/assets/" + id + ".webp");
      const ready = Promise.all([
        fetch("/assets/" + portrait + "-landmarks.json").then((response) => {
          if (!response.ok) throw new Error("Sample points unavailable");
          return response.json();
        }),
        ...sources.map((source) => {
          const photo = new Image();
          photo.src = source;
          return photo.decode();
        }),
      ])
        .then(([landmarks]) => {
          if (landmarks.length !== 68)
            throw new Error("Sample points incomplete");
          return { landmarks, sources };
        })
        .catch((error) => {
          loaded.delete(choice);
          throw error;
        });
      loaded.set(choice, ready);
    }
    return loaded.get(choice);
  }

  function resetLens() {
    viewButtons.forEach((button) =>
      button.setAttribute("aria-pressed", "false"),
    );
    status.textContent = "Face balance range";
    explanation.textContent =
      "Select a reading to see its lines on the original portrait.";
  }

  function mode(view) {
    panel.dataset.view = view;
    canvas.hidden = view === "lighting";
    lightingSlider.hidden = view === "measurements";
    showLighting.hidden = view !== "measurements";
  }

  function stopDemo() {
    hasStarted = true;
    ++demoRun;
    ++selection;
    demoPlaying = false;
    motion.textContent = "Play demo";
    if (panel.dataset.view === "demo") {
      mode("lighting");
      setLighting(lightingSlider.value);
      draw(points, 1);
    }
  }

  async function selectPortrait(choice) {
    const active = ++selection;
    const { landmarks, sources } = await load(choice);
    if (active !== selection) return false;
    const { person, portrait, pair } = choice.dataset;
    current = choice;
    points = landmarks;
    metrics = measureFace(
      points.map(([x, y]) => ({ x: x * canvas.width, y: y * canvas.height })),
    );
    studyImages.forEach((img, i) => {
      if (img.getAttribute("src") !== sources[i]) img.src = sources[i];
      img.alt =
        person +
        (i
          ? " in side light, generated lighting edit"
          : " in even light, generated sample portrait");
    });
    portraits.forEach((button) =>
      button.setAttribute("aria-pressed", String(button === choice)),
    );
    document.querySelector("#study-band").textContent = choice.dataset.score;
    viewButtons.forEach((button) => {
      button.querySelector("strong").textContent =
        choice.dataset[button.dataset.lens];
    });
    singleSample.dataset.sample = portrait;
    singleSample.dataset.label = person;
    pairSample.dataset.sample = pair;
    resetLens();
    cancelAnimationFrame(frame);
    mode("lighting");
    setLighting(56);
    draw(points, 1);
    return true;
  }

  function sweep(run) {
    const start = performance.now();
    return new Promise((done) => {
      function tick(now) {
        if (demoRun !== run) return done();
        const progress = Math.min(1, (now - start) / 2950);
        const travel = Math.sin(progress * 2 * Math.PI);
        setLighting(Math.round((56 - 38 * travel) / 2) * 2, false);
        draw(points, Math.max(0, (progress - 0.13) / 0.6));
        if (progress < 1) requestAnimationFrame(tick);
        else done();
      }
      requestAnimationFrame(tick);
    });
  }

  async function playDemo() {
    if (demoPlaying || reduced.matches) return;
    hasStarted = true;
    demoPlaying = true;
    const run = ++demoRun;
    motion.textContent = "Pause demo";
    cancelAnimationFrame(frame);
    try {
      for (const choice of [
        current,
        ...portraits.filter((button) => button !== current),
      ]) {
        if (!(await selectPortrait(choice)) || demoRun !== run) return;
        mode("demo");
        await sweep(run);
        if (demoRun !== run) return;
      }
    } finally {
      if (demoRun === run) stopDemo();
    }
  }

  function playLandmarks() {
    stopDemo();
    cancelAnimationFrame(frame);
    resetLens();
    mode("measurements");
    if (reduced.matches) return draw(points, 1);
    status.textContent = "Mapping landmarks";
    const start = performance.now();
    function tick(now) {
      const progress = Math.min(1, (now - start) / duration);
      draw(points, progress);
      if (progress < 1) frame = requestAnimationFrame(tick);
      else status.textContent = "Face balance range";
    }
    frame = requestAnimationFrame(tick);
  }

  await selectPortrait(current);
  replay.hidden = false;
  motion.hidden = reduced.matches;
  motion.textContent = "Play demo";
  portraits.forEach((button) => {
    button.disabled = false;
    button.addEventListener("click", () => {
      stopDemo();
      if (button === current) {
        mode("lighting");
        resetLens();
        cancelAnimationFrame(frame);
        return;
      }
      selectPortrait(button).catch(() => {
        document.querySelector("#portrait-status").textContent =
          "Sample unavailable. Try again.";
      });
    });
  });
  for (const button of viewButtons) {
    button.disabled = false;
    button.addEventListener("click", () => {
      stopDemo();
      cancelAnimationFrame(frame);
      mode("measurements");
      resetLens();
      button.setAttribute("aria-pressed", "true");
      explanation.textContent = lensNotes[button.dataset.lens];
      drawLens(metrics.find((metric) => metric.id === button.dataset.lens));
    });
  }
  showLighting.addEventListener("click", () => {
    cancelAnimationFrame(frame);
    mode("lighting");
    resetLens();
    lightingSlider.focus({ preventScroll: true });
  });
  replay.addEventListener("click", playLandmarks);
  for (const control of [lightingSlider, singleSample, pairSample]) {
    control.addEventListener("pointerdown", stopDemo);
    control.addEventListener("focus", stopDemo);
  }
  motion.addEventListener("click", () => {
    if (demoPlaying) stopDemo();
    else playDemo().catch(stopDemo);
  });
  reduced.addEventListener("change", () => {
    stopDemo();
    motion.hidden = reduced.matches;
    if (reduced.matches && panel.dataset.view === "measurements") {
      cancelAnimationFrame(frame);
      const lens = viewButtons.find(
        (button) => button.getAttribute("aria-pressed") === "true",
      );
      if (lens)
        drawLens(metrics.find((metric) => metric.id === lens.dataset.lens));
      else draw(points, 1);
      status.textContent = "Face balance range";
    }
  });
  const observer = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) {
        if (demoPlaying) stopDemo();
      } else if (!hasStarted && !reduced.matches && !document.hidden) {
        playDemo().catch(stopDemo);
      }
    },
    { threshold: 0.3 },
  );
  observer.observe(stage);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && demoPlaying) stopDemo();
  });
}
enable().catch(() => {
  /* The initial portrait comparison remains usable. */
});
