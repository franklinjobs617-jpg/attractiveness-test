export const PHI = (1 + Math.sqrt(5)) / 2;

export const guideNames = {
  hairline: "Hairline",
  chin: "Chin",
  left: "Left cheek",
  right: "Right cheek",
};

export const goldenSample = {
  src: "/assets/shape-atlas/oblong.webp",
  size: 512,
  guides: { hairline: 10, chin: 76, left: 29, right: 71 },
};

export function compareWithPhi(height, width) {
  if (![height, width].every((value) => Number.isFinite(value) && value > 0)) return null;
  const ratio = height / width;
  if (!Number.isFinite(ratio) || ratio <= 0) return null;
  return { ratio, difference: ratio - PHI };
}

export function ratioFromGuides(guides, width, height) {
  const { hairline, chin, left, right } = guides;
  return compareWithPhi((chin - hairline) * height / 100, (right - left) * width / 100);
}

export function describeDifference(difference) {
  const amount = Math.abs(difference).toFixed(3);
  if (amount === "0.000") return "Within 0.001 of φ";
  return `${amount} ${difference > 0 ? "above" : "below"} φ`;
}
