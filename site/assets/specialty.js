import {tr,swedish} from "./locale.js";
import {enableSeparation,enableSpacing} from "./eye-spacing.js";
enableSpacing(document.getElementById("eye-spacing"));
enableSeparation(document.getElementById("eye-separation"));
const labels={
  "Sample photo":"Exempelbild","Photo only":"Endast foto","Sample results":"Exempelresultat",
  "Your results":"Dina resultat","Inspect the same crop without the measurement lines.":"Se samma utsnitt utan mätlinjer.",
  "Mouth corners":"Mungipor","Nose base":"Näsans bas","Jaw & outline":"Käke och kontur","Brows":"Ögonbryn",
  "Reading landmarks on this device…":"Mäter punkterna på din enhet…","Result ready.":"Resultatet är klart.",
  "Photo cleared.":"Bilden har tagits bort.","Choose one image at a time.":"Välj en bild i taget.",
  "This tool could not finish. Refresh or choose another photo.":"Analysen kunde inte slutföras. Ladda om sidan eller välj en annan bild."
};
function local(value){
  if(!swedish)return value;
  const match=/^Average reflected mismatch for (\d+) pair/.exec(value);
  if(match)return "Genomsnittlig avvikelse efter spegling av "+match[1]+" punktpar, i förhållande till avståndet mellan ögonens mittpunkter.";
  return labels[value]??tr(value);
}
const format=(...args)=>swedish?formatPhotoMetric(...args).replace(".",",").replace("%"," %"):formatPhotoMetric(...args);
import { readPhoto, analyze } from "./analysis.js";
import { PhotoIssue } from "./scoring.js";
import { extraPhotoMetrics, formatPhotoMetric } from "./photo-metrics.js";
import { portrait } from "./portrait.js";

const root = document.getElementById("specialty-tool");
const byId = (id) => document.getElementById(id);
const preview = byId("specialty-preview");
const figure = preview.closest("figure");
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
const action = byId("specialty-action");
const exportPanel = byId("specialty-export");
const views = byId("specialty-views");
const mode = root.dataset.tool;
const smallViewport = window.matchMedia("(max-width: 700px)");
let generation = 0;
let queue = Promise.resolve();

const toolId = { symmetry: "facial_symmetry_test", ratios: "facial_ratio_calculator", mirror: "photo_mirror" }[mode];
function track(event, detail = {}) {
  if (window.fscAnalyticsAllowed !== true) return;
  window.dataLayer ??= [];
  window.dataLayer.push({ event, tool_id: toolId, ...detail });
}

function notice(message, error = false) {
  status.textContent = local(message);
  status.classList.toggle("error", error);
}

function positionMeasurementPreview() {
  if (mode === "mirror") return;
  if (smallViewport.matches && root.classList.contains("has-result")) {
    views.append(figure);
  } else if (figure.parentElement !== root) {
    root.insertBefore(figure, output);
  }
}

smallViewport.addEventListener("change", positionMeasurementPreview);

function drawMeasurement(canvas, assessment, metric, label) {
  const view = portrait(canvas, assessment, metric?.lines);
  view.setAttribute("role", "img");
  view.setAttribute(
    "aria-label",
    metric
      ? swedish ? label+" med markeringar för "+local(metric.label).toLowerCase() : label + " with " + metric.label.toLowerCase() + " overlay"
      : label,
  );
  preview.replaceChildren(view);
}

function makeMirrorPair(source, label) {
  const pair = document.createElement("div");
  pair.className = "mirror-result-pair";
  const scale = Math.min(1, 960 / Math.max(source.width, source.height));
  const panels = ["As saved", "Flipped"].map((title, i) => {
    const panel = document.createElement("div");
    panel.className = "mirror-result-panel";
    const thumbnail = document.createElement("canvas");
    thumbnail.width = Math.max(1, Math.round(source.width * scale));
    thumbnail.height = Math.max(1, Math.round(source.height * scale));
    thumbnail.getContext("2d").drawImage(source, 0, 0, thumbnail.width, thumbnail.height);
    thumbnail.classList.toggle("flipped-view", i === 1);
    thumbnail.setAttribute("role", "img");
    thumbnail.setAttribute("aria-label", label + ", " + title.toLowerCase());
    const heading = document.createElement("strong");
    heading.textContent = title;
    panel.append(heading, thumbnail);
    pair.append(panel);
    return panel;
  });
  preview.replaceChildren(pair);
  return panels;
}

function downloadableView(canvas, flipped, active) {
  const button = document.createElement("button");
  button.className = "button secondary";
  button.type = "button";
  button.textContent = "Download mirrored PNG";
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
    const isFlipped = flipped();
    if (isFlipped) ctx.setTransform(-1, 0, 0, 1, copy.width, 0);
    ctx.drawImage(canvas, 0, 0);
    const name = isFlipped ? "photo-mirror-flipped.png" : "photo-mirror-as-saved.png";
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
  return { row, button };
}

