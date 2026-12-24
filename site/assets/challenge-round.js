// Illustrations are the same fixed pair as on the invitation. No file input required.
const labels={
  en:["On A the light is even. On B one side is in shadow.","On A the eyes are centred. In B the face turns to the side.","Exactly!","Look at B.","Try on my photo","A","B","Face centred, evenly lit","One cheek in shadow","Features turned to the side"],
  it:["In A la luce è uniforme. In B un lato è in ombra.","In A gli occhi sono al centro. In B il viso è girato di lato.","Esatto!","Guarda B.","Prova con una mia foto","A","B","Viso centrato, luce uniforme","Una guancia in ombra","Lineamenti spostati di lato"],
  sv:["I A är ljuset jämnt. I B ligger ena sidan i skugga.","I A sitter ögonen i mitten. I B är ansiktet vänt åt sidan.","Precis!","Titta på B.","Prova med mitt foto","A","B","Ansiktet i mitten, jämnt ljus","Ena kinden i skugga","Ansiktet vänt åt sidan"]
};
export function round(note,lang,task,draw,measure){
  const t=labels[lang],angle=task==="angle";
  const row=document.createElement("div");
  row.className="guess-invite";
  note.after(row);
  for(let i=0;i<2;i++){
    const button=document.createElement("button");
    const icon=document.createElement("canvas");
    icon.width=432;icon.height=412;
    icon.setAttribute("role","img");
    icon.setAttribute("aria-label",t[i?(angle?9:8):7]);
    const ctx=icon.getContext("2d");
    if(!ctx){row.remove();return}
    ctx.translate(216,206);
    draw(ctx,i,angle);
    button.type="button";
    button.append(icon,t[5+i]);
    row.append(button);
    button.onclick=()=>{
      for(const item of row.children)item.disabled=true;
      const answer=document.createElement("p");
      answer.tabIndex=-1;
      answer.textContent=t[i?2:3]+" "+t[Number(angle)];
      const start=document.createElement("button");
      start.className="text-button";start.type="button";
      start.textContent=t[4];
      start.onclick=()=>{
        const photo=document.getElementById("photo");
        if(!photo.disabled){photo.focus();photo.click()}
      };
      row.after(answer,start);
      answer.focus({preventScroll:true});
      measure("challenge_guess_complete",task);
    };
  }
}
