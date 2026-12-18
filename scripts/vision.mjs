// Keep the exact pinned networks, model weights and WASM kernels. Build the
// local CPU + WASM runtime without WebGL, training or data pipeline modules.
import { build } from "esbuild";
import { createHash } from "node:crypto";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

const hash = bytes => createHash("sha256").update(bytes).digest("hex").slice(0, 12);
const models = ["tiny_face_detector_model", "face_landmark_68_model"];

export async function buildVision(root, dist) {
  const source = join(root, "node_modules/@vladmandic/face-api/model");
  const output = join(dist, "vendor/models");
  await mkdir(output, { recursive: true });
  const specs = {};
  for (const name of models) {
    const manifest = await readFile(join(source, name + "-weights_manifest.json"));
    const bytes = await readFile(join(source, name + ".bin"));
    const groups = JSON.parse(manifest);
    if (groups.length !== 1 || groups[0].paths.length !== 1 || groups[0].paths[0] !== name + ".bin")
      throw new Error("Check the new weight layout for " + name);
    specs[name] = {
      weights: groups[0].weights, byteLength: bytes.length,
      sha256: createHash("sha256").update(bytes).digest("hex"),
    };
    // Keep the original files for legacy clients and decompression failures.
    await writeFile(join(output, name + "-weights_manifest.json"), manifest);
    await writeFile(join(output, name + ".bin"), bytes);
    await writeFile(join(output, name + ".bin.gz"), gzipSync(bytes, { level: 9 }));
  }

  const bundled = await build({
    absWorkingDir: root,
    stdin: { resolveDir: root, contents: `
      import "@tensorflow/tfjs-core/dist/public/chained_ops/register_all_chained_ops.js";
      import "@tensorflow/tfjs-backend-cpu";
      export { TinyFaceDetectorOptions, extractFaces, detectAllFaces, nets, tf }
        from "@vladmandic/face-api/dist/face-api.esm-nobundle.js";
      export const weightSpecs = ${JSON.stringify(specs)};
    ` },
    // Face API merges its TFJS imports into one namespace. Supply core ops
    // once, register CPU above and leave the package's WASM import intact.
    alias: {
      "@tensorflow/tfjs/dist/index.js": "@tensorflow/tfjs-core",
      "@tensorflow/tfjs-backend-webgl/dist/index.js": "@tensorflow/tfjs-core",
    },
    bundle: true, platform: "browser", format: "esm", target: "es2020",
    minify: true, write: false,
    banner: { js: "/* Face-API by Vladimir Mandic. See /vendor/FACE-API-LICENSE.txt and /vendor/licenses/ */" },
  });
  const vision = bundled.outputFiles[0].contents;
  await writeFile(join(dist, "vendor/vision.js"), vision);

  // Old scripts may stay cached for hours. The early click, comparison
  // dialog and main tool must share one module URL and one in-flight job.
  const asset = name => join(dist, "assets", name);
  const analysis = (await readFile(asset("analysis.js"), "utf8"))
    .replace('"/vendor/vision.js"', `"/vendor/vision.js?v=${hash(vision)}"`);
  await writeFile(asset("analysis.js"), analysis);
  const revision = hash(analysis);
  for (const name of ["tool.js", "profile.js", "specialty.js"]) {
    const text = await readFile(asset(name), "utf8").catch(error=>{
      if(name==="specialty.js" && error.code==="ENOENT")return null;
      throw error;
    });
    if(text===null)continue;
    await writeFile(asset(name), text.replace('"./analysis.js"', `"./analysis.js?v=${revision}"`));
  }
  const early = await readFile(join(root, "scripts/home-start.js"), "utf8");
  return early
    .replace('"/vendor/vision.js"', `"/vendor/vision.js?v=${hash(vision)}"`)
    .replace('"/assets/analysis.js"', `"/assets/analysis.js?v=${revision}"`);
}
