// cd lite && bun test infer/cp.test.ts: complete.test.ts's 58 cases pass on the notebook's cp cells, and cp-diff.ts
// finds no difference from complete.ts and facts.ts while each control's broken cell makes one.
import { expect, test } from "bun:test";
import { join } from "node:path";
import { cells as rtCells } from "../rt.ts";
const { checkSources, parse, splitCells, completionsAt, cpLezerAt } = await rtCells();

const LITE = join(import.meta.dir, "..");

// Retired with the .ss.ts files: the cells are the notebook's (nb.ts); which file held a cell is no longer a fact.

// Retired: the checker's acceptance of these cells is the page's own check of its module (nb.test.ts, every runtime and checker cell ok).

// Retired: a name declared twice in one page module is a Runtime error at load (rt.ts cells()), so it cannot pass unseen.
// The cp prefix rule went with the files: a page section has no file name to hold a prefix to.

// until 2026-11-22 a --preload (cp-redirect.ts) sent complete.test.ts's import to cp-index.ts; complete.ts is the cells now
test("complete.test.ts's cases pass on the cells", () => {
  const p = Bun.spawnSync(["bun", join(LITE, "complete.test.ts")], { cwd: LITE });
  const out = p.stdout.toString() + p.stderr.toString();
  expect(out).toContain("58 pass, 0 fail");
  expect(p.exitCode).toBe(0);
}, 300000);

test("cp-diff.ts: no difference on a seventh of the positions and on the facts; each control differs", () => {
  const p = Bun.spawnSync(["bun", join(import.meta.dir, "cp-diff.ts"), "--quick", "--controls", "--show", "3", "--out", join(LITE, "soundscript/.scratch/cp-port/cp-diff-test.json")], { cwd: join(LITE, "..") });
  const out = p.stdout.toString() + p.stderr.toString();
  const line = (has: string) => out.split("\n").find((l) => l.includes(has)) ?? "";
  const n = (l: string, k: string) => parseInt(l.split(`${k} `)[1] ?? "", 10);
  // S4 (2026-11-22): the codemod dropped mut/freeze/borrow calls from the corpus, 6385 -> 6099 positions
  // 5013d689 (2026-11-26): the Mandelbrot zoom, in 07-workers.tsx and its copy accept-compile/cells.tsx, 344 -> 532 each, 6099 -> 6475
  // 2026-11-30: compile deleted with its fixture accept-compile; 07-workers.tsx is the pool engine page, 06-model.tsx
  // instantiates 06-area.tsx, and 07-band.tsx is new: 6475 -> 5873
  expect(out).toContain("complete-diff.ts positions 5873");
  const c = line("completion: ");
  // DIFFERENT counts the type positions that now offer ReadonlyMap and ReadonlySet (cp-diff.ts EXPECTED, 2026-12-03)
  expect(line("completion: unexpected ")).toMatch(/^completion: unexpected 0; expected \d+$/);
  expect(n(c, "SAME")).toBeGreaterThan(2000);
  expect(n(line("addParameter / annotationOf: "), "DIFFERENT")).toBe(0);
  const f = line("facts: ");
  expect(n(f, "DIFFERENT")).toBe(0);
  expect(f.split("sets SAME")[1]?.includes("DIFFERENT 0 ")).toBe(true);
  const controls = out.split("\n").filter((l) => l.startsWith("control "));
  expect(controls.length).toBe(5);
  for (const l of controls) expect(n(l, "DIFFERENT")).toBeGreaterThan(0);
}, 900000);

