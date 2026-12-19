const swedish = globalThis.document?.documentElement.lang === "sv";
const italiano = globalThis.document?.documentElement.lang === "it";
const messages = swedish ? (await import("./locale/sv.js")).messages : italiano ? (await import("./locale/it.js")).messages : {};

const shapeCopy = swedish && document.querySelector?.("#outline-studio[data-outline-tool=face_shape_detector]")
  ? (await import("./locale/sv-shape.js")).shapeMessages : {};
function tr(message, values) {
  if (Object.hasOwn(shapeCopy,message.trim())) {
    const copy = message.replace(message.trim(),shapeCopy[message.trim()]);
    return values ? copy.replace(/\{(\w+)\}/g, (_, key) => values[key]) : copy;
  }
  const localized = swedish && Object.hasOwn(messages,message.trim())
    ? message.replace(message.trim(),messages[message.trim()]) : messages[message] ?? message;
  return values ? localized.replace(/\{(\w+)\}/g, (_, key) => values[key]) : localized;
}

const displayDecimal = (value, digits) =>
  value.toFixed(digits).replace(".", italiano || swedish ? "," : ".");

export { swedish, displayDecimal, italiano, tr };
