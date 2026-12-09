// Checkout / push for a module of a SoundScript notebook, with the notebook's own compiler and exporter (headless, bun).
//   bun tools/soundscript/meta/ss-module.ts push <notebook.html> <@user/module> <cells.txt> [--main]
//   bun tools/soundscript/meta/ss-module.ts checkout <notebook.html> <@user/module> <cells.txt>
// cells.txt: chunks, each starting with a line `// %% ojs` (Observable JavaScript, via the pairing define-cell
// handler) or `// %% ss` (one SoundScript cell, via ss_language.apply). push builds the module in a booted copy,
// serialises it with exporter-3's exportModuleJS and writes it into the notebook with sync-module. checkout writes the
// module's cells back out in the same form (SoundScript cells by ss_moduleCells, others by the toolchain's decompile).
// The notebook stays the source: checkout before editing, push after; push refuses if the module changed in between.
import { loadNotebook } from "../../lope-runtime.js";
import { ALL } from "../../lang-experiment/bun-verify/capabilities.ts";
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "fs";
import { createHash } from "crypto";
import { resolve, dirname } from "path";
import { spawnSync } from "child_process";

const [cmd, nbArg, name, file, ...rest] = process.argv.slice(2);
if (!cmd || !nbArg || !name || !file) { console.error("usage: ss-module.ts push|checkout <notebook> <module> <cells.txt> [--main]"); process.exit(2); }
const nb = resolve(nbArg);
const verbose = rest.includes("--verbose");
const log = (s: string) => process.stdout.write(s + "\n");
if (!verbose) for (const k of ["log", "info", "warn", "error", "debug", "trace"] as const) (console as any)[k] = () => {};
process.on("unhandledRejection", () => {});

const blockOf = (html: string, id: string): string | null => {
  for (let at = html.indexOf("<script"), end = 0; at >= 0; at = html.indexOf("<script", end + 9)) {
    const tagEnd = html.indexOf(">", at);
    end = html.indexOf("</script>", tagEnd);
    if (html.slice(at, tagEnd).includes(` id="${id}"`)) return html.slice(tagEnd + 1, end);
  }
  return null;
};
// the id of every <script> block, by the same scan as blockOf
const blockIds = (html: string): string[] => {
  const ids: string[] = [];
  for (let at = html.indexOf("<script"), end = 0; at >= 0; at = html.indexOf("<script", end + 9)) {
    const tagEnd = html.indexOf(">", at);
    end = html.indexOf("</script>", tagEnd);
    const id = html.slice(at, tagEnd).match(/ id="([^"]*)"/)?.[1];
    if (id) ids.push(id);
  }
  return ids;
};
const hashOf = (s: string | null) => (s == null ? "none" : createHash("sha1").update(s).digest("hex").slice(0, 12));
const stampFile = `${file}.stamp`;

for (const c of ALL) c.preBoot?.();
const ex: any = await loadNotebook(nb, { settleTimeout: 30000, pollInterval: 100, log: () => {},
  instrument: (runtime: any) => { for (const c of ALL) c.install((n: string) => runtime._global(n), runtime); } });
const rt = ex.runtime;
const byName = (n: string) => {
  const vs = [...rt._variables].filter((v: any) => v._name === n && v._type === 1 && !(v._inputs.length === 2 && v._inputs[1]?._name === "@variable"));
  if (!vs.length) throw new Error(`no variable ${n}`);
  return vs[0]._module.value(n);
};
const settle = async () => {
  for (let i = 0, last = -1, same = 0; i < 300; i++) {
    rt._computeNow?.();
    await new Promise((r) => setTimeout(r, 20));
    let n = 0;
    for (const v of rt._variables) if (v._value !== undefined || v._error !== undefined) n++;
    if (n === last && ++same > 3) return;
    if (n !== last) same = 0;
    last = n;
  }
};
const L = await byName("ss_language");
const moduleCells = await byName("ss_moduleCells");

