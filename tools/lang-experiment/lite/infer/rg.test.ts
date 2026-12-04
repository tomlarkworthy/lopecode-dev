// bun test infer/rg.test.ts (from lite): rg-diff.ts finds no difference from registry.ts on the notebook's corpus and
// the probes while each control differs at the registry level. The cells are the notebook's (nb.ts).
import { expect, test } from "bun:test";
import { join } from "node:path";
import type { Sources } from "../page-types.ts";
import type { AstNode, Parse } from "../page-types.ts";
import { cells as rtCells, cellsWith } from "../rt.ts";
const { mdCheckSources, checkSources, runCheck, mdRegistry, rgRecord: RG, RG_GAP_RULE: GAP_RULE, parseTree, parse, splitCells } = await rtCells();

const LITE = join(import.meta.dir, "..");
// the sections the rg cells take types and cells of

// Retired with the .ss.ts files: the cells are the notebook's (nb.ts); which file held a cell is no longer a fact.
// Retired: the checker's acceptance of these cells is the page's own check of its module (nb.test.ts, every runtime and checker cell ok).
// Retired: a name declared twice in one page module is a Runtime error at load (rt.ts cells()), so it cannot pass unseen.

const diff = (...args: string[]) => {
  const p = Bun.spawnSync(["bun", join(import.meta.dir, "rg-diff.ts"), "--show", "3", "--out", join(LITE, "soundscript/.scratch/rg-port/rg-diff-test.json"), ...args]);
  return p.stdout.toString() + p.stderr.toString();
};
const counts = (line: string) => {
  const n = (k: string) => Number(line.split(`${k} `)[1]?.split(" ")[0] ?? NaN);
  return { same: n("SAME"), different: n("DIFFERENT"), notCovered: n("NOT COVERED") };
};
test("registry.ts and the rg cells agree on the corpus, registry level and end to end", () => {
  const out = diff("--skip-big");
  const reg = counts(out.split("\n").find((l) => l.startsWith("registry level:")) ?? "");
  const e2e = counts(out.split("\n").find((l) => l.startsWith("end to end:")) ?? "");
  // DIFFERENT counts the sources rg-diff.ts's EXPECTED names (ReadonlyMap/ReadonlySet, added 2026-12-03) and its arity
  // rule (2026-12-04, lopebooks 9db369c1); assert its own verdict. 2026-12-04: the sources below stay unexpected, because
  // the frozen side crashes on a bare Map/Iterable (undefined is not an object, 't.k' and others) where the notebook now
  // gives [type]: at registry level registry.ts throws; end to end the frozen checker's crash is an [unsupported] line.
  // A crash is never expected; the frozen side is not fixed, so they are listed here. The mapnoargs probe folder is
  // git-ignored: a checkout without it lacks those two rows.
  const MAPNOARGS = ["ss:lite/soundscript/.scratch/checker-port/probes/mapnoargs.ss.ts", "ssx:lite/soundscript/.scratch/checker-port/probes/mapnoargs.ss.ts"];
  const FROZEN_CRASH: Record<string, string[]> = {
    "registry level": [...MAPNOARGS, "reject:S1.10#21", "inline:@tomlarkworthy/soundscript-spec#1bjiy0vjc7m7q"],
    "end to end": [...MAPNOARGS, "reject:S1.10#18", "reject:S1.10#21", "reject:S1.10#22", "inline:@tomlarkworthy/soundscript-spec#3j4w3ffrws41h", "inline:@tomlarkworthy/soundscript-spec#1bjiy0vjc7m7q", "inline:@tomlarkworthy/soundscript-spec#2eqnoksrgabtv"],
  };
  const lines = out.split("\n");
  const offOf = (label: string) => {
    const i = lines.findIndex((l) => l.startsWith(`${label}: unexpected`));
    const off: string[] = [];
    for (let j = i + 1; j < lines.length && lines[j]!.startsWith("  "); j++) if (lines[j]!.startsWith("  unexpected ")) off.push(lines[j]!.slice("  unexpected ".length));
    return { line: lines[i], off };
  };
  for (const label of ["registry level", "end to end"]) {
    const { line, off } = offOf(label);
    expect(line).toMatch(new RegExp(`^${label}: unexpected \\d+; expected 3 of 3; arity rule \\d+$`));
    expect(off.filter((k) => !FROZEN_CRASH[label]!.includes(k))).toEqual([]);
  }
  expect(reg.same).toBeGreaterThan(60000);
  expect(e2e.same).toBeGreaterThan(950);
  // the probes other-forms and no-return-type were 33 and 2 until the typed tree read their forms (2026-11-22)
  expect(reg.notCovered).toBe(0);
  expect(e2e.notCovered).toBe(0);
}, 600000);
test("on the probes each control differs at the registry level", () => {
  const out = diff("--only", "rgprobe:", "--controls");
  const reg = counts(out.split("\n").find((l) => l.startsWith("registry level:")) ?? "");
  // rgprobe:generics differs under the arity rule (2026-12-04); nothing else may
  expect(out).toMatch(/^registry level: unexpected 0; /m);
  expect(reg.notCovered).toBe(0);
  const controls = out.split("\n").filter((l) => l.startsWith("control (") && l.includes(") unexpected units "));
  expect(controls.length).toBe(8);
  for (const l of controls) expect(Number(l.split(") unexpected units ")[1])).toBeGreaterThan(0);
}, 600000);

