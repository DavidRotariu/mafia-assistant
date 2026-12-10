// After `next build`: list every file in out/ into the service worker's precache, versioned by a hash of the
// build, and write out/sw.js. A new deploy = new hash = new service worker = "New version: Reload" in the app.
import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join, relative, sep } from "node:path";

const OUT = new URL("../out/", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = await Promise.all(entries.map((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)])));
  return files.flat();
}

const files = (await walk(OUT)).filter((f) => !f.endsWith(`${sep}sw.js`)).sort();
const hash = createHash("sha256");
const urls = [];
for (const f of files) {
  const url = "/" + relative(OUT, f).split(sep).join("/");
  urls.push(encodeURI(url));
  hash.update(url).update(await readFile(f));
}
const version = hash.digest("hex").slice(0, 12);
const template = await readFile(new URL("./sw-template.js", import.meta.url), "utf8");
const sw = template.replace("__VERSION__", version).replace("__PRECACHE__", JSON.stringify(urls, null, 2));
await writeFile(join(OUT, "sw.js"), sw);
console.log(`sw.js: ${urls.length} files precached, version ${version}`);
