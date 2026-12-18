import {test} from "node:test";
import assert from "node:assert/strict";
import {invitation} from "../site/assets/share.js";
test("challenge invitation is independent of score, report, file and visitor",()=>{
  for(const lang of ["en","sv","it"]){
    const plain=invitation(lang,"light");
    assert.equal(plain,invitation(lang,{filename:"private",score:7.5}));
    assert.doesNotMatch(plain,/private|7.5|\/ 10/);
    for(const task of ["light","angle"]){
      const url=new URL(invitation(lang,task).split("\n")[1]);
      assert.equal(url.origin,"https://facescorecard.com");
      assert.equal(url.pathname,lang==="en"?"/":"/"+lang+"/");
      assert.equal(url.searchParams.get("utm_content"),task);
      assert.equal(url.searchParams.size,4);
    }
  }
});
