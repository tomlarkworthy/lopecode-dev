// bun lite/soundscript/build.ts [--force] [--out file.html] [--no-tutorial] [--no-spec]
// Builds lopebooks/notebooks/soundscript.html from lopecode/notebooks/quick_start.html:
//  - @tomlarkworthy/soundscript (core.ojs): the language. Its `ss` is the checker module's `soundscript`.
//  - @tomlarkworthy/soundscript-runtime and @tomlarkworthy/soundscript-checker: the TypeScript sources entry.ts
//    reaches, as cells (ts-cells.ts). The checker module's one attachment is the parser, acorn-typescript.js.gz.
//  - @tomlarkworthy/soundscript-lint-page: the checker's LINT_PAGE_SOURCE, the page cells of the lint on an engine
//    (core.ojs ss_lintEngine), checked against workerEngine and the checker's record from its built text, compiled
//    and stored, so a load only defines them. The core imports it.
//  - @tomlarkworthy/raw-cells (raw-cells.ojs): a second cell language, define(label, inputs, function).
//    It does not import the core and the core does not name it. Left out of MAINS with --no-raw (a test
//    artefact; needs --out), so its cells are those of a language that is not loaded.
//  - @tomlarkworthy/soundscript-polyglot (sections/polyglot.ojs): raw, SoundScript and Observable JS
//    cells in one module. A block that starts with define( is a raw cell, compiled by raw-cells' raw_compile.
//  - @tomlarkworthy/soundscript-tutorial (tutorial.ojs): imports only from the core. Attachments:
//    the example sources. Left out with --no-tutorial (a test artefact; needs --out).
//  - @tomlarkworthy/soundscript-spec (spec.ojs, SoundScript cells in spec.ts): the numbered statements, their
//    tests and the coverage table. Its own tab. Left out with --no-spec (needs --out) and with --no-tutorial.
//  - @tomlarkworthy/editor-5, cell-map and visualizer replaced by <name>.fork.js, each refused unless
//    quick_start's copy still equals <name>.base.js (the copy the fork was made from).
//  - every module block not reachable from MAINS removed, checked against EXPECT_REMOVED.
// In a .ojs file, `//ss: <file> [-cell ...]` becomes that file's SoundScript cells compiled by
// ss-toolchain (minus the named cells), and `//raw: <name>` the Observable JavaScript cell RAW[module][name].
// The default output is guarded: built.sha256 records the hash of the file this script last wrote,
// and a soundscript.html whose content differs (saved from the browser) is never overwritten.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { compiler, splitSeed } from "../../../spec-notebook.ts";
import { blockContent, blockSpans, findSpan } from "../../../lib/notebook-blocks.ts";
import type { Variable } from "../toolchain/ss-toolchain.ts";
import { syntaxStub } from "../toolchain/module-js.ts";
import { checkHtml } from "../../../lope-preflight.ts";
import { importNotebookModule } from "../../../notebook-import.ts";
import * as acorn from "acorn";
import { generate, entryKeys, kitOf, RUNTIME, CHECKER, PARSER_FILE, PARSER_ENTRY } from "./ts-cells.ts";
import { cells } from "../rt.ts";
import { recordsOf, checkerLintFace } from "../engine-records.ts";
// stage 1: the page is compiled by the page's own (compiled, boundary-crossing) checker
const C1 = await cells(1);
const { compileCell, contextOf, contextFromCheck, splitCells, declaredName, INPUTS, RUNTIME_CELLS, checkSources } = C1;

