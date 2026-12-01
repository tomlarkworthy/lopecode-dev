// stage 7: the page's side of the lint on an engine instance of the checker, with the interface of core.ojs
// ss_lintPort (check, define, warm, idle, usable, stats, control, restart), so ss_language takes either one.
// Every request of the port goes here: the editor's lint, apply's check and plan, a recompile's plan, the types of a
// module and the warm-up; the instance's lintAnswerOf runs lintRun for each, as the port's worker does.
// - One request is in the instance at a time; a newer request of the same owner replaces its queued one (null), as
//   the port's does. The request carries the epoch it is asked under (choice 8).
// - The memo: the stored entries of a module (memoRaw, ss_memoStore.raw) go in with the module's first request; the
//   entries each answer made (fresh) come back as a delta and are added to the page's record, so a record stored
//   again (a new module) holds them and the instance's memo loses nothing.
// - An edit of the checker or the runtime that moves the memo stamp (drop; editDefs, in the edit's own message; then
//   define) moves to a new epoch: the record of the new epoch is empty, a request in the instance gets null, and the
//   queued ones go under the new epoch. Any other such edit keeps all three, as the port keeps its memo.
// - stats: ms, the check time each answer gives (the instance's lintRun); rtt, from the post to the answer on the
//   page; pageMs, the page's own time in post and in taking an answer.
// - The checker changed another way (stamp differs from the one the edits give): check gives false, as the port's.
export type LintSession = {
  ask: (a: { seq: number; epoch: number; q: string }) => void;
  store: (s: string) => void;
  onAnswer: (f: (x: { seq: number; a: string; fresh: string } | null) => void) => void;
  close: () => void;
  // item A: told when the instance is being made again (pending), is made (ok) or failed; a lane whose instance is not
  // there gives its requests to lane 0, as its answers would not come
  onInstance?: (f: (s: "pending" | "ok" | "failed") => void) => void;
  // hang: told when a cell of the lint page or of its instance is in error (the page rejects the lint page's cell,
  // or the instance's member throws); the client then fails (fault) and checks on this thread until the next define
  onError?: (f: (why: string) => void) => void;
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
  // engine-sync: sends the page's difference from what the engines hold (core.ojs ss_sent), when the stamp moved
  resync?: () => void;
  // a clock for stats.ms (the page's performance.now)
  now?: () => number;
  // stage 8: the port's watch on the engine: f gets each value of a cell of module, observed in an instance of
  // module on the checker's engine as a page cell observes it (on(inst.name, action)); type is the cell's type.
  // Gives the function that stops it
  watch?: (module: string, name: string, f: (v: unknown) => void, type: string) => Promise<() => void>;
  // item 3: the session of the whole checks (q.whole: a recompile's plan, a module's types), an instance of its own on
  // an engine of its own, so a lint does not wait behind one. Started at the first whole check; absent, or when its
  // start fails, the whole checks go to the one session
  startWhole?: () => Promise<LintSession>;
};
const enc = (_k: string, v: unknown) => (v instanceof Map ? { $map: [...v] } : v instanceof Set ? { $set: [...v] } : v);
const dec = (_k: string, v: any) => (v && typeof v === "object" && !Array.isArray(v) ? ("$map" in v ? new Map(v.$map) : "$set" in v ? new Set(v.$set) : v) : v);
type Req = { q: any; owner: unknown; resolve: (r: any) => void; seq?: number; at?: number; epoch?: number };
export const lintClient = (o: LintClientOpts) => {
  const stats = { startSpans: [] as [number, number, number][], starts: 0, handedOver: 0, faults: 0, failed: null as string | null, superseded: 0, queued: 0, replies: 0, defines: 0, lastDefs: 0, lastHits: null as any, ms: [] as number[], rtt: [] as number[], pageMs: 0, stores: 0, storedEntries: 0, freshEntries: 0, nulled: 0, errors: 0 };
  const control = { off: false, breakInit: false };
  // faulted: an error of a session (fault); no check starts one until the next define
  let faulted = false, dead = false, seq = 0, epoch = 0, expected = o.stamp(), told = 0;
  // an answer carries the epoch it was asked under (r.epoch, as the port's); onEpoch's listeners are told when the
  // epoch moves (an editor marks diagnostics of an older one; a listener that returns false is forgotten)
  const listeners = new Set<() => unknown>();
  const withEpoch = (r: any, e: number | undefined) => { if (r && typeof r === "object") r.epoch = e; return r; };
  // a lane: a session, its request in the instance and its queue. Lane 0 takes every request but the whole checks,
  // lane 1 (o.startWhole) those. The epoch, the record and the stamp are the client's, so an edit reaches both
  type Lane = { n: number; start: (() => Promise<LintSession>) | null; S: Promise<LintSession | null> | null; live: LintSession | null; busy: Req | null; queue: Req[]; gen: number; failed: boolean; stale: boolean; down: boolean };
  const lane = (n: number, start: (() => Promise<LintSession>) | null): Lane => ({ n, start, S: null, live: null, busy: null, queue: [], gen: 0, failed: false, stale: false, down: false });
  const lanes = [lane(0, o.start), lane(1, o.startWhole ?? null)];
  const laneOf = (q: any) => (q?.whole && lanes[1].start && !lanes[1].failed && !lanes[1].down ? lanes[1] : lanes[0]);
  // the record of the current epoch: per module, its entries (stored, then the deltas)
  let record = new Map<string, Map<string, unknown>>();
  const inStep = () => o.stamp() === expected;
  const shut = (L: Lane) => {
    for (const x of [...(L.busy ? [L.busy] : []), ...L.queue]) x.resolve(false);
    L.busy = null;
    L.queue.length = 0;
    try { L.live?.close(); } catch {}
    L.live = null;
  };
  // lane 0 failing ends the client (the port's fail); lane 1 failing gives its requests false (checked on this
  // thread) and sends later whole checks to lane 0
  const fail = (why: string, L: Lane = lanes[0]) => {
    stats.failed = why;
    if (L.n === 0) { dead = true; for (const x of lanes) shut(x); api.onDown?.(); } else { L.failed = true; shut(L); }
  };
  // hang: an error of the lint page or its instance: every request waiting gives false (this thread checks it) and the
  // client is not usable until the next define, which starts the sessions again
  const fault = (why: string) => {
    stats.faults++;
    faulted = true;
    fail(`in error: ${why}`);
    for (const L of lanes) { L.gen++; L.S = null; }
  };
  // only: the one lane to store to
  const storeNow = (only: Lane | null = null) => {
    const live = lanes.filter((L) => L.live && (only === null || L === only));
    for (const L of live) L.stale = false;
    if (!live.length) return;
    const s = JSON.stringify({ epoch, modules: [...record].map(([m, es]) => [m, JSON.stringify([...es], enc)]) });
    for (const L of live) { stats.stores++; L.live!.store(s); }
  };
  const answered = (L: Lane) => (x: { seq: number; a: string; fresh: string } | null) => {
    if (!x || !L.busy || x.seq !== L.busy.seq) return;
    const b = L.busy;
    L.busy = null;
    stats.replies++;
    if (o.now && b.at !== undefined) stats.rtt.push(o.now() - b.at);
    const p0 = o.now?.();
    let A: any;
    try {
      A = JSON.parse(x.a, dec);
      if (typeof A?.ms === "number") stats.ms.push(A.ms);
      let n = 0;
      for (const [m, es] of JSON.parse(x.fresh, dec) as [string, [string, unknown][]][]) {
        const mm = record.get(m) ?? record.set(m, new Map()).get(m)!;
        for (const [k, e] of es) { mm.set(k, e); stats.freshEntries++; n++; }
      }
      // item 3: the other lane takes these entries before its next request (post), so the lint session's next check
      // finds what a whole check made (a store replaces the instance's memo with the record)
      if (n && b.epoch === epoch) for (const y of lanes) if (y !== L) y.stale = true;
    } catch (e) { A = { error: String(e) }; }
    if (p0 !== undefined) stats.pageMs += o.now!() - p0;
    if (!A || typeof A !== "object") A = { error: `an answer of ${x.a}` };
    if (A.error) { stats.errors++; b.resolve(false); }
    else {
      stats.lastHits = A.hits ?? null;
      if (b.owner !== null && L.queue.some((y) => y.owner === b.owner)) { stats.superseded++; b.resolve(null); } else b.resolve(withEpoch(A.r, b.epoch));
    }
    next(L);
  };
  const start = (L: Lane = lanes[0]) => {
    if (L.S) return L.S;
    stats.starts++;
    if (L.n === 0) { stats.failed = null; dead = false; }
    const g = ++L.gen;
    L.S = (async () => {
      if (control.breakInit) throw new Error("a broken start (test)");
      const t0 = o.now?.();
      const s = await L.start!();
      if (t0 !== undefined) stats.startSpans.push([L.n, t0, o.now!()]);
      // a restart while this start waited: this session is not the client's
      if (g !== L.gen) { try { s.close(); } catch {} return null; }
      s.onAnswer(answered(L));
      L.live = s;
      L.down = false;
      s.onInstance?.((st) => { if (g === L.gen) instanceOf(L, st); });
      s.onError?.((why) => { if (g === L.gen) fault(why); });
      o.forward?.(o.checker, [{ module: o.checker, name: "lintEpoch", inputs: [], definition: `() => ${epoch}` }]);
      storeNow();
      return s;
    })().catch((e) => { if (g === L.gen) fail(String((e as Error)?.message ?? e), L); return null; });
    return L.S;
  };
  // item A: lane 1's instance made again or failed: its request in flight and its queue go to lane 0 (the new
  // instance may wait for a whole check, which would queue behind them); a failed one is started afresh at the next
  // whole check. ok: the lane takes whole checks again, with the record stored before its next one
  const instanceOf = (L: Lane, st: "pending" | "ok" | "failed") => {
    if (L.n === 0) return;
    if (st === "ok") { L.down = false; L.stale = true; return; }
    L.down = true;
    const xs = [...(L.busy ? [L.busy] : []), ...L.queue];
    L.busy = null;
    L.queue = [];
    stats.handedOver += xs.length;
    if (st === "failed") { L.gen++; shut(L); L.S = null; }
    for (const x of xs) check(x.q, x.owner).then(x.resolve);
    if (st === "failed") L.down = false;
  };
  // a request that cannot be sent (no session, a stored memo or a query that does not serialise) gives false
  const post = (L: Lane, x: Req) => {
    let q: string;
    const p0 = o.now?.();
    try {
      if (!L.live) throw new Error("no session");
      const m = x.q.moduleName ?? "";
      if (!record.has(m)) {
        const raw = o.memoRaw(m), es = new Map<string, unknown>(raw ? JSON.parse(raw, dec) : []);
        stats.storedEntries += es.size;
        record.set(m, es);
        storeNow();
      }
      q = JSON.stringify(x.q, enc);
      if (L.stale) storeNow(L);
    } catch {
      stats.errors++;
      x.resolve(false);
      next(L);
      return;
    }
    L.busy = x;
    x.seq = ++seq;
    x.at = p0;
    x.epoch = epoch;
    L.live!.ask({ seq: x.seq, epoch, q });
    if (p0 !== undefined) stats.pageMs += o.now!() - p0;
  };
  const next = (L: Lane) => { if (!L.busy && L.queue.length && L.live) post(L, L.queue.shift()!); };
  // a started session takes the request in this step (the port posts it at once too)
  const check = (q: any, owner: unknown = null): Promise<any> => {
    if (control.off || faulted || !inStep()) return Promise.resolve(false);
    const L = laneOf(q);
    if (L.live && !dead) return enqueue(L, q, owner);
    return start(L).then((s) => (!s || dead ? (L.n === 1 && L.failed && !dead ? check(q, owner) : false) : enqueue(L, q, owner)));
  };
  // window: a whole check of texts held from the engines (ss_sent's verdict), on the lane's present code, which is the
  // verified code (the held edit was not sent). Not in step and no resync: the client stays not usable meanwhile.
  // false: no lane, a fault or an error (the page checks on its own thread)
  const checkHeld = (q: any): Promise<any> => {
    if (control.off || faulted || dead) return Promise.resolve(false);
    const L = laneOf({ ...q, whole: true }), held = (r: any) => { if (r) stats.held = (stats.held ?? 0) + 1; else stats.heldLost = (stats.heldLost ?? 0) + 1; return r; };
    if (L.live) return enqueue(L, q, null).then(held);
    return start(L).then((s) => (!s || dead || faulted ? false : enqueue(L, q, null).then(held)));
  };
  const enqueue = (L: Lane, q: any, owner: unknown): Promise<any> =>
    new Promise((resolve) => {
      const x: Req = { q, owner, resolve };
      if (!L.busy) return post(L, x);
      for (const y of L.queue.filter((y) => owner !== null && y.owner === owner)) { stats.superseded++; y.resolve(null); L.queue.splice(L.queue.indexOf(y), 1); }
      stats.queued++;
      L.queue.push(x);
    });
  // the definitions an edit of module adds to its own message to the engines: a new epoch for the checker's lint
  // drop false (the memo stamp did not move: a comment, or a cell checkCells does not reach): no new epoch
  const editDefs = (module: string, drop = true) => (drop && (module === o.checker || module === o.runtime) ? [{ module: o.checker, name: "lintEpoch", inputs: [], definition: `() => ${++epoch}` }] : []);
  // after an edit of the checker or the runtime was sent (the definitions themselves went with editDefs): the new
  // epoch's empty record; a request in the instance is answered no more (null), the queued ones go under the epoch
  // defs not yet sent to the engine (sent false, as the port's define is called) go now, one message per module, so
  // the definitions of one module are defined there in one step (S8.3); core.ojs defineAll has sent its own (sent
  // true). keep false: not kept for an engine made later, as the port does not keep them
  // drop false: the record, the epoch and the request in the instance stay, as the port keeps its memo
  // hang: a change of the lint page (the page checked it again) may repair a start that failed on it or a fault; a
  // define does not (the lint page may still be the one the page rejected)
  const retry = () => { if (!dead && !faulted) return; faulted = false; dead = false; stats.failed = null; for (const L of lanes) { L.gen++; L.S = null; L.failed = false; } };
  const define = (defs: unknown[], keep = true, drop = true, sent = false) => {
    if (!sent && o.forward) {
      const by = new Map<string, any[]>();
      for (const d of defs as { module: string }[]) (by.get(d.module) ?? by.set(d.module, []).get(d.module)!).push(d);
      for (const [m, ds] of by) o.forward(m, ds, keep);
    }
    stats.defines++;
    stats.lastDefs = defs.length;
    expected = o.stamp();
    if (!drop) return;
    if (epoch !== told) { told = epoch; for (const f of [...listeners]) if (f() === false) listeners.delete(f); }
    record = new Map();
    for (const L of lanes) if (L.busy) { stats.nulled++; const b = L.busy; L.busy = null; b.resolve(null); }
    storeNow();
    for (const L of lanes) next(L);
  };
  const warm = () => { if (!lanes[0].S && !control.off && !faulted && inStep()) void start(); };
  const idle = () => lanes.every((L) => !L.busy && !L.queue.length);
  const restart = () => { const had = lanes.some((L) => L.live || L.S); for (const L of lanes) { L.gen++; shut(L); L.S = null; L.failed = false; } if (had) stats.failed = "restarted"; dead = false; record = new Map(); };
  // a module's entries in the record, as ss_memoStore.raw gives them (JSON text)
  const entriesOf = (module: string) => JSON.stringify([...(record.get(module) ?? new Map())], enc);
  const watch = (module: string, name: string, f: (v: unknown) => void, type = "unknown") => {
    if (!o.watch) throw new Error("this lint client has no engine to watch a cell on");
    return o.watch(module, name, f, type);
  };
  const onEpoch = (f: () => unknown) => { listeners.add(f); };
  // onDown (ss_language sets it): told when lane 0 fails, so what waited for a worker check is done on this thread
  const api: any = { kind: "engine" as const, check, checkHeld, define, retry, editDefs, warm, idle, watch, epoch: () => epoch, onEpoch, stats, control, usable: () => { if (!control.off && !inStep() && !dead) o.resync?.(); return !control.off && !faulted && inStep() && !dead; }, restart, entriesOf, onDown: null as null | (() => void),
    // window: nothing of the checker or the runtime differs from what the engines hold (ss_sent): take the stamp
    align: () => { expected = o.stamp(); } };
  return api as typeof api & { kind: "engine" };
};
