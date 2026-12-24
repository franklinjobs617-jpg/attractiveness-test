// Pass two independent production builds, in baseline then candidate order.
import {readFile,readdir} from "node:fs/promises";
import {join} from "node:path";
import assert from "node:assert/strict";

const [before,after]=process.argv.slice(2);
assert(before && after,"Usage: node scripts/check-protected-pages.mjs <baseline> <candidate>");
const read=(root,file)=>readFile(join(root,file),"utf8");
const html=async root=>(await readdir(root,{recursive:true})).filter(file=>file.endsWith(".html")).sort();
const pages=await html(before);
assert.deepEqual(await html(after),pages,"HTML routes changed");
for(const file of ["sitemap.xml","robots.txt","ads.txt","_headers","_routes.json","_worker.js"]){
  assert(await read(before,file)===await read(after,file),file+" changed");
}
const urls=Array.from((await read(before,"sitemap.xml")).matchAll(/<loc>([^<]+)<\/loc>/g),m=>m[1]);
assert(urls.length && urls.length===new Set(urls).size,"Invalid sitemap");
for(const url of urls){
  const u=new URL(url);
  assert.equal(u.origin,"https://facescorecard.com");
  const file=join(u.pathname.slice(1),"index.html");
  assert(pages.includes(file),file+" missing");
  const source=await read(after,file);
  assert(source.includes('rel="canonical" href="'+url+'"'),file+" canonical");
  assert(!/<meta[^>]+name="robots"[^>]+noindex/i.test(source),file+" noindex");
}
// Ignore only cache revisions on local script/stylesheet tags. Retain all text,
// navigation, schema, inline code, language annotations and image URLs.
const stable=html=>html.replace(/(<(?:script\b[^>]*?\bsrc|link\b[^>]*?\bhref)="\/assets\/[\w./-]+\.(?:css|js))\?v=[a-f0-9]+(?=")/g,"$1");
for(const file of pages){
  assert(stable(await read(before,file))===stable(await read(after,file)),file+" changed beyond asset revisions");
}
console.log(urls.length+" canonical pages, "+pages.length+" HTML files and 6 distribution files protected.");
