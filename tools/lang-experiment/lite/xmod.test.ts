// bun test lite/xmod.test.ts: cross-module types (stage 1 of .design/engines.md, 2026-11-29). A parameter that names
// a variable imported from a checked SoundScript module (core.ts Outside.imp, made by importOf from that module's
// check) takes the cell's type there. 1: the text form of every cell type of the checker module, and of every type
// declaration of it, reads back to the same type. 2: the rules on small modules. 3: a consumer is checked again when
// the imported type changes, and keeps its result when it does not.
import { test, expect } from "bun:test";
import { cells } from "./rt.ts";
import { ssCellTexts, SS_SOURCES, SS_HOME, CHECKER } from "./soundscript/ts-cells.ts";
const C = await cells();

// a module's check and what a consumer is given for its cells
const checked = (cells: string) => C.checkSources({ cells, tsx: true });
const imp = (r: any, from: string, cell: string, local = cell, plain = false) => {
  const e = r.exports.types.get(cell) ?? null;
  return { name: local, imp: C.importOf(from, cell, e === null ? null : e.status, e === null ? null : e.t, r.exports.decls, plain) };
};
const consumer = (cells: string, outside: any[], opts: any = {}) => C.checkRun({ cells, tsx: true, outside }, opts);
const cellOf = (r: any, n: string) => r.result.cells.find((c: any) => c.name === n);
const rulesOf = (r: any, n: string) => [...cellOf(r, n).errors, ...cellOf(r, n).unsupported].map((e: any) => e.rule);

test("the text form of every cell type and type declaration of the checker module reads back to the same type", () => {
  const texts = SS_SOURCES.filter((f) => SS_HOME[f] === CHECKER).flatMap((f) => ssCellTexts(f, C)).join("\n\n");
  const t0 = performance.now(), r = C.checkSources({ cells: texts, tsx: true, home: CHECKER });
  const ms = performance.now() - t0;
  let n = 0;
  const differ: string[] = [];
  for (const [name, e] of r.exports.types) {
    if (e.t === null) continue;
    n++;
    const s = C.tyTextOf(e.t), back = C.tyOfJson(JSON.parse(s));
    if (!Bun.deepEquals(back, e.t) || C.tyTextOf(back) !== s) differ.push(name);
  }
  // the declarations: as the module loads them (user) and as a consumer loads their texts (foreign), expanded alike
  const A = C.rgRegistry(), B = C.rgRegistry();
  A.load(C.rgMustParse(C.parseTree(texts, true)), "user");
  B.load(C.rgMustParse(C.parseTree([...r.exports.decls.values()].map((d: any) => d.text).join("\n"), false)), "foreign");
  const declDiffer: string[] = [];
  for (const [name, d] of A.types) {
    if (d.origin !== "user") continue;
    const at = (R: any) => C.tyTextOf(d.kind === "iface" ? R.ifaceRec(name) : R.expand({ k: "named", n: name, args: d.tps.map((v: string) => ({ k: "tv", n: v })) }));
    if (at(A) !== at(B)) declDiffer.push(name);
  }
  console.log(`checker module: ${r.cells.length} cells, ${n} typed, ${A.types.size} declarations; check ${Math.round(ms)} ms`);
  expect(n).toBeGreaterThan(800);
  expect(differ).toEqual([]);
  expect(declDiffer).toEqual([]);
}, 300000);

const DATA = `type Row = { v: number };
const rows = (): Row[] => [{ v: 1 }];
const bad = (): string => 1;
const label = () => "a";`;
const data = checked(DATA);

