// A fixed, anonymous campaign per task. No score, image, recipient ID or current URL.
const words = {
  en: ["Share a photo challenge","Two lights","Two angles","Same face. Different light.","Same face. New angle.","Take two portraits. Change only the light. What do you notice?","Take two portraits. Change only the camera angle. What do you notice?","Share invitation","Copy invitation","Save card","Copied","Select the invitation to copy it.","No photo, name or score is shared.","Try the challenge","Hide scores in my report","Use only your own photos or ones you have permission to use. Never rate or tease someone else.","Your photo, your choice. Take a break if the numbers feel unhelpful.","Your friend invited you to try this with your own photos."],
  sv: ["Dela en fotoutmaning","Byt ljus","Byt vinkel","Samma ansikte. Annat ljus.","Samma ansikte. Ny vinkel.","Ta två porträtt. Ändra bara ljuset. Vad märker du?","Ta två porträtt. Ändra bara kameravinkeln. Vad märker du?","Dela inbjudan","Kopiera inbjudan","Spara kort","Kopierat","Markera inbjudan för att kopiera den.","Varken bild, namn eller poäng följer med.","Prova själv","Dölj poängen i min rapport","Använd bara egna bilder eller bilder du har tillstånd att använda. Betygsätt inte andra och använd aldrig testet för att reta någon.","Det är din bild och ditt val. Ta en paus om siffrorna inte hjälper dig.","Du är inbjuden att prova med egna foton."],
  it: ["Condividi una sfida fotografica","Cambia luce","Cambia angolo","Stesso viso. Luce diversa.","Stesso viso. Nuova angolazione.","Scatta due ritratti. Cambia solo la luce. Cosa noti?","Scatta due ritratti. Cambia solo l’angolazione. Cosa noti?","Condividi invito","Copia invito","Salva scheda","Copiato","Seleziona il testo per copiarlo.","Nessuna foto, nome o punteggio condiviso.","Prova la sfida","Nascondi i voti nel mio report","Usa solo foto tue o autorizzate. Non usare il test per giudicare o deridere altre persone.","La scelta è tua. Se i numeri non aiutano, prenditi una pausa.","Hai ricevuto un invito a provare con le tue foto."],
};
const lang = globalThis.document?.documentElement.lang.slice(0,2) || "en";
const w=words[lang];
const campaign = "portrait_challenge";
const path = locale=>locale==="sv"?"/sv/":locale==="it"?"/it/":"/";
export function invitation(locale,task) {
  const angle = task==="angle";
  return words[locale][angle?6:5]+"\nhttps://facescorecard.com"+path(locale)+
    "?utm_source=share&utm_medium=referral&utm_campaign="+campaign+"&utm_content="+(angle?"angle":"light");
}
let panelSource;
function measure(event,task) {
  if (!window.fscAnalyticsAllowed) return;
  window.gtag?.("event",event,{send_to:"G-98LJG0BNMW",content_group:task,language:lang,...(panelSource && !["challenge_landing","challenge_complete"].includes(event) ? {report_source:panelSource} : {})});
}
let inbound, completed=false;
export function challengeComplete() {
  if (inbound && !completed) { completed=true; measure("challenge_complete",inbound); }
}
export function setupChallenge(){
  const entry=document.querySelector("#upload");
  const safety=document.createElement("div");
  safety.className="photo-respect";
  safety.innerHTML=`<label><input type="checkbox"> ${w[14]}</label><p>${w[15]}</p>`;
  entry.prepend(safety);
  const check=safety.querySelector("input");
  check.onchange=()=>document.getElementById("report").classList.toggle("no-score",check.checked);
  const query=new URLSearchParams(location.search);
  if(query.get("utm_campaign")!==campaign || query.get("utm_source")!=="share") return;
  inbound=query.get("utm_content")==="angle"?"angle":"light";
  const note=document.createElement("p");
  note.textContent=w[17]+" "+w[inbound==="angle"?6:5];
  safety.prepend(note);
  if(window.fscAnalyticsAllowed) measure("challenge_landing",inbound);
  else window.addEventListener("fsc-measure-ready",()=>measure("challenge_landing",inbound),{once:true});
}
function draw(canvas,task) {
  const c=canvas.getContext("2d");
  const angle=task==="angle";
  const grad=c.createLinearGradient(0,0,900,1100);
  grad.addColorStop(0,"#261937");grad.addColorStop(1,"#563968");
  c.fillStyle=grad;c.fillRect(0,0,1080,1350);
  c.fillStyle="#ffe9cf";c.font="bold 44px sans-serif";c.fillText("Face Scorecard",80,115);
  c.font="84px Georgia";
  w[angle?4:3].split(". ").forEach((line,i)=>c.fillText(line+(i?"":"."),80,275+i*102,930));
  for(let i=0;i<2;i++){
    c.save();c.translate(297+i*486,680);
    c.fillStyle=i?"#e3d1fb":"#ffdab2";c.beginPath();c.roundRect(-216,-206,432,412,60);c.fill();
    c.fillStyle="#422d53";c.beginPath();c.arc(0,203,140,Math.PI,2*Math.PI);c.fill();
    c.beginPath();c.ellipse(0,-22,106,131,0,0,Math.PI*2);c.fill();
    if(i&&!angle){c.fillStyle="#8a678d";c.beginPath();c.ellipse(0,-22,106,131,0,-Math.PI/2,Math.PI/2);c.fill();}
    c.fillStyle="#fff1dc";
    for(const x of [-42,42]){c.beginPath();c.arc(x+(i&&angle?35:0),-40,9,0,2*Math.PI);c.fill();}
    c.strokeStyle=c.fillStyle;c.lineWidth=6;c.beginPath();c.arc(i&&angle?35:0,2,40,.25*Math.PI,.75*Math.PI);c.stroke();
    c.restore();
  }
  c.fillStyle="#fff";c.font="40px sans-serif";
  w[angle?6:5].split(". ").forEach((s,i)=>c.fillText(s+(i===2?"":"."),80,983+i*56,920));
  c.fillStyle="#ffdab2";c.font="bold 44px sans-serif";c.fillText(w[13]+"  →  facescorecard.com"+path(lang),80,1240,925);
}
let stopWatching;
export function clearShare(){
  stopWatching?.();
  document.getElementById("share-panel")?.remove();
}
export function sharePanel(anchor, source) {
  panelSource = source;
  clearShare();
  const panel=document.createElement("section");
  panel.id="share-panel";
  panel.setAttribute("aria-labelledby","invite-title");
  panel.innerHTML=`<div class="invite-copy">
    <h3 id="invite-title"><span aria-hidden="true">↗</span> ${w[0]}</h3>
    <p>${w[12]}</p>
    <select aria-label="${w[0]}"><option value="light">${w[1]}</option><option value="angle">${w[2]}</option></select>
    <blockquote></blockquote></div>
    <canvas width="1080" height="1350" role="img"></canvas>
    <div class="invite-actions"><button type="button" class="button primary">${w[7]}</button>
    <button type="button" class="button secondary">${w[8]}</button>
    <button type="button" class="button secondary">${w[9]}</button></div>
    <p role="status"></p>`;
  let task="light";
  const select=panel.querySelector("select"),canvas=panel.querySelector("canvas");
  const message=panel.querySelector("blockquote"),status=panel.querySelector("[role=status]");
  const [native,copy,save]=panel.querySelectorAll("button");
  function update(){
    task=select.value;
    status.textContent="";
    message.textContent=w[task==="angle"?6:5];
    canvas.setAttribute("aria-label",w[task==="angle"?6:5]);
    draw(canvas,task);
  }
  select.onchange=update;
  update();
  native.hidden=!navigator.share;
  if(native.hidden) copy.className="button primary";
  native.onclick=async()=>{
    const selected=task;
    measure("challenge_share_start",selected);
    try { await navigator.share({text:invitation(lang,selected)}); measure("challenge_handoff",selected); }
    catch(e) { if(e.name==="AbortError") measure("challenge_cancel",selected); else status.textContent=w[11]; }
  };
  copy.onclick=async()=>{
    const selected=task;
    try{ await navigator.clipboard.writeText(invitation(lang,selected)); status.textContent=w[10];measure("challenge_copy",selected); }
    catch{ message.textContent=invitation(lang,selected); status.textContent=w[11]; }
  };
  save.onclick=()=>{
    const a=document.createElement("a");
    a.href=canvas.toDataURL("image/png");
    a.download="face-scorecard-"+lang+"-"+task+".png";
    a.click();measure("challenge_save",task);
  };
  const note=document.createElement("p");
  note.className="invite-care";
  note.textContent=w[16];
  panel.append(note);
  anchor.after(panel);
  // A background tab may become visible without crossing another observer threshold.
  // Check after the report is unhidden, on viewport changes and on tab activation.
  const controller=new AbortController();
  const signal=controller.signal;
  let frame=0;
  function check(){
    frame=0;
    if(signal.aborted || document.visibilityState!=="visible" || !panel.isConnected)return;
    const box=panel.getBoundingClientRect();
    const height=Math.min(innerHeight,box.bottom)-Math.max(0,box.top);
    const width=Math.min(innerWidth,box.right)-Math.max(0,box.left);
    if(!box.width || !box.height || height<=0 || width<=0 || height*width<0.35*box.width*box.height)return;
    panel.classList.add("noticed");
    if(!window.fscAnalyticsAllowed)return;
    measure("challenge_view",task);
    controller.abort();
  }
  function schedule(){
    if(!frame)frame=requestAnimationFrame(check);
  }
  stopWatching=()=>{controller.abort();cancelAnimationFrame(frame);};
  for(const event of ["scroll","resize","pageshow","fsc-measure-ready"])
    window.addEventListener(event,schedule,{passive:true,signal});
  document.addEventListener("visibilitychange",schedule,{signal});
  panel.addEventListener("pointerdown",check,{signal});
  const observer=new IntersectionObserver(schedule,{threshold:[0,0.35,1]});
  observer.observe(panel);
  const timer=setTimeout(check,550);
  signal.addEventListener("abort",()=>{observer.disconnect();clearTimeout(timer);},{once:true});
  schedule();
}
