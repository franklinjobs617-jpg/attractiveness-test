import { hairVote } from "./hair-vote.mjs";
import { restricted } from "../analytics-regions.mjs";
import { ensure, reserve, consume, settle } from "./quota.mjs";
import { parsePair, maxLength } from "./pair.mjs";
import { observe } from "./review-worker.mjs";

const origin="https://facescorecard.com";
const endpoint="/api/photo-review";
const encoder=new TextEncoder();
const hex=bytes=>Array.from(bytes,n=>n.toString(16).padStart(2,"0")).join("");
export async function digest(data){
  return hex(new Uint8Array(await crypto.subtle.digest("SHA-256",typeof data==="string"?encoder.encode(data):data)));
}
const random=()=>hex(crypto.getRandomValues(new Uint8Array(32)));
const now=()=>Math.floor(Date.now()/1000);
export const json=(status,body={})=>Response.json(body,{status,headers:{
  "Cache-Control":"no-store, private","X-Robots-Tag":"noindex",
  "X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer",
  "Content-Security-Policy":"default-src 'none'; frame-ancestors 'none'"
}});
export function configured(env){
  // Never return a credential if the dashboard fields were accidentally swapped.
  const site=env.TURNSTILE_SITE_KEY,secret=env.TURNSTILE_SECRET_KEY,key=env.OPENAI_API_KEY;
  return typeof site==="string"&&/^0x[0-9A-Za-z_-]{18,28}$/.test(site)&&
    typeof secret==="string"&&secret.length>=32&&secret!==site&&!secret.startsWith("sk-")&&
    typeof key==="string"&&key.startsWith("sk-")&&key.length>=32&&!!env.FSC_QUOTA?.prepare;
}
async function actor(env,ip,timestamp){
  const key=await crypto.subtle.importKey("raw",encoder.encode(env.TURNSTILE_SECRET_KEY),
    {name:"HMAC",hash:"SHA-256"},false,["sign"]);
  return hex(new Uint8Array(await crypto.subtle.sign("HMAC",key,
    encoder.encode("fsc-photo/"+Math.floor(timestamp/86400)+"/"+ip))));
}
export const validProof=data=>data?.success===true&&data.hostname==="facescorecard.com"&&data.action==="photo_review";
export async function siteverify(secret,token,send){
  const body=new FormData();
  body.append("secret",secret);
  body.append("response",token);
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),8000);
  try{
    const response=await send("https://challenges.cloudflare.com/turnstile/v0/siteverify",{
      method:"POST",redirect:"manual",body,signal:controller.signal
    });
    if(!response.ok)throw Error("unavailable");
    return await response.json();
  }finally{clearTimeout(timer);}
}
export async function analyzePair(images,env,id,signal,send){
  const stop=new AbortController();
  const cancel=()=>stop.abort();
  const timer=setTimeout(cancel,45000);
  signal?.addEventListener("abort",cancel,{once:true});
  const reads=[[],[]],charges=[];
  try{
    let insufficient=false;
    for(const i of [0,1,1,0]){
      if(stop.signal.aborted||signal?.aborted)throw Error("stopped");
      const result=await observe(images[i],env.OPENAI_API_KEY,stop.signal,send,charges);
      if(charges.at(-1).nanodollars>5_000_000)throw Error("budget");
      if(result.portrait!=="one"){insufficient=true;break;}
      reads[i].push(result);
    }
    const sum=k=>charges.reduce((s,v)=>s+v[k],0);
    const cost=sum("nanodollars");
    if(!await settle(env.FSC_QUOTA,id,cost))throw Error("accounting");
    const usage={calls:charges.length,input:sum("input"),cached:sum("cached"),output:sum("output"),estimatedUSD:cost/1e9};
    if(insufficient)return {insufficient:true,usage};
    // Each image is read independently, with conflicting labels discarded.
    const cues=reads.map(([a,b])=>Object.fromEntries(Object.keys(a).map(k=>[k,a[k]===b[k]?a[k]:"unknown"])));
    return {cues,usage};
  }finally{
    clearTimeout(timer);
    signal?.removeEventListener("abort",cancel);
  }
}
async function empty(request){
  return !request.body||(await request.body.getReader().read()).done;
}
export async function handle(request,env,{send=fetch,gate=null}={}){
  const url=new URL(request.url);
  if(url.pathname==="/api/hair-vote")return hairVote(request,env.FSC_QUOTA,json);
  if(url.pathname==="/api/analytics-choice"){
    if(request.method!=="GET")return json(405);
    const country=request.cf?.country;
    return json(200,{ask:!country || ["XX","T1"].includes(country) || restricted.includes(country)});
  }
  if(url.pathname!==endpoint)return env.ASSETS.fetch(request);
  if(url.origin!==origin||url.search||env.FSC_VISION_DISABLED==="1")return json(404);
  const get=request.method==="GET",h=request.headers;
  if(!get&&(request.method!=="POST"||h.get("Origin")!==origin||h.get("X-Review-Consent")!=="portrait-v2"||
    h.has("Content-Encoding")))return json(403);
  if(!configured(env))return get?json(200,{enabled:false}):json(503);
  if(gate){
    const result=await gate(request,env,send);
    if(result)return result;
  }
  if(get)return json(200,{enabled:true,siteKey:env.TURNSTILE_SITE_KEY});
  const ip=h.get("CF-Connecting-IP"),proof=h.get("X-Review-Turnstile"),ticket=h.get("X-Review-Ticket");
  if(!ip||ip.length>64||!!proof===!!ticket)return json(403);
  const db=env.FSC_QUOTA;
  if(proof){
    if(proof.length>2048||!(await empty(request)))return json(400);
    const verified=await siteverify(env.TURNSTILE_SECRET_KEY,proof,send);
    if(!validProof(verified))
      return json(403);
    await ensure(db);
    const t=now(),token=random();
    if(!await reserve(db,await actor(env,ip,t),await digest(token),t))return json(429);
    return json(200,{ticket:token});
  }
  const length=Number(h.get("Content-Length"));
  if(!/^[0-9a-f]{64}$/.test(ticket)||!Number.isInteger(length)||length<200||length>maxLength||
    h.get("Content-Type")!=="application/octet-stream")return json(400);
  const t=now(),id=await digest(ticket);
  if(!await consume(db,await actor(env,ip,t),id,t))return json(403);
  let images;
  try{
    const bytes=new Uint8Array(await request.arrayBuffer());
    if(bytes.length!==length)return json(400);
    images=parsePair(bytes);
  }catch{return json(400);}
  const {usage,...result}=await analyzePair(images,env,id,request.signal,send);
  return json(200,result);
}
export const worker=gate=>({async fetch(request,env){
  try{return await handle(request,env,{gate});}
  catch{return json(503);}
}});
export default worker(null);
