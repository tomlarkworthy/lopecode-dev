// rt.ts: the cells bun takes from a Runtime of the generated modules. A mutant cellsWith makes sees what a cell of a
// section sees (the prelude functions, Map as the freezable SsMap); the record throws on a name that is not a cell;
// the prelude names cellsWith puts in scope (prelude.runtime.ts PRELUDE_NAMES) are the checker's list. Replaces
// link.test.ts (link.ts is gone). The page's cells cross shell values at the boundary. Run: bun lite/rt.test.ts
import { cells, cellsWith } from "./rt.ts";
const C = await cells();

const out: [string, boolean][] = [];
const ok = (name: string, cond: boolean) => out.push([name, cond]);
ok("PRELUDE_NAMES is PRELUDE_FNS, in order", JSON.stringify(C.PRELUDE_NAMES) === JSON.stringify([...C.PRELUDE_FNS]));
// the mutant's text runs again in cellsWith's scope, so a direct eval reads that scope
const M = await cellsWith({ describeSeen: () => ({ fns: ["state", "action", "snapshot", "equals", "on", "read", "messageOf", "memo", "cast"].filter((n) => { try { return typeof eval(n) === "function"; } catch { return false; } }), map: new Map() }) }, ["describeSeen", "SsMap"]);
// all nine are cells of the runtime module; link.ts gave seven (on and cast are not exports of prelude.runtime.ts)
ok("a mutant sees the nine prelude functions", JSON.stringify(M.describeSeen.fns) === JSON.stringify(C.PRELUDE_NAMES));
ok("a mutant's Map is SsMap", M.describeSeen.map instanceof M.SsMap);
ok("a mutant's value is deep-frozen", Object.isFrozen(M.describeSeen) && Object.isFrozen(M.describeSeen.fns));
ok("the shared record is not changed by a mutant", typeof C.describeSeen === "function");
// the page's stage (the only one) crosses a shell value at the boundary: acornParse giving a wrong shape
const crossed = async () => { const W = await cellsWith({}, ["parseTree"], { acornParse: () => ({ wrong: true }) }); try { W.parseTree("const x = 1;", false); return ""; } catch (e) { return (e as Error).message; } };
ok("stage 1: a wrong acornParse value is refused at parseAt's boundary (acornParseAt gives it for a whole text)", (await crossed()).startsWith("acornParseAt(...): expected"));
// (retired: "stage 0: the same value is not checked"; stage 0, the type-erased sources with no boundary, is gone)
// a cycle: the Runtime's "circular definition" names no cell; rt.ts adds the cycle from the cells' inputs
const cyc = await cellsWith({ describeSeen: (mismatchText: unknown) => mismatchText, mismatchText: (describeSeen: unknown) => describeSeen }, ["describeSeen"]);
let cycle = "";
try { void cyc.describeSeen; } catch (e) { cycle = (e as Error).message; }
ok(`a cycle names its cells: ${cycle}`, cycle.includes("circular definition") && /dependency cycle (describeSeen -> mismatchText -> describeSeen|mismatchText -> describeSeen -> mismatchText)/.test(cycle));
let msg = "";
try { void C.noSuchCell; } catch (e) { msg = (e as Error).message; }
ok("a name that is not a cell throws on its read", msg.startsWith("rt.ts: noSuchCell is not a cell"));
let fails = 0;
for (const [n, c] of out) { if (!c) fails++; console.log(`${c ? "ok  " : "FAIL"} ${n}`); }
console.log(`${out.length - fails} pass, ${fails} fail`);
process.exit(fails ? 1 : 0);
