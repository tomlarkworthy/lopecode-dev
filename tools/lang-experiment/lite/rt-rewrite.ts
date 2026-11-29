// bun lite/rt-rewrite.ts [--write] [--check]: moves every value import of a cell file (a file whose declarations are
// cells, ts-cells.ts reachable()) to the Runtime loader. `import { a, b as c } from "./core.ts"` becomes
// `const { a, b: c } = await rtCells();` after the imports, with `import { cells as rtCells } from ".../rt.ts"`; type
// specifiers stay as `import type`; a side-effect import of a cell file goes; a namespace import, or `await import()`,
// of a TypeScript cell file becomes the record of every cell; `export { a } from` a cell file becomes `export const`
// (or `export { a }` of the binding the file imports); a section's file list (IX_FILES, ...) comes from cell-files.ts.
// What it does not rewrite is listed as HAND and left: a linker helper (link, linkAcorn, ..., MD_GIVEN), a namespace
// of a .ss.ts section or a linker file, a namespace used other than as NS.member, `export *` of a cell file.
// Re-runnable: a rewritten file has no cell import left, and a second run reuses its rtCells import. The files: lite/
// (not the cell files, the loader, the bundle entries or .scratch/; frozen/ too), run.ts, survey/, port-editor5/,
// horde/, and the files (of selfhost/, ojs-roundtrip/) those import; the rest of selfhost/ is left. --check: exit 1 if a value import of a cell file remains (the gate), or a file that
// imports one does not parse. Parsed with lite/parse.ts, on the tree.
import { Glob } from "bun";
import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve, dirname, relative } from "node:path";
import { parse } from "./parse.ts";
import { reachable, BOOTSTRAP } from "./soundscript/ts-cells.ts";

const LITE = import.meta.dir, ROOT = resolve(LITE, "..");
const LOADER = ["rt.ts", "rt-stage0.ts", "rt-compile.ts", "rt-rewrite.ts", "soundscript/ts-cells.ts", "cell-files.ts"].map((f) => join(LITE, f));
// browser bundle entries: Bun.build bundles them, so they cannot await the loader
const BUNDLED = ["browser/entry.ts", "../horde/lite-pool-entry.ts"].map((f) => resolve(LITE, f));
// entry.ts lists the keys of ss; ts-cells.ts reads its tree and nothing runs it
BUNDLED.push(join(LITE, "soundscript/entry.ts"));
const CELL = new Set([...reachable().map((f) => join(LITE, f)), join(LITE, "link.ts")].filter((f) => !LOADER.includes(f)));
// names the linker files made that are not cells: each use is a hand edit (rt.ts cellsWith)
const HELPERS = new Set(["link", "Linked", "linkShape", "linkAcorn", "linkIx", "linkMd", "linkRg", "linkCp", "linkTc", "TcLinked", "firstParamShape", "parseTreeShape", "parsePartsShape", "crossedShell", "GIVEN", "MD_GIVEN", "IX_CELLS", "OW_CELLS", "MD_CELLS", "RG_CELLS", "CP_CELLS", "TC_CELLS"]);
// the sections' file lists: data in cell-files.ts, imported from there
const FILE_LISTS = new Set(["IX_FILES", "OW_FILES", "MD_FILES", "RG_FILES", "CP_FILES", "TC_FILES"]);
// the files that linked cells for bun: a namespace of one holds helpers as well as cells, so it is a hand edit
const LINKERS = new Set(BOOTSTRAP.map((f) => join(LITE, f)).concat(join(LITE, "link.ts")));
// the identifiers of a tree, each with its parent (for the uses of a namespace binding)
function* idents(n: any, parent: any = null): Generator<[any, any]> {
  if (!n || typeof n.type !== "string") return;
  if (n.type === "Identifier") yield [n, parent];
  for (const k of Object.keys(n)) {
    if (k === "type" || k === "loc") continue;
    const v = n[k];
    if (Array.isArray(v)) for (const x of v) yield* idents(x, n);
    else if (v && typeof v === "object") yield* idents(v, n);
  }
}

