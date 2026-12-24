export function eyeSpacing(left,right,gap){
  if(![left,right,gap].every(x=>Number.isFinite(x)&&x>0&&x<=100000))return null;
  const width=(left+right)/2;
  return {width,ratio:gap/width};
}

export function eyeSeparationPercent(distance, width) {
  if (![distance, width].every(n => Number.isFinite(n) && n > 0 && n <= 100000) ||
      distance >= width) return null;
  return distance / width * 100;
}

export function enableSeparation(panel) {
  if (!panel) return;
  const form = panel.querySelector("form");
  const [distance, width] = form.querySelectorAll("input");
  const output = form.querySelector("output");
  const sent = new Set();
  function measure(event) {
    if (sent.has(event) || window.fscAnalyticsAllowed !== true || typeof window.gtag !== "function" ||
        document.querySelector('meta[name="robots"][content*="noindex"]')) return;
    try {
      // One intent per page view. No measurements, ratios or photos leave the form.
      window.gtag("event", event, {send_to:"G-98LJG0BNMW", tool_id:"facial_ratio_calculator"});
      sent.add(event);
    } catch { /* Measurement works without analytics. */ }
  }
  function clear() {
    for (const input of [distance, width]) {
      input.removeAttribute("aria-invalid");
      input.removeAttribute("aria-describedby");
    }
    output.textContent = "";
  }
  function show(d, w) {
    const percent = eyeSeparationPercent(d, w);
    if (percent === null) return false;
    const label = percent < 0.01 ? "under 0.01%" : percent > 99.99 ? "over 99.99%" :
      Number(percent.toFixed(2)) + "%";
    output.textContent = "ESR · " + d + " ÷ " + w + " × 100 = " + label +
      " of face width in this photo.";
    return true;
  }
  output.id = "esr-result";
  form.addEventListener("input", clear);
  form.addEventListener("reset", () => {
    clear();
    show(Number(distance.defaultValue), Number(width.defaultValue));
  });
  form.addEventListener("submit", event => {
    event.preventDefault();
    clear();
    const d = distance.valueAsNumber, w = width.valueAsNumber;
    if (show(d, w)) {
      if (d !== Number(distance.defaultValue) || w !== Number(width.defaultValue)) measure("esr_calculate");
      return;
    }
    const invalid = [distance, width].find(input => !(input.valueAsNumber > 0 && input.valueAsNumber <= 100000));
    output.textContent = invalid ? "Enter a positive pixel length up to 100,000 in each field." :
      "Check the two spans. Face width must be greater than the distance between pupils.";
    const field = invalid || width;
    field.setAttribute("aria-invalid", "true");
    field.setAttribute("aria-describedby", output.id);
    field.focus();
  });
  panel.addEventListener("toggle", () => { if (panel.open) measure("esr_open"); });
  form.hidden = false;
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
