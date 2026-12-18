import test from "node:test";
import assert from "node:assert/strict";
import {change,flags} from "../site/assets/retake-plan.js";
test("compare checks without ranking faces or awarding a score gain",()=>{
 const base={detail:true,shadow:false,turned:false,tilted:false,tight:false};
 const a=flags({...base,shadow:true},false), b=flags(base,true), c=flags(base,false);
 assert.deepEqual([change(a,c),change(c,a),change(a,b),change(a,a),change(c,c)],[10,11,12,13,14]);
});
