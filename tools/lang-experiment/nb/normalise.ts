// bun tools/lang-experiment/nb/normalise.ts <module.js> [--toolchain <notebook.html>] [--base <notebook.html>] [--module @a/b] [--write [--allow-rejected]] [--diff]
// Recompiles every SoundScript cell of one checked-out module .js from its own decompiled text with the toolchain
// notebook's cells (ss_moduleCells, ss_context, soundscript.compileCell, ss_check), and with --write splices the
// canonical definition and $def inputs back into the .js. The .js is side-loaded as an unobserved module, so none of
// its cells runs. The toolchain defaults to the notebook as lopebooks HEAD has it.
// Exit: 0 clean or written; 2 a cell skipped or newly rejected; 3 refused: a comment that looks like a SoundScript
// marker but is not one (the decompiler would keep it as a plain comment and the type or marker would be lost), or an
// edit of a cell whose header holds d that the d rule refuses (below).
import { readFileSync, writeFileSync } from "fs";
import { boot } from "./boot.ts";
import { committedNotebook, NOTEBOOK } from "./common.ts";
import { blockContent } from "../../lib/notebook-blocks.ts";
const argv = process.argv.slice(2), at = (f: string) => argv[argv.indexOf(f) + 1];
const jsPath = argv[0], write = argv.includes("--write");
const toolchain = argv.includes("--toolchain") ? at("--toolchain") : committedNotebook();
const out = (s: string) => process.stdout.write(s + "\n");
const { ex, rt, value } = await boot(toolchain);
const [cellsOf, ctxOf, ss, check, nameOf, acorn] = await Promise.all(["ss_moduleCells", "ss_context", "soundscript", "ss_check", "ss_moduleName", "ss_acorn"].map((n) => value(n)));

let js = readFileSync(jsPath, "utf8");
const define = new Function("window", js.replace("export default function define(", "return function define("))(ex.context);
const mod = rt.module(define, () => undefined);
// the file's definitions as loaded: the page may recompile a module it sees, so live ones can change under us
const file = new Map([...mod._scope].map(([k, v]: any) => [k, { def: String(v._definition), ins: v._inputs.map((i: any) => i._name), pid: v.pid }]));

