const button = document.getElementById("copy-salon-quote");
const quote = document.getElementById("salon-quote");
const status = document.getElementById("salon-status");

if (navigator.clipboard?.writeText) {
  button.hidden = false;
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(quote.textContent.trim());
      status.textContent = "Richiesta copiata.";
    } catch {
      status.textContent = "Non è stato possibile copiare. Seleziona il testo e copialo dal menu.";
    }
  });
}
