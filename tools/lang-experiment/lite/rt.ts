// The cells of the SoundScript sources for bun, run by the Observable Runtime as in the notebook: the four modules the
// build makes (ts-cells.ts generate): runtime, checker, workers, and the bun-only module of the declarations the page
// drops. Stage 0 (rt-stage0.ts) erases the types with Bun.Transpiler and runs no checker; it is the default, and does
// not cross shell values at the boundary. SS_RT_STAGE=1 (or cells(1)): stage 1, the modules compiled by the stage-0
// checker, the page's. They are kept in soundscript/.scratch/rt/<key>/, the key the hash of every file generate reads
// and the Observable toolchain's version, so a change to a source makes them again and nothing else does (stage 0
// about 0.6 s, stage 1 about 20 s).
// await cells(): every cell by name, computed once per process. cellsWith(over): a fresh Runtime with cells redefined.
import { Runtime } from "@observablehq/runtime";
import * as acorn from "acorn";
import { tsPlugin } from "@sveltejs/acorn-typescript";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync, readdirSync, statSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { importNotebookModule } from "../../notebook-import.ts";
import { generate, entryKeys, kitOf, reachable, RUNTIME, CHECKER, WORKERS, BUN, KIT_NAMES, SS_FILES, type Generated } from "./soundscript/ts-cells.ts";
import { KIT0 } from "./rt-stage0.ts";
import { ojsCompiler, toolchainVersion } from "./rt-compile.ts";
import { codemirror } from "./infer/cp-lezer-bun.ts";
import { fnRegEdits, applyRegEdits } from "./fnreg.ts";

const LITE = import.meta.dir;
const CACHE = join(LITE, "soundscript/.scratch/rt");
type Compile = Parameters<typeof generate>[0];
// the four generated modules, in load order (each imports only the ones before it)
const MODULES = ["runtime", "checker", "workers", "bun"] as const;
type Mod = (typeof MODULES)[number];
const MODULE_NAME: Record<Mod, string> = { runtime: RUNTIME, checker: CHECKER, workers: WORKERS, bun: BUN };
// names.json: each module's variables, and under imports the modules it imports
type Names = Record<Mod, string[]> & { imports: Record<Mod, string[]>; inputs?: Record<string, string[]> };
// cells of the checker module that bun gives in place of the page's: the parser and the editor's Lezer grammars
const GIVEN: Record<string, unknown> = { acorn, tsPlugin, codemirror };

// every file generate reads, and this loader's own
const inputs = () => [...reachable(), "soundscript/ts-cells.ts", "rt.ts", "rt-stage0.ts", "fnreg.ts", "soundscript/runtime-tests.ojs", "soundscript/checker-tests.ojs", "rt-compile.ts", "cell-files.ts", "../../spec-notebook.ts"].sort();
export function cacheKey(): string {
  const h = createHash("sha256").update(toolchainVersion());
  for (const f of inputs()) h.update(f).update("\0").update(readFileSync(join(LITE, f))).update("\0");
  return h.digest("hex").slice(0, 16);
}

// the module text of generated cells, and the names of the variables it defines (not imports, md or tests)
async function sourcesOf(g: Generated, compile: Compile) {
  const { moduleSource } = await import("../../spec-notebook.ts");
  const namesOf = (cells: string[]) => cells.flatMap((c) => compile(c)).map((v) => v._name).filter((n): n is string => typeof n === "string" && !n.startsWith("module ") && !n.startsWith("test_") && !n.startsWith("viewof "));
  return { text: Object.fromEntries(MODULES.map((m) => [m, moduleSource(g[m], compile)])) as Record<Mod, string>, names: { ...Object.fromEntries(MODULES.map((m) => [m, namesOf(g[m])])), imports: Object.fromEntries(MODULES.map((m) => [m, g[m].flatMap((c) => compile(c)).map((v) => v._name).filter((n): n is string => !!n?.startsWith("module ")).map((n) => n.slice(7))])),
    inputs: Object.fromEntries(MODULES.flatMap((m) => g[m].flatMap((c) => compile(c)).filter((v) => typeof v._name === "string").map((v) => [v._name, v._inputs ?? []]))) } as Names };
}

