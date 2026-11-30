// bun test lite/engine-run.test.ts: engines, stage 3 (run time), a prototype. The page's cells are compiled by the
// toolchain as the notebook compiles them and run on the Observable Runtime with the runtime module (rt.ts); the
// instance runs @me/lint and @me/checker from their exporter-format text in an engine (engine-host.ts), "here" (a
// second Runtime on this thread) or "worker" (a bun Worker). Every wait is on a value arriving; no timers.
import { test, expect, describe, afterEach, spyOn } from "bun:test";
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync, statSync, utimesSync } from "node:fs";
import { blockContent } from "../../lib/notebook-blocks.ts";
import { join } from "node:path";
import * as acorn from "acorn";
import { cells, load, cacheKey } from "./rt.ts";
import { engineOf, importsOf, type EngineKind, type EditDef } from "./engine-host.ts";
import { poolFor, pools, liveEngines } from "./stdlib/engines.ts";
import { importNotebookModule } from "../../notebook-import.ts";
const C = await cells();
// bun has no animation frames: a frame is the next microtask (only the page's pulls use it; no test waits on one)
(globalThis as any).requestAnimationFrame = (f: (t: number) => void) => void queueMicrotask(() => f(0));
const { input } = await import(new URL("../../../vendor/observable-stdlib/src/generators/input.js", import.meta.url).pathname as any);

const RTM = "@tomlarkworthy/soundscript-runtime", CORE = "@tomlarkworthy/soundscript";
const IN: Record<string, string> = C.inputsIn(false);
const RUNTIME_OF = new Map<string, string>(C.RUNTIME_CELLS.map((n: string) => [IN[n], n]));
const CAPS = new Set(Object.keys(C.tcCAPABILITIES).filter((n) => n !== "invalidation").map((n) => IN[n]));

// a checked module: its check, record and compiled variables; imports: [local, from module, cell]
type Mod = { name: string; src: string; imports: [string, string, string][]; outside: any[]; rec: any; vars: { name: string; inputs: string[]; definition: string }[]; check: any };
const mods = new Map<string, Mod>();
// key: where the module is kept, its name unless it is a second source of a module (a fresh instance's)
function checkModule(name: string, src: string, imports: [string, string, string][] = [], outside: any[] = [], key = name): Mod {
  const out = [...outside, ...imports.map(([local, from, cell]) => { const m = mods.get(from)!; return { name: local, imp: C.importOf(from, cell, "ok", m.check.exports.types.get(cell).t, m.check.exports.decls) }; })];
  const texts = C.splitCells(src, true);
  const check = C.checkCells(texts, true, out).result;
  const bad = check.cells.filter((c: any) => c.status !== "ok").map((c: any) => `${c.name}: ${c.status} ${c.errors.map((e: any) => e.rule)}`);
  if (bad.length) throw new Error(`${name}: ${bad.join("; ")}`);
  const ctx = { ...C.contextFromCheck(check), inputs: IN, module: name };
  const vars = texts.flatMap((t: string) => C.compileCell(t, true, ctx, null));
  const inputs = new Map([...check.facts.values()].map((f: any) => [f.name, f.params.map((p: any) => p.name)]));
  const rec = C.moduleRecordOf(name, check.exports.types, check.exports.decls, inputs, [], imports.map(([local, from, cell]) => ({ local, from: mods.get(from)!.rec, cell })));
  const m = { name, src, imports, outside: out, rec, vars, check };
  mods.set(key, m);
  return m;
}
// a module's exporter-format text (export default function define), as the page saves it
const imp = (local: string, from: string, remote: string) =>
  `  main.define(${JSON.stringify(local)}, [${JSON.stringify(`module ${from}`)},"@variable"], (_, v) => v.import(${JSON.stringify(remote)}, ${JSON.stringify(local)}, _));`;
const loader = (from: string) => `  main.define(${JSON.stringify(`module ${from}`)}, [], async () => runtime.module((await import(${JSON.stringify(`/${from}.js?v=4`)})).default));`;
function moduleText(m: Mod): string {
  const lines = ["export default function define(runtime, observer) {", "  const main = runtime.module();"];
  const used = new Set<string>();
  for (const v of m.vars) { lines.push(`  main.variable(observer(${JSON.stringify(v.name)})).define(${JSON.stringify(v.name)}, ${JSON.stringify(v.inputs)}, (${v.definition}));`); v.inputs.forEach((i) => used.add(i)); }
  const rt = [...used].filter((i) => RUNTIME_OF.has(i)), caps = [...used].filter((i) => CAPS.has(i));
  if (rt.length) { lines.push(loader(RTM)); for (const i of rt) lines.push(imp(i, RTM, RUNTIME_OF.get(i)!)); }
  if (caps.length) { lines.push(loader(CORE)); for (const i of caps) lines.push(imp(i, CORE, i)); }
  for (const from of new Set(m.imports.map(([, f]) => f))) lines.push(loader(from));
  // a plain import (S11.14, 02bccca9: every import of a checked cell): the reader takes the compiler's import of the cell
  for (const [local, from, cell] of m.imports) lines.push(imp(local, from, cell), imp(C.importName(from, cell), from, cell));
  lines.push("  return main;", "}");
  return lines.join("\n");
}
// an edit of one cell of a module: its new compiled definitions, as the page's defineAll sends them
const editOf = (m: Mod, text: string) => {
  const ctx = { ...C.contextFromCheck(m.check), inputs: IN, module: m.name };
  return C.compileCell(text, true, ctx, null).map((v: any) => ({ module: m.name, name: v.name, inputs: v.inputs, definition: v.definition }));
};

const CHECKER = checkModule("@me/checker", "const measure = () => (s: string): number => s.length;");
const LINT_SRC = `type Req = { readonly text: string };
type Reply = { readonly count: number; readonly stamp: number; readonly tag: string };
const lintRequest = (): Req => ({ text: "" });
const tag = (): string => "v1";
const st = (random: Random): StateCell<number> => state(random());
const costly = (log: Log, lintRequest: Req): number => { log("costly ran"); return lintRequest.text.length; };
const a = (): number => 1;
const b = (): number => 1;
const c = (a: number, b: number): readonly number[] => [a, b];
const later = async (lintRequest: Req): Promise<number> => lintRequest.text.length;
const steps = function* (lintRequest: Req): Generator<number> { yield 1; yield lintRequest.text.length; };
const kept = (lintRequest: Req, random: Random): StateCell<number> => state(random());
const short = (lintRequest: Req): number => "x".repeat(1 - lintRequest.text.length).length;
const lintReply = (lintRequest: Req, measure: (s: string) => number, st: number, tag: string): Reply => ({ count: measure(lintRequest.text), stamp: st, tag });`;
const LINT = checkModule("@me/lint", LINT_SRC, [["measure", "@me/checker", "measure"]]);
// the engines are cells of the runtime module of type Engine, imported plainly (Tom 2026-11-29)
const ENGINE_T = C.checkSources({ cells: "const f = () => (e: Engine): Engine => e;", tsx: true }).exports.types.get("f").t.ret;
const ENGINES = ["hereEngine", "workerEngine"].map((n) => ({ name: n, imp: C.importOf(RTM, n, "ok", ENGINE_T, new Map()) }));
const LINT_CELL = (kind: EngineKind, extra = "") => `const lint = (${kind}Engine, ask: Variable<Req>) => ${kind}Engine.instantiate("@me/lint", { lintRequest: ask })${extra};`;
const PAGE_SRC = (kind: EngineKind) => `const ask = (): Req => ({ text: "a b" });
${LINT_CELL(kind)}
const seen = (): StateCell<readonly Reply[]> => state<readonly Reply[]>([]);
const add = (seen: State<readonly Reply[]>) => action((r: Reply) => seen.update((l) => [...l, r]));
const showLint = (lint, add: Action<[Reply]>) => on(lint.lintReply, add);
const pairs = (): StateCell<readonly (readonly number[])[]> => state<readonly (readonly number[])[]>([]);
const addPair = (pairs: State<readonly (readonly number[])[]>) => action((p: readonly number[]) => pairs.update((l) => [...l, p]));
const showC = (lint, addPair: Action<[readonly number[]]>) => on(lint.c, addPair);`;
const pageOut = [...ENGINES, { name: "@me/lint", mod: LINT.rec }];
const PAGE = { here: checkModule("@me/page-here", PAGE_SRC("here"), [], pageOut), worker: checkModule("@me/page-worker", PAGE_SRC("worker"), [], pageOut) };
// the control of "an unobserved cell does not compute": a page that also listens to costly
const COSTLY = `
const costs = (): StateCell<readonly number[]> => state<readonly number[]>([]);
const addCost = (costs: State<readonly number[]>) => action((n: number) => costs.update((l) => [...l, n]));
const showCostly = (lint, addCost: Action<[number]>) => on(lint.costly, addCost);`;
const PAGE_COSTLY = { here: checkModule("@me/costly-here", PAGE_SRC("here") + COSTLY, [], pageOut), worker: checkModule("@me/costly-worker", PAGE_SRC("worker") + COSTLY, [], pageOut) };
// an async cell of the instance, observed (Tom 2026-11-29; a generator cell is [engine-generator], engine.test.ts)
const LATER = (kind: EngineKind) => `const ask = (): Req => ({ text: "a b" });
${LINT_CELL(kind)}
const got = (): StateCell<readonly number[]> => state<readonly number[]>([]);
const addGot = (got: State<readonly number[]>) => action((n: number) => got.update((l) => [...l, n]));
const showLater = (lint, addGot: Action<[number]>) => on(lint.later, addGot);`;
const PAGE_LATER = { here: checkModule("@me/later-here", LATER("here"), [], pageOut), worker: checkModule("@me/later-worker", LATER("worker"), [], pageOut) };
// instantiate is a description: a page with the instantiating cell and no listener starts no instance
const PAGE_BARE = { here: checkModule("@me/bare-here", `const ask = (): Req => ({ text: "a b" });\n${LINT_CELL("here")}`, [], pageOut), worker: checkModule("@me/bare-worker", `const ask = (): Req => ({ text: "a b" });\n${LINT_CELL("worker")}`, [], pageOut) };
// a cell chooses the engine: an ordinary run-time value
const PAGE_CHOOSE = checkModule("@me/choose", `const ask = (): Req => ({ text: "a b" });
const flag = (): boolean => true;
const chosen = (hereEngine, workerEngine, flag: boolean): Engine => (flag ? workerEngine : hereEngine);
const lint = (chosen, ask: Variable<Req>) => chosen.instantiate("@me/lint", { lintRequest: ask });
const seen = (): StateCell<readonly Reply[]> => state<readonly Reply[]>([]);
const add = (seen: State<readonly Reply[]>) => action((r: Reply) => seen.update((l) => [...l, r]));
const showLint = (lint, add: Action<[Reply]>) => on(lint.lintReply, add);`, [], pageOut);

// open point 9: a module edited by a delete and an added import, and the same module checked from its new source
const ED = checkModule("@me/ed", `const x = (): number => 1;
const gone = (): number => 5;
const out = (x: number): readonly number[] => [x];`);
const ED2 = checkModule("@me/ed", `const x = (): number => 1;
const out = (x: number, measure: (s: string) => number): readonly number[] => [x, measure("abc")];`, [["measure", "@me/checker", "measure"]], [], "@me/ed new");
const listOf = (seen: string, add: string, T: string, ev: string) => `
const ${seen} = (): StateCell<readonly ${T}[]> => state<readonly ${T}[]>([]);
const ${add} = (${seen}: State<readonly ${T}[]>) => action((v: ${T}) => ${seen}.update((l) => [...l, v]));
const show${add} = (lint, ${add}: Action<[${T}]>) => on(lint.${ev}, ${add});`;
const both = <T,>(f: (k: EngineKind) => T) => ({ here: f("here"), worker: f("worker") });
const PAGE_ED = both((k) => checkModule(`@me/ed-${k}`, `const lint = (${k}Engine) => ${k}Engine.instantiate("@me/ed");${listOf("outs", "addOut", "(readonly number[])", "out")}`, [], [...ENGINES, { name: "@me/ed", mod: ED.rec }]));
// open point 4: ask gives the same object when bump runs again, or a new equal one when base runs again
const PAGE_KEPT = both((k) => checkModule(`@me/kept-${k}`, `const base = (): Req => ({ text: "a b" });
const bump = (): number => 0;
const ask = (base: Req, bump: number): Req => base;
${LINT_CELL(k)}${listOf("keeps", "addKeep", "number", "kept")}`, [], pageOut));
// open point 5: short is in error for a text longer than 1
const PAGE_SHORT = both((k) => checkModule(`@me/short-${k}`, `const ask = (): Req => ({ text: "1" });
${LINT_CELL(k)}${listOf("shorts", "addShort", "number", "short")}`, [], pageOut));
// Tom's 6: the state cell st of @me/lint injected over from the page
const PAGE_SEED = both((k) => checkModule(`@me/seed-${k}`, `const ask = (): Req => ({ text: "a b" });
const seed = (): number => 42;
const lint = (${k}Engine, ask: Variable<Req>, seed: Variable<number>) => ${k}Engine.instantiate("@me/lint", { lintRequest: ask, st: seed });${listOf("seen", "add", "Reply", "lintReply")}`, [], pageOut));

const RUNTIME_TEXT = await (async () => {
  const r = await Bun.build({ entrypoints: [Bun.resolveSync("@observablehq/runtime", import.meta.dir)], format: "esm", target: "browser" });
  return await r.outputs[0].text();
})();
const ACORN_TEXT = readFileSync(Bun.resolveSync("acorn", import.meta.dir).replace(/acorn\.(mjs|js)$/, "acorn.mjs"), "utf8");

// a page: the runtime module and @me/page on one Runtime, every named page cell observed (as the notebook's
// inspector does), and an engine of the kind given
// built (stage 6): the engines are the built runtime module's cells (REF.rtm), given these services; noObserve: the
// listener cell showLint is not observed until observeAll
type PageOpts = { gone?: (module: string) => boolean; pool?: number; importsOf?: (module: string) => readonly string[] | null; onCellsOf?: (module: string, callers: readonly (string | null)[]) => void; textOf?: (module: string) => Promise<string | null>; texts?: Record<string, string>; extra?: [string, string][]; contents?: [string, any][]; built?: { flags: Readonly<Record<string, string>>; noObserve?: boolean; keepLog?: boolean } };
async function pageOf(kind: EngineKind, pageSrc: Mod, opts: PageOpts = {}) {
  await load(); // makes the runtime module's text for this key
  const L = await load();
  const RT_TEXT = readFileSync(join(import.meta.dir, "soundscript/.scratch/rt", `${cacheKey()}.stage0`, "runtime.js"), "utf8");
  const rt = L.rt;
  const [member, isVariable, release] = await Promise.all(["member", "isVariable", "release"].map((n) => rt.value(n)));
  const pm = L.runtime.module();
  const values = new Map<string, unknown[]>();
  const waits: (() => boolean)[] = [];
  const tick = () => { for (const w of [...waits]) if (w()) waits.splice(waits.indexOf(w), 1); };
  const until = (f: () => boolean) => new Promise<void>((res) => { const w = () => { if (f()) { res(); return true; } return false; }; if (!w()) waits.push(w); });
  const parsed = { n: 0 };
  const texts = new Map<string, string>([[RTM, RT_TEXT], ...[CHECKER, LINT, ED].map((m): [string, string] => [m.name, moduleText(m)]), ...Object.entries(opts.texts ?? {}), ...(opts.extra ?? [])]);
  const sources = { runtime: RUNTIME_TEXT, modules: [...texts], capsModule: CORE, names: { state: IN.state, ref: IN.ref }, contents: opts.contents };
  const hooks = {
    member, isVariable, moduleOf: (n: string) => { if (n !== pageSrc.name) throw new Error(n); return pm; },
    cellsOf: (n: string, callers?: readonly (string | null)[]) => { opts.onCellsOf?.(n, callers ?? []); return mods.get(n)!.rec.cells.map((c: any) => c.cell); },
    stateCellsOf: (n: string) => [...mods.get(n)!.check.facts.values()].filter((f: any) => f.returnsRef).map((f: any) => f.name),
    parse: (s: string) => { parsed.n++; return acorn.parse(s, { ecmaVersion: "latest", sourceType: "module" }); },
    importsOf: opts.importsOf,
    changed: () => tick(),
    textOf: opts.textOf,
    gone: opts.gone,
  };
  // the runtime module's two engine cells, as the page imports them (a plain import of a SoundScript cell)
  const engines: Record<EngineKind, any> = opts.built ? await (async () => {
    const b = opts.built!;
    // each test's engines start from the built texts: the edits an earlier test forwarded leave the log (stage 7:
    // an engine made later gets every logged edit), unless the test keeps them (b.keepLog)
    if (!b.keepLog) (await REF.rtm.value("editLog")).clear();
    REF.rtm.redefine("engineServices", [], () => ({ sources: async () => ({ ...sources, flags: b.flags, flagsModule: RTM }), hooks }));
    const live: Set<any> = await REF.rtm.value("liveEngines");
    // an engine joins liveEngines at its first start (engineFor): each read finds it then; close before that is a no-op
    const of = (x: unknown) => new Proxy({}, { get: (_t, k) => { if (k === "fromBuilt") return true; const e = [...live].find((y) => y.engine === x); return e ? e[k] : k === "close" ? () => {} : k === "engine" ? x : undefined; } });
    return { here: of(await REF.rtm.value("hereEngine")), worker: of(await REF.rtm.value("workerEngine")) };
  })() : { here: engineOf("here", sources, hooks), worker: engineOf("worker", sources, hooks) };
  // the pool engine (stdlib/engines.ts poolFor) of opts.pool copies, on the same services
  const pool: any = opts.pool ? await poolFor({ sources: async () => ({ ...sources, flagsModule: RTM }), hooks } as any, opts.pool) : null;
  if (pool) pm.define(C.importName(RTM, "poolEngine"), [], () => pool);
  const E = pool ?? engines[kind];
  const vars = new Map<string, any>();
  const obs = (name: string) => ({ fulfilled: (v: unknown) => { (values.get(name) ?? values.set(name, []).get(name)!).push(v); tick(); }, rejected: (e: unknown) => { (values.get(name) ?? values.set(name, []).get(name)!).push({ error: String(e) }); tick(); } });
  for (const k of ["here", "worker"] as EngineKind[]) pm.define(C.importName(RTM, `${k}Engine`), [], () => engines[k].engine);
  pm.define("Generators", [], () => ({ input }));
  const used = new Set(pageSrc.vars.flatMap((v) => v.inputs));
  for (const i of used) if (RUNTIME_OF.has(i)) pm.import(RUNTIME_OF.get(i)!, i, rt);
  // the stage-0 runtime module keeps its delivery state in cells; a cell no observed cell reaches is terminated and
  // made again when it is reached again (Runtime 6), which would forget every handle. One observer keeps them reached
  for (const n of ["member", "isVariable", "release", "sweep"]) pm.import(n, `rt ${n}`, rt);
  pm.variable({}).define(null, [...[...used].filter((i) => RUNTIME_OF.has(i)), ...["member", "isVariable", "release", "sweep"].map((n) => `rt ${n}`)], () => 1);
  const inputsOf = new Map<string, string[]>();
  const def = (v: { name: string; inputs: string[]; definition: string }) => {
    const fn = (0, eval)(`(${v.definition})`);
    inputsOf.set(v.name, v.inputs);
    if (vars.has(v.name)) vars.get(v.name).define(v.name, v.inputs, fn);
    else vars.set(v.name, (opts.built?.noObserve && v.name === "showLint" ? pm.variable() : pm.variable(obs(v.name))).define(v.name, v.inputs, fn));
  };
  for (const v of pageSrc.vars) def(v);
  const last = <T,>(n: string) => (values.get(n) ?? []).at(-1) as T;
  // a page edit: the cell's new definitions. A delete releases its last value, as core's ss_deleted does; so does an
  // edit that makes a listener cell into a cell that is not one (open point 6: the page's defineAll does the same)
  const edit = (text: string) => {
    for (const v of editOf(pageSrc, text)) {
      const was = inputsOf.get(v.name), old = last(v.name);
      def({ name: v.name, inputs: v.inputs, definition: v.definition });
      if (was?.includes(IN.listen) && !v.inputs.includes(IN.listen)) release(old);
    }
  };
  // a page variable given in JavaScript, for a value no checked cell can make
  const raw = (name: string, fn: () => unknown) => { vars.get(name).define(name, [], fn); };
  const del = (name: string) => { const v = vars.get(name); vars.delete(name); v.delete(); release(last(name)); };
  const dispose = () => { engines.here.close(); engines.worker.close(); if (pool) pools.get(pool)?.close(); L.dispose(); };
  const observeAll = () => pm.variable(obs("showLint")).define(null, ["showLint"], (x: unknown) => x);
  return { E, engines, pm, rt, L, values, until, tick, last, edit, raw, del, dispose, observeAll, parsed };
}

