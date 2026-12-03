// cd lite && bun test toolchain/tc.test.ts: the notebook's tc cells hold no cast and only const cells and types, the
// toolchain's test files pass with them (and fail with a broken cell), and the erase repro gives the program without its types.
import { expect, test } from "bun:test";
import { join } from "node:path";
import { readFileSync } from "node:fs";
import * as acorn from "acorn";
import { pageCells, CHECKER } from "../nb.ts";
import { cells as rtCells } from "../rt.ts";
const { checkSources, parse, splitCells, erase } = await rtCells();

const LITE = join(import.meta.dir, "..");
// the sections the tc cells take cells of: the acorn cells, and md-facts with the infer sections it is checked with

// Retired with the .ss.ts files: the cells are the notebook's (nb.ts); which file held a cell is no longer a fact.
// Retired: the checker's acceptance of these cells is the page's own check of its module (nb.test.ts, every runtime and checker cell ok).
// Retired: a name declared twice in one page module is a Runtime error at load (rt.ts cells()), so it cannot pass unseen.

// the owner's shape rules on the AST: no `!`, no cast, no module state; every ===/!== between two non-literals is listed
// here after reading it (all compare strings, numbers or booleans: names, nids, positions, lengths), so a new one fails
// e1 (2026-11-23): +2 in tcCastEdits, both lengths (calls against references, calls against shapes)
// open part 6: +2, tc-reg.ss.ts tcFnRegs sites.length === holes.length and tcHoleEdit's token count, both numbers
// open part 7: +1, tcHoleEdit lead.length !== opens + (pre ? 1 : 0), token counts (in 781c6d5c, which left the pin at 36)
const EQ_READ = 37;
test("tc cells: no non-null assertion or cast, nothing at the top but const cells and types, the equalities read", () => {
  const kids = (n: any): any[] => Object.entries(n).flatMap(([, v]) => (Array.isArray(v) ? v : [v])).filter((v: any) => v && typeof v === "object" && typeof v.type === "string");
  const lit = (n: any) => n.type === "Literal" || n.type === "TemplateLiteral" || n.type === "UnaryExpression" || (n.type === "Identifier" && n.name === "undefined");
  const bad: string[] = [];
  let eq = 0;
  // the tc cells: the checker's SoundScript cells whose names start tc or Tc (the old rule of the tc files), each its decompiled text
  const tc = pageCells().modules[CHECKER].cells.filter((c) => /^(type |interface )?(tc|Tc)/.test(c.key));
  expect(tc.length).toBeGreaterThan(50);
  for (const { key: f, text: src } of tc) {
    const body = parse(src).program.body;
    for (const st of body) {
      const d = st.type === "ExportNamedDeclaration" ? st.declaration : st;
      if (d.type === "VariableDeclaration" ? d.kind !== "const" : d.type !== "TSTypeAliasDeclaration") bad.push(`${f}: top-level ${d.type}`);
    }
    const todo: any[] = [...body];
    while (todo.length) {
      const n = todo.pop();
      if (["TSNonNullExpression", "TSAsExpression", "TSTypeAssertion", "TSSatisfiesExpression"].includes(n.type)) bad.push(`${f}: ${n.type} ${src.slice(n.start, n.end)}`);
      if (n.type === "BinaryExpression" && (n.operator === "===" || n.operator === "!==") && !lit(n.left) && !lit(n.right)) eq++;
      todo.push(...kids(n));
    }
  }
  expect(bad).toEqual([]);
  expect(eq).toBe(EQ_READ);
  // pageCells builds its cache in about 30 s after the notebook changes
}, 120000);

// the shipped test files, which take the cells from ../rt.ts; a control (tc-controls.ts) is put in place by SS_RT_CONTROL
const runTest = (file: string, control: string | null) => {
  const p = Bun.spawnSync(["bun", join(LITE, file)], { cwd: LITE, env: { ...process.env, SS_RT_CONTROL: control ?? "" } });
  return { code: p.exitCode, out: p.stdout.toString() + p.stderr.toString() };
};
// each file with the control that breaks it (tc-controls.ts CONTROLS)
const FILES: [string, string][] = [["toolchain/ss-toolchain.test.ts", "edits"], ["toolchain/roundtrip-edge.test.ts", "args"], ["toolchain/translate.test.ts", "ownthis"],
  ["toolchain/comment-types.test.ts", "lang"], ["browser/erase.test.ts", "edits"], ["toolchain/ojs-roundtrip.test.ts", "lang"]];
for (const [file, control] of FILES) {
  test(`${file} passes on the tc cells and fails with the ${control} control`, () => {
    const on = runTest(file, null);
    expect(on.code).toBe(0);
    expect(runTest(file, control).code).not.toBe(0);
  }, 300000);
}

// Retired: tc-diff.ts compared the cells with a copy of the toolchain frozen on 2026-11-22; that copy went stale
// (it predates the runtime cell variable), and the notebook's cells are the only source.

// an optional parameter with a comment before its ?: the erase is the same program without the types, and the comment stays
test("erase of repro/erase-optional-comment.ts: the program without its types, the comment kept", () => {
  const src = readFileSync(join(import.meta.dir, "repro/erase-optional-comment.ts"), "utf8");
  const shape = (s: string) => JSON.stringify(acorn.parse(s, { ecmaVersion: "latest", sourceType: "module" }).body, (k, v) => (k === "start" || k === "end" ? undefined : v));
  const out = erase(src);
  expect(shape(out)).toBe(shape("const f = (x) => x;"));
  expect(out).toContain("/* ? */");
});
