import test from "node:test";
import assert from "node:assert/strict";
import { ideas } from "../site/assets/cut-finder.js";
import { readFileSync } from "node:fs";
test("Italian haircut suggestions cover every combination with three distinct options", () => {
  const all = new Set();
  for (const profile of ["oval","round","square","heart","diamond","oblong"])
    for (const style of ["any","man","woman"])
      for (const size of ["short","medium","long"])
        for (const texture of ["straight","wavy","curly","coily"])
          for (const fringe of ["yes","no","maybe"])
            for (const routine of ["quick","air","styled"]) {
              const result = ideas({profile,style,size,texture,fringe,routine});
              assert.equal(result.length,3);
              assert.equal(new Set(result.map(c => c.title)).size,3);
              for (const card of result) assert.ok(Object.values(card).every(Boolean));
              all.add(JSON.stringify(result));
            }
  assert.equal(all.size,1944);
});
test("Haircut invitation is generic, and consent and preview guards precede event dispatch", () => {
  const src = readFileSync("site/assets/cut-finder.js","utf8");
  const url = new URL(src.match(/const invite = ".*(https:[^"]+)"/)[1]);
  assert.equal(url.href, "https://facescorecard.com/it/tagli-capelli-forma-del-viso/?utm_source=share&utm_medium=referral&utm_campaign=haircut_it#cut-finder");
  assert.match(src,/fscAnalyticsAllowed !== true.*noindex/);
});
test("An air-dried long cut and a styled curly cut prioritize different finishes", () => {
  const options = {profile:"oval", size:"long", style:"any", fringe:"maybe", routine:"air", texture:"straight"};
  assert.equal(ideas(options)[0].title, "Lungo pari");
  assert.equal(ideas({...options, routine:"styled",texture:"curly"})[0].title, "Lungo a strati");
});
