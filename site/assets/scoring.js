import { limits } from "./photo-checks.js";
// Coordinates are measured in the image plane. No population reference is used.
const clamp = (value) => Math.max(0, Math.min(1, value));
const meanPoint = (points) => ({
  x: points.reduce((sum, p) => sum + p.x, 0) / points.length,
  y: points.reduce((sum, p) => sum + p.y, 0) / points.length,
});

export class PhotoIssue extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

export function checkFaceCount(count) {
  if (!count)
    throw new PhotoIssue(
      "no_face",
      "We couldn’t find a clear face. Use a sharp, front-facing photo in even light with your eyes, nose and chin visible.",
    );
  if (count > 1)
    throw new PhotoIssue(
      "multiple_faces",
      "There is more than one face in this photo. Crop to just yourself or choose a solo portrait.",
    );
}

export function pointGeometry(points) {
  const leftEye = meanPoint(points.slice(36, 42));
  const rightEye = meanPoint(points.slice(42, 48));
  const nose = points[30];
  const dx = rightEye.x - leftEye.x;
  const dy = rightEye.y - leftEye.y;
  const distance = Math.hypot(dx, dy);
  if (distance < 18)
    throw new PhotoIssue(
      "small_face",
      "Your face is too small to read. Crop closer while keeping your whole face in the frame.",
    );
  const noseProjection =
    ((nose.x - leftEye.x) * dx + (nose.y - leftEye.y) * dy) / distance ** 2;
  return {
    leftEye,
    rightEye,
    nose,
    distance,
    imbalance: Math.abs(noseProjection - 0.5) * 2,
    tilt: (Math.abs(Math.atan2(dy, dx)) * 180) / Math.PI,
  };
}

// Scale the face to a fixed size before measuring light and fine edges.
// Contrast between the cheek patches is relative, not a target skin brightness.
export function inspectPixels(data, width, height, landmarks) {
  const luminance = new Float32Array(width * height);
  for (let i = 0; i < luminance.length; i++) {
    luminance[i] =
      0.2126 * data[i * 4] +
      0.7152 * data[i * 4 + 1] +
      0.0722 * data[i * 4 + 2];
  }
  const { leftEye, rightEye, nose, distance } = landmarks;
  const patches = [leftEye, rightEye].map((eye) => {
    const x = eye.x * 0.77 + nose.x * 0.23;
    const y = eye.y * 0.36 + nose.y * 0.64;
    const radius = Math.max(2, distance * 0.095);
    let sum = 0,
      count = 0,
      clipped = 0;
    for (
      let row = Math.max(0, Math.floor(y - radius));
      row <= Math.min(height - 1, Math.ceil(y + radius));
      row++
    ) {
      for (
        let col = Math.max(0, Math.floor(x - radius));
        col <= Math.min(width - 1, Math.ceil(x + radius));
        col++
      ) {
        if ((col - x) ** 2 + (row - y) ** 2 > radius ** 2) continue;
        const value = luminance[row * width + col];
        sum += value;
        count++;
        if (value < 10 || value > 248) clipped++;
      }
    }
    if (!count)
      throw new PhotoIssue(
        "cropped",
        "Part of your face falls outside the frame. Leave a little room around your face and try again.",
      );
    return { brightness: sum / count, clipped: clipped / count };
  });
  const [left, right] = patches;
  if (Math.max(left.clipped, right.clipped) > 0.72)
    throw new PhotoIssue(
      "exposure",
      "A large part of your face has lost detail in light or shadow. Move into soft, even light and retake the photo.",
    );
  let sumSq = 0,
    count = 0;
  for (const eye of [leftEye, rightEye]) {
    const radius = distance * 0.23;
    for (
      let y = Math.max(1, Math.floor(eye.y - radius));
      y <= Math.min(height - 2, Math.ceil(eye.y + radius));
      y++
    ) {
      for (
        let x = Math.max(1, Math.floor(eye.x - radius));
        x <= Math.min(width - 2, Math.ceil(eye.x + radius));
        x++
      ) {
        const i = y * width + x;
        const lap =
          4 * luminance[i] -
          luminance[i - 1] -
          luminance[i + 1] -
          luminance[i - width] -
          luminance[i + width];
        sumSq += lap * lap;
        count++;
      }
    }
  }
  if (!count || sumSq / count < limits.detail)
    throw new PhotoIssue(
      "blur",
      "There is too little detail around the eyes. Tap to focus, hold the camera steady and try again.",
    );
  return {
    brightness: [left.brightness, right.brightness],
    eyeDetail: sumSq / count,
    lightDifference:
      Math.abs(left.brightness - right.brightness) /
      Math.max(1, (left.brightness + right.brightness) / 2),
  };
}

const midpoint = (a, b) => meanPoint([a, b]);
const length = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const SYMMETRIC_PAIRS = [
  [2, 14],
  [4, 12],
  [6, 10],
  [18, 25],
  [20, 23],
  [31, 35],
  [48, 54],
];

