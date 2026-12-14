// Metadata is emitted only for indexable routes. Keep display titles and dates
// in the articles themselves, so visible copy and search data cannot diverge.
const images = new Map([
  ["/blog/what-an-attractiveness-test-measures/", "/assets/research/search-demand.png"],
  ["/blog/choosing-a-profile-photo/", "/assets/research/profile-swap.jpg"],
]);

export function jsonLd(data) {
  return '<script type="application/ld+json">' + JSON.stringify(data).replaceAll("<", "\\u003c") + "</script>";
}

function publisher(origin) {
  return { "@type": "Organization", "@id": origin + "/#organization", name: "Face Scorecard", url: origin + "/" };
}

function researchTeam(origin) {
  return { "@type": "Organization", name: "Face Scorecard Research", url: origin + "/about/" };
}

export function articleData(origin, route, content, description) {
  const headline = content.match(/<h1>([\s\S]*?)<\/h1>/)?.[1]
    .replace(/<\/?em>/g, "").replace(/\s+/g, " ").trim();
  const datePublished = content.match(/<time datetime="(\d{4}-\d{2}-\d{2})">/)?.[1];
  if (!headline || /[<>]/.test(headline) || !datePublished || !images.has(route))
    throw Error("Missing or unsupported article headline, date, or image for " + route);
  return {
    "@context": "https://schema.org", "@type": "Article",
    headline: headline.replaceAll("&amp;", "&"), description, datePublished,
    url: origin + route, mainEntityOfPage: origin + route, image: origin + images.get(route),
    author: researchTeam(origin), publisher: publisher(origin),
  };
}

export function application(origin, route, name, language) {
  return {
    "@context": "https://schema.org", "@type": "WebApplication",
    name, url: origin + route, inLanguage: language,
    applicationCategory: "MultimediaApplication", operatingSystem: "Web browser",
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    publisher: publisher(origin),
  };
}

export function dataset(origin, route) {
  const url = origin + route;
  return {
    "@context": "https://schema.org", "@type": "Dataset",
    name: "Face Scorecard V22 photo repeatability and digital dimming results",
    description: "Eight synthetic portraits submitted three times each in one browser setup, plus eight digitally dimmed pairs. Physical lighting and head-turn trials were not run.",
    url, version: "V22", creator: researchTeam(origin), publisher: publisher(origin),
    conditionsOfAccess: "Numerical CSV rows may be reused with attribution to Face Scorecard Research. Images are excluded.",
    distribution: { "@type": "DataDownload", encodingFormat: "text/csv", contentUrl: url + "files/repeatability-results.csv" },
  };
}
