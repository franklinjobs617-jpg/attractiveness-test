// Private live bridge. No cloud secret, generic file handler or external listener.
import { createServer } from "node:http";
import { readFile, realpath } from "node:fs/promises";
import { resolve, extname, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { pairs } from "./panel.mjs";
import { describe } from "./service.mjs";
import { combine } from "./preview/rules.js";
const local=fileURLToPath(new URL("../../dist/",import.meta.url));
const reviewed=JSON.parse(await readFile(new URL("./reviewed.json",import.meta.url)));
const types={".js":"text/javascript",".css":"text/css",".json":"application/json",".html":"text/html; charset=utf-8",
  ".woff2":"font/woff2",".jpg":"image/jpeg",".png":"image/png",".webp":"image/webp",".wasm":"application/wasm",".svg":"image/svg+xml"};
let busy=false, next=0;
export function privatePreview(port=8185) {
  const cache=new Map();
  const host="127.0.0.1:"+port;
  return createServer(async(req,res)=>{
    const reply=(status, data="", type="text/plain")=>{
      res.writeHead(status, {"Content-Type":type,"Cache-Control":"no-store","X-Robots-Tag":"noindex",
        "X-Content-Type-Options":"nosniff","Content-Security-Policy":"frame-ancestors 'none'"});
      res.end(data);
    };
    if (req.headers.host!==host) return reply(403);
    const enabled=process.env.FSC_VISION==="enabled" && Boolean(process.env.OPENAI_API_KEY);
    if (req.url==="/__vision/check") {
      if (!enabled) return reply(404);
      if (req.method!=="POST" || req.headers.origin!=="http://"+host ||
          req.headers["content-type"]!=="application/json" || !(Number(req.headers["content-length"])<=64)) return reply(403);
      let data;
      try {
        let body="";
        for await(const chunk of req) {body+=chunk; if (body.length>64) return reply(413);}
        data=JSON.parse(body);
        if (!data || Object.keys(data).length!==1 || typeof data.pair!=="string" ||
            !Object.hasOwn(pairs,data.pair)) return reply(400);
      } catch {return reply(400);}
      if (cache.has(data.pair)) return reply(200,cache.get(data.pair),"application/json");
      if (busy || Date.now()<next) return reply(429);
      busy=true;
      try {
        const facts=[];
        for(const id of pairs[data.pair]){
          const reading=await describe(id,"preview",true);
          const approved=reviewed[id].observed;
          facts.push(combine([reading,approved],approved.span));
        }
        cache.set(data.pair,JSON.stringify(facts));
        return reply(200,cache.get(data.pair),"application/json");
      } catch {return reply(503);}
      finally { busy=false; next=Date.now()+2000; }
    }
    if(req.method!=="GET" && req.method!=="HEAD") return reply(405);
    try {
      const pathname=new URL(req.url,"http://"+host).pathname;
      const file=await realpath(resolve(local,"."+pathname+(pathname.endsWith("/")?"index.html":"")));
      if(!file.startsWith(resolve(local)+sep)) return reply(404);
      let body=await readFile(file);
      if (enabled && extname(file)===".html")
        body=body.toString().replace('data-vision="replay"','data-vision="private"');
      return reply(200,body,types[extname(file)]??"application/octet-stream");
    } catch {return reply(404);}
  }).listen(port,"127.0.0.1");
}
if(process.argv[1]===fileURLToPath(import.meta.url)) privatePreview();
