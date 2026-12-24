import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {ideas} from "../site/assets/cut-finder.js";
import {svHair} from "../site/assets/locale/sv-hair.js";
import {languageAlternates} from "../scripts/italian.mjs";
import {localizeTemplate} from "../scripts/localize-template.mjs";

test("sv finder shares the form, generic campaign and reciprocal alternates",()=>{
  const form=localizeTemplate(readFileSync("templates/locale/it/cut-finder.html","utf8"),
    JSON.parse(readFileSync("templates/locale/sv-finder.json","utf8")),"sv");
  assert.match(form,/Visa tre frisyrförslag/);
  assert.equal(form.match(/<select /g).length,6);
  const url="/sv/frisyr-efter-ansiktsform/";
  const links=languageAlternates(url,"");
  for (const path of [url,"/guides/hairstyles-for-your-face-shape/","/it/tagli-capelli-forma-del-viso/"]) {
    assert.ok(links.includes(path));
    assert.equal(languageAlternates(path,""),links);
  }
  const src=readFileSync("site/assets/cut-finder.js","utf8");
  assert.ok(src.includes(url+"?utm_source=share&utm_medium=referral&utm_campaign=haircut_sv#cut-finder"));
});
test("Swedish and Italian choices keep the same three ranked cuts for 1944 preferences",()=>{
  const titles = {
    short:["Corto pieno","Pixie scalato","Corto con riga laterale"],
    medium:["Caschetto pieno","Taglio scalato alle spalle","Lob con riga laterale"],
    long:["Lungo pari","Lungo a strati","Lungo con riga laterale"],
  };
  let n=0;
  for(const profile of ["round","oval","square","heart","diamond","oblong"])
    for(const size of ["medium","short","long"])
      for(const texture of ["straight","wavy","curly","coily"])
        for(const fringe of ["yes","no","maybe"])
          for(const style of ["man","woman","any"])
            for(const routine of ["air","quick","styled"]) {
              const opts={profile,size,texture,fringe,style,routine};
              const sv=ideas(opts,svHair), it=ideas(opts);
              assert.deepEqual(sv.map(c=>svHair.cuts[size].indexOf(c.title)),it.map(c=>titles[size].indexOf(c.title)));
              for(const cut of sv) {
                assert.ok(Object.values(cut).every(Boolean));
                assert.doesNotMatch(JSON.stringify(cut),/undefined|taglio|frangia|capelli/);
                if(fringe==="no")assert.match(cut.note,/utan lugg/);
              }
              n++;
            }
  assert.equal(n,1944);
});

test("the Swedish short-hair comparison changes the stylist note for the same cut", () => {
  const base={profile:"round",size:"short",texture:"curly",style:"any",routine:"quick"};
  const choices=fringe=>ideas({...base,fringe},svHair);
  for (const [i,title] of svHair.cuts.short.entries()) {
    for (const fringe of ["yes","no"]) {
      const cut=choices(fringe).find(item=>item.title===title);
      assert.equal(cut.note,svHair.shortRoundFringes[fringe][i]+" "+svHair.routines.quick);
    }
  }
  assert.ok(choices("maybe").every(c=>c.note.startsWith(svHair.fringes.maybe)));
  for (const other of [{size:"medium"},{profile:"heart"}]) {
    assert.ok(ideas({...base,...other,fringe:"yes"},svHair).every(c=>c.note.startsWith(svHair.fringes.yes)));
  }
});
