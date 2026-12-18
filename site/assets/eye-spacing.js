export function eyeSpacing(left,right,gap){
  if(![left,right,gap].every(x=>Number.isFinite(x)&&x>0&&x<=100000))return null;
  const width=(left+right)/2;
  return {width,ratio:gap/width};
}
export function enableSpacing(box){
  if(!box)return;
  const fields=[...box.querySelectorAll("input")],out=box.querySelector("output");
  function update(){
    const data=eyeSpacing(...fields.map(f=>f.valueAsNumber));
    out.textContent=data? "Average eye width: "+Number(data.width.toPrecision(5))+" px. Gap ÷ average width = "+Number(data.ratio.toPrecision(4))+"×." : "Enter three positive pixel lengths up to 100,000.";
  }
  box.addEventListener("input",update);
  box.querySelector("button").onclick=()=>{fields.forEach(f=>f.value=f.defaultValue);update()};
  update();
}
