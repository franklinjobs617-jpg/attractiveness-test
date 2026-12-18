import {test} from "node:test";
import assert from "node:assert/strict";
import {eyeSpacing} from "../site/assets/eye-spacing.js";
import {languageAlternates} from "../scripts/italian.mjs";
test("eye gap normalized by average width",()=>{
  assert.deepEqual(eyeSpacing(30,34,40),{width:32,ratio:1.25});
  assert.equal(eyeSpacing(60,68,80).ratio,1.25);
  for (const n of [0,-1,NaN,Infinity,200000]) assert.equal(eyeSpacing(n,30,10),null);
});
test("the Swedish symmetry tool has one equivalent",()=>{
 const tags=languageAlternates("/sv/ansiktssymmetri/","");
 assert.equal(tags,languageAlternates("/tools/facial-symmetry-test/",""));
 assert.match(tags,/hreflang="sv" href="\/sv\/ansiktssymmetri\//);
 assert.doesNotMatch(tags,/hreflang="it"/);
});
