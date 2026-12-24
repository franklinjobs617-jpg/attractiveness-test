import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { comparisonMetrics } from "../scripts/profile-vision/preview/metrics.js";

// Exercise the actual event functions without starting a camera, loading a model or sending hits.
const actions = [
  ["tool", "event", "test_complete", "attractiveness_test"],
  ["face-outline-tool", "track", "psl_lookup_sample_complete", "psl_scale"],
  ["face-outline-tool", "track", "psl_lookup_complete", "psl_scale"],
  ["face-outline-tool", "track", "test_start", "face_shape_detector"],
  ["specialty", "track", "test_complete", "facial_symmetry_test"],
  ["golden-ratio-tool", "track", "sample_start", "golden_ratio_face"],
];

for (const [file, name, event, id] of actions) {
  test(file + " checks current permission for " + event, async () => {
    const source = await readFile(new URL("../site/assets/" + file + ".js", import.meta.url), "utf8");
    const start = source.indexOf("function " + name + "(");
    const end = source.indexOf("\n}", start);
    assert.ok(start >= 0 && end > start);
    const window = { dataLayer: [] };
    const send = runInNewContext("(" + source.slice(start, end + 2) + ")", {window, tool:id, toolId:id});
    for (const allowed of [undefined, false, true, false, undefined, "granted", true]) {
      window.fscAnalyticsAllowed = allowed;
      const before = window.dataLayer.length;
      send(event);
      assert.equal(window.dataLayer.length - before, Number(allowed === true));
      if (allowed === true) assert.deepEqual({...window.dataLayer.at(-1)}, {event, tool_id:id});
    }
  });
}

test("comparison ignores a loaded container after withdrawal and never replays missed steps", () => {
  const page = {document:{querySelector:()=>true}, dataLayer:[]};
  const flow = comparisonMetrics(page);
  flow.open("sample");
  page.fscAnalyticsAllowed = true;
  flow.open("photo");
  page.fscAnalyticsAllowed = false;
  flow.ready("photo");
  flow.mark("photo_local_complete");
  page.fscAnalyticsAllowed = true;
  flow.mark("photo_priority_changed");
  assert.deepEqual(page.dataLayer.map(x=>x.event), ["photo_compare_open", "photo_priority_changed"]);
});