process.on("unhandledRejection", () => {});
const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "../../../..");
const CORE = "@tomlarkworthy/soundscript";
const TUTORIAL = "@tomlarkworthy/soundscript-tutorial";
const RAW_CELLS = "@tomlarkworthy/raw-cells";
const LINT_PAGE = "@tomlarkworthy/soundscript-lint-page";
const SPEC = "@tomlarkworthy/soundscript-spec";
// sections whose cell names collide with other sections are modules of their own
const SECTIONS = [
  { name: "@tomlarkworthy/soundscript-reducer", ojs: "sections/reducer.ojs" },
  // a module an engine instantiates comes before the section that instantiates it: that section is checked against
  // its record (sectionOutside)
  { name: "@tomlarkworthy/soundscript-area", ojs: "sections/area.ojs" },
  { name: "@tomlarkworthy/soundscript-model", ojs: "sections/model.ojs" },
  { name: "@tomlarkworthy/soundscript-mandelbrot-band", ojs: "sections/mandelbrot-band.ojs" },
  { name: "@tomlarkworthy/soundscript-mandelbrot", ojs: "sections/workers.ojs" },
  { name: "@tomlarkworthy/soundscript-breakout", ojs: "sections/breakout.ojs" },
  { name: "@tomlarkworthy/soundscript-polyglot", ojs: "sections/polyglot.ojs" },
];
const HOST = "@tomlarkworthy/blank-notebook";
// private forks: <file>.fork.js replaces the module's block; <file>.base.js is the quick_start copy it was made from
const FORKS = [
  { id: "@tomlarkworthy/editor-5", file: "editor-5" },
  { id: "@tomlarkworthy/cell-map", file: "cell-map" },
  { id: "@tomlarkworthy/visualizer", file: "visualizer" },
];
const BASE = join(ROOT, "lopecode/notebooks/quick_start.html");
const EXAMPLES = join(HERE, "../notebook/examples");
const DEFAULT_OUT = join(ROOT, "lopebooks/notebooks/soundscript.html");
const HASH_FILE = join(HERE, "built.sha256");
// incr2: the stored memo, attached to the core module as one file per module, memo-<name>.json.gz (memoFileName;
// {stamp, module, entries}), unless --no-memo. memo-store.json holds
// the digest of the checker and runtime blocks it was made for (blocks); when that is not this build's, the build
// makes it again from the page it has just written (memo-store.ts) and builds once more. --memo <file>: that file,
// attached as it is.
const MEMO_GIVEN = process.argv.includes("--memo") ? resolve(process.argv[process.argv.indexOf("--memo") + 1]) : null;
const MEMO_FILE = MEMO_GIVEN ?? join(HERE, "memo-store.json");
// the attachment of a module's stored entries; core.ojs ss_memoStore and ss_memoSave use the same name
const memoFileName = (module: string) => `memo-${module.replace(/^@tomlarkworthy\//, "").replace(/[^\w.-]/g, "_")}.json.gz`;
const arg = (k: string) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : null);
const OUT = resolve(arg("--out") ?? DEFAULT_OUT);
const withTutorial = !process.argv.includes("--no-tutorial");
// the specification goes with the tutorial: a --no-tutorial build (the core-only variant) has neither
const withSpec = withTutorial && !process.argv.includes("--no-spec");
const guarded = OUT === DEFAULT_OUT;
if (!withTutorial && guarded) throw new Error("--no-tutorial builds a test artefact; pass --out");
if (process.argv.includes("--no-spec") && guarded) throw new Error("--no-spec leaves the specification out of the notebook; pass --out");
// --core-not-main: the core only as the tutorial's import, so ss_registration never runs (a test artefact)
const coreMain = !process.argv.includes("--core-not-main");
// --no-raw: raw-cells is not booted, so the polyglot module's raw cells have no loaded language (a test artefact)
const rawMain = !process.argv.includes("--no-raw");
if (!rawMain && guarded) throw new Error("--no-raw builds a test artefact; pass --out");
if (!coreMain && (guarded || !withTutorial)) throw new Error("--core-not-main builds a test artefact with the tutorial; pass --out");
const sha = (s: string | Buffer) => createHash("sha256").update(s).digest("hex");
if (existsSync(OUT)) {
  if (!process.argv.includes("--force")) throw new Error(`${OUT} exists; pass --force to overwrite it`);
  if (guarded) {
    const recorded = existsSync(HASH_FILE) ? readFileSync(HASH_FILE, "utf8").trim() : null;
    const now = sha(readFileSync(OUT));
    if (recorded !== now) {
      console.error(`REFUSED: ${OUT} (sha256 ${now}) is not the file this script last wrote (${recorded ?? "no record"}).\nIt was probably saved from the browser. Not overwriting; merge its changes into the sources first.`);
      process.exit(2);
    }
  }
}

const MAINS = ["@tomlarkworthy/lopepage-2", ...(withTutorial ? [TUTORIAL, ...SECTIONS.map((x) => x.name)] : []), ...(coreMain ? [CORE] : []), ...(withSpec ? [SPEC] : []), ...(rawMain ? [RAW_CELLS] : []), "@tomlarkworthy/claude-code-pairing", "@tomlarkworthy/save-in-place"];
const POLYGLOT = "@tomlarkworthy/soundscript-polyglot";
const SPEC_TAB = withSpec ? `,${SPEC}` : "";
const HASH = !coreMain ? `#view=S100(${TUTORIAL})` : withTutorial ? `#view=S100(${TUTORIAL},${CORE},${POLYGLOT}${SPEC_TAB})` : `#view=S100(${CORE})`;
// quick_start modules this notebook does not use, and the modules only they import.
const EXPECT_REMOVED = [
  "@tomlarkworthy/annotate", "@tomlarkworthy/at-login", "@tomlarkworthy/at-write", "@tomlarkworthy/atproto",
  "@tomlarkworthy/debugger-2", "@tomlarkworthy/editable-md", "@tomlarkworthy/escodegen", "@tomlarkworthy/grid-container",
  "@tomlarkworthy/import-wizard-file", "@tomlarkworthy/import-wizard-js", "@tomlarkworthy/import-wizard-notebook",
  "@tomlarkworthy/inputs-reference", "@tomlarkworthy/local-disk", "@tomlarkworthy/markdown-wiki", "@tomlarkworthy/prosemirror",
  "@tomlarkworthy/robocoop-5", "@tomlarkworthy/robocoop-5-context", "@tomlarkworthy/robocoop-5-core", "@tomlarkworthy/robocoop-5-engine",
  "@tomlarkworthy/robocoop-5-sessions", "@tomlarkworthy/robocoop-5-srctools", "@tomlarkworthy/robocoop-5-tools",
  "@tomlarkworthy/sticky", "@tomlarkworthy/svg-lens", "@tomlarkworthy/switchboard",
];