const write = process.argv.includes("--write"), check = process.argv.includes("--check");
const files = ["lite/**/*.ts", "lite/**/*.tsx", "run.ts", "survey/**/*.ts", "port-editor5/**/*.ts", "port-editor5/**/*.tsx", "horde/**/*.ts"].flatMap((g) => [...new Glob(g).scanSync({ cwd: ROOT, absolute: true })])
  .filter((f) => !/\/node_modules\/|\/\.scratch\//.test(f) && !CELL.has(f) && !LOADER.includes(f) && !BUNDLED.includes(f));
// and the other files of this directory the scanned files import (selfhost/ attack programs and corpora, ojs-roundtrip/
// the lite tests load), found by Bun's import scan; the rest of selfhost/ is left
{
  const seen = new Set(files);
  for (let i = 0; i < files.length; i++) {
    for (const x of new Bun.Transpiler({ loader: files[i].endsWith("x") ? "tsx" : "ts" }).scanImports(readFileSync(files[i], "utf8"))) {
      const t = x.path.startsWith(".") ? resolve(dirname(files[i]), x.path) : null;
      if (t && t.startsWith(ROOT + "/") && !/\/node_modules\//.test(t) && /\.tsx?$/.test(t) && !seen.has(t) && !CELL.has(t) && !LOADER.includes(t) && !BUNDLED.includes(t)) { seen.add(t); files.push(t); }
    }
  }
  files.sort();
}
const hand: string[] = [], remaining: string[] = [], unparsed: string[] = [];
let changed = 0, rewritten = 0;
const src = (s: string, n: any) => s.slice(n.start, n.end);
// a statement cut with the line break after it
const cutEnd = (text: string, n: any) => n.end + (text[n.end] === "\n" ? 1 : 0);
// a type specifier's text without its type keyword, from its names
const spec = (x: any, a: any, b: any) => (a.name === b.name ? a.name : `${a.name} as ${b.name}`);
for (const f of files) {
  const text = readFileSync(f, "utf8");
  let P: any;
  const rel = relative(ROOT, f);
  try { P = parse(text, f.endsWith("x")); } catch (e) {
    // a file parse.ts cannot read fails the gate only if Bun's scan finds a cell file among its imports
    const scan = new Bun.Transpiler({ loader: f.endsWith("x") ? "tsx" : "ts" }).scanImports(text);
    if (scan.some((i) => i.path.startsWith(".") && CELL.has(resolve(dirname(f), i.path)))) unparsed.push(`${rel}: ${(e as Error).message}`);
    continue;
  }
  const body: any[] = P.program.body;
  // a dynamic import() of a TypeScript cell file becomes a call of the loader (its value the record of every cell); of a
  // section or a linker file it is listed
  const dynamic: any[] = [];
  const dyn = (n: any): void => {
    if (!n || typeof n.type !== "string") return;
    if (n.type === "ImportExpression" && n.source?.type === "Literal" && typeof n.source.value === "string" && n.source.value.startsWith(".") && CELL.has(resolve(dirname(f), n.source.value))) {
      const t = resolve(dirname(f), n.source.value);
      if (t.endsWith(".ss.ts") || LINKERS.has(t)) { hand.push(`${rel}: import(${n.source.value})`); remaining.push(`${rel}: ${n.source.value}`); }
      else dynamic.push(n);
    }
    for (const k of Object.keys(n)) { const v = n[k]; if (k !== "loc" && v && typeof v === "object") (Array.isArray(v) ? v : [v]).forEach(dyn); }
  };
  dyn(P.program);
  // a namespace binding used other than as NS.member sees every cell, not the file's exports
  const plainUse = (local: string) => [...idents(P.program)].some(([id, par]) => id.name === local && !(par?.type === "MemberExpression" && par.object === id && !par.computed) && par?.type !== "ImportNamespaceSpecifier" && !(par?.type?.startsWith("TS")));
  const helperUse = (local: string) => [...idents(P.program)].some(([id, par]) => par?.type === "MemberExpression" && par.object.type === "Identifier" && par.object.name === local && par.property === id && HELPERS.has(id.name));
  const target = (s: any) => (s.source && s.source.value.startsWith(".") ? resolve(dirname(f), s.source.value) : null);
  const top = new Set<string>();
  for (const s of body) {
    if (s.type === "ImportDeclaration") for (const sp of s.specifiers) top.add(sp.local.name);
    const d = s.type === "ExportNamedDeclaration" ? s.declaration : s;
    if (d?.type === "VariableDeclaration") for (const x of d.declarations) if (x.id.type === "Identifier") top.add(x.id.name);
    if ((d?.type === "FunctionDeclaration" || d?.type === "ClassDeclaration") && d.id) top.add(d.id.name);
  }
  const rtImport = body.find((s) => s.type === "ImportDeclaration" && target(s) === join(LITE, "rt.ts") && s.specifiers.some((x: any) => x.imported?.name === "cells"));
  let loader = rtImport ? rtImport.specifiers.find((x: any) => x.imported?.name === "cells").local.name : "rtCells";
  while (!rtImport && top.has(loader)) loader += "_";
  const edits: { at: number; end: number; text: string }[] = [];
  const names: string[] = [], namespaces: string[] = [], exportsOut: string[] = [], lists: string[] = [];
  for (const s of body) {
    const t = target(s);
    if (!t || !CELL.has(t)) continue;
    const isSs = t.endsWith(".ss.ts"), from = JSON.stringify(s.source.value);
    if (s.type === "ImportDeclaration") {
      if (s.importKind === "type") continue;
      if (s.specifiers.length === 0) { edits.push({ at: s.start, end: cutEnd(text, s), text: "" }); continue; }
      const types = s.specifiers.filter((x: any) => x.importKind === "type");
      const values = s.specifiers.filter((x: any) => x.importKind !== "type");
      if (!values.length) continue;
      const bad = values.filter((x: any) => x.type !== "ImportSpecifier" ? (x.type !== "ImportNamespaceSpecifier" || isSs || LINKERS.has(t) || plainUse(x.local.name) || helperUse(x.local.name)) : HELPERS.has(x.imported.name));
      if (bad.length) { hand.push(`${rel}: ${src(text, s).replace(/\s+/g, " ")}`); remaining.push(`${rel}: ${relative(LITE, t)}`); continue; }
      for (const x of values) {
        if (x.type === "ImportSpecifier" && FILE_LISTS.has(x.imported.name)) lists.push(spec(x, x.imported, x.local));
        else if (x.type === "ImportNamespaceSpecifier") namespaces.push(x.local.name);
        else names.push(x.imported.name === x.local.name ? x.local.name : `${x.imported.name}: ${x.local.name}`);
      }
      edits.push({ at: s.start, end: types.length ? s.end : cutEnd(text, s), text: types.length ? `import type { ${types.map((x: any) => spec(x, x.imported, x.local)).join(", ")} } from ${from};` : "" });
    } else if (s.type === "ExportAllDeclaration") {
      if (s.exportKind === "type") continue;
      hand.push(`${rel}: ${src(text, s)}`); remaining.push(`${rel}: ${relative(LITE, t)}`);
    } else if (s.type === "ExportNamedDeclaration" && s.exportKind !== "type") {
      const types = s.specifiers.filter((x: any) => x.exportKind === "type");
      const values = s.specifiers.filter((x: any) => x.exportKind !== "type");
      if (!values.length) continue;
      if (values.some((x: any) => HELPERS.has(x.local.name) || FILE_LISTS.has(x.local.name))) { hand.push(`${rel}: ${src(text, s).replace(/\s+/g, " ")}`); remaining.push(`${rel}: ${relative(LITE, t)}`); continue; }
      for (const x of values) exportsOut.push(x.local.name === x.exported.name ? x.local.name : `${x.local.name}: ${x.exported.name}`);
      edits.push({ at: s.start, end: types.length ? s.end : cutEnd(text, s), text: types.length ? `export type { ${types.map((x: any) => spec(x, x.local, x.exported)).join(", ")} } from ${from};` : "" });
    }
  }
  for (const n of dynamic) edits.push({ at: n.start, end: n.end, text: `${loader}()` });
  if (!edits.length) continue;
  rewritten += edits.length;
  const relOf = (to: string) => { const r = relative(dirname(f), join(LITE, to)); return JSON.stringify(r.startsWith(".") ? r : "./" + r); };
  const bound = new Set(names.map((n) => n.split(": ").pop()!));
  const wantsRt = names.length + namespaces.length + exportsOut.length + dynamic.length > 0;
  const lines = [
    ...(lists.length ? [`import { ${lists.join(", ")} } from ${relOf("cell-files.ts")};`] : []),
    ...(rtImport || !wantsRt ? [] : [`import { cells as ${loader} } from ${relOf("rt.ts")};`]),
    ...(names.length ? [`const { ${names.join(", ")} } = await ${loader}();`] : []),
    ...namespaces.map((n) => `const ${n} = await ${loader}();`),
    // a re-exported name the file also imports is exported as the binding the import made
    ...(exportsOut.filter((e) => bound.has(e.split(": ")[0])).length ? [`export { ${exportsOut.filter((e) => bound.has(e.split(": ")[0])).map((e) => e.replace(": ", " as ")).join(", ")} };`] : []),
    ...(exportsOut.filter((e) => !bound.has(e.split(": ")[0])).length ? [`export const { ${exportsOut.filter((e) => !bound.has(e.split(": ")[0])).join(", ")} } = await ${loader}();`] : []),
  ];
  // after the imports the file opens with, before its first other statement (a later import is hoisted, a statement
  // is not); the rewritten imports are cut where they stand
  const firstOther = body.findIndex((s) => s.type !== "ImportDeclaration");
  const lead = firstOther < 0 ? body : body.slice(0, firstOther);
  const at = lead.length ? cutEnd(text, lead[lead.length - 1]) : body.length ? body[0].start : 0;
  edits.push({ at, end: at, text: lines.join("\n") + "\n" });
  let out = text;
  for (const e of edits.sort((a, b) => b.at - a.at || (a.end === a.at ? 1 : -1))) out = out.slice(0, e.at) + e.text + out.slice(e.end);
  changed++;
  if (write) writeFileSync(f, out);
}
for (const u of unparsed) console.log(`  UNPARSED ${u}`);
console.log(`rt-rewrite: ${files.length} files scanned, ${unparsed.length} unparsed, ${changed} files ${write ? "rewritten" : "to rewrite"}, ${rewritten} statements; ${hand.length} HAND`);
for (const h of hand) console.log(`  HAND ${h}`);
if (check) {
  console.log(remaining.length || changed ? `gate: ${remaining.length + (write ? 0 : rewritten)} value imports of cell files remain` : "gate: 0 value imports of cell files outside the loader");
  console.log(`gate: not scanned (bundle entries, the loader): ${[...BUNDLED, ...LOADER].map((f) => relative(ROOT, f)).join(", ")}`);
  process.exit(remaining.length || unparsed.length || (!write && changed) ? 1 : 0);
}
