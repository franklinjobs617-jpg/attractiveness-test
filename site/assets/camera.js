import { tr } from "./locale.js";

export function setupCamera(onPhoto, retakeOpener, onChooseFile, issue=()=>{}) {
  const opener = document.getElementById("open-camera");
  const dialog = document.getElementById("camera-dialog");
  const video = document.getElementById("camera-video");
  const status = document.getElementById("camera-status");
  const capture = document.getElementById("capture-photo");
  const chooseFile = document.getElementById("camera-file");
  if (!dialog.showModal) return;
  let request = 0;
  let isRetake = false;
  function release() {
    request++;
    video.srcObject?.getTracks().forEach((track) => track.stop());
    video.srcObject = null;
    capture.disabled = true;
  }
  dialog.addEventListener("close", () => {
    if (!dialog.open) release();
  });
  window.addEventListener("pagehide", release);
  function enableCapture() {
    if (
      !dialog.open ||
      !video.srcObject ||
      video.readyState < 2 ||
      !video.videoWidth
    )
      return;
    status.textContent =
      tr("Hold still with both eyes and your chin in the frame.");
    capture.disabled = false;
  }
  video.addEventListener("loadeddata", enableCapture);
  async function open(event) {
    isRetake = event.currentTarget === retakeOpener;
    const attempt = ++request;
    status.textContent = tr("Starting your camera…");
    video.hidden = false;
    // Keep the file picker reachable while a WebView permission prompt is pending.
    chooseFile.hidden = false;
    capture.hidden = false;
    dialog.showModal();
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw Error("No camera API");
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 960 } },
        audio: false,
      });
      if (!dialog.open || attempt !== request) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      video.srcObject = stream;
      await video.play();
      if (!dialog.open || attempt !== request) return;
      enableCapture();
    } catch (error) {
      if (!dialog.open || attempt !== request) return;
      issue(error?.name==="NotAllowedError"?"camera_denied":"camera_unavailable",isRetake);
      release();
      video.hidden = true;
      capture.hidden = true;
      chooseFile.hidden = false;
      status.textContent =
        tr("The camera is unavailable. You can still choose a photo from your device.");
    }
  }
  chooseFile.addEventListener("click", () => {
    dialog.close();
    onChooseFile(isRetake);
  });
  for (const button of [opener, retakeOpener].filter(Boolean)) {
    button.hidden = false;
    button.addEventListener("click", open);
  }
  capture.addEventListener("click", () => {
    if (video.readyState < 2 || !video.videoWidth || !video.videoHeight) {
      status.textContent = tr("Wait for the camera preview, then try again.");
      return;
    }
    capture.disabled = true;
    const attempt = request;
    const output = document.createElement("canvas");
    const scale = Math.min(
      1,
      960 / Math.max(video.videoWidth, video.videoHeight),
    );
    output.width = Math.round(video.videoWidth * scale);
    output.height = Math.round(video.videoHeight * scale);
    try {
      output
        .getContext("2d")
        .drawImage(video, 0, 0, output.width, output.height);
    } catch {
      issue("camera_capture",isRetake);
      capture.disabled = false;
      status.textContent =
        tr("This frame could not be read. Try again or choose a photo.");
      return;
    }
    status.textContent = tr("Preparing the photo…");
    output.toBlob(
      (photo) => {
        if (!dialog.open || attempt !== request) return;
        if (!photo) {
          issue("camera_capture",isRetake);
          capture.disabled = false;
          status.textContent =
            tr("This frame could not be saved. Take the photo again or choose a file.");
          return;
        }
        dialog.close();
        onPhoto(photo, isRetake);
      },
      "image/jpeg",
      0.9,
    );
  });
}
