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
