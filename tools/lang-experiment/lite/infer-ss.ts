// The cells of lite/infer: their types. The sections' file lists are in cell-files.ts.
// Since the Runtime loader (rt.ts, 2026-11-29) this file only re-exports types; bun takes the cells' values from
// rt.ts cells(). The page drops a cell file's import of it, and the name is the cell.
export type * from "./infer/ix-types.ss.ts";
export type * from "./infer/md-types.ss.ts";
export type * from "./infer/rg-types.ss.ts";
export type * from "./infer/cp-types.ss.ts";

// The cells' values, for tsc and an editor: the cell files import them from here. Bun takes the values from rt.ts
// cells(), and the build drops a cell file's imports. This file does not run: `cells` has no value.
import type { Linked } from "./rt.ts";
import type * as C0 from "./infer/cp-facts.ss.ts";
import type * as C1 from "./infer/cp-members.ss.ts";
import type * as C2 from "./infer/cp-modes.ss.ts";
import type * as C3 from "./infer/cp-param.ss.ts";
import type * as C4 from "./infer/md-cell.ss.ts";
import type * as C5 from "./infer/md-entry.ss.ts";
import type * as C6 from "./infer/rg-convert.ss.ts";
import type * as C7 from "./infer/rg-ctl.ss.ts";
import type * as C8 from "./infer/rg-expand.ss.ts";
import type * as C9 from "./infer/rg-load.ss.ts";
import type * as C10 from "./infer/rg-sig.ss.ts";
import type * as C11 from "./infer/rg-view.ss.ts";
import type * as C12 from "./infer/md-inject.ss.ts";
import type * as C13 from "./infer/md-incr.ss.ts";
declare const cells: Linked<typeof C0> & Linked<typeof C1> & Linked<typeof C2> & Linked<typeof C3> & Linked<typeof C4> & Linked<typeof C5> & Linked<typeof C6> & Linked<typeof C7> & Linked<typeof C8> & Linked<typeof C9> & Linked<typeof C10> & Linked<typeof C11> & Linked<typeof C12> & Linked<typeof C13>;
export const { cpFactCalls, cpMembersOf, cpPH, cpCompletionsAt, cpTypeNames, cpAddParameter, cpAnnotationOf,
  PROTO_MEMBER_MSG, mdProtoMembers, mdCheckSources, rgConvert, rgFresh, rgFreshCtl, rgPeekClose, rgPeekOpen,
  rgTake, rgExpand, rgIfaceRec, rgQuietGo, rgSub, rgLoad, rgSkip, rgLiteral, rgSig, RG_CONVERSION_MEMBERS,
  RG_GAP_RULE, rgBuiltin, rgForeignValues, rgGlobals, rgHasTypeQuery, rgIsTypedArray, rgMayHide, rgMissingUser,
  rgMustParse, importOf, importKeyText, mdHash, importName, moduleRecordOf, rgOriginOf, rgPeekType, rgRecord, rgRestOf, rgUserDeclSpans } = cells;
