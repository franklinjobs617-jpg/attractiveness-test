import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { cp, mkdtemp, mkdir, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { buildVision } from "../scripts/vision.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const sha = bytes => createHash("sha256").update(bytes).digest("hex");

test("the first report shares one runtime and lossless model files with the original loader", async t => {
  const dist = await mkdtemp(join(tmpdir(), "first-report-"));
  t.after(() => rm(dist, { recursive: true, force: true }));
  const read = path => readFile(join(dist, path));
  await mkdir(join(dist, "assets"));
  for (const file of ["analysis.js", "profile.js", "tool.js"])
    await cp(join(root, "site/assets", file), join(dist, "assets", file));

  const early = await buildVision(root, dist);
  const vision = await read("vendor/vision.js");
  const analysis = await read("assets/analysis.js");
  const runtimeUrl = "/vendor/vision.js?v=" + sha(vision).slice(0, 12);
  const shared = "analysis.js?v=" + sha(analysis).slice(0, 12);
  assert.ok(early.includes(runtimeUrl) && analysis.includes(runtimeUrl));
  assert.ok(early.includes("/assets/" + shared));
  for (const file of ["profile.js", "tool.js"])
    assert.ok((await read("assets/" + file)).includes("./" + shared));

  // Catch accidentally restoring the full 1.33 MB bundle.
  assert.ok(vision.length < 800_000);
  for (const name of ["tiny_face_detector_model", "face_landmark_68_model"]) {
    const source = join(root, "node_modules/@vladmandic/face-api/model", name);
    const original = await readFile(source + ".bin");
    const compressed = await read("vendor/models/" + name + ".bin.gz");
    assert.ok(compressed.length < original.length);
    assert.deepEqual(gunzipSync(compressed), original);
    assert.deepEqual(await read("vendor/models/" + name + ".bin"), original);
    const manifest = name + "-weights_manifest.json";
    assert.deepEqual(await read("vendor/models/" + manifest), await readFile(source + "-weights_manifest.json"));
    assert.ok(vision.includes(sha(original)));
  }
});
