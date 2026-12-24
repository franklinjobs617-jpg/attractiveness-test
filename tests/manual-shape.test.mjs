import {test} from "node:test";
import assert from "node:assert/strict";
import {compareSpans} from "../site/assets/manual-shape.js";

test("hand-measured spans use one unit, decimal commas and two distinct suggestions",()=>{
  for(const [key,spans,cue] of [
    ["oval",[13,14,12,18],"soft"],["oblong",[14,14,13,20],"angled"],
    ["diamond",[11,14,11,17],"taper"],["heart",[15,14,10,17],"taper"],
    ["round",[13,14,13,15],"soft"],["square",[14,14,14,15],"angled"]
  ]){
    const a=compareSpans(spans,cue),b=compareSpans(spans.map(v=>v*10),cue);
    assert.equal(a.ids[0],key);
    assert.equal(new Set(a.ids).size,2);
    assert.deepEqual(a,b);
    assert.deepEqual(a,compareSpans(spans.map(n=>n+",0"),cue));
  }
  assert(compareSpans(["13,5",14,13.5,15.5]).tie);
});
test("invalid, mixed-unit and distant readings get no profile",()=>{
  for(const v of ["",0,-3,"1e1","12,2,4","12 cm","0x1a",NaN,Infinity,1e8]){
    assert.equal(compareSpans([12,14,v,18]).error,"input");
  }
  assert.equal(compareSpans([13,14,120,18]).error,"units");
  assert.equal(compareSpans([18,14,7,25]).error,"uncertain");
});
