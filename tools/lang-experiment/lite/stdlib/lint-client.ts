// stage 7: the page's side of the lint on an engine instance of the checker, with the interface of core.ojs
// ss_lintPort (check, define, warm, idle, usable, stats, control, restart), so ss_language takes either one.
// Every request of the port goes here: the editor's lint, apply's check and plan, a recompile's plan, the types of a
// module and the warm-up; the instance's lintAnswerOf runs lintRun for each, as the port's worker does.
// - One request is in the instance at a time; a newer request of the same owner replaces its queued one (null), as
//   the port's does. The request carries the epoch it is asked under (choice 8).
// - The memo: the stored entries of a module (memoRaw, ss_memoStore.raw) go in with the module's first request; the
//   entries each answer made (fresh) come back as a delta and are added to the page's record, so a record stored
//   again (a new module) holds them and the instance's memo loses nothing.
// - An edit of the checker or the runtime (editDefs, in the edit's own message; then define) moves to a new epoch:
//   the record of the new epoch is empty, a request in the instance gets null, and the queued ones go under the new
//   epoch. The port drops its memo only when the memo stamp changed; this drops it on each such edit.
// - The checker changed another way (stamp differs from the one the edits give): check gives false, as the port's.
export type LintSession = {
  ask: (a: { seq: number; epoch: number; q: string }) => void;
  store: (s: string) => void;
  onAnswer: (f: (x: { seq: number; a: string; fresh: string } | null) => void) => void;
  close: () => void;
};
export type LintClientOpts = {
  start: () => Promise<LintSession>;
  memoRaw: (module: string) => string | null;
  stamp: () => unknown;
  checker: string;
  runtime: string;
  // sends definitions to the engine (the runtime module's forwardEdit): at start, the client's own lintEpoch, so an
  // instance that took an older epoch from the engine's edit log (an earlier client's) has this client's
  forward?: (module: string, defs: { module: string; name: string; inputs: string[]; definition: string }[], keep?: boolean) => unknown;
  // a clock for stats.ms (the page's performance.now)
  now?: () => number;
  // stage 8: the port's watch on the engine: f gets each value of a cell of module, observed in an instance of
  // module on the checker's engine as a page cell observes it (on(inst.name, action)); type is the cell's type.
  // Gives the function that stops it
  watch?: (module: string, name: string, f: (v: unknown) => void, type: string) => Promise<() => void>;
};
const enc = (_k: string, v: unknown) => (v instanceof Map ? { $map: [...v] } : v instanceof Set ? { $set: [...v] } : v);
const dec = (_k: string, v: any) => (v && typeof v === "object" && !Array.isArray(v) ? ("$map" in v ? new Map(v.$map) : "$set" in v ? new Set(v.$set) : v) : v);
type Req = { q: any; owner: unknown; resolve: (r: any) => void; seq?: number; at?: number };
export const lintClient = (o: LintClientOpts) => {
  const stats = { starts: 0, failed: null as string | null, superseded: 0, queued: 0, replies: 0, defines: 0, lastDefs: 0, lastHits: null as any, ms: [] as number[], stores: 0, storedEntries: 0, freshEntries: 0, nulled: 0, errors: 0 };
  const control = { off: false, breakInit: false };
  let S: Promise<LintSession | null> | null = null, live: LintSession | null = null, dead = false, seq = 0, epoch = 0, expected = o.stamp();
  // coldFrom (the port's rechecking): after a checker edit, until a module's first request posted after it is answered,
  // the instance checks that module with an empty memo; an editor of it marks its diagnostics meanwhile
  let busy: Req | null = null, gen = 0, coldFrom = Infinity, warmed = new Set<string>();
  const queue: Req[] = [];
  // the record of the current epoch: per module, its entries (stored, then the deltas)
  let record = new Map<string, Map<string, unknown>>();
  const inStep = () => o.stamp() === expected;
  const fail = (why: string) => {
    stats.failed = why;
    dead = true;
    for (const x of [...(busy ? [busy] : []), ...queue]) x.resolve(false);
    busy = null;
    queue.length = 0;
    try { live?.close(); } catch {}
    live = null;
  };
  const storeNow = () => {
    if (!live) return;
    stats.stores++;
    live.store(JSON.stringify({ epoch, modules: [...record].map(([m, es]) => [m, JSON.stringify([...es], enc)]) }));
  };
  const answered = (x: { seq: number; a: string; fresh: string } | null) => {
    if (!x || !busy || x.seq !== busy.seq) return;
    if (x.seq >= coldFrom) warmed.add(busy.q.moduleName ?? "");
    const b = busy;
    busy = null;
    stats.replies++;
    if (o.now && b.at !== undefined) stats.ms.push(o.now() - b.at);
    let A: any;
    try {
      A = JSON.parse(x.a, dec);
      for (const [m, es] of JSON.parse(x.fresh, dec) as [string, [string, unknown][]][]) {
        const mm = record.get(m) ?? record.set(m, new Map()).get(m)!;
        for (const [k, e] of es) { mm.set(k, e); stats.freshEntries++; }
      }
    } catch (e) { A = { error: String(e) }; }
    if (!A || typeof A !== "object") A = { error: `an answer of ${x.a}` };
    if (A.error) { stats.errors++; b.resolve(false); }
    else {
      stats.lastHits = A.hits ?? null;
      if (b.owner !== null && queue.some((y) => y.owner === b.owner)) { stats.superseded++; b.resolve(null); } else b.resolve(A.r);
    }
    next();
  };
  const start = () => {
    if (S) return S;
    stats.starts++;
    stats.failed = null;
    dead = false;
    const g = ++gen;
    S = (async () => {
      if (control.breakInit) throw new Error("a broken start (test)");
      const s = await o.start();
      // a restart while this start waited: this session is not the client's
      if (g !== gen) { try { s.close(); } catch {} return null; }
      s.onAnswer(answered);
      live = s;
      o.forward?.(o.checker, [{ module: o.checker, name: "lintEpoch", inputs: [], definition: `() => ${epoch}` }]);
      storeNow();
      return s;
    })().catch((e) => { if (g === gen) fail(String((e as Error)?.message ?? e)); return null; });
    return S;
  };
  // a request that cannot be sent (no session, a stored memo or a query that does not serialise) gives false
  const post = (x: Req) => {
    let q: string;
    try {
      if (!live) throw new Error("no session");
      const m = x.q.moduleName ?? "";
      if (!record.has(m)) {
        const raw = o.memoRaw(m), es = new Map<string, unknown>(raw ? JSON.parse(raw, dec) : []);
        stats.storedEntries += es.size;
        record.set(m, es);
        storeNow();
      }
      q = JSON.stringify(x.q, enc);
    } catch {
      stats.errors++;
      x.resolve(false);
      next();
      return;
    }
    busy = x;
    x.seq = ++seq;
    if (o.now) x.at = o.now();
    live!.ask({ seq: x.seq, epoch, q });
  };
  const next = () => { if (!busy && queue.length && live) post(queue.shift()!); };
  // a started session takes the request in this step (the port posts it at once too)
  const check = (q: any, owner: unknown = null): Promise<any> => {
    if (control.off || !inStep()) return Promise.resolve(false);
    if (live && !dead) return enqueue(q, owner);
    return start().then((s) => (!s || dead ? false : enqueue(q, owner)));
  };
  const enqueue = (q: any, owner: unknown): Promise<any> =>
    new Promise((resolve) => {
      const x: Req = { q, owner, resolve };
      if (!busy) return post(x);
      for (const y of queue.filter((y) => owner !== null && y.owner === owner)) { stats.superseded++; y.resolve(null); queue.splice(queue.indexOf(y), 1); }
      stats.queued++;
      queue.push(x);
    });
  // the definitions an edit of module adds to its own message to the engines: a new epoch for the checker's lint
  const editDefs = (module: string) => (module === o.checker || module === o.runtime ? [{ module: o.checker, name: "lintEpoch", inputs: [], definition: `() => ${++epoch}` }] : []);
  // after an edit of the checker or the runtime was sent (the definitions themselves went with editDefs): the new
  // epoch's empty record; a request in the instance is answered no more (null), the queued ones go under the epoch
  // defs not yet sent to the engine (sent false, as the port's define is called) go now, one message per module, so
  // the definitions of one module are defined there in one step (S8.3); core.ojs defineAll has sent its own (sent
  // true). keep false: not kept for an engine made later, as the port does not keep them
  const define = (defs: unknown[], keep = true, _drop = true, sent = false) => {
    if (!sent && o.forward) {
      const by = new Map<string, any[]>();
      for (const d of defs as { module: string }[]) (by.get(d.module) ?? by.set(d.module, []).get(d.module)!).push(d);
      for (const [m, ds] of by) o.forward(m, ds, keep);
    }
    stats.defines++;
    stats.lastDefs = defs.length;
    if (live) { coldFrom = seq + 1; warmed = new Set(); }
    expected = o.stamp();
    record = new Map();
    if (busy) { stats.nulled++; const b = busy; busy = null; b.resolve(null); }
    storeNow();
    next();
  };
  const warm = () => { if (!S && !control.off && inStep()) void start(); };
  const idle = () => !busy && !queue.length;
  const restart = () => { gen++; if (live || S) fail("restarted"); S = null; dead = false; record = new Map(); };
  // a module's entries in the record, as ss_memoStore.raw gives them (JSON text)
  const entriesOf = (module: string) => JSON.stringify([...(record.get(module) ?? new Map())], enc);
  const watch = (module: string, name: string, f: (v: unknown) => void, type = "unknown") => {
    if (!o.watch) throw new Error("this lint client has no engine to watch a cell on");
    return o.watch(module, name, f, type);
  };
  const rechecking = (module?: string) => coldFrom !== Infinity && (module === undefined ? warmed.size === 0 : !warmed.has(module));
  return { kind: "engine" as const, check, define, editDefs, warm, idle, watch, rechecking, stats, control, usable: () => !control.off && inStep() && !dead, restart, entriesOf };
};
