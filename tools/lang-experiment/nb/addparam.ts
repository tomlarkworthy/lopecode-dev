// bun tools/lang-experiment/nb/addparam.ts <module.js> <name>: in each SoundScript cell whose body reads name but does
// not take it, adds name as the last parameter of the cell's outer arrow and the last argument of its call
import * as acorn from "acorn";
const [path, name] = process.argv.slice(2);
let src = await Bun.file(path).text();
const ast: any = acorn.parse(src, { ecmaVersion: "latest", sourceType: "module" });
const edits: [number, string][] = []; const cells: string[] = [];
const walk = (n: any, f: (n: any) => boolean | void) => { if (!n || typeof n.type !== "string") return; if (f(n) === false) return; for (const k of Object.keys(n)) { const c = n[k]; if (Array.isArray(c)) c.forEach((x) => walk(x, f)); else if (c && typeof c.type === "string") walk(c, f); } };
for (const st of ast.body) if (st.type === "VariableDeclaration") for (const d of st.declarations) {
  const h = d.init; if (!h || !/Function/.test(h.type) || h.id?.name === `_${name}`) continue;
  // the IIFE inside ss_out.cell(() => (OUTER)(args), "name", 1)
  let iife: any = null;
  walk(h.body, (n) => { if (!iife && n.type === "CallExpression" && n.callee.type === "MemberExpression" && n.callee.property.name === "cell" && n.arguments[0]?.type === "ArrowFunctionExpression") { const b = n.arguments[0].body; if (b.type === "CallExpression" && b.callee.type === "ArrowFunctionExpression") iife = b; return false; } });
  if (!iife) continue;
  const outer = iife.callee;
  if (outer.params.some((p: any) => p.name === name)) continue;
  let reads = false;
  walk(outer.body, (n) => { if (n.type === "Identifier" && n.name === name) reads = true; });
  if (!reads) continue;
  cells.push(h.id.name);
  const lp = outer.params.length ? outer.params[outer.params.length - 1].end : src.indexOf("(", outer.start) + 1;
  edits.push([lp, outer.params.length ? `, ${name}` : name]);
  const la = iife.arguments.length ? iife.arguments[iife.arguments.length - 1].end : src.lastIndexOf(")", iife.end - 1);
  edits.push([la, iife.arguments.length ? `, ${name}` : name]);
}
for (const [at, t] of edits.sort((a, b) => b[0] - a[0])) src = src.slice(0, at) + t + src.slice(at);
acorn.parse(src, { ecmaVersion: "latest", sourceType: "module" });
await Bun.write(path, src);
console.log(`${name}: added to ${cells.length} cells: ${cells.join(" ")}`);
