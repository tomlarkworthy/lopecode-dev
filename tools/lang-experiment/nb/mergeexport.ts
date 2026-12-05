// bun tools/lang-experiment/nb/mergeexport.ts <export.html> --modules <m1,m2,...> --out <file.html> [--base <notebook.html>]
//   [--ignore <m1,m2,...>] [--write-js <dir>]
// Makes an export of a live tab committable when the tab has new cells: starts from the base (lopebooks HEAD's
// notebook), and for each listed module takes the module's definitions from the export, statement by statement on
// the AST: a changed holder, a new cell, a moved cell (the result has the export's cell order), a
// deleted cell, a new, removed or retargeted import. A statement the two sides mean the same way keeps the base's
// bytes (the export writes loaders and arrays in its own format). Everything else is the base's: bootconf, no
// prerender, file attachments, memo blocks and every other module.
// Refused, nothing written: any module not listed whose definitions differ between base and export (a statement of
// its define body meant differently, added or removed, or a holder such a statement uses), unless listed in --ignore; a listed module missing on either side;
// a result that does not parse. Reported, not taken: a listed module's file attachments that differ (an export
// re-encodes them) and attachments only the export has.
// --write-js <dir>: also writes each listed module's merged text as <dir>/@owner/name.js (for nb/normalise.ts, nb/jstrip.ts).
import { readFileSync, writeFileSync, mkdirSync } from "fs";
import { resolve, join, dirname } from "path";
import * as acorn from "acorn";
import { blocks, blockContent } from "../../lib/notebook-blocks.ts";
import { exportDiff } from "./exportdiff.ts";
import { NOTEBOOK, OURS, committedNotebook, spliceBlocks } from "./common.ts";

const argv = process.argv.slice(2), at = (f: string) => (argv.includes(f) ? argv[argv.indexOf(f) + 1] : null);
const out = (s: string) => process.stdout.write(s + "\n"), fail = (s: string): never => { out(`REFUSED ${s}`); process.exit(1); };
const list = (f: string) => (at(f) ?? "").split(",").filter(Boolean).map((m) => (m.startsWith("@") ? m : "@tomlarkworthy/" + m));
const exportPath = argv[0] ?? fail("an export is required"), mods = list("--modules"), ignore = list("--ignore"), outPath = at("--out") ?? fail("--out is required");
if (!mods.length) fail("--modules is required");
if (resolve(outPath) === NOTEBOOK) fail("this tool does not write the notebook; write a copy and test it");
const basePath = at("--base") ?? committedNotebook();
const baseHtml = readFileSync(basePath, "utf8"), expHtml = readFileSync(exportPath, "utf8");

