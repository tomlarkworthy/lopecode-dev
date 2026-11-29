// The checker's SoundScript cells of types.ss.ts, subtype.ss.ts, walks.ss.ts, messages.ss.ts and island.ss.ts: their types.
// Since the Runtime loader (rt.ts, 2026-11-29) this file only re-exports types; bun takes the cells' values from
// rt.ts cells(). The page drops a cell file's import of it, and the name is the cell.
export type { Flags, Param, Fn, Prop, Rec, Named, Ty, Subst } from "./types.ss.ts";
export type { IslandCell, IslandSpec, Island } from "./island.ss.ts";
export type { RegOps, DeclOps, DeclInfo, Sub, FnSub, Unify, PlainR } from "./subtype.ss.ts";
