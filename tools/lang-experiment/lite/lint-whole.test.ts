// bun test lite/lint-whole.test.ts: lintWhole (stdlib/lint.ts) keeps its last check. A second request of the same texts
// checks nothing and gives the same types; a changed text is checked again (its memo is asked).
import { test, expect } from "bun:test";
import { cells } from "./rt.ts";
const C: any = await cells();

test("a whole request of the same texts takes the last check", () => {
  const texts = ["const a = () => 1;", "const b = (a: number) => a + 1;"];
  let finds = 0;
  const memo = new Map<string, any>();
  const memoFor = () => ({ find: (n: string) => { finds++; return memo.get(n) ?? null; }, keep: (es: Map<string, any>) => { for (const [n, e] of es) memo.set(n, e); } });
  const q = (before: string[]) => ({ before, outside: null, inputsRuntime: false, moduleName: "@test/lint-whole", keys: null });
  const one = C.lintWhole(memoFor, q(texts)), f1 = finds;
  const two = C.lintWhole(memoFor, q([...texts])), f2 = finds;
  const three = C.lintWhole(memoFor, q([texts[0], "const b = (a: number) => a + 2;"])), f3 = finds;
  expect(f1).toBeGreaterThan(0);
  expect(f2).toBe(f1);
  expect(JSON.stringify(two.types)).toBe(JSON.stringify(one.types));
  expect(f3).toBeGreaterThan(f2);
  expect(three.types.length).toBe(2);
});
test("engine-lint-2: q.exports gives the check's exports, whose Maps cross as the lint client's JSON does", () => {
  const texts = ["const a = () => 1;", "type P = { x: number };", "const b = (a: number): P => ({ x: a });"];
  const memoFor = () => ({ find: () => null, keep: () => {} });
  const q = { before: texts, outside: null, inputsRuntime: false, moduleName: "@test/lint-exports", keys: null };
  expect(C.lintWhole(memoFor, q).exports).toBe(undefined);
  const w = C.lintWhole(memoFor, { ...q, exports: true });
  const enc = (_k: string, v: unknown) => (v instanceof Map ? { $map: [...v] } : v instanceof Set ? { $set: [...v] } : v);
  const dec = (_k: string, v: any) => (v && typeof v === "object" && !Array.isArray(v) ? ("$map" in v ? new Map(v.$map) : "$set" in v ? new Set(v.$set) : v) : v);
  const back = JSON.parse(JSON.stringify(w.exports, enc), dec);
  expect([...back.types.keys()]).toEqual(["a", "b"]);
  expect(back.types.get("b").t).toEqual(w.exports.types.get("b").t);
  expect([...back.decls.keys()]).toEqual([...w.exports.decls.keys()]);
  expect(back.decls.size).toBeGreaterThan(0);
  // the record a reader makes from them is the one it makes from the check itself
  const rec = (x: any) => C.moduleRecordOf("@test/lint-exports", x.types, x.decls, new Map(), [], []);
  expect(rec(back).key).toBe(rec(C.checkCells(texts, true, null).result.exports).key);
});
test("record-in-worker: the reply's keys make the record the page makes with none; the page's face gives {same} and no exports", () => {
  const M = "@test/lint-keys";
  const texts = ["const a = () => 1;", "type P = { x: number };", "type Q = { p: P };", "const b = (a: number): Q => ({ p: { x: a } });", "const c = (b: Q) => b.p.x;"];
  const memoFor = () => ({ find: () => null, keep: () => {} });
  const q = { before: texts, outside: null, inputsRuntime: false, moduleName: M, keys: null, exports: true };
  const enc = (_k: string, v: unknown) => (v instanceof Map ? { $map: [...v] } : v instanceof Set ? { $set: [...v] } : v);
  const dec = (_k: string, v: any) => (v && typeof v === "object" && !Array.isArray(v) ? ("$map" in v ? new Map(v.$map) : "$set" in v ? new Set(v.$set) : v) : v);
  const w = JSON.parse(JSON.stringify(C.lintWhole(memoFor, q).exports, enc), dec);
  expect([...w.keys.keys()]).toEqual(["a", "b", "c"]);
  // each key is importOf's own; the record made with them is the record made without them
  for (const [n, e] of w.types) expect(w.keys.get(n)).toBe(C.importOf(M, n, e.status, e.t, w.decls).key);
  const rec = (keys: any) => C.moduleRecordOf(M, w.types, w.decls, new Map(), [], [], keys);
  expect(rec(w.keys)).toEqual(rec(null));
  // the page holds that face: the reply says so and carries no exports
  C.lintLastWhole.k = null;
  expect(C.lintWhole(memoFor, { ...q, exports: w.face }).exports).toEqual({ face: w.face, same: true });
  // an edit that changes a type the record reaches gives another face and the exports
  const t2 = [...texts.slice(0, 1), "type P = { x: string };", ...texts.slice(2, 3), "const b = (a: number): Q => ({ p: { x: String(a) } });", "const c = (b: Q) => b.p.x.length;"];
  const w2 = C.lintWhole(memoFor, { ...q, before: t2, exports: w.face }).exports;
  expect(w2.same).toBe(undefined);
  expect(w2.face).not.toBe(w.face);
  expect(w2.keys.get("b")).not.toBe(w.keys.get("b"));
  // a key is kept while the text it hashes is the same: the cell a is not hashed again
  expect(w2.keys.get("a")).toBe(w.keys.get("a"));
  expect(C.lintKeysLast.get(M).cells.get("a").key).toBe(w.keys.get("a"));
  // what is kept is hashes and declaration texts; a cell the check no longer has is dropped
  expect(Object.keys(C.lintKeysLast.get(M).cells.get("a")).sort()).toEqual(["fp", "key"]);
  C.lintWhole(memoFor, { ...q, before: t2.filter((t) => !t.startsWith("const c")), exports: true });
  expect([...C.lintKeysLast.get(M).cells.keys()]).toEqual(["a", "b"]);
});
