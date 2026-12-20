import {lengthStudio} from "./length-studio.mjs";
import {barber,barberPage} from "./barber.mjs";
import {shapeCuts,shapePage} from "./shape-cuts.mjs";
import {longFace, renderLongFace} from "./long-face.mjs";
import { application, jsonLd } from "./structured-data.mjs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { localizeTemplate } from "./localize-template.mjs";

export const italianPages = [
  longFace, ...shapeCuts, barber,
  {
    route: "/it/", equivalent: "/", dictionary: "home",
    title: "Test bellezza viso da foto | Face Scorecard",
    description: "Prova il test di bellezza del viso gratis. Il punteggio da 1 a 10 si calcola sul dispositivo. Scopri proporzioni e simmetria e confronta due scatti.",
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
  {
    route: "/it/privacy/", equivalent: "/privacy/", dictionary: "privacy",
    title: "Privacy delle foto e scelte pubblicitarie | Face Scorecard",
    description: "Scopri quali dati restano nel browser, come cancellare una foto e come gestire le preferenze per analisi e annunci.",
  },
  {
    route: "/it/chi-siamo/", equivalent: "/about/", dictionary: "about",
    title: "Chi siamo | Face Scorecard",
    description: "Scopri chi cura Face Scorecard, come funziona la misurazione delle foto e quali esempi puoi provare.",
  },
  {
    route: "/it/contatti/", equivalent: "/contact/", dictionary: "contact",
    title: "Contatti | Face Scorecard",
    description: "Contatta Face Scorecard per assistenza, correzioni e domande su accessibilità e privacy.",
  },
  {
    route: "/it/condizioni-d-uso/", equivalent: "/terms/", dictionary: "terms",
    title: "Condizioni d’uso | Face Scorecard",
    description: "Usa Face Scorecard con il consenso di chi appare in foto e scopri come interpretare le misure.",
  },
];

export function italianAlternate(route) {
  return italianPages.find((page) => page.equivalent === route)?.route;
}

export function languageAlternates(route, origin) {
  const hair=[["en-US","/guides/hairstyles-for-your-face-shape/"],["it","/it/tagli-capelli-forma-del-viso/"],["sv","/sv/frisyr-efter-ansiktsform/"]];
  if (hair.some(([,path]) => path===route))
    return [...hair,["x-default",hair[0][1]]].map(([lang,path]) => `<xhtml:link rel="alternate" hreflang="${lang}" href="${origin}${path}"/>`).join("");
  const detector="/tools/face-shape-detector/";
  const shapes=[["en-US",detector],["it","/it/forma-del-viso/"],["sv","/sv/ansiktsform/"],["x-default",detector]];
  if (shapes.some(([,path]) => path===route))
    return shapes.map(([lang,path]) => `<xhtml:link rel="alternate" hreflang="${lang}" href="${origin}${path}"/>`).join("");
  const symmetry="/tools/facial-symmetry-test/", test="/sv/ansiktssymmetri/";
  if ([symmetry,test].includes(route))
    return [["en-US",symmetry],["sv",test],["x-default",symmetry]].map(([lang,path]) =>
      `<xhtml:link rel="alternate" hreflang="${lang}" href="${origin}${path}"/>`).join("");
  if (["/","/it/","/sv/"].includes(route))
    return [["en-US","/"],["it","/it/"],["sv","/sv/"],["x-default","/"]].map(([lang,path]) =>
      `<xhtml:link rel="alternate" hreflang="${lang}" href="${origin}${path}"/>`).join("");
  const pair = italianPages.find((page) => [page.equivalent, page.route].includes(route));
  if (!pair?.equivalent) return "";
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
  return jsonLd(localized);
}

export async function renderItalianPages({ sourceDir, dist, production, origin, renderedPages }) {
  const dictionary = async (name) => JSON.parse(await readFile(join(sourceDir, "../templates/locale/it", name + "-rendered.json"), "utf8"));
  const chrome = await dictionary("chrome");
  for (const page of italianPages) {
    const special = page === barber || page === longFace || shapeCuts.includes(page);
    const source = renderedPages.get(page.source || page.equivalent);
    if (!source) throw new Error("Missing shared page for " + page.route);

    const copy = special ? null : await dictionary(page.dictionary);
    let main = special ? "" : localizeTemplate(source.body, copy, page.route);
    if (page.dictionary === "psl") {
      main = main.replace(
        'type="number" id="psl-number" min="1" max="8" step="0.1"',
        'type="text" id="psl-number" autocomplete="off"',
      );
    }
    const header = localizeTemplate(source.header, chrome, "header", { allowUnused: true });
    const footer = localizeTemplate(source.footer, chrome, "footer", { allowUnused: true });
    const nav = special ? header : header.replace("</nav>", languageLink(page.equivalent) + "</nav>")
      .replace(/(<nav aria-label="Navigazione per dispositivi mobili">[\s\S]*?)(<\/nav>)/, `$1${languageLink(page.equivalent)}$2`);
    const footerWithLanguage = special ? footer : footer.replace(/<\/nav>(\s*<\/div>\s*<\/footer>)/, languageLink(page.equivalent) + "</nav>$1");

    const indexTags = production
      ? `<link rel="canonical" href="${origin}${page.route}"><meta property="og:url" content="${origin}${page.route}">`
      : '<meta name="robots" content="noindex, nofollow">';
    // Strip incoming poll fragments before the analytics bootstrap. Never place the key in query strings.
    const cleanPoll = page === barber ? `<script>(()=>{if(location.hash.startsWith("#vote-")){const id=location.hash.slice(6);history.replaceState(null,"",location.pathname+location.search);window.fscIncomingPoll=id;document.documentElement.dataset.voting="";}})()</script>` : "";
    const sharedHead = source.head.filter(line => !special || !/hair-guide\.js|pagead2|og:image/.test(line)).filter((line) =>
      /^<link rel="(?:stylesheet|preload)"|^<script data-home-start>|^<script type="module"|^<meta property="og:image"|googletagmanager\.com\/gtm\.js|pagead2\.googlesyndication\.com/.test(line),
    ).join("\n");
    const structuredData = special ? (production ? jsonLd({
      "@context":"https://schema.org", "@type":"WebPage", inLanguage:"it",
      name:page.title, description:page.description, url:origin+page.route,
      isPartOf:{"@type":"WebSite",name:"Face Scorecard",url:origin+"/"},
    }) : "") : production && page.equivalent.startsWith("/tools/")
      ? jsonLd(application(origin, page.route, page.title.split(" | ")[0], "it"))
      : homeStructuredData(source.structuredData, copy, origin + page.route);
    let body = localLinks(nav + main + footerWithLanguage);
    let finderAssets = "";
    if (page === barber) {
      body=localLinks(nav)+barberPage()+localLinks(footerWithLanguage);
      finderAssets='<link rel="stylesheet" href="/assets/barber.css?v=391"><script type="module" src="/assets/barber.js?v=391"></script><noscript><style>.bb-switch,#bb-settings,.bb-note .bb-actions{display:none}.bb-gallery figure[hidden]{display:block!important}</style></noscript>';
      if(production) finderAssets+='<meta property="og:image" content="'+origin+'/assets/haircuts/barber.webp">';
    } else if (page.dictionary === "hair" || special) {
      const template = await readFile(join(sourceDir, "../templates/locale/it/cut-finder.html"), "utf8");
      if (special) {
        body = localLinks(nav) + lengthStudio(page === longFace ? await renderLongFace(sourceDir, template) : shapePage(page,template),page.key || "oblong") + localLinks(footerWithLanguage);
      } else {
        const profiles = body.match(/<select id="hair-brief-shape">([\s\S]+?)<\/select>/)?.[1];
        const anchor = '<nav class="wrap hair-jumps"';
        if (!profiles || !body.includes(anchor)) throw new Error("Missing haircut guide controls");
        body = body.replace(anchor, template.replace("{{profiles}}", profiles) + anchor);
        body=body.replace(anchor,'<p class="wrap"><a href="'+barber.route+'">Tagli da uomo: confronta sei esempi e prepara la scheda per il barbiere →</a></p>'+anchor);
        for (const item of shapeCuts) {
          const h = "<h2>"+item.anchor+"</h2>";
          if (!body.includes(h)) throw Error("Missing guide section "+item.key);
          body = body.replace(h,h+'<p><a href="'+item.route+'">Confronta corti, medi e lunghi per il viso '+item.label+' →</a></p>');
        }
        const entry = '<h2>Tagli per il viso allungato</h2>';
        if (!body.includes(entry)) throw Error("Missing long face section");
        body = body.replace(entry, entry + '<p><a href="' + longFace.route + '">Tagli per viso lungo e magro: confronta corto, medio e lungo →</a></p>');
      }
      finderAssets = '<link rel="stylesheet" href="/assets/cut-finder.css?v=34"><script type="module" src="/assets/cut-finder.js?v=392"></script>';
    }
    if (special && page !== barber) finderAssets += '<link rel="stylesheet" href="/assets/long-face.css?v=392"><noscript><style>#look-go{display:none}</style></noscript>';
    const output = join(dist, page.route.slice(1), "index.html");
    await mkdir(dirname(output), { recursive: true });
    await writeFile(output, `<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escape(page.title)}</title>
<meta name="description" content="${escape(page.description)}"><meta name="theme-color" content="#faf8f2"><link rel="icon" href="/assets/icon.png" type="image/png">
<meta property="og:locale" content="it_IT"><meta property="og:title" content="${escape(page.title)}"><meta property="og:description" content="${escape(page.description)}"><meta property="og:type" content="${page.dictionary === "hair" ? "article" : "website"}">
${indexTags}${cleanPoll}${sharedHead}${structuredData}<link rel="stylesheet" href="/assets/locale/it.css">${finderAssets}</head><body class="it-site">${body}</body></html>\n`);
  }
}