type Stmt = { key: string; sem: string; text: string; pre: string; holder?: string };
// a module's top-level holders (id -> statement) and its define body's statements, each keyed and given a meaning
// that ignores the exporter's formatting: a named $def is keyed by its name (an export may write another pid), its
// meaning is its name, inputs and holder text without the holder's own identifier; an import by its local name;
// the fileAttachments statements by the names they list (an export omits an empty one)
function parse(text: string) {
  const ast: any = acorn.parse(text, { ecmaVersion: "latest", sourceType: "module" });
  const src = (n: any) => text.slice(n.start, n.end);
  const lit = (n: any) => (n?.type === "Literal" ? n.value : null);
  const strs = (n: any) => (n?.type === "ArrayExpression" ? n.elements.map(lit) : null);
  const holders = new Map<string, Stmt>(), holderOrder: string[] = [];
  let fn: any = null, exp: any = null, other: string[] = [], prevEnd = 0, lastHolderEnd = 0;
  for (const s of ast.body) {
    if (s.type === "VariableDeclaration" && s.declarations.length === 1 && s.declarations[0].id.type === "Identifier") {
      const d = s.declarations[0];
      holders.set(d.id.name, { key: d.id.name, sem: d.init ? src(d.init) : "", text: src(s), pre: text.slice(prevEnd, s.start) });
      holderOrder.push(d.id.name); lastHolderEnd = s.end;
    } else if (s.type === "ExportDefaultDeclaration") { exp = s; fn = s.declaration; }
    else other.push(src(s));
    if (s !== exp) prevEnd = s.end;
  }
  if (!fn?.body) throw new Error("no export default function define");
  const body: Stmt[] = [];
  let bEnd = fn.body.start + 1;
  for (const s of fn.body.body) {
    const e = s.type === "ExpressionStatement" ? s.expression : null, a = e?.type === "CallExpression" ? e.arguments : [];
    const callee = e?.type === "CallExpression" ? e.callee : null;
    let key = "", sem = "", holder: string | undefined;
    const t = src(s);
    if (callee?.type === "Identifier" && callee.name === "$def") {
      const name = lit(a[1]);
      holder = a[3]?.type === "Identifier" ? a[3].name : undefined;
      key = name !== null ? `def ${name}` : `def pid ${lit(a[0])}`;
      sem = JSON.stringify([name, strs(a[2]), holder && holders.has(holder) ? holders.get(holder)!.sem : a[3] ? src(a[3]) : null]);
    } else if (callee?.type === "MemberExpression" && callee.property.name === "define" && typeof lit(a[0]) === "string") {
      const name = lit(a[0]), f = a[a.length - 1], inputs = a.length >= 3 ? strs(a[1]) : [];
      // a loader: "module X" = () => runtime.module(import(url)); an import: v.import(remote[, alias], _)
      const url = /import\("([^"]+)"\)/.exec(src(f))?.[1] ?? null;
      const imp = f?.body?.type === "CallExpression" && f.body.callee.property?.name === "import" ? f.body.arguments.map((x: any) => lit(x) ?? "_") : null;
      key = `define ${name}`; sem = JSON.stringify([name, imp ? inputs : [], imp ?? url ?? src(f)]);
    } else if (s.type === "VariableDeclaration" && s.declarations[0]?.id.name === "fileAttachments") {
      key = "fileAttachments"; sem = JSON.stringify(/new Map\((\[[^\]]*\])/.exec(t)?.[1] ?? t);
    } else if (/^main\.builtin\("FileAttachment"/.test(t)) { key = "builtin FileAttachment"; sem = key; }
    else { key = `stmt ${t.replace(/\s+/g, " ")}`; sem = key; }
    body.push({ key, sem, text: t, pre: text.slice(bEnd, s.start), holder });
    bEnd = s.end;
  }
  // an empty fileAttachments map and its builtin are the same as none
  const empty = body.find((x) => x.key === "fileAttachments")?.sem === JSON.stringify("[]");
  const meaningful = body.filter((x) => !(empty && (x.key === "fileAttachments" || x.key === "builtin FileAttachment")));
  return { text, holders, holderOrder, other, body, meaningful, lastHolderEnd, bodyOpen: fn.body.start + 1, lastStmtEnd: bEnd };
}

