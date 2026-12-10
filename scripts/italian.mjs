import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { formatPslReading, outlineDemos, pslBands, pslEstimate, pslRules, shapeNames } from "../site/assets/face-outline.js";
import { messages } from "../site/assets/locale/it.js";

export const italianPages = [
  {
    route: "/it/", file: "it/index.html", equivalent: "/",
    label: "Test bellezza viso", title: "Test bellezza viso da foto | Face Scorecard",
    description: "Prova il test di bellezza del viso gratis. Analizza un selfie, leggi il punteggio geometrico da 1 a 10 e confronta due scatti. La foto resta sul dispositivo.",
    scripts: ["tool.js"],
  },
  {
    route: "/it/forma-del-viso/", file: "it/forma-del-viso/index.html", equivalent: "/tools/face-shape-detector/",
    label: "Forma del viso", title: "Forme del viso: scopri la tua forma con una foto | Face Scorecard",
    description: "Scopri come capire la forma del viso con una foto o quattro misure allo specchio. Confronta sei forme e controlla il risultato. Gratis e senza registrazione.",
    tool: "face_shape_detector", css: "shape-atlas.css", scripts: ["face-outline-tool.js"],
  },
  {
    route: "/it/tagli-capelli-viso-tondo/", file: "it/tagli-capelli-viso-tondo/index.html",
    label: "Tagli per viso tondo", title: "Tagli di capelli per viso tondo: corti, medi e lunghi | Face Scorecard",
    description: "Confronta tagli corti, medi e lunghi per il viso tondo. Vedi come cambia il contorno con il volume e trova una richiesta da portare al parrucchiere.",
    css: "hair-guide.css", scripts: ["locale/hair-it.js"],
  },
  {
    route: "/it/psl-scale/", file: "it/psl-scale/index.html", equivalent: "/tools/psl-scale/",
    label: "PSL Scale", title: "PSL Scale: test da foto e tabella dei punteggi | Face Scorecard",
    description: "Stima il punteggio PSL da una foto o consulta la fascia di un voto da 1 a 8. Leggi la tabella e le misure usate da Face Scorecard.",
    tool: "psl_scale", css: "psl-scale.css", scripts: ["face-outline-tool.js"],
  },
];

export function italianAlternate(route) {
  return italianPages.find((page) => page.equivalent === route)?.route;
}

export function languageAlternates(route, origin) {
  const pair = italianPages.find((page) => page.equivalent && [page.equivalent, page.route].includes(route));
  if (!pair) return "";
  return [["en-US", pair.equivalent], ["it", pair.route]].map(([lang, path]) =>
    `<xhtml:link rel="alternate" hreflang="${lang}" href="${origin}${path}"/>`,
  ).join("");
}

const escape = (value) => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;");
const it = (text) => messages[text] ?? text;
const decimal = (value, digits) => value.toFixed(digits).replace(".", ",");
const reading = (value, rule) => formatPslReading(value, rule).replace(".", ",");
const styles = ["site.css", "editorial.css", "studio.css", "navigation.css", "face-outline.css"];

const profiles = {
  round: ["Guance spesso evidenti, mandibola curva e lunghezza vicina alla larghezza.", "Controlla se il viso rimane quasi largo quanto lungo, anche dopo aver raccolto i capelli.", "Prova un taglio con volume in sommità o ciocche che scendono sotto la mandibola."],
  oval: ["Viso più lungo che largo, con un passaggio morbido dagli zigomi al mento.", "Confronta la lunghezza con quella di un profilo tondo e osserva quanto si restringe la mandibola.", "Prova ciocche laterali leggere o un taglio scalato sulle spalle."],
  square: ["Fronte e mandibola di larghezza simile, con angoli ben visibili lungo la mandibola.", "Parti dagli angoli sotto le orecchie: un profilo tondo tende a curvare senza un angolo netto.", "Una riga laterale o onde morbide possono mettere in risalto gli angoli."],
  oblong: ["Lunghezza evidente rispetto alla larghezza, con lati piuttosto dritti.", "Confronta il restringimento verso il mento con quello di un profilo ovale.", "Se vuoi più larghezza visiva, porta un po’ di volume alle tempie o alle guance."],
  heart: ["Parte alta più ampia e mandibola che si restringe verso il mento.", "Guarda se la fronte appare più ampia degli zigomi.", "Un carré con pienezza vicino alla mandibola può spostare il volume verso il basso."],
  diamond: ["Zigomi più larghi, fronte e mento più stretti.", "Se gli zigomi sporgono più delle tempie, confronta il profilo a diamante con quello a cuore.", "Una riga aperta mostra gli zigomi; onde sotto le guance spostano il volume verso il basso."],
};

