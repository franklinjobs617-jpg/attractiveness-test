import { readPhoto, analyze } from "./analysis.js";
import { describeValue, PhotoIssue } from "./scoring.js";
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
const quality = byId("specialty-quality");
const views = byId("specialty-views");
const mode = root.dataset.tool;
let generation = 0;
let queue = Promise.resolve();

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

function display(canvas, assessment, kind) {
  const label = kind === "sample" ? "Sample photo" : "Your photo";
  const options = assessment
    ? assessment.metrics
        .filter((metric) =>
          mode === "symmetry"
            ? metric.id === "symmetry"
            : metric.id !== "symmetry",
        )
        .map((metric) => ({
          title: metric.label,
          value: describeValue(metric.id, metric.value),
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
  if (mode === "symmetry")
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
  const buttons = options.map((item, i) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = item.title + (item.value ? " · " + item.value : "");
    button.addEventListener("click", () => activate(i));
    return button;
  });
  function activate(index) {
    buttons.forEach((button, i) =>
      button.setAttribute("aria-pressed", String(index === i)),
    );
    detail.textContent = options[index].description;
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
  views.replaceChildren(group, detail);
  activate(0);
  output.hidden = false;
  result.focus({ preventScroll: true });
}

function run(read, kind) {
  const active = ++generation;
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
        const image = await readPhoto(await read());
        if (active !== generation) return;
        const assessment = mode === "mirror" ? null : await analyze(image);
        if (active !== generation) return;
        display(image, assessment, kind);
        notice("Result ready.");
      } catch (error) {
        if (active !== generation) return;
        notice(
          error instanceof PhotoIssue
            ? error.message
            : "This tool could not finish. Refresh or choose another photo.",
          true,
        );
        status.focus();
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
sample.addEventListener("click", () =>
  run(async () => {
    const response = await fetch("/assets/studio.webp");
    if (!response.ok) throw Error("Sample unavailable");
    return response.blob();
  }, "sample"),
);
byId("specialty-clear").addEventListener("click", () => {
  generation++;
  root.removeAttribute("aria-busy");
  preview.replaceChildren(originalExample);
  views.replaceChildren();
  quality.textContent = "";
  output.hidden = true;
  notice("Photo cleared.");
  file.focus();
});
