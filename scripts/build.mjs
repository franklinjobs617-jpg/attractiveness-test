import { buildVision } from "./vision.mjs";
import { application, articleData, dataset, jsonLd } from "./structured-data.mjs";
import { cp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { formatPslReading, lookupPsl, outlineDemos, pslBands, pslEstimate, pslRules } from "../site/assets/face-outline.js";
import { comparisons, profiles } from "../site/assets/shape-atlas.js";
import { compareWithPhi, describeDifference, goldenSample, guideNames, ratioFromGuides } from "../site/assets/golden-ratio.js";
import { italianAlternate, italianPages, languageAlternates, renderItalianPages } from "./italian.mjs";
const root = fileURLToPath(new URL("../", import.meta.url));
const dir = (path) => join(root, path);
const read = (path) => readFile(dir(path), "utf8");
const dist = dir("dist");
const base = process.env.SITE_URL?.replace(/\/$/, "");
if (base && base !== "https://facescorecard.com")
  throw new Error(
    "SITE_URL must be https://facescorecard.com or empty for a preview.",
  );
const production =
  base &&
  (!process.env.CF_PAGES_BRANCH || process.env.CF_PAGES_BRANCH === "main");
const pslOnly = process.env.FACE_SCORECARD_RELEASE === "psl";
const adSensePublisher = "ca-pub-3383070348689557";
const adSenseScriptEnabled = production && !pslOnly && process.env.ADSENSE_SCRIPT_ENABLED === "true";
// Keep Auto ads off every URL that can also display a personal photo or result.
const adSenseContentRoutes = new Set([
  "/method/",
  "/guides/take-a-test-photo/",
  "/guides/facial-symmetry/",
  "/guides/read-your-score/",
  "/guides/hairstyles-for-your-face-shape/",
  "/blog/what-an-attractiveness-test-measures/",
]);
// Set defaults before ads or tools run. Only eligible content pages have this
// bootstrap. The preference control decides when it may load the container.
const tagManager = `<script>
window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('consent', 'default', {
  analytics_storage: 'denied', ad_storage: 'denied',
  ad_user_data: 'denied', ad_personalization: 'denied'
});
window.fscStartAnalytics = function () {
  if (document.getElementById('fsc-gtm')) return;
  gtag('js', new Date());
  dataLayer.push({'gtm.start': Date.now(), event: 'gtm.js'});
  const tag = document.createElement('script');
  tag.id = 'fsc-gtm';
  tag.async = true;
  tag.src = 'https://www.googletagmanager.com/gtm.js?id=GTM-P7DX9TS2';
  tag.addEventListener('load', () => {
    if (!window.fscAnalyticsAllowed) window.dispatchEvent(new Event('fsc-late-tag'));
  });
  document.head.append(tag);
};
</script>`;
const photoEventPrivacy = "Tool events omit photos, file names, facial landmarks and scores.";
const analyticsPrivacy = "Google Tag Manager loads Google Analytics to measure visits and usage, such as starting or completing a tool.";
const googlePrivacy = '<a href="https://policies.google.com/technologies/partner-sites">How Google uses information from sites that use its services</a>.';
const pslPath = "/tools/psl-scale/";
const phiPath = "/tools/golden-ratio-face/";
const repeatabilityRoute = "/research/attractiveness-test-repeatability/";
const repeatabilityDirectory = repeatabilityRoute.slice(1);
const fieldGuideRoutes = new Set([
  "/method/", "/privacy/", "/guides/take-a-test-photo/",
  "/guides/read-your-score/", "/guides/facial-symmetry/",
  "/about/", "/contact/", "/terms/",
]);
const routes = [
  [phiPath, "tools/golden-ratio-face/index.html", "Golden Ratio Face Calculator | Face Scorecard",
    "Measure face length and width from a photo or type two dimensions. Adjust the guides and compare your result with the golden ratio, 1.618."],
  [
    "/",
    "index.html",
    "Attractiveness Test | Face Scorecard",
    "Try a free attractiveness test. See your 1–10 score range, check symmetry and proportions, then compare a retake. Scoring runs on your device.",
  ],
  [
    "/method/",
    "method/index.html",
    "Scoring Method | Face Scorecard",
    "See how the Face Scorecard photo test measures facial symmetry and proportions, calculates the score range and checks portrait quality.",
  ],
  [
    "/guides/take-a-test-photo/",
    "guides/take-a-test-photo/index.html",
    "How to Take a Good Test Photo | Face Scorecard",
    "Use camera distance, even light and a clear eye line to take a better photo for your face test.",
  ],
  [
    "/guides/facial-symmetry/",
    "guides/facial-symmetry/index.html",
    "What Is Facial Symmetry? How to Read the Percentage | Face Scorecard",
    "Learn what facial symmetry means, how to read the percentage from seven pairs of landmarks, and why a photo can change the result.",
  ],
  [
    "/guides/read-your-score/",
    "guides/read-your-score/index.html",
    "How to Read Your Face Score Range | Face Scorecard",
    "Interpret your score range, compare two portraits and understand when a difference comes from the photo.",
  ],
  [
    "/blog/what-an-attractiveness-test-measures/",
    "blog/what-an-attractiveness-test-measures/index.html",
    "What Can an Attractiveness Test Tell You About a Photo? | Face Scorecard",
    "A study of 120 search results and two portrait pairs, with practical advice for reading a face score, retaking a selfie, and choosing photos for a profile.",
  ],
  [
    "/privacy/",
    "privacy/index.html",
    "Photo Privacy | Face Scorecard",
    "See what happens when you choose a photo, how to clear it and which files Face Scorecard downloads to run on your device.",
  ],
  ["/about/", "about/index.html", "About Face Scorecard",
    "Learn how Face Scorecard uses sample portraits, documents its measurements and helps you read changes between photos."],
  ["/contact/", "contact/index.html", "Contact Face Scorecard",
    "Contact Face Scorecard for tool support, accessibility feedback, privacy questions and corrections."],
  ["/terms/", "terms/index.html", "Terms of Use | Face Scorecard",
    "Read how to use Face Scorecard with permission and interpret its measurements as references for a photo."],
  [
    "/404",
    "404.html",
    "Page not found | Face Scorecard",
    "Return to the Face Scorecard attractiveness test.",
  ],
];
const specialty = {
  "facial-symmetry-test": {
    id: "symmetry",
    title: "Facial Symmetry Test",
    action: "Check the centerline",
    input:
      "Choose a straight-on portrait with the brows, cheeks and chin visible.",
    description:
      "Check facial symmetry from a photo. Inspect an overlay of the face centerline and seven feature pairs on your device.",
  },
  "facial-ratio-calculator": {
    id: "ratios",
    title: "Facial Ratio Calculator",
    action: "Measure facial ratios",
    input:
      "Use a front-facing image with both eye corners and the chin visible.",
    description:
      "Measure eye spacing, midface ratio, upper-face width to height and lower-face proportion from a photo. See the landmarks and two crop readings.",
  },
  "photo-mirror": {
    id: "mirror",
    title: "Mirror Image Online",
    action: "Flip a photo horizontally",
    input:
      "Choose, drop or paste a picture. Compare the saved and flipped views before downloading.",
    description:
      "Mirror an image online. Flip it left to right, check the saved orientation, and download a PNG with the original pixel dimensions.",
  },
};
for (const [slug, tool] of Object.entries(specialty))
  routes.push([
    "/tools/" + slug + "/",
    "tools/" + slug + "/index.html",
    tool.title + " | Face Scorecard",
    tool.description,
  ]);
const outlinePages = {
  "/tools/face-shape-detector/": {
    title: "Face Shape Detector | Face Scorecard",
    description: "Find your face shape from a photo. See the outline and measured ratios, compare close matches and get haircut ideas. Free and private.",
    tool: "face_shape_detector",
    action: "Check your face shape",
  },
  [pslPath]: {
    title: "PSL Scale & Score Test | Face Scorecard",
    description: "Look up a 1–8 PSL rating or estimate a PSL score range from a front-facing photo. See the measurement formula and score bands.",
    tool: "psl_scale",
    action: "Estimate from a photo",
  },
  "/guides/hairstyles-for-your-face-shape/": {
    title: "Hairstyles for Your Face Shape | Face Scorecard",
    description: "Choose a haircut for your face shape, hair texture and routine. Compare six face shapes, style illustrations and what to ask your stylist.",
  },
};
for (const [route, page] of Object.entries(outlinePages))
  routes.push([route, route.slice(1) + "index.html", page.title, page.description]);
if (!pslOnly) routes.push([
  repeatabilityRoute,
  repeatabilityDirectory + "index.html",
  "How Face Scorecard Scores a Photo: A Repeatability Test",
  "See how Face Scorecard calculates its photo geometry score and review 24 unchanged-file submissions and eight digitally dimmed image pairs.",
]);
// The optional online review is gated separately. Invitation QA requires
// an explicit local build, independent of the public sample walkthrough.
const photoFeatures = !pslOnly;
const inviteQA = photoFeatures && !base && !process.env.CF_PAGES_BRANCH &&
  process.env.FSC_INVITE_QA === "1";
if (photoFeatures) routes.push([
  "/blog/choosing-a-profile-photo/", "blog/choosing-a-profile-photo/index.html",
  "Would You Pick the Same Profile Photo If We Swapped A and B? | Face Scorecard",
  "Try a profile photo comparison and see what two rounds of eight simulated visits changed, from 32 px avatars to clearer retake advice.",
]);
const releaseRoutes = pslOnly ? routes.filter(([route]) => route === pslPath || route === "/404") : routes;
const samples = JSON.parse(await read("site/samples.json"));
const sampleEvidence = {
  symmetry: {
    result: `<dl class="tool-evidence-data"><div><dt>Left–right difference</dt><dd>${samples.studio.symmetry}</dd></div></dl>
      <p class="symmetry-reading-tip">The average gap is ${samples.studio.symmetry} of the distance between Sofia’s eyes. <a href="#sym-example">See how the seven pairs add up</a></p>`,
    visual: '<img src="/assets/results/symmetry-overlay.webp" width="480" height="600" alt="Actual sample result showing Sofia’s fitted centerline and seven pairs of points">',
    caption: "Sofia sample · Centerline and measured points",
    next: '<a href="/guides/facial-symmetry/">Read the centerline and percentage</a>',
  },
  ratios: {
    result: `<dl class="tool-evidence-data tool-evidence-pair"><div><dt>Eye spacing</dt><dd>${samples.studio.spacing}</dd></div><div><dt>Lower-face proportion</dt><dd>${samples.studio.proportion}</dd></div></dl>`,
    visual: '<div class="tool-visual-pair"><img src="/assets/results/ratio-eyes.webp" width="480" height="600" alt="Actual eye-spacing result showing the gap and the two eye widths"><img src="/assets/results/ratio-lower.webp" width="480" height="600" alt="Actual lower-face result showing two vertical segments from the nose"></div>',
    caption: "Sofia sample · Eye spacing and lower-face landmarks",
    next: '<a href="#ratio-reading">See what each ratio divides by</a>',
  },
  mirror: {
    result: '<div class="tool-evidence-data tool-evidence-pair"><strong>As saved</strong><strong>Flipped</strong></div>',
    visual: '<div class="tool-visual-pair"><img src="/assets/results/mirror-example.png" width="720" height="490" alt="The saved image with readable FACE SCORE text on the left"><img class="flipped-view" src="/assets/results/mirror-example.png" width="720" height="490" alt="The horizontal mirror with the letters reversed and the text panel on the right"></div>',
    caption: "Sample image · The lettering and portrait swap sides",
    next: '<a href="#mirror-example">Check which orientation to keep</a>',
  },
};
const faq = JSON.parse(await read("site/faq.json"));
const escapeText = (s) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const faqHtml = [
  ["start", "Taking the test"],
  ["score", "Understanding the score"],
  ["retry", "Photo quality and privacy"],
].map(([key, label]) => {
  const entries = faq
    .filter(({ group }) => group === key)
    .map(({ id, question, answer, sample }) => {
      const example = sample ? ' <a class="text-link" href="#try-samples-title">Try a sample</a>' : "";
      return `<dt id="${escapeText(id)}">${escapeText(question)}</dt><dd>${escapeText(answer)}${example}</dd>`;
    });
  return `<section class="faq-group"><h3>${label}</h3><dl>${entries.join("\n")}</dl></section>`;
}).join("\n");
const band = ({ low, high }) => low.toFixed(1) + "–" + high.toFixed(1);
const cases = Object.entries(samples.portraits ?? {})
  .map(
    ([id, item]) => `
  <article class="portrait-case" data-shape="${escapeText(item.shape)}">
    <img src="/assets/${id}.webp" loading="lazy" width="480" height="600" alt="${escapeText(item.alt)}">
    <div class="case-body">
      <div class="case-top"><h3>${escapeText(item.label)}</h3><span>${band(item)} <small>/ 10</small></span></div>
      <p class="case-shape">${escapeText(item.shapeLabel)}</p>
      <p>${escapeText(item.note)}</p>
      <button type="button" class="text-button" data-sample="${id}" data-label="${escapeText(item.label)}" data-metric="${escapeText(item.metric)}">Open ${escapeText(item.label)} scorecard</button>
    </div>
  </article>`,
  )
  .join("");
const featured = samples.studio;
const heroChoices = [featured, samples.hero]
  .map(
    (item, index) =>
      `<button type="button" data-portrait="${escapeText(item.id)}" data-person="${escapeText(item.label)}" data-shadow="${escapeText(item.shadow)}" data-pair="${escapeText(item.pair)}" data-score="${band(item)}" data-symmetry="${escapeText(item.symmetry)}" data-spacing="${escapeText(item.spacing)}" data-proportion="${escapeText(item.proportion)}" aria-pressed="${index === 0}" disabled>${escapeText(item.label)}</button>`,
  )
  .join("");
const quickSamples = [
  [featured.id, featured],
  [samples.hero.id, samples.hero],
  ["maya", samples.portraits.maya],
  ["kai", samples.portraits.kai],
]
  .map(
    ([id, item]) => `
  <button type="button" class="sample-photo" data-sample="${escapeText(id)}" data-label="${escapeText(item.label)}" aria-label="Try ${escapeText(item.label)} sample">
    <img src="/assets/thumbs/${escapeText(id)}.webp" width="64" height="64" decoding="async" alt="">
    <span>${escapeText(item.label)}</span>
  </button>`,
  )
  .join("");
const referenceValues = [
  {
    label: "Left–right difference",
    observed: samples.studio.symmetry,
    reference: "0%",
    extent: 30,
    units: "0–30%",
  },
  {
    label: "Eye spacing",
    observed: samples.studio.spacing,
    reference: "1.00×",
    extent: 2,
    units: "0–2 eye widths",
  },
  {
    label: "Lower-face share",
    observed: samples.studio.proportion,
    reference: "33%",
    extent: 60,
    units: "0–60%",
  },
];
const referenceRows = referenceValues
  .map(({ label, observed, reference, extent, units }) => {
    const location = (value) =>
      Math.min(100, Math.max(0, (parseFloat(value) / extent) * 100));
    return `<div class="reference-row">
    <div><strong>${label}</strong><span>${observed}</span></div>
    <div class="ruler" aria-hidden="true" style="--observed:${location(observed)}%;--reference:${location(reference)}%"><i></i><b></b></div>
    <p>Reference ${reference} <span>${units}</span></p>
  </div>`;
  })
  .join("");
const specialtyTemplate = await read("templates/specialty-tool.html");
const outlineTemplate = await read("templates/face-outline-studio.html");
const pslLookupTemplate = await read("templates/psl-lookup.html");
const haircuts = JSON.parse(await read("site/haircuts.json"));
const hairContent = Object.fromEntries(Object.entries(haircuts).flatMap(([shape, { cuts, quote }]) => [
  ["HAIR_CUTS_" + shape.toUpperCase(), Object.entries(cuts).map(([length, { name, request }]) =>
    `<dt>${escapeText(name)}</dt><dd data-cut="${length}">${escapeText(request)}</dd>`,
  ).join("\n          ")],
  ["HAIR_QUOTE_" + shape.toUpperCase(), `<blockquote>${escapeText(quote)}</blockquote>`],
]));
const shapeHaircuts = `<aside class="outline-haircut-preview" id="outline-haircuts" hidden>
  <div id="outline-haircut-options"></div>
  <p id="outline-guide-note">The full guide opens in a new tab.</p>
</aside>` + Object.entries(haircuts).map(([shape, { cuts, quote }]) =>
  `<template id="outline-haircuts-${shape}"><h3>Haircut ideas for ${profiles[shape].label.toLowerCase()} faces</h3>
  <ul>${Object.values(cuts).map(({ name }) => `<li>${escapeText(name)}</li>`).join("")}</ul>
  <p>Ask your stylist ${escapeText(quote)}</p></template>`,
).join("");
const newGuideTab = ' target="_blank" rel="noopener" aria-describedby="outline-guide-note"';
const profileImage = (key, lazy = true) =>
  `<img src="/assets/shape-atlas/${key}.webp" width="512" height="512"${lazy ? ' loading="lazy"' : ""} alt="${escapeText(profiles[key].alt)}">`;
const shapeOutline = ({ outline }) =>
  `<svg class="face-atlas-outline" viewBox="0 0 32 32" width="32" height="32" aria-hidden="true" focusable="false"><path d="${outline}"/></svg>`;
const shapePreview = (await read("templates/shape-preview.html")).replace(
  "{{SHAPE_TABS}}",
  Object.entries(profiles).map(([key, { label }]) =>
    `<button type="button" data-preview-shape="${key}" aria-pressed="${key === "oval"}"><img src="/assets/shape-atlas/${key}.webp" width="88" height="88" alt=""><span>${label}</span></button>`,
  ).join(""),
);
const shapeCards = Object.entries(profiles).map(([key, shape]) => `
  <article class="face-atlas-card" id="shape-${key}">
    <figure>${profileImage(key)}<figcaption>${escapeText(shape.cue)}</figcaption></figure>
    <div class="face-atlas-copy">
      <h3>${shape.label}${shapeOutline(shape)}</h3>
      <dl>
        <dt>Where it looks widest</dt><dd>${escapeText(shape.width)}</dd>
        <dt>What the jaw does</dt><dd>${escapeText(shape.jaw)}</dd>
        <dt>What to double-check</dt><dd>${escapeText(shape.check)}</dd>
      </dl>
      <p>${escapeText(shape.style)}</p>
      <a href="/guides/hairstyles-for-your-face-shape/#${key}">Haircut ideas for ${shape.label.toLowerCase()} faces</a>
    </div>
  </article>`).join("");
const shapeReferenceRows = Object.entries(profiles).map(([key, shape]) =>
  `<tr><th scope="row"><a href="#shape-${key}">${shapeOutline(shape)}${shape.label}</a></th>${shape.reference.map((value) => `<td>${escapeText(value)}</td>`).join("")}</tr>`,
).join("\n");
const pairButtons = comparisons.map(({ id, shapes }, index) =>
  `<button type="button" data-compare-pair="${id}" aria-pressed="${index === 0}">${shapes.map((key) => profiles[key].label).join(" vs ")} </button>`,
).join("");
const pairPanels = comparisons.map(({ id, shapes, question, test }) =>
  `<article class="shape-pair-panel" data-pair-panel="${id}">
    <div class="shape-pair-images">${shapes.map((key) => `<figure>${profileImage(key)}<figcaption>${profiles[key].label}</figcaption></figure>`).join("")}</div>
    <div><h3>${escapeText(question)}</h3><p>${escapeText(test)}</p><p class="shape-pair-links">${shapes.map((key) => `<a href="#shape-${key}">${profiles[key].label} profile</a>`).join("")}</p></div>
  </article>`,
).join("");
await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });
await cp(dir("site/assets"), join(dist, "assets"), { recursive: true });
const homeStart = await buildVision(root, dist);
if (!pslOnly)
  await cp(dir("site/" + repeatabilityDirectory + "files"), join(dist, repeatabilityDirectory, "files"), { recursive: true });
