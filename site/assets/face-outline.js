import { pointGeometry, PhotoIssue } from "./scoring.js";

export const shapeNames = {
  oval: "Oval", round: "Round", square: "Square", oblong: "Oblong",
  heart: "Heart", diamond: "Diamond",
};

export const outlineDemos = {
  studio: { name: "Sofia", jaw: "", cue: "Photo only" },
  kai: { name: "Kai", jaw: "angled", cue: "Defined jaw corners" },
  maya: { name: "Maya", jaw: "rounded", cue: "Rounded jaw curve" },
};

const shapeProfiles = {
  // Brow-to-chin length, upper width, jaw width, chin span. Each is divided by cheek span.
  oval: [1.05, 1.07, 0.73, 0.33],
  round: [0.90, 1.06, 0.81, 0.37],
  square: [0.97, 1.04, 0.87, 0.41],
  oblong: [1.23, 1.06, 0.77, 0.35],
  heart: [1.03, 1.17, 0.67, 0.30],
  diamond: [1.08, 0.96, 0.69, 0.29],
};
const jawCues = { angled: "square", rounded: "round", tapered: "heart" };

export function measureOutline(points, width, height) {
  const pixels = points.map(({ x, y }) => ({ x: x * width, y: y * height }));
  const { leftEye, rightEye, distance } = pointGeometry(pixels);
  const dx = (rightEye.x - leftEye.x) / distance;
  const dy = (rightEye.y - leftEye.y) / distance;
  const brow = { x: (pixels[19].x + pixels[24].x) / 2, y: (pixels[19].y + pixels[24].y) / 2 };
  const chin = pixels[8];
  const span = (a, b) => Math.abs((pixels[b].x - pixels[a].x) * dx + (pixels[b].y - pixels[a].y) * dy);
  const cheek = span(2, 14);
  const length = (chin.y - brow.y) * dx - (chin.x - brow.x) * dy;
  if (cheek < 36 || length <= 0)
    throw new PhotoIssue("unclear_outline", "We couldn’t read the outline. Leave both cheeks, your brows and chin visible, and retake.");
  const normalizedBrow = { x: brow.x / width, y: brow.y / height };
  return {
    values: [length / cheek, span(0, 16) / cheek, span(5, 11) / cheek, span(7, 9) / cheek],
    lines: [
      points.slice(0, 17),
      [points[2], points[14]],
      [points[5], points[11]],
      [normalizedBrow, points[8]],
    ],
  };
}

export function rankOutline(values, forehead, jaw) {
  const differences = [0.15, 0.12, 0.11, 0.08];
  const options = Object.entries(shapeProfiles).map(([key, profile]) => {
    let distance = profile.reduce((sum, target, i) =>
      sum + ((values[i] - target) / differences[i]) ** 2, 0);
    if (forehead === "wide" && key === "heart") distance -= 1.1;
    if (forehead === "narrow" && key === "diamond") distance -= 1.1;
    if (forehead === "similar" && (key === "heart" || key === "diamond")) distance += 0.45;
    if (jaw && key === jawCues[jaw]) distance -= 2.8;
    if (jaw === "tapered" && key === "diamond") distance -= 2.8;
    return { key, distance };
  });
  return options.sort((a, b) => a.distance - b.distance);
}

export function matchOutline(first, second, forehead, jaw) {
  const [firstMatch, runnerUp] = rankOutline(first, forehead, jaw);
  const [secondMatch] = rankOutline(second, forehead, jaw);
  const alternative = firstMatch.key !== secondMatch.key
    ? secondMatch.key
    : runnerUp.distance - firstMatch.distance <= 0.45 ? runnerUp.key : null;
  return { primary: firstMatch.key, alternative };
}

export const pslBands = [
  { min: 1, label: "1.0–2.9", title: "Low reference fit", text: "Several measurements can sit far from this tool’s references. Recheck the photo and its overlay." },
  { min: 3, label: "3.0–3.9", title: "Below the midpoint band", text: "Look at each component to see which readings contribute most." },
  { min: 4, label: "4.0–4.9", title: "Midpoint band", text: "Four begins the midpoint band in this convention. Check your component readings for context." },
  { min: 5, label: "5.0–5.9", title: "Above the midpoint band", text: "The weighted readings sit closer to this tool’s geometric references." },
  { min: 6, label: "6.0–6.9", title: "High reference fit", text: "Several readings align closely with this tool’s geometric references." },
  { min: 7, label: "7.0–8.0", title: "Upper band", text: "The upper band represents close fit to this tool’s references. Eight is the scale ceiling." },
];

// Validate the typed value before numeric conversion can round or coerce it.
export function parsePslInput(value, allowComma = false) {
  const text = value.trim();
  const normalized = allowComma ? text.replace(",", ".") : text;
  return /^\d(?:\.\d)?$/.test(normalized) ? Number(normalized) : NaN;
}

export function lookupPsl(score) {
  if (!Number.isFinite(score) || score < 1 || score > 8) return null;
  const rounded = Math.round(score * 10) / 10;
  return pslBands.findLast((band) => rounded >= band.min);
}

export const pslRules = [
  { label: "Left–right gap", target: 0, tolerance: 0.30, weight: 0.35, percent: true },
  { label: "Inner-eye gap", target: 1, tolerance: 0.95, weight: 0.25 },
  { label: "Jaw to cheek width", target: 0.78, tolerance: 0.34, weight: 0.20 },
  { label: "Brow–chin to cheek width", target: 1.05, tolerance: 0.60, weight: 0.20 },
];

export function formatPslReading(value, { percent }) {
  return percent ? (value * 100).toFixed(1) + "%" : value.toFixed(2) + "×";
}

export function pslEstimate(symmetry, eyeGap, outline) {
  const values = [symmetry, eyeGap, outline[2], outline[0]];
  const components = pslRules.map((rule, i) => ({
    ...rule,
    value: values[i],
    fit: Math.max(0, 1 - Math.abs(values[i] - rule.target) / rule.tolerance),
  }));
  const score = Math.round((1 + 7 * components.reduce((sum, item) =>
    sum + item.fit * item.weight, 0)) * 10) / 10;
  return { score, components };
}
