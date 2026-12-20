import {test} from "node:test";
import assert from "node:assert/strict";
import {barber,barberPage,examples} from "../scripts/barber.mjs";
import {languageAlternates} from "../scripts/italian.mjs";

test("Men's barber brief has independent search intent and fixed pairs",()=>{
 const html=barberPage();
 assert.equal(barber.route,"/it/tagli-capelli-uomo/");
 assert.equal(languageAlternates(barber.route,"https://facescorecard.com"),"");
 assert.equal(html.match(/<h1>/g).length,1);
 assert.equal(html.match(/data-example=/g).length,3);
 assert.equal(new Set(examples.flatMap(p=>p.requests)).size,6);
 assert.equal(html.match(/data-line=/g).length,6);
 assert.doesNotMatch(html,/type="file"|undefined|{{/);
 for(const key of ["tondo","lungo","quadrato"]) assert.ok(html.includes('/it/tagli-capelli-viso-'+key+'/'));
});