const header = await read("templates/header.html"),
  footer = await read("templates/footer.html");
const toolLinks = [
  ["/", "Attractiveness Test"],
  ["/tools/face-shape-detector/", "Face Shape Detector"],
  [pslPath, "PSL Scale"],
  ["/tools/facial-symmetry-test/", "Facial Symmetry Test"],
  ["/tools/facial-ratio-calculator/", "Facial Ratio Calculator"],
  ["/tools/photo-mirror/", "Photo Mirror"],
  [phiPath, "Golden Ratio Face Calculator"],
];
const guideLinks = [
  ["/guides/hairstyles-for-your-face-shape/", "Hairstyles by face shape"],
  ["/guides/take-a-test-photo/", "How to take a test photo"],
  ["/guides/read-your-score/", "How to read a score range"],
  ["/guides/facial-symmetry/", "What facial symmetry measures"],
  ["/blog/what-an-attractiveness-test-measures/", "Attractiveness test research"],
];
const methodLinks = [
  ["/#how-it-works", "How the test works"],
  ["/#report-preview", "Sample report"],
  ["/#examples", "Sample results"],
  ["/method/", "Scoring method"],
  ["/privacy/", "Photo privacy"],
];
const supportLinks = [
  ["/about/", "About"],
  ["/contact/", "Contact"],
  ["/terms/", "Terms of use"],
];
const pslLinks = [
  [pslPath + "#look-up", "Look up a score"],
  [pslPath + "#outline-studio", "Estimate from a photo"],
  [pslPath + "#psl-chart", "Score bands"],
  [pslPath + "#psl-formula", "Scoring method"],
  [pslPath + "#psl-faq-title", "Photo privacy and FAQ"],
];
const pslExample = pslEstimate(0.03, 0.90, [1.11, 1, 0.75, 0.33]);
const pslBandExamples = [
  { title: "Where the midpoint starts", scores: [3.9, 4.0] },
  { title: "Where the next band starts", scores: [4.9, 5.0] },
  { title: "At the scale ceiling", scores: [8.0] },
].map(({ title, scores }) =>
  `<article><h4>${title}</h4><dl>${scores.map((score) => {
    const band = lookupPsl(score);
    return `<div><dt>${score.toFixed(1)}</dt><dd><a href="#psl-band-${band.min}">${escapeText(band.title)}</a></dd></div>`;
  }).join("")}</dl></article>`,
).join("\n");
const renderedPages = new Map();
for (const [route, file, title, description] of releaseRoutes) {
  let content = await read("site/" + file);
  const outline = outlinePages[route];
  const guided = outline?.tool === "face_shape_detector";
  if (outline?.tool)
    content = content.replace("{{OUTLINE_STUDIO}}", outlineTemplate
      .replace("{{OUTLINE_MODE}}", outline.tool)
      .replace("{{OUTLINE_ACTION}}", outline.action)
      .replace("{{OUTLINE_INTRO}}", guided
        ? "Face the camera in soft light. Leave space above your brows and below your chin."
        : "Use a front-facing photo in soft, even light.")
      .replace("{{OUTLINE_FORMATS}}", guided
        ? "Drag and drop on desktop · JPG, PNG, WebP or compatible HEIC · up to 10 MB"
        : '<span class="psl-drag-note">Drop a photo · </span>JPG, PNG, WebP or compatible HEIC · Up to 10 MB')
      .replace("{{OUTLINE_MANUAL}}", guided
        ? '<a class="shape-manual-entry" href="#measure-face-shape">Measure by hand without a photo</a>' : "")
      .replace("\n{{OUTLINE_LOOKUP}}", route === pslPath ? "\n" + pslLookupTemplate.trimEnd() : "")
      .replace("{{SHAPE_PREVIEW}}", guided ? shapePreview : "")
      .replace("{{OUTLINE_HAIRCUTS}}", guided ? shapeHaircuts : "")
      .replaceAll("{{OUTLINE_GUIDE_TARGET}}", guided ? newGuideTab : "")
      .replace("{{OUTLINE_PREVIEW_HIDDEN}}", guided ? " hidden" : "")
      .replace("{{OUTLINE_COMPARE_LINK}}", guided
        ? '<a id="outline-compare" class="text-link" href="#compare-face-shapes" hidden>Compare similar shapes</a>' : "")
      .replace("{{OUTLINE_SAMPLE_HEADING}}", guided ? "Try a guided demo" : "Try a demo portrait")
      .replace("{{OUTLINE_SAMPLE_TIP}}", guided ? '<p class="outline-sample-tip">Kai and Maya add a jaw cue. You’ll see the photo-only match too.</p>' : "")
      .replace("{{OUTLINE_SAMPLE_CHOICES}}", Object.entries(outlineDemos).map(([image, { name, cue }]) =>
        `<button type="button" data-outline-sample="${image}" aria-pressed="false"><img src="/assets/${image}.webp" width="50" height="58" alt=""><span>${name}${guided ? `<small>${cue}</small>` : ""}</span></button>`,
      ).join("")));
  if (pslOnly && route === "/404")
    content = `<main id="main" class="wrap reading"><h1>Page not found</h1><p><a href="${pslPath}">Open the PSL Scale</a></p></main>`;
  const home = route === "/";
  const article = route.startsWith("/blog/");
  const repeatabilityStudy = route === repeatabilityRoute;
  const hasAdSenseContent = !pslOnly && adSenseContentRoutes.has(route);
  const tool = route.startsWith("/tools/")
    ? specialty[route.split("/")[2]]
    : undefined;
  if (tool) {
    const proof = sampleEvidence[tool.id];
    content = content.replace(
      "{{SPECIALTY_TOOL}}",
      specialtyTemplate
        .replace("{{SPECIALTY_ID}}", tool.id)
        .replace("{{SPECIALTY_ACTION}}", escapeText(tool.action))
        .replace("{{SPECIALTY_INPUT}}", escapeText(tool.input))
        .replace("{{SPECIALTY_PROOF}}", proof.result)
        .replace("{{SPECIALTY_VISUAL}}", proof.visual)
        .replace("{{SPECIALTY_CAPTION}}", escapeText(proof.caption))
         .replace("{{SPECIALTY_NEXT}}", proof.next)
        .replace("{{SPECIALTY_LABEL}}", tool.id === "mirror" ? "PNG example" : "Sofia sample")
        .replace("{{SPECIALTY_FORMATS}}", tool.id === "mirror"
          ? "JPG, PNG, WebP or compatible HEIC · Up to 10 MB and 16 megapixels · PNG at original pixel size"
          : "JPG, PNG, WebP or compatible HEIC · Up to 10 MB · On-device processing"),
    );
  }
  const indexable = production && route !== "/404";
  const link = ([url, label]) =>
    `<a href="${url}"${url === route ? ' aria-current="page"' : ""}>${label}</a>`;
  const links = (items) => items.map(link).join("");
  const panel = (label, items) =>
    `<details class="site-group" data-site-disclosure><summary>${label}</summary><div class="site-group-panel">${links(items)}</div></details>`;
  const mobileGroup = (label, items) =>
    `<div class="mobile-nav-group"><strong>${label}</strong>${links(items)}</div>`;
  const testEntry = '<a class="site-nav-action" href="/#upload">Test a photo</a>';
  const localRoute = !pslOnly && italianAlternate(route);
  const languageLink = localRoute ? `<a href="${localRoute}" lang="it" hreflang="it">Italiano</a>` : "";
  const desktopNav = pslOnly
    ? links(pslLinks.slice(0, 3))
    : panel("Tools", toolLinks) + panel("Guides", guideLinks) + link(methodLinks[1]) + testEntry;
  const mobileNav = pslOnly ? mobileGroup("PSL Scale", pslLinks) : testEntry +
    mobileGroup("Photo tools", toolLinks) + mobileGroup("Guides &amp; research", guideLinks) +
    mobileGroup("How it works", methodLinks);
  const phiSample = ratioFromGuides(goldenSample.guides, goldenSample.size, goldenSample.size);
  const values = {
    PSL_LAUNCH_PRIVACY: production && pslOnly
      ? `<p class="wrap">The tool measures photos in your browser. ${analyticsPrivacy} ${photoEventPrivacy} ${googlePrivacy}</p>`
      : "",
    ...hairContent,
    SCORE_GUIDE_RANGES: [["Original", samples.studio], ["Shaded copy", samples.sidelight]].map(([label, item]) => {
      const start = Math.min(samples.studio.low, samples.sidelight.low);
      const end = Math.max(samples.studio.high, samples.sidelight.high);
      const left = (item.low - start) / (end - start) * 100;
      const width = (item.high - item.low) / (end - start) * 100;
      return `<div><span>${label}</span><div class="field-range-track" aria-hidden="true"><i style="--left:${left}%;--width:${width}%"></i></div><strong>${band(item)}</strong></div>`;
    }).join(""),
    PHI_GUIDES: Object.entries(guideNames).map(([name, label]) =>
      `<span class="phi-line" aria-hidden="true" data-phi-line="${name}" data-dir="${name === "hairline" || name === "chin" ? "y" : "x"}" style="--position:${goldenSample.guides[name]}%"><b>${label}</b></span>`).join(""),
    PHI_OPTIONS: Object.entries(guideNames).map(([name, label]) => `<option value="${name}">${label}</option>`).join(""),
    PHI_SLIDERS: Object.entries(guideNames).map(([name, label]) =>
      `<div class="phi-slider"><label for="phi-line-${name}">${label}</label><input id="phi-line-${name}" name="${name}" type="range" min="0" max="100" step="0.1"><button class="button secondary" type="button" data-phi-place="${name}" aria-label="Set ${label.toLowerCase()} guide">Set</button></div>`).join(""),
    PHI_SAMPLE_VALUE: phiSample.ratio.toFixed(3),
    PHI_SAMPLE_DIFF: describeDifference(phiSample.difference).replace(/^Within/, "within"),
    PHI_ROWS: [145, 161.8, 180].map((height) => {
      const reading = compareWithPhi(height, 100);
      return `<tr><th scope="row">${height}</th><td>${reading.ratio.toFixed(3)} : 1</td><td>${describeDifference(reading.difference)}</td></tr>`;
    }).join(""),
    FAQ: faqHtml,
    REFERENCE_ROWS: referenceRows,
    HERO_ID: escapeText(featured.id),
    HERO_NAME: escapeText(featured.label),
    HERO_SHADOW: escapeText(featured.shadow),
    HERO_PAIR: escapeText(featured.pair),
    QUICK_SAMPLES: quickSamples,
    HERO_CHOICES: heroChoices,
    HERO_BAND: band(featured),
    HERO_SYMMETRY: featured.symmetry,
    HERO_SPACING: featured.spacing,
    HERO_PROPORTION: featured.proportion,
    SHADE_SPACING: samples.sidelight.spacing,
    SHADE_PROPORTION: samples.sidelight.proportion,
    PORTRAIT_CASES: cases,
    STUDIO_BAND: band(samples.studio),
    SIDE_BAND: band(samples.sidelight),
    SIDE_SYMMETRY: escapeText(samples.sidelight.symmetry),
    SIDE_SPACING: escapeText(samples.sidelight.spacing),
    SIDE_PROPORTION: escapeText(samples.sidelight.proportion),
    STUDIO_SYMMETRY: escapeText(samples.studio.symmetry),
    STUDIO_SPACING: escapeText(samples.studio.spacing),
    STUDIO_PROPORTION: escapeText(samples.studio.proportion),
    STUDIO_INSIGHT: escapeText(samples.studio.insight),
    SHAPE_CARDS: shapeCards,
    SHAPE_REFERENCE_ROWS: shapeReferenceRows,
    SHAPE_PAIR_BUTTONS: pairButtons,
    SHAPE_PAIR_PANELS: pairPanels,
    PSL_ROWS: pslBands.map(({ min, label, title, text }) =>
      `<tr id="psl-band-${min}"><th scope="row">${escapeText(label)}</th><td><strong>${escapeText(title)}</strong><p>${escapeText(text)}</p></td></tr>`,
    ).join("\n"),
    PSL_BAND_LINKS: pslBands.map(({ min, label, title }) =>
      `<li><a href="#psl-band-${min}" data-psl-band="${min}" aria-label="${escapeText(label + " " + title)}">${escapeText(label)}</a></li>`,
    ).join(""),
    PSL_BAND_EXAMPLES: pslBandExamples,
    PSL_FORMULA_ROWS: pslRules.map((rule) =>
      `<div><dt>${escapeText(rule.label)} <b>${Math.round(rule.weight * 100)}%</b></dt><dd>Reference ${formatPslReading(rule.target, rule)}. Fit reaches zero at a difference of ${rule.percent ? (rule.tolerance * 100) + " percentage points" : formatPslReading(rule.tolerance, rule)}.</dd></div>`,
    ).join(""),
    PSL_EXAMPLE_READINGS: pslExample.components.map((item) =>
      `<li><span>${escapeText(item.label)}</span> <strong>${formatPslReading(item.value, item)}</strong><small>+${(7 * item.weight * item.fit).toFixed(2)} points</small></li>`,
    ).join(""),
    PSL_EXAMPLE_SCORE: pslExample.score.toFixed(1),
  };
  content = content.replace(/\{\{(\w+)\}\}/g, (_, key) => values[key]);
  const head = [
    '<!doctype html><html lang="en-US"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">',
    "<title>" + title + "</title>",
    '<meta name="description" content="' + description + '">',
    '<meta name="theme-color" content="#faf8f2">',
    '<link rel="icon" href="/assets/icon.png" type="image/png">',
    ...(home ? [`<script data-home-start>${homeStart}</script>`] : []),
    '<link rel="stylesheet" href="/assets/site.css">',
    '<link rel="stylesheet" href="/assets/editorial.css">',
    '<link rel="stylesheet" href="/assets/studio.css">',
    '<link rel="stylesheet" href="/assets/navigation.css">',
    '<script type="module" src="/assets/interaction.js"></script>',
  ];
  if (photoFeatures && route === "/blog/choosing-a-profile-photo/")
    head.push('<link rel="stylesheet" href="/assets/profile-lab/story.css">');
  if (article)
    head.push('<link rel="stylesheet" href="/assets/research/article.css">');
  if (repeatabilityStudy)
    head.push('<link rel="stylesheet" href="' + repeatabilityRoute + 'files/study.css">');
  if (indexable)
    head.push(
      '<link rel="canonical" href="' + base + route + '">',
      '<meta property="og:url" content="' + base + route + '">',
      ...(route === "/privacy/" ? [] : [tagManager]),
    );
  else head.push('<meta name="robots" content="noindex, nofollow">');
  if (!pslOnly && route !== "/404") head.push('<script type="module" src="/assets/analytics-choice.js"></script>');
  if (indexable && home)
    head.push(`<meta name="google-adsense-account" content="${adSensePublisher}">`);
  if (indexable && adSenseScriptEnabled && hasAdSenseContent)
    head.push(`<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${adSensePublisher}" crossorigin="anonymous"></script>`);
  if (hasAdSenseContent)
    head.push('<script type="module" src="/assets/consent-settings.js"></script>');
  head.push(
    '<meta property="og:title" content="' +
      title +
      '"><meta property="og:description" content="' +
      description +
      '"><meta property="og:type" content="' +
      (article || repeatabilityStudy ? "article" : "website") +
      '">',
  );
  if (article && indexable) {
    const metadata = articleData(base, route, content, description);
    head.push(
      '<meta property="og:image" content="' + metadata.image + '">',
      '<meta property="article:published_time" content="' + metadata.datePublished + '">',
      jsonLd(metadata),
    );
  }
  if (indexable && route.startsWith("/tools/"))
    head.push(jsonLd(application(base, route, title.split(" | ")[0], "en-US")));
  if (indexable && repeatabilityStudy) head.push(jsonLd(dataset(base, route)));
  if (route === phiPath)
    head.push('<link rel="stylesheet" href="/assets/field-guide.css">', '<link rel="stylesheet" href="/assets/golden-ratio.css">', '<script type="module" src="/assets/golden-ratio-tool.js"></script>');
  if (tool)
    head.push('<script type="module" src="/assets/specialty.js"></script>');
  if (tool || fieldGuideRoutes.has(route))
    head.push('<link rel="stylesheet" href="/assets/field-guide.css">');
  if (outline)
    head.push('<link rel="stylesheet" href="/assets/face-outline.css">');
  if (outline?.tool)
    head.push('<script type="module" src="/assets/face-outline-tool.js"></script>');
  if (route === "/guides/hairstyles-for-your-face-shape/") {
    head.push('<link rel="stylesheet" href="/assets/hair-guide.css">');
    head.push('<script type="module" src="/assets/hair-guide.js"></script>');
  }
  if (route === pslPath)
    head.push('<link rel="stylesheet" href="/assets/psl-scale.css">');
  if (guided) {
    head.push('<link rel="stylesheet" href="/assets/shape-atlas.css">');
    head.push('<script type="module" src="/assets/shape-atlas-view.js"></script>');
  }
  let structuredData;
  if (home) {
    head.push(
      '<link rel="preload" href="/assets/titles.woff2" as="font" type="font/woff2" crossorigin>',
      '<script type="module" src="/assets/tool.js"></script>',
      '<script type="module" src="/assets/demo.js"></script>',
    );
    if (indexable) {
      head.push(
        '<meta property="og:image" content="' +
          base +
          '/assets/studio-measured.webp">',
      );
      structuredData = {
        "@context": "https://schema.org",
        "@graph": [
          application(base, route, "Face Scorecard", "en-US"),
          {
            "@type": "FAQPage",
            mainEntity: faq.map(({ question, answer }) => ({
              "@type": "Question",
              name: question,
              acceptedAnswer: { "@type": "Answer", text: answer },
            })),
          },
        ],
      };
      head.push(jsonLd(structuredData));
    }
  }
  const pageHeader = header.replace("{{BRAND_URL}}", pslOnly ? pslPath : "/")
    .replace("{{WIDE_NAV}}", desktopNav).replace("{{MOBILE_NAV}}", mobileNav);
  const sharedFooter = footer.replace("{{FOOTER_TOOLS}}", links(toolLinks))
    .replace("{{FOOTER_GUIDES}}", links(guideLinks))
    .replace("{{FOOTER_CONSENT}}", hasAdSenseContent
      ? '<button class="text-button consent-settings" type="button" data-consent-settings hidden>Privacy and cookie settings</button>'
      : "");
  if (localRoute) {
    renderedPages.set(route, {
      header: pageHeader, body: content, head, structuredData,
      footer: sharedFooter.replace("{{FOOTER_METHOD}}", links([...methodLinks, ...supportLinks])),
    });
  }
  const pageFooter = pslOnly
    ? `<footer class="site-footer site-directory"><div class="wrap directory-grid standalone-footer-links"><div class="directory-intro"><a class="brand" href="${pslPath}">Face Scorecard</a><p>Look up a PSL band or estimate a photo score on your device.</p></div><nav aria-label="PSL tools and method"><strong>PSL scale</strong>${links(pslLinks)}</nav></div></footer>`
    : sharedFooter.replace("{{FOOTER_METHOD}}", links([...methodLinks, ...supportLinks]) + languageLink);
  const path = join(dist, file);
  await mkdir(join(path, ".."), { recursive: true });
  await writeFile(path, head.join("\n") + "</head><body>" + pageHeader + content + pageFooter + "</body></html>\n");
}
if (!pslOnly)
  await renderItalianPages({
    sourceDir: dir("site"), dist, production, origin: base, renderedPages,
  });
