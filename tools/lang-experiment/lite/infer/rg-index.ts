// The registry cells (rg-*.ss.ts) for the tools that read them on their own: the file list and the registry the
// checker builds from them (core.ts rgRegistry), which rg-diff.ts compares with registry.ts unit by unit. The cells are
// cells of the checker module (../rt.ts cells, cellsWith for a copy with cells replaced); the glue that makes them a
// Registry is in ../core.ts.
export { RG_FILES } from "../cell-files.ts";
export type { RgRegistry, RgCells } from "../page-types.ts";
import { cells as rtCells } from "../rt.ts";
export const { rgRegistry, mdRegistry, runCheck, rgRecord: RG, RG_GAP_RULE: GAP_RULE, rgRegistryOf, declTreesOf } = await rtCells();
export type RgLinked = Record<string, any>;
