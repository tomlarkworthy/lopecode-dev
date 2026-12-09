// RETIRED 2026-12-02 after the first insert: the notebook is the source. Edit @tomlarkworthy/soundscript-meta by
// extracting it (lope-reader --get-module), editing, and sync-module --force into soundscript-meta.html.
// One-off: compiles the SoundScript cells of @tomlarkworthy/soundscript-meta with the notebook's own core (headless,
// as bun-verify boots it) and writes the module's .js. After the module is in the notebook, the notebook is the source.
//   bun tools/soundscript/meta/author.ts lopebooks/notebooks/soundscript-meta.html tools/soundscript/meta/soundscript-meta.js
import { loadNotebook } from "../../lope-runtime.js";
import { ALL } from "../../lang-experiment/bun-verify/capabilities.ts";
import { readFileSync, writeFileSync } from "fs";

const [nb, out] = process.argv.slice(2);
const NAME = "@tomlarkworthy/soundscript-meta-author";
const SS = [
  "type MetaCell = { readonly key: string; readonly text: string };",
  "type MetaModule = { readonly name: string; readonly revision: number; readonly cells: readonly MetaCell[] };",
  "type Program = readonly MetaModule[];",
  "// Every SoundScript module the meta layer manages: its cells' source in order, and a revision that each edit moves on.\nconst program = (): StateCell<Program> => state([]);",
  "// The module's cells with the cell under old replaced by key and text, or that cell added last.\nconst withCell = () => (cells: readonly MetaCell[], old: string, key: string, text: string): readonly MetaCell[] =>\n  cells.some((c) => c.key === old) ? cells.map((c) => (c.key === old ? { key, text } : c)) : [...cells, { key, text }];",
  "// The program with one module's cells changed by f and its revision moved on; a module not yet in it is added.\nconst bump = () => (p: Program, name: string, f: (cells: readonly MetaCell[]) => readonly MetaCell[]): Program => {\n  const at = p.find((m) => m.name === name);\n  if (at === undefined) return [...p, { name, revision: 1, cells: f([]) }];\n  const next = { name, revision: at.revision + 1, cells: f(at.cells) };\n  return p.map((m) => (m.name === name ? next : m));\n};",
  "// An edit: the cell old of module name becomes key with text (old \"\" adds a cell).\nconst put = (program: State<Program>, bump, withCell) => action((name: string, old: string, key: string, text: string) => program.update((p) => bump(p, name, (cells) => withCell(cells, old, key, text))));",
  "// A write made outside install, adopted: the module's cells become the ones the Runtime holds.\nconst adopt = (program: State<Program>, bump) => action((name: string, cells: readonly MetaCell[]) => program.update((p) => bump(p, name, () => cells)));",
  "// A deletion of the cell key of module name.\nconst drop = (program: State<Program>, bump) => action((name: string, key: string) => program.update((p) => bump(p, name, (cells) => cells.filter((c) => c.key !== key))));",
];

for (const c of ALL) c.preBoot?.();
const ex: any = await loadNotebook(nb, { settleTimeout: 30000, pollInterval: 100, log: () => {},
  instrument: (runtime: any) => { for (const c of ALL) c.install((n: string) => runtime._global(n), runtime); } });
const rt = ex.runtime;
const valueOf = (n: string) => [...rt._variables].find((v: any) => v._name === n && v._value && (typeof v._value === "object" || typeof v._value === "function"))?._value;
const L = valueOf("ss_language"), S = valueOf("soundscript"), check = valueOf("ss_check");
const m = rt.module();
rt.mains.set(NAME, m);
m.define(S.INPUTS.rejected, [], () => S.rejected);
const at = { module: { module: m } };
for (const t of SS) if ((await L.apply(t, [], at)) === undefined) throw new Error(`not stored: ${t}`);
const states = [...check(m).states].map(([n, x]: any) => `${n}:${x.state}${x.why?.length ? " " + JSON.stringify(x.why) : ""}`);
console.log(states.join("\n"));
if (states.some((s) => !/:ok$/.test(s))) { console.log("not all ok"); process.exit(1); }

const q = JSON.stringify;
const consts: string[] = [], defs: string[] = [], takes = new Set<string>();
let i = 0;
for (const v of rt._variables) {
  if (v._module !== m || v._type !== 1 || typeof v._name !== "string" || v._name.startsWith("ss_")) continue;
  if (v._name.startsWith("module ") || v._inputs.some((x: any) => x._name === "@variable")) continue;
  const inputs = v._inputs.map((x: any) => x._name);
  for (const n of inputs) if (n.startsWith("ss_")) takes.add(n);
  const pid = `_ssm${i++}`;
  consts.push(`const ${pid} = ${String(v._definition)};`);
  defs.push(`  $def(${q(pid)}, ${q(v._name)}, ${q(inputs)}, ${pid});`);
}
takes.add(S.INPUTS.rejected);
const RUNTIME = new Map(S.RUNTIME_CELLS.map((n: string) => [S.INPUTS[n], n]));
const js = readFileSync(new URL("./js-cells.js", import.meta.url), "utf8");
const jsDefs = readFileSync(new URL("./js-defs.txt", import.meta.url), "utf8");
const source = [
  ...consts, js, "",
  "export default function define(runtime, observer) {",
  "  const main = runtime.module();",
  "  const $def = (pid, name, deps, fn) => {",
  "    main.variable(observer(name)).define(name, deps, fn).pid = pid;",
  "  };",
  jsDefs.trimEnd(),
  ...defs,
  `  main.define("module @tomlarkworthy/soundscript-runtime", [], async () => runtime.module((await import("/@tomlarkworthy/soundscript-runtime.js?v=4")).default));`,
  ...[...takes].filter((n) => RUNTIME.has(n)).sort().map((n) => `  main.define(${q(n)}, ["module @tomlarkworthy/soundscript-runtime","@variable"], (_, v) => v.import(${q(RUNTIME.get(n))}, ${q(n)}, _));`),
  `  main.define("module @tomlarkworthy/soundscript", [], async () => runtime.module((await import("/@tomlarkworthy/soundscript.js?v=4")).default));`,
  ...["ss_language", "soundscript", "ss_context", "ss_moduleName", "ss_moduleCells"].map((n) => `  main.define(${q(n)}, ["module @tomlarkworthy/soundscript","@variable"], (_, v) => v.import(${q(n)}, _));`),
  `  main.define("module @tomlarkworthy/runtime-sdk", [], async () => runtime.module((await import("/@tomlarkworthy/runtime-sdk.js?v=4")).default));`,
  `  main.define("runtime", ["module @tomlarkworthy/runtime-sdk","@variable"], (_, v) => v.import("runtime", _));`,
  "  return main;", "}", "",
].join("\n");
writeFileSync(out, source);
console.log(`wrote ${out}: ${consts.length} SoundScript variables, ${[...takes].join(", ")}`);
process.exit(0);
