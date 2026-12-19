import {test} from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {ideas} from "../site/assets/cut-finder.js";
import {italianAlternate,languageAlternates} from "../scripts/italian.mjs";
import {longFace,renderLongFace} from "../scripts/long-face.mjs";

test("Dedicated Italian guide shares the finder without replacing an English alternate", async () => {
  const template = await readFile("templates/locale/it/cut-finder.html","utf8");
  const html = await renderLongFace("site",template);
  assert.equal(italianAlternate(longFace.source),"/it/tagli-capelli-forma-del-viso/");
  assert.equal(languageAlternates(longFace.route,"https://facescorecard.com"),"");
  assert.equal((html.match(/<h1>/g)||[]).length,1);
  assert.equal((html.match(/data-length=/g)||[]).length,3);
  assert.match(html,/name="goal"/);
  assert.match(html,/value="oblong">Allungato/);
  assert.doesNotMatch(html,/\{\{|<input type="file"|data-hair-shape/);
});

test("648 long-face combinations respect the chosen effect, length and fringe",()=>{
  let count=0;
  for (const style of ["any","man","woman"])
    for (const size of ["short","medium","long"])
      for (const texture of ["straight","wavy","curly","coily"])
        for (const fringe of ["yes","no","maybe"])
          for (const routine of ["quick","air","styled"]) {
            const opts={profile:"oblong",size,texture,style,fringe,routine};
            const wide=ideas({...opts,goal:"width"});
            const line=ideas({...opts,goal:"line"});
            for(const result of [wide,line]) {
              count++;
              assert.equal(new Set(result.map(c=>c.title)).size,3);
              for(const c of result) {
                assert.doesNotMatch(JSON.stringify(c),/undefined/);
                if (fringe==="no") assert.match(c.note,/Niente frangia/);
                assert.notEqual(c.advice,ideas(opts).find(v=>v.title===c.title).advice);
              }
            }
            for(const c of wide) assert.notEqual(c.advice,line.find(v=>v.title===c.title).advice);
          }
  assert.equal(count,648);
});