// A form the registry cells do not read (a gap) is a loud rejection on the shipped path (core.ts runCheck), never a
// skipped check. The typed tree now reads every form the corpus and the probes hold, so the gap is made here: a
// parseTree that turns one node of a parse into Other, handed to the md cells (linkMd's given) and to the glue (RG).
const otherAt = (want: (n: AstNode) => boolean) => (text: string, jsx: boolean): Parse => {
  const p = parseTree(text, jsx);
  if (!p.ok) return p;
  let done = false;
  const swap = (n: AstNode): AstNode => {
    if (!done && want(n)) { done = true; return { type: "Other", nid: n.nid, start: n.start, end: n.end, line: n.line, kind: n.type, fields: [], props: [] }; }
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(n)) out[k] = Array.isArray(v) ? v.map((x) => (x && typeof x === "object" && "nid" in x ? swap(x as AstNode) : x)) : v && typeof v === "object" && "nid" in v ? swap(v as AstNode) : v;
    return out as AstNode;
  };
  return { ok: true, ast: { ...p.ast, program: swap(p.ast.program) } };
};
const withOther = async (want: (n: AstNode) => boolean, src: Sources) => {
  const pt = otherAt(want);
  return runCheck((await cellsWith({}, ["mdCheckSources"], { parseTree: pt })).mdCheckSources, src, {}, { ...RG, parseTree: pt }).result;
};
const gapErrs = (c: { errors: { rule: string; msg: string }[] }) => c.errors.filter((e) => e.rule === GAP_RULE);
const isNum = (n: AstNode) => n.type === "TSNumberKeyword";
test("a gap rejects the cell it is met in, the cells after it, and a module whose declarations hold one", async () => {
  const a = await withOther(isNum, { cells: "export const f = () => (x: { a: number }) => x.a;\nexport const g = () => 1;" });
  expect(a.cells.map((c) => [c.name, c.status, gapErrs(c).length])).toEqual([["f", "rejected", 1], ["g", "rejected", 1]]);
  expect(gapErrs(a.cells[0]!)[0]!.msg).toContain("TSNumberKeyword");
  // a user declaration two cells use
  const b = await withOther(isNum, { cells: "type T = { a: number };\nexport const f = () => (x: T) => x.a;\nexport const g = () => (x: T) => x.a;" });
  expect(b.ok).toBe(false);
  expect(b.cells.every((c) => c.status === "rejected" && gapErrs(c).length === 1)).toBe(true);
  // foreign.d.ts with no cell: a module error
  const c = await withOther(isNum, { cells: "", foreign: "declare const v: number;" });
  expect(c.ok).toBe(false);
  expect(c.module.filter((e) => e.rule === GAP_RULE).length).toBe(1);
  // the same sources with no Other node: no gap
  const ok = runCheck(mdCheckSources, { cells: "type T = { a: number };\nexport const f = () => (x: T) => x.a;\nexport const g = () => 1;" });
  expect([ok.rgGap, ok.result.ok, ok.result.cells.map((x) => x.status)]).toEqual([null, true, ["ok", "ok"]]);
});
test("a gap met inside a peek (quiet) is still reported", () => {
  const pt = otherAt(isNum);
  const R = mdRegistry(true, null, { ...RG, parseTree: pt });
  const ast = pt("type T = { a: number };", false);
  if (!ast.ok) throw new Error(ast.message);
  R.loadUser(ast.ast, false, []);
  const { ix } = R.cell(0);
  ix.quiet.expand({ k: "named", n: "T", args: [] });
  ix.drain();
  R.finish();
  expect(R.gaps.map((g) => g.at)).toEqual([0]);
});
