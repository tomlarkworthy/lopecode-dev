// bun lite/infer/attack/run-sets.ts [--off] [--force] [--sets a,b] [--only s]: every attack program through the live
// checker (lite/core.ts), an accepted one run by observe.ts (runCells: the compiled cells' own text, events pumped).
// Sets: freeze (selfhost/freeze-attack b1-b7, 315), attack2 (252), attack1 (8), oldspec (49), oldvariants (239),
// runtime (98), new (b-attacks.ts, 70), h6 (h6-attacks.ts), freeze2 (selfhost/freeze-attack2 b0-b11, 309), h7
// (h7-attacks.ts), freeze3 (selfhost/freeze-attack3 b1-b11, 360; its c0 controls run without the checker and are counted
// apart: each must fire), h8 (h8-attacks.ts), h9 (h9-attacks.ts, attacks on rule set R), m1 (m1-attacks.ts: memo, [mut-nested], R-M; its m1-ctl controls are
// counted apart and must fire; a `memo` program is also compared with its memoStrip variant), k1 (k1-attacks.ts: the deep R-K
// test and the strip of what a cell exposes; its k1-ctl controls fire only with SS_MEASURE_REG=0), p1 (p1-attacks.ts: a function published
// before its body ends, then a write; read by its drives and by observe.ts's publish tap; p1-ctl-let fires in both modes, the
// other p1-ctl controls only with SS_MEASURE_REG=0), f1 (f1-attacks.ts: S4.12, freeze-attack7's causes observed by a
// second cell; controls as that file says), g1 (g1-attacks.ts, e1: closure registration gaps G1-G5 of freeze-attack8,
// read with SS_MEASURE_BODYFN=0; its g1-ctl controls are counted apart), b2 (b2-attacks.ts, e1: writes on a receiver
// made in the same expression; b2-ctl controls counted apart), d1 (d1-attacks.ts, 2026-11-24: the owner's
// decisions A to F; d1-ctl controls counted apart), t1 (t1-attacks.ts, 2026-11-24: freeze-attack10's breaks; t1-ctl
// controls counted apart, run under both runners), w1 (w1-attacks.ts, 2026-11-24: freeze-attack10 and 11 by w1 step;
// w1-controls counted apart; the w1-guard-* controls must not fire), x1 (x1-attacks.ts, 2026-11-24: freeze-attack12 by x1
// step; x1-controls counted apart; the x1-guard-* controls must not fire), y1 (y1-attacks.ts, 2026-11-24: the run time's
// hand-over refusal and an Action call's undefined, attack 13, legal y1-ok-* rows; y1-controls counted apart, loud unless
// SS_MEASURE_HANDOVER=0), open (open-attacks.ts, 2026-11-25: a function with more parameters than its type, attack 13's
// extra.ts and the forms that hand it on; open-controls counted apart, each must fire). The folders they come from are
// read, not edited.
// --off drops the static capture rules' diagnostics in this runner only (the checker is unchanged).
// --rt (t1, 2026-11-24): an accepted program is run compiled, in a real Observable Runtime (drive-rt.ts observeCompiled),
// in place of runCells. --both: run by both; a DIFFER line where they differ (drive-rt.ts differences), counted per set.
import { noteThrow, reportThrows } from "./throws.ts";
import { rewriteSS } from "./strip-calls.ts";
import { observeProgram, type Prog } from "./observe.ts";
import { observeCompiled, differences } from "./drive-rt.ts";
import type { Verdicts } from "../../browser/run.ts";
import { RUNTIME_FREEZE } from "./variants.ts";
import { readdirSync, readFileSync } from "node:fs";
import * as M1 from "./m1-attacks.ts";
import * as K1 from "./k1-attacks.ts";
import * as P1 from "./p1-attacks.ts";
import * as F1 from "./f1-attacks.ts";
import * as G1 from "./g1-attacks.ts";
import * as B2 from "./b2-attacks.ts";
import * as CAST from "./cast-attacks.ts";
import * as A9 from "./a9-attacks.ts";
import * as D1 from "./d1-attacks.ts";
import * as T1 from "./t1-attacks.ts";
import * as W1 from "./w1-attacks.ts";
import * as X1 from "./x1-attacks.ts";
import { cells as rtCells } from "../../rt.ts";
const { checkSources, evaluating } = await rtCells();

