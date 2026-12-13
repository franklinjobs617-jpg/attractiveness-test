import { describe, names } from "./service.mjs";
const live=process.argv[2]==="--live";
for(const series of ["pass1","pass2"]) {
  for(const name of series==="pass1"?names:[...names].reverse()) {
    const evidence=await describe(name,series,live);
    console.log(series,name,Object.values(evidence).join("/"));
  }
}
