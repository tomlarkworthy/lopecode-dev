// bun tools/lang-experiment/nb/unused.ts <module.js>: each holder function's parameters that its body never reads
// (on the AST: an Identifier in a reading position, not a property key or a member's property)
import * as acorn from "acorn";
const src = await Bun.file(process.argv[2]).text();
const ast: any = acorn.parse(src, { ecmaVersion: "latest", sourceType: "module" });
const reads = (n: any, out: Set<string>, parent: any = null, key = "") => {
  if (!n || typeof n.type !== "string") return;
  if (n.type === "Identifier") { if (!(parent?.type === "MemberExpression" && key === "property" && !parent.computed) && !(parent?.type === "Property" && key === "key" && !parent.computed && !parent.shorthand)) out.add(n.name); return; }
  for (const k of Object.keys(n)) { const c = n[k]; if (Array.isArray(c)) for (const x of c) reads(x, out, n, k); else if (c && typeof c.type === "string") reads(c, out, n, k); }
};
for (const st of ast.body) if (st.type === "VariableDeclaration") for (const d of st.declarations) {
  const f = d.init; if (!f || !/Function/.test(f.type)) continue;
  const used = new Set<string>(); reads(f.body, used);
  const un = f.params.filter((p: any) => p.type === "Identifier" && !used.has(p.name)).map((p: any) => p.name);
  if (un.length) console.log(`${d.id.name} ${f.id?.name ?? ""}: ${un.join(", ")}`);
}
