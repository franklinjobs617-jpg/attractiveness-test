// Fixed campaign groups, never individual invite codes. Storage is tab-local and consent gated.
const key="fsc-invite-v1";
const ttl=30*60*1000;
export function invitationGroup(query,hash=""){
  if(!query.toString() && ["#try-light","#try-angle"].includes(hash))return hash.slice(5);
  if(query.get("utm_source")!=="share" || query.get("utm_medium")!=="referral")return "";
  const name=query.get("utm_campaign"),variant=query.get("utm_content");
  if(name==="portrait_play")return variant===null?"play":["guess","style"].includes(variant)?variant:"";
  return name==="portrait_challenge" && ["light","angle"].includes(variant)?variant:"";
}
let flow;
function save(){
  try{sessionStorage.setItem(key,JSON.stringify(flow))}catch{}
}
function clear(){
  flow=undefined;
  try{sessionStorage.removeItem(key)}catch{}
}
function allowed(){
  return window.fscAnalyticsAllowed===true && typeof window.gtag==="function";
}
function send(event,group){
  const language=document.documentElement.lang.slice(0,2);
  window.gtag("event",event,{send_to:"G-98LJG0BNMW",content_group:group,language});
}
const isGame=g=>["style","guess","play"].includes(g);
export function setupFlow(){
  const query=new URLSearchParams(location.search);
  const group=invitationGroup(query,location.hash);
  window.addEventListener("fsc-measure-off",clear);
  function begin(){
    if(!allowed()||flow)return;
    let old;
    try{old=JSON.parse(sessionStorage.getItem(key))}catch{}
    const active=old && old.until>Date.now() && ["style","guess","play","light","angle"].includes(old.group);
    if(active && (group===old.group || (!group && !query.has("utm_source") && !query.has("utm_campaign") && !query.has("gclid")))){
      flow=old;
      return;
    }
    clear();
    if(!group)return;
    flow={group,until:Date.now()+ttl};
    send(isGame(group)?"portrait_game_landing":"challenge_landing",group);
    save();
  }
  if(allowed())begin();
  else window.addEventListener("fsc-measure-ready",begin,{once:true});
}
const stages={
  play:["portrait_return_start"],finish:["portrait_return_complete"],
  start:["portrait_test_start","challenge_test_start"],
  complete:["portrait_test_complete","challenge_complete"],
  reshare:["portrait_reinvite","challenge_reinvite"]
};
export function stage(step){
  if(!allowed()||!flow||flow[step])return;
  if(flow.until<=Date.now()){clear();return}
  if((step==="complete"&&!flow.start)||(step==="finish"&&!flow.play))return;
  const event=stages[step]?.[isGame(flow.group)?0:1];
  if(!event)return;
  send(event,flow.group);
  flow[step]=true;
  save();
}
