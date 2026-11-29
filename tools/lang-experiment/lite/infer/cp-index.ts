// The completion and facts cells (cp-*.ss.ts) for the tools that read them on their own: the file list. The cells
// are cells of the checker module (../rt.ts cells, cellsWith for a copy with cells replaced); the glue that runs them is
// ../complete.ts and ../facts.ts, which take the record of cells.
export { CP_FILES } from "../cell-files.ts";
export type CpLinked = Record<string, any>;
