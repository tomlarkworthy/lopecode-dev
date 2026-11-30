// stage 6 (engines): the engines a page cell takes, cells of the runtime module, so a module imports them
// (import { workerEngine } from "@tomlarkworthy/soundscript-runtime"); the checker gives them the type Engine
// (engineImport). An engine needs the page's services (EngineServices): the texts it sends and the hooks it reads
// the page with. The notebook's tooling (core.ojs ss_engineServices) redefines engineServices in this module with
// them; until then an engine's instantiate throws. Each engine made is in liveEngines, which an edit reaches (forwardEdit)
import { engineOf, keepEdits, type EngineKind, type EngineSources, type PageHooks, type EditDef, type EditStore } from "../engine-host.ts";
export type EngineServices = { readonly sources: () => Promise<EngineSources>; readonly hooks: PageHooks };
export type PageEngine = ReturnType<typeof engineOf>;
export const engineServices: EngineServices | null = null;
export const liveEngines = new Set<PageEngine>();
// stage 7: the edits forwardEdit was given, which an engine made later gets at its first start (an engine sends
// the module texts the page loaded, which an edit since then changed). Stage 8: per module, the last definition of
// each name, so it grows with the names ever defined, not with the edits. Stage 9: it is every engine's one store
// (engineOf's store): an instance's start takes the kept edits of its import closure
export const editLog: EditStore = new Map();
// with no services (a page without the tooling, or bun's load of the cells) an engine's instantiate throws
const noEngine = Object.freeze({ instantiate: (module: string): never => { throw new Error(`no engine on this page to run ${module}: engineServices is not defined`); } });
// the engine reads the services' sources, and joins liveEngines, at its first start (engineOf): a page whose cells
// only import an engine starts no Worker and decodes no module text
export const engineFor = (kind: EngineKind, s: EngineServices | null): Promise<PageEngine["engine"] | typeof noEngine> => {
  if (s === null) return Promise.resolve(noEngine);
  const e = engineOf(kind, s.sources, s.hooks, editLog, () => liveEngines.add(e)), close = e.close;
  // a closed engine leaves liveEngines
  e.close = () => { liveEngines.delete(e); close(); };
  return Promise.resolve(e.engine);
};
export const hereEngine = engineFor("here", engineServices);
export const workerEngine = engineFor("worker", engineServices);
// an edit of a module the page defines (core.ojs ss_language defineAll), in the same synchronous step: kept in the
// log (keep false: not kept: a test's definitions, the port's define(defs, false)), and sent in one message to each
// engine that has sent that module (an instance holds it); the others take it from the log at a start
export const forwardEdit = (module: string, defs: readonly EditDef[], keep = true): number => {
  if (keep) keepEdits(editLog, defs);
  let n = 0;
  for (const e of liveEngines) if (e.forward(module, defs, false)) n++;
  return n;
};
