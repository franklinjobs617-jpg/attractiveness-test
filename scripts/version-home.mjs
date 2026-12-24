import {createHash} from "node:crypto";
import {readFile,writeFile} from "node:fs/promises";
import {join} from "node:path";

// A change to any shared UI dependency must invalidate every importer,
// including modules fetched only when the profile picker opens.
export async function versionHome(dist,paths){
  const modules=["photo-practice.js","plan-entry.js","saved-cuts.js","cut-finder.js","barber.js","manual-shape.js","challenge-qr.js","challenge-round.js","hair-guide.css","hair-guide.js","face-outline-tool.js","golden-ratio-tool.js","shape-atlas-view.js","locale/sv-shape.js","failure.js","invite-flow.js","specialty.js","eye-spacing.js","tool.js","profile.js","locale.js","locale/sv.js","locale/it.js",
    "share.js","demo.js","photo-insights.js","retake-plan.js","portrait-play.js","report-controls.js","report-events.js","insights-mode.js","camera.js",
    "profile-lab/lab.js","profile-lab/personal.js","profile-lab/cloud.js",
    "profile-lab/how/guide.js","analytics-choice.js","studio.css"];
  const sources=new Map();
  const hash=createHash("sha256");
  for(const file of modules){
    const path=join(dist,"assets",file);
    const source=await readFile(path,"utf8").catch(error=>{
      if(file==="profile-lab/cloud.js" && error.code==="ENOENT")return null;
      throw error;
    });
    if(source===null)continue;
    sources.set(path,source);
    hash.update(file).update(source);
  }
  const version=hash.digest("hex").slice(0,12);
  const suffix=(s)=>s.replace(/\?v=[a-f0-9]+$/,"")+"?v="+version;
  for(const [path,source] of sources){
    const updated=source.replace(/(?:from\s+|import\()["'](\.\.?\/[^"']+?\.js)(?:\?v=[a-f0-9]+)?(?=["'])/g,
      (match,name)=>modules.includes(name.replace(/^\.\.?\//,""))?suffix(match):match);
    if(updated!==source)await writeFile(path,updated);
  }
  for(const route of paths){
    const file=join(dist,route,"index.html");
    const html=await readFile(file,"utf8");
    const updated=html.replace(/\/assets\/(?:cut-finder\.js|barber\.js|hair-guide\.css|hair-guide\.js|face-outline-tool\.js|golden-ratio-tool\.js|shape-atlas-view\.js|specialty\.js|tool\.js|demo\.js|analytics-choice\.js|studio\.css|profile-lab\/how\/guide\.js)(?:\?v=[a-f0-9]+)?(?=")/g,suffix);
    if(html!==updated)await writeFile(file,updated);
  }
}
