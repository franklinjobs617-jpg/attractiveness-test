import { readFile, writeFile } from "node:fs/promises";
import { describe, names, sha } from "./service.mjs";
import { combine } from "./preview/rules.js";
const spans=JSON.parse(await readFile(new URL("./spans.json",import.meta.url)));
const out={};
for(const id of names){
  const first=await describe(id,"pass1"), second=await describe(id,"pass2");
  const hash=sha(await readFile(new URL("./samples/"+id+".jpg",import.meta.url)));
  out[id]={hash,observed:combine([first,second],spans[id])};
}
await writeFile(new URL("./reviewed.json",import.meta.url),JSON.stringify(out,null,2)+"\n");
