import { measureFace, pointGeometry } from "./scoring.js";

const groups = [
  { id: "outline", label: "Jaw & outline", indices: [1, 2, 3] },
  { id: "brows", label: "Brows", indices: [4, 5] },
  { id: "nose", label: "Nose base", indices: [6] },
  { id: "mouth", label: "Mouth corners", indices: [7] },
];

function pixelPoints(points, { width, height }) {
  return points.map(({ x, y }) => ({ x: x * width, y: y * height }));
}

function annotate(first, second, canvas) {
  return first.map(({ lines, ...metric }, i) => ({
    ...metric,
    alternateValue: second[i].value,
    lines: lines.map((line) => line.map(({ x, y }) => ({ x: x / canvas.width, y: y / canvas.height }))),
  }));
}

function regions(points) {
  const { distance } = pointGeometry(points);
  const { lines } = measureFace(points)[0];
  const [top, bottom] = lines[0];
  const angle = Math.atan2(bottom.y - top.y, bottom.x - top.x);
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const fromAxis = ({ x, y }) => ({
    across: (x - top.x) * sin - (y - top.y) * cos,
    along: (x - top.x) * cos + (y - top.y) * sin,
  });
  return groups.map(({ id, label, indices }) => {
    const selected = indices.map((index) => lines[index]);
    const error = selected.reduce((sum, [a, b]) => {
      const l = fromAxis(a), r = fromAxis(b);
      return sum + Math.hypot(l.across + r.across, l.along - r.along);
    }, 0);
    return {
      id, label, value: error / (indices.length * distance),
      lines: [lines[0], ...selected],
      text: `Average reflected mismatch for ${indices.length} ${indices.length === 1 ? "pair" : "pairs"}, relative to the distance between the eye centers.`,
    };
  });
}

function ratios(points) {
  const { leftEye, rightEye, distance } = pointGeometry(points);
  const u = { x: (rightEye.x - leftEye.x) / distance, y: (rightEye.y - leftEye.y) / distance };
  const v = { x: -u.y, y: u.x };
  const span = (a, b, axis) => (b.x - a.x) * axis.x + (b.y - a.y) * axis.y;
  const project = (a, b, axis) => {
    const d = span(a, b, axis);
    return { x: a.x + d * axis.x, y: a.y + d * axis.y };
  };
  const midpoint = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  const brow = midpoint(points[21], points[22]);
  const upperLip = points[51];
  const eyeCenter = midpoint(leftEye, rightEye);
  return [
    {
      id: "upper-width", label: "Upper-face width-to-height",
      value: span(points[1], points[15], u) / span(brow, upperLip, v),
      lines: [[points[1], project(points[1], points[15], u)], [brow, project(brow, upperLip, v)]],
      text: "Width across the upper face outline divided by brow midpoint to upper lip. This photo landmark definition is one fWHR-style measurement.",
    },
    {
      id: "midface", label: "Midface ratio",
      value: distance / span(eyeCenter, upperLip, v),
      lines: [[leftEye, rightEye], [eyeCenter, project(eyeCenter, upperLip, v)]],
      text: "Distance between the eye landmark centers divided by the vertical distance from their midpoint to the upper lip.",
    },
  ];
}

export function extraPhotoMetrics(mode, assessment, canvas) {
  const measure = mode === "symmetry" ? regions : ratios;
  const first = measure(pixelPoints(assessment.landmarks, canvas));
  const second = measure(pixelPoints(assessment.alternateLandmarks, canvas));
  return annotate(first, second, canvas)
    .filter((metric) => [metric.value, metric.alternateValue].every((value) => Number.isFinite(value) && value >= 0));
}

export function formatPhotoMetric(mode, metric, value = metric.value) {
  if (mode === "symmetry") {
    const percent = value * 100;
    return percent > 0 && percent < 0.5 ? "<0.5%" : Math.round(percent) + "%";
  }
  return metric.id === "proportion" ? Math.round(value * 100) + "%" : value.toFixed(2) + "×";
}
