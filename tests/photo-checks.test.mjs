import test from "node:test";
import assert from "node:assert/strict";
import { photoChecks, cropRisk, effectiveGoal, nextShot } from "../site/assets/photo-checks.js";
import { inspectPixels, inspectQuality } from "../site/assets/scoring.js";
import { messages } from "../site/assets/locale/it.js";
import { readFileSync } from "node:fs";

const points = Array.from({ length: 68 }, () => ({ x: 0.5, y: 0.5 }));
const signals = { tilt: 1.4, turn: 0.1, eyeDetail: 18, lightDifference: 0, brightness: [100, 100] };

test("measured cheek comparison reports image side and actual difference", () => {
  const patch = (a, b) => {
    const data = new Uint8ClampedArray(120 * 120 * 4);
    for (let y = 0; y < 120; y++)
      for (let x = 0; x < 120; x++) {
        const start = 4 * (120 * y + x);
        const edge = y < 50 ? ((x + y) % 2) * 10 : 0;
        data.fill((x < 60 ? a : b) + edge, start, start + 3);
      }
    const pixels = inspectPixels(data, 120, 120, {
      leftEye: { x: 30, y: 40 }, rightEye: { x: 90, y: 40 }, nose: { x: 60, y: 70 }, distance: 60,
    });
    return photoChecks({ ...signals, ...pixels }, points);
  };
  assert.equal(patch(40, 160).difference, 75);
  assert.equal(patch(40, 160).dimmer, "left");
  assert.equal(patch(160, 40).dimmer, "right");
  assert.equal(patch(160, 40).detail, true);
  assert.equal(patch(100, 100).shadow, false);
});

test("local findings stay independent and agree with the existing quality flags at boundaries", () => {
  const pass = [0.1, 0.2, 0.3].map((score) => ({ score }));
  for (const [name, threshold, flag] of [["tilt", 9, "tilted"], ["turn", 0.33, "turned"], ["lightDifference", 0.72, "shadow"]]) {
    for (const shift of [0, -0.001]) {
      const input = { ...signals, [name]: threshold + shift };
      const check = photoChecks(input, points);
      assert.equal(check[flag], shift === 0);
      assert.equal(check[flag], inspectQuality([pass, pass], input).caution);
    }
  }
  const all = photoChecks({ ...signals, tilt: 12, turn: 0.45, lightDifference: 0.9 }, points);
  assert.ok(all.tilted && all.turned && all.shadow);
  assert.equal(nextShot(all, "", true), "shadow");
  assert.equal(nextShot(all, "covered", true), "covered");
});

test("a portrait may fit the frame and still lose a feature in a circular or centered crop", () => {
  const size = { width: 400, height: 400 };
  const edge = points.with(8, { x: 0.83, y: 0.88 });
  assert.equal(photoChecks(signals, edge).tight, false);
  assert.equal(cropRisk(size, edge, true), false);
  assert.equal(cropRisk(size, edge, false), true);
  assert.equal(cropRisk({ width: 400, height: 600 }, edge, true), true);
  assert.equal(cropRisk({ width: 600, height: 400 }, edge, true), true);
  assert.equal(cropRisk(size, points, false), false);
});

test("a clear self-check cannot bypass the measured margins, tilt or crop variation", () => {
  const tight = photoChecks(signals, points.with(8, { x: 0.5, y: 0.985 }));
  assert.equal(nextShot(tight, "clear", false), "frame");
  assert.equal(nextShot(photoChecks({ ...signals, tilt: 10 }, points), "clear", true), "tilt");
  const ok = photoChecks(signals, points);
  assert.equal(nextShot(ok, "", true), "crops");
  assert.equal(nextShot(ok, "", false), "ready");
});

test("explicit priorities beat every scenario, with no required preference", () => {
  for (const [use, initial] of [["work", "framing"], ["dating", "everyday"], ["social", "recognizable"], ["", undefined]]) {
    assert.equal(effectiveGoal(use, ""), initial);
    assert.equal(effectiveGoal(use, "smile"), "smile");
  }
});

test("Italian runtime copy covers every quoted report message and its tokens", () => {
  const file = readFileSync(new URL("../site/assets/photo-insights.js", import.meta.url), "utf8");
  for (const [, label] of file.matchAll(/"([A-Z][a-z][^"]*?)"/g)) {
    if (label === "B · " || label === "A · ") continue;
    assert.ok(messages[label], label);
    const tokens = (text) => [...text.matchAll(/\{\w+\}/g)].map(([part]) => part).sort();
    assert.deepEqual(tokens(messages[label]), tokens(label));
  }
});
