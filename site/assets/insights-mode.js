const copy = {
  en:["Photo insights","See photo insights","The test stays on this device. Only an optional AI review (18+) sends two smaller photos through Cloudflare to OpenAI after confirmation.","Hide scores","Show scores","You’ve tried several photos. Light and angle can change a reading. It’s fine to stop here.","Clear and finish"],
  sv:["Om bilden","Visa bildanalysen","Testet körs på din enhet. Bara om du är minst 18 år och godkänner en frivillig AI-granskning skickas två förminskade bilder via Cloudflare till OpenAI.","Dölj poängen","Visa poängen","Du har provat flera bilder. Ljus och vinkel påverkar mätningen. Du kan avsluta här.","Rensa och avsluta"],
  it:["Analisi della foto","Vedi l’analisi della foto","Il test avviene sul dispositivo. Solo se hai almeno 18 anni e confermi la revisione IA facoltativa, due foto ridotte passano tramite Cloudflare a OpenAI.","Nascondi i voti","Mostra i voti","Hai già provato diverse foto. Luce e angolazione possono cambiare le misure. Puoi fermarti qui.","Cancella e termina"]
};
let count=0, title, refresh;
export function setupInsights(check) {
  const t=copy[document.documentElement.lang.slice(0,2)]||copy.en;
  const byId=id=>document.getElementById(id);
  const privacy=document.createElement("p");
  privacy.textContent=t[2];
  check.closest(".photo-respect").append(privacy);
  const toggle=document.createElement("button"), keep=byId("keep-photo"), heading=byId("result-heading");
  const original=keep.textContent;
  toggle.type="button";
  toggle.className="text-button insights-toggle";
  heading.after(toggle);
  const rest=document.createElement("aside"), end=document.createElement("button");
  rest.hidden=true;
  rest.className="rest-note";
  rest.textContent=t[5]+" ";
  end.type="button";
  end.className="text-button";
  end.textContent=t[6];
  end.onclick=()=>byId("remove").click();
  rest.append(end);
  byId("quality").after(rest);
  refresh=(kind)=>{
    if(kind) {
      title=heading.textContent;
      rest.hidden=kind!=="photo" || ++count<3;
    }
    byId("report").classList.toggle("no-score",check.checked);
    keep.textContent=check.checked?t[1]:original;
    if(title) heading.textContent=check.checked?t[0]:title;
    toggle.textContent=t[check.checked?4:3];
  };
  check.onchange=()=>refresh();
  toggle.onclick=()=>{ check.checked=!check.checked; refresh(); };
  refresh();
}
export function updateInsights(kind){ refresh?.(kind); }
