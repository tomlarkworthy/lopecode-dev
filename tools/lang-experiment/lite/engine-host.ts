// Engines, stage 3 (.design/engines.md): the run time of engine.instantiate("<module>", { cell: variable }) and
// on(inst.cell, action), a prototype. Two parts:
// - engineMain, the instance side. It is one function whose text runs in a worker, as ss_lintPortMain's does, or on
//   this thread for the "here" engine, with the same messages. It loads the Observable Runtime and the modules from
//   their text, each import of a module rewritten on the AST to read the text it was given, and makes one Runtime per
//   instance. Only the cells something observes compute there.
// - engineOf, the page side: the value of an engine cell (hereEngine, workerEngine). instantiate gives an Instance whose members
//   are events handles (browser/cells.ts member), so on(inst.cell, action) is an ordinary listener (S7.4). Each
//   Variable input is a live edge: a page variable that observes the cell and feeds each value to the instance.
// The two engines differ only in how a message travels: a worker's postMessage, or a MessageChannel on this thread.
// Values are deep-frozen when they arrive, in both. The page sends a module's text once, with the first start or
// edit whose import closure holds it.

export type EngineKind = "here" | "worker";
export type EngineSources = {
  runtime: string; // the Observable Runtime, one ESM text
  modules: [string, string][]; // [module name, exporter-format text]: each module the page has
  capsModule: string; // the page-only module whose capability cells an instance gets from the host instead
  contents?: [string, { status: number; mime?: string; bytes?: Uint8Array }][]; // attachments by id, where the page's window.lopecode is not
  names: { state: string; ref: string }; // the input names of state and ref in compiled cells (inject over a state cell)
  // stage 6: the page's measurement switches (flags.ts measureFlags) and the module that defines that cell; each
  // instance gets this record in place of the cell, so no cell of an instance reads globalThis
  flags?: Readonly<Record<string, string>>;
  flagsModule?: string;
};
type Msg = Record<string, any>;
// one definition of an edit: a cell's variable, a deleted variable, or an import of a cell of another module
export type EditDef =
  | { module: string; name: string; inputs: string[]; definition: string }
  | { module: string; name: string; delete: true }
  | { module: string; import: { local: string; from: string; remote: string } };

