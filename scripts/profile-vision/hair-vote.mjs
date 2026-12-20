// An unlisted poll is only a fixed illustration pair and two counters. No voter records.
const ttl=7*86400, ready=new WeakMap();
const schema=[
  `CREATE TABLE IF NOT EXISTS fsc_hair_polls (
    id TEXT PRIMARY KEY NOT NULL,
    pair INTEGER NOT NULL CHECK(pair BETWEEN 0 AND 2),
    a INTEGER NOT NULL DEFAULT 0,
    b INTEGER NOT NULL DEFAULT 0,
    expires INTEGER NOT NULL
  )`,
  "CREATE INDEX IF NOT EXISTS fsc_hair_expiry ON fsc_hair_polls(expires)"
];
async function prepare(db){
  if(!ready.has(db)){
    const init=(async()=>{for(const sql of schema)await db.prepare(sql).run()})();
    ready.set(db,init);
    init.catch(()=>ready.delete(db));
  }
  return ready.get(db);
}
const columns="pair,a,b,expires";
export async function hairVote(request,db,json,now=Math.floor(Date.now()/1000)){
  const h=request.headers,url=new URL(request.url);
  if(url.origin!=="https://facescorecard.com"||url.search||request.method!=="POST"||
     h.get("Origin")!==url.origin||h.get("X-Hair-Vote")!=="v1"||h.has("Content-Encoding"))return json(403);
  if(request.body&&!(await request.body.getReader().read()).done)return json(400);
  const mode=h.get("X-Action"),key=h.get("X-Poll"),pair=h.get("X-Pair");
  if(mode==="create"){
    if(!/^[012]$/.test(pair)||key!==null)return json(400);
  }else if(!["get","a","b"].includes(mode)||pair!==null||!key||!/^[0-9a-f]{32}$/.test(key))return json(400);
  if(!db?.prepare)return json(503);
  await prepare(db);
  const prune=()=>db.prepare("DELETE FROM fsc_hair_polls WHERE id IN (SELECT id FROM fsc_hair_polls WHERE expires<=? LIMIT 64)").bind(now).run();
  if(mode==="create"){
    await prune();
    const id=crypto.randomUUID().replaceAll("-","");
    // Bound new rows per rolling day. Keep check and insert in one serialized write.
    const row=await db.prepare(`INSERT INTO fsc_hair_polls(id,pair,expires)
      SELECT ?,?,? WHERE NOT EXISTS (SELECT 1 FROM fsc_hair_polls WHERE expires>? LIMIT 1 OFFSET 499)
      RETURNING id,${columns}`).bind(id,Number(pair),now+ttl,now+ttl-86400).first();
    return row?json(201,row):json(429);
  }
  if(mode==="get"){
    const row=await db.prepare(`SELECT ${columns} FROM fsc_hair_polls WHERE id=? AND expires>?`).bind(key,now).first();
    if(!row)await prune();
    return row?json(200,row):json(410);
  }
  const delta=mode==="a"?1:0;
  const row=await db.prepare(`UPDATE fsc_hair_polls SET a=a+?,b=b+?
    WHERE id=? AND expires>? AND a+b<500 RETURNING ${columns}`).bind(delta,1-delta,key,now).first();
  if(row)return json(200,row);
  const active=await db.prepare("SELECT 1 FROM fsc_hair_polls WHERE id=? AND expires>?").bind(key,now).first();
  if(!active)await prune();
  return json(active?429:410);
}
