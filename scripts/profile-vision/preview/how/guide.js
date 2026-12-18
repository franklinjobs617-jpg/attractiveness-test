const tour=document.getElementById("photo-walkthrough");
const player=tour.querySelector("video");
const steps=Array.from(tour.querySelectorAll("button[data-sec]"));
const cover=tour.querySelector(".tour-play");
const status=tour.querySelector(".tour-state");
const sv=document.documentElement.lang==="sv";
const it=document.documentElement.lang==="it";
const current=()=>{
  const step=steps.filter(x=>Number(x.dataset.sec)<=player.currentTime+.03).at(-1);
  for(const b of steps){
    if(b===step)b.setAttribute("aria-current","step");
    else b.removeAttribute("aria-current");
  }
};
player.addEventListener("timeupdate",current);
player.addEventListener("seeked",current);
cover.hidden=false;
player.controls=false;
player.muted=true;

// The preview CDN can return HTTP 200 to Range requests. A local media URL
// keeps chapters seekable even then. Load just one short file, on demand.
let loading, pending=0;
async function prepare(){
  const source=Array.from(player.querySelectorAll("source")).find(s=>player.canPlayType(s.type));
  if(!source||!URL.createObjectURL)return;
  const res=await fetch(source.src,{credentials:"same-origin"});
  if(!res.ok)throw Error("video");
  const clip=await res.blob();
  if(!clip.type.startsWith("video/"))throw Error("type");
  player.src=URL.createObjectURL(clip);
}
async function start(seconds,focus){
  const id=++pending;
  if(!loading){
    status.textContent=sv?"Laddar video…":it?"Caricamento del video…":"Loading video…";
    loading=prepare().catch(()=>{loading=null;}); // Native sources remain available.
  }
  await loading;
  if(id!==pending)return;
  status.textContent="";
  cover.hidden=true;
  player.controls=true;
  if(focus)player.focus({preventScroll:true});
  const seek=()=>{if(id===pending)player.currentTime=seconds;};
  if(player.readyState>=1)seek();
  else player.addEventListener("loadedmetadata",seek,{once:true});
  try{await player.play();}
  catch{if(pending===id)status.textContent=sv?"Starta videon eller läs stegen nedan.":it?
    "Avvia il video dal lettore o leggi i passaggi qui sotto.":"Press play on the video or read the steps below.";}
}
for(const step of steps)step.addEventListener("click",()=>{
  const r=player.getBoundingClientRect();
  if(r.top<0||r.bottom>innerHeight)player.scrollIntoView({block:"center"});
  start(Number(step.dataset.sec),false);
});
cover.onclick=()=>start(0,true);
document.addEventListener("click",e=>{
  if(e.target.closest("[data-open-profile],[data-sample],#photo-start")){
    ++pending;
    status.textContent="";
    player.pause();
  }
});
