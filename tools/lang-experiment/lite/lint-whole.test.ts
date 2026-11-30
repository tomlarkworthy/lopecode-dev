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
