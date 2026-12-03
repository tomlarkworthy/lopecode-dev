// The decompile -> compile round trip of compiled variables through the standard Observable JavaScript toolchain, shared
// by ojs-roundtrip.test.ts and nb/push.ts (its gate on the plain JavaScript cells of the pushed module).
import { moduleJs } from "./module-js.ts";

export type V = { name: string | null; inputs: string[]; definition: string };
export const norm = (vs: any[]): V[] => vs.map((v) => ({ name: v._name ?? v.name ?? null, inputs: v._inputs ?? v.inputs ?? [], definition: String(v._definition ?? v.definition) }));
export const toOjs = (vs: V[]) => vs.map((v) => ({ _name: v.name, _inputs: v.inputs, _definition: v.definition }));
export const same = (a: V[], b: V[]) => JSON.stringify(a) === JSON.stringify(b);
export const firstDiff = (a: V[], b: V[]) => {
  for (let i = 0; i < Math.max(a.length, b.length); i++) if (JSON.stringify(a[i]) !== JSON.stringify(b[i])) return `want ${JSON.stringify(a[i])?.slice(0, 300)}\n     got  ${JSON.stringify(b[i])?.slice(0, 300)}`;
  return "";
};
// a module block's variables, read from the parse of its $def calls
export const variablesOf = (src: string): V[] => moduleJs(src).variables.map(({ name, inputs, definition }) => ({ name, inputs, definition }));
// a cell's variables: viewof x with x, mutable x with initial x and x
export const cellsOf = (vs: V[]): V[][] => {
  const byName = new Map(vs.filter((v) => v.name).map((v) => [v.name!, v]));
  const taken = new Set<V>(), out: V[][] = [];
  for (const v of vs) {
    if (taken.has(v)) continue;
    const n = v.name ?? "";
    const group = n.startsWith("viewof ") ? [v, byName.get(n.slice(7))] : n.startsWith("initial ") ? [v, byName.get(`mutable ${n.slice(8)}`), byName.get(n.slice(8))] : [v];
    const g = group.filter((x): x is V => !!x && !taken.has(x));
    g.forEach((x) => taken.add(x));
    out.push(g);
  }
  return out;
};
// the cells in plain JavaScript (no variable in a cell language: SoundScript, raw, ...), not the "module <name>" import cells
export const plainCells = (vs: V[], langOf: (d: string) => string | null): V[][] =>
  cellsOf(vs).filter((cell) => !cell.some((v) => langOf(v.definition) !== null) && !(cell[0].name ?? "").startsWith("module "));
// one round trip: the decompiled text and its compile, and how it differs from vars ("" when the same)
export const tripOnce = async (ojs: { decompile: (v: any[]) => Promise<string>; compile: (t: string) => any[] }, vars: V[]) => {
  const text = await ojs.decompile(toOjs(vars));
  const back = norm(ojs.compile(text));
  return { text, back, diff: same(vars, back) ? "" : firstDiff(vars, back) };
};
