import { effectiveGoal } from "../photo-checks.js";
import {tr,swedish} from "../locale.js";
const t=(en,it)=>swedish?tr(en):document.documentElement.lang==="it"?it:en;
const path="/api/photo-review";
const consent={"X-Review-Consent":"portrait-v2"};
let loader;
function turnstile(){
  if(window.turnstile?.render)return Promise.resolve(window.turnstile);
  if(!loader) loader=new Promise((resolve,reject)=>{
    const script=document.createElement("script");
    const fail=()=>{clearTimeout(timer);script.remove();loader=null;reject(Error("verification"));};
    const timer=setTimeout(fail,15000);
    script.src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async=true;
    script.referrerPolicy="no-referrer";
    script.onload=()=>{
      if(!window.turnstile?.render)return fail();
      clearTimeout(timer);
      resolve(window.turnstile);
    };
    script.onerror=fail;
    document.head.append(script);
  });
  return loader;
}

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
// Cite only cues agreed by both passes. Unknown cues cannot decide a winner.
function reason(chosen,axis,pick,a,b){
  const lead=priorities[chosen][0];
  if(!axis){
    if(!priorities[chosen].every(k=>labels[a[k]]&&labels[b[k]]))
      return t("The available details are too similar or uncertain to choose. Your own preference matters here.",
        "I dettagli disponibili sono troppo simili o incerti per scegliere. Conta la tua preferenza.");
    if(chosen==="everyday")return t("The light and background match. Only you can tell which expression feels like you.",
      "Luce e sfondo si equivalgono. Solo tu puoi dire quale espressione ti rappresenta.");
    return t("Both photos match on the details that matter for this priority. Choose the one you prefer.",
      "Le foto si equivalgono per i dettagli che contano per questa priorità. Scegli quella che preferisci.");
  }
  const shared=axis!==lead && labels[a[lead]] && a[lead]===b[lead];
  const first=shared ? t("Both photos show ","Entrambe le foto mostrano ")+labels[a[lead]]+". " : "";
  const other=pick==="A"?"B":"A";
  const why=swedish ? {
    direction:`I ${pick} är ansiktet mer vänt mot kameran än i ${other}. Det kan hjälpa i miniatyr.`,
    expression:`Leendet syns tydligare i ${pick} än i ${other}.`,
    framing:`Både ögon och haka syns i ${pick}. Bild ${other} är tätare beskuren.`,
    light:`Ansiktet är jämnare belyst i ${pick} än i ${other}.`,
    backdrop:`Den lugnare bakgrunden i ${pick} låter ansiktet synas bättre.`,
  } : {
    direction:t(pick+" faces the camera more directly than "+other+", which can help at small sizes.",
      "In "+pick+" il viso è più frontale che in "+other+" e si distingue meglio in miniatura."),
    expression:t("The smile is easier to see in "+pick+" than in "+other+".",
      "Il sorriso è più evidente in "+pick+" rispetto a "+other+"."),
    framing:t(pick+" leaves both eyes and the chin in view. The crop is tighter in "+other+".",
      "In "+pick+" si vedono entrambi gli occhi e il mento. Il taglio di "+other+" è più stretto."),
    light:t(pick+" has more even light across the face than "+other+".",
      "In "+pick+" la luce sul viso è più uniforme che in "+other+"."),
    backdrop:t("The simpler background in "+pick+" draws less attention away from the face.",
      "In "+pick+" lo sfondo più semplice distrae meno dal viso."),
  };
  return first+why[axis];
}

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
// Frames are length-prefixed, big-endian, and ordered A then B.
async function jpegPayload(copies){
  if(copies.length!==2) throw Error("pair");
  const frames=await Promise.all(copies.map(async canvas=>{
    if(Math.min(canvas.width,canvas.height)<96||Math.max(canvas.width,canvas.height)>512)
      throw Error("size");
    // Encode only newly drawn, reduced canvases. Never read the original file.
    const image=await new Promise((resolve,reject)=>{
      canvas.toBlob(blob=>blob?resolve(blob):reject(Error("encode")),"image/jpeg",0.92);
    });
    if(image.type!=="image/jpeg"||image.size<=0||image.size>524288)
      throw Error("encode");
    const bytes=new Uint8Array(4);
    new DataView(bytes.buffer).setUint32(0,image.size,false);
    return [bytes,image];
  }));
  return new Blob(frames.flat(),{type:"application/octet-stream"});
}

