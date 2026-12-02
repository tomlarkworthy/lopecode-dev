// Boots a SoundScript notebook in bun as bun-verify does (lope-runtime + its capabilities) and waits until the page's
// load work is idle. Returns the core module's value(name), the runtime and the execution.
import { loadNotebook } from "../../lope-runtime.js";
import { ALL } from "../bun-verify/capabilities.ts";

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
  const valueOf = (n: string) => [...rt._variables].find((v: any) => v._name === n && v._module === core)?._value;
  // the page's idle predicate: lint client idle, no module waiting for the checker's record, nothing held
  const pending = () => { const L = valueOf("ss_language"), O = valueOf("ss_outside"), S = valueOf("ss_sent");
    return L ? [L.lintPort.usable() && !L.lintPort.idle(), O?.waiting.size, S?.busy?.()].some(Boolean) : true; };
  for (let i = 0; i < 600 && pending(); i++) { rt._computeNow(); await new Promise((r) => setTimeout(r, 100)); }
  const value = (n: string, m = core) => m.value(n);
  return { ex, rt, core, value, bootMs: performance.now() - t0 };
}