function photoStudio(page, template, lookup) {
  const shape = page.tool === "face_shape_detector";
  const resultTips = shape ? `<aside class="outline-haircut-preview" id="outline-haircuts" hidden><div id="outline-haircut-options"></div></aside>` +
    Object.entries(profiles).map(([key, [, , style]]) =>
      `<template id="outline-haircuts-${key}"><h3>Un’idea per il taglio</h3><p>${escape(style)}</p></template>`
    ).join("") : "";
  const samples = Object.entries(outlineDemos).map(([image, { name, cue }]) =>
    `<button type="button" data-outline-sample="${image}" aria-pressed="false"><img src="/assets/${image}.webp" width="50" height="58" alt=""><span>${name}${shape ? `<small>${escape(it(cue))}</small>` : ""}</span></button>`
  ).join("");
  const values = {
    CAMERA: "{{CAMERA}}",
    OUTLINE_MODE: page.tool,
    OUTLINE_ACTION: shape ? "Analizza il contorno del viso" : "Stima il PSL da una foto",
    OUTLINE_INTRO: "Usa una foto frontale, con luce uniforme e tutto il mento in vista.",
    OUTLINE_FORMATS: "JPG, PNG, WebP o HEIC compatibile · fino a 10 MB",
    OUTLINE_LOOKUP: shape ? "" : lookup,
    OUTLINE_HAIRCUTS: resultTips,
    OUTLINE_COMPARE_LINK: shape ? '<a class="text-link" id="outline-compare" href="#compare-face-shapes" hidden>Confronta le forme simili</a>' : "",
    OUTLINE_SAMPLE_HEADING: "Prova un ritratto di esempio",
    OUTLINE_SAMPLE_CHOICES: samples,
    OUTLINE_SAMPLE_TIP: shape ? "<p class=\"outline-sample-tip\">Kai e Maya mostrano come un indizio sulla mandibola può affinare il risultato.</p>" : "",
  };
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => values[key]);
}

function links(page) {
  const ordered = [italianPages[0], italianPages[1], italianPages[3], italianPages[2]];
  const navigation = ordered.map(({ label, route }) =>
    `<a href="${route}"${route === page.route ? ' aria-current="page"' : ""}>${label}</a>`,
  ).join("");
  const englishRoute = page.equivalent ?? "/guides/hairstyles-for-your-face-shape/";
  const englishLabel = page.equivalent ? "English" : "Guida completa (EN)";
  const switcher = `<a href="${englishRoute}" hreflang="en-US"${page.equivalent ? ' lang="en"' : ""}>${englishLabel}</a>`;
  return { navigation, switcher };
}

