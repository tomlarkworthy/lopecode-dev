// The acorn cells: their types.
// Since the Runtime loader (../rt.ts, 2026-11-29) this file only re-exports types; bun takes the cells' values from
// rt.ts cells(). The page drops a cell file's import of it, and the name is the cell.
export type * from "./acorn-types.ss.ts";
export type { FnNode } from "./acorn.ss.ts";
export type { ModErr, CellAt, ModuleShape, SyntaxDiag, SyntaxResult } from "./syntax.ss.ts";
