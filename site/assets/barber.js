const page=document.querySelector(".barber");
const id=key=>document.getElementById("bb-"+key);
const figures=[...page.querySelectorAll("[data-example]")];
const tabs=[...page.querySelectorAll(".bb-switch button")];
const [side,time]=page.querySelectorAll("select");
const sides=[
 ["Manteniamo la sfumatura bassa.","Lasciamo i lati pieni a forbice.",
  "Vorrei i lati corti ma con un passaggio morbido.","Lasciamo le onde sulle tempie.",
  "Mi piace la sfumatura alta dell’esempio.","Lasciamo i ricci pieni sui lati."],
 "Rispetto al taglio scelto, sui lati vorrei una sfumatura bassa vicino alle orecchie.",
 "Ai lati vorrei una sfumatura alta verso le tempie, anche se cambia la forma dell’esempio.",
 "Per i lati preferisco le forbici, senza macchinetta."
];
const mornings=["Lascio asciugare i capelli all’aria. Controlliamo la forma senza piega.",
 "Ho cinque minuti al mattino. Mi mostri come sistemarli con le dita?",
 "Uso phon e spazzola. Mi fai vedere in che direzione asciugare il ciuffo?"];
const track=action=>{
 if(window.fscAnalyticsAllowed===true&&!document.querySelector('meta[name="robots"][content*="noindex"]'))
   window.gtag?.("event","barber_"+action,{send_to:"G-98LJG0BNMW",content_group:"it_barber",tool_id:"barber"});
};
let group=0,style=0,saveURL,brief;
function draw(){
 const figure=figures[group];
 figures.forEach((el,i)=>{
  el.hidden=i!==group;
  tabs[i].setAttribute("aria-pressed",String(i===group));
 });
 const picks=[...figure.querySelectorAll("button")];
 picks.forEach((el,i)=>el.setAttribute("aria-pressed",String(style===i)));
 id("cue").textContent=figure.dataset.cue;
 id("title").textContent=picks[style].querySelector("strong").textContent;
 const edge=side.selectedIndex?sides[side.selectedIndex]:sides[0][group*2+style];
 id("text").textContent=[picks[style].dataset.line,edge,mornings[time.selectedIndex]].join(" ");
 brief=id("title").textContent+"\n"+id("text").textContent;
 if(saveURL) URL.revokeObjectURL(saveURL);
 saveURL=URL.createObjectURL(new Blob([brief],{type:"text/plain;charset=utf-8"}));
 id("save").href=saveURL;
 id("status").textContent="";
 page.dispatchEvent(new CustomEvent("barber-pair",{detail:group}));
}
tabs.forEach((el,i)=>el.onclick=()=>{group=i;draw();track("texture")});
figures.forEach(fig=>fig.querySelectorAll("button").forEach((el,i)=>{
 el.inert=false;
 el.onclick=()=>{style=i;draw();track("style")};
}));
id("settings").onchange=()=>{draw();track("customize")};
page.querySelector('a[href="#scheda"]').onclick=()=>track("brief");
id("copy").onclick=async()=>{
 const current=brief;
 try{
  await navigator.clipboard.writeText(current);
  if(current===brief)id("status").textContent="Scheda copiata.";
  track("copy");
 }catch{
  const range=document.createRange();
  range.selectNodeContents(id("text"));
  const selection=getSelection();selection.removeAllRanges();selection.addRange(range);
  id("status").textContent="Copia il testo selezionato oppure salva il file.";
 }
};
id("save").onclick=()=>track("save");
draw();
id("copy").disabled=false;
import("./plan-entry.js").then(({offerPlans})=>offerPlans({
  tool:"barber",anchor:id("status").parentElement,fields:[side,time],extra:[tabs.length,2],
  choice:()=>[group,style],
  title:([,,pair,cut])=>figures[pair].querySelectorAll("button strong")[cut].textContent,
  restore:slot=>{group=slot[2];style=slot[3];draw();side.focus()}
})).catch(()=>{});
id("settings").inert=false;
page.querySelector(".bb-switch").inert=false;

