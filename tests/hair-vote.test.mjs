import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from "node:sqlite";
import {hairVote} from "../scripts/profile-vision/hair-vote.mjs";
import worker,{json} from "../scripts/profile-vision/cloud-worker.mjs";
const origin='https://facescorecard.com';
function storage(){
 const sql=new DatabaseSync(":memory:");
 const db={prepare(query){
   const s=sql.prepare(query);
   return {run:()=>s.run(),bind:(...args)=>({run:()=>s.run(...args),first:()=>s.get(...args)})};
 }};
 return {db,sql};
}
const call=(action,key,pair,more={},body)=>new Request(origin+"/api/hair-vote",{method:"POST",body,
 headers:{Origin:origin,"X-Hair-Vote":"v1","X-Action":action,...(key?{"X-Poll":key}:{}),...(pair!=null?{"X-Pair":pair}:{}),...more}});
test("Only valid same-origin actions reach a poll and create no quota data",async()=>{
 const {db,sql}=storage();
 const run=req=>worker.fetch(req,{FSC_QUOTA:db});
 for(const req of [call("create",null,2,{Origin:"https://elsewhere.example"}),call("create",null,1,{},"name"),call("get","unknown"),call("create",null,3),call("get",null),call("new",null,1),call("create",null,0,{"X-Hair-Vote":"bad"}),new Request(origin+"/api/hair-vote")]){
   assert.ok([400,403].includes((await run(req)).status));
 }
 assert.equal(sql.prepare("SELECT COUNT(*) n FROM sqlite_master").get().n,0);
 const res=await run(call("create",null,0));
 assert.equal(res.status,201);assert.match(res.headers.get("Cache-Control"),/no-store/);
 assert.deepEqual(sql.prepare("PRAGMA table_info(fsc_hair_polls)").all().map(x=>x.name),["id","pair","a","b","expires"]);
 assert.equal(sql.prepare("SELECT count(*) n FROM sqlite_master WHERE name='fsc_usage'").get().n,0);
 assert.equal((await worker.fetch(call("create",null,1),{})).status,503);
});
test("Isolated pairs, atomic totals, enforced closure and seven-day expiration",async()=>{
 const {db,sql}=storage(),run=(req,time=500)=>hairVote(req,db,json,time);
 const one=await (await run(call("create",null,2))).json(),two=await (await run(call("create",null,1))).json();
 assert.match(one.id,/^[a-f0-9]{32}$/);assert.notEqual(one.id,two.id);
 assert.equal(one.expires,500+7*86400);
 await Promise.all(Array.from({length:30},(_,i)=>run(call(i%3?"a":"b",one.id))));
 assert.deepEqual(await (await run(call("get",one.id))).json(),{pair:2,a:20,b:10,expires:one.expires});
 assert.equal((await (await run(call("get",two.id))).json()).a,0);
 sql.prepare("UPDATE fsc_hair_polls SET a=490 WHERE id=?").run(one.id);
 assert.equal((await run(call("b",one.id))).status,429);
 assert.equal((await run(call("get",one.id),one.expires-1)).status,200);
 assert.equal((await run(call("a",one.id),one.expires)).status,410);
 assert.equal((await run(call("get",two.id),two.expires)).status,410);
 assert.equal(sql.prepare("SELECT COUNT(*) n FROM fsc_hair_polls").get().n,0);
});
test("Bounded writes roll over after a day",async()=>{
 const {db}=storage();
 for(let i=0;i<500;i++)assert.equal((await hairVote(call("create",null,1),db,json,1)).status,201);
 assert.equal((await hairVote(call("create",null,0),db,json,86400)).status,429);
 assert.equal((await hairVote(call("create",null,0),db,json,86401)).status,201);
});