test("an imported cell takes its type with no annotation, and an annotation that agrees", () => {
  const r = consumer("const total = (rows) => rows.map((r) => r.v * 2);\nconst same = (rows: { v: number }[]) => rows.length;", [imp(data, "@me/data", "rows")]);
  expect(cellOf(r, "total").status).toBe("ok");
  expect(cellOf(r, "total").value).toBe("number[]");
  expect(cellOf(r, "same").status).toBe("ok");
  // the value still crosses checked (S11.4): the parameter has a boundary shape
  expect(!!r.result.facts.get("total").params[0].boundary).toBe(true);
});
test("control: without imp the same parameter is a cell in another language with no annotation", () => {
  const r = consumer("const total = (rows) => rows.map((r) => r.v * 2);", [{ name: "rows" }]);
  expect(rulesOf(r, "total")).toContain("boundary-unannotated");
});
test("[import-type]: an annotation the imported type is not assignable to, named by module and cell", () => {
  const r = consumer("const total = (rows: string[]) => rows.length;", [imp(data, "@me/data", "rows")]);
  expect(rulesOf(r, "total")).toEqual(["import-type"]);
  expect(cellOf(r, "total").errors[0].msg).toContain("rows of @me/data");
});
test("[import-unknown]: the module has no such cell; a cell that is not ok there blocks the consumer", () => {
  const r = consumer("const a = (gone) => gone;\nconst b = (bad) => bad;", [imp(data, "@me/data", "gone"), imp(data, "@me/data", "bad")]);
  expect(rulesOf(r, "a")).toEqual(["import-unknown"]);
  expect(cellOf(r, "b").status).toBe("blocked");
  expect(cellOf(r, "b").blockedBy.join()).toContain("bad of @me/data (rejected there)");
});
test("[import-type-clash]: the module declares a type of the same name as one the imported type reaches", () => {
  const r = consumer("type Row = string;\nconst total = (rows) => rows.length;\nconst l = (label) => label;", [imp(data, "@me/data", "rows"), imp(data, "@me/data", "label")]);
  expect(rulesOf(r, "total")).toEqual(["import-type-clash"]);
  expect(cellOf(r, "l").status).toBe("ok");
});
test("[import-type-clash]: two imports that give one type name different texts", () => {
  const other = checked("type Row = { w: string };\nconst more = (): Row[] => [];");
  const r = consumer("const a = (rows) => rows.length;\nconst b = (more) => more.length;", [imp(data, "@me/data", "rows"), imp(other, "@me/other", "more")]);
  expect(rulesOf(r, "a")).toEqual(["import-type-clash"]);
  expect(rulesOf(r, "b")).toEqual(["import-type-clash"]);
  // control: the same declaration text from two modules is one type
  const same = checked("type Row = { v: number };\nconst more = (): Row[] => [];");
  const r2 = consumer("const a = (rows) => rows.length;\nconst b = (more) => more.length;", [imp(data, "@me/data", "rows"), imp(same, "@me/same", "more")]);
  expect([cellOf(r2, "a").status, cellOf(r2, "b").status]).toEqual(["ok", "ok"]);
});
test("a cell removed from the source rejects the consumer, and the message names the module and the cell", () => {
  const r = consumer("const total = (rows) => rows.length;", [imp(checked(DATA.replace("const rows = (): Row[] => [{ v: 1 }];", "")), "@me/data", "rows")]);
  expect(rulesOf(r, "total")).toEqual(["import-unknown"]);
  expect(cellOf(r, "total").errors[0].msg).toBe("rows: @me/data has no cell rows");
});
test("a function type crosses only in the form S11.3 accepts, as from another language", () => {
  const fns = checked("const scale = () => (k: number): number => k * 2;\nconst curried = () => (k: number) => (x: number): number => k * x;");
  const r = consumer("const a = (scale) => scale(2);\nconst b = (curried) => curried(2)(3);", [imp(fns, "@me/fns", "scale"), imp(fns, "@me/fns", "curried")]);
  expect(cellOf(r, "a").status).toBe("ok");
  expect(rulesOf(r, "b")).toEqual(["boundary-type"]);
});
test("a plain import (plain: the page found the variable is the cell's value) reads its own import, with no boundary", () => {
  const fns = checked("const curried = () => (k: number) => (x: number): number => k * x;");
  const src = "const six = (curried) => curried(2)(3);";
  const plain = consumer(src, [imp(fns, "@me/fns", "curried", "curried", true)]);
  expect(cellOf(plain, "six").status).toBe("ok");
  expect(plain.result.facts.get("six").params[0].boundary.imp).toBe("ss_imp_$40$me$2f$fns$20$curried");
  const defs = C.compileCell(src, true, { ...C.contextFromCheck(plain.result), module: "@me/reader" });
  expect(defs[0].inputs).toContain("ss_imp_$40$me$2f$fns$20$curried");
  (0, eval)(`(${defs[0].definition})`);
  expect(defs[0].inputs).not.toContain("curried");
  // control: the same record not plain keeps the boundary, which S11.3 refuses for this type
  expect(rulesOf(consumer(src, [imp(fns, "@me/fns", "curried")]), "six")).toEqual(["boundary-type"]);
  // a cell that is not ok there still blocks, plain or not
  const bad = checked("const curried = (): number => \"a\";");
  expect(cellOf(consumer(src, [imp(bad, "@me/fns", "curried", "curried", true)]), "six").status).toBe("blocked");
});
test("[import-cycle]: a record the page made for an import that closes a cycle; the message names the modules", () => {
  const o = C.importOf("@me/a", "a", "cycle @me/a -> @me/b -> @me/a", null, new Map(), true);
  const r = consumer("const b = (a) => a;", [{ name: "a", imp: o }]);
  expect(rulesOf(r, "b")).toEqual(["import-cycle"]);
  expect(cellOf(r, "b").errors[0].msg).toContain("@me/a -> @me/b -> @me/a");
});
test("an edit of the source that changes the type checks the consumer again; one that does not keeps its result", () => {
  const memo = new Map<string, any>();
  const opts = (seen: string[]) => ({ memo: (n: string) => memo.get(n) ?? null, onCell: () => seen.push("x") });
  const SRC = "const total = (rows) => rows.map((r) => r.v * 2);\nconst other = () => 1;";
  const run = (d: any, seen: string[]) => { const r = consumer(SRC, [imp(d, "@me/data", "rows")], opts(seen)); for (const [k, e] of r.entries) memo.set(k, e); return r; };
  const s0: string[] = [], s1: string[] = [], s2: string[] = [];
  run(data, s0);
  const same = run(checked(DATA.replace(`const label = () => "a";`, `const label = () => "b";`)), s1);
  const changed = run(checked(DATA.replace("type Row = { v: number }", "type Row = { v: string }")), s2);
  expect([s0.length, s1.length, s2.length]).toEqual([2, 0, 1]);
  expect(cellOf(same, "total").status).toBe("ok");
  expect(cellOf(changed, "total").status).toBe("rejected");
});
test("a cell that names an imported type in an annotation is checked again when that declaration changes", () => {
  const memo = new Map<string, any>();
  const A = "type Row = { readonly v: number };\nconst rows = (): Row[] => [{ v: 1 }];";
  const B = A.replace("readonly v: number", "readonly v: string").replace("{ v: 1 }", "{ v: \"a\" }");
  const SRC = "const n = (rows) => rows.length;\nconst f = () => (r: Row): number => r.v * 2;";
  const run = (src: string) => { const r = consumer(SRC, [imp(checked(src), "@me/data", "rows")], { memo: (k: string) => memo.get(k) ?? null }); for (const [k, e] of r.entries) memo.set(k, e); return r; };
  expect(cellOf(run(A), "f").status).toBe("ok");
  const b = run(B);
  // the same as a check with no memo
  expect(cellOf(b, "f").status).toBe(cellOf(consumer(SRC, [imp(checked(B), "@me/data", "rows")]), "f").status);
  expect(cellOf(b, "f").status).toBe("rejected");
});
