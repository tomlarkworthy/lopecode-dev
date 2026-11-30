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
  acorn: string; // acorn, one ESM text (the import rewrite)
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
  let R: any = null, capsName = "", Generators: any = null, names: { state: string; ref: string } = { state: "", ref: "" };
  let rewrite = (s: string) => s;
  const urls = new Map<string, string>(), loaded = new Map<string, Promise<any>>();
  // the definitions every define gave, for an instance that starts later: the last one of each name of each module
  // (stage 8), all defined in one step at its start
  const log = new Map<string, Msg>();
  const instances = new Map<number, any>();
  const freezeDeep = (v: any): any => { if (v && typeof v === "object" && !Object.isFrozen(v)) { Object.freeze(v); for (const k of Reflect.ownKeys(v)) freezeDeep(v[k]); } return v; };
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
  const addModules = (list: [string, string][] = []) => { for (const [name, s] of list) if (!urls.has(name)) urls.set(name, blobUrl(rewrite(s))); };
  // a module of the instance's Runtime by name: the same define gives the same module, the one its importers reach.
  // Its import of the page's capability module is this instance's own (as rt.ts loadFrom links modules)
  const modOf = async (inst: any, name: string) => {
    if (name === capsName) return inst.capsMod;
    if (!inst.mods.has(name)) {
      const x = inst.runtime.module(await defineOf(name));
      inst.mods.set(name, x);
      try { x.redefine(`module ${capsName}`, [], () => inst.capsMod); } catch {}
      if (name === flagsModule) x.redefine("measureFlags", [], () => flags);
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
      if (d.module === flagsModule && name === "measureFlags") continue; // the page's record stays
      if (d.delete) { try { m.redefine(name, [], () => {}).delete(); } catch {} continue; }
      if (d.import) {
        const from = d.import.from === capsName ? inst.capsMod : inst.mods.get(d.import.from);
        try { m.redefine(name, [], () => {}).import(d.import.remote, name, from); } catch { m.import(d.import.remote, name, from); }
        continue;
      }
      try { m.redefine(d.name, d.inputs, d.fn); } catch { m.variable().define(d.name, d.inputs, d.fn); }
    }
  };
  const boot = async (m: Msg) => {
    R = await load(blobUrl(m.runtime));
    // acorn: its module, or (stage 6, the page's parser attachment) a module that exports it as acorn
    const acornNs = await load(blobUrl(m.acorn));
    const acorn = acornNs.parse ? acornNs : acornNs.acorn;
    // stage 6: the stdlib's Generators.input as a function of its own: a view's value, then
    // its value at each of its input events
    Generators = { input: inputOf };
    capsName = m.capsModule;
    names = m.names;
    flags = Object.freeze({ ...(m.flags ?? {}) });
    flagsModule = m.flagsModule ?? "";
    // a module's attachments are read through window.lopecode.contentSync, as on the page; in a worker, from those sent
    const contents = new Map(m.contents ?? []);
    if (contents.size && !g.window?.lopecode) g.window = { ...(g.window ?? {}), lopecode: { contentSync: (id: string) => contents.get(id) ?? { status: 404 } } };
    // each import of a literal "/@user/name.js…" path, found on the AST, reads that module's text here
    rewrite = (s: string) => {
      const at: any[] = [];
      const walk = (n: any) => { if (!n || typeof n.type !== "string") return; if (n.type === "ImportExpression" && n.source.type === "Literal" && typeof n.source.value === "string" && n.source.value.startsWith("/@")) at.push(n);
        for (const k in n) { const v = n[k]; if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === "object") walk(v); } };
      walk(acorn.parse(s, { ecmaVersion: "latest", sourceType: "module" }));
      for (const n of at.sort((a, b) => b.start - a.start)) s = s.slice(0, n.start) + `globalThis[${JSON.stringify(hookKey)}](${JSON.stringify(n.source.value)})` + s.slice(n.end);
      return s;
    };
    // the import hook gives the define function; the module's own runtime.module(...) makes it in that Runtime
    g[hookKey] = async (spec: string) => {
      const name = spec.slice(1).replace(/\.js(\?.*)?$/, "");
      if (name === capsName) throw new Error(`${name} is the page's; an instance takes its capabilities from the engine`);
      return { default: await defineOf(name) };
    };
  };
  // an injected cell's mailbox: a generator, so a later redefinition is not held by a pending promise (Runtime 6).
  // It yields every fed value in order. A fed error puts the cell in error; the next value takes it out
  // A latest cell's mailbox says when it waits for a value (want): the page holds the newest value until then
  const inputOf = (el: any) => {
    const q: unknown[] = [];
    let wake: ((v: unknown) => void) | null = null;
    const put = (v: unknown) => { if (wake) { const w = wake; wake = null; w(v); } else q.push(v); };
    const on = () => put(el.value);
    el.addEventListener("input", on);
    if (el.value !== undefined) put(el.value);
    return { next: () => ({ done: false, value: q.length ? Promise.resolve(q.shift()) : new Promise((r) => { wake = r; }) }), return: () => { el.removeEventListener("input", on); return { done: true, value: undefined }; }, throw: (e: unknown) => { throw e; }, [Symbol.iterator]() { return this; } };
  };
  const mailbox = (box: any) => function* () { for (;;) yield box.q.length ? box.q.shift() : new Promise((r) => { box.wake = r; box.want?.(); }); };
  const arm = (inst: any, c: string, def: () => unknown) => {
    const x = inst.inject.get(c), mod = inst.mods.get(inst.module);
    mod.redefine(x.state ? `fed ${c}` : c, [], def);
  };
  const start = async (m: Msg) => {
    addModules(m.modules);
    const inst: any = { id: m.id, module: m.module, inject: new Map(m.inject.map((x: Msg) => [x.cell, x])), logs: [], observers: new Map(), mods: new Map(), runtime: null, disposed: false };
    instances.set(m.id, inst);
    inst.runtime = new R.Runtime({ Generators: () => Generators });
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
      const box = { q: [] as unknown[], wake: null as ((v: unknown) => void) | null, err: false, want: x.latest ? () => send({ t: "want", id: inst.id, cell: c }) : null };
      inst.boxes.set(c, box);
      // over a state cell: the fed value is the state cell's input, so each new value makes it again (S6.2) and a
      // write in the instance holds until the next one
      if (x.state) {
        mod.define(`fed ${c}`, [], mailbox(box));
        mod.redefine(`viewof ${c}`, [names.state, names.ref, `fed ${c}`], function (state: any, ref: any, fed: unknown) { return ref(this, c, [fed], (v: unknown) => state(v)); });
      } else arm(inst, c, mailbox(box));
    }
    const logged = [...log.values()];
    if (logged.length) { await prepare(inst, logged); defineIn(inst, logged); }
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
          for (const d of m.defs) { const k = `${d.module}\u0000${d.import ? d.import.local : d.name}`; log.delete(k); log.set(k, d); }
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
// clone gives. This freeze is the transport's own, for the messages
const freezeDeep = (v: any): any => { if (v && typeof v === "object" && !Object.isFrozen(v)) { Object.freeze(v); for (const k of Reflect.ownKeys(v)) freezeDeep(v[k]); } return v; };
let hooks = 0;
export function transport(kind: EngineKind, onMessage: (m: Msg) => void) {
  const key = `__ssEngine${++hooks}`;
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

// the modules a module's text imports: each literal "/@user/name.js…" import, found on the AST
export function importsOf(parse: (s: string) => any, text: string): string[] {
  const out: string[] = [];
  const walk = (n: any) => {
    if (!n || typeof n.type !== "string") return;
    if (n.type === "ImportExpression" && n.source.type === "Literal" && typeof n.source.value === "string" && n.source.value.startsWith("/@")) out.push(n.source.value.slice(1).replace(/\.js(\?.*)?$/, ""));
    for (const k in n) { const v = n[k]; if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === "object") walk(v); }
  };
  walk(parse(text));
  return [...new Set(out)];
}

