const get=id=>document.getElementById("frame-"+id);
const form=get("form"),results=get("results"),save=get("save");
const [shape,type,effect]=form.querySelectorAll("select");
const rows=[...results.querySelectorAll("section")];
function track(action){
  if(window.fscAnalyticsAllowed!==true||document.querySelector('meta[name="robots"][content*="noindex"]'))return;
  window.gtag?.("event","frame_"+action,{send_to:"G-98LJG0BNMW",content_group:document.documentElement.lang+"_frames",tool_id:"frame_finder"});
}
const fit=get("fit"),png=get("image");
function pick(card){
  for(const item of card.parentElement.children)
    item.querySelector("button").setAttribute("aria-pressed",String(item===card));
  const name=card.querySelector("h4").textContent;
  const reason=card.querySelector(".fr-why").textContent;
  get("reason").textContent=reason;
  get("note").textContent=shape.value+" · "+type.value+" · "+name+" — "+reason;
  const choice=fit.selectedOptions[0];
  get("fix").textContent=choice.dataset.tip;
  const text=[get("note"),get("check"),get("sun")].filter(x=>!x.hidden).map(x=>x.textContent).concat(choice.text+" — "+choice.dataset.tip).join("\n");
  if(save.href)URL.revokeObjectURL(save.href);
  save.href=URL.createObjectURL(new Blob([text],{type:"text/plain;charset=utf-8"}));
  save.hidden=png.hidden=false;
  get("status").textContent="";
  png.onclick=async()=>{
    try{
      const {saveVisual}=await import("./visual-note.js?v=392");
      await saveVisual({image:card.querySelector("img"),columns:2,index:Number(card.dataset.order),
        heading:type.value+" · "+name,caption:document.documentElement.lang==="sv" ? "AI-bild av bågens form. Kontrollera färg och passform i butik." : "Esempio IA della forma. Verifica tinta e vestibilità in negozio.",body:text,name:"face-scorecard"});
      track("save");
    }catch{get("status").textContent=png.dataset.error}
  };
}
function render(){
  const row=rows[shape.selectedIndex];
  rows.forEach(x=>x.hidden=x!==row);
  const cards=[...row.querySelectorAll("article")];
  const first=effect.selectedIndex;
  cards.forEach((card,i)=>{
    card.querySelector("small").textContent=captions[i===first?0:1];
  });
  results.style.setProperty("--lens",type.selectedIndex?"#24335ab8":"transparent");
  get("sun").hidden=get("shade").hidden=!type.selectedIndex;
  title.textContent=shape.value+" · "+type.value;
  pick(cards[first]);
}
const captions=[...rows[0].querySelectorAll("small")].map(el=>el.textContent);
rows.forEach(row=>row.querySelectorAll("article").forEach((card,i)=>{
  card.dataset.order=i;
  const button=card.querySelector("button");
  button.disabled=false;
  button.onclick=()=>{pick(card);track("select")};
}));
const title=results.querySelector("h2");
title.tabIndex=-1;
const focusResults=()=>{title.focus({preventScroll:true});title.scrollIntoView({block:"start"})};
document.querySelectorAll("[data-shape]").forEach(a=>{
  a.addEventListener("click",event=>{
    event.preventDefault();shape.selectedIndex=Number(a.dataset.shape);render();focusResults();track("compare");
  });
});
fit.onchange=()=>{pick(rows[shape.selectedIndex].querySelector('[aria-pressed="true"]').closest("article"));track("change")};
form.onchange=()=>{render();track("change")};
form.onsubmit=e=>{e.preventDefault();focusResults();track("compare")};
save.onclick=()=>track("save");
const zoom=get("zoom");
zoom.disabled=false;
zoom.onclick=()=>{
  zoom.setAttribute("aria-pressed",String(results.classList.toggle("fr-zoomed")));
  track("compare");
};
render();
results.classList.add("fr-ready");
fit.disabled=form.inert=false;
