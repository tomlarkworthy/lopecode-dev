// Boots a SoundScript notebook in bun as bun-verify does (lope-runtime + its capabilities) and waits until the page's
// load work is idle. Returns the core module's value(name), the runtime and the execution.
import { loadNotebook } from "../../lope-runtime.js";
import { ALL } from "../bun-verify/capabilities.ts";
import { waitLoadWork } from "../bun-verify/boot-wait.ts";

export async function boot(path: string, { verbose = false } = {}) {
  if (!verbose) for (const k of ["log", "info", "warn", "error", "debug"] as const) (console as any)[k] = () => {};
  process.on("unhandledRejection", () => {});
  for (const c of ALL) c.preBoot?.();
  const t0 = performance.now();
  const ex: any = await loadNotebook(path, {
    settleTimeout: 30000, pollInterval: 100,
    instrument: (runtime: any) => { for (const c of ALL) c.install((n: string) => runtime._global(n), runtime); },
  });
  const rt = ex.runtime;
  const core = rt.mains.get("@tomlarkworthy/soundscript");
  // the page's load work (bun-verify/boot-wait.ts); a boot that ends with it pending throws
  await waitLoadWork(rt);
  const value = (n: string, m = core) => m.value(n);
  return { ex, rt, core, value, bootMs: performance.now() - t0 };
}
