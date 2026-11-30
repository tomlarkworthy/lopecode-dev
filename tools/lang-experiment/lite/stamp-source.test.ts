// bun test lite/stamp-source.test.ts: the memo stamp (core.ojs ss_memoStamp.memo) hashes the checker's and the runtime's
// definitions with their comments removed. That is sound only while no check reads a function's text, where the
// compiled form keeps the source and the types in comments. Every Function.prototype.toString call (String(fn),
// `${fn}`, fn.toString(), fn + "") during a cold check of the checker's and the runtime's own cells is counted.
import { test, expect } from "bun:test";
import { cells } from "./rt.ts";
import { ssCellTexts, SS_SOURCES, SS_HOME, CHECKER, RUNTIME } from "./soundscript/ts-cells.ts";
const C = await cells();

test("a cold check and its compile read no function's text", () => {
  const of = (m: string) => SS_SOURCES.filter((f) => SS_HOME[f] === m).flatMap((f) => ssCellTexts(f, C));
  const orig = Function.prototype.toString;
  let n = 0, mine = 0;
  const probe = () => 1;
  Function.prototype.toString = function (this: any) { n++; return orig.call(this); };
  try {
    // control: the count sees a read of a function's text
    mine = String(probe).length > 0 ? n : -1;
    for (const ts of [of(CHECKER), of(RUNTIME)]) {
      const r = C.checkCells(ts, true, null, null).result;
      const ctx = { ...C.contextFromCheck(r), module: CHECKER };
      for (const t of ts) { try { C.compileCell(t, true, ctx, null); } catch {} }
    }
  } finally { Function.prototype.toString = orig; }
  expect(mine).toBe(1);
  expect(n - mine).toBe(0);
}, 120000);
