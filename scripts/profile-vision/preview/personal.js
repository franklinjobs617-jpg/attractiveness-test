import { analyze } from "../analysis.js";
import { effectiveGoal } from "../photo-checks.js";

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
const path="/api/photo-review";
const labels={
  even:t("even light","luce uniforme"),uneven:t("uneven light","luce disomogenea"),
  simple:t("quiet background","sfondo semplice"),distracting:t("busy background","sfondo affollato"),
  front:t("facing the camera","viso frontale"),turned:t("head turned","viso ruotato"),
  smile:t("visible smile","sorriso visibile"),neutral:t("neutral expression","espressione neutra"),
  clear:t("eyes and chin in frame","occhi e mento nell’inquadratura"),clipped:t("tight framing","taglio stretto"),
};
const priorities={
  smile:["expression","light","framing"], everyday:["light","backdrop"],
  recognizable:["light","direction","framing","backdrop"],framing:["framing","backdrop","light","direction"],
};
const wanted={expression:"smile",light:"even",direction:"front",framing:"clear",backdrop:"simple"};
const tips={
  expression:t("Check how the smile looks at 32 px. Choose the other expression if it feels more like you.","Controlla il sorriso a 32 px. Scegli l’altra espressione se ti rappresenta di più."),
  light:t("For a retake, turn toward a window and check the light on both eyes.","Per rifare lo scatto, mettiti di fronte a una finestra e controlla la luce su entrambi gli occhi."),
  direction:t("Check both eyes at the size your profile will use.","Controlla gli occhi alla dimensione della foto profilo."),
  framing:t("Try a wider crop and keep the chin inside the circle.","Prova un ritaglio più ampio e mantieni il mento nel cerchio."),
  backdrop:t("Try a circular crop to hide distractions at the edges.","Prova un ritaglio circolare per nascondere le distrazioni ai bordi."),
};
const copyImage=source=>{
  const scale=Math.min(1,512/Math.max(source.width,source.height));
  const c=document.createElement("canvas");
  c.width=Math.round(source.width*scale);
  c.height=Math.round(source.height*scale);
  if(Math.min(c.width,c.height)<96)throw Error("size");
  const ctx=c.getContext("2d",{alpha:false});
  ctx.fillStyle="#fff";ctx.fillRect(0,0,c.width,c.height);
  ctx.drawImage(source,0,0,c.width,c.height);
  return c;
};
// Two short dimensions and flattened RGB only. No original file envelope or text.
function pixels(c){
  const bytes=new Uint8Array(4+3*c.width*c.height);
  const header=new DataView(bytes.buffer);
  header.setUint16(0,c.width);header.setUint16(2,c.height);
  const data=c.getContext("2d").getImageData(0,0,c.width,c.height).data;
  for(let i=0,j=4;i<data.length;i+=4){bytes[j++]=data[i];bytes[j++]=data[i+1];bytes[j++]=data[i+2];}
  return bytes;
}
export function setupPersonal({dialog,use,goal,current}){
  const section=make("section","","pc-review");
  section.id="photo-review";
  const head=make("h3",t("How would you like to compare?","Come vuoi confrontare le foto?"));
  const context=make("p",t("Start on this device. Only an invited adult can send a pair to OpenAI after a separate confirmation.","Inizia sul dispositivo. Solo un adulto con invito può inviare due foto a OpenAI dopo una conferma separata."));
  const actions=make("div","","pc-buttons");
  const check=button("local",t("Check light & detail locally","Controlla luce e nitidezza in locale"),true);
  const review=button("prepare",t("Review optional AI sharing","Valuta l’invio facoltativo all’IA"));
  const fallback=make("p");fallback.setAttribute("role","status");
  const panel=make("div","","pc-panel");
  panel.hidden=true;
  const out=make("div","","pc-result");
  out.tabIndex=-1;out.setAttribute("role","status");
  const announce=make("p");announce.setAttribute("role","status");
  actions.append(check,review);
  section.append(head,context,actions,fallback,panel,out,announce);
  dialog.querySelector(".profile-pair").after(section);
  const entry=make("aside","","pc-entry");
  const blog=make("a",t("See what changed in two rounds of testing ↗","Scopri cosa è cambiato dopo due prove (EN) ↗"),"text-link");
  blog.href="/blog/choosing-a-profile-photo/";blog.target="_blank";blog.rel="noopener noreferrer";
  const quick=make("div","","pc-quick");
  const files=Array.from(dialog.querySelectorAll('.profile-slot input[type=file]'));
  const pickers=files.map((file,i)=>{
    const pick=button(i?"b":"a","");
    pick.onclick=()=>file.click();
    quick.append(pick);
    return pick;
  });
  entry.append(make("strong",t("Compare on this device","Confronta sul dispositivo")),
    make("p",t("Choose two photos. AI sharing requires an invitation and a separate confirmation.","Scegli due foto. Per inviarle all’IA servono un invito e una conferma separata.")),quick);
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
  let pair=[],copies=[],revision=0,control,facts=null;
  const scroll=node=>node.scrollIntoView({block:"nearest"});
  function discard(){
    ++revision;control?.abort();control=null;
    for(const canvas of copies)canvas.width=canvas.height=0;
    copies=[];facts=null;
    panel.querySelectorAll("input").forEach(el=>{el.checked=false;el.value="";});
    panel.replaceChildren();panel.hidden=true;out.replaceChildren();
    announce.textContent="";review.disabled=false;check.disabled=false;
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
  function done(message){
    discard();announce.textContent=message;scroll(announce);
  }
  check.onclick=async()=>{
    if(pair.length!==2||check.disabled)return;
    check.disabled=true;review.disabled=true;
    const token=revision;
    fallback.textContent=t("Checking on this device…","Controllo sul dispositivo…");
    const rows=[];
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
        else if(x.turned||x.tilted)rows.push(t("For a straight-on comparison, hold the lens at eye level and look at it.","Per un confronto frontale, tieni la fotocamera all’altezza degli occhi e guarda l’obiettivo."));
      }catch{
        rows.push((i?"B":"A")+" · "+t("No reliable reading. Try one clear, front-facing portrait.","Lettura incerta. Prova un ritratto frontale nitido."));
      }
      if(token!==revision)return;
    }
    fallback.textContent=rows.join("\n");check.disabled=false;review.disabled=!!facts||!panel.hidden;scroll(fallback);
  };
  function show(){
    if(!facts)return;
    const [a,b]=facts;
    const chosen=effectiveGoal(use.value,goal.value);
    if(!chosen){
      out.replaceChildren(make("p",t("Choose a use or priority above to compare the observations.","Scegli un uso o una priorità in alto per confrontare le osservazioni.")));
      const choose=button("priority",t("Choose a priority","Scegli una priorità"));
      choose.onclick=()=>goal.focus();
      const remove=button("forget",t("Remove AI results","Rimuovi i risultati IA"));
      remove.onclick=()=>done(t("AI results cleared here.","Risultati IA rimossi qui."));
      out.append(choose,remove);
      return;
    }
    const axis=priorities[chosen].find(k=>labels[a[k]]&&labels[b[k]]&&a[k]!==b[k]);
    const pick=axis?(a[axis]===wanted[axis]?"A":"B"):"";
    out.replaceChildren(make("small",t("OpenAI observations · Your priority is applied locally","Osservazioni OpenAI · Priorità applicata sul dispositivo")));
    out.append(make("h4",pick?t("For this priority, try ","Con questa priorità, prova ")+pick:t("No clear pick","Nessuna preferenza netta")));
    facts.forEach((x,i)=>{
      const cues=priorities[chosen].map(k=>labels[x[k]]).filter(Boolean);
      out.append(make("p",(i?"B":"A")+" · "+(cues.join(" · ")||t("uncertain","dati incerti"))));
    });
    out.append(make("p",tips[axis]||t("Use the thumbnails. You can keep either photo or choose neither.","Usa le miniature. Puoi scegliere una foto o scartarle entrambe.")));
    const change=button("priority",t("Change my priority","Cambia priorità"));
    change.onclick=()=>goal.focus();
    out.append(change);
    const erase=button("forget",t("Remove AI results","Rimuovi i risultati IA"));
    erase.onclick=()=>done(t("AI results cleared here. Clearing cannot recall images already sent.","Risultati IA rimossi qui. Le immagini già inviate non possono essere ritirate."));
    out.append(erase);
  }
  for(const el of [use,goal])el.addEventListener("change",()=>{
    if(!facts)return;
    show();out.focus();
  });
  review.onclick=async()=>{
    if(pair.length!==2||review.disabled)return;
    discard();review.disabled=true;check.disabled=true;
    const token=revision;
    try{for(const image of pair)copies.push(copyImage(image));}
    catch{done(t("Use two larger portraits. Your photos stayed here.","Usa due ritratti più grandi. Le foto sono rimaste qui."));return;}
    panel.hidden=false;
    panel.append(make("h4",t("Check the two copies first","Controlla prima le due copie")));
    const strip=make("div","","pc-strip");
    copies.forEach((c,i)=>{
      const fig=make("figure");
      fig.append(c,make("figcaption",(i?"B":"A")+" · "+c.width+" × "+c.height));
      strip.append(fig);
    });
    panel.append(strip,make("p",t("These show the full frame, including the background. Only the resized image pixels go through Face Scorecard to OpenAI for light, pose, expression, framing and background checks. Your file names, scores, landmarks, intended use and first pick stay here.","Vedi l’intera inquadratura, sfondo incluso. Solo i pixel delle copie ridotte passano da Face Scorecard a OpenAI per valutare luce, posa, espressione, inquadratura e sfondo. Nomi dei file, punteggi, punti del viso, utilizzo e scelta restano qui.")));
    panel.append(make("p",t("Face Scorecard saves no photo or result in its database. OpenAI may keep safety logs with images for up to 30 days by default, sometimes longer for safety or legal reasons. Clearing here cannot recall a sent copy.","Face Scorecard non salva foto o risultati nel database. OpenAI può conservare registri di sicurezza con immagini fino a 30 giorni, talvolta più a lungo per motivi di sicurezza o di legge. Cancellare qui non ritira le copie inviate.")));
    const link=make("a",t("Privacy and deletion requests","Privacy e richieste di cancellazione"),"text-link");
    link.href=t("/privacy/","/it/privacy/")+"#photo-review-data";link.target="_blank";link.rel="noopener noreferrer";
    const state=make("p","","pc-state");state.setAttribute("role","status");
    const decline=button("decline",t("Keep it on my device","Continua sul dispositivo"));
    decline.onclick=()=>done(t("Sharing declined. Your photos are still here for local comparison.","Invio rifiutato. Puoi ancora confrontare le foto sul dispositivo."));
    panel.append(link,state,decline);
    state.textContent=t("Checking availability without photos…","Verifica della disponibilità senza foto…");
    scroll(panel);
    const signal=(control=new AbortController()).signal;
    const common={mode:"same-origin",credentials:"omit",cache:"no-store",redirect:"error",referrerPolicy:"no-referrer",signal};
    let timer=setTimeout(()=>{if(token===revision)control?.abort();},8000);
    try{
      const s=await fetch(path,common);
      if(!s.ok || (await s.json()).enabled!==true)throw Error("off");
    }catch{
      if(token===revision)state.textContent=t("Preview only. Sending is off. These copies have stayed here. Try the AI samples or compare on this device.","Solo anteprima. Invio disattivato. Le copie sono rimaste qui. Prova gli esempi IA o confronta le foto in locale.");
      return;
    }finally{clearTimeout(timer);}
    if(token!==revision||signal.aborted)return;
    state.textContent=t("Private trial · One invitation covers one pair. You can change your priority later without resending.","Prova privata · Un invito vale per una coppia. Puoi modificare la priorità senza un nuovo invio.");
    const tokenLabel=make("label",t("Single-use invitation","Invito monouso"));
    const code=make("input");code.type="password";code.autocomplete="off";code.maxLength=64;
    tokenLabel.append(code);
    const permission=make("label","","pc-consent");
    const agree=make("input");agree.type="checkbox";agree.autocomplete="off";
    permission.append(agree,make("span",t("I’m 18 or older. Both photos show only me as an adult. I agree to send these two copies to OpenAI for this comparison.","Ho almeno 18 anni. Nelle due foto appaio solo io in età adulta. Acconsento all’invio di queste due copie a OpenAI per questo confronto.")));
    const send=button("send",t("Send these two copies once","Invia queste due copie una volta"),true);
    send.disabled=true;
    const ready=()=>{send.disabled=!agree.checked||!/^[0-9a-f]{64}$/.test(code.value);};
    code.oninput=agree.onchange=ready;
    panel.insertBefore(tokenLabel,decline);panel.insertBefore(permission,decline);panel.append(send);
    send.onclick=async()=>{
      if(send.disabled||!agree.checked||token!==revision||signal.aborted||!dialog.open)return;
      const invite=code.value;
      const headers={"X-Review-Consent":"portrait-v1"};
      send.disabled=true;code.value="";agree.checked=false;
      tokenLabel.remove();permission.remove();send.remove();
      let sent=false;
      decline.textContent=t("Cancel","Annulla");
      decline.onclick=()=>done(sent?t("Stopped here. Copies already sent cannot be recalled.","Interrotto qui. Le copie già inviate non possono essere ritirate."):t("Canceled before sending photos.","Invio annullato prima di trasmettere le foto."));
      state.textContent=t("Checking your invitation first…","Verifica dell’invito…");
      timer=setTimeout(()=>{if(token===revision)control?.abort();},55000);
      try{
        const pre=await fetch(path,{...common,method:"POST",headers:{...headers,"X-Review-Invite":invite}});
        if(!pre.ok)throw Error("invite");
        const {ticket}=await pre.json();
        if(token!==revision||!dialog.open)return;
        if(signal.aborted)throw Error("timeout");
        if(!/^[0-9a-f]{64}$/.test(ticket))throw Error("ticket");
        const body=new Blob(copies.map(pixels),{type:"application/octet-stream"});
        state.textContent=t("Checking the two copies…","Analisi delle due copie…");
        sent=true;
        const res=await fetch(path,{...common,method:"POST",headers:{...headers,"X-Review-Ticket":ticket},body});
        if(!res.ok)throw Error("unavailable");
        const result=await res.json();
        if(token!==revision||!dialog.open)return;
        if(signal.aborted)throw Error("timeout");
        if(result.insufficient)return done(t("We couldn’t verify one clear face in each photo. Compare locally.","Non è stato possibile verificare un solo viso nitido per foto. Confronta in locale."));
        if(result.cues?.length!==2||!result.cues.every(x=>x.portrait==="one"))throw Error("no result");
        discard();facts=result.cues;review.disabled=true;show();out.focus();
      }catch{
        if(token===revision)done(sent?t("No result returned. Copies may have been processed. Continue locally.","Nessun risultato. Le copie potrebbero essere state elaborate. Continua in locale."):t("Trial unavailable. No photos sent. Continue locally.","Prova non disponibile. Nessuna foto inviata. Continua in locale."));
      }finally{clearTimeout(timer);}
    };
  };
  window.addEventListener("pagehide",close);
  window.addEventListener("pageshow",sync);
  sync();
  return {sync,close};
}
