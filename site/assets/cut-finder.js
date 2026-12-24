const sv = globalThis.document?.documentElement?.lang === "sv";
const localCopy = sv ? (await import("./locale/sv-hair.js?v=398")).svHair : null;
// The three columns explore perimeter, movement and parting at the chosen length.
const cuts = {
  short: ["Corto pieno", "Pixie scalato", "Corto con riga laterale"],
  medium: ["Caschetto pieno", "Taglio scalato alle spalle", "Lob con riga laterale"],
  long: ["Lungo pari", "Lungo a strati", "Lungo con riga laterale"],
};
const profiles = {
  oval: ["un bordo netto incornicia il viso", "ciocche mobili alle tempie danno ampiezza", "una riga decentrata mette in risalto uno zigomo"],
  round: ["un contorno pulito lascia visibile la mandibola", "il movimento in alto crea una linea verticale", "la diagonale rompe la simmetria ai lati delle guance"],
  square: ["una linea definita riprende gli angoli della mandibola", "le punte mosse creano un contrasto morbido con la mandibola", "il volume su un lato porta lo sguardo verso gli occhi"],
  oblong: ["il peso ai lati dà ampiezza al profilo", "il movimento vicino alle guance distribuisce il volume in orizzontale", "una riga bassa sposta il volume dalla sommità alle tempie"],
  heart: ["la pienezza verso la nuca dà peso alla parte bassa del taglio", "ciocche leggere alle tempie lasciano spazio agli zigomi", "una riga morbida disegna una diagonale sulla fronte"],
  diamond: ["un contorno pieno vicino alle orecchie accompagna gli zigomi", "il movimento alle tempie aggiunge ampiezza sopra gli zigomi", "la riga laterale lascia scoperto uno zigomo"],
};
const textures = {
  straight: ["Verifica il bordo sui capelli asciutti: sui lisci si vede ogni gradino.", "Mantieni piene le punte quando scali.", "Segui la direzione naturale delle radici per la riga."],
  wavy: ["Lascia che l’ultima onda si chiuda prima del bordo.", "Fai partire gli strati dove l’onda si piega.", "Prova la riga da entrambi i lati senza spazzolare le onde."],
  curly: ["Controlla la lunghezza a riccio asciutto.", "Distribuisci il volume per gruppi di ricci, senza stirarli.", "Lascia cadere i ricci lungo la loro separazione naturale."],
  coily: ["Definisci il perimetro senza tendere le spirali.", "Valuta il ritiro di ogni sezione prima di scalarla.", "Segna la riga sui capelli asciutti e controlla il volume laterale."],
};
const routines = {
  air: "Vorrei che il taglio tenesse la forma senza phon. Proviamo come cade senza spazzola.",
  quick: "Ho al massimo cinque minuti per la piega. Mi mostri un solo gesto per sistemarlo?",
  styled: "Posso dedicare almeno dieci minuti alla piega. Mi mostri come dirigere il phon?",
};
const fringes = {
  yes: "Vorrei una frangia: decidiamo la lunghezza da asciutta.",
  no: "Niente frangia: lasciamo la fronte libera.",
  maybe: "Prima di tagliare la frangia, simuliamola con una ciocca.",
};
const finishes = {
  any: ["Scegliamo insieme la linea sulla nuca.", "Lasciamo movimento intorno al viso.", "Proviamo il lato della riga prima di tagliare."],
  man: ["Vorrei un perimetro definito e la nuca naturale.", "Vorrei una scalatura laterale a forbice.", "Vorrei una riga morbida senza rasatura."],
  woman: ["Preferisco un contorno morbido sulle orecchie.", "Vorrei ciocche leggere davanti.", "Preferisco una riga poco marcata."],
};
const goals = {
  width: {
    short: ["Mantieni piene le tempie.", "Apri gli strati sopra le orecchie.", "Dirigi il ciuffo verso una tempia."],
    medium: ["Prova il bordo al mento.", "Porta la prima curva agli zigomi.", "Fai aprire il lato più pieno vicino alla guancia."],
    long: ["Lascia le punte piene e piega i lati verso l’esterno.", "Fai partire il movimento dagli zigomi.", "Porta un’onda verso la guancia sul lato più folto."],
  },
  line: {
    short: ["Scopri le orecchie con un contorno netto.", "Concentra gli strati sulla sommità.", "Pettina il ciuffo in diagonale verso l’alto."],
    medium: ["Porta il bordo alle clavicole.", "Inizia a scalare sotto il mento.", "Lascia cadere la ciocca laterale oltre la mandibola."],
    long: ["Segui una linea continua sotto le spalle.", "Inizia a scalare sotto la mandibola.", "Segui la linea del collo con la ciocca più lunga."],
  },
};
const italianCopy = {cuts, profiles, textures, finishes, fringes, routines};
export function ideas({profile, size, texture, routine, fringe, style, goal, intent}, copy = localCopy || italianCopy) {
  const {cuts, profiles, textures, finishes, fringes, routines} = copy;
  const fringeNotes = profile === "round" && size === "short" ? copy.shortRoundFringes?.[fringe] : null;
  // Prefer a finish the visitor can maintain. Shape is an aesthetic cue, not a rating.
  const rank = routine === "air" ? [3,0,1] : routine === "styled" ? [0,3,1] : [1,0,2];
  if (texture === "curly" || texture === "coily" || texture === "wavy") rank[1] += 2;
  else rank[0] += 1;
  if (fringe === "no") rank[2] += 2;
  if (profile === "round" || profile === "square") rank[2] += 1;
  if (profile === "oblong" || profile === "heart") rank[0] += 1;
  if (goal === "line") rank[size === "short" ? 1 : 0] += 3;
  const reasons = {
    round:{
      echo:["il contorno pieno accompagna la curva delle guance","gli strati creano un punto di volume vicino agli zigomi","la riga laterale porta una ciocca lungo il profilo della guancia"],
      contrast:["un bordo regolare evita di allargare il taglio agli zigomi","gli strati spostano il volume sopra o sotto le guance","la riga spostata lascia visibile un lato del viso"]
    },
    square:{
      echo:["il bordo definito richiama la linea della mandibola","gli strati portano lo sguardo verso l’angolo della mascella","la riga asimmetrica mette in luce un lato della mandibola"],
      contrast:["le punte arrotondate fanno da contrappunto alla mandibola","il movimento attraversa la linea della mascella","la diagonale alla tempia spezza il parallelismo con la mandibola"]
    }
  };
  const wishes = {
    round:{echo:["Lasciamo pienezza davanti alle orecchie.","Proviamo la prima curva allo zigomo.","Seguiamo la curva della guancia con la ciocca laterale."],contrast:["Teniamo il volume più in alto che ai lati.","Spostiamo il volume lontano dalle guance.","Creiamo una diagonale che scopra una guancia."]},
    square:{echo:["Riprendiamo l’inclinazione della mandibola nel contorno del taglio.","Lasciamo la curva più ampia vicino alla mandibola.","Scopriamo l’angolo della mandibola su un lato."],contrast:["Arrotondiamo le punte intorno al viso.","Evitiamo che l’onda si fermi proprio sull’angolo.","Proviamo una diagonale morbida sulla tempia."]}
  };
  if(intent)rank[intent==="echo"?0:1]+=4;
  const order = [0,1,2].sort((a,b) => rank[b] - rank[a]);
  return order.map(i => ({
    title: cuts[size][i],
    why: intent ? reasons[profile][intent][i] : goal === "line" ? ["il bordo continuo sottolinea la linea del taglio", "il movimento segue la direzione verticale", "la diagonale accompagna il profilo"][i] : profiles[profile][i],
    advice: (intent ? wishes[profile][intent][i]+" " : "") + (goal ? goals[goal][size][i] + " " : "") + textures[texture][i],
    finish: finishes[style][i],
    ...(fringeNotes && { fringeLine: fringeNotes[i] }),
    note: [fringeNotes?.[i] ?? fringes[fringe], routines[routine]].join(" "),
  }));
}

