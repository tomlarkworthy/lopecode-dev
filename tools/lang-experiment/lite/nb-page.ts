// bun lite/nb-page.ts <notebook.html> <out.json>: boots the notebook as bun-verify does (lope-runtime and its
// capabilities), and for each SoundScript module block side-loads the block as an unobserved module (none of its cells
// runs) and asks the page's toolchain cells (ss_moduleCells, ss_context, soundscript.compileCell, ss_check) for its
// SoundScript cells, each decompiled, and whether each recompiles to its stored definition and inputs. nb.ts runs it
// and keeps the answer per notebook text. (The trial's ss-normalise.ts, without the write.)
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import * as acorn from "acorn";
import { loadNotebook } from "../../lope-runtime.js";
import { ALL } from "../bun-verify/capabilities.ts";
import { ssModules, defsOf, moduleText, type Page, type PageCell } from "./nb.ts";

const [nb, outFile] = process.argv.slice(2);
for (const k of ["log", "info", "warn", "error", "debug"] as const) (console as any)[k] = () => {};
process.on("unhandledRejection", () => {});
for (const c of ALL) c.preBoot?.();
const ex: any = await loadNotebook(nb, {
  settleTimeout: 30000, pollInterval: 100,
  instrument: (runtime: any) => { for (const c of ALL) c.install((n: string) => runtime._global(n), runtime); },
});
const rt = ex.runtime, core = rt.mains.get("@tomlarkworthy/soundscript");
const value = (n: string) => core.value(n);
const [cellsOf, ctxOf, ss, check, nameOf, rtMod] = await Promise.all(["ss_moduleCells", "ss_context", "soundscript", "ss_check", "ss_moduleName", "ss_runtimeModule"].map(value));
const byName = new Map([...nameOf.all()].map(([m, n]: any) => [n, m]));

const out: Page = { notebook: nb, modules: {} };
const defineOf = (text: string, window: unknown) => {
  const d = (acorn.parse(text, { ecmaVersion: "latest", sourceType: "module" }) as any).body.find((s: any) => s.type === "ExportDefaultDeclaration");
  return new Function("window", text.slice(0, d.start) + "return " + text.slice(d.declaration.start, d.end) + text.slice(d.end))(window);
};
for (const id of ssModules()) {
  // made with Function, not import(): bun's import gives a function's text reformatted, without the comments the
  // toolchain reads a SoundScript cell by (Function.prototype.toString)
  const mod = rt.module(defineOf(moduleText(id), ex.context), () => undefined);
  const file = new Map(defsOf(moduleText(id)).filter((d) => d.name !== null).map((d) => [d.name!, d]));
  // an import's "module X" answers the page's module X, so an imported SoundScript cell is that cell
  for (const v of [...mod._scope.values()] as any[]) if (v._name?.startsWith("module ") && byName.has(v._name.slice(7))) v.define(v._name, [], () => byName.get(v._name.slice(7)));
  await Promise.all([...mod._scope.values()].filter((v: any) => v._inputs.some((i: any) => i._name?.startsWith("module "))).map((v: any) => mod.value(v._name).catch(() => null)));
  const cells = cellsOf(mod), ctx = { ...ctxOf(cells.map((c: any) => c.text), mod), module: id, inputs: ss.inputsIn(id === nameOf(rtMod)) };
  const states = check(mod).states;
  const stateOf = (k: string) => (states.get?.(k) ?? states[k])?.state ?? "none";
  const rows: PageCell[] = cells.map((c: any) => {
    const defs = ss.compileCell(c.text, true, ctx, c.key) as { name: string; definition: string; inputs: string[] }[];
    const why = defs.flatMap((d) => {
      const f = file.get(d.name);
      if (!f) return [`${d.name}: not a variable of the module`];
      return [f.definition === d.definition ? [] : [`${d.name}: definition`], JSON.stringify(f.inputs) === JSON.stringify(d.inputs) ? [] : [`${d.name}: inputs ${JSON.stringify(f.inputs)} -> ${JSON.stringify(d.inputs)}`]].flat();
    });
    return { key: c.key, text: c.text, pid: c.variable?.pid ?? null, names: defs.map((d) => d.name), same: why.length === 0, why: why.join("; ") || null };
  });
  out.modules[id] = { cells: rows, states: Object.fromEntries(cells.map((c: any) => [c.key, stateOf(c.key)])) };
}
// one temporary file per process: two test processes may boot the same notebook at once
mkdirSync(dirname(outFile), { recursive: true });
writeFileSync(`${outFile}.${process.pid}.tmp`, JSON.stringify(out));
renameSync(`${outFile}.${process.pid}.tmp`, outFile);
process.exit(0);
