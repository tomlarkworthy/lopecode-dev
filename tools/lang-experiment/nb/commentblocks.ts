// bun tools/lang-experiment/nb/commentblocks.ts dump <module.js> [--cells a,b] > blocks.json
// bun tools/lang-experiment/nb/commentblocks.ts apply <module.js> <rewrites.json>   ({id: string[] | null}; null drops)
// A block is a run of // comments on consecutive lines (acorn onComment). Not touched: block comments (/** pure */ is
// read by the compiler), marker comments, and comments in a definition that holds an ss^ header (its d is the source)
import * as acorn from "acorn";
const [cmd, path, arg] = process.argv.slice(2);
const src = await Bun.file(path).text();
const cs: any[] = [];
const ast: any = acorn.parse(src, { ecmaVersion: "latest", sourceType: "module", onComment: cs });
const holders: { name: string; start: number; end: number; ss: boolean }[] = [];
for (const st of ast.body) if (st.type === "VariableDeclaration") for (const d of st.declarations) if (d.init) holders.push({ name: d.init.id?.name ?? d.id.name, start: d.start, end: d.end, ss: false });
for (const c of cs) if (c.type === "Block" && /^ss\^/.test(c.value)) { const h = holders.find((h) => c.start >= h.start && c.end <= h.end); if (h) h.ss = true; }
const lineStart = (i: number) => src.lastIndexOf("\n", i - 1) + 1;
const only = process.argv.includes("--cells") ? new Set(process.argv[process.argv.indexOf("--cells") + 1].split(",")) : null;
type B = { id: string; cell: string; start: number; end: number; indent: string; own: boolean; text: string[]; next: string };
const blocks: B[] = [];
for (const c of cs) {
  if (c.type !== "Line" || /^\s*(ss[\^:<>+-]|\{lang:)/.test(c.value)) continue;
  const h = holders.find((h) => c.start >= h.start && c.end <= h.end);
  if (!h || h.ss) continue;
  const ls = lineStart(c.start), own = src.slice(ls, c.start).trim() === "";
  const prev = blocks[blocks.length - 1];
  if (own && prev && prev.own && prev.cell === h.name && src.slice(prev.end, ls).trim() === "") { prev.end = c.end; prev.text.push(c.value.replace(/^ /, "")); continue; }
  blocks.push({ id: "", cell: h.name, start: own ? ls : c.start, end: c.end, indent: own ? src.slice(ls, c.start) : "", own, text: [c.value.replace(/^ /, "")], next: "" });
}
blocks.forEach((b, i) => { b.id = `b${i}`; const nl = src.indexOf("\n", b.end); b.next = src.slice(nl + 1, src.indexOf("\n", nl + 1)).trim().slice(0, 160); });
if (cmd === "dump") console.log(JSON.stringify(blocks.filter((b) => !only || only.has(b.cell.replace(/^_/, ""))).map(({ id, cell, own, text, next }) => ({ id, cell, own, text, next })), null, 1));
else if (cmd === "apply") {
  const rw = JSON.parse(await Bun.file(arg).text());
  let out = src;
  for (const b of [...blocks].reverse()) {
    if (!(b.id in rw)) continue;
    const r = rw[b.id];
    if (r !== null && (!Array.isArray(r) || r.some((l: any) => typeof l !== "string" || l.includes("\n")))) throw new Error(`${b.id}: not a list of lines`);
    let rep: string;
    if (b.own) rep = r === null || !r.length ? "" : r.map((l: string) => (l ? `${b.indent}// ${l}` : `${b.indent}//`)).join("\n");
    else rep = r === null || !r.length ? "" : `// ${r.join(" ")}`;
    let s = b.start, e = b.end;
    if (b.own && rep === "") { if (out[e] === "\n") e++; }
    else if (!b.own && rep === "") { while (s > 0 && out[s - 1] === " ") s--; }
    out = out.slice(0, s) + rep + out.slice(e);
  }
  acorn.parse(out, { ecmaVersion: "latest", sourceType: "module" });
  await Bun.write(path, out);
  console.log(`applied ${Object.keys(rw).length} of ${blocks.length} blocks`);
}
