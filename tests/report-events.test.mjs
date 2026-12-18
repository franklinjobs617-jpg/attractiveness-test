import test from "node:test";
import assert from "node:assert/strict";
import { reportEvent } from "../site/assets/report-events.js";
test("consent, no duplication, closed fields and local previews",()=>{
  const calls=[];
  globalThis.document={documentElement:{lang:"sv"},querySelector:()=>null};
  globalThis.window={gtag:(...args)=>calls.push(args)};
  assert.equal(reportEvent("report_feedback"),false);
  window.fscAnalyticsAllowed=true;
  assert.equal(reportEvent("test_complete"),false);
  assert.ok(reportEvent("report_feedback",{kind:"sample",mode:"single"},{answer:"no",reason:"privacy",name:"private",score:8}));
  assert.deepEqual(calls[0][2],{send_to:"G-98LJG0BNMW",language:"sv",tool_id:"attractiveness_test",report_version:"2.6",report_source:"sample",report_mode:"single",answer:"no",reason:"privacy"});
  document.querySelector=()=>true;
  assert.equal(reportEvent("report_feedback",null,{reason:"private"}),false);
  assert.equal(calls.length,1);
  assert.equal(window.faceScorecardReportEvents[0].reason,undefined);
});
