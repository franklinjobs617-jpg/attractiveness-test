import test from "node:test";
import assert from "node:assert/strict";
import {frames,frameLinks,frameRoutes} from "../scripts/frames.mjs";
for(const lang of ["sv","it"])test(lang+" frames provide six offline comparisons and no image collection",()=>{
 const html=frames(lang);
 assert.equal(html.match(/<section>/g).length,6);
 assert.equal(html.match(/<svg/g).length,12);
 assert.doesNotMatch(html,/undefined|<input|http:/);
 for(const path of frameRoutes)assert.ok(frameLinks(path,"https://facescorecard.com").includes('hreflang="'+lang+'"'));
 assert.equal(frameLinks("/",""),"");
});
