#!/usr/bin/env bun
// Runs the SoundScript notebook's test_* cells in bun: tools/lope-runtime.js (happy-dom, no browser), with the
// capabilities of ./capabilities.ts added before boot. See README.md.
//   bun tools/lang-experiment/bun-verify/run.ts [--filter s] [--mains a,b] [--all] [--timeout ms] [--without cap]
//       [--no-toggle] [--hash h] [--poll ms] [--report f.json] [--verbose] [notebook]
import { loadNotebook, followComputed } from "../../lope-runtime.js";
import { writeFileSync, readFileSync, mkdirSync } from "fs";
import { resolve, basename } from "path";
import { ALL, NEEDS } from "./capabilities.ts";

const DEFAULT_NOTEBOOK = resolve(import.meta.dir, "../../../lopebooks/notebooks/soundscript.html");
// the modules the SoundScript build writes; --all runs every module's tests
const OWN = /^@tomlarkworthy\/(soundscript(-[a-z]+)?|raw-cells)$/;
const argv = process.argv.slice(2);
// --deep-freeze (measurement only, off by default, not in the notebook): each SoundScript cell's value deep-frozen when
// the cell returns or yields, through ../lite/freeze.ts: arrays, plain records, Map and Set; a frozen subtree is skipped
let deepFreezeOn = false;
const opt = { notebook: DEFAULT_NOTEBOOK, filter: null as string | null, all: false, timeout: 15000, without: [] as string[], report: null as string | null, verbose: false, hash: null as string | null, mains: null as string[] | null, poll: 100, toggle: true };
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === "--filter") opt.filter = argv[++i];
  else if (a === "--all") opt.all = true;
  else if (a === "--timeout") opt.timeout = Number(argv[++i]);
  else if (a === "--without") opt.without.push(argv[++i]);
  else if (a === "--report") opt.report = argv[++i];
  else if (a === "--hash") opt.hash = argv[++i];
  else if (a === "--mains") opt.mains = argv[++i].split(",").map((m) => (m.startsWith("@") ? m : `@tomlarkworthy/${m}`));
  else if (a === "--verbose") opt.verbose = true;
  else if (a === "--poll") opt.poll = Number(argv[++i]);
  else if (a === "--no-toggle") opt.toggle = false;
  else if (a === "--deep-freeze") deepFreezeOn = true;
  else if (!a.startsWith("--")) opt.notebook = a;
  else { console.error(`unknown argument ${a}`); process.exit(2); }
}
for (const w of opt.without) if (!ALL.some((c) => c.name === w)) { console.error(`no capability ${w}; have ${ALL.map((c) => c.name).join(", ")}`); process.exit(2); }

// The notebook's console output is not this tool's; it is dropped unless --verbose.
const out = (s: string) => process.stdout.write(s + "\n");
if (!opt.verbose) for (const k of ["log", "info", "warn", "error", "debug", "trace"] as const) (console as any)[k] = () => {};
process.on("unhandledRejection", () => {});

