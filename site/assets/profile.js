import { tr } from "./locale.js";
import { readPhoto } from "./analysis.js";
import { PhotoIssue } from "./scoring.js";

export function setupProfileCompare(getPhotos) {
  const dialog = document.getElementById("profile-dialog");
  if (!dialog?.showModal) return;
  const button = document.getElementById("profile-choice");
  const tip = document.getElementById("profile-tip");
  const slots = [...dialog.querySelectorAll(".profile-slot")].map((panel) => ({
    picture: panel.querySelector(".profile-picture"),
    input: panel.querySelector('input[type="file"]'),
    checks: [...panel.querySelectorAll('input[type="checkbox"]')],
    fieldset: panel.querySelector("fieldset"),
    status: panel.querySelector(".profile-file-status"),
    request: 0,
    loading: false,
  }));

  function clearDecision() {
    button.disabled = slots.some((slot) => slot.loading || slot.fieldset.disabled);
    tip.textContent = "";
  }

  function setPicture(slot, image, index) {
    slot.picture.replaceChildren();
    slot.input.value = "";
    slot.checks.forEach((check) => (check.checked = false));
    slot.fieldset.disabled = !image;
    if (image) {
      const canvas = document.createElement("canvas");
      canvas.width = image.width;
      canvas.height = image.height;
      canvas.getContext("2d").drawImage(image, 0, 0);
      canvas.setAttribute("role", "img");
      canvas.setAttribute("aria-label", index ? tr("Candidate photo B") : tr("Candidate photo A"));
      slot.picture.append(canvas);
    }
    clearDecision();
  }

  slots.forEach((slot, index) => {
    slot.fieldset.addEventListener("change", clearDecision);
    slot.input.addEventListener("change", async () => {
      const file = slot.input.files[0];
      slot.input.value = "";
      if (!file) return;
      const request = ++slot.request;
      slot.loading = true;
      slot.status.textContent = tr("Opening photo…");
      button.disabled = true;
      tip.textContent = "";
      try {
        const canvas = await readPhoto(file);
        if (!dialog.open || request !== slot.request) return;
        slot.loading = false;
        setPicture(slot, canvas, index);
        slot.status.textContent = tr("Photo ready.");
      } catch (error) {
        if (!dialog.open || request !== slot.request) return;
        slot.loading = false;
        slot.status.textContent = error instanceof PhotoIssue
          ? tr(error.message)
          : tr("This photo couldn’t be opened. Choose another photo.");
        clearDecision();
      }
    });
  });

  button.addEventListener("click", () => {
    const [a, b] = slots.map(({ checks }) =>
      checks.filter((check) => check.checked).length,
    );
    tip.textContent = a === b
      ? tr("Your checks are tied. Look at both thumbnails and choose the photo that feels most like you.")
      : tr("Your checks favor photo {side}. Preview it at the size it will appear on your profile.", { side: a > b ? "A" : "B" });
  });

  dialog.addEventListener("close", () => {
    if (dialog.open) return;
    slots.forEach((slot, index) => {
      slot.request++;
      slot.loading = false;
      setPicture(slot, null, index);
      slot.status.textContent = "";
    });
  });

  document.querySelectorAll("[data-open-profile]").forEach((trigger) => {
    trigger.hidden = false;
    trigger.addEventListener("click", () => {
      const photos = trigger.closest("#report") ? getPhotos() : [];
      slots.forEach((slot, index) => {
        slot.request++;
        slot.loading = false;
        setPicture(slot, photos[index]?.canvas, index);
        slot.status.textContent = "";
      });
      dialog.showModal();
    });
  });
}
