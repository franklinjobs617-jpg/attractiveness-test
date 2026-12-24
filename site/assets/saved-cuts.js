const labels={
  en:{
    title:"My haircut shortlist",note:"Save the options only in this browser. Photos and text are left out. Reopening a cut replaces your current selections.",
    empty:"Pick a cut and save it here.",save:"Save",replace:"Replace",load:"Use",remove:"Delete",clear:"Delete both",done:"Saved on this device.",removed:"Removed.",edit:"Change the options above to try another cut.",
    failed:"Storage is unavailable. Copy your brief instead.",close:"Close",same:"These plans match. Change one option to see the difference.",different:"Highlighted choices differ.",need:"Choose a cut first."
  },
  it:{
    title:"I miei due tagli",note:"Salvi solo le opzioni in questo browser. Foto e testo libero restano esclusi. Riaprendo una scheda sostituisci le scelte attuali.",
    empty:"Scegli un taglio e salvalo qui.",save:"Salva",replace:"Sostituisci",load:"Usa",remove:"Elimina",clear:"Elimina entrambi",done:"Salvato su questo dispositivo.",removed:"Eliminato.",edit:"Modifica le opzioni sopra per provare un altro taglio.",
    failed:"Memoria non disponibile. Copia o scarica la scheda.",close:"Chiudi",same:"Le schede coincidono. Cambia un’opzione per vedere la differenza.",different:"Le opzioni diverse sono evidenziate.",need:"Prima scegli un taglio."
  },
  sv:{
    title:"Mina två frisyrer",note:"Bara valen sparas i den här webbläsaren. Foton och fritext sparas inte. En sparad frisyr ersätter dina nuvarande val när du öppnar den.",
    empty:"Välj en frisyr och spara den här.",save:"Spara",replace:"Ersätt",load:"Använd",remove:"Ta bort",clear:"Ta bort båda",done:"Sparat på den här enheten.",removed:"Borttaget.",edit:"Ändra valen ovan för att prova en annan frisyr.",
    failed:"Det går inte att spara här. Kopiera eller ladda ner texten.",close:"Stäng",same:"Förslagen är lika. Ändra ett val för att se skillnaden.",different:"Skillnaderna är markerade.",need:"Välj först en frisyr."
  }
};
export function validSlot(slot,counts){
  return Array.isArray(slot)&&slot.length===counts.length&&
    slot.every((v,i)=>Number.isInteger(v)&&v>=0&&v<counts[i]);
}
export function show({lang,key,anchor,fields,extra=[],choice=()=>[],title,restore,ready=()=>true,valid=()=>true,track,onChange}){
  const t=labels[lang],counts=[...fields.map(el=>el.options.length),...extra];
  const safe=slot=>validSlot(slot,counts)&&valid(slot);
  let slots=[null,null];
  try{
    const stored=JSON.parse(localStorage.getItem(key));
    if(Array.isArray(stored)&&stored.length===2)slots=stored.map(s=>safe(s)?s:null);
  }catch{}
  const root=document.createElement("div");
  root.id="cut-plans";root.tabIndex=-1;
  function add(parent,tag,text=""){
    const node=document.createElement(tag);node.textContent=text;parent.append(node);return node;
  }
  add(root,"style",[
    "#cut-plans{grid-column:1/-1;min-width:0;max-width:100%;padding:clamp(12px,2vw,24px);background:#eff3e8;color:#223829;border:1px solid #bdcbb3;border-radius:18px;scroll-margin-top:80px;overflow-wrap:anywhere}",
    "#cut-plans strong{display:block;font-size:19px;line-height:1.25}#cut-plans p{font-size:15px;line-height:1.5;margin:8px 0 12px}",
    "#cut-plans .pair{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(min(218px,100%),1fr))}",
    "#cut-plans .slot{background:white;border-radius:14px;padding:14px;border:1px solid #d7decf;min-width:0}",
    "#cut-plans .slot span{display:inline-block;margin:4px 4px 0 0;border-radius:6px;padding:4px 7px;color:#344437;background:#eff3ee;font:500 14px/1.25 system-ui}",
    "#cut-plans .slot span.diff{background:#ffe5b8;color:#653606;border-bottom:2px solid #ce893a}",
    "#cut-plans button{cursor:pointer;min-height:44px;background:white;color:#224733;font:650 15px/1.25 system-ui;white-space:normal;border:1px solid #84977d;padding:8px 10px;border-radius:9px;margin:8px 6px 0 0}",
    "#cut-plans .slot button:first-of-type{background:#224733;color:white}#cut-plans button:focus-visible{outline:3px solid #5337a3;outline-offset:2px}",
    "#cut-plans [role=status]{font-weight:600}#cut-plans [role=status]:empty{display:none}"
  ].join(""));
  add(root,"strong",t.title);
  add(root,"p",t.note);
  const status=add(root,"p");status.role="status";
  const body=add(root,"div");
  function button(parent,label,fn){
    const b=add(parent,"button",label);b.type="button";b.onclick=fn;
  }
  function write(next,saving){
    try{
      if(next.some(Boolean))localStorage.setItem(key,JSON.stringify(next));
      else localStorage.removeItem(key);
    }catch{status.textContent=t.failed;return}
    slots=next;onChange();paint();
    status.textContent=saving?t.done+" "+t.edit:t.removed;
    root.focus({preventScroll:true});
    track(saving?"save":"delete");
    if(saving&&slots.every(Boolean)&&String(slots[0])!==String(slots[1]))track("compare");
  }
  function paint(){
    body.replaceChildren();
    const both=slots.every(Boolean);
    if(both)add(body,"p",String(slots[0])===String(slots[1])?t.same:t.different);
    const row=add(body,"div");row.className="pair";
    slots.forEach((slot,i)=>{
      const letter=i?"B":"A",cell=add(row,"div"),other=slots[1-i];
      cell.className="slot";
      const options=slot?.map((v,j)=>fields[j]?.options[v]?.value);
      const heading=slot?title(slot,options):"";
      const headingNode=add(cell,"strong",letter+(heading?" · "+heading:""));
      if(both && extra.length && slot.slice(fields.length).some((x,k)=>x!==other[fields.length+k])){
        headingNode.style.textDecoration="underline #ce893a 2px";
      }
      if(slot){
        const tags=add(cell,"p");
        fields.forEach((el,j)=>{
          const chip=add(tags,"span",el.options[slot[j]].text);
          if(other&&slot[j]!==other[j])chip.className="diff";
        });
        button(cell,t.load+" "+letter,()=>{
          fields.forEach((el,j)=>el.selectedIndex=slot[j]);
          root.remove();restore(slot);track("restore");
        });
      }else add(cell,"p",t.empty);
      if(ready())button(cell,(slot?t.replace:t.save)+" "+letter,()=>{
        const current=[...fields.map(el=>el.selectedIndex),...choice()];
        if(!ready()||!safe(current)){status.textContent=t.need;return}
        const next=slots.slice();next[i]=current;write(next,true);
      });
      if(slot)button(cell,t.remove+" "+letter,()=>{
        const next=slots.slice();next[i]=null;write(next,false);
      });
    });
    if(both)button(body,t.clear,()=>write([null,null],false));
    button(body,t.close,()=>{root.remove();anchor.focus()});
  }
  paint();anchor.after(root);root.focus();return root;
}
