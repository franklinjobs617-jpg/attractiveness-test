export function portrait(source, geometry, lines = []) {
  const points = geometry.metrics[0].lines.flat();
  const xs = points.map((p) => p.x * source.width),
    ys = points.map((p) => p.y * source.height);
  const x0 = Math.min(...xs),
    x1 = Math.max(...xs),
    y0 = Math.min(...ys),
    y1 = Math.max(...ys);
  const cropWidth = Math.min(
    source.width,
    source.height * 0.8,
    Math.max((x1 - x0) * 1.64, (y1 - y0) * 1.4),
  );
  const cropHeight = cropWidth / 0.8;
  const sx = Math.max(
    0,
    Math.min(source.width - cropWidth, (x0 + x1 - cropWidth) / 2),
  );
  const sy = Math.max(
    0,
    Math.min(
      source.height - cropHeight,
      (y0 + y1 - cropHeight) / 2 - cropHeight * 0.06,
    ),
  );
  const canvas = document.createElement("canvas");
  canvas.width = 480;
  canvas.height = 600;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(source, sx, sy, cropWidth, cropHeight, 0, 0, 480, 600);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const [index, line] of lines.entries()) {
    const points = line.map((p) => [
      ((p.x * source.width - sx) * 480) / cropWidth,
      ((p.y * source.height - sy) * 600) / cropHeight,
    ]);
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.strokeStyle = "#27233c";
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.strokeStyle = index === 0 ? "#ffdcab" : "#e0f8d6";
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = ctx.strokeStyle;
    for (const [x, y] of points) {
      ctx.beginPath();
      ctx.arc(x, y, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return canvas;
}
