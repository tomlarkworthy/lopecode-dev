// The SoundScript sections' file names and the runtime module's name, as data: ts-cells.ts and the Runtime loader
// (rt.ts) read them before any cell exists. tc-text.ss.ts tcPRELUDE_HOME is the same name; ts-cells.ts checks it.
export const IX_FILES = ["types", "core", "hides", "expr", "ops", "cond", "fn", "stmt", "flow", "lit", "call", "apply", "prelude", "jsx", "entry", "facts"].map((x) => `ix-${x}.ss.ts`);
export const OW_FILES = ["types", "tree", "capture", "place", "flow", "stmt", "loop", "action", "taint", "opaque", "late", "entry"].map((x) => `ow-${x}.ss.ts`);
export const MD_FILES = ["types", "shape", "graph", "inject", "taint", "compile", "value", "run", "decl", "cell", "incr", "facts", "entry"].map((x) => `md-${x}.ss.ts`);
export const CP_FILES = ["types", "text", "members", "modes", "param", "facts"].map((x) => `cp-${x}.ss.ts`);
export const RG_FILES = ["types", "ctl", "convert", "sig", "expand", "load", "view"].map((x) => `rg-${x}.ss.ts`);
export const TC_FILES = ["types", "text", "cuts", "free", "build", "ctx", "decomp", "modjs", "reg"].map((x) => `tc-${x}.ss.ts`);
export const RUNTIME_MODULE = "@tomlarkworthy/soundscript-runtime";
