// Only an explicit save persists option indexes. Never read photo/report objects or free text.
export function offerPlans(config){
  const lang=document.documentElement.lang.slice(0,2);
  const [cta,back,retry]={
    en:["Save or compare two cuts","Reopen saved cuts","Retry"],
    it:["Salva o confronta due tagli","Riapri i tagli salvati","Riprova"],
    sv:["Spara eller jämför två frisyrer","Öppna sparade frisyrer","Försök igen"]
  }[lang];
  const key="fsc-cut-v1:"+location.pathname;
  const track=name=>{
    if(window.fscAnalyticsAllowed!==true||document.querySelector('meta[name="robots"][content*="noindex"]'))return;
    try{window.gtag?.("event","cut_plan_"+name,{send_to:"G-98LJG0BNMW",language:lang,tool_id:config.tool})}catch{}
  };
  let panel;
  function entry(anchor,label,returning){
    const b=document.createElement("button");
    b.type="button";b.className="button secondary";b.textContent=label;
    b.style.cssText="margin-block:12px;min-height:46px;height:auto;max-width:100%;white-space:normal;cursor:pointer";
    b.dataset.plans=returning?"back":"open";
    anchor.after(b);
    b.onclick=async()=>{
      b.disabled=true;
      try{
        const {show}=await import("./saved-cuts.js");
        panel?.remove();
        panel=show({...config,lang,key,track,anchor:b,onChange:sync});
        track(returning?"reopen":"open");
      }catch{b.textContent=retry+" · "+label}
      finally{b.disabled=false}
    };
    return b;
  }
  const open=entry(config.anchor,cta,false);
  const resume=config.resume && entry(config.resume,back,true);
  function sync(){
    let saved=false;
    try{saved=!!localStorage.getItem(key)}catch{}
    if(resume){resume.hidden=!saved;resume.style.display=saved?"":"none"}
    else open.textContent=saved?back+" · A/B":cta;
  }
  sync();
  window.addEventListener("storage",e=>{if(e.key===key||!e.key){panel?.remove();sync()}});
  window.addEventListener("pageshow",e=>{if(e.persisted){panel?.remove();sync()}});
}
