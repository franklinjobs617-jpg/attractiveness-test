import {test} from "node:test";
import assert from "node:assert/strict";
import {invitation} from "../site/assets/share.js";
test("invitations use a fixed localized destination, opt-in numbers only",()=>{
  for (const lang of ["en","sv","it"]) {
    const plain = invitation(lang,7,8,false);
    assert.equal(plain,invitation(lang,1,2,false));
    assert.equal(plain,invitation(lang,"secret",8,true));
    const opted = invitation(lang,7,8,true);
    assert.match(opted,/7[.,]0–8[.,]0/);
    assert.equal(plain.split("\n")[1],opted.split("\n")[1]);
    assert.equal(new URL(plain.split("\n")[1]).hostname,"facescorecard.com");
  }
});
