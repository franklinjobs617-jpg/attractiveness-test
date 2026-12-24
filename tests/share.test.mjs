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

test("only two anonymous challenge fragments are recognised without a campaign",async()=>{
  const {invitationGroup}=await import("../site/assets/invite-flow.js");
  for(const task of ["light","angle"]){
    assert.equal(invitationGroup(new URLSearchParams(),"#try-"+task),task);
    assert.equal(invitationGroup(new URLSearchParams("utm_source=other"),"#try-"+task),"");
  }
  assert.equal(invitationGroup(new URLSearchParams(),"#try-light-123"),"");
});
