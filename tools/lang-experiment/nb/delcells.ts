// bun tools/lang-experiment/nb/delcells.ts <module.js> name...: deletes each named cell, its holder declaration (by its
// AST range) and its $def line; refuses a name that another remaining cell takes as an input
import * as acorn from "acorn";
const [path, ...names] = process.argv.slice(2);
let src = await Bun.file(path).text();
const ast: any = acorn.parse(src, { ecmaVersion: "latest", sourceType: "module" });
const defs = new Map<string, { pid: string; ins: string[]; start: number; end: number }>();
const walk = (n: any, f: (n: any) => void) => { if (!n || typeof n.type !== "string") return; f(n); for (const k of Object.keys(n)) { const c = n[k]; if (Array.isArray(c)) c.forEach((x) => walk(x, f)); else if (c && typeof c.type === "string") walk(c, f); } };
walk(ast, (n) => { if (n.type === "CallExpression" && n.callee.type === "Identifier" && n.callee.name === "$def" && n.arguments[1]?.type === "Literal" && typeof n.arguments[1].value === "string") {
  const s = src.lastIndexOf("\n", n.start) + 1, e = src.indexOf("\n", n.end) + 1;
  defs.set(n.arguments[1].value, { pid: n.arguments[0].value, ins: n.arguments[2].elements.map((x: any) => x.value), start: s, end: e }); } });
const gone = new Set(names);
for (const n of names) if (!defs.has(n)) throw new Error(`no cell ${n}`);
for (const [n, d] of defs) if (!gone.has(n)) for (const i of d.ins) if (gone.has(i)) throw new Error(`${n} reads ${i}`);
const cuts: [number, number][] = [];
for (const n of names) {
  const d = defs.get(n)!; cuts.push([d.start, d.end]);
  const decl = ast.body.find((s: any) => s.type === "VariableDeclaration" && s.declarations.some((x: any) => x.id.name === d.pid));
  if (!decl) throw new Error(`no holder ${d.pid}`);
  cuts.push([decl.start, src[decl.end] === "\n" ? decl.end + 1 : decl.end]);
}
for (const [s, e] of cuts.sort((a, b) => b[0] - a[0])) src = src.slice(0, s) + src.slice(e);
acorn.parse(src, { ecmaVersion: "latest", sourceType: "module" });
await Bun.write(path, src);
console.log(`deleted ${names.length} cells`);
