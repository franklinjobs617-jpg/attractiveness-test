import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { lookupPsl, matchOutline, measureOutline, outlineDemos, parsePslInput, pslEstimate, rankOutline } from "../site/assets/face-outline.js";

test("typed PSL scores use one decimal and accept the Italian comma without silently rounding", () => {
  for (const it of [true, false]) {
    for (const [value, band] of [["1", 1], ["4.9", 4], ["5.0", 5], ["8", 7]]) {
      assert.equal(lookupPsl(parsePslInput(value, it))?.min, band);
    }
    for (const value of ["", " ", "0", "8.1", "10", "1e0", "4.99", "4,99", "4,5.0"]) {
      assert.equal(lookupPsl(parsePslInput(value, it)), null, value);
    }
  }
  assert.equal(lookupPsl(parsePslInput("4,7")), null);
  assert.equal(parsePslInput(" 4,7 ", true), 4.7);
});

test("tool shortcuts have unique, stable section targets", async () => {
  const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");
  const shape = await read("site/tools/face-shape-detector/index.html");
  const psl = await read("site/tools/psl-scale/index.html");
  const ratio = await read("site/tools/facial-ratio-calculator/index.html");
  const studio = await read("templates/face-outline-studio.html");
  const lookup = await read("templates/psl-lookup.html");
  for (const [page, target] of [[shape, "measure-face-shape"], [studio, "outline-studio"],
    [psl, "psl-score-conversion"], [lookup, "look-up"], [ratio, "eye-spacing"]]) {
    assert.equal(page.split('id="' + target + '"').length - 1, 1, target);
    assert.match(page, new RegExp('<section [^>]*id="' + target + '"'));
  }
  assert.match(await read("scripts/build.mjs"), /class="shape-manual-entry" href="#measure-face-shape"/);
  assert.match(shape, /href="#outline-studio"/);
  assert.match(lookup, /href="#psl-score-conversion"/);
  assert.match(psl, /href="#look-up"/);
});

test("PSL lookup accepts endpoints and places exact band boundaries correctly", () => {
  assert.equal(lookupPsl(1)?.min, 1);
  assert.equal(lookupPsl(2.9)?.min, 1);
  assert.equal(lookupPsl(4)?.min, 4);
  assert.equal(lookupPsl(8)?.min, 7);
  for (const value of [NaN, 0.9, 8.1]) assert.equal(lookupPsl(value), null);
});

test("photo estimate is weighted, bounded and reaches 8 at the declared references", () => {
  const estimate = pslEstimate(0, 1, [1.05, 1, 0.78, 0.4]);
  assert.equal(estimate.score, 8);
  assert.equal(estimate.components.length, 4);
  assert.equal(pslEstimate(0.3, 2.1, [2, 1, 1.25, 0.4]).score, 1);
});

test("outline ranks the visible shape and uses the optional forehead cue", () => {
  assert.equal(rankOutline([0.97, 1.04, 0.87, 0.41], "")[0].key, "square");
  assert.equal(rankOutline([1.23, 1.06, 0.77, 0.35], "")[0].key, "oblong");
  assert.equal(rankOutline([1.04, 1.11, 0.70, 0.315], "wide")[0].key, "heart");
});

test("widths are normalized using physical image dimensions", () => {
  const points = Array.from({ length: 68 }, () => ({ x: 0.5, y: 0.4 }));
  const put = (i, x, y) => Object.assign(points[i], { x, y });
  for (let i = 36; i < 42; i++) put(i, 0.40, 0.4);
  for (let i = 42; i < 48; i++) put(i, 0.60, 0.4);
  put(2, 0.3, 0.5);
  put(14, 0.7, 0.5);
  put(8, 0.5, 0.7);
  const result = measureOutline(points, 500, 800);
  assert.ok(Math.abs(result.values[0] - 1.2) < 1e-9);
  assert.equal(result.lines.length, 4);
});

test("guided examples preserve the photo-only result and can show a different outline", () => {
  const kai = [1.03, 1.07, 0.73, 0.34];
  const maya = [1.03, 1.07, 0.71, 0.33];
  assert.deepEqual(matchOutline(kai, kai), { primary: "oval", alternative: null });
  assert.deepEqual(matchOutline(kai, kai, "", outlineDemos.kai.jaw), { primary: "square", alternative: "oval" });
  assert.equal(matchOutline(maya, maya, "", outlineDemos.maya.jaw).primary, "round");
  assert.equal(matchOutline(maya, maya).primary, "oval");
});
