import {stage} from "./invite-flow.js";
const words={
 en:["Play with portraits","Use the samples. No upload or account needed.","Guess the light","Find my photo style","Which portrait has more even light on both cheeks?","You spotted it.","Look again."," has softer shadows. Compare the cheeks, then try facing a window.","Next pair","Pick the look you like.","Even light","Side light","More room","Close crop","Circle","Square","My photo style","Compare with a friend","Share your three letters separately. The link contains no answers or photos.","Friend’s code (e.g. ABA)","Compare","Same choices","Enter three letters, A or B.","Copy invitation","Copied","Play again","Save style card","Which portrait style would you pick?","Try both rounds with a friend.","See the measurements"],
 sv:["Lek med porträtt","Använd exempelbilderna. Inget konto eller eget foto behövs.","Gissa ljuset","Hitta min bildstil","På vilken bild är ljuset jämnast på båda kinderna?","Rätt gissat!","Titta en gång till."," har mjukare skuggor. Jämför kinderna och prova sedan att vända dig mot ett fönster.","Nästa bildpar","Vilken bildstil gillar du?","Jämnt ljus","Sidoljus","Mer luft","Tät beskärning","Cirkel","Kvadrat","Min bildstil","Jämför med en vän","Skicka de tre bokstäverna separat. Länken innehåller inga svar eller foton.","Vännens kod (t.ex. ABA)","Jämför","Lika val","Ange tre bokstäver, A eller B.","Kopiera inbjudan","Kopierad","Spela igen","Spara stilkort","Vilken porträttstil väljer du?","Prova båda omgångarna med en vän.","Visa mätningarna"],
 it:["Gioca con i ritratti","Usa gli esempi. Non serve un account né una foto personale.","Indovina la luce","Trova il mio stile","In quale foto la luce sulle guance è più uniforme?","Hai indovinato!","Guarda ancora."," ha ombre più morbide. Confronta le guance, poi prova a metterti di fronte a una finestra.","Prossima coppia","Scegli lo stile che preferisci.","Luce uniforme","Luce laterale","Più spazio","Primo piano","Cerchio","Quadrato","Il mio stile","Confronta con un amico","Invia le tre lettere a parte. Il link non contiene risposte o foto.","Codice di un amico (es. ABA)","Confronta","Scelte in comune","Inserisci tre lettere, A o B.","Copia invito","Copiato","Gioca ancora","Salva la scheda","Quale stile di ritratto sceglieresti?","Prova entrambi i turni con un amico.","Vedi le misure"]
};
export function matchCount(code,other){
  return /^[AB]{3}$/.test(code)&&/^[AB]{3}$/.test(other)?[...code].filter((c,i)=>c===other[i]).length:null;
}
export function gameLink(lang,game){
  const variant=["guess","style"].includes(game)?"&utm_content="+game:"";
  return "https://facescorecard.com/"+(lang==="sv"?"sv/":lang==="it"?"it/":"")+"?utm_source=share&utm_medium=referral&utm_campaign=portrait_play"+variant+"#portrait-play";
}
export function setupPlay(useSample){
  const lang=document.documentElement.lang.slice(0,2),t=words[lang]||words.en;
  const root=document.getElementById("portrait-play");
  const area=root.querySelector(".play-area"), buttons=root.querySelectorAll("button");
  const event=(name,group=name.startsWith("guess")?"guess":"style")=>{
    if(window.fscAnalyticsAllowed===true)window.gtag?.("event","portrait_"+name,{content_group:group,language:lang,send_to:"G-98LJG0BNMW"});
  };
  let code="";
  function button(label,action,host=area){
    const b=document.createElement("button");
    b.type="button"; b.className="button secondary"; b.textContent=label;
    b.onclick=action;host.append(b);return b;
  }
  function title(text){
    const h=document.createElement("h3");
    h.tabIndex=-1;h.textContent=text;area.replaceChildren(h);h.focus();
  }
  function invite(game){
    const status=document.createElement("p");
    status.role="status";
    button(t[23],async()=>{
      const link=t[27]+" "+gameLink(lang,game);
      event("invite_copy_start",game);
      try{await navigator.clipboard.writeText(link);status.textContent=t[24];event("invite_copy",game);stage("reshare")}
      catch{
        event("invite_copy_error",game);
        const field=document.createElement("textarea");
        field.readOnly=true;field.rows=4;field.value=link;
        field.setAttribute("aria-label",t[23]);field.style.width="100%";
        field.onclick=()=>field.select();
        status.replaceChildren(field);field.focus();field.select();
      }
    });
    area.append(status);
  }
  function result(){
    event("style_complete");stage("finish");
    title(t[16]+" · "+code);
    const canvas=document.createElement("canvas"),c=canvas.getContext("2d");
    canvas.width=960;canvas.height=560;
    const labels=[...code].map((letter,i)=>t[10+2*i+Number(letter==="B")]);
    canvas.setAttribute("role","img");canvas.setAttribute("aria-label",labels.join(", "));
    c.fillStyle="#28214c";c.fillRect(0,0,960,560);
    c.fillStyle="#ffd9a5";c.font="bold 32px sans-serif";c.fillText("FACE SCORECARD   /   "+code,54,72);
    labels.forEach((label,i)=>{
      c.fillStyle=["#ffd9a5","#cfbaff","#b7efdd"][i];c.beginPath();c.arc(87,165+i*108,30,0,Math.PI*2);c.fill();
      c.fillStyle="#fff";c.font="62px Georgia";c.fillText(label,150,184+i*108,750);
    });
    c.font="30px sans-serif";c.fillText("facescorecard.com/"+(lang==="en"?"":lang+"/")+"#portrait-play",54,510);
    area.append(canvas);
    button(t[26],()=>{
      const link=document.createElement("a");link.download="portrait-style.png";link.href=canvas.toDataURL();link.click();event("style_save");
    });
    invite("style");
    const block=document.createElement("div");
    block.innerHTML='<h4>'+t[17]+'</h4><p>'+t[18]+'</p><label>'+t[19]+' <input maxlength="3" autocomplete="off" spellcheck="false"></label>';
    const status=document.createElement("p");status.role="status";
    button(t[20],()=>{
      const matches=matchCount(code,block.querySelector("input").value.trim().toUpperCase());
      status.textContent=matches===null?t[22]:t[21]+" · "+matches+" / 3";
      if(matches!==null)event("style_compare");
    },block);
    block.append(status);area.append(block);
    button(t[25],()=>buttons[1].click());
  }
  function round(style,n){
    title((n+1)+" / "+(style?3:2)+" · "+t[style?9:4]);
    const pair=document.createElement("div");pair.className="play-pair";area.append(pair);
    const even=n===0?0:1;
    for(let i=0;i<2;i++){
      const letter=i?"B":"A";
      const b=button(letter+(style?" · "+t[10+n*2+i]:""),()=>{
        if(style){code+=letter;if(n===2)result();else round(true,n+1);return;}
        for(const option of pair.children)option.disabled=true;
        const explanation=document.createElement("p");explanation.tabIndex=-1;
        explanation.textContent=t[i===even?5:6]+" "+(even?"B":"A")+t[7];
        area.append(explanation);explanation.focus();
        if(document.getElementById("report").hidden) button(t[29],()=>{
          if(!document.getElementById("report").hidden || document.getElementById("photo").disabled || !document.getElementById("photo-check").hidden) return;
          const sample=document.createElement("button");
          sample.dataset.sample=n?"play-pair":"pair";
          useSample(sample);
        });
        if(n===0)button(t[8],()=>round(false,1));
        else {event("guess_complete");stage("finish");button(t[3],()=>buttons[1].click());invite("guess");}
      },pair);
      const img=document.createElement("img");img.alt="";
      const file=style?(n===0&&i?"sidelight":"studio"):n?(i?"atlas":"atlas-shadow"):(i?"sidelight":"studio");
      img.src="/assets/"+file+".webp";
      const frame=document.createElement("span");
      if(style&&n===1&&i)img.style.transform="scale(1.45)";
      if(style&&n===2&&!i)frame.style.borderRadius="50%";
      frame.append(img);b.prepend(frame);
    }
  }
  const practice=button({en:"This week’s photo practice",it:"L’esercizio fotografico della settimana",sv:"Veckans fotoövning"}[lang],async()=>{
    const current=document.getElementById("weekly-practice");
    if(current){current.remove();practice.setAttribute("aria-expanded","false");return}
    practice.disabled=true;
    try{(await import("./photo-practice.js")).exercise(practice,lang)}
    catch{practice.textContent=({en:"Retry",it:"Riprova",sv:"Försök igen"})[lang]}
    finally{practice.disabled=false}
  },root);
  practice.id="practice-open";
  practice.setAttribute("aria-expanded","false");
  area.before(practice);
  buttons.forEach((b,i)=>b.onclick=()=>{code="";stage("play");event(i?"style_start":"guess_start");round(i===1,0)});
}