// merge: base items in base order, the export's replacing those it means differently, removed when the export
// lacks them, the export's new ones after their predecessor; then the cells ($def statements) re-slotted into the
// export's order (the page shows cells in module order, so a moved cell moves). Other statements keep their places:
// an export also moves holders and statements such as const $def, which changes no meaning. moved = the cells outside
// the longest common subsequence of the two orders
const isCell = (k: string) => k.startsWith("def ");
function merge<T extends { key: string }>(base: T[], exp: T[], same: (a: T, b: T) => boolean) {
  const E = new Map(exp.map((x) => [x.key, x])), B = new Set(base.map((x) => x.key));
  const res: T[] = [], log = { changed: [] as string[], added: [] as string[], removed: [] as string[], moved: [] as string[] };
  for (const b of base) { const e = E.get(b.key); if (!e) { log.removed.push(b.key); continue; } if (same(b, e)) res.push(b); else { res.push(e); log.changed.push(b.key); } }
  exp.forEach((e, i) => {
    if (B.has(e.key)) return;
    log.added.push(e.key);
    let prev = -1;
    for (let j = i - 1; j >= 0 && prev < 0; j--) prev = res.findIndex((r) => r.key === exp[j].key);
    res.splice(prev + 1, 0, e);
  });
  const slots = res.map((x, i) => (isCell(x.key) ? i : -1)).filter((i) => i >= 0);
  const want = exp.filter((x) => isCell(x.key)).map((x) => x.key), have = slots.map((i) => res[i].key);
  if (want.join("\0") !== have.join("\0")) {
    const L = Array.from({ length: have.length + 1 }, () => new Int32Array(want.length + 1));
    for (let i = have.length - 1; i >= 0; i--) for (let j = want.length - 1; j >= 0; j--) L[i][j] = have[i] === want[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    const keep = new Set<string>();
    for (let i = 0, j = 0; i < have.length && j < want.length;) { if (have[i] === want[j]) { keep.add(have[i]); i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) i++; else j++; }
    log.moved = want.filter((k) => !keep.has(k) && B.has(k));
    const byKey = new Map(slots.map((i) => [res[i].key, res[i]]));
    slots.forEach((slot, n) => { res[slot] = byKey.get(want[n])!; });
  }
  return { res, log };
}
const sameSem = (x: Stmt, y: Stmt) => x.sem === y.sem;
// the body merge, with the base's empty fileAttachments statements kept when the export omits them
function mergeBody(B: ReturnType<typeof parse>, E: ReturnType<typeof parse>) {
  const S = merge(B.meaningful, E.meaningful, sameSem);
  const fa = B.body.filter((x) => !B.meaningful.includes(x));
  return { res: fa.length ? reinsert(B.body, S.res, fa) : S.res, log: S.log };
}
// S.res with the base's fileAttachments statements put back at their base positions (before the first base statement
// that followed them)
function reinsert(baseBody: Stmt[], res: Stmt[], fa: Stmt[]) {
  const out = res.filter((x) => !fa.includes(x));
  for (const f of fa) {
    const after = baseBody.slice(baseBody.indexOf(f) + 1).find((x) => out.includes(x));
    out.splice(after ? out.indexOf(after) : out.length, 0, f);
  }
  return out;
}

function mergeModule(id: string): { text: string; summary: string } {
  const bt = blockContent(baseHtml, id) ?? fail(`the base has no module ${id}`), et = blockContent(expHtml, id) ?? fail(`the export has no module ${id}`);
  const B = parse(bt), E = parse(et);
  if (B.other.join("\n") !== E.other.join("\n")) fail(`${id}: top-level statements other than holders differ`);
  const S = mergeBody(B, E);
  // holders: the base's, in base order, for its statements that stayed; an export statement's holder replaces the
  // base holder of the same id in place, else goes after the holder of the nearest $def before it
  const used = new Set(S.res.filter((x) => x.holder).map((x) => x.holder!));
  const holders: Stmt[] = B.holderOrder.filter((h) => used.has(h) || !B.body.some((x) => x.holder === h)).map((h) => B.holders.get(h)!);
  const hlog = { changed: [] as string[], added: [] as string[], removed: B.holderOrder.filter((h) => !holders.some((x) => x.key === h)) };
  let lastHolder: string | null = null;
  for (const x of S.res) {
    if (!x.holder) continue;
    if (B.body.includes(x)) { lastHolder = x.holder; continue; }
    const h = E.holders.get(x.holder);
    if (!h) fail(`${id}: the export's ${x.key} has no holder ${x.holder}`);
    if (B.holders.has(x.holder)) { const i = holders.findIndex((y) => y.key === x.holder); if (i >= 0) { holders[i] = { ...h, pre: holders[i].pre }; hlog.changed.push(x.holder); lastHolder = x.holder; continue; } }
    const i = lastHolder ? holders.findIndex((y) => y.key === lastHolder) : -1;
    holders.splice(i + 1, 0, { ...h, pre: "" });
    hlog.added.push(x.holder);
    lastHolder = x.holder;
  }
  // a moved cell's holder moves with it: after the holder of the nearest cell before it in the result
  for (const k of S.log.moved) {
    const at = S.res.findIndex((x) => x.key === k), i = holders.findIndex((y) => y.key === S.res[at].holder);
    if (i < 0) continue;
    const [h] = holders.splice(i, 1);
    let prev = -1;
    for (let j = at - 1; j >= 0 && prev < 0; j--) if (S.res[j].holder) prev = holders.findIndex((y) => y.key === S.res[j].holder);
    holders.splice(prev + 1, 0, h);
  }
  // the base's bytes between statements; an item new to this module takes the separator its neighbours have
  const B0 = B.holderOrder.map((h) => B.holders.get(h)!);
  const sepH = B0[1]?.pre ?? "\n", sepS = B.body[1]?.pre ?? "\n  ";
  const keepPre = (x: Stmt, base: Stmt[], i: number, sep: string) => (i === 0 ? base[0]?.pre ?? "" : base.includes(x) && x !== base[0] && x.pre !== "" ? x.pre : sep);
  const t = holders.map((h, i) => keepPre(h, B0, i, sepH) + h.text).join("") + bt.slice(B.lastHolderEnd, B.bodyOpen)
    + S.res.map((x, i) => keepPre(x, B.body, i, sepS) + x.text).join("") + bt.slice(B.lastStmtEnd);
  try { acorn.parse(t, { ecmaVersion: "latest", sourceType: "module" }); } catch (e: any) { fail(`${id}: the merged module does not parse: ${e.message}`); }
  const f = (l: string[]) => (l.length ? l.join(" ") : "-");
  return { text: t, summary: `${id}: holders changed ${f(hlog.changed)}; added ${f(hlog.added)}; removed ${f(hlog.removed)} | statements changed ${f(S.log.changed)}; added ${f(S.log.added)}; removed ${f(S.log.removed)}; moved ${f(S.log.moved)}` };
}

// every module the export changed that is not listed: refused unless ignored. Compared for every module (not only
// ours): a named definition, its inputs or text, more or fewer, and an import retargeted
const changes = (id: string): string[] => {
  const a = blockContent(baseHtml, id), b = blockContent(expHtml, id);
  if (a === undefined || b === undefined) return [];
  let A, E;
  try { A = parse(a); E = parse(b); } catch { return a === b ? [] : ["does not parse on one side; bytes differ"]; }
  const S = merge(A.meaningful, E.meaningful, sameSem);
  return [...S.log.changed, ...S.log.added.map((k) => `+${k}`), ...S.log.removed.map((k) => `-${k}`), ...S.log.moved.map((k) => `moved ${k}`)];
};
const ids = blocks(baseHtml).filter((b) => /data-mime="application\/javascript"/.test(b.attrs) && b.id.startsWith("@") && b.id.split("/").length === 2).map((b) => b.id);
for (const id of blocks(expHtml).map((b) => b.id)) if (/^@[^/]+\/[^/]+$/.test(id) && !ids.includes(id) && !mods.includes(id)) out(`not taken: a module only in the export: ${id}`);
const unlisted = ids.filter((m) => !mods.includes(m)).map((m) => [m, changes(m)] as const).filter(([, c]) => c.length);
const refused = unlisted.filter(([m]) => !ignore.includes(m));
for (const [m, c] of unlisted) out(`${ignore.includes(m) ? "ignored (kept from the base)" : "UNLISTED"}: ${m}: ${c.join(", ").slice(0, 300)}`);
if (refused.length) fail(`the export also changes ${refused.map(([m]) => m).join(", ")} (list them in --modules, or --ignore to keep the base's)`);

const contents = new Map<string, string>();
for (const m of mods) { const r = mergeModule(m); contents.set(m, r.text); out(r.summary); }
// attachments of a listed module: reported, never taken
const att = (h: string) => new Map(blocks(h).filter((b) => mods.some((m) => b.id.startsWith(m + "/"))).map((b) => [b.id, b]));
const bytes = (b: any) => (/data-encoding="base64"/.test(b.attrs) ? Buffer.from(b.content.replace(/\s/g, ""), "base64").toString("utf8") : b.content);
const ab = att(baseHtml), ae = att(expHtml);
for (const [k, v] of ae) {
  if (!ab.has(k)) { out(`not taken: attachment only in the export: ${k}`); continue; }
  const b = ab.get(k)!;
  if (b.content === v.content && b.attrs === v.attrs) continue;
  out(`not taken: attachment ${k}: ${bytes(b) === bytes(v) ? "same bytes, other encoding" : bytes(b).trim() === bytes(v).trim() ? "differs only in leading/trailing whitespace (the export's re-encoding)" : "CONTENT DIFFERS"}`);
}
for (const k of ab.keys()) if (!ae.has(k)) out(`kept: attachment the export lacks: ${k}`);

const result = spliceBlocks(baseHtml, contents);
writeFileSync(outPath, result);
if (at("--write-js")) for (const [m, t] of contents) { const p = join(at("--write-js")!, m + ".js"); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, t + "\n"); }
// the check: the result against the export, by the same comparison, for the listed modules
const r = exportDiff(result, expHtml), left = r.faults.filter((x) => mods.includes(x.split(":")[0]));
// exportDiff does not compare order: each listed module's cells must be in the export's order, and their holders in
// cell order where the base had them so
for (const m of mods) {
  const keys = (h: string) => parse(blockContent(h, m)!).meaningful.map((x) => x.key).filter(isCell).join("\n");
  if (keys(result) !== keys(expHtml)) left.push(`${m}: the cells are not in the export's order`);
  const inOrder = (h: string) => { const P = parse(blockContent(h, m)!), d = P.body.filter((x) => x.holder).map((x) => x.holder!); return JSON.stringify(P.holderOrder.filter((x) => d.includes(x))) === JSON.stringify(d); };
  if (inOrder(baseHtml) && !inOrder(result)) left.push(`${m}: the holders are not in cell order`);
}
for (const x of left) out(`DIFF after merge ${x}`);
out(`wrote ${outPath}; ${mods.length} modules merged; ${left.length} differences left against the export in them`);
process.exit(left.length ? 1 : 0);