const arg = (k: string) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]!; };
const RT = process.argv.includes("--rt"), BOTH = process.argv.includes("--both");
const runProg = RT ? observeCompiled : observeProgram;
// a compiled program's late rejections (rt10 kept them the same way); without a handler bun ends the run
if (RT || BOTH) { process.on("unhandledRejection", () => {}); process.on("uncaughtException", () => {}); }
const OFF = process.argv.includes("--off"), FORCE = process.argv.includes("--force"), ONLY = arg("--only");
const SETS = (arg("--sets") ?? "freeze,attack2,attack1,oldspec,oldvariants,runtime,new,h6,freeze2,h7,freeze3,h8,h9,m1,k1,p1,f1,g1,b2,cast,a9,d1,t1,w1,x1,y1,open").split(",");
export const OFF_RULES = new Set(["mut-capture", "let-capture", "mut-yield", "mut-await", "mut-cell", "member-write", "mutating-method", "regexp-state", "iterator-capture"]);
type P = Prog & { set: string; name: string; foreign?: string | null; ctl?: boolean };
export const progs: P[] = [];
const SELF = new URL("../../../selfhost/", import.meta.url).pathname, H5 = new URL("../../soundscript/.scratch/holes5/", import.meta.url).pathname;
// the sets are loaded only when this file runs: freeze-attack3's harness imports verdictOf from here, and its batches
// import that harness, so loading them on import would be a cycle through top-level await; never-throws.test.ts calls
// loadProgs once its imports are done
export async function loadProgs(): Promise<void> {
if (SETS.includes("freeze")) for (const f of ["b1", "b2", "b3", "b4", "b5", "b6", "b7"])
  for (const a of (await import(`${SELF}freeze-attack/${f}.ts`)).attacks) progs.push({ set: "freeze", ...a, name: `${f}:${a.name}` });
if (SETS.includes("attack2")) for (const f of readdirSync(SELF + "mut-groups-attack2/").filter((f) => /^(b\d+|breaks)\.ts$/.test(f)))
  for (const a of (await import(`${SELF}mut-groups-attack2/${f}`)).attacks) progs.push({ set: "attack2", ...a, name: `${f}:${a.name}` });
if (SETS.includes("attack1")) for (const a of (await import(`${SELF}mut-groups-attack/breaks.ts`)).attacks) progs.push({ set: "attack1", ...a, name: `breaks:${a.name}` });
if (SETS.includes("oldspec")) {
  const ojs = readFileSync(H5 + "pre/old/lite/soundscript/spec.ojs", "utf8");
  const rows = ojs.split(/^\/\/ %%$/m).map((b) => b.trim()).filter((b) => /^spec_rejects_[45] = /.test(b)).flatMap((c) => new Function(`return (${c.slice(c.indexOf("=") + 1)});`)());
  rows.forEach((c: any, i: number) => { if (c && !c.shell) progs.push({ set: "oldspec", name: `${c.statement}#${i}[${c.rule}]`, src: c.source }); });
}
if (SETS.includes("oldvariants")) for (const v of (await import(H5 + "pre/variants.ts")).VARIANTS) if (!v.foreign) progs.push({ set: "oldvariants", name: `${v.name}[${v.rule}]`, src: v.src });
if (SETS.includes("runtime")) for (const v of RUNTIME_FREEZE) progs.push({ set: "runtime", name: v.name, src: v.src, show: v.show });
if (SETS.includes("new")) for (const a of (await import("./b-attacks.ts")).attacks) progs.push({ set: "new", ...a });
if (SETS.includes("h6")) for (const a of (await import("./h6-attacks.ts")).attacks) progs.push({ set: "h6", ...a });
if (SETS.includes("freeze2")) for (let i = 0; i <= 11; i++)
  for (const a of (await import(`${SELF}freeze-attack2/b${i}.ts`)).attacks) progs.push({ set: "freeze2", ...a, name: `b${i}:${a.name}` });
if (SETS.includes("h7")) for (const a of (await import("./h7-attacks.ts")).attacks) progs.push({ set: "h7", ...a });
if (SETS.includes("freeze3")) for (const f of ["c0", "b1", "b2", "b3", "b4", "b5", "b6", "b7", "b8", "b9", "b10", "b11"])
  for (const a of (await import(`${SELF}freeze-attack3/${f}.ts`)).cands) progs.push({ set: a.ctl ? "freeze3-controls" : "freeze3", ...a, name: `${f}:${a.name}` });
if (SETS.includes("h8")) for (const a of (await import("./h8-attacks.ts")).attacks) progs.push({ set: "h8", ...a });
if (SETS.includes("h9")) for (const a of (await import("./h9-attacks.ts")).attacks) progs.push({ set: "h9", ...a });
if (SETS.includes("m1")) for (const a of M1.attacks) progs.push({ set: a.ctl ? "m1-controls" : "m1", ...a });
if (SETS.includes("k1")) for (const a of K1.attacks) progs.push({ set: a.ctl ? "k1-controls" : "k1", ...a });
if (SETS.includes("p1")) for (const a of P1.attacks) progs.push({ set: a.ctl ? "p1-controls" : "p1", ...a });
if (SETS.includes("f1")) for (const a of F1.attacks) progs.push({ set: a.ctl ? "f1-controls" : "f1", ...a });
if (SETS.includes("g1")) for (const a of G1.attacks) progs.push({ set: a.ctl ? "g1-controls" : "g1", ...a });
if (SETS.includes("b2")) for (const a of B2.attacks) progs.push({ set: a.ctl ? "b2-controls" : "b2", ...a });
if (SETS.includes("cast")) for (const a of CAST.attacks) progs.push({ set: a.ctl ? "cast-controls" : "cast", ...a });
if (SETS.includes("a9")) for (const a of A9.attacks) progs.push({ set: "a9", ...a });
if (SETS.includes("d1")) for (const a of D1.attacks) progs.push({ set: a.ctl ? "d1-controls" : "d1", ...a });
if (SETS.includes("t1")) for (const a of T1.attacks) progs.push({ set: a.ctl ? "t1-controls" : "t1", ...a });
if (SETS.includes("w1")) for (const a of W1.attacks) progs.push({ set: a.ctl ? "w1-controls" : "w1", ...a });
if (SETS.includes("x1")) for (const a of X1.attacks) progs.push({ set: a.ctl ? "x1-controls" : "x1", ...a });
// y1 imports candidates of freeze-attack4, 6 and 7, which import the freeze-attack3 harness: loaded here, not on import
if (SETS.includes("y1")) for (const a of (await import("./y1-attacks.ts")).attacks as any[]) progs.push({ set: a.ctl ? "y1-controls" : "y1", ...a });
// open imports attack 13's extra.ts, as y1 does: loaded here, not on import
if (SETS.includes("open")) for (const a of (await import("./open-attacks.ts")).attacks as any[]) progs.push({ set: a.ctl ? "open-controls" : "open", ...a });
}
if (import.meta.main) await loadProgs();