// the guard: every comment of every definition, from the parser's comment list. A marker is a block comment whose
// text is exactly the lang mark, or ss> ss- ss+, or starts ss^ ss: ss< (what tcDecompileVariable reads). Refused, with
// the cell: a comment that reads as the lang mark but is not it (in any definition: the cell would not be SoundScript),
// and in a SoundScript definition a comment that reads as a marker after trimming, case folding or spaces
const LANG = ss.LANG as string;
const isLang = (c: { block: boolean; text: string }) => c.block && `/*${c.text}*/` === LANG;
const exact = (c: { block: boolean; text: string }) => isLang(c) || (c.block && (["ss>", "ss-", "ss+"].includes(c.text) || /^ss[\^:<]/.test(c.text)));
const looksLang = (t: string) => /^\{\s*lang\s*:\s*["']?ss["']?\s*\}$/.test(t.trim().toLowerCase());
const looks = (t: string) => /^ss\s*[\^:<>+\-]/.test(t.trim().toLowerCase()) || looksLang(t);
const near: string[] = [];
for (const [name, v] of file) {
  const comments: { block: boolean; text: string }[] = [];
  try { acorn.parse(`(${v.def})`, { ecmaVersion: "latest", onComment: (block: boolean, text: string) => comments.push({ block, text }) }); }
  catch (e: any) { near.push(`${name}: the definition does not parse: ${e.message}`); continue; }
  const ssCell = comments.some(isLang);
  for (const c of comments) if (!exact(c) && (looksLang(c.text) || (ssCell && looks(c.text)))) near.push(`${name}: ${c.block ? `/*${c.text}*/` : `//${c.text}`}`);
}
if (near.length) { for (const n of near) out(`REFUSED near-miss marker in ${n}`); out(`${near.length} near-miss marker comment(s); nothing written`); process.exit(3); }

// the d rule. A header with d (a type cell, a rejected cell) holds the whole source, and tcDecompileVariable returns d
// and reads nothing of the body, so on the page d wins and the body is made again from it. Against the module as the
// notebook has it (--base, default the notebook): a body edited with d the same would be lost, so it is refused; d
// edited with the body the same as before (only the header differs) is taken, and the body is compiled from it; both
// edited is refused. Holders and $def names come from the module's AST
const baseHtml = argv.includes("--base") ? at("--base") : NOTEBOOK;
const defsOf = (src: string) => {
  const ast = acorn.parse(src, { ecmaVersion: "latest", sourceType: "module" }), holders = new Map<string, string>(), names = new Map<string, string>();
  for (const st of ast.body) if (st.type === "VariableDeclaration") for (const d of st.declarations) if (d.id.type === "Identifier" && d.init) holders.set(d.id.name, src.slice(d.init.start, d.init.end));
  const todo: any[] = [ast];
  for (let n = todo.pop(); n; n = todo.pop()) {
    if (n.type === "CallExpression" && n.callee.type === "Identifier" && n.callee.name === "$def" && n.arguments[0]?.type === "Literal" && n.arguments[1]?.type === "Literal") names.set(n.arguments[1].value, holders.get(n.arguments[0].value) ?? "");
    for (const k of Object.keys(n)) { const c = n[k]; if (Array.isArray(c)) for (const x of c) { if (x && typeof x.type === "string") todo.push(x); } else if (c && typeof c.type === "string" && k !== "loc") todo.push(c); }
  }
  return names;
};
const headerOf = (def: string): { text: string; d: string | null } | null => {
  const cs: string[] = [];
  try { acorn.parse(`(${def})`, { ecmaVersion: "latest", onComment: (block: boolean, text: string) => { if (block && text.startsWith("ss^")) cs.push(text); } }); } catch { return null; }
  if (!cs.length) return null;
  try { const v = JSON.parse(cs[0].slice(3)); return { text: cs[0], d: typeof v?.d === "string" ? v.d : null }; } catch { return null; }
};
const baseSrc = blockContent(readFileSync(baseHtml, "utf8"), argv.includes("--module") ? at("--module") : jsPath.replace(/^.*?(@[^/]+\/[^/]+)\.js$/, "$1"));
const dRule: string[] = [];
if (baseSrc !== null) {
  const was = defsOf(baseSrc), now = defsOf(js);
  for (const [name, def] of now) {
    const before = was.get(name);
    if (before === undefined || before === def) continue;
    const h = headerOf(def), hb = headerOf(before);
    if (!h || !hb || (h.d === null && hb.d === null)) continue;
    if (h.d === hb.d) dRule.push(`${name}: the body was edited and d was not; the page reads d (the header's whole source), so the edit would be lost. Edit d`);
    else if (before.split(`/*${hb.text}*/`).join(`/*${h.text}*/`) !== def) dRule.push(`${name}: both d and the body were edited; the page reads d only. Edit d alone`);
    else out(`${name}: d edited; the body is compiled from it`);
  }
}
if (dRule.length) { for (const r of dRule) out(`REFUSED ${r}`); out(`${dRule.length} cell(s) refused by the d rule; nothing written`); process.exit(3); }

// typed imports: each "module X" loader answers the toolchain's module X, and only the import variables are computed,
// so an import of a SoundScript cell is that cell (else it reads as a cell in another language)
const byName = new Map([...nameOf.all()].map(([m, n]: any) => [n, m]));
for (const v of [...mod._scope.values()]) if (v._name?.startsWith("module ") && byName.has(v._name.slice(7))) v.define(v._name, [], () => byName.get(v._name.slice(7)));
await Promise.all([...mod._scope.values()].filter((v: any) => v._inputs.some((i: any) => i._name?.startsWith("module "))).map((v: any) => mod.value(v._name).catch(() => null)));
// the module's name goes into the compiled text (crossings name it); an unnamed side-loaded module would get "~…"
const name = argv.includes("--module") ? at("--module") : jsPath.replace(/^.*?(@[^/]+\/[^/]+)\.js$/, "$1");
const RT = "@tomlarkworthy/soundscript-runtime";
// the runtime module's cells take its own cells as inputs (inputsIn(true)), which ss_context gives only to the page's
const cells = cellsOf(mod);
if (!cells.length) { out(`0 SoundScript cells; nothing to normalise`); process.exit(0); }
const ctx = { ...ctxOf(cells.map((c: any) => c.text), mod), module: name, inputs: ss.inputsIn(name === RT) };
const states = check(mod).states;
let n = 0, changed = 0, skipped = 0, rejected = 0;
const needed = new Set<string>();
for (const c of cells) {
  const st = states.get?.(c.key) ?? states[c.key];
  if (st && st.state !== "ok") out(`${c.key}: ${st?.state} ${JSON.stringify(st?.why ?? "")}`.slice(0, 400));
  for (const d of ss.compileCell(c.text, true, ctx, c.key)) {
    n++; for (const i of d.inputs) needed.add(i);
    const v = file.get(d.name), live = v?.def, ins = v?.ins;
    if (live === d.definition && JSON.stringify(ins) === JSON.stringify(d.inputs)) continue;
    const head = v && `$def(${JSON.stringify(v.pid)}, ${JSON.stringify(d.name)}, ${JSON.stringify(ins)}, `;
    const body = live && ` = ${live};\n`;
    if (!v || js.split(body).length !== 2 || js.split(head).length !== 2) { skipped++; out(`SKIP ${d.name}: not one variable in place`); continue; }
    changed++;
    if (st?.state === "rejected") rejected++;
    if (argv.includes("--diff") && live !== d.definition) { let i = 0; while (live[i] === d.definition[i]) i++; out(`  live : …${live.slice(Math.max(0, i - 80), i + 160)}\n  canon: …${d.definition.slice(Math.max(0, i - 80), i + 160)}`); }
    out(`${d.name}: ${live === d.definition ? "" : "definition"} ${JSON.stringify(ins) === JSON.stringify(d.inputs) ? "" : `inputs ${JSON.stringify(ins)} -> ${JSON.stringify(d.inputs)}`}`);
    js = js.replace(body, () => ` = ${d.definition};\n`).replace(head, () => `$def(${JSON.stringify(v.pid)}, ${JSON.stringify(d.name)}, ${JSON.stringify(d.inputs)}, `);
  }
}
// a runtime cell an edit now needs (ss_closure, ss_SsMap, ...) is imported as the page's defineAll does (importInputs)
const rtCells = new Map(ss.RUNTIME_CELLS.map((c: string) => [ss.INPUTS[c], c]));
const adds = [...needed].filter((i) => rtCells.has(i) && !file.has(i)).map((i) => `  main.define(${JSON.stringify(i)}, [${JSON.stringify("module " + RT)},"@variable"], (_, v) => v.import(${JSON.stringify(rtCells.get(i))}, ${JSON.stringify(i)}, _));\n`);
if (adds.length && !file.has("module " + RT)) adds.unshift(`  main.define(${JSON.stringify("module " + RT)}, [], async () => runtime.module((await import(${JSON.stringify("/" + RT + ".js?v=4")})).default));\n`);
if (adds.length) {
  const end = "\n  return main;\n}";
  if (!js.trimEnd().endsWith(end)) { out("SKIP imports: the define() does not end in `return main;`"); skipped++; }
  else { changed++; out(`imports added: ${adds.length}`); const i = js.lastIndexOf(end); js = js.slice(0, i) + "\n" + adds.join("").replace(/\n$/, "") + js.slice(i); }
}
// a cell rejected by this edit compiles to a stub that throws its messages; written into the checker or runtime it
// takes the page's toolchain down at load, so --write refuses unless --allow-rejected
const doWrite = write && changed && !skipped && (!rejected || argv.includes("--allow-rejected"));
out(`${cells.length} cells, ${n} definitions, ${changed} not canonical, ${rejected} newly rejected, ${skipped} skipped${doWrite ? "; written" : write && changed ? "; NOT written" : ""}`);
if (doWrite) writeFileSync(jsPath, js);
process.exit(skipped || (rejected && !argv.includes("--allow-rejected")) ? 2 : 0);
