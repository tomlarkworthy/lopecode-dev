const _ss0_0 = function _anonymous(md) {return (md`# SoundScript runtime

What compiled SoundScript cells call: state cells, actions and the write queue, events and listeners, the JSX renderer, and the checks on values from cells in other languages. This module imports nothing. Examples are in \`@tomlarkworthy/soundscript-tutorial\`.

These cells are the source of the runtime. No build generates them.`);};
const _ss1_0 = function _anonymous(md) {return (md`## Measurement switches

\`measureFlags\` is the one record of the measurement switches the runtime reads. An engine gives each instance the page's record in its place.`);};
const _ss2_0 = function _measureFlags(globalThis) {return (((g) => Object.freeze(Object.fromEntries([
  ...Object.entries(g.process?.env ?? {}).filter((e) => e[0].startsWith("SS_MEASURE_") && e[0] !== "SS_MEASURE_INCR" && typeof e[1] === "string"),
  ...(g.SS_MEASURE_INCR === undefined ? [] : [["SS_MEASURE_INCR", String(g.SS_MEASURE_INCR)]]),
])))(globalThis ));};
const _ss3_0 = function _anonymous(md) {return (md`## State cells and actions

Each state cell's handle and the record behind it, \`action\`, the commit timer, \`commitNow\` (the renderer's listener commits when its handler returns) and the compute pass after it (\`computeAtEnd\`). It runs action bodies and does what the cells of the section "Writes, reads and commits" decide.`);};
const _ss4_0 = function _STATECELL() {
  /** pure */
  const STATECELL = Symbol.for("lc.statecell");
  return STATECELL;
};
const _ss5_0 = function _ACTION() {
  /** pure */
  const ACTION = Symbol.for("lc.action");
  return ACTION;
};
const _ss6_0 = function _REFHANDLE() {
  /** pure */
  const REFHANDLE = Symbol.for("lc.state");
  return REFHANDLE;
};
const _ss7_0 = function _actionNames() {
  /** pure */
  // the cell an action was defined by, when the runtime knows it; flush and listeners name actions by it
  const actionNames = new WeakMap();
  return actionNames;
};
const _ss8_0 = function _actionNamer() {
  /** pure */
  // the host's lookup of the cell whose value an action is, for an action actionNames does not name
  const actionNamer = { of: null  };
  return actionNamer;
};
const _ss9_0 = function _nameOf(actionNames,actionNamer) {
  /** pure */
  const nameOf = (a) => actionNames.get(a) ?? actionNamer.of?.(a) ?? "(anonymous)";
  return nameOf;
};
const _ss427_0 = function _computeAtEnd(globalThis) {
  /** pure */
  // One compute pass of the page's Runtime at the end of the current event, not at the next animation frame, so the
  // cells a commit changes, and a view that mounts them, run before the next task. Uses the bootloader's
  // window.__ojs_runtime and Runtime 6 private API _computing, _computeNow (FOLLOWUPS.md). With no such Runtime (bun,
  // a worker) the Runtime's next frame computes, as before.
  let pass = null;
  return function computeAtEnd() {
    const runtime = globalThis.__ojs_runtime;
    if (!runtime || typeof runtime._computeNow !== "function") return;
    // a told generator's postcompute joins _computing: this pass, not a frame, so it is pulled again after this pass
    if (pass !== null) return void (runtime._computing = pass);
    let done;
    pass = runtime._computing = new Promise((r) => (done = r));
    // three microtasks, as the Runtime's own defer: each generator the commit told has delivered its value
    Promise.resolve().then(() => {}).then(() => {}).then(() => { pass = null; return runtime._disposed ? undefined : runtime._computeNow(); }).then(done, done);
  };
};
const _ss10_0 = function _rt_cells(emptyStore,evaluating,storeStep,records,viewEls,Event,computeAtEnd,isIdle,notInMemo,recordOf,seenValue,updateSees,nameOfHandle,noBodyFn,freezeAt,publishTap,storeHandleOf,readSees) {
  /** pure */
  let storeState = emptyStore;
  /** pure */
  // evalDepth: >0 while a cell definition (or a generator step) runs synchronously; other modules step it.
  // commits counts commits; the rest is read from the state
  const rt = {
    // w1 (2026-11-24): the count freeze.ts out.cell steps around a compiled cell's body, so both runners share one guard
    get evalDepth() { return evaluating.depth; },
    set evalDepth(n) { evaluating.depth = n; },
    commits: 0,
    get actionDepth() { return storeState.depth; },
    get call() { return storeState.call; },
    get ready() { return storeState.ready; },
  };
  /** pure */
  // the new state is kept before the effects run; a throw from the step leaves the old one
  function storeFeed(ev) {
    const r = storeStep(storeState, ev);
    storeState = r.state;
    for (const e of r.effects) performStore(e);
  }
  /** pure */
  function performStore(e) {
    switch (e.fx) {
      case "throw": throw new Error(e.msg);
      case "schedule": return void setTimeout(commit, 0);
      case "keep": return void records.set(e.handle , e.store);
      case "setView": return void (viewEls.get(e.handle ).el.value = e.value);
      case "tellView": return void viewEls.get(e.handle ).el.dispatchEvent(new Event("input", { bubbles: true }));
      case "tell": return void (e.handle ).dispatchEvent(new Event("input"));
    }
  }
  /** pure */
  // Commits the writes of the calls that finished since the last commit. delivery.test.ts tells this timer by its name.
  // After commitNow the timer finds nothing ready and does nothing.
  function commit() {
    if (storeState.ready.size === 0) return;
    const now = new Map();
    for (const p of storeState.ready.values()) { const s = records.get(p.handle ); if (s) now.set(s.sid, s); }
    storeFeed({ t: "commit", stores: now });
    rt.commits++;
  }
  /** pure */
  // the renderer's event listener, after its handler returned: commit now, outside any call or cell run, and compute
  // before the event's task ends
  function commitNow() {
    if (storeState.depth > 0 || evaluating.depth > 0 || storeState.ready.size === 0) return;
    commit();
    computeAtEnd();
  }
  /** pure */
  // no call running and nothing left to commit
  const idle = () => isIdle(storeState);
  /** pure */
  // an update function that throws throws here, inside the call, before its write
  function write(h, f) {
    notInMemo("a state written");
    const s = recordOf(h);
    const x = f(seenValue(h, updateSees(storeState, nameOfHandle(h), s)));
    const where = `the value written to ${nameOfHandle(h)}`;
    noBodyFn(where, x);
    const v = freezeAt(x, where);
    if (publishTap.f !== null) publishTap.f(`write ${nameOfHandle(h)}`, v);
    storeFeed({ t: "write", handle: storeHandleOf(h), name: nameOfHandle(h), store: s, value: v });
  }
  /** pure */
  // read(s) inside an action: the committed value plus every write made earlier in call order
  function read(handle) {
    notInMemo("read(...) called");
    return seenValue(handle, readSees(storeState, handle && typeof handle === "object" ? recordOf(handle) : null));
  }
  return { rt, storeFeed, idle, write, read, commitNow };
};
const _ss429_0 = function _commitNow(rt_cells) {
  /** pure */
  return rt_cells.commitNow;
};
const _ss11_0 = function _rt(rt_cells) {
  /** pure */
  return rt_cells.rt;
};
const _ss12_0 = function _storeFeed(rt_cells) {
  /** pure */
  return rt_cells.storeFeed;
};
const _ss13_0 = function _idle(rt_cells) {
  /** pure */
  return rt_cells.idle;
};
const _ss14_0 = function _write(rt_cells) {
  /** pure */
  return rt_cells.write;
};
const _ss15_0 = function _read(rt_cells) {
  /** pure */
  return rt_cells.read;
};
const _ss16_0 = function _records() {
  /** pure */
  // handle -> its store, made only by storeStep, so a store lasts as long as its handle; a handle over another
  // handle (an imported state cell's, viewHandle) -> that handle; a view's handle -> its element
  const records = new WeakMap();
  return records;
};
const _ss17_0 = function _over() {
  /** pure */
  const over = new WeakMap();
  return over;
};
const _ss18_0 = function _viewEls() {
  /** pure */
  const viewEls = new WeakMap();
  return viewEls;
};
const _ss19_0 = function _storeHandleOf(over) {
  /** pure */
  const storeHandleOf = (h) => over.get(h) ?? h;
  return storeHandleOf;
};
const _ss20_0 = function _recordOf(records,storeHandleOf) {
  /** pure */
  const recordOf = (h) => records.get(storeHandleOf(h)) ?? null;
  return recordOf;
};
const _ss21_0 = function _nameOfHandle(REFHANDLE) {
  /** pure */
  const nameOfHandle = (h) => (h )[REFHANDLE];
  return nameOfHandle;
};
const _ss22_0 = function _seenValue(viewEls,storeHandleOf) {
  /** pure */
  const seenValue = (h, s) => {
    if (s.k === "refused") throw new Error(s.msg);
    if (s.k === "value") return s.value;
    const v = viewEls.get(storeHandleOf(h));
    return v.check(v.el.value);
  };
  return seenValue;
};
const _ss23_0 = function _state(STATECELL) {return (function state(initial) {
  /** pure */
  return { [STATECELL]: true, initial };
});};
const _ss24_0 = function _isStateCell(STATECELL) {
  /** pure */
  const isStateCell = (v) => !!v && typeof v === "object" && Object.hasOwn(v, STATECELL);
  return isStateCell;
};
const _ss25_0 = function _isAction(ACTION) {
  /** pure */
  const isAction = (v) => typeof v === "function" && Object.hasOwn(v, ACTION);
  return isAction;
};
const _ss26_0 = function _isRefHandle(REFHANDLE) {
  /** pure */
  // own, not inherited: a record whose prototype is a handle is not one
  const isRefHandle = (v) => !!v && typeof v === "object" && Object.hasOwn(v, REFHANDLE);
  return isRefHandle;
};
const _ss27_0 = function _publishTap() {
  /** pure */
  // a measurement hook (p1, 2026-11-23): told each value a holder keeps while a body may still run (a state write; a
  // memoised call's arguments and result when they are stored); null outside lite/infer/attack/observe.ts's runs
  const publishTap = { f: null };
  return publishTap;
};
const _ss28_0 = function _publishSeen() {
  /** pure */
  // f1 (2026-11-23, S4.12): a state write's value and an action call's arguments are published while the body that gives
  // them still runs, which may write what a function in them reads (no static rule follows every route to that write).
  // One that reaches a function or a promise no finished cell published throws, before anything is frozen or written. A memoised
  // function's arguments on a miss do not: such a call stores nothing (S2.13). A yield is S5.6/S5.7's; a cell's return
  // ends its body.
  // publishSeen: a measurement hook told each such value first (null outside measurement runs). In a bun process
  // SS_MEASURE_BODYFN=0 turns the throw off and =log prints a line for each value that reaches a function (measurement only)
  const publishSeen = { f: null };
  return publishSeen;
};
const _ss29_0 = function _BODYFN(measureFlags) {
  /** pure */
  const BODYFN = measureFlags.SS_MEASURE_BODYFN;
  return BODYFN;
};
const _ss30_0 = function _noBodyFn(publishSeen,BODYFN,madeFnIn) {return (function noBodyFn(where, v) {
  /** pure */
  if (publishSeen.f !== null) publishSeen.f(where, v);
  if (BODYFN === "log" && madeFnIn(v, true) !== null) console.warn(`SS-BODYFN ${madeFnIn(v) !== null ? "made" : "published"}: ${where}`);
  if (BODYFN === undefined && madeFnIn(v) !== null) throw new TypeError(`${where} reaches a function or a promise that no finished cell has published: one made in a body that still runs cannot leave it, since the body could still write what the function reads or what the promise settles to (S4.12). Give data and make the function where the value is read, or make the function in a cell of its own and take that cell as an input`);
});};
const _ss31_0 = function _handleOf(EventTarget,REFHANDLE,write,seenValue,committedOf,recordOf) {return (function handleOf(name, check = (v) => v) {
  /** pure */
  // A handle is an Observable view: an EventTarget whose value is the committed state, which dispatches
  // input on each commit, so Observable's Generators.input(handle) is the state cell's value.
  // check: a written value's check (the shape of a type that crosses from another language)
  const h = new EventTarget();
  Object.defineProperties(h, {
    [REFHANDLE]: { value: name },
    set: { value: (v) => write(h, () => check(v)) },
    update: { value: (f) => write(h, (x) => check(f(x))) },
    value: { get: () => seenValue(h, committedOf(recordOf(h))) },
  });
  return h;
});};
const _ss32_0 = function _madeStore(storeFeed,nameOfHandle,publishedAt) {
  /** pure */
  // a state cell's initial value and each written value are deep-frozen as they go into the store
  const madeStore = (h, value, view, run) =>
    storeFeed({ t: "made", handle: h, name: nameOfHandle(h), value: publishedAt(value, `the initial value of ${nameOfHandle(h)}`), view, run });
  return madeStore;
};
const _ss33_0 = function _ref(records,refPlan,rt,isStateCell,handleOf,madeStore) {return (function ref(prev, name, args, fn) {
  /** pure */
  // A state cell's handle variable: viewof <name> = ss_ref(this, name, [inputs], fn). prev is the variable's last
  // value, as the Runtime gives it: its handle, when the same function text made it, is kept, so a cell taking
  // State<T> keeps it across runs; a new store from fn(...args) unless every input is the same (Object.is) as on
  // the last run, which keeps the store and so the state. A variable with no last value (its first run, or after
  // an error) starts again.
  const fid = String(fn);
  // prev is any other value (globalThis, in a sloppy-mode definition) when the variable has no last value
  const last = prev && typeof prev === "object" ? records.get(prev) ?? null : null;
  const plan = refPlan(last, fid, args);
  if (!plan.remake) return prev ;
  rt.evalDepth++;
  let r;
  try { r = fn(...args); } finally { rt.evalDepth--; }
  if (!isStateCell(r)) throw new Error(`${name} did not return state(...)`);
  const h = plan.keep ? (prev ) : handleOf(name);
  madeStore(h, r.initial, false, { fid, args });
  return h;
});};
const _ss34_0 = function _views() {
  /** pure */
  const views = new WeakMap();
  return views;
};
const _ss35_0 = function _viewHandle(views,handleOf,isRefHandle,over,viewEls,madeStore) {return (function viewHandle(el, name, check, put = check) {
  /** pure */
  // A State<T> over the value of a viewof variable: an Observable JavaScript view, which is its own store (a read
  // is what the control holds now, so one it rounded or clamped), or an imported state cell's handle. One handle
  // per view, so a reader that takes it runs again only when the view itself is replaced.
  const known = views.get(el);
  if (known) return known;
  // put checks a value SoundScript writes; check, one the view holds (S11.18: a Js part is frozen on the way out only)
  const handle = handleOf(name, put);
  views.set(el, handle);
  if (isRefHandle(el)) over.set(handle, el);
  else { viewEls.set(handle, { el, check }); madeStore(handle, check(el.value), true, null); }
  return handle;
});};
const _ss36_0 = function _action(notInMemo,storeFeed,rt,nameOf,noBodyFn,freezeAt,ACTION,closure) {return (function action(f) {
  /** pure */
  // An action (S6.12): called inside an action's function it is part of that call; called anywhere else (an event handler, a listener, JavaScript) it is a top-level call, which runs to
  // completion now and keeps its writes only if it does not throw (S6.10, S6.13). A call gives back undefined, whatever the
  // function returns (y1, 2026-11-24: the call is typed void, attack 13 VA), and that value is not waited for: a write it
  // makes later, from a promise callback or a kept function, finds no action on the stack and throws.
  const a = (...args) => {
    notInMemo("an action called");
    storeFeed({ t: "enter", evaluating: rt.evalDepth > 0 });
    // the arguments are deep-frozen, all of them or none (one scan before anything is frozen, holes8): the caller's
    // values are published to the action's writes and listeners
    try { const where = `an argument of the action ${nameOf(a)}`; noBodyFn(where, args); f(...freezeAt(args, where)); } catch (err) { storeFeed({ t: "exit", threw: true }); throw err; }
    storeFeed({ t: "exit", threw: false });
    return undefined;
  };
  Object.defineProperty(a, ACTION, { value: true });
  // an action handle reaches its body: deepFreeze freezes what the body captures when the handle is published
  return closure(a, (i) => (i < 0 ? 1 : f));
});};
const _ss37_0 = function _notInMemo_cells(memoNode,memoStep,publishSeen,deepFreeze,reachesFn,publishTap,closure) {
  /** pure */
  // memo(f) (S2.13): f's result for an argument list seen before, else f's. A key is the argument count, then each
  // argument: a primitive by Object.is (so -0 is not 0), an object by identity, held weakly. A miss deep-freezes the
  // arguments in place, as an action's arguments are, so a caller's later write to one throws (S4.6), and the result; it
  // stores only when no argument needed a copy (a typed array, a native Map), no argument reaches a function (p1) and f
  // returned. A frozen copy of each object argument instead (tried 2026-11-23) made the checker 6x slower: its keys are
  // trees made in the same call, never frozen.
  // >0 while a memoised function computes a result: an action call, a write or read(...) then throws, since a later call
  // that gives the stored result would skip it (what the checker cannot see: a function value that calls an action)
  let memoDepth = 0;
  /** pure */
  const notInMemo = (what) => { if (memoDepth > 0) throw new Error(`${what} while a memoised function computes a result: a call that gives the stored result would skip it (S2.13)`); };
  /** pure */
  function memo(f) {
    const root = memoNode();
    const path = (a, add) => { let n = memoStep(root, a.length, add); for (let i = 0; n !== undefined && i < a.length; i++) n = memoStep(n, a[i], add); return n; };
    const m = (...a) => {
      const hit = path(a, false);
      if (hit?.has) return hit.v ;
      if (publishSeen.f !== null) publishSeen.f("an argument of a memoised function", a);
      const fa = deepFreeze(a);
      memoDepth++;
      let r0;
      try { r0 = f(...fa); } finally { memoDepth--; }
      const r = deepFreeze(r0);
      if (fa === a && !reachesFn(fa, new Set(), { hit: false })) { const n = path(a, true); n.has = true; n.v = r; if (publishTap.f !== null) publishTap.f("memo store", [fa, r]); }
      return r;
    };
    // the memoised function reaches f: deepFreeze freezes what f captures when it is published
    return closure(m, (i) => (i < 0 ? 1 : f));
  }
  return { notInMemo, memo };
};
const _ss38_0 = function _notInMemo(notInMemo_cells) {
  /** pure */
  return notInMemo_cells.notInMemo;
};
const _ss39_0 = function _memo(notInMemo_cells) {
  /** pure */
  return notInMemo_cells.memo;
};
const _ss40_0 = function _NEG0() {
  /** pure */
  const NEG0 = Symbol("-0");
  return NEG0;
};
const _ss41_0 = function _memoNode() {
  /** pure */
  const memoNode = () => ({ p: null, o: null, has: false, v: undefined });
  return memoNode;
};
const _ss42_0 = function _memoStep(memoNode,NEG0) {return (function memoStep(n, k, add) {
  /** pure */
  if ((typeof k === "object" && k !== null) || typeof k === "function") {
    let c = n.o?.get(k);
    if (c === undefined && add) (n.o ??= new WeakMap()).set(k, (c = memoNode()));
    return c;
  }
  const key = Object.is(k, -0) ? NEG0 : k;
  let c = n.p?.get(key);
  if (c === undefined && add) (n.p ??= new Map()).set(key, (c = memoNode()));
  return c;
});};
const _ss43_0 = function _REACH_FN() {
  /** pure */
  // p1 (2026-11-23): an argument list that reaches a function is not stored. With closure registration off nothing
  // freezes what the function captures, so a body that writes such a capture after the call would change a stored key's
  // value; no static rule sees a memoised function that arrives as a cell input. Fail-closed: an object of a kind not
  // walked here counts as reaching one. A frozen object's answer is kept (its graph cannot change); a part met again on
  // the path (a cycle) is not, since it was read as false while open
  const REACH_FN = new WeakMap();
  return REACH_FN;
};
const _ssopaque_0 = function _OPAQUE() {
  /** pure */
  // S11.18: each object or function that crossed into SoundScript as Js. It is held by identity: never copied, frozen,
  // entered by deepFreeze or madeFnIn, or kept as a memo key, since the other language may still change it
  const OPAQUE = new WeakSet();
  return OPAQUE;
};
const _ss44_0 = function _LEAF_PROTOS() {
  /** pure */
  const LEAF_PROTOS = new Set([Date.prototype, RegExp.prototype, URL.prototype, ArrayBuffer.prototype]);
  return LEAF_PROTOS;
};
const _ss45_0 = function _reachesFn(OPAQUE,REACH_FN,LEAF_PROTOS) {return (function reachesFn(v, open, cyc) {
  /** pure */
  // a Js value counts as reaching a function: a memoised call with one is not stored (its key could change)
  if (typeof v === "function" || OPAQUE.has(v)) return true;
  if (typeof v !== "object" || v === null) return false;
  const known = REACH_FN.get(v);
  if (known !== undefined) return known;
  if (open.has(v)) { cyc.hit = true; return false; }
  const p = Object.getPrototypeOf(v);
  if (ArrayBuffer.isView(v) || (p !== null && (LEAF_PROTOS.has(p) || p instanceof URL))) return false;
  const kids = Array.isArray(v) ? v : v instanceof Map ? [...v].flat() : v instanceof Set ? [...v]
    : p === Object.prototype || p === null || v instanceof Error ? Object.getOwnPropertyNames(v).map((k) => (v )[k]) : [() => 0];
  open.add(v);
  const before = cyc.hit;
  cyc.hit = false;
  const r = kids.some((x) => reachesFn(x, open, cyc));
  open.delete(v);
  if ((r || !cyc.hit) && Object.isFrozen(v)) REACH_FN.set(v, r);
  cyc.hit = cyc.hit || before;
  return r;
});};
const _ss46_0 = function _snapshot(structuredClone) {return (function snapshot(v) {
  /** pure */
  if (ArrayBuffer.isView(v) && !(v instanceof DataView)) return (v  ).slice();
  return structuredClone(v);
});};
const _sserrortext_0 = function _errorText() {return (function errorText(e) {
  /** pure */
  // the message of a thrown object, from any realm: its message property when that is a string, read once, with no
  // instanceof (an Error of another realm fails instanceof Error; a DOMException has its own tag). null when e is not an
  // object or a function, has no string message, or the read throws
  try {
    if (e === null || (typeof e !== "object" && typeof e !== "function")) return null;
    const m = e.message;
    return typeof m === "string" ? m : null;
  } catch {
    return null;
  }
});};
const _ss47_0 = function _messageOf(errorText) {return (function messageOf(e) {
  /** pure */
  // the text of a caught value: its message when that is a string (errorText), otherwise String(e); never throws
  try {
    const m = errorText(e);
    if (m !== null) return m;
    return String(e);
  } catch {
    return "(a thrown value whose text cannot be read)";
  }
});};
const _ss48_0 = function _protoOf(SsMap,SsSet) {
  /** pure */
  // an SsMap or SsSet (what SoundScript code makes) equals a native Map or Set with the same entries
  const protoOf = (x) => { const p = Object.getPrototypeOf(x); return p === SsMap.prototype ? Map.prototype : p === SsSet.prototype ? Set.prototype : p; };
  return protoOf;
};
const _ss49_0 = function _equals(protoOf) {return (function equals(a, b) {
  /** pure */
  if (Object.is(a, b)) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
  if (protoOf(a) !== protoOf(b)) return false;
  if (ArrayBuffer.isView(a)) {
    const x = a  , y = b  ;
    if (x.length !== y.length) return false;
    for (let i = 0; i < x.length; i++) if (!Object.is(x[i], y[i])) return false;
    return true;
  }
  if (a instanceof Map) {
    const m = b ;
    if (a.size !== m.size) return false;
    for (const [k, v] of a) if (!m.has(k) || !equals(v, m.get(k))) return false;
    return true;
  }
  if (a instanceof Set) {
    const s = b ;
    if (a.size !== s.size) return false;
    for (const v of a) if (!s.has(v)) return false;
    return true;
  }
  const ka = Object.keys(a), kb = Object.keys(b);
  if (ka.length !== kb.length) return false;
  for (const k of ka) if (!Object.hasOwn(b, k) || !equals((a )[k], (b )[k])) return false;
  return true;
});};
const _ss50_0 = function _anonymous(md) {return (md`## freeze at run time

\`freeze\` makes the value it returns unwritable: an array or a plain record is frozen, with a record's array, record, Map or Set members, and a Map or Set refuses set, add, delete and clear; a write after it throws. A typed array is returned as it is.`);};
const _ss51_0 = function _NMap() {
  /** pure */
  const NMap = Map;
  return NMap;
};
const _ss52_0 = function _NSet() {
  /** pure */
  const NSet = Set;
  return NSet;
};
const _ss53_0 = function _NURL() {
  /** pure */
  const NURL = URL;
  return NURL;
};
const _ss54_0 = function _FROZEN() {
  /** pure */
  const FROZEN = new WeakSet();
  return FROZEN;
};
const _ss55_0 = function _DONE() {
  /** pure */
  const DONE = new WeakSet();
  return DONE;
};
const _ss56_0 = function _LENT() {
  /** pure */
  const LENT = new WeakSet();
  return LENT;
};
const _ss57_0 = function _refuse(FROZEN) {
  /** pure */
  const refuse = (o, op, what) => { if (FROZEN.has(o)) throw new TypeError(`${op} on a frozen ${what}: a value cannot change after its cell returns`); };
  return refuse;
};
const _ss58_0 = function _MAPCOPY_ON(measureFlags) {
  /** pure */
  // m1 (2026-11-28): a new SsMap/SsSet is filled with the native set/add, not through the overrides below: the map is
  // new, so it is not frozen, and the native constructor's call per entry to this.set cost 2.3x the copy (bun, 1000
  // entries: 31 µs, 14 µs). Same entries, order and TypeError for a non-object entry. SS_MEASURE_MAPCOPY=0: as before
  const MAPCOPY_ON = measureFlags.SS_MEASURE_MAPCOPY !== "0";
  return MAPCOPY_ON;
};
const _ss59_0 = function _nset(NMap) {
  /** pure */
  const nset = NMap.prototype.set;
  return nset;
};
const _ss60_0 = function _nadd(NSet) {
  /** pure */
  const nadd = NSet.prototype.add;
  return nadd;
};
const _ss61_0 = function _fillMap(nset) {
  /** pure */
  const fillMap = (m, it) => {
    for (const e of it) { if (e === null || (typeof e !== "object" && typeof e !== "function")) throw new TypeError(`Iterator value ${String(e)} is not an entry object`); nset.call(m, (e )[0], (e )[1]); }
  };
  return fillMap;
};
const _ss62_0 = function _SsMap(NMap,MAPCOPY_ON,fillMap,refuse) {return (class SsMap extends NMap {
  /** pure */
  constructor(it) { if (!MAPCOPY_ON || it == null) { super(it ); return; } super(); fillMap(this, it); }
  static [Symbol.hasInstance](x) { return x instanceof NMap; }
  static groupBy(xs, f) { return new SsMap((NMap ).groupBy(xs, f)); }
  set(k, v) { refuse(this, "set", "Map"); return super.set(k, v); }
  delete(k) { refuse(this, "delete", "Map"); return super.delete(k); }
  clear() { refuse(this, "clear", "Map"); super.clear(); }
  static { Object.defineProperty(this, "name", { value: "Map" }); }
});};
const _ss63_0 = function _SsSet(NSet,MAPCOPY_ON,nadd,refuse) {return (class SsSet extends NSet {
  /** pure */
  constructor(it) { if (!MAPCOPY_ON || it == null) { super(it ); return; } super(); for (const v of it) nadd.call(this, v); }
  static [Symbol.hasInstance](x) { return x instanceof NSet; }
  add(v) { refuse(this, "add", "Set"); return super.add(v); }
  delete(v) { refuse(this, "delete", "Set"); return super.delete(v); }
  clear() { refuse(this, "clear", "Set"); super.clear(); }
  // the Set algebra makes a native Set (it does not use this.constructor); SoundScript code gets an SsSet
  static {
    Object.defineProperty(this, "name", { value: "Set" });
    for (const n of ["union", "intersection", "difference", "symmetricDifference"])
      if (typeof (NSet.prototype )[n] === "function") (this.prototype )[n] = { [n](o) { return new SsSet((NSet.prototype )[n].call(this, o)); } }[n];
  }
});};
const _ss64_0 = function _CAPS() {
  /** pure */
  // closures (2026-11-22, cause A): a function a SoundScript cell makes, with the count of the cell's locals it captures and
  // a thunk giving the current value of the i-th (the compiler emits the registration: lite/fnreg.ts, tc-reg.ss.ts).
  // deepFreeze freezes what the thunk gives, so what a published function reaches is frozen when it is published.
  // The thunk is kept on the function under a symbol no SoundScript code can name (a WeakMap.set per closure made the
  // checker 25% slower in bun, 2026-11-22); t(-1) is the count.
  const CAPS = Symbol("ss captures");
  return CAPS;
};
const _ss65_0 = function _MEASURE_ENV(measureFlags) {
  /** pure */
  // measurement switches (2026-11-22, rule set R, selfhost/NOTES-checker-port.md): with SS_MEASURE_REG=0 in a bun process
  // closure() and methods() register nothing; with SS_MEASURE_FREEZE=0 deepFreeze returns its argument. Off in a browser
  const MEASURE_ENV = measureFlags;
  return MEASURE_ENV;
};
const _ss66_0 = function _HOLES_ON(MEASURE_ENV) {
  /** pure */
  // x1 (2026-11-24): with SS_MEASURE_GUARD=0 the async guard (guardAsync) holds nothing, as before x1
  // y1 (2026-11-24): with SS_MEASURE_HANDOVER=0 a published value is not refused for a response, an async iterator or a
  // promise its cell's type does not name (handOver), as before y1
  // open part 6 (2026-11-25): with SS_MEASURE_HOLES=0 an index write on a plain array is not checked (holeWrites)
  const HOLES_ON = MEASURE_ENV?.SS_MEASURE_HOLES !== "0";
  return HOLES_ON;
};
const _ss67_0 = function _REG_ON(MEASURE_ENV) {
  /** pure */
  const REG_ON = MEASURE_ENV?.SS_MEASURE_REG !== "0";
  return REG_ON;
};
const _ss68_0 = function _FREEZE_ON(MEASURE_ENV) {
  /** pure */
  const FREEZE_ON = MEASURE_ENV?.SS_MEASURE_FREEZE !== "0";
  return FREEZE_ON;
};
const _ss69_0 = function _GUARD_ON(MEASURE_ENV) {
  /** pure */
  const GUARD_ON = MEASURE_ENV?.SS_MEASURE_GUARD !== "0";
  return GUARD_ON;
};
const _ss70_0 = function _HAND_ON(MEASURE_ENV) {
  /** pure */
  const HAND_ON = MEASURE_ENV?.SS_MEASURE_HANDOVER !== "0";
  return HAND_ON;
};
const _ss71_0 = function _capsOf(CAPS) {
  /** pure */
  const capsOf = (f) => (f )[CAPS];
  return capsOf;
};
const _ss72_0 = function _register(CAPS) {
  /** pure */
  // f1 (2026-11-23, cause R of freeze-attack7): a registration never replaces another. methods() tags whatever o.m is
  // after the literal is built, which a later key or a spread may have made another function: a thunk is added to the
  // one there (walking both only freezes more). A frozen function's captures were frozen when it was published; it is
  // left as it is (a write to it would throw)
  const register = (f, t) => {
    if (typeof f !== "function" || Object.isFrozen(f)) return;
    const g = f , old = g[CAPS];
    if (old === undefined) { g[CAPS] = t; return; }
    const n = old(-1) ;
    g[CAPS] = (i) => (i < 0 ? n + (t(-1) ) : i < n ? old(i) : t(i - n));
  };
  return register;
};
const _ss73_0 = function _closure(REG_ON,register) {
  /** pure */
  const closure = (f, t) => { if (REG_ON) register(f, t); return f; };
  return closure;
};
const _ss74_0 = function _methods(REG_ON,register) {
  /** pure */
  const methods = (o, ...r) => {
    if (REG_ON) for (let i = 0; i < r.length; i += 2) register((o )[r[i] ], r[i + 1] );
    return o;
  };
  return methods;
};
const _ss75_0 = function _SsURL(NURL,refuse) {return (class SsURL extends NURL {
  /** pure */
  // SsURL (2026-11-22, cause D): the URL SoundScript code makes (a compiled cell takes it as URL). Object.freeze does not
  // stop URL's setters (they are on the prototype and write internal slots), so a frozen one refuses each setter
  static [Symbol.hasInstance](x) { return x instanceof NURL; }
  static {
    Object.defineProperty(this, "name", { value: "URL" });
    for (const k of ["href", "protocol", "username", "password", "host", "hostname", "port", "pathname", "search", "hash"]) {
      // the accessor where this host's URL defines it (a prototype further up in some DOM implementations)
      let d, o = NURL.prototype;
      for (; o !== null && d === undefined; o = Object.getPrototypeOf(o)) d = Object.getOwnPropertyDescriptor(o, k);
      if (d === undefined || d.set === undefined) continue;
      Object.defineProperty(this.prototype, k, { configurable: true, enumerable: true, get: d.get, set(v) { refuse(this, `setting ${k}`, "URL"); d.set.call(this, v); } });
    }
    // a detached snapshot (the params of a URL no one else holds): URLSearchParams is read-only in the language, and a
    // live one would follow a URL the cell still writes
    Object.defineProperty(this.prototype, "searchParams", { configurable: true, enumerable: true, get() { return new NURL((this  ).href).searchParams; } });
  }
});};
const _ss76_0 = function _K_FN() {
  /** pure */
  // the kinds of object deepFreeze treats (lite/freeze-table.ts gives the one treatment of each kind of value)
  const K_FN = 7;
  return K_FN;
};
const _ss77_0 = function _K_ERROR() {
  /** pure */
  const K_ERROR = 8;
  return K_ERROR;
};
const _ss78_0 = function _K_REGEXP() {
  /** pure */
  const K_REGEXP = 9;
  return K_REGEXP;
};
const _ss79_0 = function _K_TYPED() {
  /** pure */
  const K_TYPED = 10;
  return K_TYPED;
};
const _ss80_0 = function _K_BUFFER() {
  /** pure */
  const K_BUFFER = 11;
  return K_BUFFER;
};
const _ss81_0 = function _K_SSURL() {
  /** pure */
  const K_SSURL = 12;
  return K_SSURL;
};
const _ss82_0 = function _K_URL() {
  /** pure */
  const K_URL = 13;
  return K_URL;
};
const _ss83_0 = function _K_PROMISE() {
  /** pure */
  const K_PROMISE = 14;
  return K_PROMISE;
};
const _ss84_0 = function _K_ITER() {
  /** pure */
  const K_ITER = 15;
  return K_ITER;
};
const _ss85_0 = function _K_RESP() {
  /** pure */
  const K_RESP = 16;
  return K_RESP;
};
const _ss86_0 = function _TYPED_PROTOS(NSet) {
  /** pure */
  const TYPED_PROTOS = new NSet([Float32Array, Float64Array, Int8Array, Uint8Array, Uint8ClampedArray, Int16Array, Uint16Array, Int32Array, Uint32Array].map((c) => c.prototype));
  return TYPED_PROTOS;
};
const _ss87_0 = function _ITER_PROTO() {
  /** pure */
  const ITER_PROTO = Object.getPrototypeOf(Object.getPrototypeOf([][Symbol.iterator]()));
  return ITER_PROTO;
};
const _ss88_0 = function _AITER_PROTO() {
  /** pure */
  // y1: an async generator object's AsyncIterator.prototype, and a fetch response's prototype where the host has Response
  const AITER_PROTO = Object.getPrototypeOf(Object.getPrototypeOf(Object.getPrototypeOf((async function* () {})())));
  return AITER_PROTO;
};
const _ss89_0 = function _RESP_PROTO(Response) {
  /** pure */
  const RESP_PROTO = typeof Response === "function" ? Response.prototype : null;
  return RESP_PROTO;
};
const _ss90_0 = function _iterLike() {
  /** pure */
  const iterLike = (p, top) => p === top || Object.getPrototypeOf(p) === top || (Object.getPrototypeOf(p) !== null && Object.getPrototypeOf(Object.getPrototypeOf(p)) === top);
  return iterLike;
};
const _ss91_0 = function _COPIES() {
  /** pure */
  // a copy deepFreeze made at a boundary: no SoundScript name can write it (S4), so it is not copied again
  const COPIES = new WeakSet();
  return COPIES;
};
const _ss92_0 = function _kindOf(OPAQUE,capsOf,SsMap,SsSet,NMap,NSet,TYPED_PROTOS,COPIES,K_TYPED,K_BUFFER,K_ERROR,K_REGEXP,SsURL,K_SSURL,NURL,K_URL,K_PROMISE,RESP_PROTO,HAND_ON,K_RESP,iterLike,ITER_PROTO,AITER_PROTO,K_ITER) {
  /** pure */
  const kindOf = (v) => {
    // a Js value is not entered (S11.18)
    if (OPAQUE.has(v)) return 0;
    if (typeof v === "function") return capsOf(v) !== undefined ? 7 : 0;
    const p = Object.getPrototypeOf(v);
    const k = p === Array.prototype ? 1 : p === Object.prototype || p === null ? 2 : p === SsMap.prototype ? 3 : p === SsSet.prototype ? 4 : p === NMap.prototype ? 5 : p === NSet.prototype ? 6 : 0;
    if (k !== 0) return k;
    if (TYPED_PROTOS.has(p)) return COPIES.has(v) ? 0 : K_TYPED;
    if (p === ArrayBuffer.prototype) return COPIES.has(v) ? 0 : K_BUFFER;
    if (Error.prototype.isPrototypeOf(v)) return K_ERROR;
    if (p === RegExp.prototype) return K_REGEXP;
    if (p === SsURL.prototype) return K_SSURL;
    if (p === NURL.prototype) return K_URL;
    if (p === Promise.prototype) return K_PROMISE;
    if (p !== null && p === RESP_PROTO && HAND_ON) return K_RESP;
    // an iterator or generator object, sync or (y1) async: next() changes it, so it cannot be published (banned)
    return p !== null && (iterLike(p, ITER_PROTO) || (HAND_ON && iterLike(p, AITER_PROTO))) ? K_ITER : 0;
  };
  return kindOf;
};
const _ss93_0 = function _leaf(K_TYPED,K_BUFFER,K_URL,K_PROMISE) {
  /** pure */
  // a leaf: replaced by a copy in whatever holds it (a promise: by p.then(deepFreeze)); every other kind is a node
  const leaf = (k) => k === K_TYPED || k === K_BUFFER || k === K_URL || k === K_PROMISE;
  return leaf;
};
const _ss94_0 = function _KIND_NAME(K_TYPED,K_BUFFER,K_URL,K_PROMISE) {
  /** pure */
  const KIND_NAME = { 5: "native Map", 6: "native Set", [K_TYPED]: "typed array", [K_BUFFER]: "ArrayBuffer", [K_URL]: "native URL", [K_PROMISE]: "promise" };
  return KIND_NAME;
};
const _ss95_0 = function _rethrow_cells(K_PROMISE,PUBLISHED,K_URL,SsURL,FROZEN,DONE,K_TYPED,COPIES,pathTo,K_ITER,ITER_MSG,K_RESP,RESP_MSG,PROMISE_MSG,FREEZE_ON,isObj,PROMISED,noThen,kindOf,leaf,NMap,fixed,eachKid,NSet,KIND_NAME,SsMap,SsSet,extraKeys,K_SSURL,HAND_ON) {
  /** pure */
  // a rejection reason is published as a value is (holes8): deep-frozen, then thrown on
  const rethrow = (e) => { throw deepFreeze(e); };
  /** pure */
  const copyOf = (v, k) => {
    // at a boundary (f1) the copy and what it settles to are published too
    if (k === K_PROMISE) { if (!marking) return (v ).then(deepFreeze, rethrow); const q = (v ).then(published, rethrow); PUBLISHED.add(q); return q; }
    if (k === K_URL) { const u = new SsURL((v ).href); FROZEN.add(u); Object.freeze(u); DONE.add(u); return u; }
    const c = k === K_TYPED ? (v ).slice() : (v ).slice(0);
    COPIES.add(c);
    return c;
  };
  /** pure */
  // handOver's settings: whereNow names the value being published (a cell's value, an action's argument...) and strictNow
  // says that its type names no promise, so none may be in it
  let whereNow = "", strictNow = false;
  /** pure */
  const refuseAt = (root, x, msg) => { throw new TypeError(`${msg} (${whereNow === "" ? "a published value" : whereNow}, at ${pathTo(root, x)})`); };
  /** pure */
  const kindRefused = (root, x, k) => {
    if (k === K_ITER) refuseAt(root, x, ITER_MSG);
    if (k === K_RESP) refuseAt(root, x, RESP_MSG);
    if (k === K_PROMISE && strictNow) refuseAt(root, x, PROMISE_MSG);
  };
  /** pure */
  // Path copying (2026-11-22, holes7): no slot of a container the cell made is written. A container that reaches a leaf
  // (or a native Map or Set, which is always copied) is published as a frozen shallow copy holding the leaf's copy, and so
  // is each container on the way up; the cell's own containers keep its originals and are left as they are. Everything
  // else is frozen in place. 1: a read-only scan, where every throw is, so a publish that throws changes nothing.
  // 2 (only when a leaf was met): containers that reach one, by reverse edges (cycles included). 3: copy and freeze.
  // holes8: a promise no slot can take a replacement for (a function's captures, an Error, a frozen value) throws at publish
  function deepFreeze(v) {
    if (marking && typeof v === "function") PUBLISHED.add(v);
    if (!FREEZE_ON || !isObj(v)) return v;
    if (DONE.has(v)) { if (strictNow && PROMISED.has(v)) refuseAt(v, v, PROMISE_MSG); return v; }
    noThen(v);
    const k0 = kindOf(v);
    if (k0 === 0) return v;
    kindRefused(v, v, k0);
    if (leaf(k0)) return copyOf(v, k0) ;
    const kinds = new NMap([[v, k0]]), order = [v], leaves = new NMap();
    let seeded = k0 === 5 || k0 === 6;
    for (let i = 0; i < order.length; i++) {
      const n = order[i], k = kinds.get(n), fx = fixed(n, k);
      eachKid(n, k, (x) => {
        if (marking && typeof x === "function") PUBLISHED.add(x);
        if (!isObj(x) || kinds.has(x)) return;
        if (DONE.has(x)) { if (strictNow && PROMISED.has(x)) refuseAt(v, x, PROMISE_MSG); return; }
        noThen(x);
        const kx = kindOf(x);
        if (kx === 0) return;
        kindRefused(v, x, kx);
        if (kx === K_PROMISE && fx) throw new TypeError("a promise where it cannot be replaced (among a function's captures, in an Error or in an already frozen value): it would settle after its cell publishes it");
        if (leaf(kx)) { leaves.set(x, kx); seeded = true; return; }
        if (kx === 5 || kx === 6) seeded = true;
        kinds.set(x, kx);
        order.push(x);
      });
    }
    const copies = new NMap(), rep = (x) => (isObj(x) ? copies.get(x) ?? x : x), why = new NMap(), prom = new NSet();
    if (seeded) {
      const parents = new NMap(), todo = [], ptodo = [];
      const mark = (n, w) => { if (!why.has(n)) { why.set(n, w); todo.push(n); } };
      for (const n of order) {
        const k = kinds.get(n), fx = fixed(n, k);
        if (k === 5 || k === 6) mark(n, KIND_NAME[k]);
        eachKid(n, k, (x) => {
          if (!isObj(x)) return;
          const kx = leaves.get(x);
          if (kx !== undefined) { mark(n, KIND_NAME[kx]); if (kx === K_PROMISE && !prom.has(n)) { prom.add(n); ptodo.push(n); } }
          else if (kinds.has(x)) { const ps = parents.get(x); if (ps) ps.push(n); else parents.set(x, [n]); }
        });
      }
      for (let n = todo.pop(); n !== undefined; n = todo.pop()) for (const p of parents.get(n) ?? []) mark(p, why.get(n));
      for (let n = ptodo.pop(); n !== undefined; n = ptodo.pop()) for (const p of parents.get(n) ?? []) if (!prom.has(p)) { prom.add(p); ptodo.push(p); }
      for (const [n, w] of why) if (fixed(n, kinds.get(n))) throw new TypeError(`a ${w} where it cannot be replaced by a copy (among a function's captures, in an Error or in an already frozen value): a value cannot change after its cell publishes it`);
      for (const [x, kx] of leaves) copies.set(x, copyOf(x, kx));
      for (const n of why.keys()) { const k = kinds.get(n); copies.set(n, k === 1 ? new Array((n ).length) : k === 2 ? Object.create(Object.getPrototypeOf(n)) : k === 3 || k === 5 ? new SsMap() : new SsSet()); }
      for (const n of why.keys()) {
        const c = copies.get(n), k = kinds.get(n);
        if (k === 1) { const a = n , b = c ; for (let i = 0; i < a.length; i++) b[i] = rep(a[i]); for (const key of extraKeys(a)) (b  )[key] = rep((a  )[key]); }
        // every own key, symbols too (a StateCell is a record with a symbol key)
        else if (k === 2) for (const key of Reflect.ownKeys(n)) { const d = Object.getOwnPropertyDescriptor(n, key); Object.defineProperty(c, key, "value" in d ? { ...d, value: rep(d.value) } : d); }
        else if (k === 3 || k === 5) for (const [a, b] of NMap.prototype.entries.call(n)) NMap.prototype.set.call(c, rep(a), rep(b));
        else for (const a of NSet.prototype.values.call(n)) NSet.prototype.add.call(c, rep(a));
      }
    }
    for (const n of order) {
      const m = copies.get(n) ?? n, k = kinds.get(n);
      if (k === 3 || k === 4 || k === 5 || k === 6 || k === K_SSURL) FROZEN.add(m);
      Object.freeze(m);
      DONE.add(m);
      if (prom.has(n)) PROMISED.add(m);
    }
    return rep(v) ;
  }
  /** pure */
  let marking = false;
  /** pure */
  const published = (v) => { const was = marking; marking = true; try { return deepFreeze(v); } finally { marking = was; } };
  /** pure */
  // y1 (2026-11-24): a hand-over, named for a refusal's message; strict: the value's type names no promise
  const handOver = (v, where, strict, f = published) => {
    const w = whereNow, s = strictNow;
    whereNow = where; strictNow = strict && HAND_ON;
    try { return f(v); } finally { whereNow = w; strictNow = s; }
  };
  return { rethrow, refuseAt, deepFreeze, published, handOver };
};
const _ss96_0 = function _rethrow(rethrow_cells) {
  /** pure */
  return rethrow_cells.rethrow;
};
const _ss97_0 = function _refuseAt(rethrow_cells) {
  /** pure */
  return rethrow_cells.refuseAt;
};
const _ss98_0 = function _deepFreeze(rethrow_cells) {
  /** pure */
  return rethrow_cells.deepFreeze;
};
const _ss99_0 = function _published(rethrow_cells) {
  /** pure */
  return rethrow_cells.published;
};
const _ss100_0 = function _handOver(rethrow_cells) {
  /** pure */
  return rethrow_cells.handOver;
};
const _ss101_0 = function _fixed(K_FN,K_ERROR) {
  /** pure */
  // a node whose slots cannot be given a copy: a function's captures, an Error, a value frozen before (a JSX element)
  const fixed = (n, k) => k === K_FN || k === K_ERROR || (k !== 5 && k !== 6 && Object.isFrozen(n));
  return fixed;
};
const _ss102_0 = function _isObj() {
  /** pure */
  const isObj = (x) => (typeof x === "object" || typeof x === "function") && x !== null;
  return isObj;
};
const _ss103_0 = function _noThen() {
  /** pure */
  // the runtime adopts a value with a callable then (it calls then and publishes what then passes on, unfrozen), and so
  // does every await: a thenable that is not a Promise is banned anywhere in a published value
  const noThen = (x) => {
    if (typeof (x ).then === "function" && !(x instanceof Promise)) throw new TypeError("a value with a callable then (a thenable that is not a Promise) cannot leave its cell: the runtime would publish what then passes on, unfrozen");
  };
  return noThen;
};
const _ss104_0 = function _ITER_MSG() {
  /** pure */
  const ITER_MSG = "an iterator or generator object cannot leave its cell: next() changes it";
  return ITER_MSG;
};
const _ss105_0 = function _RESP_MSG() {
  /** pure */
  // y1 (2026-11-24): what a hand-over refuses at run time, whatever type the value was given (the checker's rules see the
  // direct cases; a value given unknown, object or a type parameter on the way is seen only here)
  const RESP_MSG = "a response cannot leave its cell: its body can be read once, so the second reader would find it used; read the body in the cell and give the data";
  return RESP_MSG;
};
const _ss106_0 = function _PROMISE_MSG() {
  /** pure */
  const PROMISE_MSG = "a promise cannot leave its cell where the cell's type does not name one: the cells that read it would get what it settles to, not that type; await it in the cell, or give the cell a type that names the promise";
  return PROMISE_MSG;
};
const _ss107_0 = function _pathTo(NSet,isObj,kindOf,K_ERROR,NMap,K_FN,eachKid) {
  /** pure */
  // the path from root to x, for a refusal's message: walked only when a value is refused
  const pathTo = (root, x) => {
    const seen = new NSet(), todo = [[root, ""]];
    for (let i = 0; i < todo.length; i++) {
      const [n, p] = todo[i];
      if (n === x) return `value${p}`;
      if (!isObj(n) || seen.has(n)) continue;
      seen.add(n);
      const k = kindOf(n), at = (q) => (y) => void todo.push([y, q]);
      if (k === 1) (n ).forEach((y, j) => at(`${p}[${j}]`)(y));
      else if (k === 2 || k === K_ERROR) for (const key of Object.keys(n)) at(`${p}.${key}`)((n )[key]);
      else if (k === 3 || k === 5) for (const [a, b] of NMap.prototype.entries.call(n)) { at(`${p} (a Map key)`)(a); at(`${p}.get(${typeof a === "string" ? JSON.stringify(a) : String(a)})`)(b); }
      else if (k === 4 || k === 6 || k === K_FN) eachKid(n, k, at(k === K_FN ? `${p} (a function's capture)` : `${p} (a Set element)`));
    }
    return "value (inside it)";
  };
  return pathTo;
};
const _ss108_0 = function _PROMISED() {
  /** pure */
  // frozen containers that reach a promise copy: a strict hand-over that meets one refuses it (it is not walked again)
  const PROMISED = new WeakSet();
  return PROMISED;
};
const _ss109_0 = function _extraKeys() {
  /** pure */
  // a match array's non-element own properties (index, input, groups, indices); Object.keys on any array is 40-100x the walk
  const extraKeys = (a) => (Object.hasOwn(a, "index") || Object.hasOwn(a, "groups") ? Object.keys(a).filter((x) => String(x >>> 0) !== x) : []);
  return extraKeys;
};
const _ss110_0 = function _eachKid(K_FN,capsOf,extraKeys,NMap,NSet,K_ERROR) {
  /** pure */
  // each child of node n (of kind k); a capture still in its dead zone throws (fail-stop: nothing has been changed yet)
  const eachKid = (n, k, f) => {
    if (k === K_FN) {
      const t = capsOf(n), c = t(-1) ;
      for (let i = 0; i < c; i++) {
        let x;
        try { x = t(i); } catch (e) { throw new TypeError(`a function is published before a binding it captures is initialised (${(e ).message})`); }
        f(x);
      }
    } else if (k === 1) { const a = n ; for (let i = 0; i < a.length; i++) f(a[i]); for (const key of extraKeys(a)) f((a  )[key]); }
    else if (k === 2) { const r = n ; for (const key of Object.keys(r)) f(r[key]); }
    else if (k === 3 || k === 5) for (const [a, b] of NMap.prototype.entries.call(n)) { f(a); f(b); }
    else if (k === 4 || k === 6) for (const a of NSet.prototype.values.call(n)) f(a);
    else if (k === K_ERROR) for (const key of Object.getOwnPropertyNames(n)) { const d = Object.getOwnPropertyDescriptor(n, key); if ("value" in d) f(d.value); }
  };
  return eachKid;
};
const _ss111_0 = function _PUBLISHED() {
  /** pure */
  // f1 (2026-11-23, S4.12): a function or a promise made in a body that is still running does not leave it. PUBLISHED
  // holds each function (and each promise copy) a finished body published: a cell's value, a state cell's initial value,
  // a value a generator yields (S5.6, S5.7 cover what a generator writes after a yield), each met by deepFreeze's walk
  // there. A value frozen before (DONE) is not walked again, so a function inside one frozen by freeze(x) or a memo miss
  // is not marked: it then counts as made in a body (fail-closed). No capture thunk is read, so a function made in a body
  // is never taken for a published one with closure registration off; a function a published function captures is
  // marked only through its registration (with registration off it counts as made in a body)
  const PUBLISHED = new WeakSet();
  return PUBLISHED;
};
const _ss112_0 = function _NOFN() {
  /** pure */
  const NOFN = new WeakSet();
  return NOFN;
};
const _ss113_0 = function _freezeAt(handOver,deepFreeze) {
  /** pure */
  // deepFreeze and published at a named hand-over (an action's arguments, a state's written or initial value)
  const freezeAt = (v, where) => handOver(v, where, false, deepFreeze);
  return freezeAt;
};
const _ss114_0 = function _publishedAt(handOver) {
  /** pure */
  const publishedAt = (v, where) => handOver(v, where, false);
  return publishedAt;
};
const _ss115_0 = function _madeFnIn(FREEZE_ON,NSet,isObj,NOFN,OPAQUE,PUBLISHED,DONE,NMap) {
  /** pure */
  // a function or a promise v reaches through data (an array, a plain record's values and accessors, a Map's keys and
  // values, a Set, an Error's own properties) that no finished body published, or null; with any (measurement), any
  // function or promise. Other objects (a handle, a Date) are not entered. A container deepFreeze froze (DONE: all it
  // reaches through data is frozen too) found to reach none is remembered: its graph cannot change, PUBLISHED only grows
  const madeFnIn = (v, any = false) => {
    if (!FREEZE_ON) return null;
    const seen = new NSet(), todo = [v], fixedOnes = [];
    while (todo.length > 0) {
      const x = todo.pop();
      if (!isObj(x) || seen.has(x) || (!any && NOFN.has(x)) || OPAQUE.has(x)) continue;
      seen.add(x);
      // a promise is not entered: what it settles to is frozen only then, after the body may have written it
      if (typeof x === "function" || x instanceof Promise) { if (any || !PUBLISHED.has(x)) return x; continue; }
      const p = Object.getPrototypeOf(x);
      if (p === Array.prototype || p === Object.prototype || p === null || Error.prototype.isPrototypeOf(x)) {
        if (DONE.has(x)) fixedOnes.push(x);
        for (const key of Reflect.ownKeys(x)) { const d = Object.getOwnPropertyDescriptor(x, key); if ("value" in d) todo.push(d.value); else todo.push(d.get, d.set); }
      } else if (x instanceof NMap) { if (DONE.has(x)) fixedOnes.push(x); for (const [a, b] of NMap.prototype.entries.call(x)) todo.push(a, b); }
      else if (x instanceof NSet) { if (DONE.has(x)) fixedOnes.push(x); for (const a of NSet.prototype.values.call(x)) todo.push(a); }
    }
    if (!any) for (const x of fixedOnes) NOFN.add(x);
    return null;
  };
  return madeFnIn;
};
const _ss116_0 = function _yielded(LENT,handOver) {
  /** pure */
  // a value a generator yields: deep-frozen, unless the generator lends it with borrow(x) (S5) and keeps writing it
  const yielded = (v, where = "a value a generator yields", strict = false) => (typeof v === "object" && v !== null && LENT.has(v) ? v : handOver(v, where, strict));
  return yielded;
};
const _ss117_0 = function _freeze(deepFreeze) {
  /** pure */
  // freeze(x) in SoundScript code: the same deep freeze
  const freeze = (v) => deepFreeze(v);
  return freeze;
};
const _ss118_0 = function _borrow(LENT) {
  /** pure */
  // borrow(x): x lent by a generator that keeps writing it between yields (S5); yielded() does not freeze it
  const borrow = (v) => { if (typeof v === "object" && v !== null) LENT.add(v); return v; };
  return borrow;
};
const _ss119_0 = function _publishOut(OPAQUE,HAND_ON,handOver,refuseAt,PROMISE_MSG,rethrow,PUBLISHED,ITER_MSG,yielded) {return (function publishOut(v, name, mode) {
  /** pure */
  // a cell's value as the runtime publishes it, at every boundary: deep-frozen; a promise's resolved value; each value a
  // generator yields. (B7's unfrozen quick path was removed 2026-11-22: it failed the freeze attack.)
  // y1 (2026-11-24): name, the cell's, for a refusal's message; mode (tc-build.ss.ts, run.ts), absent when the cell's type may
  // hold a promise or nothing is known: else 1, +2 for an async cell, +4 for a generator cell. With a mode, a promise is
  // refused anywhere in the value, and as the whole value unless the cell is async; a generator object unless it is a
  // generator cell
  // a Js value as the whole value is published as it is (S11.18); the Observable runtime still awaits a thenable
  if (OPAQUE.has(v)) return v;
  const where = name === undefined ? "a cell's value" : `the value of ${name}`, strict = mode !== undefined && HAND_ON;
  if (v instanceof Promise) {
    if (strict && ((mode ?? 0) & 2) === 0) handOver(v, where, true, (x) => refuseAt(x, x , PROMISE_MSG));
    const q = v.then((x) => handOver(x, where, strict), rethrow); PUBLISHED.add(q); return q ;
  }
  const g = v ;
  if (!g || typeof g.next !== "function" || typeof g.return !== "function") return handOver(v, where, strict);
  if (strict && ((mode ?? 0) & 4) === 0) handOver(v, where, true, (x) => refuseAt(x, x , ITER_MSG));
  const fz = (r) => (r instanceof Promise ? r.then(fz, rethrow) : r && typeof r === "object" ? { done: r.done, value: yielded(r.value, `a value ${name ?? "a cell"} yields`, strict) } : r);
  const w = { next: (...a) => fz(g.next(...a)), return: (...a) => fz(g.return(...a)), throw: (...a) => fz(g.throw(...a)) };
  return Object.assign(w, typeof g[Symbol.asyncIterator] === "function" ? { [Symbol.asyncIterator]() { return w; } } : { [Symbol.iterator]() { return w; } }) ;
});};
const _ss120_0 = function _evaluating() {
  /** pure */
  // a compiled cell's body runs under the guard runCells puts around each cell. While depth is above 0, an action call is
  // refused ("action called during a cell evaluation")
  const evaluating = { depth: 0 };
  return evaluating;
};
const _sscellruns_0 = function _cellRuns() {
  /** pure */
  // at: the run of a compiled cell that is making things now, { key: "<cell> in <module>" }, or null. runs: the newest
  // run of each key. What a run makes is held while it is its key's newest run and the key is live (sweep): the runtime
  // stores a cell's value some microtasks after the run, and sweeps can fall between.
  const runs = new Map();
  const cellRuns = { at: null, runs,
    start: (key) => { const at = { key }; runs.set(key, at); return at; },
    within: (at, f) => { const prev = cellRuns.at; cellRuns.at = at; try { return f(); } finally { cellRuns.at = prev; } },
  };
  return cellRuns;
};
const _ss121_0 = function _underEval(evaluating) {
  /** pure */
  const underEval = (f) => { evaluating.depth++; try { return f(); } finally { evaluating.depth--; } };
  return underEval;
};
const _ss122_0 = function _guardSteps(underEval,cellRuns) {
  /** pure */
  // each step of a generator a cell gives runs under the guard too, as cells.ts guard does for runCells, and as its run
  const guardSteps = (g, at = null) => {
    const step = (f) => (at === null ? underEval(f) : cellRuns.within(at, () => underEval(f)));
    const w = { next: (...a) => step(() => g.next(...a)), return: (...a) => step(() => g.return(...a)), throw: (...a) => step(() => g.throw(...a)) };
    return Object.assign(w, typeof g[Symbol.asyncIterator] === "function" ? { [Symbol.asyncIterator]() { return w; } } : { [Symbol.iterator]() { return w; } });
  };
  return guardSteps;
};
const _ss123_0 = function _outRun(cellRuns,underEval,guardSteps) {
  /** pure */
  // key: "<cell> in <module>" of the compiled cell running f; null when it names no module (compiled before 2026-12-10)
  const outRun = (f, key = null) => {
    const at = key === null ? null : cellRuns.start(key);
    const v = at === null ? underEval(f) : cellRuns.within(at, () => underEval(f));
    return v && typeof v.next === "function" && typeof v.return === "function" ? guardSteps(v, at) : v;
  };
  return outRun;
};
const _ss124_0 = function _leave(evaluating) {
  /** pure */
  const leave = (g) => { if (g.in) { g.in = false; evaluating.depth--; } };
  return leave;
};
const _ss125_0 = function _resume(evaluating) {
  /** pure */
  const resume = (g) => { if (g.on && !g.in) { g.in = true; evaluating.depth++; } };
  return resume;
};
const _ss126_0 = function _guardAsync(cellRuns,leave,resume,GUARD_ON,evaluating,underEval) {
  /** pure */
  // at: the run the async body started in (cellRuns); each part after an await runs as that run, and puts back prev
  const pause = (g) => { cellRuns.at = g.prev; leave(g); }, rejoin = (g) => { g.prev = cellRuns.at; cellRuns.at = g.at; resume(g); };
  const guardAsync = {
    enter: () => ({ on: GUARD_ON && evaluating.depth > 0, in: false, at: cellRuns.at, prev: cellRuns.at }), exit: pause,
    away: (g, x) => { pause(g); return g.on ? Promise.resolve(x).then((v) => ({ v }), (e) => ({ e, err: true })) : x; },
    back: (g, r) => { rejoin(g); if (!g.on) return r; if (r.err) throw r.e; return r.v; },
    left: (g, v) => { pause(g); return v; },
    resumed: (g, v) => { rejoin(g); return v; },
    bind: (f) => (typeof f === "function" && GUARD_ON && evaluating.depth > 0 ? (...a) => underEval(() => f(...a)) : f),
  };
  return guardAsync;
};
const _ss127_0 = function _badIndex() {
  /** pure */
  // open part 6 (HO, S3.21): an index write on a plain array replaces an element or appends at the length; any other
  // index (past the length, negative, fractional, not a number) would leave a hole or add a property, so it throws. The
  // compiler emits these only where the receiver's type may be a plain array; a typed array or a record is not an Array
  const badIndex = (a, i) =>
    new RangeError(`index ${typeof i === "number" ? String(i) : `of type ${typeof i}`} on an array of length ${a.length}: an index write ${a.length > 0 ? `replaces an element (index 0 to ${a.length - 1}) or ` : ""}appends one (index ${a.length}); any other index would leave a hole or add a property that is not an element`);
  return badIndex;
};
const _ss128_0 = function _putAt(HOLES_ON,badIndex) {
  /** pure */
  const putAt = (a, i) => {
    // a frozen array refuses the write itself, with the TypeError it gave before
    if (HOLES_ON && Array.isArray(a) && !(typeof i === "number" && Number.isInteger(i) && i >= 0 && i <= a.length) && !Object.isFrozen(a)) throw badIndex(a, i);
  };
  return putAt;
};
const _ss129_0 = function _badLength() {
  /** pure */
  const badLength = (a, n) =>
    new RangeError(`length ${String(n)} on an array of length ${a.length}: a longer length would leave holes; push the elements instead`);
  return badLength;
};
const _ss130_0 = function _putLen(HOLES_ON,badLength) {
  /** pure */
  const putLen = (a, n) => { if (HOLES_ON && Array.isArray(a) && typeof n === "number" && n > a.length && !Object.isFrozen(a)) throw badLength(a, n); };
  return putLen;
};
const _ss131_0 = function _opOf() {
  /** pure */
  const opOf = (op, x, y) => {
    switch (op) {
      case "+": return x + y; case "-": return x - y; case "*": return x * y; case "/": return x / y; case "%": return x % y; case "**": return x ** y;
      case "<<": return x << y; case ">>": return x >> y; case ">>>": return x >>> y; case "&": return x & y; case "|": return x | y; case "^": return x ^ y;
    }
    throw new Error(`no compound operator ${op}=`);
  };
  return opOf;
};
const _ss132_0 = function _holeWrites(putAt,opOf,putLen) {
  /** pure */
  const holeWrites = {
    put: (a, i, v) => { putAt(a, i); a[i] = v; return v; },
    at: (a, i) => ({ a, k: i, old: a[i], len: false }),
    lenAt: (a) => ({ a, k: "length", old: a.length, len: true }),
    putOp: (c, op, y) => { const v = opOf(op, c.old, y); if (c.len) putLen(c.a, v); else putAt(c.a, c.k); c.a[c.k] = v; return v; },
    putUp: (a, i, d, pre) => { const x = a[i], n = typeof x === "bigint" ? x : +x, v = typeof n === "bigint" ? n + BigInt(d) : n + d; putAt(a, i); a[i] = v; return pre ? v : n; },
    putLen: (a, n) => { putLen(a, n); a.length = n; return n; },
    putLenUp: (a, d, pre) => { const x = +a.length, n = x + d; putLen(a, n); a.length = n; return pre ? n : x; },
  };
  return holeWrites;
};
const _ssguards_0 = function _GUARDS() {
  /** pure */
  // each function exit made for another language's reader -> the function a SoundScript reader gets back (out.raw)
  const GUARDS = new WeakMap();
  return GUARDS;
};
const _ss133_0 = function _out(publishOut,outRun,GUARDS,guardAsync,holeWrites) {
  /** pure */
  // out(v): v published. out.cell(f): a plain cell, f its body applied to its inputs, guarded then published; module, the
  // cell's, keys the run (outRun). out.run(f): a listener cell's body, guarded only. out.raw(v): what a SoundScript cell
  // reads for an input that may be an exit guard
  const cell = (f, name, mode, module) => publishOut(outRun(f, module == null ? null : `${name} in ${module}`), name, mode);
  const out = Object.assign(publishOut, { cell, run: (f) => outRun(f), raw: (v) => GUARDS.get(v) ?? v }, guardAsync, holeWrites);
  return out;
};
const _ss134_0 = function _anonymous(md) {return (md`## Runtime cells in SoundScript

Cells of the runtime written in SoundScript, compiled from lite/runtime.ss.ts: mismatch wording and the comparison of copies for the boundary, JSX children and event data, the order of listeners, and the bodies of a rejected cell and of compile.`);};
const _ss135_0 = function _$ss$type$Shape() {return (void /*{lang:"ss"}*//*ss^{"d":"type Shape =\n  | { k: \"num\" } | { k: \"str\" } | { k: \"bool\" } | { k: \"null\" } | { k: \"undef\" } | { k: \"unknown\" }\n  | { k: \"lit\"; v: string | number | boolean }\n  | { k: \"arr\"; el: Shape }\n  | { k: \"tup\"; els: Shape[] }\n  | { k: \"rec\"; props: [string, Shape, boolean][] }\n  | { k: \"union\"; ts: Shape[] }\n  // a Map or a Set; its keys or elements are primitives (S11.3)\n  | { k: \"map\"; key: Shape; val: Shape }\n  | { k: \"set\"; el: Shape }\n  // a recursive alias: a ref names its definition, and defs, at the top of a shape, lists each definition once\n  | { k: \"ref\"; n: string }\n  | { k: \"defs\"; defs: [string, Shape][]; body: Shape }\n  // a function from another language, only as the whole of a parameter's shape: its parameters' shapes and its result's\n  | { k: \"fn\"; ps: Shape[]; ret: Shape; async: boolean }\n  // a value of another language held by identity (S11.18): no check, no copy\n  | { k: \"js\" };"}*/0);};
const _ss136_0 = function _$ss$type$PointerLike() {return (void /*{lang:"ss"}*//*ss^{"d":"type PointerLike = { readonly offsetX?: number; readonly clientX?: number; readonly offsetY?: number; readonly clientY?: number; readonly timeStamp?: number; readonly pointerId?: number; readonly buttons?: number };"}*/0);};
const _ss137_0 = function _$ss$type$Ptr() {return (void /*{lang:"ss"}*//*ss^{"d":"type Ptr = { readonly x: number; readonly y: number; readonly t: number; readonly id: number; readonly buttons: number };"}*/0);};
const _ss138_0 = function _$ss$type$Place() {return (void /*{lang:"ss"}*//*ss^{"d":"type Place = readonly [string, number] | null;"}*/0);};
const _ss139_0 = function _$ss$type$Data() {return (void /*{lang:"ss"}*//*ss^{"d":"type Data = null | undefined | boolean | number | string | bigint | symbol | readonly Data[] | { readonly [k: string]: Data };"}*/0);};
const _ss140_0 = function _mut(out) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// the ownership built-ins, which the checker gives their meaning: at run time mut returns its argument; freeze (a deep\n// freeze) and borrow (which marks a lent value so a yield does not freeze it) are unchecked cells of ./freeze.ts\nconst mut = ","t":";"}*/() => /*ss:<T,>*/(v/*ss:: T*/)/*ss:: T*/ => v)(), "mut", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss141_0 = function _want(out,closure) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// what a value of a shape is, for a mismatch message (boundary.ts copy)\nconst want = ","t":";"}*/() => {
  const w = /*ss+*/closure(/*ss-*/(s/*ss:: Shape*/)/*ss:: string*/ => {
    switch (s.k) {
      case "num": return "number"; case "str": return "string"; case "bool": return "boolean";
      case "null": return "null"; case "undef": return "undefined"; case "unknown": return "data";
      case "lit": return JSON.stringify(s.v);
      case "arr": return "an array"; case "tup": return `an array of ${s.els.length}`;
      case "map": return "a Map"; case "set": return "a Set";
      // a9 (2026-11-23): a record names its first members, so two members of a union read apart
      case "rec": {
        const inner = /*ss+*/closure(/*ss-*/(x/*ss:: Shape*/)/*ss:: string*/ => (x.k === "rec" ? "{…}" : x.k === "union" ? x.ts.map(inner).join(" | ") : w(x))/*ss+*/, (ss_i) => ss_i < 0 ? 2 : ss_i === 0 ? inner : w)/*ss-*/;
        return s.props.length === 0 ? "an object" : `an object { ${s.props.slice(0, 4).map(/*ss+*/closure(/*ss-*/([k, p, o]) => `${k}${o ? "?" : ""}: ${inner(p)}`/*ss+*/, (ss_i) => ss_i < 0 ? 1 : inner)/*ss-*/).join(", ")}${s.props.length > 4 ? ", …" : ""} }`;
      }
      case "union": return s.ts.map(w).join(" or ");
      case "ref": return s.n;
      case "defs": return w(s.body);
      case "fn": return "a function";
      case "js": return "Js";
    }
  }/*ss+*/, (ss_i) => ss_i < 0 ? 1 : w)/*ss-*/;
  return w;
})(), "want", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss143_0 = function _flat(out,closure) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// JSX children flattened: nested arrays spread, null, undefined and booleans dropped (jsx/h.ts)\nconst flat = ","t":";"}*/() => {
  const f = /*ss+*/closure(/*ss-*/(xs/*ss:: readonly unknown[]*/)/*ss:: unknown[]*/ =>
    xs.flatMap(/*ss+*/closure(/*ss-*/(x) => (Array.isArray(x) ? f(x) : x === null || x === undefined || x === false || x === true ? [] : [x])/*ss+*/, (ss_i) => ss_i < 0 ? 1 : f)/*ss-*/)/*ss+*/, (ss_i) => ss_i < 0 ? 1 : f)/*ss-*/;
  return f;
})(), "flat", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss144_0 = function _ptr(out) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// a pointer event as data (jsx/render.ts)\nconst ptr = ","t":";"}*/() => (e/*ss:: PointerLike*/)/*ss:: Ptr*/ => Object.freeze({ x: e.offsetX ?? e.clientX ?? 0, y: e.offsetY ?? e.clientY ?? 0, t: e.timeStamp ?? 0, id: e.pointerId ?? 0, buttons: e.buttons ?? 0 }))(), "ptr", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss145_0 = function _DOM_EVENTS(out,ptr) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// each event prop: the DOM event and the arguments its action is called with\nconst DOM_EVENTS = ","t":";"}*/(ptr/*ss:: (e: PointerLike) => Ptr*/)/*ss:: { readonly [k: string]: readonly [string, (e: PointerLike, node: { readonly value?: unknown }) => readonly unknown[]] }*/ => ({
  onClick: ["click", () => []],
  onInput: ["input", (_e/*ss:: PointerLike*/, node/*ss:: { readonly value?: unknown }*/) => [String(node.value)]],
  onChange: ["change", (_e/*ss:: PointerLike*/, node/*ss:: { readonly value?: unknown }*/) => [String(node.value)]],
  onPointerDown: ["pointerdown", (e/*ss:: PointerLike*/) => [ptr(e)]],
  onPointerMove: ["pointermove", (e/*ss:: PointerLike*/) => [ptr(e)]],
  onPointerUp: ["pointerup", (e/*ss:: PointerLike*/) => [ptr(e)]],
  onPointerCancel: ["pointercancel", (e/*ss:: PointerLike*/) => [ptr(e)]],
}))(ptr), "DOM_EVENTS", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss146_0 = function _PROPS(SsSet,out) { const Set = SsSet; return out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// props set as DOM properties, not attributes\nconst PROPS = ","t":";"}*/() => new Set(["value", "checked", "disabled", "selected"]))(), "PROPS", 1, "@tomlarkworthy/soundscript-runtime"); };
const _ss147_0 = function _isElem(out) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// runtime-ss.ts gives this its TypeScript type, the predicate x is Elem; a SoundScript type has no predicates\nconst isElem = ","t":";"}*/() => (x/*ss:: unknown*/)/*ss:: boolean*/ => typeof x === "object" && x !== null && "tag" in x)(), "isElem", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss148_0 = function _orderKeyed(out,closure) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// The listeners of one events cell in the order they run, from the places the host\n// gives: places[0] is the events cell's, places[i + 1] list[i]'s. complete: every listener is placed, so the\n// order may be kept until the cells change.\nconst orderKeyed = ","t":";"}*/() => /*ss:<L,>*/(list/*ss:: readonly L[]*/, places/*ss:: readonly Place[]*/)/*ss:: { out: L[]; complete: boolean }*/ => {
  const own = places[0] ?? null;
  const key = /*ss+*/closure(/*ss-*/(p/*ss:: Place*/)/*ss:: readonly [number, string, number] | null*/ => (p === null ? null : [own !== null && p[0] === own[0] ? 0 : 1, p[0], p[1]])/*ss+*/, (ss_i) => ss_i < 0 ? 1 : own)/*ss-*/;
  const keyed = list.map(/*ss+*/closure(/*ss-*/(l, i) => ({ l, i, k: key(places[i + 1] ?? null) })/*ss+*/, (ss_i) => ss_i < 0 ? 2 : ss_i === 0 ? key : places)/*ss-*/);
  const sorted = keyed.toSorted((a, b) => {
    const ak = a.k, bk = b.k;
    if (ak === null || bk === null) return ak !== null ? -1 : bk !== null ? 1 : a.i - b.i;
    return ak[0] - bk[0] || (ak[1] < bk[1] ? -1 : ak[1] > bk[1] ? 1 : 0) || ak[2] - bk[2] || a.i - b.i;
  });
  return { out: sorted.map((x) => x.l), complete: own !== null && keyed.every((x) => x.k !== null) };
})(), "orderKeyed", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss149_0 = function _rejected(out) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// The body of a cell the checker did not accept: it raises the checker's messages and runs nothing else.\nconst rejected = ","t":";"}*/() => (name/*ss:: string*/, why/*ss:: readonly string[]*/)/*ss:: never*/ => {
  throw new Error(`${name} does not check: ${why.join("; ")}`);
})(), "rejected", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss150_0 = function _poolIndex(out) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// the pool engine's copy of an instance (stdlib/engines.ts poolFor) takes its index and the number of copies in\n// place of these; everywhere else there is one copy\nconst poolIndex = ","t":";"}*/()/*ss:: number*/ => 0)(), "poolIndex", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss151_0 = function _poolSize(out) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"const poolSize = ","t":";"}*/()/*ss:: number*/ => 1)(), "poolSize", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss152_0 = function _anonymous(md) {return (md`## Delivering events

