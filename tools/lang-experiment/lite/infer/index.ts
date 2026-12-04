// Test tooling for the cells of lite/infer: the one-cell check (ixCheckFn) run on its own, and checkSources run on a copy of the cells (diff.ts's controls, module-time.ts). The shipped checker is
// lite/core.ts over the cells of lite/infer. The one-cell check runs on the frozen registry.ts (lite/infer/frozen/ts/), whose
// Checker diff.ts compares it with; checkSources on a copy runs on the shipped registry cells.
import { makeReg as regView, regCore, globalsOf } from "./frozen/ts/core.ts";
import type { Sources, CheckOpts, CheckRun } from "../page-types.ts";
import type { Parsed } from "./frozen/ts/parse.ts";
import type { Registry } from "./frozen/ts/registry.ts";
import type { IxReg, IxDiag, IxInput, IxOutput } from "../page-types.ts";
import { kids } from "./frozen/ts/parse.ts";
import { cells as rtCells } from "../rt.ts";
const { runCheck, mdRegistry } = await rtCells();
export { IX_FILES, OW_FILES, MD_FILES } from "../cell-files.ts";
export { globalsOf, mdRegistry, regCore, kids };

// core.ts's view of the registry for one cell
export function makeReg(reg: Registry, P: Parsed): IxReg & { restore: () => void; requeue: (ds: IxDiag[]) => void } {
  return regView(reg, P);
}
// the cells of a Runtime of the modules (../rt.ts cells, or cellsWith for one with cells replaced)
export type IxLinked = Record<string, any>;
export function runIx(L: IxLinked, reg: Registry, P: Parsed, input: Omit<IxInput, "globals">): IxOutput {
  const R = makeReg(reg, P);
  try { return L.ixCheckFn(R, { ...input, globals: globalsOf(reg) }); } finally { R.restore(); }
}
export type MdLinked = Record<string, any>;
export type MdRun = CheckRun;
// checkSources by a linked copy of the md cells
export const runMd = (L: MdLinked, src: Sources, opts: CheckOpts = {}): MdRun => runCheck(L.mdCheckSources, src, opts);
