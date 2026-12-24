// Same exercise throughout the week for everyone. No profile or history is needed.
export function weekIndex(ms=Date.now()){
  const weeks=Math.floor((ms-Date.UTC(2026,11,21))/(7*86400000));
  return (weeks%4+4)%4;
}
const copy={
  en:[
    "This week’s photo practice","Save my retake plan (.txt)","Keep A as a reference. Change just one thing in B. Compare the same detail in both photos.",
    "Take a portrait facing a window. For B, turn to put the window at your side. Compare the shadows on each cheek.",
    "Keep the phone at eye level. Face the lens in A, then turn a little for B. Compare the visible outline of each cheek.",
    "Keep the light and position fixed. Take a second shot with more space around the chin. Compare both as small circular crops.",
    "Set a timer. Try a relaxed expression and then a smile. Which expression still looks like you at thumbnail size?",
    "Try with my photo","Save this exercise (.txt)","A new exercise every Monday. Use your own photos and keep the comparison private.","Close"
  ],
  sv:[
    "Veckans fotoövning","Spara planen för nästa bild (.txt)","Behåll A som referens. Ändra bara en sak i B. Jämför samma detalj i båda bilderna.",
    "Ta en bild med ansiktet mot ett fönster. Vänd dig sedan så att ljuset kommer från sidan. Jämför skuggorna på kinderna.",
    "Håll mobilen i ögonhöjd. Titta rakt in i kameran i A och vrid huvudet lite i B. Jämför kindernas konturer.",
    "Behåll samma ljus och position. Lämna lite mer plats under hakan i nästa bild. Jämför två små runda utsnitt.",
    "Använd självutlösaren. Ta en avslappnad bild och en där du ler. I vilken miniatyr känner du bäst igen dig?",
    "Prova med mitt foto","Spara övningen (.txt)","En ny övning varje måndag. Använd egna foton och behåll jämförelsen för dig själv.","Stäng"
  ],
  it:[
    "L’esercizio fotografico della settimana","Salva il piano per il prossimo scatto (.txt)","Tieni A come riferimento. Cambia una sola cosa in B e confronta lo stesso dettaglio nelle due foto.",
    "Scatta una foto di fronte a una finestra. Poi girati per avere la luce di lato. Confronta le ombre sulle guance.",
    "Tieni il telefono all’altezza degli occhi. Guarda l’obiettivo in A e gira un po’ il viso in B. Confronta i contorni delle guance.",
    "Mantieni la stessa luce e la stessa posizione. Lascia più spazio sotto il mento nel secondo scatto. Confronta le due miniature rotonde.",
    "Usa l’autoscatto. Prova con un’espressione rilassata e poi con un sorriso. In quale miniatura ti riconosci di più?",
    "Prova con una mia foto","Salva l’esercizio (.txt)","Un esercizio nuovo ogni lunedì. Usa foto tue e tieni il confronto per te.","Chiudi"
  ]
};
function track(event,lang){
  if(window.fscAnalyticsAllowed!==true||document.querySelector('meta[name="robots"][content*="noindex"]'))return;
  try{window.gtag?.("event",event,{send_to:"G-98LJG0BNMW",language:lang})}catch{}
}
function save(lang,tip,weekly){
  const t=copy[lang];
  const url="https://facescorecard.com/"+(lang==="en"?"":lang+"/")+(weekly?"#portrait-play":"#upload");
  const a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob([["Face Scorecard",tip,t[2],url].join("\n\n")],{type:"text/plain;charset=utf-8"}));
  a.download=weekly?"photo-practice.txt":"retake-plan.txt";
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  track(weekly?"practice_save":"retake_plan_save",lang);
}
export function addRetake(lang){
  if(document.getElementById("save-retake"))return;
  const tip=document.getElementById("shot-action");
  const b=document.createElement("button");
  b.className="text-button";b.type="button";b.id="save-retake";
  b.textContent=copy[lang][1];
  b.style.cssText="min-height:44px;white-space:normal;height:auto;text-align:left";
  b.onclick=()=>{if(tip.textContent)save(lang,tip.textContent,false)};
  tip.after(b);
}
export function exercise(button,lang){
  const t=copy[lang];
  const tip=t[weekIndex()+3];
  const area=document.createElement("div");
  area.id="weekly-practice";area.className="play-area";
  button.after(area);button.setAttribute("aria-expanded","true");
  const h=document.createElement("strong");h.textContent=tip;h.tabIndex=-1;
  const note=document.createElement("p");note.textContent=t[9];
  area.append(h,note);
  const action=(text,onClick)=>{
    const b=document.createElement("button");b.type="button";b.className="button secondary";
    b.textContent=text;b.onclick=onClick;area.append(b);
  };
  action(t[7],()=>{
    const upload=document.getElementById("photo");
    upload.closest("#upload").scrollIntoView({block:"center"});upload.focus({preventScroll:true});
    track("practice_try",lang);
  });
  action(t[8],()=>save(lang,tip,true));
  action(t[10],()=>{area.remove();button.setAttribute("aria-expanded","false");button.focus()});
  h.focus();track("practice_open",lang);
}