// attachment blocks quick_start carries that their module does not list (exporter-3 drops them on save)
const EXPECT_ORPHANS = ["@tomlarkworthy/observablejs-toolchain/acorn-walk-8.3.2.js.gz"];

const CHANGED = "const changed = async (n, from) => { for (let i = 0; i < 600; i++) { const v = await inst.value(n); if (v !== from) return v; await new Promise((r) => requestAnimationFrame(r)); } throw new Error(`${n} stayed ${from} for 600 frames`); };";
// Observable JavaScript cells written here rather than in a .ojs file, compiled with the standard compiler like the rest
const RAW: Record<string, Record<string, string>> = {
  [CORE]: {
    // on a private copy of the module, so the counter on the page keeps its count
    test_ss_ref_handle: `test_ss_ref_handle = { if (ss_tests_on !== true) throw new Error("the tests are off"); let end; const done = new Promise((r) => (end = r)); try { const inst = await ss_instance(ss_module, done); ${CHANGED} const [bump, reset] = await Promise.all([inst.value("bump"), inst.value("reset")]); const v0 = await inst.value("tally"); bump(); const v1 = await changed("tally", v0); reset(); const v2 = await changed("tally", v1); if (v1 !== v0 + 1 || v2 !== 0) throw new Error(\`\${v0} -> \${v1} -> \${v2}\`); return \`\${v0} -> \${v1} -> \${v2}\`; } finally { end(); } }`,
  },
  [TUTORIAL]: {
    test_ss_counter: `test_ss_counter = { if (tests_on !== true) throw new Error("the tests are off"); let end; const done = new Promise((r) => (end = r)); try { const inst = await ss_instance(tutorial_module, done); ${CHANGED} const [increment, clear, save] = await Promise.all([inst.value("increment"), inst.value("clear"), inst.value("save")]); const v0 = await inst.value("count"), s0 = await inst.value("saved"); increment(); const v1 = await changed("count", v0); save(); const s1 = await changed("saved", s0); clear(); const v2 = await changed("count", v1); if (v1 !== v0 + 1 || s1 !== v1 || v2 !== 0) throw new Error(\`\${v0} -> \${v1} (saved \${s1}) -> \${v2}\`); return \`\${v0} -> \${v1}, saved \${s1} -> \${v2}\`; } finally { end(); } }`,
  },
};