export async function renderItalianPages({ sourceDir, dist, production, origin, tagManager, showAds, adSensePublisher }) {
  const [studio, lookup, camera] = await Promise.all(["studio", "lookup", "camera"].map((file) =>
    readFile(join(sourceDir, "it", "_" + file + ".html"), "utf8"),
  ));
  const pslExample = pslEstimate(0.03, 0.90, [1.11, 1, 0.75, 0.33]);
  const values = {
    CAMERA: camera,
    SHAPE_CARDS: Object.entries(profiles).map(([key, [clue, check]]) =>
      `<article id="shape-${key}" class="it-shape-card">
        <img src="/assets/shape-atlas/${key}.webp" width="512" height="512" loading="lazy" alt="Ritratto illustrativo: ${escape(it(shapeNames[key]).toLowerCase())}">
        <div><h3>${escape(it(shapeNames[key]))}</h3><p>${escape(clue)}</p><p>${escape(check)}</p>${key === "round" ? '<a href="/it/tagli-capelli-viso-tondo/">Tagli per il viso tondo</a>' : ""}</div>
      </article>`,
    ).join("\n"),
    PSL_ROWS: pslBands.map(({ min, label, title, text }) =>
      `<tr id="psl-band-${min}"><th scope="row">${label.replaceAll(".", ",")}</th><td><strong>${escape(it(title))}</strong><p>${escape(it(text))}</p></td></tr>`,
    ).join("\n"),
    PSL_FORMULA: pslRules.map((rule) => `<div><dt>${escape(it(rule.label))} <b>${Math.round(rule.weight * 100)}%</b></dt>
      <dd>Riferimento ${reading(rule.target, rule)}. Lo scarto che azzera il contributo è ${rule.percent ? Math.round(rule.tolerance * 100) + " punti percentuali" : reading(rule.tolerance, rule)}.</dd></div>`).join("\n"),
    PSL_EXAMPLE: `<p>In un esempio con uno scarto sinistra–destra del 3%, una distanza tra gli occhi di 0,90×, un rapporto mandibola–zigomi di 0,75× e un rapporto sopracciglia–mento di 1,11×, il risultato di un ritaglio è <strong>${decimal(pslExample.score, 1)} / 8</strong>.</p>`,
    PRIVACY_NOTE: production
      ? 'Google Tag Manager carica Google Analytics per misurare le visite e l’uso degli strumenti, secondo le impostazioni di consenso. Gli eventi escludono foto, nomi dei file, punti del viso e punteggi.' +
        (showAds ? ' Questa versione carica anche Google AdSense.' : '')
      : 'In anteprima puoi provare gli strumenti. Gli eventi di prova restano nella pagina.',
  };
  for (const page of italianPages) {
    const content = (await readFile(join(sourceDir, page.file), "utf8"))
      .replace(/\{\{(\w+)\}\}/g, (_, key) => {
        if (key === "OUTLINE_STUDIO") return photoStudio(page, studio, lookup).replace("{{CAMERA}}", camera);
        if (!(key in values)) throw new Error("Missing Italian template value: " + key);
        return values[key];
      });
    const { navigation, switcher } = links(page);
    const indexTags = production
      ? `<link rel="canonical" href="${origin}${page.route}"><meta property="og:url" content="${origin}${page.route}">${tagManager}`
      : '<meta name="robots" content="noindex, nofollow">';
    const ads = showAds ? `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${adSensePublisher}" crossorigin="anonymous"></script>` : "";
    const css = [...styles, ...(page.css ? [page.css] : []), "locale/it.css"].map((file) => `<link rel="stylesheet" href="/assets/${file}">`).join("");
    const modules = ["interaction.js", ...page.scripts].map((file) => `<script type="module" src="/assets/${file}"></script>`).join("");
    const header = `<a class="skip" href="#main">Vai al contenuto</a>
      <header class="masthead site-masthead it-header"><div class="wrap nav-inner">
        <a class="brand" href="/it/" aria-label="Face Scorecard: pagina iniziale"><span class="brand-mark" aria-hidden="true"><i></i></span><span>Face Scorecard</span></a>
        <nav class="wide-nav" aria-label="Navigazione principale">${navigation}${switcher}</nav>
        <details class="nav-menu" data-site-disclosure><summary>Menu <span class="menu-lines" aria-hidden="true"></span></summary><nav aria-label="Navigazione mobile">${navigation}${switcher}</nav></details>
      </div></header>`;
    const footer = `<footer class="site-footer site-directory it-footer"><div class="wrap it-footer-grid">
      <div class="directory-intro"><a class="brand" href="/it/">Face Scorecard</a><p>Misure del viso da foto e idee per il tuo prossimo taglio.</p></div>
      <nav aria-label="Strumenti e guide"><strong>Strumenti e guide</strong>${navigation}</nav>
      <nav aria-label="Lingua e informazioni"><strong>Lingua e informazioni</strong>${switcher}<a href="/it/#privacy-foto">Riservatezza delle foto</a><a href="/privacy/" hreflang="en-US">Informativa completa (EN)</a></nav>
    </div></footer>`;
    const output = join(dist, page.file);
    await mkdir(dirname(output), { recursive: true });
    await writeFile(output, `<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escape(page.title)}</title>
      <meta name="description" content="${escape(page.description)}"><meta name="theme-color" content="#faf8f2"><link rel="icon" href="/assets/icon.png" type="image/png">
      <meta property="og:locale" content="it_IT"><meta property="og:title" content="${escape(page.title)}"><meta property="og:description" content="${escape(page.description)}"><meta property="og:type" content="${page.equivalent ? "website" : "article"}">
      ${indexTags}${ads}${css}${modules}</head><body class="it-site">${header}${content}${footer}</body></html>\n`);
  }
}