// Public links carry a capability in the fragment only. No photo, personal brief or vote goes to analytics.
function setupPoll(){
 const root=document.getElementById("sondaggio"),v=name=>document.getElementById("vote-"+name);
 const live=location.origin==="https://facescorecard.com"&&!document.querySelector('meta[name="robots"][content*="noindex"]');
 if(!live)return;
 const incoming=window.fscIncomingPoll;
 delete window.fscIncomingPoll;
 const votes=[...v("options").querySelectorAll("button")];
 const storage="fsc-hair-voted-1";
 const valid=id=>typeof id==="string"&&/^[0-9a-f]{32}$/.test(id);
 const names=i=>[...figures[i].querySelectorAll("strong")].map(x=>x.textContent);
 const records=()=>{
   try{
    const data=JSON.parse(localStorage.getItem(storage)||"{}");
    const active=Object.fromEntries(Object.entries(data).filter(([key,t])=>valid(key)&&Number.isInteger(t)&&t>Date.now()/1000));
    if(Object.keys(data).length!==Object.keys(active).length)localStorage.setItem(storage,JSON.stringify(active));
    return active;
   }catch{return {}}
 };
 let key=incoming,poll=null,busy=false,guest=incoming!==undefined,voted=false,timer,opened=false,returning=false;
 records();
 root.hidden=false;
 function invite(){
   return "https://facescorecard.com/it/tagli-capelli-uomo/?utm_source=share&utm_medium=referral&utm_campaign=barber_vote#vote-"+key;
 }
 function message(text){v("status").textContent=text}
 // Returning creators can check a shared link without becoming a voter.
 // Keep the capability out of this page's location, browser storage and analytics.
 const review=document.createElement("button");
 review.type="button";review.className="button secondary";review.id="vote-review";
 review.textContent="Rivedi i voti da un link";
 v("create").after(review);
 review.onclick=async()=>{
   if(busy||guest||poll)return;
   const raw=window.prompt("Incolla il link del sondaggio di Face Scorecard. Non verrà salvato.");
   if(!raw)return;
   let url;
   try{url=new URL(raw.trim())}catch{}
   const id=url?.hash.slice(6);
   if(!url||url.origin!==location.origin||url.pathname!==location.pathname||!url.hash.startsWith("#vote-")||!valid(id)){
     message("Controlla il link del sondaggio e riprova.");return;
   }
   key=id;
   await request("get",true);
   if(poll)track("poll_review");
 };
 function update(){
   review.hidden=!!poll||guest;
   review.disabled=busy;
   const locked=busy||voted||!guest||!poll||poll.a+poll.b>=500;
   votes.forEach(el=>el.disabled=locked);
   v("create").hidden=!!poll||guest;
   v("create").disabled=busy;
   v("refresh").hidden=!poll&&!guest;
   v("refresh").disabled=busy;
   v("copy").hidden=!poll;
   v("share").hidden=!poll||!navigator.share;
   v("box").hidden=!poll;
   v("title").textContent=guest?"Quale taglio preferisci?":poll?"Il tuo sondaggio":"Chiedi agli amici";
   v("pair").textContent=names(poll?.pair??group).join("  /  ");
   v("hint").textContent=guest?(poll?"Vota il taglio, non la persona. Puoi anche inoltrare lo stesso confronto.":"Caricamento del sondaggio…"):
     poll?"Conserva il link per rivedere i voti. Le modifiche alla scheda non cambiano il sondaggio.":
     "Invia i due esempi e scopri quale taglio preferiscono i tuoi amici.";
   if(!poll)return;
   const pair=names(poll.pair),total=poll.a+poll.b;
   const photo=figures[poll.pair].querySelector(".bb-picture").cloneNode(true);
   photo.querySelector("img").loading="eager";
   v("picture").replaceChildren(photo);
   votes.forEach((el,i)=>el.textContent=(!locked?"Vota ":"")+"AB"[i]+" · "+pair[i]);
   v("totals").textContent="A · "+poll.a+"   /   B · "+poll.b+(total?"":"  —  Nessun voto");
   const bar=root.querySelector(".vote-bar");
   bar.hidden=!total;
   bar.firstElementChild.style.width=(total?100*poll.a/total:0)+"%";
   v("expiry").textContent="Scade il "+new Date(poll.expires*1000).toLocaleString("it-IT",{dateStyle:"short",timeStyle:"short"})+". Un voto per browser, nei limiti della memoria locale.";
   clearTimeout(timer);
   timer=setTimeout(()=>{if(!busy)reset("Sondaggio scaduto. Puoi crearne uno nuovo.")},Math.max(1000,poll.expires*1000-Date.now()));
 }
 function reset(info){
   clearTimeout(timer);
   guest=false;poll=null;key=null;voted=false;
   delete document.documentElement.dataset.voting;
   root.classList.remove("wrap");
   document.getElementById("scheda").before(root);
   v("link").hidden=true;v("link").value="";
   v("picture").replaceChildren();
   update();message(info);
 }
 function recordOpen(){
   if(!guest||!poll||opened||!window.fscAnalyticsAllowed)return;
   opened=true;track("poll_open");
 }
 window.addEventListener("fsc-measure-ready",recordOpen);
 // Refresh on return from a messaging app. Do not count this as a manual result check.
 document.addEventListener("visibilitychange",()=>{
   if(!document.hidden&&poll&&!busy&&!guest)request("get",true);
 });
 async function request(action,automatic=false){
   if(busy)return;
   const creating=action==="create",casting=action==="a"||action==="b";
   if(!creating&&!valid(key)){reset("Link non valido. Scegli una coppia e crea un nuovo sondaggio.");return}
   if(casting&&(voted||records()[key])){voted=true;update();message("Hai già votato in questo browser.");return}
   busy=true;update();message("Un momento…");
   const headers={"X-Hair-Vote":"v1","X-Action":action};
   if(creating)headers["X-Pair"]=String(group);
   else headers["X-Poll"]=key;
   const controller=new AbortController(),cancel=setTimeout(()=>controller.abort(),10000);
   try{
     const res=await fetch("/api/hair-vote",{method:"POST",headers,credentials:"omit",referrerPolicy:"no-referrer",cache:"no-store",signal:controller.signal});
     if(res.status===410){reset("Il sondaggio è scaduto o il link non è valido.");return}
     if(res.status===429){message(creating?"Limite giornaliero raggiunto. Riprova domani.":"Votazione chiusa. Aggiorna i totali.");return}
     if(!res.ok)throw Error();
     const row=await res.json();
     if((creating&&!valid(row.id))||![0,1,2].includes(row.pair)||
       ![row.a,row.b,row.expires].every(x=>Number.isSafeInteger(x)&&x>=0))throw Error();
     poll=row;
     if(creating){
       key=row.id;
       track("poll_create");
       if(returning)track("poll_recreate");
       message("Sondaggio pronto. Copia il link e mandalo agli amici.");
     }else{
       voted=!!records()[key]||voted;
       if(casting){
         voted=true;
         try{localStorage.setItem(storage,JSON.stringify({...records(),[key]:poll.expires}))}catch{}
         track("poll_vote");
         message("Voto registrato. Grazie!");
       }else{
         if(guest&&!opened)recordOpen();
         else if(!automatic)track("poll_result");
         message(voted?"Hai già votato in questo browser.":"Voti aggiornati.");
       }
     }
   }catch{
     message(casting?"Voto non confermato. Aggiorna i totali prima di riprovare.":"Connessione non riuscita. Riprova tra poco.");
     track("poll_error");
   }finally{
     clearTimeout(cancel);busy=false;update();
     if(!poll&&guest)v("hint").textContent="Riprova con Aggiorna voti oppure scegli il tuo taglio qui sotto.";
   }
 }
 v("create").onclick=()=>request("create");
 v("refresh").onclick=()=>request("get");
 v("again").onclick=e=>{
   e.preventDefault();
   if(busy)return;
   if(guest)returning=voted;
   reset("Scegli i due esempi da proporre agli amici.");
   tabs[group].focus();page.scrollIntoView();
 };
 votes.forEach(el=>el.onclick=()=>request(el.dataset.vote));
 v("copy").onclick=async()=>{
   try{
     await navigator.clipboard.writeText(invite());
     message("Link copiato. Incollalo nella chat.");
     track("poll_copy");if(guest)track("poll_reinvite");
   }catch{
     v("link").value=invite();v("link").hidden=false;v("link").select();message("Copia il link selezionato.");
   }
 };
 v("share").onclick=async()=>{
   try{
     await navigator.share({title:"Due tagli, stesso viso",text:"Quale taglio preferisci, A o B?",url:invite()});
     track("poll_share");if(guest)track("poll_reinvite");
   }catch(e){if(e.name!=="AbortError")message("Puoi usare Copia il link.")}
 };
 page.addEventListener("barber-pair",()=>{if(!poll&&!guest)update()});
 if(guest){
   root.classList.add("wrap");
   page.prepend(root);
   request("get");
 }else update();
}
setupPoll();
