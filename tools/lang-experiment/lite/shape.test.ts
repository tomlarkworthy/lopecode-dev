// Unit tests for the cells of shape.ss.ts, called with plain types and a fake registry; each control links a mutant of
// one cell and must fail at least one of the same checks. Then shape.ss.ts's TypeShape against runtime.ss.ts's Shape on
// the parse. Run: bun lite/shape.test.ts
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cellsWith } from "./rt.ts";
import type { Node } from "./parse.ts";
import type { Ty } from "./page-types.ts";
import { cells as rtCells } from "./rt.ts";
import { pageCellText } from "./nb-corpus.ts";
const { parse } = await rtCells();

const eq = (a: unknown, b: unknown) => Bun.deepEquals(a, b, true);
const named = (n: string, args: Ty[] = []): Ty => ({ k: "named", n, args });
const rec = (ps: [string, Ty, boolean?][]): Ty => ({ k: "rec", props: new Map(ps.map(([n, t, o]) => [n, { t, opt: !!o }])) });
const NUM: Ty = { k: "num" }, STR: Ty = { k: "str" };
// each alias's expansion, given its arguments
const ALIASES: Record<string, (args: Ty[]) => Ty> = {
  A: () => ({ k: "arr", el: NUM }),
  R: () => rec([["v", NUM], ["next", { k: "union", ts: [named("R"), { k: "null" }] }]]),
  U: () => ({ k: "union", ts: [named("U"), NUM] }),
  X: () => rec([["y", named("Y")]]),
  Y: () => ({ k: "union", ts: [named("X"), STR] }),
  G: (args) => rec([["next", { k: "union", ts: [named("G", [{ k: "arr", el: args[0] ?? NUM }]), { k: "null" }] }]]),
};
const X = { expand: (t: Ty): Ty => (t.k === "named" && ALIASES[t.n] ? ALIASES[t.n]!(t.args) : t), isAlias: (n: string) => n in ALIASES };

// the cells of shape.ss.ts the checks call, in a Runtime with over in place of some (rt.ts)
const linkShape = (over: Record<string, (...inputs: never[]) => unknown> = {}) => cellsWith(over, ["shapeAt", "boundaryShapeAt"]);
function checks(S: Awaited<ReturnType<typeof linkShape>>): [string, boolean][] {
  const out: [string, boolean][] = [];
  const ok = (name: string, cond: boolean) => out.push([name, cond]);
  const at = (t: Ty) => S.shapeAt(t, X);
  ok("a number is num", eq(at(NUM), { k: "num" }));
  ok("true | false is boolean, after the other members", eq(at({ k: "union", ts: [{ k: "lit", v: true }, NUM, { k: "lit", v: false }] }), { k: "union", ts: [{ k: "num" }, { k: "bool" }] }));
  ok("a record keeps its optional flags", eq(at(rec([["a", NUM, true], ["b", STR]])), { k: "rec", props: [["a", { k: "num" }, true], ["b", { k: "str" }, false]] }));
  ok("an index signature is refused", eq(at({ k: "rec", props: new Map(), index: NUM }), { k: "error", error: "an index signature" }));
  ok("a property's refusal names the property", eq(at(rec([["f", { k: "fn", tps: [], ps: [], ret: NUM }]])), { k: "error", error: "f: a function" }));
  ok("a promise is refused", eq(at(named("Promise", [NUM])), { k: "error", error: "a promise" }));
  ok("Array<number> is an array", eq(at(named("Array", [NUM])), { k: "arr", el: { k: "num" } }));
  ok("an alias that is not recursive is expanded in place", eq(at(named("A")), { k: "arr", el: { k: "num" } }));
  const r = at(named("R"));
  ok("a recursive alias is a ref with its definition in defs", r.k === "defs" && eq(r.defs.map((d) => d[0]), ["R"]) && eq(r.body, { k: "ref", n: "R" }));
  const ring = at(named("X"));
  ok("a ring of two aliases entered at X: X is defined, Y expanded in place", ring.k === "defs" && eq(ring.defs.map((d) => d[0]), ["X"]) && eq(ring.defs[0]![1], { k: "rec", props: [["y", { k: "union", ts: [{ k: "ref", n: "X" }, { k: "str" }] }, false]] }));
  ok("an alias that reaches itself through unions alone is refused", eq(at(named("U")), { k: "error", error: "U, a recursive type with no object or array between it and itself" }));
  let deep: Ty = NUM;
  for (let i = 0; i < 17; i++) deep = rec([["x", deep]]);
  ok("a type nested 17 deep that is not recursive is refused", JSON.stringify(at(deep)).includes("a recursive type"));
  ok("a generic alias whose argument grows is refused", JSON.stringify(at(named("G", [NUM]))).includes("a recursive type"));
  // a9 (2026-11-23), B-2 and B-4
  ok("Infinity as a literal type is refused (JSON writes it as null)", at({ k: "lit", v: Infinity }).k === "error" && at({ k: "lit", v: -Infinity }).k === "error" && eq(at({ k: "lit", v: 1e300 }), { k: "lit", v: 1e300 }));
  let expansions = 0;
  const P: Ty = { k: "named", n: "P", args: [] };
  const counted = { expand: (t: Ty): Ty => { expansions++; return t.k === "named" && t.n === "P" ? rec([["a", (t.args[0] ?? NUM)], ["b", (t.args[0] ?? NUM)]]) : X.expand(t); }, isAlias: (n: string) => n === "P" || X.isAlias(n) };
  let p30: Ty = NUM;
  for (let i = 0; i < 30; i++) p30 = { ...P, args: [p30] };
  const r30 = S.shapeAt(p30, counted);
  ok(`a type that branches in two 30 deep is refused after at most two bounded passes (${expansions} expansions)`, r30.k === "error" && expansions <= 2 * 10001);
  let wide: Ty = NUM;
  for (let i = 0; i < 7; i++) wide = rec([["m0", wide], ["m1", wide], ["m2", wide], ["m3", wide]]);
  ok("a record four wide and 7 deep (4^7 leaves) is too large", JSON.stringify(at(wide)).includes("too large"));
  const f = S.boundaryShapeAt({ k: "fn", tps: [], ps: [{ n: "x", t: NUM, opt: true }], ret: named("Promise", [STR]) }, X, true);
  ok("a function annotation: an optional parameter may be undefined, a Promise result is async", eq(f, { k: "fn", ps: [{ k: "union", ts: [{ k: "num" }, { k: "undef" }] }], ret: { k: "str" }, async: true }));
  ok("a function annotation under State is refused", eq(S.boundaryShapeAt({ k: "fn", tps: [], ps: [], ret: NUM }, X, false), { k: "error", error: "a function" }));
  ok("a function with type parameters is refused", S.boundaryShapeAt({ k: "fn", tps: ["T"], ps: [], ret: NUM }, X, true).k === "error");
  return out;
}

