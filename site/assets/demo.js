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

async function enable() {
  if (!context) return;
  const response = await fetch(
    "/assets/" + panel.dataset.demo + "-landmarks.json",
  );
  if (!response.ok) return;
  const points = await response.json();
  if (points.length !== 68) return;

  const metrics = measureFace(
    points.map(([x, y]) => ({ x: x * canvas.width, y: y * canvas.height })),
  );
  function resetLens() {
    viewButtons.forEach((button) =>
      button.setAttribute("aria-pressed", "false"),
    );
    explanation.textContent =
      "Select a reading to see its lines on the original portrait.";
  }
  function showMeasurements() {
    panel.dataset.view = "measurements";
    canvas.hidden = false;
    lightingSlider.hidden = true;
    showLighting.hidden = false;
  }
  showLighting.addEventListener("click", () => {
    cancelAnimationFrame(frame);
    stage.classList.remove("scanning");
    status.textContent = "Face balance range";
    resetLens();
    canvas.hidden = true;
    lightingSlider.hidden = false;
    panel.dataset.view = "lighting";
    showLighting.hidden = true;
    lightingSlider.focus({ preventScroll: true });
  });
  for (const button of viewButtons)
    button.addEventListener("click", () => {
      showMeasurements();
      cancelAnimationFrame(frame);
      stage.classList.remove("scanning");
      viewButtons.forEach((other) =>
        other.setAttribute("aria-pressed", String(other === button)),
      );
      status.textContent = "Face balance range";
      explanation.textContent = lensNotes[button.dataset.lens];
      drawLens(metrics.find((metric) => metric.id === button.dataset.lens));
    });
  const play = () => {
    showMeasurements();
    resetLens();
    cancelAnimationFrame(frame);
    if (reduced.matches) {
      stage.classList.remove("scanning");
      draw(points, 1);
      status.textContent = "Face balance range";
      return;
    }
    stage.classList.remove("scanning");
    void stage.offsetWidth;
    stage.classList.add("scanning");
    status.textContent = "Mapping landmarks";
    const start = performance.now();
    const tick = (now) => {
      const progress = Math.min(1, (now - start) / duration);
      draw(points, progress);
      if (progress < 1) frame = requestAnimationFrame(tick);
      else {
        stage.classList.remove("scanning");
        status.textContent = "Face balance range";
      }
    };
    frame = requestAnimationFrame(tick);
  };
  draw(points, 1);
  replay.hidden = false;
  viewButtons.forEach((button) => (button.disabled = false));
  replay.addEventListener("click", play);
  reduced.addEventListener("change", () => {
    cancelAnimationFrame(frame);
    stage.classList.remove("scanning");
    const selected = viewButtons.find(
      (button) => button.getAttribute("aria-pressed") === "true",
    );
    if (selected)
      drawLens(metrics.find((metric) => metric.id === selected.dataset.lens));
    else draw(points, 1);
    status.textContent = "Face balance range";
  });
}
enable().catch(() => {
  /* The original portrait and real sample readings remain visible. */
});

function enableSlider(slider, surface, label) {
  function update() {
    surface.style.setProperty("--split", slider.value + "%");
    slider.setAttribute(
      "aria-valuetext",
      slider.value + "% " + label + " shown",
    );
  }
  slider.addEventListener("input", update);
  slider.disabled = false;
  update();
}
enableSlider(lightingSlider, stage, "side light");
enableSlider(
  document.querySelector("#retake-slider"),
  document.querySelector("#retake-picture"),
  "studio light",
);