const pages: { dispose: () => void }[] = [];
afterEach(() => { for (const p of pages.splice(0)) p.dispose(); });
const open = async (kind: EngineKind, page = PAGE[kind], opts: PageOpts = {}) => { const p = await pageOf(kind, page, opts); pages.push(p); return p; };
const replies = (p: any) => (p.last("seen") ?? []) as any[];
// the engine reports to the page by messages; a wait on a stats reply is a wait on a message, not on time
const statsOf = (p: any) => p.E.statsOf(p.last("lint"));

const run = async (kind: EngineKind, page = PAGE[kind]) => {
  const p = await open(kind, page);
  await p.until(() => replies(p).length >= 1 && (p.last("pairs") ?? []).length >= 1);
  return p;
};

for (const kind of ["here", "worker"] as EngineKind[]) describe(`engine ${kind}`, () => {
  test("the lint shape: the request is fed from the page, the reply reaches the action", async () => {
    const p = await run(kind);
    expect(replies(p)[0]).toMatchObject({ count: 3, tag: "v1" });
    expect(p.last("pairs")).toEqual([[1, 1]]);
  });

  test("an input is a live edge: a new page value is fed, the instance is the same one, its state is kept", async () => {
    const p = await run(kind);
    const inst = p.last("lint"), stamp = replies(p)[0].stamp;
    p.edit(`const ask = (): Req => ({ text: "a b c d" });`);
    await p.until(() => replies(p).length >= 2);
    expect(replies(p)[1]).toMatchObject({ count: 7, tag: "v1", stamp });
    expect(p.values.get("lint")!.length).toBe(1);
    expect(p.last("lint")).toBe(inst);
  });

  test("an unobserved cell does not compute: costly logs no run, before and after a feed", async () => {
    const p = await run(kind);
    p.edit(`const ask = (): Req => ({ text: "x" });`);
    await p.until(() => replies(p).length >= 2);
    const s = await statsOf(p);
    expect(s.logs).toEqual([]);
    expect(s.observers).toBe(2);
    // control: a page that listens to costly too, so it is observed there and runs for each request
    const q = await run(kind, PAGE_COSTLY[kind]);
    await q.until(() => (q.last<number[]>("costs") ?? []).length >= 1);
    q.edit(`const ask = (): Req => ({ text: "x" });`);
    await q.until(() => (q.last<number[]>("costs") ?? []).length >= 2);
    expect(q.last("costs")).toEqual([3, 1]);
    expect((await statsOf(q)).logs).toEqual(["costly ran", "costly ran"]);
  });

  test("sweep: a member handle is held while its instance is a value; without the instance it is released", async () => {
    const p = await run(kind);
    const sweep = await p.rt.value("sweep");
    const held = () => new Set([...p.values.values()].map((l) => l.at(-1)));
    sweep(held()); sweep(held());
    p.edit(`const ask = (): Req => ({ text: "after sweeps" });`);
    await p.until(() => replies(p).length >= 2);
    expect(replies(p)[1].count).toBe(12);
    // control: the same sweeps with the instance left out release both member handles, and the instance goes
    const inst = p.last("lint"), without = held();
    without.delete(inst);
    sweep(without); sweep(without);
    await p.E.whenDisposed(inst);
    expect(p.E.disposedNow(inst)).toBe(true);
  });

  test("an edit of the module reaches the instance; a cell of its import closure too; state is kept", async () => {
    const p = await run(kind);
    const stamp = replies(p)[0].stamp;
    p.E.define(editOf(LINT, `const tag = (): string => "v2";`));
    await p.until(() => replies(p).length >= 2);
    expect(replies(p)[1]).toMatchObject({ count: 3, tag: "v2", stamp });
    p.E.define(editOf(CHECKER, "const measure = () => (s: string): number => s.length * 10;"));
    await p.until(() => replies(p).length >= 3);
    expect(replies(p)[2]).toMatchObject({ count: 30, tag: "v2", stamp });
    // control: the state cell's own edit makes it again (S8.4), with a new random value
    p.E.define(editOf(LINT, "const st = (random: Random): StateCell<number> => state(random() + 1);"));
    await p.until(() => replies(p).length >= 4);
    expect(replies(p)[3].stamp).not.toBe(stamp);
  });

  test("S8.3: the definitions of one edit are defined in one step; the control in two shows the mix", async () => {
    const p = await run(kind);
    p.E.define([...editOf(LINT, "const a = (): number => 2;"), ...editOf(LINT, "const b = (): number => 2;")]);
    await p.until(() => p.last<any[]>("pairs").some((x) => x[0] === 2 && x[1] === 2));
    expect(p.last("pairs")).toEqual([[1, 1], [2, 2]]);
    // control: a, then b in a second message after c has computed with the new a
    p.E.define(editOf(LINT, "const a = (): number => 3;"));
    await p.until(() => p.last<any[]>("pairs").length >= 3);
    p.E.define(editOf(LINT, "const b = (): number => 3;"));
    await p.until(() => p.last<any[]>("pairs").length >= 4);
    expect(p.last("pairs")).toEqual([[1, 1], [2, 2], [3, 2], [3, 3]]);
  });

  test("instantiate is a description: no instance starts until a listener attaches", async () => {
    const p = await open(kind, PAGE_BARE[kind]);
    await p.until(() => p.last("lint") !== undefined);
    const inst = p.last("lint");
    expect(Object.keys(inst)).toContain("lintReply");
    // a message sent after the lint cell ran: had the description started an instance, it would be counted
    expect(await p.E.statsOf(inst)).toBeNull();
    expect(p.E.stats).toMatchObject({ instances: 1, started: 0, feeds: 0 });
  });

  test("on(...) over an async cell of the instance delivers the value it resolves to, for each request", async () => {
    const p = await open(kind, PAGE_LATER[kind]);
    await p.until(() => (p.last<number[]>("got") ?? []).length >= 1);
    p.edit(`const ask = (): Req => ({ text: "seven!!" });`);
    await p.until(() => p.last<number[]>("got").length >= 2);
    expect(p.last("got")).toEqual([3, 7]);
  });

  test("dispose: the listener cells end, the instance's observers go, and then the instance", async () => {
    const p = await run(kind);
    const inst = p.last("lint");
    p.del("showC");
    expect((await statsOf(p)).observers).toBe(1);
    expect(p.E.disposedNow(inst)).toBe(false);
    p.del("showLint");
    await p.E.whenDisposed(inst);
    expect(p.E.stats.disposed).toBe(1);
  });

  test("an edit of the instantiating cell makes a new instance; the old one is disposed", async () => {
    const p = await run(kind);
    const old = p.last("lint");
    p.edit(LINT_CELL(kind, " "));
    await p.until(() => p.last("lint") !== old && replies(p).length >= 2);
    await p.E.whenDisposed(old);
    expect(p.E.stats).toMatchObject({ instances: 2, disposed: 1 });
  });
});

test("both engines give equal results for the lint shape and the same edits", async () => {
  const out: unknown[] = [];
  for (const kind of ["here", "worker"] as EngineKind[]) {
    const p = await run(kind);
    p.edit(`const ask = (): Req => ({ text: "four" });`);
    await p.until(() => replies(p).length >= 2);
    p.E.define(editOf(CHECKER, "const measure = () => (s: string): number => s.length + 100;"));
    await p.until(() => replies(p).length >= 3);
    out.push(replies(p).map((r) => [r.count, r.tag]));
    p.dispose();
    pages.splice(pages.indexOf(p), 1);
  }
  expect(out[0]).toEqual([[3, "v1"], [4, "v1"], [104, "v1"]]);
  expect(out[1]).toEqual(out[0]);
});

// item 3: the handle registry is the page's, so the first instances of one module on two engines must not share a key
// (a listener of the second instance's member would take the first's handle, and the second instance never starts)
test("two engines on one page, each with an instance of the same module: their members are not the same handles", async () => {
  const p = await open("here");
  const x: any = p.engines.here.engine.instantiate("@me/lint"), y: any = p.engines.worker.engine.instantiate("@me/lint");
  expect(x.lintReply).not.toBe(y.lintReply);
});

test("the compiled instantiating cell takes a handle to ask, not ask, and decompiles to its source", () => {
  const v = PAGE.worker.vars.find((x) => x.name === "lint")!;
  expect(v.inputs).toEqual(["ss_out", C.importName(RTM, "workerEngine"), "ss_variable"]);
  expect(C.decompileVariable(v.definition)).toBe(LINT_CELL("worker"));
});

// record-in-worker: the page's cellsOf (core.ojs ss_language instantiating, by soundscript.lateInstantiate) refuses an
// instantiate from a compile made against an older record, so no instance starts from it; defined again, it starts one
for (const kind of ["here", "worker"] as EngineKind[]) test(`record-in-worker (${kind}): an instantiate from a compile made against an older record starts no instance`, async () => {
  const page = PAGE[kind], token = {}, deferred = new Map<object, string | null>([[token, "k-old"]]), seen: (string | null)[][] = [];
  const onCellsOf = (n: string, callers: readonly (string | null)[]) => {
    seen.push([...callers]);
    const { late, refuse } = C.lateInstantiate(deferred, { key: "k-new", nameOf: () => page.name, live: () => true, onPage: () => true, callers });
    expect(late.length).toBe(refuse ? 1 : 0);
    if (refuse) throw new Error(`lint is being checked again: ${n}'s record changed`);
  };
  const p = await open(kind, page, { onCellsOf });
  await p.until(() => (p.values.get("lint") ?? []).some((x: any) => x?.error));
  expect(String((p.values.get("lint") as any[]).find((x) => x?.error).error)).toContain("lint is being checked again: @me/lint's record changed");
  expect(seen[0]).toEqual([page.name]);
  expect(deferred.size).toBe(0);
  expect(p.engines[kind].stats.started).toBe(0);
  // the settle's redefinition (the same definition), which instantiates from the new compile
  p.edit(LINT_CELL(kind));
  await p.until(() => replies(p).length >= 1);
  expect(p.engines[kind].stats.started).toBe(1);
});
test("record-in-worker: lateInstantiate drops a deferred module no longer live, keeps one not computed, and passes one whose key is the same", () => {
  const gone = {}, waiting = {}, same = {}, moved = {};
  const deferred = new Map<object, string | null>([[gone, "k1"], [waiting, "k1"], [same, "k2"], [moved, null]]);
  const names = new Map<object, string>([[gone, "@a"], [waiting, "@b"], [same, "@c"], [moved, "@d"]]);
  const r = C.lateInstantiate(deferred, { key: "k2", nameOf: (m: object) => names.get(m)!, live: (m: object) => m !== gone, onPage: (m: object) => m !== waiting, callers: ["@c"] });
  expect([...deferred.keys()]).toEqual([waiting]);
  // moved (null: compiled against a key not known) is late; the instantiate comes from @c, which is current: not refused
  expect([r.late, r.refuse]).toEqual([[moved], null]);
  deferred.set(moved, "k1");
  expect(C.lateInstantiate(deferred, { key: "k2", nameOf: (m: object) => names.get(m)!, live: () => true, onPage: () => true, callers: ["@d"] }).refuse).toBe(moved);
});

test("a cell chooses the engine at run time: only the chosen one starts an instance", async () => {
  const p = await open("here", PAGE_CHOOSE);
  await p.until(() => replies(p).length >= 1);
  expect(replies(p)[0].count).toBe(3);
  expect([p.engines.worker.stats.started, p.engines.here.stats.started]).toEqual([1, 0]);
  // the engine not chosen made no channel and read no sources (it starts at its first instance's start)
  expect([p.engines.worker.booted(), p.engines.here.booted()]).toEqual([true, false]);
});

// the open points of stage 3 that were wrong behaviour, closed (2026-11-29), each on both engines
const exporterPath = (() => {
  const dir = join(import.meta.dir, "soundscript/.scratch/engine"), path = join(dir, "exporter-3.js");
  const root = join(import.meta.dir, "../../..");
  const canonical = JSON.parse(readFileSync(join(root, "modules/canonical.json"), "utf8"))["@tomlarkworthy/exporter-3"].lopecode;
  const r = Bun.spawnSync(["bun", join(root, "tools/lope-reader.ts"), join(root, canonical), "--get-module", "@tomlarkworthy/exporter-3"]);
  if (r.exitCode !== 0) throw new Error(r.stderr.toString());
  mkdirSync(dir, { recursive: true });
  writeFileSync(path, r.stdout);
  return path;
})();
const NAMES = ["x", "gone", "out", "measure"];

// stage 7 (choice 4's gap): a member whose value is a Map crosses by structured clone as a native Map. On the page a
// member is an events handle, and its yields go through the runtime's yielded, so the action gets a frozen SsMap and
// the arrays it holds are frozen. (The same result was measured with the transport's own freeze only, 2026-11-29)
const MAPS = checkModule("@me/maps", `const mk = (): Map<string, readonly number[]> => new Map([["a", [1]]]);`);
const PAGE_MAPS = both((k) => checkModule(`@me/maps-${k}`, `const lint = (${k}Engine) => ${k}Engine.instantiate("@me/maps");${listOf("maps", "addMap", "Map<string, readonly number[]>", "mk")}`, [], [...ENGINES, { name: "@me/maps", mod: MAPS.rec }]));
for (const kind of ["here", "worker"] as EngineKind[]) test(`${kind}: a Map member arrives on the page as a frozen SsMap; the arrays it holds are frozen`, async () => {
  const p = await open(kind, PAGE_MAPS[kind], { texts: { "@me/maps": moduleText(MAPS) } });
  await p.until(() => (p.last<any[]>("maps") ?? []).length >= 1);
  const m: any = p.last<any[]>("maps")[0];
  const tries = (f: () => void) => { try { f(); return "wrote"; } catch { return "threw"; } };
  const got = { ss: m instanceof C.SsMap || Object.getPrototypeOf(m)?.constructor?.name === "SsMap", frozen: Object.isFrozen(m), set: tries(() => m.set("b", [2])), has: m.has("b"), inner: Object.isFrozen(m.get("a")), push: tries(() => m.get("a").push(2)), value: [...m] };
  console.log(kind, "map arrival", JSON.stringify(got));
  expect(got).toEqual({ ss: true, frozen: true, set: "threw", has: false, inner: true, push: "threw", value: [["a", [1]]] });
});
// a member's Map and Set, at the top, in a record, in an array, in a Map, and a Map that holds a typed array: the
// action gets frozen SsMap/SsSet values (the type the rest of the language uses), on every engine. The page path is
// the one a notebook has: the built runtime module's member and its yields, after the transport's own freeze
const KINDS = checkModule("@me/kinds", `const topMap = (): Map<string, number> => new Map([["a", 1]]);
const topSet = (): Set<number> => new Set([1]);
const inRec = (): { readonly m: Map<string, number>; readonly s: Set<number> } => ({ m: new Map([["a", 1]]), s: new Set([1]) });
const inArr = (): readonly Map<string, number>[] => [new Map([["a", 1]])];
const mapInMap = (): Map<string, Map<string, number>> => new Map([["a", new Map([["b", 1]])]]);
const typedInMap = (): Map<string, Float32Array> => new Map([["a", new Float32Array([1])]]);`);
const KIND_MEMBERS: [string, string][] = [["topMap", "Map<string, number>"], ["topSet", "Set<number>"], ["inRec", "{ readonly m: Map<string, number>; readonly s: Set<number> }"],
  ["inArr", "(readonly Map<string, number>[])"], ["mapInMap", "Map<string, Map<string, number>>"], ["typedInMap", "Map<string, Float32Array>"]];
