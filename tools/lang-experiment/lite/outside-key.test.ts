// bun test lite/outside-key.test.ts: what a check reads of an Outside entry, and which keys cover a change of it. An
// instantiated module's record (mod) changes when a JavaScript cell of that module gains or loses /** pure */, with no
// change to the instantiating module's texts or its import keys; the instantiating cell's type changes with it
import { test, expect } from "bun:test";
import { cells } from "./rt.ts";
const C = await cells();
const RTM = "@tomlarkworthy/soundscript-runtime";
const ENGINE_T = C.checkSources({ cells: "const f = () => (e: Engine): Engine => e;", tsx: true }).exports.types.get("f").t.ret;
const ENGINES = ["hereEngine", "workerEngine"].map((n) => ({ name: n, imp: C.importOf(RTM, n, "ok", ENGINE_T, new Map()) }));
// @me/m: x reads the JavaScript cell j, vouched for or not
const M = C.checkSources({ cells: "const x = (j: number): number => j + 1;", tsx: true });
const recOf = (vouched: boolean) => C.moduleRecordOf("@me/m", M.exports.types, M.exports.decls, new Map([["x", ["j"]]]), [{ name: "j", inputs: [], vouched }], []);
const SRC = `const inst = (workerEngine) => workerEngine.instantiate("@me/m");`;
const outsideOf = (vouched: boolean) => [...ENGINES, { name: "@me/m", mod: recOf(vouched) }];
const typeOf = (vouched: boolean) => C.tyTextOf(C.checkCells(C.splitCells(SRC, true), true, outsideOf(vouched), null).result.exports.types.get("inst").t);
// core.ojs checkOf's key before the fix, and after it
const before = (os: any[]) => JSON.stringify(os.map((o) => [o.name, !!o.view, o.imp?.key ?? null]));
const after = (os: any[]) => JSON.stringify(os.map((o) => [o.name, !!o.view, o.imp?.key ?? null, o.mod?.key ?? null]));

test("a vouch mark in an instantiated module changes the check, and only a key with mod.key sees it", () => {
  expect(recOf(true).key).not.toBe(recOf(false).key);
  expect(typeOf(true)).not.toBe(typeOf(false));
  expect(before(outsideOf(true))).toBe(before(outsideOf(false)));
  expect(after(outsideOf(true))).not.toBe(after(outsideOf(false)));
  // the gate (sameQ, JSON of each entry) and the checker's own key see it
  expect(JSON.stringify(outsideOf(true))).not.toBe(JSON.stringify(outsideOf(false)));
  expect(C.checkKey(SRC, true, outsideOf(true))).not.toBe(C.checkKey(SRC, true, outsideOf(false)));
});
