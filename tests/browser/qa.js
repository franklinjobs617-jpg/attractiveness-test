const iframe = document.getElementById("frame"),
  log = document.getElementById("log");
const result = { checks: [], times: [], ranges: {}, overall: "RUNNING" };
const record = (name, ok, info) => {
  result.checks.push([name, !!ok, info]);
  log.textContent = JSON.stringify(result, null, 1);
};
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function wait(fn, label) {
  const at = performance.now();
  while (performance.now() - at < 30000) {
    if (fn()) return;
    await sleep(40);
  }
  throw Error("Timeout " + label);
}
const win = () => iframe.contentWindow,
  doc = () => iframe.contentDocument,
  el = (id) => doc().getElementById(id);
const readFile = async (name) => {
  const res = await fetch(name);
  if (!res.ok) throw Error("Fixture missing " + name);
  return await res.blob();
};
function emitFile(file, drop = false) {
  const w = win(),
    dt = new w.DataTransfer();
  dt.items.add(
    new w.File([file.blob], file.name, { type: file.type || file.blob.type }),
  );
  if (drop) {
    el("upload").dispatchEvent(
      new w.DragEvent("drop", {
        dataTransfer: dt,
        bubbles: true,
        cancelable: true,
      }),
    );
  } else {
    el("photo").files = dt.files;
    el("photo").dispatchEvent(new w.Event("change", { bubbles: true }));
  }
}
async function imgFrom(blob) {
  const img = new Image(),
    url = URL.createObjectURL(blob);
  img.src = url;
  await img.decode();
  URL.revokeObjectURL(url);
  return img;
}
async function imgFile(w, h, draw, type = "image/png") {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"));
  return await new Promise((done) => c.toBlob(done, type, 0.9));
}
async function loadPage(url = "/") {
  await new Promise((resolve, reject) => {
    iframe.onload = resolve;
    iframe.onerror = reject;
    iframe.src = url;
  });
  await doc().fonts.ready;
  await sleep(75);
}
function events(name) {
  return (win().dataLayer || []).filter((e) => e.event === name);
}
async function outcome() {
  const before =
    events("test_complete").length + events("sample_complete").length;
  await wait(
    () =>
      el("feedback").textContent === "Scorecard ready." ||
      el("feedback").classList.contains("error") ||
      (!el("photo-check").hidden && !el("photo-check-actions").disabled),
    "result",
  );
  if (
    !el("photo-check").hidden &&
    !el("photo-check-actions").disabled &&
    !el("feedback").classList.contains("error")
  )
    el("keep-photo").click();
  if (!el("report").hidden) {
    const until = performance.now() + 2300;
    while (
      performance.now() < until &&
      events("test_complete").length + events("sample_complete").length <=
        before
    )
      await sleep(45);
  }
  return el("feedback").textContent;
}
async function run() {
  try {
    document.body.classList.add("testing");
    const studio = await readFile("/assets/studio.webp"),
      src = await imgFrom(studio),
      sideLight = await readFile("/assets/sidelight.webp"),
      astro = await readFile("astronaut.png");
    const blank = await imgFile(500, 450, (c) => {
      c.fillStyle = "#999";
      c.fillRect(0, 0, 500, 450);
    });
    const group = await imgFile(
      1000,
      620,
      (c) => {
        c.drawImage(src, 0, 0, 496, 620);
        c.drawImage(src, 504, 0, 496, 620);
      },
      "image/jpeg",
    );
    const blur = await imgFile(
      720,
      900,
      (c) => {
        c.filter = "blur(14px)";
        c.drawImage(src, 0, 0, 720, 900);
      },
      "image/jpeg",
    );
    const tiny = await imgFile(
      72,
      90,
      (c) => c.drawImage(src, 0, 0, 72, 90),
      "image/jpeg",
    );
    const jpg = await imgFile(
      550,
      690,
      (c) => c.drawImage(src, 0, 0, 550, 690),
      "image/jpeg",
    );
    const rotated = await imgFile(720, 900, (c) => {
      c.fillStyle = "#45432d";
      c.fillRect(0, 0, 720, 900);
      c.translate(360, 450);
      c.rotate(-Math.PI / 15);
      c.drawImage(src, -360, -450, 720, 900);
    });
    iframe.width = 1280;
    iframe.height = 900;
    await loadPage();
    for (const width of [
      320, 390, 700, 701, 768, 960, 1024, 1280, 1440, 1536, 1920, 2048, 2560,
    ]) {
      iframe.width = width;
      await sleep(65);
      const title = el("title");
      const text = [...title.childNodes].find(
        (node) =>
          node.nodeType === 3 && node.textContent.includes("Attractiveness"),
      );
      const selection = doc().createRange();
      const start = text.textContent.indexOf("Attractiveness");
      selection.setStart(text, start);
      selection.setEnd(text, start + "Attractiveness".length);
      const titleRect = selection.getBoundingClientRect();
      const copyRect = title.closest(".hero-copy").getBoundingClientRect();
      const studyRect = doc()
        .querySelector(".portrait-study")
        .getBoundingClientRect();
      const beside = width <= 700 || titleRect.right < studyRect.left;
      record(
        width + "px title fits its column",
        beside &&
          titleRect.right <= copyRect.right + 1 &&
          selection.getClientRects().length === 1 &&
          doc().documentElement.scrollWidth <=
            doc().documentElement.clientWidth + 1,
        {
          right: Math.round(titleRect.right),
          copyRight: Math.round(copyRect.right),
          studyStart: Math.round(studyRect.left),
        },
      );
    }
    for (const width of [1280, 390]) {
      iframe.width = width;
      iframe.height = width === 390 ? 844 : 900;
      await loadPage();
      const name = width + "px",
        nav = win().performance.getEntriesByType("navigation")[0];
      const bbox = doc().querySelector(".file-button").getBoundingClientRect();
      record(
        name + " first screen",
        bbox.top >= 0 &&
          bbox.bottom < Number(iframe.height) &&
          doc().documentElement.scrollWidth <=
            doc().documentElement.clientWidth + 1,
        {
          client: doc().documentElement.clientWidth,
          scroll: doc().documentElement.scrollWidth,
          buttonY: Math.round(bbox.y),
          actionByDomReadyMs: Math.round(nav.domContentLoadedEventEnd),
        },
      );
      await wait(() => !el("show-landmarks").hidden, "sample data loaded");
      const stage = el("scan-stage"),
        overlay = el("scan-overlay");
      const image = () => overlay.toDataURL();
      const study = stage.closest(".portrait-study");
      const motion = el("study-motion");
      const reduces = win().matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      if (!reduces) {
        if (motion.textContent === "Play demo") motion.click();
        await wait(
          () =>
            study.dataset.view === "demo" &&
            Number(el("hero-lighting-slider").value) < 40,
          "automatic split moves",
        );
        record(
          name + " guided demo animates split with landmarks visible",
          !overlay.hidden,
        );
        if (width === 1280) {
          await wait(
            () => el("measure-hero-pair").dataset.sample === "pair",
            "automatic switch to Sofia",
          );
          record(
            name + " guided demo switches portraits",
            doc()
              .querySelector('[data-portrait="studio"]')
              .getAttribute("aria-pressed") === "true",
          );
        }
        if (motion.textContent === "Pause demo") motion.click();
      }
      doc().querySelector('[data-portrait="atlas"]').click();
      await wait(
        () => el("measure-hero-pair").dataset.sample === "hero-pair",
        "return to Arun",
      );
      record(
        name + " resting view is the lighting comparison",
        overlay.hidden && !el("hero-lighting-slider").hidden,
      );
      const finalOverlay = image();
      el("show-landmarks").click();
      if (!reduces) {
        await wait(
          () => image() !== finalOverlay,
          "animation draws different frames",
        );
        await wait(
          () => el("scan-label").textContent === "Face balance range",
          "replay finishes",
        );
      }
      record(
        name + " scan playback",
        finalOverlay === image() &&
          el("scan-label").textContent === "Face balance range",
      );
      record(
        name + " workflow has three linked steps",
        el("how-it-works").querySelectorAll("li").length === 3 &&
          el("how-it-works").querySelectorAll("a,button").length === 3,
      );
      const heroSlider = el("hero-lighting-slider");
      el("show-lighting").click();
      heroSlider.value = "76";
      heroSlider.dispatchEvent(new (win().Event)("input", { bubbles: true }));
      record(
        name +
          " lighting slider updates the split after returning from landmarks",
        !heroSlider.hidden &&
          overlay.hidden &&
          stage.style.getPropertyValue("--split") === "76%" &&
          heroSlider.getAttribute("aria-valuetext") === "76% side light shown",
      );
      const overlays = [finalOverlay];
      for (const choice of doc().querySelectorAll("[data-lens]")) {
        choice.click();
        overlays.push(image());
      }
      record(
        name + " all three sample overlays change the diagram",
        new Set(overlays).size === 4 &&
          doc().querySelectorAll("[data-lens][aria-pressed=true]").length ===
            1 &&
          el("scan-description").textContent.includes("nose to the chin"),
      );
      const slider = el("retake-slider");
      slider.value = "65";
      slider.dispatchEvent(new (win().Event)("input", { bubbles: true }));
      record(
        name + " retake slider displays the selected split",
        el("retake-picture").style.getPropertyValue("--split") === "65%" &&
          slider.getAttribute("aria-valuetext") === "65% studio light shown",
      );
      const readings = [];
      for (const sample of ["studio", "sidelight"]) {
        const t = performance.now();
        doc()
          .querySelector('[data-sample="' + sample + '"]')
          .click();
        const state = await outcome();
        readings.push(el("band").textContent);
        result.times.push([name, sample, Math.round(performance.now() - t)]);
        record(
          name + " " + sample,
          state === "Scorecard ready." &&
            el("observations").children.length === 3,
          {
            range: el("band").textContent,
            quality: el("quality-label").textContent,
          },
        );
        const next = el("quality-text");
        record(
          name + " " + sample + " shows the action before the readings",
          el("result-heading").nextElementSibling === next.parentElement &&
            next.parentElement.firstElementChild === next &&
            (sample === "studio"
              ? next.textContent ===
                  "This photo is clear enough to use for measurement." &&
                el("quality-label").hidden
              : next.textContent.includes("soft light source, then retake") &&
                !el("quality-label").hidden),
          next.textContent,
        );
        const art = () =>
          el("result-picture").querySelector("canvas").toDataURL();
        const before = art();
        el("observations").children[1].querySelector("button").click();
        const eyeLines = art();
        el("marks").click();
        record(
          name + " " + sample + " switches and hides lines",
          before !== eyeLines &&
            eyeLines !== art() &&
            el("marks").getAttribute("aria-pressed") === "false",
        );
      }
      record(
        name + " sample pair preserved",
        !el("comparison").hidden &&
          el("compare-portraits").children.length === 2 &&
          el("compare-summary").textContent.includes("stayed close") &&
          el("quality-label").textContent === "Strong side shadow",
      );
      result.ranges[name] = readings;
      const printedBands = [...doc().querySelectorAll(".example p")].map(
        (e) => e.textContent.split(" /")[0],
      );
      record(
        name + " printed vs live",
        printedBands.join("|") === readings.join("|"),
        printedBands,
      );
      record(
        name + " sample events",
        events("sample_complete").length === 2 &&
          !events("test_complete").length,
        {
          sample: events("sample_complete").length,
          real: events("test_complete").length,
          documentVisible: doc().visibilityState,
          headingTop: Math.round(
            el("result-heading").getBoundingClientRect().top,
          ),
        },
      );
      doc().querySelector('[data-sample="pair"]').click();
      await outcome();
      record(
        name + " one-action demo pair",
        events("sample_complete").length === 4 &&
          el("compare-portraits").children.length === 2 &&
          !events("test_complete").length,
      );
      doc().querySelector('[data-filter="square"]').click();
      const cards = [...doc().querySelectorAll(".portrait-case")];
      const filtered = cards.filter((card) => !card.hidden);
      record(
        name + " sample outline filter shows its matching case",
        filtered.length === 1 && filtered[0].dataset.shape === "square",
      );
      doc().querySelector('[data-filter="all"]').click();
      for (const card of cards) {
        const button = card.querySelector("button");
        button.click();
        const state = await outcome();
        const shown = card
          .querySelector(".case-top > span")
          .textContent.split(" /")[0]
          .trim();
        const active = el("observations").querySelector(
          '[aria-expanded="true"]',
        )?.textContent;
        const names = {
          symmetry: "Left–right difference",
          spacing: "Eye spacing",
          proportion: "Lower-face proportion",
        };
        record(
          name + " example " + card.querySelector("h3").textContent,
          state === "Scorecard ready." &&
            el("band").textContent === shown &&
            !events("test_complete").length &&
            el("comparison").hidden &&
            active?.startsWith(names[button.dataset.metric]),
          { state, shown, result: el("band").textContent, active },
        );
      }
      record(
        name + " shows all four distinct portraits",
        cards.length === 4 &&
          new Set(cards.map((c) => c.querySelector("img").src)).size === 4,
      );
      const t = performance.now();
      emitFile({ name: "independent-photo.png", blob: astro });
      let state = await outcome();
      record(
        name + " independent PNG",
        state === "Scorecard ready." &&
          el("result-heading").textContent === "Your photo scorecard",
        { state, band: el("band").textContent },
      );
      result.times.push([
        name,
        "independent PNG",
        Math.round(performance.now() - t),
      ]);
      for (const [label, file, reason] of [
        ["group JPEG", group, "multiple_faces"],
        ["gray PNG", blank, "no_face"],
        ["blurred JPEG", blur, ["blur", "no_face"]],
        ["tiny JPEG", tiny, "small_image"],
        [
          "wrong format",
          new Blob(["invalid"], { type: "image/gif" }),
          "file_type",
        ],
      ]) {
        emitFile({ name: "case", blob: file });
        state = await outcome();
        const actual = events("test_error").at(-1)?.reason;
        record(
          name + " " + label,
          el("report").hidden &&
            el("comparison").hidden &&
            !el("result-picture").children.length &&
            (Array.isArray(reason)
              ? reason.includes(actual)
              : reason === actual),
          { actual, state },
        );
      }
      emitFile({ name: "portrait.jpg", blob: jpg }, true);
      state = await outcome();
      record(
        name + " drag and retry",
        state === "Scorecard ready." &&
          events("test_retry").length >= 1 &&
          events("test_complete").length === 2 &&
          el("comparison").hidden,
        {
          state,
          completes: events("test_complete").length,
          retries: events("test_retry").length,
        },
      );
      el("marks").click();
      await sleep(80);
      record(
        name + " no duplicate on toggle",
        events("test_complete").length === 2,
      );
      emitFile({ name: "studio.webp", blob: studio });
      await outcome();
      record(
        name + " both clear photos can be used for measurement",
        el("compare-recommendation").textContent === "Both photos gave similar readings." &&
          el("compare-advice").textContent === "Use either photo for measurement. Both photos passed the quality check.",
      );
      const original = el("band").textContent;
      emitFile({ name: "rotated.png", blob: rotated });
      await outcome();
      record(
        name + " rotated portrait",
        el("band").textContent === original &&
          el("quality-label").textContent === "Camera tilt corrected" &&
          el("compare-summary").textContent.includes("stayed close"),
        [original, el("band").textContent, el("quality-label").textContent],
      );
      const pair = el("compare-portraits").textContent;
      emitFile({ name: "gray.png", blob: blank });
      await outcome();
      record(
        name + " failed replacement clears the old comparison",
        el("report").hidden &&
          el("comparison").hidden &&
          pair.trim().length > 0 &&
          el("compare-portraits").children.length === 0 &&
          events("test_error").at(-1)?.reason === "no_face" &&
          events("test_complete").length === 4,
      );
      el("remove").click();
      record(
        name + " clears image",
        el("report").hidden && !el("result-picture").children.length,
      );
      const sensitive = (win().dataLayer || []).some((e) =>
        Object.keys(e).some(
          (k) => !["event", "duration_ms", "tool_id", "reason"].includes(k),
        ),
      );
      record(name + " event fields", !sensitive);
      const requests = win()
        .performance.getEntriesByType("resource")
        .map((v) => v.name)
        .filter((s) => /^https?:/.test(s));
      record(
        name + " first party resources",
        requests.every((v) => new URL(v).origin === location.origin),
        { count: requests.length },
      );
      emitFile({ name: "off-angle-light.webp", blob: sideLight });
      await wait(
        () => !el("photo-check").hidden && !el("photo-check-actions").disabled,
        "pre-score shadow warning",
      );
      record(
        name + " check before score offers a retake",
        el("photo-check-title").textContent === "Strong side shadow" &&
          el("photo-check-preview").querySelector("canvas") &&
          el("report").hidden &&
          events("photo_check_retake_offered").length === 2,
        el("photo-check-title").textContent,
      );
      const originalPreview = el("photo-check-preview").firstElementChild;
      el("retake-photo").click();
      emitFile({ name: "unusable-retake.png", blob: blank });
      await wait(
        () => el("retake-feedback").classList.contains("error"),
        "invalid retake recovery",
      );
      record(
        name + " failed retake preserves the original",
        !el("photo-check").hidden &&
          el("photo-check-preview").firstElementChild === originalPreview,
      );
      el("retake-photo").click();
      emitFile({ name: "clear-retake.webp", blob: studio });
      await outcome();
      record(
        name + " retake compares baseline with the clearer shot",
        el("photo-check").hidden &&
          !el("comparison").hidden &&
          el("compare-advice").textContent.startsWith("Use the latest photo to measure.") &&
          el("compare-summary").parentElement ===
            el("compare-recommendation").parentElement &&
          el("compare-summary").textContent.includes("stayed close") &&
          el("compare-portraits").textContent.includes("Original photo") &&
          el("compare-portraits").textContent.includes("Retake") &&
          events("photo_retake_compared").at(-1)?.cleared_warning === true,
        el("compare-portraits").textContent,
      );
      await loadPage();
      record(
        name + " refresh no success",
        !events("test_complete").length && el("report").hidden,
      );
      if (width === 390) {
        doc().querySelector(".nav-menu summary").click();
        record("mobile menu opens", doc().querySelector(".nav-menu").open);
        doc().dispatchEvent(
          new (win().KeyboardEvent)("keydown", {
            key: "Escape",
            bubbles: true,
          }),
        );
        record(
          "Escape returns focus",
          !doc().querySelector(".nav-menu").open &&
            doc().activeElement.matches("summary"),
        );
      }
    }
    const routes = [...doc().querySelectorAll(".guide-grid h3 a")].map((a) =>
      a.getAttribute("href"),
    );
    for (const route of routes) {
      await loadPage(route);
      record(
        "guide " + route,
        !!doc().querySelector("main h1") &&
          !!doc().querySelector(
            'main a[href^="https://pubmed.ncbi.nlm.nih.gov/"]',
          ) &&
          !!doc().querySelector('main .button[href^="/#"]') &&
          doc().documentElement.scrollWidth <=
            doc().documentElement.clientWidth + 1,
      );
    }
    await loadPage();
    const media = win().navigator.mediaDevices;
    const original = media.getUserMedia;
    media.getUserMedia = async () => {
      throw new (win().DOMException)("permission denied", "NotAllowedError");
    };
    el("open-camera").click();
    await wait(
      () => el("camera-status").textContent.includes("camera is unavailable"),
      "camera fallback",
    );
    record(
      "camera denied suggests choosing a photo",
      el("capture-photo").disabled && el("camera-dialog").open,
    );
    el("camera-dialog").close();
    await sleep(75);
    const frame = doc().createElement("canvas");
    frame.width = 720;
    frame.height = 900;
    const ctx = frame.getContext("2d");
    ctx.drawImage(src, 0, 0, 720, 900);
    const stream = frame.captureStream(4);
    const draw = setInterval(() => ctx.drawImage(src, 0, 0, 720, 900), 120);
    media.getUserMedia = async () => stream;
    try {
      el("open-camera").click();
      await wait(
        () =>
          !el("capture-photo").disabled && el("camera-video").videoWidth > 0,
        "mock camera frame",
      );
      el("capture-photo").click();
      await outcome();
      await wait(
        () => stream.getTracks().every((t) => t.readyState === "ended"),
        "camera released",
      );
      record(
        "mock camera capture produces a local result and stops stream",
        el("report").hidden === false &&
          !el("camera-dialog").open &&
          events("test_complete").length === 1,
      );
    } finally {
      clearInterval(draw);
      stream.getTracks().forEach((t) => t.stop());
      media.getUserMedia = original;
    }
    for (const path of ["method/", "privacy/"]) {
      await loadPage("/" + path);
      record(
        path + " mobile content and navigation",
        !!doc().querySelector("h1") &&
          doc().documentElement.scrollWidth <=
            doc().documentElement.clientWidth + 1 &&
          doc().querySelector(".site-footer").querySelectorAll("a").length >= 4,
      );
    }
    for (const width of [1280, 390]) {
      iframe.width = width;
      iframe.height = width === 390 ? 844 : 900;
      await loadPage();
      const links = [...el("tools").querySelectorAll(".utility-tool")].map(
        (link) => link.getAttribute("href"),
      );
      record(
        width + "px all three free tools have separate URLs",
        new Set(links).size === 3,
      );
      const starters = [
        ...doc().querySelectorAll("#try-samples .sample-photo"),
      ];
      await wait(
        () =>
          starters.every(
            (button) => button.querySelector("img").naturalWidth > 0,
          ),
        "quick sample portraits load",
      );
      record(
        width + "px four directly visible sample portraits",
        starters.length === 4 &&
          new Set(starters.map((button) => button.dataset.sample)).size === 4 &&
          starters.every(
            (button) =>
              button.getBoundingClientRect().bottom <= Number(iframe.height),
          ),
      );
      for (const button of starters.filter((button) =>
        ["maya", "kai"].includes(button.dataset.sample),
      )) {
        button.click();
        await outcome();
        record(
          width +
            "px selects sample " +
            button.dataset.label +
            " with its own scorecard",
          el("result-sample").textContent.endsWith(button.dataset.label) &&
            el("replace").textContent === "Test my photo" &&
            !el("another-sample").hidden &&
            el("view-scorecard").hash === "#result-heading" &&
            !el("view-scorecard").hidden,
        );
      }
      await wait(() => !el("show-landmarks").hidden, "sample data loaded");
      doc().querySelector('[data-portrait="atlas"]').click();
      await wait(
        () => el("measure-hero-pair").dataset.sample === "hero-pair",
        "select Arun",
      );
      const heroReadings = [
        ...doc().querySelectorAll("[data-lens] strong"),
      ].map((value) => value.textContent);
      const heroBand = el("study-band").textContent;
      doc().querySelector('[data-sample="atlas"]').click();
      await outcome();
      record(
        width + "px featured sample matches live readings",
        el("band").textContent === heroBand &&
          [...el("observations").querySelectorAll("strong")].every(
            (reading, index) => reading.textContent === heroReadings[index],
          ),
      );
      doc().querySelector('[data-sample="hero-pair"]').click();
      await outcome();
      record(
        width + "px measures both photos from the hero",
        el("compare-portraits").children.length === 2 &&
          el("compare-portraits").textContent.includes("Arun in even light") &&
          el("compare-portraits").textContent.includes("Arun in side light") &&
          el("compare-metrics").children.length === 3 &&
          el("compare-recommendation").textContent ===
            "Use the previous photo to measure." &&
          el("compare-advice").textContent.includes("soft light"),
        el("compare-portraits").textContent,
      );
      const compareAction = el("compare-next").getBoundingClientRect();
      record(
        width + "px sample comparison shows a contextual next action",
        el("compare-next").textContent === "Test my photo" &&
          compareAction.top >= 0 &&
          compareAction.bottom <= Number(iframe.height) &&
          !el("compare-samples").hidden &&
          el("view-scorecard").hash === "#compare-heading",
        Math.round(compareAction.top),
      );
      el("compare-next").click();
      emitFile({ name: "from-sample.webp", blob: sideLight });
      await wait(
        () => !el("photo-check").hidden && !el("photo-check-actions").disabled,
        "photo from sample opens photo check",
      );
      record(
        width + "px sample to own photo checks quality before scoring",
        el("photo-check-title").textContent === "Strong side shadow" &&
          el("view-scorecard").hidden,
      );
      el("discard-photo").click();
      doc().querySelector('[data-portrait="studio"]').click();
      await wait(
        () => el("measure-hero-pair").dataset.sample === "pair",
        "select Sofia",
      );
      const studioReadings = [
        ...doc().querySelectorAll("[data-lens] strong"),
      ].map((value) => value.textContent);
      doc().querySelector('.sample-photo[data-sample="studio"]').click();
      await outcome();
      record(
        width + "px Sofia sample matches live readings",
        el("band").textContent === el("study-band").textContent &&
          [...el("observations").querySelectorAll("strong")].every(
            (reading, index) => reading.textContent === studioReadings[index],
          ) &&
          el("comparison").hidden,
      );
      el("measure-hero-pair").click();
      await outcome();
      record(
        width + "px measures both Sofia photos",
        el("compare-portraits").children.length === 2 &&
          el("compare-portraits").textContent.includes("Sofia in even light") &&
          el("compare-portraits").textContent.includes("Sofia in side light"),
      );
      doc().querySelector('[data-sample="sidelight"]').click();
      await outcome();
      record(
        width +
          "px both flagged photos lead with a specific retake instruction",
        el("compare-recommendation").textContent.includes(
          "soft light source, then retake",
        ) &&
          el("compare-advice").textContent ===
            "Both photos have quality warnings.",
        el("compare-recommendation").textContent,
      );
      for (const link of links) {
        await loadPage(link);
        el("specialty-sample").click();
        await wait(
          () =>
            el("specialty-status").textContent === "Result ready." ||
            el("specialty-status").classList.contains("error"),
          link,
        );
        const options = [...el("specialty-views").querySelectorAll("button")];
        const canvas = () => el("specialty-preview").querySelector("canvas");
        const original = canvas()?.toDataURL();
        options[1]?.click();
        const isMirror = el("specialty-tool").dataset.tool === "mirror";
        record(
          width + "px " + link + " sample, controls, overlay, width",
          options.length === 2 &&
            el("specialty-result").textContent === "Sample results" &&
            options[1].getAttribute("aria-pressed") === "true" &&
            (isMirror
              ? canvas().classList.contains("flipped-view")
              : original !== canvas().toDataURL()) &&
            doc().documentElement.scrollWidth <=
              doc().documentElement.clientWidth + 1,
        );
        el("specialty-clear").click();
        record(
          width + "px " + link + " clears result",
          el("specialty-output").hidden && !canvas(),
        );
      }
    }
    await loadPage();
    result.overall = result.checks.every((v) => v[1]) ? "PASS" : "FAIL";
  } catch (e) {
    result.overall = "ERROR: " + e.message;
  }
  document.body.classList.remove("testing");
  log.textContent = JSON.stringify(result);
  console.log(log.textContent);
}
document.getElementById("run").onclick = () => {
  document.getElementById("run").disabled = true;
  run();
};
document.getElementById("mobile").onclick = async () => {
  iframe.width = 390;
  iframe.height = 844;
  await loadPage();
  iframe.scrollIntoView({ block: "start" });
};
document.getElementById("mobileResult").onclick = async () => {
  iframe.width = 390;
  iframe.height = 844;
  await loadPage();
  doc().querySelector("[data-sample]").click();
  await outcome();
  iframe.scrollIntoView({ block: "start" });
};
