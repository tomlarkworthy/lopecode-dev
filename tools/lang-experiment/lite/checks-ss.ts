// The cells of checks.ss.ts: their types.
// Since the Runtime loader (rt.ts, 2026-11-29) this file only re-exports types; bun takes the cells' values from
// rt.ts cells(). The page drops a cell file's import of it, and the name is the cell.
export type { CheckOutside, CellText, StoodIn, CellVerdict } from "./checks.ss.ts";