const t0 = performance.now();
// --mains: boot only these modules (and what they import), from a copy whose bootconf.json block lists them
if (opt.mains) {
  // walk the top-level <script> elements as the HTML parser does (a script's text runs to the next </script>)
  const html = readFileSync(opt.notebook, "utf8");
  let start = -1, end = -1;
  for (let at = html.indexOf("<script"); at >= 0; at = html.indexOf("<script", end + 9)) {
    const tagEnd = html.indexOf(">", at);
    end = html.indexOf("</script>", tagEnd);
    if (/\sid="bootconf\.json"/.test(html.slice(at, tagEnd))) { start = tagEnd + 1; break; }
  }
  if (start < 0) { console.error("no bootconf.json block"); process.exit(2); }
  const conf = { ...JSON.parse(html.slice(start, end)), mains: opt.mains };
  const dir = resolve(import.meta.dir, ".cache");
  mkdirSync(dir, { recursive: true });
  opt.notebook = resolve(dir, basename(opt.notebook));
  writeFileSync(opt.notebook, html.slice(0, start) + "\n" + JSON.stringify(conf, null, 2) + "\n" + html.slice(end));
}
const deepFreezeStat = { values: 0, nodes: 0, ms: 0 };
function deepFreezeCells(runtime: any) {
  const { freeze } = require("../lite/freeze.ts");
  const deep = (v: unknown) => {
    const t0 = performance.now(), stack = [v];
    while (stack.length) {
      const x = stack.pop();
      if (typeof x !== "object" || x === null || Object.isFrozen(x)) continue;
      const p = Object.getPrototypeOf(x);
      const kids = Array.isArray(x) ? x : x instanceof Map ? [...x.keys(), ...x.values()] : x instanceof Set ? [...x] : p === Object.prototype || p === null ? Object.values(x) : null;
      if (kids === null) continue;
      freeze(x); deepFreezeStat.nodes++;
      for (const k of kids) stack.push(k);
    }
    deepFreezeStat.values++; deepFreezeStat.ms += performance.now() - t0;
    return v;
  };
  const probe = runtime.module().variable();
  const proto = Object.getPrototypeOf(probe);
  probe.delete();
  const define = proto.define;
  proto.define = function (...a: any[]) {
    const i = a.findIndex((x) => typeof x === "function");
    const f = a[i];
    if (f && String(f).includes('/*{lang:"ss"}*/')) a[i] = { [f.name || "cell"](this: unknown, ...xs: unknown[]) {
      const v = f.apply(this, xs);
      if (v && typeof v.next === "function" && typeof v[Symbol.iterator] === "function") {
        const next = v.next.bind(v);
        v.next = (...n: unknown[]) => { const r = next(...n); if (r && typeof r.then === "function") return r; if (!r.done) deep(r.value); return r; };
        return v;
      }
      if (v && typeof v.then === "function") return v.then(deep);
      return deep(v);
    } }[f.name || "cell"];
    // the toolchain reads a definition's text (decompile, the SoundScript mark): the wrapper shows the cell's own
    if (a[i] !== f) Object.defineProperty(a[i], "toString", { value: () => String(f) });
    return define.apply(this, a);
  };
}
const installed = ALL.filter((c) => !opt.without.includes(c.name));
for (const c of installed) c.preBoot?.();
let tParsed = 0;
const ex: any = await loadNotebook(opt.notebook, {
  // lope-runtime's settle loop: every `pollInterval` ms it calls runtime._computeNow() (a compute outside any
  // animation frame, which a browser does not make) until the count of settled variables is unchanged for 5 polls.
  // Without those computes test_spec_S7_7 fails 5 of 5 runs; see README.
  settleTimeout: 30000,
  pollInterval: opt.poll,
  ...(opt.hash ? { hash: opt.hash } : {}),
  log: (m: string) => { const t = performance.now(); if (m.startsWith("Bootloader: @")) tParsed = t; if (opt.verbose) process.stderr.write(m + "\n"); },
  instrument: (runtime: any) => { for (const c of installed) c.install((n: string) => runtime._global(n), runtime); if (deepFreezeOn) deepFreezeCells(runtime); },
});
const rt = ex.runtime;
// SoundScript: load work that goes on after the variables settle. The tests start when none is pending: the lint
// client idle, no module waiting for the checker's record (ss_outside.waiting), no held difference (ss_sent.busy)
const valueOf = (n: string) => [...rt._variables].find((v: any) => v._name === n && (typeof v._value === "object" || typeof v._value === "function") && v._value)?._value;
const pending = (): string[] => {
  const L = valueOf("ss_language"), O = valueOf("ss_outside"), S = valueOf("ss_sent");
  return L ? [L.lintPort.usable() && !L.lintPort.idle() && "lint", O?.waiting.size && "record", S?.busy?.() && "held"].filter((x): x is string => !!x) : [];
};
for (let i = 0; i < 600 && pending().length; i++) { rt._computeNow(); await new Promise((r) => setTimeout(r, opt.poll)); }
const stillPending = pending();
const tBoot = performance.now();

// Module names: mains from bootconf, imported modules from their `module <name>` variable.
const nameOf = new Map<any, string>();
for (const v of rt._variables) if (typeof v._name === "string" && v._name.startsWith("module ") && v._value) nameOf.set(v._value, v._name.slice(7));
for (const [n, m] of rt.mains ?? []) nameOf.set(m, n);
const moduleOf = (v: any) => nameOf.get(v._module) ?? "?";
const isMain = (v: any) => [...(rt.mains?.values() ?? [])].includes(v._module);

// The core's and the tutorial's tests are gated by a "run the tests" toggle (tests_on = run_tests ? true : invalidation).
// As verify.ts does: they must be pending at boot; then each toggle is turned on as a click does (checked, input event).
const gated = [...rt._variables].filter((v: any) => /^test_(ss_|breakout|pool|examples|async_click)/.test(v._name ?? "") && isMain(v));
const ranAtBoot = gated.filter((v: any) => v._value !== undefined).map((v: any) => v._name);
const toggles: string[] = [];
for (const v of opt.toggle ? rt._variables : []) {
  if (!v._name?.startsWith?.("viewof ") || !v._value?.querySelector || !isMain(v)) continue;
  const box = v._value.querySelector("input[type=checkbox]");
  if (!box || v._value.querySelector("label")?.textContent?.trim() !== "run the tests") continue;
  box.checked = true;
  box.dispatchEvent(new ex.context.Event("input", { bubbles: true }));
  toggles.push(moduleOf(v));
}

