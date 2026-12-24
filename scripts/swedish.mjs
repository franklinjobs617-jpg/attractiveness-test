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
    .replaceAll('href="/tools/facial-symmetry-test/"','href="/sv/ansiktssymmetri/"')
    .replaceAll('href="/#','href="/sv/#').replaceAll('href="/"','href="/sv/"')
    .replace('href="/sv/" lang="en"','href="/" lang="en"')
    .replace('srclang="en" label="English"','srclang="sv" label="Svenska" default')
    .replace('/how/en.vtt','/how/sv.vtt')
    .replace('<main id="main">','<main id="main"><div class="wrap sv-note"><a href="/" lang="en">English</a> · Vissa guider och verktyg öppnas på engelska.</div>')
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

export async function symmetryPage(dist,base,alternates) {
  const en="/tools/facial-symmetry-test/", sv="/sv/ansiktssymmetri/";
  const file=join(dist,en,"index.html");
  const html=await readFile(file,"utf8");
  const tags=base?alternates(en,base).replaceAll("xhtml:link","link"):"";
  const [head,body]=html.split("</head>");
  await writeFile(file,head+tags+"</head>"+body.replace("</h1>",'</h1><a href="'+sv+'" lang="sv" hreflang="sv">Svenska</a>'));
  const dictionary=JSON.parse(await readFile(new URL("../templates/locale/sv-symmetry.json",import.meta.url),"utf8"));
  const title="Testa din ansiktssymmetri med ett foto | Face Scorecard";
  const desc="Hur symmetriskt är ditt ansikte på bild? Se mittlinjen och sju punktpar. Prova ett exempel eller analysera en egen bild direkt i webbläsaren.";
  const top=head.replace('lang="en-US"','lang="sv"')
    .replace(/<title>.*?<\/title>/,'<title>'+title+'</title>')
    .replace(/(<meta (?:name="description"|property="og:description") content=")[^"]+/g,"$1"+desc)
    .replace(/(<meta property="og:title" content=")[^"]+/,"$1"+title)
    .replaceAll("https://facescorecard.com"+en,"https://facescorecard.com"+sv)
    .replace(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g,(_,raw)=>{
      const item=JSON.parse(raw);
      item.inLanguage="sv";item.name="Testa ansiktssymmetri";
      return jsonLd(item);
    });
  const page=localizeTemplate(body,{...messages,...dictionary},"sv symmetry",{allowUnused:true})
    .replace(/(\d)%/g,"$1 %")
    .replaceAll('href="'+en+'"','href="'+sv+'"')
    .replaceAll('href="/"','href="/sv/"').replaceAll('href="/#','href="/sv/#')
    .replace(/<a ([^>]*href="\/(?!sv\/)[^"]+"[^>]*)>/g,'<a $1 hreflang="en-US">')
    .replace("</h1>",'</h1><a href="'+en+'" lang="en" hreflang="en-US">English</a> · Övriga guider är på engelska.');
  await mkdir(join(dist,sv),{recursive:true});
  await writeFile(join(dist,sv,"index.html"),top+tags+'<meta property="og:locale" content="sv_SE"></head>'+page);
}

export async function shapePage(dist,base,alternates) {
  const en="/tools/face-shape-detector/", sv="/sv/ansiktsform/", it="/it/forma-del-viso/";
  const tags=base?alternates(en,base).replaceAll("xhtml:link","link"):"";
  const [head,body]=(await readFile(join(dist,en,"index.html"),"utf8")).split("</head>");
  const title="Vilken ansiktsform har jag? Gratis test med foto | Face Scorecard";
  const desc="Testa din ansiktsform med ett foto eller mät själv. Jämför sex ansiktsformer och få frisyrtips. Gratis utan konto. Bilden stannar på din enhet.";
  const top=head.replace('lang="en-US"','lang="sv"')
    .replace(/<title>.*?<\/title>/,'<title>'+title+'</title>')
    .replace(/(<meta (?:name="description"|property="og:description") content=")[^"]+/g,"$1"+desc)
    .replace(/(<meta property="og:title" content=")[^"]+/,"$1"+title)
    .replaceAll("https://facescorecard.com"+en,"https://facescorecard.com"+sv)
    .replace(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g,(_,raw)=>
      jsonLd({...JSON.parse(raw),inLanguage:"sv",name:"Vilken ansiktsform har jag?"}));
  const dict=JSON.parse(await readFile(new URL("../templates/locale/sv-shape.json",import.meta.url),"utf8"));
  const page=localizeTemplate(body,{...messages,...dict},"sv shape",{allowUnused:true})
    .replaceAll('href="'+en+'"','href="'+sv+'"')
    .replaceAll('href="/tools/facial-symmetry-test/"','href="/sv/ansiktssymmetri/"')
    .replaceAll('href="/"','href="/sv/"').replaceAll('href="/#','href="/sv/#')
    .replace(/<a ([^>]*href="\/(?!sv\/|it\/)[^"]+"[^>]*)>/g,'<a $1 hreflang="en-US">')
    .replace("</h1>",'</h1><small><a href="'+en+'" lang="en" hreflang="en-US">English</a> · Vissa guider är på engelska.</small>');
  await mkdir(join(dist,sv),{recursive:true});
  await writeFile(join(dist,sv,"index.html"),top+tags+'<meta property="og:locale" content="sv_SE"></head>'+page);
  for (const path of [en,it,"/sv/","/sv/ansiktssymmetri/"]) {
    const file=join(dist,path,"index.html");
    let html=await readFile(file,"utf8");
    if(path===en||path===it) html=html.replace("</head>",tags+"</head>")
      .replace("</h1>",'</h1><a href="'+sv+'" lang="sv" hreflang="sv">Svenska</a>');
    else html=html.replaceAll('href="'+en+'" hreflang="en-US"','href="'+sv+'"');
    await writeFile(file,html);
  }
}

export async function hairPage(dist,base,alternates) {
  const en="/guides/hairstyles-for-your-face-shape/", sv="/sv/frisyr-efter-ansiktsform/", it="/it/tagli-capelli-forma-del-viso/";
  const read = file => readFile(new URL("../templates/locale/"+file,import.meta.url),"utf8");
  const routeFile = path => join(dist,path,"index.html");
  const tags=base?alternates(en,base).replaceAll("xhtml:link","link"):"";
  const [head,body]=(await readFile(routeFile(en),"utf8")).split("</head>");
  const title="Vilken frisyr passar mig? Välj efter ansiktsform | Face Scorecard";
  const desc="Hitta en frisyr som passar din ansiktsform och hårtyp. Jämför kort och långt hår på samma person, få tre förslag och spara en text till frisören.";
  const top=head.replace('lang="en-US"','lang="sv"')
    .replace(/<title>.*?<\/title>/,'<title>'+title+'</title>')
    .replace(/(<meta (?:name="description"|property="og:description") content=")[^"]+/g,"$1"+desc)
    .replace(/(<meta property="og:title" content=")[^"]+/,"$1"+title)
    .replaceAll("https://facescorecard.com"+en,"https://facescorecard.com"+sv);
  const data=base?jsonLd({"@context":"https://schema.org","@type":"WebPage",inLanguage:"sv",name:title,url:base+sv,description:desc}):"";
  const dict={...messages,...JSON.parse(await read("sv-shape.json")),...JSON.parse(await read("sv-hair.json"))};
  let page=localizeTemplate(body,dict,"sv hair",{allowUnused:true})
    .replaceAll('href="/tools/face-shape-detector/','href="/sv/ansiktsform/')
    .replaceAll('href="/tools/facial-symmetry-test/"','href="/sv/ansiktssymmetri/"')
    .replaceAll('href="/"','href="/sv/"').replaceAll('href="/#','href="/sv/#')
    .replaceAll('href="'+en,'href="'+sv)
    .replace(/<a ([^>]*href="\/(?!sv\/|it\/)[^"]+"[^>]*)>/g,'<a $1 hreflang="en-US">')
    .replace("</h1>",'</h1><small><a href="'+en+'" lang="en" hreflang="en-US">English</a> · Vissa guider är på engelska.</small>');
  const profiles=page.match(/<select id="hair-brief-shape">([\s\S]+?)<\/select>/)?.[1];
  const anchor='<nav class="wrap hair-jumps"';
  if(!profiles||!page.includes(anchor)) throw Error("Missing Swedish hair guide controls");
  const finder=localizeTemplate(await read("it/cut-finder.html"),JSON.parse(await read("sv-finder.json")),"sv finder")
    .replace("{{profiles}}",profiles).replace("/it/forma-del-viso/","/sv/ansiktsform/").replace("il-mio-taglio.txt","min-frisyr.txt");
  // Reserve the full form from the first paint. Keep submission disabled until JS is ready.
  const initial=finder.replace('aria-labelledby="cut-question" hidden','aria-labelledby="cut-question"')
    .replace('<button class="button primary">','<button class="button primary" disabled>');
  page=page.replace(anchor,initial+anchor);
  const round=page.indexOf('<article class="hair-shape" id="round">');
  const end=page.indexOf("</article>",round);
  if(round<0 || end<0) throw Error("Missing the Swedish round-face example");
  page=page.slice(0,end)+await read("sv-short-fringe.html")+page.slice(end);
  const noScript='<noscript><style>#cut-finder{display:none}</style></noscript>';
  await mkdir(join(dist,sv),{recursive:true});
  await writeFile(routeFile(sv),top+tags+data+noScript+'<meta property="og:locale" content="sv_SE"><link rel="stylesheet" href="/assets/cut-finder.css?v=398"><script type="module" src="/assets/cut-finder.js?v=398"></script></head>'+page);
  for (const path of [en,it,"/sv/","/sv/ansiktsform/","/sv/ansiktssymmetri/"]) {
    let html=await readFile(routeFile(path),"utf8");
    if(path===en||path===it) html=html.replace("</head>",tags+"</head>")
      .replace("</h1>",'</h1><a href="'+sv+'" lang="sv" hreflang="sv">Svenska</a>');
    else html=html.replace(/<a [^>]*href="\/guides\/hairstyles-for-your-face-shape\/[^"]*"[^>]*>/g,
      link=>link.replace(en,sv).replace(' hreflang="en-US"',''));
    await writeFile(routeFile(path),html);
  }
}
