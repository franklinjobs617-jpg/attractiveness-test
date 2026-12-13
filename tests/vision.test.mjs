import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { validResult, observation, pairs, validPair } from "../scripts/profile-vision/panel.mjs";
import { checkBudget, sha } from "../scripts/profile-vision/service.mjs";
import { assess, combine } from "../scripts/profile-vision/preview/rules.js";
const resource = file => new URL("../scripts/profile-vision/"+file, import.meta.url);
const library = JSON.parse(await readFile(resource("reviewed.json")));
const rows = name => pairs[name].map(k=>library[k].observed);
const decision = (name,scene,goal) => assess(rows(name),scene,goal).decision;

test("only the reviewed bytes and known pairs qualify",async()=>{
  for(const id of new Set(Object.values(pairs).flat())) {
    assert.equal(sha(await readFile(resource("samples/"+id+".jpg"))),library[id].hash);
  }
  assert.equal(validPair("__proto__", "dating"),false);
  assert.equal(validPair("pose","constructor"),false);
  assert.equal(validPair("../user.jpg","work"),false);
});
test("unexpected observation labels and superfluous data are rejected",()=>{
  const x={portrait:"yes",smile:"closed",pose:"front",light:"even",background:"plain",crop:"room"};
  assert.ok(validResult(x,observation));
  assert.equal(validResult({...x,note:"extra"},observation),false);
  assert.equal(validResult({...x,pose:"other"},observation),false);
  assert.equal(combine([x,{...x,pose:"turned"}],null).pose,"unknown");
  assert.equal(combine([x,x],null).span,null);
});
test("reversing sides retains the same photo, tie or abstention in 200 settings",()=>{
  const reverse={A:"B",B:"A",tie:"tie",insufficient:"insufficient"};
  for(const name of Object.keys(pairs)) for (const scene of ["","work","social","dating"]) {
    for(const goal of ["","everyday","recognizable","smile","framing"]) {
      const x=assess(rows(name),scene,goal), y=assess(rows(name).reverse(),scene,goal);
      assert.equal(x.decision,reverse[y.decision]);
      assert.equal(x.reason,y.reason);
    }
  }
});
test("preference changes locally, priority overrides scene and ties are allowed",()=>{
  assert.equal(decision("combined","work",""),"A");
  assert.equal(decision("combined","work","smile"),"B");
  assert.equal(decision("combined","work","everyday"),"tie");
  assert.equal(decision("identical","work","smile"),"tie");
  assert.equal(decision("insufficient","dating","smile"),"insufficient");
  for (const name of ["smile","smileTurned"]) assert.equal(decision(name,"dating","smile"),"B");
  for (const name of ["pose","poseSmiling"]) assert.equal(decision(name,"work","recognizable"),"A");
  assert.equal(decision("crop","work","framing"),"A");
  assert.equal(decision("light","work","recognizable"),"A");
  assert.equal(decision("background","dating","everyday"),"A");
});
test("cap includes outstanding reservations and stops on a spend overrun",()=>{
  assert.throws(()=>checkBudget([{reservationUSD:4.99}],1,0.02));
  assert.throws(()=>checkBudget([{budgetEstimateExceeded:true}]));
  assert.doesNotThrow(()=>checkBudget([{reservationUSD:4.98}],1,0.02));
});
