// Temporary, no-upload check. This file is excluded from the public release.
import {configured,json,siteverify,validProof,digest} from "./cloud-worker.mjs";
import {ensure,claimOnce} from "./quota.mjs";
const host="https://facescorecard.com";
const check=host+"/api/photo-review?check=turnstile";
function panel(sitekey){
  // Only the allowlisted public key can be interpolated in this page.
  const nonce=crypto.randomUUID();
  return new Response(`<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Face Scorecard · 上线前验证</title>
<style nonce="${nonce}">body{max-width:29rem;margin:10vh auto;padding:20px;background:#f6f6ef;color:#213f36;font:1.04rem/1.7 system-ui}h1{font-size:1.6rem}button{background:#194837;color:white;padding:12px 18px;border:0;border-radius:10px;font:inherit}button:disabled{opacity:.5}#result{font-weight:650}#widget{margin-top:1rem}</style>
<main><b>Face Scorecard</b><h1>上线前验证</h1>
<p>这一步只验证 Cloudflare Turnstile。点击后将连接 Cloudflare，不需要照片，不调用 OpenAI。服务器只记录首次验证通过的时间。</p>
<button id="go">开始验证</button><div id="widget"></div><p id="result" role="status"></p></main>
<script nonce="${nonce}">
const out=document.getElementById('result');
const fail=()=>{out.textContent="验证未通过。请刷新页面重试，或换用常用浏览器。"};
document.getElementById('go').onclick=function(){
 this.disabled=true;out.textContent="正在加载验证…";
 const script=document.createElement('script');
 script.src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
 script.onerror=fail;
 script.onload=()=>{out.textContent="请完成验证。";
 window.turnstile.render('#widget',{sitekey:"${sitekey}",action:"photo_review",size:"compact",language:"zh-cn",retry:"never",
 'response-field':false,"error-callback":fail,"timeout-callback":fail,"unsupported-callback":fail,
 callback:async token=>{
  try{
   const r=await fetch(location.pathname+location.search,{method:"POST",credentials:"omit",mode:"same-origin",redirect:"error",referrerPolicy:"origin",headers:{"X-Review-Turnstile":token}});
   if(!r.ok||!(await r.json()).verified)throw Error();
   out.textContent="验证通过。可以关闭这个页面，回来告诉我已通过。";
  }catch{fail();}
 }});};
 document.head.appendChild(script);
};
</script></html>`,{headers:{
  "Content-Type":"text/html; charset=utf-8","Cache-Control":"private, no-store",
  "X-Content-Type-Options":"nosniff","X-Robots-Tag":"noindex, nofollow",
  "Referrer-Policy":"strict-origin-when-cross-origin",
  "Content-Security-Policy":`default-src 'none'; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}' https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com; connect-src 'self' https://challenges.cloudflare.com; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`
 }});
}
export function withCheck(base,release){
 return {async fetch(request,env){
  if(request.url!==check||!configured(env)||env.FSC_VISION_DISABLED==="1")return base.fetch(request,env);
  if(request.method==="GET")return panel(env.TURNSTILE_SITE_KEY);
  const h=request.headers,token=h.get("X-Review-Turnstile");
  if(request.method!=="POST"||h.get("Origin")!==host||!token||token.length>2048||h.has("X-Review-Ticket"))return json(403);
  try{
   if(request.body&&!(await request.body.getReader().read()).done)return json(400);
   if(!validProof(await siteverify(env.TURNSTILE_SECRET_KEY,token,fetch)))return json(403);
   await ensure(env.FSC_QUOTA);
   await claimOnce(env.FSC_QUOTA,await digest("widget/"+release),Math.floor(Date.now()/1000));
   return json(200,{verified:true});
  }catch{return json(503);}
 }};
}