// The instance side. It takes nothing from outside its parameters, so its text is the worker's script.
export function engineMain(send: (m: Msg) => void, receive: (f: (m: Msg) => void) => void, hookKey: string) {
  const load = new Function("u", ["return im", "port(u)"].join(""));
  const blobUrl = (s: string) => URL.createObjectURL(new Blob([s], { type: "text/javascript" }));
  const g = globalThis as any;
  let flags: Readonly<Record<string, string>> = Object.freeze({}), flagsModule = "";
  // pool: cells of the runtime module this engine's instances take in place of the module's own (poolIndex, poolSize)
  let given: Readonly<Record<string, unknown>> = Object.freeze({});
  let R: any = null, capsName = "", Generators: any = null, names: { state: string; ref: string } = { state: "", ref: "" };
  const urls = new Map<string, string>(), loaded = new Map<string, Promise<any>>();
  const instances = new Map<number, any>();
  // delta-2: a typed array or an ArrayBuffer, and each container that reaches one, is left as the structured clone
  // made it, a copy of the sender's: SoundScript's publish freeze (deepFreeze) copies the array and freezes the copy
  // (S4.6), which it cannot do inside a frozen container. Nothing is transferred: each sent value is a cell's value,
  // which the sender keeps
  const freezeDeep = (v: any): any => { const holds = (x: any): boolean => { if (!x || typeof x !== "object") return false; if (ArrayBuffer.isView(x) || x instanceof ArrayBuffer) return true; if (Object.isFrozen(x)) return false; let h = false; for (const k of Reflect.ownKeys(x)) h = holds(x[k]) || h; if (!h) Object.freeze(x); return h; }; holds(v); return v; };
  // a value that cannot be cloned is the cell's error at the page
  const sendValue = (id: number, oid: number, value: unknown) => {
    try { send({ t: "value", id, oid, value }); } catch (e) { send({ t: "error", id, oid, error: `its value cannot be sent to the page: ${String(e)}` }); }
  };
  // the capability cells an instance takes from the page's core: here the instance's own
  const capsDefine = (inst: any) => function define(runtime: any) {
    const main = runtime.module();
    main.define("ss_now", [], () => () => performance.now());
    main.define("ss_random", [], () => Math.random);
    main.define("ss_log", [], () => (...args: unknown[]) => { inst.logs.push(args.map(String).join(" ")); });
    main.define("ss_fetch", [], () => globalThis.fetch.bind(globalThis));
    return main;
  };
  const defineOf = async (name: string) => {
    if (!urls.has(name)) throw new Error(`the engine has no module ${name}`);
    if (!loaded.has(name)) loaded.set(name, load(urls.get(name)));
    return (await loaded.get(name)).default;
  };
  // a module's text comes with its imports already read through the hook (the page rewrote them, engineOf), or as
  // it is with the names of the modules it imports (the page's Runtime gave them, PageHooks importsOf): then each
  // module variable of it is defined here as this instance's module of that name, so its import(...) never runs
  const importsOfText = new Map<string, readonly string[]>();
  const addModules = (list: [string, string, (readonly string[] | null)?][] = []) => { for (const [name, s, imports] of list) if (!urls.has(name)) { urls.set(name, blobUrl(s)); if (imports) importsOfText.set(name, imports); } };
  // a module of the instance's Runtime by name: the same define gives the same module, the one its importers reach.
  // Its import of the page's capability module is this instance's own (as rt.ts loadFrom links modules)
  const modOf = async (inst: any, name: string) => {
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
  // the variables an injected cell replaces: the cell, and for a state cell its viewof too
  const injected = (inst: any, module: string, name: string) => module === inst.module && (inst.inject.has(name) || (name.startsWith("viewof ") && inst.inject.get(name.slice(7))?.state));
  // an edit's definitions, in one step (S8.3): every module it needs loaded first, then made, then defined
  // a definition of a module the instance does not have is not for it; an import's module joins the instance
  // until no import adds a module: a module an import adds can be the importer of another import of the same defs
  const prepare = async (inst: any, defs: Msg[]) => {
    for (let grew = true; grew; ) {
      grew = false;
      for (const d of defs) if (d.import && inst.mods.has(d.module) && d.import.from !== capsName && !inst.mods.has(d.import.from)) { await modOf(inst, d.import.from); grew = true; }
    }
  };
  const defineIn = (inst: any, defs: Msg[]) => {
    const made = defs.map((d) => (d.definition ? { ...d, fn: (0, eval)(`(${d.definition})`) } : d));
    for (const d of made) {
      const m = inst.mods.get(d.module);
      if (!m) continue;
      const name = d.import ? d.import.local : d.name;
      if (injected(inst, d.module, name)) continue;
      if (d.module === flagsModule && (name === "measureFlags" || Object.hasOwn(given, name))) continue; // the page's record and the pool's cells stay
      if (d.delete) { try { m.redefine(name, [], () => {}).delete(); } catch {} continue; }
      if (d.import) {
        const from = d.import.from === capsName ? inst.capsMod : inst.mods.get(d.import.from);
        // the same import again (an edit's imports of runtime cells) is kept: defined again, every reader computes again
        const v = m._scope.get(name);
        if (v && v._inputs.length === 1 && v._inputs[0]._module === from && v._inputs[0]._name === d.import.remote) continue;
        try { m.redefine(name, [], () => {}).import(d.import.remote, name, from); } catch { m.import(d.import.remote, name, from); }
        continue;
      }
      try { m.redefine(d.name, d.inputs, d.fn); } catch { m.variable().define(d.name, d.inputs, d.fn); }
    }
  };
  const boot = async (m: Msg) => {
    R = await load(blobUrl(m.runtime));
    // stage 6: the stdlib's Generators.input as a function of its own: a view's value, then
    // its value at each of its input events
    Generators = { input: inputOf };
    capsName = m.capsModule;
    names = m.names;
    flags = Object.freeze({ ...(m.flags ?? {}) });
    flagsModule = m.flagsModule ?? "";
    given = Object.freeze({ ...(m.given ?? {}) });
    // a module's attachments are read through window.lopecode.contentSync, as on the page; in a worker, from those sent
    const contents = new Map(m.contents ?? []);
    if (contents.size && !g.window?.lopecode) g.window = { ...(g.window ?? {}), lopecode: { contentSync: (id: string) => contents.get(id) ?? { status: 404 } } };
    // the import hook gives the define function; the module's own runtime.module(...) makes it in that Runtime
    g[hookKey] = async (spec: string) => {
      const name = spec.slice(1).replace(/\.js(\?.*)?$/, "");
      if (name === capsName) throw new Error(`${name} is the page's; an instance takes its capabilities from the engine`);
      return { default: await defineOf(name) };
    };
  };
  // an injected cell's mailbox: a generator, so a later redefinition is not held by a pending promise (Runtime 6).
  // It yields every fed value in order. A fed error puts the cell in error; the next value takes it out
  const inputOf = (el: any) => {
    const q: unknown[] = [];
    let wake: ((v: unknown) => void) | null = null;
    const put = (v: unknown) => { if (wake) { const w = wake; wake = null; w(v); } else q.push(v); };
    const on = () => put(el.value);
    el.addEventListener("input", on);
    if (el.value !== undefined) put(el.value);
    return { next: () => ({ done: false, value: q.length ? Promise.resolve(q.shift()) : new Promise((r) => { wake = r; }) }), return: () => { el.removeEventListener("input", on); return { done: true, value: undefined }; }, throw: (e: unknown) => { throw e; }, [Symbol.iterator]() { return this; } };
  };
  const mailbox = (box: any) => function* () { for (;;) yield box.q.length ? box.q.shift() : new Promise((r) => { box.wake = r; }); };
  const arm = (inst: any, c: string, def: () => unknown) => {
    const x = inst.inject.get(c), mod = inst.mods.get(inst.module);
    mod.redefine(x.state ? `fed ${c}` : c, [], def);
  };
  const start = async (m: Msg) => {
    addModules(m.modules);
    const inst: any = { id: m.id, module: m.module, inject: new Map(m.inject.map((x: Msg) => [x.cell, x])), logs: [], observers: new Map(), mods: new Map(), runtime: null, disposed: false };
    instances.set(m.id, inst);
    // FileAttachment for every module, as the page has it: a module's text defines its own only when it has attachments
    // (the exporter's text of a module made after load), and a vouched cell may take it (S12.7). A name with no
    // attachment throws when it is called
    inst.runtime = new R.Runtime({ Generators: () => Generators, FileAttachment: () => inst.runtime.fileAttachments(() => undefined) });
    // in a Worker the Runtime would compute at the next animation frame (Chrome gives workers requestAnimationFrame):
    // a fed input waits up to a frame there. A task, not a frame: nothing a Worker computes is drawn
    if (typeof document === "undefined") inst.runtime._computeSoon = function () { return new Promise((r) => setTimeout(r, 0)).then(() => (this._disposed ? undefined : this._computeNow())); };
    // Runtime 6 has no fileAttachments (the page's bootloader adds one); a module's text calls it as it is defined
    inst.runtime.fileAttachments ??= (resolve: (n: string) => any) => (name: string) => {
      const f = resolve(name);
      if (!f) throw new Error(`no attachment ${name}`);
      return { name, mimeType: f.mimeType, url: async () => f.url, stream: async () => (await fetch(f.url)).body, text: async () => (await fetch(f.url)).text(), arrayBuffer: async () => (await fetch(f.url)).arrayBuffer() };
    };
    inst.capsMod = inst.runtime.module(capsDefine(inst));
    for (const name of m.closure) await modOf(inst, name);
    // a fed value is frozen by the instance's own runtime deepFreeze (a native Map or Set becomes a frozen SsMap or
    // SsSet), when the instance has the runtime module; else by freezeDeep
    const rtm = inst.mods.get(flagsModule);
    inst.deep = rtm ? await rtm.value("deepFreeze").catch(() => null) : null;
    const mod = inst.mods.get(m.module);
    inst.boxes = new Map();
    for (const [c, x] of inst.inject) {
      const box = { q: [] as unknown[], wake: null as ((v: unknown) => void) | null, err: false };
      inst.boxes.set(c, box);
      // over a state cell: the fed value is the state cell's input, so each new value makes it again (S6.2) and a
      // write in the instance holds until the next one
      if (x.state) {
        mod.define(`fed ${c}`, [], mailbox(box));
        mod.redefine(`viewof ${c}`, [names.state, names.ref, `fed ${c}`], function (state: any, ref: any, fed: unknown) { return ref(this, c, [fed], (v: unknown) => state(v)); });
      } else arm(inst, c, mailbox(box));
    }
    // the page's kept edits of the closure's modules (stage 9: the page keeps them, the instance side keeps none)
    if (m.defs?.length) { await prepare(inst, m.defs); defineIn(inst, m.defs); }
  };
  const feed = (inst: any, m: Msg) => {
    const box = inst.boxes.get(m.cell);
    if ("error" in m) { box.err = true; box.q = []; box.wake = null; const e = new Error(m.error); arm(inst, m.cell, () => { throw e; }); return; }
    const v = (inst.deep ?? freezeDeep)(m.value);
    if (box.err) { box.err = false; box.q = [v]; box.wake = null; arm(inst, m.cell, mailbox(box)); }
    else if (box.wake) { const w = box.wake; box.wake = null; w(v); }
    else box.q.push(v);
  };
  // a test's read: each named cell's first value or error, in a fresh observer
  const probe = (inst: any, m: Msg) => {
    const mod = inst.mods.get(m.module ?? inst.module), out: Record<string, Msg> = {}, vs: any[] = [];
    let left = m.names.length;
    const done = (n: string, r: Msg) => {
      if (n in out) return;
      out[n] = r;
      if (--left === 0) { for (const v of vs) v.delete(); send({ t: "probe", seq: m.seq, out }); }
    };
    // a value that cannot be cloned is told by its type; a view (a state cell's viewof) by the value it holds
    const read = (v: any): Msg => { try { return { value: structuredClone(v) }; } catch { return v && typeof v === "object" && "value" in v ? { view: read(v.value) } : { uncloneable: typeof v }; } };
    for (const n of m.names) vs.push(mod.variable({ fulfilled: (v: unknown) => done(n, read(v)), rejected: (e: unknown) => done(n, { error: String((e as Error)?.message ?? e) }) }).define(null, [n], (x: unknown) => x));
  };
  const dispose = (inst: any) => {
    if (inst.disposed) return;
    inst.disposed = true;
    for (const v of inst.observers.values()) v.delete();
    inst.observers.clear();
    inst.runtime.dispose();
    instances.delete(inst.id);
    send({ t: "disposed", id: inst.id });
  };
  const handle = (m: Msg) => {
    const inst = instances.get(m.id);
    if (!inst) { if (m.t === "stats") send({ t: "stats", seq: m.seq, none: true }); return; }
    if (m.t === "feed") feed(inst, m);
    else if (m.t === "observe") {
      const v = inst.mods.get(inst.module).variable({ fulfilled: (value: unknown) => sendValue(inst.id, m.oid, value), rejected: (e: unknown) => send({ t: "error", id: inst.id, oid: m.oid, error: String((e as Error)?.message ?? e) }) }).define(null, [m.cell], (x: unknown) => x);
      inst.observers.set(m.oid, v);
    } else if (m.t === "unobserve") {
      inst.observers.get(m.oid)?.delete();
      inst.observers.delete(m.oid);
      if (inst.observers.size === 0) dispose(inst);
    } else if (m.t === "dispose") dispose(inst);
    else if (m.t === "probe") probe(inst, m);
    else if (m.t === "stats") send({ t: "stats", id: inst.id, seq: m.seq, logs: [...inst.logs], observers: inst.observers.size, modules: [...urls.keys()], mods: [...inst.mods.keys()] });
  };
  // messages are handled in the order they came: the boot, each start and each edit finish before the next message
  let chain: Promise<unknown> = Promise.resolve();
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
      } catch (e) { send({ t: "failed", error: `${m.t}: ${String((e as Error)?.stack ?? e)}` }); }
    });
  });
}

