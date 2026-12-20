// Keep the same controls, anchors and salon brief across all three length guides.
const photos = {
  round: {
    row:0, prompt:"Guarda dove si apre il riccio. Scegli una lunghezza per adattarla ai tuoi capelli.",
    tags:["Pixie riccio","Bob al mento","Ricci lunghi"],
    notes:["Il volume sale sopra le tempie. Se vuoi scoprire le guance, prova a fissare solo i lati.","I ricci incorniciano le guance. Segna l’ultimo riccio da asciutto prima di decidere dove tagliare.","Il peso scende sulle spalle. Per conservare questa linea, prova uno strato che inizi sotto il mento."],
    goals:["Incorniciare le guance","Dare slancio in verticale"],
    tests:[
      ["Capelli fini e lisci","Appoggia il bordo di un foglio sotto il mento. Se così le punte sembrano più piene, chiedi un bob compatto e prova una sola ciocca scalata davanti."],
      ["Ricci stretti","Lascia asciugare una ciocca senza tenderla. Confronta l’altezza delle punte con lo zigomo e il mento. Mostra al parrucchiere il punto che vuoi mantenere."],
      ["Onde e riga laterale","Sposta la riga di un dito. Se il primo arco finisce sulla guancia che vuoi scoprire, sposta la curva più in basso prima di accorciare."],
    ],
    faqs:[
      ["Come riconosco un viso tondo o ovale?","Con i capelli raccolti, confronta la distanza tra attaccatura e mento con la larghezza agli zigomi. Se sono simili e il mento è arrotondato, parti da qui. Se il viso è più lungo, confronta anche le proposte per l’ovale."],
      ["Quale taglio scegliere se voglio legare i capelli?","Prova una coda bassa. Tieni la ciocca vicino alla tempia tra le dita nel punto in cui vorresti tagliarla. Se quel punto non raggiunge l’elastico, tienila più lunga o prevedi una molletta."],
      ["Un caschetto al mento rende il viso più rotondo?","Un bordo pieno può mettere in evidenza la curva delle guance. Se ti piace, mantienilo. Se vuoi spostare il punto di attenzione, confrontalo con un lob alla clavicola tenendo la stessa riga."]
    ]
  },
  square: {
    row:1, prompt:"Confronta il bordo del taglio con l’angolo della mandibola. Da quale lunghezza vuoi partire?",
    tags:["Ciuffo corto","Carré netto","Onde lunghe"],
    notes:["Il ciuffo taglia la fronte in diagonale e lascia scoperta la mandibola. Provalo prima di accorciare i lati.","La linea del carré riprende quella della mandibola. Per un bordo meno netto, prova due dita più in basso.","La prima onda passa accanto alla mascella. Per cambiare l’effetto senza tagliare, alterna un lato raccolto e uno sciolto."],
    goals:["Sottolineare la mandibola","Creare un contrasto morbido"],
    tests:[
      ["Lisci e riga centrale","Tieni due cartoncini alla stessa altezza sotto le orecchie. Confronta una linea orizzontale con una che scende verso il mento. Guarda anche il profilo."],
      ["Mossi o ricci","Osserva dove l’onda gira verso l’esterno. All’angolo della mandibola ne sottolinea la larghezza. Più in basso accompagna invece il collo."],
      ["Capelli folti e raccolti","Prova la coda che usi di solito. Libera una ciocca davanti all’orecchio e poi due. Mostra quanta massa vuoi tenere davanti prima di chiedere una scalatura."],
    ],
    faqs:[
      ["Posso portare un taglio molto corto?","Sì. Per lasciare visibile l’angolo della mandibola, libera le orecchie. Se preferisci una linea curva, mantieni una ciocca mobile davanti a una tempia."],
      ["Come scelgo fra un carré e un lob senza usare la piastra?","Guarda le punte dopo un’asciugatura naturale. Se girano all’altezza della spalla, prova a fermarle appena sopra o a lasciarle scendere oltre. Scegli il punto che richiede meno ritocchi."],
      ["E se il mio obiettivo cambia con gli occhiali?","Indossali con il ciuffo sciolto. Se l’asta lo solleva, prova a portare la riga dalla parte opposta. Porta la montatura in salone per verificare la lunghezza da asciutta."]
    ]
  },
  oblong: {
    row:2, prompt:"Segui la larghezza dei capelli alle tempie e sulle guance. Scegli da quale lunghezza partire.",
    tags:["Corto e frangia","Bob mosso","Lungo scalato"],
    notes:["La frangia lascia in vista gli zigomi. Verifica se si apre da sola quando asciuga.","L’onda si allarga vicino alle guance. Provala con due ciocche appuntate appena sopra il mento.","Puoi mantenere la lunghezza e far partire la prima curva dagli zigomi. Controlla dove cade senza spazzola."]
  }
};
const lengths=["short","medium","long"];
export function lengthStudio(html,key){
  const p=photos[key];
  const intro=html.match(/<section class="lf-intro"[\s\S]*?<\/section>/)?.[0];
  const pair=intro?.match(/<figure class="hair-pair">[\s\S]*?<\/figure>/)?.[0];
  if(!pair||!p)throw Error("Missing length comparison "+key);
  const before=intro.slice(0,intro.indexOf("<h1>"));
  const h1=intro.match(/<h1>.*?<\/h1>/)[0];
  const desc=intro.match(/<\/h1>\s*(<p>.*?<\/p>)/)[1];
  const src="/assets/lookbook/cut-"+p.row+".webp";
  const hero=`${before}${h1}<p>${p.prompt}</p>
   <a href="#lunghezze" class="lf-skip">Confronta i tagli ↓</a></div>
   <div class="studio">
    <div class="studio-options">${p.tags.map((tag,i)=>`<a href="#lunghezze" data-look="${lengths[i]}" data-hint="${p.notes[i]}" ${i===1?'aria-current="true"':''}>
    <span class="studio-crop"><img fetchpriority="high" src="${src}" width="1254" height="416" alt="" style="left:-${i*100}%"></span>${tag}</a>`).join("")}</div>
    <p aria-live="polite" id="look-advice">${p.notes[1]}</p>
    <a class="button primary" id="look-go" href="#cut-finder" inert>Personalizza · ${p.tags[1]} →</a>
    <small>Tre esempi creati con IA. Non serve una foto.</small>
   </div></div></section>`;
  const detail=`<section class="wrap lf-section lf-grid">
   <div><h2>${key==="round"?"Volume in alto o ai lati?":key==="square"?"Mandibola in vista o onde laterali?":"Cosa cambia alle tempie?"}</h2>${desc}
    <a class="lf-skip" href="/it/forma-del-viso/">Che forma ha il mio viso?</a></div>${pair.replace('fetchpriority="high"','loading="lazy"')}</section>`;
  html=html.replace(intro,hero);
  // Secondary A/B study is outside the interactive controls.
  html=html.replace('</main>',detail+'</main>');
  if(p.goals){
    html=html.replace('<label>Forma del viso<select name="profile">','<label>Effetto desiderato<select name="intent"><option value="echo">'+p.goals[0]+'</option><option value="contrast">'+p.goals[1]+'</option></select></label><label hidden>Forma del viso<select name="profile">');
    html=html.replace('<section class="wrap lf-section"><h2>Una prova allo specchio</h2>',`<section class="wrap lf-section lf-read"><h2>Una prova allo specchio</h2>`)
      .replace(/(<h2>Una prova allo specchio<\/h2><p>.*?<\/p>)/,`$1<h2>Adatta il taglio ai tuoi capelli</h2>${p.tests.map(([name,tip])=>`<h3>${name}</h3><p>${tip}</p>`).join("")}
      <h2>Domande frequenti</h2>${p.faqs.map(([q,a])=>`<h3>${q}</h3><p>${a}</p>`).join("")}`)
      .replace('<a href="/it/tagli-capelli-viso-lungo/">Viso lungo', '<p><a href="/it/tagli-capelli-uomo/">Confronta sei tagli da uomo →</a></p><a href="/it/tagli-capelli-viso-lungo/">Viso lungo');
  }
  return html;
}
