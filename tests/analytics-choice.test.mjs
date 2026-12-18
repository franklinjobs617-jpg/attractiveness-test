import {test} from "node:test";
import assert from "node:assert/strict";
import {handle} from "../scripts/profile-vision/cloud-worker.mjs";

test("analytics prompt exposes only a private boolean and never touches photo services", async ()=>{
  for (const [country,ask] of [["SE",true],["IT",true],["US",false],["XX",true],[undefined,true]]) {
    const request = new Request("https://facescorecard.com/api/analytics-choice");
    request.cf = {country};
    const response = await handle(request,{});
    assert.match(response.headers.get("Cache-Control"),/no-store/);
    assert.deepEqual(await response.json(),{ask});
  }
});
