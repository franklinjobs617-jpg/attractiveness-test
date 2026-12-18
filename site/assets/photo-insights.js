import { flags,retakePlan } from "./retake-plan.js";
import { displayDecimal, tr } from "./locale.js";
import { cropRisk, effectiveGoal, nextShot } from "./photo-checks.js";

const select = (id) => document.getElementById(id);

// Small, in-memory details from the original canvas. No encoded image, URL or cache.
function evidenceImage({ canvas, data }, view) {
  const points = data.landmarks.map(({ x, y }) => ({ x: x * canvas.width, y: y * canvas.height }));
  const middle = (set) => ({
    x: set.reduce((n, p) => n + p.x, 0) / set.length,
    y: set.reduce((n, p) => n + p.y, 0) / set.length,
  });
  const eyes = [middle(points.slice(36, 42)), middle(points.slice(42, 48))];
  const nose = points[30];
  const cheeks = eyes.map(({ x, y }) => ({ x: 0.77 * x + 0.23 * nose.x, y: 0.36 * y + 0.64 * nose.y }));
  const focus = middle(view === "light" ? cheeks : eyes);
  const span = Math.hypot(eyes[0].x - eyes[1].x, eyes[0].y - eyes[1].y);
  const crop = document.createElement("canvas");
  crop.width = 192;
  crop.height = 108;
  crop.setAttribute("aria-hidden", "true");
  const ctx = crop.getContext("2d");
  const frame = view === "frame";
  const scale = frame
    ? Math.min(crop.width / canvas.width, crop.height / canvas.height)
    : crop.width / (span * (view === "detail" ? 1.95 : 2.45));
  const ox = crop.width / 2 - (frame ? canvas.width / 2 : focus.x) * scale;
  const oy = crop.height / 2 - (frame ? canvas.height / 2 : focus.y) * scale;
  ctx.drawImage(canvas, ox, oy, canvas.width * scale, canvas.height * scale);
  ctx.strokeStyle = "#f0ff9b";
  ctx.lineWidth = 3;
  ctx.shadowColor = "#171934";
  ctx.shadowBlur = 4;
  if (view === "light") {
    for (const { x, y } of cheeks) {
      ctx.beginPath();
      ctx.arc(x * scale + ox, y * scale + oy, span * scale * 0.095, 0, 2 * Math.PI);
      ctx.stroke();
    }
  } else if (view === "angle") {
    ctx.beginPath();
    ctx.moveTo(0, 54);
    ctx.lineTo(192, 54);
    ctx.setLineDash([5, 5]);
    ctx.strokeStyle = "white";
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = "#f0ff9b";
    ctx.beginPath();
    for (const { x, y } of eyes) ctx.lineTo(x * scale + ox, y * scale + oy);
    ctx.stroke();
  }
  return crop;
}

function qualityRows(item) {
  const c = item.data.checks;
  const contrast = c.difference === 0 ? tr("Both cheek samples are equally bright.")
    : tr(c.dimmer === "left"
      ? "The left patch in the photo is {n}% darker than the right."
      : "The right patch in the photo is {n}% darker than the left.", { n: c.difference });
  const angle = tr("The eye line tilts by {angle}°.", { angle: displayDecimal(c.tilt, 1) });
  return [
    ["light", tr("Lighting"), c.shadow ? tr("Strong side shadow") : tr("Within range"), contrast, c.shadow],
    ["detail", tr("Eye detail"), c.detail ? tr("Enough detail") : tr("Check focus"),
      tr("Look for sharp edges around the eyelids in this crop."), !c.detail],
    ["angle", tr("Angle"), c.turned ? tr("Slight turn") : c.tilted ? tr("Tilt corrected") : tr("Near frontal"),
      angle + (c.turned ? " " + tr("Turn toward the lens.") : ""), c.turned || c.tilted],
    ["frame", tr("Visibility"), c.tight ? tr("Tight crop") : tr("Inside frame"),
      c.tight ? tr("Some face points are close to the edge.") : tr("The face points fit inside the original photo."), c.tight],
  ].map(([view, name, status, text, flag]) => {
    const row = document.createElement("div");
    const label = document.createElement("dt");
    const badge = document.createElement("span");
    const note = document.createElement("dd");
    badge.textContent = status;
    badge.classList.toggle("watch", flag);
    label.append(evidenceImage(item, view), name, badge);
    note.textContent = text;
    row.append(label, note);
    return row;
  });
}