function track(action) {
  if (window.fscAnalyticsAllowed !== true || document.querySelector('meta[name="robots"][content*="noindex"]')) return false;
  try {
    if (typeof window.gtag !== "function") return false;
    window.gtag("event", "hairstyle_" + action, {send_to:"G-98LJG0BNMW", tool_id:"hairstyle_finder", content_group:sv ? "sv_hair" : "it_hair"});
    return true;
  } catch { return false; }
}

function initFinder() {
  const get = id => document.getElementById("cut-" + id);
  const form = get("options");
  const shape = form.elements.profile;
  const looks = [...document.querySelectorAll("[data-look]")];
  const go=document.getElementById("look-go");
  function showLook(){
    for(const link of looks){
      if(link.dataset.look===form.elements.size.value){
        link.setAttribute("aria-current","true");
        document.getElementById("look-advice").textContent=link.dataset.hint;
        go.textContent="Personalizza · "+link.textContent.trim()+" →";
      } else link.removeAttribute("aria-current");
    }
  }
  if(looks.length){
    go.inert=false;
    looks.forEach(link=>link.addEventListener("click",event=>{
      event.preventDefault();
      form.elements.size.value=link.dataset.look;
      form.elements.size.dispatchEvent(new Event("change",{bubbles:true}));
      track("length_pick");
    }));
    form.elements.size.addEventListener("change",showLook);
    showLook();
  }
  const png=document.createElement("button");
  png.type="button";png.id="cut-image";png.className="button";
  png.textContent=sv?"Spara med exempelbild (.png)":"Salva con esempio (.png)";
  get("download").after(" ",png);

  const result = get("result");
  const cta = document.querySelector('.hair-hero a[href="#hair-shapes"]');
  if (cta) {
    cta.href = "#cut-finder";
    cta.textContent = sv ? "Hitta din frisyr" : "Trova il tuo taglio";
  }
  for (const link of document.querySelectorAll("[data-length]")) {
    link.hidden = false;
    link.addEventListener("click", () => {
      form.elements.size.value = link.dataset.length;
      form.elements.size.dispatchEvent(new Event("change", {bubbles:true}));
      track("length_pick");
    });
  }
  get("finder").hidden = false;
  form.querySelector("button").disabled = false;
  const applyShape = key => {
    if (shape.options.length===1 || form.elements.goal || !Object.hasOwn(profiles, key)) return;
    shape.value = key;
    result.hidden = true;
  };
  // Preserve the existing links from the photo tool and the guide’s named anchors.
  for (const section of document.querySelectorAll(".hair-shape")) {
    const entry = document.createElement("a");
    entry.href = "#cut-finder";
    entry.className = "button primary cut-entry";
    entry.textContent = sv ? "Få tre frisyrförslag" : "Personalizza tre tagli per questo viso";
    entry.addEventListener("click", () => applyShape(section.id));
    section.querySelector(".hair-start-brief").before(entry, document.createElement("br"));
  }
  applyShape(location.hash.slice(1));
  window.addEventListener("hashchange", () => applyShape(location.hash.slice(1)));
  const query = new URLSearchParams(location.search);
  if (query.get("utm_source") === "share" && query.get("utm_medium") === "referral" && query.get("utm_campaign") === (sv ? "haircut_sv" : "haircut_it")) {
    if (!track("return")) window.addEventListener("fsc-measure-ready", () => track("return"), {once:true});
  }
  let started = false;
  function start() {
    if (!started) started = track("finder_start");
  }
  form.addEventListener("change", () => { start(); result.hidden = true; });
  const compareFringe = sv && document.querySelector("#round .short-fringe");
  const switches = [];
  if (compareFringe) {
    compareFringe.querySelector(".fringe-hint").hidden = false;
    for (const button of compareFringe.querySelectorAll("[data-round-fringe]")) {
      const fringe = button.dataset.roundFringe;
      button.addEventListener("click", () => {
        shape.value = "round";
        form.elements.size.value = "short";
        form.elements.fringe.value = fringe;
        track("fringe_open");
        form.requestSubmit();
      });
      button.hidden = false;
      const change = document.createElement("button");
      change.type = "button";
      change.className = "button fringe-switch";
      change.textContent = fringe === "yes" ? "Jämför med lugg" : "Jämför utan lugg";
      change.addEventListener("click", () => {
        const selected = get("list").querySelector('[aria-pressed="true"] strong').textContent;
        form.elements.fringe.value = fringe;
        render(selected);
        track("fringe_compare");
      });
      switches.push({ change, fringe });
      get("list").before(change);
    }
  }
  let file;
  form.addEventListener("submit", event => {
    event.preventDefault();
    start();
    render();
    track("finder_complete");
  });
  function render(keepTitle, restored) {
    const values = Object.fromEntries(new FormData(form));
    for (const {change, fringe} of switches) {
      change.hidden = values.profile !== "round" || values.size !== "short" || values.fringe === fringe;
    }
    const label = key => form.elements[key].selectedOptions[0].text;
    const list = get("list");
    list.replaceChildren();
    get("title").textContent = sv ? "Tre frisyrförslag · " + label("profile") + " ansiktsform" : "Tre idee per un viso " + label("profile").toLowerCase();
    get("tip").textContent = sv ? label("size") + " hår · " + label("texture") + " · " + label("fringe") + ". Välj ett förslag för att uppdatera texten till frisören." : (values.goal ? label("goal") + " · " : "") + "Capelli " + label("texture").toLowerCase() + " · " + label("fringe") + " · " + label("routine") + ". Scegli una proposta per aggiornare la scheda.";
    get("pair").replaceChildren((looks.length ? document.querySelector(".lf-section .hair-pair") : document.getElementById(values.profile).querySelector(".hair-pair")).cloneNode(true));
    get("compare").open = false;
    function select(button, cut) {
      for (const card of list.children) {
        const active = card === button;
        card.setAttribute("aria-pressed", String(active));
        card.lastElementChild.textContent = sv ? (active ? "✓ Ditt val" : "Välj frisyren") : active ? "✓ Nella scheda" : "Scegli questo taglio";
      }
      const text = sv ? "Jag vill prova ”" + cut.title + "” eftersom " + cut.why + ". Jag har " +
        label("texture").toLowerCase() + " hår. " + cut.advice + " " + cut.finish + " " + cut.note :
        "Vorrei provare un taglio di questo tipo: " + cut.title + ". Mi interessa perché " + cut.why +
        ". Ho i capelli " + label("texture").toLowerCase() + ". " + cut.advice + " " + cut.finish + " " + cut.note;
      png.onclick=async()=>{
        const index=looks.findIndex(l=>l.dataset.look===values.size);
        const image=index>=0?looks[index].querySelector("img"):get("pair").querySelector("img");
        try{
          const {saveVisual}=await import("./visual-note.js?v=392");
          await saveVisual({image,index:Math.max(0,index),columns:index>=0?3:1,heading:cut.title,
            caption:sv?"AI-bilder som visar två silhuetter. Se texten för ditt val.":index>=0?"Esempio IA di lunghezza. Per i dettagli segui la scheda.":"Due profili illustrativi (IA). Per il taglio segui la scheda.",
            body:text,name:"face-scorecard"});
          track("save");
        }catch{get("status").textContent=sv?"Bilden kunde inte sparas. Spara texten i stället.":"Immagine non disponibile. Salva il testo della scheda."}
      };
      get("text").textContent = text;
      get("status").textContent = "";
      if (file) URL.revokeObjectURL(file);
      file = URL.createObjectURL(new Blob([text], {type:"text/plain;charset=utf-8"}));
      get("download").href = file;
    }
    const choices = ideas(values);
    for (const cut of choices) {
      const button = document.createElement("button");
      button.type = "button";
      for (const [tag, text] of [["strong",cut.title],["span",(sv ? "Så påverkas formen: " : "Perché funziona: ") + cut.why + "."],["span",cut.advice + " " + cut.finish],["strong",""]]) {
        const node = document.createElement(tag);
        node.textContent = text;
        button.append(node);
      }
      if (cut.fringeLine) {
        const request = document.createElement("span");
        request.textContent = "”" + cut.fringeLine + "”";
        button.lastElementChild.before(request);
      }
      button.addEventListener("click", () => { select(button, cut); track("style_select"); });
      list.append(button);
    }
    const index = restored ?? Math.max(0, choices.findIndex(cut => cut.title === keepTitle));
    select(list.children[index], choices[index]);
    result.hidden = false;
    get("title").focus();
    if (compareFringe && values.profile === "round" && values.size === "short") {
      get("title").scrollIntoView({block:"start"});
    }
  }
  const fields=[...form.querySelectorAll("select")];
  import("./plan-entry.js").then(({offerPlans})=>offerPlans({
    tool:"hairstyle_finder",anchor:get("status").parentElement,resume:form,fields,extra:[3],
    valid:slot=>Boolean(shape.options[slot[fields.indexOf(shape)]].value),
    ready:()=>!result.hidden,
    choice:()=>[[...get("list").children].findIndex(b=>b.getAttribute("aria-pressed")==="true")],
    title:(slot,values)=>ideas(Object.fromEntries(fields.map((el,i)=>[el.name,values[i]])))[slot.at(-1)].title,
    restore:slot=>{if(looks.length)showLook();render(undefined,slot.at(-1))}
  })).catch(()=>{}); // The existing finder and exports work even if optional assets fail.
  get("compare").addEventListener("toggle", e => { if (e.target.open) track("compare"); });
  get("download").addEventListener("click", () => track("save"));
  const invite = "Che taglio sceglieresti? Trova tre idee su Face Scorecard. https://facescorecard.com/it/tagli-capelli-forma-del-viso/?utm_source=share&utm_medium=referral&utm_campaign=haircut_it#cut-finder";
  const swedishInvite = "Vilken frisyr skulle du välja? Få tre egna förslag på Face Scorecard. https://facescorecard.com/sv/frisyr-efter-ansiktsform/?utm_source=share&utm_medium=referral&utm_campaign=haircut_sv#cut-finder";
  async function copy(isInvite) {
    const status = get(isInvite ? "sent" : "status");
    const text = isInvite ? (sv ? swedishInvite : invite) : get("text").textContent;
    try {
      await navigator.clipboard.writeText(text);
      status.textContent = sv ? (isInvite ? "Inbjudan kopierad." : "Förslaget kopierat.") : isInvite ? "Invito copiato." : "Scheda copiata.";
      track(isInvite ? "invite" : "copy");
    } catch {
      if (isInvite) {
        const box = get("message");
        box.value = text;
        box.hidden = false;
        box.focus();
        box.select();
      } else {
        window.getSelection().selectAllChildren(get("text"));
      }
      status.textContent = sv ? "Texten är markerad. Välj Kopiera på din enhet." : "Testo selezionato. Usa il comando Copia del dispositivo.";
    }
  }
  get("invite").onclick = () => copy(true);
  get("copy").onclick = () => copy(false);
  get("vote").onclick = () => {
    const ok = track("tryon_interest");
    get("voted").textContent = sv ? (ok ? "Tack! Ditt svar ligger i kö för statistik." : "Svaret skickades inte. Analys är avstängd eller inte tillgänglig.") : ok ? "Grazie! Risposta in coda per le statistiche." : "Risposta non inviata. Analisi disattivata o non disponibile.";
    get("vote").disabled = ok;
  };
}
if (typeof document !== "undefined" && document.getElementById("cut-finder")) initFinder();