export function measureFace(points) {
  const { leftEye, rightEye, distance } = pointGeometry(points);
  const origin = midpoint(leftEye, rightEye);
  const ux = (rightEye.x - leftEye.x) / distance;
  const uy = (rightEye.y - leftEye.y) / distance;
  const project = (p) => ({
    x: (p.x - origin.x) * ux + (p.y - origin.y) * uy,
    y: (p.y - origin.y) * ux - (p.x - origin.x) * uy,
  });
  const at = (p) => ({
    x: origin.x + p.x * ux - p.y * uy,
    y: origin.y + p.x * uy + p.y * ux,
  });
  const nose = project(points[33]),
    chin = project(points[8]),
    lips = project(points[62]);
  const axis = (nose.x + chin.x + lips.x) / 4;
  const error =
    SYMMETRIC_PAIRS.reduce((sum, [a, b]) => {
      const l = project(points[a]),
        r = project(points[b]);
      return sum + Math.hypot(l.x + r.x - 2 * axis, l.y - r.y);
    }, 0) /
    (SYMMETRIC_PAIRS.length * distance);
  const eyeWidth =
    (length(points[36], points[39]) + length(points[42], points[45])) / 2;
  const eyeGap = length(points[39], points[42]) / eyeWidth;
  const lowerFace = (lips.y - nose.y) / (chin.y - nose.y);
  return [
    {
      id: "symmetry",
      label: "Left–right difference",
      value: error,
      target: 0,
      score: clamp(1 - error / 0.3),
      lines: [
        [at({ x: axis, y: -distance * 0.32 }), at({ x: axis, y: chin.y })],
        ...SYMMETRIC_PAIRS.map(([a, b]) => [points[a], points[b]]),
      ],
    },
    {
      id: "spacing",
      label: "Eye spacing",
      value: eyeGap,
      target: 1,
      score: clamp(1 - Math.abs(eyeGap - 1) / 0.95),
      lines: [
        [points[36], points[39]],
        [points[39], points[42]],
        [points[42], points[45]],
      ],
    },
    {
      id: "proportion",
      label: "Lower-face proportion",
      value: lowerFace,
      target: 1 / 3,
      score: clamp(1 - Math.abs(lowerFace - 1 / 3) / 0.32),
      lines: [
        [at({ x: nose.x, y: nose.y }), at({ x: nose.x, y: lips.y })],
        [at({ x: nose.x, y: lips.y }), at({ x: nose.x, y: chin.y })],
      ],
    },
  ];
}

export const describeValue = (id, value) =>
  id === "spacing" ? value.toFixed(2) + "×" : Math.round(value * 100) + "%";

const metricText = {
  symmetry:
    "Average mismatch between paired features, as a share of the distance between the eyes. Smaller is closer to a mirror match.",
  spacing:
    "The gap between the inner eye corners, in average eye widths. The scorecard uses one eye width as its reference.",
  proportion:
    "The nose-to-mouth segment as a share of the nose-to-chin distance. The scorecard compares it with one third.",
};
const weights = [0.5, 0.25, 0.25];
const blend = (metrics) =>
  1 +
  9 * metrics.reduce((sum, metric, i) => sum + metric.score * weights[i], 0);
export function inspectQuality(passes, { lightDifference, tilt, turn }) {
  const scores = passes.map(blend);
  const shadow = lightDifference >= limits.shadow;
  const turned = turn >= limits.turn;
  const rotated = tilt >= limits.tilt;
  const variable = Math.max(...scores) - Math.min(...scores) >= 0.75;
  let quality = {
    label: "Clear enough to measure",
    text: "For a useful comparison, use the same distance and a relaxed expression.",
    caution: false,
  };
  if (shadow)
    quality = {
      label: "Strong side shadow",
      text: "Face a window or another soft light source, then retake the photo.",
      caution: true,
    };
  else if (turned)
    quality = {
      label: "Face slightly turned",
      text: "Look straight at the lens with both cheeks visible, then retake the photo.",
      caution: true,
    };
  else if (rotated)
    quality = {
      label: "Camera tilt corrected",
      text: "Hold the camera level at eye height and retake the photo.",
      caution: true,
    };
  else if (variable)
    quality = {
      label: "Readings vary between crops",
      text: "Retake a clear, front-facing photo with room around your chin and cheeks.",
      caution: true,
    };

  return quality;
}

export function makeScorecard(
  passes,
  signals,
  quality = inspectQuality(passes, signals),
) {
  const scores = passes.map(blend);
  const low = Math.max(1, Math.floor(Math.min(...scores) * 2) / 2);
  const high = Math.min(10, Math.ceil(Math.max(...scores) * 2) / 2);
  const metrics = passes[0].map(({ id, label, value, lines, target }, i) => ({
    id,
    label,
    value,
    target,
    alternateValue: passes[1][i].value,
    fits: [passes[0][i].score, passes[1][i].score],
    weight: weights[i],
    lines,
    text: metricText[id],
    spread: Math.abs(passes[1][i].value - value),
  }));

  const mirrorGap = metrics[0].value;
  const insight =
    mirrorGap < 0.09
      ? "Your left and right features line up closely in this photo."
      : mirrorGap < 0.16
        ? "Paired features show a small left-to-right offset in this photo."
        : "The overlay shows visible left-to-right differences in this photo.";
  return { low, high, scores, metrics, quality, insight };
}
