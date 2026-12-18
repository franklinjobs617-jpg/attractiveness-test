import { readFile,writeFile,mkdir } from "node:fs/promises";
import {join} from "node:path";
import {localizeTemplate} from "./localize-template.mjs";
import {messages} from "../site/assets/locale/sv.js";
import {jsonLd} from "./structured-data.mjs";

// Start with the final home, including the comparison dialog, guide and versioned assets.
export async function swedish(dist,origin) {
  const html=await readFile(join(dist,"index.html"),"utf8");
  const [head,body]=html.split("</head>");
  const title="Hur snygg är jag på bild? Gratis fototest | Face Scorecard";
  const desc="Testa en selfie utan konto. Se hur symmetri, ögonavstånd och ljus påverkar resultatet. Jämför två profilbilder eller börja med ett exempel direkt i webbläsaren.";
  const localizedHead=head.replace('lang="en-US"','lang="sv"')
    .replace(/<title>.*?<\/title>/,`<title>${title}</title>`)
    .replace(/(<meta (?:name="description"|property="og:description") content=")[^"]+/g, "$1"+desc)
    .replace(/(<meta property="og:title" content=")[^"]+/,"$1"+title)
    .replace(/(<(?:link rel="canonical"|meta property="og:url") [^>]*?facescorecard\.com\/)/g,"$1sv/")
    .replace(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g,(_,raw)=>{
      const data=JSON.parse(raw);
      const [app,faq]=data["@graph"];
      app.inLanguage=faq.inLanguage="sv";
      app.url=origin+"/sv/";
      for(const q of faq.mainEntity){
        q.name=messages[q.name];
        q.acceptedAnswer.text=messages[q.acceptedAnswer.text];
        if(!q.name||!q.acceptedAnswer.text) throw Error("Missing Swedish FAQ");
      }
      return jsonLd(data);
    });
  const source=body.replace(/<a href="\/sv\/"[^>]*id="sv-entry".*?<\/script>/,"");
  const content=localizeTemplate(source,messages,"sv",{allowUnused:true})
    .replace('href="/sv/" lang="sv" hreflang="sv">Svenska','href="/" lang="en" hreflang="en-US">English')
    .replaceAll('href="/#','href="/sv/#').replaceAll('href="/"','href="/sv/"')
    .replace('href="/sv/" lang="en"','href="/" lang="en"')
    .replace('srclang="en" label="English"','srclang="sv" label="Svenska" default')
    .replace('/how/en.vtt','/how/sv.vtt')
    .replace('<main id="main">','<main id="main"><div class="wrap sv-note"><a href="/" lang="en">English</a> · Guider och andra verktyg öppnas på engelska.</div>')
    .replace(/<a ([^>]*href="\/(?!sv\/|it\/)[^"]+"[^>]*)>/g,'<a $1 hreflang="en-US">');
  await mkdir(join(dist,"sv"),{recursive:true});
  await writeFile(join(dist,"sv/index.html"),localizedHead+'<meta property="og:locale" content="sv_SE"></head>'+content);
  const how=join(dist,"assets/profile-lab/how");
  const track=await readFile(join(how,"en.vtt"),"utf8");
  await writeFile(join(how,"sv.vtt"),track.replace(/^[A-Z].+$/gm,s=>{
    if(s==="WEBVTT")return s;
    if(!messages[s])throw Error("Missing Swedish caption "+s);
    return messages[s];
  }));
}
