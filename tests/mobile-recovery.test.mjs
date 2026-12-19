import test from "node:test";
import assert from "node:assert/strict";
import { diagnose, beforeDeadline } from "../site/assets/failure.js";

test("diagnostics require consent, suppress previews and exclude arbitrary input", () => {
  const sent = [];
  globalThis.window = {gtag: (...args) => sent.push(args)};
  globalThis.document = {querySelector: () => null};
  try {
    assert.equal(diagnose("decode"), false);
    window.fscAnalyticsAllowed = false;
    assert.equal(diagnose("no_face"), false);
    window.fscAnalyticsAllowed = true;
    assert.equal(diagnose("private.JPG"), false);
    assert.equal(diagnose("decode", "private.JPG"), false);
    document.querySelector = () => ({});
    assert.equal(diagnose("decode"), false);
    document.querySelector = () => null;
    assert.equal(diagnose("multiple_faces", "compare"), true);
    assert.equal(diagnose("multiple_faces", "compare", true), true);
    assert.deepEqual(sent.map(a => a[1]), ["fsc_error_multiple_faces", "fsc_recovered"]);
    assert.deepEqual(sent[0][2], {send_to:"G-98LJG0BNMW",tool_id:"attractiveness_test",
      content_group:"multiple_faces",fsc_route:"compare",report_version:"3.2"});
    window.gtag = () => {throw new Error("blocked")};
    assert.equal(diagnose("camera_denied"), false);
  } finally {
    delete globalThis.window;
    delete globalThis.document;
  }
});

test("bounded model wait preserves real errors and permits a subsequent attempt", async () => {
  const timeout = new Error("model_timeout");
  await assert.rejects(beforeDeadline(new Promise(() => {}), 3, timeout), timeout);
  await assert.rejects(beforeDeadline(Promise.reject(new Error("offline")), 100, timeout), /offline/);
  assert.equal(await beforeDeadline(Promise.resolve(42), 100, timeout), 42);
});
