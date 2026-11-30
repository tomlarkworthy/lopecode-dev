// stage 6 (engines): the engines a page cell takes, cells of the runtime module, so a module imports them
// (import { workerEngine } from "@tomlarkworthy/soundscript-runtime"); the checker gives them the type Engine
// (engineImport). An engine needs the page's services (EngineServices): the texts it sends and the hooks it reads
// the page with. The notebook's tooling (core.ojs ss_engineServices) redefines engineServices in this module with
// them; until then an engine's instantiate throws. Each engine made is in liveEngines, which an edit reaches (forwardEdit)
import { engineOf, type EngineKind, type EngineSources, type PageHooks, type EditDef } from "../engine-host.ts";
export type EngineServices = { readonly sources: () => Promise<EngineSources>; readonly hooks: PageHooks };
export type PageEngine = ReturnType<typeof engineOf>;
export const engineServices: EngineServices | null = null;
export const liveEngines = new Set<PageEngine>();
// stage 7: the edits forwardEdit was given, which an engine made later gets before its first start (an engine sends
// the module texts the page loaded, which an edit since then changed). Stage 8: per module, the last definition of
// each name (a cell, a deletion or an import's local name), so the log holds one entry per name ever defined, not
// one per edit, and a later engine gets the present source. Each module's entries go in one message
export const editLog = new Map<string, Map<string, EditDef>>();
const localOf = (d: EditDef) => `${d.module}\u0000${"import" in d ? d.import.local : d.name}`;
// with no services (a page without the tooling, or bun's load of the cells) an engine's instantiate throws
const noEngine = Object.freeze({ instantiate: (module: string): never => { throw new Error(`no engine on this page to run ${module}: engineServices is not defined`); } });
export const engineFor = (kind: EngineKind, s: EngineServices | null): Promise<PageEngine["engine"] | typeof noEngine> =>
  s === null ? Promise.resolve(noEngine) : s.sources().then((src) => {
    const e = engineOf(kind, src, s.hooks), close = e.close;
    for (const [module, defs] of editLog) e.forward(module, [...defs.values()]);
    // a closed engine leaves liveEngines
    e.close = () => { liveEngines.delete(e); close(); };
    liveEngines.add(e);
    return e.engine;
  });
export const hereEngine = engineFor("here", engineServices);
export const workerEngine = engineFor("worker", engineServices);
// an edit of a module the page defines (core.ojs ss_language defineAll), in the same synchronous step: each engine
// that has sent that module (an instance holds it) gets the definitions in one message, and the others keep them
// for the first start that sends the module
// keep false: the engines get the edit, the log does not (a test's definitions, the port's define(defs, false))
export const forwardEdit = (module: string, defs: readonly EditDef[], keep = true): number => {
  if (keep) {
  const kept = editLog.get(module) ?? editLog.set(module, new Map()).get(module)!;
  // a name defined again goes to the end, so the order is the order of the last definitions
  for (const d of defs) { kept.delete(localOf(d)); kept.set(localOf(d), d); }
  }
  let n = 0;
  for (const e of liveEngines) if (e.forward(module, defs)) n++;
  return n;
};
