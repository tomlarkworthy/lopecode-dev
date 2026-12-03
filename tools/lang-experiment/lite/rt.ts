// The cells of the SoundScript notebook for bun, run by the Observable Runtime as on the page: the notebook's modules
// soundscript-runtime and soundscript-checker (nb.ts: lopebooks/notebooks/soundscript.html, SS_NOTEBOOK another, a
// checked-out module .js in place of a block with SS_MODULES), and on top of them bun-cells.ts, the few cells only bun
// reads. Nothing is built: the page's modules are its stage, the only one.
// await cells(): every cell by name, computed once per process. cellsWith(over): a fresh Runtime with cells redefined.
import * as acorn from "acorn";
import { tsPlugin } from "@sveltejs/acorn-typescript";
import { pathToFileURL } from "node:url";
import { join } from "node:path";
import { RUNTIME, CHECKER, moduleFile, moduleText, defsOf, contentSync, hashOf, pageCells } from "./nb.ts";
import * as BUN_CELLS from "./bun-cells.ts";
import { codemirror } from "./infer/cp-lezer-bun.ts";
import { fnRegEdits, applyRegEdits } from "./fnreg.ts";
// the Runtime notebook-import.ts runs a module on (tools/node_modules), imported now: a test that installs its own
// requestAnimationFrame before it imports the Runtime (lite's copy) gets that frame, and the page's modules do not
const { Runtime } = await import(Bun.resolveSync("@observablehq/runtime", join(import.meta.dir, "../..")));
type Runtime = InstanceType<typeof Runtime>;

const MODULES = ["runtime", "checker", "bun"] as const;
type Mod = (typeof MODULES)[number];
const MODULE_NAME: Record<Mod, string> = { runtime: RUNTIME, checker: CHECKER, bun: "bun-cells.ts" };
type Names = Record<Mod, string[]> & { inputs: Record<string, string[]> };
// cells of the checker module that bun gives in place of the page's: the parser and the editor's Lezer grammars
const GIVEN: Record<string, unknown> = { acorn, tsPlugin, codemirror };
// the page's stage; kept for the tools that print it
export const STAGE = 1;
// the two modules' texts, which key anything kept from them
export const cacheKey = (): string => hashOf(moduleText(RUNTIME), moduleText(CHECKER));

// a module's cells and imports: not md, tests, views' DOM, type declarations or builtins
const own = (id: string) => defsOf(moduleText(id)).filter((d) => d.name !== null && !/^(module |test_|viewof |mutable |initial |\$ss\$type\$)/.test(d.name) && d.name !== "md");
const paramsOf = (f: Function): string[] => (acorn.parseExpressionAt(`(${String(f)})`, 0, { ecmaVersion: "latest" }) as any).params.map((p: any) => {
  if (p.type !== "Identifier") throw new Error(`a cell has a parameter that is not a name: ${String(f).slice(0, 80)}`);
  return p.name as string;
});

export type Loaded = { runtime: Runtime; rt: any; checker: any; bun: any; names: Names; dispose: () => void };
export async function load(): Promise<Loaded> {
  const runtime: any = new Runtime();
  runtime.fileAttachments = (resolve: (n: string) => any) => (name: string) => {
    const f = resolve(name);
    if (!f) throw new Error(`no attachment ${name}`);
    return { name, mimeType: f.mimeType, url: async () => f.url, stream: async () => (await fetch(f.url)).body, text: async () => (await fetch(f.url)).text(), arrayBuffer: async () => (await fetch(f.url)).arrayBuffer() };
  };
  // a module's define() reads its attachments through window.lopecode.contentSync, as on the page
  const g = globalThis as any, had = "window" in g, prev = g.window;
  g.window = { ...(prev ?? {}), lopecode: { contentSync } };
  let rt: any, checker: any;
  try {
    rt = runtime.module((await import(pathToFileURL(moduleFile(RUNTIME)).href)).default);
    checker = runtime.module((await import(pathToFileURL(moduleFile(CHECKER)).href)).default);
  } finally { if (had) g.window = prev; else delete g.window; }
  checker.redefine(`module ${RUNTIME}`, [], () => rt);
  for (const [n, v] of Object.entries(GIVEN)) checker.redefine(n, [], () => v);
  const names = { runtime: own(RUNTIME).map((d) => d.name!), checker: own(CHECKER).map((d) => d.name!), bun: Object.keys(BUN_CELLS), inputs: {} as Record<string, string[]> };
  for (const id of [RUNTIME, CHECKER]) for (const d of own(id)) if (!d.from) names.inputs[d.name!] = d.inputs;
  const bun = runtime.module();
  const homeOf = (n: string) => (names.checker.includes(n) ? checker : names.runtime.includes(n) ? rt : null);
  for (const id of [RUNTIME, CHECKER]) for (const d of own(id)) if (d.from) names.inputs[d.name!] ??= [];
  const imported = new Set<string>();
  for (const [n, f] of Object.entries(BUN_CELLS) as [string, Function][]) {
    const ins = paramsOf(f);
    for (const i of ins) if (!(i in BUN_CELLS) && !imported.has(i)) { const h = homeOf(i); if (!h) throw new Error(`bun-cells.ts: ${n} takes ${i}, not a cell of the page`); bun.import(i, h); imported.add(i); }
    bun.define(n, ins, f);
    names.inputs[n] = ins;
  }
  return { runtime, rt, checker, bun, names, dispose: () => runtime.dispose() };
}
// the values of names in a loaded module
export const valuesOf = async (m: any, names: string[]) => Object.fromEntries(await Promise.all(names.map(async (n) => [n, await m.value(n)])));

