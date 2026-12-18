// Only these fixed invitation strings and an optional rounded range may leave the page.
const copy = {
  en: ["Share without a photo", "Same person, different light. Try two portraits on Face Scorecard and see what changes.", "Include this photo’s geometry score", "Share", "Copy invitation", "Copied", "Select the text above to copy it.", "No photo, name or private report link."],
  it: ["Condividi senza foto", "Stessa persona, luce diversa. Prova due ritratti su Face Scorecard e scopri cosa cambia.", "Includi il punteggio geometrico della foto", "Condividi", "Copia invito", "Copiato", "Seleziona il testo sopra per copiarlo.", "Nessuna foto, nome o link al risultato privato."],
  sv: ["Dela utan bild", "Samma person, annat ljus. Testa två porträtt på Face Scorecard och se vad som ändras.", "Ta med bildens geometripoäng", "Dela", "Kopiera inbjudan", "Kopierat", "Markera texten ovan för att kopiera den.", "Varken foto, namn eller länk till din privata rapport följer med."],
};
export function invitation(lang, low, high, include) {
  const path = lang === "sv" ? "/sv/" : lang === "it" ? "/it/" : "/";
  const url = "https://facescorecard.com"+path+"?utm_source=share&utm_medium=referral&utm_campaign=portrait_challenge";
  const format = n=>n.toFixed(1).replace(".",lang==="en"?".":",");
  const valid = [low,high].every(n=>Number.isFinite(n) && n>=1 && n<=10) && low<=high;
  const range = include && valid ? " "+format(low)+(high===low?"":"–"+format(high))+" / 10" : "";
  return copy[lang][1]+range+"\n"+url;
}
export function sharePanel(anchor, {low,high}, sample) {
  document.getElementById("share-panel")?.remove();
  const lang = document.documentElement.lang.slice(0,2);
  const [title,,option,share,copyText,done,manual,notice] = copy[lang];
  const panel = document.createElement("details");
  panel.id = "share-panel";
  panel.style.cssText = "margin:16px 0;padding:14px;background:#f4eef8;color:#302642;border-radius:14px;overflow-wrap:anywhere;font:16px/1.5 system-ui";
  panel.innerHTML = `<summary style="cursor:pointer;font-weight:650">${title}</summary>
    <p>${notice}</p><label ${sample?"hidden":""}><input type="checkbox"> ${option}</label>
    <blockquote style="white-space:pre-line;margin:12px 0;user-select:all"></blockquote>
    <button type="button" class="button primary">${share}</button>
    <button type="button" class="button secondary">${copyText}</button> <span role="status"></span>`;
  const check = panel.querySelector("input");
  const message = panel.querySelector("blockquote");
  const status = panel.querySelector("span");
  const [native,clipboard] = panel.querySelectorAll("button");
  function update(){
    status.textContent = "";
    message.textContent = invitation(lang,low,high,!sample && check.checked);
  }
  update();
  check.onchange = update;
  panel.ontoggle = ()=>{ if (!panel.open) { check.checked = false; update(); } };
  native.hidden = !navigator.share;
  native.onclick = async ()=>{
    try { await navigator.share({text:message.textContent}); }
    catch(e) { if (e.name !== "AbortError") status.textContent = manual; }
  };
  clipboard.onclick = async ()=>{
    try { await navigator.clipboard.writeText(message.textContent); status.textContent = done; }
    catch { status.textContent = manual; }
  };
  anchor.after(panel);
}
