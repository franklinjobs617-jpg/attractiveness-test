const localizableText = />([^<>]+)<|\b(aria-label|alt|placeholder|title|data-label)="([^"]+)"/g;
const entities = /&(?:[a-z]+|#\d+|#x[0-9a-f]+);/gi;
const textKey = (value) => value.trim().replace(/\s+/g, " ");
const preserveSpace = (original, localized) =>
  original.slice(0, original.length - original.trimStart().length) + localized +
  original.slice(original.trimEnd().length);

export function localizeTemplate(source, translations, name, { allowUnused = false } = {}) {
  const used = new Set();
  const missing = new Set();
  const result = source.replace(localizableText, (match, value, attribute, attributeValue) => {
    const original = value ?? attributeValue;
    const key = textKey(original);
    if (Object.hasOwn(translations, key)) {
      used.add(key);
      const localized = translations[key].replaceAll("&", "&amp;").replaceAll("<", "&lt;");
      return attribute
        ? `${attribute}="${localized.replaceAll('"', "&quot;")}"`
        : ">" + preserveSpace(original, localized) + "<";
    }
    if (/\p{Script=Latin}/u.test(key.replace(entities, ""))) missing.add(key);
    if (!attribute) return ">" + original.replace(/(\d)\.(?=\d)/g, "$1,") + "<";
    return match;
  });
  const stale = allowUnused ? [] : Object.keys(translations).filter((key) => !used.has(key));
  if (missing.size || stale.length)
    throw new Error(`Italian source parity failed for ${name}. Missing: ${[...missing].join(" | ")}. Stale: ${stale.join(" | ")}.`);
  return result;
}