// the transports: a Worker, or a MessageChannel on this thread (the same structured clone and a task per message).
// A member's value is frozen again where SoundScript reads it: a member is an events handle, whose yields go through
// the runtime's yielded (browser/cells.ts), which makes a frozen SsMap/SsSet of the native Map/Set that structured
// clone gives. This freeze is the transport's own, for the messages. It leaves unfrozen a typed array, an ArrayBuffer, a
// Map, a Set and each array or record that holds one: deepFreeze replaces those by copies, and it cannot replace one
// in a frozen holder (it throws). Kinds are told by their tag, not their prototype: a message's data may come from
// another realm
const tagOf = (x: object): string => Object.prototype.toString.call(x);
const KEEP_TAGS = new Set(["[object Map]", "[object Set]", "[object ArrayBuffer]"]);
const freezeDeep = (v: any): any => { const holds = (x: any): boolean => { if (!x || typeof x !== "object") return false; if (ArrayBuffer.isView(x) || KEEP_TAGS.has(tagOf(x))) return true; if (Object.isFrozen(x)) return false; let h = false; for (const k of Reflect.ownKeys(x)) h = holds(x[k]) || h; if (!h) Object.freeze(x); return h; }; holds(v); return v; };
let hooks = 0;
export const transportKey = () => `__ssEngine${++hooks}`;
let instanceKeys = 0;
export function transport(kind: EngineKind, onMessage: (m: Msg) => void, key = transportKey()) {
  if (kind === "worker") {
    const url = URL.createObjectURL(new Blob([`(${engineMain})((m) => self.postMessage(m), (f) => { self.onmessage = (e) => f(e.data); }, ${JSON.stringify(key)})`], { type: "text/javascript" }));
    const w = new Worker(url);
    w.onmessage = (e: MessageEvent) => onMessage(freezeDeep(e.data));
    return { key, post: (m: Msg) => w.postMessage(m), close: () => w.terminate() };
  }
  const ch = new MessageChannel();
  engineMain((m) => ch.port2.postMessage(m), (f) => { ch.port2.onmessage = (e) => f(e.data); }, key);
  ch.port1.onmessage = (e) => onMessage(freezeDeep(e.data));
  return { key, post: (m: Msg) => ch.port1.postMessage(m), close: () => { ch.port1.close(); ch.port2.close(); delete (globalThis as any)[key]; } };
}

