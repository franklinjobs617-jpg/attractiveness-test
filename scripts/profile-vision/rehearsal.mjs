// Temporary pre-release bundle. The normal upload path always requires a real
// hostname-bound Turnstile ticket. The one-time meter test accepts NO image
// input and can only read the two immutable synthetic assets specified below.
import {ensure,claimOnce,reserve,consume} from "./quota.mjs";
import {worker,digest,json,analyzePair,siteverify} from "./cloud-worker.mjs";
import {withCheck} from "./widget-check.mjs";
import {parsePair} from "./pair.mjs";
const approved="9a3050746b1e29e841494db0412006470a9e3371502c63e616315d4bd721d100";
const fixtures=[
  ["portrait-0","b490f578734615ea5ea0f5747527bea77b65151e8e877fef9cafa911c96497df"],
  ["portrait-3","057d92d1ecd84a9cdf5834d3e7e6a3442c9f675ea67e797bb147e336ea00dde0"]
];
async function fixed(env){
  const sources=await Promise.all(fixtures.map(async ([name,expected])=>{
    const resp=await env.ASSETS.fetch(new Request("https://facescorecard.com/assets/profile-lab/"+name+".jpg"));
    const buffer=await resp.arrayBuffer();
    if(!resp.ok||await digest(buffer)!==expected)throw Error("fixture");
    const bytes=new Uint8Array(buffer.byteLength+4);
    new DataView(bytes.buffer).setUint32(0,buffer.byteLength);
    bytes.set(new Uint8Array(buffer),4);
    return bytes;
  }));
  return parsePair(new Uint8Array(await new Blob(sources).arrayBuffer()));
}
export async function locked(request,env,send){
  const code=request.headers.get("X-Review-Check");
  if(!code||code.length!==64||await digest(code)!==approved)
    return request.method==="GET"?json(200,{enabled:false}):json(403);
  const mode=request.headers.get("X-Review-Check-Mode");
  if(!mode)return null;
  if(request.method!=="POST"||(request.body&&!(await request.body.getReader().read()).done))return json(400);
  const db=env.FSC_QUOTA,t=Math.floor(Date.now()/1000);
  let step="storage";
  try{
    await ensure(db);
    if(mode==="receipt"){
      const row=await db.prepare("SELECT issued FROM fsc_checks WHERE label=?1").bind(await digest("widget/"+approved)).first();
      return json(200,{verified:!!row});
    }
    const upstream=async(url,options)=>{
      const name=step;
      step=name+"-network";
      const res=await send(url,options);
      step=res.ok?name:name+"-http-"+res.status;
      return res;
    };
    step="fixtures";
    const images=await fixed(env);
    step="challenge";
    if(mode==="prepare"){
      const trial=await siteverify(env.TURNSTILE_SECRET_KEY,"intentionally-invalid-check",upstream);
      const codes=trial["error-codes"]||[];
      return json(200,{database:true,fixtures:true,invalidRejected:trial.success===false,
        secretRejected:codes.includes("invalid-input-secret")||codes.includes("missing-input-secret")});
    }
    if(mode!=="samples")return json(400);
    step="reserve";
    const actor=await digest("fixture/"+approved),id=await digest("run/"+approved);
    if(!await claimOnce(db,approved,t))return json(409);
    if(!await reserve(db,actor,id,t)||!await consume(db,actor,id,t))return json(429);
    step="observations";
    return json(200,await analyzePair(images,env,id,request.signal,upstream));
  }catch{return json(503,{step});}
}
export default withCheck(worker(locked),approved);
