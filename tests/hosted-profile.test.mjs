import test from "node:test";
import assert from "node:assert/strict";
import { cp, mkdtemp, mkdir, readFile, writeFile, rm, readdir } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { installLab } from "../scripts/profile-vision/install.mjs";

test("the default profile build serves bilingual guides and local comparison without an upload route", async t => {
  const dist = await mkdtemp(join(tmpdir(), "profile-static-"));
  t.after(() => rm(dist, { recursive: true, force: true }));
  const read = path => readFile(join(dist, path), "utf8");
  // Use the real module graph so this fixture also checks versioned imports.
  await mkdir(join(dist, "assets"));
  for (const file of ["profile.js", "tool.js", "analysis.js"]) {
    await cp(new URL("../site/assets/" + file, import.meta.url), join(dist, "assets", file));
  }
  for (const prefix of ["", "it/"]) {
    await mkdir(join(dist, prefix, "privacy"), { recursive: true });
    await writeFile(join(dist, prefix, "index.html"),
      '<head><script type="module" src="/assets/tool.js"></script></head><dialog id="profile-dialog"></dialog><section id="how-it-works"></section>');
    await writeFile(join(dist, prefix, "privacy/index.html"),
      '<section aria-labelledby="privacy-data"></section>');
  }
  const blog = "blog/what-an-attractiveness-test-measures";
  await mkdir(join(dist, blog), { recursive: true });
  await writeFile(join(dist, blog, "index.html"), "<main></main>");
  await installLab(dist);
  assert.match(await read("assets/profile-lab/personal.js"), /\.\.\/analysis\.js\?v=[a-f0-9]{12}"/);
  for (const prefix of ["", "it/"]) {
    const html = await read(prefix + "index.html");
    assert.match(html, /src="\/assets\/tool\.js\?v=[a-f0-9]{12}"/);
    assert.match(html, /data-vision="replay"/);
    assert.doesNotMatch(html, /data-pilot/);
    assert.equal((html.match(/class="tour-step"/g) ?? []).length, 5);
    assert.match(await read(prefix + "privacy/index.html"), /id="photo-review-data"/);
    const vtt = await read("assets/profile-lab/how/" + (prefix ? "it" : "en") + ".vtt");
    assert.equal(vtt.split("-->").length - 1, 12);
  }
  const assets = await readdir(dist, { recursive: true });
  for (const file of assets) {
    assert.doesNotMatch(file, /(^|[/\\])(_worker\.js|_routes\.json|invite\.js|.*\.env)$/);
    if (file.endsWith(".js")) assert.doesNotMatch(await read(file), /\/api\/photo-review|OPENAI_API_KEY/);
  }
  assert.match(await read(blog + "/index.html"), /\/blog\/choosing-a-profile-photo\//);
});