// the parser, the only bundled code; the rest of what entry.ts exports is generated cells
writeFileSync(join(HERE, ".scratch/parser-entry.ts"), PARSER_ENTRY);
const b = await Bun.build({ entrypoints: [join(HERE, ".scratch/parser-entry.ts")], target: "browser", format: "esm", minify: true });
if (!b.success) throw new Error(b.logs.join("\n"));
const js = await b.outputs[0].text();
if (/["']node:/.test(js)) throw new Error("bundle still refers to a node: module");
const gz = Bun.gzipSync(new TextEncoder().encode(js), { level: 9 });
// the parser bundle's sizes in bytes, for the tutorial's table, written at each build; constants, so no boot work decompresses it again
RAW[TUTORIAL].ss_bytes = `ss_bytes = ({ raw: ${new TextEncoder().encode(js).length}, gz: ${gz.length} })`;

type File = { name: string; mime: string; base64: boolean; data: string };
const q = JSON.stringify;
// ss_<name> -> the runtime cell it imports
const RUNTIME_INPUTS = new Map(RUNTIME_CELLS.map((n) => [INPUTS[n], n]));
const { compile, dispose } = await compiler();

// set once raw-cells is built: its own raw_compile, run on a headless runtime (tools/notebook-import.ts)
let rawCompile: ((source: string) => { name: string | null; inputs: string[]; definition: string; error?: string }) | null = null;

// an input the compiler names for a plain import of a cell: ss_imp_ and "<from> <cell>", each character other than a
// letter, a digit or _ written $<hex>$ (md-inject.ss.ts importName)
const importOfInput = (i: string): { from: string; cell: string } => {
  const t = i.slice("ss_imp_".length);
  let out = "";
  for (let k = 0; k < t.length; k++) {
    if (t[k] !== "$") { out += t[k]; continue; }
    const e = t.indexOf("$", k + 1);
    out += String.fromCharCode(parseInt(t.slice(k + 1, e), 16));
    k = e;
  }
  const sp = out.indexOf(" ");
  return { from: out.slice(0, sp), cell: out.slice(sp + 1) };
};
// extraOutside: entries the module's check takes besides its cells in other languages (an import's type, a record)
function buildModule(name: string, ojs: string, files: File[], given?: string[], extraOutside: { name: string }[] = []) {
  const consts: string[] = [], defs: string[] = [], imports: string[] = [], ssNames: string[] = [];
  const addVar = (pid: string, v: Variable) => {
    consts.push(`const ${pid} = ${v.definition};`);
    defs.push(`  $def(${q(pid)}, ${q(v.name)}, ${q(v.inputs)}, ${pid});`);
  };
  const cellsOfBlock = (src: string) => {
    const ssm = /^\/\/ss: (\S+)((?: -\S+)*)$/.exec(src);
    if (!ssm) return null;
    const file = ssm[1].startsWith("./") ? join(HERE, ssm[1]) : join(EXAMPLES, ssm[1]);
    const skip = new Set(ssm[2].split(" -").filter(Boolean));
    const tsx = file.endsWith("x");
    const texts = splitCells(readFileSync(file, "utf8"), tsx).filter((t) => !skip.has(declaredName(t) ?? ""));
    return { texts, tsx, skip };
  };
  const blocks = given ?? splitSeed(readFileSync(join(HERE, ojs), "utf8"));
  // one context for the whole module: a cell's compiled form depends on the other cells (ss-toolchain Context)
  // only cells the checker accepts are memoised, judged over the module's whole source as the core does
  const allTexts = blocks.flatMap((b) => cellsOfBlock(b)?.texts ?? []);
  // the same context the core builds from its check
  const allSource = allTexts.join("\n\n");
  // the module's cells in other languages, as the core's ss_outside lists them: a SoundScript cell may take one
  const outsideNames = new Map<string, boolean>();
  blocks.forEach((src) => {
    if (cellsOfBlock(src)) return;
    const raw = /^\/\/raw: (\S+)$/.exec(src);
    const names: (string | null)[] = /^define\s*\(/.test(src) ? (rawCompile ? [rawCompile(src).name] : [])
      : raw ? (RAW[name]?.[raw[1]] ? compile(RAW[name][raw[1]]).map((x: any) => x._name ?? null) : []) : compile(src).map((x: any) => x._name ?? null);
    for (const n of names) {
      if (typeof n !== "string" || n.startsWith("module ")) continue;
      const view = n.startsWith("viewof ");
      const base = view ? n.slice(7) : n;
      if (!/^[\w$]+$/.test(base) || RUNTIME_INPUTS.has(base)) continue;
      outsideNames.set(base, view || !!outsideNames.get(base));
    }
  });
  const extra = new Map(extraOutside.map((o) => [o.name, o]));
  const outside = [...[...outsideNames].filter(([n]) => !extra.has(n)).map(([n, view]) => (view ? { name: n, view } : { name: n })), ...extra.values()].sort((a, b) => (a.name < b.name ? -1 : 1));
  const ctx = { ...(allTexts.length ? contextFromCheck(checkSources({ cells: allSource, tsx: true, outside }), allSource, true) : contextOf(allTexts, true, null)), module: name };
  // the runtime cells the module's compiled cells take, and rejected, the mark of a module that hosts SoundScript
  const takes = new Set<string>(allTexts.length ? [INPUTS.rejected] : []), plain = new Set<string>();
  blocks.forEach((src, i) => {
    const ssm = cellsOfBlock(src), raw = /^\/\/raw: (\S+)$/.exec(src);
    if (ssm) {
      const { texts, tsx, skip } = ssm;
      const per = texts.map((t) => compileCell(t, tsx, ctx));
      const vs = per.flat();
      for (const v of vs) for (const n of v.inputs) if (RUNTIME_INPUTS.has(n)) takes.add(n); else if (n.startsWith("ss_imp_")) plain.add(n);
      for (const s of skip) if (vs.some((v) => v.name === s)) throw new Error(`${ojs}: ${s} was not left out`);
      for (const cell of per) {
        for (const v of cell) {
          addVar("_ss_" + v.name.replace(/[^A-Za-z0-9_$]/g, "_"), v);
          ssNames.push(v.name);
        }
      }
      return;
    }
    if (/^define\s*\(/.test(src)) {
      if (!rawCompile) throw new Error(`${ojs} cell ${i} is a raw cell, and raw-cells is not built yet`);
      const d = rawCompile(src);
      if (d.error) throw new Error(`${ojs} cell ${i}: ${d.error} :: ${src.slice(0, 80)}`);
      addVar(`_raw${i}`, { name: d.name, inputs: d.inputs, definition: d.definition } as Variable);
      return;
    }
    if (raw) {
      const text = RAW[name]?.[raw[1]];
      if (!text) throw new Error(`no raw variable ${raw[1]} for ${name}`);
      for (const s of compile(text)) addVar("_raw_" + String(s._name).replace(/[^A-Za-z0-9_$]/g, "_"), { name: s._name, inputs: s._inputs ?? [], definition: String(s._definition) } as Variable);
      return;
    }
    const specs = compile(src);
    if (!specs.length) throw new Error(`${ojs} cell ${i} compiles to nothing: ${src.slice(0, 80)}`);
    specs.forEach((s: any, j: number) => {
      const stub = syntaxStub(String(s._definition));
      if (stub !== null) throw new Error(`${ojs} cell ${i}: ${stub} :: ${src.slice(0, 80)}`);
      const vname = s._name ?? null, inputs = s._inputs ?? [];
      if (typeof vname === "string" && (vname.startsWith("module ") || inputs.includes("@variable"))) {
        imports.push(`  main.define(${q(vname)}, ${q(inputs)}, ${s._definition});`);
        return;
      }
      addVar(`_ss${i}_${j}`, { name: vname, inputs, definition: String(s._definition) } as Variable);
    });
  });
  // imported from the runtime module under their inputs' names (freeze as ss_freeze)
  if (takes.size) for (const s of compile(`import { ${[...takes].sort().map((n) => `${RUNTIME_INPUTS.get(n)} as ${n}`).join(", ")} } from "${RUNTIME}"`)) {
    const line = `  main.define(${q(s._name)}, ${q(s._inputs ?? [])}, ${s._definition});`;
    if (!imports.includes(line)) imports.push(line);
  }
  for (const i of [...plain].sort()) {
    const { from, cell } = importOfInput(i);
    for (const s of compile(`import { ${cell} as ${i} } from "${from}"`)) {
      const line = `  main.define(${q(s._name)}, ${q(s._inputs ?? [])}, ${s._definition});`;
      if (!imports.includes(line)) imports.push(line);
    }
  }
  const prologue = `  const fileAttachments = new Map(${q(files.map((f) => f.name))}.map((name) => {
    const module_name = ${q(name)};
    const {status, mime, bytes} = window.lopecode.contentSync(module_name + "/" + encodeURIComponent(name));
    const blob_url = URL.createObjectURL(new Blob([bytes], { type: mime}));
    return [name, {url: blob_url, mimeType: mime}]
  }));
  main.builtin("FileAttachment", runtime.fileAttachments(name => fileAttachments.get(name)));`;
  const source = [
    ...consts, "",
    "export default function define(runtime, observer) {",
    "  const main = runtime.module();",
    prologue,
    "  const $def = (pid, name, deps, fn) => {",
    "    main.variable(observer(name)).define(name, deps, fn).pid = pid;",
    "  };",
    ...defs, ...imports,
    "  return main;", "}", "",
  ].join("\n");
  if (/<\/script/i.test(source)) throw new Error(`${name} source contains a closing script tag`);
  // attachments before their module (a module ahead of its attachments loses them under a slow load)
  const attach = files.map((f) => `<script id="${name}/${encodeURIComponent(f.name)}" \n  type="text/plain"\n${f.base64 ? '  data-encoding="base64"\n' : ""}  data-mime="${f.mime}"\n>\n${f.data}</script>`);
  const html = [...attach, `<script id="${name}" \n  type="text/plain"\n  data-mime="application/javascript"\n>\n${source}</script>`].join("\n");
  return { html, consts: consts.length, ssNames };
}

let memoBlocks = "", memoStale = false, lintPage: ReturnType<typeof buildModule>;
// the checker's record as an instance's importer sees it, from the built checker text (engine-records.ts, as
// engine-run.test.ts makes it): its lint-face cells typed; the page makes the same lint page cells from its own record
// (engine-run "the built lint page ...")
function buildLintPage() {
  const dir = join(HERE, ".scratch/lint-page");
  mkdirSync(dir, { recursive: true });
  const CM = "@tomlarkworthy/codemirror-6-v2";
  for (const [m, text] of [[CHECKER, blockContent(checkerMod.html, CHECKER)], [RUNTIME, blockContent(runtimeMod.html, RUNTIME)], [CM, blockContent(readFileSync(BASE, "utf8"), CM)]] as const) {
    if (text === null) throw new Error(`the lint page: no module ${m}`);
    writeFileSync(join(dir, `${m.split("/")[1]}.js`), text);
  }
  const rec = recordsOf(C1, dir, { [CHECKER]: checkerLintFace(C1) }).recordOf(CHECKER);
  writeFileSync(join(dir, "lint-page.tsx"), C1.LINT_PAGE_SOURCE("workerEngine"));
  return buildModule(LINT_PAGE, "(lint page)", [], ["//ss: ./.scratch/lint-page/lint-page.tsx", `import { workerEngine } from "${RUNTIME}"`],
    [{ name: "workerEngine", imp: C1.engineImport("workerEngine") }, { name: CHECKER, mod: rec }] as any);
}
// the band module takes the runtime module's poolIndex and poolSize. A section that instantiates a module takes the
// engine and that module's record, made from its built text as the lint page's is from the checker's: section 6 runs
// the area module on hereEngine, section 7 the band module on poolEngine
const BAND = "@tomlarkworthy/soundscript-mandelbrot-band";
// the face is checked with the cells it takes from the runtime module given (band: poolIndex, poolSize), else they are
// not ok in the record
const INSTANTIATES: Record<string, { engine: string; module: string; face: string; given?: string }> = {
  "@tomlarkworthy/soundscript-model": { engine: "hereEngine", module: "@tomlarkworthy/soundscript-area", face: "06-area.tsx" },
  "@tomlarkworthy/soundscript-mandelbrot": { engine: "poolEngine", module: BAND, face: "07-band.tsx", given: "\n\nconst poolIndex = (): number => 0;\n\nconst poolSize = (): number => 1;" },
};
function sectionOutside(name: string): { name: string }[] {
  if (name === BAND) { const num = checkSources({ cells: "const f = (): number => 1;", tsx: true }).exports!.types.get("f")!.t; return ["poolIndex", "poolSize"].map((n) => ({ name: n, imp: C1.importOf(RUNTIME, n, "ok", num, new Map()) })); }
  const x = INSTANTIATES[name];
  if (!x) return [];
  const dir = join(HERE, ".scratch", x.module.split("/")[1]);
  mkdirSync(dir, { recursive: true });
  const built = sections.find((s) => s.html.includes(`id="${x.module}"`));
  for (const [m, text] of [[x.module, built && blockContent(built.html, x.module)], [RUNTIME, blockContent(runtimeMod.html, RUNTIME)]] as const) {
    if (!text) throw new Error(`${name}: no module ${m}`);
    writeFileSync(join(dir, `${m.split("/")[1]}.js`), text);
  }
  const rec = recordsOf(C1, dir, { [x.module]: readFileSync(join(EXAMPLES, x.face), "utf8") + (x.given ?? "") }).recordOf(x.module);
  return [{ name: x.engine, imp: C1.engineImport(x.engine) }, { name: x.module, mod: rec }] as any;
}
let core, tutorial, rawCells, spec, sections: ReturnType<typeof buildModule>[] = [], runtimeMod, checkerMod, generated;
// the keys of ss: what entry.ts exports
const ssKeys = entryKeys();
// the checker that compiles the generated modules: the same sources' modules on a Runtime (rt.ts), stage 1
const KIT = kitOf(await cells(1));
try {
  rawCells = buildModule(RAW_CELLS, "raw-cells.ojs", []);
  {
    const path = join(HERE, ".scratch/raw-cells.build.js");
    // the headless runtime has no fileAttachments; raw-cells has no attachments, so the builtin goes
    writeFileSync(path, blockContent(rawCells.html, RAW_CELLS)!.replace(/^  main\.builtin\("FileAttachment".*$/m, ""));
    const m = await importNotebookModule(path, { overrides: { acorn } });
    rawCompile = await m.value("raw_compile");
  }
  generated = generate(compile, ssKeys, KIT);
  runtimeMod = buildModule(RUNTIME, "(generated runtime)", [], generated.runtime);
  checkerMod = buildModule(CHECKER, "(generated checker)", [{ name: PARSER_FILE, mime: "application/gzip", base64: true, data: Buffer.from(gz).toString("base64") }], generated.checker);
  memoBlocks = sha(`${blockContent(checkerMod.html, CHECKER)}\u0000${blockContent(runtimeMod.html, RUNTIME)}`);
  lintPage = buildLintPage();
  const noMemo = process.argv.includes("--no-memo");
  const memo = !noMemo && existsSync(MEMO_FILE) ? readFileSync(MEMO_FILE) : null;
  const madeFor = memo && !MEMO_GIVEN ? (JSON.parse(memo.toString("utf8")).blocks ?? null) : null;
  const fits = memo !== null && (MEMO_GIVEN !== null || madeFor === memoBlocks);
  memoStale = !noMemo && !fits && !MEMO_GIVEN;
  // exports (engine-lint-2): the checker's check exports, which the page makes its record from (core.ojs ss_memoStore)
  const top = fits ? JSON.parse(memo.toString("utf8")) as { stamp: string; modules: Record<string, string>; exports?: Record<string, { stamp: string; text: string; face?: string | null }> } : null;
  const memoFiles = top ? Object.entries(top.modules).map(([module, entries]) => ({ name: memoFileName(module), mime: "application/gzip", base64: true,
    data: Buffer.from(Bun.gzipSync(JSON.stringify({ stamp: top.stamp, module, entries, ...(top.exports?.[module] ? { exports: top.exports[module] } : {}) }), { level: 9 })).toString("base64") })) : [];
  core = buildModule(CORE, "core.ojs", memoFiles);
  console.log(noMemo ? "stored memo: none (--no-memo)" : fits ? `stored memo: ${MEMO_FILE} (${memo.length} bytes${MEMO_GIVEN ? ", as given" : ", made for this checker"}) attached as ${memoFiles.length} files, ${memoFiles.map((f) => f.name).join(", ")}` : `stored memo: ${memo ? "made for another checker" : "none"}; it is made from this build's page after the build`);
  if (withTutorial) {
    const files: File[] = readdirSync(EXAMPLES).sort().map((f) => {
      const data = readFileSync(join(EXAMPLES, f), "utf8");
      if (/<\/script/i.test(data)) throw new Error(`${f} contains a closing script tag`);
      return { name: f, mime: "text/plain", base64: false, data };
    });
    tutorial = buildModule(TUTORIAL, "tutorial.ojs", files);
    sections = [];
    for (const x of SECTIONS) sections.push(buildModule(x.name, x.ojs, [], undefined, sectionOutside(x.name)));
  }
  if (withSpec) spec = buildModule(SPEC, "spec.ojs", []);
} finally {
  dispose();
}
if (/\b(?:examples|lesson|sourceBox|sourceListing)\b/.test(core.html.slice(core.html.lastIndexOf('<script id="' + CORE + '"')))) throw new Error("the core module mentions tutorial cells");
if (core.html.includes(`"module ${TUTORIAL}"`)) throw new Error("the core module imports the tutorial");
// the two languages do not know each other
if (/raw-cells|\braw_|lang:"raw"/.test(blockContent(core.html, CORE)!)) throw new Error("the core module names raw-cells");
if (blockContent(rawCells.html, RAW_CELLS)!.includes(`"module ${CORE}"`)) throw new Error("raw-cells imports the core");

let html = readFileSync(BASE, "utf8");
// each fork replaces its module's block, refused unless quick_start's copy still equals the base it was made from
const forks = FORKS.map(({ id, file }) => {
  const base = readFileSync(join(HERE, `${file}.base.js`), "utf8");
  const fork = readFileSync(join(HERE, `${file}.fork.js`), "utf8");
  if (blockContent(html, id)?.trim() !== base.trim()) throw new Error(`${id} in quick_start.html is not ${file}.base.js; re-fork from the new copy`);
  const s = findSpan(html, id)!;
  const raw = html.slice(s.start, s.end);
  html = html.slice(0, s.start) + raw.slice(0, raw.indexOf(">") + 1) + "\n" + fork + "</script>" + html.slice(s.end);
  // lines removed from and added to the base, as diff counts them
  const d = Bun.spawnSync(["diff", join(HERE, `${file}.base.js`), join(HERE, `${file}.fork.js`)], { stdout: "pipe" }).stdout.toString().split("\n");
  return { id, fork, baseLines: base.split("\n").length, forkLines: fork.split("\n").length, removed: d.filter((l) => l.startsWith("< ")).length, added: d.filter((l) => l.startsWith("> ")).length, baseBytes: base.length, forkBytes: fork.length };
});

const host = findSpan(html, HOST);
if (!host) throw new Error(`no ${HOST} block in ${BASE}`);
html = html.slice(0, host.start) + rawCells.html + "\n" + runtimeMod.html + "\n" + checkerMod.html + "\n" + core.html + "\n" + lintPage.html + (tutorial ? "\n" + tutorial.html : "") + sections.map((x) => "\n" + x.html).join("") + (spec ? "\n" + spec.html : "") + html.slice(host.end);

const conf = JSON.parse(blockContent(html, "bootconf.json")!);
conf.mains = MAINS;
conf.hash = HASH;
conf.headless = true;
const cs = findSpan(html, "bootconf.json")!;
const craw = html.slice(cs.start, cs.end);
html = html.slice(0, cs.start) + craw.slice(0, craw.indexOf(">") + 1) + "\n" + JSON.stringify(conf, null, 2) + "\n</script>" + html.slice(cs.end);
html = html.replace(/<title>[^<]*<\/title>/, "<title>SoundScript: Sound Dataflow Language</title>");

// --- strip: keep the blocks reachable from MAINS through `main.define("module X", ...)` imports
const MODULE_ID = /^(?:@[\w.-]+\/[\w.-]+|d\/[0-9a-f]+)$/;
const spans = blockSpans(html);
const ids = spans.map((s) => s.id);
const modules = ids.filter((id) => MODULE_ID.test(id));
const depsOf = (id: string) => [...(blockContent(html, id) ?? "").matchAll(/main\.define\("module ((?:@[\w.-]+\/[\w.-]+)|d\/[0-9a-f]+)(?:@\d+)?",/g)].map((m) => m[1]);
const keep = new Set<string>();
const stack = [...MAINS, "@tomlarkworthy/bootloader", ...ids.filter((id) => !MODULE_ID.test(id) && !modules.some((m) => id.startsWith(m + "/")))];
while (stack.length) {
  const id = stack.pop()!;
  if (keep.has(id)) continue;
  keep.add(id);
  if (ids.includes(id)) stack.push(...depsOf(id));
}
for (const m of MAINS) if (!ids.includes(m)) throw new Error(`main ${m} has no block`);
const removed = modules.filter((m) => !keep.has(m)).sort();
const expectRemoved = rawMain ? EXPECT_REMOVED : [...EXPECT_REMOVED, RAW_CELLS];
if (q(removed) !== q([...expectRemoved].sort())) throw new Error(`strip would remove ${q(removed)}; expected ${q(expectRemoved)}`);
const owner = (id: string) => modules.find((m) => id === m || id.startsWith(m + "/"));
// an attachment block its module's FileAttachment map does not list is never read, and a save drops it
const listed = (m: string) => {
  const names = /const fileAttachments = new Map\((\[[^\]]*\])\.map/.exec(blockContent(html, m) ?? "")?.[1];
  return names ? new Set((JSON.parse(names) as string[]).map((n) => m + "/" + encodeURIComponent(n))) : null;
};
const orphans = ids.filter((id) => { const m = owner(id); return !!m && id !== m && !removed.includes(m) && listed(m) && !listed(m)!.has(id); });
if (q(orphans) !== q(EXPECT_ORPHANS)) throw new Error(`orphan attachments ${q(orphans)}; EXPECT_ORPHANS is ${q(EXPECT_ORPHANS)}`);
const sizeBefore = Buffer.byteLength(html);
for (const s of [...spans].reverse()) {
  const m = owner(s.id);
  if (m && (removed.includes(m) || orphans.includes(s.id))) {
    const end = html[s.end] === "\n" ? s.end + 1 : s.end;
    html = html.slice(0, s.start) + html.slice(end);
  }
}

const after = new Set(blockSpans(html).map((s) => s.id));
const lost = ids.filter((id) => id !== HOST && !after.has(id) && !removed.includes(owner(id) ?? "") && !orphans.includes(id));
if (lost.length) throw new Error(`splice lost ${lost.join(", ")}`);
if (!after.has(CHECKER + "/" + encodeURIComponent(PARSER_FILE)) || (withTutorial && !after.has(TUTORIAL + "/09-breakout.tsx"))) throw new Error("an attachment is not a top-level block");
for (const f of forks) if (blockContent(html, f.id)?.trim() !== f.fork.trim()) throw new Error(`the ${f.id} fork did not land`);
// the SoundScript modules must have no preflight finding: a compiled cell depends only on its declared inputs
const own = checkHtml(html).filter((p) => /^@tomlarkworthy\/(?:soundscript[\w-]*|raw-cells)[: ]/.test(p.detail));
if (own.length) throw new Error(`preflight: ${own.length} finding(s) in the SoundScript modules:\n${own.map((p) => `  ${p.kind} ${p.detail}`).join("\n")}`);
writeFileSync(OUT, html);
if (guarded) writeFileSync(HASH_FILE, sha(html) + "\n");
console.log(JSON.stringify({
  out: OUT, bytes: Buffer.byteLength(html), bytesBeforeStrip: sizeBefore, removed, orphans, parser: js.length, parserGz: gz.length, generated: generated.stats, runtimeVariables: runtimeMod.consts, checkerVariables: checkerMod.consts,
  rawCellsVariables: rawCells.consts, coreVariables: core.consts, tutorialVariables: tutorial?.consts ?? 0, coreSoundScript: core.ssNames, tutorialSoundScript: tutorial?.ssNames ?? [], sectionVariables: sections.map((x) => x.consts), specVariables: spec?.consts ?? 0, mains: conf.mains, hash: conf.hash,
  forks: forks.map(({ fork, ...f }) => f),
}, null, 2));
if (memoStale) {
  const { pageStore } = await import("./memo-store.ts");
  const st = await pageStore(OUT);
  const text = JSON.stringify({ stamp: st.stamp, blocks: memoBlocks, modules: st.modules, exports: st.exports });
  writeFileSync(MEMO_FILE, text);
  console.log(`stored memo: made ${MEMO_FILE} from ${OUT} (stamp ${st.stamp}, ${text.length} bytes; ${st.counts.join(", ")}); building again with it`);
  const p = Bun.spawnSync(["bun", ...process.argv.slice(1).filter((a) => a !== "--force"), "--force"], { stdout: "inherit", stderr: "inherit" });
  process.exit(p.exitCode ?? 1);
}
process.exit(0);
