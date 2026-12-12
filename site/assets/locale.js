const italiano = globalThis.document?.documentElement.lang === "it";
const messages = italiano ? (await import("./locale/it.js")).messages : {};

function tr(message, values) {
  const localized = messages[message] ?? message;
  return values ? localized.replace(/\{(\w+)\}/g, (_, key) => values[key]) : localized;
}

const displayDecimal = (value, digits) =>
  value.toFixed(digits).replace(".", italiano ? "," : ".");

export { displayDecimal, italiano, tr };
