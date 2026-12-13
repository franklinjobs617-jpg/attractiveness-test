const changeFloor = { symmetry: 0.02, spacing: 0.08, proportion: 0.035 };

function bestFit(metrics, crop) {
  const ranked = metrics.slice().sort((a, b) => b.fits[crop] - a.fits[crop]);
  return ranked.length === 1 || ranked[0].fits[crop] - ranked[1].fits[crop] > 1e-8
    ? ranked[0]
    : null;
}

export function explainReport(data) {
  const usable = data.metrics.filter((metric) =>
    Number.isFinite(metric.value) && Number.isFinite(metric.alternateValue));
  const fitted = usable.filter((metric) => metric.fits?.length === 2 && metric.fits.every(Number.isFinite));
  const first = fitted.length === Object.keys(changeFloor).length ? bestFit(fitted, 0) : null;
  const second = first && bestFit(fitted, 1);
  const closest = first && first.id === second?.id ? first : null;
  return { closest, detail: closest ?? usable[0], single: data.low === data.high };
}

export function compareReadings(before, after) {
  const rows = Object.entries(changeFloor).map(([id, floor]) => {
    const previous = before.metrics.find((metric) => metric.id === id);
    const latest = after.metrics.find((metric) => metric.id === id);
    const complete = [latest?.value, previous?.value, latest?.spread, previous?.spread].every(Number.isFinite);
    return {
      previous: previous ?? latest ?? { id, label: { symmetry: "Left–right difference", spacing: "Eye spacing", proportion: "Lower-face proportion" }[id] },
      beforeValue: previous?.value,
      latest,
      state: !complete ? "missing"
        : Math.abs(latest.value - previous.value) > Math.max(floor, latest.spread + previous.spread)
          ? "changed"
          : "close",
    };
  });
  const a = before.quality?.caution, b = after.quality?.caution;
  const reference = typeof a !== "boolean" || typeof b !== "boolean" ? "unknown"
    : a && b ? "retake"
      : a ? "b" : b ? "a" : "either";
  return { rows, reference };
}
