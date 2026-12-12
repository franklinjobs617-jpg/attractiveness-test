import { analyze, material } from "./service.mjs";
import { pairs, goals } from "./panel.mjs";
const mode=process.argv[2]??"--dry";
if(!["--dry","--live","--repeat","--cross","--first"].includes(mode))throw Error("Unknown mode");
for(const id of Object.keys(pairs)) {
  if(mode==="--first" && id!=="light") continue;
  if(mode==="--repeat" && !["smile","pose","crop","light"].includes(id))continue;
  if(mode==="--cross" && id!=="crop")continue;
  for(const scene of Object.keys(goals)){
    if(mode==="--first" && scene!=="dating")continue;
    if(mode==="--dry") {
      const {signature}=await material(id,scene,"AB","en");
      console.log(id,scene,signature);continue;
    }
    const options=mode==="--cross"?{series:"cross",language:scene==="work"?"en":"it"}:
      mode==="--repeat"?{series:"repeat"}:{series:"panel"};
    const evaluation=await analyze(id,scene,{...options,live:true});
    console.log(id,scene,evaluation.consistent,evaluation.decision,evaluation.differences.join(","));
  }
}
