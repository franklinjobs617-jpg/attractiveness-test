import test from "node:test";
import assert from "node:assert/strict";
import {invitationGroup} from "../site/assets/invite-flow.js";
import {gameLink} from "../site/assets/portrait-play.js";
import {invitation} from "../site/assets/share.js";
test("links identify a game or challenge but never a visitor",()=>{
  for(const variant of ["guess","style","light","angle"]){
    const url=new URL(["guess","style"].includes(variant)?gameLink("sv",variant):invitation("sv",variant).split("\n")[1]);
    assert.equal(invitationGroup(url.searchParams),variant);
    url.searchParams.set("utm_content","unexpected");
    assert.equal(invitationGroup(url.searchParams),"");
    url.searchParams.set("utm_source","other");
    assert.equal(invitationGroup(url.searchParams),"");
  }
  assert.equal(invitationGroup(new URL(gameLink("en")).searchParams),"play");
});
test("opt in, required starts, tab deduplication, revocation and expiry",async()=>{
  const hits=[];let value;
  globalThis.window=Object.assign(new EventTarget(),{gtag:(_,name)=>hits.push(name)});
  globalThis.document={documentElement:{lang:"en"}};
  globalThis.location=new URL(gameLink("en","style"));
  globalThis.sessionStorage={setItem:(_,v)=>value=v,getItem:()=>value,removeItem:()=>value=undefined};
  const f=await import("../site/assets/invite-flow.js?qa");
  f.setupFlow();f.stage("start");assert.equal(value,undefined);
  window.fscAnalyticsAllowed=true;
  window.dispatchEvent(new Event("fsc-measure-ready"));
  for(const step of ["finish","complete","play","finish","start","complete","complete","reshare","reshare"])f.stage(step);
  assert.deepEqual(hits,["portrait_game_landing","portrait_return_start","portrait_return_complete","portrait_test_start","portrait_test_complete","portrait_reinvite"]);
  const reload=await import("../site/assets/invite-flow.js?reload");
  reload.setupFlow();reload.stage("start");reload.stage("complete");assert.equal(hits.length,6);
  value=JSON.stringify({...JSON.parse(value),until:1});
  location=new URL("https://facescorecard.com/");
  const expired=await import("../site/assets/invite-flow.js?expired");
  expired.setupFlow();expired.stage("start");assert.equal(hits.length,6);
  window.dispatchEvent(new Event("fsc-measure-off"));assert.equal(value,undefined);
});
