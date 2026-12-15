import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

const turnstile = '<a href="https://developers.cloudflare.com/turnstile/reference/turnstile-privacy-addendum/" rel="noreferrer">Cloudflare Turnstile</a>';

export function cloudDisclosure(it) {
  return it ? `<h2>Confronto facoltativo con l’IA</h2>
    <p>Puoi controllare la luce e confrontare i ritagli senza inviare foto. Gli esempi usano osservazioni già registrate su ritratti sintetici. Per chiedere un parere a OpenAI, devi essere maggiorenne e scegliere due foto che hai il diritto di usare. In entrambe devi essere l’unica persona ritratta, già in età adulta.</p>
    <p><strong>Prima dell’invio.</strong> Controlla le due anteprime. Ogni copia comprende l’intera inquadratura, comprese scritte e sfondo, anche se hai scelto un ritaglio circolare. Dopo il tuo consenso, ${turnstile} verifica la richiesta usando dati di rete e del browser. Se preferisci, puoi rinunciare e proseguire sul dispositivo.</p>
    <p><strong>Se confermi.</strong> Il nostro servizio su Cloudflare riceve i pixel delle copie ridotte, con il lato lungo fino a 512 px. Invia ogni copia separatamente a OpenAI fino a due volte per verificare dettagli visibili, come luce, posa e sorriso. Il browser applica le tue preferenze. Al modello non inviamo i file originali, i metadati o i nomi dei file. Né OpenAI né gli strumenti di analisi delle visite ricevono dal confronto punteggi, punti del viso o preferenze. Non inviamo foto agli strumenti di analisi delle visite o alla pubblicità.</p>
    <p><strong>Conservazione.</strong> Il servizio elabora le immagini in memoria e chiede a OpenAI di non archiviare la risposta. I registri di sicurezza di OpenAI possono contenere dati della richiesta per un massimo di 30 giorni di norma, o più a lungo per obblighi di legge o motivi di sicurezza. Le immagini segnalate possono essere conservate per verifiche manuali.</p>
    <p><strong>Limiti di utilizzo.</strong> Per contenere costi e abusi, il database D1 registra un codice giornaliero ricavato dall’indirizzo IP con una chiave segreta, l’impronta di un codice monouso, orario, stato e costo stimato. Non registra l’indirizzo IP in chiaro, le immagini o i risultati. Le registrazioni vengono eliminate alla prima nuova prenotazione dopo 35 giorni. Chi condivide una rete può condividere il limite.</p>
    <p><strong>Per cancellare.</strong> Rimuovi le foto dal confronto e cancella separatamente la scheda dei risultati, se aperta. Interrompere l’attesa o cancellare le foto non ritira le copie già inviate. Per assistenza o richieste sulla privacy, indica l’ora approssimativa senza allegare foto.</p>`
  : `<h2>Optional AI photo comparison</h2>
    <p>You can check lighting and compare crops without sending photos. The examples replay observations of synthetic portraits. To request an OpenAI review, you must be 18 or older. Use two photos you have permission to share. Each must show only you as an adult.</p>
    <p><strong>Before sending.</strong> Check both previews. Each copy includes the entire frame, including text and background, even if you chose a circular crop. After you opt in, ${turnstile} checks the request using network and browser information. You can decline and keep comparing on this device.</p>
    <p><strong>If you confirm.</strong> Our service on Cloudflare receives the two reduced copies as pixels, up to 512 px on the long edge. It sends each separately to OpenAI up to twice to check visible details such as lighting, pose and smile. Your browser applies your preferences. We exclude original files, metadata and file names from model requests. The comparison sends no scores, facial landmarks or preferences to OpenAI or analytics, and no pictures to analytics or advertising services.</p>
    <p><strong>What can be retained.</strong> Our service processes images in memory and asks OpenAI to leave the response unsaved. OpenAI’s abuse monitoring logs may include request content for up to 30 days by default, or longer for legal or safety reasons. Flagged images may be retained for manual review.</p>
    <p><strong>Usage limits.</strong> To limit costs and abuse, our D1 database records a daily code derived from your IP address with a secret key, a hashed single-use ticket, time, status and estimated cost. It excludes raw IP addresses, images and results. Usage records are deleted on the next reservation after 35 days. People on the same network may share an allowance.</p>
    <p><strong>Clearing your photos.</strong> Remove both pictures from the comparison and clear the main scorecard separately if open. Canceling or clearing cannot recall copies already sent. For support or privacy requests, include the approximate time and leave photos out of your message.</p>`;
}

// Keep the primary test and its metadata intact. Update the visible FAQ and
// its matching structured answer together when optional online review ships.
async function rewrite(path, edits) {
  let html = await readFile(path, "utf8");
  for (const [before, after, scope] of edits) {
    // Noindex builds omit the FAQ graph.
    const count = scope === "faq" && html.includes('"FAQPage"') ? 2 : 1;
    if (html.split(before).length !== count + 1)
      throw Error(`Unexpected disclosure in ${path}: ${before.slice(0, 64)}`);
    html = html.replaceAll(before, () => after);
  }
  await writeFile(path, html);
}

