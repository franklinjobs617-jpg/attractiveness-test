import {test} from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {shapeCuts,shapePage} from "../scripts/shape-cuts.mjs";
import {languageAlternates} from "../scripts/italian.mjs";
for(const p of shapeCuts) test(p.key+" has one fixed profile, three lengths and no false alternates",async()=>{
 const html=shapePage(p,await readFile("templates/locale/it/cut-finder.html","utf8"));
 assert.equal(html.match(/<h1>/g).length,1);
 assert.equal(html.match(/data-length=/g).length,3);
 assert.ok(html.includes('name="profile"><option value="'+p.key+'"'));
 assert.doesNotMatch(html,/\{\{|type="file"/);
 assert.equal(languageAlternates(p.route,"https://facescorecard.com"),"");
});
