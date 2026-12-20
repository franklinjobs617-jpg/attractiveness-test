const page=document.querySelector(".barber");
const id=key=>document.getElementById("bb-"+key);
const figures=[...page.querySelectorAll("[data-example]")];
const tabs=[...page.querySelectorAll(".bb-switch button")];
const [side,time]=page.querySelectorAll("select");
const sides=[
 ["Manteniamo la sfumatura bassa.","Lasciamo i lati pieni a forbice.",
  "Vorrei i lati corti ma con un passaggio morbido.","Lasciamo le onde sulle tempie.",
  "Mi piace la sfumatura alta dell’esempio.","Lasciamo i ricci pieni sui lati."],
 "Rispetto al taglio scelto, sui lati vorrei una sfumatura bassa vicino alle orecchie.",
 "Ai lati vorrei una sfumatura alta verso le tempie, anche se cambia la forma dell’esempio.",
 "Per i lati preferisco le forbici, senza macchinetta."
];
const mornings=["Lascio asciugare i capelli all’aria. Controlliamo la forma senza piega.",
 "Ho cinque minuti al mattino. Mi mostri come sistemarli con le dita?",
 "Uso phon e spazzola. Mi fai vedere in che direzione asciugare il ciuffo?"];
const track=action=>{
 if(window.fscAnalyticsAllowed===true&&!document.querySelector('meta[name="robots"][content*="noindex"]'))
   window.gtag?.("event","barber_"+action,{send_to:"G-98LJG0BNMW",content_group:"it_barber",tool_id:"barber"});
};
let group=0,style=0,saveURL,brief;
function draw(){
 const figure=figures[group];
 figures.forEach((el,i)=>{
  el.hidden=i!==group;
  tabs[i].setAttribute("aria-pressed",String(i===group));
 });
 const picks=[...figure.querySelectorAll("button")];
 picks.forEach((el,i)=>el.setAttribute("aria-pressed",String(style===i)));
 id("cue").textContent=figure.dataset.cue;
 id("title").textContent=picks[style].querySelector("strong").textContent;
 const edge=side.selectedIndex?sides[side.selectedIndex]:sides[0][group*2+style];
 id("text").textContent=[picks[style].dataset.line,edge,mornings[time.selectedIndex]].join(" ");
 brief=id("title").textContent+"\n"+id("text").textContent;
 if(saveURL) URL.revokeObjectURL(saveURL);
 saveURL=URL.createObjectURL(new Blob([brief],{type:"text/plain;charset=utf-8"}));
 id("save").href=saveURL;
 id("status").textContent="";
 page.dispatchEvent(new CustomEvent("barber-pair",{detail:group}));
}
tabs.forEach((el,i)=>el.onclick=()=>{group=i;draw();track("texture")});
figures.forEach(fig=>fig.querySelectorAll("button").forEach((el,i)=>{
 el.inert=false;
 el.onclick=()=>{style=i;draw();track("style")};
}));
id("settings").onchange=()=>{draw();track("customize")};
page.querySelector('a[href="#scheda"]').onclick=()=>track("brief");
id("copy").onclick=async()=>{
 const current=brief;
 try{
  await navigator.clipboard.writeText(current);
  if(current===brief)id("status").textContent="Scheda copiata.";
  track("copy");
 }catch{
  const range=document.createRange();
  range.selectNodeContents(id("text"));
  const selection=getSelection();selection.removeAllRanges();selection.addRange(range);
  id("status").textContent="Copia il testo selezionato oppure salva il file.";
 }
};
id("save").onclick=()=>track("save");
draw();
id("copy").disabled=false;
id("settings").inert=false;
page.querySelector(".bb-switch").inert=false;
