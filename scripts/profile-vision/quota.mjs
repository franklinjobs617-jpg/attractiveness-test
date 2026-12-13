// D1 writes serialize. Keep all limits inside the same write that creates a ticket.
// Time and both digests come from the Worker, never directly from the client.
const DAY=86400, TTL=90, HOLD=20_000_000, USD=1_000_000_000;
const validHash=x=>typeof x==="string" && /^[a-f0-9]{64}$/.test(x);
const validTime=x=>Number.isSafeInteger(x) && x>=0 && x<=8_640_000_000_000;
const schema=[
  `CREATE TABLE IF NOT EXISTS fsc_usage (
    ticket TEXT PRIMARY KEY NOT NULL,
    actor TEXT NOT NULL,
    issued INTEGER NOT NULL,
    used INTEGER NOT NULL DEFAULT 0,
    settled INTEGER NOT NULL DEFAULT 0,
    nano INTEGER NOT NULL CHECK(nano>0 AND nano<=20000000)
  )`,
  "CREATE INDEX IF NOT EXISTS fsc_by_time ON fsc_usage(issued)",
  "CREATE INDEX IF NOT EXISTS fsc_by_actor ON fsc_usage(actor,issued)",
  "CREATE TABLE IF NOT EXISTS fsc_checks (label TEXT PRIMARY KEY NOT NULL, issued INTEGER NOT NULL)",
];
const ready=new WeakMap();
export async function ensure(db){
  if(!ready.has(db)){
    const init=(async()=>{
      for(const sql of schema) await db.prepare(sql).run();
      return true;
    })();
    ready.set(db,init);
    init.catch(()=>ready.delete(db));
  }
  return ready.get(db);
}

// Only fixed deployment QA labels are allowed here. These contain no user data
// and are kept independently of the 35-day usage retention policy.
export async function claimOnce(db,key,now){
  if(!validHash(key)||!validTime(now))return false;
  return !!await db.prepare(`INSERT INTO fsc_checks(label,issued) VALUES (?1,?2)
    ON CONFLICT(label) DO NOTHING RETURNING 1 AS ok`).bind(key,now).first();
}

export async function reserve(db,userHash,ticketHash,now){
  if(!validHash(userHash)||!validHash(ticketHash)||!validTime(now))return false;
  const day=now-now%DAY;
  const month=day-(new Date(now*1000).getUTCDate()-1)*DAY;
  await db.prepare("DELETE FROM fsc_usage WHERE issued<=?1").bind(now-35*DAY).run();
  // Each UTC day is capped at $1. The $30 limit can bind only on day 31.
  // CASE avoids scanning the entire month on all other days. Once consumed,
  // a ticket retains its full hold on timeout or missing usage data.
  return !!await db.prepare(`INSERT INTO fsc_usage(ticket,actor,issued,nano)
    SELECT ?1,?2,?3,?4
    WHERE (SELECT COUNT(*) FROM fsc_usage
           WHERE actor=?2 AND issued>=?5 AND (used=1 OR issued>?6))<3
      AND (SELECT COALESCE(SUM(nano),0) FROM fsc_usage
           WHERE issued>=?5 AND (used=1 OR issued>?6)) + ?4 <= ?7
      AND CASE WHEN ?5-?8 >= 2592000 THEN
          (SELECT COALESCE(SUM(nano),0) FROM fsc_usage
           WHERE issued>=?8 AND (used=1 OR (issued>=?5 AND issued>?6))) + ?4 <= ?9
          ELSE 1 END
    ON CONFLICT(ticket) DO NOTHING RETURNING 1 AS ok`)
    .bind(ticketHash,userHash,now,HOLD,day,now-TTL,USD,month,30*USD).first();
}

export async function consume(db,userHash,ticketHash,now){
  if(!validHash(userHash)||!validHash(ticketHash)||!validTime(now))return false;
  return !!await db.prepare(`UPDATE fsc_usage SET used=1
    WHERE ticket=?1 AND actor=?2 AND used=0 AND issued<=?3 AND issued>?4 AND issued>=?5
    RETURNING 1 AS ok`).bind(ticketHash,userHash,now,now-TTL,now-now%DAY).first();
}

export async function settle(db,ticketHash,nanodollars){
  if(!validHash(ticketHash)||!Number.isSafeInteger(nanodollars)||
    nanodollars<=0||nanodollars>HOLD)return false;
  return !!await db.prepare(`UPDATE fsc_usage SET settled=1,nano=?2
    WHERE ticket=?1 AND used=1 AND settled=0 RETURNING 1 AS ok`)
    .bind(ticketHash,nanodollars).first();
}
