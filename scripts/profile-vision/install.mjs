import { guide } from "./guide.mjs";
import { cp, readFile, writeFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { pairs } from "./panel.mjs";
export async function installLab(dist) {
  await addPreviewNotices(dist);
  const dir=join(dist,"assets","profile-lab");
  const source=path=>new URL(path,import.meta.url);
  await mkdir(dir,{recursive:true});
  const manifest=JSON.parse(await readFile(source("./reviewed.json")));
  for (const name of new Set(Object.values(pairs).flat())) {
    const bytes=await readFile(source("./samples/"+name+".jpg"));
    if (createHash("sha256").update(bytes).digest("hex")!==manifest[name].hash)
      throw Error("Sample has changed. Re-run the private checks.");
    await writeFile(join(dir,name+".jpg"),bytes);
  }
  await cp(source("./preview"),dir,{recursive:true});
  const observations=Object.fromEntries(Object.entries(manifest).map(([id,x])=>[id,x.observed]));
  // Once the selector is visible, changing language or priority needs no data request.
  await writeFile(join(dir,"pairs.js"),"export const pairs="+JSON.stringify(pairs)+
    ";\nexport const observed="+JSON.stringify(observations)+";\n");
  for(const file of ["index.html","it/index.html"]) {
    const dst=join(dist,file),html=await readFile(dst,"utf8");
    if(!html.includes("noindex, nofollow")||!html.includes('id="profile-dialog"'))throw Error("Unsafe preview build");
    await writeFile(dst,html.replace('id="profile-dialog"','data-vision="replay" id="profile-dialog"')
      .replace("</head>",'<link rel="stylesheet" href="/assets/profile-lab/lab.css"></head>'));
  }
}

async function addPreviewNotices(dist) {
  for (const it of [false,true]) {
    const home=join(dist,it?"it/":"","index.html");
    const privacy=join(dist,it?"it/":"","privacy/index.html");
    const t=(en,italian)=>it?italian:en;
    const label=t("Photos stay on your device","Le foto restano sul dispositivo");
    const html=(await readFile(home,"utf8"))
      .replace(label,t("Local by default · Photo privacy","In locale di default · Privacy"))
      .replace("Photos stay on this device.", "Local by default. Optional sharing needs a separate confirmation.")
      .replace("Le foto restano sul dispositivo.", "In locale per impostazione predefinita. L’invio facoltativo richiede una conferma separata.")
      .replace("Your photos stay in this browser.", "Your checklist stays in this browser.")
      .replace("Le foto restano in questo browser.", "Le tue selezioni restano in questo browser.")
      .replace("The photo stays on\n          your device.", "Measurement happens on your device.")
      .replace("La foto resta sul dispositivo.", "La misurazione avviene sul dispositivo.")
      .replace(/(<dt id="faq-privacy">[\s\S]*?<dd>)/,(_m,lead)=>lead+t(
        "Only the optional profile comparison pilot can send two smaller copies to OpenAI with separate consent. ",
        "Solo il confronto IA facoltativo con invito può inviare due copie ridotte a OpenAI, previo consenso separato. "));
    const anchor='<section id="how-it-works"';
    if(!html.includes(anchor))throw Error("Workflow anchor missing");
    const tour=await guide(it);
    await writeFile(home,html.replace(anchor,()=>tour+"\n  "+anchor)
      .replace("</head>",'<link rel="stylesheet" href="/assets/profile-lab/how/guide.css"><script type="module" src="/assets/profile-lab/how/guide.js"></script></head>'));
    const notice=t(
      `<h2>Optional profile photo review</h2>
      <p>The scorecard and manual comparison work without sharing. In the private trial, only an adult with a single-use invitation can choose to send two portraits of themselves. Use pictures of yourself as an adult, with nobody else in either frame. Check the background for private details.</p>
      <p>We show both reduced copies before you agree. If you confirm, our Cloudflare service receives their pixels at up to 512 px on the long edge and sends each view separately to OpenAI twice to check visible photo conditions. Your original files, embedded metadata, scores, facial landmarks, use case, and choice are excluded. Both full frames, including any visible text, are in the copies. The AI observations are compared in this browser. There is no identity matching.</p>
      <p>Our service uses the images and observations in memory during the request. Its trial database stores only one-way invitation and temporary ticket hashes, expiry and usage times. Requests also carry normal network metadata. We request no stored response. OpenAI may retain abuse monitoring logs containing content for up to 30 days by default, or longer for legal or safety reasons. Flagged images may be retained for safety review.</p>
      <p>Decline to continue locally. Each new pair requires a new confirmation. Cancel to stop waiting. Clear both photos to remove the comparison from this page, and clear your main report separately if one is open. Neither action can recall a copy already sent. For privacy or deletion requests, use the contact below with the approximate time. Do not attach your photos.</p>`,
      `<h2>Confronto facoltativo delle foto profilo</h2>
      <p>La scheda e il confronto manuale funzionano senza invio. Nella prova privata puoi inviare due ritratti solo se sei maggiorenne e hai un invito monouso. Usa solo foto in cui appari da solo in età adulta. Controlla che sullo sfondo non ci siano dettagli privati.</p>
      <p>Prima del consenso vedi due copie ridotte. Solo se confermi, il nostro servizio su Cloudflare riceve i pixel con lato lungo fino a 512 px e invia ogni immagine separatamente a OpenAI due volte per verificare le condizioni visibili. Restano esclusi file originali, metadati incorporati, punteggi, punti del viso, utilizzo e scelta. Le copie includono l’intera scena ed eventuali scritte. Il confronto avviene nel browser, senza identificazione.</p>
      <p>Il servizio elabora le immagini e le osservazioni in memoria durante la richiesta. Il database della prova conserva solo le impronte degli inviti e dei codici temporanei, la scadenza e gli orari di utilizzo. La connessione comporta anche i normali dati di rete. Chiediamo di non salvare la risposta. OpenAI può conservare registri di sicurezza con contenuti fino a 30 giorni per impostazione predefinita, o più a lungo per motivi legali o di sicurezza. Le immagini segnalate possono essere conservate per controlli di sicurezza.</p>
      <p>Puoi rifiutare e continuare sul dispositivo. Ogni nuova coppia richiede una nuova conferma. Puoi interrompere l’attesa, cancellare il confronto e rimuovere separatamente la scheda principale, se aperta. Non è possibile ritirare le copie già inviate. Per richieste di cancellazione o informazioni sulla privacy, indica l’ora approssimativa senza allegare le foto.</p>`);
    const source=await readFile(privacy,"utf8");
    const marker='<section aria-labelledby="privacy-data">';
    if(!source.includes(marker))throw Error("Missing privacy block");
    await writeFile(privacy,source.replace(marker,`<section id="photo-review-data">${notice}
       <p><a href="mailto:franklinjobs617@gmail.com">franklinjobs617@gmail.com</a> · <a href="https://developers.openai.com/api/docs/guides/your-data/" rel="noreferrer">${t("OpenAI data controls","Gestione dei dati di OpenAI (EN)")}</a></p>
      </section>${marker}`).replace('<div class="field-links">','<div class="field-links"><a href="#photo-review-data">'+t("Optional AI review","Confronto IA facoltativo")+'</a>'));
  }
  const existing=join(dist,"blog/what-an-attractiveness-test-measures/index.html");
  const readout=await readFile(existing,"utf8");
  await writeFile(existing,readout.replace("</main>",'<p class="wrap"><a class="text-link" href="/blog/choosing-a-profile-photo/">Try the profile photo experiment and read what changed in two rounds of testing →</a></p></main>'));
  await cp(new URL("./review-worker.mjs",import.meta.url),join(dist,"_worker.js"));
  await writeFile(join(dist,"_routes.json"),JSON.stringify({version:1,include:["/api/photo-review"],exclude:[]}));
  const headers=join(dist,"_headers");
  await writeFile(headers,(await readFile(headers,"utf8"))+"  Content-Security-Policy: frame-ancestors 'none'\n");
}
