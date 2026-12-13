import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {handle,configured} from "../scripts/profile-vision/cloud-worker.mjs";
import {locked} from "../scripts/profile-vision/rehearsal.mjs";
import {parsePair} from "../scripts/profile-vision/pair.mjs";
import {reply,example} from "./pilot-fixture.mjs";

const origin="https://facescorecard.com";
const url=origin+"/api/photo-review";
const sample=i=>readFileSync(new URL("../scripts/profile-vision/samples/portrait-"+i+".jpg",import.meta.url));
const pack=b=>{const len=Buffer.alloc(4);len.writeUInt32BE(b.length);return Buffer.concat([len,b]);};
const first=sample(0),other=sample(3);
const pair=Buffer.concat([pack(first),pack(other)]);
const ip="192.0.2.42";
const consent={"X-Review-Consent":"portrait-v2",Origin:origin,"CF-Connecting-IP":ip};
const proof={"X-Review-Turnstile":"test-value"};
const upload=ticket=>({"X-Review-Ticket":ticket,"Content-Type":"application/octet-stream"});
const get=()=>new Request(url);
const post=(headers,body)=>new Request(url,{method:"POST",headers:{...consent,...headers,"Content-Length":String(body?.length||0)},body});
const valid={success:true,hostname:"facescorecard.com",action:"photo_review"};
function fixture(t){
  const sql=new DatabaseSync(":memory:");
  t.after(()=>sql.close());
  const db={prepare(s){return {
    run:async()=>sql.prepare(s).run(),
    bind(...params){
      const values=[];
      const q=s.replace(/\?(\d+)/g,(_,i)=>{values.push(params[Number(i)-1]);return "?"});
      return {first:async()=>sql.prepare(q).get(...values),run:async()=>sql.prepare(q).run(...values)};
    }
  }}};
  const env={FSC_QUOTA:db,TURNSTILE_SECRET_KEY:"t".repeat(35),OPENAI_API_KEY:"sk-"+"x".repeat(38),
    TURNSTILE_SITE_KEY:"0x"+"a".repeat(22)};
  const api=[],verify=[];
  const run=(request,site=valid,answer=undefined)=>handle(request,env,{send:async(endpoint,init)=>{
    assert.equal(init.redirect,"manual");
    if(endpoint==="https://challenges.cloudflare.com/turnstile/v0/siteverify"){
      verify.push(init.body);
      return Response.json(site);
    }
    assert.equal(endpoint,"https://api.openai.com/v1/responses");
    assert.equal(init.headers.Authorization,"Bearer "+env.OPENAI_API_KEY);
    const data=JSON.parse(init.body);
    assert.equal(data.store,false);
    assert.equal(data.input.length,1);assert.equal(data.input[0].content.length,1);
    assert.ok(!init.body.includes(ip)&&!init.body.includes("test-value"));
    api.push(data.input[0].content[0].image_url);
    return answer?answer(api.length):reply(api.length===2||api.length===3?{...example,direction:"turned",expression:"smile"}:example);
  }});
  const ticket=async()=> (await (await run(post(proof))).json()).ticket;
  return {env,api,verify,run,ticket,sql};
}
test("no secrets in config, fails closed if disabled, unbound, wrong host, swapped or in rehearsal",async t=>{
  const {run,env,api}=fixture(t);
  const r=await run(get());
  assert.deepEqual(await r.json(),{enabled:true,siteKey:env.TURNSTILE_SITE_KEY});
  assert.match(r.headers.get("cache-control"),/no-store/);
  for(const field of Object.keys(env))assert.equal(configured({...env,[field]:undefined}),false);
  assert.equal(configured({...env,TURNSTILE_SITE_KEY:env.TURNSTILE_SECRET_KEY}),false);
  assert.equal((await run(new Request("https://preview.pages.dev/api/photo-review"))).status,404);
  assert.deepEqual(await (await handle(get(),env,{gate:locked})).json(),{enabled:false});
  assert.equal((await handle(post(proof),env,{gate:locked})).status,403);
  env.FSC_VISION_DISABLED="1";
  assert.equal((await run(post(proof))).status,404);
  assert.equal(api.length,0);
});
test("siteverify checks action, host, result, proof length, origin and consent before issuance",async t=>{
  const {api,verify,run}=fixture(t);
  for(const mod of [{success:false},{hostname:"other.example"},{action:"other"}])
    assert.equal((await run(post(proof),{...valid,...mod})).status,403);
  for(const mod of [{Origin:"https://unrelated.example"},{"X-Review-Consent":"off"},{"X-Review-Turnstile":"q".repeat(2050)}])
    assert.ok((await run(post({...proof,...mod}))).status>=400);
  assert.equal((await run(post(proof,pair))).status,400);
  assert.equal(api.length,0);assert.equal(verify.length,3);
  assert.deepEqual([...verify[0].keys()],["secret","response"]);
});
test("upload once from the verified network, fixed ABBA, cues only, no identifying database fields",async t=>{
  const {api,run,ticket,sql}=fixture(t);
  const token=await ticket();
  assert.equal((await run(post({...upload(token),"CF-Connecting-IP":"192.0.2.96"},pair))).status,403);
  const resp=await run(post(upload(token),pair));
  assert.equal(resp.status,200);
  assert.deepEqual(await resp.json(),{cues:[example,{...example,direction:"turned",expression:"smile"}]});
  const [a,b]=parsePair(pair);
  assert.deepEqual(api,[a,b,b,a]);assert.notEqual(a,b);
  assert.equal((await run(post(upload(token),pair))).status,403);
  const entry=sql.prepare("SELECT * FROM fsc_usage").get();
  assert.equal(entry.settled,1);
  assert.equal(entry.nano,3840000);
  const raw=JSON.stringify(entry);
  for(const value of [ip,token,"smile","front","image"])assert.ok(!raw.includes(value));
  assert.ok(await ticket());assert.ok(await ticket());
  assert.equal((await run(post(proof))).status,429);
});
test("unknowns survive disagreement and non-single portraits stop before a recommendation",async t=>{
  const {run,ticket,api}=fixture(t);
  const answer=await run(post(upload(await ticket()),pair),valid,n=>reply(n===4?{...example,light:"uneven"}:example));
  assert.equal((await answer.json()).cues[0].light,"unknown");
  const stop=await run(post(upload(await ticket()),pair),valid,()=>reply({...example,portrait:"multiple"}));
  assert.deepEqual(await stop.json(),{insufficient:true});assert.equal(api.length,5);
});
test("provider failure retains hold and closes ticket, malformed or excessive uploads never reach the model",async t=>{
  const {run,ticket,api,sql}=fixture(t);
  const token=await ticket();
  await assert.rejects(run(post(upload(token),pair),valid,()=>Response.json({status:"completed"})));
  assert.equal((await run(post(upload(token),pair))).status,403);
  assert.equal(sql.prepare("SELECT nano FROM fsc_usage").get().nano,20000000);
  const other=await ticket();
  assert.equal((await run(post(upload(other),Buffer.alloc(1050000)))).status,400);
  assert.equal((await run(post(upload(other),Buffer.alloc(220)))).status,400);
  assert.equal(api.length,1);
});
test("pair parser strips metadata, rejects wrong dimensions, non-jpegs, appended data and truncation",()=>{
  const tagged=Buffer.concat([first.subarray(0,2),Buffer.from([255,225,0,8]),Buffer.from("secret"),first.subarray(2)]);
  assert.deepEqual(parsePair(Buffer.concat([pack(tagged),pack(other)])),parsePair(pair));
  const bad=Buffer.from(first);bad.writeUInt16BE(4096,bad.indexOf(Buffer.from([255,192]))+5);
  for(const b of [pair.subarray(0,90),pair.subarray(0,-3),Buffer.concat([pair,first]),Buffer.concat([pack(bad),pack(other)]),Buffer.alloc(2048)])
    assert.throws(()=>parsePair(b));
});
test("release check exposes only a public widget and has no upload or key access",async t=>{
  const {withCheck}=await import("../scripts/profile-vision/widget-check.mjs");
  const {env}=fixture(t);
  const test=withCheck({fetch(){return new Response(null,{status:404});}},"test");
  const path=url+"?check=turnstile";
  const panel=await test.fetch(new Request(path),env);
  assert.match(panel.headers.get("X-Robots-Tag"),/noindex/);
  const html=await panel.text();
  assert.ok(html.includes(env.TURNSTILE_SITE_KEY)&&!html.includes(env.TURNSTILE_SECRET_KEY)&&!html.includes(env.OPENAI_API_KEY));
  assert.ok(!html.includes("type=file"));
  assert.equal((await test.fetch(new Request(path,{method:"POST",headers:{...consent,...proof},body:pair}),env)).status,400);
  assert.equal((await test.fetch(new Request(path,{method:"POST",headers:proof}),env)).status,403);
  assert.equal((await test.fetch(new Request(path),{...env,FSC_VISION_DISABLED:"1"})).status,404);
});