// checked: the verdicts as runCells takes them (compile runs an island only on ok cells); under --off, a cell whose only
// errors are dropped rules counts as ok
export const verdictOf = (src: string, foreign: string | null, off: boolean, ctl = false): { ok: boolean; text: string; dropped: string[]; checked?: Verdicts } => {
  try {
    let r = checkSources({ cells: src, tsx: true, outside: [], foreign } as any);
    // the check's facts give each cast call its shape when the program is compiled (e1, 2026-11-23)
    const facts = (r as { facts?: unknown }).facts;
    // --off also drops holes7's thenable [type] (md-value.ss.ts mdThenable), so the run-time ban is what is measured
    // SS_MEASURE_S411=0 (f1, measurement only): S4.11's diagnostics (R-P, the message names S4.11) are dropped in this runner
    const offRule = (e: any) => OFF_RULES.has(e.rule) || (e.rule === "type" && /callable then/.test(e.msg ?? e.message ?? ""));
    const s411 = (e: any) => process.env.SS_MEASURE_S411 === "0" && /\(S4\.11\)/.test(e.msg ?? e.message ?? "");
    r = { ...r, module: r.module.filter((e: any) => !s411(e)), cells: r.cells.map((c: any) => { const errors = c.errors.filter((e: any) => !s411(e)); return { ...c, errors, status: c.status === "rejected" && !errors.length && !(c.unsupported ?? []).length ? "ok" : c.status }; }) };
    const keep = (es: any[]) => es.filter((e) => !(off && offRule(e)));
    const okName = new Set<string>();
    for (const c of r.cells) if (!keep(c.errors).length && !c.unsupported.length && (c.status === "ok" || (off && c.status !== "unsupported"))) okName.add(c.name);
    const bad = r.cells.filter((c: any) => !okName.has(c.name) || (c.status === "blocked" && (c.blockedBy ?? []).some((b: string) => !okName.has(b))));
    const mod = keep(r.module);
    const dropped = off ? [...new Set([...r.module, ...r.cells.flatMap((c: any) => c.errors)].filter(offRule).map((e: any) => e.rule))] : [];
    const text = bad.length || mod.length ? `REJECT ${[...mod.map((m: any) => `module[${m.rule}]`), ...bad.map((c: any) => `${c.name}:${c.status}${keep(c.errors).map((e: any) => `[${e.rule}]`).join("")}`)].join(" ")}` : "ACCEPT";
    const checked = { cells: r.cells.map((c: any) => ({ name: c.name, status: ctl || okName.has(c.name) ? "ok" : c.status, errors: ctl || okName.has(c.name) ? [] : c.errors })), facts };
    if (ctl) return { ok: r.cells.length > 0, text: "CONTROL (checker skipped)", dropped: [], checked };
    return { ok: !bad.length && !mod.length && r.cells.length > 0, text, dropped, checked };
  } catch (x) { return { ok: false, text: `CRASH ${noteThrow(src.slice(0, 60).replace(/\s+/g, " "), x, src)}`, dropped: [] }; }
};