// the modules a module's text imports, each literal "/@user/name.js…" import found on the AST, and (stage 9) the text
// with each of those imports read through the engine's hook, so the instance needs no parser
export function importsOf(parse: (s: string) => any, text: string, hookKey?: string): { imports: string[]; text: string } {
  const at: any[] = [];
  const walk = (n: any) => {
    if (!n || typeof n.type !== "string") return;
    if (n.type === "ImportExpression" && n.source.type === "Literal" && typeof n.source.value === "string" && n.source.value.startsWith("/@")) at.push(n);
    for (const k in n) { const v = n[k]; if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === "object") walk(v); }
  };
  walk(parse(text));
  let out = text;
  if (hookKey !== undefined) for (const n of [...at].sort((a, b) => b.start - a.start)) out = out.slice(0, n.start) + `globalThis[${JSON.stringify(hookKey)}](${JSON.stringify(n.source.value)})` + out.slice(n.end);
  return { imports: [...new Set(at.map((n) => n.source.value.slice(1).replace(/\.js(\?.*)?$/, "")))], text: out };
}
// stage 9: the last definition of each name (a cell, a deletion or an import's local name) of each module
export type EditStore = Map<string, Map<string, EditDef>>;
export const keepEdits = (store: EditStore, defs: readonly EditDef[]) => {
  for (const d of defs) {
    const k = "import" in d ? d.import.local : d.name, m = store.get(d.module) ?? store.set(d.module, new Map()).get(d.module)!;
    m.delete(k);
    m.set(k, d);
  }
};

