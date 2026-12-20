import {lengthDrawing} from "./long-face.mjs";

export const shapeCuts = [
  {
    key:"round", label:"tondo", anchor:"Tagli di capelli per viso tondo",
    description:"Confronta un pixie, un caschetto e ricci lunghi sul viso tondo. Scegli lunghezza, frangia e tempo per la piega e salva tre idee, una alla volta.",
    intro:"Dove vuoi più volume? Per mettere in risalto le guance, lascia che i ricci si aprano agli zigomi. Se preferisci uno slancio verticale, prova un corto più pieno in alto o porta la prima onda sotto il mento.",
    a:"Ricci corti", b:"Ricci lunghi",
    compare:"Segui la curva più larga dei ricci. In A è sopra le tempie, in B scende sotto il mento.",
    cuts:[
      ["Pixie riccio","Lascia una ciocca più lunga in cima e controlla che i lati non si gonfino quando si asciugano. Chiedi una prova senza spazzola."],
      ["Caschetto al mento","Ripiega le punte verso l’interno, poi verso l’esterno. Se vuoi scoprire una guancia, sposta la riga di un dito e guarda come cade il ciuffo."],
      ["Ricci lunghi","Scegli un riccio vicino al viso e segna dove arriva da asciutto. Una scalatura bassa conserva il peso e lascia il movimento sulle spalle."]
    ],
    test:"Raccogli i capelli ai lati con due mollette. Poi libera una ciocca per lato all’altezza degli zigomi. Quale delle due versioni ti piace di più? Indica quel punto al parrucchiere.",
    faq:[["Posso portare una frangia piena?","Sì. Una linea orizzontale incornicia le guance. Se vuoi anche scoprire la fronte, prova una frangia a tendina che si apra al centro."],["Come scelgo un taglio corto da uomo?","Prova a sollevare il ciuffo con le dita. Se preferisci i lati pieni, chiedi una sfumatura bassa a forbice e confrontala con la lunghezza sopra le orecchie."]]
  },
  {
    key:"square", label:"quadrato", anchor:"Tagli per il viso quadrato",
    description:"Confronta la linea di un carré con onde morbide sul viso quadrato. Scegli dove far cadere le punte e prepara una scheda da mostrare in salone.",
    intro:"Parti dalla mandibola. Un carré che finisce all’angolo della mascella ne riprende la linea. Per creare un contrasto, prova punte mosse un paio di dita più in basso o un ciuffo diagonale.",
    a:"Ciuffo laterale", b:"Onde morbide",
    compare:"In A il contorno della mandibola rimane visibile. In B le onde attraversano la stessa linea senza fermarsi all’angolo.",
    cuts:[
      ["Corto con ciuffo","Porta il ciuffo verso una tempia. Lascia scoperto un orecchio per vedere la linea della mandibola e controlla il profilo prima di accorciare la nuca."],
      ["Carré grafico o lob","Appoggia un pettine orizzontale al mento, poi abbassalo di due dita. Scegli il primo bordo per una linea netta, il secondo per lasciare spazio a una piega mossa."],
      ["Lungo con onde","Prova ciocche anteriori di due lunghezze, una allo zigomo e l’altra sotto il mento. Se leghi spesso i capelli, verifica che arrivino dietro le orecchie."]
    ],
    test:"Con i capelli sciolti, porta le punte dietro il collo e ferma la parte davanti al mento. Poi lascia scendere un lato fino alla clavicola. Guarda dove finisce la linea del taglio quando sorridi.",
    faq:[["Meglio una frangia dritta o a tendina?","La prima fa eco alla mandibola. La seconda si apre verso le tempie e crea una diagonale. Segui la direzione naturale dei capelli se vuoi evitare la piastra."],["Come distinguo un viso quadrato da uno rettangolare?","Entrambi possono avere angoli evidenti. Se la distanza tra fronte e mento prevale sulla larghezza, confronta anche le idee per un viso lungo. Le due guide si possono usare insieme."]]
  }
].map(p=>({...p,source:"/guides/hairstyles-for-your-face-shape/",route:"/it/tagli-capelli-viso-"+p.label+"/",title:"Tagli di capelli per viso "+p.label+": corti, medi e lunghi | Face Scorecard"}));

export function shapePage(p,template){
  const sizes=["short","medium","long"];
  const form=template.replace(/<label>Forma del viso.*?<\/label>/,'<label>Forma del viso<select name="profile"><option value="'+p.key+'">'+p.label+'</option></select></label>')
    .replace(/<p>Non conosci la forma.*?<\/p>/,'<p>Per cambiare forma, <a href="/it/tagli-capelli-forma-del-viso/">apri la guida completa</a>.</p>');
  if(form.includes("{{profiles}}")) throw Error("Missing fixed profile");
  return `<main id="main" class="outline-page hair-guide long-face">
  <section class="lf-intro" id="${p.key}"><div class="wrap lf-grid">
  <div><p class="outline-breadcrumb"><a href="/it/">Inizio</a> / <a href="/it/tagli-capelli-forma-del-viso/">Tagli per forma del viso</a></p>
  <h1>Tagli di capelli per <em>viso ${p.label}</em></h1><p>${p.intro}</p>
  <a class="button primary" href="#lunghezze">Scegli la lunghezza</a><a class="lf-skip" href="/it/forma-del-viso/">Che forma ha il mio viso?</a></div>
  <figure class="hair-pair"><img width="722" height="360" fetchpriority="high" src="/assets/haircuts/${p.key}.webp" alt="Stesso viso con due tagli: ${p.a} e ${p.b}">
  <div class="hair-pair-labels"><span>A · ${p.a}</span><span>B · ${p.b}</span></div><figcaption>${p.compare} Illustrazione generata con IA.</figcaption></figure></div></section>
  <section class="wrap lf-section" id="lunghezze"><h2>Corti, medi o lunghi?</h2><div class="lf-cards">${p.cuts.map(([title,desc],i)=>`<article>${lengthDrawing(sizes[i],p.key)}<h3>${title}</h3><p>${desc}</p><a href="#cut-finder" data-length="${sizes[i]}" hidden>Prova i ${["corti","medi","lunghi"][i]} →</a></article>`).join("")}</div></section>
  ${form}
  <section class="wrap lf-section"><h2>Una prova allo specchio</h2><p>${p.test}</p>
  ${p.faq.map(([q,a])=>`<h3>${q}</h3><p>${a}</p>`).join("")}
  <a href="/it/tagli-capelli-viso-lungo/">Viso lungo</a> · ${shapeCuts.filter(x=>x.key!==p.key).map(x=>`<a href="${x.route}">Viso ${x.label}</a>`).join("")}</section></main>`;
}
