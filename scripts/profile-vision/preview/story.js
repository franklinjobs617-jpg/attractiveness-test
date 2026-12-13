import { pairs, observed } from "./pairs.js";
import { assess } from "./rules.js";
const demo=document.querySelector(".cs-demo");
const shots=Array.from(demo.querySelectorAll(".cs-shots button"));
const mini=demo.querySelectorAll(".cs-mini img");
const goal=demo.querySelector("#cs-goal");
const answer=demo.querySelector("#cs-answer");
const swap=demo.querySelector("#cs-swap");
const ids=[...pairs.combined];
const sources=new Map(shots.map((button,i)=>[ids[i],button.querySelector("img").cloneNode()]));
let picked;
function render(){
  shots.forEach((btn,i)=>{
    const frame=sources.get(ids[i]);
    btn.querySelector("img").replaceWith(frame.cloneNode());
    mini[i].src=frame.src;
    const on=ids[i]===picked;
    btn.setAttribute("aria-pressed",String(on));
    btn.querySelector("span").textContent=(on?"✓ Your pick ":"Choose ")+(i?"B":"A");
  });
  const {decision,reason}=assess(ids.map(id=>observed[id]),"work",goal.value);
  const advice=decision==="tie"?"No clear pick. Only you know your everyday look.":
    decision==="insufficient"?"Too little evidence to choose.":
    "Try "+decision+". "+(reason==="pose"?"Both eyes face the camera.":"The open smile is easier to see.");
  answer.textContent=picked?"Your pick is "+(ids[0]===picked?"A":"B")+". "+advice:
    "Pick A or B to reveal the suggestion.";
}
shots.forEach((btn,i)=>btn.addEventListener("click",()=>{picked=ids[i];render();}));
swap.addEventListener("click",()=>{ids.reverse();render();});
goal.addEventListener("change",render);
