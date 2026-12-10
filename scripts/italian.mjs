import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { localizeTemplate } from "./localize-template.mjs";

export const italianPages = [
  {
    route: "/it/", equivalent: "/", dictionary: "home",
    title: "Test bellezza viso da foto | Face Scorecard",
    description: "Prova il test di bellezza del viso gratis. Analizza un selfie, leggi il punteggio geometrico da 1 a 10 e confronta due scatti. La foto resta sul dispositivo.",
  },
  {
    route: "/it/forma-del-viso/", equivalent: "/tools/face-shape-detector/", dictionary: "shape",
    title: "Forme del viso: scopri la tua forma con una foto | Face Scorecard",
    description: "Scopri come capire la forma del viso con una foto o quattro misure allo specchio. Confronta sei forme e controlla il risultato, gratis e senza registrazione.",
  },
  {
    route: "/it/tagli-capelli-forma-del-viso/", equivalent: "/guides/hairstyles-for-your-face-shape/", dictionary: "hair",
    title: "Tagli di capelli e forma del viso | Face Scorecard",
    description: "Trova un taglio corto o lungo per la forma del tuo viso. Confronta sei profili, scopri dove cade il volume e prepara una richiesta per il parrucchiere.",
  },
  {
    route: "/it/psl-scale/", equivalent: "/tools/psl-scale/", dictionary: "psl",
    title: "PSL Scale: test da foto e tabella dei punteggi | Face Scorecard",
    description: "Stima il punteggio PSL da una foto o consulta la fascia di un voto da 1 a 8. Leggi la tabella e le misure usate da Face Scorecard.",
  },
];

export function italianAlternate(route) {
  return italianPages.find((page) => page.equivalent === route)?.route;
}

export function languageAlternates(route, origin) {
  const pair = italianPages.find((page) => [page.equivalent, page.route].includes(route));
  if (!pair) return "";
  return [["en-US", pair.equivalent], ["it", pair.route]].map(([lang, path]) =>
    `<xhtml:link rel="alternate" hreflang="${lang}" href="${origin}${path}"/>`,
  ).join("");
}

const escape = (value) => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const languageLink = (route) => `<a href="${route}" lang="en" hreflang="en-US">English</a>`;

function localLinks(html) {
  return html.replace(/<a\b[^>]*\bhref="(\/[^"]*)"[^>]*>/g, (opening, href) => {
    if (opening.includes('lang="en"')) return opening;
    const separator = href.search(/[?#]/);
    const path = separator < 0 ? href : href.slice(0, separator);
    const suffix = separator < 0 ? "" : href.slice(separator);
    const italian = italianAlternate(path);
    if (italian) return opening.replace(`href="${href}"`, `href="${italian}${suffix}"`);
    return opening.replace(">", ' hreflang="en-US">');
  });
}

function homeStructuredData(source, copy, url) {
  if (!source) return "";
  const fromCopy = (text) => copy[escape(text).trim().replace(/\s+/g, " ")];
  const [application, faq] = source["@graph"];
  const localized = {
    ...source,
    "@graph": [
      { ...application, url, inLanguage: "it" },
      {
        ...faq,
        inLanguage: "it",
        mainEntity: faq.mainEntity.map((item) => ({
          ...item,
          name: fromCopy(item.name),
          acceptedAnswer: { ...item.acceptedAnswer, text: fromCopy(item.acceptedAnswer.text) },
        })),
      },
    ],
  };
  return '<script type="application/ld+json">' + JSON.stringify(localized).replaceAll("<", "\\u003c") + "</script>";
}

export async function renderItalianPages({ sourceDir, dist, production, origin, renderedPages }) {
  const dictionary = async (name) => JSON.parse(await readFile(join(sourceDir, "../templates/locale/it", name + "-rendered.json"), "utf8"));
  const chrome = await dictionary("chrome");
  for (const page of italianPages) {
    const source = renderedPages.get(page.equivalent);
    if (!source) throw new Error("Missing shared page for " + page.route);

    const copy = await dictionary(page.dictionary);
    let main = localizeTemplate(source.body, copy, page.route);
    if (page.dictionary === "psl") {
      main = main.replace(
        'type="number" id="psl-number" min="1" max="8" step="0.1"',
        'type="text" id="psl-number" autocomplete="off"',
      );
    }
    const header = localizeTemplate(source.header, chrome, "header", { allowUnused: true });
    const footer = localizeTemplate(source.footer, chrome, "footer", { allowUnused: true });
    const nav = header.replace("</nav>", languageLink(page.equivalent) + "</nav>")
      .replace(/(<nav aria-label="Navigazione per dispositivi mobili">[\s\S]*?)(<\/nav>)/, `$1${languageLink(page.equivalent)}$2`);
    const footerWithLanguage = footer.replace(/<\/nav>(\s*<\/div>\s*<\/footer>)/, languageLink(page.equivalent) + "</nav>$1");

    const indexTags = production
      ? `<link rel="canonical" href="${origin}${page.route}"><meta property="og:url" content="${origin}${page.route}">`
      : '<meta name="robots" content="noindex, nofollow">';
    const sharedHead = source.head.filter((line) =>
      /^<link rel="(?:stylesheet|preload)"|^<script type="module"|^<meta property="og:image"|googletagmanager\.com\/gtm\.js|pagead2\.googlesyndication\.com/.test(line),
    ).join("\n");
    const structuredData = homeStructuredData(source.structuredData, copy, origin + page.route);
    const body = localLinks(nav + main + footerWithLanguage);
    const output = join(dist, page.route.slice(1), "index.html");
    await mkdir(dirname(output), { recursive: true });
    await writeFile(output, `<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escape(page.title)}</title>
<meta name="description" content="${escape(page.description)}"><meta name="theme-color" content="#faf8f2"><link rel="icon" href="/assets/icon.png" type="image/png">
<meta property="og:locale" content="it_IT"><meta property="og:title" content="${escape(page.title)}"><meta property="og:description" content="${escape(page.description)}"><meta property="og:type" content="${page.dictionary === "hair" ? "article" : "website"}">
${indexTags}${sharedHead}${structuredData}<link rel="stylesheet" href="/assets/locale/it.css"></head><body class="it-site">${body}</body></html>\n`);
  }
}
