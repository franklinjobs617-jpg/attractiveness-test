// Separate search intent: choose a reference cut and specify the details for a barber.
export const barber = {
  route: "/it/tagli-capelli-uomo/",
  source: "/guides/hairstyles-for-your-face-shape/",
  title: "Tagli capelli uomo: 6 idee e una scheda per il barbiere | Face Scorecard",
  description: "Confronta tagli da uomo corti e medi su capelli lisci, mossi e ricci. Scegli sfumatura, ciuffo e tempo di styling e salva cosa dire al barbiere.",
};

export const examples = [
  {
    label:"Lisci", image:"barber", offset:0, alt:"Capelli lisci con frangia corta e sfumatura bassa a sinistra, riga centrale e lati pieni a destra",
    names:["French crop","Riga centrale"],
    notes:["Ciuffo corto in avanti","Ciocche aperte ai lati"],
    requests:["Vorrei un French crop con frangia corta e irregolare. Prima di accorciarla, controlliamo come cade sulla fronte asciutta.",
      "Vorrei tenere il ciuffo abbastanza lungo da aprirlo al centro. Proviamo la riga nel punto in cui i capelli si separano da soli."],
    cue:"Se il ciuffo si alza da solo, prova a dividerlo prima di chiedere una frangia corta. La riga può anche essere leggermente decentrata."
  },
  {
    label:"Mossi", image:"oblong", alt:"Capelli mossi corti sulla fronte e più lunghi sopra le orecchie sullo stesso modello",
    names:["Corto mosso","Medio scalato"],
    notes:["Onde sulla fronte","Volume alle tempie"],
    requests:["Vorrei un corto mosso che lasci un’onda intera sulla fronte. Controlliamo la lunghezza senza tirare la ciocca.",
      "Vorrei un medio scalato che mantenga il movimento alle tempie. Lasciamo un po’ di peso sulle punte per non farle aprire troppo."],
    cue:"Bagna una ciocca, poi lasciala asciugare senza pettinarla. Per conservare l’onda mostra al barbiere dove vuoi che finisca la prima curva."
  },
  {
    label:"Ricci", image:"barber", offset:1, alt:"Ricci corti con sfumatura alta a sinistra e ricci più lunghi con contorno arrotondato a destra",
    names:["Riccio corto","Riccio pieno"],
    notes:["Stacco sulle tempie","Sagoma arrotondata"],
    requests:["Vorrei ricci corti e definiti sopra, con il contorno pulito. Controlliamo quanto si ritirano i ricci da asciutti prima di accorciare ancora.",
      "Vorrei mantenere un profilo arrotondato e il volume dei ricci. Regoliamo le punte a piccoli passi e ricontrolliamo la forma da asciutta."],
    cue:"Indica l’altezza del volume con la mano. Una sfumatura alta scopre le tempie, mentre il taglio a forbice lascia più piena la zona sopra l’orecchio."
  }
];
const options = labels => labels.map(x=>`<option>${x}</option>`).join("");
export function barberPage(){
  return `<main id="main" class="barber">
  <section class="bb-intro"><div class="wrap bb-layout">
    <div class="bb-brief">
      <a class="bb-back" href="/it/tagli-capelli-forma-del-viso/">← Tagli per forma del viso</a>
      <h1>Tagli di capelli <em>da uomo</em></h1>
      <p>Confronta due tagli sullo stesso viso e scegli cosa dire al barbiere.</p>
      <div class="bb-switch" role="group" aria-label="Tipo di capelli" inert>${examples.map((x,i)=>`<button type="button" aria-pressed="${i===0}">${x.label}</button>`).join("")}</div>
    </div>
    <div class="bb-gallery">${examples.map((p,i)=>`
      <figure data-example="${i}" data-cue="${p.cue}" ${i?"hidden":""}>
        <div class="bb-picture ${p.offset?"bb-low":""}"><img width="${p.image==="barber"?1254:722}" height="${p.image==="barber"?1254:360}" src="/assets/haircuts/${p.image}.webp" alt="${p.alt}" ${i?"loading=\"lazy\"":"fetchpriority=\"high\""}></div>
        <div class="bb-picks">${p.names.map((name,k)=>`<button type="button" data-line="${p.requests[k]}" aria-pressed="${k===0}" inert><b>${"AB"[k]}</b><span><strong>${name}</strong><small>${p.notes[k]}</small></span></button>`).join("")}</div>
        <figcaption>Esempi generati con IA · Nessuna foto richiesta</figcaption>
      </figure>`).join("")}</div>
    <div class="bb-actions"><a class="button primary" href="#scheda">Prepara la scheda ↓</a><a href="#confronto">Confronta le sfumature</a></div>
  </div></section>
  <div class="wrap bb-content">
    <section id="sondaggio" aria-labelledby="vote-title" hidden>
      <div class="vote-copy">
        <p class="bb-kicker">A o B? · Solo esempi illustrativi</p>
        <h2 id="vote-title">Chiedi agli amici</h2>
        <p id="vote-hint">Invia le due immagini di esempio e scopri quale taglio preferiscono.</p>
        <p id="vote-pair"></p>
        <div class="bb-actions"><button class="button primary" id="vote-create">Crea un sondaggio</button>
          <button class="button primary" id="vote-share" hidden>Condividi</button>
          <button class="button secondary" id="vote-copy" hidden>Copia il link</button>
          <button class="button secondary" id="vote-refresh" hidden>Aggiorna voti</button>
        </div>
        <input type="text" id="vote-link" aria-label="Link al sondaggio" readonly hidden>
        <p id="vote-status" role="status"></p>
        <small>Chi ha il link può votare e vedere i totali per 7 giorni. Nessuna foto personale, scheda o nome. Il browser può ricordare che hai votato. <a href="/it/privacy/#hair-votes">Privacy</a></small>
      </div>
      <div id="vote-box" hidden>
        <div id="vote-picture"></div>
        <div id="vote-options" class="bb-picks"><button data-vote="a"></button><button data-vote="b"></button></div>
        <p id="vote-totals" aria-live="polite"></p>
        <div class="vote-bar" aria-hidden="true"><span></span></div>
        <small id="vote-expiry"></small>
        <a href="#main" id="vote-again">Crea un altro sondaggio →</a>
      </div>
    </section>
    <section id="scheda"><div>
      <p class="bb-kicker">La tua scelta</p><h2>Cosa dire al barbiere</h2>
      <p id="bb-cue">${examples[0].cue}</p>
      <form id="bb-settings" inert>
        <label>Ai lati<select>${options(["Come nell’esempio","Sfumatura bassa","Sfumatura alta","Solo forbici"])}</select></label>
        <label>Ogni mattina<select>${options(["Asciugo all’aria","Ho 5 minuti","Uso il phon e la spazzola"])}</select></label>
      </form>
    </div>
    <div class="bb-note"><p class="bb-kicker">Da mostrare in salone</p>
      <div aria-live="polite" aria-atomic="true"><h3 id="bb-title">French crop</h3><p id="bb-text">${examples[0].requests[0]}</p></div>
      <div class="bb-actions"><button type="button" class="button primary" id="bb-copy" disabled>Copia la scheda</button><a id="bb-save" download="taglio-uomo.txt" class="button secondary">Salva .txt</a></div><p role="status" id="bb-status"></p>
    </div></section>
    <section id="confronto"><h2>Sfumatura bassa, alta o a forbice?</h2>
    <p>Indica due cose diverse: dove deve iniziare il passaggio e quanto corto vuoi il punto più corto. Puoi chiedere una sfumatura alta senza arrivare a pelle.</p>
    <div class="bb-cards">
    ${[["Bassa","Vicino all’orecchio","Resta più peso alle tempie. Chiedi di alzare il passaggio solo dopo aver visto il primo lato."],
    ["Alta","Verso la tempia","Il contrasto con la parte superiore si nota di più. Chiedi di vedere anche il profilo e la nuca."],
    ["A forbice","Contorno più pieno","Per conservare movimento sui lati, indica se vuoi coprire la punta dell’orecchio. La ricrescita avrà uno stacco meno evidente."]].map(([h,a,d],i)=>`<article>
    <svg viewBox="0 0 160 94" aria-hidden="true"><defs><linearGradient id="fade${i}" x2="0" y2="1"><stop offset=".18" stop-color="#27372e"/><stop offset="1" stop-color="${i===2?"#495a4b":"#dfb396"}"/></linearGradient></defs>
    <path fill="#efc6a5" d="M43 88L46 69Q22 21 68 12Q104 4 111 32L114 46L121 57L114 60Q115 82 94 77L94 88Z"/>
    <path fill="#27372e" d="M44 71Q17 31 43 16L38 14Q80 -7 118 14L110 33L87 33L74 55Z"/>
    <path fill="url(#fade${i})" d="M39 27Q65 15 91 28L83 61L45 72Z"/>
    <path fill="#efc6a5" stroke="#bd8864" d="M79 55Q62 43 68 60Q74 70 79 55Z"/>
    <path stroke="#95451b" stroke-width="2" stroke-dasharray="4 3" d="M18 ${[55,34,66][i]}H93"/></svg>
    <h3>${h}</h3><strong>${a}</strong><p>${d}</p></article>`).join("")}
    </div></section>
    <section><h2>Domande prima del taglio</h2>
    <h3>Come scelgo fra capelli corti e medi?</h3><p>Prova a tirare indietro solo i lati. Se vuoi ancora portare i capelli dietro le orecchie, mostra dove devono arrivare da asciutti. Se preferisci scoprirle, parti dal corto e decidi quanto tenere sopra.</p>
    <h3>Quale taglio scegliere in base al viso?</h3><p>Per un <a href="/it/tagli-capelli-viso-tondo/">viso tondo</a> confronta volume in alto e sui lati. Per un <a href="/it/tagli-capelli-viso-quadrato/">viso quadrato</a> osserva la linea del ciuffo rispetto alla mandibola. Per un <a href="/it/tagli-capelli-viso-lungo/">viso lungo</a> prova una frangia morbida. Sono possibilità, non regole.</p>
    <h3>Come evito che il barbiere tagli troppo?</h3><p>Mostra con le dita la lunghezza da lasciare, non quella da togliere. Porta una foto del profilo oltre a quella frontale e chiedi una pausa per controllare la prima ciocca.</p>
    <a href="/it/forma-del-viso/">Scopri la forma del tuo viso →</a></section>
  </div></main>`;
}
