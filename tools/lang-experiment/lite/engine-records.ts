// stage 5 (a prototype): the records (moduleRecordOf) of the built SoundScript modules from their exporter text: each cell found on the AST
// ($def calls; a SoundScript cell has a {lang:"ss"} comment), every JavaScript cell vouched for. faces: for named
// cells of a module, a SoundScript declaration of their types (a typed face of a vouched JavaScript cell), checked as
// SoundScript; their inputs stay the built ones
import * as acorn from "acorn";
import { readFileSync } from "node:fs";
import { join } from "node:path";

export type Cell = { name: string | null; inputs: string[]; ss: boolean; vouched: boolean };
export type Parsed = { cells: Cell[]; imports: { local: string; from: string; remote: string }[] };
export function parse(text: string): Parsed {
  const comments: { start: number; end: number; value: string }[] = [];
  const ast = acorn.parse(text, { ecmaVersion: "latest", sourceType: "module", onComment: (_b: boolean, value: string, start: number, end: number) => comments.push({ start, end, value }) }) as any;
  const fns = new Map<string, [number, number]>();
  const defs: { id: string; name: string | null; deps: string[] }[] = [];
  const imports: Parsed["imports"] = [];
  const walk = (n: any) => {
    if (!n || typeof n.type !== "string") return;
    if (n.type === "VariableDeclarator" && n.id.type === "Identifier" && n.init && (n.init.type === "FunctionExpression" || n.init.type === "ArrowFunctionExpression")) fns.set(n.id.name, [n.init.start, n.init.end]);
    if (n.type === "CallExpression") {
      const c = n.callee, a = n.arguments;
      if (c.type === "Identifier" && c.name === "$def") defs.push({ id: a[0].value, name: a[1].type === "Literal" ? a[1].value : null, deps: a[2].elements.map((e: any) => e.value) });
      if (c.type === "MemberExpression" && c.property.name === "define" && a[0]?.type === "Literal" && a[1]?.type === "ArrayExpression" && a[1].elements.some((e: any) => e.value === "@variable")) {
        const from = String(a[1].elements[0].value).slice("module ".length);
        imports.push({ local: a[0].value, from, remote: a[2].body.arguments[0].value });
      }
    }
    for (const k in n) { const v = n[k]; if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === "object") walk(v); }
  };
  walk(ast);
  const ssAt = (r: [number, number] | undefined) => !!r && comments.some((x) => x.start >= r[0] && x.end <= r[1] && x.value === '{lang:"ss"}');
  // the first comment inside the definition (vouchedOf reads a definition text the same way)
  const firstIn = (r: [number, number] | undefined) => (r ? comments.find((x) => x.start >= r[0] && x.end <= r[1])?.value ?? null : null);
  return { cells: defs.map((d) => ({ name: d.name, inputs: d.deps, ss: ssAt(fns.get(d.id)), vouched: firstIn(fns.get(d.id)) === "* pure " })), imports };
}

// all: every JavaScript cell vouched for (stage 5's prototype rule), else only a cell marked /** pure */
export function recordsOf(C: any, dir: string, faces: Record<string, string | { cells: string; shell: string }> = {}, all = false) {
  const IN: Record<string, string> = C.inputsIn(false);
  const capOf = new Map(["compile", "pool"].map((c) => [IN[c] ?? c, c]));
  const recs = new Map<string, any>(), parsedOf = new Map<string, Parsed>();
  const recordOf = (module: string): any => {
    if (recs.has(module)) return recs.get(module);
    let text: string;
    try { text = readFileSync(join(dir, `${module.split("/")[1]}.js`), "utf8"); }
    catch { const r = { name: module, cells: [], move: ["not read"], moveOf: [], dom: [], gen: [], key: "" }; recs.set(module, r); return r; }
    const parsed = parse(text);
    parsedOf.set(module, parsed);
    const imports = parsed.imports.map((i) => ({ local: i.local, from: recordOf(i.from), cell: i.remote }));
    const f = faces[module];
    const face = f ? C.checkSources(typeof f === "string" ? { cells: f, tsx: true } : { cells: f.cells, tsx: true, shell: f.shell }) : null;
    const faced = new Set(face ? [...face.exports.types.keys()] : []);
    const ss = parsed.cells.filter((c) => c.ss && c.name && !faced.has(c.name)), js = parsed.cells.filter((c) => !c.ss && !(c.name && faced.has(c.name)));
    const types = new Map<string, any>([...ss.map((c): [string, any] => [c.name!, { status: "ok", t: null, dom: false }]), ...(face ? [...face.exports.types] : [])]);
    const depsOf = new Map(parsed.cells.map((c) => [c.name, c.inputs]));
    // the compiled cell's inputs as the Runtime resolves them, and a page capability's source name beside its own
    const inputs = new Map([...ss.map((c) => c.name!), ...faced].map((n) => [n, (depsOf.get(n) ?? []).flatMap((i) => (capOf.has(i) ? [i, capOf.get(i)!] : [i]))]));
    const shell = js.map((c, i) => ({ name: c.name ?? `(unnamed ${i})`, inputs: c.inputs, vouched: all || c.vouched }));
    const rec = C.moduleRecordOf(module, types, face ? face.exports.decls : new Map(), inputs, shell, imports);
    recs.set(module, rec);
    return rec;
  };
  return { recordOf, parsedOf, recs };
}
// the face of the checker's lint cells: lint-face.ss.ts, each cell without its leading export (its first token),
// with lint.ts its shell, as the build checks that section (engine-run.test.ts and build.ts's lint page)
export function checkerLintFace(C: any): { cells: string; shell: string } {
  const dir = join(import.meta.dir, "stdlib");
  const unexport = (t: string) => { const it = acorn.tokenizer(t, { ecmaVersion: "latest" }); return it.getToken().type === acorn.tokTypes._export ? t.slice(it.getToken().start) : t; };
  return { cells: C.splitCells(readFileSync(join(dir, "lint-face.ss.ts"), "utf8"), true).map(unexport).join("\n\n"), shell: readFileSync(join(dir, "lint.ts"), "utf8") };
}
