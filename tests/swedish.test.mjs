import test from "node:test";
import assert from "node:assert/strict";
import {messages} from "../site/assets/locale/sv.js";
import {languageAlternates} from "../scripts/italian.mjs";
test("Swedish copy preserves variables and labels cloud transfers",()=>{
  const fields = s=>s.match(/\{\w+\}/g)?.sort() || [];
  for(const [key,value] of Object.entries(messages)) assert.deepEqual(fields(value),fields(key),key);
  const consent=Object.keys(messages).find(key=>key.includes("Both photos show only me"));
  assert.match(messages[consent],/18.*mig.*OpenAI/);
});
test("shared home alternates never advertise Swedish versions of unrelated tasks",()=>{
  for(const route of ["/","/it/","/sv/"]) {
    assert.equal(languageAlternates(route,""),languageAlternates("/",""));
    assert.match(languageAlternates(route,""),/hreflang="sv" href="\/sv\/"/);
  }
  assert.doesNotMatch(languageAlternates("/privacy/",""),/hreflang="sv"/);
});
