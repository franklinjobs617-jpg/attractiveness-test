const button = document.querySelector("[data-consent-settings]");

if (button) {
  // The provider creates the queue when it loads. Preserve callbacks registered by either side.
  window.googlefc ??= {};
  window.googlefc.callbackQueue ??= [];
  window.googlefc.callbackQueue.push({
    CONSENT_DATA_READY() {
      const cmp = window.googlefc;
      if (typeof cmp.showRevocationMessage !== "function" || typeof window.__tcfapi !== "function") return;
      window.__tcfapi("addEventListener", 2, (data, success) => {
        if (success) button.hidden = data?.gdprApplies !== true;
      });
    },
  });
  button.addEventListener("click", () => {
    const cmp = window.googlefc;
    if (typeof cmp.showRevocationMessage === "function")
      cmp.callbackQueue.push(cmp.showRevocationMessage);
  });
}
