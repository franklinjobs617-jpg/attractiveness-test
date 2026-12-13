import {test} from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {createHash} from "node:crypto";
import {ensure,reserve,consume,settle,claimOnce} from "../scripts/profile-vision/quota.mjs";

const hash=x=>createHash("sha256").update(String(x)).digest("hex");
const day=86400, start=Date.UTC(2026,11,1)/1000;
const user=hash("actor"), ticket=hash("ticket");
async function fixture(t){
  const sql=new DatabaseSync(":memory:");
  t.after(()=>sql.close());
  const db={
    prepare(statement){
      return {
        run:async()=>sql.prepare(statement).run(),
        bind(...values){
          const args=[];
          const q=statement.replace(/\?(\d+)/g,(_,n)=>{args.push(values[n-1]);return "?";});
          return {first:async()=>sql.prepare(q).get(...args),run:async()=>sql.prepare(q).run(...args)};
        },
      };
    },
  };
  await Promise.all([ensure(db),ensure(db),ensure({...db})]);
  return {db,sql};
}

test("three per UTC day includes current holds, releases unused holds, never reuses a ticket",async t=>{
  const {db}=await fixture(t);
  const batch=await Promise.all(Array.from({length:8},(_,i)=>reserve(db,user,hash(i),start)));
  assert.equal(batch.filter(Boolean).length,3);
  assert.equal(await reserve(db,user,ticket,start+89),false);
  assert.equal(await consume(db,hash("other"),hash(0),start),false);
  assert.equal(await consume(db,user,hash(0),start-1),false);
  const races=await Promise.all([1,2].map(()=>consume(db,user,hash(0),start+89)));
  assert.equal(races.filter(Boolean).length,1);
  assert.equal(await consume(db,user,hash(1),start+90),false);
  assert.equal(await reserve(db,user,ticket,start+90),true);
  assert.equal(await reserve(db,user,ticket,start+90),false);
  assert.equal(await reserve(db,user,hash(10),start+90),true);
  assert.equal(await reserve(db,user,hash(11),start+90),false);
  assert.equal(await reserve(db,user,hash(12),start+day-1),true);
  assert.equal(await consume(db,user,hash(12),start+day),false);
  assert.equal(await reserve(db,user,hash(13),start+day),true);
});

test("global limit reserves $0.02 per job, including abandoned upstream calls",async t=>{
  const {db,sql}=await fixture(t);
  for(let i=0;i<50;i++){
    assert.equal(await reserve(db,hash(i),hash(i),start),true);
    assert.equal(await settle(db,hash(i),100),false);
    assert.equal(await consume(db,hash(i),hash(i),start),true);
  }
  for(const v of [NaN,Infinity,-1,0,1.1,20_000_001])
    assert.equal(await settle(db,hash(1),v),false);
  assert.equal(await reserve(db,user,ticket,start+200),false);
  assert.equal(await settle(db,hash(0),10_000_000),true);
  assert.equal(await settle(db,hash(0),1),false);
  assert.equal(await reserve(db,user,ticket,start+200),false);
  assert.equal(await settle(db,hash(1),10_000_000),true);
  assert.equal(await reserve(db,user,ticket,start+200),true);
  assert.equal(sql.prepare("SELECT SUM(nano) n FROM fsc_usage").get().n,1e9);
  assert.equal(await reserve(db,user,hash("late"),start+day),true);
});

test("30 full UTC days close day 31 and reopen next month, cleanup preserves QA marker",async t=>{
  const {db,sql}=await fixture(t);
  assert.equal(await claimOnce(db,ticket,start),true);
  for(let n=0;n<30;n++)for(let i=0;i<50;i++){
    const id=hash(n*50+i);
    assert.equal(await reserve(db,id,id,start+n*day),true);
    assert.equal(await consume(db,id,id,start+n*day),true);
  }
  assert.equal(await reserve(db,user,ticket,start+30*day),false);
  assert.equal(await reserve(db,user,ticket,start+31*day),true);
  assert.equal(await reserve(db,user,hash("new"),start+70*day),true);
  assert.equal(sql.prepare("SELECT COUNT(*) n FROM fsc_usage").get().n,1);
  assert.equal(await claimOnce(db,ticket,start+70*day),false);
  assert.equal(await claimOnce(db,"raw label",start),false);
  assert.equal(await reserve(db,"raw user",ticket,start),false);
  assert.equal(await reserve(db,user,"raw ticket",start),false);
});