How each value an events cell yields reaches its listeners: \`step\` takes the delivery state and one event, and returns the next state and the effects that \`events\`, \`listen\`, \`release\` and \`sweep\` perform. These cells are SoundScript.`);};
const _ss153_0 = function _$ss$type$EventsRecord() {return (void /*{lang:"ss"}*//*ss^{"d":"type EventsRecord = {\n  readonly key: string; readonly name: string; readonly args: readonly unknown[] | null; readonly make: string;\n  readonly hasGenerator: boolean; readonly epoch: number; readonly done: boolean;\n  readonly busy: boolean; readonly pending: boolean; readonly born: number | null;\n  readonly listeners: readonly number[]; readonly order: readonly number[] | null;\n  readonly queue: readonly unknown[]; readonly draining: boolean; readonly current: unknown; readonly toCall: readonly number[];\n};"}*/0);};
const _ss154_0 = function _$ss$type$ListenerRecord() {return (void /*{lang:"ss"}*//*ss^{"d":"type ListenerRecord = { readonly hid: number; readonly key: string; readonly cell: string; readonly aid: number; readonly parked: boolean; readonly born: number | null };"}*/0);};
const _ss155_0 = function _$ss$type$Delivery() {return (void /*{lang:"ss"}*//*ss^{"d":"type Delivery = {\n  readonly handles: Map<number, EventsRecord>; readonly handleAt: Map<string, number>;\n  readonly listeners: Map<number, ListenerRecord>; readonly listenerAt: Map<string, number>;\n  readonly placer: boolean; readonly generation: number;\n};"}*/0);};
const _ss156_0 = function _$ss$type$OpenEvent() {return (void /*{lang:"ss"}*//*ss^{"d":"type OpenEvent = { readonly t: \"open\"; readonly hid: number; readonly key: string; readonly name: string };"}*/0);};
const _ss157_0 = function _$ss$type$RunEvent() {return (void /*{lang:"ss"}*//*ss^{"d":"type RunEvent = { readonly t: \"run\" | \"made\"; readonly hid: number; readonly args: readonly unknown[]; readonly make: string };"}*/0);};
const _ss158_0 = function _$ss$type$ListenEvent() {return (void /*{lang:"ss"}*//*ss^{"d":"type ListenEvent = { readonly t: \"listen\"; readonly hid: number; readonly lid: number; readonly key: string; readonly cell: string; readonly aid: number; readonly name: string };"}*/0);};
const _ss159_0 = function _$ss$type$ListenerInvalidated() {return (void /*{lang:"ss"}*//*ss^{"d":"type ListenerInvalidated = { readonly t: \"listenerInvalidated\"; readonly hid: number; readonly lid: number; readonly key: string };"}*/0);};
const _ss160_0 = function _$ss$type$Result() {return (void /*{lang:"ss"}*//*ss^{"d":"type Result = { readonly t: \"got\" | \"resolved\"; readonly hid: number; readonly epoch: number; readonly done: boolean; readonly value: unknown };"}*/0);};
const _ss161_0 = function _$ss$type$Failure() {return (void /*{lang:"ss"}*//*ss^{"d":"type Failure = { readonly t: \"threw\" | \"rejected\"; readonly hid: number; readonly epoch: number; readonly error: unknown };"}*/0);};
const _ss162_0 = function _$ss$type$PlacedEvent() {return (void /*{lang:"ss"}*//*ss^{"d":"type PlacedEvent = { readonly t: \"placed\"; readonly hid: number; readonly order: readonly number[]; readonly complete: boolean };"}*/0);};
const _ss163_0 = function _$ss$type$SweepEvent() {return (void /*{lang:"ss"}*//*ss^{"d":"type SweepEvent = { readonly t: \"sweep\"; readonly heldListeners: readonly number[]; readonly heldHandles: readonly number[] };"}*/0);};
const _ss164_0 = function _$ss$type$DeliveryEvent() {return (void /*{lang:"ss"}*//*ss^{"d":"type DeliveryEvent =\n  | OpenEvent | RunEvent | ListenEvent | ListenerInvalidated | Result | Failure | PlacedEvent | SweepEvent\n  | { readonly t: \"eventsInvalidated\" | \"awaiting\" | \"schedule\" | \"deliver\" | \"placeFailed\" | \"releaseEvents\"; readonly hid: number }\n  | { readonly t: \"pull\"; readonly hid: number; readonly epoch: number }\n  | { readonly t: \"orderChanged\"; readonly placer: boolean }\n  | { readonly t: \"releaseListener\"; readonly lid: number }\n  | { readonly t: \"releaseAction\"; readonly aid: number };"}*/0);};
const _ss165_0 = function _$ss$type$Effect() {return (void /*{lang:"ss"}*//*ss^{"d":"type Effect =\n  | { readonly fx: \"frame\" | \"next\"; readonly hid: number; readonly epoch: number }\n  | { readonly fx: \"return\" | \"make\" | \"forgetHandle\"; readonly hid: number }\n  | { readonly fx: \"call\"; readonly lid: number; readonly value: unknown; readonly cell: string; readonly events: string }\n  | { readonly fx: \"place\"; readonly hid: number; readonly lids: readonly number[] }\n  | { readonly fx: \"fail\"; readonly name: string; readonly error: unknown }\n  | { readonly fx: \"then\"; readonly ev: DeliveryEvent }\n  | { readonly fx: \"forgetListener\"; readonly lid: number };"}*/0);};
const _ss166_0 = function _$ss$type$StepResult() {return (void /*{lang:"ss"}*//*ss^{"d":"type StepResult = { readonly state: Delivery; readonly effects: readonly Effect[] };"}*/0);};
const _ss167_0 = function _$ss$type$Verdict() {return (void /*{lang:"ss"}*//*ss^{"d":"type Verdict = \"spare\" | \"release\" | \"mark\" | \"keep\";"}*/0);};
const _ss168_0 = function _$ss$type$Handles() {return (void /*{lang:"ss"}*//*ss^{"d":"// the working copies of a Delivery that step makes and the handlers write\ntype Handles = Mut<Map<number, EventsRecord>>;"}*/0);};
const _ss169_0 = function _$ss$type$Listeners() {return (void /*{lang:"ss"}*//*ss^{"d":"type Listeners = Mut<Map<number, ListenerRecord>>;"}*/0);};
const _ss170_0 = function _$ss$type$Keys() {return (void /*{lang:"ss"}*//*ss^{"d":"type Keys = Mut<Map<string, number>>;"}*/0);};
const _ss171_0 = function _$ss$type$Effects() {return (void /*{lang:"ss"}*//*ss^{"d":"type Effects = Mut<Effect[]>;"}*/0);};
const _ss172_0 = function _$ss$type$Counters() {return (void /*{lang:"ss"}*//*ss^{"d":"type Counters = Mut<{ placer: boolean; generation: number }>;"}*/0);};
const _ss173_0 = function _emptyDelivery(SsMap,out) { const Map = SsMap; return out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// a value, not a function: no events cell and no listener yet\nconst emptyDelivery = ","t":";"}*/()/*ss:: Delivery*/ => ({ handles: new Map(), handleAt: new Map(), listeners: new Map(), listenerAt: new Map(), placer: false, generation: 0 }))(), "emptyDelivery", 1, "@tomlarkworthy/soundscript-runtime"); };
const _ss174_0 = function _newEventsRecord(out) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"const newEventsRecord = ","t":";"}*/() => (key/*ss:: string*/, name/*ss:: string*/)/*ss:: EventsRecord*/ => ({
  key, name, args: null, make: "", hasGenerator: false, epoch: 0, done: false, busy: false, pending: false, born: null,
  listeners: [], order: null, queue: [], draining: false, current: undefined, toCall: [],
}))(), "newEventsRecord", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss175_0 = function _same(out,closure) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// two input lists of an events cell are the same run\nconst same = ","t":";"}*/() => (a/*ss:: readonly unknown[]*/, b/*ss:: readonly unknown[]*/)/*ss:: boolean*/ => a.length === b.length && a.every(/*ss+*/closure(/*ss-*/(v, i) => Object.is(v, b[i])/*ss+*/, (ss_i) => ss_i < 0 ? 1 : b)/*ss-*/))(), "same", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss176_0 = function _wantsValues(out) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"const wantsValues = ","t":";"}*/() => (h/*ss:: EventsRecord*/)/*ss:: boolean*/ => h.hasGenerator && !h.done && h.listeners.length > 0)(), "wantsValues", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss177_0 = function _isStaleResult(out) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"const isStaleResult = ","t":";"}*/() => (h/*ss:: EventsRecord*/, epoch/*ss:: number*/)/*ss:: boolean*/ => epoch !== h.epoch)(), "isStaleResult", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss178_0 = function _needsNewGenerator(out,same) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// a run with other inputs, or a function of other text (an edit), replaces the generator\nconst needsNewGenerator = ","t":";"}*/(same) => (h/*ss:: EventsRecord*/, args/*ss:: readonly unknown[]*/, make/*ss:: string*/)/*ss:: boolean*/ => h.args === null || !same(h.args, args) || h.make !== make)(same), "needsNewGenerator", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss179_0 = function _parksOnInvalidation(out) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// an invalidated listener stays attached, parked, while its events cell is pending: it runs again after it\nconst parksOnInvalidation = ","t":";"}*/() => (h/*ss:: EventsRecord | undefined*/)/*ss:: boolean*/ => h?.pending === true)(), "parksOnInvalidation", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss180_0 = function _needsPlacing(out) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"const needsPlacing = ","t":";"}*/() => (h/*ss:: EventsRecord*/, placer/*ss:: boolean*/)/*ss:: boolean*/ => h.order === null && placer && h.listeners.length >= 2)(), "needsPlacing", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss181_0 = function _nextListener(out) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// the first listener still to call that is still attached, and those after it\nconst nextListener = ","t":";"}*/() => (h/*ss:: EventsRecord*/, listeners/*ss:: Listeners*/)/*ss:: { readonly lid: number | null; readonly rest: readonly number[] }*/ => {
  let i = 0;
  for (const lid of h.toCall) {
    i++;
    if (listeners.has(lid) && h.listeners.includes(lid)) return { lid, rest: h.toCall.slice(i) };
  }
  return { lid: null, rest: [] };
})(), "nextListener", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss182_0 = function _sweepVerdict(out) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// one that no variable holds is marked at its first sweep and released at the next (it may be a value the runtime\n// has not assigned yet); a parked one was a value, so it is released at once\nconst sweepVerdict = ","t":";"}*/() => (held/*ss:: boolean*/, parked/*ss:: boolean*/, born/*ss:: number | null*/, generation/*ss:: number*/)/*ss:: Verdict*/ =>
  held ? "spare" : parked ? "release" : born === null ? "mark" : born < generation ? "release" : "keep")(), "sweepVerdict", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss183_0 = function _nextBorn(out) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"const nextBorn = ","t":";"}*/() => (v/*ss:: Verdict*/, born/*ss:: number | null*/, generation/*ss:: number*/)/*ss:: number | null*/ =>
  v === "mark" ? generation : v === "keep" ? born : null)(), "nextBorn", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss184_0 = function _schedulePull(out,wantsValues) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"const schedulePull = ","t":";"}*/(wantsValues) => (handles/*ss:: Handles*/, fx/*ss:: Effects*/, hid/*ss:: number*/)/*ss:: void*/ => {
  const h = handles.get(hid);
  if (h === undefined || h.busy || !wantsValues(h)) return;
  handles.set(hid, { ...h, busy: true });
  fx.push({ fx: "frame", hid, epoch: h.epoch });
})(wantsValues), "schedulePull", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss185_0 = function _stopGenerator(out) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"const stopGenerator = ","t":";"}*/() => (handles/*ss:: Handles*/, fx/*ss:: Effects*/, hid/*ss:: number*/, h/*ss:: EventsRecord*/)/*ss:: void*/ => {
  if (h.hasGenerator) fx.push({ fx: "return", hid });
  handles.set(hid, { ...h, hasGenerator: false, args: null, epoch: h.epoch + 1, queue: [] });
})(), "stopGenerator", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss186_0 = function _queueValue(out) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"const queueValue = ","t":";"}*/() => (handles/*ss:: Handles*/, fx/*ss:: Effects*/, hid/*ss:: number*/, h/*ss:: EventsRecord*/, v/*ss:: unknown*/)/*ss:: void*/ => {
  handles.set(hid, { ...h, queue: [...h.queue, v], draining: true });
  if (!h.draining) fx.push({ fx: "then", ev: { t: "deliver", hid } });
})(), "queueValue", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss187_0 = function _failGenerator(out,isStaleResult) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"const failGenerator = ","t":";"}*/(isStaleResult) => (handles/*ss:: Handles*/, fx/*ss:: Effects*/, hid/*ss:: number*/, epoch/*ss:: number*/, error/*ss:: unknown*/)/*ss:: void*/ => {
  const h = handles.get(hid);
  if (h === undefined || isStaleResult(h, epoch)) return;
  fx.push({ fx: "fail", name: h.name, error });
  handles.set(hid, { ...h, done: true });
})(isStaleResult), "failGenerator", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss188_0 = function _detachListener(out,closure) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"const detachListener = ","t":";"}*/() => (handles/*ss:: Handles*/, listeners/*ss:: Listeners*/, listenerAt/*ss:: Keys*/, fx/*ss:: Effects*/, lid/*ss:: number*/)/*ss:: void*/ => {
  const l = listeners.get(lid);
  if (l === undefined) return;
  const h = handles.get(l.hid);
  if (h !== undefined) handles.set(l.hid, { ...h, listeners: h.listeners.filter(/*ss+*/closure(/*ss-*/(x) => x !== lid/*ss+*/, (ss_i) => ss_i < 0 ? 1 : lid)/*ss-*/), order: null });
  if (listenerAt.get(l.key) === lid) listenerAt.delete(l.key);
  listeners.delete(lid);
  fx.push({ fx: "forgetListener", lid });
})(), "detachListener", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss189_0 = function _releaseHandle(out,stopGenerator,detachListener) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"const releaseHandle = ","t":";"}*/(stopGenerator, detachListener) => (handles/*ss:: Handles*/, handleAt/*ss:: Keys*/, listeners/*ss:: Listeners*/, listenerAt/*ss:: Keys*/, fx/*ss:: Effects*/, hid/*ss:: number*/)/*ss:: void*/ => {
  const h = handles.get(hid);
  if (h === undefined) return;
  stopGenerator(handles, fx, hid, h);
  if (handleAt.get(h.key) === hid) handleAt.delete(h.key);
  for (const lid of h.listeners) detachListener(handles, listeners, listenerAt, fx, lid);
  handles.delete(hid);
  fx.push({ fx: "forgetHandle", hid });
})(stopGenerator, detachListener), "releaseHandle", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss190_0 = function _callNextListener(out,nextListener) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// one listener call is one effect, so the next is decided after it ran; false when no listener is left for this value\nconst callNextListener = ","t":";"}*/(nextListener) => (handles/*ss:: Handles*/, listeners/*ss:: Listeners*/, fx/*ss:: Effects*/, hid/*ss:: number*/, h/*ss:: EventsRecord*/)/*ss:: boolean*/ => {
  const n = nextListener(h, listeners);
  const l = n.lid === null ? undefined : listeners.get(n.lid);
  if (n.lid === null || l === undefined) return false;
  handles.set(hid, { ...h, toCall: n.rest });
  fx.push({ fx: "call", lid: n.lid, value: h.current, cell: l.cell, events: h.name });
  fx.push({ fx: "then", ev: { t: "deliver", hid } });
  return true;
})(nextListener), "callNextListener", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss191_0 = function _startNextValue(out,needsPlacing) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// the next queued value becomes current; true when its listeners are in order and can be called\nconst startNextValue = ","t":";"}*/(needsPlacing) => (handles/*ss:: Handles*/, fx/*ss:: Effects*/, placer/*ss:: boolean*/, hid/*ss:: number*/, h/*ss:: EventsRecord*/)/*ss:: boolean*/ => {
  if (!h.queue.length) {
    handles.set(hid, { ...h, toCall: [], draining: false, current: undefined });
    return false;
  }
  const next/*ss:: EventsRecord*/ = { ...h, current: h.queue[0], queue: h.queue.slice(1), toCall: [] };
  if (needsPlacing(next, placer)) {
    handles.set(hid, next);
    fx.push({ fx: "place", hid, lids: next.listeners });
    return false;
  }
  handles.set(hid, { ...next, toCall: next.order ?? next.listeners });
  return true;
})(needsPlacing), "startNextValue", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss192_0 = function _deliver(out,callNextListener,startNextValue) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"const deliver = ","t":";"}*/(callNextListener, startNextValue) => (handles/*ss:: Handles*/, listeners/*ss:: Listeners*/, fx/*ss:: Effects*/, placer/*ss:: boolean*/, hid/*ss:: number*/)/*ss:: void*/ => {
  for (;;) {
    const h = handles.get(hid);
    if (h === undefined) return;
    // a listener call is pending, or no value is ready to deliver
    if (callNextListener(handles, listeners, fx, hid, h)) return;
    if (!startNextValue(handles, fx, placer, hid, h)) return;
  }
})(callNextListener, startNextValue), "deliver", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss193_0 = function _onOpen(out,newEventsRecord) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"const onOpen = ","t":";"}*/(newEventsRecord) => (handles/*ss:: Handles*/, handleAt/*ss:: Keys*/, ev/*ss:: OpenEvent*/)/*ss:: void*/ => {
  handles.set(ev.hid, newEventsRecord(ev.key, ev.name));
  handleAt.set(ev.key, ev.hid);
})(newEventsRecord), "onOpen", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss194_0 = function _onRun(out,needsNewGenerator,stopGenerator,detachListener) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// the same run again ends the listeners parked on it: their cells run again after it\nconst onRun = ","t":";"}*/(needsNewGenerator, stopGenerator, detachListener) => (handles/*ss:: Handles*/, listeners/*ss:: Listeners*/, listenerAt/*ss:: Keys*/, fx/*ss:: Effects*/, ev/*ss:: RunEvent*/)/*ss:: void*/ => {
  const h = handles.get(ev.hid);
  if (h === undefined) return;
  if (needsNewGenerator(h, ev.args, ev.make)) {
    stopGenerator(handles, fx, ev.hid, h);
    fx.push({ fx: "make", hid: ev.hid });
    return;
  }
  for (const lid of h.listeners) if (listeners.get(lid)?.parked === true) detachListener(handles, listeners, listenerAt, fx, lid);
  handles.set(ev.hid, { ...(handles.get(ev.hid) ?? h), pending: false });
})(needsNewGenerator, stopGenerator, detachListener), "onRun", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss195_0 = function _onMade(out,schedulePull) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"const onMade = ","t":";"}*/(schedulePull) => (handles/*ss:: Handles*/, fx/*ss:: Effects*/, ev/*ss:: RunEvent*/)/*ss:: void*/ => {
  const h = handles.get(ev.hid);
  if (h === undefined) return;
  handles.set(ev.hid, { ...h, hasGenerator: true, args: ev.args, make: ev.make, done: false });
  schedulePull(handles, fx, ev.hid);
  handles.set(ev.hid, { ...(handles.get(ev.hid) ?? h), pending: false });
})(schedulePull), "onMade", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss196_0 = function _onEventsInvalidated(out) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"const onEventsInvalidated = ","t":";"}*/() => (handles/*ss:: Handles*/, hid/*ss:: number*/)/*ss:: void*/ => {
  const h = handles.get(hid);
  if (h !== undefined) handles.set(hid, { ...h, pending: true });
})(), "onEventsInvalidated", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss197_0 = function _onListen(out,newEventsRecord,detachListener,schedulePull) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// a listener cell's run attaches its listener and ends the one its last run attached\nconst onListen = ","t":";"}*/(newEventsRecord, detachListener, schedulePull) => (handles/*ss:: Handles*/, listeners/*ss:: Listeners*/, listenerAt/*ss:: Keys*/, fx/*ss:: Effects*/, ev/*ss:: ListenEvent*/)/*ss:: void*/ => {
  const old = listenerAt.get(ev.key);
  if (old === ev.lid) return;
  if (old !== undefined) detachListener(handles, listeners, listenerAt, fx, old);
  // a released handle: epoch -1, so a result its stopped generator still sends is stale
  const h/*ss:: EventsRecord*/ = handles.get(ev.hid) ?? { ...newEventsRecord("", ev.name), epoch: -1 };
  listeners.set(ev.lid, { hid: ev.hid, key: ev.key, cell: ev.cell, aid: ev.aid, parked: false, born: null });
  listenerAt.set(ev.key, ev.lid);
  handles.set(ev.hid, { ...h, listeners: h.listeners.includes(ev.lid) ? h.listeners : [...h.listeners, ev.lid], order: null });
  schedulePull(handles, fx, ev.hid);
})(newEventsRecord, detachListener, schedulePull), "onListen", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss198_0 = function _onListenerInvalidated(out,parksOnInvalidation,detachListener) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"const onListenerInvalidated = ","t":";"}*/(parksOnInvalidation, detachListener) => (handles/*ss:: Handles*/, listeners/*ss:: Listeners*/, listenerAt/*ss:: Keys*/, fx/*ss:: Effects*/, ev/*ss:: ListenerInvalidated*/)/*ss:: void*/ => {
  const l = listeners.get(ev.lid);
  if (listenerAt.get(ev.key) !== ev.lid || l === undefined) return;
  if (parksOnInvalidation(handles.get(ev.hid))) listeners.set(ev.lid, { ...l, parked: true });
  else detachListener(handles, listeners, listenerAt, fx, ev.lid);
})(parksOnInvalidation, detachListener), "onListenerInvalidated", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss199_0 = function _onPull(out,schedulePull,isStaleResult,wantsValues) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// a pull of the next value, from a frame (sync) or right after the last value (async); a stale one asks for a pull\n// of the current generator\nconst onPull = ","t":";"}*/(schedulePull, isStaleResult, wantsValues) => (handles/*ss:: Handles*/, fx/*ss:: Effects*/, hid/*ss:: number*/, epoch/*ss:: number*/)/*ss:: void*/ => {
  const h = handles.get(hid);
  if (h === undefined) return;
  handles.set(hid, { ...h, busy: false });
  if (isStaleResult(h, epoch) || !wantsValues(h)) schedulePull(handles, fx, hid);
  else fx.push({ fx: "next", hid, epoch });
})(schedulePull, isStaleResult, wantsValues), "onPull", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss200_0 = function _onGot(out,queueValue) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// a sync generator's value: the next pull waits for a frame\nconst onGot = ","t":";"}*/(queueValue) => (handles/*ss:: Handles*/, fx/*ss:: Effects*/, ev/*ss:: Result*/)/*ss:: void*/ => {
  const h = handles.get(ev.hid);
  if (h === undefined) return;
  if (ev.done) {
    handles.set(ev.hid, { ...h, done: true });
    return;
  }
  queueValue(handles, fx, ev.hid, h, ev.value);
  fx.push({ fx: "then", ev: { t: "schedule", hid: ev.hid } });
})(queueValue), "onGot", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss201_0 = function _onResolved(out,schedulePull,isStaleResult,queueValue) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// an async generator's value: it is pulled again at once\nconst onResolved = ","t":";"}*/(schedulePull, isStaleResult, queueValue) => (handles/*ss:: Handles*/, fx/*ss:: Effects*/, ev/*ss:: Result*/)/*ss:: void*/ => {
  const h0 = handles.get(ev.hid);
  if (h0 === undefined) return;
  const h/*ss:: EventsRecord*/ = { ...h0, busy: false };
  handles.set(ev.hid, h);
  if (isStaleResult(h, ev.epoch)) schedulePull(handles, fx, ev.hid);
  else if (ev.done) handles.set(ev.hid, { ...h, done: true });
  else {
    queueValue(handles, fx, ev.hid, h, ev.value);
    fx.push({ fx: "then", ev: { t: "pull", hid: ev.hid, epoch: ev.epoch } });
  }
})(schedulePull, isStaleResult, queueValue), "onResolved", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss202_0 = function _onAwaiting(out) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"const onAwaiting = ","t":";"}*/() => (handles/*ss:: Handles*/, hid/*ss:: number*/)/*ss:: void*/ => {
  const h = handles.get(hid);
  if (h !== undefined) handles.set(hid, { ...h, busy: true });
})(), "onAwaiting", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss203_0 = function _onRejected(out,failGenerator) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"const onRejected = ","t":";"}*/(failGenerator) => (handles/*ss:: Handles*/, fx/*ss:: Effects*/, ev/*ss:: Failure*/)/*ss:: void*/ => {
  const h = handles.get(ev.hid);
  if (h !== undefined) handles.set(ev.hid, { ...h, busy: false });
  failGenerator(handles, fx, ev.hid, ev.epoch, ev.error);
})(failGenerator), "onRejected", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss204_0 = function _onPlaced(out,deliver) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// the host's order for this value; kept for later values only when every listener was placed\nconst onPlaced = ","t":";"}*/(deliver) => (handles/*ss:: Handles*/, listeners/*ss:: Listeners*/, fx/*ss:: Effects*/, placer/*ss:: boolean*/, ev/*ss:: PlacedEvent*/)/*ss:: void*/ => {
  const h = handles.get(ev.hid);
  if (h === undefined) return;
  handles.set(ev.hid, { ...h, toCall: ev.order, order: ev.complete ? ev.order : h.order });
  deliver(handles, listeners, fx, placer, ev.hid);
})(deliver), "onPlaced", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss205_0 = function _onPlaceFailed(out) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"const onPlaceFailed = ","t":";"}*/() => (handles/*ss:: Handles*/, hid/*ss:: number*/)/*ss:: void*/ => {
  const h = handles.get(hid);
  if (h !== undefined) handles.set(hid, { ...h, draining: false, toCall: [] });
})(), "onPlaceFailed", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss206_0 = function _onOrderChanged(out) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// cells were added, moved or deleted, or the host changed: every order is worked out again before the next value\nconst onOrderChanged = ","t":";"}*/() => (handles/*ss:: Handles*/, counters/*ss:: Counters*/, placer/*ss:: boolean*/)/*ss:: void*/ => {
  counters.placer = placer;
  for (const [hid, h] of [...handles]) if (h.order !== null) handles.set(hid, { ...h, order: null });
})(), "onOrderChanged", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss207_0 = function _onReleaseAction(out,detachListener) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// an action ends the listeners that give values to it\nconst onReleaseAction = ","t":";"}*/(detachListener) => (handles/*ss:: Handles*/, listeners/*ss:: Listeners*/, listenerAt/*ss:: Keys*/, fx/*ss:: Effects*/, aid/*ss:: number*/)/*ss:: void*/ => {
  for (const lid of [...listenerAt.values()]) if (listeners.get(lid)?.aid === aid) detachListener(handles, listeners, listenerAt, fx, lid);
})(detachListener), "onReleaseAction", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss208_0 = function _onSweep(SsSet,out,sweepVerdict,nextBorn,detachListener,releaseHandle) { const Set = SsSet; return out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// detaches listeners and stops generators that no live variable holds\nconst onSweep = ","t":";"}*/(sweepVerdict, nextBorn, detachListener, releaseHandle) => (handles/*ss:: Handles*/, handleAt/*ss:: Keys*/, listeners/*ss:: Listeners*/, listenerAt/*ss:: Keys*/, fx/*ss:: Effects*/, counters/*ss:: Counters*/, ev/*ss:: SweepEvent*/)/*ss:: void*/ => {
  counters.generation += 1;
  const g = counters.generation, heldListeners = new Set(ev.heldListeners), heldHandles = new Set(ev.heldHandles);
  for (const lid of [...listenerAt.values()]) {
    const l = listeners.get(lid);
    const v = sweepVerdict(heldListeners.has(lid), l?.parked === true, l?.born ?? null, g);
    if (l !== undefined) listeners.set(lid, { ...l, born: nextBorn(v, l.born, g) });
    if (v === "release") detachListener(handles, listeners, listenerAt, fx, lid);
  }
  for (const hid of [...handleAt.values()]) {
    const h = handles.get(hid);
    const v = sweepVerdict(heldHandles.has(hid), false, h?.born ?? null, g);
    if (h !== undefined) handles.set(hid, { ...h, born: nextBorn(v, h.born, g) });
    if (v === "release") releaseHandle(handles, handleAt, listeners, listenerAt, fx, hid);
  }
})(sweepVerdict, nextBorn, detachListener, releaseHandle), "onSweep", 1, "@tomlarkworthy/soundscript-runtime"); };
const _ss209_0 = function _dispatch(out,onOpen,onRun,onMade,onEventsInvalidated,onListen,onListenerInvalidated,onPull,onGot,onResolved,onAwaiting,failGenerator,onRejected,schedulePull,deliver,onPlaced,onPlaceFailed,onOrderChanged,detachListener,releaseHandle,onReleaseAction,onSweep) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"const dispatch = ","t":";"}*/(onOpen, onRun, onMade, onEventsInvalidated, onListen, onListenerInvalidated, onPull, onGot, onResolved, onAwaiting, failGenerator, onRejected, schedulePull, deliver, onPlaced, onPlaceFailed, onOrderChanged, detachListener, releaseHandle, onReleaseAction, onSweep) =>
  (handles/*ss:: Handles*/, handleAt/*ss:: Keys*/, listeners/*ss:: Listeners*/, listenerAt/*ss:: Keys*/, fx/*ss:: Effects*/, counters/*ss:: Counters*/, ev/*ss:: DeliveryEvent*/)/*ss:: void*/ => {
    switch (ev.t) {
      case "open": return onOpen(handles, handleAt, ev);
      case "run": return onRun(handles, listeners, listenerAt, fx, ev);
      case "made": return onMade(handles, fx, ev);
      case "eventsInvalidated": return onEventsInvalidated(handles, ev.hid);
      case "listen": return onListen(handles, listeners, listenerAt, fx, ev);
      case "listenerInvalidated": return onListenerInvalidated(handles, listeners, listenerAt, fx, ev);
      case "pull": return onPull(handles, fx, ev.hid, ev.epoch);
      case "got": return onGot(handles, fx, ev);
      case "resolved": return onResolved(handles, fx, ev);
      case "awaiting": return onAwaiting(handles, ev.hid);
      case "threw": return failGenerator(handles, fx, ev.hid, ev.epoch, ev.error);
      case "rejected": return onRejected(handles, fx, ev);
      case "schedule": return schedulePull(handles, fx, ev.hid);
      case "deliver": return deliver(handles, listeners, fx, counters.placer, ev.hid);
      case "placed": return onPlaced(handles, listeners, fx, counters.placer, ev);
      case "placeFailed": return onPlaceFailed(handles, ev.hid);
      case "orderChanged": return onOrderChanged(handles, counters, ev.placer);
      case "releaseListener": return detachListener(handles, listeners, listenerAt, fx, ev.lid);
      case "releaseEvents": return releaseHandle(handles, handleAt, listeners, listenerAt, fx, ev.hid);
      case "releaseAction": return onReleaseAction(handles, listeners, listenerAt, fx, ev.aid);
      case "sweep": return onSweep(handles, handleAt, listeners, listenerAt, fx, counters, ev);
    }
  })(onOpen, onRun, onMade, onEventsInvalidated, onListen, onListenerInvalidated, onPull, onGot, onResolved, onAwaiting, failGenerator, onRejected, schedulePull, deliver, onPlaced, onPlaceFailed, onOrderChanged, detachListener, releaseHandle, onReleaseAction, onSweep), "dispatch", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss210_0 = function _step(SsMap,out,dispatch) { const Map = SsMap; return out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// one event applied to working copies of the state; the copies are frozen into the next state\nconst step = ","t":";"}*/(dispatch) => (st/*ss:: Delivery*/, ev/*ss:: DeliveryEvent*/)/*ss:: StepResult*/ => {
  const handles = new Map(st.handles), handleAt = new Map(st.handleAt);
  const listeners = new Map(st.listeners), listenerAt = new Map(st.listenerAt);
  const counters/*ss:: Counters*/ = { placer: st.placer, generation: st.generation };
  const fx/*ss:: Effects*/ = [];
  dispatch(handles, handleAt, listeners, listenerAt, fx, counters, ev);
  const next = { handles: handles, handleAt: handleAt, listeners: listeners, listenerAt: listenerAt, placer: counters.placer, generation: counters.generation };
  return { state: next, effects: fx };
})(dispatch), "step", 1, "@tomlarkworthy/soundscript-runtime"); };
const _ss211_0 = function _handleAtKey(out) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"const handleAtKey = ","t":";"}*/() => (st/*ss:: Delivery*/, key/*ss:: string*/)/*ss:: number | null*/ => st.handleAt.get(key) ?? null)(), "handleAtKey", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss212_0 = function _sweepCandidates(out) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"const sweepCandidates = ","t":";"}*/() => (st/*ss:: Delivery*/)/*ss:: { readonly lids: readonly number[]; readonly hids: readonly number[] }*/ => ({ lids: [...st.listenerAt.values()], hids: [...st.handleAt.values()] }))(), "sweepCandidates", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss213_0 = function _liveEventsCount(out) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"const liveEventsCount = ","t":";"}*/() => (st/*ss:: Delivery*/)/*ss:: number*/ => st.handleAt.size)(), "liveEventsCount", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss214_0 = function _runningCount(out,closure) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// of: count only listeners on these handles\nconst runningCount = ","t":";"}*/() => (st/*ss:: Delivery*/, of/*ss:: readonly number[] | null*/)/*ss:: number*/ =>
  of === null ? st.listenerAt.size : [...st.listenerAt.values()].filter(/*ss+*/closure(/*ss-*/(lid) => { const l = st.listeners.get(lid); return l !== undefined && of.includes(l.hid); }/*ss+*/, (ss_i) => ss_i < 0 ? 2 : ss_i === 0 ? of : st)/*ss-*/).length)(), "runningCount", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss215_0 = function _pullingCount(out,closure,wantsValues) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// events cells whose generator is being pulled: live, not finished, with a listener attached\nconst pullingCount = ","t":";"}*/(wantsValues) => (st/*ss:: Delivery*/, of/*ss:: readonly number[] | null*/)/*ss:: number*/ =>
  [...st.handleAt.values()].filter(/*ss+*/closure(/*ss-*/(hid) => { const h = st.handles.get(hid); return h !== undefined && (of === null || of.includes(hid)) && wantsValues(h); }/*ss+*/, (ss_i) => ss_i < 0 ? 2 : ss_i === 0 ? of : st)/*ss-*/).length)(wantsValues), "pullingCount", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss216_0 = function _anonymous(md) {return (md`## Writes, reads and commits

What a write, a read and an action call may do, and what a commit applies: \`storeStep\` takes the store state and one event, and returns the next state and the effects that \`action\`, \`set\`, \`update\` and \`commit\` perform. These cells are SoundScript.`);};
const _ss217_0 = function _$ss$type$StoreRun() {return (void /*{lang:"ss"}*//*ss^{"d":"type StoreRun = { readonly fid: string; readonly args: readonly unknown[] };"}*/0);};
const _ss218_0 = function _$ss$type$StoreRecord() {return (void /*{lang:"ss"}*//*ss^{"d":"// one store of a handle. sid tells it from the store a state cell made again over the same handle; value is the\n// committed value, except for a view, whose element holds it\ntype StoreRecord = { readonly sid: number; readonly name: string; readonly view: boolean; readonly value: unknown; readonly run: StoreRun | null };"}*/0);};
const _ss219_0 = function _$ss$type$Pending() {return (void /*{lang:"ss"}*//*ss^{"d":"// a write waiting in a call or for the commit, by sid; handle is the store's handle, told when it commits\ntype Pending = { readonly handle: unknown; readonly value: unknown };"}*/0);};
const _ss220_0 = function _$ss$type$Writes() {return (void /*{lang:"ss"}*//*ss^{"d":"type Writes = Map<number, Pending>;"}*/0);};
const _ss221_0 = function _$ss$type$StoreState() {return (void /*{lang:"ss"}*//*ss^{"d":"// depth: how many action functions are running; call: the running top-level call's writes; ready: the writes\n// of finished calls, in call order, until the commit\ntype StoreState = { readonly depth: number; readonly call: Writes | null; readonly ready: Writes; readonly nextSid: number };"}*/0);};
const _ss222_0 = function _$ss$type$StoreEvent() {return (void /*{lang:"ss"}*//*ss^{"d":"type StoreEvent =\n  | { readonly t: \"enter\"; readonly evaluating: boolean }\n  | { readonly t: \"exit\"; readonly threw: boolean }\n  | { readonly t: \"write\"; readonly handle: unknown; readonly name: string; readonly store: StoreRecord; readonly value: unknown }\n  | { readonly t: \"made\"; readonly handle: unknown; readonly name: string; readonly value: unknown; readonly view: boolean; readonly run: StoreRun | null }\n  | { readonly t: \"commit\"; readonly stores: Map<number, StoreRecord> }\n  | { readonly t: \"reset\" };"}*/0);};
const _ss223_0 = function _$ss$type$StoreEffect() {return (void /*{lang:"ss"}*//*ss^{"d":"type StoreEffect =\n  | { readonly fx: \"throw\"; readonly msg: string }\n  | { readonly fx: \"schedule\" }\n  | { readonly fx: \"keep\"; readonly handle: unknown; readonly store: StoreRecord }\n  | { readonly fx: \"setView\"; readonly handle: unknown; readonly value: unknown }\n  | { readonly fx: \"tell\" | \"tellView\"; readonly handle: unknown };"}*/0);};
const _ss224_0 = function _$ss$type$StoreStep() {return (void /*{lang:"ss"}*//*ss^{"d":"type StoreStep = { readonly state: StoreState; readonly effects: readonly StoreEffect[] };"}*/0);};
const _ss225_0 = function _$ss$type$Seen() {return (void /*{lang:"ss"}*//*ss^{"d":"// what a read or an update's function is given: a value, the value of a view's element, or why it may not\ntype Seen = { readonly k: \"value\"; readonly value: unknown } | { readonly k: \"view\" } | { readonly k: \"refused\"; readonly msg: string };"}*/0);};
const _ss226_0 = function _$ss$type$Owner() {return (void /*{lang:"ss"}*//*ss^{"d":"type Owner = { readonly ok: true; readonly call: Writes } | { readonly ok: false; readonly msg: string };"}*/0);};
const _ss227_0 = function _$ss$type$RefPlan() {return (void /*{lang:"ss"}*//*ss^{"d":"type RefPlan = { readonly keep: boolean; readonly remake: boolean };"}*/0);};
const _ss228_0 = function _emptyStore(SsMap,out) { const Map = SsMap; return out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// a value, not a function: no call running and nothing to commit\nconst emptyStore = ","t":";"}*/()/*ss:: StoreState*/ => ({ depth: 0, call: null, ready: new Map(), nextSid: 0 }))(), "emptyStore", 1, "@tomlarkworthy/soundscript-runtime"); };
const _ss229_0 = function _isIdle(out) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"const isIdle = ","t":";"}*/() => (st/*ss:: StoreState*/)/*ss:: boolean*/ => st.call === null && st.ready.size === 0)(), "isIdle", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss230_0 = function _ownerOf(out) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// the call a write or read belongs to: the top-level call, while an action's function is on the stack\nconst ownerOf = ","t":";"}*/() => (st/*ss:: StoreState*/)/*ss:: Writes | null*/ => (st.depth > 0 ? st.call : null))(), "ownerOf", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss231_0 = function _writeTarget(out,ownerOf) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// a set or update is legal only while an action's function runs; name is the written handle's\nconst writeTarget = ","t":";"}*/(ownerOf) => (st/*ss:: StoreState*/, name/*ss:: string*/)/*ss:: Owner*/ => {
  const call = ownerOf(st);
  return call === null ? { ok: false, msg: `State ${name}: set/update called outside an action` } : { ok: true, call };
})(ownerOf), "writeTarget", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss232_0 = function _committedOf(out) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// handle.value, legal anywhere\nconst committedOf = ","t":";"}*/() => (store/*ss:: StoreRecord*/)/*ss:: Seen*/ => (store.view ? { k: "view" } : { k: "value", value: store.value }))(), "committedOf", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss233_0 = function _currentOf(out,committedOf) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// the value as of this point in the call order: this call's writes, then finished calls', then committed\nconst currentOf = ","t":";"}*/(committedOf) => (st/*ss:: StoreState*/, call/*ss:: Writes*/, store/*ss:: StoreRecord*/)/*ss:: Seen*/ => {
  const w = call.get(store.sid) ?? st.ready.get(store.sid);
  return w === undefined ? committedOf(store) : { k: "value", value: w.value };
})(committedOf), "currentOf", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss234_0 = function _updateSees(out,writeTarget,currentOf) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// what update's function is given, before it runs\nconst updateSees = ","t":";"}*/(writeTarget, currentOf) => (st/*ss:: StoreState*/, name/*ss:: string*/, store/*ss:: StoreRecord*/)/*ss:: Seen*/ => {
  const w = writeTarget(st, name);
  return w.ok ? currentOf(st, w.call, store) : { k: "refused", msg: w.msg };
})(writeTarget, currentOf), "updateSees", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss235_0 = function _readSees(out,ownerOf,currentOf) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// read(r): store is null when r is not a state cell's handle\nconst readSees = ","t":";"}*/(ownerOf, currentOf) => (st/*ss:: StoreState*/, store/*ss:: StoreRecord | null*/)/*ss:: Seen*/ => {
  if (store === null) return { k: "refused", msg: "read(...) needs a State" };
  const call = ownerOf(st);
  return call === null ? { k: "refused", msg: `read(${store.name}) called outside an action` } : currentOf(st, call, store);
})(ownerOf, currentOf), "readSees", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss236_0 = function _refPlan(out,same) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// a state cell's run keeps its handle when the same function text made it, and its store unless an input changed\nconst refPlan = ","t":";"}*/(same) => (last/*ss:: StoreRecord | null*/, fid/*ss:: string*/, args/*ss:: readonly unknown[]*/)/*ss:: RefPlan*/ => {
  const keep = last !== null && last.run !== null && last.run.fid === fid;
  return { keep, remake: !keep || last === null || last.run === null || !same(last.run.args, args) };
})(same), "refPlan", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss237_0 = function _enterCall(SsMap,out) { const Map = SsMap; return out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// a call made while an action's function runs is part of that call; otherwise it starts one, unless a cell is evaluating\nconst enterCall = ","t":";"}*/() => (st/*ss:: StoreState*/, evaluating/*ss:: boolean*/)/*ss:: StoreStep*/ => {
  if (st.depth > 0) return { state: { ...st, depth: st.depth + 1 }, effects: [] };
  if (evaluating) return { state: st, effects: [{ fx: "throw", msg: "action called during a cell evaluation" }] };
  const call/*ss:: Writes*/ = new Map();
  return { state: { ...st, depth: 1, call }, effects: [] };
})(), "enterCall", 1, "@tomlarkworthy/soundscript-runtime"); };
const _ss238_0 = function _mergeWrites(SsMap,out) { const Map = SsMap; return out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// a finished call's writes join those waiting for the commit, in first-write order; the first to join asks for the commit\nconst mergeWrites = ","t":";"}*/() => (ready/*ss:: Writes*/, call/*ss:: Writes*/)/*ss:: { readonly ready: Writes; readonly schedule: boolean }*/ => {
  if (call.size === 0) return { ready, schedule: false };
  const next = new Map(ready);
  for (const [sid, p] of call) next.set(sid, p);
  return { ready: next, schedule: ready.size === 0 };
})(), "mergeWrites", 1, "@tomlarkworthy/soundscript-runtime"); };
const _ss239_0 = function _exitCall(out,mergeWrites) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// a nested call leaves its writes in the call, also when it threw (its caller caught it); a top-level call's writes join\n// ready unless it threw. y1 (2026-11-24): no call gives back what its function returned (an Action's call is typed void)\nconst exitCall = ","t":";"}*/(mergeWrites) => (st/*ss:: StoreState*/, threw/*ss:: boolean*/)/*ss:: StoreStep*/ => {
  if (st.depth > 1) return { state: { ...st, depth: st.depth - 1 }, effects: [] };
  const ended/*ss:: StoreState*/ = { ...st, depth: 0, call: null };
  if (threw || st.call === null) return { state: ended, effects: [] };
  const m = mergeWrites(st.ready, st.call);
  return { state: { ...ended, ready: m.ready }, effects: m.schedule ? [{ fx: "schedule" }] : [] };
})(mergeWrites), "exitCall", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss240_0 = function _writeInCall(SsMap,out,writeTarget) { const Map = SsMap; return out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"const writeInCall = ","t":";"}*/(writeTarget) => (st/*ss:: StoreState*/, handle/*ss:: unknown*/, name/*ss:: string*/, store/*ss:: StoreRecord*/, value/*ss:: unknown*/)/*ss:: StoreStep*/ => {
  const w = writeTarget(st, name);
  if (!w.ok) return { state: st, effects: [{ fx: "throw", msg: w.msg }] };
  const call = new Map(w.call);
  call.set(store.sid, { handle, value });
  return { state: { ...st, call: call }, effects: [] };
})(writeTarget), "writeInCall", 1, "@tomlarkworthy/soundscript-runtime"); };
const _ss241_0 = function _makeStore(out) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// a new store for a handle; a write waiting for the store it replaces is not committed\nconst makeStore = ","t":";"}*/() => (st/*ss:: StoreState*/, handle/*ss:: unknown*/, name/*ss:: string*/, value/*ss:: unknown*/, view/*ss:: boolean*/, run/*ss:: StoreRun | null*/)/*ss:: StoreStep*/ => {
  const store/*ss:: StoreRecord*/ = { sid: st.nextSid, name, view, value, run };
  return { state: { ...st, nextSid: st.nextSid + 1 }, effects: [{ fx: "keep", handle, store }] };
})(), "makeStore", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss242_0 = function _commitReady(SsMap,out) { const Map = SsMap; return out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// stores: the records the handles in ready hold now, by sid. Every store takes its value before any is told, so no\n// reader sees some of a commit's values and not others; a view's element is told as a user's change would tell it\nconst commitReady = ","t":";"}*/() => (st/*ss:: StoreState*/, stores/*ss:: Map<number, StoreRecord>*/)/*ss:: StoreStep*/ => {
  const sets/*ss:: Mut<StoreEffect[]>*/ = [], tells/*ss:: Mut<StoreEffect[]>*/ = [];
  for (const [sid, p] of st.ready) {
    const s = stores.get(sid);
    if (s === undefined) continue;
    sets.push(s.view ? { fx: "setView", handle: p.handle, value: p.value } : { fx: "keep", handle: p.handle, store: { ...s, value: p.value } });
    tells.push({ fx: s.view ? "tellView" : "tell", handle: p.handle });
  }
  const ready/*ss:: Writes*/ = new Map();
  return { state: { ...st, ready }, effects: [...sets, ...tells] };
})(), "commitReady", 1, "@tomlarkworthy/soundscript-runtime"); };
const _ss243_0 = function _resetStore(out,emptyStore) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// sids are not reused: a record made before the reset may still be held\nconst resetStore = ","t":";"}*/(emptyStore) => (st/*ss:: StoreState*/)/*ss:: StoreStep*/ => ({ state: { ...emptyStore, nextSid: st.nextSid }, effects: [] }))(emptyStore), "resetStore", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss244_0 = function _storeStep(out,enterCall,exitCall,writeInCall,makeStore,commitReady,resetStore) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"const storeStep = ","t":";"}*/(enterCall, exitCall, writeInCall, makeStore, commitReady, resetStore) => (st/*ss:: StoreState*/, ev/*ss:: StoreEvent*/)/*ss:: StoreStep*/ => {
  switch (ev.t) {
    case "enter": return enterCall(st, ev.evaluating);
    case "exit": return exitCall(st, ev.threw);
    case "write": return writeInCall(st, ev.handle, ev.name, ev.store, ev.value);
    case "made": return makeStore(st, ev.handle, ev.name, ev.value, ev.view, ev.run);
    case "commit": return commitReady(st, ev.stores);
    case "reset": return resetStore(st);
  }
})(enterCall, exitCall, writeInCall, makeStore, commitReady, resetStore), "storeStep", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss245_0 = function _anonymous(md) {return (md`## What a patch changes

What \`patch\` changes on one element: \`propOps\` gives its prop changes and \`childOps\` the operations on its children, from plain descriptions of the new element and of the DOM children drawn last time. These cells are SoundScript.`);};
const _ss246_0 = function _$ss$type$Key() {return (void /*{lang:"ss"}*//*ss^{"d":"type Key = string | number;"}*/0);};
const _ss247_0 = function _$ss$type$PropValue() {return (void /*{lang:"ss"}*//*ss^{"d":"// a checked cell's prop is an attribute value or an action; render.ts passes an unchecked cell's props as they are\ntype PropValue = string | number | boolean | null | undefined | ((...a: never[]) => unknown);"}*/0);};
const _ss248_0 = function _$ss$type$Props() {return (void /*{lang:"ss"}*//*ss^{"d":"type Props = { readonly [k: string]: PropValue };"}*/0);};
const _ss249_0 = function _$ss$type$Kid() {return (void /*{lang:"ss"}*//*ss^{"d":"// a new child: an element h made (its tag and key), or any other value, drawn as this text\ntype Kid = { readonly k: \"elem\"; readonly tag: string; readonly key: Key | undefined } | { readonly k: \"text\"; readonly text: string };"}*/0);};
const _ss250_0 = function _$ss$type$Drawn() {return (void /*{lang:"ss"}*//*ss^{"d":"// a DOM child as render.ts found it: one it drew as an element (the tag it was created for), a text node, or a node it did not make\ntype Drawn = Kid | { readonly k: \"other\" };"}*/0);};
const _ss251_0 = function _$ss$type$PropOp() {return (void /*{lang:"ss"}*//*ss^{"d":"// prop: set the DOM property unless it already holds the value; listen: add the one DOM listener for this prop\ntype PropOp =\n  | { readonly op: \"listen\"; readonly name: string; readonly event: string }\n  | { readonly op: \"handler\" | \"prop\"; readonly name: string; readonly value: PropValue }\n  | { readonly op: \"attr\"; readonly name: string; readonly text: string }\n  | { readonly op: \"unattr\" | \"unhandle\"; readonly name: string }\n  | { readonly op: \"reset\"; readonly name: string; readonly value: string | boolean };"}*/0);};
const _ss252_0 = function _$ss$type$ChildOp() {return (void /*{lang:"ss"}*//*ss^{"d":"// old: index into the DOM children as found; kid: index into the new children; place: insert kid's node at its index\ntype ChildOp =\n  | { readonly op: \"remove\"; readonly old: number }\n  | { readonly op: \"reuse\" | \"replace\"; readonly old: number; readonly kid: number }\n  | { readonly op: \"text\"; readonly old: number; readonly text: string }\n  | { readonly op: \"create\" | \"place\"; readonly kid: number };"}*/0);};
const _ss253_0 = function _drawnTag(out,RENDER_DENY) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// a fragment (tag \"\") is drawn as a span with display: contents; a denied tag as an empty span (banned)\nconst drawnTag = ","t":";"}*/(RENDER_DENY/*ss:: RenderDeny*/) => (tag/*ss:: string*/)/*ss:: { readonly tag: string; readonly fragment: boolean; readonly banned: boolean }*/ =>
  tag === "" ? { tag: "span", fragment: true, banned: false } : RENDER_DENY.tags.includes(tag.toLowerCase()) ? { tag: "span", fragment: false, banned: true } : { tag, fragment: false, banned: false })(RENDER_DENY), "drawnTag", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ssrenderdeny_0 = function _$ss$type$RenderDeny() {return (void /*{lang:"ss"}*//*ss^{"d":"type RenderDeny = { readonly tags: readonly string[]; readonly attrs: readonly string[]; readonly urls: readonly string[] };"}*/0);};
