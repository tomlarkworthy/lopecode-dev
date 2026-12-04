// cp-time.ts's stand-in for ../core.ts as lite/complete.ts imports it: checkSources goes to globalThis.__cpCheck when set
import type { Sources, CheckOpts, LiteResult } from "../page-types.ts";
import { cells as rtCells } from "../rt.ts";
const { checkSources: real } = await rtCells();
export type * from "../page-types.ts";
export const checkSources = (src: Sources, opts: CheckOpts = {}): LiteResult => {
  const f = (globalThis as { __cpCheck?: ((s: Sources, o: CheckOpts) => LiteResult) | null }).__cpCheck;
  return f ? f(src, opts) : real(src, opts);
};
