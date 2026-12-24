import {test} from "node:test";
import assert from "node:assert/strict";
import {validSlot} from "../site/assets/saved-cuts.js";
import {weekIndex} from "../site/assets/photo-practice.js";

test("reject corrupt saved indices and unexpected fields",()=>{
  const counts=[7,3,3,4,3,3,3],good=[6,0,2,3,0,1,1];
  assert(validSlot(good,counts));
  for(const v of [null,{},[],good.concat("report"),good.slice(1),["1"],...["2",2.5,-1,7,null,{}].map(a=>[a,...good.slice(1)])]){
    assert(!validSlot(v,counts));
  }
});
test("practice changes each Monday UTC and rotates after four exercises",()=>{
  const day=86400000,start=Date.UTC(2026,11,21);
  assert.equal(weekIndex(start-1),3);
  for(let n=0;n<8;n++){
    const monday=start+7*day*n;
    assert.equal(weekIndex(monday),n%4);
    assert.equal(weekIndex(monday+7*day-1),n%4);
  }
});
