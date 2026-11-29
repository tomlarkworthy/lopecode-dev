// The cells of lite/infer: their types. The sections' file lists are in cell-files.ts.
// Since the Runtime loader (rt.ts, 2026-11-29) this file only re-exports types; bun takes the cells' values from
// rt.ts cells(). The page drops a cell file's import of it, and the name is the cell.
export type * from "./infer/ix-types.ss.ts";
export type * from "./infer/md-types.ss.ts";
export type * from "./infer/rg-types.ss.ts";
export type * from "./infer/cp-types.ss.ts";
