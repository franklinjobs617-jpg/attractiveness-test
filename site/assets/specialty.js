import { readPhoto, analyze } from "./analysis.js";
import { PhotoIssue } from "./scoring.js";
import { extraPhotoMetrics, formatPhotoMetric } from "./photo-metrics.js";
import { portrait } from "./portrait.js";

const root = document.getElementById("specialty-tool");
const byId = (id) => document.getElementById(id);
const preview = byId("specialty-preview");
const originalExample = preview.firstElementChild;
const file = byId("specialty-file");
const sample = byId("specialty-sample");
const status = byId("specialty-status");
const output = byId("specialty-output");
const result = byId("specialty-result");
const caption = byId("specialty-caption");
const exampleCaption = caption.textContent;
const proof = byId("specialty-proof");
const quality = byId("specialty-quality");
const views = byId("specialty-views");
const mode = root.dataset.tool;
let generation = 0;
let queue = Promise.resolve();

const toolId = { symmetry: "facial_symmetry_test", ratios: "facial_ratio_calculator", mirror: "photo_mirror" }[mode];
function track(event, detail = {}) {
  window.dataLayer ??= [];
  window.dataLayer.push({ event, tool_id: toolId, ...detail });
}

function notice(message, error = false) {
  status.textContent = message;
  status.classList.toggle("error", error);
}

function draw(canvas, assessment, metric, flipped, label) {
  if (assessment) {
    const view = portrait(canvas, assessment, metric?.lines);
    view.setAttribute("role", "img");
    view.setAttribute(
      "aria-label",
      metric
        ? label + " with " + metric.label.toLowerCase() + " overlay"
        : label,
    );
    preview.replaceChildren(view);
  } else {
    canvas.classList.toggle("flipped-view", flipped);
    canvas.setAttribute("role", "img");
    canvas.setAttribute(
      "aria-label",
      label + (flipped ? ", horizontally flipped" : ", as saved"),
    );
    preview.replaceChildren(canvas);
  }
}

function downloadableView(canvas, flipped, active) {
  const button = document.createElement("button");
  button.className = "button secondary";
  button.type = "button";
  button.textContent = "Download this view as PNG";
  const dimensions = document.createElement("small");
  dimensions.textContent = `${canvas.width} × ${canvas.height} px · PNG output`;
  const row = document.createElement("div");
  row.className = "specialty-download";
  const feedback = document.createElement("small");
  feedback.setAttribute("role", "status");
  feedback.hidden = true;
  row.append(button, dimensions, feedback);
  button.addEventListener("click", () => {
    feedback.hidden = true;
    const copy = document.createElement("canvas");
    copy.width = canvas.width;
    copy.height = canvas.height;
    const ctx = copy.getContext("2d");
    if (flipped()) ctx.setTransform(-1, 0, 0, 1, copy.width, 0);
    ctx.drawImage(canvas, 0, 0);
    const name = flipped() ? "photo-mirror-flipped.png" : "photo-mirror-as-saved.png";
    button.disabled = true;
    copy.toBlob((blob) => {
      if (active !== generation) return;
      button.disabled = false;
      if (!blob) {
        feedback.textContent = "The PNG could not be created. Try downloading again.";
        feedback.hidden = false;
        return;
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = name;
      row.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      track("photo_download", { output_format: "png" });
    }, "image/png");
  });
  return row;
}

function display(canvas, assessment, kind, active) {
  const label = mode === "mirror" ? (kind === "sample" ? "Sample image" : "Your image") : (kind === "sample" ? "Sample photo" : "Your photo");
  const options = assessment
    ? [
        ...assessment.metrics.filter(({ id }) => mode === "symmetry" ? id === "symmetry" : id !== "symmetry"),
        ...extraPhotoMetrics(mode, assessment, canvas),
      ].map((metric) => ({
        title: metric.label,
        value: formatPhotoMetric(mode, metric),
        metric,
        description: metric.text,
      }))
    : [
        {
          title: "As saved",
          description: "The file’s original left-to-right orientation.",
        },
        {
          title: "Flipped",
          description: "The same image reversed horizontally.",
        },
      ];
  if (assessment)
    options.push({
      title: "Photo only",
      description: "Inspect the same crop without the measurement lines.",
    });
  result.textContent = kind === "sample" ? "Sample results" : "Your results";
  quality.textContent = assessment
    ? assessment.quality.label + ". " + assessment.quality.text
    : "";
  quality.hidden = !assessment;
  const detail = document.createElement("p");
  const crops = document.createElement("p");
  crops.className = "specialty-crops";
  crops.setAttribute("aria-live", "polite");
  let selected = 0;
  const buttons = options.map((item, i) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = item.title + (item.value ? " · " + item.value : "");
    button.addEventListener("click", () => activate(i));
    return button;
  });
  function activate(index) {
    selected = index;
    buttons.forEach((button, i) =>
      button.setAttribute("aria-pressed", String(index === i)),
    );
    detail.textContent = options[index].description;
    const metric = options[index].metric;
    crops.hidden = !metric;
    crops.textContent = metric
      ? `First crop ${formatPhotoMetric(mode, metric)} · Second crop ${formatPhotoMetric(mode, metric, metric.alternateValue)}`
      : "";
    caption.textContent = `${label} · ${options[index].title}`;
    draw(
      canvas,
      assessment,
      options[index].metric,
      mode === "mirror" && index === 1,
      label,
    );
  }
  const group = document.createElement("div");
  group.className = "specialty-choices";
  group.append(...buttons);
  views.replaceChildren(group, detail, crops);
  if (mode === "mirror") views.append(downloadableView(canvas, () => selected === 1, active));
  activate(mode === "mirror" ? 1 : 0);
  output.hidden = false;
  proof.hidden = true;
  result.focus({ preventScroll: true });
  preview.scrollIntoView({ block: "nearest" });
}

