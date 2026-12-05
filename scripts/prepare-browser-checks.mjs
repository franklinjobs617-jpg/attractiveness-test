// The public build never contains the browser harness or the independent fixture.
import { cp, mkdir, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
const build = spawnSync(process.execPath, ["scripts/build.mjs"], {
  stdio: "inherit",
  env: { ...process.env, SITE_URL: "" },
});
if (build.status !== 0) process.exit(build.status ?? 1);
const out = new URL("../dist/qa/", import.meta.url);
await mkdir(out, { recursive: true });
await cp(new URL("../tests/browser/", import.meta.url), out, {
  recursive: true,
});
const url =
  "https://raw.githubusercontent.com/scikit-image/scikit-image/v0.24.0/skimage/data/astronaut.png";
const response = await fetch(url);
if (!response.ok) throw Error("Independent test fixture unavailable");
const bytes = Buffer.from(await response.arrayBuffer());
if (
  createHash("sha256").update(bytes).digest("hex") !==
  "88431cd9653ccd539741b555fb0a46b61558b301d4110412b5bc28b5e3ea6cb5"
)
  throw Error("Independent test fixture changed");
await writeFile(new URL("astronaut.png", out), bytes);
console.log(
  "Serve dist locally and open /qa/ to run the checks. A normal build excludes /qa/.",
);