if (cmd === "checkout") {
  const module = rt.mains.get(name) ?? (await byName("cc_find_module"))(rt, name);
  if (!module) { writeFileSync(file, ""); writeFileSync(stampFile, hashOf(null)); log(`${name}: not in the notebook; empty checkout`); process.exit(0); }
  const decompile = await byName("decompile");
  const ss = new Map<string, string>();
  for (const c of moduleCells(module)) ss.set(c.key, c.text);
  // cells as ss-graph groups them (cell-map's grouping); the notebook must boot @tomlarkworthy/ss-graph
  await settle();
  const cellMap = await rt.mains.get("@tomlarkworthy/ss-graph").value("graphCellMap");
  const cells = cellMap.get(module) ?? [];
  const seen = new Set<string>();
  const chunks: string[] = [];
  for (const c of cells) {
    if (c.type === "import") {
      const from = c.importInfo?.from;
      // the SoundScript compiler's own imports come back when its cells are applied
      if (!from || from === "@tomlarkworthy/soundscript-runtime") continue;
      const specs = (c.importInfo.specifiers ?? []).map((x: any) => (x.imported === x.local ? x.local : `${x.imported} as ${x.local}`));
      if (specs.length) chunks.push(`// %% ojs\nimport {${specs.join(", ")}} from "${from}"`);
      continue;
    }
    const vs = c.variables;
    const ssVar = vs.find((v: any) => String(v._definition).includes('{lang:"ss"}'));
    if (ssVar) {
      const n = ssVar._name ?? "";
      const k = n.startsWith("$ss$type$") ? n.slice(9) : n.replace(/^viewof /, "");
      const text = ss.get(k) ?? ss.get(`type ${k}`);
      if (text && !seen.has(text)) { seen.add(text); chunks.push(`// %% ss\n${text}`); }
      else if (!text) chunks.push(`// %% ss\n// no SoundScript source found for ${n}`);
      continue;
    }
    try {
      const src = await decompile(vs);
      chunks.push(`// %% ojs\n${String(src).trim()}`);
    } catch (e: any) { chunks.push(`// %% ojs\n// decompile failed for ${c.name}: ${e.message}`); }
  }
  writeFileSync(file, chunks.join("\n\n") + "\n");
  writeFileSync(stampFile, hashOf(blockOf(readFileSync(nb, "utf8"), name)));
  log(`${name}: ${chunks.length} cells to ${file}`);
  process.exit(0);
}

