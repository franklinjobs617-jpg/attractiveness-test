import {writeFile} from "node:fs/promises";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {build} from "esbuild";

export const stage="live";

export async function bundlePhotoWorker(dist,phase=stage){
  if(!["verify","live"].includes(phase))throw Error("Unknown release mode");
  const file=phase==="live"?"cloud-worker.mjs":"rehearsal.mjs";
  await build({
    entryPoints:[fileURLToPath(new URL(file,import.meta.url))],outfile:join(dist,"_worker.js"),
    format:"esm",platform:"browser",target:"es2022",bundle:true,legalComments:"none",
    treeShaking:true,
  });
  await writeFile(join(dist,"_routes.json"),JSON.stringify({version:1,include:["/api/photo-review","/api/analytics-choice",...(phase==="live"?["/api/hair-vote"]:[])],exclude:[]}));
}