const POOL_IMP = { name: "poolEngine", imp: C.importOf(RTM, "poolEngine", "ok", ENGINE_T, new Map()) };
const PAGE_KINDS = { ...both((k) => k), pool: "pool" } as Record<string, string>;
for (const k of Object.keys(PAGE_KINDS)) PAGE_KINDS[k] = k;
const kindsPage = (k: string) => checkModule(`@me/kinds-${k}`, `const lint = (${k}Engine) => ${k}Engine.instantiate("@me/kinds");${KIND_MEMBERS.map(([m, T]) => listOf(`got_${m}`, `add_${m}`, T, m)).join("")}`, [], [...ENGINES, POOL_IMP, { name: "@me/kinds", mod: KINDS.rec }]);
// every Map and Set a value holds is frozen, not native (the runtime's SsMap or SsSet), and its set/add throws; every
// array and record is frozen
const sealedOf = (v: any, path = "v"): string[] => {
  if (v === null || typeof v !== "object") return [];
  if (ArrayBuffer.isView(v)) return [];
  const bad: string[] = [];
  const tries = (f: () => void) => { try { f(); return true; } catch { return false; } };
  if (!Object.isFrozen(v)) bad.push(`${path} not frozen`);
  if (v instanceof Map) {
    if (Object.getPrototypeOf(v) === Map.prototype) bad.push(`${path} is a native Map`);
    if (tries(() => v.set("__w", 1)) || v.has("__w")) bad.push(`${path}.set wrote`);
    for (const [a, b] of v) bad.push(...sealedOf(b, `${path}.get(${JSON.stringify(a)})`));
  } else if (v instanceof Set) {
    if (Object.getPrototypeOf(v) === Set.prototype) bad.push(`${path} is a native Set`);
    if (tries(() => v.add("__w")) || v.has("__w")) bad.push(`${path}.add wrote`);
  } else for (const key of Object.keys(v)) bad.push(...sealedOf(v[key], `${path}.${key}`));
  return bad;
};
for (const kind of ["here", "worker", "pool"]) test(`${kind}: a member's Map and Set, at the top and nested, arrive as frozen SsMap and SsSet`, async () => {
  const page = kindsPage(kind);
  const p = await open(kind === "pool" ? "worker" : (kind as EngineKind), page, { texts: { "@me/kinds": moduleText(KINDS) }, ...(kind === "pool" ? { pool: 2, extra: [["@me/kinds", moduleText(KINDS)]] as [string, string][] } : {}) });
  for (const [m] of KIND_MEMBERS) await p.until(() => (p.last<any[]>(`got_${m}`) ?? []).length >= 1);
  const got = Object.fromEntries(KIND_MEMBERS.map(([m]) => [m, sealedOf(p.last<any[]>(`got_${m}`)[0])]));
  expect(got).toEqual(Object.fromEntries(KIND_MEMBERS.map(([m]) => [m, []])));
  expect([...p.last<any[]>("got_typedInMap")[0].get("a")]).toEqual([1]);
  expect([...p.last<any[]>("got_mapInMap")[0].get("a")]).toEqual([["b", 1]]);
}, 60000);
// a vouched JavaScript cell may take FileAttachment (S12.7). The text of a module with no attachments (the exporter's
// text of a module made after load) defines no FileAttachment of its own: the instance's Runtime gives one, as the
// page does, and a name with no attachment throws when it is called
const FA = checkModule("@me/fa", "const viaKit = (kit: string) => kit;", [], [{ name: "kit", view: false }]);
const FA_TEXT = moduleText(FA).replace("  return main;", `  main.variable(observer("kit")).define("kit", ["FileAttachment"], (FileAttachment) => /** pure */ { try { FileAttachment("none.txt"); return "called"; } catch (e) { return typeof FileAttachment + ": " + e.message; } });\n  return main;`);
const PAGE_FA = both((k) => checkModule(`@me/fa-${k}`, `const lint = (${k}Engine) => ${k}Engine.instantiate("@me/fa");${listOf("kits", "addKit", "string", "viaKit")}`, [], [...ENGINES, { name: "@me/fa", mod: FA.rec }]));
for (const kind of ["here", "worker"] as EngineKind[]) test(`${kind}: a vouched cell takes FileAttachment in a module whose text defines none`, async () => {
  const p = await open(kind, PAGE_FA[kind], { texts: { "@me/fa": FA_TEXT } });
  await p.until(() => (p.last<any[]>("kits") ?? []).length >= 1);
  expect(p.last<any[]>("kits")[0]).toBe("function: no attachment none.txt");
}, 60000);
for (const kind of ["here", "worker"] as EngineKind[]) describe(`engine ${kind}, open points`, () => {
  test("9: an edit that deletes a cell and adds an import gives the instance a fresh instance of the new source has", async () => {
    const p = await open(kind, PAGE_ED[kind]);
    await p.until(() => (p.last<any[]>("outs") ?? []).length >= 1);
    // control: before the edit, gone has its value
    expect((await p.E.probe(p.last("lint"), ["gone"])).gone).toEqual({ value: 5 });
    const outDefs = ED2.vars.filter((v) => v.name === "out");
    // the new out reads a runtime cell the module did not import, so the edit imports it too, as the new source does
    const had = new Set(ED.vars.flatMap((v) => v.inputs));
    const defs: EditDef[] = [
      ...outDefs.map((v) => ({ module: "@me/ed", ...v })),
      ...[...new Set(outDefs.flatMap((v) => v.inputs))].filter((i) => RUNTIME_OF.has(i) && !had.has(i)).map((i) => ({ module: "@me/ed", import: { local: i, from: RTM, remote: RUNTIME_OF.get(i)! } })),
      { module: "@me/ed", name: "gone", delete: true },
      { module: "@me/ed", import: { local: "measure", from: "@me/checker", remote: "measure" } },
      { module: "@me/ed", import: { local: C.importName("@me/checker", "measure"), from: "@me/checker", remote: "measure" } },
    ];
    p.E.define(defs);
    await p.until(() => p.last<any[]>("outs").length >= 2);
    expect(p.last("outs")).toEqual([[1], [1, 3]]);
    const edited = await p.E.probe(p.last("lint"), NAMES);
    // the fresh instance: an engine given the new source of @me/ed
    const q = await open(kind, PAGE_ED[kind], { texts: { "@me/ed": moduleText(ED2) } });
    await q.until(() => (q.last<any[]>("outs") ?? []).length >= 1);
    const fresh = await q.E.probe(q.last("lint"), NAMES);
    expect(fresh).toEqual({ x: { value: 1 }, gone: { error: "gone is not defined" }, out: { value: [1, 3] }, measure: { uncloneable: "function" } });
    expect(edited).toEqual(fresh);
    // the import's module went with the edit, the only text the engine did not have
    expect([...(await statsOf(p)).modules].sort()).toEqual(["@me/checker", "@me/ed", RTM].sort());
  });

  test("5: an error in an observed cell, and a page value in error or that cannot be sent, reach the page; the next value is delivered", async () => {
    const err = spyOn(console, "error").mockImplementation((...a: unknown[]) => { if (process.env.SHOW) process.stderr.write("ERR " + a.map(String).join(" ") + "\n"); });
    try {
      const p = await open(kind, PAGE_SHORT[kind]);
      await p.until(() => (p.last<number[]>("shorts") ?? []).length >= 1);
      const said = () => err.mock.calls.map((c) => c.map(String).join(" "));
      // the instance's cell is in error for this value
      p.edit(`const ask = (): Req => ({ text: "a b" });`);
      await p.until(() => p.E.stats.errors >= 1);
      expect(said().at(-1)).toMatch(/^instance @me\/lint#\d+: short is in error: .*(repeat|count)/);
      // the page cell given as the input is in error
      p.edit(`const ask = (): Req => ({ text: "x".repeat(-1) });`);
      await p.until(() => p.E.stats.errors >= 2);
      expect(said().at(-1)).toMatch(/short is in error: .*(repeat|count)/);
      // a page value that cannot be cloned: reported on the page, and the instance's cell is in error with it
      p.raw("ask", () => ({ text: "", f: () => 1 }));
      await p.until(() => p.E.stats.errors >= 3);
      expect(said().some((l) => /the value of ask cannot be sent to lintRequest/.test(l))).toBe(true);
      expect(said().at(-1)).toMatch(/short is in error: the page value of ask cannot be sent/);
      // and a good value after the errors arrives
      p.edit(`const ask = (): Req => ({ text: "" });`);
      await p.until(() => p.last<number[]>("shorts").length >= 2);
      expect(p.last("shorts")).toEqual([0, 1]);
    } finally { err.mockRestore(); }
  });

  test("4: a fed value that is the same page value is not fed again, so a state cell of the instance that reads it is kept", async () => {
    const p = await open(kind, PAGE_KEPT[kind]);
    await p.until(() => (p.last<number[]>("keeps") ?? []).length >= 1);
    const k1 = p.last<number[]>("keeps")[0];
    // bump runs again; ask gives the object it gave before
    p.edit("const bump = (): number => 1;");
    await p.until(() => p.E.stats.skipped >= 1);
    expect(p.E.stats.feeds).toBe(1);
    // control: base runs again, so ask is a new object with equal content: a change by S6.2, and kept is made again
    p.edit(`const base = (): Req => ({ text: "a" + " b" });`);
    await p.until(() => p.last<number[]>("keeps").length >= 2);
    const [a, b] = p.last<number[]>("keeps");
    expect(a).toBe(k1);
    expect(b).not.toBe(k1);
    expect(p.last<number[]>("keeps").length).toBe(2);
    expect(p.E.stats.feeds).toBe(2);
  });

  test("3: a live edge carries the latest value: after quick page changes, the last one always arrives", async () => {
    const p = await run(kind);
    // a burst in one step, which the page computes once, then changes each fed before the instance answers
    for (let i = 1; i <= 5; i++) p.edit(`const ask = (): Req => ({ text: "${"y".repeat(i)}" });`);
    for (let i = 6; i <= 12; i++) { p.edit(`const ask = (): Req => ({ text: "${"y".repeat(i)}" });`); await p.until(() => p.last<any>("ask").text.length === i); }
    await p.until(() => replies(p).at(-1).count === 12);
    const counts = replies(p).map((r) => r.count);
    expect(counts.at(-1)).toBe(12);
    expect(counts.slice(1).every((c, i) => c > counts[i])).toBe(true);
  });

  test("Tom's 6: injecting over a state cell replaces both its variables; a page change makes it again; an edit of it in the module is not applied", async () => {
    const p = await open(kind, PAGE_SEED[kind]);
    await p.until(() => replies(p).length >= 1);
    expect(replies(p)[0]).toMatchObject({ count: 3, stamp: 42 });
    // the state cell's handle holds the fed value, not a random one of its own
    expect((await p.E.probe(p.last("lint"), ["viewof st", "st"]))).toEqual({ "viewof st": { view: { value: 42 } }, st: { value: 42 } });
    p.edit("const seed = (): number => 43;");
    await p.until(() => replies(p).length >= 2);
    expect(replies(p)[1].stamp).toBe(43);
    // an edit of st in @me/lint is not applied to either variable; the next reply (a tag edit) keeps the fed stamp
    p.E.define(editOf(LINT, "const st = (random: Random): StateCell<number> => state(random() + 1000);"));
    p.E.define(editOf(LINT, `const tag = (): string => "v2";`));
    await p.until(() => replies(p).at(-1).tag === "v2");
    expect(replies(p).at(-1).stamp).toBe(43);
    expect((await p.E.probe(p.last("lint"), ["viewof st"]))["viewof st"]).toEqual({ view: { value: 43 } });
  });

  test("6: a listener cell edited into a cell that is not one releases its member at once; a listener attached again gets values", async () => {
    const p = await run(kind);
    expect((await statsOf(p)).observers).toBe(2);
    p.edit("const showC = (): number => 1;");
    await p.until(() => p.last("showC") === 1);
    expect((await statsOf(p)).observers).toBe(1);
    // attached again to the same member of the running instance
    p.edit("const showC = (lint, addPair: Action<[readonly number[]]>) => on(lint.c, addPair);");
    p.E.define(editOf(LINT, "const a = (): number => 5;"));
    await p.until(() => p.last<any[]>("pairs").some((x) => x[0] === 5));
    expect((await statsOf(p)).observers).toBe(2);
  });

  test("6: after the last listener goes the instance is disposed; a listener attached again to its member starts a new one", async () => {
    const p = await run(kind);
    const inst = p.last("lint"), stamp = replies(p)[0].stamp;
    p.del("showC");
    p.del("showLint");
    await p.E.whenDisposed(inst);
    p.edit("const showLint = (lint, add: Action<[Reply]>) => on(lint.lintReply, add);");
    await p.until(() => replies(p).length >= 2);
    expect(p.last("lint")).toBe(inst);
    expect(p.E.stats).toMatchObject({ instances: 1, started: 2, disposed: 1 });
    // a new instance has state of its own
    expect(replies(p)[1].stamp).not.toBe(stamp);
  });

  test("7: the bridges are not in the page module's export; the control, an anonymous page variable, is", async () => {
    const p = await open(kind, PAGE_SEED[kind]);
    await p.until(() => replies(p).length >= 1);
    const ids = new WeakMap<object, string>();
    let n = 0;
    const ex = await importNotebookModule(exporterPath, { overrides: { _runtime: p.L.runtime, acorn, pid: (v: object) => ids.get(v) ?? (ids.set(v, `_v${++n}`), ids.get(v)), getFileAttachments: () => new Map(), displayStateOf: () => undefined } });
    try {
      const exportModuleJS = await ex.value("exportModuleJS");
      const names = () => new Map([[p.pm, { name: PAGE_SEED[kind].name }]]);
      const { source } = await exportModuleJS(PAGE_SEED[kind].name, { moduleNamesFn: names });
      expect(source).toContain('"lint"');
      expect(source).not.toMatch(/dynamic|#\d+ lintRequest/);
      const control = p.pm.variable().define(null, ["seed"], (seedForTheControl: unknown) => seedForTheControl);
      const again = (await exportModuleJS(PAGE_SEED[kind].name, { moduleNamesFn: names })).source;
      expect(again).toContain("seedForTheControl");
      control.delete();
    } finally { ex.dispose(); }
  });

  test("2: only the import closure of the instantiated module is sent and loaded", async () => {
    const p = await run(kind, PAGE[kind]);
    const s = await statsOf(p);
    expect([...s.modules].sort()).toEqual(["@me/checker", "@me/lint", RTM].sort());
    expect([...s.mods].sort()).toEqual([...s.modules].sort());
    expect(s.modules).not.toContain("@me/ed");
    // an edit of a module outside the closure is not sent to the instance and does not fail it
    const err = spyOn(console, "error");
    try {
      p.E.define(editOf(ED, "const x = (): number => 2;"));
      p.E.define(editOf(LINT, `const tag = (): string => "v3";`));
      await p.until(() => replies(p).at(-1).tag === "v3");
      expect(err.mock.calls.filter((c) => String(c[0]).startsWith("engine:"))).toEqual([]);
    } finally { err.mockRestore(); }
    expect([...(await statsOf(p)).mods].sort()).toEqual(["@me/checker", "@me/lint", RTM].sort());
  });
});

// ---- stages 5 and 6: the real lint on an engine. The instance is the built checker module (BUILT, below), observed at lintAnswer, its request and stored entries injected; the reference is
// lintCore of the same built text on a Runtime of this thread, with no memo. Stage 6: the checker's record is made
// with only /** pure */ cells vouched for and no globalThis builtin; the page cells are the checker's
// LINT_PAGE_SOURCE; the engines can be the built runtime module's own cells (hereEngine, workerEngine)
import { recordsOf, checkerLintFace } from "./engine-records.ts";
const CK = "@tomlarkworthy/soundscript-checker", CM = "@tomlarkworthy/codemirror-6-v2", LP = "@tomlarkworthy/soundscript-lint-page";
// delta-4: the built modules are $SS_BUILT (a directory of <name>.js), else those of a notebook built from this tree
// (build.ts --no-tutorial, about 30 s), made again when a source of the build is newer or parser-entry.ts (which
// only the build writes, PARSER below) is missing; $SS_BUILT still needs that file from a build of this tree
const OUT = join(import.meta.dir, "soundscript/.scratch/engine-run"), ENTRY = join(import.meta.dir, "soundscript/.scratch/parser-entry.ts");
const BUILT = process.env.SS_BUILT ?? (() => {
  const T = join(import.meta.dir, "../../..");
  const html = join(OUT, "ss.html"), srcs = [join(import.meta.dir, "../prelude.runtime.ts"), ...["lopecode/notebooks/quick_start.html", "tools/lib/notebook-blocks.ts", "tools/spec-notebook.ts", "tools/notebook-import.ts", "tools/lope-preflight.ts"].map((f) => join(T, f))];
  const walk = (d: string): void => { for (const e of readdirSync(d, { withFileTypes: true })) if (e.name[0] !== "." && e.name !== "node_modules") e.isDirectory() ? walk(join(d, e.name)) : e.isFile() && /\.(ts|tsx|ojs|js)$/.test(e.name) && srcs.push(join(d, e.name)); };
  walk(import.meta.dir);
  if (!existsSync(html) || !existsSync(ENTRY) || srcs.some((f) => existsSync(f) && statSync(f).mtimeMs > statSync(html).mtimeMs)) {
    mkdirSync(OUT, { recursive: true });
    const t0 = new Date();
    const b = Bun.spawnSync(["bun", join(import.meta.dir, "soundscript/build.ts"), "--no-memo", "--force", "--no-tutorial", "--out", html], { cwd: import.meta.dir, stdout: "pipe", stderr: "pipe" });
    if (b.exitCode !== 0) throw new Error(`build.ts failed: ${(b.stdout.toString() + b.stderr.toString()).slice(-4000)}`);
    utimesSync(html, t0, t0); // an edit made during the build is newer than it
  }
  const text = readFileSync(html, "utf8");
  for (const m of [CK, RTM, CM, CORE, LP]) {
    const c = blockContent(text, m);
    if (c === null) throw new Error(`${html} has no module ${m}`);
    writeFileSync(join(OUT, `${m.split("/")[1]}.js`), c);
  }
  return OUT;
})();
const builtText = (m: string) => readFileSync(join(BUILT, `${m.split("/")[1]}.js`), "utf8");
const BUILT_TEXTS = { [CK]: builtText(CK), [RTM]: builtText(RTM), [CM]: builtText(CM) };
const PARSER = await (async () => {
  const r = await Bun.build({ entrypoints: [ENTRY], format: "esm", target: "browser", minify: true });
  return Bun.gzipSync(new TextEncoder().encode(await r.outputs[0].text()), { level: 9 });
})();
const CONTENTS: [string, any][] = [[`${CK}/acorn-typescript.js.gz`, { status: 200, mime: "application/gzip", bytes: PARSER }]];
// the types of the checker's lint-face cells, from that section's own check (as the build checks it, lint.ts its shell)
const FACE = checkerLintFace(C);
const FACE_CHECK = C.checkSources({ cells: FACE.cells, tsx: true, shell: FACE.shell });
const CK_REC = recordsOf(C, BUILT, { [CK]: FACE }).recordOf(CK);
mods.set(CK, { name: CK, src: "", imports: [], outside: [], rec: CK_REC, vars: [], check: { facts: new Map() } } as any);
const LINT_PAGE = (k: EngineKind, rec = CK_REC) => checkModule(`@me/real-${k}-${rec === CK_REC ? "text" : "page"}`, C.LINT_PAGE_SOURCE(`${k}Engine`), [], [...ENGINES, { name: CK, mod: rec }]);
const PAGE_REAL = both((k) => LINT_PAGE(k));

// the reference: the built modules on a Runtime here, each import(...) of a module path read from BUILT_TEXTS
const memoEnc = (_k: string, v: unknown) => (v instanceof Map ? { $map: [...v] } : v instanceof Set ? { $set: [...v] } : v);
const memoDec = (_k: string, v: any) => (v && typeof v === "object" && !Array.isArray(v) ? ("$map" in v ? new Map(v.$map) : "$set" in v ? new Set(v.$set) : v) : v);
const REF = await (async () => {
  const { Runtime } = await import("@observablehq/runtime");
  const g = globalThis as any, contents = new Map(CONTENTS);
  if (!g.window?.lopecode) g.window = { ...(g.window ?? {}), lopecode: { contentSync: (id: string) => contents.get(id) ?? { status: 404 } } };
  const dir = join(OUT, "ref");
  mkdirSync(dir, { recursive: true });
  const files = new Map<string, string>();
  for (const [name, text0] of Object.entries(BUILT_TEXTS)) {
    let text = text0;
    const at: any[] = [];
    const walk = (n: any) => { if (!n || typeof n.type !== "string") return; if (n.type === "ImportExpression" && n.source.type === "Literal" && String(n.source.value).startsWith("/@")) at.push(n); for (const k in n) { const v = n[k]; if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === "object") walk(v); } };
    walk(acorn.parse(text, { ecmaVersion: "latest", sourceType: "module" }));
    for (const n of at.sort((a, b) => b.start - a.start)) text = text.slice(0, n.start) + `globalThis.__refImport(${JSON.stringify(n.source.value)})` + text.slice(n.end);
    const f = join(dir, `${name.split("/")[1]}.mjs`);
    writeFileSync(f, text);
    files.set(name, f);
  }
  g.__refImport = (spec: string) => import(files.get(spec.slice(1).replace(/\.js(\?.*)?$/, ""))!);
  const runtime: any = new Runtime();
  runtime.fileAttachments = (resolve: (n: string) => any) => (name: string) => {
    const f = resolve(name);
    if (!f) throw new Error(`no attachment ${name}`);
    return { name, mimeType: f.mimeType, url: async () => f.url, stream: async () => (await fetch(f.url)).body, text: async () => (await fetch(f.url)).text(), arrayBuffer: async () => (await fetch(f.url)).arrayBuffer() };
  };
  const ck = runtime.module((await g.__refImport(`/${CK}.js`)).default);
  const rtm = await ck.value(`module ${RTM}`), cm = await ck.value(`module ${CM}`);
  // the engine cells stay reached, as a page's import of them and the checker's soundscript keep them: an unreached
  // cell is made again when it is next read (Runtime 6), and liveEngines would be a new, empty set
  rtm.variable({}).define(null, ["liveEngines", "forwardEdit", "hereEngine", "workerEngine"], () => 1);
  return { runtime, ck, rtm, cm, lintCore: () => ck.value("lintCore") };
})();
// lintRun's part of lintCore's result, as plain JSON
const part = (r: any) => JSON.parse(JSON.stringify(r.early ? { early: true, problems: r.problems } : { early: r.early, problems: r.problems, effect: r.effect, key: r.key, defNames: r.defNames, state: r.state, status: r.status }, memoEnc));
const refOf = async (q: any) => part((await REF.lintCore())(() => null, q));

// the record the notebook's ss_outside makes (soundscript.pageRecords), here over the reference Runtime's modules:
// each module's variables as the Runtime holds them; the types, for the checker, of its lint-face cells. Bun's import
// gives a function's text reformatted, without its comments (Function.prototype.toString), so each definition's text
// is read from the module's exporter text by its function's name, as a browser's toString gives it
const DEF_TEXT = new Map<string, string>();
for (const [m, text] of Object.entries(BUILT_TEXTS)) {
  const walk = (n: any) => { if (!n || typeof n.type !== "string") return;
    if (n.type === "VariableDeclarator" && n.id.type === "Identifier" && n.init?.type === "FunctionExpression" && n.init.id) DEF_TEXT.set(`${m} ${n.init.id.name}`, text.slice(n.init.start, n.init.end));
    for (const k in n) { const v = n[k]; if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === "object") walk(v); } };
  walk(acorn.parse(text, { ecmaVersion: "latest", sourceType: "module" }));
}
const importsOfText = (n: string) => importsOf((s: string) => acorn.parse(s, { ecmaVersion: "latest", sourceType: "module" }), (BUILT_TEXTS as any)[n]).imports;
const REF_NAME = (m: any) => (m === REF.ck ? CK : m === REF.rtm ? RTM : CM);
const REF_MOD = (n: string) => (n === CK ? REF.ck : n === RTM ? REF.rtm : n === CM ? REF.cm : null);
const pageAdaptor = (over: (module: any, v: any) => any = (_m, v) => v) => {
  const textOf = (m: any, v: any) => DEF_TEXT.get(`${REF_NAME(m)} ${(v._definition as any).name}`) ?? String(v._definition);
  const ssOf = (m: any, v: any) => C.langOf(textOf(m, v)) === "ss";
  return {
    nameOf: REF_NAME,
    varsOf: (m: any) => [...m._scope.values()].filter((v: any) => v._type === 1).map((v: any) => {
      const stub = v._inputs.length === 2 && v._inputs[1]._name === "@variable" ? { module: REF_MOD(v._inputs[0]._name.slice(7)), cell: C.importedCellOf(String(v._definition)) } : null;
      const imp = !stub && v._inputs.length === 1 && v._inputs[0]._module !== m && v._inputs[0]._module !== m._runtime._builtin ? { module: v._inputs[0]._module, cell: v._inputs[0]._name } : null;
      return over(m, { name: v._name, inputs: stub ? [] : v._inputs.map((i: any) => i._name), definition: textOf(m, v), ss: ssOf(m, v), from: stub ?? imp });
    }),
    typesOf: (m: any) => {
      const ss = [...m._scope.values()].filter((v: any) => ssOf(m, v)).map((v: any): [string, any] => [v._name, { status: "ok", t: null, dom: false }]);
      return m === REF.ck ? { types: new Map([...ss, ...FACE_CHECK.exports.types]), decls: FACE_CHECK.exports.decls } : { types: new Map(ss), decls: new Map() };
    },
    stampOf: (m: any) => [...m._scope.values()].map((v: any) => v._definition),
  };
};