export function setupCloud({dialog,use,goal,current,make,button,section,actions,check,scroll,mark=()=>{},onFallback}){
  const review=button("prepare",t("Review for AI comparison","Verifica prima del confronto IA"));
  const panel=make("div","","pc-panel");
  panel.hidden=true;
  const out=make("div","","pc-result");
  out.tabIndex=-1;out.setAttribute("role","status");
  const announce=make("p");announce.tabIndex=-1;announce.setAttribute("role","status");
  actions.append(review);
  const limits=make("p",t(
    "Up to 3 AI comparisons per network per UTC day, subject to site limits. Local checks are unlimited.",
    "Fino a 3 confronti IA per rete al giorno (UTC), entro i limiti del sito. Controlli locali illimitati."),"pc-notice");
  actions.after(announce,limits);
  section.append(panel,out);
  let copies=[],revision=0,control,facts,verification,widget,challenge=0,responded=false,timer;

  function unmount(){
    ++challenge;
    verification=null;
    if(widget!=null){
      try{window.turnstile.remove(widget);}catch{/* Detached widget. */}
      widget=null;
    }
  }
  function discard(){
    ++revision;
    clearTimeout(timer);
    unmount();
    control?.abort();control=null;
    for(const canvas of copies)canvas.width=canvas.height=0;
    copies=[];facts=null;responded=false;
    panel.replaceChildren();panel.hidden=true;out.replaceChildren();
    announce.textContent="";review.disabled=false;check.disabled=false;
  }
  function done(message){
    discard();announce.textContent=message;announce.focus({preventScroll:true});scroll(announce);
  }
  function local(message,reason){
    if(reason)mark(reason);
    mark("photo_ai_error");
    done(message+" "+t("Using the local check instead.","Continua il confronto sul dispositivo."));
    mark("photo_local_fallback");
    onFallback();
  }
  function cancel(message){
    mark("photo_ai_cancel");
    done(message);
  }
  function miniatures(){
    const group=make("div","","pc-miniatures");
    group.append(make("span",t("32 px · Center crops","32 px · Ritagli centrali")));
    current().forEach((source,i)=>{
      const id=i?"B":"A";
      const mini=make("canvas");
      mini.width=mini.height=64;
      mini.setAttribute("role","img");
      mini.setAttribute("aria-label",t("Round preview of photo ","Anteprima rotonda della foto ")+id);
      const size=Math.min(source.width,source.height);
      mini.getContext("2d").drawImage(source,(source.width-size)/2,(source.height-size)/2,size,size,0,0,64,64);
      const pair=make("span",id);
      pair.append(mini);group.append(pair);
    });
    return group;
  }
  function show(){
    if(!facts)return;
    const [a,b]=facts;
    const chosen=effectiveGoal(use.value,goal.value);
    const axis=priorities[chosen]?.find(k=>labels[a[k]]&&labels[b[k]]&&a[k]!==b[k]);
    const pick=axis?(a[axis]===wanted[axis]?"A":"B"):"";
    const decision=make("div","","pc-decision");
    out.replaceChildren(make("small",t("OpenAI observations · Full frames","Osservazioni OpenAI · Foto intere")));
    const select=goal.cloneNode(true);
    select.id="photo-priority";
    select.value=goal.value;
    if(use.value)select.options[0].textContent=use.selectedOptions[0].textContent;
    const label=make("label",t("Change priority without resending","Cambia priorità senza inviare di nuovo"),"pc-switch");
    label.htmlFor=select.id;label.append(select);
    select.onchange=()=>{
      goal.value=select.value;
      goal.dispatchEvent(new Event("change",{bubbles:true}));
    };
    out.append(label);
    const recommendation=!chosen
      ? t("What matters most to you?","Che cosa conta di più per te?")
      : pick?t("For this priority, try ","Con questa priorità, prova ")+pick
      :t("No clear pick","Nessuna preferenza netta");
    decision.append(make("h4",recommendation));
    decision.append(make("p",!chosen
      ? t("Choose a priority above to compare these observations.","Scegli una priorità qui sopra per confrontare le osservazioni.")
      : reason(chosen,axis,pick,a,b)));
    decision.append(miniatures());
    if(axis)decision.append(make("p",tips[axis],"pc-notice"));
    out.append(decision);
    const choose=button("choose",t("Go to my choice ↓","Vai alla mia scelta ↓"));
    choose.onclick=()=>{
      const options=dialog.querySelector("#profile-pick");
      const focus=options.querySelector('[aria-pressed="true"]')||options.querySelector("[data-pick]");
      focus.focus({preventScroll:true});options.scrollIntoView({block:"center"});
    };
    out.append(choose);
    facts.forEach((x,i)=>{
      const cues=["direction","expression","light","framing","backdrop"].map(k=>labels[x[k]]).filter(Boolean);
      out.append(make("p",(i?"B":"A")+" · "+(cues.join(" · ")||t("uncertain","dati incerti"))));
    });
    out.append(make("p",t("This compares the photos. Your own choice below stays private and takes priority.","Il confronto riguarda le foto. La scelta qui sotto resta privata e spetta a te."),"pc-notice"));
    const erase=button("forget",t("Remove AI results","Rimuovi i risultati IA"));
    erase.onclick=()=>done(t("AI results cleared. Already sent copies cannot be recalled.","Risultati IA rimossi. Le copie già inviate non possono essere ritirate."));
    out.append(erase);
    if(!responded){
      const feedback=make("div","","pc-feedback");
      feedback.append(make("span",t("Did this help?","È stato utile?")));
      for(const [code,text] of [["yes",t("Yes","Sì")],["no","No"]]){
        const btn=make("button",text,"text-button");
        btn.type="button";
        btn.onclick=()=>{
          if(responded)return;
          responded=true;mark("photo_ai_feedback_"+code);
          feedback.textContent=t("Thanks for your feedback.","Grazie per il tuo riscontro.");
          feedback.tabIndex=-1;feedback.focus({preventScroll:true});
        };
        feedback.append(btn);
      }
      out.append(feedback);
    }
  }
  for(const field of [use,goal])field.addEventListener("change",()=>{
    if(!facts)return;
    const editing=document.activeElement===out.querySelector("#photo-priority");
    show();
    if(editing) out.querySelector("#photo-priority").focus({preventScroll:true});
    else out.focus();
  });

  review.onclick=async()=>{
    const pair=current();
    if(pair.length!==2||review.disabled||!dialog.open)return;
    discard();review.disabled=true;check.disabled=true;
    mark("photo_ai_review");
    const generation=revision;
    const active=()=>generation===revision&&dialog.open;
    const signal=(control=new AbortController()).signal;
    const common={mode:"same-origin",credentials:"omit",cache:"no-store",redirect:"error",referrerPolicy:"origin",signal};
    timer=setTimeout(()=>control?.abort(),9000);
    announce.textContent=t("Checking availability without photos…","Verifica della disponibilità senza foto…");
    let config;
    try{
      const status=await fetch(path,common);
      if(!status.ok)throw Error("off");
      config=await status.json();
      if(config.enabled!==true||typeof config.siteKey!=="string"||!config.siteKey)throw Error("off");
    }catch{
      if(active())local(t("AI is unavailable. No photos sent.","IA non disponibile. Nessuna foto inviata."),"photo_ai_unavailable");
      return;
    }
    if(!active())return;
    clearTimeout(timer);
    announce.textContent="";
    try{for(const image of pair)copies.push(copyImage(image));}
    catch{local(t("Use two larger portraits. No photos sent.","Usa due ritratti più grandi. Nessuna foto inviata."));return;}
    panel.hidden=false;
    const heading=make("h4",t("Check both copies before sending","Controlla le copie prima dell’invio"));
    heading.tabIndex=-1;
    const stay=button("stay",t("Stay on this device","Resta sul dispositivo"));
    stay.className="text-button";
    stay.onclick=()=>cancel(t("No photos sent to OpenAI.","Nessuna foto inviata a OpenAI."));
    panel.append(heading,stay);
    const strip=make("div","","pc-strip");
    copies.forEach((c,i)=>{
      const fig=make("figure");
      c.setAttribute("role","img");
      c.setAttribute("aria-label",t("Full frame of photo ","Foto intera ")+(i?"B":"A"));
      fig.append(c,make("figcaption",(i?"B":"A")+" · "+c.width+" × "+c.height));
      strip.append(fig);
    });
    panel.append(strip,make("p",t(
      "These smaller copies include the full background. Face Scorecard sends each twice to OpenAI to check light, head angle, smile, framing and background. Names of files, measurements, scores and preferences stay here.",
      "Le copie ridotte includono l’intero sfondo. Face Scorecard invia ciascuna due volte a OpenAI per valutare luce, angolazione, sorriso, inquadratura e sfondo. Nomi dei file, misure, punteggi e preferenze restano qui.")));
    panel.append(make("p",t(
      "We save no photos or AI results in our database and ask OpenAI not to store responses. OpenAI may retain images in safety logs for up to 30 days by default, longer for safety or legal reasons. You can cancel before sending. Sent copies cannot be recalled.",
      "Non salviamo foto né risultati IA nel database e chiediamo a OpenAI di non archiviare le risposte. OpenAI può conservare immagini nei registri di sicurezza fino a 30 giorni, talvolta più a lungo per sicurezza o obblighi di legge. Puoi annullare prima dell’invio. Le copie già inviate non si possono ritirare."),"pc-notice"));
    const link=make("a",t("Privacy and deletion requests","Privacy e richieste di cancellazione"),"text-link");
    link.href=t("/privacy/","/it/privacy/")+"#photo-review-data";link.target="_blank";link.rel="noopener noreferrer";
    panel.append(link,make("p",t(
      "Checking the box starts Cloudflare Turnstile verification. Photos wait for your final confirmation.",
      "Selezionando la casella avvii la verifica Cloudflare Turnstile. Le foto aspettano la conferma finale."),"pc-notice"));
    const permission=make("label","","pc-consent");
    const agree=make("input");agree.type="checkbox";agree.id="photo-consent";agree.autocomplete="off";
    permission.append(agree,make("span",t(
      "I’m 18 or older. Both photos show only me as an adult. I agree to send both copies to OpenAI for this comparison.",
      "Ho almeno 18 anni. Nelle due foto appaio solo io in età adulta. Acconsento all’invio delle copie a OpenAI per questo confronto.")));
    const target=make("div","","pc-verification");
    const state=make("p","","pc-state");state.setAttribute("role","status");
    const decline=button("decline",t("Keep it on my device","Continua sul dispositivo"));
    decline.onclick=stay.onclick;
    const send=button("send",t("Send both copies to OpenAI","Invia le due copie a OpenAI"),true);
    send.disabled=true;
    const controls=make("div","","pc-buttons");controls.append(decline,send);
    panel.append(permission,target,state,controls);
    heading.focus({preventScroll:true});panel.scrollIntoView({block:"start"});
    agree.onchange=async()=>{
      unmount();
      send.disabled=true;target.replaceChildren();state.textContent="";
      if(!agree.checked||!active())return;
      const turn=challenge;
      const valid=()=>active()&&turn===challenge&&agree.checked;
      const failed=()=>{
        if(valid()){
          mark("photo_ai_verification_failed");
          agree.checked=false;unmount();
          send.disabled=true;
          state.textContent=t("Verification expired or failed. Check the box to retry or continue locally.","Verifica scaduta o non riuscita. Seleziona la casella per riprovare o continua in locale.");
        }
        return true;
      };
      state.textContent=t("Verifying with Cloudflare…","Verifica con Cloudflare…");
      try{
        const api=await turnstile();
        if(!valid())return;
        const id=api.render(target,{
          sitekey:config.siteKey,action:"photo_review",size:"compact",theme:"light",
          language:t("en","it"),retry:"never","response-field":false,"refresh-expired":"manual",
          callback(value){
            if(!valid()||!value)return;
            verification=value;send.disabled=false;
            state.textContent=t("Ready. You can change priority later without sending again.","Tutto pronto. Potrai cambiare priorità senza ripetere l’invio.");
          },
          "expired-callback":failed,"error-callback":failed,"timeout-callback":failed,"unsupported-callback":failed,
        });
        if(valid())widget=id;
        else if(id!=null)api.remove(id);
      }catch{failed();}
    };
    send.onclick=async()=>{
      if(send.disabled||!agree.checked||!verification||!active()||signal.aborted)return;
      const proof=verification;
      send.disabled=true;agree.checked=false;unmount();
      permission.remove();send.remove();stay.remove();target.remove();decline.focus({preventScroll:true});
      let sent=false;
      decline.textContent=t("Cancel","Annulla");
      decline.onclick=()=>cancel(sent?t("Stopped here. Copies already sent cannot be recalled.","Interrotto qui. Le copie già inviate non possono essere ritirate."):t("Canceled before sending photos.","Invio annullato prima di trasmettere le foto."));
      state.textContent=t("Checking availability before sending…","Verifica della disponibilità prima dell’invio…");
      timer=setTimeout(()=>control?.abort(),60000);
      try{
        const pre=await fetch(path,{...common,method:"POST",headers:{...consent,"X-Review-Turnstile":proof}});
        if(!active())return;
        if(pre.status===429)return local(t("AI limit reached. No photos sent. Daily limits reset at 00:00 UTC. A monthly site limit also applies.","Limite IA raggiunto. Nessuna foto inviata. I limiti giornalieri si azzerano alle 00:00 UTC. Si applica anche un limite mensile per il sito."),"photo_ai_quota");
        if(!pre.ok)throw Error(pre.status===403?"verification":"unavailable");
        const {ticket}=await pre.json();
        if(!active())return;
        if(signal.aborted||!/^[0-9a-f]{64}$/.test(ticket))throw Error("ticket");
        const body=await jpegPayload(copies);
        if(!active())return;
        if(signal.aborted)throw Error("timeout");
        state.textContent=t("Comparing both copies in two passes. This can take a moment…","Confronto delle copie in due passaggi. Potrebbe volerci qualche istante…");
        sent=true;
        mark("photo_ai_start");
        const res=await fetch(path,{...common,method:"POST",headers:{...consent,"X-Review-Ticket":ticket},body});
        if(!res.ok)throw Error("unavailable");
        const result=await res.json();
        if(!active())return;
        if(signal.aborted)throw Error("timeout");
        if(result.insufficient)return local(t("We couldn’t verify one clear face per photo.","Non è stato possibile verificare un solo viso nitido per foto."));
        if(!Array.isArray(result.cues)||result.cues.length!==2||!result.cues.every(x=>x.portrait==="one"))throw Error("no result");
        discard();facts=result.cues;review.disabled=true;
        show();out.focus();mark("photo_ai_complete");
      }catch(error){
        if(active())local(sent?t("AI results unavailable. Copies may have been processed.","Risultati IA non disponibili. Le copie potrebbero essere state elaborate."):t("Verification unavailable. No photos sent.","Verifica non disponibile. Nessuna foto inviata."),
          error?.message==="verification"?"photo_ai_verification_failed":"photo_ai_unavailable");
      }
    };
  };
  return {discard,busy(value){review.disabled=value||!!facts||!panel.hidden;}};
}
