// Ask a SoundScript notebook's own checker about the language-gap probes of the meta README (2026-12-10).
//   bun tools/soundscript/meta/probe/gaps.ts <notebook.html>
import { loadNotebook } from "../../../lope-runtime.js";
import { ALL } from "../../../lang-experiment/bun-verify/capabilities.ts";
import { resolve } from "path";
import vm from "node:vm";

for (const k of ["log", "info", "warn", "error", "debug", "trace"] as const) (console as any)[k] = () => {};
process.on("unhandledRejection", () => {});
for (const c of ALL) c.preBoot?.();
const ex: any = await loadNotebook(resolve(process.argv[2]), { settleTimeout: 30000, pollInterval: 100, log: () => {},
  instrument: (runtime: any) => { for (const c of ALL) c.install((n: string) => runtime._global(n), runtime); } });
const rt = ex.runtime;
const byName = (n: string) => {
  const vs = [...rt._variables].filter((v: any) => v._name === n && v._type === 1 && !(v._inputs.length === 2 && v._inputs[1]?._name === "@variable"));
  if (!vs.length) throw new Error(`no variable ${n}`);
  return vs[0]._module.value(n);
};
const L = await byName("ss_language");
const soundscript = await byName("soundscript");
const module = rt.module();
module.define(soundscript.INPUTS.rejected, [], () => soundscript.rejected);
// Observable JavaScript cells the probes name
module.define("js_value", [], () => new Map());
module.define("js_fn", [], () => (name: string) => name.length);
module.define("js_map_fn", [], () => () => new Map());
module.define("js_record_of_fns", [], () => ({ count: (name: string) => name.length }));
// the same record made in the page's realm (its Object.prototype), as a cell of the notebook would make it
module.define("js_record_page", [], () => vm.runInContext("({ count: (name) => name.length })", ex.context));
module.define("js_sink", [], () => (e: unknown) => {});
module.define("js_throws", [], () => () => { throw new Error("boom"); });
module.define("js_bad", [], () => (name: string) => ({ not: "a number" }));
const probes: [string, string][] = [
  ["member of a Js value", "const p1 = (js_value: Js) => (): number => js_value.size;"],
  ["a core cell as an input", "const p2 = (ss_language: Js) => (): number => 1;"],
  ["ReadonlyMap", "const p3 = () => (a: ReadonlyMap<string, string>): number => a.size;"],
  // the control for ReadonlyMap: the same parameter as a Map
  ["Map parameter", "const p4 = () => (a: Map<string, string>): number => a.size;"],
  ["declare function", "declare function p5(name: string): number /** effect */;"],
  ["a function at a function type", "const p6 = (js_fn: (name: string) => number) => (n: string): number => js_fn(n);"],
  ["a function whose result is a Map", "const p7 = (js_map_fn: () => Map<string, string>) => (): number => js_map_fn().size;"],
  ["a record of functions", "const p8 = (js_record_of_fns: { readonly count: (name: string) => number }) => (n: string): number => js_record_of_fns.count(n);"],
  ["a caught value handed to a function", "const p9 = (js_throws: () => number, js_sink: (e: unknown) => void) => (): number => { try { return js_throws(); } catch (e) { js_sink(e); return -1; } };"],
];
for (const [what, src] of probes) {
  let out: string;
  try {
    const r = L.check(src, [], { module: { module } });
    const probs = r?.problems ?? r?.diagnostics ?? [];
    out = r?.store === false ? `not stored: ${JSON.stringify(probs.map((p: any) => p.msg ?? p))}` : probs.length ? JSON.stringify(probs.map((p: any) => (p.rule ? `[${p.rule}] ` : "") + (p.msg ?? p))) : `ok ${JSON.stringify(r).slice(0, 160)}`;
  } catch (e) { out = `check threw: ${e}`; }
  process.stdout.write(`${what}\n  ${out.slice(0, 400)}\n`);
}
// run time: apply the probes that check, then call them
const at = { module: { module } };
const runs: [string, string, (f: any) => unknown][] = [
  ["p6", "const p6 = (js_fn: (name: string) => number) => (n: string): number => js_fn(n);", (f) => f("abc")],
  ["p8", "const p8 = (js_record_of_fns: { readonly count: (name: string) => number }) => (n: string): number => js_record_of_fns.count(n);", (f) => f("abcd")],
  ["p8page", "const p8page = (js_record_page: { readonly count: (name: string) => number }) => (n: string): number => js_record_page.count(n);", (f) => f("abcd")],
  ["p9js", "const p9js = (js_throws: () => number, js_sink: (e: Js) => void) => (): number => { try { return js_throws(); } catch (e) { js_sink(e); return -1; } };", (f) => f()],
  ["p9", "const p9 =(js_throws: () => number, js_sink: (e: unknown) => void) => (): number => { try { return js_throws(); } catch (e) { js_sink(e); return -1; } };", (f) => f()],
  ["p11", "const p11 = (js_throws: () => number) => (): string => { try { js_throws(); return \"no throw\"; } catch (e) { return messageOf(e); } };", (f) => f()],
  ["p12", "const p12 = (js_bad: (name: string) => number) => (n: string): number => js_bad(n) + 1;", (f) => f("abc")],
  ["p10", "const p10 = () => (a: Map<string, string>): number => a.size;", (f) => f(1)],
];
for (const [n, src, call] of runs) {
  let out: string;
  try { await L.apply(src, [], at); const f = await module.value(n); out = `gave ${JSON.stringify(await call(f))}`; } catch (e: any) { out = `threw: ${e?.message ?? e}`; }
  process.stdout.write(`run ${n}: ${out.slice(0, 300)}\n`);
}
process.exit(0);