type State = "passed" | "failed" | "timeout" | "skipped";
type R = { name: string; module: string; state: State; ms: number; detail?: string };
const skipReason = (v: unknown): string | null => {
  if (typeof v === "string") { const m = /^\s*skipped\s*:\s*(.*)$/is.exec(v); return m ? m[1].trim() : null; }
  if (v && typeof v === "object" && ((v as any).skipped === true || (v as any).__skip === true)) return String((v as any).reason ?? "no reason given");
  return null;
};

const all = [...rt._variables].filter((v: any) => typeof v._name === "string" && v._name.startsWith("test_"));
const inScope = all.filter((v: any) => opt.all || OWN.test(moduleOf(v)));
const tests = inScope.filter((v: any) => !opt.filter || new RegExp(opt.filter).test(v._name));
if (!tests.length) { out("bun-verify: no test_* cells matched"); process.exit(2); }

// Each test's latest outcome is kept (a cell re-runs when an input changes, as the notebook's tests module reads
// it); the run ends when every test has settled once, or reached --timeout.
{ const siVar = [...rt._variables].find((v: any) => v._name === "ss_instance" && v._value);
  const bmVar = [...rt._variables].find((v: any) => v._name === "breakout_module" && v._value);
  const ssObj = [...rt._variables].find((v: any) => v._name === "soundscript" && v._value)?._value;
  const orig = siVar._value; let copies = 0;
  siVar._value = async (m: any, inv: any) => { const inst = await orig(m, inv); if (m !== bmVar?._value) return inst; const id = ++copies; const t0 = performance.now();
    const L = (s: string) => out(`TRACE c${id} ${(performance.now() - t0).toFixed(0)}ms ${s}`);
    for (const n of ["ticks", "onTick", "playing", "over", "tick"]) { const v = inst._scope.get(n); if (!v) continue; const d = v._definition;
      v._definition = function (...a: any[]) { L(`run ${n} args ${a.map((x: any) => typeof x === "function" ? "fn" : typeof x === "object" && x ? (x === inv ? "inv" : "obj") : String(x)).join(",")}`); return d.apply(this, a); }; }
    if (!(ssObj as any).__wrapped) { (ssObj as any).__wrapped = true; const ids = new WeakMap(); let nid = 0; const idOf = (o: any) => { if (!ids.has(o)) ids.set(o, ++nid); return ids.get(o); };
      const ev = ssObj.events, li = ssObj.listen; (globalThis as any).__TR = null;
      ssObj.events = function (module: string, name: string, args: any[], make: any, inv: any) { const T = (globalThis as any).__TR; if (T && module.startsWith("~") && name === "ticks") { T(`events() ticks args ${args.slice(1).join(",")}`); inv?.then(() => T("ticks invalidation resolved")); } const h = ev.apply(this, arguments as any); return h; };
      ssObj.listen = function (l: any, cell: string, inv: any, module: string) { const T = (globalThis as any).__TR; if (T && String(module).startsWith("~")) { T(`listen() ${cell} listener#${idOf(l)}`); inv?.then(() => T(`${cell} invalidation resolved (listener#${idOf(l)})`)); } return li.apply(this, arguments as any); }; }
    (globalThis as any).__TR = L;
    if (!(ssObj as any).__wrapped2) { (ssObj as any).__wrapped2 = true; let ns = 0;
      for (const k of ["sweep", "release", "listenerOrderChanged"]) { const f = (ssObj as any)[k]; (ssObj as any)[k] = function (...a: any[]) { const T = (globalThis as any).__TR, H = (globalThis as any).__H; const b = H ? ssObj.running([H]) : -1; const r = f.apply(this, a); const af = H ? ssObj.running([H]) : -1; if (k === "sweep") ns++; if (T && b !== af) T(`${k} #${ns} changed listeners ${b} -> ${af} keys ${a[1] ? a[1].size : "none"} stack ${new Error().stack!.split("\n").slice(2, 6).map((l) => l.trim().slice(0, 90)).join(" < ")}`); return r; }; } }
    setTimeout(() => {}, 0); queueMicrotask(async () => { (globalThis as any).__H = await inst.value("ticks"); });
    let f = 0, last = ""; const loop = () => { f++; const h = inst._scope.get("ticks")?._value; const st = h ? `pull ${ssObj.pulling([h])} run ${ssObj.running([h])}` : "no handle";
      const pv = inst._scope.get("playing")?._value, ov = inst._scope.get("over")?._value; const s2 = `${st} playing ${pv} over ${ov}`; if (s2 !== last) { L(`frame ${f} ${s2}`); last = s2; } if (f < 2000) ex.context.requestAnimationFrame(loop); };
    ex.context.requestAnimationFrame(loop); inv.then(() => L("invalidated")); return inst; }; siVar._promise = Promise.resolve(siVar._value); }
