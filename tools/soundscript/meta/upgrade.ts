// Moves soundscript-meta.html to a newer canonical soundscript.html.
//   bun tools/soundscript/meta/upgrade.ts <meta.html> <canon.html> <base.html> <out.html> [--core <resolved.js>] [--runtime <resolved.js>]
// base.html: the canonical the meta fork's core and runtime last matched (git show <rev>:notebooks/soundscript.html).
// TAKE modules have no meta changes and are copied from canon. MERGE modules are three-way merged
// (git merge-file); a conflict stops the run and leaves <out>.<module>.js with markers. --core and --runtime give a
// resolved module, used only while canon's block hashes to <resolved>.canon.sha256.
import { readFileSync, writeFileSync } from "fs";
import { createHash } from "crypto";
import { spawnSync } from "child_process";
import { findSpan, blockContent, rawBlock, blocks } from "../../lib/notebook-blocks.ts";

const TAKE = ["soundscript-checker", "soundscript-spec", "soundscript-tutorial", "soundscript-breakout", "soundscript-reducer", "soundscript-model", "soundscript-mandelbrot-band", "soundscript-mandelbrot", "soundscript-area", "soundscript-polyglot", "soundscript-lint-page"].map((m) => `@tomlarkworthy/${m}`);
// modules a TAKE module imports that meta may lack (the tutorial imports annotate since 2026-12): canon's, added if missing
const DEPS = ["annotate"].map((m) => `@tomlarkworthy/${m}`);
const MERGE = ["soundscript-runtime", "soundscript"].map((m) => `@tomlarkworthy/${m}`);

const [metaP, canonP, baseP, outP, ...rest] = process.argv.slice(2);
if (!outP) throw new Error("usage: upgrade.ts <meta.html> <canon.html> <base.html> <out.html> [--core <resolved.js>] [--runtime <resolved.js>]");
// a resolved module replaces the merge, so it holds only while canon's block is the one it was resolved against
const flag = (f: string) => { const i = rest.indexOf(f); return i >= 0 ? rest[i + 1] : null; };
const resolvedPath: Record<string, string | null> = { soundscript: flag("--core"), "soundscript-runtime": flag("--runtime") };
const canon = readFileSync(canonP, "utf8"), base = readFileSync(baseP, "utf8");
let html = readFileSync(metaP, "utf8");

const swap = (id: string, block: string) => {
  const s = findSpan(html, id);
  if (!s) throw new Error(`${id} not in ${metaP}`);
  html = html.slice(0, s.start) + block + html.slice(s.end);
};
const withContent = (id: string, content: string) => {
  const b = rawBlock(html, id)!;
  return b.slice(0, b.indexOf(">") + 1) + "\n" + content + "\n</script>";
};

const sha = (t: string) => createHash("sha256").update(t).digest("hex");
const resolved: Record<string, string> = {};
for (const [short, p] of Object.entries(resolvedPath)) {
  if (p === null) continue;
  const want = readFileSync(p.replace(/\.js$/, ".canon.sha256"), "utf8").trim(), got = sha(blockContent(canon, `@tomlarkworthy/${short}`)!);
  if (got !== want) throw new Error(`canon's ${short} changed since ${p} was resolved (${got} != ${want}): merge it again`);
  resolved[short] = readFileSync(p, "utf8");
}
for (const id of DEPS) {
  const b = rawBlock(canon, id) ?? (() => { throw new Error(`${id} not in canon`); })();
  if (findSpan(html, id)) swap(id, b);
  else { const at = findSpan(html, TAKE[0])!.start; html = html.slice(0, at) + b + "\n" + html.slice(at); console.log(`added ${id}`); }
}
for (const id of TAKE) swap(id, rawBlock(canon, id) ?? (() => { throw new Error(`${id} not in canon`); })());
// attachments of the soundscript modules (tutorial examples, the core's memos): canon's where meta has the block
for (const b of blocks(canon)) if (/^@tomlarkworthy\/soundscript[^/]*\/./.test(b.id) && findSpan(html, b.id) && rawBlock(html, b.id) !== rawBlock(canon, b.id)) { swap(b.id, rawBlock(canon, b.id)!); console.log(`attachment ${b.id}`); }
for (const b of blocks(canon)) if (/^@tomlarkworthy\/soundscript[^/]*\/./.test(b.id) && !findSpan(html, b.id)) console.error(`attachment only in canon, not added: ${b.id}`);
let failed = false;
for (const id of MERGE) {
  const short = id.split("/")[1];
  if (resolved[short] !== undefined) { swap(id, withContent(id, resolved[short].replace(/\n$/, ""))); console.log(`${id}: resolved file`); continue; }
  const f = (tag: string, t: string) => { const p = `${outP}.${short}.${tag}.js`; writeFileSync(p, t + "\n"); return p; };
  const mine = f("meta", blockContent(html, id)!), b = f("base", blockContent(base, id)!), theirs = f("canon", blockContent(canon, id)!);
  const r = spawnSync("git", ["merge-file", "-p", "-L", "meta", "-L", "base", "-L", "canon", mine, b, theirs], { encoding: "utf8", maxBuffer: 1 << 28 });
  if (r.status !== 0) { writeFileSync(`${outP}.${short}.js`, r.stdout); console.error(`${id}: ${r.status} conflicts, see ${outP}.${short}.js`); failed = true; continue; }
  swap(id, withContent(id, r.stdout.replace(/\n$/, "")));
  console.log(`${id}: merged clean`);
}
if (failed) process.exit(1);
writeFileSync(outP, html);
console.log(`wrote ${outP}`);
