// The SoundScript notebook for bun: the module blocks of lopebooks/notebooks/soundscript.html (SS_NOTEBOOK=<html> another
// notebook), with a checked-out module .js in place of its block (SS_MODULES=<a.js>[,<b.js>]: the file's directory is the
// owner, @tomlarkworthy, its name the module), so an edit is tested before it is pushed. The notebook is the source of
// the cells; nothing here builds or reads a section file.
import * as acorn from "acorn";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { blocks } from "../../lib/notebook-blocks.ts";

export const ROOT = resolve(import.meta.dir, "../../..");
export const NOTEBOOK = resolve(process.env.SS_NOTEBOOK ?? join(ROOT, "lopebooks/notebooks/soundscript.html"));
export const CACHE = join(import.meta.dir, "soundscript/.scratch/nb");
export const RUNTIME = "@tomlarkworthy/soundscript-runtime", CHECKER = "@tomlarkworthy/soundscript-checker", SPEC = "@tomlarkworthy/soundscript-spec";

// SS_MODULES: module id -> file
export const OVERRIDES: ReadonlyMap<string, string> = new Map(
  (process.env.SS_MODULES ?? "").split(",").filter(Boolean).map((p) => {
    const f = resolve(p), owner = basename(dirname(f));
    if (!owner.startsWith("@") || !f.endsWith(".js")) throw new Error(`SS_MODULES: ${p} is not modules/@<owner>/<name>.js`);
    if (!existsSync(f)) throw new Error(`SS_MODULES: no file ${p}`);
    return [`${owner}/${basename(f, ".js")}`, f];
  }),
);

type Block = { attrs: string; content: string };
let read: Map<string, Block> | null = null;
const notebookBlocks = (): Map<string, Block> => (read ??= new Map(blocks(readFileSync(NOTEBOOK, "utf8")).map((b) => [b.id, b])));
const attr = (attrs: string, k: string) => attrs.split(/\s+/).find((a) => a.startsWith(`${k}="`))?.slice(k.length + 2, -1) ?? null;

// a module's define text: the override's, else the notebook's block
export function moduleText(id: string): string {
  const o = OVERRIDES.get(id);
  if (o) return readFileSync(o, "utf8");
  const b = notebookBlocks().get(id);
  if (!b) throw new Error(`${NOTEBOOK} has no block ${id}`);
  return b.content;
}
// a file attachment block, as window.lopecode.contentSync answers it
export function contentSync(id: string): { status: number; mime?: string; bytes?: Uint8Array } {
  const b = notebookBlocks().get(id);
  if (!b) return { status: 404 };
  const bytes = attr(b.attrs, "data-encoding") === "base64" ? Buffer.from(b.content.replace(/\s/g, ""), "base64") : new TextEncoder().encode(b.content);
  return { status: 200, mime: attr(b.attrs, "data-mime") ?? "application/octet-stream", bytes: new Uint8Array(bytes) };
}
// the module ids SoundScript owns (bun-verify's OWN), in the notebook's order
export const ssModules = (): string[] => [...notebookBlocks().keys()].filter((id) => /^@tomlarkworthy\/(soundscript(-[a-z-]+)?|raw-cells)$/.test(id) && attr(notebookBlocks().get(id)!.attrs, "data-mime") === "application/javascript");

export const hashOf = (...parts: (string | Uint8Array)[]) => { const h = createHash("sha256"); for (const p of parts) h.update(p).update("\0"); return h.digest("hex").slice(0, 16); };
const atomic = (f: string, text: string) => { mkdirSync(dirname(f), { recursive: true }); writeFileSync(`${f}.${process.pid}.tmp`, text); renameSync(`${f}.${process.pid}.tmp`, f); };
// a file holding the module's text, to import(); named by the text's hash
export function moduleFile(id: string): string {
  const t = moduleText(id), f = join(CACHE, "mods", `${id.replace("/", "_")}-${hashOf(t)}.js`);
  if (!existsSync(f)) atomic(f, t);
  return f;
}
// the notebook with every override spliced in place of its block (bun-verify and a boot read a whole notebook)
export function notebookFile(): string {
  if (!OVERRIDES.size) return NOTEBOOK;
  let html = readFileSync(NOTEBOOK, "utf8");
  const spans = blocks(html).filter((b) => OVERRIDES.has(b.id)).sort((a, b) => b.start - a.start);
  for (const id of OVERRIDES.keys()) if (!spans.some((s) => s.id === id)) throw new Error(`SS_MODULES: ${NOTEBOOK} has no block ${id}`);
  for (const s of spans) { const block = html.slice(s.start, s.end), open = block.slice(0, block.indexOf(">") + 1); html = html.slice(0, s.start) + `${open}\n${moduleText(s.id)}\n</script>` + html.slice(s.end); }
  const f = join(CACHE, `notebook-${hashOf(html)}.html`);
  if (!existsSync(f)) atomic(f, html);
  return f;
}

