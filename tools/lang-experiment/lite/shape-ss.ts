// The cells of shape.ss.ts: their types.
// Since the Runtime loader (rt.ts, 2026-11-29) this file only re-exports types; bun takes the cells' values from
// rt.ts cells(). The page drops a cell file's import of it, and the name is the cell.
export type { TypeShape, ShapeErr, ShapeOr, Expansion } from "./shape.ss.ts";

// The cells' values, for tsc and an editor: the cell files import them from here. Bun takes the values from rt.ts
// cells(), and the build drops a cell file's imports. This file does not run: `cells` has no value.
import type { Linked } from "./rt.ts";
import type * as C0 from "./shape.ss.ts";
declare const cells: Linked<typeof C0>;
export const { boundaryShapeAt, shapeAt } = cells;