export type Loaded = { runtime: Runtime; rt: any; checker: any; workers: any; bun: any; names: Names; dispose: () => void };
export async function loadFrom(dir: string, names: Names): Promise<Loaded> {
  const r = await importNotebookModule(join(dir, "runtime.js"));
  const ms: Record<string, any> = { runtime: r.module };
  for (const m of MODULES.slice(1)) {
    const x = (ms[m] = r.runtime.module((await import(pathToFileURL(join(dir, `${m}.js`)).href)).default));
    for (const before of MODULES.slice(0, MODULES.indexOf(m))) if (names.imports[m].includes(MODULE_NAME[before])) x.redefine(`module ${MODULE_NAME[before]}`, [], () => ms[before]);
    if (m === "checker") for (const [n, v] of Object.entries(GIVEN)) x.redefine(n, [], () => v);
  }
  return { runtime: r.runtime, rt: r.module, checker: ms.checker, workers: ms.workers, bun: ms.bun, names, dispose: r.dispose };
}
// the values of names in a loaded checker module (or runtime module)
export const valuesOf = async (m: any, names: string[]) => Object.fromEntries(await Promise.all(names.map(async (n) => [n, await m.value(n)])));

// The Observable compile of a cell's text (rt-compile.ts, the toolchain notebook's compile cell on a Runtime),
// remembered across runs in CACHE/compile-<stage>.json: text -> name, inputs and definition text, for the texts the
// stage's last run used, under the toolchain's version (a memo of another version is not read).
type Spec = { _name: string | null; _inputs: string[]; _definition: string };
async function withCompile<T>(stage: string, run: (compile: Compile) => Promise<T>): Promise<T> {
  const MEMO = join(CACHE, `compile-${stage}.json`);
  const version = toolchainVersion();
  const stored = existsSync(MEMO) ? JSON.parse(readFileSync(MEMO, "utf8")) : null;
  const old: Record<string, Spec[]> = stored?.version === version ? stored.specs : {};
  const used: Record<string, Spec[]> = {};
  const real = await ojsCompiler(CACHE);
  if (real.version !== version) throw new Error("rt.ts: the toolchain changed during the run");
  const compile = (src: string): Spec[] =>
    (used[src] ??= old[src] ?? real.compile(src).map((v: any) => ({ _name: v._name ?? null, _inputs: v._inputs ?? [], _definition: String(v._definition) })));
  try {
    return await run(compile);
  } finally {
    real.dispose();
    mkdirSync(CACHE, { recursive: true });
    writeFileSync(MEMO + ".tmp", JSON.stringify({ version, specs: used }));
    renameSync(MEMO + ".tmp", MEMO);
  }
}
const write = async (dir: string, g: Generated, compile: Compile) => {
  const s = await sourcesOf(g, compile);
  mkdirSync(dir + ".tmp", { recursive: true });
  for (const m of MODULES) writeFileSync(join(dir + ".tmp", `${m}.js`), s.text[m]);
  writeFileSync(join(dir + ".tmp", "names.json"), JSON.stringify(s.names));
  renameSync(dir + ".tmp", dir);
  // the three newest builds of the stage are kept
  const stage = dir.endsWith(".stage0") ? /^[0-9a-f]{16}\.stage0$/ : /^[0-9a-f]{16}$/;
  readdirSync(CACHE).filter((f) => stage.test(f)).map((f) => join(CACHE, f)).sort((x, y) => statSync(y).mtimeMs - statSync(x).mtimeMs).slice(3).forEach((d) => rmSync(d, { recursive: true }));
};
const has = (dir: string) => existsSync(join(dir, "names.json"));
const loadDir = (dir: string) => loadFrom(dir, JSON.parse(readFileSync(join(dir, "names.json"), "utf8")));
// stage 0: the sources with no checker (rt-stage0.ts)
async function stage0(key: string): Promise<string> {
  const dir = join(CACHE, `${key}.stage0`);
  if (!has(dir)) await withCompile("stage0", async (compile) => write(dir, generate(compile, entryKeys(), KIT0), compile));
  return dir;
}
// stage 1: the sources compiled by stage 0's checker, the page's modules
async function stage1(key: string): Promise<string> {
  const dir = join(CACHE, key);
  if (has(dir)) return dir;
  const L0 = await loadDir(await stage0(key));
  const k1 = kitOf(await valuesOf(L0.checker, KIT_NAMES));
  await withCompile("stage1", async (compile) => write(dir, generate(compile, entryKeys(), k1), compile));
  L0.dispose();
  return dir;
}

