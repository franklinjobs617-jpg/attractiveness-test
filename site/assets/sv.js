import {readPhoto,analyze,prepareAnalysis} from "./analysis.js";
import {sharePanel} from "./share.js";
const el = id=>document.getElementById(id);
const num = (v,d=1)=>v.toFixed(d).replace(".",",");
const errors = {
  file_size:"Bilden är större än 10 MB. Spara en mindre kopia som JPG.",
  file_type:"Välj en JPG-, PNG- eller WebP-bild.",
  decode:"Filen kunde inte öppnas. Prova att spara en ny kopia som JPG.",
  small_image:"Välj en större bild, minst 160 pixlar på varje sida.",
  no_face:"Inget tydligt ansikte hittades. Prova en skarp bild rakt framifrån.",
  multiple_faces:"Flera ansikten hittades. Beskär bilden så att bara ett syns.",
  small_face:"Ansiktet är för litet. Beskär bilden lite närmare.",
  exposure:"Prova ett mjukare ljus utan starka skuggor.",
  heic_decode:"Webbläsaren kan inte öppna HEIC. Exportera en JPG och försök igen.",
  pose:"Titta rakt mot kameran och håll huvudet upprätt.",
  blur:"Tryck på ögonen för att fokusera och håll kameran stilla.",
  unclear_features:"Ögon, läppar och haka behöver synas tydligare. Ta en ny bild rakt framifrån.",
  cropped:"Lämna lite mer plats runt ansiktet.",
};
let previous = "";
function clear() {
  el("answer").hidden = true;
  el("share-panel")?.remove();
  for (const id of ["metrics","advice","range","crops","progress"]) el(id).replaceChildren();
  el("file").value = "";
}
function event(name,fields={}) {
  (window.dataLayer ||= []).push({event:name,tool_id:"attractiveness_test",...fields});
}
async function run(file) {
  const sample = !file, prefix = sample?"sample_":"test_";
  const start = performance.now();
  clear();
  el("demo").disabled = el("pick").disabled = true;
  el("progress").textContent = "Förbereder analysen i din webbläsare…";
  event(prefix+"start");
  try {
    const photo = file || await fetch("/assets/studio.webp").then(r=>r.blob());
    const canvas = await readPhoto(photo);
    el("progress").textContent = "Mäter två beskärningar av bilden…";
    const data = await analyze(canvas);
    canvas.width = canvas.height = 0;
    const [a,b,c] = data.metrics.map(m=>m.value);
    const range = num(data.low)+(data.low===data.high?"":"–"+num(data.high))+" / 10";
    el("heading").textContent = sample?"Exempelbildens resultat":"Din bildanalys";
    el("advice").textContent = data.quality.caution?"Ta gärna om bilden i jämnt ljus med hela ansiktet synligt innan du jämför.":"Prova samma vinkel i annat ljus och jämför intervallen.";
    el("range").textContent = range;
    el("crops").textContent = "Beskärning A: "+num(data.scores[0],2)+" · B: "+num(data.scores[1],2)+(!sample && previous?" · Förra fotot: "+previous:"");
    previous = sample?"":range;
    for (const [title,value] of [
      ["Skillnad mellan sidorna",num(100*a)+" % av avståndet mellan ögonens mittpunkter."],
      ["Avstånd mellan inre ögonvrår",num(b,2)+" gånger ett ögas bredd."],
      ["Nedre delen av ansiktet","Från näsa till mun är det "+num(100*c)+" % av avståndet från näsa till haka."],
    ]) {
      for (const [tag,text] of [["dt",title],["dd",value]]) {
        const child = document.createElement(tag);
        child.textContent = text;
        el("metrics").append(child);
      }
    }
    sharePanel(el("again").parentNode,data,sample);
    el("progress").textContent = "";
    el("answer").hidden = false;
    el("heading").focus();
    el("answer").scrollIntoView();
    event(prefix+"complete",{duration_ms:Math.round(performance.now()-start)});
  } catch (e) {
    const code = Object.hasOwn(errors,e.code)?e.code:"engine";
    el("progress").textContent = errors[code] || "Det gick inte att analysera bilden. Kontrollera anslutningen och prova en mindre JPG eller exempelbilden.";
    el("progress").scrollIntoView({block:"center"});
    event(prefix+"error",{reason:code});
  } finally {
    el("demo").disabled = el("pick").disabled = false;
  }
}
el("demo").onclick = ()=>run();
el("again").onclick = el("pick").onclick = ()=>{
  el("file").click();
  if (!navigator.connection?.saveData) prepareAnalysis().catch(()=>{});
};
el("file").onchange = e=>{ if (e.target.files.length) run(e.target.files[0]); };
el("clear").onclick = ()=>{ previous = ""; clear(); el("pick").focus(); };