const dep = dir("node_modules/@vladmandic/face-api");
await cp(join(dep, "LICENSE"), join(dist, "vendor/FACE-API-LICENSE.txt"));
await cp(dir("licenses"), join(dist, "vendor/licenses"), { recursive: true });
await mkdir(join(dist, "vendor/wasm"), { recursive: true });
const wasm = dir("node_modules/@tensorflow/tfjs-backend-wasm/dist");
for (const name of await readdir(wasm)) {
  if (name.startsWith("tfjs-backend-wasm") && name.endsWith(".wasm"))
    await cp(join(wasm, name), join(dist, "vendor/wasm", name));
}
for (const [pkg, files] of [
  [
    "@fontsource-variable/bricolage-grotesque",
    [["bricolage-grotesque-latin-wght-normal.woff2", "titles.woff2"]],
  ],
  [
    "@fontsource-variable/dm-sans",
    [["dm-sans-latin-wght-normal.woff2", "sans.woff2"]],
  ],
  [
    "@fontsource/instrument-serif",
    [
      ["instrument-serif-latin-400-normal.woff2", "instrument.woff2"],
      ["instrument-serif-latin-400-italic.woff2", "instrument-italic.woff2"],
    ],
  ],
]) {
  for (const [from, to] of files)
    await cp(
      dir("node_modules/" + pkg + "/files/" + from),
      join(dist, "assets", to),
    );
  await cp(
    dir("node_modules/" + pkg + "/LICENSE"),
    join(dist, "assets", pkg.split("/")[1] + "-LICENSE.txt"),
  );
}
const publicPaths = releaseRoutes.map(([route]) => route).filter((route) => route !== "/404");
if (!pslOnly) publicPaths.push(...frameRoutes,...italianPages.map(({ route }) => route));
if (!pslOnly) {
  publicPaths.push("/sv/frisyr-efter-ansiktsform/","/sv/ansiktsform/","/sv/","/sv/ansiktssymmetri/");
  for (const route of ["/","/it/"]) {
    const file = join(dist,route,"index.html");
    const alternate = production ? languageAlternates(route,base).replaceAll("xhtml:link","link") : "";
    let html = (await readFile(file,"utf8")).replace("</head>",alternate+"</head>");
    if (route !== "/sv/") {
      html = html
        .replace(/(<\/nav>\s*<\/div>\s*<\/footer>)/,'<a href="/sv/" lang="sv" hreflang="sv">Svenska</a>$1');
      if (route === "/") html = html.replace("</h1>",'</h1><a href="/sv/" lang="sv" id="sv-entry" hidden>Öppna testet på svenska →</a><script>if(navigator.language.startsWith("sv")) document.getElementById("sv-entry").hidden=false;</script>');
    }
    await writeFile(file,html);
  }
}
const alternateNamespace = pslOnly ? "" : ' xmlns:xhtml="http://www.w3.org/1999/xhtml"';
const siteMap = publicPaths
  .map((route) => "<url><loc>" + base + route + "</loc>" +
    (pslOnly ? "" : (frameLinks(route, base) || languageAlternates(route, base))) + "</url>")
  .join("");
