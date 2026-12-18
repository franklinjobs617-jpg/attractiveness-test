const swedish = globalThis.document?.documentElement.lang === "sv";
const italiano = globalThis.document?.documentElement.lang === "it";
const messages = swedish ? (await import("./locale/sv.js")).messages : italiano ? (await import("./locale/it.js")).messages : {};

function tr(message, values) {
  const localized = swedish && Object.hasOwn(messages,message.trim())
    ? message.replace(message.trim(),messages[message.trim()]) : messages[message] ?? message;
  return values ? localized.replace(/\{(\w+)\}/g, (_, key) => values[key]) : localized;
}

const displayDecimal = (value, digits) =>
  value.toFixed(digits).replace(".", italiano || swedish ? "," : ".");

export { swedish, displayDecimal, italiano, tr };
