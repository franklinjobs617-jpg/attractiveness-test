import { cp, readFile, writeFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { pairs } from "./panel.mjs";
export async function installLab(dist) {
  const dir=join(dist,"assets","profile-lab");
  const source=path=>new URL(path,import.meta.url);
  await mkdir(dir,{recursive:true});
  const manifest=JSON.parse(await readFile(source("./reviewed.json")));
  for (const name of new Set(Object.values(pairs).flat())) {
    const bytes=await readFile(source("./samples/"+name+".jpg"));
    if (createHash("sha256").update(bytes).digest("hex")!==manifest[name].hash)
      throw Error("Sample has changed. Re-run the private checks.");
    await writeFile(join(dir,name+".jpg"),bytes);
  }
  await cp(source("./preview"),dir,{recursive:true});
  const observations=Object.fromEntries(Object.entries(manifest).map(([id,x])=>[id,x.observed]));
  // Once the selector is visible, changing language or priority needs no data request.
  await writeFile(join(dir,"pairs.js"),"export const pairs="+JSON.stringify(pairs)+
    ";\nexport const observed="+JSON.stringify(observations)+";\n");
  for(const file of ["index.html","it/index.html"]) {
    const dst=join(dist,file),html=await readFile(dst,"utf8");
    if(!html.includes("noindex, nofollow")||!html.includes('id="profile-dialog"'))throw Error("Unsafe preview build");
    await writeFile(dst,html.replace('id="profile-dialog"','data-vision="replay" id="profile-dialog"')
      .replace("</head>",'<link rel="stylesheet" href="/assets/profile-lab/lab.css"></head>'));
  }
}