// every cell of a loaded Runtime's modules, by name, as a record that throws on a name that is not a cell (a destructure
// of a missing cell would give undefined). parser_lib reads the page's attachment: it is left out (bun gives acorn and
// tsPlugin); any other cell that throws stops the load.
const UNLOADED = new Set(["parser_lib"]);
const cellNames = (L: Loaded) => [...new Set(MODULES.flatMap((m) => L.names[m]))].filter((n) => !UNLOADED.has(n));
const homeIn = (L: Loaded, n: string) => { const home = (["bun", "checker", "runtime"] as const).find((m) => L.names[m].includes(n)); if (!home) throw new Error(`rt.ts: ${n} is not a cell`); return home === "runtime" ? L.rt : L[home]; };
async function allCells(L: Loaded): Promise<Record<string, any>> {
  const out: Record<string, any> = {}, errors: string[] = [];
  await Promise.all(cellNames(L).map(async (n) => {
    try { out[n] = await homeIn(L, n).value(n); } catch (e) { errors.push(`${n}: ${String((e as Error)?.message ?? e)}${cycleOf(L.names, n)}`); }
  }));
  if (errors.length) throw new Error(`rt.ts: ${errors.length} cells throw: ${errors.join("; ")}`);
  return guarded(Object.freeze(out));
}
// the Runtime says "circular definition" and names no cell: the first cycle on n's inputs, as text
function cycleOf(names: Names, n: string, inputs: Record<string, string[]> = names.inputs): string {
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
      // the toolchain's functions are members of TOOLCHAIN, not cells (W1, 2026-12-03): C.compileCell still reads them
      if (typeof k === "string" && "TOOLCHAIN" in t && k in (t as any).TOOLCHAIN) return (t as any).TOOLCHAIN[k];
      throw new Error(`rt.ts: ${String(k)} is not a cell of ${MODULES.map((m) => MODULE_NAME[m]).join(", ")}`);
    },
  });
let once: Promise<Record<string, any>> | null = null;
// the cells of one Runtime of the modules, computed once per process. SS_RT_CONTROL=<name>: with that control of
// toolchain/tc-controls.ts in place (cellsWith)
export function cells(): Promise<Record<string, any>> {
  return (once ??= process.env.SS_RT_CONTROL ? controlled(process.env.SS_RT_CONTROL) : load().then(allCells));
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
// throws on its read, as a lazy link did.
export async function cellsWith(over: Record<string, (...inputs: never[]) => unknown>, names?: string[], values: Record<string, unknown> = {}): Promise<Record<string, any>> {
  const L = await load();
  names ??= cellNames(L);
  const moduleOf = (n: string) => homeIn(L, n);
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
// a cell file's cells as their values
export type Linked<C> = { [K in keyof C]: C[K] extends (...inputs: never[]) => infer V ? V : never };

// The SoundScript cells of the page's runtime and checker modules, each its name and the text of its (inputs) => value
// with the types removed (found on the tree), from the page's own decompile (nb.ts pageCells): a control edits a text to
// make a mutant for cellsWith.
let texts: Map<string, string> | null = null;
export function pageCellTexts(): Map<string, string> {
  if (texts) return texts;
  const tr = new Bun.Transpiler({ loader: "ts", deadCodeElimination: false, trimUnusedImports: false });
  texts = new Map();
  for (const id of [RUNTIME, CHECKER]) for (const c of pageCells().modules[id].cells) {
    const js = tr.transformSync(c.text);
    for (const s of (acorn.parse(js, { ecmaVersion: "latest", sourceType: "module" }) as any).body) {
      const x = s.type === "VariableDeclaration" ? s.declarations[0] : null;
      if (x?.id.type === "Identifier" && x.init) texts.set(x.id.name, js.slice(x.init.start, x.init.end));
    }
  }
  return texts;
}
export function cellSource(name: string): string {
  const t = pageCellTexts().get(name);
  if (t === undefined) throw new Error(`rt.ts: no SoundScript cell ${name} in the page`);
  return t;
}