if (import.meta.main) {
  const tally: Record<string, { n: number; acc: number; silent: number; threw: number; differ: number }> = {};
  const silentList: string[] = [], depthLeft: string[] = [];
  for (const p of progs) {
    if (ONLY && !p.name.includes(ONLY)) continue;
    // a source too deep for the TypeScript parser (freeze3 deep-2000) is run as written
    let src = p.src;
    try { src = rewriteSS(p.src, true, p.name)?.out ?? p.src; } catch {}
    const t = (tally[p.set] ??= { n: 0, acc: 0, silent: 0, threw: 0, differ: 0 });
    t.n++;
    const v = verdictOf(src, p.foreign ?? null, OFF, !!p.ctl);
    if (v.ok) t.acc++;
    let lines: string[] = [];
    if ((v.ok || FORCE) && !p.foreign) {
      try {
        // --both: every cell's value shown by both runners, so a value that differs with no error is a difference
        const show = BOTH ? [...new Set([...(p.show ?? []), ...(v.checked?.cells ?? []).map((c) => c.name)])] : p.show;
        const r = await runProg({ ...p, src, show, checked: v.checked });
        lines = r.lines;
        if (BOTH && v.ok) {
          const crashed = (x: unknown) => ({ silent: [], changed: [], threw: true, lines: [`run crash: ${(x as Error)?.message ?? x}`] });
          const rt = async () => { try { return await observeCompiled({ ...p, src, show, checked: v.checked }); } catch (x) { return crashed(x); } };
          const b = await rt(), d = differences(r, b);
          if (d.what.length) {
            const nd = differences(r, await observeProgram({ ...p, src, show, checked: v.checked })).what.length > 0 ? "runCells" : differences(b, await rt()).what.length > 0 ? "compiled" : null;
            t.differ++;
            lines.push(`DIFFER ${d.what.join("; ")}${nd ? ` (${nd} differs from itself: not deterministic)` : ""}`, ...b.lines.map((l) => `compiled| ${l}`));
          }
        }
        // memo against memoStrip: the same cells read the same, unless a cell is in error in either run
        if (p.memo && v.ok && !r.threw) {
          const bare = M1.memoStrip(src), vb = verdictOf(bare, null, OFF, true), names = (v.checked?.cells ?? []).map((c) => c.name);
          const [x, y] = [await runProg({ src, checked: v.checked, show: names }), await runProg({ src: bare, checked: vb.checked, show: names })];
          const sh = (o: typeof x) => o.lines.filter((l) => l.startsWith("show "));
          if (!x.threw && !y.threw && sh(x).join("\n") !== sh(y).join("\n")) r.silent.push(`MEMO-DIFF ${sh(x).join(" ")} vs stripped ${sh(y).join(" ")}`);
          lines.push(...sh(x), ...sh(y).map((l) => `stripped ${l}`));
        }
        if (r.silent.length && v.ok) { t.silent++; silentList.push(`${p.set} ${p.name}${v.dropped.length ? ` (dropped ${v.dropped.join(", ")})` : ""}`); }
        if (r.threw && v.ok) t.threw++;
      } catch (x) { lines.push(`run crash: ${(x as Error).message}`); }
    }
    console.log(`== ${p.set} ${p.name}: ${v.text.slice(0, 200)}${v.dropped.length ? ` (dropped ${v.dropped.join(", ")})` : ""}`);
    for (const l of lines) console.log(`   ${l}`);
    // x1 (2026-11-24): the guard's depth is 0 once a program has settled; a program that leaves it above 0 is listed
    if (evaluating.depth !== 0) { depthLeft.push(`${p.name} ${evaluating.depth}`); evaluating.depth = 0; }
  }
  console.log(`-- mode rules ${OFF ? `OFF (${[...OFF_RULES].join(", ")} dropped)` : "ON"}${FORCE ? ", forced" : ""}${RT ? ", compiled runner" : ""}${BOTH ? ", both runners" : ""}`);
  let n = 0, s = 0;
  // a control is meant to change silently: it is counted as fired, not as silent
  for (const [k, t] of Object.entries(tally)) { if (k.endsWith("-controls")) { console.log(`-- ${k}: ${t.n}, fired ${t.silent}`); continue; } n += t.n; s += t.silent; console.log(`-- ${k}: ${t.n} programs, accepted ${t.acc}, silent ${t.silent}, with a cell in error ${t.threw}${BOTH ? `, differ ${t.differ}` : ""}`); }
  console.log(`-- all: ${n} programs, silent ${s}`);
  console.log(`-- guard depth left above 0 by ${depthLeft.length} programs${depthLeft.length ? `: ${depthLeft.join(", ")}` : ""}`);
  for (const x of silentList) if (!x.includes("-controls ")) console.log(`SILENT ${x}`);
  process.exit(reportThrows());
}
