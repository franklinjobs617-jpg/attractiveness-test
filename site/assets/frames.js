const get=id=>document.getElementById("frame-"+id);
const form=get("form"),results=get("results"),save=get("save");
const [shape,type,effect]=form.querySelectorAll("select");
const rows=[...results.querySelectorAll("section")];
function track(action){
  if(window.fscAnalyticsAllowed!==true||document.querySelector('meta[name="robots"][content*="noindex"]'))return;
  window.gtag?.("event","frame_"+action,{send_to:"G-98LJG0BNMW",content_group:document.documentElement.lang+"_frames",tool_id:"frame_finder"});
}
function pick(card){
  for(const item of card.parentElement.children)
    item.querySelector("button").setAttribute("aria-pressed",String(item===card));
  get("note").textContent=type.value+" · "+card.querySelector("h4").textContent+" — "+card.querySelector("p").textContent;
  const text=[get("note"),get("check"),get("sun")].filter(x=>!x.hidden).map(x=>x.textContent).join("\n");
  if(save.href)URL.revokeObjectURL(save.href);
  save.href=URL.createObjectURL(new Blob([text],{type:"text/plain;charset=utf-8"}));
  save.hidden=false;
}
function render(){
  const row=rows[shape.selectedIndex];
  rows.forEach(x=>x.hidden=x!==row);
  const pair=row.querySelector(".frames-pair");
  const cards=[...pair.children].sort((a,b)=>Number(a.dataset.order)-Number(b.dataset.order));
  if(effect.selectedIndex)cards.reverse();
  cards.forEach((card,i)=>{
    card.querySelector("small").textContent=captions[i];
    pair.append(card);
  });
  results.style.setProperty("--lens",type.selectedIndex?"#24335ab8":"transparent");
  get("sun").hidden=!type.selectedIndex;
  pick(cards[0]);
}
const captions=[...rows[0].querySelectorAll("small")].map(el=>el.textContent);
rows.forEach(row=>row.querySelectorAll("article").forEach((card,i)=>{
  card.dataset.order=i;
  const button=card.querySelector("button");
  button.hidden=false;
  button.onclick=()=>{pick(card);track("select")};
}));
const title=results.querySelector("h2");
title.textContent=form.querySelector("button").textContent;
title.tabIndex=-1;
form.onchange=()=>{render();track("change")};
form.onsubmit=e=>{e.preventDefault();title.focus();title.scrollIntoView({block:"center"});track("compare")};
save.onclick=()=>track("save");
render();
form.inert=false;
