import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { runInNewContext } from "node:vm";

const boot = await readFile(new URL("../scripts/home-start.js", import.meta.url), "utf8");

function fixture(lang = "en-US") {
  const document = new EventTarget(), window = new EventTarget();
  const feedback = {}, photo = { files: [] }, studio = {}, kai = {};
  const handedOff = [];
  for (const control of [photo, studio, kai]) {
    control.setAttribute = name => handedOff.push([control, name]);
  }
  Object.defineProperty(photo, "value", { set() { photo.files = []; } });
  document.documentElement = { lang };
  document.getElementById = id => ({ feedback, photo })[id];
  let timeout;
  runInNewContext(boot, {
    document, window, AbortController,
    setTimeout(fn) { timeout = fn; },
    clearTimeout() { timeout = undefined; },
  });
  function send(type, target, dataTransfer) {
    const event = new Event(type, { cancelable: true });
    Object.defineProperty(event, "target", { value: target });
    event.dataTransfer = dataTransfer;
    (type === "error" ? window : document).dispatchEvent(event);
    return event.defaultPrevented;
  }
  return {
    feedback, photo, studio, kai, handedOff,
    choose() { photo.files = [{}]; send("change", photo); },
    sample(button) { send("click", { closest: () => button }); },
    drop(files) { return send("drop", { closest: () => true }, { types: ["Files"], files }); },
    ready() { send("scorecard-ready", document); },
    expire() { timeout?.(); },
    fail() { send("error", { tagName: "SCRIPT", src: "https://example.org/assets/tool.js?v=123" }); },
  };
}

test("an early selection survives until startup and hands off only once", () => {
  const f = fixture();
  f.choose();
  assert.match(f.feedback.textContent, /Starting/);
  f.ready();
  f.expire();
  f.sample(f.studio);
  f.ready();
  assert.equal(f.photo.files.length, 1);
  assert.deepEqual(f.handedOff, [[f.photo, "data-start-pending"]]);
});

test("an early sample replaces earlier choices and releases the old file", () => {
  const f = fixture("it");
  f.choose();
  f.sample(f.studio);
  f.sample(f.kai);
  assert.match(f.feedback.textContent, /Avvio/);
  assert.equal(f.photo.files.length, 0);
  f.ready();
  assert.equal(f.handedOff.length, 1);
  assert.equal(f.handedOff[0][0], f.kai);
});

test("a drop supersedes an early sample and an empty picker queues nothing", () => {
  const f = fixture();
  f.sample(f.kai);
  const files = [{}, {}];
  assert.ok(f.drop(files));
  f.ready();
  assert.equal(f.photo.files, files);
  assert.equal(f.handedOff[0][0], f.photo);
  const empty = fixture();
  empty.ready();
  assert.equal(empty.handedOff.length, 0);
});

test("failed or timed-out startup clears private input and leaves retry guidance", () => {
  for (const failure of ["expire", "fail"]) {
    const f = fixture("it");
    f.choose();
    f[failure]();
    if (failure === "fail") f.choose();
    f.ready();
    assert.match(f.feedback.textContent, /Ricarica/);
    assert.equal(f.photo.files.length, 0);
    assert.equal(f.handedOff.length, 0);
  }
});