function clearView() {
  preview.replaceChildren(originalExample);
  caption.textContent = exampleCaption;
  proof.hidden = false;
  views.replaceChildren();
  quality.textContent = "";
  output.hidden = true;
}

function run(read, kind) {
  const active = ++generation;
  const start = performance.now();
  const eventPrefix = kind === "sample" ? "sample" : "test";
  track(eventPrefix + "_start");
  clearView();
  root.setAttribute("aria-busy", "true");
  notice(
    mode === "mirror"
      ? "Opening the photo…"
      : "Reading landmarks on this device…",
  );
  queue = queue
    .catch(() => {})
    .then(async () => {
      if (active !== generation) return;
      try {
        const image = await readPhoto(await read(), mode === "mirror" ? { preserveImage: true } : undefined);
        if (active !== generation) return;
        const assessment = mode === "mirror" ? null : await analyze(image);
        if (active !== generation) return;
        display(image, assessment, kind, active);
        notice("Result ready.");
        track(eventPrefix + "_complete", { duration_ms: Math.round(performance.now() - start) });
      } catch (error) {
        if (active !== generation) return;
        notice(
          error instanceof PhotoIssue
            ? error.message
            : "This tool could not finish. Refresh or choose another photo.",
          true,
        );
        status.focus();
        track(eventPrefix + "_error", { reason: error instanceof PhotoIssue ? error.code : "engine" });
      } finally {
        if (active === generation) root.removeAttribute("aria-busy");
      }
    });
}
file.addEventListener("change", () => {
  const image = file.files[0];
  file.value = "";
  if (image) run(() => image, "photo");
});
const drop = byId("specialty-drop");
drop.addEventListener("dragover", (event) => event.preventDefault());
drop.addEventListener("drop", (event) => {
  event.preventDefault();
  const files = event.dataTransfer.files;
  if (files.length === 1) run(() => files[0], "photo");
  else if (files.length > 1) notice("Choose one image at a time.", true);
});
sample.addEventListener("click", () =>
  run(async () => {
    const response = await fetch(mode === "mirror" ? "/assets/results/mirror-example.png" : "/assets/studio.webp");
    if (!response.ok) throw Error("Sample unavailable");
    return response.blob();
  }, "sample"),
);
byId("specialty-clear").addEventListener("click", () => {
  generation++;
  root.removeAttribute("aria-busy");
  clearView();
  notice("Photo cleared.");
  file.focus();
});

if (mode === "mirror") {
  window.addEventListener("paste", (event) => {
    const images = [...(event.clipboardData?.files ?? [])].filter((item) => item.type.startsWith("image/"));
    if (images.length !== 1) return;
    event.preventDefault();
    run(() => images[0], "photo");
  });
}
