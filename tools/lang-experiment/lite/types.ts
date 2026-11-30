// The checker's SoundScript cells of types.ss.ts, subtype.ss.ts, walks.ss.ts, messages.ss.ts and island.ss.ts: their types.
// Since the Runtime loader (rt.ts, 2026-11-29) this file only re-exports types; bun takes the cells' values from
// rt.ts cells(). The page drops a cell file's import of it, and the name is the cell.
export type { Flags, Param, Fn, Prop, Rec, Named, Ty, Subst, TyJ, FnJ, RecJ, PropJ, ParamJ, ImportedCell, ModuleRecord, ShellCell, ModuleImport } from "./types.ss.ts";
export type { IslandCell, IslandSpec, Island } from "./island.ss.ts";
export type { RegOps, DeclOps, DeclInfo, Sub, FnSub, Unify, PlainR } from "./subtype.ss.ts";

// The cells' values, for tsc and an editor: the cell files import them from here. Bun takes the values from rt.ts
// cells(), and the build drops a cell file's imports. This file does not run: `cells` has no value.
import type { Linked } from "./rt.ts";
import type * as C0 from "./island.ss.ts";
import type * as C1 from "./subtype.ss.ts";
import type * as C2 from "./types.ss.ts";
import type * as C3 from "./walks.ss.ts";
declare const cells: Linked<typeof C0> & Linked<typeof C1> & Linked<typeof C2> & Linked<typeof C3>;
export const { islandWith, callSigsWith, isAliasWith, iterElemWith, memberOfWith, memberWith, subWith, unifyWith,
  ALLOWED_GLOBALS, PRELUDE_FNS, TYPED_ARRAYS, cloneProblemWith } = cells;