let fail = 0;
const real = checks(await linkShape());
for (const [name, cond] of real) { console.log(`${cond ? "pass" : "FAIL"} ${name}`); if (!cond) fail++; }
const mutants: [string, Record<string, (...inputs: never[]) => unknown>][] = [
  ["boolUnion keeps true | false", { boolUnion: () => (ts: readonly unknown[]) => ({ k: "union", ts: [...ts] }) }],
  ["unproductive is never true", { unproductive: () => () => false }],
  ["tyKey gives every type one key", { tyKey: () => () => "k" }],
];
for (const [name, over] of mutants) {
  const failed = checks(await linkShape(over)).filter(([, c]) => !c).length;
  console.log(`${failed ? "pass" : "FAIL"} control (${name}): ${failed} of ${real.length} checks fail`);
  if (!failed) fail++;
}

// TypeShape is Shape under another name: the two declarations' types are the same tree
const declOf = (file: string, name: string): Node => {
  const P = parse(pageCellText(`type ${name}`));
  for (const s of P.program.body as Node[]) { const d = s.type === "ExportNamedDeclaration" ? s.declaration : s; if (d?.type === "TSTypeAliasDeclaration" && d.id.name === name) return d.typeAnnotation; }
  throw new Error(`the notebook declares no type ${name} (${file})`);
};
const tree = (n: unknown, rename: string): unknown => {
  if (Array.isArray(n)) return n.map((x) => tree(x, rename));
  if (!n || typeof n !== "object") return n;
  const o = n as Record<string, unknown>;
  if (o.type === "Identifier" && o.name === rename) return { type: "Identifier", name: "Shape" };
  return Object.fromEntries(Object.entries(o).filter(([k]) => !["start", "end", "loc", "range", "leadingComments", "trailingComments", "innerComments"].includes(k)).map(([k, v]) => [k, tree(v, rename)]));
};
const shape = tree(declOf("runtime", "Shape"), "Shape"), typeShape = tree(declOf("checker", "TypeShape"), "TypeShape");
const same = JSON.stringify(shape) === JSON.stringify(typeShape);
console.log(`${same ? "pass" : "FAIL"} the checker's TypeShape is the runtime's Shape, renamed`);
if (!same) fail++;
const fewer = tree({ ...(declOf("checker", "TypeShape") as any), types: (declOf("checker", "TypeShape") as any).types.slice(1) }, "TypeShape");
const caught = JSON.stringify(shape) !== JSON.stringify(fewer);
console.log(`${caught ? "pass" : "FAIL"} control: TypeShape without its first member differs from Shape`);
if (!caught) fail++;
const total = real.length + mutants.length + 2;
console.log(`${total - fail} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