const latest = new Map<any, R>();
for (const v of tests) { if (!/breakout/.test(v._name)) continue; const d = v._definition; let n = 0, prev: any[] | null = null;
  v._definition = function (...a: any[]) { n++; const names = v._inputs.map((i: any) => i._name);
    const changed = prev ? names.filter((_: any, i: number) => !Object.is(prev![i], a[i])) : [];
    out(`RERUN ${v._name} run ${n} at ${(performance.now() / 1000).toFixed(1)} s changed [${changed.join(",")}]`); prev = a; return d.apply(this, a); }; }
await Promise.all(tests.map((v: any) => new Promise<void>((res) => {
  const t = performance.now(), name = v._name, module = moduleOf(v);
  let settled = false;
  const record = (r: R) => { latest.set(v, r); if (!settled) { settled = true; clearTimeout(tid); res(); } };
  const tid = setTimeout(() => { settled = true; latest.set(v, { name, module, state: "timeout", ms: performance.now() - t }); res(); }, opt.timeout);
  const ok = (val: unknown) => {
    const why = skipReason(val);
    record(why === null ? { name, module, state: "passed", ms: performance.now() - t } : { name, module, state: "skipped", ms: performance.now() - t, detail: why });
  };
  const bad = (e: any) => record({ name, module, state: "failed", ms: performance.now() - t, detail: e?.message || String(e) });
  if (v._value !== undefined) ok(v._value);
  else followComputed(v, ok, bad);
  v._observer = { fulfilled: ok, rejected: bad, pending: () => {} };
  rt._dirty?.add(v);
  rt._compute();
})));
const tTests = performance.now();

// A failure of a test that needs a capability bun lacks, confirmed absent by a probe in the page's realm, is SKIPPED.
const g = (n: string) => rt._global(n);
const results = [...latest.values()];
// verify.ts's boot check: a gated test that ran before its toggle was turned on is a failure of the page
for (const name of ranAtBoot) results.push({ name, module: "(boot)", state: "failed", ms: 0, detail: "gated test ran before \"run the tests\" was on" });
for (const r of results) {
  if (r.state !== "failed") continue;
  const need = NEEDS.find((x) => x.test === r.name && x.module === r.module);
  if (need && !(await need.present(g))) Object.assign(r, { state: "skipped", detail: `needs ${need.capability}, absent here (${need.why}); it failed with: ${r.detail}` });
}
ex.dispose();

results.sort((a, b) => a.module.localeCompare(b.module) || a.name.localeCompare(b.name));
const tag = { failed: "FAIL", timeout: "TIMEOUT", skipped: "SKIP", passed: "PASS" };
for (const r of results) if (r.state !== "passed") out(`${tag[r.state]} ${r.module}#${r.name} (${(r.ms / 1000).toFixed(1)} s)${r.detail ? ": " + r.detail.replace(/\s+/g, " ").slice(0, 240) : ""}`);
const n = (s: State) => results.filter((r) => r.state === s).length;
const outside = all.length - inScope.length;
if (outside) out(`${outside} test cells in ${new Set(all.filter((v: any) => !inScope.includes(v)).map(moduleOf)).size} other modules not run (--all runs them)`);
out(`gated tests: ${gated.length - ranAtBoot.length} of ${gated.length} pending at boot${ranAtBoot.length ? "; ran: " + ranAtBoot.join(", ") : ""}; turned on: ${toggles.join(", ") || "none"}`);
if (opt.without.length) out(`capabilities removed: ${opt.without.join(", ")}`);
const sec = (a: number, b: number) => ((b - a) / 1000).toFixed(2);
if (stillPending.length) out(`load work still pending when the tests started: ${stillPending.join(", ")}`);
out(`boot ${sec(t0, tBoot)} s (parse ${sec(t0, tParsed)}, imports and settle ${sec(tParsed, tBoot)}), tests ${sec(tBoot, tTests)} s`);
out(`bun-verify: ${n("passed")} pass, ${n("failed")} fail, ${n("timeout")} timed out, ${n("skipped")} skipped; ${((performance.now() - t0) / 1000).toFixed(1)} s`);
if (deepFreezeOn) out(`deep-freeze: ${deepFreezeStat.values} cell values, ${deepFreezeStat.nodes} nodes frozen, ${deepFreezeStat.ms.toFixed(1)} ms`);
if (opt.report) writeFileSync(opt.report, JSON.stringify({ notebook: resolve(opt.notebook), without: opt.without, bootMs: tBoot - t0, testsMs: tTests - tBoot, results }, null, 2));
process.exit(n("failed") + n("timeout") ? 1 : 0);
