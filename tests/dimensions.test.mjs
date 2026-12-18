import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {imageSize,limitDimensions,readPhoto} from "../site/assets/analysis.js";
test("header limits run before decoding",async()=>{
  const png=Buffer.alloc(32);
  png.set([137,80,78,71]);
  png.writeUInt32BE(8000,16);png.writeUInt32BE(6000,20);
  await assert.rejects(readPhoto(new Blob([png])),{code:"image_dimensions"});
  const jpg=Buffer.alloc(32);
  jpg.set([255,216,255,225,0,4,0,0,255,194,0,17,8,4,0,8,0]);
  assert.deepEqual(imageSize(jpg),[2048,1024]);
  assert.ok(imageSize(await readFile("site/assets/studio.webp")).every(n=>n>160));
  assert.doesNotThrow(()=>limitDimensions([6000,4000],false));
  assert.throws(()=>limitDimensions([6000,4000],true),{code:"image_dimensions"});
  assert.equal(imageSize(jpg.slice(0,12)),undefined);
});
