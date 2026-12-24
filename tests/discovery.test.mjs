import test from "node:test";
import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import { application, articleData, dataset, jsonLd } from "../scripts/structured-data.mjs";

const origin = "https://facescorecard.com";
const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");
const file = path => stat(new URL("../" + path, import.meta.url));
const study = "/research/attractiveness-test-repeatability/";
const choice = "/blog/choosing-a-profile-photo/";

test("each article has its own visible headline, verified date and share image", async () => {
  const images = new Set();
  for (const [route, title, day] of [
    [choice, "Would you pick the same profile photo if we swapped A and B?", "2026-12-13"],
    ["/blog/what-an-attractiveness-test-measures/", "What can an attractiveness test tell you about a photo?", "2026-12-06"],
  ]) {
    const html = await read("site" + route + "index.html");
    const data = articleData(origin, route, html, "Test");
    assert.equal(data.headline, title);
    assert.equal(data.datePublished, day);
    assert.equal(data.url, origin + route);
    assert.ok((await file("site" + new URL(data.image).pathname)).isFile());
    images.add(data.image);
    assert.throws(() => articleData(origin, route, html.replace("<time ", "<span "), "Test"));
    assert.throws(() => articleData(origin, "/blog/new/", html, "Test"));
  }
  assert.equal(images.size, 2);
});

test("the homepage exposes the comparison, article and study without waiting for scripts", async () => {
  const html = await read("site/index.html");
  assert.equal(html.match(/id="photo-start"/g)?.length, 1);
  assert.ok(html.includes('href="' + choice + '"'));
  assert.ok((await read("site" + choice + "index.html")).includes('href="/#photo-review"'));
  for (const path of ["", "method/", "guides/read-your-score/"]) {
    const source = await read("site/" + path + "index.html");
    const link = source.match(/href="\/research\/attractiveness-test-repeatability\/#([^"]+)"/);
    assert.ok(link, path);
    assert.ok((await read("site" + study + "index.html")).includes('id="' + link[1] + '"'));
  }
});

test("sample thumbnails remain separate from the full-size scoring inputs", async () => {
  const samples = JSON.parse(await read("site/samples.json"));
  for (const id of [samples.studio.id, samples.hero.id, "maya", "kai"]) {
    const small = await file("site/assets/thumbs/" + id + ".webp");
    assert.ok(small.size > 0 && small.size < (await file("site/assets/" + id + ".webp")).size);
  }
  assert.ok((await read("site/assets/tool.js")).includes('fetch("/assets/" + name + ".webp")'));
});

test("research links to its published CSV and localized apps keep their own URLs", async () => {
  const data = dataset(origin, study);
  const csv = new URL(data.distribution.contentUrl);
  assert.equal(csv.origin, origin);
  assert.ok((await read("site" + csv.pathname)).startsWith("group,sample,condition,"));
  const app = application(origin, "/it/psl-scale/", "PSL Scale", "it");
  assert.equal(app.url, origin + "/it/psl-scale/");
  assert.equal(app.inLanguage, "it");
  assert.equal(app.publisher["@id"], data.publisher["@id"]);
  assert.equal(jsonLd({name: "</script>"}).match(/<\/script>/g)?.length, 1);
});

test("the guide, sample and reading links have matching targets", async () => {
  const guide = await read("site/guides/facial-symmetry/index.html");
  const tool = await read("site/tools/facial-symmetry-test/index.html");
  const template = await read("templates/specialty-tool.html");
  assert.ok(guide.includes('href="/tools/facial-symmetry-test/#specialty-sample"'));
  assert.ok(template.includes('id="specialty-sample"'));
  assert.ok(tool.includes('id="sym-example"'));
  const { studio } = JSON.parse(await read("site/samples.json"));
  assert.equal(studio.symmetry, "3%", "Refresh the 3-in-100 worked example when the portrait changes");
  const sv = JSON.parse(await read("templates/locale/sv-symmetry.json"));
  assert.ok(sv["The average gap is 3% of the distance between Sofia’s eyes."].includes("3 %"));
});