function display(canvas, assessment, kind, active) {
  const label = local(mode === "mirror" ? (kind === "sample" ? "Sample image" : "Your image") : (kind === "sample" ? "Sample photo" : "Your photo"));
  const options = assessment
    ? [
        ...assessment.metrics.filter(({ id }) => mode === "symmetry" ? id === "symmetry" : id !== "symmetry"),
        ...extraPhotoMetrics(mode, assessment, canvas),
      ].map((metric) => ({
        title: metric.label,
        value: format(mode, metric),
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
  const localReadings = options.filter((item) => item.metric);
  if (mode === "ratios" && localReadings.length > 1) options.unshift({
    title: "All measurements",
    metric: { label: "all ratio guides", lines: localReadings.flatMap(({ metric }) => metric.lines) },
    description: "Select a measurement to isolate its guide lines and compare the two crop readings.",
    overview: true,
  });
  if (assessment)
    options.push({
      title: "Photo only",
      description: "Inspect the same crop without the measurement lines.",
    });
  for(const item of options){
    item.title=local(item.title);
    item.description=local(item.description);
  }
  result.textContent = local(kind === "sample" ? "Sample results" : "Your results");
  quality.textContent = assessment
    ? local(assessment.quality.label) + ". " + local(assessment.quality.text)
    : "";
  quality.hidden = !assessment;
  action.hidden = !assessment;
  let priorityIndex = 0;
  if (mode === "symmetry" && localReadings.length > 1) {
    const regions = localReadings.slice(1);
    const cropGap = ({ metric }) => Math.abs(metric.value - metric.alternateValue);
    const largestShift = regions.reduce((a, b) => (cropGap(b) > cropGap(a) ? b : a));
    const largestOffset = regions.reduce((a, b) => (b.metric.value > a.metric.value ? b : a));
    const showShift = cropGap(largestShift) >= 0.005;
    const region = showShift ? largestShift : largestOffset;
    priorityIndex = options.indexOf(region);
    if (swedish) {
      const part=({mouth:"mungiporna",nose:"näsans bas",brows:"ögonbrynen",outline:"käklinjen"})[region.metric.id];
      action.textContent=assessment.quality.caution ? "Ta först ett nytt foto. "+local(assessment.quality.text)+" Titta på området vid "+part+"."
        : "Börja med området vid "+part+". "+(showShift?"Här skiljer sig utsnitten mest åt.":"Här är avvikelsen störst i det första utsnittet.");
    } else action.textContent = assessment.quality.caution
      ? `Retake first. ${assessment.quality.text} On this photo, review ${region.title.toLowerCase()}.`
      : `Start with ${region.title.toLowerCase()}. ${showShift ? "Its reading moved most between crops." : "It has the largest first-crop offset."}`;
  } else if (assessment) {
    action.textContent = assessment.quality.caution
      ? "Retake before comparing ratios. " + assessment.quality.text
      : "Choose a ratio to see its two spans. Compare photos taken from the same height and distance.";
  }
  const mirrorPanels = mode === "mirror" ? makeMirrorPair(canvas, label) : null;
  const download = mirrorPanels ? downloadableView(canvas, () => selected === 1, active) : null;
  const detail = document.createElement("p");
  const crops = document.createElement("p");
  crops.className = "specialty-crops";
  crops.setAttribute("aria-live", "polite");
  let selected = 0;
  const buttons = options.map((item, i) => {
    const button = document.createElement("button");
    button.type = "button";
    button.append(document.createTextNode(item.title));
    if (item.value) {
      const value = document.createElement("strong");
      value.textContent = item.value;
      button.append(" ", value);
    }
    button.addEventListener("click", () => selectView(i));
    return button;
  });
  function activate(index) {
    selected = index;
    buttons.forEach((button, i) =>
      button.setAttribute("aria-pressed", String(index === i)),
    );
    detail.textContent = options[index].description;
    const { metric, overview } = options[index];
    crops.hidden = !metric || !!overview;
    crops.textContent = metric && !overview
      ? `Crop 1: ${format(mode, metric)} · Crop 2: ${format(mode, metric, metric.alternateValue)}`
      : "";
    if(swedish)crops.textContent=crops.textContent.replaceAll("Crop","Utsnitt");
    caption.textContent = `${label} · ${options[index].title}`;
    if (mirrorPanels) {
      mirrorPanels.forEach((panel, i) => panel.classList.toggle("is-current", i === index));
      download.button.textContent = index === 1 ? "Download mirrored PNG" : "Download as-saved PNG";
    } else {
      drawMeasurement(canvas, assessment, metric, label);
    }
  }
  function selectView(index) {
    activate(index);
    if (!mirrorPanels && smallViewport.matches) figure.scrollIntoView({ block: "nearest" });
  }
  const group = document.createElement("div");
  group.className = "specialty-choices";
  group.append(...buttons);
  views.replaceChildren(group, detail, crops);
  if (mirrorPanels) {
    exportPanel.replaceChildren(group, download.row);
    exportPanel.hidden = false;
    views.replaceChildren(detail);
  }
  root.classList.add("has-result");
  positionMeasurementPreview();
  activate(mode === "mirror" ? 1 : 0);
  output.hidden = false;
  proof.hidden = true;
  result.focus({ preventScroll: true });
  const destination = mirrorPanels ? preview : result;
  destination.scrollIntoView({ block: "nearest" });
  if (mode === "symmetry" && priorityIndex) {
    const jump = document.createElement("button");
    jump.className = "text-button";
    jump.type = "button";
    jump.textContent = (swedish ? "Visa " : "Show ") + options[priorityIndex].title.toLowerCase();
    jump.addEventListener("click", () => {
      buttons[priorityIndex].focus({ preventScroll: true });
      selectView(priorityIndex);
    });
    action.after(jump);
    jump.id = "specialty-region-jump";
  }
}

function clearView() {
  root.classList.remove("has-result");
  positionMeasurementPreview();
  byId("specialty-region-jump")?.remove();
  exportPanel.replaceChildren();
  exportPanel.hidden = true;
  action.hidden = true;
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
sample.disabled = false;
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
