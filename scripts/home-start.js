// Inline in both homepages, before the first control can receive input.
// Keep one intent. Files stay in the native input until the tool takes over.
(() => {
  const controller = new AbortController();
  const options = { signal: controller.signal };
  const sv = document.documentElement.lang === "sv";
  const it = document.documentElement.lang === "it";
  const photo = () => document.getElementById("photo");
  let pending, timer, failed = false;

  function message(text) {
    const status = document.getElementById("feedback");
    if (status) status.textContent = text;
  }

  function retry() {
    clearTimeout(timer);
    pending = null;
    if (photo()) photo().value = "";
    message(sv ? "Ladda om sidan och försök igen." : it ? "Ricarica la pagina e riprova." : "Reload the page and try again.");
  }

  let hinted = false;
  function prepare() {
    if (failed || globalThis.navigator?.connection?.saveData) return;
    if (!hinted && document.head) {
      hinted = true;
      const hint = document.createElement("link");
      hint.rel = "modulepreload";
      hint.fetchPriority = "low";
      hint.href = "/vendor/vision.js";
      document.head.append(hint);
    }
    // The tool owns errors and retry once it takes over. No file goes here.
    import("/assets/analysis.js").then(api => api.prepareAnalysis()).catch(() => {});
  }

  function wait(control) {
    if (failed) return retry();
    if (control !== photo()) photo().value = "";
    pending = control;
    prepare();
    message(sv ? "Startar testet…" : it ? "Avvio del test…" : "Starting the test…");
    clearTimeout(timer);
    timer = setTimeout(retry, 30000);
  }

  document.addEventListener("change", event => {
    if (event.target === photo() && event.target.files.length) wait(event.target);
  }, options);
  document.addEventListener("click", event => {
    if (event.target === photo()) prepare();
    const button = event.target.closest?.("button[data-sample]");
    if (button && !button.disabled) wait(button);
  }, options);
  for (const type of ["dragover", "drop"]) {
    document.addEventListener(type, event => {
      if (!event.dataTransfer?.types.includes("Files")) return;
      event.preventDefault();
      if (type === "drop" && event.target.closest("#upload") && event.dataTransfer.files.length) {
        photo().files = event.dataTransfer.files;
        wait(photo());
      }
    }, options);
  }
  window.addEventListener("error", event => {
    if (event.target?.tagName !== "SCRIPT" || !event.target.src.split("?")[0].endsWith('/assets/tool.js')) return;
    failed = true;
    if (pending) retry();
  }, { capture: true, signal: controller.signal });

  document.addEventListener("scorecard-ready", () => {
    controller.abort();
    clearTimeout(timer);
    pending?.setAttribute("data-start-pending", "");
  }, options);
})();
