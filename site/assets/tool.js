import { readPhoto, analyze } from "./analysis.js";
import { PhotoIssue } from "./scoring.js";

const select = (id) => document.getElementById(id);
const drop = select("upload"),
  input = select("photo"),
  feedback = select("feedback"),
  report = select("report");
let current = 0,
  inputKind = "",
  observer,
  viewListener,
  visionQueue = Promise.resolve();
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
function clearResult() {
  stopWatching();
  report.hidden = true;
  select("result-picture").replaceChildren();
  select("observations").replaceChildren();
  select("marks").checked = false;
  select("report-figure").classList.remove("marked");
}
function message(text, error = false) {
  feedback.textContent = text;
  feedback.classList.toggle("error", error);
}
function countWhenVisible(heading, run, kind, started) {
  let intersects = false,
    counted = false;
  const check = () => {
    if (
      !intersects ||
      document.visibilityState !== "visible" ||
      run !== current ||
      counted
    )
      return;
    counted = true;
    stopWatching();
    event(kind === "sample" ? "sample_complete" : "test_complete", {
      duration_ms: Math.round(performance.now() - started),
    });
  };
  viewListener = check;
  document.addEventListener("visibilitychange", check);
  observer = new IntersectionObserver((entries) => {
    intersects = entries[0].isIntersecting;
    check();
  });
  observer.observe(heading);
}
function render(canvas, result, kind) {
  canvas.setAttribute("role", "img");
  canvas.setAttribute(
    "aria-label",
    kind === "sample"
      ? "The sample portrait you tested"
      : "Your selected portrait",
  );
  const pic = select("result-picture");
  pic.append(canvas);
  for (const p of result.markers) {
    const dot = document.createElement("i");
    dot.className = "point";
    dot.style.left = p.x * 100 + "%";
    dot.style.top = p.y * 100 + "%";
    pic.append(dot);
  }
  select("result-heading").textContent =
    kind === "sample" ? "Your sample scorecard" : "Your photo scorecard";
  select("band").textContent =
    result.low.toFixed(1) + "–" + result.high.toFixed(1);
  for (const note of result.notes) {
    const item = document.createElement("li"),
      label = document.createElement("span"),
      title = document.createElement("h3"),
      description = document.createElement("p");
    label.textContent = note.title;
    title.textContent = note.value;
    description.textContent = note.text;
    item.append(label, title, description);
    select("observations").append(item);
  }
  report.hidden = false;
}
async function start(getFile, kind, fromResult = false) {
  const previouslyFailed = feedback.classList.contains("error");
  const run = ++current,
    started = performance.now();
  inputKind = kind;
  clearResult();
  if (previouslyFailed && kind === "photo") event("test_retry");
  event(kind === "sample" ? "sample_start" : "test_start");
  drop.setAttribute("aria-busy", "true");
  message("Reading the photo on this device…");
  if (fromResult) drop.scrollIntoView({ block: "center" });
  try {
    const canvas = await readPhoto(await getFile());
    if (run !== current) return;
    message("Checking the face, eye line and lighting…");
    const work = visionQueue.then(() =>
      run === current ? analyze(canvas) : null,
    );
    visionQueue = work.catch(() => {});
    const result = await work;
    if (run !== current) return;
    render(canvas, result, kind);
    message("Scorecard ready.");
    const heading = select("result-heading");
    heading.focus({ preventScroll: true });
    heading.scrollIntoView({ block: "start", behavior: "instant" });
    countWhenVisible(heading, run, kind, started);
  } catch (error) {
    if (run !== current) return;
    const known = error instanceof PhotoIssue;
    message(
      known
        ? error.message
        : "The analysis could not finish on this device. Check your connection to load the tool, then try again.",
      true,
    );
    event(kind === "sample" ? "sample_error" : "test_error", {
      reason: known ? error.code : "engine",
    });
    feedback.focus({ preventScroll: true });
    feedback.scrollIntoView({ block: "nearest" });
  } finally {
    if (run === current) drop.removeAttribute("aria-busy");
  }
}
function chooseFiles(files) {
  if (!files?.length) return;
  if (files.length > 1) {
    ++current;
    clearResult();
    drop.removeAttribute("aria-busy");
    message(
      "Choose one photo at a time. Each scorecard describes a single portrait.",
      true,
    );
    event("test_error", { reason: "multiple_files" });
    return;
  }
  start(() => files[0], "photo");
}
input.addEventListener("change", () => {
  const files = Array.from(input.files);
  input.value = "";
  chooseFiles(files);
});
document.querySelectorAll("[data-sample]").forEach((button) =>
  button.addEventListener("click", () => {
    const sample = button.dataset.sample;
    start(
      async () => {
        const response = await fetch("/assets/" + sample + ".webp");
        if (!response.ok) throw new Error("Sample unavailable");
        return response.blob();
      },
      "sample",
      !drop.contains(button),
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
  depth--;
  if (depth <= 0) {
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
select("marks").addEventListener("change", (e) =>
  select("report-figure").classList.toggle("marked", e.target.checked),
);
select("remove").addEventListener("click", () => {
  ++current;
  clearResult();
  event(inputKind === "sample" ? "sample_clear" : "test_clear");
  message("Photo cleared. You can choose another.");
  input.focus({ preventScroll: true });
  drop.scrollIntoView({ block: "center" });
});
select("replace").addEventListener("click", () => input.click());
