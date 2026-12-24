// Illustrative outlines for straight spans measured by hand, not the landmark model.
// Each row is forehead, jaw and hairline-to-chin length relative to cheek width,
// followed by an optional outline cue. Distances are not probabilities.
const examples={
  oval:[.94,.84,1.30,"soft"],round:[.95,.92,1.09,"soft"],square:[.99,.99,1.10,"angled"],
  oblong:[.98,.93,1.42,"angled"],heart:[1.06,.75,1.23,"taper"],diamond:[.83,.79,1.24,"taper"]
};
export function compareSpans(spans,cue=""){
  if(!Array.isArray(spans)||spans.length!==4)return {error:"input"};
  const values=spans.map(v=>{
    const text=String(v).trim();
    return /^\d{1,5}([.,]\d{1,4})?$/.test(text)?Number(text.replace(",",".")):NaN;
  });
  const bad=values.findIndex(v=>!(v>0));
  if(bad!==-1)return {error:"input",bad};
  const [forehead,cheek,jaw,length]=values;
  const f=forehead/cheek,j=jaw/cheek,l=length/cheek;
  if(f<.55||f>1.45||j<.45||j>1.4||l<.8||l>2)return {error:"units"};
  const scores=Object.entries(examples).map(([id,[a,b,c,hint]])=>({
    id,d:Math.abs(f-a)+Math.abs(j-b)+Math.abs(l-c)*.85+(cue&&cue!==hint ? .105 : 0)
  })).sort((a,b)=>a.d-b.d);
  if(scores[0].d>.43)return {error:"uncertain"};
  return {ratio:l,tie:scores[1].d-scores[0].d<.08,ids:scores.slice(0,2).map(s=>s.id)};
}
const copy={
  en:{
    lead:"Use one unit. Measure the jaw straight from corner to corner and the length from hairline to chin. These numbers stay on this page.",
    jaw:"Jaw outline (optional)",cues:["Not sure","Rounded","Angular","Tapers to a point"],
    compare:"Compare two outlines",sample:"Try an example",clear:"Clear",close:"Close and clear",
    input:"Enter four positive numbers, for example 13.5.",units:"Check that all spans use the same unit and that the jaw is measured straight across.",
    uncertain:"No close match. Check the endpoints using the drawing below. You can also compare the six outlines by eye.",
    note:"Length ÷ cheek width",tie:"Close call. Check your jaw in a mirror and measure again.",
    intro:"Compare these two starting points. The sketches use rough proportions, not a definitive classification.",
    atlas:"See outline",example:"Example",why:{oval:"Look for a gradual taper from the cheeks to a curved jaw.",round:"Compare the length and width, then look for a continuous curve.",square:"Look for similar widths and distinct jaw corners.",oblong:"Look for extra length with fairly parallel sides.",heart:"Compare a broader forehead with a narrower chin.",diamond:"Check whether the cheeks are widest, with a narrower jaw and forehead."}
  },
  it:{
    lead:"Usa la stessa unità. Misura la mandibola in linea retta da un angolo all’altro e la lunghezza dall’attaccatura dei capelli al mento. I valori restano su questa pagina.",
    jaw:"Linea della mandibola (facoltativa)",cues:["Non saprei","Arrotondata","Spigolosa","Si restringe a punta"],
    compare:"Confronta due profili",sample:"Prova un esempio",clear:"Azzera",close:"Chiudi e azzera",
    input:"Inserisci quattro numeri positivi, ad esempio 13,5.",units:"Controlla l’unità di misura e misura la mandibola in linea retta tra i due angoli.",
    uncertain:"Nessun profilo vicino. Ricontrolla i punti nel disegno qui sotto o confronta a occhio le sei forme.",
    note:"Lunghezza ÷ larghezza degli zigomi",tie:"I due profili sono vicini. Osserva la mandibola allo specchio e ripeti le misure.",
    intro:"Confronta queste due forme. Le proporzioni sono indicative, non danno una classificazione definitiva.",
    atlas:"Vedi il profilo",example:"Esempio",frames:"Scegli la forma del viso per confrontare le montature",
    why:{oval:"Dagli zigomi il contorno si restringe gradualmente verso una mandibola curva.",round:"Confronta lunghezza e larghezza e cerca una curva continua.",square:"Cerca larghezze simili e angoli della mandibola definiti.",oblong:"Osserva se il viso è lungo e i lati quasi paralleli.",heart:"Confronta la fronte più larga con il mento stretto.",diamond:"Verifica se gli zigomi sono più larghi di fronte e mandibola."}
  },
  sv:{
    lead:"Använd samma enhet. Mät rakt mellan käkvinklarna och från hårfästet till hakan. Måtten stannar på den här sidan.",
    jaw:"Käklinje (valfritt)",cues:["Osäker","Rundad","Kantig","Smalnar av mot en spets"],
    compare:"Jämför två former",sample:"Prova ett exempel",clear:"Rensa",close:"Stäng och rensa",
    input:"Ange fyra positiva tal, till exempel 13,5.",units:"Kontrollera att du använder samma enhet och mäter rakt mellan käkvinklarna.",
    uncertain:"Ingen tydlig träff. Kontrollera mätpunkterna i bilden nedan eller jämför de sex formerna i spegeln.",
    note:"Längd ÷ bredd över kindbenen",tie:"Former som ligger nära varandra. Titta på käken i spegeln och mät igen.",
    intro:"Börja med att jämföra de här två formerna. Proportionerna ger en fingervisning, inget exakt svar.",
    atlas:"Se formen",example:"Exempel",frames:"Välj din ansiktsform och jämför glasögonbågar",
    why:{oval:"Se om konturen smalnar av mjukt från kindbenen mot en rundad käke.",round:"Jämför längd och bredd och leta efter en jämn kurva.",square:"Leta efter liknande bredder och tydliga käkvinklar.",oblong:"Se om ansiktet är längre med nästan parallella sidor.",heart:"Jämför den bredare pannan med den smalare hakan.",diamond:"Se om kindbenen är bredare än både panna och käke."}
  }
};

