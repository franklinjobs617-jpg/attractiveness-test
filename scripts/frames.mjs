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
  faq:"E se mi riconosco in due forme?",answer:"Provale entrambe e confronta lo stesso dettaglio, come il bordo superiore. Le immagini illustrano lo stile, senza misurare la taglia o simulare la prova sul tuo viso.",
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
const studio={
 sv:{
  reason:[
   ["De ovala glasen följer den mjuka linjen från tinningen till kinden.","De höga hörnen ger en tydlig kant mot det ovala ansiktet."],
   ["Den runda nederkanten upprepar kindernas kurva.","Den raka överkanten bryter av mot de rundade kinderna."],
   ["De markerade hörnen plockar upp käkens vinklar.","Smala, ovala glas ger en mjuk linje mot den kantiga käken."],
   ["De uppdragna hörnen följer bredden vid tinningarna.","En rundad nederkant drar blicken från tinningarna mot mitten."],
   ["Lyftet i hörnen följer linjen från kindbenen upp mot tinningarna.","En tunn cirkel ramar in ögat utan en extra vinkel vid kindbenet."],
   ["En låg rektangel lämnar mer av kinderna fria och betonar längden.","Ett högre, rundat glas tar mer plats på höjden och bryter den långa linjen."]
  ],
  source:"AI-bilder av samma modell per par. De visar formen, inte din passform.",
  shade:"På bilden ser du formen med klara glas. Skissen visar toningen. Kontrollera också om ljus kommer in från sidan.",
  fit:"Vad händer när du provar bågen?",problems:["Den sitter bekvämt","Den glider ned","Den lämnar tryck vid tinningarna","Den lyfter när jag ler"],
  fixes:["Jämför med en båge du trivs i. Läs en stund och titta sedan upp. Sitter bågen kvar på samma ställe?",
    "Be optikern kontrollera näsbryggan och hur skalmarna böjer sig bakom öronen. Prova även en modell med ställbara nässtöd.",
    "Prova en bredare front och jämför hur skalmarna löper förbi tinningarna. Samma glasbredd kan ge olika totalbredd.",
    "Prova ett lägre glas eller en annan näsbrygga. Le igen och se om nederkanten fortfarande följer med upp."],
  measure:"Vad betyder siffrorna på skalmen?", legend:["Glasbredd","Bryggbredd","Skalmlängd"],
  read:"Läs insidan av skalmen på en båge du redan använder. Måtten är i millimeter. 52 gäller ett glas, 18 är avståndet mellan glasen och 140 är skalmlängden. Gångjärn och kanter tillkommer, så du kan inte räkna ut hela bredden genom att bara lägga ihop talen.",
  guide:"Sex ansiktsformer, tolv bågar",photo:"Spara med bild (.png)",fail:"Bilden gick inte att spara. Välj textfilen.",
  faq:[["Vilka solglasögon passar ett runt ansikte?","Börja med en rak överkant om du vill ha kontrast. Prova sedan en rund båge i liknande bredd. Kontrollera täckningen från sidan och att bågen inte rör kinderna när du ler."],
    ["Bör bågen täcka ögonbrynen?","Det är en smakfråga. Prova två bågar med olika höjd framför samma spegel. Låt optikern kontrollera att glasen fungerar för din syn och bågens läge."],
    ["Är bågar för dam och herr olika i storlek?","Utgå från måtten på en båge som redan sitter bra. En modell i en annan kategori kan ha samma mått men en annan brygga. Prova den på näsan innan du bestämmer dig."],
    ["Hur jämför jag färger?","Behåll formen och byt bara färg. Jämför en tunn metallkant med en mörkare båge i dagsljus. Se vilken som ger den inramning du vill ha."]]
 },
 it:{
  reason:[
   ["Le lenti ovali accompagnano il passaggio morbido dalla tempia alla guancia.","Gli angoli della montatura quadrata disegnano un bordo netto sul profilo ovale."],
   ["Il bordo inferiore rotondo ripete la curva delle guance.","Il bordo superiore diritto crea un contrasto con il contorno tondo."],
   ["Gli angoli esterni richiamano la linea della mandibola.","La curva sottile delle lenti ovali crea un contrasto con la mandibola."],
   ["Le punte all’insù seguono la parte più ampia del viso, vicino alle tempie.","Il bordo arrotondato in basso sposta l’attenzione dalle tempie al centro del viso."],
   ["Le punte risalgono dagli zigomi verso le tempie seguendone la direzione.","Un cerchio sottile incornicia l’occhio senza aggiungere angoli vicino agli zigomi."],
   ["Un rettangolo basso lascia scoperte le guance e mette in risalto la lunghezza.","La lente più alta occupa più spazio tra sopracciglio e guancia e interrompe la linea verticale."]
  ],
  source:"Immagini create con IA, stesso modello per ogni coppia. Mostrano la forma, non la vestibilità.",
  shade:"Le foto mostrano lenti chiare. Nel disegno vedi la tinta. Controlla anche quanta luce entra dai lati.",
  fit:"Cosa succede durante la prova?",problems:["La montatura è comoda","Scivola sul naso","Stringe alle tempie","Si solleva quando sorrido"],
  fixes:["Confrontala con un paio che porti volentieri. Leggi qualche riga e poi alza lo sguardo. È rimasta allo stesso punto?",
    "Chiedi di verificare l’appoggio sul naso e la curva delle aste dietro le orecchie. Prova anche un modello con naselli regolabili.",
    "Prova un frontale più largo e controlla il percorso delle aste. Due occhiali con la stessa larghezza delle lenti possono avere larghezze totali diverse.",
    "Prova lenti meno alte o un ponte con un appoggio diverso. Sorridi di nuovo e controlla se il bordo si muove insieme alle guance."],
  measure:"Come leggere le misure sull’asta",legend:["Calibro","Ponte","Lunghezza asta"],
  read:"Guarda all’interno dell’asta di un paio comodo. Le misure sono in millimetri. 52 è la larghezza di una lente, 18 la distanza fra le lenti e 140 la lunghezza dell’asta. La somma non dà la larghezza del frontale, che comprende anche bordi e cerniere.",
  guide:"Sei forme del viso, dodici montature",photo:"Salva con esempio (.png)",fail:"Immagine non disponibile. Salva la lista in formato testo.",
  faq:[["Quali occhiali da sole scegliere per un viso tondo?","Prova una linea superiore dritta per creare contrasto, poi una rotonda di larghezza simile. Guarda di lato e sorridi per controllare copertura e spazio sugli zigomi."],
    ["La montatura deve coprire le sopracciglia?","Dipende dall’effetto che desideri. Confronta due altezze allo stesso specchio e chiedi all’ottico di controllare la posizione delle lenti per la tua prescrizione."],
    ["Come scegliere fra modelli da uomo e da donna?","Parti dalle misure di un paio che ti sta bene. A parità di calibro possono cambiare ponte e larghezza del frontale. Valuta il punto di appoggio sul naso prima dell’etichetta della collezione."],
    ["Meglio una montatura chiara o scura?","Tieni ferma la forma e cambia solo il colore. Alla luce del giorno confronta un profilo metallico sottile con un bordo scuro. Scegli quanto vuoi far risaltare la montatura."]]
 }
};
export function frames(lang){
 const t=data[lang],s=studio[lang],other=data[lang==="sv"?"it":"sv"];
 const photo=(i,k)=>`<span class="fr-photo"><img src="/assets/lookbook/frame-${i}.webp" alt="${t.labels[i]} · ${t.names[pairs[i][k]]}" width="1024" height="510" ${i?'loading="lazy"':'fetchpriority="high"'} style="left:-${100*k}%"></span>`;
 return `<main id="main" class="wrap frames"><div class="fr-layout">
 <div><div class="fr-links"><a href="${t.shape}">${t.link}</a> · <a href="${other.route}" lang="${lang==="sv"?"it":"sv"}">${t.lang}</a></div>
 <h1>${t.title}</h1><p>${t.intro}</p>
 <form inert id="frame-form">${[t.labels,t.types,t.effects].map((a,i)=>`<label>${t.fields[i]}<select>${options(a)}</select></label>`).join("")}<button class="button primary">${t.action} ↓</button></form></div>
 <div id="frame-results"><h2>${t.labels[0]} · ${t.types[0]}</h2>
 <button id="frame-zoom" type="button" aria-pressed="false" disabled>${lang==="sv"?"Förstora bågarna":"Ingrandisci le montature"}</button>
 ${pairs.map((pair,i)=>`<section><h3>${t.labels[i]}</h3><p>${t.focus[i]}</p><div class="frames-pair">${pair.map((j,k)=>`<article>${photo(i,k)}<small>${k?t.second:t.first}</small><h4>${t.names[j]}</h4><p>${t.tips[j]}</p>${draw(i,j)}<button class="button" type="button" disabled aria-pressed="${k===0}">${t.choose} · ${t.names[j]}</button><span hidden class="fr-why">${s.reason[i][k]}</span></article>`).join("")}</div></section>`).join("")}
 <p id="frame-reason">${s.reason[0][0]}</p><p id="frame-shade" hidden>${s.shade}</p><p class="fr-source">${s.source}</p></div></div>
 <div class="fr-summary"><div><h2>${t.list}</h2><p id="frame-note" aria-live="polite"></p><p id="frame-check">${t.check}</p><p hidden id="frame-sun">${t.sun}</p></div>
 <div><label>${s.fit}<select id="frame-fit" disabled>${s.problems.map((v,i)=>`<option data-tip="${s.fixes[i]}">${v}</option>`).join("")}</select></label>
 <p id="frame-fix" aria-live="polite">${s.fixes[0]}</p>
 <a hidden class="button primary" id="frame-save" download="face-scorecard.txt">${t.save}</a> <button class="button" id="frame-image" hidden data-error="${s.fail}">${s.photo}</button><p role="status" id="frame-status"></p></div></div>
 <div class="fr-size"><div><h2>${s.measure}</h2><p>${s.read}</p></div>
 <div class="fr-ruler">${s.legend.map((n,i)=>`<div><b>${[52,18,140][i]}</b>${n}</div>`).join("")}</div></div>
 <h2>${s.guide}</h2><div class="fr-index">${pairs.map((pair,i)=>`<a href="#frame-results" data-shape="${i}"><span class="fr-thumb"><img src="/assets/lookbook/index.webp" width="350" height="1044" loading="lazy" alt="" style="top:-${i*100}%"></span><strong>${t.labels[i]} →</strong>${pair.map(j=>t.names[j]).join(" / ")}</a>`).join("")}</div>
 <div class="fr-faq"><h2>${lang==="sv"?"Vanliga frågor":"Domande frequenti"}</h2>${[[t.faq,t.answer],...s.faq].map(([q,a])=>`<h3>${q}</h3><p>${a}</p>`).join("")}<a href="${t.guide}">${t.other} →</a></div></main>`;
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
  await writeFile(join(dist,t.route,"index.html"),head+links+'<noscript><style>#frame-form,#frame-zoom,.frames-pair button,#frame-reason,.fr-summary label{display:none!important}#frame-results section:nth-of-type(n+2){display:block!important}#frame-results section h3{display:block!important}</style></noscript><link rel="stylesheet" href="/assets/frames.css?v=392"><script type="module" src="/assets/frames.js?v=392"></script></head>'+body);
 }
}