// SS_RT_STAGE=1: the stage-1 modules (the page's, about 20 s after an edit); otherwise stage 0, the same check results
// (bun tests and tools run on it)
export const STAGE = process.env.SS_RT_STAGE === "1" ? 1 : 0;
// a fresh Runtime of the modules, made first if the sources changed
export async function load(stage = STAGE): Promise<Loaded> {
  const key = cacheKey();
  return loadDir(stage === 0 ? await stage0(key) : await stage1(key));
}

// every cell of a loaded Runtime's two modules, by name, as a record that throws on a name that is not a cell (a
// destructure of a missing cell would give undefined). parser_lib reads the page's attachment and ss_pool starts workers: both are left out (bun
// gives acorn and tsPlugin); any other cell that throws stops the load.
const UNLOADED = new Set(["parser_lib", "ss_pool"]);
// every name of the four modules once, the unloaded left out
const cellNames = (L: Loaded) => [...new Set(MODULES.flatMap((m) => L.names[m]))].filter((n) => !UNLOADED.has(n));
async function allCells(L: Loaded): Promise<Record<string, any>> {
  const out: Record<string, any> = {}, errors: string[] = [];
  await Promise.all(cellNames(L).map(async (n) => {
    const home = MODULES.find((m) => L.names[m].includes(n))!;
    try { out[n] = await L[home === "runtime" ? "rt" : home].value(n); } catch (e) { errors.push(`${n}: ${String((e as Error)?.message ?? e)}${cycleOf(L.names, n)}`); }
  }));
  if (errors.length) throw new Error(`rt.ts: ${errors.length} cells throw: ${errors.join("; ")}`);
  return guarded(Object.freeze(out));
}
// the Runtime says "circular definition" and names no cell: the first cycle on n's inputs (names.json), as text
function cycleOf(names: Names, n: string, inputs: Record<string, string[]> = names.inputs ?? {}): string {
  const path: string[] = [], done = new Set<string>();
  const go = (x: string): string[] | null => {
    if (path.includes(x)) return [...path.slice(path.indexOf(x)), x];
    if (done.has(x) || !inputs[x]) return null;
    path.push(x);
    for (const i of inputs[x]) { const c = go(i); if (c) return c; }
    path.pop(); done.add(x);
    return null;
  };
  const c = go(n);
  return c ? ` (dependency cycle ${c.join(" -> ")})` : "";
}
const guarded = (r: object): Record<string, any> =>
  new Proxy(r, {
    get(t, k) {
      if (typeof k === "symbol" || k === "then" || k in t) return (t as any)[k];
      throw new Error(`rt.ts: ${String(k)} is not a cell of ${MODULES.map((m) => MODULE_NAME[m]).join(", ")}`);
    },
  });
const once = new Map<number, Promise<Record<string, any>>>();
// the cells of one Runtime of the modules, computed once per process and stage (a test against the built page asks for
// stage 1). SS_RT_CONTROL=<name>: with that control of toolchain/tc-controls.ts in place (cellsWith)
export function cells(stage = STAGE): Promise<Record<string, any>> {
  if (!once.has(stage)) once.set(stage, process.env.SS_RT_CONTROL ? controlled(process.env.SS_RT_CONTROL) : load(stage).then(allCells));
  return once.get(stage)!;
}
async function controlled(name: string) {
  const { CONTROLS } = await import("./toolchain/tc-controls.ts");
  if (!CONTROLS[name]) throw new Error(`SS_RT_CONTROL ${name}: no such control`);
  return cellsWith(CONTROLS[name]);
}