// real edits: of the tutorial's cells, and of a SoundScript section of the checker; q as core.ojs's prep makes it
const TUT = "@tomlarkworthy/soundscript-tutorial";
const tutCells: string[] = C.splitCells(readFileSync(join(import.meta.dir, "soundscript/tutorial-ordinary.tsx"), "utf8"), true);
const TUT_OUT = [{ name: "shop_basket" }, { name: "shop_price", view: true }];
const msgCells: string[] = C.splitCells(readFileSync(join(import.meta.dir, "messages.ss.ts"), "utf8"), true);
const qOf = (module: string, before: string[], outside: any[], at: number, source: string) => {
  const hint = C.declaredName(before[at]), named = C.declaredName(source);
  return { source, before, index: at, takesCell: !!named && named !== hint && before.some((t) => C.declaredName(t) === named), takesOther: false, named, hint, otherHint: null, outside, inputsRuntime: false, moduleName: module };
};
const tutAt = (name: string) => tutCells.findIndex((t) => C.declaredName(t) === name);
const EDITS: [string, any][] = [
  ["tutorial shopTotal, as stored", qOf(TUT, tutCells, TUT_OUT, tutAt("shopTotal"), tutCells[tutAt("shopTotal")])],
  ["tutorial shopTotal returns a string (an effect on shopView)", qOf(TUT, tutCells, TUT_OUT, tutAt("shopTotal"), "const shopTotal = (shop_basket: Line[], shop_price: number) => String(shop_basket.length * shop_price);")],
  ["tutorial cheaper with a type error (rejected)", qOf(TUT, tutCells, TUT_OUT, tutAt("cheaper"), "const cheaper = (shop_price: State<number>) => action(() => shop_price.update((p) => p + \"x\"));")],
  ["tutorial shopTotal does not parse (early)", qOf(TUT, tutCells, TUT_OUT, tutAt("shopTotal"), "const shopTotal = (shop_basket: Line[] => ;")],
];
const msgAt = 1;
EDITS.push(["checker section messages.ss.ts, a cell as stored", qOf(CK, msgCells, [], msgAt, msgCells[msgAt])]);
EDITS.push(["checker section messages.ss.ts, a cell edited so it does not parse", qOf(CK, msgCells, [], msgAt, msgCells[msgAt].replace(/\)\s*=>/, ") => 1 as unknown as never ||"))]);
// the page's writes are its actions askLint and storeLint, called as an event handler calls one
// a real page is open once its actions are values
// a real page is open once its actions are values; the stored record of epoch 0 with no entries is given unless bare
const openReal = async (kind: EngineKind, page: Mod, opts: PageOpts, bare = false) => {
  const p = await open(kind, page, opts);
  await p.until(() => typeof p.last("askLint") === "function" && typeof p.last("storeLint") === "function");
  if (!bare) store(p, JSON.stringify({ epoch: 0, modules: [] }));
  return p;
};
let seqN = 0;
const ask = (p: any, q: any, epoch = 0) => { const seq = ++seqN; p.last("askLint")({ seq, epoch, q: JSON.stringify(q, memoEnc) }); return seq; };
const store = (p: any, s: string) => p.last("storeLint")(s);
const answers = (p: any) => ((p.values.get("lintNow") ?? []) as any[]).filter((x) => x !== null && !x.error);
const answerOf = async (p: any, seq: number) => { await p.until(() => answers(p).some((x) => x.seq === seq)); const x = answers(p).find((y) => y.seq === seq); return { ...x, a: JSON.parse(x.a, memoDec) }; };

test("stage 6: the checker's record has no reason for lintAnswer with only marked cells vouched and no globalThis builtin; the page cells check", () => {
  expect(CK_REC.moveOf.find(([k]: [string]) => k === "lintAnswer")?.[1] ?? []).toEqual([]);
  for (const k of ["here", "worker"] as EngineKind[]) expect(PAGE_REAL[k].check.cells.every((c: any) => c.status === "ok")).toBe(true);
  // the members are SoundScript cells with their types (no face given by the test)
  expect(CK_REC.cells.filter((c: any) => ["lintAsk", "lintStored", "lintAnswer"].includes(c.cell)).map((c: any) => [c.cell, !!c.t]).sort()).toEqual([["lintAnswer", true], ["lintAsk", true], ["lintStored", true]].sort());
});

test("stage 6: the record of the page's Runtime (pageRecords) equals the one from exporter text; an unmarked cell of the closure is a reason", () => {
  const R = C.pageRecords(pageAdaptor());
  const rec = R.recordOf(REF.ck);
  // moveOf lists the cells with a reason; lintAnswer has none in either record, and the whole module's reasons are the same
  const reasons = (r: any) => r.moveOf.find(([k]: [string]) => k === "lintAnswer")?.[1] ?? [];
  expect(reasons(rec)).toEqual([]);
  // (the text record also names each unnamed cell; the page's record leaves them out: an instance computes only named cells)
  expect([...rec.move].sort()).toEqual([...CK_REC.move].filter((w: string) => !w.includes("(unnamed ")).sort());
  expect(rec.move.length).toBeGreaterThan(0);
  expect(rec.cells.map((c: any) => c.cell).sort()).toEqual(CK_REC.cells.map((c: any) => c.cell).sort());
  // kept while the definitions hold
  expect(R.recordOf(REF.ck)).toBe(rec);
  // record-in-worker: given each cell's import key as a worker's reply gives it (lintKeysOf), the same record
  const keyed = { ...pageAdaptor(), typesOf: (m: any) => { const x = pageAdaptor().typesOf(m); return { ...x, keys: C.lintKeysOf(REF_NAME(m), x.types, x.decls) }; } };
  expect(C.pageRecords(keyed).recordOf(REF.ck)).toEqual(rec);
  // the control: memoEnc (in lintAnswerOf's closure) given an unmarked definition
  const U = C.pageRecords(pageAdaptor((m, v) => (m === REF.ck && v.name === "memoEnc" ? { ...v, definition: String((_k: string, x: unknown) => x) } : v)));
  expect(reasons(U.recordOf(REF.ck)).sort()).toEqual(["lintAnswerOf is vouched for but takes memoEnc, which is not a SoundScript or vouched cell", "memoEnc is a JavaScript cell that is not vouched for"]);
  // the engine-given flag cell is the runtime module's only: a module of a page with its own measureFlags gets the reason
  const own = C.moduleRecordOf("@me/flags", new Map(), new Map(), new Map(), [{ name: "measureFlags", inputs: ["globalThis"], vouched: false }], []);
  expect(own.move).toEqual(["measureFlags is a JavaScript cell that is not vouched for"]);
  const rt = C.moduleRecordOf(RTM, new Map(), new Map(), new Map(), [{ name: "measureFlags", inputs: ["globalThis"], vouched: false }], []);
  expect(rt.move).toEqual([]);
});