// the position of the cursor read on the Lezer tree (cp-lezer.ts, 2026-11-22), in text that does not parse: the mode
// and an option that must be there ("" for none) or must not (a leading "!")
const AT: [string, string, string][] = [
  ["const f = (x: { readonly a: number }) => x.‸", "member", "a"],
  ["const f = (x: { readonly a: number }) => x?.‸", "member", "a"],
  ["const f = (x: { readonly a: number }) => x. ‸", "member", "a"],
  ["const f = (x) => { if (x.‸", "member", ""],
  ["const f = (co‸", "param", "count"],
  ["const f = (‸", "param", "count"],
  ["const f = (a, ‸", "param", "count"],
  ["const f = async (‸", "param", "count"],
  ["function f(‸", "param", "count"],
  ["const f = function (‸", "param", "count"],
  ["export const f = (‸", "param", "count"],
  ["const f = (count, ‸", "param", "!count"],
  ["const f = (x = 1, ‸", "param", "count"],
  ["const f = ([a], ‸", "param", "count"],
  ["const f = ({ a }, ‸", "param", "count"],
  ["const f = (cb = () => 1, co‸", "param", "count"],
  ["/* a */ x /* b */ const f = (co‸", "name", ""],
  ["const f = (x: ‸", "type", "number"],
  ["const f = (x: Ma‸", "type", "Map"],
  ["const f = (x: number): ‸", "type", "string"],
  ["const f = (x: { a: ‸", "type", "number"],
  ["const f = (x: Map<string, ‸", "type", "number"],
  ["const f = (x: number = ‸", "name", ""],
  ["const f = (a: number, b: string) => (‸", "name", ""],
  ["const f = (x: { readonly a: number }) => `http://h/${x.‸", "member", "a"],
  ["const f = (x: { readonly a: number }) => `don't ${x.‸", "member", "a"],
  ["const f = () => `tpl ${ ‸", "name", ""],
  ['const f = () => "str‸', "none", ""],
  ["const f = () => 'str‸", "none", ""],
  ["const f = () => 1; // comm‸", "none", ""],
  ["const f = () => 1; /* comm‸", "none", ""],
  ["const f = () => `tpl ‸", "none", ""],
  ["const f = () => `a ${1} b‸", "none", ""],
  ["const f = (x: { readonly a: number }) => ({ ...‸", "none", ""],
  ["const f = () => [...‸", "none", ""],
  ["const f = () => 1.‸", "none", ""],
  ["const f = () => <div ‸", "jsx", "class"],
  ['const f = () => <div class="a" ‸', "jsx", "!class"],
  ["const f = () => <div cl‸", "jsx", "class"],
  ["const f = () => <div class={1} ‸", "jsx", "!class"],
  ['const f = () => <div class="‸', "none", ""],
  ["const f = () => <div class=‸", "name", ""],
  ["const f = () => <div class={‸", "name", ""],
  ["const f = () => <Foo ‸", "name", ""],
  ["const f = () => <div>text ‸", "name", ""],
  ["const f = (x: number) => x as ‸", "name", ""],
  ["const f = () => foo(1, ‸", "name", ""],
];
test("completion modes at cursor positions in incomplete text", () => {
  const got = AT.map(([t, mode, label]) => {
    const r = completionsAt(["const count = () => 1;", t.split("‸").join("")], 1, t.indexOf("‸"), true);
    const labels = r.options.map((o) => o.label);
    const ok = r.mode === mode && (label === "" || (label.startsWith("!") ? !labels.includes(label.slice(1)) : labels.includes(label)));
    return ok ? "ok" : `${t}: ${r.mode} ${JSON.stringify(labels.slice(0, 8))}`;
  });
  expect(got.filter((g) => g !== "ok")).toEqual([]);
}, 120000);
test("the brackets open at the end of a text, innermost first, from the tree", async () => {
  const L = await rtCells();
  const closers = (t: string) => L.cpScan(t, cpLezerAt(t, t.length, true)).closers;
  expect(closers("f(a, [1, {b: `x ${y")).toEqual(["}", "`", "}", "]", ")"]);
  expect(closers("if (a) { g(")).toEqual([")", "}"]);
  expect(closers("const s = `http://h/${a.")).toEqual(["}", "`"]);
  expect(closers("x = f(a) + [1]")).toEqual([]);
  expect(L.cpScan("x = `a ${b} c", cpLezerAt("x = `a ${b} c", 13, true)).quoted).toBe(true);
});
