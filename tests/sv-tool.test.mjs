import {test} from "node:test";
import assert from "node:assert/strict";
import {eyeSeparationPercent,eyeSpacing} from "../site/assets/eye-spacing.js";
import {languageAlternates} from "../scripts/italian.mjs";
test("eye gap normalized by average width",()=>{
  assert.deepEqual(eyeSpacing(30,34,40),{width:32,ratio:1.25});
  assert.equal(eyeSpacing(60,68,80).ratio,1.25);
  for (const n of [0,-1,NaN,Infinity,200000]) assert.equal(eyeSpacing(n,30,10),null);
});
test("pupil spacing as a percentage uses face width and is invariant to scale", () => {
  assert.equal(eyeSeparationPercent(72, 160), 45);
  assert.equal(eyeSeparationPercent(36, 80), 45);
  assert.equal(eyeSeparationPercent(36.5, 100), 36.5);
  assert.equal(eyeSeparationPercent(32, 32), null);
  for (const n of [0, -1, 160, 200000, NaN, Infinity]) {
    assert.equal(eyeSeparationPercent(n, 120), null);
    assert.equal(eyeSeparationPercent(160, n), null);
  }
});
test("the Swedish symmetry tool has one equivalent",()=>{
 const tags=languageAlternates("/sv/ansiktssymmetri/","");
 assert.equal(tags,languageAlternates("/tools/facial-symmetry-test/",""));
 assert.match(tags,/hreflang="sv" href="\/sv\/ansiktssymmetri\//);
 assert.doesNotMatch(tags,/hreflang="it"/);
});

test("face shape pages share reciprocal alternatives, separate from the homepage",()=>{
 const tags=languageAlternates("/sv/ansiktsform/","");
 for (const path of ["/tools/face-shape-detector/","/it/forma-del-viso/","/sv/ansiktsform/"]) {
   assert.equal(tags,languageAlternates(path,""));
   assert.ok(tags.includes('href="'+path+'"'));
 }
 assert.equal(languageAlternates("/sv/unknown/",""),"");
});