const _ssrenderdeny_1 = function _RENDER_DENY(out) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// what the renderer refuses, in lower case: tags it does not create, attributes it does not write, and the attributes\n// whose value is a URL (attrRefused)\nconst RENDER_DENY = ","t":";"}*/()/*ss:: RenderDeny*/ => ({
  tags: ["script", "style", "link", "meta", "base", "iframe", "frame", "frameset", "object", "embed", "portal", "form", "set", "animate", "animatemotion", "animatetransform"],
  attrs: ["srcdoc", "action", "formaction", "innerhtml", "outerhtml", "dangerouslysetinnerhtml"],
  urls: ["href", "src", "srcset", "poster", "data", "ping", "background", "xlink:href"],
}))(), "RENDER_DENY", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ssattrrefused_0 = function _attrRefused(out,RENDER_DENY) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// a prop that is not an event and that the renderer does not write: a name that starts with on (any case), a denied\n// attribute, or a URL attribute whose scheme is not http, https, mailto or blob (data: only for data:image/)\nconst attrRefused = ","t":";"}*/(RENDER_DENY/*ss:: RenderDeny*/) => (name/*ss:: string*/, value/*ss:: PropValue*/)/*ss:: boolean*/ => {
  const low = name.toLowerCase();
  if (low.startsWith("on") || RENDER_DENY.attrs.includes(low)) return true;
  if (!RENDER_DENY.urls.includes(low) || typeof value !== "string") return false;
  const v = value.replace(/[\u0000-\u0020]/g, "").toLowerCase();
  const m = /^([a-z][a-z0-9+.-]*):/.exec(v);
  return m !== null && !["http", "https", "mailto", "blob"].includes(m[1] ?? "") && !v.startsWith("data:image/");
})(RENDER_DENY), "attrRefused", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss254_0 = function _eventOf(SsMap,out,closure,DOM_EVENTS) { const Map = SsMap; return out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// the DOM event of an event prop; own keys only, so a prop named \"constructor\" is not an event\nconst eventOf = ","t":";"}*/(DOM_EVENTS) => {
  // a fresh Map bound to an annotated const is writable (S4.1); the kept function captures a plain-typed name for it
  const made = new Map(Object.entries(DOM_EVENTS).map(([k, v]) => [k, v[0]]));
  const events/*ss:: Map<string, string>*/ = made;
  // any other on followed by an upper-case letter: the DOM event of that name in lower case (onKeyDown: keydown)
  return /*ss+*/closure(/*ss-*/(name/*ss:: string*/)/*ss:: string | undefined*/ => events.get(name) ?? (/^on[A-Z]/.test(name) ? name.slice(2).toLowerCase() : undefined)/*ss+*/, (ss_i) => ss_i < 0 ? 1 : events)/*ss-*/;
})(DOM_EVENTS), "eventOf", 1, "@tomlarkworthy/soundscript-runtime"); };
const _ss255_0 = function _removesAttribute(out) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// an attribute value that removes the attribute\nconst removesAttribute = ","t":";"}*/() => (v/*ss:: PropValue*/)/*ss:: boolean*/ => v === false || v === null || v === undefined)(), "removesAttribute", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss256_0 = function _propGone(out,eventOf,PROPS) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// a prop the old element had and the new one has not; removing the attribute does not reset a DOM property\nconst propGone = ","t":";"}*/(eventOf, PROPS) => (name/*ss:: string*/)/*ss:: readonly PropOp[]*/ =>
  eventOf(name) !== undefined ? [{ op: "unhandle", name }] : PROPS.has(name) ? [{ op: "reset", name, value: name === "value" ? "" : false }] : [{ op: "unattr", name }])(eventOf, PROPS), "propGone", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss257_0 = function _sameAttribute(out) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// an attribute is written again only for a value that is not the one before (identity, as for an action)\nconst sameAttribute = ","t":";"}*/() => (was/*ss:: PropValue*/, value/*ss:: PropValue*/)/*ss:: boolean*/ => (typeof value === "function" ? Object.is(was, value) : was === value))(), "sameAttribute", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss258_0 = function _propSet(out,eventOf,PROPS,removesAttribute,propGone,sameAttribute,attrRefused) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// one prop of the new element; was: the old element's value under that name. A DOM property given undefined is\n// reset as if removed, once: resetting it on every patch would clear what the user typed\nconst propSet = ","t":";"}*/(eventOf, PROPS, removesAttribute, propGone, sameAttribute, attrRefused) => (name/*ss:: string*/, value/*ss:: PropValue*/, was/*ss:: PropValue*/, listening/*ss:: Set<string>*/)/*ss:: readonly PropOp[]*/ => {
  if (name === "key" || name === "children") return [];
  const event = eventOf(name);
  if (event !== undefined) return listening.has(name) ? [{ op: "handler", name, value }] : [{ op: "listen", name, event }, { op: "handler", name, value }];
  if (PROPS.has(name)) return value !== undefined ? [{ op: "prop", name, value }] : was === undefined ? [] : propGone(name);
  if (removesAttribute(value) || attrRefused(name, value)) return [{ op: "unattr", name }];
  return sameAttribute(was, value) ? [] : [{ op: "attr", name, text: String(value) }];
})(eventOf, PROPS, removesAttribute, propGone, sameAttribute, attrRefused), "propSet", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss259_0 = function _propOps(SsMap,SsSet,out,closure,propSet,propGone) { const Map = SsMap, Set = SsSet; return out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// listening: the event props the node has a DOM listener for\nconst propOps = ","t":";"}*/(propSet, propGone) => (old/*ss:: Props*/, now/*ss:: Props*/, listening/*ss:: Set<string>*/)/*ss:: readonly PropOp[]*/ => {
  const still = new Set(Object.keys(now));
  const gone = Object.keys(old).filter(/*ss+*/closure(/*ss-*/(k) => !still.has(k) && k !== "key" && k !== "children"/*ss+*/, (ss_i) => ss_i < 0 ? 1 : still)/*ss-*/);
  // d1 (2026-11-24): old's own entries through a Map: a run-time key on a record may name an inherited member
  const was = new Map(Object.entries(old));
  const set = Object.entries(now).flatMap(/*ss+*/closure(/*ss-*/([k, v]) => propSet(k, v, was.get(k), listening)/*ss+*/, (ss_i) => ss_i < 0 ? 2 : ss_i === 0 ? listening : was)/*ss-*/);
  const unset = gone.flatMap((k) => propGone(k));
  return [...set, ...unset];
})(propSet, propGone), "propOps", 1, "@tomlarkworthy/soundscript-runtime"); };
const _ss260_0 = function _slotId(out) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// a key and tag as one string, as the renderer compares them: key 1 and key \"1\" are the same key\nconst slotId = ","t":";"}*/() => (tag/*ss:: string*/, key/*ss:: Key*/)/*ss:: string*/ => `${tag}:${key}`)(), "slotId", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss261_0 = function _keyedIds(out,slotId) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// the children's slot ids when every one is an element with a key, else null: they are matched by position\nconst keyedIds = ","t":";"}*/(slotId) => (kids/*ss:: readonly Kid[]*/)/*ss:: readonly string[] | null*/ => {
  const out/*ss:: Mut<string[]>*/ = [];
  for (const c of kids) {
    if (c.k !== "elem" || c.key === undefined) return null;
    out.push(slotId(c.tag, c.key));
  }
  return out.length ? out : null;
})(slotId), "keyedIds", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss262_0 = function _drawnId(out,slotId) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"const drawnId = ","t":";"}*/(slotId) => (d/*ss:: Drawn*/)/*ss:: string | null*/ => (d.k === "elem" && d.key !== undefined ? slotId(d.tag, d.key) : null))(slotId), "drawnId", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss263_0 = function _matchKeyed(SsMap,out) { const Map = SsMap; return out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// for each new slot, the old child it reuses: of old children with its id, the last, each used once\nconst matchKeyed = ","t":";"}*/() => (oldIds/*ss:: readonly (string | null)[]*/, ids/*ss:: readonly string[]*/)/*ss:: readonly (number | null)[]*/ => {
  const byId/*ss:: Mut<Map<string, number>>*/ = new Map();
  for (const [j, id] of oldIds.entries()) if (id !== null) byId.set(id, j);
  const out/*ss:: Mut<(number | null)[]>*/ = [];
  for (const id of ids) {
    const j = byId.get(id);
    out.push(j ?? null);
    if (j !== undefined) byId.delete(id);
  }
  return out;
})(), "matchKeyed", 1, "@tomlarkworthy/soundscript-runtime"); };
const _ss264_0 = function _keptByKey(SsSet,out,closure) { const Set = SsSet; return out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// the old children kept by the first pass: those whose id some new slot has (an unused duplicate too)\nconst keptByKey = ","t":";"}*/() => (oldIds/*ss:: readonly (string | null)[]*/, ids/*ss:: readonly string[]*/)/*ss:: readonly number[]*/ => {
  const wanted = new Set(ids);
  return oldIds.flatMap(/*ss+*/closure(/*ss-*/(id, j) => (id !== null && wanted.has(id) ? [j] : [])/*ss+*/, (ss_i) => ss_i < 0 ? 1 : wanted)/*ss-*/);
})(), "keptByKey", 1, "@tomlarkworthy/soundscript-runtime"); };
const _ss265_0 = function _mustPlace(SsMap,out) { const Map = SsMap; return out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// whether each new child must be inserted at its index: after i placements the DOM is the first i new children,\n// then the kept old children not yet placed, in their old order; a child already first among those stays\nconst mustPlace = ","t":";"}*/() => (kept/*ss:: readonly number[]*/, reuse/*ss:: readonly (number | null)[]*/)/*ss:: readonly boolean[]*/ => {
  const placedAt/*ss:: Mut<Map<number, number>>*/ = new Map();
  for (const [i, j] of reuse.entries()) if (j !== null) placedAt.set(j, i);
  const out/*ss:: Mut<boolean[]>*/ = [];
  let p = 0;
  for (const [i, j] of reuse.entries()) {
    while (p < kept.length && (placedAt.get(kept[p] ?? -1) ?? Infinity) < i) p++;
    out.push(j === null || kept[p] !== j);
  }
  return out;
})(), "mustPlace", 1, "@tomlarkworthy/soundscript-runtime"); };
const _ss266_0 = function _keyedOps(SsSet,out,closure,drawnId,matchKeyed,keptByKey,mustPlace) { const Set = SsSet; return out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// keyed children: drop the old ones no slot wants, reuse or create each, insert where not in place, drop unused duplicates\nconst keyedOps = ","t":";"}*/(drawnId, matchKeyed, keptByKey, mustPlace) => (old/*ss:: readonly Drawn[]*/, ids/*ss:: readonly string[]*/)/*ss:: readonly ChildOp[]*/ => {
  const oldIds = old.map((d) => drawnId(d));
  const reuse = matchKeyed(oldIds, ids), kept = keptByKey(oldIds, ids), place = mustPlace(kept, reuse);
  const keptSet = new Set(kept), used = new Set(reuse);
  const out/*ss:: Mut<ChildOp[]>*/ = old.flatMap(/*ss+*/closure(/*ss-*/(_d, j)/*ss:: ChildOp[]*/ => (keptSet.has(j) ? [] : [{ op: "remove", old: j }])/*ss+*/, (ss_i) => ss_i < 0 ? 1 : keptSet)/*ss-*/);
  for (const [i, j] of reuse.entries()) {
    out.push(j === null ? { op: "create", kid: i } : { op: "reuse", old: j, kid: i });
    if (place[i] === true) out.push({ op: "place", kid: i });
  }
  for (const j of kept) if (!used.has(j)) out.push({ op: "remove", old: j });
  return out;
})(drawnId, matchKeyed, keptByKey, mustPlace), "keyedOps", 1, "@tomlarkworthy/soundscript-runtime"); };
const _ss267_0 = function _keepsNode(out) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// a node is patched in place for a new element of the tag it was created for (a child here, a root in mount)\nconst keepsNode = ","t":";"}*/() => (cur/*ss:: Drawn*/, kid/*ss:: Kid*/)/*ss:: boolean*/ => cur.k === "elem" && kid.k === "elem" && cur.tag === kid.tag)(), "keepsNode", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss268_0 = function _childAt(out,keepsNode) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// one child matched by position: patch, retext, replace or append\nconst childAt = ","t":";"}*/(keepsNode) => (cur/*ss:: Drawn | undefined*/, kid/*ss:: Kid*/, i/*ss:: number*/)/*ss:: readonly ChildOp[]*/ => {
  if (cur === undefined) return [{ op: "create", kid: i }, { op: "place", kid: i }];
  if (keepsNode(cur, kid)) return [{ op: "reuse", old: i, kid: i }];
  if (cur.k === "text" && kid.k === "text") return cur.text === kid.text ? [] : [{ op: "text", old: i, text: kid.text }];
  return [{ op: "replace", old: i, kid: i }];
})(keepsNode), "childAt", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss269_0 = function _positionalOps(out,closure,childAt) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"const positionalOps = ","t":";"}*/(childAt) => (old/*ss:: readonly Drawn[]*/, kids/*ss:: readonly Kid[]*/)/*ss:: readonly ChildOp[]*/ => [
  ...kids.flatMap(/*ss+*/closure(/*ss-*/(k, i) => childAt(old[i], k, i)/*ss+*/, (ss_i) => ss_i < 0 ? 1 : old)/*ss-*/),
  ...old.flatMap(/*ss+*/closure(/*ss-*/(_d, j)/*ss:: ChildOp[]*/ => (j >= kids.length ? [{ op: "remove", old: j }] : [])/*ss+*/, (ss_i) => ss_i < 0 ? 1 : kids)/*ss-*/),
])(childAt), "positionalOps", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss270_0 = function _childOps(out,keyedIds,keyedOps,positionalOps) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"const childOps = ","t":";"}*/(keyedIds, keyedOps, positionalOps) => (old/*ss:: readonly Drawn[]*/, kids/*ss:: readonly Kid[]*/)/*ss:: readonly ChildOp[]*/ => {
  const ids = keyedIds(kids);
  return ids === null ? positionalOps(old, kids) : keyedOps(old, ids);
})(keyedIds, keyedOps, positionalOps), "childOps", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss271_0 = function _anonymous(md) {return (md`## What a crossing decides

The decisions of \`cross\` and \`checkShape\` that need no read of the value: the message of a mismatch and how a long path is cut, a value's description from what was read of it, whether a primitive fits its shape, what to do with each declared property of a record, which shape an array element is checked against, and, once per union shape, the tag that picks a member, which members could take each kind of value, and which mismatch a union that no member took reports. These cells are SoundScript.`);};
const _ss272_0 = function _$ss$type$ValueSeen() {return (void /*{lang:"ss"}*//*ss^{"d":"type ValueSeen =\n  | { readonly t: \"null\" } | { readonly t: \"-0\" } | { readonly t: \"function\" } | { readonly t: \"promise\" }\n  | { readonly t: \"string\"; readonly s: string }\n  | { readonly t: \"number\" | \"boolean\" | \"bigint\"; readonly text: string }\n  | { readonly t: \"array\"; readonly length: number }\n  | { readonly t: \"object\"; readonly plain: boolean; readonly ctor: string | null }\n  | { readonly t: \"other\"; readonly type: string };"}*/0);};
const _ss273_0 = function _$ss$type$UnionShape() {return (void /*{lang:"ss"}*//*ss^{"d":"type UnionShape = { k: \"union\"; ts: Shape[] };"}*/0);};
const _ss274_0 = function _$ss$type$Dispatch() {return (void /*{lang:"ss"}*//*ss^{"d":"// a union of records that each give the property key a literal of their own: the member for each literal\ntype Dispatch = { readonly key: string; readonly by: Map<string | number | boolean, Shape> };"}*/0);};
const _ss275_0 = function _$ss$type$FnShape() {return (void /*{lang:"ss"}*//*ss^{"d":"type FnShape = { k: \"fn\"; ps: Shape[]; ret: Shape; async: boolean };"}*/0);};
const _ss276_0 = function _$ss$type$FnPlan() {return (void /*{lang:"ss"}*//*ss^{"d":"// what a wrapper checks on each call: each argument's shape and path, and the result's path\ntype FnPlan = { readonly args: readonly { readonly shape: Shape; readonly path: string }[]; readonly result: string };"}*/0);};
const _ss277_0 = function _describeSeen(out) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"const describeSeen = ","t":";"}*/() => (s/*ss:: ValueSeen*/)/*ss:: string*/ => {
  switch (s.t) {
    case "null": return "null";
    case "string": return `string ${JSON.stringify(s.s.length > 40 ? s.s.slice(0, 40) + "…" : s.s)}`;
    case "-0": return "number -0";
    case "number": case "boolean": case "bigint": return `${s.t} ${s.text}`;
    case "function": return "a function";
    case "array": return `an array of ${s.length}`;
    case "promise": return "a promise";
    // a9 (2026-11-23): Object as the constructor means the prototype is another object that inherits from Object.prototype
    case "object": return s.plain ? "an object" : s.ctor === "Object" ? "an object whose prototype is not Object.prototype" : `${/^[AEIOU]/.test(s.ctor ?? "") ? "an" : "a"} ${s.ctor ?? "non-plain"} object`;
    case "other": return s.type;
  }
})(), "describeSeen", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss278_0 = function _mismatchText(out,want) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// a value at path that does not fit s; with no shape, found is the whole message (a cycle)\nconst mismatchText = ","t":";"}*/(want) => (path/*ss:: string*/, s/*ss:: Shape | null*/, found/*ss:: string*/)/*ss:: string*/ => (s !== null ? `${path}: expected ${want(s)}, found ${found}` : `${path}: ${found}`))(want), "mismatchText", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss279_0 = function _trimPath(out) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// under a recursive shape a path longer than 300 characters keeps its two ends\nconst trimPath = ","t":";"}*/() => (path/*ss:: string*/, recursive/*ss:: boolean*/)/*ss:: string*/ => (recursive && path.length > 300 ? `${path.slice(0, 80)}…${path.slice(-160)}` : path))(), "trimPath", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss280_0 = function _resolveRef(out) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// a ref followed to its definition, at most 64 steps\nconst resolveRef = ","t":";"}*/() => (m/*ss:: Shape*/, defs/*ss:: Map<string, Shape> | null*/)/*ss:: Shape*/ => {
  let x = m, i = 0;
  while (x.k === "ref" && defs !== null && i < 64) { x = defs.get(x.n) ?? x; i++; }
  return x;
})(), "resolveRef", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss281_0 = function _tagTable(SsMap,out,closure) { const Map = SsMap; return out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// each member by its literal at key, when every member is a record with a literal there of its own; else null\nconst tagTable = ","t":";"}*/() => (ms/*ss:: readonly Shape[]*/, key/*ss:: string*/)/*ss:: Map<string | number | boolean, Shape> | null*/ => {
  const by/*ss:: Mut<Map<string | number | boolean, Shape>>*/ = new Map();
  for (const m of ms) {
    const p = m.k === "rec" ? m.props.find(/*ss+*/closure(/*ss-*/(q) => q[0] === key/*ss+*/, (ss_i) => ss_i < 0 ? 1 : key)/*ss-*/) : undefined;
    if (p === undefined || p[2]) return null;
    const lit = p[1];
    if (lit.k !== "lit" || by.has(lit.v)) return null;
    by.set(lit.v, m);
  }
  return by;
})(), "tagTable", 1, "@tomlarkworthy/soundscript-runtime"); };
const _ss282_0 = function _tagDispatch(out,closure,resolveRef,tagTable) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// a union whose members are records that each give one property a literal of its own (a tag): that property and the\n// member for each literal; else null. A member that is a ref is looked up in defs\nconst tagDispatch = ","t":";"}*/(resolveRef, tagTable) => (s/*ss:: UnionShape*/, defs/*ss:: Map<string, Shape> | null*/)/*ss:: Dispatch | null*/ => {
  const ms = s.ts.map(/*ss+*/closure(/*ss-*/(m) => resolveRef(m, defs)/*ss+*/, (ss_i) => ss_i < 0 ? 1 : defs)/*ss-*/);
  const first = ms[0];
  if (first === undefined || first.k !== "rec" || !ms.every((m) => m.k === "rec")) return null;
  for (const [key, ks, opt] of first.props) {
    if (opt || ks.k !== "lit") continue;
    const by = tagTable(ms, key);
    if (by !== null) return { key, by };
  }
  return null;
})(resolveRef, tagTable), "tagDispatch", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss283_0 = function _memberKinds(SsSet,out,closure) { const Set = SsSet; return out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// the kinds of value a shape could take, as bits: 1 a record, a Map or a Set, 2 an array, 4 a primitive. wide: a shape that throws\n// other than a mismatch (a function, a ref with no definition) counts as taking every kind\nconst memberKinds = ","t":";"}*/() => (s0/*ss:: Shape*/, defs/*ss:: Map<string, Shape> | null*/, wide/*ss:: boolean*/)/*ss:: number*/ => {/*ss+*/closure(go, (ss_i) => ss_i < 0 ? 4 : ss_i === 0 ? defs : ss_i === 1 ? go : ss_i === 2 ? met : wide);/*ss-*/
  const met/*ss:: Mut<Set<string>>*/ = new Set();
  function go(s/*ss:: Shape*/)/*ss:: number*/ {
    switch (s.k) {
      case "rec": case "map": case "set": return 1;
      case "arr": case "tup": return 2;
      case "unknown": return 7;
      case "union": { let a = 0; for (const m of s.ts) a = a | go(m); return a; }
      case "defs": return go(s.body);
      case "ref": { const d = defs === null ? undefined : defs.get(s.n); if (d === undefined) return wide ? 7 : 0; if (met.has(s.n)) return 0; met.add(s.n); return go(d); }
      case "fn": return wide ? 7 : 4;
      default: return 4;
    }
  }
  return go(s0);
})(), "memberKinds", 1, "@tomlarkworthy/soundscript-runtime"); };
const _ss284_0 = function _memberTakes(out,closure,memberKinds) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// per member, the kinds of value it could take. A member that cannot take a primitive fails on one with a mismatch at\n// the union's place, so it is not tried; an object or array is still tried, as the mismatch reads it and a getter\n// there may throw\nconst memberTakes = ","t":";"}*/(memberKinds) => (s/*ss:: UnionShape*/, defs/*ss:: Map<string, Shape> | null*/)/*ss:: readonly number[]*/ => s.ts.map(/*ss+*/closure(/*ss-*/(m) => memberKinds(m, defs, true)/*ss+*/, (ss_i) => ss_i < 0 ? 1 : defs)/*ss-*/))(memberKinds), "memberTakes", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss285_0 = function _soleMembers(out,closure,memberKinds) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// for a record, an array and a primitive, the index of the one member that could take a value of that kind, else -1\nconst soleMembers = ","t":";"}*/(memberKinds) => (s/*ss:: UnionShape*/, defs/*ss:: Map<string, Shape> | null*/)/*ss:: readonly number[]*/ => {
  const ks = s.ts.map(/*ss+*/closure(/*ss-*/(m) => memberKinds(m, defs, false)/*ss+*/, (ss_i) => ss_i < 0 ? 1 : defs)/*ss-*/);
  return [1, 2, 4].map(/*ss+*/closure(/*ss-*/(bit) => { const at = ks.flatMap(/*ss+*/closure(/*ss-*/(k, i) => ((k & bit) !== 0 ? [i] : [])/*ss+*/, (ss_i) => ss_i < 0 ? 1 : bit)/*ss-*/); return at.length === 1 ? at[0] ?? -1 : -1; }/*ss+*/, (ss_i) => ss_i < 0 ? 1 : ks)/*ss-*/);
})(memberKinds), "soleMembers", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss286_0 = function _isSoleMiss(out) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// member i failed with a mismatch at ePath: that mismatch is the union's when it is below the union's place and the\n// member was the only one that could take the value (the tag named it, or it alone takes the value's kind)\nconst isSoleMiss = ","t":";"}*/() => (ePath/*ss:: string*/, path/*ss:: string*/, tagged/*ss:: boolean*/, sole/*ss:: number*/, i/*ss:: number*/)/*ss:: boolean*/ => ePath !== path && (tagged || sole === i))(), "isSoleMiss", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss287_0 = function _fnPlan(out,closure) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// what a function wrapper checks on each call\nconst fnPlan = ","t":";"}*/() => (name/*ss:: string*/, s/*ss:: FnShape*/)/*ss:: FnPlan*/ => ({ args: s.ps.map(/*ss+*/closure(/*ss-*/(shape, i) => ({ shape, path: `${name} argument ${i + 1}` })/*ss+*/, (ss_i) => ss_i < 0 ? 1 : name)/*ss-*/), result: `${name}(...)` }))(), "fnPlan", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss288_0 = function _thrownText(out) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// a throw from the function, or while its result is read: what stands for it\nconst thrownText = ","t":";"}*/() => (name/*ss:: string*/, what/*ss:: string*/, m/*ss:: string*/)/*ss:: string*/ => `${name}(...)${what}: ${m}`)(), "thrownText", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss289_0 = function _primFits(out) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// a value fits a primitive's shape (num, str, bool, null, undef, lit); null for a shape that is not a primitive's\nconst primFits = ","t":";"}*/() => (s/*ss:: Shape*/, v/*ss:: unknown*/)/*ss:: boolean | null*/ => {
  switch (s.k) {
    case "num": return typeof v === "number";
    case "str": return typeof v === "string";
    case "bool": return typeof v === "boolean";
    case "null": return v === null;
    case "undef": return v === undefined;
    case "lit": return Object.is(v, s.v);
    default: return null;
  }
})(), "primFits", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss290_0 = function _propStep(out) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// a property the record shape declares: skipped when optional and absent or undefined, missing when required and absent,\n// else checked (a required property that holds undefined is checked as undefined)\nconst propStep = ","t":";"}*/() => (has/*ss:: boolean*/, undef/*ss:: boolean*/, opt/*ss:: boolean*/)/*ss:: "skip" | "missing" | "check"*/ => (has && !undef ? "check" : opt ? "skip" : has ? "check" : "missing"))(), "propStep", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss291_0 = function _elemShape(out) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// the shape element i of an array is checked against: an array's element shape, a tuple's i-th, data under unknown\nconst elemShape = ","t":";"}*/() => (s/*ss:: Shape*/, i/*ss:: number*/)/*ss:: Shape*/ => (s.k === "arr" ? s.el : s.k === "tup" ? s.els[i] ?? s : s))(), "elemShape", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss292_0 = function _triesMember(out) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// union member i is tried on a primitive only when it could take one (takes: memberTakes's bits, null for an object or\n// an array, on which every member is tried)\nconst triesMember = ","t":";"}*/() => (takes/*ss:: readonly number[] | null*/, i/*ss:: number*/)/*ss:: boolean*/ => takes === null || ((takes[i] ?? 0) & 4) !== 0)(), "triesMember", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss293_0 = function _unionMiss(out) {return (out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// a union no member took: the mismatch of the one member that could take the value, else under a recursive shape the\n// cycle a member met, else the union's own mismatch\nconst unionMiss = ","t":";"}*/() => (sole/*ss:: boolean*/, recursive/*ss:: boolean*/, cycle/*ss:: boolean*/)/*ss:: "sole" | "cycle" | "union"*/ => (sole ? "sole" : recursive && cycle ? "cycle" : "union"))(), "unionMiss", 1, "@tomlarkworthy/soundscript-runtime"));};
const _ss294_0 = function _anonymous(md) {return (md`## Values from other languages

\`cross\` and \`checkShape\` check a value from a cell in another language against a shape and return a deep-frozen copy; for a function, \`cross\` returns a function that checks and copies each call's result. They read the value, keep the walk's stack and the objects open and already copied, and freeze the copies; what they decide is in the section "What a crossing decides".`);};
const _ss295_0 = function _seen() {
  /** pure */
  // what describeSeen needs of v, read in the order and number of reads a getter or a proxy's trap may see
  const seen = (v) => {
    if (v === null) return { t: "null" };
    if (typeof v === "string") return { t: "string", s: v };
    if (Object.is(v, -0)) return { t: "-0" };
    if (typeof v === "number" || typeof v === "boolean" || typeof v === "bigint") return { t: typeof v, text: String(v) };
    if (typeof v === "function") return { t: "function" };
    if (Array.isArray(v)) return { t: "array", length: v.length };
    if (v && typeof (v ).then === "function") return { t: "promise" };
    if (typeof v !== "object") return { t: "other", type: typeof v };
    if (Object.getPrototypeOf(v) === Object.prototype || Object.getPrototypeOf(v) === null) return { t: "object", plain: true, ctor: null };
    const n = (v ).constructor?.name;
    return { t: "object", plain: false, ctor: n === undefined || n === null ? null : `${n}` };
  };
  return seen;
};
const _ss296_0 = function _describe(describeSeen,seen) {
  /** pure */
  const describe = (v) => describeSeen(seen(v));
  return describe;
};
const _ss297_0 = function _plain() {
  /** pure */
  const plain = (v) => { const p = Object.getPrototypeOf(v); return p === Object.prototype || p === null; };
  return plain;
};
const _ss298_0 = function _Mismatch(mismatchText) {return (class Mismatch {
  /** pure */
  // a value that does not fit a shape at path (a Cycle: a value met again inside itself); the message is made only for
  // the mismatch that is reported. Not an Error: a union catches one per member it rejects
  path; s; found;
  constructor(path, s, found) { this.path = path; this.s = s; this.found = found; }
  text() { return mismatchText(this.path, this.s, this.found); }
});};
const _ss299_0 = function _Cycle(Mismatch) {return (class Cycle extends Mismatch {
  /** pure */});};