export async function updateCloudCopy(dist) {
  for (const it of [false, true]) {
    const dir = it ? join(dist, "it") : dist;
    const t = (en, italian) => it ? italian : en;
    const privacy = it ? "/it/privacy/" : "/privacy/";
    await rewrite(join(dir, "index.html"), [
      [t("Photos stay on your device</a>", "Le foto restano sul dispositivo</a>"),
       t("On-device scoring</a>", "Calcolo sul dispositivo</a>")],
      [t("Photos stay on this device. JPG", "Le foto restano sul dispositivo. JPG"),
       t("Compare on this device. If you’re 18 or older and confirm an AI review, we send two smaller copies of the full photos through Cloudflare to OpenAI. JPG",
         "Il confronto è locale. Solo se hai almeno 18 anni e confermi la verifica con IA, due copie ridotte delle foto intere passano tramite Cloudflare a OpenAI. JPG")],
      [t("Based on what you checked. Your photos stay in this browser.", "Il confronto si basa su quello che hai selezionato. Le foto restano in questo browser."),
       t("This checklist uses only your selections in this browser.", "Questa lista usa solo le tue selezioni nel browser.")],
      [t("Based on your choices and the crop. No AI scene analysis.", "I consigli si basano sulle tue scelte e sul ritaglio. L’IA non analizza la scena."),
       t("These on-device tips use your choices and crop. AI review is a separate option.", "Questi consigli locali si basano sulle tue scelte e sul ritaglio. Il confronto con l’IA è facoltativo e separato.")],
      [t("Your photos stay in this browser. Only the examples use recorded AI observations.", "Le tue foto restano nel browser. Solo gli esempi usano osservazioni già registrate dall’IA."),
       t("Use the local check or review both copies before choosing to send them to OpenAI.", "Puoi usare il controllo locale o verificare le due copie prima di scegliere se inviarle a OpenAI.")],
      [t("The photo test runs in your browser. Face Scorecard doesn’t send the image to a scoring server.", "Il test funziona nel browser. Face Scorecard non invia la foto a un server per calcolare il punteggio."),
       t("The photo test and score comparison run in your browser. If you’re 18 or older and confirm an optional AI review, two smaller copies of the full photos are sent through Cloudflare to OpenAI.",
         "Il test e il confronto dei punteggi avvengono nel browser. Solo il confronto facoltativo con l’IA, riservato ai maggiorenni, invia due copie ridotte delle foto intere tramite Cloudflare a OpenAI dopo la tua conferma."), "faq"],
    ]);
    await rewrite(join(dir, "privacy", "index.html"), [
      [t("While you work, the image and result stay in that page’s memory.", "Mentre usi lo strumento, l’immagine e il risultato restano nella memoria della pagina."),
       t("Scoring stays on your device. Only adults who confirm an optional AI review send two reduced, full-frame copies through Cloudflare to OpenAI.", "Il punteggio si calcola sul dispositivo. Solo se sei maggiorenne e confermi il confronto facoltativo con l’IA, due copie ridotte delle foto intere passano tramite Cloudflare a OpenAI.")],
      [t("Use a free tool</th>", "Usi uno strumento gratuito</th>"),
       t("Use a local tool</th>", "Usi uno strumento locale</th>")],
    ]);
    await rewrite(join(dir, it ? "condizioni-d-uso" : "terms", "index.html"), [
      [t("Keep identifiable photos out of public feedback.</p>", "Evita di inserire foto identificabili nelle segnalazioni pubbliche.</p>"),
       t(`Keep identifiable photos out of public feedback.</p><p>The <a href="${privacy}#photo-review-data">optional AI comparison</a> is for adults only. Send only photos of yourself as an adult, with nobody else in either frame. Check both backgrounds before confirming. Treat the suggestion as a photo tip. You decide which picture to use.</p>`,
         `Evita di inserire foto identificabili nelle segnalazioni pubbliche.</p><p>Il <a href="${privacy}#photo-review-data">confronto facoltativo con l’IA</a> è riservato ai maggiorenni. Invia solo foto in cui appari da solo in età adulta. Controlla entrambi gli sfondi prima di confermare. Il suggerimento riguarda la foto. Scegli tu quale usare.</p>`)],
    ]);
  }
  await rewrite(join(dist, "blog/choosing-a-profile-photo/index.html"), [
    ["Your own pictures stay in this browser. Only the sample portraits use recorded AI observations.",
     'The local check works without sharing. Adults can also <a href="/privacy/#photo-review-data">review two reduced copies before sending them to OpenAI</a>. The examples here replay recorded observations.'],
  ]);
}
