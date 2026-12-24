// Compare threshold crossings only. A change within a band is not evidence of improvement.
const labels={
  en:["Your next shot","Try this change","What changed from A to B?","Lighting","Eye detail","Angle","Framing","Thumbnail","Check","Clear","Fewer issues flagged in B","More issues flagged in B","Some checks cleared, others need attention","Same checks flagged","Both photos passed these checks","Check the small preview. If the edges cut into your face, leave more space around it.","See the plan"],
  sv:["Nästa bild","Prova ändringen","Vad ändrades från A till B?","Ljus","Skärpa vid ögonen","Vinkel","Utsnitt","Miniatyr","Kontrollera","OK","Färre anmärkningar i B","Fler anmärkningar i B","Vissa problem försvann, andra tillkom","Samma saker behöver ses över","Båda bilderna klarade kontrollerna","Titta på miniatyren. Lämna mer utrymme runt ansiktet om något skärs bort.","Visa tipsen"],
  it:["Il prossimo scatto","Prova questa modifica","Che cosa cambia da A a B?","Luce","Nitidezza degli occhi","Angolo","Inquadratura","Miniatura","Da verificare","OK","Meno problemi nella foto B","Più problemi nella foto B","Alcuni problemi sono risolti, altri sono emersi","Restano gli stessi problemi","Entrambe le foto superano questi controlli","Guarda la miniatura. Se il viso è tagliato, lascia più spazio intorno.","Vedi i consigli"]
};
export function flags(c,risk){
  return [c.shadow,!c.detail,c.turned||c.tilted,c.tight,risk];
}
export function change(a,b){
  const better=a.some((flag,i)=>flag&&!b[i]);
  const worse=b.some((flag,i)=>flag&&!a[i]);
  return better && worse ? 12 : better ? 10 : worse ? 11 : b.some(Boolean) ? 13 : 14;
}
export function retakePlan(){
  const t=labels[document.documentElement.lang.slice(0,2)]||labels.en;
  const by=id=>document.getElementById(id);
  const jump=document.createElement("button");
  jump.type="button";
  jump.className="text-button";
  jump.textContent=t[16];
  jump.onclick=()=>{
    by("shot-heading").tabIndex=-1;
    by("shot-heading").focus({preventScroll:true});
    by("shot-heading").scrollIntoView({block:"center"});
  };
  by("quality").after(jump);
  let saving;
  const panel=document.createElement("section");
  panel.className="retake-delta";
  by("compare-heading").after(panel);
  function paint(rows,active,own,issue) {
    saving??=import("./photo-practice.js").then(m=>m.addRetake(document.documentElement.lang.slice(0,2))).catch(()=>{saving=null});
    panel.replaceChildren();
    panel.hidden=rows.length!==2;
    if(!panel.hidden){
      const h=document.createElement("h3"),summary=document.createElement("strong");
      h.textContent=t[2];
      summary.textContent=t[change(...rows)];
      panel.append(h,summary);
      rows[0].forEach((a,i)=>{
        const b=rows[1][i],row=document.createElement("div"),value=document.createElement("span");
        value.textContent="A: "+t[a?8:9]+" → B: "+t[b?8:9];
        row.append(t[3+i],value);
        if(a!==b)row.className=b?"review":"resolved";
        panel.append(row);
      });
    }
    if(issue==="ready" && rows[active][4]) by("shot-action").textContent=t[15];
    if(own && (issue!=="ready"||rows[active][4])) by("shot-compare").textContent=t[1];
    by("shot-heading").textContent=t[0]+" · "+by("shot-heading").textContent;
  }
  return {paint,clear(){panel.replaceChildren();panel.hidden=true}};
}
