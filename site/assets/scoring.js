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
  if (!count || sumSq / count < 7)
    throw new PhotoIssue(
      "blur",
      "There is too little detail around the eyes. Tap to focus, hold the camera steady and try again.",
    );
  return {
    lightDifference:
      Math.abs(left.brightness - right.brightness) /
      Math.max(1, (left.brightness + right.brightness) / 2),
  };
}

export function makeScorecard({ tilt, imbalance }, { lightDifference }) {
  const balance = clamp(1 - imbalance / 0.55);
  const level = clamp(1 - tilt / 30);
  const light = clamp(1 - lightDifference / 0.85);
  const center = 1 + 9 * (0.4 * balance + 0.3 * level + 0.3 * light);
  const low = Math.max(1, Math.min(9, Math.round((center - 0.5) * 2) / 2));
  const notes = [
    {
      title: "Face angle",
      value: balance > 0.72 ? "Close to front-on" : "Turned from center",
      text:
        balance > 0.72
          ? "Your nose sits near the midpoint between your eyes in this view."
          : "Your nose appears closer to one eye in this view. Turning toward the lens can change that distance.",
    },
    {
      title: "Eye line",
      value: level > 0.77 ? "Nearly level" : "Noticeable tilt",
      text:
        "The line between your eyes sits about " +
        Math.round(tilt) +
        "° from horizontal. " +
        (level > 0.77
          ? "Both eyes sit at a similar height in the frame."
          : "Level the camera and your head to compare another shot."),
    },
    {
      title: "Lighting",
      value:
        lightDifference < 0.25
          ? "Even on both sides"
          : lightDifference < 0.7
            ? "Soft side light"
            : "Strong side shadow",
      text:
        "Brightness differs by about " +
        Math.round(lightDifference * 100) +
        "% between the two cheek samples, relative to their average. " +
        (lightDifference < 0.25
          ? "The light reads evenly in this photo."
          : "Face the light source to bring the two readings closer."),
    },
  ];
  return { low, high: low + 1, notes };
}