export function openManual(open,name,decorate){
  const lang=document.documentElement.lang.slice(0,2),t=copy[lang];
  const report=action=>{
    if(window.fscAnalyticsAllowed!==true||document.querySelector('meta[name="robots"][content*="noindex"]'))return;
    try{window.gtag?.("event","shape_manual_"+action,{send_to:"G-98LJG0BNMW",tool_id:"face_shape_detector",language:lang})}catch{}
  };
  const root=document.createElement("div");
  root.id="span-check";
  const add=(parent,tag,text="")=>{
    const el=document.createElement(tag);el.textContent=text;parent.append(el);return el;
  };
  add(root,"style",[
    "#span-check{margin:20px 0;padding:clamp(12px,3vw,26px);background:#f2f5e9;color:#253829;border:1px solid #b6c5a6;border-radius:16px;max-width:800px;overflow-wrap:anywhere}",
    "#span-check p{margin:6px 0 16px;font-size:16px;line-height:1.45}",
    "#span-check .sp-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(212px,100%),1fr));gap:14px;margin:12px 0}",
    "#span-check label{display:flex;flex-direction:column;justify-content:space-between;gap:6px;font-size:15px;font-weight:650}",
    "#span-check :is(input,select){width:100%;min-width:0;min-height:46px;border:1px solid #849272;border-radius:8px;background:white;color:#223b25;padding:9px;font:inherit;font-weight:400;font-size:17px}",
    "#span-check [aria-invalid=true]{border-color:#9c3d26}#span-check [role=alert]{color:#8b351f}",
    "#span-check button{min-height:46px;margin:8px 8px 0 0;border:1px solid #446042;border-radius:9px;background:white;color:#22432d;padding:8px 12px;cursor:pointer;font:inherit;font-weight:650;white-space:normal}",
    "#span-check button:first-child{background:#274e3b;color:white}",
    "#span-check article{background:white;border-radius:12px;padding:16px;border:1px solid #d2d9c8}",
    "#span-check img{display:block;margin:0 auto 10px;border-radius:50%}#span-check a{display:block;padding:9px 0;color:#234d39;text-decoration:underline}",
    "#span-check [tabindex]{scroll-margin-top:90px}#span-check :focus-visible{outline:3px solid #7048a4;outline-offset:2px}"
  ].join(""));
  add(root,"p",t.lead);
  const group=add(root,"div");group.className="sp-grid";
  const inputs=[...document.querySelectorAll("#measure-face-shape .shape-manual-steps li strong")].map((title,i)=>{
    const field=add(add(group,"label",(i+1)+" · "+title.textContent),"input");
    field.inputMode="decimal";field.autocomplete="off";field.maxLength=10;
    field.setAttribute("aria-describedby","span-error");
    field.onkeydown=e=>{if(e.key==="Enter"&&!e.isComposing){e.preventDefault();run()}};
    return field;
  });
  const select=add(add(root,"label",t.jaw),"select");
  t.cues.forEach((label,i)=>add(select,"option",label).value=["","soft","angled","taper"][i]);
  const error=add(root,"div");error.id="span-error";error.role="alert";
  const controls=add(root,"div"),result=add(root,"div");
  result.tabIndex=-1;
  const button=(label,action)=>{
    const b=add(controls,"button",label);b.type="button";b.onclick=action;
  };
  let example=false;
  function invalidate(){
    error.textContent="";result.replaceChildren();example=false;
    inputs.forEach(el=>el.removeAttribute("aria-invalid"));
  }
  function clear(){
    invalidate();inputs.forEach(el=>el.value="");select.value="";
  }
  function run(){
    const sample=example;
    invalidate();example=sample;
    const match=compareSpans(inputs.map(el=>el.value),select.value);
    if(match.error){
      error.textContent=t[match.error];
      const el=inputs[match.bad??0];
      if(match.bad!==undefined)el.setAttribute("aria-invalid","true");
      el.focus();report("error");return;
    }
    const ratio=match.ratio.toLocaleString(lang,{maximumFractionDigits:2});
    add(result,"p",(sample?t.example+" · ":"")+t.note+" ≈ "+ratio);
    add(result,"strong",t.intro);
    if(match.tie)add(result,"p",t.tie);
    const cards=add(result,"div");cards.className="sp-grid";
    for(const key of match.ids){
      const box=add(cards,"article"),image=add(box,"img");
      image.width=image.height=112;image.alt="";image.src="/assets/shape-atlas/"+key+".webp";
      add(box,"strong",name(key));
      add(box,"p",t.why[key]);
      const atlas=add(box,"a",t.atlas+" · "+name(key));atlas.href="#shape-"+key;
      const hair=add(box,"a");
      decorate(hair,key,"/guides/hairstyles-for-your-face-shape/#");
      hair.onclick=()=>report("hair");
    }
    if(t.frames){
      const frames=add(result,"a",t.frames);
      frames.href=(lang==="sv"?"/sv/glasogon-ansiktsform/":"/it/occhiali-forma-viso/")+"#frame-form";
      frames.onclick=()=>report("frames");
    }
    result.focus();result.scrollIntoView({block:"start"});
    report(sample?"sample":"complete");
  }
  root.addEventListener("input",invalidate);
  button(t.compare,run);
  button(t.sample,()=>{
    [13,14,12,18].forEach((v,i)=>inputs[i].value=String(v));
    select.value="soft";example=true;run();
  });
  button(t.clear,()=>{clear();inputs[0].focus()});
  function close(){
    clear();root.remove();open.hidden=false;
    window.removeEventListener("pagehide",close);
  }
  button(t.close,()=>{close();open.focus()});
  window.addEventListener("pagehide",close,{once:true});
  open.after(root);open.disabled=false;open.hidden=true;
  inputs[0].focus();report("start");
}
