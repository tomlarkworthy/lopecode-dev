// bun test lite/instantiate-recheck.test.ts: the checker side only (core.ojs does not run in bun) of instantiate recheck (core.ojs ss_outside.readersOf,
// ss_lifecycle, applyNow's readers; the page side is core's test_ss_engine_recheck). An instantiating module's verdict
// follows the record of the module it instantiates, and the page finds the instantiating module on its compiled
// definitions, which keep the instantiate call
import { test, expect } from "bun:test";
import { cells } from "./rt.ts";
const C = await cells();
const RTM = "@tomlarkworthy/soundscript-runtime";
const ENGINE_T = C.checkSources({ cells: "const f = () => (e: Engine): Engine => e;", tsx: true }).exports.types.get("f").t.ret;
const ENGINES = ["hereEngine", "workerEngine"].map((n) => ({ name: n, imp: C.importOf(RTM, n, "ok", ENGINE_T, new Map()) }));
// @me/m: x reads the JavaScript cell j, vouched for or not
const recOf = (src: string, vouched: boolean) => {
  const m = C.checkSources({ cells: src, tsx: true, outside: [{ name: "j" }] });
  return C.moduleRecordOf("@me/m", m.exports.types, m.exports.decls, new Map([["x", ["j"]]]), [{ name: "j", inputs: [], vouched }], []);
};
const F = [`const inst = (workerEngine) => workerEngine.instantiate("@me/m");`,
  "const seen = (): StateCell<readonly number[]> => state<readonly number[]>([]);",
  "const add = (seen: State<readonly number[]>) => action((v: number) => seen.update((l) => [...l, v]));",
  "const ln = (inst, add: Action<[number]>) => on(inst.x, add);"];
const ln = (rec: any) => { const c = C.checkCells(F, true, [...ENGINES, { name: "@me/m", mod: rec }], null).result.cells.find((x: any) => x.name === "ln"); return [c.status, ...c.errors.map((e: any) => e.rule)].join(" "); };
const X = "const x = (j: number): number => j + 1;";

test("an instantiating cell's verdict follows the record: a vouch mark and a retype of the instantiated module", () => {
  expect(ln(recOf(X, false))).toBe("rejected engine-move");
  expect(ln(recOf(X, true))).toBe("ok");
  expect(ln(recOf("const x = (j: number): string => String(j);", true))).toBe("rejected type");
});
test("the instantiated module is found on the compiled definitions (no decompile)", () => {
  const defs = F.flatMap((t) => C.compileCell(t, true, undefined, null).map((v: any) => v.definition));
  expect(C.instantiatedModules(defs)).toEqual(["@me/m"]);
});
test("a limit: an instantiating cell compiled as rejected keeps no call, so the page does not find it", () => {
  const ck = C.checkCells(F, true, ENGINES, null).result;
  const ctx = { ...C.contextFromCheck(ck), inputs: C.inputsIn(false), module: "@me/f" };
  expect(ck.cells.find((c: any) => c.name === "inst").status).toBe("rejected");
  expect(C.instantiatedModules(C.compileCell(F[0], true, ctx, null).map((v: any) => v.definition))).toEqual([]);
});