for (const kind of ["here", "worker"] as EngineKind[]) describe(`engine ${kind}, the real lint`, () => {
  test("each real edit: the engine's reply is lintCore's on this thread", async () => {
    const p = await openReal(kind, PAGE_REAL[kind], { texts: BUILT_TEXTS, contents: CONTENTS });
    const rows: any[] = [];
    for (const [what, q] of EDITS) {
      const got = await answerOf(p, ask(p, q));
      const want = await refOf(q);
      rows.push({ what, same: JSON.stringify(got.a.r) === JSON.stringify(want), problems: want.problems.map((x: any) => x.rule), effect: want.effect ?? null, state: want.state ?? null });
    }
    console.log(kind, JSON.stringify(rows));
    expect(rows.every((r) => r.same)).toBe(true);
    expect(rows.some((r) => r.problems.length > 0 && r.state === "rejected")).toBe(true);
    expect(rows.some((r) => r.effect)).toBe(true);
    expect(rows.some((r) => r.problems.includes("parse"))).toBe(true);
  }, 120000);

  // choice 8: the request carries its epoch, and is answered only once the stored entries of that epoch are in
  const whole = { whole: true, before: tutCells, outside: TUT_OUT, inputsRuntime: false, moduleName: TUT };
  const storedOf = async () => {
    const p = await openReal(kind, PAGE_REAL[kind], { texts: BUILT_TEXTS, contents: CONTENTS });
    const a = await answerOf(p, ask(p, whole));
    const fresh: [string, any[]][] = JSON.parse(a.fresh, memoDec);
    expect(a.a.hits.checked).toBeGreaterThan(0);
    expect(fresh[0][1].length).toBe(a.a.hits.checked);
    return { a, n: fresh[0][1].length, stored: (epoch: number) => JSON.stringify({ epoch, modules: [[TUT, JSON.stringify(fresh[0][1], memoEnc)]] }) };
  };
  test("the memo: the entries one instance made prime another, whether the stored entries or the request arrives first", async () => {
    const { a, n, stored } = await storedOf();
    const rows: any[] = [];
    for (const order of ["stored first", "request first"]) {
      const q = await openReal(kind, PAGE_REAL[kind], { texts: BUILT_TEXTS, contents: CONTENTS }, true);
      // the stored record and the request are written in one step, in either order, with no wait between them
      let seq = 0;
      if (order === "stored first") { store(q, stored(0)); seq = ask(q, whole, 0); } else { seq = ask(q, whole, 0); store(q, stored(0)); }
      const b = await answerOf(q, seq);
      rows.push({ order, hits: b.a.hits, answers: answers(q).length });
      expect(b.a.hits).toMatchObject({ before: n, found: n, checked: 0 });
      expect(JSON.stringify(b.a.r.types)).toBe(JSON.stringify(a.a.r.types));
    }
    console.log(kind, "memo", JSON.stringify(rows));
  }, 120000);
  test("the memo: a request waits for a stored record of its epoch; a stored record of another epoch is not used", async () => {
    const { n, stored } = await storedOf();
    const q = await openReal(kind, PAGE_REAL[kind], { texts: BUILT_TEXTS, contents: CONTENTS }, true);
    // lintEpoch is 0 and no record is in (lintStored "" is no epoch): the request waits. The entries of epoch 3 are
    // not this instance's epoch: the request is not answered with them. It is answered once, with an empty memo,
    // when a record of epoch 0 with no entries replaces them
    const s0 = ask(q, whole, 0);
    store(q, stored(3));
    store(q, JSON.stringify({ epoch: 0, modules: [] }));
    expect((await answerOf(q, s0)).a.hits.before).toBe(0);
    expect(answers(q).filter((x) => x.seq === s0).length).toBe(1);
    void n;
  }, 120000);

  test("an edit of a checker cell reaches the instance in one message; a request of the old epoch gets no answer, one of the new epoch waits for its stored record", async () => {
    const p = await openReal(kind, PAGE_REAL[kind], { texts: BUILT_TEXTS, contents: CONTENTS });
    const q = EDITS[1][1];
    const s1 = ask(p, q);
    const a = await answerOf(p, s1);
    expect(a.a.r.effect).not.toBe("EDITED");
    const n = answers(p).length;
    const defs: EditDef[] = [{ module: CK, name: "lintEffect", inputs: [], definition: "() => () => \"EDITED\"" }, { module: CK, name: "lintEpoch", inputs: [], definition: "() => 1" }];
    p.E.define(defs);
    // the request of epoch 1, then its stored record: one answer, under the edit, with an empty memo
    const s2 = ask(p, q, 1);
    store(p, JSON.stringify({ epoch: 1, modules: [] }));
    const b = await answerOf(p, s2);
    expect([b.a.r.effect, b.a.hits.before]).toEqual(["EDITED", 0]);
    // the request of epoch 0 was not answered again under the edit: the answers are the first and this one
    expect(answers(p).slice(n).map((x) => x.seq)).toEqual([s2]);
  }, 120000);

  // the engines of the built runtime module: its cells hereEngine and workerEngine, given services as core.ojs's
  // ss_engineServices gives them (no Generators text: the instance side's own input), the record pageRecords makes
  test("the built runtime module's engine cell: the flags record the page sends, a forwarded edit, the same answers", async () => {
    const SENTINEL = Object.freeze({ SS_MEASURE_HOLES: "sentinel-6" });
    const p = await openReal(kind, PAGE_REAL[kind], { texts: BUILT_TEXTS, contents: CONTENTS, built: { flags: SENTINEL } });
    expect(p.E.fromBuilt).toBe(true);
    const got = await answerOf(p, ask(p, EDITS[1][1]));
    expect(JSON.stringify(got.a.r)).toBe(JSON.stringify(await refOf(EDITS[1][1])));
    // the instance's runtime module holds the page's record, not this process's environment
    const out = await p.E.probe(p.last("lintOnEngine"), ["measureFlags"], RTM);
    expect(out.measureFlags.value).toEqual(SENTINEL);
    expect(await REF.rtm.value("measureFlags")).not.toEqual(SENTINEL);
    // stage 9: the record is frozen in the instance (a cell sent to the instance only, not kept in the log)
    (await REF.rtm.value("forwardEdit"))(RTM, [{ module: RTM, name: "flagsFrozen", inputs: ["measureFlags"], definition: "(f) => Object.isFrozen(f)" }], false);
    expect((await p.E.probe(p.last("lintOnEngine"), ["flagsFrozen"], RTM)).flagsFrozen).toEqual({ value: true });
    // forwardEdit of the built runtime module: one engine holds the checker, and the edit reaches its instance
    const forwardEdit = await REF.rtm.value("forwardEdit");
    const n = forwardEdit(CK, [{ module: CK, name: "lintEffect", inputs: [], definition: "() => () => \"FORWARDED\"" }, { module: CK, name: "lintEpoch", inputs: [], definition: "() => 2" }]);
    expect(n).toBe(1);
    const s = ask(p, EDITS[1][1], 2);
    store(p, JSON.stringify({ epoch: 2, modules: [] }));
    expect((await answerOf(p, s)).a.r.effect).toBe("FORWARDED");
  }, 120000);
});

// the import lists a page's Runtime holds (each module variable of a module), as core.ojs's hooks.importsOf reads them
const refImports = (n: string): string[] | null => { const m = REF_MOD(n); return m ? [...m._scope.values()].filter((v: any) => v._type === 1 && String(v._name).startsWith("module ")).map((v: any) => v._name.slice(7)) : null; };
test("lazy engines: hereEngine and workerEngine read no sources and join liveEngines only at a first start", async () => {
  let calls = 0;
  REF.rtm.redefine("engineServices", [], () => ({ sources: async () => { calls++; throw new Error("read"); }, hooks: {} }));
  const live: Set<any> = await REF.rtm.value("liveEngines");
  const before = live.size;
  const [h, w] = [await REF.rtm.value("hereEngine"), await REF.rtm.value("workerEngine")];
  expect(typeof h.instantiate).toBe("function");
  expect(typeof w.instantiate).toBe("function");
  expect([calls, live.size - before]).toEqual([0, 0]);
});
test("record of imports: a module's module variables are the imports its text has; an engine given them parses no text and answers the same", async () => {
  for (const n of [CK, RTM, CM]) expect([...refImports(n)!].sort()).toEqual([...importsOfText(n)].sort());
  const p = await openReal("worker", PAGE_REAL.worker, { texts: BUILT_TEXTS, contents: CONTENTS, built: { flags: Object.freeze({}) }, importsOf: refImports });
  const got = await answerOf(p, ask(p, EDITS[1][1]));
  expect(JSON.stringify(got.a.r)).toBe(JSON.stringify(await refOf(EDITS[1][1])));
  expect(p.parsed.n).toBe(0);
}, 120000);

test("stage 7: an edit forwarded before the engine exists reaches the engine made later (editLog); the control without the log does not", async () => {
  (await REF.rtm.value("editLog")).clear();
  const forwardEdit = await REF.rtm.value("forwardEdit");
  forwardEdit(CK, [{ module: CK, name: "lintEffect", inputs: [], definition: "() => () => \"BEFORE THE ENGINE\"" }]);
  const p = await openReal("here", PAGE_REAL.here, { texts: BUILT_TEXTS, contents: CONTENTS, built: { flags: Object.freeze({}), keepLog: true } });
  expect((await answerOf(p, ask(p, EDITS[1][1]))).a.r.effect).toBe("BEFORE THE ENGINE");
  const q = await openReal("here", PAGE_REAL.here, { texts: BUILT_TEXTS, contents: CONTENTS, built: { flags: Object.freeze({}) } });
  expect((await answerOf(q, ask(q, EDITS[1][1]))).a.r.effect).not.toBe("BEFORE THE ENGINE");
}, 120000);

test("forwardEdit: an engine that holds no instance of the module keeps the edit for the first start that sends it", async () => {
  const p = await openReal("here", PAGE_REAL.here, { texts: BUILT_TEXTS, contents: CONTENTS, built: { flags: Object.freeze({}), noObserve: true } });
  const forwardEdit = await REF.rtm.value("forwardEdit");
  expect(forwardEdit(CK, [{ module: CK, name: "lintEffect", inputs: [], definition: "() => () => \"BEFORE START\"" }])).toBe(0);
  p.observeAll();
  const got = await answerOf(p, ask(p, EDITS[1][1]));
  expect(got.a.r.effect).toBe("BEFORE START");
}, 120000);

// ---- stage 7: one path. lintClient (stdlib/lint-client.ts) is the page's side of every lint request on the engine
// instance: the editor's lint, apply's check and plan (q.keys), the types of a module and the warm-up (q.whole). The
// session is the FIFO page cells (LINT_PAGE_SOURCE(engine, false)), as core.ojs ss_lintEngine makes them
import { lintClient } from "./stdlib/lint-client.ts";
const sessionOf = (p: any) => {
  let f = (_x: any) => {};
  // delta-3: each committed value of lintNow, read at the commit from its handle (viewof lintNow), as core.ojs does
  const h = p.last("viewof lintNow");
  h.addEventListener("input", () => f(h.value));
  return { ask: (a: any) => p.last("askLint")(a), store: (s: string) => p.last("storeLint")(s), onAnswer: (g: any) => { f = g; }, close: () => {} };
};
const clientOn = async (kind: EngineKind, o: { memoRaw?: (m: string) => string | null; stamp?: () => unknown; breakInit?: boolean } = {}) => {
  const p = await openReal(kind, PAGE_REAL[kind], { texts: BUILT_TEXTS, contents: CONTENTS }, true);
  const c = lintClient({ start: async () => sessionOf(p), memoRaw: o.memoRaw ?? (() => null), stamp: o.stamp ?? (() => 0), checker: CK, runtime: RTM });
  if (o.breakInit) c.control.breakInit = true;
  return { p, c };
};
const runRef = async (q: any) => (await REF.ck.value("lintRun"))({ seq: 0, q }).r;
const jsonOf = (x: unknown) => JSON.stringify(x, memoEnc);
const HEAVY_C = { whole: true, before: ["types.ss.ts", "subtype.ss.ts", "walks.ss.ts"].flatMap((f) => C.splitCells(readFileSync(join(import.meta.dir, f), "utf8"), true)), outside: [], inputsRuntime: false, moduleName: "@me/heavy" };
const WHOLE = { whole: true, before: tutCells, outside: TUT_OUT, inputsRuntime: false, moduleName: TUT };
const KEYS = { ...EDITS[1][1], keys: tutCells.map((t) => C.declaredName(t)) };
const WHOLE_KEYS = { ...WHOLE, keys: tutCells.map((t) => C.declaredName(t)), skip: [null] };

for (const kind of ["here", "worker"] as EngineKind[]) describe(`engine ${kind}, the lint client`, () => {
  test("every kind of request: the editor's lint, apply's check and plan, the types of a module, a recompile's plan; each is this thread's", async () => {
    const { c } = await clientOn(kind);
    const rows: any[] = [];
    for (const [what, q] of EDITS) rows.push({ what, same: JSON.stringify(part(await c.check(q, {}))) === JSON.stringify(await refOf(q)) });
    for (const [what, q] of [["apply's check and plan (keys)", KEYS], ["the types of the tutorial (whole)", WHOLE], ["a recompile's plan (whole, keys)", WHOLE_KEYS]] as [string, any][]) {
      const got = await c.check(q, {});
      // the client adds the epoch the answer was asked under (r.epoch), which this thread's check does not have
      const { epoch, ...rest } = got ?? {};
      rows.push({ what, same: epoch === 0 && jsonOf(got ? rest : got) === jsonOf(await runRef(q)), got: got ? Object.keys(got).sort().join(",") : got });
    }
    console.log(kind, "client rows", JSON.stringify(rows));
    expect(rows.every((r) => r.same)).toBe(true);
    expect(c.stats.replies).toBe(rows.length);
  }, 180000);

  // item 3: the whole checks have a session of their own (startWhole), so a lint sent after one does not wait behind it
  if (kind === "worker") test("two lanes: a lint sent while a whole check runs is answered first; both answers are this thread's", async () => {
    const A = await clientOn(kind), B = await openReal(kind, PAGE_REAL[kind], { texts: BUILT_TEXTS, contents: CONTENTS }, true);
    const c = lintClient({ start: async () => sessionOf(A.p), startWhole: async () => sessionOf(B), memoRaw: () => null, stamp: () => 0, checker: CK, runtime: RTM });
    await c.check(EDITS[0][1], {});
    const order: string[] = [];
    const w = c.check(HEAVY_C, {}).then((r) => { order.push("whole"); return r; });
    const l = c.check(EDITS[1][1], {}).then((r) => { order.push("lint"); return r; });
    const [wr, lr] = await Promise.all([w, l]);
    expect(order).toEqual(["lint", "whole"]);
    expect(JSON.stringify(part(lr))).toBe(JSON.stringify(await refOf(EDITS[1][1])));
    const { epoch, ...rest } = wr;
    expect(jsonOf(rest)).toBe(jsonOf(await runRef(HEAVY_C)));
    expect(c.stats.starts).toBe(2);
  }, 180000);

  test("the memo: the stored entries go in with a module's first request; each answer's new entries come back and are kept", async () => {
    const A = await clientOn(kind);
    await A.c.check(WHOLE, {});
    const made = A.c.stats.freshEntries;
    expect(made).toBeGreaterThan(0);
    expect(A.c.stats.lastHits.checked).toBe(made);
    // a second request of the module: its own entries, kept in the instance
    await A.c.check(WHOLE, {});
    expect(A.c.stats.lastHits.checked).toBe(0);
    // a fresh instance given those entries as the module's stored ones checks nothing; the control, given none, checks all
    const raw = A.c.entriesOf(TUT);
    const B = await clientOn(kind, { memoRaw: (m) => (m === TUT ? raw : null) });
    await B.c.check(WHOLE, {});
    const N = await clientOn(kind);
    await N.c.check(WHOLE, {});
    console.log(kind, "client memo", JSON.stringify({ made, stored: B.c.stats.storedEntries, B: B.c.stats.lastHits, none: N.c.stats.lastHits }));
    expect(B.c.stats.storedEntries).toBe(made);
    expect([B.c.stats.lastHits.checked, B.c.stats.lastHits.found > 0]).toEqual([0, true]);
    expect(N.c.stats.lastHits.checked).toBe(made);
    // a second module's first request stores the record again; the first module's entries are in it and still hit
    await A.c.check(EDITS[4][1], {});
    await A.c.check(WHOLE, {});
    expect(A.c.stats.lastHits.checked).toBe(0);
  }, 180000);

  test("one request at a time; a newer request of the same owner replaces its queued one, and an answer whose owner has a newer one queued gives null", async () => {
    const { c } = await clientOn(kind);
    await c.check(EDITS[3][1], {});
    const o = {}, other = {};
    const a = c.check(EDITS[0][1], o), b = c.check(EDITS[1][1], o), d = c.check(EDITS[0][1], other), e = c.check(EDITS[2][1], o);
    const [ra, rb, rd, re] = await Promise.all([a, b, d, e]);
    expect([ra, rb]).toEqual([null, null]);
    expect(JSON.stringify(part(rd))).toBe(JSON.stringify(await refOf(EDITS[0][1])));
    expect(JSON.stringify(part(re))).toBe(JSON.stringify(await refOf(EDITS[2][1])));
    expect([c.stats.superseded, c.stats.queued, c.idle()]).toEqual([2, 3, true]);
  }, 180000);

  test("an edit of the checker: its message carries the new epoch; the request in the instance gives null, a queued one is answered under the edit", async () => {
    const { p, c } = await clientOn(kind);
    await c.check(EDITS[3][1], {});
    const a = c.check(HEAVY_C, {}), b = c.check(EDITS[1][1], {});
    const defs = [{ module: CK, name: "lintEffect", inputs: [], definition: "() => () => \"EDITED\"" }, ...c.editDefs(CK)];
    expect(defs.at(-1)).toEqual({ module: CK, name: "lintEpoch", inputs: [], definition: "() => 1" });
    expect(p.E.forward(CK, defs)).toBe(true);
    c.define(defs);
    const [ra, rb] = await Promise.all([a, b]);
    expect(ra).toBe(null);
    expect([rb.effect, c.stats.nulled, c.stats.lastHits.before]).toEqual(["EDITED", 1, 0]);
    // the runtime module's edit moves the epoch too
    expect(c.editDefs(RTM).map((d: any) => d.definition)).toEqual(["() => 2"]);
    expect(c.editDefs("@me/other")).toEqual([]);
  }, 180000);

  test("a check that throws in the instance answers false; a broken start, a changed checker and off give false; restart starts again", async () => {
    const { c } = await clientOn(kind);
    expect(await c.check({ ...EDITS[0][1], before: 5 }, {})).toBe(false);
    expect(c.stats.errors).toBe(1);
    expect(JSON.stringify(part(await c.check(EDITS[0][1], {})))).toBe(JSON.stringify(await refOf(EDITS[0][1])));
    c.control.off = true;
    expect([await c.check(EDITS[0][1], {}), c.usable()]).toEqual([false, false]);
    c.control.off = false;
    let stamp = 0;
    const S = await clientOn(kind, { stamp: () => stamp });
    stamp = 1;
    expect([await S.c.check(EDITS[0][1], {}), S.c.usable()]).toEqual([false, false]);
    const B = await clientOn(kind, { breakInit: true });
    expect([await B.c.check(EDITS[0][1], {}), B.c.usable(), B.c.stats.failed]).toEqual([false, false, "a broken start (test)"]);
    B.c.control.breakInit = false;
    B.c.restart();
    expect(B.c.usable()).toBe(true);
    expect(JSON.stringify(part(await B.c.check(EDITS[0][1], {})))).toBe(JSON.stringify(await refOf(EDITS[0][1])));
    expect(B.c.stats.starts).toBe(2);
  }, 180000);

  // choice 4: the member's value is checked where it is made. lintAnswer takes lintAnswerOf, a JavaScript cell, at the
  // parameter lintAnswerOf: (x: LintAsk) => LintAnswer; a definition that returns another shape puts lintAnswer in error
  test("choice 4: a lintAnswerOf that returns the wrong shape puts lintAnswer in error in the instance; the right shape is a value (the control)", async () => {
    const { p, c } = await clientOn(kind);
    await c.check(EDITS[3][1], {});
    const inst = p.last("lintOnEngine");
    const probeAfter = async (definition: string) => {
      p.E.forward(CK, [{ module: CK, name: "lintAnswerOf", inputs: [], definition }]);
      const seq = 900 + ++seqN;
      p.last("askLint")({ seq, epoch: 0, q: JSON.stringify(EDITS[0][1], memoEnc) });
      return (await p.E.probe(inst, ["lintAnswer"])).lintAnswer;
    };
    const bad = await probeAfter("() => (x) => ({ seq: String(x.seq), a: 5 })");
    const good = await probeAfter("() => (x) => ({ seq: x.seq, a: \"{}\", fresh: \"[]\" })");
    console.log(kind, "choice 4", JSON.stringify({ bad, good }).slice(0, 400));
    expect("error" in bad).toBe(true);
    expect(good.value?.a).toBe("{}");
  }, 180000);
});

