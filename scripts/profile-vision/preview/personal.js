import { analyze } from "../analysis.js";

const t=(en,it)=>document.documentElement.lang==="it"?it:en;
const make=(tag,text="",cls="")=>{
  const node=document.createElement(tag);
  node.textContent=text;
  if(cls)node.className=cls;
  return node;
};
const button=(id,label,main=false)=>{
  const node=make("button",label,"button "+(main?"primary":"secondary"));
  node.type="button";
  node.id="photo-"+id;
  return node;
};
export function setupPersonal({dialog,use,goal,current,invite,cloud,mark=()=>{}}){
  const section=make("section","","pc-review");
  section.id="photo-review";
  const head=make("h3",t("How would you like to compare?","Come vuoi confrontare le foto?"));
  const context=make("p",cloud ? t(
    "Check light and focus here, or review both copies before asking OpenAI about pose, expression and background.",
    "Controlla luce e nitidezza qui, oppure esamina le due copie prima di chiedere a OpenAI di valutare posa, espressione e sfondo.") : !invite ? t(
    "Check the light, focus and angle in each picture. Both photos stay in this browser.",
    "Controlla luce, nitidezza e angolazione in ogni scatto. Le due foto restano nel browser.") : t("Start on this device. Only an invited adult can send a pair to OpenAI after a separate confirmation.","Inizia sul dispositivo. Solo un adulto con invito può inviare due foto a OpenAI dopo una conferma separata."));
  const actions=make("div","","pc-buttons");
  const check=button("local",t("Check light & detail locally","Controlla luce e nitidezza in locale"),true);
  const fallback=make("p");fallback.setAttribute("role","status");
  actions.append(check);
  section.append(head,context,actions,fallback);
  const scroll=node=>node.scrollIntoView({block:"nearest"});
  const trial=(cloud || invite)?.({dialog,use,goal,current,make,button,section,actions,check,scroll,fallback,mark,
    onFallback:()=>{if(!fallback.textContent)runLocal(true);}});
  dialog.querySelector(".profile-pair").after(section);
  const entry=make("aside","","pc-entry");
  const blog=make("a",t("See what changed in testing ↗","Scopri cosa è cambiato dopo le prove (EN) ↗"),"text-link");
  blog.href="/blog/choosing-a-profile-photo/";blog.target="_blank";blog.rel="noopener noreferrer";
  const quick=make("div","","pc-quick");
  const files=Array.from(dialog.querySelectorAll('.profile-slot input[type=file]'));
  const pickers=files.map((file,i)=>{
    const pick=button(i?"b":"a","");
    pick.onclick=()=>file.click();
    quick.append(pick);
    return pick;
  });
  entry.append(make("strong",cloud ? t("Start with two profile photos","Inizia con due foto profilo") : t("Compare on this device","Confronta sul dispositivo")),
    make("p",cloud ? t(
      "Choose A and B to compare on this device. An optional AI check is available to adults. Nothing is sent to OpenAI until you confirm.",
      "Scegli A e B per il confronto sul dispositivo. Gli adulti possono chiedere anche un confronto con l’IA. Nessuna foto viene inviata a OpenAI prima della tua conferma.") : !invite ? t(
      "Choose two photos for a local check. The AI examples below use synthetic portraits only.",
      "Scegli due foto per il confronto in locale. Gli esempi di IA usano solo ritratti sintetici.") : t("Choose two photos. AI sharing requires an invitation and a separate confirmation.","Scegli due foto. Per inviarle all’IA servono un invito e una conferma separata.")),quick);
  const home=make("div","","pc-home");
  const start=button("start",t("Compare two profile photos","Confronta due foto profilo"));
  start.onclick=()=>document.querySelector("article [data-open-profile]:not(#report *)")?.click();
  const watch=make("a",t("▶︎ How it works · 1 min","▶︎ Come funziona · 1 min"),"text-link tour-watch");
  watch.href="#photo-walkthrough";
  home.append(start,watch,blog);
  document.querySelector(".tool-terms")?.after(home);
  dialog.querySelector("#profile-title").nextElementSibling.after(entry);
  const shortcut=button("jump",t("Review my two photos ↓","Controlla le mie due foto ↓"),true);
  entry.append(shortcut);
  shortcut.onclick=()=>{section.scrollIntoView({block:"start"});check.focus({preventScroll:true});};
  let pair=[],revision=0;
  function discard(){
    ++revision;
    trial?.discard();
    check.disabled=false;
  }
  function sync(){
    const next=current();
    for(const [i,pick] of pickers.entries()){
      const slot=files[i].closest(".profile-slot");
      const loaded=slot.querySelector(".profile-picture canvas");
      const letter=i?" B":" A";
      pick.textContent=(loaded?t("Replace","Cambia"):t("Choose","Scegli"))+letter;
      if(loaded){
        const mini=make("canvas");
        mini.width=mini.height=48;
        const side=Math.min(loaded.width,loaded.height);
        mini.getContext("2d").drawImage(loaded,(loaded.width-side)/2,(loaded.height-side)/2,side,side,0,0,48,48);
        pick.prepend(mini);
      }
      pick.title=slot.querySelector(".profile-file-status").textContent;
    }
    if(next.length!==pair.length||next.some((c,i)=>pair[i]!==c)){
      discard();fallback.textContent="";pair=next;
    }
    shortcut.hidden=section.hidden=pair.length!==2;
  }
  function close(){
    for(const pick of pickers)pick.replaceChildren();
    discard();pair=[];fallback.textContent="";shortcut.hidden=section.hidden=true;
  }
  check.onclick=()=>runLocal(false);
  async function runLocal(automatic){
    if(pair.length!==2||check.disabled)return;
    check.disabled=true;trial?.busy(true);
    const token=revision;
    fallback.textContent=t("Checking on this device…","Controllo sul dispositivo…");
    const rows=[];
    let analyzed=0;
    for(const [i,c] of pair.entries()){
      try{
        const x=(await analyze(c)).checks;
        rows.push((i?"B":"A")+" · "+[
          x.shadow?t("side shadow","ombra laterale"):t("no strong side shadow","nessuna ombra laterale marcata"),
          x.detail?t("eye detail visible","dettagli degli occhi visibili"):t("retake in focus","rimetti a fuoco"),
          x.tight?t("tight edges","margini stretti"):"",
          x.turned||x.tilted?t("angled view","viso inclinato o ruotato"):""].filter(Boolean).join(" · "));
        if(x.shadow)rows.push(t("Turn toward a window until both eyes are lit.","Girati verso una finestra per illuminare entrambi gli occhi."));
        else if(!x.detail)rows.push(t("Hold the phone still and tap an eye to focus.","Tieni fermo il telefono e tocca un occhio per mettere a fuoco."));
        else if(x.tight)rows.push(t("Step back to leave room for the circle.","Fai un passo indietro per lasciare spazio al ritaglio circolare."));
        if(x.turned||x.tilted)rows.push((i?"B":"A")+" · "+t(
          "For a straight-on retake, hold the phone at eye level and turn your face toward the lens. Keep your head level.",
          "Per uno scatto frontale, tieni il telefono all’altezza degli occhi e ruota il viso verso l’obiettivo. Tieni la testa dritta."));
        analyzed++;
      }catch{
        rows.push((i?"B":"A")+" · "+t("No reliable reading. Try one clear, front-facing portrait.","Lettura incerta. Prova un ritratto frontale nitido."));
      }
      if(token!==revision)return;
    }
    if(cloud)rows.push(t("Local check complete. This check sent no photos to OpenAI.","Controllo locale completato. Questo controllo non ha inviato foto a OpenAI."));
    fallback.textContent=rows.join("\n");check.disabled=false;trial?.busy(false);scroll(fallback);
    if(!automatic && analyzed===2 && dialog.open)mark("photo_local_complete");
  }
  window.addEventListener("pagehide",close);
  window.addEventListener("pageshow",sync);
  sync();
  return {sync,close};
}
