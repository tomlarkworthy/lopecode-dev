// bun tools/lang-experiment/nb/rename.ts <module.js> <cell> <from> <to>: renames every Identifier named from (not a
// non-computed property or key) in the holder of cell, and the input in its $def line; refuses when to is already there
import * as acorn from "acorn";
const [path, cell, from, to] = process.argv.slice(2);
let src = await Bun.file(path).text();
const ast: any = acorn.parse(src, { ecmaVersion: "latest", sourceType: "module" });
const holder = ast.body.flatMap((s: any) => (s.type === "VariableDeclaration" ? s.declarations : [])).find((d: any) => d.init?.id?.name === `_${cell}`);
if (!holder) throw new Error(`no holder of ${cell}`);
const hits: any[] = []; let clash = false;
const walk = (n: any, parent: any = null, key = "") => {
  if (!n || typeof n.type !== "string") return;
  if (n.type === "Identifier") {
    const prop = (parent?.type === "MemberExpression" && key === "property" && !parent.computed) || (parent?.type === "Property" && key === "key" && !parent.computed && !parent.shorthand);
    if (!prop && n.name === from) hits.push(n); if (n.name === to) clash = true; return; }
  for (const k of Object.keys(n)) { const c = n[k]; if (Array.isArray(c)) c.forEach((x) => walk(x, n, k)); else if (c && typeof c.type === "string") walk(c, n, k); }
};
walk(holder.init);
if (clash) throw new Error(`${to} is already in ${cell}`);
for (const n of hits.sort((a, b) => b.start - a.start)) src = src.slice(0, n.start) + to + src.slice(n.end);
const re = new RegExp(`^(  \\$def\\("[^"]+", ${JSON.stringify(cell).replace(/\$/g, "\\$")}, \\[[^\\]]*)"${from.replace(/\$/g, "\\$")}"`, "m");
if (!re.test(src)) throw new Error(`no input ${from} in ${cell}'s $def`);
src = src.replace(re, `$1"${to}"`);
acorn.parse(src, { ecmaVersion: "latest", sourceType: "module" });
await Bun.write(path, src);
console.log(`${cell}: ${hits.length} identifiers ${from} -> ${to}`);
