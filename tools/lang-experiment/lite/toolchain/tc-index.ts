// The tc cells (tc-*.ss.ts): their types. The file list is in ../cell-files.ts; the controls are tc-controls.ts.
// Since the Runtime loader (../rt.ts, 2026-11-29) this file only re-exports types; bun takes the cells' values from
// rt.ts cells(). The page drops a cell file's import of it, and the name is the cell.
export type * from "./tc-types.ss.ts";

// The cells' values, for tsc and an editor: the cell files import them from here. Bun takes the values from rt.ts
// cells(), and the build drops a cell file's imports. This file does not run: `cells` has no value.
import type { Linked } from "../rt.ts";
import type * as C0 from "./tc-build.ss.ts";
import type * as C1 from "./tc-ctx.ss.ts";
import type * as C2 from "./tc-cuts.ss.ts";
import type * as C3 from "./tc-decomp.ss.ts";
import type * as C4 from "./tc-modjs.ss.ts";
import type * as C5 from "./tc-reg.ss.ts";
import type * as C6 from "./tc-text.ss.ts";
declare const cells: Linked<typeof C0> & Linked<typeof C1> & Linked<typeof C2> & Linked<typeof C3> & Linked<typeof C4> & Linked<typeof C5> & Linked<typeof C6>;
export const { tcCompileCell, tcCompileCellText, tcCompileModule, tcAcceptedOf, tcCellStates, tcContextFromCheck,
  tcContextOf, tcSplitCells, tcWhyOf, tcCommentTypes, tcCompileTypes, tcDecompileTypes, tcErase, tcUncommentTypes,
  tcDecompileModule, tcDecompileVariable, tcKinds, tcParseCompiled, tcFromObservableVariables, tcModuleJs,
  tcSyntaxStub, tcCALLS, tcCAPABILITIES, tcCaps, tcCellOfVariable, tcEsc, tcHandleName, tcINPUTS, tcInputsIn,
  tcIsDuplicateKey, tcKeyOfVariable, tcLANG, tcLangOf, tcOjsInputGlobals, tcPRELUDE_HOME, tcPrelude,
  tcRuntimeCells, tcSTATE_VALUE, tcUnesc, tcVariableName } = cells;
