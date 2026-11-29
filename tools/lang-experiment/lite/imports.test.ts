// bun lite/imports.test.ts: every name a .ts file of lite/ (or a top-level .ts file of the experiment) imports from a
// relative .ts file is exported by that file, on the AST (acorn with acorn-typescript); `export *` and
// `export {} from` are followed. A cell file imports the values of other cells from the linker files (types.ts,
// runtime-ss.ts, ...), which declare them for tsc; this keeps those declarations complete. Files acorn-typescript
// cannot parse are named in the output and not checked.
import * as acorn from "acorn";
import { tsPlugin } from "@sveltejs/acorn-typescript";
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, dirname, resolve, relative } from "node:path";

const LITE = import.meta.dir, ROOT = resolve(LITE, "..");
const P = (acorn.Parser as any).extend(tsPlugin());
const files: string[] = readdirSync(ROOT).filter((f) => /\.tsx?$/.test(f)).map((f) => join(ROOT, f));
const walk = (d: string) => { for (const f of readdirSync(d)) { if (f === "node_modules" || f.startsWith(".")) continue; const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (/\.tsx?$/.test(f)) files.push(p); } };
walk(LITE);
const asts = new Map<string, any>();
const ast = (f: string) => {
  if (!asts.has(f)) { try { asts.set(f, P.parse(readFileSync(f, "utf8"), { ecmaVersion: "latest", sourceType: "module", locations: true })); } catch { asts.set(f, null); } }
  return asts.get(f);
};
const target = (from: string, spec: string) => { const p = resolve(dirname(from), spec); return existsSync(p) && /\.tsx?$/.test(p) ? p : null; };
const patNames = (p: any): string[] => p.type === "Identifier" ? [p.name] : p.type === "ObjectPattern" ? p.properties.flatMap((q: any) => patNames(q.value ?? q.argument))
  : p.type === "ArrayPattern" ? p.elements.filter(Boolean).flatMap(patNames) : p.type === "RestElement" ? patNames(p.argument) : p.type === "AssignmentPattern" ? patNames(p.left) : [];
// a file's export names, or null when it (or a file it re-exports) does not parse
const cache = new Map<string, Set<string> | null>();
function exportsOf(f: string, seen = new Set<string>()): Set<string> | null {
  if (cache.has(f)) return cache.get(f)!;
  if (seen.has(f)) return new Set();
  seen.add(f);
  const a = ast(f);
  if (!a) return null;
  const out = new Set<string>();
  for (const s of a.body) {
    if (s.type === "ExportNamedDeclaration") {
      const d = s.declaration;
      if (d?.type === "VariableDeclaration") d.declarations.forEach((x: any) => patNames(x.id).forEach((n) => out.add(n)));
      else if (d?.id?.name) out.add(d.id.name);
      for (const sp of s.specifiers ?? []) out.add(sp.exported.name ?? sp.exported.value);
    } else if (s.type === "ExportAllDeclaration") {
      if (s.exported) { out.add(s.exported.name); continue; }
      const t = s.source.value.startsWith(".") ? target(f, s.source.value) : null;
      const e = t ? exportsOf(t, seen) : null;
      if (!e) return null;
      e.forEach((n) => out.add(n));
    } else if (s.type === "ExportDefaultDeclaration") out.add("default");
  }
  cache.set(f, out);
  return out;
}
const missing: string[] = [];
let checked = 0;
for (const f of files) {
  for (const s of ast(f)?.body ?? []) {
    if (!(s.type === "ImportDeclaration" || (s.type === "ExportNamedDeclaration" && s.source)) || !s.source.value.startsWith(".")) continue;
    const t = target(f, s.source.value), ex = t ? exportsOf(t) : null;
    if (!ex) continue;
    for (const sp of s.specifiers ?? []) {
      const name = s.type === "ImportDeclaration" ? (sp.type === "ImportSpecifier" ? sp.imported.name ?? sp.imported.value : null) : sp.local.name ?? sp.local.value;
      if (name === null) continue;
      checked++;
      if (!ex.has(name)) missing.push(`${relative(ROOT, f)}:${s.loc.start.line}: ${name} from ${s.source.value}`);
    }
  }
}
const unparsed = [...asts].filter(([, v]) => v === null).map(([k]) => relative(ROOT, k));
for (const m of missing) console.log(`  ${m}`);
console.log(`${missing.length ? "FAIL" : "pass"} ${files.length} files, ${checked} imported names, ${missing.length} not exported; not parsed (not checked): ${unparsed.join(", ")}`);
process.exit(missing.length ? 1 : 0);
