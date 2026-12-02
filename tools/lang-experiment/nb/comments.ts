// bun tools/lang-experiment/nb/comments.ts <module.js> [--cells] [--tags]: comment lines per holder function, on the
// AST (acorn onComment; comments inside strings are not comments), and the history tags they carry
import * as acorn from "acorn";
const src = await Bun.file(process.argv[2]).text();
const cs: any[] = [];
const ast: any = acorn.parse(src, { ecmaVersion: "latest", sourceType: "module", onComment: cs });
const lineOf = (i: number) => src.slice(0, i).split("\n").length;
const holders: [string, number, number][] = [];
for (const st of ast.body) if (st.type === "VariableDeclaration") for (const d of st.declarations) if (d.init) holders.push([d.init.id?.name ?? d.id.name, d.start, d.end]);
const by = new Map<string, number>(); let total = 0, tagged = 0;
const TAG = /\(\d{4}-\d{2}-\d{2}\)|\b20\d\d-\d\d-\d\d\b|^\s*[\w~-]*(stage \d+|engine-lint-\d\w*|record-in-worker|window|hang|engine-run|A\.\d)\s*[:(]/;
const tags: string[] = [];
for (const c of cs) {
  const n = c.type === "Line" ? 1 : c.value.split("\n").length;
  if (/^(ss[\^:<>+-]|\{lang:)/.test(c.value.trim())) continue;
  total += n;
  const h = holders.find(([, s, e]) => c.start >= s && c.end <= e)?.[0] ?? "(top)";
  by.set(h, (by.get(h) ?? 0) + n);
  if (TAG.test(c.value)) { tagged++; tags.push(`${lineOf(c.start)} ${h}: ${c.value.trim().slice(0, 110)}`); }
}
console.log(`comment lines ${total}; with a history tag ${tagged}`);
if (process.argv.includes("--cells")) for (const [h, n] of [...by].sort((a, b) => b[1] - a[1])) console.log(`  ${h} ${n}`);
if (process.argv.includes("--tags")) for (const t of tags) console.log("  " + t);