// stage 7 review: the client alone, over a session that answers what the test says
describe("the lint client over a test session", () => {
  const fake = () => {
    const asks: any[] = [], fwd: any[] = [];
    let f = (_x: any) => {}, closed = 0, go = () => {};
    const ready = new Promise<void>((r) => { go = r; });
    const s = { ask: (a: any) => asks.push(a), store: () => {}, onAnswer: (g: any) => { f = g; }, close: () => { closed++; } };
    const c = lintClient({ start: async () => { await ready; return s; }, memoRaw: () => null, stamp: () => 0, checker: CK, runtime: RTM, forward: (m, d) => fwd.push([m, d]), now: () => 5 });
    return { c, asks, fwd, answer: (x: any) => f(x), closed: () => closed, go };
  };
  // microtask turns until cond holds (no timer)
  const turns = async (cond: () => boolean) => { for (let i = 0; i < 1000 && !cond(); i++) await Promise.resolve(); expect(cond()).toBe(true); };
  // item A: lane 1's instance made again (the page checked its module again) or failed: its request in flight and its
  // queue go to lane 0, whose answers come; before, the request waited for an answer the old instance never gave
  test("item A: lane 1's instance made again or failed hands its requests to lane 0", async () => {
    const mk = () => { const s: any = { asks: [] as any[], f: (_x: any) => {}, g: (_s: any) => {}, closed: 0 }; s.session = { ask: (a: any) => s.asks.push(a), store: () => {}, onAnswer: (h: any) => { s.f = h; }, onInstance: (h: any) => { s.g = h; }, close: () => { s.closed++; } }; return s; };
    const A = mk(), B = mk();
    const c = lintClient({ start: async () => A.session, startWhole: async () => B.session, memoRaw: () => null, stamp: () => 0, checker: CK, runtime: RTM });
    const p = c.check({ whole: true, moduleName: "@me/a" }, null), q = c.check({ whole: true, moduleName: "@me/b" }, null);
    await turns(() => B.asks.length === 1);
    B.g("pending");
    await turns(() => A.asks.length === 1);
    A.f({ seq: A.asks[0].seq, a: JSON.stringify({ r: "P" }), fresh: "[]" });
    expect(await p).toEqual("P");
    await turns(() => A.asks.length === 2);
    A.f({ seq: A.asks[1].seq, a: JSON.stringify({ r: "Q" }), fresh: "[]" });
    expect(await q).toEqual("Q");
    expect(c.stats.handedOver).toBe(2);
    // while lane 1 has no instance, a whole check goes to lane 0; when it has one again, to lane 1
    const r = c.check({ whole: true, moduleName: "@me/a" }, null);
    await turns(() => A.asks.length === 3);
    A.f({ seq: A.asks[2].seq, a: JSON.stringify({ r: "R" }), fresh: "[]" });
    expect(await r).toEqual("R");
    B.g("ok");
    const t = c.check({ whole: true, moduleName: "@me/a" }, null);
    await turns(() => B.asks.length === 2);
    B.f({ seq: B.asks[1].seq, a: JSON.stringify({ r: "T" }), fresh: "[]" });
    expect(await t).toEqual("T");
    // failed: the session is closed and the next whole check starts lane 1 again
    const u = c.check({ whole: true, moduleName: "@me/a" }, null);
    await turns(() => B.asks.length === 3);
    B.g("failed");
    expect(B.closed).toBe(1);
    await turns(() => A.asks.length === 4);
    A.f({ seq: A.asks[3].seq, a: JSON.stringify({ r: "U" }), fresh: "[]" });
    expect(await u).toEqual("U");
    expect(c.stats.starts).toBe(2);
    void c.check({ whole: true, moduleName: "@me/a" }, null);
    await turns(() => c.stats.starts === 3);
  });
  // hang: an error of the lint page or of the instance's member: the waiting requests give false (this thread checks
  // them) and the client is not usable until a retry (ss_sent: the lint page changed), after which a check starts the sessions again
  test("hang: a session's error gives its waiting requests false; the client is not usable until a retry (the lint page changed)", async () => {
    const mk = () => { const s: any = { asks: [] as any[], f: (_x: any) => {}, e: (_w: string) => {}, closed: 0 }; s.session = { ask: (a: any) => s.asks.push(a), store: () => {}, onAnswer: (h: any) => { s.f = h; }, onError: (h: any) => { s.e = h; }, close: () => { s.closed++; } }; return s; };
    const ss = [mk(), mk()];
    let k = 0;
    const c = lintClient({ start: async () => ss[k++].session, memoRaw: () => null, stamp: () => 0, checker: CK, runtime: RTM });
    const p = c.check({ moduleName: "@me/a" }, null), q = c.check({ moduleName: "@me/b" }, "other");
    await turns(() => ss[0].asks.length === 1);
    ss[0].e("lintAnswer: x is not defined");
    expect(await p).toBe(false);
    expect(await q).toBe(false);
    expect(c.usable()).toBe(false);
    expect(ss[0].closed).toBe(1);
    expect(c.stats.faults).toBe(1);
    expect(await c.check({ moduleName: "@me/a" }, null)).toBe(false);
    c.define([], true, true, true);
    expect(c.usable()).toBe(false);
    c.retry();
    expect(c.usable()).toBe(true);
    const r = c.check({ moduleName: "@me/a" }, null);
    await turns(() => ss[1].asks.length === 1);
    ss[1].f({ seq: ss[1].asks[0].seq, a: JSON.stringify({ r: "R" }), fresh: "[]" });
    expect(await r).toEqual("R");
    expect(c.stats.starts).toBe(2);
  });
  test("an answer that is not an object gives false and the next request is sent; a query that does not serialise gives false", async () => {
    const F = fake();
    F.go();
    const a = F.c.check({ moduleName: "@me/a" }, null), b = F.c.check({ moduleName: "@me/a" }, null);
    await turns(() => F.asks.length === 1);
    F.answer({ seq: F.asks[0].seq, a: "null", fresh: "[]" });
    expect(await a).toBe(false);
    expect(F.asks.length).toBe(2);
    F.answer({ seq: F.asks[1].seq, a: JSON.stringify({ r: "B" }), fresh: "[]" });
    expect(await b).toBe("B");
    expect(await F.c.check({ moduleName: "@me/a", big: 1n }, null)).toBe(false);
    expect(F.c.idle()).toBe(true);
    expect(F.c.stats.rtt).toEqual([0, 0]);
  });
  test("engine-lint-2: a checker edit that keeps the memo stamp (drop false) keeps the epoch, the record and the request in the instance; the answer's check time is stats.ms", async () => {
    const F = fake();
    F.go();
    const a = F.c.check({ moduleName: "@me/a" }, null);
    await turns(() => F.asks.length === 1);
    expect(F.c.editDefs(CK, false)).toEqual([]);
    F.c.define([], true, false, true);
    expect(F.c.epoch()).toBe(0);
    F.answer({ seq: F.asks[0].seq, a: JSON.stringify({ r: { v: "A" }, ms: 3 }), fresh: JSON.stringify([["@me/a", [["k", 1]]]]) });
    expect(await a).toEqual({ v: "A", epoch: 0 });
    expect(F.c.entriesOf("@me/a")).toBe(JSON.stringify([["k", 1]]));
    expect([F.c.stats.ms, F.c.stats.rtt, F.c.stats.nulled]).toEqual([[3], [0], 0]);
    // drop true: a new epoch (its definition), an empty record
    expect(F.c.editDefs(CK, true).map((d: any) => d.definition)).toEqual(["() => 1"]);
    F.c.define([], true, true, true);
    expect([F.c.epoch(), F.c.entriesOf("@me/a")]).toEqual([1, "[]"]);
  });
  test("the rechecking mark's epochs: an answer carries the epoch it was asked under; a checker edit moves the epoch and tells the listeners once (the port's)", async () => {
    const F = fake();
    F.go();
    const told: number[] = [];
    F.c.onEpoch(() => { told.push(F.c.epoch()); });
    F.c.onEpoch(() => false);
    const a = F.c.check({ moduleName: "@me/a" }, null);
    await turns(() => F.asks.length === 1);
    // a request queued before the edit is asked under the new epoch; the one in the instance gives null
    const q = F.c.check({ moduleName: "@me/b" }, null);
    F.c.editDefs(CK, true);
    F.c.define([], true, true, true);
    expect([F.c.epoch(), told]).toEqual([1, [1]]);
    expect(await a).toBe(null);
    await turns(() => F.asks.length === 2);
    F.answer({ seq: F.asks[1].seq, a: JSON.stringify({ r: { v: "B" } }), fresh: "[]" });
    expect(await q).toEqual({ v: "B", epoch: 1 });
    // a drop with no new epoch (a module that is not the checker or the runtime) tells no one; the false listener is gone
    F.c.editDefs("@me/a", true);
    F.c.define([], true, true, true);
    expect(told).toEqual([1]);
  });
  test("the start forwards the client's lintEpoch; a restart while the start waits closes that session", async () => {
    const F = fake();
    const a = F.c.check({ moduleName: "@me/a" }, null);
    F.c.restart();
    F.go();
    expect(await a).toBe(false);
    expect(F.closed()).toBe(1);
    expect(F.fwd).toEqual([]);
    const b = F.c.check({ moduleName: "@me/a" }, null);
    await turns(() => F.asks.length === 1);
    expect(F.fwd).toEqual([[CK, [{ module: CK, name: "lintEpoch", inputs: [], definition: "() => 0" }]]]);
    F.answer({ seq: F.asks.at(-1).seq, a: JSON.stringify({ r: 1 }), fresh: "[]" });
    expect(await b).toBe(1);
  });
});

// stage 8 (c): the edit log keeps the last definition of each name, so it does not grow with the number of edits; an
// engine made after the edits gives the instance a fresh instance of the present source has
const edDefsNow = (): EditDef[] => {
  const outDefs = ED2.vars.filter((v) => v.name === "out"), had = new Set(ED.vars.flatMap((v) => v.inputs));
  return [
    ...outDefs.map((v) => ({ module: "@me/ed", ...v })),
    ...[...new Set(outDefs.flatMap((v) => v.inputs))].filter((i) => RUNTIME_OF.has(i) && !had.has(i)).map((i) => ({ module: "@me/ed", import: { local: i, from: RTM, remote: RUNTIME_OF.get(i)! } })),
    { module: "@me/ed", name: "gone", delete: true },
    { module: "@me/ed", import: { local: "measure", from: "@me/checker", remote: "measure" } },
    { module: "@me/ed", import: { local: C.importName("@me/checker", "measure"), from: "@me/checker", remote: "measure" } },
  ];
};
for (const kind of ["here", "worker"] as EngineKind[]) test(`${kind}: stage 8: 40 edits leave one log entry per name; an engine made after them equals a fresh instance of the present source`, async () => {
  const log: Map<string, Map<string, EditDef>> = await REF.rtm.value("editLog"), forwardEdit = await REF.rtm.value("forwardEdit");
  log.clear();
  let sent = 0;
  const fwd = (defs: EditDef[]) => { sent += defs.length; forwardEdit("@me/ed", defs); };
  for (let k = 0; k < 36; k++) fwd([{ module: "@me/ed", name: "out", inputs: ["x"], definition: `(x) => [x, ${k}]` }]);
  fwd([{ module: "@me/ed", name: "tmp", inputs: [], definition: "() => 7" }]);
  fwd([{ module: "@me/ed", name: "tmp", delete: true }]);
  fwd([{ module: "@me/ed", name: "gone", inputs: [], definition: "() => 6" }]);
  fwd(edDefsNow());
  const names = new Set([...edDefsNow(), { name: "tmp" }].map((d: any) => d.import ? d.import.local : d.name));
  console.log(kind, "edit log", JSON.stringify({ forwarded: sent, kept: log.get("@me/ed")!.size, names: names.size }));
  expect(log.get("@me/ed")!.size).toBe(names.size);
  expect(sent).toBe(43);
  const p = await open(kind, PAGE_ED[kind], { built: { flags: Object.freeze({}), keepLog: true } });
  await p.until(() => (p.last<any[]>("outs") ?? []).length >= 1);
  const later = await p.E.probe(p.last("lint"), [...NAMES, "tmp"]);
  const q = await open(kind, PAGE_ED[kind], { texts: { "@me/ed": moduleText(ED2) } });
  await q.until(() => (q.last<any[]>("outs") ?? []).length >= 1);
  const fresh = await q.E.probe(q.last("lint"), [...NAMES, "tmp"]);
  expect(fresh.out).toEqual({ value: [1, 3] });
  expect(later).toEqual(fresh);
  log.clear();
}, 120000);

// stage 8 (f): a module the page made after load has no saved text. The engine asks textOf, which gives the exporter's
// serialisation of the live module (exportModuleJS, as core.ojs's hooks do); the messages wait for it, in order. The
// control: with no textOf the start fails (the page has no module)
const LATE = checkModule("@me/late", ED.src);
const PAGE_LATE = both((k) => checkModule(`@me/late-${k}`, `const lint = (${k}Engine) => ${k}Engine.instantiate("@me/late");${listOf("outs", "addOut", "(readonly number[])", "out")}`, [], [...ENGINES, { name: "@me/late", mod: LATE.rec }]));
for (const kind of ["here", "worker"] as EngineKind[]) test(`${kind}: stage 8: a module made after load loads in an engine from the exporter's text of the live module; the control without it does not`, async () => {
  let made: (t: string | null) => void = () => {};
  const text = new Promise<string | null>((res) => { made = res; });
  const asked: string[] = [];
  const p = await open(kind, PAGE_LATE[kind], { textOf: (n) => { asked.push(n); return n === "@me/late" ? text : Promise.resolve(null); } });
  // the live module, made after the page and its engine: plain variables, as an editor's cells are
  const live = p.L.runtime.module();
  for (const v of LATE.vars) live.variable().define(v.name, v.inputs, (0, eval)(`(${v.definition})`));
  // its runtime cells, imported as the editor imports them (importInputs)
  const rtIn = [...new Set(LATE.vars.flatMap((v) => v.inputs))].filter((i) => RUNTIME_OF.has(i));
  live.define(`module ${RTM}`, [], () => p.rt);
  for (const i of rtIn) live.define(i, [`module ${RTM}`, "@variable"], (_: any, v: any) => v.import(RUNTIME_OF.get(i)!, i, _));
  expect(await live.value("out")).toEqual([1]);
  const ids = new WeakMap<object, string>();
  let n = 0;
  const ex = await importNotebookModule(exporterPath, { overrides: { _runtime: p.L.runtime, acorn, pid: (v: object) => ids.get(v) ?? (ids.set(v, `_v${++n}`), ids.get(v)), getFileAttachments: () => new Map(), displayStateOf: () => undefined } });
  // an edit forwarded while the text is asked for waits with the start, and goes before it
  p.E.forward("@me/late", [{ module: "@me/late", name: "x", inputs: [], definition: "() => 2" }]);
  try {
    const exportModuleJS = await ex.value("exportModuleJS");
    const { source } = await exportModuleJS("@me/late", { moduleNamesFn: () => new Map<any, any>([[live, { name: "@me/late" }], [p.rt, { name: RTM }]]) });
    if (process.env.SHOW) console.log(source);
    made(source);
  } finally { ex.dispose(); }
  await p.until(() => (p.last<any[]>("outs") ?? []).length >= 1);
  expect(asked).toEqual(["@me/late"]);
  const got = await p.E.probe(p.last("lint"), ["x", "gone", "out"]);
  expect(got).toEqual({ x: { value: 2 }, gone: { value: 5 }, out: { value: [2] } });
  // an edit of the late module reaches the instance
  p.E.forward("@me/late", [{ module: "@me/late", name: "x", inputs: [], definition: "() => 4" }]);
  await p.until(() => p.last<any[]>("outs").length >= 2);
  expect(p.last("outs")).toEqual([[2], [4]]);
  // the control: no textOf
  const err = spyOn(console, "error").mockImplementation(() => {});
  try {
    let threw = "";
    const said1 = new Promise<void>((res) => err.mockImplementation(() => res()));
    try { await open(kind, PAGE_LATE[kind]); await said1; } catch (e) { threw = String(e); }
    const said = [threw, ...err.mock.calls.map((c) => c.map(String).join(" "))].join("\n");
    console.log(kind, "late control", said.slice(0, 200));
    expect(said).toContain("the page has no module @me/late");
  } finally { err.mockRestore(); }
}, 120000);

// an edit that names again an import the instance has (an edit's imports of runtime cells, as the page forwards
// them) keeps that import: its readers do not compute again (engine-host defineIn)
const IMP = checkModule("@me/imp", `const base = (): StateCell<number> => state(1);
const reads = (base: number): readonly number[] => [base];
const other = (): number => 1;`);
const PAGE_IMP = both((k) => checkModule(`@me/imp-${k}`, `const lint = (${k}Engine) => ${k}Engine.instantiate("@me/imp");${listOf("readsSeen", "addReads", "(readonly number[])", "reads")}${listOf("othersSeen", "addOther", "number", "other")}`, [], [...ENGINES, { name: "@me/imp", mod: IMP.rec }]));
for (const kind of ["here", "worker"] as EngineKind[]) test(`${kind}: an edit with an import the instance already has does not compute that import's readers again`, async () => {
  const p = await open(kind, PAGE_IMP[kind], { texts: { "@me/imp": moduleText(IMP) } });
  await p.until(() => (p.last<any[]>("readsSeen") ?? []).length >= 1 && (p.last<any[]>("othersSeen") ?? []).length >= 1);
  const imps = [...new Set(IMP.vars.flatMap((v: any) => v.inputs))].filter((i: any) => RUNTIME_OF.has(i)).map((i: any) => ({ module: "@me/imp", import: { local: i, from: RTM, remote: RUNTIME_OF.get(i)! } }));
  expect(imps.length).toBeGreaterThan(0);
  p.E.forward("@me/imp", [...imps, { module: "@me/imp", name: "other", inputs: [], definition: "() => 2" }]);
  await p.until(() => p.last<any[]>("othersSeen").length >= 2);
  expect({ others: p.last("othersSeen"), reads: p.last("readsSeen") }).toEqual({ others: [1, 2], reads: [[1]] });
});

