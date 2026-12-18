import { pairs, observed } from "./pairs.js";
import { assess } from "./rules.js";

import {tr,swedish} from "../locale.js";
const t=(en,it)=>swedish?tr(en):document.documentElement.lang==="it"?it:en;
const names={
  combined:t("Smile & head angle","Sorriso e angolazione"),
  smile:t("Smile only","Solo sorriso"), pose:t("Head angle only","Solo angolazione"),
  smileTurned:t("Smile in a side view","Sorriso di tre quarti"),
  poseSmiling:t("Head angle with a smile","Angolazione con sorriso"),
  light:t("Side lighting","Luce laterale"), background:t("Background","Sfondo"),
  crop:t("Room around the face","Spazio intorno al viso"),
  identical:t("Identical photos","Foto identiche"), insufficient:t("No visible face","Nessun viso visibile"),
};
const cues={
  even:t("more even light","luce più uniforme"), shadow:t("shadow on one side","ombra su un lato"),
  teeth:t("open smile with teeth visible","sorriso con denti visibili"),closed:t("lips together","labbra chiuse"),
  plain:t("plain backdrop","sfondo uniforme"),pattern:t("pattern in the top corners","motivo negli angoli in alto"),
  turned:t("head turned to the side","viso di tre quarti"),front:t("facing the camera","viso frontale"),
};
const advice={
  smile:t("Check the smile at 32 px. A closed-mouth expression can still be the one you prefer.","Controlla il sorriso a 32 px. Puoi comunque preferire l’espressione a labbra chiuse."),
  pose:t("Try a 32 px circle and check both eyes. A side angle can work if you prefer that view.","Prova il cerchio da 32 px e controlla entrambi gli occhi. Puoi preferire il viso di tre quarti."),
  light:t("For a retake, face a window so both eyes catch the light.","Per il prossimo scatto, mettiti di fronte a una finestra per illuminare entrambi gli occhi."),
  crop:t("Leave room for the circle, then check whether the tighter crop is easier to see at 32 px.","Lascia spazio per il cerchio, poi verifica se il ritaglio più stretto si legge meglio a 32 px."),
  background:t("Try a circle. If the busy corners disappear, the background may no longer matter.","Prova il cerchio. Se gli angoli spariscono, lo sfondo potrebbe non fare più differenza."),
};
const el=(tag,text,classname)=>{
  const e=document.createElement(tag); if(text)e.textContent=text;
  if(classname)e.className=classname; return e;
};
function button(label,id,css="button secondary"){
  const b=el("button",label,css);b.type="button";b.id=id;return b;
}
export function setupLab({dialog,use,goal,canLoad,ready,load,swap}) {
  const live=dialog.dataset.vision==="private";
  const box=el("details",null,"vision-box");
  box.id="profile-lab";
  const summary=el("summary",t("Try AI with sample portraits","Prova l’IA con ritratti di esempio"));
  const note=el("p",live?t("Private test · OpenAI sees only fixed synthetic samples. Results may be reused.","Test privato · OpenAI riceve solo esempi sintetici prestabiliti. I risultati possono essere riutilizzati."):
    t("Recorded OpenAI observations · Synthetic samples only. This sample check runs on your device.","Osservazioni OpenAI già registrate · Solo esempi sintetici. Questa prova si svolge sul dispositivo."));
  const label=el("label",t("Compare a change","Confronta una variazione"));
  const menu=el("select");menu.id="vision-pair";
  for(const [id,name] of Object.entries(names)) menu.add(new Option(name,id));
  label.append(menu);
  const startButton=button(t("Load sample pair","Carica gli esempi"),"vision-load");
  const controls=el("div",null,"vision-tools"); controls.append(label,startButton);
  const status=el("p");status.setAttribute("role","status");
  box.append(summary,note,controls,status);
  dialog.querySelector("#profile-sample").after(box);
  const bar=el("section",null,"vision-bar");bar.hidden=true;
  const actions=el("div",null,"vision-buttons");
  const compare=button(live?t("Run AI sample check","Avvia il test IA"):t("See AI observations","Vedi le osservazioni IA"),"vision-run","button primary");
  const flip=button(t("Swap A and B","Scambia A e B"),"vision-swap");
  const output=el("div");output.id="vision-output";output.tabIndex=-1;output.setAttribute("role","status");
  const strip=el("div",null,"vision-strip");
  const thumbs=[0,1].map(i=>{
    const f=el("figure"),img=el("img");
    img.alt=""; f.append(img,el("figcaption",i?"B":"A"));strip.append(f);
    return img;
  });
  function originals(){
    const photos=pairs[active];
    thumbs.forEach((img,i)=>img.src="/assets/profile-lab/"+photos[reversed?1-i:i]+".jpg");
  }
  actions.append(compare,flip);
  const priority=goal.cloneNode(true);
  priority.id="vision-priority";
  const prompt=el("label",t("What matters most?","Cosa conta di più?"),"vision-priority");
  priority.onchange=()=>{
    goal.value=priority.value;
    goal.dispatchEvent(new Event("change",{bubbles:true}));
  };
  prompt.append(priority);
  bar.append(strip,prompt,actions,output);
  dialog.querySelector(".profile-pair").after(bar);
  let active, controller, data, reversed=false, version=0;
  function cancel(){
    ++version;controller?.abort();controller=null;compare.disabled=false;flip.disabled=false;
  }
  function reset(){
    cancel();active=null;jump.hidden=true;reversed=false;data=null;bar.hidden=true;
    thumbs.forEach(img=>img.removeAttribute("src"));
    startButton.disabled=false;output.replaceChildren();status.textContent="";
  }
  function clear(){
    reset();box.open=false;box.hidden=false;menu.value="combined";
  }
  function hide(){clear();box.hidden=true;}
  const availability=()=>{if(!canLoad())hide();else box.hidden=false;};
  function render(){
    priority.value=goal.value;
    if(!data || !active || !ready())return;
    const facts=reversed?[...data].reverse():data;
    const {decision,reason,differences}=assess(facts,use.value,goal.value);
    const head=decision==="insufficient"?t("No clear portrait to compare","Nessun ritratto da confrontare"):
      decision==="tie"?t("No clear pick for this goal","Nessuna preferenza netta per questo obiettivo"):
      swedish ? "För detta mål, prova "+decision : t("For this goal, try "+decision,"Per questo obiettivo, prova "+decision);
    output.replaceChildren(el("strong",head));
    if(decision==="insufficient"){
      output.append(el("p",t("Choose two clear portraits or retake at eye level. You can keep neither.","Scegli due ritratti nitidi o scatta all’altezza degli occhi. Puoi scartarli entrambi.")));
      return;
    }
    if(reason){
      const why={
        pose:t("This angle shows both sides of the face more directly.","Questa angolazione mostra entrambi i lati del viso più frontalmente."),
        smile:t("An open smile is easier to spot in a small picture.","Un sorriso a denti visibili si nota anche in piccolo."),
        crop:t("The looser frame leaves more room for a circular crop.","L’inquadratura più ampia lascia più spazio per un ritaglio circolare."),
        light:t("The two sides of the face are more evenly lit.","I due lati del viso sono illuminati in modo più uniforme."),
        background:t("The plain corners draw less attention away from the face.","Gli angoli uniformi distraggono meno dal viso."),
      };
      output.append(el("p",why[reason]));
    }
    if(differences.length){
      for(const [i,fact] of facts.entries()){
        const desc=differences.map(k=>k==="crop"?
          swedish ? "ansiktsbredd "+Math.round(100*fact.span)+" % av bildbredden (lokalt)" : t("face span "+Math.round(100*fact.span)+"% of frame width (local)","larghezza del viso pari al "+Math.round(100*fact.span)+"% della foto (in locale)"):cues[fact[k]]);
        output.append(el("p",(i?"B":"A")+" · "+desc.join(" · ")));
      }
    } else output.append(el("p",t("No reliable difference in the visible cues. Keep either or retake.","Nessuna differenza affidabile nei dettagli visibili. Scegli una foto o scatta di nuovo.")));
    const tip=advice[reason] ?? (differences.length?t("Which photo feels more like you? Try another priority or trust your own pick.","Quale foto ti rappresenta meglio? Prova un’altra priorità o segui il tuo gusto."):"");
    if(tip)output.append(el("p",tip));
    output.append(el("small",t("Original samples · Local rules apply your preference. Your choice below is yours to confirm.","Esempi originali · La preferenza si applica in locale. Conferma tu la scelta qui sotto.")));
  }
  async function start(event){
    if(!canLoad()||!dialog.open)return;
    reset();box.open=true;startButton.disabled=true;
    const token=version, id=menu.value;
    status.textContent=t("Opening the pair…","Apertura degli esempi…");
    await load(pairs[id]);
    if(token!==version||!dialog.open||!canLoad())return;
    startButton.disabled=false;
    if(!ready()){
      status.textContent=t("Sample unavailable. Use the local comparison below.","Esempio non disponibile. Usa il confronto locale qui sotto.");
      return;
    }
    priority.value=goal.value;active=id;jump.hidden=false;originals();bar.hidden=false;
    status.textContent=t("Pick a priority above. Look at both photos before opening the observations.","Scegli una priorità in alto. Guarda le foto prima di aprire le osservazioni.");
    if (event) bar.scrollIntoView({block:"start"});
    else dialog.scrollTop=0;
  }
  async function ask(){
    if(!active||!ready()||!canLoad())return;
    if(data){render();output.focus();return;}
    cancel();
    const token=version, ids=pairs[active];
    const stop=controller=new AbortController();
    const timer=live ? setTimeout(()=>stop.abort(),65000) : null;
    flip.disabled=compare.disabled=true;
    output.textContent=t("Checking the sample portraits…","Analisi dei ritratti di esempio…");
    try {
      let next=ids.map(key=>observed[key]);
      if(live){
        const response=await fetch("/__vision/check",{
          signal:stop.signal,credentials:"omit",referrerPolicy:"no-referrer",redirect:"error",
          method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({pair:active})
        });
        if(!response.ok)throw Error();
        next=await response.json();
      }
      if(token!==version||!dialog.open||!ready()||!canLoad())return;
      if(!Array.isArray(next)||next.length!==2||next.some(x=>!x||!["yes","no","unknown"].includes(x.portrait)))throw Error();
      data=next;render();output.focus({preventScroll:true});
      dialog.scrollTop+=bar.getBoundingClientRect().top-dialog.getBoundingClientRect().top-12;
    } catch{
      if(token===version){
        data=null;output.textContent=t("AI unavailable. Compare your own checks below or keep neither.","IA non disponibile. Confronta le tue osservazioni qui sotto o scarta entrambe le foto.");
      }
    } finally {
      clearTimeout(timer);
      if(token===version){controller=null;compare.disabled=false;flip.disabled=false;}
    }
  }
  const jump=button(t("Go to sample comparison ↓","Vai al confronto degli esempi ↓"),"vision-jump","text-button");
  jump.onclick=()=>{compare.focus({preventScroll:true});bar.scrollIntoView({block:"start"});};
  box.append(jump);
  jump.hidden=true;
  startButton.onclick=start;
  menu.onchange=start;
  compare.onclick=ask;
  flip.onclick=()=>{
    if(!active||!ready()||!canLoad())return;
    swap();reversed=!reversed;originals();render();
  };
  for(const field of [use,goal])field.addEventListener("change",render);
  return {clear,reset,hide,availability,start,collapse(){reset();box.open=false;}};
}