// names' values in a fresh Runtime whose cells in over are redefined: over[n] is (inputs) => value, as a cell file
// declares it (a control's mutant). Its text is made a cell as link.ts made one: the prelude functions, Map, Set and
// URL (the freezable classes) and the closure registrations in scope, its inputs read from its parameters (on the
// tree), its value published (out). values[n] is a value in place of cell n's (link.ts's given). A name whose cell throws
// throws on its read, as a lazy link did. stage: as cells().
export async function cellsWith(over: Record<string, (...inputs: never[]) => unknown>, names?: string[], values: Record<string, unknown> = {}, stage = STAGE): Promise<Record<string, any>> {
  const L = await load(stage);
  names ??= cellNames(L);
  const moduleOf = (n: string) => { const home = MODULES.find((m) => L.names[m].includes(n)); if (!home) throw new Error(`rt.ts: ${n} is not a cell`); return home === "runtime" ? L.rt : L[home]; };
  const get = (ns: string[]) => Promise.all(ns.map((n) => moduleOf(n).value(n)));
  const [pre, out, ...helpers] = await get(["PRELUDE_NAMES", "out", "SsMap", "SsSet", "SsURL", "closure", "methods"]);
  const REG = { closure: "ss_closure", methods: "ss_methods" };
  const scope = [...pre, "Map", "Set", "URL", REG.closure, REG.methods];
  const scopeValues = [...(await get(pre)), ...helpers];
  const ins: Record<string, string[]> = { ...L.names.inputs };
  for (const [n, f] of Object.entries(over)) {
    const text = String(f);
    const node: any = acorn.parseExpressionAt(`(${text})`, 0, { ecmaVersion: "latest" });
    const inputs = node.params.map((p: any) => { if (p.type !== "Identifier") throw new Error(`${n} has a parameter that is not a name`); return p.name as string; });
    const cell = new Function(...scope, `"use strict";\nreturn (${applyRegEdits(text, fnRegEdits(node, REG), 1)});`)(...scopeValues);
    moduleOf(n).redefine(n, inputs, (...xs: never[]) => out(cell(...xs)));
    ins[n] = inputs;
  }
  for (const [n, v] of Object.entries(values)) { moduleOf(n).redefine(n, [], () => v); ins[n] = []; }
  const got = await Promise.all(names.map((n) => moduleOf(n).value(n).then((v: unknown) => ({ v }), (e: unknown) => ({ e }))));
  const res = {};
  names.forEach((n, i) => Object.defineProperty(res, n, { enumerable: true, get: () => { const g: any = got[i]; if ("e" in g) throw cycleOf(L.names, n, ins) ? new Error(`${g.e?.message}${cycleOf(L.names, n, ins)}`) : g.e; return g.v; } }));
  return guarded(res);
}
// a cell file's cells as their values (link.ts Linked did this for bun's types)
export type Linked<C> = { [K in keyof C]: C[K] extends (...inputs: never[]) => infer V ? V : never };

// a SoundScript section's cells, each its name and the text of its (inputs) => value with the types removed (found on
// the tree): a control edits a text to make a mutant for cellsWith. file is relative to lite/.
export function sectionCells(file: string): [string, string][] {
  const js = new Bun.Transpiler({ loader: "ts", deadCodeElimination: false, trimUnusedImports: false }).transformSync(readFileSync(join(LITE, file), "utf8"));
  return (acorn.parse(js, { ecmaVersion: "latest", sourceType: "module" }) as any).body.flatMap((s: any) => {
    const x = s.type === "ExportNamedDeclaration" && s.declaration?.type === "VariableDeclaration" ? s.declaration.declarations[0] : null;
    return x?.id.type === "Identifier" && x.init ? [[x.id.name, js.slice(x.init.start, x.init.end)]] : [];
  });
}
export function cellSource(name: string): string {
  for (const f of SS_FILES) for (const [n, text] of sectionCells(f)) if (n === name) return text;
  throw new Error(`rt.ts: no SoundScript cell ${name}`);
}