function thumbnails(item, index, pair, square) {
  const row = document.createElement("div");
  const source = item.canvas;
  const side = Math.min(source.width, source.height);
  if (pair) {
    const letter = document.createElement("strong");
    letter.textContent = index ? "B" : "A";
    row.append(letter);
  }
  for (const size of [112, 48, 32]) {
    const frame = document.createElement("figure");
    const image = document.createElement("canvas");
    image.width = image.height = 2 * size;
    image.classList.toggle("round", !square);
    image.style.width = size + "px";
    image.getContext("2d").drawImage(source, (source.width - side) / 2, (source.height - side) / 2,
      side, side, 0, 0, image.width, image.height);
    const label = document.createElement("figcaption");
    label.textContent = size + " px";
    frame.append(image, label);
    row.append(frame);
  }
  return row;
}

function checkProfile(goal) {
  switch (goal) {
    case "recognizable": return tr("Look at 32 px first. Can you still make out the eyes and the outline of the face?");
    case "smile": return tr("Compare the mouth at 112 and 32 px. If the smile disappears, try a closer crop.");
    case "framing": return tr("Check the square edges for distractions. Leave similar space on both sides.");
    case "everyday": return tr("Compare the thumbnail with the original. Does it still look like you on an ordinary day?");
    default: return tr("Start with the smallest circle. Would you recognize this face in a comment thread?");
  }
}

function shootingTip(issue) {
  switch (issue) {
    case "covered": return tr("You marked a hidden feature. Move hair or hands aside, or shift the light to remove glare. Check again before measuring.");
    case "frame": return tr("Step back slightly so the whole chin and both cheeks have room inside the frame.");
    case "focus": return tr("Tap near the eyes to focus, then steady the camera.");
    case "shadow": return tr("The cheek samples differ in brightness. Face a window and keep the same camera distance.");
    case "turn": return tr("One side is less visible. Keep the camera still and turn your face toward the lens.");
    case "tilt": return tr("The eye line is tilted. Level the phone at eye height and keep your head upright.");
    case "crops": return tr("The crops gave different readings. Leave room around your chin and keep the camera distance steady.");
    default: return tr("Keep this light and angle as your reference.");
  }
}

function goalTip(goal) {
  switch (goal) {
    case "recognizable": return tr("Try a closer portrait and check the 32 px view again.");
    case "smile": return tr("Try a second expression with the same framing and compare the smiles.");
    case "framing": return tr("Try a quieter background while keeping the same distance.");
    case "everyday": return tr("Take a relaxed second shot and keep the expression that feels like you.");
    default: return tr("Try a second shot from the same spot to check the readings.");
  }
}