// an instance whose module left the page before its start ends: its member is done and nothing is reported (the
// page's gone); the control, with no gone, reports "the page has no module" (the late control above)
for (const kind of ["here", "worker"] as EngineKind[]) test(`${kind}: an instance whose module left the page ends with no page error`, async () => {
  const err = spyOn(console, "error").mockImplementation(() => {});
  try {
    const p = await open(kind, PAGE_LATE[kind], { textOf: () => Promise.resolve(null), gone: (n) => n === "@me/late" });
    // the start's error, when there is one, is reported in the same step that counts gone
    await p.until(() => p.E.stats.gone >= 1);
    expect({ gone: p.E.stats.gone, outs: p.last("outs"), errors: err.mock.calls.map((c) => c.map(String).join(" ")).filter((l) => l.includes("@me/late")) }).toEqual({ gone: 1, outs: [], errors: [] });
  } finally { err.mockRestore(); }
});

// stage 9: an SsSet member arrives on the page as a frozen SsSet (the Map test's twin)
const SETS = checkModule("@me/sets", `const mk = (): Set<number> => new Set([1, 2]);`);
const PAGE_SETS = both((k) => checkModule(`@me/sets-${k}`, `const lint = (${k}Engine) => ${k}Engine.instantiate("@me/sets");${listOf("sets", "addSet", "Set<number>", "mk")}`, [], [...ENGINES, { name: "@me/sets", mod: SETS.rec }]));
for (const kind of ["here", "worker"] as EngineKind[]) test(`${kind}: stage 9: a Set member arrives on the page as a frozen SsSet`, async () => {
  const p = await open(kind, PAGE_SETS[kind], { texts: { "@me/sets": moduleText(SETS) } });
  await p.until(() => (p.last<any[]>("sets") ?? []).length >= 1);
  const m: any = p.last<any[]>("sets")[0];
  const tries = (f: () => void) => { try { f(); return "wrote"; } catch { return "threw"; } };
  expect({ ss: m instanceof C.SsSet && Object.getPrototypeOf(m) !== Set.prototype, frozen: Object.isFrozen(m), add: tries(() => m.add(3)), has: m.has(3), value: [...m] }).toEqual({ ss: true, frozen: true, add: "threw", has: false, value: [1, 2] });
});

// delta-2: a typed array crosses the transport both ways, bare and in a record, as a copy; the sender keeps its own
const BYTES = checkModule("@me/bytes", `type Rec = { readonly b: Uint8Array; readonly n: number };
const inB = (): Uint8Array => new Uint8Array(4);
const inR = (): Rec => ({ b: new Uint8Array(4), n: 0 });
const outB = (inB: Uint8Array): Uint8Array => inB.map((x) => x + 1);
const outR = (inR: Rec): Rec => ({ b: inR.b.map((x) => x * 2), n: inR.n + 1 });
const big = (): Uint8Array => new Uint8Array(1048576).fill(7);`);
// each answer is kept as numbers, read before the update ([mut-capture]: a kept function cannot capture a typed array)
const keepOf = (seen: string, add: string, T: string, ev: string, as: string) => `
const ${seen} = (): StateCell<readonly (readonly number[])[]> => state<readonly (readonly number[])[]>([]);
const ${add} = (${seen}: State<readonly (readonly number[])[]>) => action((v: ${T}) => { const n: readonly number[] = ${as}; ${seen}.update((l) => [...l, n]); });
const show${add} = (lint, ${add}: Action<[${T}]>) => on(lint.${ev}, ${add});`;
const PAGE_BYTES = both((k) => checkModule(`@me/bytes-${k}`, `const pb = (): Uint8Array => new Uint8Array([1, 2, 3, 4]);
const pr = (): { readonly b: Uint8Array; readonly n: number } => ({ b: new Uint8Array([5, 6]), n: 1 });
const lint = (${k}Engine, pb: Variable<Uint8Array>, pr: Variable<{ readonly b: Uint8Array; readonly n: number }>) => ${k}Engine.instantiate("@me/bytes", { inB: pb, inR: pr });${keepOf("bs", "addB", "Uint8Array", "outB", "[...v]")}${keepOf("rs", "addR", "{ readonly b: Uint8Array; readonly n: number }", "outR", "[v.n, ...v.b]")}${keepOf("gs", "addG", "Uint8Array", "big", "[v.length, v.at(0) ?? -1, v.at(-1) ?? -1]")}`, [], [...ENGINES, { name: "@me/bytes", mod: BYTES.rec }]));
for (const kind of ["here", "worker"] as EngineKind[]) test(`${kind}: delta-2: a typed array crosses both ways, bare and in a record, as a copy the sender keeps`, async () => {
  // the copies of a 1 MiB array made by slice (S4.6's publish copy) on this thread: here, both sides; worker, the page's
  const slice = Uint8Array.prototype.slice;
  let copies = 0;
  Uint8Array.prototype.slice = function (this: Uint8Array, ...a: any[]) { if (this.length === 1048576) copies++; return slice.apply(this, a as any); } as any;
  try {
    const p = await open(kind, PAGE_BYTES[kind], { texts: { "@me/bytes": moduleText(BYTES) } });
    await p.until(() => ["bs", "rs", "gs"].every((n) => (p.last<any[]>(n) ?? []).length >= 1));
    const b = p.last<any[]>("bs")[0], r = p.last<any[]>("rs")[0], g = p.last<any[]>("gs")[0];
    expect({ b, r, g }).toEqual({ b: [2, 3, 4, 5], r: [2, 10, 12], g: [1048576, 7, 7] });
    // the senders keep theirs: the page's inputs and the instance's cells are whole after crossing
    expect([[...p.last<Uint8Array>("pb")], [...p.last<any>("pr").b]]).toEqual([[1, 2, 3, 4], [5, 6]]);
    const got = await p.E.probe(p.last("lint"), ["inB", "outB", "big"]);
    expect([[...got.inB.value], [...got.outB.value], got.big.value.length]).toEqual([[1, 2, 3, 4], [2, 3, 4, 5], 1048576]);
    console.log(kind, "1 MiB answer: slice copies on this thread", copies);
  } finally { Uint8Array.prototype.slice = slice; }
});

// delta-3: an input that is a state cell is sent when its write commits, before any page compute
const PAGE_COMMIT = both((k) => checkModule(`@me/commit-${k}`, `const seed = (): string => "a";
const ask = (seed: string): StateCell<Req> => state<Req>({ text: seed });
const setAsk = (ask: State<Req>) => action((t: string) => ask.set({ text: t }));
const setTwice = (ask: State<Req>) => action((t: string) => { ask.set({ text: t + "1" }); ask.set({ text: t + "22" }); });
const setThrow = (ask: State<Req>) => action((t: string) => { ask.set({ text: t }); throw new Error("no"); });
const reads = (ask: Req): string => ask.text;
${LINT_CELL(k)}
const seen = (): StateCell<readonly Reply[]> => state<readonly Reply[]>([]);
const add = (seen: State<readonly Reply[]>) => action((r: Reply) => seen.update((l) => [...l, r]));
const showLint = (lint, add: Action<[Reply]>) => on(lint.lintReply, add);`, [], pageOut));
for (const kind of ["here", "worker"] as EngineKind[]) test(`${kind}: delta-3: an input that is a state cell is sent when its write commits`, async () => {
  const p = await open(kind, PAGE_COMMIT[kind]);
  await p.until(() => replies(p).length >= 1);
  const reads = () => (p.values.get("reads") ?? []).length;
  // the feed is posted before any page compute: the state's value cell (ask, the cell the observer path reads, which
  // computes before its readers) and the page cell that reads it still have their old values at the post
  const at = async (f: () => void) => {
    const f0 = p.E.stats.feeds, r0 = reads(), a0 = p.last<any>("ask");
    let seen: any = null;
    f();
    await p.until(() => { if (p.E.stats.feeds > f0 && seen === null) seen = [reads() - r0, p.last<any>("ask") === a0]; return seen !== null; });
    return seen;
  };
  expect(await at(() => p.last<any>("setAsk")("abcd"))).toEqual([0, true]);
  await p.until(() => replies(p).at(-1)?.count === 4);
  // several writes in one call: one feed, the last value
  const f1 = p.E.stats.feeds;
  expect(await at(() => p.last<any>("setTwice")("x"))).toEqual([0, true]);
  await p.until(() => replies(p).at(-1)?.count === 3);
  expect(p.E.stats.feeds - f1).toBe(1);
  // a call that throws keeps none of its writes (S6.10): nothing is sent; the next commit sends only its own value
  const f2 = p.E.stats.feeds, err = spyOn(console, "error").mockImplementation(() => {});
  try { try { p.last<any>("setThrow")("abcdefgh"); } catch {} } finally { err.mockRestore(); }
  expect(await at(() => p.last<any>("setAsk")("ab"))).toEqual([0, true]);
  await p.until(() => replies(p).at(-1)?.count === 2);
  expect(p.E.stats.feeds - f2).toBe(1);
  expect(replies(p).map((r) => r.count)).not.toContain(8);
  // the same value again is not sent (Object.is on the committed value)
  const s0 = p.E.stats.skipped;
  p.last<any>("viewof ask").dispatchEvent(new Event("input"));
  expect(p.E.stats.skipped).toBe(s0 + 1);
  // what the instance sees equals what the page cell that reads the state sees
  await p.until(() => p.last("reads") === "ab");
  expect((await p.E.probe(p.last("lint"), ["lintRequest"])).lintRequest.value).toEqual({ text: "ab" });
  // a state cell made again from a new input keeps its handle and holds its new initial value: that value is sent
  p.edit(`const seed = (): string => "abcdefg";`);
  await p.until(() => replies(p).at(-1)?.count === 7);
  expect(p.last("reads")).toBe("abcdefg");
});

// stage 9 (S12.9b): the generator marks every cell made from a file of VOUCHED_FILES, and no cell of another file
// (the built checker's text, read on its AST: the first comment in each function's body)
test("stage 9: in the built checker every JavaScript cell of facts.ts starts /** pure */ and no JavaScript cell of complete.ts does", async () => {
  const { exportedNames } = await import("./soundscript/ts-cells.ts");
  const comments: acorn.Comment[] = [];
  const tree = acorn.parse(BUILT_TEXTS[CK], { ecmaVersion: "latest", sourceType: "module", onComment: comments });
  const first = new Map<string, string | null>();
  for (const st of (tree as any).body) if (st.type === "VariableDeclaration") for (const d of st.declarations) {
    const f = d.init;
    if (f?.type !== "FunctionExpression" || !f.id) continue;
    const inBody = comments.filter((x) => x.start > f.body.start && x.end < f.body.end);
    // a SoundScript cell (its compiled text carries {lang:"ss"}) needs no mark
    if (inBody.some((x) => x.value === '{lang:"ss"}')) continue;
    first.set(f.id.name.replace(/^_/, ""), inBody[0]?.value ?? null);
  }
  const of = (file: string) => exportedNames(file).filter((n) => first.has(n)).map((n) => [n, first.get(n)?.trim() === "* pure"]);
  const facts = of("facts.ts"), complete = of("complete.ts");
  console.log("vouched cells", JSON.stringify({ facts, complete }));
  expect(facts.length).toBeGreaterThan(0);
  expect(complete.length).toBeGreaterThan(0);
  expect(facts.every(([, p]) => p)).toBe(true);
  expect(complete.some(([, p]) => p)).toBe(false);
});

// engine-lint-2: the lint page cells are a module the build compiles (@tomlarkworthy/soundscript-lint-page); a load
// only defines them. Its definitions are the page's own compile of LINT_PAGE_SOURCE (ss_language's recompile: each
// cell under the module's check, its key the hint), against the record of the built text and the one the page makes
// (pageRecords over the reference Runtime): a settle of the module after load or after a checker edit defines nothing
const defsIn = (text: string) => {
  const consts = new Map<string, string>(), defs: { name: string; inputs: string[]; definition: string }[] = [], pids: string[] = [];
  const walk = (n: any) => {
    if (!n || typeof n.type !== "string") return;
    if (n.type === "VariableDeclarator" && n.id.type === "Identifier" && n.init) consts.set(n.id.name, text.slice(n.init.start, n.init.end));
    if (n.type === "CallExpression" && n.callee.type === "Identifier" && n.callee.name === "$def") { pids.push(n.arguments[0].value); defs.push({ name: n.arguments[1].value, inputs: n.arguments[2].elements.map((e: any) => e.value), definition: "" }); }
    for (const k in n) { const v = n[k]; if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === "object") walk(v); }
  };
  walk(acorn.parse(text, { ecmaVersion: "latest", sourceType: "module" }));
  return defs.map((d, i) => ({ ...d, definition: consts.get(pids[i])! }));
};
const pageCompile = (rec: any) => {
  const texts: string[] = C.splitCells(C.LINT_PAGE_SOURCE("workerEngine"), true);
  const check = C.checkCells(texts, true, [{ name: "workerEngine", imp: C.engineImport("workerEngine") }, { name: CK, mod: rec }]).result;
  const ctx = { ...C.contextFromCheck(check), inputs: IN, module: LP };
  return { check, vars: texts.flatMap((t) => C.compileCell(t, true, ctx, C.declaredName(t))).map((v: any) => ({ name: v.name, inputs: v.inputs, definition: v.definition })) };
};
test("engine-lint-2: the built lint page is the page's compile of LINT_PAGE_SOURCE, under the record of the built text and the page's", () => {
  const built = defsIn(builtText(LP));
  const pageRec = C.pageRecords(pageAdaptor()).recordOf(REF.ck);
  for (const rec of [CK_REC, pageRec]) {
    const { check, vars } = pageCompile(rec);
    expect(check.cells.map((c: any) => c.status)).toEqual(check.cells.map(() => "ok"));
    expect(vars).toEqual(built);
  }
  expect(pageRec.key).not.toBe(CK_REC.key);
});
test("engine-lint-2: a state cell compiles to viewof <name> taking state (ss_outside.stateCellsNamed reads it off the variables)", () => {
  const { check } = pageCompile(CK_REC);
  const facts = [...check.facts.values()].filter((x: any) => x.returnsRef).map((x: any) => x.name).sort();
  const off = (defs: { name: string; inputs: string[] }[]) => defs.filter((d) => d.name.startsWith("viewof ") && d.inputs.includes(IN.state)).map((d) => d.name.slice(7)).sort();
  expect(facts).toEqual(["lintAsks", "lintNow", "lintStoredNow"]);
  expect(off(defsIn(builtText(LP)))).toEqual(facts);
  // the other modules the engine tests make, each checked here
  for (const m of mods.values()) if (m.check?.facts?.size) expect(off(m.vars)).toEqual([...m.check.facts.values()].filter((x: any) => x.returnsRef).map((x: any) => x.name).sort());
});
// what a checker edit makes again in the core module: the variables downstream of its import of the checker's
// soundscript (which every checker cell reaches; its other import, ss_acorn, changes only with the parser), read off
// the built text. ss_lintEngine and the cells it holds are not among them, as
// ss_lintPort is not; the browser check: after an edit of checkKey, the same client, instance id and started count
test("engine-lint-2: no engine cell of the core is downstream of the checker; ss_lintEngine's inputs", () => {
  const text = builtText(CORE), deps = new Map<string, string[]>(), fromCk: string[] = [];
  const walk = (n: any) => {
    if (!n || typeof n.type !== "string") return;
    if (n.type === "CallExpression" && n.callee.type === "Identifier" && n.callee.name === "$def") deps.set(n.arguments[1].value, n.arguments[2].elements.map((e: any) => e.value));
    if (n.type === "CallExpression" && n.callee.type === "MemberExpression" && n.callee.property.name === "define" && n.arguments[1]?.type === "ArrayExpression") {
      const ins = n.arguments[1].elements.map((e: any) => e.value);
      if (ins[0] === `module ${CK}`) fromCk.push(n.arguments[0].value);
    }
    for (const k in n) { const v = n[k]; if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === "object") walk(v); }
  };
  walk(acorn.parse(text, { ecmaVersion: "latest", sourceType: "module" }));
  const down = new Set<string>(["soundscript"]);
  for (let grew = true; grew;) { grew = false; for (const [n, ins] of deps) if (!down.has(n) && ins.some((i) => down.has(i))) { down.add(n); grew = true; } }
  expect(fromCk.sort()).toEqual(["soundscript", "ss_acorn"]);
  for (const n of ["ss_language", "ss_outside", "ss_lifecycle"]) expect(down.has(n)).toBe(true);
  for (const n of ["ss_lintEngine", "ss_engineServices", "ss_engineSessions", "ss_lintPort", "ss_memoStore", "ss_memoStamp", "ss_sent"]) expect(down.has(n)).toBe(false);
  expect(deps.get("ss_lintEngine")!.sort()).toEqual(["invalidation", "realize", "runtime", "ss_checkerModule", "ss_engineServices", "ss_memoStamp", "ss_memoStore", "ss_module", "ss_runtimeModule", "ss_sent"]);
  console.log(`engine-lint-2: a checker edit makes again ${down.size - 1} core cells (${[...down].filter((n) => n !== "soundscript").sort().join(", ")}); ss_lintEngine reads ${deps.get("ss_lintEngine")!.join(", ")}`);
});
// engine-lint-2b: the stored exports of the checker (ss_memoStore) are given only under the stamp of the definitions
// they were made for. After a save that rewrites the checker's text, the page's ss_memoStamp() is another: exportsOf
// gives null (the record then comes from a worker check). The real cell, from the built core, on a headless Runtime
test("engine-lint-2b: ss_memoStore refuses exports made under another stamp, and saves only those of the stamp now", async () => {
  let text = builtText(CORE);
  // the headless Runtime has no fileAttachments: the FileAttachment builtin statement goes (found on the tree)
  const at: any[] = [];
  const walk = (n: any) => { if (!n || typeof n.type !== "string") return;
    if (n.type === "ExpressionStatement" && n.expression.type === "CallExpression" && n.expression.callee.property?.name === "builtin" && n.expression.arguments[0]?.value === "FileAttachment") at.push(n);
    for (const k in n) { const v = n[k]; if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === "object") walk(v); } };
  walk(acorn.parse(text, { ecmaVersion: "latest", sourceType: "module" }));
  expect(at.length).toBe(1);
  text = text.slice(0, at[0].start) + text.slice(at[0].end);
  const path = join(OUT, "core-memo.mjs");
  writeFileSync(path, text);
  const ex = { types: new Map([["lintAsk", { status: "ok", t: { k: "str" }, dom: false, gen: false }]]), decls: new Map() };
  const enc = (_k: string, v: unknown) => (v instanceof Map ? { $map: [...v] } : v);
  const top = { stamp: "m1", module: CK, entries: "[]", exports: { stamp: "saved", text: JSON.stringify({ ...ex, face: "F1" }, enc), face: "F1" } };
  const url = `data:application/gzip;base64,${Buffer.from(Bun.gzipSync(JSON.stringify(top))).toString("base64")}`;
  let wide = "saved";
  const stamp = Object.assign(() => wide, { memo: () => "m1" });
  const m = await importNotebookModule(path, { overrides: { getFileAttachmentsMap: () => new Map([["memo-soundscript-checker.json.gz", url]]), FileAttachment: null, DecompressionStream, Response, ss_memoStamp: stamp, ss_entryStamps: new WeakMap() } });
  const store = await m.value("ss_memoStore");
  expect(store.exportsOf(CK)?.types.get("lintAsk").t).toEqual({ k: "str" });
  // the checker's text rewritten (a save, an edit): refused, and not saved again
  wide = "rewritten";
  expect([store.exportsOf(CK), store.exportsText(CK)]).toEqual([null, null]);
  // a worker check's exports at the new stamp are kept and saved under it; the old stamp gets them no more
  store.keepExports(CK, ex);
  expect(store.exportsText(CK)?.stamp).toBe("rewritten");
  wide = "saved";
  expect(store.exportsOf(CK)).toBe(null);
  // record-in-worker: the face of what is held, and the held exports by face, whatever the stamp: a reply {same}
  // takes them and keeps them again under the stamp now; the face before is held too (a reply made against it)
  const m2 = await importNotebookModule(path, { overrides: { getFileAttachmentsMap: () => new Map([["memo-soundscript-checker.json.gz", url]]), FileAttachment: null, DecompressionStream, Response, ss_memoStamp: stamp, ss_entryStamps: new WeakMap() } });
  const s2 = await m2.value("ss_memoStore");
  wide = "edited";
  expect([s2.exportsOf(CK), s2.faceOf(CK), s2.held(CK, "F2")]).toEqual([null, "F1", null]);
  const same = s2.held(CK, "F1");
  expect(same.types.get("lintAsk").t).toEqual({ k: "str" });
  s2.keepExports(CK, same);
  expect([s2.exportsOf(CK), s2.exportsText(CK)?.face]).toEqual([same, "F1"]);
  const next = { ...ex, keys: new Map([["lintAsk", "k2"]]), face: "F2" };
  s2.keepExports(CK, next);
  expect([s2.faceOf(CK), s2.held(CK, "F2"), s2.held(CK, "F1")]).toEqual(["F2", next, same]);
  m.dispose();
  m2.dispose();
});

