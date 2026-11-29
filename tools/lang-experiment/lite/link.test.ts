// link.ts takes the prelude function names from the prelude it is handed (prelude.runtime.ts PRELUDE_NAMES), not
// from the checker's list: the two lists must be equal, and a linked cell sees the same names as before the change
// (the names of PRELUDE_NAMES that the prelude exports). Run: bun lite/link.test.ts
import * as prelude from "../prelude.runtime.ts";
import { PRELUDE_FNS } from "./types.ts";
import { link } from "./link.ts";

const out: [string, boolean][] = [];
const ok = (name: string, cond: boolean) => out.push([name, cond]);
ok("PRELUDE_NAMES is PRELUDE_FNS, in order", JSON.stringify(prelude.PRELUDE_NAMES) === JSON.stringify([...PRELUDE_FNS]));
const sees = (p: Record<string, unknown>) => {
  // the cell's text runs again in link's scope, so it names its input; a direct eval reads that scope
  const L = link({ names: (NAMES: string[]) => NAMES.filter((n) => { try { return typeof eval(n) === "function"; } catch { return false; } }) }, p, { NAMES: prelude.PRELUDE_NAMES });
  return L.names as string[];
};
ok("a cell linked with the prelude sees its seven exported functions", JSON.stringify(sees(prelude)) === JSON.stringify(["state", "action", "snapshot", "equals", "read", "messageOf", "memo"]));
ok("a cell linked with { mut, freeze } sees no prelude function", sees({ mut: prelude.mut, freeze: prelude.freeze }).length === 0);
// lazy: a cell is computed on its first read, once; its value deep-frozen, the same value on each read; a cycle
// between cells throws, naming them. A cell's text runs again in link's scope, so the count goes through a given
const count = new Map<string, number>();
const tick = (n: string) => { count.set(n, (count.get(n) ?? 0) + 1); return n; };
const L = link({ a: (tick: (n: string) => string) => ({ name: tick("a"), list: [1, 2] }), b: (a: { name: string }, tick: (n: string) => string) => tick("b") + a.name }, {}, { tick });
ok("no cell is computed before a read", count.size === 0);
const first = L.a;
ok("a read computes the cell once, and the same value comes back", L.a === first && L.b === "ba" && L.b === "ba" && count.get("a") === 1 && count.get("b") === 1);
ok("a linked value is deep-frozen", Object.isFrozen(first) && Object.isFrozen(first.list));
const C = link({ c: (d: number) => d + 1, d: (e: number) => e + 1, e: (c: number) => c + 1 });
let msg = "";
try { void C.c; } catch (e) { msg = (e as Error).message; }
ok("a cycle throws, naming the cells in order", msg === "link: dependency cycle c -> d -> e -> c");
let again = "";
try { void C.d; } catch (e) { again = (e as Error).message; }
ok("after a throw the next read names its own cycle, not a stale one", again === "link: dependency cycle d -> e -> c -> d");
let fails = 0;
for (const [n, c] of out) { if (!c) fails++; console.log(`${c ? "ok  " : "FAIL"} ${n}`); }
console.log(`${out.length - fails} pass, ${fails} fail`);
process.exit(fails ? 1 : 0);
