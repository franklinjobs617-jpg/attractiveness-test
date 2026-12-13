import {readFile} from "node:fs/promises";

// The two recordings have the same timeline. Read the chapter starts from the captions.
const chapters=[
  [0,"Read the light before the number","Prima del punteggio, guarda la luce",
   "Sofia’s side-lit photo reaches 8.5. Switch between A and B in Photo quality to see why the evenly lit shot is a better reference.",
   "La foto di Sofia con luce laterale arriva a 8,5. In Qualità della foto, confronta A e B per capire perché conviene usare lo scatto con luce uniforme.","light"],
  [3,"Test the crop at 32 px","Prova il ritaglio a 32 px",
   "Choose where you’ll use the photo. Try the comment avatar and check whether both eyes are still visible in the circle.",
   "Scegli dove userai la foto. Prova l’avatar dei commenti e controlla che nel cerchio si vedano entrambi gli occhi.","profile"],
  [5,"Change your priority","Cambia la priorità",
   "Try the recorded AI example. Switch from easy recognition to a visible smile, then swap A and B. The suggestion follows the photo.",
   "Prova l’esempio IA registrato. Passa da «Essere riconoscibile» a «Un sorriso ben visibile», poi scambia A e B. Il suggerimento segue la foto.","swap"],
  [8,"Keep either photo or retake","Scegli una foto o rifai lo scatto",
   "Choose Neither for a practical tip. Clear both pictures in the comparison. If a scorecard is open, clear it separately.",
   "Se nessuna foto ti convince, scartale entrambe per un consiglio. Cancella il confronto e, se è aperta, anche la scheda dei risultati.","retake"],
  [10,"Compare your own photos privately","Confronta le tue foto in privato",
   "Pick two photos and check the light and detail on your device. Your photos stay in this browser. Only the examples use recorded AI observations.",
   "Scegli due foto e controlla luce e nitidezza sul dispositivo. Le tue foto restano nel browser. Solo gli esempi usano osservazioni già registrate dall’IA.","review"]
];
export async function guide(it){
  const t=(en,italian)=>it?italian:en;
  const lang=t("en","it");
  const asset="/assets/profile-lab/how/"+lang;
  const captions=await readFile(new URL("./preview/how/"+lang+".vtt",import.meta.url),"utf8");
  const cues=captions.trim().split("\n\n").slice(1).map(line=>{
    const [time,text]=line.split("\n");
    const [h,m,s]=time.split(" --> ")[0].split(":").map(Number);
    return {time:3600*h+60*m+s,text:text.replaceAll("&","&amp;").replaceAll("<","&lt;")};
  });
  if(cues.length!==12||!captions.includes("--> 00:01:00.000"))throw Error("Check video timings");
  const stamp=s=>"0:"+String(Math.floor(s)).padStart(2,"0");
  return `<section class="wrap tour" id="photo-walkthrough" aria-labelledby="walkthrough-title">
    <div class="tour-heading">
      <p>${t("How it works","Come funziona")} <span>·</span> 01:00</p>
      <h2 id="walkthrough-title">${t("Which photo would you use?","Quale foto useresti?")}</h2>
      <p>${t("Watch a minute or pick a step. Follow along with synthetic portraits before choosing your own.",
        "Guarda il video di un minuto o scegli un passaggio. Inizia con i ritratti sintetici, poi prova le tue foto.")}</p>
    </div>
    <div class="tour-grid">
      <div class="tour-media">
        <div class="tour-screen">
        <video controls playsinline preload="none" width="800" height="1152" poster="${asset}-cover.webp" aria-label="${t("Choosing a profile photo, a silent video with on-screen instructions","Come scegliere una foto profilo, video senza audio con istruzioni a schermo")}">
          <source src="${asset}.mp4" type="video/mp4">
          <source src="${asset}.webm" type="video/webm">
          <track kind="captions" src="${asset}.vtt" srclang="${lang}" label="${t("English","Italiano")}">
          <a href="${asset}.mp4">${t("Open the video","Apri il video")}</a>
        </video>
        <button type="button" class="tour-play" hidden><span>${t("Play the 1 min guide","Guarda la guida di 1 min")}</span></button>
        </div>
        <div class="tour-caption"><span>${t("Silent · On-screen guide","Senza audio · Guida a schermo")}</span>
          <a href="${asset}.mp4" download>${t("Save video","Scarica video")} ↓</a>
        </div>
        <p role="status" class="tour-state"></p>
      </div>
      <div class="tour-list">
        ${chapters.map(([pos,en,ii,copy,alt,graphic],i)=>`<button type="button" class="tour-step" data-sec="${cues[pos].time}" ${i===0?'aria-current="step"':""}>
          <img src="${asset}-${graphic}.webp" alt="" loading="lazy" width="250" height="360">
          <span><strong>${t(en,ii)}</strong><span>${t(copy,alt)}</span></span>
          <span class="tour-clock"><span aria-hidden="true">▶︎ </span>${stamp(cues[pos].time)}</span>
        </button>`).join("")}
      </div>
    </div>
    <div class="tour-links">
      <button type="button" class="button primary" data-fresh-sample data-sample="pair">${t("Try Sofia’s lighting comparison","Confronta la luce nelle foto di Sofia")}</button>
      <button type="button" class="button secondary" data-open-profile hidden>${t("Compare two profile photos","Confronta due foto profilo")}</button>
      <a class="text-link" href="${t("","/it")}/privacy/#photo-review-data">${t("How your photos stay private","Privacy delle foto")}</a>
    </div>
    <details class="tour-transcript">
      <summary>${t("Read all 12 steps","Leggi i 12 passaggi")}</summary>
      <ol>${cues.map(c=>`<li>${c.text}</li>`).join("")}</ol>
    </details>
  </section>`;
}
