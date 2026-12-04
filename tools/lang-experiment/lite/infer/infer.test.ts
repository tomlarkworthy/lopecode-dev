// bun test lite/infer: diff.ts finds no cell where the port and the real Checker differ on the notebook's corpus
// (and does find the control's). The cells are the notebook's (nb.ts); their acceptance is nb.test.ts's.
import { expect, test } from "bun:test";
import { join } from "node:path";
import { cells as rtCells } from "../rt.ts";
const { checkSources, parse, splitCells } = await rtCells();

const LITE = join(import.meta.dir, "..");
// the sections the ix, ow and md cells take cells of

// Retired with the .ss.ts files: the cells are the notebook's (nb.ts); which file held a cell is no longer a fact.
// Retired: the checker's acceptance of these cells is the page's own check of its module (nb.test.ts, every runtime and checker cell ok).

// Retired: a name declared twice in one page module is a Runtime error at load (rt.ts cells()), so it cannot pass unseen.

const diff = (...args: string[]) => {
  const p = Bun.spawnSync(["bun", join(import.meta.dir, "diff.ts"), "--show", "3", "--out", join(LITE, "soundscript/.scratch/infer-port/diff-test.json"), ...args]);
  return p.stdout.toString() + p.stderr.toString();
};
const counts = (out: string, has: string) => {
  const line = out.split("\n").find((l) => l.includes(has)) ?? "";
  const n = (k: string) => Number(line.split(`${k} `)[1]?.split(" ")[0] ?? NaN);
  return { same: n("SAME"), different: n("DIFFERENT"), notCovered: n("NOT COVERED") };
};
test("the port and the Checker agree on the corpus and the probes; the control differs", () => {
  const out = diff("--control", "--file", join(import.meta.dir, "probes/wide.ts"), "--file", join(import.meta.dir, "probes/wide-state.ts"), "--file", join(import.meta.dir, "probes/jsx.tsx"));
  const main = counts(out, " sources, ");
  expect(main.same).toBeGreaterThan(3000);
  expect(counts(out, "control (").different).toBeGreaterThan(0);
  expect(out).toContain("sources whose result the port's run changed: 0");
  // DIFFERENT counts the cells diff.ts's EXPECTED names (Variable<T> has no members, 2026-11-30); assert its own verdict.
  // 2026-12-04: this fails on two rows only, ss: and ssx:lite/soundscript/.scratch/checker-port/probes/mapnoargs.ss.ts
  // @364 (cell f, a bare Map). Both sides here run on the frozen registry and crash, with different messages ('x.k' and
  // 's.k'). The notebook itself no longer crashes there (lopebooks 9db369c1 gives [type]). REAL CRASH is 18: the same
  // crash on both sides, in mapnoargs (6 cells, ts and tsx) and in reject S1.10#18, #21, #22 and their 3 inline twins.
  // No crash is expected. The probe folder is git-ignored, so a checkout without it passes here.
  expect(out.split("\n").filter((l) => l.startsWith("  unexpected "))).toEqual([]);
  expect(out).toMatch(/^cells: unexpected 0; expected \d+$/m);
}, 120000);

test("checkSources and the md cells agree on the module probes; each md control differs", () => {
  const out = diff("--module-only", "--only", "probe:", "--control-module");
  const main = counts(out, "whole module: ");
  expect(main).toEqual({ same: 10, different: 0, notCovered: 0 });
  const controls = out.split("\n").filter((l) => l.startsWith("control module ("));
  expect(controls.length).toBe(9);
  for (const l of controls) expect(counts(l, "control module (").different).toBeGreaterThan(0);
}, 600000);