// the pool engine (stdlib/engines.ts poolFor): n copies of a module, each on its own Worker, each told its index
// (poolIndex, poolSize: cells of the runtime module the engine gives each copy). The band module computes the rows
// y with y % poolSize === poolIndex; each part says the number of copies, so the page knows when an image is whole
const POOL_TYPES = `type View = { readonly cx: number; readonly cy: number; readonly span: number };
type Job = { readonly width: number; readonly height: number; readonly maxIter: number; readonly view: View; readonly key: string };
type Part = { readonly key: string; readonly size: number; readonly index: number; readonly rows: readonly (readonly [number, Uint8ClampedArray])[] };`;
const BAND_SRC = `${POOL_TYPES}
const job = (): Job => ({ width: 0, height: 0, maxIter: 0, view: { cx: 0, cy: 0, span: 1 }, key: "" });
const rowOf = () => (job: Job, y: number): Uint8ClampedArray => new Uint8ClampedArray(job.width * 4).fill(y);
const band = (job: Job, rowOf: (job: Job, y: number) => Uint8ClampedArray, poolIndex: number, poolSize: number): Part => ({
  key: job.key, size: poolSize, index: poolIndex,
  rows: Array.from({ length: Math.max(0, Math.ceil((job.height - poolIndex) / poolSize)) }, (_, k): readonly [number, Uint8ClampedArray] => [poolIndex + k * poolSize, rowOf(job, poolIndex + k * poolSize)]),
});`;
const NUM_T = C.checkSources({ cells: "const f = (): number => 1;", tsx: true }).exports.types.get("f").t;
const BAND = checkModule("@me/band", BAND_SRC, [], ["poolIndex", "poolSize"].map((n) => ({ name: n, imp: C.importOf(RTM, n, "ok", NUM_T, new Map()) })));
// its text imports poolIndex and poolSize from the runtime module, as a module's plain import of a cell does
const BAND_TEXT = (() => {
  const t = moduleText(BAND), at = t.lastIndexOf("  return main;");
  const lines = [...(t.includes(`module ${RTM}`) ? [] : [loader(RTM)]), ...["poolIndex", "poolSize"].flatMap((n) => [imp(n, RTM, n), imp(C.importName(RTM, n), RTM, n)])];
  return t.slice(0, at) + lines.join("\n") + "\n" + t.slice(at);
})();
const POOL_PAGE_SRC = `const width = (): number => 4;
const height = (): number => 10;
const maxIter = (): number => 50;
const view = (): View => ({ cx: -0.75, cy: 0, span: 3.5 });
const job = (width: number, height: number, maxIter: number, view: View): Job => ({ width, height, maxIter, view, key: \`\${width} \${height} \${maxIter} \${view.cx} \${view.cy} \${view.span}\` });
const bands = (poolEngine, job: Variable<Job>) => poolEngine.instantiate("@me/band", { job });
const got = (): StateCell<Map<number, Part>> => state<Map<number, Part>>(new Map());
const takePart = (got: State<Map<number, Part>>) => action((p: Part) => got.update((m) => new Map([...m, [p.index, p]])));
const showBands = (bands, takePart: Action<[Part]>) => on(bands.band, takePart);
const image = (got: Map<number, Part>, job: Job): Uint8ClampedArray | null => {
  const parts = [...got.values()].filter((p) => p.key === job.key);
  if (parts.length === 0 || parts.length < (parts[0]?.size ?? 1)) return null;
  const out = new Uint8ClampedArray(job.width * job.height * 4);
  for (const p of parts) for (const [y, r] of p.rows) out.set(r, y * job.width * 4);
  return out;
};
const arrivals = (): StateCell<readonly (readonly [number, string])[]> => state<readonly (readonly [number, string])[]>([]);
const addArrival = (arrivals: State<readonly (readonly [number, string])[]>) => action((p: Part) => arrivals.update((l) => [...l, [p.index, p.key]]));
const showArrivals = (bands, addArrival: Action<[Part]>) => on(bands.band, addArrival);`;
const POOL_HAND = checkModule("@me/pool-hand", POOL_PAGE_SRC.replace("const height = (): number => 10;", "const height = (): number => 12;").split("\n").filter((l) => !l.startsWith("const show")).join("\n"), [], [...ENGINES, { name: "poolEngine", imp: C.importOf(RTM, "poolEngine", "ok", ENGINE_T, new Map()) }, { name: "@me/band", mod: null as any }].slice(0, -1).concat([{ name: "@me/band", mod: (mods.get("@me/band") as any).rec }]));
const POOL_PAGE = checkModule("@me/pool-page", POOL_PAGE_SRC, [], [...ENGINES, { name: "poolEngine", imp: C.importOf(RTM, "poolEngine", "ok", ENGINE_T, new Map()) }, { name: "@me/band", mod: BAND.rec }]);
// a whole image of height h, width 4: each row's bytes are its row number
// event-loop turns until f holds (no timer): a close runs in the delivery step after a listener goes
const turns = async (f: () => boolean) => { for (let i = 0; i < 10000 && !f(); i++) await new Promise((r) => setImmediate(r)); };
const wholeOf = (h: number) => { const o = new Uint8ClampedArray(4 * h * 4); for (let y = 0; y < h; y++) o.fill(y, y * 16, (y + 1) * 16); return o; };
const keyOf = (h: number) => `4 ${h} 50 -0.75 0 3.5`;

describe("pool engine", () => {
  const openPool = (n: number) => open("worker", POOL_PAGE, { pool: n, extra: [["@me/band", BAND_TEXT]] });
  test("each copy gives its rows, told its index and the number of copies; the image is whole when every copy's part is in", async () => {
    const p = await openPool(3);
    await p.until(() => p.last("image") != null);
    expect([...p.last<Uint8ClampedArray>("image")]).toEqual([...wholeOf(10)]);
    const parts = [...p.last<Map<number, any>>("got").values()].filter((x) => x.key === keyOf(10)).sort((a, b) => a.index - b.index);
    expect(parts.map((x) => [x.index, x.size, x.rows.map((r: any) => r[0])])).toEqual([[0, 3, [0, 3, 6, 9]], [1, 3, [1, 4, 7]], [2, 3, [2, 5, 8]]]);
    // three copies, each running the instance: statsOf and probe give one answer per copy
    const pe = pools.get(p.E)!;
    expect((await pe.statsOf(p.last("bands"))).length).toBe(3);
    expect((await pe.probe(p.last("bands"), ["poolIndex", "poolSize"], RTM)).map((o: any) => [o.poolIndex?.value, o.poolSize?.value])).toEqual([[0, 3], [1, 3], [2, 3]]);
  }, 60000);

  test("one copy's values arrive in the order it gives them; an edit of the job reaches every copy", async () => {
    const p = await openPool(2);
    await p.until(() => p.last("image") != null);
    for (const h of [11, 12, 13]) p.edit(`const height = (): number => ${h};`);
    await p.until(() => p.last<Uint8ClampedArray | null>("image")?.length === 4 * 13 * 4);
    expect([...p.last<Uint8ClampedArray>("image")]).toEqual([...wholeOf(13)]);
    // per copy: its keys in the order the page fed them (a copy may skip a job the page replaced before it ran)
    const order = [10, 11, 12, 13].map(keyOf);
    for (const k of [0, 1]) {
      const seen = p.last<readonly (readonly [number, string])[]>("arrivals").filter(([i]) => i === k).map(([, key]) => order.indexOf(key));
      expect(seen.at(-1)).toBe(3);
      expect(seen).toEqual([...seen].sort((a, b) => a - b));
    }
  }, 60000);

  // Workers do not accumulate: edits keep the copies; no observed member closes them (their Workers end); a listener
  // again makes new ones; a replaced pool engine closes its copies and instantiates no more
  test("the copies are closed when no member is observed and when the engine is replaced; edits keep them", async () => {
    const base = liveEngines.size;
    const p = await openPool(3);
    await p.until(() => p.last("image") != null);
    expect(liveEngines.size - base).toBe(3);
    for (const h of [11, 12, 13]) p.edit(`const height = (): number => ${h};`);
    await p.until(() => p.last<Uint8ClampedArray | null>("image")?.length === 4 * 13 * 4);
    expect(liveEngines.size - base).toBe(3);
    const pe = pools.get(p.E)!;
    p.del("showBands");
    p.del("showArrivals");
    await turns(() => pe.instances() === 0);
    expect([pe.instances(), liveEngines.size - base]).toEqual([0, 0]);
    p.edit(`const showBands = (bands, takePart: Action<[Part]>) => on(bands.band, takePart);`);
    p.edit(`const height = (): number => 14;`);
    await p.until(() => p.last<Uint8ClampedArray | null>("image")?.length === 4 * 14 * 4);
    expect([pe.instances(), liveEngines.size - base]).toEqual([1, 3]);
    expect([...p.last<Uint8ClampedArray>("image")]).toEqual([...wholeOf(14)]);
    pe.close();
    expect([pe.instances(), liveEngines.size - base]).toEqual([0, 0]);
    expect(() => p.E.instantiate("@me/band", {})).toThrow("replaced");
  }, 60000);

  // the page's cells alone (no listener, so no copy runs): parts given to takePart in an order the copies can give
  // them, each copy's in the order it computed them. Copy 1 is late: its part of height 10 comes after copy 0's of 12
  test("a copy still on an old job: its late part holds the old key, the image waits for its part of the current job", async () => {
    const p = await open("worker", POOL_HAND, {});
    const part = (h: number, index: number, fill?: number) => ({ key: keyOf(h), size: 2, index, rows: Array.from({ length: h }, (_, y) => y).filter((y) => y % 2 === index).map((y) => [y, new Uint8ClampedArray(16).fill(fill ?? y)]) });
    const take = (x: unknown) => p.last<(x: unknown) => void>("takePart")(x);
    await p.until(() => p.values.has("image"));
    take(part(12, 0));
    take(part(10, 1, 99));
    await p.until(() => p.last<Map<number, any>>("got").get(1)?.key === keyOf(10));
    expect(p.last("image")).toBe(null);
    take(part(12, 1));
    await p.until(() => p.last("image") != null);
    expect([...p.last<Uint8ClampedArray>("image")]).toEqual([...wholeOf(12)]);
    // a copy's part of the current job given again replaces its own entry: two parts of copy 0 are not a picture
    take(part(10, 0));
    take(part(10, 0));
    await p.until(() => p.last<Map<number, any>>("got").get(0)?.key === keyOf(10) && p.last("image") === null);
    expect([...p.last<Map<number, any>>("got").values()].map((x) => [x.index, x.key])).toEqual([[0, keyOf(10)], [1, keyOf(12)]]);
  }, 60000);
});

// L3, run only with SS_POOL_MEASURE=1: the tutorial's Mandelbrot (07-band.tsx, 640x420, 600 iterations) on the pool
// engine, the time from a page edit of the view to the whole image, median of 7 after one warm-up
const BAND_REAL = checkModule("@me/band-real", readFileSync(join(import.meta.dir, "notebook/examples/07-band.tsx"), "utf8"), [], ["poolIndex", "poolSize"].map((n) => ({ name: n, imp: C.importOf(RTM, n, "ok", NUM_T, new Map()) })));
const BAND_REAL_TEXT = (() => {
  const t = moduleText(BAND_REAL), at = t.lastIndexOf("  return main;");
  const lines = [...(t.includes(`module ${RTM}`) ? [] : [loader(RTM)]), ...["poolIndex", "poolSize"].flatMap((n) => [imp(n, RTM, n), imp(C.importName(RTM, n), RTM, n)])];
  return t.slice(0, at) + lines.join("\n") + "\n" + t.slice(at);
})();
const REAL_PAGE_SRC = (cx: string) => POOL_PAGE_SRC.replace("(): number => 4;", "(): number => 640;").replace("(): number => 10;", "(): number => 420;").replace("(): number => 50;", "(): number => 600;")
  .replace("cx: -0.75,", `cx: ${cx},`).replace('"@me/band"', '"@me/band-real"');
const REAL_PAGE = checkModule("@me/pool-real", REAL_PAGE_SRC("-0.75"), [], [...ENGINES, { name: "poolEngine", imp: C.importOf(RTM, "poolEngine", "ok", ENGINE_T, new Map()) }, { name: "@me/band-real", mod: BAND_REAL.rec }]);
describe.if(process.env.SS_POOL_MEASURE === "1")("pool engine: Mandelbrot timing", () => {
  for (const n of [1, Math.max(1, Math.min(8, (navigator.hardwareConcurrency ?? 2) - 1))]) test(`${n} copies`, async () => {
    const p = await open("worker", REAL_PAGE, { pool: n, extra: [["@me/band-real", BAND_REAL_TEXT]] });
    await p.until(() => p.last("image") != null);
    const ts: number[] = [];
    for (let k = 1; k <= 8; k++) {
      const cx = `${-0.75 + k * 1e-12}`;
      const before = p.last("image"), t0 = performance.now();
      p.edit(`const view = (): View => ({ cx: ${cx}, cy: 0, span: 3.5 });`);
      // the image of this job: a new value, made after every copy's part of the new key came in
      await p.until(() => p.last<any>("job")?.view.cx === Number(cx) && p.last("image") != null && p.last("image") !== before && [...p.last<Map<number, any>>("got").values()].filter((x) => x.key === p.last<any>("job").key).length >= n);
      if (k > 1) ts.push(performance.now() - t0);
    }
    const med = [...ts].sort((a, b) => a - b)[3];
    console.log(`pool engine, ${n} copies: median ${med.toFixed(1)} ms of 7 [${ts.map((t) => t.toFixed(0)).join(" ")}]`);
  }, 120000);
});

// section 6 (06-model.tsx, 06-area.tsx): the model module instantiates the area module on hereEngine and feeds it
// side and scale; a bump changes scale, the instance's area follows, and areaOf (it takes handles) does not run
// again. stamped is left out: it takes now, which this page does not give. A module that instantiates itself is not
// used: its record holds the type of its own instance, so each check gives another key (measured 2026-11-30)
const AREA_MOD = checkModule("@tomlarkworthy/soundscript-area", readFileSync(join(import.meta.dir, "notebook/examples/06-area.tsx"), "utf8"));
test("section 6: areaOf on hereEngine gives areaHere, which follows bump; areaOf runs once", async () => {
  const src = readFileSync(join(import.meta.dir, "notebook/examples/06-model.tsx"), "utf8");
  const noStamp = src.split("\n").filter((l) => !l.startsWith("const stamped")).join("\n").replace(", stamped: string", "").replace(", {stamped}", "");
  const M = checkModule("@me/model6", noStamp, [], [...ENGINES, { name: "@tomlarkworthy/soundscript-area", mod: AREA_MOD.rec }]);
  // moveOf is per cell: app is a DOM cell, and area of this module can still move
  expect([M.rec.dom.includes("app"), M.rec.moveOf.some(([c]: [string]) => c === "area")]).toEqual([true, false]);
  const p = await open("here", M, { texts: { "@tomlarkworthy/soundscript-area": moduleText(AREA_MOD) } });
  await p.until(() => p.last("areaHere") === 9);
  const inst = p.last("areaOf");
  p.last<() => void>("bump")();
  await p.until(() => p.last("areaHere") === 18);
  expect([p.last("area"), p.last("areaHere"), p.values.get("areaOf")!.length, p.last("areaOf") === inst]).toEqual([18, 18, 1, true]);
}, 60000);
