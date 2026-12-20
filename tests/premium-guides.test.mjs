import {test} from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {shapeCuts,shapePage} from "../scripts/shape-cuts.mjs";
import {renderLongFace} from "../scripts/long-face.mjs";
import {lengthStudio} from "../scripts/length-studio.mjs";
import {frames} from "../scripts/frames.mjs";
import {ideas} from "../site/assets/cut-finder.js";

test("photo guides keep all lengths, a specific comparison and one salon brief",async()=>{
  const form=await readFile("templates/locale/it/cut-finder.html","utf8");
  const pages=[...shapeCuts.map(p=>shapePage(p,form)),await renderLongFace("site",form)];
  for(const [i,key] of ["round","square","oblong"].entries()){
    const body=lengthStudio(pages[i],key);
    assert.equal(body.match(/data-look=/g).length,3);
    assert.equal(body.match(/id="cut-options"/g).length,1);
    assert.equal(body.match(/class="hair-pair"/g).length,1);
    assert.ok(body.includes("/lookbook/cut-"+i+".webp"));
    assert.ok(body.includes('name="'+(i===2?"goal":"intent")+'"'));
    assert.doesNotMatch(body,/undefined|\{\{|type="file"/);
  }
});
test("a change of purpose modifies the recommendation and the instructions",()=>{
  for(const profile of ["round","square"])
    for(const texture of ["straight","wavy","curly","coily"])
      for(const size of ["short","medium","long"])
        for(const routine of ["air","quick","styled"])
          for(const fringe of ["yes","no","maybe"]){
            const settings={profile,texture,size,routine,fringe,style:"any"};
            const [a,b]=["echo","contrast"].map(intent=>ideas({...settings,intent}));
            for(const result of [a,b])assert.equal(new Set(result.map(c=>c.why)).size,3);
            assert.notDeepEqual(a.map(v=>v.title),b.map(v=>v.title));
            for(const cut of a)assert.notEqual(cut.advice,b.find(v=>v.title===cut.title).advice);
          }
});
test("each local frame guide offers 12 explanations, 6 photo comparisons and 4 fit paths",()=>{
  for(const lang of ["sv","it"]){
    const html=frames(lang);
    assert.equal(new Set(html.match(/frame-\d.webp/g)).size,6);
    assert.equal(new Set(html.match(/class="fr-why">[^<]+/g)).size,12);
    assert.equal(html.match(/data-tip=/g).length,4);
    assert.ok(html.includes('id="frame-zoom"'));
    assert.ok(html.includes('id="frame-image"'));
  }
});