const _ss300_0 = function _mismatch(Mismatch,describe) {
  /** pure */
  const mismatch = (v, s, path) => new Mismatch(path, s, describe(v));
  return mismatch;
};
const _ss301_0 = function _dispatches() {
  /** pure */
  // per union shape, tagDispatch's table (a union of tagged records), takes and soles as their cells give them
  const dispatches = new WeakMap();
  return dispatches;
};
const _ss302_0 = function _dispatchOf(dispatches,tagDispatch) {return (function dispatchOf(s, defs) {
  /** pure */
  let hit = dispatches.get(s);
  if (hit === undefined) dispatches.set(s, (hit = tagDispatch(s, defs)));
  return hit;
});};
const _ss303_0 = function _shapeKeys() {
  /** pure */
  const shapeKeys = new WeakMap();
  return shapeKeys;
};
const _ss304_0 = function _shapeKey(shapeKeys) {
  /** pure */
  const shapeKey = (s) => { let k = shapeKeys.get(s); if (k === undefined) shapeKeys.set(s, (k = JSON.stringify(s))); return k; };
  return shapeKey;
};
const _ss305_0 = function _WAIT() {
  /** pure */
  // what copyEnter and copyResume return when the copy is not made yet: a frame was pushed
  const WAIT = Symbol("wait");
  return WAIT;
};
const _ss306_0 = function _copyFrame() {
  /** pure */
  const copyFrame = (v, s, path, out, keys) => ({ v, s, path, i: 0, wait: false, out, keys, cycle: null, sole: null });
  return copyFrame;
};
const _ss307_0 = function _copy(copyEnter,copyResume,Mismatch,copyUnwind) {return (function copy(v, s, path, run) {
  /** pure */
  // value checked against shape, as a deep-frozen copy; throws Mismatch naming the path. The walk keeps its own stack, so
  // the depth of a value is not bounded by the call stack
  const stack = [];
  let r = copyEnter(v, s, path, run, stack);
  while (stack.length) {
    try { r = copyResume(stack[stack.length - 1], r, run, stack); } catch (e) {
      if (!(e instanceof Mismatch)) throw e;
      r = copyUnwind(e, run, stack);
    }
  }
  return r;
});};
const _sscopyjs_0 = function _copyJs(OPAQUE,deepFreeze) {return (function copyJs(v, out) {
  /** pure */
  // S11.18, a value at a Js shape. Coming in, an object or a function is held as it is, by identity, and marked so that
  // nothing freezes or enters it. Going out, a value SoundScript made is deep-frozen in place first, as an action's
  // arguments are, so the other language holds no value that SoundScript can still change
  if (v === null || (typeof v !== "object" && typeof v !== "function")) return v;
  if (OPAQUE.has(v)) return v;
  if (out) return deepFreeze(v);
  OPAQUE.add(v);
  return v;
});};
const _ss308_0 = function _copyEnter_cells(primFits,mismatch,copyJs,copyOpen,plain,entriesOf,WAIT,Cycle,dispatchOf,valueKind,takesOf,triesMember,copyFrame,Mismatch,soleMiss,unionMiss) {
  /** pure */
  // a primitive's copy, or a frame pushed for an object or an array (WAIT)
  function copyEnter(v, s, path, run, stack) {
    switch (s.k) {
      case "num": case "str": case "bool": case "null": case "undef": case "lit": if (primFits(s, v)) return v; throw mismatch(v, s, path);
      case "fn":
        // S11.5: only an inbound crossing (cross) gives run.fn; the function's holder (the top frame) is its this
        if (run.fn === null || run.out) throw new TypeError(`${path}: a function shape inside a value`);
        if (typeof v !== "function") throw mismatch(v, s, path);
        return run.fn(v, s, path, stack.at(-1)?.v);
      case "js": return copyJs(v, run.out);
      case "defs": run.defs = new Map(s.defs); run.done = new Map(); return copyEnter(v, s.body, path, run, stack);
      case "ref": {
        const d = run.defs?.get(s.n);
        if (!d) throw new TypeError(`${path}: the shape has no definition of ${s.n}`);
        return copyEnter(v, d, path, run, stack);
      }
      case "union": return copyUnion(v, s, path, run, stack, 0, null, null);
      case "arr": case "tup": {
        if (!Array.isArray(v)) throw mismatch(v, s, path);
        // open part 5 (BT): length is read once; the check and the copy use the same number
        const n = v.length;
        if (s.k === "tup" && n !== s.els.length) throw mismatch(v, s, path);
        return copyOpen(v, s, path, run, stack, null, n);
      }
      case "rec":
        if (!v || typeof v !== "object" || Array.isArray(v) || !plain(v)) throw mismatch(v, s, path);
        return copyOpen(v, s, path, run, stack, null);
      case "map": case "set": {
        const es = entriesOf(v, s.k);
        if (es === null) throw mismatch(v, s, path);
        // a key or an element is a primitive (S11.3), so it is its own copy and pushes no frame
        for (const [i, e] of es.entries()) {
          const at = s.k === "map" ? `[...${path}.keys()][${i}]` : `[...${path}][${i}]`;
          if (copyEnter(s.k === "map" ? e[0] : e, s.k === "map" ? s.key : s.el, at, run, stack) === WAIT) throw new TypeError(`${at}: a key shape that is not a primitive's`);
        }
        return copyOpen(v, s, path, run, stack, es);
      }
      case "unknown": {
        if (v === null || typeof v !== "object") {
          if (typeof v === "function") throw mismatch(v, s, path);
          return v;
        }
        if (typeof (v ).then === "function") throw mismatch(v, s, path);
        if (run.seen.has(v)) throw new Cycle(path, null, "a cycle");
        if (!Array.isArray(v) && !plain(v)) throw mismatch(v, s, path);
        return copyOpen(v, s, path, run, stack, Array.isArray(v) ? null : Object.keys(v));
      }
    }
  }
  /** pure */
  // union s from member i on: the copy under the first member that fits, or WAIT with the union's frame under the
  // member's. A union of tagged records tries only the member its tag names, and fails when that one does
  function copyUnion(v, s, path, run, stack, i, cycle, sole) {
    const d = dispatchOf(s, run.defs);
    const ts = d ? (i ? [] : !v || typeof v !== "object" || Array.isArray(v) || !plain(v) ? [] : [d.by.get((v )[d.key])]) : s.ts;
    const ks = d || valueKind(v) !== 2 ? null : takesOf(s, run.defs);
    for (; i < ts.length; i++) {
      const m = ts[i];
      if (!m) break;
      if (!triesMember(ks, i)) continue;
      const at = stack.length;
      try {
        const r = copyEnter(v, m, path, run, stack);
        if (r === WAIT) { const f = copyFrame(v, s, path, null, null); f.i = d ? 1 : i + 1; f.cycle = cycle; f.sole = sole; stack.splice(at, 0, f); }
        return r;
      } catch (e) { if (!(e instanceof Mismatch)) throw e; if (!cycle && e instanceof Cycle) cycle = e; sole ??= soleMiss(v, s, path, run, i, e); }
    }
    const miss = unionMiss(sole !== null, run.defs !== null, cycle !== null);
    throw miss === "sole" ? sole : miss === "cycle" ? cycle : mismatch(v, s, path);
  }
  return { copyEnter, copyUnion };
};
const _ss309_0 = function _copyEnter(copyEnter_cells) {
  /** pure */
  return copyEnter_cells.copyEnter;
};
const _ss310_0 = function _copyUnion(copyEnter_cells) {
  /** pure */
  return copyEnter_cells.copyUnion;
};
const _ss311_0 = function _copyOpen(Cycle,shapeKey,SsMap,SsSet,copyFrame,WAIT) {return (function copyOpen(v, s, path, run, stack, keys, n) {
  /** pure */
  if (run.seen.has(v)) throw new Cycle(path, null, "a cycle");
  const hit = run.done?.get(v)?.get(shapeKey(s));
  if (hit !== undefined) return hit;
  run.seen.add(v);
  const out = s.k === "map" ? new SsMap() : s.k === "set" ? new SsSet() : Array.isArray(v) ? new Array(n ?? (v ).length) : {};
  stack.push(copyFrame(v, s, path, out, keys));
  return WAIT;
});};
const _ss312_0 = function _valueKind() {
  /** pure */
  const valueKind = (v) => (v === null || (typeof v !== "object" && typeof v !== "function") ? 2 : Array.isArray(v) ? 1 : 0);
  return valueKind;
};
const _ss425_0 = function _entriesOf(NMap,SsMap,NSet,SsSet) {
  /** pure */
  // the entries of a Map or the elements of a Set, read once with the native methods; null for any other value (a subclass
  // is another class, as for a record)
  const entriesOf = (v, k) => {
    if (v === null || typeof v !== "object") return null;
    const p = Object.getPrototypeOf(v);
    if (k === "map") return p === NMap.prototype || p === SsMap.prototype ? [...NMap.prototype.entries.call(v)] : null;
    return p === NSet.prototype || p === SsSet.prototype ? [...NSet.prototype.values.call(v)] : null;
  };
  return entriesOf;
};
const _ss313_0 = function _takes() {
  /** pure */
  const takes = new WeakMap();
  return takes;
};
const _ss314_0 = function _takesOf(takes,memberTakes) {return (function takesOf(s, defs) {
  /** pure */
  let hit = takes.get(s);
  if (!hit) takes.set(s, (hit = memberTakes(s, defs)));
  return hit;
});};
const _ss315_0 = function _soles() {
  /** pure */
  const soles = new WeakMap();
  return soles;
};
const _ss316_0 = function _soleOf(soles,soleMembers) {return (function soleOf(s, defs) {
  /** pure */
  let hit = soles.get(s);
  if (!hit) soles.set(s, (hit = soleMembers(s, defs)));
  return hit;
});};
const _ss317_0 = function _soleMiss(isSoleMiss,dispatchOf,soleOf,valueKind) {
  /** pure */
  // member i (of those tried) failed with e: e itself when isSoleMiss says it is the union's
  const soleMiss = (v, s, path, run, i, e) =>
    isSoleMiss(e.path, path, dispatchOf(s, run.defs) !== null, soleOf(s, run.defs)[valueKind(v)], i) ? e : null;
  return soleMiss;
};
const _ss318_0 = function _put() {
  /** pure */
  // e1 (2026-11-23): a key "__proto__" (JSON.parse makes one) is written as an own property; out[k] = c would set the prototype
  const put = (out, k, c) => {
    if (k === "__proto__") Object.defineProperty(out, k, { value: c, enumerable: true, writable: true, configurable: true });
    else out[k] = c;
  };
  return put;
};
const _ss426_0 = function _keyText() {
  /** pure */
  // a Map key in a path, as JavaScript writes it
  const keyText = (k) => (typeof k === "string" ? JSON.stringify(k) : String(k));
  return keyText;
};
const _ss319_0 = function _copyResume(put,propStep,Mismatch,copyEnter,WAIT,nadd,nset,keyText,elemShape,FROZEN,shapeKey) {return (function copyResume(f, r, run, stack) {
  /** pure */
  // the top frame, given the copy of its pending child: its own copy (the frame popped), or WAIT
  const s = f.s, v = f.v;
  if (s.k === "union") { stack.pop(); return r; }
  let i = f.i;
  if (s.k === "rec") {
    if (f.wait) { put(f.out, s.props[i][0], r); i++; }
    // only the properties the type declares are kept
    for (; i < s.props.length; i++) {
      const [n, t, opt] = s.props[i];
      const has = Object.hasOwn(v, n);
      const x = v[n];
      const step = propStep(has, x === undefined, opt);
      if (step === "skip") continue;
      if (step === "missing") throw new Mismatch(`${f.path}.${n}`, t, "nothing");
      const c = copyEnter(x, t, `${f.path}.${n}`, run, stack);
      if (c === WAIT) { f.i = i; f.wait = true; return WAIT; }
      put(f.out, n, c);
    }
  } else if (s.k === "set") {
    for (const x of f.keys) nadd.call(f.out, x);
  } else if (s.k === "map") {
    // filled with the native set, as deepFreeze and the SsMap constructor fill a new map
    if (f.wait) { nset.call(f.out, f.keys[i][0], r); i++; }
    for (; i < f.keys.length; i++) {
      const [k, x] = f.keys[i];
      const c = copyEnter(x, s.val, `${f.path}.get(${keyText(k)})`, run, stack);
      if (c === WAIT) { f.i = i; f.wait = true; return WAIT; }
      nset.call(f.out, k, c);
    }
  } else if (f.keys) {
    if (f.wait) { put(f.out, f.keys[i], r); i++; }
    for (; i < f.keys.length; i++) {
      const k = f.keys[i], x = v[k];
      // a primitive under unknown is its own copy
      const c = x === null || (typeof x !== "object" && typeof x !== "function") ? x : copyEnter(x, s, `${f.path}.${k}`, run, stack);
      if (c === WAIT) { f.i = i; f.wait = true; return WAIT; }
      put(f.out, k, c);
    }
  } else {
    if (f.wait) { f.out[i] = r; i++; }
    // a hole is read as undefined, and checked and copied as an undefined there would be
    for (; i < f.out.length; i++) {
      const x = v[i];
      const c = s.k === "unknown" && (x === null || (typeof x !== "object" && typeof x !== "function")) ? x : copyEnter(x, elemShape(s, i), `${f.path}[${i}]`, run, stack);
      if (c === WAIT) { f.i = i; f.wait = true; return WAIT; }
      f.out[i] = c;
    }
  }
  stack.pop();
  run.seen.delete(v);
  // FROZEN makes set, add, delete and clear on a copied Map or Set throw, as on one deepFreeze made
  if (s.k === "map" || s.k === "set") FROZEN.add(f.out);
  const out = Object.freeze(f.out);
  if (run.done) { let m = run.done.get(v); if (!m) run.done.set(v, (m = new Map())); m.set(shapeKey(s), out); }
  return out;
});};
const _ss320_0 = function _copyUnwind(copyUnion,Cycle,soleMiss,Mismatch) {return (function copyUnwind(e, run, stack) {
  /** pure */
  // pops the frames a mismatch fails, up to a union with a member left to try; what that union gives, or the mismatch
  for (;;) {
    const f = stack.pop();
    if (!f) throw e;
    if (f.s.k !== "union") { run.seen.delete(f.v); continue; }
    try { return copyUnion(f.v, f.s, f.path, run, stack, f.i, f.cycle ?? (e instanceof Cycle ? e : null), f.sole ?? soleMiss(f.v, f.s, f.path, run, f.i - 1, e)); } catch (x) {
      if (!(x instanceof Mismatch)) throw x;
      e = x;
    }
  }
});};
const _ss321_0 = function _refusal(mismatchText,trimPath) {
  /** pure */
  // the TypeError for a mismatch, its path cut as trimPath says
  const refusal = (e, run) => new TypeError(mismatchText(trimPath(e.path, run.defs !== null), e.s, e.found));
  return refusal;
};
const _ss322_0 = function _newRun() {
  /** pure */
  // out: the value leaves SoundScript (a function of another language's argument), so a Js part of it is frozen (S11.18);
  // fn(f, s, path, holder): the wrapper for a function inside the value, given only when the value comes in (cross)
  const newRun = (out = false, fn = null) => ({ defs: null, seen: new Set(), done: null, out, fn });
  return newRun;
};
const _ss323_0 = function _sameCopy(OPAQUE,SsMap,SsSet) {return (function sameCopy(a, b) {
  /** pure */
  // two copies are equal: the same own keys and equal values under each, and a copied Map or Set only to one with the
  // same entries in the same order; without recursion, each pair of objects compared once (copies may share objects)
  const todo = [[a, b]];
  const met = new Map();
  while (todo.length) {
    const [x, y] = todo.pop();
    if (Object.is(x, y)) continue;
    if (OPAQUE.has(x) || OPAQUE.has(y)) return false; // S11.18: a Js value is equal only to itself; nothing reads it
    if (x === null || y === null || typeof x !== "object" || typeof y !== "object") return false;
    let m = met.get(x);
    if (m?.has(y)) continue;
    if (!m) met.set(x, (m = new Set()));
    m.add(y);
    // a copied Map or Set: the same entries in the same order, as a reader sees them in that order
    const px = Object.getPrototypeOf(x);
    if (px === SsMap.prototype || px === SsSet.prototype) {
      if (Object.getPrototypeOf(y) !== px) return false;
      const ex = [...x.entries()], ey = [...y.entries()];
      if (ex.length !== ey.length || ex.some((e, i) => !Object.is(e[0], ey[i][0]))) return false;
      for (const [i, e] of ex.entries()) todo.push([e[1], ey[i][1]]);
      continue;
    }
    if (Object.getPrototypeOf(y) === SsMap.prototype || Object.getPrototypeOf(y) === SsSet.prototype) return false;
    const kx = Object.keys(x), ky = new Set(Object.keys(y));
    if (kx.length !== ky.size || !kx.every((k) => ky.has(k)) || Array.isArray(x) !== Array.isArray(y)) return false;
    for (const k of kx) todo.push([(x )[k], (y )[k]]);
  }
  return true;
});};
const _ss324_0 = function _last() {
  /** pure */
  // per module, reading cell and parameter, the last copy handed out: an equal copy is that one, so the reader's
  // memo (Object.is on inputs) still applies when the other language delivers equal data again
  const last = new Map();
  return last;
};
const _ss325_0 = function _crossings() {
  /** pure */
  const crossings = { copies: 0, reused: 0 };
  return crossings;
};
const _ss326_0 = function _cross(crossFn,newRun,copy,Mismatch,refusal,crossings,last,sameCopy) {return (function cross(value, shape, path, module = null) {
  /** pure */
  // The value of a cell in another language as the SoundScript parameter `path` (a cell and parameter
  // name, "reader.param") of module receives it: checked against shape, deep-frozen, copied once per delivery.
  const at = path.slice(path.indexOf(".") + 1);
  const key = `${path} in ${module}`;
  if (shape.k === "fn") return crossFn(value, shape, at, key);
  const run = newRun(false, (f, s, p, holder) => crossFn(f, s, p, `${key} ${p}`, holder));
  let out;
  try { out = copy(value, shape, at, run); } catch (e) {
    if (e instanceof Mismatch) throw refusal(e, run);
    throw e;
  }
  crossings.copies++;
  if (last.has(key) && sameCopy(last.get(key), out)) { crossings.reused++; return last.get(key); }
  last.set(key, out);
  return out;
});};
const _ss327_0 = function _checkShape(newRun,copy,Mismatch,refusal) {return (function checkShape(value, shape, path, out = false) {
  /** pure */
  // checked and copied as cross() does, without its per-parameter reuse, for a write through a view's Ref; out: the
  // value leaves SoundScript (newRun)
  const run = newRun(out);
  try { return copy(value, shape, path, run); } catch (e) {
    if (e instanceof Mismatch) throw refusal(e, run);
    throw e;
  }
});};
const _ss328_0 = function _cast(newRun,copy,Mismatch,trimPath,refusal,errorText) {return (function cast(value, shape) {
  /** pure */
  // e1 (2026-11-23), S9.8: cast<T>(v), with T's shape added by the compiler: { ok: true, value } with value a deep-frozen
  // copy of v that is a T, or { ok: false, path, error } naming the first part of v that is not. A throw while v is read
  // (a getter, a proxy's trap) is a failure too, and nothing of v is handed out but the copy. With no shape (a cell compiled
  // without its check) every value fails
  if (shape === undefined || shape === null || typeof shape !== "object") return Object.freeze({ ok: false, path: "value", error: "cast was compiled without the shape of its type" });
  // v is SoundScript's: a Js part of it is frozen, not marked as another language's (S11.18)
  const run = newRun(true);
  try { return Object.freeze({ ok: true, value: copy(value, shape, "value", run) }); } catch (e) {
    let ours = false;
    try { ours = e instanceof Mismatch; } catch { /* a proxy's */ }
    if (ours) { const m = e ; return Object.freeze({ ok: false, path: trimPath(m.path, run.defs !== null), error: refusal(m, run).message }); }
    let msg;
    msg = errorText(e) ?? "a value that is not an Error, or whose message cannot be read";
    return Object.freeze({ ok: false, path: "value", error: `reading the value threw: ${msg}` });
  }
});};
const _ss329_0 = function _fnWrappers() {
  /** pure */
  // A function from another language as the checked cell receives it: a frozen function of the boundary's own. Each call
  // hands the function deep-frozen copies of the arguments, calls it with no this (a function in a record or an array: with
  // that record or array of the other language as this), and checks and copies the result with
  // no reuse between calls. A throw, a mismatch or a throw while the result is read is a fresh TypeError naming the
  // function, so nothing the other language made reaches the cell. Per module, reading cell and parameter, the same
  // function under the same shape gives the same wrapper. A function read from a record or an array has its wrapper in
  // heldWrappers instead.
  const fnWrappers = new Map();
  return fnWrappers;
};
const _ssheldwrappers_0 = function _heldWrappers() {
  /** pure */
  // per holder (the record or array of the other language a function was read from), per place and shape, its wrapper:
  // an entry lives as long as its holder, and each member of a union has its own (S11.6)
  const heldWrappers = new WeakMap();
  return heldWrappers;
};
const _ss330_0 = function _fnThrown(errorText,describe,thrownText) {return (function fnThrown(name, what, e) {
  /** pure */
  let m = errorText(e);
  if (m === null) {
    try { m = describe(e); } catch { m = "a value that could not be read"; }
  }
  return new TypeError(thrownText(name, what, m));
});};
const _ss331_0 = function _fnResult(newRun,copy,Mismatch,refusal,fnThrown) {return (function fnResult(v, s, name, path) {
  /** pure */
  const run = newRun();
  let bad;
  try { return copy(v, s, path, run); } catch (e) {
    // instanceof on a proxy runs its getPrototypeOf trap
    let ours = false;
    try { ours = e instanceof Mismatch; } catch { /* the other language's */ }
    bad = ours ? refusal(e , run) : fnThrown(name, ": reading the result threw", e);
  }
  throw bad;
});};
const _ss332_0 = function _crossFn(mismatchText,describe,fnWrappers,heldWrappers,fnPlan,checkShape,fnThrown,fnResult) {return (function crossFn(f, s, name, key, holder = undefined) {
  /** pure */
  if (typeof f !== "function") throw new TypeError(mismatchText(name, s, describe(f)));
  const shapeJson = JSON.stringify(s);
  let slots = fnWrappers, at = key;
  if (holder !== undefined) {
    slots = heldWrappers.get(holder);
    if (!slots) heldWrappers.set(holder, (slots = new Map()));
    at = `${key} ${shapeJson}`;
  }
  const hit = slots.get(at);
  if (hit && hit.raw === f && hit.key === shapeJson) return hit.w;
  const plan = fnPlan(name, s);
  const w = Object.freeze((...args) => {
    const xs = plan.args.map((a, i) => checkShape(args[i], a.shape, a.path, true));
    let r;
    try { r = Reflect.apply(f, holder, xs); } catch (e) { throw fnThrown(name, " threw", e); }
    if (!s.async) return fnResult(r, s.ret, name, plan.result);
    // Promise.resolve reads a promise's constructor, and then may be an own property: either can throw
    return new Promise((res, rej) => {
      try { Promise.resolve(r).then((v) => { try { res(fnResult(v, s.ret, name, plan.result)); } catch (e) { rej(e); } }, (e) => rej(fnThrown(name, " threw", e))); } catch (e) { rej(fnThrown(name, " threw", e)); }
    });
  });
  slots.set(at, { raw: f, key: shapeJson, w });
  return w;
});};
const _ssexit_0 = function _exit(fnPlan,checkShape,PUBLISHED,GUARDS) {
  /** pure */
  // S11.4 for a call from another language: a function-valued SoundScript cell as a reader in another language sees it.
  // The compiler gives s, the shape of each parameter, when each parameter has one. Each call checks and copies each
  // argument as cross() checks a result, then calls the function with no this. The result is not checked: the checker
  // typed it. A SoundScript reader gets the function back through out.raw, so a call between cells is not checked. One
  // guard per function, cell and shape. An action's value type is not a function type, so no action gets a guard
  const made = new WeakMap();
  return function exit(v, s, name) {
    if (typeof v !== "function") return v;
    const key = `${name} ${JSON.stringify(s)}`, hit = made.get(v);
    if (hit !== undefined && hit.key === key) return hit.g;
    const plan = fnPlan(name, s);
    const g = (...args) => Reflect.apply(v, undefined, plan.args.map((a, i) => checkShape(args[i], a.shape, a.path)));
    // the guard keeps the name and the parameter count of the function it guards
    for (const k of ["name", "length"]) Object.defineProperty(g, k, { value: v[k], configurable: true });
    Object.freeze(g);
    PUBLISHED.add(g);
    GUARDS.set(g, v);
    made.set(v, { key, g });
    return g;
  };
};
const _ss333_0 = function _anonymous(md) {return (md`## Elements

\`h\` makes the element values that compiled JSX evaluates to.`);};
const _ss334_0 = function _elementsMade() {
  // the elements h made: the renderer draws only these, so a record shaped like one is drawn as text
  const elementsMade = new WeakSet();
  return elementsMade;
};
const _ss335_0 = function _isElement(elementsMade) {return ((x) => typeof x === "object" && x !== null && elementsMade.has(x));};
const _ss336_0 = function _madeByH(elementsMade) {return ((e) => { elementsMade.add(e); return e; });};
const _ss337_0 = function _h(madeByH,flat) {return (function h(tag, props, ...children) {
  if (tag === null) return madeByH(Object.freeze({ tag: "", props: Object.freeze({}), children: Object.freeze(flat(children)) })); // a fragment
  // a9 (2026-11-23), B-1: key is the renderer's, as in React; a component is not given it (the checker rejects props that declare key)
  if (typeof tag === "function") { const { key: _key, ...given } = props ?? {}; return tag(children.length ? { ...given, children } : given); }
  return madeByH(Object.freeze({ tag, props: Object.freeze({ ...props }), children: Object.freeze(flat(children)) }));
});};
const _ss338_0 = function _anonymous(md) {return (md`## Rendering

\`create\` and \`patch\` turn element values into DOM nodes, and patch a node in place when its tag is unchanged. They describe the new element and the DOM children as data, and apply the operations that \`propOps\` and \`childOps\` return.`);};
const _ss339_0 = function _asText() {
  // a value that is not an element, as text; an object's own toString, valueOf or Symbol.toPrimitive is not called
  const asText = (x) =>
    typeof x === "function" ? "[object Function]" : typeof x === "object" && x !== null ? (Array.isArray(x) ? "[object Array]" : "[object Object]") : String(x);
  return asText;
};
const _ss340_0 = function _keyOf(asText) {
  // a key the checker did not type (an unchecked cell's, a symbol) is taken as its text
  const keyOf = (k) => (k === undefined || typeof k === "string" || typeof k === "number" ? k : asText(k));
  return keyOf;
};
const _ss341_0 = function _kidOf(isElement,keyOf,asText) {return ((c) => (isElement(c) ? { k: "elem", tag: c.tag, key: keyOf(c.props.key) } : { k: "text", text: asText(c) }));};
const _ss342_0 = function _drawnOf(keyOf) {
  // an element node by the tag it was created for, which a patch with another tag does not change
  const drawnOf = (n) =>
    n.__elem ? { k: "elem", tag: n.__tag, key: keyOf(n.__elem.props.key) } : n.nodeType === 3 ? { k: "text", text: n.data } : { k: "other" };
  return drawnOf;
};
const _ss343_0 = function _create_cells(isElement,asText,drawnTag,childOps,drawnOf,kidOf,propOps,applyProp) {
  // parent: the node the new one goes into; svg and its children are SVG elements, the children of foreignObject HTML
  function create(doc, x, parent) {
    if (!isElement(x)) return doc.createTextNode(asText(x));
    const d = drawnTag(x.tag);
    const svg = !d.banned && (x.tag === "svg" || (parent?.namespaceURI === SVG_NS && parent.localName !== "foreignObject"));
    const node = svg ? doc.createElementNS(SVG_NS, d.tag) : doc.createElement(d.tag);
    if (d.fragment) node.setAttribute("style", "display: contents");
    node.__handlers = {};
    node.__listening = new Set();
    node.__tag = x.tag;
    node.__elem = { tag: x.tag, props: {}, children: [] };
    node.__banned = d.banned;
    patch(node, x);
    return node;
  }
  function applyChildren(node, kids) {
    const before = [...node.childNodes] ;
    const ops = childOps(before.map(drawnOf), kids.map(kidOf));
    const made = [];
    for (const o of ops) {
      switch (o.op) {
        case "remove": node.removeChild(before[o.old]); break;
        case "reuse": made[o.kid] = before[o.old]; patch(before[o.old], kids[o.kid] ); break;
        case "create": made[o.kid] = create(node.ownerDocument, kids[o.kid], node); break;
        case "replace": node.replaceChild((made[o.kid] = create(node.ownerDocument, kids[o.kid], node)), before[o.old]); break;
        case "text": before[o.old].data = o.text; break;
        case "place": node.insertBefore(made[o.kid], node.childNodes[o.kid] ?? null); break;
      }
    }
  }
  function patch(node, x) {
    if (!isElement(x)) throw new TypeError("patch: the value is not an element made by JSX");
    const old = node.__elem;
    if (old === x) return; // the same value as last time: nothing below it changed
    if (node.__banned) { node.__elem = x; return; } // a denied tag: an empty span, no props, no children
    for (const o of propOps(old.props , x.props , node.__listening)) applyProp(node, o);
    applyChildren(node, x.children);
    // a select's value names one of its options, so it is set again once the options are there
    if ("value" in x.props && node.localName === "select" && x.props.value !== undefined) node.value = x.props.value;
    node.__elem = x;
  }
  const SVG_NS = "http://www.w3.org/2000/svg";
  return { create, patch };
};
const _ss344_0 = function _create(create_cells) {return (create_cells.create);};
const _ss345_0 = function _patch(create_cells) {return (create_cells.patch);};
const _ss346_0 = function _applyProp(DOM_EVENTS,commitNow) {return (function applyProp(node, o) {
  switch (o.op) {
    case "listen": {
      // own keys only; an event that DOM_EVENTS does not list gives its action no arguments
      const decode = Object.hasOwn(DOM_EVENTS, o.name) ? DOM_EVENTS[o.name][1] : () => [];
      node.__listening.add(o.name);
      // an event handler: each action it calls is a top-level call; when it returns, they commit together now and the
      // page computes before the event's task ends. A handler that throws leaves its finished calls to the task's commit
      node.addEventListener(o.event, (e) => { const f = node.__handlers[o.name]; if (typeof f === "function") { f(...decode(e, node)); commitNow(); } });
      return;
    }
    case "handler": node.__handlers[o.name] = o.value; return;
    case "unhandle": node.__handlers[o.name] = undefined; return;
    // the live property may hold the value already: the user typed it
    case "prop": if (node[o.name] !== o.value) node[o.name] = o.value; return;
    case "reset": node[o.name] = o.value; return;
    case "attr": if (!o.name.toLowerCase().startsWith("on")) node.setAttribute(o.name, o.text); return;
    case "unattr": node.removeAttribute(o.name); return;
  }
});};
const _ss347_0 = function _anonymous(md) {return (md`## Events and listeners

Events cells' handles and generators and the listeners \`on\` makes. It runs the generators and the actions, and does what the cells of the section "Delivering events" decide; \`sweep\` stops what no variable holds.`);};
const _ss348_0 = function _guard(rt) {return (function guard(g) {
  const wrap = (m) => (...a) => {
    rt.evalDepth++;
    try {
      return (g[m] )(...a);
    } finally { rt.evalDepth--; }
  };
  return { next: wrap("next"), return: wrap("return"), throw: wrap("throw"), [Symbol.iterator]() { return this; } };
});};
const _ss349_0 = function _EVENTS() {return (Symbol("events"));};
const _ss350_0 = function _LISTENER() {return (Symbol("listener"));};
const _ss351_0 = function _feed_cells(emptyDelivery,feedSeen,step,scheduler,generators,yielded,guard,listenerObjects,nameOf,orderKeyed,handleObjects,idleOf,runningCount,handleIds,liveEventsCount,pullingCount,handleAtKey,EVENTS,idFor,madeHandles,cellRuns,sweepCandidates,owners,madeIn) {
  let delivery = emptyDelivery;
  // the generator function and inputs of the events() call being fed, for its make effect
  let making = null;
  // events and effects on one stack, so an effect's follow-up runs before the effects after it, as a nested call would
  let feeding = 0;
  function feed(first) {
    const work = [first];
    feeding++;
    try {
      while (work.length) {
        const x = work.pop();
        if ("fx" in x) { const next = perform(x); if (next) work.push(next); continue; }
        if (x.t === "listen" || x.t === "releaseListener" || x.t === "releaseAction" || x.t === "sweep") feedSeen.push(x);
        const r = step(delivery, x);
        delivery = r.state;
        for (let i = r.effects.length - 1; i >= 0; i--) work.push(r.effects[i]);
      }
    } finally { feeding--; }
    if (feeding === 0 && feedSeen.length) memberIdle(feedSeen.splice(0));
  }
  function perform(e) {
    switch (e.fx) {
      case "frame": { const { hid, epoch } = e; return scheduler.frame(() => feed({ t: "pull", hid, epoch })); }
      case "next": {
        const { hid, epoch } = e;
        let r;
        try { r = generators.get(hid).next(); } catch (error) { return { t: "threw", hid, epoch, error }; }
        if (r && typeof r.then === "function") {
          r.then((x) => feed({ t: "resolved", hid, epoch, done: !!x.done, value: yielded(x.value) }), (error) => feed({ t: "rejected", hid, epoch, error }));
          return { t: "awaiting", hid };
        }
        // each value an events cell yields is deep-frozen before a listener gets it
        return { t: "got", hid, epoch, done: !!r.done, value: yielded(r.value) };
      }
      case "return": { const g = generators.get(e.hid); generators.delete(e.hid); if (g) try { g.return(); } catch {} return; }
      case "make": { const { make, args } = making; generators.set(e.hid, guard(make(...args) )); return { t: "made", hid: e.hid, args, make: String(make) }; }
      case "call": {
        const l = listenerObjects.get(e.lid);
        try { l.action(e.value); } catch (err) { console.error(`listener ${e.cell}: action ${nameOf(l.action)} threw on a value of events ${e.events}:`, err); }
        return;
      }
      case "place":
        try {
          const keys = [delivery.handles.get(e.hid)?.key ?? null, ...e.lids.map((l) => delivery.listeners.get(l)?.key ?? null)];
          const { out, complete } = orderKeyed(e.lids, placeOf([handleObjects.get(e.hid), ...e.lids.map((l) => listenerObjects.get(l))], keys));
          return { t: "placed", hid: e.hid, order: out, complete };
        } catch (err) { feed({ t: "placeFailed", hid: e.hid }); throw err; }
      case "fail": return void console.error(`events ${e.name} threw; it yields nothing more until it runs again:`, e.error);
      case "then": return e.ev;
      case "forgetListener": return void listenerObjects.delete(e.lid);
      // a member's idle record holds its instance's closures: it goes with the handle
      case "forgetHandle": handleObjects.delete(e.hid); return void idleOf.delete(e.hid);
    }
  }
  // of: count only listeners on these handles
  const running = (of) => runningCount(delivery, of ? handleIds(of) : null);
  const liveEvents = () => liveEventsCount(delivery);
  // events cells whose generator is being pulled: live, not finished, with a listener attached
  // of: count only these handles (other modules on the page, such as tests, pull generators of their own)
  const pulling = (of) => pullingCount(delivery, of ? handleIds(of) : null);
  // An events cell's value is a handle: <name> = ss_events(module, name, [inputs], fn, invalidation). One handle per
  // module and cell name, kept across errors and redefinitions: a run with other inputs, or a fn of other text (an
  // edit), replaces the generator inside it, so a listener holding the handle does not run again. The generator is
  // pulled only while a listener is attached: a sync one once per animation frame, an async one as soon as each
  // next() resolves. Each value goes to every attached listener once, in order. The generator lasts until a run
  // replaces it, it ends, or the handle is released (the variable deleted, or its cell rejected) or swept;
  // invalidation does not stop it. Each next() and return() of the generator runs as a cell evaluation (guard).
  function events(module, name, args, make, invalidation) {
    const key = `${name} in ${module}`;
    const hid = handleAtKey(delivery, key) ?? openHandle(key, name), h = handleObjects.get(hid);
    making = { make, args };
    feed({ t: "run", hid, args, make: String(make) });
    invalidation?.then(() => feed({ t: "eventsInvalidated", hid }));
    return h;
  }
  function openHandle(key, name) {
    const h = Object.freeze({ [EVENTS]: true, name }) ;
    const hid = idFor(h);
    madeHandles.add(h);
    handleObjects.set(hid, h);
    feed({ t: "open", hid, key, name });
    return hid;
  }
  // The order the listeners of one events cell run in, for each value: those of the events cell's own
  // module by their cells' place in its source, then those of other modules by module name and place.
  // The host says where a value's cell is (setListenerOrder): for each of a list of values (the handle,
  // then the listeners) and their keys ("<cell> in <module>" of the run that made each) a [module name, place]
  // or null. The key places a listener whose cell has not stored it yet (it attaches during its cell's run).
  // One it cannot place runs after the placed ones, in attach order, and the order is worked out again for
  // the next value. Without a host the order is attach order.
  let placeOf = null;
  const setListenerOrder = (f) => { placeOf = f; listenerOrderChanged(); };
  // cells were added, moved or deleted: the order is worked out again before the next value
  const listenerOrderChanged = () => feed({ t: "orderChanged", placer: placeOf !== null });
  // Detaches listeners and stops generators that nothing holds. One not held is spared at its first sweep and released at
  // the next; a parked one not held is released at once. liveKeys: "<cell> in <module>" of every variable that exists.
  // A listener is held while it is a value, or while it is not parked and its cell's variable exists (listen ends the
  // one its last run attached). An events handle is held while it is a value or its key's variable exists and is an events
  // cell (eventKeys): a run of that cell keeps it; redefined as another kind of cell, it no longer holds it. A member handle (engines) is held while its instance is a value or was
  // made by its cell's newest run of a live key (cellRuns); an instance made outside a keyed run (a JavaScript caller,
  // a cell compiled with no module) is held until release() ends its members.
  function sweep(values, liveKeys, eventKeys) {
    if (!(liveKeys instanceof Set) || !(eventKeys instanceof Set)) throw new Error("sweep(values, liveKeys, eventKeys): the keys of the live variables and of the events cells are required");
    for (const k of [...cellRuns.runs.keys()]) if (!liveKeys.has(k)) cellRuns.runs.delete(k);
    const c = sweepCandidates(delivery);
    const ran = (at) => at === null || (at !== undefined && cellRuns.runs.get(at.key) === at);
    const held = (h, key) => !!h && (values.has(h) || eventKeys.has(key) || (owners.has(h) && (values.has(owners.get(h)) || ran(madeIn.get(owners.get(h))))));
    const heldListener = (i) => { const l = delivery.listeners.get(i); return values.has(listenerObjects.get(i)) || (l?.parked !== true && liveKeys.has(l?.key)); };
    feed({ t: "sweep", heldListeners: c.lids.filter(heldListener), heldHandles: c.hids.filter((i) => held(handleObjects.get(i), delivery.handles.get(i)?.key)) });
  }
  function memberIdle(evs) {
    if (idleOf.size === 0) return;
    for (const ev of evs) {
      if (ev.t !== "listen") continue;
      const x = idleOf.get(ev.hid);
      if (x) { x.armed = true; if (!generators.has(ev.hid)) x.run(); if (x.idle) { x.idle = false; x.back(); } }
    }
    for (const [hid, x] of idleOf) if (x.armed && !x.idle && runningCount(delivery, [hid]) === 0) { x.idle = true; x.armed = false; x.f(); }
  }
  return { feed, running, liveEvents, pulling, events, setListenerOrder, listenerOrderChanged, sweep };
};
const _ss352_0 = function _feed(feed_cells) {return (feed_cells.feed);};
const _ss353_0 = function _running(feed_cells) {return (feed_cells.running);};
const _ss354_0 = function _liveEvents(feed_cells) {return (feed_cells.liveEvents);};
const _ss355_0 = function _pulling(feed_cells) {return (feed_cells.pulling);};
const _ss356_0 = function _events(feed_cells) {return (feed_cells.events);};
const _ss357_0 = function _setListenerOrder(feed_cells) {return (feed_cells.setListenerOrder);};
const _ss358_0 = function _listenerOrderChanged(feed_cells) {return (feed_cells.listenerOrderChanged);};
const _ss359_0 = function _sweep(feed_cells) {return (feed_cells.sweep);};
const _ss360_0 = function _idFor_cells(idOf) {
  let lastId = 0;
  const idFor = (o) => { let i = idOf.get(o); if (i === undefined) idOf.set(o, (i = ++lastId)); return i; };
  return { idFor };
};
const _ss361_0 = function _idFor(idFor_cells) {return (idFor_cells.idFor);};
const _ss362_0 = function _idOf() {return (new WeakMap());};
const _ss363_0 = function _handleObjects() {return (new Map());};
const _ss364_0 = function _listenerObjects() {return (new Map());};
const _ss365_0 = function _generators() {return (new Map());};
const _ss366_0 = function _madeHandles() {return (new WeakSet());};
const _ss367_0 = function _scheduler() {
  // what pulls a sync generator's next value; tests replace it
  const scheduler = { frame: (f) => void requestAnimationFrame(f) };
  return scheduler;
};
const _ss368_0 = function _feedSeen() {
  // the events of the outermost feed, nested ones included, that may start or end a member's observation
  const feedSeen = [];
  return feedSeen;
};
const _ss369_0 = function _handleIds(madeHandles,idFor) {return ((of) => [...of].filter((h) => madeHandles.has(h)).map(idFor));};
const _ss370_0 = function _isEvents(madeHandles) {return ((v) => !!v && typeof v === "object" && madeHandles.has(v));};
const _ss371_0 = function _isListener(LISTENER) {return ((v) => !!v && typeof v === "object" && Object.hasOwn(v, LISTENER));};
const _ss372_0 = function _on(LISTENER) {return ((events, act) => Object.freeze({ [LISTENER]: true, events, action: act }));};
const _ss373_0 = function _listen(isListener,isEvents,idFor,listenerObjects,handleObjects,feed) {return (function listen(l, cell, invalidation, module = null) {
  // A listener cell's run attaches its value and ends the listener its last run attached, found by module and cell
  // name. Invalidation detaches a listener, unless its events cell is pending: then the listener cell runs again
  // after it (S8.4), and the listener stays attached, parked, so what the events cell yields meanwhile reaches it once.
  // A parked listener ends at its cell's next run, at a run of the events cell with the same inputs (one in error
  // does not run again), or at a sweep when it is not a value: its cell's variable alone does not hold it.
  // A compiled listener cell is <name> = ss_listen(fn(...inputs), name, invalidation, module).
  if (!isListener(l)) throw new Error(`${cell} must return on(events, action)`);
  if (!isEvents(l.events)) throw new Error(`${cell}: on(...) needs an events handle`);
  if (typeof l.action !== "function") throw new Error(`${cell}: on(...) needs an action`);
  const key = `${cell} in ${module}`, lid = idFor(l), hid = idFor(l.events);
  listenerObjects.set(lid, l); handleObjects.set(hid, l.events);
  feed({ t: "listen", hid, lid, key, cell, aid: idFor(l.action), name: l.events.name });
  invalidation?.then(() => feed({ t: "listenerInvalidated", hid, lid, key }));
  return l;
});};
const _ss374_0 = function _release(isListener,feed,idFor,isEvents,isAction) {return (function release(v) {
  // The value of a deleted variable: the runtime does not resolve its invalidation, so the module calls this.
  // A rejected cell's body calls it with its last value (ss-toolchain rejectedCell). A listener ends; events end
  // with their listeners; an action ends the listeners that give values to it, whose cells its cell blocks.
  if (isListener(v)) feed({ t: "releaseListener", lid: idFor(v) });
  else if (isEvents(v)) feed({ t: "releaseEvents", hid: idFor(v) });
  else if (typeof v === "function" && isAction(v)) feed({ t: "releaseAction", aid: idFor(v) });
});};
const _ss375_0 = function _VARIABLE() {
  // Engines (stage 3). x: Variable<T> compiles to variable(module, "x"): a handle to the cell x, which reads no value
  const VARIABLE = Symbol.for("ss.variable");
  return VARIABLE;
};
const _ss376_0 = function _variable(VARIABLE) {return ((module, name) => Object.freeze({ [VARIABLE]: true, module, name }));};
const _ss377_0 = function _isVariable(VARIABLE) {return ((v) => !!v && typeof v === "object" && Object.hasOwn(v, VARIABLE));};
const _ss378_0 = function _owners() {
  // A member of an instance, inst.cell, is an events handle (one per instance and cell) whose generator gives the
  // values the instance's cell computes, so on(inst.cell, action) is an ordinary listener (S7.4). owner: the instance,
  // which holds the handle for sweep. idle: called when the handle has had a listener and has none after a listener
  // attached elsewhere or was released (not on the invalidation of a listener cell that runs again). back: called when
  // a listener attaches to it again after idle. Its generator ends with its last listener, as an events cell's does;
  // a listener that attaches after that runs it again, since the instance that owns it still holds it
  const owners = new WeakMap();
  return owners;
};
const _ssmadein_0 = function _madeIn() {
  // instance -> the run that made it (cellRuns.at when its first member was made; null outside a keyed run)
  const madeIn = new WeakMap();
  return madeIn;
};
const _ss379_0 = function _idleOf() {return (new Map());};
const _ss380_0 = function _member(events,owners,madeIn,cellRuns,idleOf,idFor) {return (function member(owner, module, name, make, idle, back = () => {}) {
  const h = events(module, name, [], make, null);
  owners.set(h, owner);
  if (!madeIn.has(owner)) madeIn.set(owner, cellRuns.at);
  idleOf.set(idFor(h), { armed: false, idle: false, f: idle, back, run: () => void events(module, name, [], make, null) });
  return h;
});};
const _ss381_0 = function _anonymous(md) {return (md`## Engines

\`engineOf\` is an engine on the page: \`instantiate\` gives an instance of a module whose members are listened to with \`on\`, and each \`Variable\` input feeds the instance. \`engineMain\` is the instance side, which runs in a worker or on this thread.`);};
const _ss382_0 = function _engineMain(globalThis,structuredClone) {return (function engineMain(send, receive, hookKey) {
  // It takes nothing from outside its parameters, so its text is the worker's script.
  const load = new Function("u", ["return im", "port(u)"].join(""));
  const blobUrl = (s) => URL.createObjectURL(new Blob([s], { type: "text/javascript" }));
  const g = globalThis ;
  let flags = Object.freeze({}), flagsModule = "";
  // runtime-module cells the instances take in place of their own (poolIndex, poolSize)
  let given = Object.freeze({});
  let R = null, capsName = "", Generators = null, names = { state: "", ref: "" };
  const urls = new Map(), loaded = new Map();
  const instances = new Map();
  // Own freezeDeep: worker text is self-contained. Leaves typed arrays and their holders unfrozen,
  // because deepFreeze copies a typed array and cannot replace it inside a frozen holder.
  // Nothing is transferred: each sent value is a cell's value, which the sender keeps.
  const freezeDeep = (v) => { const holds = (x) => { if (!x || typeof x !== "object") return false; if (ArrayBuffer.isView(x) || x instanceof ArrayBuffer) return true; if (Object.isFrozen(x)) return false; let h = false; for (const k of Reflect.ownKeys(x)) h = holds(x[k]) || h; if (!h) Object.freeze(x); return h; }; holds(v); return v; };
  // a value that cannot be cloned becomes the cell's error at the page
  const sendValue = (id, oid, value) => {
    try { send({ t: "value", id, oid, value }); } catch (e) { send({ t: "error", id, oid, error: `its value cannot be sent to the page: ${String(e)}` }); }
  };
  // the capability cells come from the instance, not from the page's core
  const capsDefine = (inst) => function define(runtime) {
    const main = runtime.module();
    main.define("ss_now", [], () => () => performance.now());
    main.define("ss_random", [], () => Math.random);
    main.define("ss_log", [], () => (...args) => { inst.logs.push(args.map(String).join(" ")); });
    main.define("ss_fetch", [], () => globalThis.fetch.bind(globalThis));
    return main;
  };
  const defineOf = async (name) => {
    if (!urls.has(name)) throw new Error(`the engine has no module ${name}`);
    if (!loaded.has(name)) loaded.set(name, load(urls.get(name)));
    return (await loaded.get(name)).default;
  };
  // each module variable is defined as this instance's module, so its import(...) never runs
  const importsOfText = new Map();
  const addModules = (list = []) => { for (const [name, s, imports] of list) if (!urls.has(name)) { urls.set(name, blobUrl(s)); if (imports) importsOfText.set(name, imports); } };
  // one define gives one module, the one its importers reach; the capability import is this instance's own
  const modOf = async (inst, name) => {
    if (name === capsName) return inst.capsMod;
    if (!inst.mods.has(name)) {
      const x = inst.runtime.module(await defineOf(name));
      inst.mods.set(name, x);
      try { x.redefine(`module ${capsName}`, [], () => inst.capsMod); } catch {}
      for (const n of importsOfText.get(name) ?? []) if (n !== capsName) try { x.redefine(`module ${n}`, [], () => modOf(inst, n)); } catch {}
      if (name === flagsModule) { x.redefine("measureFlags", [], () => flags); for (const [k, v] of Object.entries(given)) x.redefine(k, [], () => v); }
    }
    return inst.mods.get(name);
  };
  const injected = (inst, module, name) => module === inst.module && (inst.inject.has(name) || (name.startsWith("viewof ") && inst.inject.get(name.slice(7))?.state));
  // load every module an edit needs before any definition (S8.3); a module an import adds can import more
  const prepare = async (inst, defs) => {
    for (let grew = true; grew; ) {
      grew = false;
      for (const d of defs) if (d.import && inst.mods.has(d.module) && d.import.from !== capsName && !inst.mods.has(d.import.from)) { await modOf(inst, d.import.from); grew = true; }
    }
  };
  const defineIn = (inst, defs) => {
    const made = defs.map((d) => (d.definition ? { ...d, fn: (0, eval)(`(${d.definition})`) } : d));
    for (const d of made) {
      const m = inst.mods.get(d.module);
      if (!m) continue;
      const name = d.import ? d.import.local : d.name;
      if (injected(inst, d.module, name)) continue;
      if (d.module === flagsModule && (name === "measureFlags" || Object.hasOwn(given, name))) continue; // keep the page's measureFlags and the pool's given cells
      if (d.delete) { try { m.redefine(name, [], () => {}).delete(); } catch {} continue; }
      if (d.import) {
        const from = d.import.from === capsName ? inst.capsMod : inst.mods.get(d.import.from);
        // skip an unchanged import: a redefinition would make every reader compute again
        const v = m._scope.get(name);
        if (v && v._inputs.length === 1 && v._inputs[0]._module === from && v._inputs[0]._name === d.import.remote) continue;
        try { m.redefine(name, [], () => {}).import(d.import.remote, name, from); } catch { m.import(d.import.remote, name, from); }
        continue;
      }
      try { m.redefine(d.name, d.inputs, d.fn); } catch { m.variable().define(d.name, d.inputs, d.fn); }
    }
  };
  const boot = async (m) => {
    R = await load(blobUrl(m.runtime));
    // own Generators.input: a view's value, then its value at each input event
    Generators = { input: inputOf };
    capsName = m.capsModule;
    names = m.names;
    flags = Object.freeze({ ...(m.flags ?? {}) });
    flagsModule = m.flagsModule ?? "";
    given = Object.freeze({ ...(m.given ?? {}) });
    // in a worker, attachments come from the contents sent with init
    const contents = new Map(m.contents ?? []);
    if (contents.size && !g.window?.lopecode) g.window = { ...(g.window ?? {}), lopecode: { contentSync: (id) => contents.get(id) ?? { status: 404 } } };
    g[hookKey] = async (spec) => {
      const name = spec.slice(1).replace(/\.js(\?.*)?$/, "");
      if (name === capsName) throw new Error(`${name} is the page's; an instance takes its capabilities from the engine`);
      return { default: await defineOf(name) };
    };
  };
  // a generator, so a pending promise does not hold a later redefinition (Runtime 6).
  // A fed error puts the cell in error; the next value takes it out.
  const inputOf = (el) => {
    const q = [];
    let wake = null;
    const put = (v) => { if (wake) { const w = wake; wake = null; w(v); } else q.push(v); };
    const on = () => put(el.value);
    el.addEventListener("input", on);
    if (el.value !== undefined) put(el.value);
    return { next: () => ({ done: false, value: q.length ? Promise.resolve(q.shift()) : new Promise((r) => { wake = r; }) }), return: () => { el.removeEventListener("input", on); return { done: true, value: undefined }; }, throw: (e) => { throw e; }, [Symbol.iterator]() { return this; } };
  };
  const mailbox = (box) => function* () { for (;;) yield box.q.length ? box.q.shift() : new Promise((r) => { box.wake = r; }); };
  const arm = (inst, c, def) => {
    const x = inst.inject.get(c), mod = inst.mods.get(inst.module);
    mod.redefine(x.state ? `fed ${c}` : c, [], def);
  };
  const start = async (m) => {
    addModules(m.modules);
    const inst = { id: m.id, module: m.module, inject: new Map(m.inject.map((x) => [x.cell, x])), logs: [], observers: new Map(), mods: new Map(), runtime: null, disposed: false };
    instances.set(m.id, inst);
    // give every module FileAttachment: a module's text defines its own only when it has attachments (S12.7)
    inst.runtime = new R.Runtime({ Generators: () => Generators, FileAttachment: () => inst.runtime.fileAttachments(() => undefined) });
    // Chrome gives workers requestAnimationFrame, so a fed input waits up to a frame; a Worker draws nothing
    if (typeof document === "undefined") inst.runtime._computeSoon = function () { return new Promise((r) => setTimeout(r, 0)).then(() => (this._disposed ? undefined : this._computeNow())); };
    // Runtime 6 has no fileAttachments (the page's bootloader adds one); module text calls it at define
    inst.runtime.fileAttachments ??= (resolve) => (name) => {
      const f = resolve(name);
      if (!f) throw new Error(`no attachment ${name}`);
      return { name, mimeType: f.mimeType, url: async () => f.url, stream: async () => (await fetch(f.url)).body, text: async () => (await fetch(f.url)).text(), arrayBuffer: async () => (await fetch(f.url)).arrayBuffer() };
    };
    inst.capsMod = inst.runtime.module(capsDefine(inst));
    for (const name of m.closure) await modOf(inst, name);
    // the runtime's deepFreeze turns a native Map or Set into a frozen SsMap or SsSet; else freezeDeep
    const rtm = inst.mods.get(flagsModule);
    inst.deep = rtm ? await rtm.value("deepFreeze").catch(() => null) : null;
    const mod = inst.mods.get(m.module);
    inst.boxes = new Map();
    for (const [c, x] of inst.inject) {
      const box = { q: [] , wake: null , err: false };
      inst.boxes.set(c, box);
      // the fed value is the state cell's input: each new value remakes it (S6.2); a write holds until the next
      if (x.state) {
        mod.define(`fed ${c}`, [], mailbox(box));
        mod.redefine(`viewof ${c}`, [names.state, names.ref, `fed ${c}`], function (state, ref, fed) { return ref(this, c, [fed], (v) => state(v)); });
      } else arm(inst, c, mailbox(box));
    }
    // the page keeps the edits; the instance side keeps none
    if (m.defs?.length) { await prepare(inst, m.defs); defineIn(inst, m.defs); }
  };
  const feed = (inst, m) => {
    const box = inst.boxes.get(m.cell);
    if ("error" in m) { box.err = true; box.q = []; box.wake = null; const e = new Error(m.error); arm(inst, m.cell, () => { throw e; }); return; }
    const v = (inst.deep ?? freezeDeep)(m.value);
    if (box.err) { box.err = false; box.q = [v]; box.wake = null; arm(inst, m.cell, mailbox(box)); }
    else if (box.wake) { const w = box.wake; box.wake = null; w(v); }
    else box.q.push(v);
  };
  // test read: each named cell's first value or error, in a fresh observer
  const probe = (inst, m) => {
    const mod = inst.mods.get(m.module ?? inst.module), out = {}, vs = [];
    let left = m.names.length;
    const done = (n, r) => {
      if (n in out) return;
      out[n] = r;
      if (--left === 0) { for (const v of vs) v.delete(); send({ t: "probe", seq: m.seq, out }); }
    };
    // an uncloneable value is reported by its type; a view by the value it holds
    const read = (v) => { try { return { value: structuredClone(v) }; } catch { return v && typeof v === "object" && "value" in v ? { view: read(v.value) } : { uncloneable: typeof v }; } };
    for (const n of m.names) vs.push(mod.variable({ fulfilled: (v) => done(n, read(v)), rejected: (e) => done(n, { error: String((e )?.message ?? e) }) }).define(null, [n], (x) => x));
  };
  const dispose = (inst) => {
    if (inst.disposed) return;
    inst.disposed = true;
    for (const v of inst.observers.values()) v.delete();
    inst.observers.clear();
    inst.runtime.dispose();
    instances.delete(inst.id);
    send({ t: "disposed", id: inst.id });
  };
  const handle = (m) => {
    const inst = instances.get(m.id);
    if (!inst) { if (m.t === "stats") send({ t: "stats", seq: m.seq, none: true }); return; }
    if (m.t === "feed") feed(inst, m);
    else if (m.t === "observe") {
      const v = inst.mods.get(inst.module).variable({ fulfilled: (value) => sendValue(inst.id, m.oid, value), rejected: (e) => send({ t: "error", id: inst.id, oid: m.oid, error: String((e )?.message ?? e) }) }).define(null, [m.cell], (x) => x);
      inst.observers.set(m.oid, v);
    } else if (m.t === "unobserve") {
      inst.observers.get(m.oid)?.delete();
      inst.observers.delete(m.oid);
      if (inst.observers.size === 0) dispose(inst);
    } else if (m.t === "dispose") dispose(inst);
    else if (m.t === "probe") probe(inst, m);
    else if (m.t === "stats") send({ t: "stats", id: inst.id, seq: m.seq, logs: [...inst.logs], observers: inst.observers.size, modules: [...urls.keys()], mods: [...inst.mods.keys()] });
  };
  // handle messages in order: boot, each start and each edit finish before the next message
  let chain = Promise.resolve();
  receive((m) => {
    chain = chain.then(async () => {
      try {
        if (m.t === "init") { await boot(m); send({ t: "ready" }); return; }
        if (m.t === "start") { await start(m); return; }
        if (m.t === "define") {
          addModules(m.modules);
          const live = [...instances.values()];
          for (const inst of live) await prepare(inst, m.defs);
          for (const inst of live) defineIn(inst, m.defs);
          return;
        }
        handle(m);
      } catch (e) { send({ t: "failed", error: `${m.t}: ${String((e )?.stack ?? e)}` }); }
    });
  });
});};
const _ss383_0 = function _tagOf() {
  // This freeze leaves typed arrays, ArrayBuffers, Maps, Sets and their holders unfrozen: deepFreeze copies
  // those and throws in a frozen holder. Tell kinds by tag, not prototype: data may come from another realm.
  const tagOf = (x) => Object.prototype.toString.call(x);
  return tagOf;
};
const _ss384_0 = function _KEEP_TAGS() {return (new Set(["[object Map]", "[object Set]", "[object ArrayBuffer]"]));};
const _ss385_0 = function _freezeDeep(KEEP_TAGS,tagOf) {return ((v) => { const holds = (x) => { if (!x || typeof x !== "object") return false; if (ArrayBuffer.isView(x) || KEEP_TAGS.has(tagOf(x))) return true; if (Object.isFrozen(x)) return false; let h = false; for (const k of Reflect.ownKeys(x)) h = holds(x[k]) || h; if (!h) Object.freeze(x); return h; }; holds(v); return v; });};
const _ss386_0 = function _transportKey_cells() {
  let hooks = 0;
  const transportKey = () => `__ssEngine${++hooks}`;
  return { transportKey };
};
const _ss387_0 = function _transportKey(transportKey_cells) {return (transportKey_cells.transportKey);};
const _ss388_0 = function _engineOf_cells(transportKey,importsOf,transport,engineIds,engineIdOf,keepEdits) {
  let instanceKeys = 0;
  // Nothing starts until the first message; until ready, every message waits in the outbox.
  // store: edits kept for later instances. given: cells instances take in place of their own (poolFor).
  function engineOf(kind, sources, P, store = new Map(), onBoot = () => {}, given = {}) {
    let seq = 0, oseq = 0, ready = false;
    const subs = new Map(), waiting = new Map(), disposed = new Set(), onDisposed = new Map();
    const stats = { instances: 0, started: 0, disposed: 0, values: 0, feeds: 0, skipped: 0, errors: 0, gone: 0 };
    const tkey = transportKey();
    let T = null, src = null, booted = false, closed = false;
    const got = (m) => {
      if (m.t === "ready") { ready = true; return; }
      if (m.t === "failed") { console.error("engine:", m.error); return; }
      if (m.t === "value") { stats.values++; subs.get(m.oid)?.value(m.value); return; }
      if (m.t === "error") { stats.errors++; subs.get(m.oid)?.error(m.error); return; }
      if (m.t === "disposed") { stats.disposed++; disposed.add(m.id); onDisposed.get(m.id)?.(); return; }
      if (m.t === "stats" || m.t === "probe") waiting.get(m.seq)?.(m.none ? null : m);
    };
    // a module's text goes once, with the first start or edit whose import closure holds it
    let texts = new Map();
    const sent = new Set(), prepared = new Map();
    const prep = (n) => {
      if (!prepared.has(n)) { const l0 = P.importsOf?.(n) ?? null, l = l0 && l0.every((x) => x === src.capsModule || texts.has(x)) ? l0 : null; prepared.set(n, l ? { imports: l, text: texts.get(n), listed: true } : { ...importsOf(P.parse, texts.get(n), tkey), listed: false }); }
      return prepared.get(n);
    };
    const importsOfModule = (n) => [...prep(n).imports, ...[...(store.get(n)?.values() ?? [])].flatMap((d) => ("import" in d ? [d.import.from] : []))];
    const closureOf = (name) => {
      const out = [], todo = [name];
      while (todo.length) {
        const n = todo.pop();
        if (n === src.capsModule || out.includes(n)) continue;
        if (!texts.has(n)) throw Object.assign(new Error(`the page has no module ${n}`), { missing: n });
        out.push(n);
        todo.push(...importsOfModule(n));
      }
      return out;
    };
    // edits that a queued define carries; an earlier start leaves them out, so the instance gets each once
    const inFlight = new Set();
    const keptOf = (names) => names.flatMap((n) => [...(store.get(n)?.values() ?? [])]).filter((d) => !inFlight.has(d));
    // while P.textOf is asked for texts, every message waits; a message is made when it goes, in order
    const asked = new Set(), held = [];
    let asking = 0;
    const missingOf = (names) => {
      const miss = [], seen = new Set(), todo = [...names];
      while (todo.length) {
        const n = todo.pop();
        if (n === src.capsModule || seen.has(n)) continue;
        seen.add(n);
        if (!texts.has(n)) { if (!asked.has(n)) miss.push(n); continue; }
        todo.push(...importsOfModule(n));
      }
      return miss;
    };
    // asked holds a module only during this ask; one with no text is asked again at the next need
    const waitBoot = [];
    const release = () => { asking--; flushing = true; try { while (!asking && held.length) held.shift()(); } finally { flushing = false; } };
    const boot = () => {
      if (booted || closed) return;
      booted = true;
      asking++;
      Promise.resolve().then(() => (typeof sources === "function" ? sources() : sources)).then((s) => {
        if (closed) return;
        src = s;
        texts = new Map(s.modules);
        T = transport(kind, (m) => { got(m); P.changed?.(); }, tkey);
        T.post({ t: "init", runtime: s.runtime, capsModule: s.capsModule, names: s.names, contents: s.contents, flags: s.flags, flagsModule: s.flagsModule, given });
        onBoot();
        for (const f of waitBoot.splice(0)) f();
      }).catch((e) => { booted = false; console.error("engine: the sources could not be read:", e); }).finally(release);
    };
    const need = (names, tried = []) => {
      boot();
      if (!src) { waitBoot.push(() => need(names, tried)); return; }
      let miss = [];
      try { miss = P.textOf ? missingOf(names) : []; } catch (e) { console.error("engine:", e); }
      if (!miss.length) { for (const n of tried) if (!texts.has(n)) asked.delete(n); return; }
      asking++;
      for (const n of miss) asked.add(n);
      Promise.all(miss.map((n) => Promise.resolve().then(() => P.textOf(n)).catch(() => null).then((t) => { if (typeof t === "string") texts.set(n, t); })))
        .then(() => need(names, [...tried, ...miss]))
        .catch((e) => console.error("engine:", e))
        .finally(release);
    };
    let flushing = false;
    const outbox = (f) => {
      boot();
      const g = () => { try { f(); } catch (e) { console.error("engine:", e); } };
      if (asking || flushing) held.push(g); else f();
    };
    const unsent = (names) => { const out = names.filter((n) => !sent.has(n)).map((n) => { const p = prep(n); return [n, p.text, p.listed ? p.imports : null]; }); for (const [n] of out) sent.add(n); return out; };
    // instantiate has no effect; the instance starts when a listener first pulls one of its members
    // raw (poolFor): return each member's iterator maker, which the pool merges over its copies
    const instantiate = (module, inputs = {}, raw = null) => {
      stats.instances++;
      for (const [cell, h] of Object.entries(inputs)) if (!P.isVariable(h)) throw new Error(`instantiate ${module}: ${cell} is not a Variable`);
      // P.cellsOf may refuse the callers' modules
      const cells = raw ? raw.cells : P.cellsOf(module, Object.values(inputs).map((h) => h.module ?? null)), states = new Set(raw ? raw.states : P.stateCellsOf(module));
      const makers = new Map();
      // a member observed again after the end starts a new instance, with state of its own
      let id = ++seq, running = false, runs = 0, bridges = [];
      // the handle registry is the page's: number over all engines so two engines' instances do not share a key
      const key = `${module}#${++instanceKeys}`;
      const live = new Set(), closers = new Set();
      const startUp = () => {
        if (running) return;
        running = true;
        if (runs++ > 0) id = ++seq;
        engineIds.set(out, id);
        stats.started++;
        need([module, ...keptOf([module]).flatMap((d) => ("import" in d ? [d.import.from] : []))]);
        const sid = id;
        outbox(() => {
          // a failed start leaves the instance not running, so the next listener tries again
          try {
            const closure = closureOf(module);
            T.post({ t: "start", id: sid, module, closure, modules: unsent(closure), defs: keptOf(closure), inject: Object.keys(inputs).map((cell) => ({ cell, state: states.has(cell) })) });
          } catch (e) {
            running = false; for (const b of bridges) b.delete(); bridges = [];
            // a module that left the page (P.gone): end the instance and its members, report nothing
            const n = (e )?.missing;
            if (typeof n === "string" && P.gone?.(n)) { stats.gone++; for (const c of [...closers]) c(); return; }
            throw e;
          }
        });
        // named "dynamic " so the exporter leaves it out. Feed only on change (Object.is), as a page cell sees (S6.2)
        const at = id;
        bridges = Object.entries(inputs).map(([cell, h]) => {
          const d = h ;
          let has = false, last;
          const post = (m) => outbox(() => { try { T.post(m); } catch (e) { has = false; console.error(`instance ${module}#${at}: the value of ${d.name} cannot be sent to ${cell}:`, e); T.post({ t: "feed", id: at, cell, error: `the page value of ${d.name} cannot be sent: ${String(e)}` }); } });
          const give = (value) => {
            if (has && Object.is(value, last)) { stats.skipped++; P.changed?.(); return; }
            has = true; last = value; stats.feeds++;
            post({ t: "feed", id: at, cell, value });
            P.changed?.();
          };
          const fail = (e) => { has = false; stats.feeds++; post({ t: "feed", id: at, cell, error: String((e )?.message ?? e) }); };
          // send a state cell's value on its input event, so no page compute comes between action and post
          let isState = false;
          try { isState = P.stateCellsOf(d.module).includes(d.name); } catch {}
          let sh = null;
          const tell = () => { try { give(sh.value); } catch (e) { fail(e); } };
          const v = P.moduleOf(d.module).variable({
            fulfilled: isState ? (x) => { if (!x) return; if (x !== sh) { sh?.removeEventListener("input", tell); sh = x; sh.addEventListener("input", tell); } tell(); } : give,
            rejected: fail,
          }).define(`dynamic ${tkey} #${at} ${cell}`, [isState ? `viewof ${d.name}` : d.name], (x) => x);
          return { delete: () => { sh?.removeEventListener("input", tell); v.delete(); } };
        });
      };
      const end = () => { if (!running) return; running = false; for (const b of bridges) b.delete(); bridges = []; const at = id; outbox(() => T.post({ t: "dispose", id: at })); };
      const inst = {};
      for (const cell of cells) {
        // an instance cell's error goes to the console (as S7.6); the next value is still delivered
        const make = () => {
          const q = [];
          let wake = null, oid = null, done = false;
          const observe = () => {
            if (done || oid !== null) return;
            startUp();
            oid = ++oseq;
            live.add(oid);
            subs.set(oid, {
              value: (v) => { if (wake) { const w = wake; wake = null; w({ value: v, done: false }); } else q.push(v); },
              error: (e) => { console.error(`instance ${module}#${id}: ${cell} is in error:`, e); P.memberError?.(module, cell, e); },
            });
            const at = id, o = oid;
            outbox(() => T.post({ t: "observe", id: at, cell, oid: o }));
          };
          const pause = () => {
            if (oid === null) return;
            subs.delete(oid); live.delete(oid);
            const at = id, o = oid;
            outbox(() => T.post({ t: "unobserve", id: at, oid: o }));
            oid = null;
            q.length = 0;
            if (live.size === 0) end();
          };
          const self = {
            next() {
              if (done) return Promise.resolve({ value: undefined, done: true });
              observe();
              if (q.length) return Promise.resolve({ value: q.shift(), done: false });
              return new Promise((r) => { wake = r; });
            },
            return() { pause(); done = true; wake?.({ value: undefined, done: true }); wake = null; return Promise.resolve({ value: undefined, done: true }); },
            pause, observe,
            close() { if (oid !== null) { subs.delete(oid); live.delete(oid); oid = null; } done = true; q.length = 0; wake?.({ value: undefined, done: true }); wake = null; },
          };
          closers.add(() => self.close());
          return self;
        };
        if (raw) { makers.set(cell, make); continue; }
        let it = null;
        inst[cell] = P.member(inst, null, `${key}.${cell}`, () => (it = make()), () => it?.pause(), () => it?.observe());
      }
      const out = Object.freeze(inst);
      engineIds.set(out, id);
      return raw ? { out, makers } : out;
    };
    const ask = (m) => new Promise((res) => { const s = ++oseq; waiting.set(s, res); outbox(() => T.post({ ...m, seq: s })); });
    // test read of an instance's logs, observers and modules, after every earlier message
    const statsOf = (inst) => ask({ t: "stats", id: engineIdOf(inst) });
    // test read of named cells of a running instance: each one's first value or error
    const probe = (inst, names, module) => ask({ t: "probe", id: engineIdOf(inst), names, module }).then((m) => m.out);
    // keep false: running instances get the edit; an instance that starts later does not
    const define = (defs, keep = true) => {
      if (keep) keepEdits(store, defs);
      for (const d of defs) inFlight.add(d);
      need(defs.flatMap((d) => ("import" in d ? [d.import.from] : [])));
      outbox(() => {
        for (const d of defs) inFlight.delete(d);
        const closure = defs.flatMap((d) => ("import" in d ? closureOf(d.import.from) : []));
        const newly = closure.filter((n) => !sent.has(n));
        T.post({ t: "define", defs: [...defs, ...keptOf(newly).filter((d) => !defs.includes(d))], modules: unsent(closure) });
      });
    };
    // send now only if the module's text was sent; else the store keeps it for the first start that sends it
    const forward = (module, defs, keep = true) => {
      if (sent.has(module)) { define(defs, keep); return true; }
      if (keep) keepEdits(store, defs);
      return false;
    };
    const whenDisposed = (inst) => new Promise((res) => { const id = engineIdOf(inst); if (disposed.has(id)) res(); else onDisposed.set(id, res); });
    return { kind, engine: Object.freeze({ instantiate }), define, forward, statsOf, probe, whenDisposed, disposedNow: (inst) => disposed.has(engineIdOf(inst)), stats, ready: () => ready, booted: () => booted, close: () => { closed = true; T?.close(); } };
  }
  return { engineOf };
};
const _ss389_0 = function _engineOf(engineOf_cells) {return (engineOf_cells.engineOf);};
const _ss390_0 = function _transport(transportKey,engineMain,freezeDeep,MessageChannel,globalThis) {return (function transport(kind, onMessage, key = transportKey()) {
  if (kind === "worker") {
    const url = URL.createObjectURL(new Blob([`(${engineMain})((m) => self.postMessage(m), (f) => { self.onmessage = (e) => f(e.data); }, ${JSON.stringify(key)})`], { type: "text/javascript" }));
    const w = new Worker(url);
    w.onmessage = (e) => onMessage(freezeDeep(e.data));
    return { key, post: (m) => w.postMessage(m), close: () => w.terminate() };
  }
  const ch = new MessageChannel();
  engineMain((m) => ch.port2.postMessage(m), (f) => { ch.port2.onmessage = (e) => f(e.data); }, key);
  ch.port1.onmessage = (e) => onMessage(freezeDeep(e.data));
  return { key, post: (m) => ch.port1.postMessage(m), close: () => { ch.port1.close(); ch.port2.close(); delete (globalThis )[key]; } };
});};
const _ss391_0 = function _importsOf() {return (function importsOf(parse, text, hookKey) {
  // returns the literal "/@user/name.js" imports found on the AST, and the text with them routed
  // through the engine's hook, so the instance needs no parser
  const at = [];
  const walk = (n) => {
    if (!n || typeof n.type !== "string") return;
    if (n.type === "ImportExpression" && n.source.type === "Literal" && typeof n.source.value === "string" && n.source.value.startsWith("/@")) at.push(n);
    for (const k in n) { const v = n[k]; if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === "object") walk(v); }
  };
  walk(parse(text));
  let out = text;
  if (hookKey !== undefined) for (const n of [...at].sort((a, b) => b.start - a.start)) out = out.slice(0, n.start) + `globalThis[${JSON.stringify(hookKey)}](${JSON.stringify(n.source.value)})` + out.slice(n.end);
  return { imports: [...new Set(at.map((n) => n.source.value.slice(1).replace(/\.js(\?.*)?$/, "")))], text: out };
});};
const _ss392_0 = function _keepEdits() {return ((store, defs) => {
  for (const d of defs) {
    const k = "import" in d ? d.import.local : d.name, m = store.get(d.module) ?? store.set(d.module, new Map()).get(d.module);
    m.delete(k);
    m.set(k, d);
  }
});};
const _ss393_0 = function _engineIds() {return (new WeakMap());};
const _ss394_0 = function _engineIdOf(engineIds) {return ((inst) => engineIds.get(inst));};
const _ss395_0 = function _anonymous(md) {return (md`## The engine cells

\`hereEngine\` and \`workerEngine\` are the engines a module imports. They wait for \`engineServices\`, which the notebook's tooling defines; \`forwardEdit\` sends an edit of a module to the engines that hold an instance of it. When an engine cell runs again, the old engine is closed: its Worker ends, and the instances on it are made again.`);};
const _ss396_0 = function _engineServices() {return (null);};
const _ss397_0 = function _liveEngines() {return (new Set());};
const _ss398_0 = function _editLog() {
  // edits for engines made later, whose module texts are older. Per module, the last definition of each name,
  // so it grows with names, not edits. Every engine shares it as its store.
  const editLog = new Map();
  return editLog;
};
const _ss399_0 = function _noEngine() {
  // with no services (no tooling, or bun's load of the cells) instantiate throws
  const noEngine = Object.freeze({ instantiate: (module) => { throw new Error(`no engine on this page to run ${module}: engineServices is not defined`); } });
  return noEngine;
};
const _ss400_0 = function _engineFor(noEngine,engineOf,editLog,liveEngines) {
  // the engine reads sources at its first start, so a page that only imports an engine starts no Worker
  // ended: the engine cell's invalidation; a replaced engine closes (its Worker ends) and its instances are made again
  const engineFor = (kind, s, ended = null) => {
    if (s === null) return Promise.resolve(noEngine);
    const e = engineOf(kind, s.sources, s.hooks, editLog, () => liveEngines.add(e)), close = e.close;
    e.close = () => { liveEngines.delete(e); close(); };
    ended?.then(() => e.close());
    return Promise.resolve(s.ready).then(() => e.engine);
  };
  return engineFor;
};
const _ss401_0 = function _hereEngine(engineFor,engineServices,invalidation) {return (engineFor("here", engineServices, invalidation));};
const _ss402_0 = function _workerEngine(engineFor,engineServices,invalidation) {return (engineFor("worker", engineServices, invalidation));};
const _ss403_0 = function _poolSizeOf(globalThis) {
  // n copies (hardwareConcurrency - 1, at most 8); copy k takes poolIndex k, poolSize n to split its work.
  // Copies start at the first observed member and close when none is observed or the engine is replaced.
  const poolSizeOf = () => Math.max(1, Math.min(8, ((globalThis ).navigator?.hardwareConcurrency ?? 2) - 1));
  return poolSizeOf;
};
const _ss404_0 = function _poolFor_cells(poolSizeOf,noEngine,engineOf,editLog,liveEngines,mergeOf,poolInsts,pools) {
  let poolSeq = 0;
  const poolFor = (s, n = poolSizeOf()) => {
    if (s === null) return Promise.resolve(noEngine);
    const closers = new Set();
    let closed = false;
    const instantiate = (module, inputs = {}) => {
      if (closed) throw new Error(`instantiate ${module}: this pool engine was replaced`);
      const cells = s.hooks.cellsOf(module, Object.values(inputs).map((h) => h?.module ?? null)), states = s.hooks.stateCellsOf(module);
      const at = ++poolSeq, merges = new Set();
      let copies = null, raws = [];
      const open = () => {
        if (closed) throw new Error(`${module}: this pool engine was replaced`);
        if (copies === null) {
          copies = Array.from({ length: n }, (_, k) => {
            const e = engineOf("worker", s.sources, s.hooks, editLog, () => liveEngines.add(e), { poolIndex: k, poolSize: n }), close = e.close;
            e.close = () => { liveEngines.delete(e); close(); };
            return e;
          });
          raws = copies.map((e) => (e.engine.instantiate )(module, inputs, { cells, states }));
          closers.add(shut);
        }
        return raws;
      };
      const shut = () => { if (copies === null) return; for (const m of merges) m.drop(); for (const e of copies) e.close(); copies = null; raws = []; closers.delete(shut); };
      const idle = () => { if ([...merges].every((m) => m.paused())) shut(); };
      const inst = {};
      for (const cell of cells) {
        let it = null;
        inst[cell] = s.hooks.member(inst, null, `${module}#pool${at}.${cell}`, () => {
          if (it) merges.delete(it);
          it = mergeOf(() => open().map((r) => r.makers.get(cell)()), idle);
          merges.add(it);
          return it;
        }, () => it?.pause(), () => it?.observe());
      }
      const out = Object.freeze(inst);
      poolInsts.set(out, { copies: () => copies ?? [], outs: () => raws.map((r) => r.out) });
      return out;
    };
    const engine = Object.freeze({ instantiate });
    const each = (inst, f) => {
      const p = poolInsts.get(inst);
      if (!p) return Promise.reject(new Error("not an instance of a pool engine"));
      const cs = p.copies(), os = p.outs();
      return Promise.all(cs.map((e, k) => f(e, os[k])));
    };
    pools.set(engine, {
      close: () => { closed = true; for (const c of [...closers]) c(); },
      statsOf: (inst) => each(inst, (e, out) => e.statsOf(out )),
      probe: (inst, names, module) => each(inst, (e, out) => (e.probe )(out, names, module)),
      instances: () => closers.size,
    });
    return Promise.resolve(s.ready).then(() => engine);
  };
  return { poolFor };
};
const _ss405_0 = function _poolFor(poolFor_cells) {return (poolFor_cells.poolFor);};
const _ss406_0 = function _pools() {
  // per pool engine: its close, and statsOf and probe with one answer per running copy
  const pools = new WeakMap();
  return pools;
};
const _ss407_0 = function _poolInsts() {return (new WeakMap());};
const _ss408_0 = function _mergeOf() {
  // merges several iterators in arrival order. Ask a copy's next only while observed,
  // so a value already on its way does not undo a pause.
  const mergeOf = (open, idle) => {
    const q = [];
    let its = null, waiting = new Set(), wake = null, done = false, paused = false;
    const put = (v) => { if (wake) { const w = wake; wake = null; w({ value: v, done: false }); } else q.push(v); };
    const pump = (it, set) => { set.delete(it); it.next().then((r) => { if (set !== waiting) return; set.add(it); if (r.done || done || paused) return; put(r.value); pump(it, set); }); };
    const start = () => {
      paused = false;
      if (its === null) { its = open(); waiting = new Set(its); } else for (const it of its) it.observe();
      for (const it of [...waiting]) pump(it, waiting);
    };
    return {
      // a merge not yet started holds no copy open
      paused: () => paused || done || its === null,
      // the copies were closed: the next start opens new iterators
      drop() { its = null; waiting = new Set(); },
      next() {
        if (done) return Promise.resolve({ value: undefined, done: true });
        start();
        if (q.length) return Promise.resolve({ value: q.shift(), done: false });
        return new Promise((r) => { wake = r; });
      },
      return() { done = true; for (const it of its ?? []) it.return(); wake?.({ value: undefined, done: true }); wake = null; idle(); return Promise.resolve({ value: undefined, done: true }); },
      pause() { paused = true; for (const it of its ?? []) it.pause(); q.length = 0; idle(); },
      observe() { if (!done) start(); },
    };
  };
  return mergeOf;
};
const _ss409_0 = function _poolReplacing_cells(pools,poolFor) {
  // close the replaced pool when engineServices changes
  let lastPool = null;
  const poolReplacing = (s) => {
    if (lastPool) pools.get(lastPool)?.close();
    const p = poolFor(s);
    void p.then((e) => { lastPool = e; });
    return p;
  };
  return { poolReplacing };
};
const _ss410_0 = function _poolReplacing(poolReplacing_cells) {return (poolReplacing_cells.poolReplacing);};
const _ss411_0 = function _poolEngine(poolReplacing,engineServices) {return (poolReplacing(engineServices));};
const _ss412_0 = function _forwardEdit(keepEdits,editLog,liveEngines) {
  // kept in the log (keep false: a test's definitions) and sent to each engine that has sent the module;
  // other engines take it from the log at a start
  const forwardEdit = (module, defs, keep = true) => {
    if (keep) keepEdits(editLog, defs);
    let n = 0;
    for (const e of liveEngines) if (e.forward(module, defs, false)) n++;
    return n;
  };
  return forwardEdit;
};
const _ss413_0 = function _anonymous(md) {return (md`## Running a compiled cell

What compiled state, events and listener cells call (\`ref\`, \`events\`, \`listen\`), with \`viewRef\` and \`mount\`.`);};
const _ss414_0 = function _incrOn(measureFlags) {
  /** pure */
  const incrOn = () => measureFlags.SS_MEASURE_INCR !== "0";
  return incrOn;
};
const _ss415_0 = function _kept() {
  /** pure */
  // incr2 (D3): the parts' trees as they crossed the boundary, by key (text and where the part sits), so a tree is
  // copied once: an LRU of at least 4096 trees and of at least three times the most parts of one check
  const kept = new Map();
  return kept;
};
const _ss416_0 = function _partTrees(kept) {
  /** pure */
  // found: trees taken from kept; crossed: trees that crossed and were kept; size: trees kept now
  const partTrees = { found: 0, crossed: 0, size: () => kept.size };
  return partTrees;
};
const _ss417_0 = function _viewRef(checkShape,isRefHandle,viewHandle) {return (function viewRef(el, shape, name) {
  /** pure */
  // The value of a viewof variable as a State<T>: an Observable JavaScript view's element, whose value is
  // checked against shape on the way in, or an imported SoundScript state cell's handle; every write is
  // checked against shape (boundary.ts)
  const e = el ;
  const put = (v) => checkShape(v, shape, name, true);
  if (isRefHandle(e)) return viewHandle(e , name, (v) => checkShape(v, shape, name), put);
  if (!e || typeof e !== "object" || typeof e.addEventListener !== "function" || typeof e.dispatchEvent !== "function" || !("value" in e))
    throw new TypeError(`viewof ${name}: expected a view (an element with a value), found ${e === null ? "null" : typeof e}`);
  return viewHandle(e , name, (v) => checkShape(v, shape, name), put);
});};
const _ss418_0 = function _joinCells() {return (function joinCells(texts) {
  /** pure */
  // A module's source joined from its cells
  return texts.join("\n\n");
});};
const _ss419_0 = function _mount(keepsNode,drawnOf,kidOf,patch,create) {return (function mount(x, prev) {
  /** pure */
  // An element value as DOM: patches the node it made last time (pass `this` from an ojs cell).
  if (prev && keepsNode(drawnOf(prev), kidOf(x))) {
    patch(prev, x );
    return prev;
  }
  return create(document, x);
});};
const _ss420_0 = function _anonymous(md) {return (md`## Tests

These run the module's own functions: a write committed by an action, the order of queued action calls, a mounted view updated before the event's task ends, and \`cross\` against wrong shapes and on a nested value.`);};
const _ss421_0 = async function _test_runtime_action_commits_a_write(ref,state,Generators,action) {
  // a state cell's handle, as a compiled state cell gets it from ss_ref(this, name, [inputs], fn); its value, as the
  // state cell's value variable reads it, is Observable's Generators.input of it
  const count = ref(undefined, "test_count", [], () => state(0));
  const values = Generators.input(count);
  const v0 = await values.next().value;
  const increment = action(() => count.update((v) => v + 1));
  increment();
  // the next value arrives with the commit
  const v1 = await values.next().value;
  if (v0 !== 0 || v1 !== 1) throw new Error(`count went ${v0} -> ${v1}, expected 0 -> 1`);
  return `${v0} -> ${v1}`;
};
const _ss422_0 = async function _test_runtime_a_write_after_the_call_throws(ref,state,Generators,action) {
  // an action's function runs to completion when it is called; a function it kept writes later and throws
  const x = ref(undefined, "test_x", [], () => state(1));
  const values = Generators.input(x);
  await values.next().value;
  const kept = [];
  const keep = action(() => { x.set(5); kept.push(() => x.set(9)); });
  keep();
  let msg = "";
  try { kept[0](); } catch (e) { msg = e.message; }
  const v = await values.next().value;
  if (v !== 5 || !/outside an action/.test(msg)) throw new Error(`x ${v}, the later write gave ${JSON.stringify(msg)}; expected x 5 and a throw`);
  return `x ${v}; the later write threw: ${msg}`;
};
const _ss428_0 = async function _test_runtime_view_updated_by_the_end_of_the_event(globalThis,ref,state,action,h,mount,Event,idle) {
  // state -> view -> mount in a module of the page's Runtime. A click on the mounted view whose handler calls an action
  // shows the new text after microtasks only (no task, so no frame and no timer), on a first click and on a second with no
  // frame between. A handler that calls two actions commits once: the mount cell runs once more. An action called
  // directly, not from a view's handler, still commits when the task ends.
  const m = globalThis.__ojs_runtime.module(), vars = [];
  const def = (name, inputs, f) => vars.push(m.variable(true).define(name, inputs, f));
  const microtasks = async () => { for (let i = 0; i < 200; i++) await null; };
  let runs = 0;
  try {
    def("viewof n", [], function () { return ref(this, "test_end_n", [], () => state(0)); });
    def("n", ["Generators", "viewof n"], (G, v) => G.input(v));
    def("add", ["viewof n"], (c) => action((k) => c.update((x) => x + k)));
    def("inc", ["add"], (add) => action(() => add(1)));
    def("view", ["n", "inc", "add"], (n, inc, add) => h("p", {}, h("button", { onClick: inc }, String(n)), h("i", { onClick: () => { add(10); add(100); } })));
    def("node", ["view"], function (view) { runs++; return mount(view, this); });
    const node = await m.value("node"), add = await m.value("add"), handle = await m.value("viewof n");
    const text = () => node.firstChild.textContent, seen = [text()];
    for (let i = 0; i < 2; i++) { node.firstChild.dispatchEvent(new Event("click")); await microtasks(); seen.push(text()); }
    const r0 = runs;
    node.lastChild.dispatchEvent(new Event("click"));
    await microtasks();
    seen.push(text(), runs - r0);
    const told = new Promise((r) => handle.addEventListener("input", r, { once: true }));
    add(1000);
    await microtasks();
    seen.push(text(), idle());
    await told;
    seen.push(handle.value);
    const want = ["0", "1", "2", "112", 1, "112", false, 1112];
    if (JSON.stringify(seen) !== JSON.stringify(want)) throw new Error(`saw ${JSON.stringify(seen)}, expected ${JSON.stringify(want)}`);
    return "a view handler: 0, 1, 2 after microtasks; two actions in one handler: 112, mount ran once; a direct call: 112 and pending after microtasks, 1112 at the commit";
  } finally { for (const v of vars) v.delete(); }
};
const _ss423_0 = function _test_runtime_cross_rejects_wrong_shapes(cross) {
  const shape = { k: "rec", props: [["n", { k: "num" }, false], ["tags", { k: "arr", el: { k: "str" } }, false]] };
  const wrong = [null, 1, [1], { n: "1", tags: [] }, { n: 1, tags: [2] }, { tags: [] }, { n: 1, tags: "a" }];
  const messages = wrong.map((v) => {
    try { cross(v, shape, "test_cross.p"); return `accepted ${JSON.stringify(v)}`; } catch (e) { return e instanceof TypeError ? e.message : `threw a ${e?.constructor?.name}: ${e}`; }
  });
  const bad = messages.filter((m) => !m.startsWith("p"));
  if (bad.length) throw new Error(bad.join("; "));
  return messages;
};
const _sstesterrrealm_0 = function _test_runtime_thrown_error_from_another_realm_keeps_its_message(DOMException,fnThrown,messageOf) {
  // an Error whose prototype is not this realm's Error.prototype stands for one from another realm
  const foreign = Object.setPrototypeOf(new Error("boom"), null);
  const bad = new Error("x");
  Object.defineProperty(bad, "message", { get() { throw new Error("getter"); } });
  const dom = new DOMException("m", "AbortError");
  const got = [fnThrown("f", " threw", foreign).message, messageOf(foreign), fnThrown("f", " threw", bad).message, fnThrown("f", " threw", new Error("boom")).message, fnThrown("f", " threw", dom).message, messageOf("s")];
  const want = ["f(...) threw: boom", "boom", "f(...) threw: an Error object", "f(...) threw: boom", "f(...) threw: m", "s"];
  if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`gave ${JSON.stringify(got)}`);
  return got;
};
const _sstestexit_0 = function _test_runtime_exit_checks_each_argument_of_a_call_from_another_language(exit,out) {
  const s = { k: "fn", ps: [{ k: "map", key: { k: "str" }, val: { k: "str" } }], ret: { k: "unknown" }, async: false };
  const f = (m) => m.size;
  const g = exit(f, s, "p10");
  let msg = null;
  try { g(1); } catch (e) { msg = e instanceof TypeError ? e.message : `not a TypeError: ${e}`; }
  if (msg !== "p10 argument 1: expected a Map, found number 1") throw new Error(`gave ${msg}`);
  if (g(new Map([["a", "b"]])) !== 1) throw new Error("a Map argument is refused");
  if (out.raw(g) !== f || out.raw(f) !== f || exit(f, s, "p10") !== g || exit(3, s, "x") !== 3) throw new Error("raw or identity");
  return msg;
};
const _sstestheld_0 = function _test_runtime_a_held_function_has_one_wrapper_per_holder(fnWrappers,cross) {
  // S11.6: a function read from a holder has its wrapper by holder, field and shape; fnWrappers keeps one per parameter, for a lone function
  const fn = { k: "fn", ps: [{ k: "num" }], ret: { k: "num" }, async: false }, fs = { k: "fn", ps: [{ k: "str" }], ret: { k: "num" }, async: false };
  const n0 = fnWrappers.size;
  for (let i = 0; i < 100; i++) cross(new Map([[`k${i}`, { f: (x) => x }]]), { k: "map", key: { k: "str" }, val: { k: "rec", props: [["f", fn, false]] } }, "t.m", "rt-held");
  cross(Array.from({ length: 50 }, () => ({ f: (x) => x })), { k: "arr", el: { k: "rec", props: [["f", fn, false]] } }, "t.a", "rt-held");
  const grew = fnWrappers.size - n0;
  // an untagged union: the member that fails after its function field does not take the slot of the one that fits
  const u = { k: "union", ts: [{ k: "rec", props: [["f", fs, false], ["a", { k: "num" }, false]] }, { k: "rec", props: [["f", fn, false], ["b", { k: "num" }, false]] }] };
  const raw = { f: (x) => x, b: 1 }, c1 = cross(raw, u, "t.u", "rt-held"), c2 = cross(raw, u, "t.u", "rt-held");
  const lone = (x) => x, l1 = cross(lone, fn, "t.l", "rt-held"), l2 = cross(lone, fn, "t.l", "rt-held");
  const bad = [grew !== 0 && `fnWrappers grew by ${grew}`, (c1 !== c2 || c1.f !== c2.f) && "the same object under a union gave a new copy or function", l1 !== l2 && "a lone function gave a new wrapper"].filter(Boolean);
  if (bad.length) throw new Error(bad.join("; "));
  return "100 Map crossings and an array of 50 add no entry to fnWrappers; the same object under an untagged union gives the same copy and function; a lone function delivered twice gives one wrapper";
};
const _sstestrecfn_0 = function _test_runtime_a_function_in_a_record_is_held_as_a_lone_crossed_one(cross,memo,madeFnIn,reachesFn,PUBLISHED,publishOut,sameCopy) {
  // S11.5, S11.9: each mechanism that meets a function treats the wrapper of a record's field as the wrapper of a lone function
  const fn = { k: "fn", ps: [{ k: "num" }], ret: { k: "num" }, async: false };
  const raw = { b: 10, scale(x) { return x * this.b; } };
  const lone = cross((x) => x, fn, "t.f", "rt-recfn"), rec = cross(raw, { k: "rec", props: [["scale", fn, false]] }, "t.r", "rt-recfn");
  const w = rec.scale, pair = (f) => [f(lone), f(w)];
  let calls = 0;
  const m = memo((x) => ++calls);
  const made = pair((f) => madeFnIn({ f }) === f), reach = pair((f) => reachesFn({ f }, new Set(), { hit: false }));
  const memoed = pair((f) => (m(f), m(f), calls));
  const before = pair((f) => PUBLISHED.has(f));
  publishOut({ a: lone }, "t1");
  publishOut(rec, "t2");
  const after = pair((f) => PUBLISHED.has(f));
  const again = cross(raw, { k: "rec", props: [["scale", fn, false]] }, "t.r", "rt-recfn");
  const pairs = { madeFnIn: made, reachesFn: reach, published: before, publishedAfter: after };
  const bad = [...Object.entries(pairs).filter(([, p]) => p[0] !== p[1]).map(([k, p]) => `${k} ${p}`), String(memoed) !== "2,4" && `memo ${memoed}`,
    (!Object.isFrozen(rec) || !Object.isFrozen(w)) && "not frozen", (again !== rec || !sameCopy(again, rec)) && "the same record again is not the same copy", w(2) !== 20 && "this"].filter(Boolean);
  if (bad.length) throw new Error(bad.join("; "));
  return `lone and field wrapper alike: ${Object.entries(pairs).map(([k, p]) => `${k} ${p[0]}`).join(", ")}, memo stores neither; the copy and the wrapper are frozen; the same record again is the same copy; the method sees its object as this`;
};
const _sstestjs_0 = function _test_runtime_js_shape_holds_a_value_by_identity(cross,deepFreeze,checkShape,memo,action,cast) {
  // a class instance stands for a Runtime module or a Variable
  class Mod { constructor() { this.n = 0; } }
  const m = new Mod(), o = { x: 1 };
  const rec = { k: "rec", props: [["n", { k: "num" }, false], ["h", { k: "js" }, false]] };
  const r = cross({ n: 1, h: o }, rec, "t.q");
  let msg = null;
  try { cross({ n: "1", h: o }, rec, "t.q"); } catch (e) { msg = e.message; }
  const fz = deepFreeze({ a: o, b: [m] });
  const d = { a: 1 };
  const out = checkShape(d, { k: "js" }, "f argument 1", true);
  let calls = 0, got = null;
  const f = memo((x) => { calls++; return 1; });
  f(o); f(o);
  action((x) => { got = x; })(r.h);
  const cst = cast({ b: [1] }, { k: "js" });
  const bad = [cross(m, { k: "js" }, "t.p") !== m && "identity", r.h !== o && "member identity", !Object.isFrozen(r) && "record not frozen",
    !Object.isFrozen(fz.b) && "deepFreeze did not run", Object.isFrozen(o) && "deepFreeze froze a plain object that crossed as Js", msg !== 'q.n: expected number, found string "1"' && `message ${msg}`,
    (out !== d || !Object.isFrozen(d)) && "SoundScript data out not frozen", calls !== 2 && "memo stored a Js key", (got !== o || Object.isFrozen(o)) && "action argument", !Object.isFrozen(cst.value.b) && "a cast to Js left SoundScript data unfrozen"].filter(Boolean);
  if (bad.length) throw new Error(bad.join("; "));
  return msg;
};
const _sstestjsview_0 = async function _test_runtime_js_view_write_is_frozen(EventTarget,viewRef,action,read) {
  // a view whose type is Js (S11.18): what the view holds is read by identity, unfrozen; what SoundScript writes is
  // frozen before the view gets it, so JavaScript cannot change it; a value that came from the view goes back unfrozen
  class Mod {}
  const m = new Mod(), el = new EventTarget(), data = { a: [1] };
  el.value = m;
  const h = viewRef(el, { k: "js" }, "test_js_view");
  const readNow = () => { let v; action(() => { v = read(h); })(); return v; };
  const committed = () => new Promise((r) => el.addEventListener("input", r, { once: true }));
  const first = readNow();
  let wait = committed();
  action(() => h.set(data))();
  await wait;
  try { el.value.a.push(2); } catch { /* frozen */ }
  const mine = [el.value === data, Object.isFrozen(data) && Object.isFrozen(data.a), data.a.length, readNow() === data];
  wait = committed();
  action(() => h.set(first))();
  await wait;
  const bad = [first !== m && "read identity", mine.join() !== "true,true,1,true" && `SoundScript data in the view: ${mine}`,
    (el.value !== m || Object.isFrozen(m)) && "a value from the view written back"].filter(Boolean);
  if (bad.length) throw new Error(bad.join("; "));
  return "a class instance read and written back by identity, unfrozen; SoundScript data frozen in the view";
};
const _sstestjsid_0 = function _test_runtime_js_crossing_compares_by_identity_and_reads_nothing(cross) {
  // S11.18: a Js value is equal only to itself. Two equal-shaped objects delivered one after the other through the same
  // parameter are both handed over, whole and as a record member; a Proxy whose every trap throws crosses untouched
  class Mod { constructor() { this.n = 1; } }
  const trap = () => { throw new Error("a trap ran"); };
  const traps = { get: trap, has: trap, ownKeys: trap, getOwnPropertyDescriptor: trap, getPrototypeOf: trap, set: trap, defineProperty: trap, isExtensible: trap, preventExtensions: trap };
  const rec = { k: "rec", props: [["h", { k: "js" }, false]] };
  const a = new Mod(), b = new Mod(), p1 = new Proxy({}, traps), p2 = new Proxy({}, traps);
  const got = [];
  for (const [path, v, pick] of [["t.whole", a, (x) => x], ["t.whole", b, (x) => x], ["t.member", { h: a }, (x) => x.h], ["t.member", { h: b }, (x) => x.h],
    ["t.proxy", p1, (x) => x], ["t.proxy", p2, (x) => x], ["t.pmember", { h: p1 }, (x) => x.h], ["t.pmember", { h: p2 }, (x) => x.h]]) {
    try { got.push(pick(cross(v, path.endsWith("member") ? rec : { k: "js" }, path, "test-js-id"))); } catch (e) { got.push(e.message); }
  }
  const want = [a, b, a, b, p1, p2, p1, p2];
  const bad = got.map((g, i) => (g === want[i] ? null : `${i}: ${typeof g === "string" ? g : "another object"}`)).filter(Boolean);
  if (bad.length) throw new Error(bad.join("; "));
  return "equal-shaped objects and Proxies cross by identity, whole and as a member; no trap ran";
};
const _ss424_0 = function _test_runtime_crossed_value_is_a_deep_frozen_copy(cross) {
  const shape = { k: "rec", props: [["xs", { k: "arr", el: { k: "rec", props: [["a", { k: "num" }, false]] } }, false]] };
  const given = { xs: [{ a: 1 }], extra: true };
  const got = cross(given, shape, "test_freeze.p");
  const frozen = Object.isFrozen(got) && Object.isFrozen(got.xs) && Object.isFrozen(got.xs[0]);
  const copied = got !== given && got.xs !== given.xs && got.xs[0] !== given.xs[0] && !Object.isFrozen(given);
  if (!frozen || !copied || "extra" in got || got.xs[0].a !== 1) throw new Error(`frozen ${frozen}, copied ${copied}, ${JSON.stringify(got)}`);
  return JSON.stringify(got);
};

