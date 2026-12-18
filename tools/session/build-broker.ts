/** Build lopecode/notebooks/broker.html again, the page id.lopecode.com serves (spec R10): @tomlarkworthy/broker-page as broker.html
 *  has it (its canonical: change it there with sync-module first), and the import closure of it and of the bootloader, taken from
 *  atproto.html, where at-broker and its dependencies are canonical. Run it after one of those changes in atproto.html.
 *  usage: bun tools/session/build-broker.ts [--check]   (--check: build to a scratch path and print the module list) */
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

process.chdir(join(import.meta.dir, "../.."));

const SRC = "lopecode/notebooks/atproto.html", HOME = "lopecode/notebooks/broker.html", PAGE_ID = "@tomlarkworthy/broker-page";
const OUT = process.argv.includes("--check") ? "tools/scratch/host/broker-build/broker.html" : HOME;
const DIR = "tools/scratch/host/broker-build/src";
const lope = (...a: string[]) => execFileSync("tools/lope", a, { encoding: "utf8", maxBuffer: 64 << 20 });
rmSync(DIR, { recursive: true, force: true });
lope("unbundle", SRC, DIR);
const conf = JSON.parse(readFileSync(join(DIR, "lopecode.json"), "utf8"));
conf.bootloader ||= "@tomlarkworthy/bootloader";
const importsOf = (id: string): string[] => JSON.parse(lope("ls", `${id === PAGE_ID ? HOME : SRC}:${id}`, "--json")).imports
  .map((i: { module: string }) => i.module.replace(/^(d\/[0-9a-f]+)@\d+$/, "$1")); // a d/ import names a version; its block does not
const keep = new Set<string>(), queue = [PAGE_ID, conf.bootloader];
while (queue.length) {
  const id = queue.shift()!;
  if (keep.has(id)) continue;
  keep.add(id);
  queue.push(...importsOf(id));
}
const moduleIds = (root: string): string[] => readdirSync(root, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".js")).map((f) => f.slice(0, -3));
for (const id of moduleIds(join(DIR, "modules"))) if (!keep.has(id)) rmSync(join(DIR, "modules", id + ".js"));
for (const owner of readdirSync(join(DIR, "files"), { recursive: true, encoding: "utf8" }).filter((p) => p.split("/").length === 2)) if (!keep.has(owner)) rmSync(join(DIR, "files", owner), { recursive: true, force: true });
writeFileSync(join(DIR, "modules", PAGE_ID + ".js"), lope("cat", `${HOME}:${PAGE_ID}`));
const files = Object.fromEntries(Object.entries(conf.files || {}).filter(([id]) => [...keep].some((m) => id.startsWith(m + "/"))));
writeFileSync(join(DIR, "lopecode.json"), JSON.stringify({ ...conf, title: "lopecode · broker", description: "The page at id.lopecode.com that writes to your repository for a sandbox page, after you check what it will write. Opened alone it waits for a request.", mains: ["@tomlarkworthy/broker-page"], hash: "", headless: true, files }, null, 2));
mkdirSync("tools/scratch/host/broker-build", { recursive: true });
lope("bundle", DIR, "-o", OUT);
console.log(OUT, [...keep].sort().join(" "));
console.log(lope("ls", OUT).split("\n").slice(0, 4).join("\n"));
