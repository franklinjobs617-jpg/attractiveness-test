const key = "fsc-analytics-v1";
const language = document.documentElement.lang.slice(0,2);
const [label, message, yes, no, details, temporary] = ({
  it: ["Cookie di analisi","Google Analytics usa i cookie per misurare visite e uso degli strumenti. Puoi cambiare scelta nel piè di pagina.","Accetta","Rifiuta","Privacy","Scelta valida solo per questa pagina."],
  sv: ["Analyskakor","Får Google Analytics använda kakor för att mäta besök och hur verktygen används? Du kan ändra ditt val i sidfoten.","Tillåt","Neka","Integritet","Valet gäller bara den här sidan."],
})[language === "en" && navigator.language.startsWith("sv") ? "sv" : language] ||
  ["Analytics cookies","Allow Google Analytics cookies to measure visits and tool use? Change your choice in the footer anytime.","Allow","Decline","Privacy","Choice applies to this page only."];

function read() {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved?.until > Date.now() && ["granted","denied"].includes(saved.value)) return saved.value;
  } catch {}
}
let current = read();
const opener = document.createElement("button");
opener.className = "text-button";
opener.type = "button";
opener.textContent = label;
(document.querySelector("footer nav") || document.querySelector("footer") || document.body).append(opener);
const box = document.createElement("aside");
box.setAttribute("aria-label",label);
box.hidden = true;
box.innerHTML = `<style>
#fsc-choice{position:fixed;bottom:12px;left:12px;z-index:9999;width:min(400px,calc(100% - 24px));box-sizing:border-box;background:#fff;color:#18213b;border:1px solid #b9bdcc;border-radius:15px;box-shadow:0 4px 26px #1113;padding:14px;font:15px/1.4 system-ui;max-height:45dvh;overflow:auto}
#fsc-choice a{color:#3f359a;text-decoration:underline}
#fsc-choice div{display:flex;gap:10px;margin-top:9px}
#fsc-choice button{background:#edeaff;color:#342785;border:1px solid #988cd7;min-height:44px;flex:1;border-radius:10px;font:600 15px system-ui;cursor:pointer}
#fsc-choice button[aria-pressed=true]{outline:2px solid #342785}
</style>${message} <a href="/privacy/">${details}</a><div><button type="button">${yes}</button><button type="button">${no}</button></div>`;
box.id = "fsc-choice";
document.body.append(box);
const buttons = box.querySelectorAll("button");
const values = ["granted","denied"];
function show() {
  buttons.forEach((btn,i)=>btn.setAttribute("aria-pressed",String(values[i]===current)));
  box.hidden = false;
}
opener.onclick = () => { show(); buttons[0].focus(); };
function allowMeasurement(ok) {
  window.fscAnalyticsAllowed = ok;
  if (ok) window.dispatchEvent(new Event("fsc-measure-ready"));
  else {
    try {sessionStorage.removeItem("fsc-invite-v1")} catch {}
    window.dispatchEvent(new Event("fsc-measure-off"));
  }
}
function apply(value) {
  current = value;
  window.gtag?.("consent","update",{analytics_storage:value});
  allowMeasurement(value === "granted");
  if (value === "denied") {
    try {
      for (const pair of document.cookie.split(";")) {
        const name = pair.trim().split("=")[0];
        if (/^_ga(?:_[A-Za-z0-9_-]+)?$/.test(name)) {
          for (const domain of ["","; Domain=facescorecard.com"])
            document.cookie = name+"=; Path=/; Max-Age=0"+domain;
        }
      }
    } catch {}
  }
  box.hidden = true;
}
buttons.forEach((button,i)=>button.onclick = () => {
  apply(values[i]);
  try {
    localStorage.setItem(key,JSON.stringify({value:current,until:Date.now()+180*86400000}));
  } catch {
    opener.textContent = label+" · "+temporary;
  }
  opener.focus({preventScroll:true});
});
window.addEventListener("storage",event=>{
  if (event.key !== key && event.key !== null) return;
  const next = read();
  apply(next || "denied");
  if (!next) show();
});
if (current) {
  if (current === window.fscAnalyticsChoice && current === "granted") allowMeasurement(true);
  if (current !== window.fscAnalyticsChoice || current === "denied") apply(current);
} else if (!window.gtag) show();
else {
  fetch("/api/analytics-choice",{credentials:"omit",referrerPolicy:"no-referrer",cache:"no-store",signal:AbortSignal.timeout?.(3500)})
    .then(response=>response.json()).then(data=>{ if (!current) { if (data.ask !== false) show(); else allowMeasurement(true); } })
    .catch(()=>{ if (!current) show(); });
}