if (cmd !== "push") { console.error(`unknown command ${cmd}`); process.exit(2); }
const live = hashOf(blockOf(readFileSync(nb, "utf8"), name));
if (existsSync(stampFile) && readFileSync(stampFile, "utf8").trim() !== live && !rest.includes("--force")) {
  log(`refused: ${name} in the notebook changed since checkout (${readFileSync(stampFile, "utf8").trim()} -> ${live}); checkout again`);
  process.exit(1);
}
const text = readFileSync(file, "utf8");
const chunks = text.split(/^\/\/ %% /m).filter((c) => c.trim()).map((c) => {
  const nl = c.indexOf("\n");
  return { lang: c.slice(0, nl).trim(), src: c.slice(nl + 1).trim() };
});
const createModule = await byName("createModule"), deleteModule = await byName("deleteModule");
if (rt.mains.has(name)) deleteModule(name, rt);
createModule(name, rt);
const module = rt.mains.get(name);
// the module's attachments (the notebook's blocks with id "<module>/<name>") given to the new module: the export
// writes the FileAttachment preamble only for a module whose FileAttachment builtin resolves names, and a module
// booted here has none, so ss-editor lost cell_options.json and 20 sse tests read undefined (2026-12-04)
const attachmentNames = blockIds(readFileSync(nb, "utf8")).filter((id) => id.startsWith(name + "/")).map((id) => decodeURIComponent(id.slice(name.length + 1)));
if (attachmentNames.length) {
  // a Map of the notebook's realm: the exporter finds the map by patching that realm's Map.prototype.get
  const RealmMap = (await byName("getFileAttachments")).constructor("return Map")();
  const known = new RealmMap(attachmentNames.map((n) => [n, { url: "", mimeType: "" }]));
  module.builtin("FileAttachment", rt.fileAttachments((n: string) => known.get(n)));
}
const defineCell = await byName("cc_handle_define_cell");
let failed = 0;
const within = <T,>(p: Promise<T>, what: string): Promise<T> => Promise.race([p, new Promise<T>((_, rej) => setTimeout(() => rej(new Error(`no answer in 60 s: ${what}`)), 60000))]);
let ci = 0;
for (const c of chunks) {
  ci++;
  const head = c.src.split("\n").find((l) => !l.startsWith("//")) ?? "";
  if (rest.includes("--progress")) log(`[${ci}/${chunks.length}] ${c.lang} ${head.slice(0, 70)}`);
  if (c.lang === "ss") {
    const r = await within(L.apply(c.src, [], { module: { module } }), head);
    if (r === undefined) {
      failed++;
      // why: the checker's verdict for the same text in the same module
      let why = "";
      try { const k = L.check(c.src, [], { module: { module } }); why = JSON.stringify(k?.diagnostics ?? k?.errors ?? k?.result?.cells?.map((x: any) => x.diagnostics) ?? k).slice(0, 600); } catch (e) { why = `check threw: ${e}`; }
      log(`NOT STORED: ${c.src.slice(0, 80)}\n  ${why}`);
    }
  } else if (c.lang === "ojs") {
    const r = await within(Promise.resolve(defineCell({ params: { module: name, source: c.src } }, rt)), head);
    if (!r.ok) { failed++; log(`ojs failed (${r.error}): ${c.src.slice(0, 80)}`); }
  } else { failed++; log(`unknown chunk language ${c.lang}`); }
}
await settle();
const check = await byName("ss_check");
const states = [...check(module).states].filter(([, x]: any) => x.state !== "ok").map(([n, x]: any) => `${n}: ${x.state} ${JSON.stringify(x.why ?? "")}`);
for (const s of states) log(`not ok  ${s}`);
const exportModuleJS = await byName("exportModuleJS");
const { source } = await exportModuleJS(name, { runtime: rt });
const outDir = resolve(dirname(file), "out");
mkdirSync(outDir, { recursive: true });
const out = resolve(outDir, `${name.replace(/[@/]/g, "_")}.js`);
writeFileSync(out, source);
log(`${name}: ${chunks.length} chunks, ${failed} failed, ${states.length} SoundScript cells not ok; module source ${source.length} bytes -> ${out}`);
// the compiler turns a cell that does not parse into one that throws a SyntaxError, and reports no failure (an import
// with "viewof x, x" did this on 2026-12-03 and ss-editor stopped loading); such a module is not written
const thrown = [...rt._variables].filter((v: any) => v._module === module && String(v._definition).includes("new SyntaxError("));
if (thrown.length) { log(`refused: ${thrown.length} cell(s) do not parse: ${thrown.map((v: any) => String(v._definition).match(/SyntaxError\("([^"]*)/)?.[1]).join("; ")}`); process.exit(1); }
if (failed || rest.includes("--dry")) process.exit(failed ? 1 : 0);
const r = spawnSync("bun", ["tools/channel/sync-module.ts", "--module", name, "--source", out, "--target", nb, "--force", "--insert-ok"], { cwd: resolve(import.meta.dir, "../../.."), encoding: "utf8" });
log((r.stdout + r.stderr).trim().split("\n").slice(-3).join("\n"));
if (rest.includes("--main")) {
  const html = readFileSync(nb, "utf8");
  const m = html.match(/^<script id="bootconf\.json"[^>]*>([\s\S]*?)<\/script>/m);
  if (m) {
    const conf = JSON.parse(m[1]);
    if (!conf.mains.includes(name)) {
      conf.mains.splice(conf.mains.indexOf("@tomlarkworthy/soundscript"), 0, name);
      writeFileSync(nb, html.replace(m[1], "\n" + JSON.stringify(conf, null, 2) + "\n"));
      log(`added ${name} to bootconf mains`);
    }
  }
}
writeFileSync(stampFile, hashOf(blockOf(readFileSync(nb, "utf8"), name)));
process.exit(0);

