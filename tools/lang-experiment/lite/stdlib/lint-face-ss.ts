// The cells of lint-face.ss.ts: their types, for lint.ts. Bun takes the cells' values from rt.ts cells(), and the
// build drops a cell file's imports. This file does not run: `cells` has no value.
export type { LintAsk, LintAnswer, LintStoredRec } from "./lint-face.ss.ts";
import type { Linked } from "../rt.ts";
import type * as C0 from "./lint-face.ss.ts";
declare const cells: Linked<typeof C0>;
export const { lintStoredRec, lintEpoch } = cells;
