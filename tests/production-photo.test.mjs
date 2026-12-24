import {test} from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,readFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {bundlePhotoWorker} from "../scripts/profile-vision/deploy.mjs";

test("public photo release excludes all diagnostics, rehearsal capabilities and pilot access",async t=>{
  const dir=await mkdtemp(join(tmpdir(),"photo-bundle-"));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  await bundlePhotoWorker(dir,"live");
  const src=await readFile(join(dir,"_worker.js"),"utf8");
  assert.doesNotMatch(src,/X-Review-Check|FSC_PILOT_KEY|photo_invites|check=turnstile|intentionally-invalid-check|portrait-3|claimOnce/);
  assert.match(src,/X-Review-Turnstile/);
  assert.match(src,/X-Review-Ticket/);
  assert.match(src,/FSC_VISION_DISABLED/);
  assert.deepEqual(JSON.parse(await readFile(join(dir,"_routes.json"),"utf8")),
    {version:1,include:["/api/photo-review","/api/analytics-choice","/api/hair-vote"],exclude:[]});
});

test("rehearsal bundles do not include voting",async t=>{
  const dir=await mkdtemp(join(tmpdir(),"photo-routes-"));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  await bundlePhotoWorker(dir,"verify");
  assert.deepEqual(JSON.parse(await readFile(join(dir,"_routes.json"),"utf8")),
    {version:1,include:["/api/photo-review","/api/analytics-choice"],exclude:[]});
});
