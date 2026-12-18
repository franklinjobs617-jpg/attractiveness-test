import { effectiveGoal } from "./photo-checks.js";
import { tr } from "./locale.js";
import { readPhoto } from "./analysis.js";
import { PhotoIssue } from "./scoring.js";
import { reportEvent, feedbackText } from "./report-events.js";

const select = (id) => document.getElementById(id);

function nextStep(goal) {
  const advice = {
    recognizable: tr("Compare both as small circles. Move the crop until your eyes and chin are visible."),
    smile: tr("Switch to small circles and check if the smile is still easy to see."),
    framing: tr("Try a square crop with both eyes visible and fewer distractions around the face."),
    everyday: tr("Look at both as original photos. If neither feels like you, try a new photo in soft light with a relaxed expression."),
  };
  return advice[goal] ?? tr("Try a small circular crop on both, or take one new shot in soft light at eye level.");
}

export function setupProfileCompare(getPhotos, loadSample, report) {
  const dialog = select("profile-dialog");
  if (!dialog?.showModal) return () => {};
  const review = select("profile-review");
  const evidence = select("profile-evidence");
  const tip = select("profile-tip");
  const compare = select("profile-choice");
  const pick = select("profile-pick");
  const use = select("profile-use");
  const goal = select("profile-goal");
  const thumbnail = select("profile-thumbnail");
  const thumbnailSize = select("profile-thumbnail-size");
  const confirmed = select("profile-confirmed");
  const clearPhotos = select("profile-clear");
  const help = select("profile-help");
  const picks = [...pick.querySelectorAll("[data-pick]")];
  const slots = [...dialog.querySelectorAll(".profile-slot")].map((panel) => ({
    picture: panel.querySelector(".profile-picture"),
    input: panel.querySelector('input[type="file"]'),
    checks: [...panel.querySelectorAll('input[type="checkbox"]')],
    fieldset: panel.querySelector(".profile-checks"),
    crop: panel.querySelector(".profile-crop"),
    sliders: [...panel.querySelectorAll("[data-crop]")],
    status: panel.querySelector(".profile-file-status"),
    request: 0,
    loading: false,
  }));
  let lab, personal, sampleLink = false;
  // Loading optional analytics must not interrupt the scoring tool. Queue only
  // fixed operation names and a source category while the module is loading.
  const metrics = import("./profile-lab/metrics.js")
    .then(({ comparisonMetrics }) => comparisonMetrics()).catch(() => null);
  const mark = name => metrics.then(m => m?.mark(name));
  function trackPair(disabled) {
    const kind = source;
    if (disabled) metrics.then(m => m?.reset());
    else if (dialog.open) metrics.then(m => m?.ready(kind));
  }
  let choice, source, decisionRecorded, helpRecorded, openedFromReport;
  const context = () => source ? { kind: source, mode: "comparison" } : null;
  const size = () => dialog.querySelector('[name="profile-size"]:checked').value;

  function setChoice(value) {
    choice = value;
    for (const button of picks)
      button.setAttribute("aria-pressed", String(button.dataset.pick === value));
    compare.textContent = value === "neither" ? tr("See how to retake") : tr("Compare my checks");
  }

  function resetDecision() {
    personal?.sync();
    const disabled = slots.some((slot) => slot.loading || !slot.image);
    trackPair(disabled);
    compare.disabled = pick.disabled = disabled;
    clearPhotos.disabled = !slots.some((slot) => slot.image || slot.loading);
    review.hidden = help.hidden = true;
    select("profile-pick-label").textContent = tr("What’s your first choice?");
    confirmed.textContent = "";
    evidence.replaceChildren();
    tip.textContent = "";
    select("profile-next").textContent = "";
  }

  function draw(slot, index) {
    slot.picture.replaceChildren();
    const mode = size();
    slot.picture.dataset.size = mode;
    slot.picture.style.setProperty("--thumb-size", thumbnail.value + "px");
    slot.crop.hidden = !slot.image || mode === "original";
    if (!slot.image) return;
    const { width, height } = slot.image;
    const side = Math.min(width, height);
    const [x, y] = slot.sliders.map(({ value }) => Number(value) / 100);
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 512 / Math.max(width, height));
    canvas.width = mode === "original" ? Math.round(width * scale) : 224;
    canvas.height = mode === "original" ? Math.round(height * scale) : 224;
    const context = canvas.getContext("2d");
    if (mode === "original") context.drawImage(slot.image, 0, 0, canvas.width, canvas.height);
    else context.drawImage(slot.image, (width - side) * x, (height - side) * y, side, side, 0, 0, 224, 224);
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", index ? tr("Candidate photo B") : tr("Candidate photo A"));
    slot.picture.append(canvas);
  }

  function setPhoto(slot, image, quality, index) {
    slot.image = image;
    slot.quality = quality;
    slot.input.value = "";
    for (const check of slot.checks) check.checked = false;
    for (const slider of slot.sliders) slider.value = "50";
    slot.crop.open = false;
    slot.fieldset.disabled = !image;
    draw(slot, index);
  }

  async function replace(index, load) {
    const slot = slots[index];
    const request = ++slot.request;
    slot.loading = true;
    setChoice(null);
    setPhoto(slot, null, null, index);
    slot.status.textContent = tr("Opening photo…");
    resetDecision();
    try {
      const image = await readPhoto(await load());
      if (!dialog.open || request !== slot.request) return;
      setPhoto(slot, image, null, index);
      slot.status.textContent = tr("Photo ready.");
    } catch (error) {
      if (!dialog.open || request !== slot.request) return;
      slot.status.textContent = error instanceof PhotoIssue
        ? tr(error.message)
        : tr("This photo couldn’t be opened. Choose another photo.");
    } finally {
      if (dialog.open && request === slot.request) {
        slot.loading = false;
        resetDecision();
      }
    }
  }

  function confirmChoice() {
    confirmed.textContent = choice === "a" || choice === "b"
      ? tr("Your choice is photo {side}.", { side: choice.toUpperCase() })
      : choice === "neither" ? tr("You kept neither photo.") : tr("You left the choice open.");
    if (openedFromReport) {
      report.clearOutcome();
      const originals = getPhotos();
      const samePair = originals.length === 2 && originals.every(({ canvas }, i) => slots[i].image === canvas);
      // Never label a replacement or a demo as one of the measured A/B photos.
      let summary = "";
      if (samePair) summary = confirmed.textContent;
      else if (originals.length === 1 && slots[0].image === originals[0].canvas) {
        summary = choice === "a" ? tr("You chose the photo measured here.")
          : choice === "b" ? tr("You chose the other photo. Only the first one was measured here.")
            : confirmed.textContent;
      }
      if (summary) report.acceptProfile({ use: use.value, goal: goal.value }, summary);
    }
    help.hidden = false;
    if (choice === "a" || choice === "b") mark("photo_choice_confirmed");
    if (!decisionRecorded) {
      decisionRecorded = true;
      reportEvent("profile_decision", context(), {
        outcome: choice === "a" || choice === "b" ? "decided" : choice ?? "undecided",
      });
    }
  }

  function showNextStep(preferred) {
    const retake = tr("Face a window, hold the camera at eye level and check that both eyes are lit before you shoot.");
    select("profile-next").textContent = choice === "neither"
      ? [retake, preferred ? nextStep(preferred) : ""].filter(Boolean).join(" ")
      : nextStep(preferred);
  }

  function showEvidence() {
    const preferred = effectiveGoal(use.value, goal.value);
    const checks = slots.map((slot) => slot.checks.filter((check) => check.checked));
    const selection = checks.map((items) => items.some((check) => check.value === preferred));
    const total = checks.map((items) => items.length);
    const leaveOpen = !preferred || selection[0] === selection[1];
    const side = leaveOpen ? (total[0] === total[1] ? null : total[0] > total[1] ? "A" : "B") : selection[0] ? "A" : "B";
    evidence.replaceChildren();
    slots.forEach((slot, index) => {
      const item = document.createElement("li");
      const slotName = index ? "B" : "A";
      const ordered = checks[index].slice().sort((left, right) => Number(right.value === preferred) - Number(left.value === preferred));
      const checked = ordered.slice(0, 2).map((check) => check.parentElement.textContent.trim()).join(" · ");
      item.textContent = tr("Photo {side} — {observations}", {
        side: slotName, observations: checked || tr("No checks marked. Look at the preview to make your own call."),
      });
      if (slot.quality?.caution)
        item.textContent += " " + tr("Measurement quality: {warning}.", { warning: tr(slot.quality.label) });
      evidence.append(item);
    });
    tip.textContent = side
      ? tr("Your checks favor photo {side}. You can keep your first choice or change it.", { side })
      : tr("Your checks don’t separate the photos. Use the preview and keep either, both in mind, or neither.");
    showNextStep(preferred);
    select("profile-pick-label").textContent = tr("Keep or change your choice");
    review.hidden = false;
    select("profile-review-title").focus({ preventScroll: true });
    dialog.scrollTop += review.getBoundingClientRect().top - dialog.getBoundingClientRect().top - 14;
  }

  function clear() {
    personal?.close();
    lab?.clear();
    for (const [index, slot] of slots.entries()) {
      slot.request++;
      slot.loading = false;
      setPhoto(slot, null, null, index);
      slot.status.textContent = "";
    }
    setChoice(null);
    use.value = goal.value = "";
    thumbnail.value = "112";
    thumbnailSize.hidden = true;
    dialog.querySelector('[name="profile-size"][value="original"]').checked = true;
    help.open = false;
    source = null;
    decisionRecorded = helpRecorded = false;
    resetDecision();
  }

  slots.forEach((slot, index) => {
    slot.fieldset.addEventListener("change", resetDecision);
    slot.crop.addEventListener("input", () => {
      draw(slot, index);
      resetDecision();
    });
    slot.input.addEventListener("change", () => {
      const file = slot.input.files[0];
      if (!file) return;
      lab?.hide();
      if (source === "sample") {
        const other = slots[1 - index];
        other.request++;
        other.loading = false;
        setPhoto(other, null, null, 1 - index);
        other.status.textContent = tr("Sample removed. Choose another photo of your own.");
      }
      source = "photo";
      void replace(index, () => file);
    });
  });
  for (const radio of dialog.querySelectorAll('[name="profile-size"]'))
    radio.addEventListener("change", () => {
      thumbnailSize.hidden = size() === "original";
      slots.forEach(draw);
    });
  thumbnail.addEventListener("change", () => slots.forEach(draw));
  for (const field of [use, goal]) field.addEventListener("change", resetDecision);
  goal.addEventListener("change", () => mark("photo_priority_changed"));
  for (const button of picks)
    button.addEventListener("click", () => {
      setChoice(button.dataset.pick);
      if (!review.hidden) {
        confirmed.textContent = "";
        showNextStep(effectiveGoal(use.value, goal.value));
      }
    });
  for (const button of help.querySelectorAll("[data-profile-help]"))
    button.addEventListener("click", () => {
      if (helpRecorded) return;
      helpRecorded = true;
      const queued = reportEvent("report_feedback", context(), { area: "profile", answer: button.dataset.profileHelp });
      help.open = false;
      confirmed.textContent = feedbackText(queued);
    });
  const tiny = document.createElement("button");
  tiny.type = "button";
  tiny.id = "profile-tiny";
  tiny.className = "text-button";
  tiny.textContent = tr("Try a comment avatar (32 px circle)");
  tiny.addEventListener("click", () => {
    thumbnail.value = "32";
    const circle = dialog.querySelector('[name="profile-size"][value="circle"]');
    circle.checked = true;
    circle.dispatchEvent(new Event("change", { bubbles: true }));
    if (slots.every(s => s.image)) dialog.querySelector(".profile-pair").scrollIntoView({ block: "start" });
  });
  dialog.querySelector(".profile-size").append(tiny);
  select("profile-sample").addEventListener("click", async () => {
    lab?.collapse();
    metrics.then(m => m?.sample());
    source = "sample";
    const expected = slots.map(s => s.request + 1);
    await Promise.all(["studio", "sidelight"].map((name, index) => replace(index, () => loadSample(name))));
    if (dialog.open && source === "sample" && slots.every((s, i) => s.request === expected[i] && s.image))
      dialog.querySelector(".profile-pair").scrollIntoView({ block: "start" });
  });
  clearPhotos.addEventListener("click", () => {
    if (openedFromReport) report.clearOutcome();
    clear();
    confirmed.textContent = openedFromReport
      ? tr("Comparison photos cleared. Use Clear results to remove the scorecard photos too.")
      : tr("Both comparison photos are cleared.");
  });
  compare.addEventListener("click", showEvidence);
  select("profile-finish").addEventListener("click", confirmChoice);
  dialog.addEventListener("close", () => {
    if (!dialog.open) clear();
  });

  for (const trigger of document.querySelectorAll("[data-open-profile]")) {
    trigger.hidden = false;
    trigger.disabled = false;
    trigger.addEventListener("click", () => {
      clear();
      openedFromReport = Boolean(trigger.closest("#report"));
      const photos = openedFromReport ? getPhotos() : [];
      if (openedFromReport) {
        const values = report.selection();
        use.value = values.use;
        goal.value = values.goal;
        if (use.value || goal.value) {
          const shape = effectiveGoal(use.value, goal.value) === "framing" ? "square" : "circle";
          dialog.querySelector('[name="profile-size"][value="' + shape + '"]').checked = true;
          thumbnailSize.hidden = false;
        }
      }
      source = photos.some(photo => photo.kind === "sample") ? "sample" : photos[0]?.kind ?? null;
      photos.forEach(({ canvas, data }, index) => setPhoto(slots[index], canvas, data.quality, index));
      resetDecision();
      dialog.showModal();
      const entry = sampleLink ? "sample" : source;
      metrics.then(m => m?.open(entry));
      trackPair(compare.disabled);
      lab?.availability();
    });
  }
  // Keep the invitation-only harness isolated from hosted comparisons.
  if (dialog.dataset.vision) {
    import("./profile-lab/personal.js").then(async ({setupPersonal}) => {
      const invite = dialog.dataset.pilot === "invited"
        ? (await import("./profile-lab/invite.js")).invite : undefined;
      const cloud = !invite && dialog.dataset.cloud === "v22"
        ? await import("./profile-lab/cloud.js").then(mod => mod.setupCloud).catch(() => undefined)
        : undefined;
      personal = setupPersonal({
        invite, cloud, mark,
        dialog, use, goal,
        current: () => source === "photo" && slots.every(slot=>slot.image && !slot.loading)
          ? slots.map(slot=>slot.image) : [],
      });
      if (location.hash === "#photo-review" && !dialog.open && !getPhotos().length)
        document.querySelector("article [data-open-profile]:not(#report *)")?.click();
    }).catch(() => {}); // Local controls remain usable if this extra module fails.
    import("./profile-lab/lab.js").then(({ setupLab }) => {
      lab = setupLab({
        dialog, use, goal, canLoad: () => source !== "photo",
        ready: () => source === "sample" && slots.every(slot=>slot.image && !slot.loading),
        async load(ids) {
          if (source === "photo" || !dialog.open) return;
          metrics.then(m => m?.sample());
          source = "sample";
          await Promise.all(ids.map((id,i) => replace(i,async () => {
            const response=await fetch("/assets/profile-lab/"+id+".jpg");
            if (!response.ok) throw Error("Missing sample");
            return response.blob();
          })));
        },
        swap() {
          if (source !== "sample" || slots.some(s=>s.loading || !s.image)) return;
          const previous=slots.map(s=>({image:s.image,checked:s.checks.map(c=>c.checked),
            crop:s.sliders.map(c=>c.value)})).reverse();
          slots.forEach((slot,i)=>{
            setPhoto(slot,previous[i].image,null,i);
            slot.checks.forEach((c,j)=>c.checked=previous[i].checked[j]);
            slot.sliders.forEach((c,j)=>c.value=previous[i].crop[j]);
            draw(slot,i);
          });
          setChoice(choice==="a"?"b":choice==="b"?"a":choice);
          resetDecision();
        },
      });
      lab.availability();
      if (location.hash === "#profile-lab" && !dialog.open && !getPhotos().length) {
        sampleLink = true;
        try { document.querySelector("article [data-open-profile]:not(#report *)")?.click(); }
        finally { sampleLink = false; }
        if (dialog.open) {
          use.value = "work";
          lab.start();
        }
      }
    }).catch(() => {}); // A missing optional chunk must never disable the local comparison.
  }
  return () => {
    if (dialog.open) dialog.close();
    clear();
  };
}
