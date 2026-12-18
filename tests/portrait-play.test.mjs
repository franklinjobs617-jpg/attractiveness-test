import {test} from "node:test";
import assert from "node:assert/strict";
import {matchCount,gameLink} from "../site/assets/portrait-play.js";
test("only compare three local choices and share a generic link",()=>{
 assert.equal(matchCount("ABA","AAB"),1);
 assert.equal(matchCount("AAA","xxx"),null);
 for(const lang of ["en","sv","it"]){
   const link=new URL(gameLink(lang,"ABA"));
   assert.equal(link.hash,"#portrait-play");
   assert.equal(link.searchParams.size,3);
   assert.ok(!link.href.includes("ABA"));
 }
});