// The page side. member, isVariable: the runtime module's functions; moduleOf: a page module by name, for a
// Variable's live edge; cellsOf: the cells of a module (its record), the members of an instance; stateCellsOf: its
// state cells; parse: acorn's parse, for the import closure of a module.
export type PageHooks = {
  member: (...a: any[]) => any; isVariable: (v: unknown) => boolean; moduleOf: (name: string) => any;
  cellsOf: (module: string, callers?: readonly (string | null)[]) => string[]; stateCellsOf: (module: string) => string[]; parse: (s: string) => any;
  // the modules a module imports, as the page's Runtime holds it (its module variables), or null: its text is then
  // parsed (importsOf) and rewritten. A list sends the text as it is (the page parses nothing)
  importsOf?: (module: string) => readonly string[] | null;
  changed?: () => void; // after each message from the engine and each feed skipped (a test's waits)
  // stage 8: the text of a module the sources do not have (a module the page made after load): the exporter's
  // serialisation of the live module (core.ojs: exportModuleJS), or null
  textOf?: (module: string) => Promise<string | null>;
  // a module that was on the page and is not now (its instances end, nothing is reported); absent: no module is
  gone?: (module: string) => boolean;
  // hang: a member of an instance is in error (after the console report), so a page that waits on it can stop
  memberError?: (module: string, cell: string, error: unknown) => void;
};
// store: the edits kept for an instance that starts later (stdlib/engines.ts gives every engine the one editLog).
// The engine starts nothing until its first message (an instance's start): then it reads sources (a function is
// called then), makes its Worker or channel, and calls onBoot; until it is ready every message waits (outbox)
// given: runtime-module cells its instances take in place of their own (stdlib/engines.ts poolFor: poolIndex, poolSize)
export function engineOf(kind: EngineKind, sources: EngineSources | (() => Promise<EngineSources>), P: PageHooks, store: EditStore = new Map(), onBoot: () => void = () => {}, given: Readonly<Record<string, unknown>> = {}) {
  let seq = 0, oseq = 0, ready = false;
  const subs = new Map<number, { value: (v: unknown) => void; error: (e: string) => void }>(), waiting = new Map<number, (m: Msg) => void>(), disposed = new Set<number>(), onDisposed = new Map<number, () => void>();
  const stats = { instances: 0, started: 0, disposed: 0, values: 0, feeds: 0, skipped: 0, errors: 0, gone: 0 };
  const tkey = transportKey();
  let T: ReturnType<typeof transport> | null = null, src: EngineSources | null = null, booted = false, closed = false;
  const got = (m: Msg) => {
    if (m.t === "ready") { ready = true; return; }
    if (m.t === "failed") { console.error("engine:", m.error); return; }
    if (m.t === "value") { stats.values++; subs.get(m.oid)?.value(m.value); return; }
    if (m.t === "error") { stats.errors++; subs.get(m.oid)?.error(m.error); return; }
    if (m.t === "disposed") { stats.disposed++; disposed.add(m.id); onDisposed.get(m.id)?.(); return; }
    if (m.t === "stats" || m.t === "probe") waiting.get(m.seq)?.(m.none ? null : m);
  };
  // a module's text goes to the engine once, with the first start or edit whose import closure holds it
  let texts = new Map<string, string>();
  const sent = new Set<string>(), prepared = new Map<string, { imports: readonly string[]; text: string; listed: boolean }>();
  const prep = (n: string) => {
    if (!prepared.has(n)) { const l0 = P.importsOf?.(n) ?? null, l = l0 && l0.every((x) => x === src!.capsModule || texts.has(x)) ? l0 : null; prepared.set(n, l ? { imports: l, text: texts.get(n)!, listed: true } : { ...importsOf(P.parse, texts.get(n)!, tkey), listed: false }); }
    return prepared.get(n)!;
  };
  // a module's imports: those of its text and those its kept edits add
  const importsOfModule = (n: string) => [...prep(n).imports, ...[...(store.get(n)?.values() ?? [])].flatMap((d) => ("import" in d ? [d.import.from] : []))];
  const closureOf = (name: string) => {
    const out: string[] = [], todo = [name];
    while (todo.length) {
      const n = todo.pop()!;
      if (n === src!.capsModule || out.includes(n)) continue;
      if (!texts.has(n)) throw Object.assign(new Error(`the page has no module ${n}`), { missing: n });
      out.push(n);
      todo.push(...importsOfModule(n));
    }
    return out;
  };
  // inFlight: kept edits a define message waiting in the outbox carries; a start made before it goes leaves them out,
  // so the instance gets each once (review, delta-1)
  const inFlight = new Set<EditDef>();
  const keptOf = (names: string[]) => names.flatMap((n) => [...(store.get(n)?.values() ?? [])]).filter((d) => !inFlight.has(d));
  // stage 8: a module with no text is asked of P.textOf (with the modules its text imports). While texts are asked
  // for, every message to the engine waits, and they go in the order they were made; a message is made when it goes
  const asked = new Set<string>(), held: (() => void)[] = [];
  let asking = 0;
  const missingOf = (names: string[]) => {
    const miss: string[] = [], seen = new Set<string>(), todo = [...names];
    while (todo.length) {
      const n = todo.pop()!;
      if (n === src!.capsModule || seen.has(n)) continue;
      seen.add(n);
      if (!texts.has(n)) { if (!asked.has(n)) miss.push(n); continue; }
      todo.push(...importsOfModule(n));
    }
    return miss;
  };
  // a module textOf gave no text for is asked again by the next need (asked holds it only while this one asks)
  const waitBoot: (() => void)[] = [];
  const release = () => { asking--; flushing = true; try { while (!asking && held.length) held.shift()!(); } finally { flushing = false; } };
  const boot = () => {
    if (booted || closed) return;
    booted = true;
    asking++;
    Promise.resolve().then(() => (typeof sources === "function" ? sources() : sources)).then((s) => {
      if (closed) return;
      src = s;
      texts = new Map(s.modules);
      T = transport(kind, (m) => { got(m); P.changed?.(); }, tkey);
      T!.post({ t: "init", runtime: s.runtime, capsModule: s.capsModule, names: s.names, contents: s.contents, flags: s.flags, flagsModule: s.flagsModule, given });
      onBoot();
      for (const f of waitBoot.splice(0)) f();
    }).catch((e) => { booted = false; console.error("engine: the sources could not be read:", e); }).finally(release);
  };
  const need = (names: string[], tried: string[] = []) => {
    boot();
    if (!src) { waitBoot.push(() => need(names, tried)); return; }
    let miss: string[] = [];
    try { miss = P.textOf ? missingOf(names) : []; } catch (e) { console.error("engine:", e); }
    if (!miss.length) { for (const n of tried) if (!texts.has(n)) asked.delete(n); return; }
    asking++;
    for (const n of miss) asked.add(n);
    Promise.all(miss.map((n) => Promise.resolve().then(() => P.textOf!(n)).catch(() => null).then((t) => { if (typeof t === "string") texts.set(n, t); })))
      .then(() => need(names, [...tried, ...miss]))
      .catch((e) => console.error("engine:", e))
      .finally(release);
  };
  let flushing = false;
  const outbox = (f: () => void) => {
    boot();
    const g = () => { try { f(); } catch (e) { console.error("engine:", e); } };
    if (asking || flushing) held.push(g); else f();
  };
  const unsent = (names: string[]) => { const out = names.filter((n) => !sent.has(n)).map((n): [string, string, readonly string[] | null] => { const p = prep(n); return [n, p.text, p.listed ? p.imports : null]; }); for (const [n] of out) sent.add(n); return out; };
  // instantiate is a description (Tom 2026-11-29): it has no effect; the instance starts at the first pull of one of
  // its members, which is when a listener attaches to it
  // each fed value reaches the instance in order (stage 9: no one-value edge; the lint client sends one request at a time)
  // raw (stdlib/engines.ts poolFor): the cells and state cells given, and each member's iterator maker returned in
  // place of members, which the pool merges over its copies
  const instantiate = (module: string, inputs: Record<string, unknown> = {}, raw: { cells: string[]; states: string[] } | null = null) => {
    stats.instances++;
    for (const [cell, h] of Object.entries(inputs)) if (!P.isVariable(h)) throw new Error(`instantiate ${module}: ${cell} is not a Variable`);
    // callers: the modules of the handles given, which the page's cellsOf may refuse (core.ojs ss_language instantiating)
    const cells = raw ? raw.cells : P.cellsOf(module, Object.values(inputs).map((h: any) => h.module ?? null)), states = new Set(raw ? raw.states : P.stateCellsOf(module));
    const makers = new Map<string, () => any>();
    // the instance now: it starts at the first observed member and ends when no member is observed; a member
    // observed again after that starts a new one (instantiate is a description), which has state of its own
    let id = ++seq, running = false, runs = 0, bridges: any[] = [];
    // the members' handles are this Instance's, whichever instance runs it. Numbered over all engines: the handle
    // registry is the page's, so the first instances of one module on two engines must not share a key
    const key = `${module}#${++instanceKeys}`;
    const live = new Set<number>(), closers = new Set<() => void>();
    const startUp = () => {
      if (running) return;
      running = true;
      if (runs++ > 0) id = ++seq;
      engineIds.set(out, id);
      stats.started++;
      need([module, ...keptOf([module]).flatMap((d) => ("import" in d ? [d.import.from] : []))]);
      const sid = id;
      outbox(() => {
        // a start that cannot be made (a module with no text) leaves the instance not running, so the next listener
        // tries again; its error is the member's, as before stage 8
        try {
          const closure = closureOf(module);
          T!.post({ t: "start", id: sid, module, closure, modules: unsent(closure), defs: keptOf(closure), inject: Object.keys(inputs).map((cell) => ({ cell, state: states.has(cell) })) });
        } catch (e) {
          running = false; for (const b of bridges) b.delete(); bridges = [];
          // a module that left the page (P.gone): the instance ends, its members are done, and nothing is reported
          const n = (e as any)?.missing;
          if (typeof n === "string" && P.gone?.(n)) { stats.gone++; for (const c of [...closers]) c(); return; }
          throw e;
        }
      });
      // each input: a named page variable that observes the cell and feeds its values (public Module API only). Its
      // name starts "dynamic ", which the exporter leaves out. It feeds a value only when it is not the value fed
      // last (Object.is), so the instance sees a change exactly when a page cell would (S6.2)
      const at = id;
      bridges = Object.entries(inputs).map(([cell, h]) => {
        const d = h as { module: string; name: string };
        let has = false, last: unknown;
        const post = (m: Msg) => outbox(() => { try { T!.post(m); } catch (e) { has = false; console.error(`instance ${module}#${at}: the value of ${d.name} cannot be sent to ${cell}:`, e); T!.post({ t: "feed", id: at, cell, error: `the page value of ${d.name} cannot be sent: ${String(e)}` }); } });
        const give = (value: unknown) => {
          if (has && Object.is(value, last)) { stats.skipped++; P.changed?.(); return; }
          has = true; last = value; stats.feeds++;
          post({ t: "feed", id: at, cell, value });
          P.changed?.();
        };
        const fail = (e: unknown) => { has = false; stats.feeds++; post({ t: "feed", id: at, cell, error: String((e as Error)?.message ?? e) }); };
        // delta-3: an input that is a state cell is sent when its write commits: its handle (viewof) tells each commit
        // (an input event), so no page compute comes between the action and the post. Other cells: their observer
        let isState = false;
        try { isState = P.stateCellsOf(d.module).includes(d.name); } catch {}
        let sh: (EventTarget & { value: unknown }) | null = null;
        const tell = () => { try { give(sh!.value); } catch (e) { fail(e); } };
        const v = P.moduleOf(d.module).variable({
          fulfilled: isState ? (x: any) => { if (!x) return; if (x !== sh) { sh?.removeEventListener("input", tell); sh = x; sh!.addEventListener("input", tell); } tell(); } : give,
          rejected: fail,
        }).define(`dynamic ${tkey} #${at} ${cell}`, [isState ? `viewof ${d.name}` : d.name], (x: unknown) => x);
        return { delete: () => { sh?.removeEventListener("input", tell); v.delete(); } };
      });
    };
    const end = () => { if (!running) return; running = false; for (const b of bridges) b.delete(); bridges = []; const at = id; outbox(() => T!.post({ t: "dispose", id: at })); };
    const inst: Record<string, unknown> = {};
    for (const cell of cells) {
      // a member's values: observed in the instance while a listener is attached to it. An error of the instance's
      // cell is reported on the console (as S7.6 reports an action's error); the next value is delivered
      const make = () => {
        const q: unknown[] = [];
        let wake: ((r: IteratorResult<unknown>) => void) | null = null, oid: number | null = null, done = false;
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
          outbox(() => T!.post({ t: "observe", id: at, cell, oid: o }));
        };
        const pause = () => {
          if (oid === null) return;
          subs.delete(oid); live.delete(oid);
          const at = id, o = oid;
          outbox(() => T!.post({ t: "unobserve", id: at, oid: o }));
          oid = null;
          q.length = 0;
          if (live.size === 0) end();
        };
        const self = {
          next() {
            if (done) return Promise.resolve({ value: undefined, done: true });
            observe();
            if (q.length) return Promise.resolve({ value: q.shift(), done: false });
            return new Promise<IteratorResult<unknown>>((r) => { wake = r; });
          },
          return() { pause(); done = true; wake?.({ value: undefined, done: true }); wake = null; return Promise.resolve({ value: undefined, done: true }); },
          pause, observe,
          // the instance's module left the page: this member ends
          close() { if (oid !== null) { subs.delete(oid); live.delete(oid); oid = null; } done = true; q.length = 0; wake?.({ value: undefined, done: true }); wake = null; },
        };
        closers.add(() => self.close());
        return self;
      };
      if (raw) { makers.set(cell, make); continue; }
      let it: any = null;
      inst[cell] = P.member(inst, null, `${key}.${cell}`, () => (it = make()), () => it?.pause(), () => it?.observe());
    }
    const out = Object.freeze(inst);
    engineIds.set(out, id);
    return raw ? { out, makers } : out;
  };
  const ask = (m: Msg) => new Promise<Msg>((res) => { const s = ++oseq; waiting.set(s, res); outbox(() => T!.post({ ...m, seq: s })); });
  // a test's read of an instance's log lines, observers and modules, after every message sent before it
  const statsOf = (inst: object) => ask({ t: "stats", id: engineIdOf(inst) });
  // a test's read of named cells of a running instance: each one's first value or error
  const probe = (inst: object, names: string[], module?: string) => ask({ t: "probe", id: engineIdOf(inst), names, module }).then((m) => m.out);
  // a page edit of modules an instance may run: its definitions, in one message, with the text of each module an
  // added import reaches that the engine does not have, and the kept edits of those modules. keep false: the running
  // instances get it, an instance that starts later does not
  const define = (defs: readonly EditDef[], keep = true) => {
    if (keep) keepEdits(store, defs);
    for (const d of defs) inFlight.add(d);
    need(defs.flatMap((d) => ("import" in d ? [d.import.from] : [])));
    outbox(() => {
      for (const d of defs) inFlight.delete(d);
      const closure = defs.flatMap((d) => ("import" in d ? closureOf(d.import.from) : []));
      const newly = closure.filter((n) => !sent.has(n));
      T!.post({ t: "define", defs: [...defs, ...keptOf(newly).filter((d) => !defs.includes(d))], modules: unsent(closure) });
    });
  };
  // stage 6: a page edit of module (forwardEdit). When an instance holds the module (its text was sent), the edit
  // goes now, in one message; else only the store keeps it, and the first start that sends the module takes it
  const forward = (module: string, defs: readonly EditDef[], keep = true): boolean => {
    if (sent.has(module)) { define(defs, keep); return true; }
    if (keep) keepEdits(store, defs);
    return false;
  };
  const whenDisposed = (inst: object) => new Promise<void>((res) => { const id = engineIdOf(inst); if (disposed.has(id)) res(); else onDisposed.set(id, res); });
  return { kind, engine: Object.freeze({ instantiate }), define, forward, statsOf, probe, whenDisposed, disposedNow: (inst: object) => disposed.has(engineIdOf(inst)), stats, ready: () => ready, booted: () => booted, close: () => { closed = true; T?.close(); } };
}
const engineIds = new WeakMap<object, number>();
const engineIdOf = (inst: object) => engineIds.get(inst)!;
