import {profiles} from "../site/assets/shape-atlas.js";
import {readFile,writeFile,mkdir} from "node:fs/promises";
import {join} from "node:path";
const data={
 sv:{
  route:"/sv/glasogon-ansiktsform/",guide:"/sv/frisyr-efter-ansiktsform/",shape:"/sv/ansiktsform/",
  title:"Vilka glasögon passar min ansiktsform?",desc:"Jämför två bågar på samma ansiktsform. Välj glasögon eller solglasögon, se skillnaden mellan mjuka och kantiga linjer och spara en lista inför provningen.",
  intro:"Välj den form du vill utforska. Jämför överkanten och hur långt bågen går ut vid tinningarna. Du behöver inget foto.",
  fields:["Ansiktsform","Typ","Vad vill du prova först?"],types:["Glasögon","Solglasögon"],effects:["Följa ansiktets linjer","Skapa kontrast"],
  labels:["Oval","Rund","Fyrkantig","Hjärtformad","Diamantformad","Avlång"],
  names:["Runda","Rektangulära","Ovala","Kattögon","Fyrkantiga","Panto"],
  focus:["Titta på hur överkanten följer ögonbrynen.","Jämför rundningen vid kinderna med en rak överkant.","Jämför hörnen på bågen med käkvinkeln.","Se hur mycket de yttre hörnen lyfter vid tinningarna.","Titta på avståndet mellan underkanten och kindbenen när du ler.","Jämför hur mycket plats glasen tar mellan ögonbrynen och kinderna."],
  tips:["En jämn kurva runt ögat.","En rak överkant och låg glashöjd.","Mjuka sidor och mer bredd än höjd.","Ytterhörnen pekar upp mot tinningarna.","Höga glas och tydliga hörn.","En flack överkant med rundad botten."],
  action:"Jämför bågar",choose:"Välj",save:"Spara provlistan (.txt)",link:"Hitta din ansiktsform",other:"Välj frisyr",heading:"Glasögon efter ansiktsform",
  list:"Prova i butik",check:"Le och böj dig framåt. Känn efter om bågen glider, trycker bakom öronen eller vilar mot kinderna. Be optikern justera passformen.",
  sun:"Prova även att titta åt sidan. Kontrollera UV-skyddet på produktens märkning, inte på hur mörka glasen ser ut.",
  faq:"Hur väljer jag om två former passar?",answer:"Byt mellan båda och jämför samma detalj, till exempel överkanten. Illustrationerna visar stil, inte mått eller en virtuell provning.",
  example:"Exempel för sex ansiktsformer",entry:"Jämför glasögon efter ansiktsform",lang:"Italiano",first:"Prova först",second:"Jämför med"
 },
 it:{
  route:"/it/occhiali-forma-viso/",guide:"/it/tagli-capelli-forma-del-viso/",shape:"/it/forma-del-viso/",
  title:"Quali occhiali scegliere in base alla forma del viso?",desc:"Confronta due montature sullo stesso profilo. Scegli occhiali da vista o da sole, osserva il bordo e salva una lista da portare dall’ottico.",
  intro:"Scegli il profilo che vuoi esplorare. Guarda come cambia il bordo superiore vicino alle sopracciglia e dove finiscono le aste. Non serve una foto.",
  fields:["Forma del viso","Tipo di occhiali","Quale effetto preferisci?"],types:["Da vista","Da sole"],effects:["Riprendere le linee del viso","Creare contrasto"],
  labels:["Ovale","Tondo","Quadrato","A cuore","A diamante","Allungato"],
  names:["Rotondi","Rettangolari","Ovali","A gatto","Quadrati","Panto"],
  focus:["Segui la curva delle sopracciglia lungo il bordo superiore.","Confronta la curva delle guance con il bordo dritto.","Guarda come gli angoli della montatura richiamano la mandibola.","Osserva quanto si alzano gli angoli verso le tempie.","Controlla la distanza fra bordo e zigomi quando sorridi.","Confronta lo spazio che la lente occupa fra sopracciglia e guance."],
  tips:["Una curva continua intorno agli occhi.","Bordo dritto e lenti basse.","Più larghezza che altezza, con lati morbidi.","Gli angoli esterni salgono verso le tempie.","Lenti alte con angoli definiti.","Parte alta quasi piatta e base arrotondata."],
  action:"Confronta le montature",choose:"Scegli",save:"Salva la lista (.txt)",link:"Scopri la forma del viso",other:"Scegli il taglio",heading:"Occhiali e forma del viso",
  list:"Da provare in negozio",check:"Sorridi e inclina la testa in avanti. Verifica se gli occhiali scivolano, stringono dietro le orecchie o toccano le guance. Chiedi all’ottico di regolarli.",
  sun:"Prova anche a guardare di lato. Verifica la protezione UV sull’etichetta del prodotto. Il colore scuro da solo non la indica.",
  faq:"E se mi riconosco in due forme?",answer:"Provale entrambe e confronta lo stesso dettaglio, come il bordo superiore. I disegni illustrano lo stile, senza misurare la taglia o simulare la prova sul tuo viso.",
  example:"Esempi per sei forme del viso",entry:"Confronta gli occhiali per forma del viso",lang:"Svenska",first:"Prova prima",second:"Confronta con"
 }
};
export const frameRoutes=Object.values(data).map(p=>p.route);
export function frameLinks(route,origin){
 if(!frameRoutes.includes(route))return "";
 return Object.entries(data).map(([lang,p])=>`<xhtml:link rel="alternate" hreflang="${lang}" href="${origin}${p.route}"/>`).join("");
}
const pairs=[[2,4],[0,1],[4,2],[3,5],[3,0],[1,5]];
const lenses=['<circle cx="10" cy="14" r="4.6"/>','<rect x="5" y="11" width="10" height="6" rx="1"/>','<ellipse cx="10" cy="14" rx="5.1" ry="3.6"/>','<path d="M4 9Q9 10 15 12Q15 19 10 18Q6 18 4 9Z"/>','<rect x="5" y="9.8" width="10" height="9" rx="1.6"/>','<path d="M5 11Q10 9 15 11Q15 19 10 19Q5 19 5 11Z"/>'];
export function draw(i,j){
 return `<svg aria-hidden="true" viewBox="0 0 32 32"><path fill="#f2c4a3" d="${Object.values(profiles)[i].outline}"/><path d="M7 10q3 -1 6 0m6 0q3 -1 6 0M16 15l-1 4h2m-4 3q3 2 6 0" fill="none" stroke="#784637" stroke-width=".5"/><circle cx="10" cy="14" r=".75"/><circle cx="22" cy="14" r=".75"/><g stroke="#24335a" stroke-width=".9" fill="var(--lens,transparent)">${lenses[j]}<g transform="translate(32 0) scale(-1 1)">${lenses[j]}</g><path d="M14.7 14q1.3-1 2.6 0" fill="none"/></g></svg>`;
}
const options=a=>a.map(x=>`<option>${x}</option>`).join("");
export function frames(lang){
 const t=data[lang],other=data[lang==="sv"?"it":"sv"];
 return `<main id="main" class="wrap frames"><p><a href="${t.shape}">${t.link}</a> · <a href="${other.route}" lang="${lang==="sv"?"it":"sv"}">${t.lang}</a></p>
 <h1>${t.title}</h1><p>${t.intro}</p>
 <form inert id="frame-form">${[t.labels,t.types,t.effects].map((a,i)=>`<label>${t.fields[i]}<select>${options(a)}</select></label>`).join("")}<button class="button primary">${t.action}</button></form>
 <div id="frame-results"><h2>${t.example}</h2>
 ${pairs.map((pair,i)=>`<section><h3>${t.labels[i]}</h3><p>${t.focus[i]}</p><div class="frames-pair">${pair.map((j,k)=>`<article><small>${k?t.second:t.first}</small>${draw(i,j)}<h4>${t.names[j]}</h4><p>${t.tips[j]}</p><button class="button" type="button" hidden>${t.choose} · ${t.names[j]}</button></article>`).join("")}</div></section>`).join("")}</div>
 <h2>${t.list}</h2><p id="frame-note" aria-live="polite"></p><p id="frame-check">${t.check}</p><p hidden id="frame-sun">${t.sun}</p><a hidden class="button primary" id="frame-save" download="face-scorecard.txt">${t.save}</a>
 <h2>${t.faq}</h2><p>${t.answer}</p><a href="${t.guide}">${t.other} →</a></main>`;
}
export async function buildFrames(dist,origin){
 for(const [lang,t] of Object.entries(data)){
  const path=join(dist,t.guide,"index.html"),html=await readFile(path,"utf8");
  if(!html.includes("</main>"))throw Error("Missing localized guide");
  await writeFile(path,html.replace("</main>",`<p class="wrap"><a href="${t.route}">${t.entry} →</a></p></main>`));
  const head=html.split("</head>")[0].replace(/<title>.*?<\/title>/,"<title>"+t.heading+" | Face Scorecard</title>")
   .replace(/<link rel="alternate"[^>]*>|<script type="application\/ld\+json">[\s\S]*?<\/script>|<noscript>[\s\S]*?<\/noscript>|<script [^>]*src="[^"]*(?:hair-guide|cut-finder)[^>]*><\/script>|<link [^>]*cut-finder[^>]*>|<meta property="og:image[^>]*>/g,"")
   .replaceAll(t.guide,t.route).replace(/(<meta (?:name="description"|property="og:description") content=")[^"]+/g,"$1"+t.desc)
   .replace(/(<meta property="og:title" content=")[^"]+/,"$1"+t.title).replace('content="article"','content="website"');
  const body=html.split("</head>")[1]
   .replaceAll('<a href="/guides/hairstyles-for-your-face-shape/" lang="en" hreflang="en-US">English</a>','<a href="/sv/glasogon-ansiktsform/" lang="sv" hreflang="sv">Svenska</a>')
   .replaceAll('href="/it/tagli-capelli-forma-del-viso/" lang="it"','href="/it/occhiali-forma-viso/" lang="it"')
   .replace(/<main\b[\s\S]*?<\/main>/,frames(lang));
  if(!body.includes('id="frame-form"'))throw Error("Missing frame selector");
  const links=origin?frameLinks(t.route,origin).replaceAll("xhtml:link","link"):"";
  await mkdir(join(dist,t.route),{recursive:true});
  await writeFile(join(dist,t.route,"index.html"),head+links+'<noscript><style>#frame-form{display:none}</style></noscript><link rel="stylesheet" href="/assets/frames.css"><script type="module" src="/assets/frames.js"></script></head>'+body);
 }
}
