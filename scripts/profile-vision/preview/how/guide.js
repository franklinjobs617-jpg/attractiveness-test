const tour=document.getElementById("photo-walkthrough");
const player=tour.querySelector("video");
const steps=Array.from(tour.querySelectorAll("button[data-sec]"));
const current=()=>{
  const step=steps.filter(x=>Number(x.dataset.sec)<=player.currentTime+.03).at(-1);
  for(const b of steps){
    if(b===step)b.setAttribute("aria-current","step");
    else b.removeAttribute("aria-current");
  }
};
player.addEventListener("timeupdate",current);
player.addEventListener("seeked",current);
const error=tour.querySelector(".tour-state");
let pending=0;
for(const step of steps)step.addEventListener("click",async()=>{
  const id=++pending;
  error.textContent="";
  const seek=()=>{if(id===pending)player.currentTime=Number(step.dataset.sec);};
  if(player.readyState>=1)seek();
  else player.addEventListener("loadedmetadata",seek,{once:true});
  const r=player.getBoundingClientRect();
  if(r.top<0||r.bottom>innerHeight)player.scrollIntoView({block:"center"});
  try{await player.play();}
  catch{if(pending===id)error.textContent=document.documentElement.lang==="it"?
    "Avvia il video dal lettore o leggi i passaggi qui sotto.":"Press play on the video or read the steps below.";}
});
document.addEventListener("click",e=>{
  if(e.target.closest("[data-open-profile],[data-sample],#photo-start"))player.pause();
});

const cover=tour.querySelector(".tour-play");
cover.hidden=false;
player.controls=false;
function reveal(){
  cover.hidden=true;
  player.controls=true;
}
player.addEventListener("play",reveal,{once:true});
cover.onclick=()=>{
  reveal();
  player.focus({preventScroll:true});
  player.play().catch(()=>{error.textContent=document.documentElement.lang==="it"?
    "Scarica il video o leggi i passaggi qui sotto.":"Download the video or read the steps below.";});
};
