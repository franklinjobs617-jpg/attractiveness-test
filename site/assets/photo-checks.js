// Reuse the preflight thresholds. These signals never change the geometry score.
export const limits = { shadow: 0.72, turn: 0.33, tilt: 9, detail: 7 };

export function photoChecks(signals, points) {
  const { lightDifference, brightness, eyeDetail, turn, tilt } = signals;
  const [left, right] = brightness;
  const difference = Math.abs(left - right) / Math.max(left, right, 1);
  const tight = points.some(({ x, y }) => Math.min(x, y, 1 - x, 1 - y) < 0.025);
  return {
    shadow: lightDifference >= limits.shadow,
    dimmer: left < right ? "left" : "right",
    difference: Math.round(100 * difference),
    detail: eyeDetail >= limits.detail,
    tilted: tilt >= limits.tilt,
    turned: turn >= limits.turn,
    tilt,
    tight,
  };
}

// Test the visible eye, nose, lip and chin landmarks against the same centered
// crop used for the thumbnail. This cannot detect hair, hands or glasses.
export function cropRisk({ width, height }, points, square) {
  const side = Math.min(width, height);
  const locations = [8, 30, 36, 45, 48, 54].map((index) => ({
    x: ((points[index].x - 0.5) * width) / side,
    y: ((points[index].y - 0.5) * height) / side,
  }));
  return locations.some(({ x, y }) => (square ? Math.max(Math.abs(x), Math.abs(y)) : Math.hypot(x, y)) >= 0.48);
}

export function effectiveGoal(use, goal) {
  return goal || ({ dating: "everyday", work: "framing", social: "recognizable" })[use];
}

export function nextShot(checks, visibility, caution) {
  if (visibility === "covered") return "covered";
  if (checks.tight) return "frame";
  if (!checks.detail) return "focus";
  if (checks.shadow) return "shadow";
  if (checks.turned) return "turn";
  if (checks.tilted) return "tilt";
  if (caution) return "crops";
  return "ready";
}
