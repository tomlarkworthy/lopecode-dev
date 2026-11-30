// stage 6 (engines): the engines a page cell takes, cells of the runtime module, so a module imports them
// (import { workerEngine } from "@tomlarkworthy/soundscript-runtime"); the checker gives them the type Engine
// (engineImport). An engine needs the page's services (EngineServices): the texts it sends and the hooks it reads
// the page with. The notebook's tooling (core.ojs ss_engineServices) redefines engineServices in this module with
// them; until then an engine's instantiate throws. Each engine made is in liveEngines, which an edit reaches (forwardEdit)
import { engineOf, keepEdits, type EngineKind, type EngineSources, type PageHooks, type EditDef, type EditStore } from "../engine-host.ts";
// ready: settles when the page can answer the hooks (core.ojs: ss_outside made); an engine cell resolves after it, as
// instantiate reads the hooks at once (a cell computed at load would throw)
export type EngineServices = { readonly sources: () => Promise<EngineSources>; readonly hooks: PageHooks; readonly ready?: Promise<unknown> };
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
  return Promise.resolve(s.ready).then(() => e.engine);
};
export const hereEngine = engineFor("here", engineServices);
export const workerEngine = engineFor("worker", engineServices);
// the pool: an instance is n copies of the module, each on a worker engine of its own (n: hardwareConcurrency - 1,
// at most 8). Each fed input goes to every copy; copy k takes poolIndex k and poolSize n (the runtime module's cells,
// 0 and 1 elsewhere), so the module splits its work by them. A member gives every copy's values: one copy's in order,
// the copies' in the order they arrive. A state cell of the module is each copy's own. The copies are made at the
// first observed member and closed (their Workers end) when no member is observed, or when the engine is replaced
export const poolSizeOf = (): number => Math.max(1, Math.min(8, ((globalThis as any).navigator?.hardwareConcurrency ?? 2) - 1));
let poolSeq = 0;
type PoolInst = { copies: () => readonly PageEngine[]; outs: () => readonly object[] };
// a pool engine's handle (its close, and statsOf and probe of an instance, one answer per running copy), and each
// pool instance's copies
export const pools = new WeakMap<object, { close: () => void; statsOf: (inst: object) => Promise<unknown[]>; probe: (inst: object, names: string[], module?: string) => Promise<unknown[]>; instances: () => number }>();
const poolInsts = new WeakMap<object, PoolInst>();
export const poolFor = (s: EngineServices | null, n: number = poolSizeOf()): Promise<PageEngine["engine"] | typeof noEngine> => {
  if (s === null) return Promise.resolve(noEngine);
  const closers = new Set<() => void>();
  let closed = false;
  const instantiate = (module: string, inputs: Record<string, unknown> = {}) => {
    if (closed) throw new Error(`instantiate ${module}: this pool engine was replaced`);
    const cells = s.hooks.cellsOf(module, Object.values(inputs).map((h: any) => h?.module ?? null)), states = s.hooks.stateCellsOf(module);
    const at = ++poolSeq, merges = new Set<ReturnType<typeof mergeOf>>();
    let copies: PageEngine[] | null = null, raws: { out: object; makers: Map<string, () => any> }[] = [];
    const open = () => {
      if (closed) throw new Error(`${module}: this pool engine was replaced`);
      if (copies === null) {
        copies = Array.from({ length: n }, (_, k) => {
          const e = engineOf("worker", s.sources, s.hooks, editLog, () => liveEngines.add(e), { poolIndex: k, poolSize: n }), close = e.close;
          e.close = () => { liveEngines.delete(e); close(); };
          return e;
        });
        raws = copies.map((e) => (e.engine.instantiate as any)(module, inputs, { cells, states }));
        closers.add(shut);
      }
      return raws;
    };
    const shut = () => { if (copies === null) return; for (const m of merges) m.drop(); for (const e of copies) e.close(); copies = null; raws = []; closers.delete(shut); };
    const idle = () => { if ([...merges].every((m) => m.paused())) shut(); };
    const inst: Record<string, unknown> = {};
    for (const cell of cells) {
      let it: ReturnType<typeof mergeOf> | null = null;
      inst[cell] = s.hooks.member(inst, null, `${module}#pool${at}.${cell}`, () => {
        if (it) merges.delete(it);
        it = mergeOf(() => open().map((r) => r.makers.get(cell)!()), idle);
        merges.add(it);
        return it;
      }, () => it?.pause(), () => it?.observe());
    }
    const out = Object.freeze(inst);
    poolInsts.set(out, { copies: () => copies ?? [], outs: () => raws.map((r) => r.out) });
    return out;
  };
  const engine = Object.freeze({ instantiate });
  const each = (inst: object, f: (e: PageEngine, out: object) => Promise<unknown>) => {
    const p = poolInsts.get(inst);
    if (!p) return Promise.reject(new Error("not an instance of a pool engine"));
    const cs = p.copies(), os = p.outs();
    return Promise.all(cs.map((e, k) => f(e, os[k])));
  };
  pools.set(engine, {
    close: () => { closed = true; for (const c of [...closers]) c(); },
    statsOf: (inst) => each(inst, (e, out) => e.statsOf(out as any)),
    probe: (inst, names, module) => each(inst, (e, out) => (e.probe as any)(out, names, module)),
    instances: () => closers.size,
  });
  return Promise.resolve(s.ready).then(() => engine);
};
// one iterator of the values of several, in the order they arrive. open makes the copies' iterators (again after
// drop, when the copies were closed); pause, observe and return reach each, and a pause calls idle. A copy's next is
// asked for only while the merge is observed, so a pause is not undone by a value already on its way
const mergeOf = (open: () => any[], idle: () => void) => {
  const q: unknown[] = [];
  let its: any[] | null = null, waiting = new Set<any>(), wake: ((r: IteratorResult<unknown>) => void) | null = null, done = false, paused = false;
  const put = (v: unknown) => { if (wake) { const w = wake; wake = null; w({ value: v, done: false }); } else q.push(v); };
  const pump = (it: any, set: Set<any>) => { set.delete(it); it.next().then((r: IteratorResult<unknown>) => { if (set !== waiting) return; set.add(it); if (r.done || done || paused) return; put(r.value); pump(it, set); }); };
  const start = () => {
    paused = false;
    if (its === null) { its = open(); waiting = new Set(its); } else for (const it of its) it.observe();
    for (const it of [...waiting]) pump(it, waiting);
  };
  return {
    // a merge made and not yet started (a member nobody listens to) holds no copy open
    paused: () => paused || done || its === null,
    // the copies were closed: their iterators are dropped, and the next start opens new ones
    drop() { its = null; waiting = new Set(); },
    next() {
      if (done) return Promise.resolve({ value: undefined, done: true });
      start();
      if (q.length) return Promise.resolve({ value: q.shift(), done: false });
      return new Promise<IteratorResult<unknown>>((r) => { wake = r; });
    },
    return() { done = true; for (const it of its ?? []) it.return(); wake?.({ value: undefined, done: true }); wake = null; idle(); return Promise.resolve({ value: undefined, done: true }); },
    pause() { paused = true; for (const it of its ?? []) it.pause(); q.length = 0; idle(); },
    observe() { if (!done) start(); },
  };
};
// the runtime module's pool engine; when engineServices changes, the pool it replaces is closed
let lastPool: object | null = null;
const poolReplacing = (s: EngineServices | null) => {
  if (lastPool) pools.get(lastPool)?.close();
  const p = poolFor(s);
  void p.then((e) => { lastPool = e; });
  return p;
};
export const poolEngine = poolReplacing(engineServices);
// an edit of a module the page defines (core.ojs ss_language defineAll), in the same synchronous step: kept in the
// log (keep false: not kept: a test's definitions, the port's define(defs, false)), and sent in one message to each
// engine that has sent that module (an instance holds it); the others take it from the log at a start
export const forwardEdit = (module: string, defs: readonly EditDef[], keep = true): number => {
  if (keep) keepEdits(editLog, defs);
  let n = 0;
  for (const e of liveEngines) if (e.forward(module, defs, false)) n++;
  return n;
};
