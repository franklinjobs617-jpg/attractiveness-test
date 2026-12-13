import {test} from "node:test";
import assert from "node:assert/strict";
import {inflateSync} from "node:zlib";
import {review,splitFrames,meter} from "../scripts/profile-vision/review-worker.mjs";
import {pilot,example,reply} from "./pilot-fixture.mjs";

const host="https://trial.facescorecard.pages.dev";
const url=host+"/api/photo-review";
const invite="a".repeat(64);
const deny=async()=>assert.fail("Unexpected external call");
function post(headers,body){
  return new Request(url,{method:"POST",headers:{Origin:host,"X-Review-Consent":"portrait-v1",...headers},body});
}
const check=code=>post({"X-Review-Invite":code});
const upload=(ticket,body)=>post({"X-Review-Ticket":ticket,"Content-Length":String(body.length),"Content-Type":"application/octet-stream"},body);
const frame=value=>Buffer.concat([Buffer.from([0,96,0,96]),Buffer.alloc(3*96*96,value)]);
const pair=Buffer.concat([frame(11),frame(208)]);
async function ready(){
  const p=pilot();p.insert(invite);
  const res=await review(check(invite),p.env,deny);
  assert.equal(res.status,200);
  return {...p,ticket:(await res.json()).ticket};
}
test("review is off without all gates and outside the exact Pages preview host",async()=>{
  const {env}=pilot();
  for(const key of Object.keys(env)){
    const disabled={...env,[key]:undefined};
    assert.deepEqual(await (await review(new Request(url),disabled,deny)).json(),{enabled:false});
    assert.equal((await review(check(invite),disabled,deny)).status,403);
  }
  for(const h of ["facescorecard.com","facescorecard.pages.dev","other.pages.dev","trial.facescorecard.pages.dev.evil.test"]){
    const response=await review(new Request("https://"+h+"/api/photo-review"),{...env,FSC_PILOT_HOST:h},deny);
    assert.deepEqual(await response.json(),{enabled:false});
  }
  assert.equal((await review(post({Origin:"https://other.site"}),env,deny)).status,403);
  assert.equal((await review(post({"X-Review-Consent":""}),env,deny)).status,403);
  assert.equal((await review(new Request(url+"?id=0"),env,deny)).status,400);
  assert.equal((await review(post({"X-Review-Invite":invite},pair),env,deny)).status,400);
});
test("first valid reservation closes all other invitations, including after ticket expiry",async()=>{
  const {env,database,insert,now}=pilot();
  insert(invite);insert("b".repeat(64),now-1);insert("c".repeat(64));
  assert.equal((await review(check("b".repeat(64)),env,deny)).status,403);
  assert.deepEqual(await (await review(new Request(url),env,deny)).json(),{enabled:true});
  const claims=await Promise.all([1,2].map(()=>review(check(invite),env,deny)));
  assert.deepEqual(claims.map(x=>x.status).sort(),[200,403]);
  const {ticket}=await claims.find(x=>x.ok).json();
  assert.equal((await review(check("c".repeat(64)),env,deny)).status,403);
  database.exec("UPDATE photo_invites SET reserved=reserved-91 WHERE reserved IS NOT NULL");
  assert.equal((await review(upload(ticket,pair),env,deny)).status,403);
  assert.deepEqual(await (await review(new Request(url),env,deny)).json(),{enabled:false});
  assert.equal((await review(check("c".repeat(64)),env,deny)).status,403);
});
test("only exact RGB frames pass, no trailing data or original file",async()=>{
  const {env,ticket}=await ready();
  for(const invalid of [Buffer.from("test.jpg"),pair.subarray(4),Buffer.concat([pair,Buffer.from("EXIF")]),frame(0)]){
    assert.throws(()=>splitFrames(invalid));
  }
  assert.equal((await review(upload(ticket,frame(0)),env,deny)).status,400);
  assert.equal((await review(upload(ticket,pair),env,deny)).status,403);
});
test("one frame per request, reversed sequence, disagreement removed, ticket cannot replay",async()=>{
  const {env,ticket,database}=await ready();
  const seen=[];
  const res=await review(upload(ticket,pair),env,async(addr,opts)=>{
    assert.equal(addr,"https://api.openai.com/v1/responses");
    const body=JSON.parse(opts.body);
    assert.equal(body.store,false);assert.equal(body.input.length,1);
    assert.equal(body.input[0].content.length,1);
    const png=Buffer.from(body.input[0].content[0].image_url.split(",")[1],"base64");
    const raw=inflateSync(png.subarray(41,41+png.readUInt32BE(33)));
    seen.push(raw[1]);
    assert.equal(raw.length,96*(3*96+1));
    assert.deepEqual(png.subarray(12,16).toString(),"IHDR");
    assert.equal(png.subarray(-8,-4).toString(),"IEND");
    return reply({...example,expression:seen.length===3?"smile":"neutral"});
  });
  assert.deepEqual(seen,[11,208,208,11]);
  assert.equal(res.headers.get("Cache-Control"),"private, no-store");
  assert.deepEqual(await res.json(),{cues:[example,{...example,expression:"unknown"}],
    usage:{calls:4,input:3200,cached:0,output:320,estimatedUSD:0.00384}});
  const row=database.prepare("SELECT * FROM photo_invites").get();
  assert.equal(row.ticket_hash,null);assert.notEqual(row.token_hash,invite);
  assert.equal((await review(upload(ticket,pair),env,deny)).status,403);
});
test("multiple faces abstain, invalid provider responses fail closed",async()=>{
  const p=await ready();
  const result=await review(upload(p.ticket,pair),p.env,async()=>reply({...example,portrait:"multiple"}));
  assert.deepEqual(await result.json(),{insufficient:true,usage:{calls:1,input:800,cached:0,output:80,estimatedUSD:0.00096}});
  for(const bad of [()=>reply({...example,note:"extra"}),()=>reply({...example,expression:"other"}),()=>new Response("",{status:429})]){
    const {env,ticket}=await ready();
    await assert.rejects(review(upload(ticket,pair),env,bad));
  }
});

test("missing, impossible and over-reservation usage stop subsequent requests",async()=>{
  assert.equal(meter({input_tokens:1000,input_tokens_details:{cached_tokens:200},output_tokens:80}).nanodollars,975000);
  for(const usage of [null,{input_tokens:1,output_tokens:-1},{input_tokens:10,output_tokens:1,input_tokens_details:{cached_tokens:12}},
      {input_tokens:100000,output_tokens:5}]){
    const {ticket,env}=await ready();
    let calls=0;
    await assert.rejects(review(upload(ticket,pair),env,async()=>{
      calls++;return Response.json({...(await reply(example).json()),usage});
    }));
    assert.equal(calls,1);
    assert.equal((await review(upload(ticket,pair),env,deny)).status,403);
  }
});
