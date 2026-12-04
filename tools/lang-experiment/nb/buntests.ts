// bun tools/lang-experiment/nb/buntests.ts [--fast] [file...]: runs each lite/**/*.test.ts (or the files given) one at a
// time (`bun test ./<path>` from tools/lang-experiment), one line per file and a total. Exits 1 on a failure not in
// KNOWN, or on a known failure that changed. Logs go to nb/.cache/buntests/. --fast leaves out the files in SLOW.
import { spawnSync } from "child_process";
import { mkdirSync, writeFileSync } from "fs";
import { join } from "path";
import { Glob } from "bun";
import { CACHE } from "./common.ts";

const LANG = join(import.meta.dir, "..");
const LOGS = join(CACHE, "buntests");
// incr.test.ts takes over 25 minutes
const SKIP = ["lite/infer/attack/incr.test.ts"];
// seconds alone on 2026-12-04: delivery 768, live 369, cp 174, syntax 155 (the rest: 264 s)
const SLOW = ["lite/browser/delivery.test.ts", "lite/infer/attack/live.test.ts", "lite/infer/cp.test.ts", "lite/syntax.test.ts"];
// a known failure: its test names and the "+" lines of its diff must be exactly these
const KNOWN: Record<string, { fails: string[]; diff?: string[]; why: string }> = {
  "lite/infer/infer.test.ts": {
    fails: ["the port and the Checker agree on the corpus and the probes; the control differs"],
    diff: ["  unexpected ss:lite/soundscript/.scratch/checker-port/probes/mapnoargs.ss.ts @364",
      "  unexpected ssx:lite/soundscript/.scratch/checker-port/probes/mapnoargs.ss.ts @364"],
    why: "both sides crash on the frozen registry for a bare Map (the probe mapnoargs, two rows)",
  },
};

const fast = process.argv.includes("--fast"), given = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const files = (given.length ? given : [...new Glob("lite/**/*.test.ts").scanSync(LANG)])
  .filter((f) => !f.split("/").includes(".scratch") && !SKIP.includes(f) && !(fast && SLOW.includes(f))).sort();
mkdirSync(LOGS, { recursive: true });
const same = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i]);
let pass = 0, fail = 0, bad = 0;
const t0 = performance.now();
for (const f of files) {
  const t = performance.now();
  const r = spawnSync("bun", ["test", "./" + f], { cwd: LANG, encoding: "utf8", maxBuffer: 256 << 20 });
  const text = (r.stdout ?? "") + (r.stderr ?? "");
  writeFileSync(join(LOGS, f.replace(/\//g, "_") + ".log"), text);
  // bun's test() counts; else what a script prints: "N pass, M fail", "N of M ... pass", "N failure(s)", or its
  // "pass ..." and "FAIL ..." lines; null when the file printed none of them
  const count = (w: string) => Number(text.match(new RegExp(`^ *(\\d+) ${w}$`, "m"))?.[1] ?? 0);
  let p: number | null = null, n: number | null = null;
  const add = (a: number, b: number | null) => { p = (p ?? 0) + a; if (b !== null) n = (n ?? 0) + b; };
  if (count("pass") + count("fail") > 0) [p, n] = [count("pass"), count("fail")];
  else for (const l of text.split("\n")) {
    let m;
    if ((m = /(\d+) (?:\S+ )?pass(?:es)?, (\d+) fail/.exec(l))) add(Number(m[1]), Number(m[2]));
    else if ((m = /^(\d+) of (\d+) .*pass/.exec(l))) add(Number(m[1]), Number(m[2]) - Number(m[1]));
    else if ((m = /(\d+) failure\(s\)/.exec(l))) { n = (n ?? 0) + Number(m[1]); }
  }
  if (p === null && n === null) { const ls = text.split("\n"); p = ls.filter((l) => l.startsWith("pass ")).length || null; n = ls.filter((l) => l.startsWith("FAIL ")).length || (p === null ? null : 0); }
  const names = [...text.matchAll(/^\(fail\) (.*?)(?: \[[\d.]+ms\])?$/gm)].map((m) => m[1]).sort();
  const diff = [...text.matchAll(/^\+ +"(.*)",?$/gm)].map((m) => m[1]).sort();
  const k = KNOWN[f];
  let verdict = r.status !== 0 || (n ?? 0) > 0 ? "FAIL" : p === null && n === null ? "FAIL (nothing counted)" : "ok";
  if (k && verdict === "FAIL") verdict = same(names, [...k.fails].sort()) && same(diff, [...(k.diff ?? diff)].sort()) ? "known" : "FAIL (known changed)";
  if (k && verdict === "ok") verdict = "ok (known failure gone: remove it from KNOWN)";
  if (verdict.startsWith("FAIL")) bad++;
  pass += p ?? 0; fail += n ?? 0;
  console.log(`${f}  ${p ?? "-"} pass  ${n ?? "-"} fail  ${((performance.now() - t) / 1000).toFixed(1)} s  ${verdict}${verdict === "known" ? ": " + k.why : ""}`);
}
console.log(`total: ${files.length} files, ${pass} pass, ${fail} fail, ${bad} unexpected, ${((performance.now() - t0) / 1000).toFixed(0)} s${fast ? " (--fast)" : ""}`);
process.exit(bad ? 1 : 0);