if (production)
  await writeFile(
    join(dist, "sitemap.xml"),
    '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"' + alternateNamespace + ">" +
      siteMap +
      "</urlset>\n",
  );
if (production) await cp(dir("site/ads.txt"), join(dist, "ads.txt"));
await writeFile(
  join(dist, "robots.txt"),
  production
    ? "User-agent: *\nAllow: /\nSitemap: " + base + "/sitemap.xml\n"
    : "User-agent: *\nDisallow: /\n",
);
await writeFile(
  join(dist, "_headers"),
  "/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  Permissions-Policy: camera=(self), microphone=(), geolocation=()\n" +
    (production ? "" : "  X-Robots-Tag: noindex, nofollow\n") +
    ["/privacy/", "/it/privacy/"].map(path =>
      path + "\n  Cache-Control: public, max-age=0, must-revalidate, no-transform\n" +
      "  Content-Security-Policy: script-src 'self'; connect-src 'self'\n"
    ).join(""),
);
console.log(
  "Built " +
    (releaseRoutes.length + (pslOnly ? 0 : italianPages.length + 4 + frameRoutes.length)) +
    " routes for " +
    (production ? base : "private preview (noindex)"),
);

// Preview builds render the controls without binding any paid service.
// A locked production deployment keeps V2.1 local until the release checks pass.
if (photoFeatures) {
  const { installLab } = await import("./profile-vision/install.mjs");
  const { stage, bundlePhotoWorker } = await import("./profile-vision/deploy.mjs");
  const cloud = !inviteQA && (!production || stage === "live");
  await installLab(dist, { inviteQA, cloud });
  if (production) await bundlePhotoWorker(dist);
}

if (!pslOnly) await (await import("./swedish.mjs")).swedish(dist,base);
if (!pslOnly) await (await import("./swedish.mjs")).symmetryPage(dist,production?base:"",languageAlternates);
if (!pslOnly) await (await import("./swedish.mjs")).shapePage(dist,production?base:"",languageAlternates);
if (!pslOnly) await (await import("./swedish.mjs")).hairPage(dist,production?base:"",languageAlternates);
import {buildFrames,frameRoutes,frameLinks} from "./frames.mjs";
if (!pslOnly) await buildFrames(dist,production?base:"");
if (!pslOnly) await (await import("./version-home.mjs")).versionHome(dist,publicPaths);