export default function define(runtime, observer) {
  const main = runtime.module();
  const fileAttachments = new Map([].map((name) => {
    const module_name = "@tomlarkworthy/soundscript-runtime";
    const {status, mime, bytes} = window.lopecode.contentSync(module_name + "/" + encodeURIComponent(name));
    const blob_url = URL.createObjectURL(new Blob([bytes], { type: mime}));
    return [name, {url: blob_url, mimeType: mime}]
  }));
  main.builtin("FileAttachment", runtime.fileAttachments(name => fileAttachments.get(name)));
  const $def = (pid, name, deps, fn) => {
    main.variable(observer(name)).define(name, deps, fn).pid = pid;
  };
  $def("_ss0_0", null, ["md"], _ss0_0);
  $def("_ss1_0", null, ["md"], _ss1_0);
  $def("_ss2_0", "measureFlags", ["globalThis"], _ss2_0);
  $def("_ss3_0", null, ["md"], _ss3_0);
  $def("_ss4_0", "STATECELL", [], _ss4_0);
  $def("_ss5_0", "ACTION", [], _ss5_0);
  $def("_ss6_0", "REFHANDLE", [], _ss6_0);
  $def("_ss7_0", "actionNames", [], _ss7_0);
  $def("_ss8_0", "actionNamer", [], _ss8_0);
  $def("_ss9_0", "nameOf", ["actionNames","actionNamer"], _ss9_0);
  $def("_ss10_0", "rt_cells", ["emptyStore","evaluating","storeStep","records","viewEls","Event","computeAtEnd","isIdle","notInMemo","recordOf","seenValue","updateSees","nameOfHandle","noBodyFn","freezeAt","publishTap","storeHandleOf","readSees"], _ss10_0);
  $def("_ss429_0", "commitNow", ["rt_cells"], _ss429_0);
  $def("_ss427_0", "computeAtEnd", ["globalThis"], _ss427_0);
  $def("_ss11_0", "rt", ["rt_cells"], _ss11_0);
  $def("_ss12_0", "storeFeed", ["rt_cells"], _ss12_0);
  $def("_ss13_0", "idle", ["rt_cells"], _ss13_0);
  $def("_ss14_0", "write", ["rt_cells"], _ss14_0);
  $def("_ss15_0", "read", ["rt_cells"], _ss15_0);
  $def("_ss16_0", "records", [], _ss16_0);
  $def("_ss17_0", "over", [], _ss17_0);
  $def("_ss18_0", "viewEls", [], _ss18_0);
  $def("_ss19_0", "storeHandleOf", ["over"], _ss19_0);
  $def("_ss20_0", "recordOf", ["records","storeHandleOf"], _ss20_0);
  $def("_ss21_0", "nameOfHandle", ["REFHANDLE"], _ss21_0);
  $def("_ss22_0", "seenValue", ["viewEls","storeHandleOf"], _ss22_0);
  $def("_ss23_0", "state", ["STATECELL"], _ss23_0);
  $def("_ss24_0", "isStateCell", ["STATECELL"], _ss24_0);
  $def("_ss25_0", "isAction", ["ACTION"], _ss25_0);
  $def("_ss26_0", "isRefHandle", ["REFHANDLE"], _ss26_0);
  $def("_ss27_0", "publishTap", [], _ss27_0);
  $def("_ss28_0", "publishSeen", [], _ss28_0);
  $def("_ss29_0", "BODYFN", ["measureFlags"], _ss29_0);
  $def("_ss30_0", "noBodyFn", ["publishSeen","BODYFN","madeFnIn"], _ss30_0);
  $def("_ss31_0", "handleOf", ["EventTarget","REFHANDLE","write","seenValue","committedOf","recordOf"], _ss31_0);
  $def("_ss32_0", "madeStore", ["storeFeed","nameOfHandle","publishedAt"], _ss32_0);
  $def("_ss33_0", "ref", ["records","refPlan","rt","isStateCell","handleOf","madeStore"], _ss33_0);
  $def("_ss34_0", "views", [], _ss34_0);
  $def("_ss35_0", "viewHandle", ["views","handleOf","isRefHandle","over","viewEls","madeStore"], _ss35_0);
  $def("_ss36_0", "action", ["notInMemo","storeFeed","rt","nameOf","noBodyFn","freezeAt","ACTION","closure"], _ss36_0);
  $def("_ss37_0", "notInMemo_cells", ["memoNode","memoStep","publishSeen","deepFreeze","reachesFn","publishTap","closure"], _ss37_0);
  $def("_ss38_0", "notInMemo", ["notInMemo_cells"], _ss38_0);
  $def("_ss39_0", "memo", ["notInMemo_cells"], _ss39_0);
  $def("_ss40_0", "NEG0", [], _ss40_0);
  $def("_ss41_0", "memoNode", [], _ss41_0);
  $def("_ss42_0", "memoStep", ["memoNode","NEG0"], _ss42_0);
  $def("_ss43_0", "REACH_FN", [], _ss43_0);
  $def("_ssopaque_0", "OPAQUE", [], _ssopaque_0);
  $def("_ss44_0", "LEAF_PROTOS", [], _ss44_0);
  $def("_ss45_0", "reachesFn", ["OPAQUE","REACH_FN","LEAF_PROTOS"], _ss45_0);
  $def("_ss46_0", "snapshot", ["structuredClone"], _ss46_0);
  $def("_sserrortext_0", "errorText", [], _sserrortext_0);
  $def("_ss47_0", "messageOf", ["errorText"], _ss47_0);
  $def("_ss48_0", "protoOf", ["SsMap","SsSet"], _ss48_0);
  $def("_ss49_0", "equals", ["protoOf"], _ss49_0);
  $def("_ss50_0", null, ["md"], _ss50_0);
  $def("_ss51_0", "NMap", [], _ss51_0);
  $def("_ss52_0", "NSet", [], _ss52_0);
  $def("_ss53_0", "NURL", [], _ss53_0);
  $def("_ss54_0", "FROZEN", [], _ss54_0);
  $def("_ss55_0", "DONE", [], _ss55_0);
  $def("_ss56_0", "LENT", [], _ss56_0);
  $def("_ss57_0", "refuse", ["FROZEN"], _ss57_0);
  $def("_ss58_0", "MAPCOPY_ON", ["measureFlags"], _ss58_0);
  $def("_ss59_0", "nset", ["NMap"], _ss59_0);
  $def("_ss60_0", "nadd", ["NSet"], _ss60_0);
  $def("_ss61_0", "fillMap", ["nset"], _ss61_0);
  $def("_ss62_0", "SsMap", ["NMap","MAPCOPY_ON","fillMap","refuse"], _ss62_0);
  $def("_ss63_0", "SsSet", ["NSet","MAPCOPY_ON","nadd","refuse"], _ss63_0);
  $def("_ss64_0", "CAPS", [], _ss64_0);
  $def("_ss65_0", "MEASURE_ENV", ["measureFlags"], _ss65_0);
  $def("_ss66_0", "HOLES_ON", ["MEASURE_ENV"], _ss66_0);
  $def("_ss67_0", "REG_ON", ["MEASURE_ENV"], _ss67_0);
  $def("_ss68_0", "FREEZE_ON", ["MEASURE_ENV"], _ss68_0);
  $def("_ss69_0", "GUARD_ON", ["MEASURE_ENV"], _ss69_0);
  $def("_ss70_0", "HAND_ON", ["MEASURE_ENV"], _ss70_0);
  $def("_ss71_0", "capsOf", ["CAPS"], _ss71_0);
  $def("_ss72_0", "register", ["CAPS"], _ss72_0);
  $def("_ss73_0", "closure", ["REG_ON","register"], _ss73_0);
  $def("_ss74_0", "methods", ["REG_ON","register"], _ss74_0);
  $def("_ss75_0", "SsURL", ["NURL","refuse"], _ss75_0);
  $def("_ss76_0", "K_FN", [], _ss76_0);
  $def("_ss77_0", "K_ERROR", [], _ss77_0);
  $def("_ss78_0", "K_REGEXP", [], _ss78_0);
  $def("_ss79_0", "K_TYPED", [], _ss79_0);
  $def("_ss80_0", "K_BUFFER", [], _ss80_0);
  $def("_ss81_0", "K_SSURL", [], _ss81_0);
  $def("_ss82_0", "K_URL", [], _ss82_0);
  $def("_ss83_0", "K_PROMISE", [], _ss83_0);
  $def("_ss84_0", "K_ITER", [], _ss84_0);
  $def("_ss85_0", "K_RESP", [], _ss85_0);
  $def("_ss86_0", "TYPED_PROTOS", ["NSet"], _ss86_0);
  $def("_ss87_0", "ITER_PROTO", [], _ss87_0);
  $def("_ss88_0", "AITER_PROTO", [], _ss88_0);
  $def("_ss89_0", "RESP_PROTO", ["Response"], _ss89_0);
  $def("_ss90_0", "iterLike", [], _ss90_0);
  $def("_ss91_0", "COPIES", [], _ss91_0);
  $def("_ss92_0", "kindOf", ["OPAQUE","capsOf","SsMap","SsSet","NMap","NSet","TYPED_PROTOS","COPIES","K_TYPED","K_BUFFER","K_ERROR","K_REGEXP","SsURL","K_SSURL","NURL","K_URL","K_PROMISE","RESP_PROTO","HAND_ON","K_RESP","iterLike","ITER_PROTO","AITER_PROTO","K_ITER"], _ss92_0);
  $def("_ss93_0", "leaf", ["K_TYPED","K_BUFFER","K_URL","K_PROMISE"], _ss93_0);
  $def("_ss94_0", "KIND_NAME", ["K_TYPED","K_BUFFER","K_URL","K_PROMISE"], _ss94_0);
  $def("_ss95_0", "rethrow_cells", ["K_PROMISE","PUBLISHED","K_URL","SsURL","FROZEN","DONE","K_TYPED","COPIES","pathTo","K_ITER","ITER_MSG","K_RESP","RESP_MSG","PROMISE_MSG","FREEZE_ON","isObj","PROMISED","noThen","kindOf","leaf","NMap","fixed","eachKid","NSet","KIND_NAME","SsMap","SsSet","extraKeys","K_SSURL","HAND_ON"], _ss95_0);
  $def("_ss96_0", "rethrow", ["rethrow_cells"], _ss96_0);
  $def("_ss97_0", "refuseAt", ["rethrow_cells"], _ss97_0);
  $def("_ss98_0", "deepFreeze", ["rethrow_cells"], _ss98_0);
  $def("_ss99_0", "published", ["rethrow_cells"], _ss99_0);
  $def("_ss100_0", "handOver", ["rethrow_cells"], _ss100_0);
  $def("_ss101_0", "fixed", ["K_FN","K_ERROR"], _ss101_0);
  $def("_ss102_0", "isObj", [], _ss102_0);
  $def("_ss103_0", "noThen", [], _ss103_0);
  $def("_ss104_0", "ITER_MSG", [], _ss104_0);
  $def("_ss105_0", "RESP_MSG", [], _ss105_0);
  $def("_ss106_0", "PROMISE_MSG", [], _ss106_0);
  $def("_ss107_0", "pathTo", ["NSet","isObj","kindOf","K_ERROR","NMap","K_FN","eachKid"], _ss107_0);
  $def("_ss108_0", "PROMISED", [], _ss108_0);
  $def("_ss109_0", "extraKeys", [], _ss109_0);
  $def("_ss110_0", "eachKid", ["K_FN","capsOf","extraKeys","NMap","NSet","K_ERROR"], _ss110_0);
  $def("_ss111_0", "PUBLISHED", [], _ss111_0);
  $def("_ss112_0", "NOFN", [], _ss112_0);
  $def("_ss113_0", "freezeAt", ["handOver","deepFreeze"], _ss113_0);
  $def("_ss114_0", "publishedAt", ["handOver"], _ss114_0);
  $def("_ss115_0", "madeFnIn", ["FREEZE_ON","NSet","isObj","NOFN","OPAQUE","PUBLISHED","DONE","NMap"], _ss115_0);
  $def("_ss116_0", "yielded", ["LENT","handOver"], _ss116_0);
  $def("_ss117_0", "freeze", ["deepFreeze"], _ss117_0);
  $def("_ss118_0", "borrow", ["LENT"], _ss118_0);
  $def("_ss119_0", "publishOut", ["OPAQUE","HAND_ON","handOver","refuseAt","PROMISE_MSG","rethrow","PUBLISHED","ITER_MSG","yielded"], _ss119_0);
  $def("_ss120_0", "evaluating", [], _ss120_0);
  $def("_sscellruns_0", "cellRuns", [], _sscellruns_0);
  $def("_ss121_0", "underEval", ["evaluating"], _ss121_0);
  $def("_ss122_0", "guardSteps", ["underEval","cellRuns"], _ss122_0);
  $def("_ss123_0", "outRun", ["cellRuns","underEval","guardSteps"], _ss123_0);
  $def("_ss124_0", "leave", ["evaluating"], _ss124_0);
  $def("_ss125_0", "resume", ["evaluating"], _ss125_0);
  $def("_ss126_0", "guardAsync", ["cellRuns","leave","resume","GUARD_ON","evaluating","underEval"], _ss126_0);
  $def("_ss127_0", "badIndex", [], _ss127_0);
  $def("_ss128_0", "putAt", ["HOLES_ON","badIndex"], _ss128_0);
  $def("_ss129_0", "badLength", [], _ss129_0);
  $def("_ss130_0", "putLen", ["HOLES_ON","badLength"], _ss130_0);
  $def("_ss131_0", "opOf", [], _ss131_0);
  $def("_ss132_0", "holeWrites", ["putAt","opOf","putLen"], _ss132_0);
  $def("_ssguards_0", "GUARDS", [], _ssguards_0);
  $def("_ss133_0", "out", ["publishOut","outRun","GUARDS","guardAsync","holeWrites"], _ss133_0);
  $def("_ss134_0", null, ["md"], _ss134_0);
  $def("_ss135_0", "$ss$type$Shape", [], _ss135_0);
  $def("_ss136_0", "$ss$type$PointerLike", [], _ss136_0);
  $def("_ss137_0", "$ss$type$Ptr", [], _ss137_0);
  $def("_ss138_0", "$ss$type$Place", [], _ss138_0);
  $def("_ss139_0", "$ss$type$Data", [], _ss139_0);
  $def("_ss140_0", "mut", ["out"], _ss140_0);
  $def("_ss141_0", "want", ["out","closure"], _ss141_0);
  $def("_ss143_0", "flat", ["out","closure"], _ss143_0);
  $def("_ss144_0", "ptr", ["out"], _ss144_0);
  $def("_ss145_0", "DOM_EVENTS", ["out","ptr"], _ss145_0);
  $def("_ss146_0", "PROPS", ["SsSet","out"], _ss146_0);
  $def("_ss147_0", "isElem", ["out"], _ss147_0);
  $def("_ss148_0", "orderKeyed", ["out","closure"], _ss148_0);
  $def("_ss149_0", "rejected", ["out"], _ss149_0);
  $def("_ss150_0", "poolIndex", ["out"], _ss150_0);
  $def("_ss151_0", "poolSize", ["out"], _ss151_0);
  $def("_ss152_0", null, ["md"], _ss152_0);
  $def("_ss153_0", "$ss$type$EventsRecord", [], _ss153_0);
  $def("_ss154_0", "$ss$type$ListenerRecord", [], _ss154_0);
  $def("_ss155_0", "$ss$type$Delivery", [], _ss155_0);
  $def("_ss156_0", "$ss$type$OpenEvent", [], _ss156_0);
  $def("_ss157_0", "$ss$type$RunEvent", [], _ss157_0);
  $def("_ss158_0", "$ss$type$ListenEvent", [], _ss158_0);
  $def("_ss159_0", "$ss$type$ListenerInvalidated", [], _ss159_0);
  $def("_ss160_0", "$ss$type$Result", [], _ss160_0);
  $def("_ss161_0", "$ss$type$Failure", [], _ss161_0);
  $def("_ss162_0", "$ss$type$PlacedEvent", [], _ss162_0);
  $def("_ss163_0", "$ss$type$SweepEvent", [], _ss163_0);
  $def("_ss164_0", "$ss$type$DeliveryEvent", [], _ss164_0);
  $def("_ss165_0", "$ss$type$Effect", [], _ss165_0);
  $def("_ss166_0", "$ss$type$StepResult", [], _ss166_0);
  $def("_ss167_0", "$ss$type$Verdict", [], _ss167_0);
  $def("_ss168_0", "$ss$type$Handles", [], _ss168_0);
  $def("_ss169_0", "$ss$type$Listeners", [], _ss169_0);
  $def("_ss170_0", "$ss$type$Keys", [], _ss170_0);
  $def("_ss171_0", "$ss$type$Effects", [], _ss171_0);
  $def("_ss172_0", "$ss$type$Counters", [], _ss172_0);
  $def("_ss173_0", "emptyDelivery", ["SsMap","out"], _ss173_0);
  $def("_ss174_0", "newEventsRecord", ["out"], _ss174_0);
  $def("_ss175_0", "same", ["out","closure"], _ss175_0);
  $def("_ss176_0", "wantsValues", ["out"], _ss176_0);
  $def("_ss177_0", "isStaleResult", ["out"], _ss177_0);
  $def("_ss178_0", "needsNewGenerator", ["out","same"], _ss178_0);
  $def("_ss179_0", "parksOnInvalidation", ["out"], _ss179_0);
  $def("_ss180_0", "needsPlacing", ["out"], _ss180_0);
  $def("_ss181_0", "nextListener", ["out"], _ss181_0);
  $def("_ss182_0", "sweepVerdict", ["out"], _ss182_0);
  $def("_ss183_0", "nextBorn", ["out"], _ss183_0);
  $def("_ss184_0", "schedulePull", ["out","wantsValues"], _ss184_0);
  $def("_ss185_0", "stopGenerator", ["out"], _ss185_0);
  $def("_ss186_0", "queueValue", ["out"], _ss186_0);
  $def("_ss187_0", "failGenerator", ["out","isStaleResult"], _ss187_0);
  $def("_ss188_0", "detachListener", ["out","closure"], _ss188_0);
  $def("_ss189_0", "releaseHandle", ["out","stopGenerator","detachListener"], _ss189_0);
  $def("_ss190_0", "callNextListener", ["out","nextListener"], _ss190_0);
  $def("_ss191_0", "startNextValue", ["out","needsPlacing"], _ss191_0);
  $def("_ss192_0", "deliver", ["out","callNextListener","startNextValue"], _ss192_0);
  $def("_ss193_0", "onOpen", ["out","newEventsRecord"], _ss193_0);
  $def("_ss194_0", "onRun", ["out","needsNewGenerator","stopGenerator","detachListener"], _ss194_0);
  $def("_ss195_0", "onMade", ["out","schedulePull"], _ss195_0);
  $def("_ss196_0", "onEventsInvalidated", ["out"], _ss196_0);
  $def("_ss197_0", "onListen", ["out","newEventsRecord","detachListener","schedulePull"], _ss197_0);
  $def("_ss198_0", "onListenerInvalidated", ["out","parksOnInvalidation","detachListener"], _ss198_0);
  $def("_ss199_0", "onPull", ["out","schedulePull","isStaleResult","wantsValues"], _ss199_0);
  $def("_ss200_0", "onGot", ["out","queueValue"], _ss200_0);
  $def("_ss201_0", "onResolved", ["out","schedulePull","isStaleResult","queueValue"], _ss201_0);
  $def("_ss202_0", "onAwaiting", ["out"], _ss202_0);
  $def("_ss203_0", "onRejected", ["out","failGenerator"], _ss203_0);
  $def("_ss204_0", "onPlaced", ["out","deliver"], _ss204_0);
  $def("_ss205_0", "onPlaceFailed", ["out"], _ss205_0);
  $def("_ss206_0", "onOrderChanged", ["out"], _ss206_0);
  $def("_ss207_0", "onReleaseAction", ["out","detachListener"], _ss207_0);
  $def("_ss208_0", "onSweep", ["SsSet","out","sweepVerdict","nextBorn","detachListener","releaseHandle"], _ss208_0);
  $def("_ss209_0", "dispatch", ["out","onOpen","onRun","onMade","onEventsInvalidated","onListen","onListenerInvalidated","onPull","onGot","onResolved","onAwaiting","failGenerator","onRejected","schedulePull","deliver","onPlaced","onPlaceFailed","onOrderChanged","detachListener","releaseHandle","onReleaseAction","onSweep"], _ss209_0);
  $def("_ss210_0", "step", ["SsMap","out","dispatch"], _ss210_0);
  $def("_ss211_0", "handleAtKey", ["out"], _ss211_0);
  $def("_ss212_0", "sweepCandidates", ["out"], _ss212_0);
  $def("_ss213_0", "liveEventsCount", ["out"], _ss213_0);
  $def("_ss214_0", "runningCount", ["out","closure"], _ss214_0);
  $def("_ss215_0", "pullingCount", ["out","closure","wantsValues"], _ss215_0);
  $def("_ss216_0", null, ["md"], _ss216_0);
  $def("_ss217_0", "$ss$type$StoreRun", [], _ss217_0);
  $def("_ss218_0", "$ss$type$StoreRecord", [], _ss218_0);
  $def("_ss219_0", "$ss$type$Pending", [], _ss219_0);
  $def("_ss220_0", "$ss$type$Writes", [], _ss220_0);
  $def("_ss221_0", "$ss$type$StoreState", [], _ss221_0);
  $def("_ss222_0", "$ss$type$StoreEvent", [], _ss222_0);
  $def("_ss223_0", "$ss$type$StoreEffect", [], _ss223_0);
  $def("_ss224_0", "$ss$type$StoreStep", [], _ss224_0);
  $def("_ss225_0", "$ss$type$Seen", [], _ss225_0);
  $def("_ss226_0", "$ss$type$Owner", [], _ss226_0);
  $def("_ss227_0", "$ss$type$RefPlan", [], _ss227_0);
  $def("_ss228_0", "emptyStore", ["SsMap","out"], _ss228_0);
  $def("_ss229_0", "isIdle", ["out"], _ss229_0);
  $def("_ss230_0", "ownerOf", ["out"], _ss230_0);
  $def("_ss231_0", "writeTarget", ["out","ownerOf"], _ss231_0);
  $def("_ss232_0", "committedOf", ["out"], _ss232_0);
  $def("_ss233_0", "currentOf", ["out","committedOf"], _ss233_0);
  $def("_ss234_0", "updateSees", ["out","writeTarget","currentOf"], _ss234_0);
  $def("_ss235_0", "readSees", ["out","ownerOf","currentOf"], _ss235_0);
  $def("_ss236_0", "refPlan", ["out","same"], _ss236_0);
  $def("_ss237_0", "enterCall", ["SsMap","out"], _ss237_0);
  $def("_ss238_0", "mergeWrites", ["SsMap","out"], _ss238_0);
  $def("_ss239_0", "exitCall", ["out","mergeWrites"], _ss239_0);
  $def("_ss240_0", "writeInCall", ["SsMap","out","writeTarget"], _ss240_0);
  $def("_ss241_0", "makeStore", ["out"], _ss241_0);
  $def("_ss242_0", "commitReady", ["SsMap","out"], _ss242_0);
  $def("_ss243_0", "resetStore", ["out","emptyStore"], _ss243_0);
  $def("_ss244_0", "storeStep", ["out","enterCall","exitCall","writeInCall","makeStore","commitReady","resetStore"], _ss244_0);
  $def("_ss245_0", null, ["md"], _ss245_0);
  $def("_ss246_0", "$ss$type$Key", [], _ss246_0);
  $def("_ss247_0", "$ss$type$PropValue", [], _ss247_0);
  $def("_ss248_0", "$ss$type$Props", [], _ss248_0);
  $def("_ss249_0", "$ss$type$Kid", [], _ss249_0);
  $def("_ss250_0", "$ss$type$Drawn", [], _ss250_0);
  $def("_ss251_0", "$ss$type$PropOp", [], _ss251_0);
  $def("_ss252_0", "$ss$type$ChildOp", [], _ss252_0);
  $def("_ss253_0", "drawnTag", ["out","RENDER_DENY"], _ss253_0);
  $def("_ssrenderdeny_0", "$ss$type$RenderDeny", [], _ssrenderdeny_0);
  $def("_ssrenderdeny_1", "RENDER_DENY", ["out"], _ssrenderdeny_1);
  $def("_ssattrrefused_0", "attrRefused", ["out","RENDER_DENY"], _ssattrrefused_0);
  $def("_ss254_0", "eventOf", ["SsMap","out","closure","DOM_EVENTS"], _ss254_0);
  $def("_ss255_0", "removesAttribute", ["out"], _ss255_0);
  $def("_ss256_0", "propGone", ["out","eventOf","PROPS"], _ss256_0);
  $def("_ss257_0", "sameAttribute", ["out"], _ss257_0);
  $def("_ss258_0", "propSet", ["out","eventOf","PROPS","removesAttribute","propGone","sameAttribute","attrRefused"], _ss258_0);
  $def("_ss259_0", "propOps", ["SsMap","SsSet","out","closure","propSet","propGone"], _ss259_0);
  $def("_ss260_0", "slotId", ["out"], _ss260_0);
  $def("_ss261_0", "keyedIds", ["out","slotId"], _ss261_0);
  $def("_ss262_0", "drawnId", ["out","slotId"], _ss262_0);
  $def("_ss263_0", "matchKeyed", ["SsMap","out"], _ss263_0);
  $def("_ss264_0", "keptByKey", ["SsSet","out","closure"], _ss264_0);
  $def("_ss265_0", "mustPlace", ["SsMap","out"], _ss265_0);
  $def("_ss266_0", "keyedOps", ["SsSet","out","closure","drawnId","matchKeyed","keptByKey","mustPlace"], _ss266_0);
  $def("_ss267_0", "keepsNode", ["out"], _ss267_0);
  $def("_ss268_0", "childAt", ["out","keepsNode"], _ss268_0);
  $def("_ss269_0", "positionalOps", ["out","closure","childAt"], _ss269_0);
  $def("_ss270_0", "childOps", ["out","keyedIds","keyedOps","positionalOps"], _ss270_0);
  $def("_ss271_0", null, ["md"], _ss271_0);
  $def("_ss272_0", "$ss$type$ValueSeen", [], _ss272_0);
  $def("_ss273_0", "$ss$type$UnionShape", [], _ss273_0);
  $def("_ss274_0", "$ss$type$Dispatch", [], _ss274_0);
  $def("_ss275_0", "$ss$type$FnShape", [], _ss275_0);
  $def("_ss276_0", "$ss$type$FnPlan", [], _ss276_0);
  $def("_ss277_0", "describeSeen", ["out"], _ss277_0);
  $def("_ss278_0", "mismatchText", ["out","want"], _ss278_0);
  $def("_ss279_0", "trimPath", ["out"], _ss279_0);
  $def("_ss280_0", "resolveRef", ["out"], _ss280_0);
  $def("_ss281_0", "tagTable", ["SsMap","out","closure"], _ss281_0);
  $def("_ss282_0", "tagDispatch", ["out","closure","resolveRef","tagTable"], _ss282_0);
  $def("_ss283_0", "memberKinds", ["SsSet","out","closure"], _ss283_0);
  $def("_ss284_0", "memberTakes", ["out","closure","memberKinds"], _ss284_0);
  $def("_ss285_0", "soleMembers", ["out","closure","memberKinds"], _ss285_0);
  $def("_ss286_0", "isSoleMiss", ["out"], _ss286_0);
  $def("_ss287_0", "fnPlan", ["out","closure"], _ss287_0);
  $def("_ss288_0", "thrownText", ["out"], _ss288_0);
  $def("_ss289_0", "primFits", ["out"], _ss289_0);
  $def("_ss290_0", "propStep", ["out"], _ss290_0);
  $def("_ss291_0", "elemShape", ["out"], _ss291_0);
  $def("_ss292_0", "triesMember", ["out"], _ss292_0);
  $def("_ss293_0", "unionMiss", ["out"], _ss293_0);
  $def("_ss294_0", null, ["md"], _ss294_0);
  $def("_ss295_0", "seen", [], _ss295_0);
  $def("_ss296_0", "describe", ["describeSeen","seen"], _ss296_0);
  $def("_ss297_0", "plain", [], _ss297_0);
  $def("_ss298_0", "Mismatch", ["mismatchText"], _ss298_0);
  $def("_ss299_0", "Cycle", ["Mismatch"], _ss299_0);
  $def("_ss300_0", "mismatch", ["Mismatch","describe"], _ss300_0);
  $def("_ss301_0", "dispatches", [], _ss301_0);
  $def("_ss302_0", "dispatchOf", ["dispatches","tagDispatch"], _ss302_0);
  $def("_ss303_0", "shapeKeys", [], _ss303_0);
  $def("_ss304_0", "shapeKey", ["shapeKeys"], _ss304_0);
  $def("_ss305_0", "WAIT", [], _ss305_0);
  $def("_ss306_0", "copyFrame", [], _ss306_0);
  $def("_ss307_0", "copy", ["copyEnter","copyResume","Mismatch","copyUnwind"], _ss307_0);
  $def("_sscopyjs_0", "copyJs", ["OPAQUE","deepFreeze"], _sscopyjs_0);
  $def("_ss308_0", "copyEnter_cells", ["primFits","mismatch","copyJs","copyOpen","plain","entriesOf","WAIT","Cycle","dispatchOf","valueKind","takesOf","triesMember","copyFrame","Mismatch","soleMiss","unionMiss"], _ss308_0);
  $def("_ss309_0", "copyEnter", ["copyEnter_cells"], _ss309_0);
  $def("_ss310_0", "copyUnion", ["copyEnter_cells"], _ss310_0);
  $def("_ss311_0", "copyOpen", ["Cycle","shapeKey","SsMap","SsSet","copyFrame","WAIT"], _ss311_0);
  $def("_ss312_0", "valueKind", [], _ss312_0);
  $def("_ss425_0", "entriesOf", ["NMap","SsMap","NSet","SsSet"], _ss425_0);
  $def("_ss313_0", "takes", [], _ss313_0);
  $def("_ss314_0", "takesOf", ["takes","memberTakes"], _ss314_0);
  $def("_ss315_0", "soles", [], _ss315_0);
  $def("_ss316_0", "soleOf", ["soles","soleMembers"], _ss316_0);
  $def("_ss317_0", "soleMiss", ["isSoleMiss","dispatchOf","soleOf","valueKind"], _ss317_0);
  $def("_ss318_0", "put", [], _ss318_0);
  $def("_ss426_0", "keyText", [], _ss426_0);
  $def("_ss319_0", "copyResume", ["put","propStep","Mismatch","copyEnter","WAIT","nadd","nset","keyText","elemShape","FROZEN","shapeKey"], _ss319_0);
  $def("_ss320_0", "copyUnwind", ["copyUnion","Cycle","soleMiss","Mismatch"], _ss320_0);
  $def("_ss321_0", "refusal", ["mismatchText","trimPath"], _ss321_0);
  $def("_ss322_0", "newRun", [], _ss322_0);
  $def("_ss323_0", "sameCopy", ["OPAQUE","SsMap","SsSet"], _ss323_0);
  $def("_ss324_0", "last", [], _ss324_0);
  $def("_ss325_0", "crossings", [], _ss325_0);
  $def("_ss326_0", "cross", ["crossFn","newRun","copy","Mismatch","refusal","crossings","last","sameCopy"], _ss326_0);
  $def("_ss327_0", "checkShape", ["newRun","copy","Mismatch","refusal"], _ss327_0);
  $def("_ss328_0", "cast", ["newRun","copy","Mismatch","trimPath","refusal","errorText"], _ss328_0);
  $def("_ss329_0", "fnWrappers", [], _ss329_0);
  $def("_ss330_0", "fnThrown", ["errorText","describe","thrownText"], _ss330_0);
  $def("_ss331_0", "fnResult", ["newRun","copy","Mismatch","refusal","fnThrown"], _ss331_0);
  $def("_ssheldwrappers_0", "heldWrappers", [], _ssheldwrappers_0);
  $def("_ss332_0", "crossFn", ["mismatchText","describe","fnWrappers","heldWrappers","fnPlan","checkShape","fnThrown","fnResult"], _ss332_0);
  $def("_ssexit_0", "exit", ["fnPlan","checkShape","PUBLISHED","GUARDS"], _ssexit_0);
  $def("_ss333_0", null, ["md"], _ss333_0);
  $def("_ss334_0", "elementsMade", [], _ss334_0);
  $def("_ss335_0", "isElement", ["elementsMade"], _ss335_0);
  $def("_ss336_0", "madeByH", ["elementsMade"], _ss336_0);
  $def("_ss337_0", "h", ["madeByH","flat"], _ss337_0);
  $def("_ss338_0", null, ["md"], _ss338_0);
  $def("_ss339_0", "asText", [], _ss339_0);
  $def("_ss340_0", "keyOf", ["asText"], _ss340_0);
  $def("_ss341_0", "kidOf", ["isElement","keyOf","asText"], _ss341_0);
  $def("_ss342_0", "drawnOf", ["keyOf"], _ss342_0);
  $def("_ss343_0", "create_cells", ["isElement","asText","drawnTag","childOps","drawnOf","kidOf","propOps","applyProp"], _ss343_0);
  $def("_ss344_0", "create", ["create_cells"], _ss344_0);
  $def("_ss345_0", "patch", ["create_cells"], _ss345_0);
  $def("_ss346_0", "applyProp", ["DOM_EVENTS","commitNow"], _ss346_0);
  $def("_ss347_0", null, ["md"], _ss347_0);
  $def("_ss348_0", "guard", ["rt"], _ss348_0);
  $def("_ss349_0", "EVENTS", [], _ss349_0);
  $def("_ss350_0", "LISTENER", [], _ss350_0);
  $def("_ss351_0", "feed_cells", ["emptyDelivery","feedSeen","step","scheduler","generators","yielded","guard","listenerObjects","nameOf","orderKeyed","handleObjects","idleOf","runningCount","handleIds","liveEventsCount","pullingCount","handleAtKey","EVENTS","idFor","madeHandles","cellRuns","sweepCandidates","owners","madeIn"], _ss351_0);
  $def("_ss352_0", "feed", ["feed_cells"], _ss352_0);
  $def("_ss353_0", "running", ["feed_cells"], _ss353_0);
  $def("_ss354_0", "liveEvents", ["feed_cells"], _ss354_0);
  $def("_ss355_0", "pulling", ["feed_cells"], _ss355_0);
  $def("_ss356_0", "events", ["feed_cells"], _ss356_0);
  $def("_ss357_0", "setListenerOrder", ["feed_cells"], _ss357_0);
  $def("_ss358_0", "listenerOrderChanged", ["feed_cells"], _ss358_0);
  $def("_ss359_0", "sweep", ["feed_cells"], _ss359_0);
  $def("_ss360_0", "idFor_cells", ["idOf"], _ss360_0);
  $def("_ss361_0", "idFor", ["idFor_cells"], _ss361_0);
  $def("_ss362_0", "idOf", [], _ss362_0);
  $def("_ss363_0", "handleObjects", [], _ss363_0);
  $def("_ss364_0", "listenerObjects", [], _ss364_0);
  $def("_ss365_0", "generators", [], _ss365_0);
  $def("_ss366_0", "madeHandles", [], _ss366_0);
  $def("_ss367_0", "scheduler", [], _ss367_0);
  $def("_ss368_0", "feedSeen", [], _ss368_0);
  $def("_ss369_0", "handleIds", ["madeHandles","idFor"], _ss369_0);
  $def("_ss370_0", "isEvents", ["madeHandles"], _ss370_0);
  $def("_ss371_0", "isListener", ["LISTENER"], _ss371_0);
  $def("_ss372_0", "on", ["LISTENER"], _ss372_0);
  $def("_ss373_0", "listen", ["isListener","isEvents","idFor","listenerObjects","handleObjects","feed"], _ss373_0);
  $def("_ss374_0", "release", ["isListener","feed","idFor","isEvents","isAction"], _ss374_0);
  $def("_ss375_0", "VARIABLE", [], _ss375_0);
  $def("_ss376_0", "variable", ["VARIABLE"], _ss376_0);
  $def("_ss377_0", "isVariable", ["VARIABLE"], _ss377_0);
  $def("_ss378_0", "owners", [], _ss378_0);
  $def("_ssmadein_0", "madeIn", [], _ssmadein_0);
  $def("_ss379_0", "idleOf", [], _ss379_0);
  $def("_ss380_0", "member", ["events","owners","madeIn","cellRuns","idleOf","idFor"], _ss380_0);
  $def("_ss381_0", null, ["md"], _ss381_0);
  $def("_ss382_0", "engineMain", ["globalThis","structuredClone"], _ss382_0);
  $def("_ss383_0", "tagOf", [], _ss383_0);
  $def("_ss384_0", "KEEP_TAGS", [], _ss384_0);
  $def("_ss385_0", "freezeDeep", ["KEEP_TAGS","tagOf"], _ss385_0);
  $def("_ss386_0", "transportKey_cells", [], _ss386_0);
  $def("_ss387_0", "transportKey", ["transportKey_cells"], _ss387_0);
  $def("_ss388_0", "engineOf_cells", ["transportKey","importsOf","transport","engineIds","engineIdOf","keepEdits"], _ss388_0);
  $def("_ss389_0", "engineOf", ["engineOf_cells"], _ss389_0);
  $def("_ss390_0", "transport", ["transportKey","engineMain","freezeDeep","MessageChannel","globalThis"], _ss390_0);
  $def("_ss391_0", "importsOf", [], _ss391_0);
  $def("_ss392_0", "keepEdits", [], _ss392_0);
  $def("_ss393_0", "engineIds", [], _ss393_0);
  $def("_ss394_0", "engineIdOf", ["engineIds"], _ss394_0);
  $def("_ss395_0", null, ["md"], _ss395_0);
  $def("_ss396_0", "engineServices", [], _ss396_0);
  $def("_ss397_0", "liveEngines", [], _ss397_0);
  $def("_ss398_0", "editLog", [], _ss398_0);
  $def("_ss399_0", "noEngine", [], _ss399_0);
  $def("_ss400_0", "engineFor", ["noEngine","engineOf","editLog","liveEngines"], _ss400_0);
  $def("_ss401_0", "hereEngine", ["engineFor","engineServices","invalidation"], _ss401_0);
  $def("_ss402_0", "workerEngine", ["engineFor","engineServices","invalidation"], _ss402_0);
  $def("_ss403_0", "poolSizeOf", ["globalThis"], _ss403_0);
  $def("_ss404_0", "poolFor_cells", ["poolSizeOf","noEngine","engineOf","editLog","liveEngines","mergeOf","poolInsts","pools"], _ss404_0);
  $def("_ss405_0", "poolFor", ["poolFor_cells"], _ss405_0);
  $def("_ss406_0", "pools", [], _ss406_0);
  $def("_ss407_0", "poolInsts", [], _ss407_0);
  $def("_ss408_0", "mergeOf", [], _ss408_0);
  $def("_ss409_0", "poolReplacing_cells", ["pools","poolFor"], _ss409_0);
  $def("_ss410_0", "poolReplacing", ["poolReplacing_cells"], _ss410_0);
  $def("_ss411_0", "poolEngine", ["poolReplacing","engineServices"], _ss411_0);
  $def("_ss412_0", "forwardEdit", ["keepEdits","editLog","liveEngines"], _ss412_0);
  $def("_ss413_0", null, ["md"], _ss413_0);
  $def("_ss414_0", "incrOn", ["measureFlags"], _ss414_0);
  $def("_ss415_0", "kept", [], _ss415_0);
  $def("_ss416_0", "partTrees", ["kept"], _ss416_0);
  $def("_ss417_0", "viewRef", ["checkShape","isRefHandle","viewHandle"], _ss417_0);
  $def("_ss418_0", "joinCells", [], _ss418_0);
  $def("_ss419_0", "mount", ["keepsNode","drawnOf","kidOf","patch","create"], _ss419_0);
  $def("_ss420_0", null, ["md"], _ss420_0);
  $def("_ss421_0", "test_runtime_action_commits_a_write", ["ref","state","Generators","action"], _ss421_0);
  $def("_ss422_0", "test_runtime_a_write_after_the_call_throws", ["ref","state","Generators","action"], _ss422_0);
  $def("_ss428_0", "test_runtime_view_updated_by_the_end_of_the_event", ["globalThis","ref","state","action","h","mount","Event","idle"], _ss428_0);
  $def("_ss423_0", "test_runtime_cross_rejects_wrong_shapes", ["cross"], _ss423_0);
  $def("_ss424_0", "test_runtime_crossed_value_is_a_deep_frozen_copy", ["cross"], _ss424_0);
  $def("_sstestjsid_0", "test_runtime_js_crossing_compares_by_identity_and_reads_nothing", ["cross"], _sstestjsid_0);
  $def("_sstestjsview_0", "test_runtime_js_view_write_is_frozen", ["EventTarget","viewRef","action","read"], _sstestjsview_0);
  $def("_sstestheld_0", "test_runtime_a_held_function_has_one_wrapper_per_holder", ["fnWrappers","cross"], _sstestheld_0);
  $def("_sstestrecfn_0", "test_runtime_a_function_in_a_record_is_held_as_a_lone_crossed_one", ["cross","memo","madeFnIn","reachesFn","PUBLISHED","publishOut","sameCopy"], _sstestrecfn_0);
  $def("_sstestjs_0", "test_runtime_js_shape_holds_a_value_by_identity", ["cross","deepFreeze","checkShape","memo","action","cast"], _sstestjs_0);
  $def("_sstestexit_0", "test_runtime_exit_checks_each_argument_of_a_call_from_another_language", ["exit","out"], _sstestexit_0);
  $def("_sstesterrrealm_0", "test_runtime_thrown_error_from_another_realm_keeps_its_message", ["DOMException","fnThrown","messageOf"], _sstesterrrealm_0);
  return main;
}