export function setupPhotoInsights() {
  const plan=retakePlan();
  const use = select("report-use");
  const goal = select("report-goal");
  const visibility = select("report-visibility");
  const switcher = select("quality-switch");
  const evidence = select("quality-evidence");
  const sizes = select("profile-sizes");
  const outcome = select("profile-outcome");
  let photos = [], active, answers;

  function paintPlan() {
    const { checks, quality } = photos[active].data;
    const issue = nextShot(checks, visibility.value, quality.caution);
    const prefix = photos.length === 2 ? (active ? "B · " : "A · ") : "";
    select("shot-heading").textContent = prefix + (issue === "ready" ? tr("What to keep") : tr("What to change first"));
    const priority = effectiveGoal(use.value, goal.value);
    select("shot-action").textContent = shootingTip(issue) +
      (issue === "ready" ? " " + goalTip(priority) : "");
    select("visibility-note").textContent = visibility.value === "covered"
      ? tr("You marked an obstruction. Clear it and retake before relying on the measurements.")
      : visibility.value === "clear" ? tr("You confirmed all four features are visible.") : "";
    select("visibility-note").hidden = !visibility.value;
    const action = select("shot-compare");
    action.textContent = photos[0].kind === "sample" ? tr("Test my photo")
      : issue === "ready" ? tr("Compare another photo") : tr("Retake and compare");
    // The existing comparison always retains the latest photo, not a selected older reference.
    action.hidden = photos[0].kind === "photo" && active !== photos.length - 1;
    const rows=photos.map(({canvas,data})=>flags(data.checks,cropRisk(canvas,data.landmarks,priority==="framing")));
    plan.paint(rows,active,photos[0].kind==="photo",issue);
  }

  function paintQuality(index) {
    active = index;
    for (const button of switcher.children)
      button.setAttribute("aria-pressed", String(Number(button.dataset.quality) === active));
    visibility.value = answers[active];
    evidence.replaceChildren(...qualityRows(photos[active]));
    paintPlan();
  }

  function paintProfile() {
    const preference = effectiveGoal(use.value, goal.value);
    const square = preference === "framing";
    const pair = photos.length === 2;
    sizes.replaceChildren(...photos.map((item, i) => thumbnails(item, i, pair, square)));
    const risk = photos.map(({ canvas, data }) => cropRisk(canvas, data.landmarks, square));
    const affected = risk.map((flag, i) => flag ? (i ? "B" : "A") : "").filter(Boolean);
    const label = pair && affected.length ? affected.join(" + ") + " · " : "";
    select("crop-advice").textContent = label + (affected.length
      ? tr("A feature is near or beyond the crop edge. Adjust the crop before choosing.")
      : tr("The eyes, nose, mouth corners and chin fit this centered crop."));
    select("profile-advice").textContent = checkProfile(preference);
    paintPlan();
  }

  function clearOutcome() {
    outcome.hidden = true;
    outcome.textContent = "";
  }

  function clear() {
    plan.clear();
    photos = [];
    answers = [];
    select("visibility-note").textContent = "";
    visibility.value = use.value = goal.value = "";
    clearOutcome();
    for (const field of [evidence, sizes, select("crop-advice"), select("profile-advice"),
      select("shot-heading"), select("shot-action"), select("shot-compare")]) field.replaceChildren();
    switcher.hidden = true;
  }

  function show(items, previous) {
    photos = items;
    answers = photos.map(() => "");
    if (previous) {
      use.value = previous.use;
      goal.value = previous.goal;
      answers[0] = previous.visibility;
    }
    switcher.hidden = photos.length < 2;
    paintQuality(photos.length - 1);
    paintProfile();
  }

  function selection() {
    return { use: use.value, goal: goal.value, visibility: answers?.at(-1) ?? "" };
  }

  function acceptProfile(context, choice) {
    use.value = context.use;
    goal.value = context.goal;
    paintProfile();
    clearOutcome();
    if (choice) {
      outcome.textContent = choice;
      outcome.hidden = false;
    }
  }

  for (const jump of document.querySelectorAll("[data-report-jump]"))
    jump.addEventListener("click", () => {
      const heading = select(jump.dataset.reportJump);
      heading.focus({ preventScroll: true });
      heading.parentElement.scrollIntoView({ behavior: "instant", block: "start" });
    });
  for (const button of switcher.children)
    button.addEventListener("click", () => paintQuality(Number(button.dataset.quality)));
  visibility.addEventListener("change", () => {
    answers[active] = visibility.value;
    paintPlan();
  });
  for (const field of [use, goal]) field.addEventListener("change", () => {
    clearOutcome();
    paintProfile();
  });
  select("shot-compare").addEventListener("click", () =>
    select(photos.length === 2 ? "compare-next" : "replace").click());
  return { show, selection, acceptProfile, clear, clearOutcome };
}
