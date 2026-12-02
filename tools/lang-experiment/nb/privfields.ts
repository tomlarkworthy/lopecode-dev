// bun tools/lang-experiment/nb/privfields.ts <module.js> [--cells]: reads of private Runtime fields (a non-computed
// member property whose name starts with "_"), per holder function, on the AST; test_* cells counted apart
import * as acorn from "acorn";
const src = await Bun.file(process.argv[2]).text();
const ast: any = acorn.parse(src, { ecmaVersion: "latest", sourceType: "module" });
const count = (n: any, by: Map<string, number>) => {
  if (!n || typeof n.type !== "string") return;
  if (n.type === "MemberExpression" && !n.computed && n.property.type === "Identifier" && n.property.name.startsWith("_")) by.set(n.property.name, (by.get(n.property.name) ?? 0) + 1);
  for (const k of Object.keys(n)) { const c = n[k]; if (Array.isArray(c)) for (const x of c) count(x, by); else if (c && typeof c.type === "string") count(c, by); }
};
let cells = 0, tests = 0; const fields = new Map<string, number>(), rows: [string, number][] = [];
for (const st of ast.body) if (st.type === "VariableDeclaration") for (const d of st.declarations) {
  const f = d.init; if (!f || !/Function/.test(f.type)) continue;
  const by = new Map<string, number>(); count(f.body, by);
  const n = [...by.values()].reduce((a, b) => a + b, 0), name = f.id?.name ?? d.id.name;
  if (/^_test_/.test(name)) tests += n; else { cells += n; for (const [k, v] of by) fields.set(k, (fields.get(k) ?? 0) + v); }
  if (n) rows.push([name, n]);
}
console.log(`non-test cells ${cells}, test cells ${tests}; ${[...fields].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(", ")}`);
if (process.argv.includes("--cells")) for (const [n, k] of rows.sort((a, b) => b[1] - a[1])) console.log(`  ${n} ${k}`);