// The page side. member, isVariable: the runtime module's functions; moduleOf: a page module by name, for a
// Variable's live edge; cellsOf: the cells of a module (its record), the members of an instance; stateCellsOf: its
// state cells; parse: acorn's parse, for the import closure of a module.
export type PageHooks = {
  member: (...a: any[]) => any; isVariable: (v: unknown) => boolean; moduleOf: (name: string) => any;
  cellsOf: (module: string) => string[]; stateCellsOf: (module: string) => string[]; parse: (s: string) => any;
  changed?: () => void; // after each message from the engine and each feed skipped (a test's waits)
  // stage 8: the text of a module the sources do not have (a module the page made after load): the exporter's
  // serialisation of the live module (core.ojs: exportModuleJS), or null
  textOf?: (module: string) => Promise<string | null>;
};
export function engineOf(kind: EngineKind, sources: EngineSources, P: PageHooks) {
  let seq = 0, oseq = 0, ready = false;
  const subs = new Map<number, { value: (v: unknown) => void; error: (e: string) => void }>(), waiting = new Map<number, (m: Msg) => void>(), disposed = new Set<number>(), onDisposed = new Map<number, () => void>();
  // offered: page values a bridge took (fed, or held for a latest edge); dropped: held values a newer one replaced
  const stats = { instances: 0, started: 0, disposed: 0, values: 0, feeds: 0, skipped: 0, errors: 0, offered: 0, dropped: 0 };
  const wants = new Map<string, () => void>();
  const T = transport(kind, (m) => { got(m); P.changed?.(); });
  const got = (m: Msg) => {
    if (m.t === "ready") { ready = true; return; }
    if (m.t === "failed") { console.error("engine:", m.error); return; }
    if (m.t === "value") { stats.values++; subs.get(m.oid)?.value(m.value); return; }
    if (m.t === "error") { stats.errors++; subs.get(m.oid)?.error(m.error); return; }
    if (m.t === "want") { wants.get(`${m.id} ${m.cell}`)?.(); return; }
    if (m.t === "disposed") { stats.disposed++; disposed.add(m.id); onDisposed.get(m.id)?.(); return; }
    if (m.t === "stats" || m.t === "probe") waiting.get(m.seq)?.(m.none ? null : m);
  };
  T.post({ t: "init", runtime: sources.runtime, acorn: sources.acorn, capsModule: sources.capsModule, names: sources.names, contents: sources.contents, flags: sources.flags, flagsModule: sources.flagsModule });
  // a module's text goes to the engine once, with the first start or edit whose import closure holds it
  const texts = new Map(sources.modules), sent = new Set<string>(), importsMemo = new Map<string, string[]>();
  const closureOf = (name: string) => {
    const out: string[] = [], todo = [name];
    while (todo.length) {
      const n = todo.pop()!;
      if (n === sources.capsModule || out.includes(n)) continue;
      if (!texts.has(n)) throw new Error(`the page has no module ${n}`);
      out.push(n);
      if (!importsMemo.has(n)) importsMemo.set(n, importsOf(P.parse, texts.get(n)!));
      todo.push(...importsMemo.get(n)!);
    }
    return out;
  };
  // stage 8: a module with no text is asked of P.textOf (with the modules its text imports). While texts are asked
  // for, every message to the engine waits, and they go in the order they were made; a message is made when it goes
  const asked = new Set<string>(), held: (() => void)[] = [];
  let asking = 0;
  const missingOf = (names: string[]) => {
    const miss: string[] = [], seen = new Set<string>(), todo = [...names];
    while (todo.length) {
      const n = todo.pop()!;
      if (n === sources.capsModule || seen.has(n)) continue;
      seen.add(n);
      if (!texts.has(n)) { if (!asked.has(n)) miss.push(n); continue; }
      if (!importsMemo.has(n)) importsMemo.set(n, importsOf(P.parse, texts.get(n)!));
      todo.push(...importsMemo.get(n)!);
    }
    return miss;
  };
  // a module textOf gave no text for is asked again by the next need (asked holds it only while this one asks)
  const need = (names: string[], tried: string[] = []) => {
    let miss: string[] = [];
    try { miss = P.textOf ? missingOf(names) : []; } catch (e) { console.error("engine:", e); }
    if (!miss.length) { for (const n of tried) if (!texts.has(n)) asked.delete(n); return; }
    asking++;
    for (const n of miss) asked.add(n);
    Promise.all(miss.map((n) => Promise.resolve().then(() => P.textOf!(n)).catch(() => null).then((t) => { if (typeof t === "string") texts.set(n, t); })))
      .then(() => need(names, [...tried, ...miss]))
      .catch((e) => console.error("engine:", e))
      .finally(() => { asking--; flushing = true; try { while (!asking && held.length) held.shift()!(); } finally { flushing = false; } });
  };
  let flushing = false;
  const outbox = (f: () => void) => {
    const g = () => { try { f(); } catch (e) { console.error("engine:", e); } };
    if (asking || flushing) held.push(g); else f();
  };
  const unsent = (names: string[]) => { const out = names.filter((n) => !sent.has(n)).map((n): [string, string] => [n, texts.get(n)!]); for (const [n] of out) sent.add(n); return out; };
  // instantiate is a description (Tom 2026-11-29): it has no effect; the instance starts at the first pull of one of
  // its members, which is when a listener attaches to it
  // opts.latest (stage 5): injected cells whose edge holds one value, the newest: a value fed while the instance has
  // not taken the one before replaces it, so a request it has not started on is dropped (pair replies by a number)
  const instantiate = (module: string, inputs: Record<string, unknown> = {}, opts: { latest?: readonly string[] } = {}) => {
    const latest = new Set(opts.latest ?? []);
    stats.instances++;
    const cells = P.cellsOf(module), states = new Set(P.stateCellsOf(module));
    for (const [cell, h] of Object.entries(inputs)) if (!P.isVariable(h)) throw new Error(`instantiate ${module}: ${cell} is not a Variable`);
    // the instance now: it starts at the first observed member and ends when no member is observed; a member
    // observed again after that starts a new one (instantiate is a description), which has state of its own
    let id = ++seq, running = false, runs = 0, bridges: any[] = [];
    const key = `${module}#${id}`; // the members' handles are this Instance's, whichever instance runs it
    const live = new Set<number>();
    const startUp = () => {
      if (running) return;
      running = true;
      if (runs++ > 0) id = ++seq;
      engineIds.set(out, id);
      stats.started++;
      need([module]);
      const sid = id;
      outbox(() => {
        // a start that cannot be made (a module with no text) leaves the instance not running, so the next listener
        // tries again; its error is the member's, as before stage 8
        try {
          const closure = closureOf(module);
          const toSend = closure.filter((n) => !sent.has(n));
          const mods = unsent(closure);
          flushFor(toSend);
          T.post({ t: "start", id: sid, module, closure, modules: mods, inject: Object.keys(inputs).map((cell) => ({ cell, state: states.has(cell), latest: latest.has(cell) })) });
        } catch (e) { running = false; for (const b of bridges) b.delete(); bridges = []; throw e; }
      });
      // each input: a named page variable that observes the cell and feeds its values (public Module API only). Its
      // name starts "dynamic ", which the exporter leaves out. It feeds a value only when it is not the value fed
      // last (Object.is), so the instance sees a change exactly when a page cell would (S6.2)
      const at = id;
      bridges = Object.entries(inputs).map(([cell, h]) => {
        const d = h as { module: string; name: string };
        let has = false, last: unknown;
        // a latest edge (stage 5): a value goes when the instance wants one; until then the newest is held
        const lat = latest.has(cell);
        let credit = false, held: { v: unknown } | null = null;
        const send1 = (value: unknown) => { credit = false; stats.feeds++; post({ t: "feed", id: at, cell, value }); };
        if (lat) wants.set(`${at} ${cell}`, () => { if (held !== null) { const v = held.v; held = null; send1(v); } else credit = true; });
        const post = (m: Msg) => outbox(() => { try { T.post(m); } catch (e) { has = false; console.error(`instance ${module}#${at}: the value of ${d.name} cannot be sent to ${cell}:`, e); T.post({ t: "feed", id: at, cell, error: `the page value of ${d.name} cannot be sent: ${String(e)}` }); } });
        return P.moduleOf(d.module).variable({
          fulfilled: (value: unknown) => {
            if (has && Object.is(value, last)) { stats.skipped++; P.changed?.(); return; }
            has = true; last = value; stats.offered++;
            if (lat && !credit) { if (held !== null) stats.dropped++; held = { v: value }; P.changed?.(); return; }
            send1(value);
            P.changed?.();
          },
          rejected: (e: unknown) => { has = false; stats.feeds++; post({ t: "feed", id: at, cell, error: String((e as Error)?.message ?? e) }); },
        }).define(`dynamic ${T.key} #${at} ${cell}`, [d.name], (x: unknown) => x);
      });
    };
    const end = () => { if (!running) return; running = false; for (const k of [...wants.keys()]) if (k.startsWith(`${id} `)) wants.delete(k); for (const b of bridges) b.delete(); bridges = []; const at = id; outbox(() => T.post({ t: "dispose", id: at })); };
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
            error: (e) => console.error(`instance ${module}#${id}: ${cell} is in error:`, e),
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
        return {
          next() {
            if (done) return Promise.resolve({ value: undefined, done: true });
            observe();
            if (q.length) return Promise.resolve({ value: q.shift(), done: false });
            return new Promise<IteratorResult<unknown>>((r) => { wake = r; });
          },
          return() { pause(); done = true; wake?.({ value: undefined, done: true }); wake = null; return Promise.resolve({ value: undefined, done: true }); },
          pause, observe,
        };
      };
      let it: any = null;
      inst[cell] = P.member(inst, null, `${key}.${cell}`, () => (it = make()), () => it?.pause(), () => it?.observe());
    }
    const out = Object.freeze(inst);
    engineIds.set(out, id);
    return out;
  };
  const ask = (m: Msg) => new Promise<Msg>((res) => { const s = ++oseq; waiting.set(s, res); outbox(() => T.post({ ...m, seq: s })); });
  // a test's read of an instance's log lines, observers and modules, after every message sent before it
  const statsOf = (inst: object) => ask({ t: "stats", id: engineIdOf(inst) });
  // a test's read of named cells of a running instance: each one's first value or error
  const probe = (inst: object, names: string[], module?: string) => ask({ t: "probe", id: engineIdOf(inst), names, module }).then((m) => m.out);
  // a page edit of modules an instance may run: its definitions, in one message, with the text of each module an
  // added import reaches that the engine does not have
  const define = (defs: readonly EditDef[]) => {
    need(defs.flatMap((d) => ("import" in d ? [d.import.from] : [])));
    outbox(() => postDefine(defs));
  };
  // stage 6: a page edit of module (forwardEdit). When an instance holds the module (its text was sent), the edit
  // goes now, in one message; else it waits for the first start that sends the module, and goes just before it
  // (the instance side keeps each define for an instance that starts later). The text sent stays the one the page
  // was given; the edits follow it, in order
  // stage 8: pending keeps the last definition of each name, as editLog does
  const pending = new Map<string, Map<string, EditDef>>();
  const forward = (module: string, defs: readonly EditDef[]): boolean => {
    if (sent.has(module)) { define(defs); return true; }
    need(defs.flatMap((d) => ("import" in d ? [d.import.from] : [])));
    const kept = pending.get(module) ?? pending.set(module, new Map()).get(module)!;
    for (const d of defs) { const k = `${d.module}\u0000${"import" in d ? d.import.local : d.name}`; kept.delete(k); kept.set(k, d); }
    return false;
  };
  // in a start's message step: the edits go before the start, in one message per module
  const flushFor = (names: string[]) => { for (const n of names) { const l = pending.get(n); if (!l) continue; pending.delete(n); postDefine([...l.values()]); } };
  // a define message with the text of each module its imports reach that was not sent; the edits kept for those
  // modules follow it
  const postDefine = (defs: readonly EditDef[]) => {
    const closure = defs.flatMap((d) => ("import" in d ? closureOf(d.import.from) : []));
    const newly = closure.filter((n) => !sent.has(n));
    T.post({ t: "define", defs, modules: unsent(closure) });
    flushFor(newly);
  };
  const whenDisposed = (inst: object) => new Promise<void>((res) => { const id = engineIdOf(inst); if (disposed.has(id)) res(); else onDisposed.set(id, res); });
  return { kind, engine: Object.freeze({ instantiate }), define, forward, statsOf, probe, whenDisposed, disposedNow: (inst: object) => disposed.has(engineIdOf(inst)), stats, ready: () => ready, close: T.close };
}
const engineIds = new WeakMap<object, number>();
const engineIdOf = (inst: object) => engineIds.get(inst)!;
