// bun tools/lang-experiment/nb/takeexport.ts <export.html> --module <m> [--base <notebook.html>] [--into <module.js | notebook.html> --out <file>]
// Takes one module's in-page edits from an export (export_notebook, Save in place) and nothing else of the export.
// A $def holder whose text differs between the base's block and the export's is copied into the target, at the
// holder's AST range; every other byte of the target stays. Base: the notebook as lopebooks HEAD has it. Target:
// the module's lope-sync working copy (then run nb/push.ts <m>), or with --into/--out a block of a notebook copy.
// Refused, nothing written: the export's module has another shape than the base's (a $def added, removed, renamed
// or with other inputs; an import added, removed or retargeted): take that through a checkout. Also refused: a
// holder the target changed too (both sides edited it); and, for the working copy, a notebook on disk whose bootconf is
// not the base's (an export overwrote it: push.ts would test and keep that file).
import { readFileSync, writeFileSync } from "fs";
import { resolve } from "path";
import * as acorn from "acorn";
import { blockContent } from "../../lib/notebook-blocks.ts";
import { defsOf } from "../lite/nb.ts";
import { NOTEBOOK, OURS, committedNotebook, spliceBlocks, workingCopy } from "./common.ts";
const argv = process.argv.slice(2), at = (f: string) => (argv.includes(f) ? argv[argv.indexOf(f) + 1] : null);
const out = (s: string) => process.stdout.write(s + "\n"), fail = (s: string) => { out(`REFUSED ${s}`); process.exit(1); };
const mod = at("--module") ?? fail("--module is required"), into = at("--into"), outPath = at("--out");
if (into?.endsWith(".html") && !outPath) fail("an .html target needs --out");
if ([outPath, into && !outPath ? into : null].some((p) => p && resolve(p) === NOTEBOOK)) fail("this tool does not write the notebook; nb/push.ts does");
const read = (p: string) => readFileSync(p, "utf8");
const blockOf = (p: string, m = mod) => blockContent(read(p), m) ?? fail(`${p} has no block ${m}`);
const exp = blockOf(argv[0]), basePath = at("--base") ?? committedNotebook(), base = blockOf(basePath);
// push.ts builds its tested copy from the notebook on disk: one an export overwrote carries that export's bootconf
if (!into && blockContent(read(NOTEBOOK), "bootconf.json") !== blockContent(read(basePath), "bootconf.json")) fail(`${NOTEBOOK} is not the base (an export wrote it?): keep the export elsewhere, restore the notebook from git, then run this`);
const target = into?.endsWith(".html") ? blockOf(into) : read(into ?? workingCopy(mod));

// the module's shape: each $def's name and inputs by pid, and each import (name -> module, remote); loaders are formatting
const shape = (t: string) => JSON.stringify(defsOf(t).map((d) => (d.pid ? `${d.pid} ${d.name} [${d.inputs}]` : d.from ? `${d.name} <- ${d.from.module} ${d.from.name}` : null)).filter(Boolean).sort());
if (shape(exp) !== shape(base)) fail(`${mod}: the export's module has another shape than the base's (cells or imports added, removed or rewired)`);
// pid -> [start, end] of the top-level `const pid = …` initialiser
const holders = (t: string) => {
  const m = new Map<string, [number, number]>();
  for (const s of (acorn.parse(t, { ecmaVersion: "latest", sourceType: "module" }) as any).body)
    if (s.type === "VariableDeclaration") for (const d of s.declarations) if (d.id.type === "Identifier" && d.init) m.set(d.id.name, [d.init.start, d.init.end]);
  return m;
};
const [hE, hB, hT] = [exp, base, target].map(holders), text = (t: string, r?: [number, number]) => (r ? t.slice(r[0], r[1]) : null);
const pids = defsOf(base).filter((d) => d.pid).map((d) => d.pid!);
// a holder the target already has as the export has it is not taken again
const changed = pids.filter((p) => text(exp, hE.get(p)) !== text(base, hB.get(p)) && text(target, hT.get(p)) !== text(exp, hE.get(p)));
const conflict = changed.filter((p) => text(target, hT.get(p)) !== text(base, hB.get(p)));
if (conflict.length) fail(`${mod}: the target changed these holders too: ${conflict.join(", ")}`);
const taken = changed;
let next = target;
for (const p of [...taken].sort((a, b) => hT.get(b)![0] - hT.get(a)![0])) { const [s, e] = hT.get(p)!; next = next.slice(0, s) + text(exp, hE.get(p)) + next.slice(e); }
out(`${mod}: ${taken.length} of ${pids.length} holders taken from the export${taken.length ? ": " + taken.join(", ") : ""} (read them: a tab older than the base hands back old text)`);
// the export's other changes to our modules are not taken: listed so that an edit there is not lost unseen
for (const m of OURS.filter((m) => m !== mod)) {
  const e = blockOf(argv[0], m), b = blockOf(basePath, m), [he, hb] = [e, b].map(holders);
  const n = defsOf(b).filter((d) => d.pid && text(e, he.get(d.pid)) !== text(b, hb.get(d.pid))).length;
  if (shape(e) !== shape(b) || n) out(`not taken: ${m}: ${shape(e) !== shape(b) ? "another shape" : ""}${shape(e) !== shape(b) && n ? ", " : ""}${n ? n + " holders differ" : ""}`);
}
if (into?.endsWith(".html")) writeFileSync(outPath!, spliceBlocks(read(into), new Map([[mod, next]])));
else writeFileSync(outPath ?? into ?? workingCopy(mod), next);
out(`wrote ${outPath ?? into ?? workingCopy(mod)}${into?.endsWith(".html") ? "" : `; next: bun tools/lang-experiment/nb/push.ts ${mod}`}`);