// The variables a module's define() makes, read from its text: $def(pid, name, inputs, fn) and main.define(name, inputs,
// fn); an import (inputs "module X", "@variable"; v.import("y", ...)) has from. order is the define order, the page's.
export type Def = { name: string | null; inputs: string[]; pid: string | null; from: { module: string; name: string } | null; definition: string };
export function defsOf(text: string): Def[] {
  const ast: any = acorn.parse(text, { ecmaVersion: "latest", sourceType: "module" });
  const fn = ast.body.find((s: any) => s.type === "ExportDefaultDeclaration")?.declaration;
  if (!fn?.body) throw new Error("nb.ts: the module has no export default function define");
  const str = (n: any) => (n?.type === "Literal" && typeof n.value === "string" ? n.value : null);
  const strs = (n: any) => (n?.type === "ArrayExpression" ? n.elements.map(str) : []);
  // a definition named by an identifier is the text of that top-level const's function
  const consts = new Map<string, string>();
  for (const s of ast.body) if (s.type === "VariableDeclaration") for (const d of s.declarations) if (d.id.type === "Identifier" && d.init) consts.set(d.id.name, text.slice(d.init.start, d.init.end));
  const defText = (n: any) => (n.type === "Identifier" && consts.has(n.name) ? consts.get(n.name)! : text.slice(n.start, n.end));
  const out: Def[] = [];
  for (const st of fn.body.body) {
    const e = st.type === "ExpressionStatement" ? st.expression : null;
    if (e?.type !== "CallExpression") continue;
    const callee = e.callee, a = e.arguments;
    if (callee.type === "Identifier" && callee.name === "$def") { out.push({ name: str(a[1]), inputs: strs(a[2]), pid: str(a[0]), from: null, definition: defText(a[3]) }); continue; }
    if (callee.type !== "MemberExpression" || callee.property.name !== "define" || a.length < 2) continue;
    const [name, inputs, body] = a.length >= 3 ? [str(a[0]), strs(a[1]), a[2]] : [null, strs(a[0]), a[1]];
    let from: Def["from"] = null;
    if (inputs.length === 2 && inputs[0]?.startsWith("module ") && inputs[1] === "@variable") {
      const call = body.body?.type === "CallExpression" ? body.body : null;
      const imported = call?.callee.type === "MemberExpression" && call.callee.property.name === "import" ? str(call.arguments[0]) : null;
      if (imported) from = { module: inputs[0].slice(7), name: imported };
    }
    out.push({ name, inputs, pid: null, from, definition: defText(body) });
  }
  return out;
}

// What a boot of the notebook says of its SoundScript modules (nb-page.ts, about 30 s, run once per notebook text and
// kept in CACHE): each module's SoundScript cells as the page's own decompile gives them, and whether each recompiles to
// its stored definition and inputs.
export type PageCell = { key: string; text: string; pid: string | null; names: string[]; same: boolean; why: string | null };
export type PageModule = { cells: PageCell[]; states: Record<string, string> };
export type Page = { notebook: string; modules: Record<string, PageModule> };
let page: Page | null = null;
export function pageCells(): Page {
  if (page) return page;
  const nb = notebookFile(), tool = join(import.meta.dir, "nb-page.ts");
  const f = join(CACHE, `page-${hashOf(readFileSync(nb), readFileSync(tool))}.json`);
  if (!existsSync(f)) {
    const r = Bun.spawnSync(["bun", tool, nb, f], { stdin: "ignore", stdout: "pipe", stderr: "pipe" });
    if (r.exitCode !== 0 || !existsSync(f)) throw new Error(`nb-page.ts failed (exit ${r.exitCode}): ${(r.stdout.toString() + r.stderr.toString()).slice(-3000)}`);
  }
  return (page = JSON.parse(readFileSync(f, "utf8")));
}

// a cell's definition as a function, made from its text, and its inputs: the caller gives the inputs (a cell that takes
// none is its value when called)
export function definitionOf(id: string, name: string): { inputs: string[]; fn: (...inputs: any[]) => any } {
  const d = defsOf(moduleText(id)).find((x) => x.name === name && !x.from);
  if (!d) throw new Error(`${id} has no cell ${name}`);
  return { inputs: d.inputs, fn: new Function(`return (${d.definition});`)() };
}
