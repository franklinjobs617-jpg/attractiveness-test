const stage = document.querySelector("#scan-stage");
const canvas = document.querySelector("#scan-overlay");
const replay = document.querySelector("#replay-scan");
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

async function enable() {
  if (!context) return;
  const response = await fetch("/assets/studio-landmarks.json");
  if (!response.ok) return;
  const points = await response.json();
  if (points.length !== 68) return;

  const play = () => {
    cancelAnimationFrame(frame);
    if (reduced.matches) {
      stage.classList.remove("scanning");
      draw(points, 1);
      status.textContent = "Sample scorecard";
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
        status.textContent = "Sample scorecard";
      }
    };
    frame = requestAnimationFrame(tick);
  };
  draw(points, 1);
  replay.hidden = false;
  replay.addEventListener("click", play);
  reduced.addEventListener("change", () => {
    cancelAnimationFrame(frame);
    stage.classList.remove("scanning");
    draw(points, 1);
    status.textContent = "Sample scorecard";
  });
  const observer = new IntersectionObserver(
    (entries) => {
      if (!entries[0].isIntersecting) return;
      observer.disconnect();
      play();
    },
    { threshold: 0.2 },
  );
  observer.observe(stage);
}
enable().catch(() => {
  /* The original portrait and real sample readings remain visible. */
});
