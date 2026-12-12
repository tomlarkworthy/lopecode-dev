const _ss0_0 = function _readme_title(md) {return (md`# SoundScript

This module connects SoundScript to the notebook: the cell language registered with the editor, the listings and the inspector. The checker and compiler are in \`@tomlarkworthy/soundscript-checker\` and the library that compiled cells call is in \`@tomlarkworthy/soundscript-runtime\`. It does not need the tutorial module; a notebook can keep this one and drop the other.

Four SoundScript cells and a view that uses them:`);};
const _ss1_0 = function _readme_listing(cellListing,ss_module,invalidation) {return (cellListing(ss_module, invalidation, { from: "tally", to: "doubled" }));};
const _ss_viewof_tally = function _tally(ss_state,ss_ref) { const state = ss_state; return ss_ref(this, "tally", [], /*{lang:"ss"}*//*ss^{"h":"// A state cell holds a value that actions change. A parameter typed State<number> gets the handle; only an action may write it.\nconst tally = ","t":";"}*/()/*ss:: StateCell<number>*/ => state(0)); };
const _ss_tally = (G, _) => G.input(_);
const _ss_bump = function _bump(ss_action,ss_out,$0) { const action = ss_action; return ss_out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"const bump = ","t":";"}*/(tally/*ss:: State<number>*/) => action(() => tally.update((n) => n + 1)))($0), "bump", 1, "@tomlarkworthy/soundscript"); };
const _ss_reset = function _reset(ss_action,ss_out,$0) { const action = ss_action; return ss_out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"const reset = ","t":";"}*/(tally/*ss:: State<number>*/) => action(() => tally.set(0)))($0), "reset", 1, "@tomlarkworthy/soundscript"); };
const _ss_doubled = function _doubled(ss_out,tally) {return (ss_out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// A parameter without State gets the value, and the cell runs again after each write.\nconst doubled = ","t":";"}*/(tally/*ss:: number*/) => tally * 2)(tally), "doubled", 1, "@tomlarkworthy/soundscript"));};
const _ss3_0 = function _example_view(htl,bump,reset,tally,doubled) {return (htl.html`<div class="ss-example"><button onclick=${() => bump()}>bump</button> <button onclick=${() => reset()}>reset</button> <code>tally = ${tally}</code>, <code>doubled = ${doubled}</code></div>`);};
const _ss4_0 = function _readme_example(md) {return (md`\`tally\` is state. \`bump\` and \`reset\` are actions, the only places it is written. \`doubled\` reads it. Open any of them with its **edit** bar. An edit is always stored; a cell that does not check does not run.`);};
const _ss5_0 = function _readme_use(ss_highlightCode,md) {return (ss_highlightCode(md`## Using it in a module

To write SoundScript cells in another module of this notebook, import each capability your cells name:

\`\`\`
import { ss_now, ss_random, ss_log, ss_fetch } from "@tomlarkworthy/soundscript"
\`\`\`

A compiled cell takes each cell of \`@tomlarkworthy/soundscript-runtime\` that it uses as an input of its own, named \`ss_<name>\`: \`ss_action\` for a cell that calls \`action\`, \`ss_ref\` for a state cell. The build and the editor add \`import {action as ss_action} from "@tomlarkworthy/soundscript-runtime"\` when a cell first needs it, and leave it when no cell does any more. A plain cell takes none. The checker and compiler are \`soundscript\` of \`@tomlarkworthy/soundscript-checker\`, which the tooling cells of this module use. Add a cell after a SoundScript cell and type a source such as \`const total = (a: number, b: number) => a + b;\`. The editor's header shows the language the cell is stored in. Picking another language there changes the view, not the cell: a SoundScript cell viewed as Observable JavaScript shows its compiled cell text, which cannot be saved from that view, and an Observable JavaScript cell viewed as SoundScript shows \`const <name> = (<inputs>) => <body>;\`, which Shift-Enter stores as SoundScript. A translation the checker rejects is not shown: the pick is refused and names the rule, such as a parameter that reads a cell in another language and has no type. A view that cannot be made (text that does not parse, a \`viewof\` or \`mutable\` cell, a cell with no name, an import, a cell that uses \`this\`) leaves the text as it was and shows the reason beside the picker. A SoundScript cell is checked against the module's other SoundScript cells and, if it is \`ok\`, compiled and defined. To run another module's cells off the page, a cell takes an engine (\`hereEngine\`, \`workerEngine\` or \`poolEngine\` of \`@tomlarkworthy/soundscript-runtime\`) and calls its \`instantiate\`.`));};
const _ss6_0 = function _readme_capabilities(md) {return (md`## Capabilities

A capability parameter becomes an input on one of this module's variables:

| parameter | variable |
|---|---|
| \`now\` | \`ss_now\` |
| \`random\` | \`ss_random\` |
| \`fetch\` | \`ss_fetch\` |
| \`log\` | \`ss_log\` |
| \`invalidation\` | the runtime's own \`invalidation\` |`);};
const _ss7_0 = function _readme_storage(md) {return (md`## How a cell is recognised and stored

A cell compiles to ordinary JavaScript: one runtime variable, or two for a state cell. In a state cell, \`viewof tally\` holds the handle and \`tally\` holds the value. A parameter \`tally: State<number>\` is an input on \`viewof tally\`. The \`viewof\` name makes the notebook's tools group the pair as one cell.

A variable is SoundScript when the first comment in its definition is the marker \`/*{lang:"ss"}*/\`. The definition keeps the types as \`/*ss:…*/\` comments. It keeps JSX as \`/*ss<…*/\` comments beside the lowered \`h(...)\` calls. The typed source is therefore recovered from the definition text alone, and it survives a save (\`test_ss_roundtrip\`).`);};
const _ss8_0 = function _readme_memo(md) {return (md`## When a cell runs

A plain cell compiles to \`ss_out.cell(() => f(inputs), name, mode)\`. The wrapper makes an action call, a write or a read during the body throw, and deep-freezes the result. It does not compare values, so a cell whose input was recomputed to an equal value still runs. The Observable runtime decides when the cell runs: when it is first read, and again whenever one of its inputs was computed again. A cell that calls a built-in or reads a cell of another language has the same shape and also takes the runtime cells it uses (\`ss_action\`, \`ss_cross\`). A state cell is \`ss_ref(this, name, inputs, fn)\`, an events cell \`ss_events(module, name, inputs, fn, invalidation)\` and a listener cell \`ss_listen(value, name, invalidation, module)\`; the module's name and the cell's name identify the handle and the listener, so a cell's next run finds the ones its last run made. Until 2026-11-19 every cell was a call of \`ss.cell\`, which also kept a memo of the last inputs and result. That memo is gone. Until 2026-11-20 every cell also took one object \`ss\` that held the whole runtime; that is gone too. Since 2026-11-24 a cell is a call of \`ss_out.cell\`, which keeps nothing.

A rejected cell does not run: its definition only raises the checker's messages.`);};
const _ss9_0 = function _readme_editing(md) {return (md`## Editing

\`ss_registration\` registers the language on the plugin point \`cell_languages\`. Only this notebook's copy of \`@tomlarkworthy/cell-map\` has that plugin point; this notebook's copies of \`@tomlarkworthy/editor-5\` and \`@tomlarkworthy/visualizer\` read it.

The visualizer shows a cell's value with the normal Inspector. An action, a function, a listener, an events cell, a type and an element are drawn by \`ss_language.inspect\` instead: an element is mounted, the others are one inspector line such as \`bump = ƒ action()\`. An element positioned with \`position:absolute\` against a parent it has not got yet, such as Breakout's \`bricksView\`, is a line too, because mounted alone it has no box and covers the cells after it.

For a cell whose variables carry the marker, the editor shows the typed source, and its header line shows the inferred type, as \`doubled : number\`. It reports the checker's diagnostics as you type. What the edit does to other cells is shown on its first line: the cells it breaks, blocks or repairs, and after Shift-Enter the cells it broke, blocked or repaired.

Shift-Enter stores the edit whatever the checker says, unless it names no cell. An edit that takes another cell's name is stored under \`<name> (2)\` and rejected (S1.6). A cell that is not \`ok\` compiles to a definition that raises the checker's messages, with its typed source kept in the marker comment. A stored edit compiles again any other cell whose compiled form it changes. \`ss_lifecycle\` does the same for a change made outside the editor, such as a deleted cell.`);};
const _ss10_0 = function _readme_limits(md) {return (md`## Limits

- The editor and visualizer hooks need the \`cell_languages\` plugin point, which only this notebook's copies of \`@tomlarkworthy/cell-map\`, \`@tomlarkworthy/editor-5\` and \`@tomlarkworthy/visualizer\` have. Running these cells with other copies was not tried.
- A cell that does not parse is stored only if its text starts with \`const <name>\`, \`let <name>\` or \`function <name>\` (after comments, and with or without \`export\`); otherwise there is no name to store it under.
- A module holds one source file's worth of cells. Unchecked shell cells and trusted foreign declarations, which the checker can read, are not supported here.
- The renderer's event decoding, its reads and writes of the DOM, and \`mount\` of the runtime module are outside the checked language.
- So is a function a SoundScript cell takes from a cell in another language: equal results for equal arguments, ending and writing nothing are trusted to it; its results are checked against their type.
- Publishing these modules to ObservableHQ was not tried.`);};
const _ss11_0 = function _readme_api(ss_highlightCode,md) {return (ss_highlightCode(md`## API

\`\`\`
soundscript.checkSources({ cells, tsx, outside })  // the checker: per cell {name, status, errors, unsupported, value (its type)}
soundscript.check(source, tsx = true, outside, memo?, parts?)  // checkSources, remembered for the last 2 sources; .facts per cell (not enumerable); memo: ss_memo's
soundscript.compileCell(source, tsx, context, name?)  // one cell's source -> [{name, inputs, definition}]; context: ss_context(module texts); name: the variable's own name, which wins over the declared one
soundscript.decompileVariable(definition)       // a compiled definition -> the cell's source, or null
soundscript.running(handles?)                   // listeners attached on the page (on these handles only, if given)
soundscript.pulling(handles?)                   // events cells whose generator is being pulled (of these handles only, if given)
soundscript.isEvents(value)                     // whether a value is an events cell's handle
soundscript.release(value)                      // a deleted variable's listener ends, or its events stop
soundscript.compiledKind(definition)             // the kind of a compiled definition (plain, apply, ref, events, listen or rejected), or null
ss_moduleCells(module)                 // a module's SoundScript cells: [{key, text, variable, definition}]
ss_memo(module, texts, overlay?)       // the per-cell entries a check of texts reuses and keeps (incr2)
ss_memoStore(name)                     // the stored entries of a module (its attachment ss_memoFile(name), from the build or the last save), or null
ss_memoFile(name)                      // the attachment that holds a module's stored entries, memo-<name>.json.gz
ss_memoSave(module?)                   // writes a module's live memo into its attachment (in an idle callback), or every module's now; an export saves them
ss_source(module)                      // those cells' source, joined in runtime order
ss_outside(module)                     // the module's cells in other languages: [{name, view?, imp?}]
ss_check(module)                       // checkSources over ss_source(module), with ss_outside(module)
ss_lintEngine                          // the editor's lint check, an apply's check and plan, a recompile's plan, on an engine instance of the checker; .check, .define, .warm, .stats, .control
ss_roundtrip(module)                   // decompile and recompile every cell; throws on a difference
ss_language                            // the object registered on cell_languages; .inspect draws a value;
                                       // .hosts(module), .toBuiltin(source, …), .fromBuiltin(source, …) serve the editor's language picker
ss_instance(module, invalidation)      // a second, unseen copy of module's SoundScript cells, for tests
ss_highlight(text), ss_highlightCode(node)  // TypeScript colouring as spans; an md cell's code blocks coloured
cellListing(module, invalidation, {from, to})  // a module's cells in any registered language, as one listing
ss_tests_on                            // pending until "run the tests" is on; test cells take it as an input
ss_scratch({bound?})                   // a test's scratch modules: mod, apply, name, value, cellOf, verdict, frames, dispose
ss_steps(n)                            // waits until a generator of its own has given n more values
\`\`\``));};
const _ss12_0 = function _ss_now() {return (() => performance.now());};
const _ss13_0 = function _ss_random() {return (Math.random);};
const _ss14_0 = function _ss_log() {return ((...args) => console.log(...args));};
const _ss15_0 = function _ss_fetch(globalThis) {return (globalThis.fetch.bind(globalThis));};
const _ss16_0 = function _ss_module(thisModule) {return (thisModule());};
const _ss16_1 = (G, _) => G.input(_);
const _ss17_0 = function _ss_runtimeModule(ss_module) {return (ss_module.value("module @tomlarkworthy/soundscript-runtime"));};
const _ss18_0 = function _ss_checkerModule(ss_module) {return (ss_module.value("module @tomlarkworthy/soundscript-checker"));};
const _ss19_0 = function _ss_keyOf(soundscript) {return ((name) => soundscript.keyOfVariable(name));};
const _ssnamed_0 = function _ss_named() {return (
// name -> module for a test's modules, kept out of runtime.mains so an export does not save them.
// Name lookups read runtime.mains, then this map, then "module X" variables.
new Map()
);};
const _sssteps_0 = function _ss_steps(runtime,ss_pageVars) {return (async (n) => {
  // Resolves when its own observed generator has given n more values: the runtime has stepped generators n times.
  // The frame cap only turns a hang into a failure.
  const m = runtime.module();
  let k = 0, reached = () => {};
  const got = new Promise((r) => (reached = r));
  m.variable({ fulfilled: () => { if (++k > n) reached(); } }).define(null, [], function* () { for (let i = 0; ; i++) yield i; });
  let stop = false;
  const cap = (async () => { for (let i = 0; i < 600 + n && !stop; i++) await new Promise((r) => requestAnimationFrame(r)); throw new Error(`the runtime stepped a generator ${k} of ${n} times`); })();
  try { await Promise.race([got, cap]); } finally { stop = true; for (const r of ss_pageVars.of(m)) r.variable.delete(); }
});};
const _sskit_0 = function _ss_scratch(ss_language,runtime,ss_engineServices,ss_runtimeModule,soundscript,ss_named,ss_check,getFileAttachmentsMap,FileAttachment,ss_memoFile) {return (({ bound = false, moves = ss_language.moves } = {}) => {
  // A test's own modules; name registers in ss_named, which an export (it reads runtime.mains) never saves.
  // dispose goes in reverse order: a module that instantiates another must go first.
  // With { bound: true }, apply and value fail with what was running (at) after 600 frames in which no step of the
  // page's apply queue started or ended (moves: that count; a test gives its own). Off by default: a spec test's apply
  // can wait longer for an engine to start, and in bun 600 frames take a few ms.
  const made = [], names = [];
  const K = { made, at: "start" };
  const frame = () => new Promise((r) => requestAnimationFrame(r));
  // 600 frames with no step started or ended: the longest single step under the core tests' load was 276 frames (a settle)
  K.hang = (p) => {
    if (!bound) return p;
    let done = false;
    const cap = (async () => {
      for (let last = moves(), still = 0; !done; ) {
        await frame();
        const now = moves();
        still = now === last ? still + 1 : 0;
        last = now;
        if (still >= 600) throw new Error(`hung at ${K.at}`);
      }
    })();
    return Promise.race([p, cap]).finally(() => { done = true; });
  };
  // a frame counts toward n only while no step of the apply queue runs: a cold checker step holds it ~14 s (S11.15)
  K.frames = async (f, n = 600) => { for (let i = 0; i < n && !(await f()); ) { await frame(); if (!ss_language.busy()) i++; } return f(); };
  K.apply = async (m, t, old = []) => { K.at = `apply ${t}`; if (await K.hang(ss_language.apply(t, old, { module: { module: m } })) === undefined) throw new Error(`not stored: ${t}`); };
  K.mod = async (texts = [], setup = () => {}) => {
    const m = runtime.module();
    made.push(m);
    // imported as a SoundScript module imports it: a Worker engine that holds an instance has the runtime, not soundscript
    // in the compiled shape, which cell-map attributes
    ss_engineServices.importAs(m, ss_runtimeModule, "rejected", soundscript.INPUTS.rejected);
    setup(m);
    for (const t of texts) await K.apply(m, t);
    return m;
  };
  K.name = (m, n) => {
    if (runtime.mains.has(n) || ss_named.has(n)) throw new Error(`${n} is a module of the page`);
    ss_named.set(n, m);
    names.push(n);
    return m;
  };
  K.value = async (m, n) => { K.at = `value ${n}`; try { return await K.hang(m.value(n)); } catch (e) { return `throws: ${e?.message ?? e}`; } };
  K.cellOf = (m, n) => ss_check(m).result.cells.find((x) => x.name === n);
  K.verdict = (m, n) => { const c = K.cellOf(m, n); return `${c.status} ${[...c.errors, ...c.unsupported].map((e) => e.rule).join(",")}`.trim(); };
  K.dispose = () => {
    const of = (m) => (v) => v._module === m || v._module?._source === m;
    for (const m of [...made].reverse()) for (const v of [...runtime._variables]) if (of(m)(v)) { try { soundscript.release(v._value); } catch {} v.delete(); }
    // a named module's memo, written by an idle save while it had the name, is not the page's: an export would save it
    const files = getFileAttachmentsMap(FileAttachment);
    for (const n of names) { ss_named.delete(n); files.delete(ss_memoFile(n)); }
    const all = new Set(made);
    for (let i = 0; i < 3; i++) for (const v of [...runtime._variables]) if (all.has(v._module) || all.has(v._module?._source)) v.delete();
  };
  return K;
});};
const _sspagevars_0 = function _ss_pageVars(ss_module,runtime) {
  // One helper for the scans that filter a module's variables; a row reads fields on demand.
  // importOf(v): the row of the variable an import reads, else null.
  class Row {
    constructor(v) { this.variable = v; }
    get module() { return this.variable._module; }
    get name() { return this.variable._name; }
    get def() { return this.variable._definition; }
    get inputs() { return this.variable._inputs; }
    get inputNames() { return this.variable._inputs.map((i) => i._name); }
    get type() { return this.variable._type; }
    get reachable() { return this.variable._reachable; }
    get value() { return this.variable._value; }
  }
  const row = (v) => new Row(v);
  const identity = () => ss_module._scope.get("soundscript")?._definition;
  const importOf = (v) => (v && v._definition === identity() && v._inputs.length === 1 ? row(v._inputs[0]) : null);
  return {
    of: (module) => { const out = []; for (const v of runtime._variables) if (v._module === module) out.push(row(v)); return out; },
    scope: function* (module) { for (const v of module._scope.values()) yield row(v); },
    // find and each reuse one row while they look, so a hot scan of the whole page makes no row per variable
    find: (test) => { const c = new Row(null); for (const v of runtime._variables) { c.variable = v; if (test(c)) return row(v); } return null; },
    each: (f) => { const c = new Row(null); for (const v of runtime._variables) { c.variable = v; f(c); } },
    row, importOf
  };
};
const _ss20_0 = function _ss_moduleName(FinalizationRegistry,runtime,ss_named,ss_pageVars,WeakRef) {
  // A module's name in runtime.mains, else its import name, else a name of its own that stays the same.
  // own(name): the module a name of its own was given to, while it lives
  const unnamed = new WeakMap(), back = new Map(), gone = new FinalizationRegistry((n) => back.delete(n));
  // all(): every named module -> its name in one scan; the first main of a module wins, as in the lookup below.
  const all = () => {
    const by = new Map();
    for (const [n, m] of runtime.mains ?? []) if (!by.has(m)) by.set(m, n);
    for (const [n, m] of ss_named) if (!by.has(m)) by.set(m, n);
    ss_pageVars.each((r) => { if (typeof r.name === "string" && r.name.startsWith("module ") && r.value && typeof r.value === "object" && !by.has(r.value)) by.set(r.value, r.name.slice(7)); });
    return by;
  };
  return Object.assign((module) => {
    for (const [n, m] of runtime.mains ?? []) if (m === module) return n;
    for (const [n, m] of ss_named) if (m === module) return n;
    const r = ss_pageVars.find((r) => r.value === module && typeof r.name === "string" && r.name.startsWith("module "));
    if (r) return r.name.slice(7);
    if (!unnamed.has(module)) { const n = `~${Math.random().toString(36).slice(2, 10)}`; unnamed.set(module, n); back.set(n, new WeakRef(module)); gone.register(module, n); }
    return unnamed.get(module);
  }, { all, own: (name) => back.get(name)?.deref() ?? null });
};
const _ss21_0 = function _ss_isSs(soundscript) {return ((v) => {
  // True if the definition carries the language marker, or for a state cell value variable (it holds no source).
  if (typeof v?._definition !== "function") return false;
  const def = String(v._definition);
  if (soundscript.langOf(def) === "ss") return true;
  const handle = def === soundscript.STATE_VALUE && typeof v._name === "string" ? v._module?._scope?.get(`viewof ${v._name}`) : null;
  return typeof handle?._definition === "function" && soundscript.langOf(String(handle._definition)) === "ss";
});};
const _ss22_0 = function _ss_defsOf(ss_pageVars,ss_isSs) {
  // A cached check of a module stays valid while these definitions are the same functions in the same order.
  const same = (a, b) => a.length === b.length && a.every((d, i) => d === b[i]);
  return Object.assign((module) => { const defs = []; for (const r of ss_pageVars.scope(module)) if (ss_isSs(r.variable)) defs.push(r.def); return defs; }, { same });
};
const _ss23_0 = function _ss_moduleCells(ss_pageVars,ss_isSs,soundscript,ss_keyOf) {return ((module) => {
  // runtime order, one entry per cell: a state cell's two variables give one
  const out = [], seen = new Set();
  for (const r of ss_pageVars.of(module)) {
    if (typeof r.name !== "string" || typeof r.def !== "function") continue;
    if (!ss_isSs(r.variable)) continue;
    let text = soundscript.decompileVariable(String(r.def));
    if (text === null) continue;
    const key = ss_keyOf(r.name);
    // A copied definition (bump_copy) decompiles to the original name; the variable name wins, so no second bump.
    if (!key.startsWith("type ") && !soundscript.isDuplicateKey(key)) {
      const head = soundscript.declaredNameAt(text);
      if (head && head.name !== key) text = text.slice(0, head.start) + key + text.slice(head.end);
    }
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ key, text, variable: r.variable, definition: r.def });
  }
  // A redeclared name ("<name> (2)") goes last: the checker sees it as the later one and the plain name keeps it.
  const dup = out.filter((c) => soundscript.isDuplicateKey(c.key)).sort((a, b) => (a.key < b.key ? -1 : 1));
  return dup.length ? [...out.filter((c) => !soundscript.isDuplicateKey(c.key)), ...dup] : out;
});};
const _ss24_0 = function _ss_memo(soundscript,ss_memoStamp,ss_isSs,ss_entryStamps,ss_moduleCells,ss_memoStore,ss_moduleName,ss_keepEntry,ss_memoSave) {return ((module, texts, overlay = null) => {
  // An entry lives on its compiled definition; a draft entry goes in overlay, cleared each check, gone on commit.
  // An entry is used only under its stamp: a checker or runtime edit changes ss_memoStamp, so older entries miss.
  // A definition shared by two cells (bump_copy) keeps the entry of the cell kept last.
  if (!module || !soundscript.incrOn()) return null;
  ss_memoStamp.classify(ss_isSs);
  const ENTRY = Symbol.for("soundscript.incr.entry");
  const stamp = ss_memoStamp.memo();
  if (stamp === null) return null;
  const fresh = (e) => (e && ss_entryStamps.get(e) === stamp ? e : null);
  const cells = new Map(ss_moduleCells(module).map((c) => [c.key, c]));
  const committed = new Set([...cells.values()].map((c) => c.text));
  const drafts = new Set(texts.filter((t) => !committed.has(t)).map((t) => soundscript.declaredName(t)));
  const own = (name) => { const e = cells.get(name)?.definition?.[ENTRY]; return e?.name === name ? e.entry : null; };
  // A committed cell with no entry of its own reads the stored entry; a stale one has another key, so it misses.
  let stored;
  const kept = (name) => (stored === undefined ? (stored = ss_memoStore(ss_moduleName(module))) : stored)?.get(name) ?? null;
  return {
    find: (name) => (drafts.has(name) ? fresh(overlay?.get(name)) : fresh(own(name)) ?? kept(name)),
    keep: (entries) => {
      overlay?.clear();
      let changed = false;
      for (const [name, entry] of entries) {
        ss_entryStamps.set(entry, stamp);
        if (drafts.has(name)) { overlay?.set(name, entry); continue; }
        const def = cells.get(name)?.definition;
        if (typeof def !== "function") continue;
        // Only a new entry, not one from the definition or the store, must be carried by a save.
        if (def[ENTRY]?.entry !== entry && kept(name) !== entry) changed = true;
        ss_keepEntry(def, name, entry);
      }
      if (changed) ss_memoSave(module);
    }
  };
});};
const _ss25_0 = function _ss_entryStamps() {return (new WeakMap());};
const _ss26_0 = async function _ss_memoStore(getFileAttachmentsMap,FileAttachment,DecompressionStream,Response,ss_mapSetJson,ss_memoStamp,ss_entryStamps) {
  // One gzipped attachment per module (ss_memoFile), read at load because a check reads its memo synchronously.
  // Entries and exports give null while ss_memoStamp is not their stamp (another checker or runtime).
  // held(name, face) keeps exports at any stamp: a worker check with that face replies {same} without them.
  const files = getFileAttachmentsMap(FileAttachment);
  const tops = new Map(), exps = new Map();
  await Promise.all([...files.keys()].filter((n) => n.startsWith("memo-") && n.endsWith(".json.gz")).map(async (n) => {
    try {
      // read through the map: the compiler takes FileAttachment only with a literal name
      const f = files.get(n), stream = (await fetch(typeof f === "string" ? f : f.url)).body.pipeThrough(new DecompressionStream("gzip"));
      const top = JSON.parse(await new Response(stream).text());
      if (typeof top?.module === "string" && typeof top.entries === "string") tops.set(top.module, top);
      if (typeof top?.module === "string" && typeof top.exports?.text === "string") exps.set(top.module, { stamp: top.exports.stamp, text: top.exports.text, v: null, face: top.exports.face ?? null });
    } catch {}
  }));
  const { enc, dec } = ss_mapSetJson;
  const parsed = new Map();
  // raw(name): the module's entries as JSON, for the lint engine; null on a stamp mismatch.
  const raw = (name) => { const top = tops.get(name); return top === undefined || top.stamp !== ss_memoStamp.memo() ? null : top.entries; };
  const exportsOf = (name) => { const e = exps.get(name); return !e || e.stamp !== ss_memoStamp() ? null : (e.v ??= JSON.parse(e.text, dec)); };
  const prev = new Map();
  const keepExports = (name, v) => { const e = exps.get(name); if (e && e.v !== v) prev.set(name, e); exps.set(name, { stamp: ss_memoStamp(), text: e?.v === v ? e.text : null, v, face: v.face ?? null }); };
  const exportsText = (name) => { const e = exps.get(name); return !e || e.stamp !== ss_memoStamp() ? null : { stamp: e.stamp, text: (e.text ??= JSON.stringify(e.v, enc)), face: e.face }; };
  const faceOf = (name) => exps.get(name)?.face ?? null;
  const held = (name, face) => { for (const e of [exps.get(name), prev.get(name)]) if (e && face !== null && e.face === face) return (e.v ??= JSON.parse(e.text, dec)); return null; };
  return Object.assign((name) => {
    const top = tops.get(name);
    if (top === undefined || top.stamp !== ss_memoStamp.memo()) return null;
    if (!parsed.has(name)) {
      const m = new Map(JSON.parse(top.entries, dec));
      for (const e of m.values()) ss_entryStamps.set(e, top.stamp);
      parsed.set(name, m);
    }
    return parsed.get(name);
  }, { raw, exportsOf, keepExports, exportsText, faceOf, held });
};
const _ss27_0 = function _ss_mapSetJson() {return ({
  // JSON codec for the Maps and Sets ({$map}, {$set}) of the stored memo.
  // No inputs, so a checker edit does not remake the cells that use it; stdlib/lint.ts has its own copy.
  enc: (_k, v) => (v instanceof Map ? { $map: [...v] } : v instanceof Set ? { $set: [...v] } : v),
  dec: (_k, v) => (v && typeof v === "object" && !Array.isArray(v) ? ("$map" in v ? new Map(v.$map) : "$set" in v ? new Set(v.$set) : v) : v)
});};
const _ss28_0 = function _ss_memoFile() {return ((name) => `memo-${name.replace(/^@tomlarkworthy\//, "").replace(/[^\w.-]/g, "_")}.json.gz`);};
const _ss29_0 = function _ss_memoSave(ss_mapSetJson,getFileAttachmentsMap,FileAttachment,ss_moduleName,ss_moduleCells,ss_memoStore,ss_entryStamps,Response,CompressionStream,ss_memoFile,ss_memoStamp,globalThis,runtime) {
  // Writes each module's live memo as attachment ss_memoFile(name), which an export saves.
  // save(module) writes in the next idle callback, not in the check that kept the entries; save() writes all now.
  const ENTRY = Symbol.for("soundscript.incr.entry");
  const { enc } = ss_mapSetJson;
  const files = getFileAttachmentsMap(FileAttachment);
  const urls = new Map(), dirty = new Set();
  let pending = null;
  const writeOne = async (m, stamp) => {
    const name = ss_moduleName(m), cells = ss_moduleCells(m);
    if (name.startsWith("~") || !cells.length) return null;
    const store = ss_memoStore(name), got = [];
    for (const c of cells) {
      const e = c.definition?.[ENTRY];
      const entry = e?.name === c.key && ss_entryStamps.get(e.entry) === stamp ? e.entry : store?.get(c.key) ?? null;
      // Text facts are not stored: they are as big as the rest of the entry and a load finds them again.
      if (entry) got.push([c.key, entry.t ? { ...entry, t: null } : entry]);
    }
    if (!got.length) return null;
    const exports = ss_memoStore.exportsText(name);
    const text = JSON.stringify({ stamp, module: name, entries: JSON.stringify(got, enc), ...(exports ? { exports } : {}) });
    const gz = await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream("gzip"))).blob();
    // the module lost its name while compressing (a test's module disposed): its memo is not the page's
    if (ss_moduleName(m) !== name) return null;
    const file = ss_memoFile(name), url = URL.createObjectURL(new Blob([gz], { type: "application/gzip" }));
    files.set(file, { url, mimeType: "application/gzip" });
    if (urls.has(file)) URL.revokeObjectURL(urls.get(file));
    urls.set(file, url);
    return { bytes: text.length, gzip: gz.size };
  };
  const writeAll = async (ms) => {
    const stamp = ss_memoStamp.memo();
    if (stamp === null) return { stamp, modules: 0, bytes: 0, gzip: 0 };
    let modules = 0, bytes = 0, gzip = 0;
    for (const m of ms) { const r = await writeOne(m, stamp); if (r) { modules++; bytes += r.bytes; gzip += r.gzip; } }
    return { stamp, modules, bytes, gzip };
  };
  const idle = (f) => (typeof globalThis.requestIdleCallback === "function" ? globalThis.requestIdleCallback(f) : Promise.resolve().then(f));
  return (module) => {
    if (module === undefined) return writeAll(new Set([...runtime._variables].map((v) => v._module)));
    dirty.add(module);
    return (pending ??= new Promise((res) => idle(() => { const ms = [...dirty]; dirty.clear(); pending = null; res(writeAll(ms)); })));
  };
};
const _ss30_0 = function _ss_memoStamp(runtime,ss_checkerModule,ss_runtimeModule,ss_acorn,globalThis) {
  // FNV-1a over name and definition of each checker and runtime variable; redone only when a definition changes.
  // memo() leaves out SoundScript variables checkCells does not reach: they cannot write what a check reads.
  // engineServices (no check or worker reads it) and the Runtime's module.value(name) readers are left out.
  const own = () => [...runtime._variables].filter((v) => (v._module === ss_checkerModule || v._module === ss_runtimeModule) && typeof v._definition === "function" && v._name !== "engineServices" && !(v._name === null && v._observer === true && v._inputs.length === 1));
  const fnv = (x, s) => { for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return x; };
  const hash = (vs, code = String) => {
    let x = 0x811c9dc5;
    for (const m of [ss_checkerModule, ss_runtimeModule]) for (const p of vs.filter((v) => v._module === m).map((v) => `${v._name}\u0000${code(v._definition)}`).sort()) x = fnv(x, p);
    return (x >>> 0).toString(36);
  };
  let defs = [], h = "", isSs = null, mdefs = [], mins = [], mh = null, parser = null;
  // memo() hashes a definition as tokens without comments: the compiled definition keeps source and types in them.
  const codes = new Map();
  const codeOf = (d) => {
    const s = String(d);
    let c = codes.get(s);
    if (c === undefined) {
      try { c = "t" + [...ss_acorn.tokenizer(s, { ecmaVersion: "latest" })].map((t) => `${t.type.label}\u0001${typeof t.value === "object" ? JSON.stringify(t.value) : t.value}`).join("\u0000"); } catch { c = s; }
      codes.set(s, c);
    }
    return c;
  };
  const stamp = () => {
    const now = own();
    if (now.length === defs.length && now.every((v, i) => v._definition === defs[i])) return h;
    defs = now.map((v) => v._definition);
    return (h = hash(now));
  };
  // the parser the page loaded (parser_lib reads the attachment once)
  const parserHash = () => {
    const c = globalThis.lopecode?.contentSync?.("@tomlarkworthy/soundscript-checker/acorn-typescript.js.gz");
    if (!c || c.status !== 200) return "-";
    let x = 0x811c9dc5;
    for (let i = 0; i < c.bytes.length; i++) { x ^= c.bytes[i]; x = Math.imul(x, 16777619); }
    return (x >>> 0).toString(36);
  };
  const memo = () => {
    if (!isSs) return null;
    const now = own();
    if (now.length === mdefs.length && now.every((v, i) => v._definition === mdefs[i] && v._inputs === mins[i])) return mh;
    mdefs = now.map((v) => v._definition);
    mins = now.map((v) => v._inputs);
    // The variables checkCells reaches through its inputs (_inputs is a private field).
    const root = now.find((v) => v._module === ss_checkerModule && v._name === "checkCells"), up = new Set(), todo = root ? [root] : [];
    while (todo.length) { const v = todo.pop(); if (!up.has(v)) { up.add(v); todo.push(...v._inputs); } }
    parser ??= parserHash();
    return (mh = `m${hash(root ? now.filter((v) => up.has(v) || !isSs(v)) : now, codeOf)}.${parser}`);
  };
  return Object.assign(stamp, { memo, classify: (f) => { if (f !== isSs) { isSs = f; mdefs = []; } } });
};
const _ss31_0 = function _ss_keepEntry() {return ((def, name, entry) => {
  // Stores a cell's entry on its compiled definition (ss_memo); a frozen function keeps none.
  try { Object.defineProperty(def, Symbol.for("soundscript.incr.entry"), { value: { name, entry }, configurable: true, writable: true }); } catch {}
});};
const _ss32_0 = function _ss_outside(ss_module,ss_pageVars,soundscript,ss_instances,ss_runtimeModule,ss_keyOf,ss_defsOf,ss_checkerModule,ss_engineSessions,ss_memoStore,ss_moduleName,ss_memoStamp,ss_moduleCells,ss_memo,ss_isSs,runtime,ss_named,ss_outsideNames,globalThis) {
  // outside(module): the module's non-SoundScript cells by name; view: it also has viewof <name> (taken as State)
  // imp: a plain import of a SoundScript cell gets that cell's type from its module's check
  // An import with `with` reads a copy whose injections can change its values, so it gets no type.
  const identity = () => ss_module._scope.get("soundscript")?._definition;
  // an import that has not run (inputs "module <name>", @variable, the exporter's definition) reads the cell it names
  const importRow = (v) => {
    const w = ss_pageVars.importOf(v);
    if (w || v?._type !== 1 || v._inputs.length !== 2 || v._inputs[1]._name !== "@variable" || !String(v._inputs[0]._name).startsWith("module ")) return w;
    const from = moduleNamed(v._inputs[0]._name.slice(7)), cell = from && soundscript.importedCellOf(String(v._definition));
    return cell ? ss_pageVars.row(from._scope.get(cell) ?? { _module: from, _name: cell, _type: 2, _inputs: [] }) : null;
  };
  const sourceOf = (v) => {
    const w = importRow(v), from = w?.module;
    if (!w || from === v._module || from._source != null || ss_instances.has(from)) return null;
    if (from !== ss_runtimeModule && !from._scope.has(soundscript.INPUTS.rejected)) return null;
    // a name the source module does not define (implicit _type 2, or a deleted cell) gives [import-unknown]
    if (w.type === 2) return { from, cell: w.name, absent: true };
    return ss_keyOf(w.name) === w.name && soundscript.langOf(String(w.def)) === "ss" ? { from, cell: w.name } : null;
  };
  // stack: the modules being checked; an import back into one closes a cycle, and its readers get [import-cycle]
  const stack = [], made = new WeakMap(), sources = new Map(), after = new Map();
  let lastCycle = null, partial = false;
  // one entry per module, kept while its SoundScript definitions, its outside records and the memo stamp are unchanged:
  // { defs, key, r (its check, or null), types (a worker's, or null), fixed (at a recompile fixpoint) }
  // after: the texts an apply will store; apply checks the readers with them before it defines; never kept
  const checked = new WeakMap();
  // a record by its key, any other outside entry by its text
  const keyFrom = (os, stamp) => JSON.stringify([os.map((o) => [o.name, !!o.view, o.imp?.key ?? o.mod?.key ?? JSON.stringify(o)]), stamp]);
  const keep = (m, defs, key, part) => {
    const e = checked.get(m), same = e && e.key === key && ss_defsOf.same(e.defs, defs);
    checked.set(m, { r: null, types: null, fixed: false, ...(same ? e : {}), defs, key, ...part });
  };
  // round: each module is checked once per call of outside
  let round = new Map();
  // The checker's types come from a lint-engine check's exports, else ss_memoStore.exportsOf, never a check here.
  // A check of the checker on this thread takes 6.8 s with no memo; stats.checkerOnPage counts such checks.
  // With no exports the entry is {name, unknown: true}; ss_language waits until a worker check gives them.
  const viaWorker = (m) => m === ss_checkerModule;
  // afterDefs: during an apply, the definitions it will make (their inputs are the record's edges)
  const afterDefs = new Map(), afterExports = new Map(), waiting = new Set(), stats = ss_engineSessions.onPage, NO_EXPORTS = Symbol("no exports");
  const exportsFor = (m) => (after.has(m) ? afterExports.get(m) ?? null : ss_memoStore.exportsOf(ss_moduleName(m)));
  const checkOf = (from, why = "ss_outside") => {
    if (viaWorker(from)) ss_engineSessions.countOnPage(why);
    if (!partial && round.has(from)) return round.get(from);
    const defs = ss_defsOf(from);
    // an instantiated module is in the key by its record (mod.key): a vouch mark there changes this check
    const os = outside(from), key = keyFrom(os, ss_memoStamp());
    const hit = checked.get(from);
    if (!after.has(from) && hit?.r && hit.key === key && ss_defsOf.same(hit.defs, defs)) { if (!partial) round.set(from, hit.r); return hit.r; }
    const texts = after.get(from) ?? ss_moduleCells(from).map((c) => c.text);
    const r = soundscript.checkCells(texts, true, os, ss_memo(from, texts)).result;
    // a check made inside a partial one saw cycles that its own check would not: it is not kept
    if (partial) return r;
    if (!after.has(from)) keep(from, defs, key, { r });
    round.set(from, r);
    return r;
  };
  const importOf = (v) => {
    // an import of an engine cell of the runtime module (a JavaScript cell) is typed Engine
    const w = importRow(v);
    if (w && w.module === ss_runtimeModule && soundscript.ENGINE_CELLS.includes(w.name)) return soundscript.engineImport(w.name);
    const src = sourceOf(v);
    if (src === null) return null;
    const name = ss_moduleName(src.from);
    sources.set(name, src.from);
    if (src.absent) return soundscript.importOf(name, src.cell, null, null, new Map());
    if (viaWorker(src.from)) {
      const x = exportsFor(src.from);
      if (!x) return NO_EXPORTS;
      if (!made.has(x)) made.set(x, new Map());
      const mine = made.get(x), mk = `${name}\u0000${src.cell}`;
      if (!mine.has(mk)) { const e = x.types.get(src.cell) ?? null; mine.set(mk, soundscript.importOf(name, src.cell, e?.status ?? null, e?.t ?? null, x.decls, e ? x.keys?.get(src.cell) ?? null : null)); }
      return mine.get(mk);
    }
    if (stack.includes(src.from)) {
      const cycle = () => { lastCycle = [...stack.slice(stack.lastIndexOf(src.from)), src.from].map(ss_moduleName).join(" -> "); return soundscript.importOf(name, src.cell, `cycle ${lastCycle}`, null, new Map()); };
      if (partial) return cycle();
      // check again with each import back into the stack as a cycle, so a cell off the cycle still gives its type
      partial = true;
      let r;
      if (viaWorker(src.from)) ss_engineSessions.countOnPage("ss_outside cycle");
      try { r = soundscript.checkCells(ss_moduleCells(src.from).map((c) => c.text), true, outside(src.from), null).result; } finally { partial = false; }
      const c = r.cells.find((x) => x.name === src.cell), e = r.exports?.types.get(src.cell) ?? null;
      return c && !c.errors.some((x) => x.rule === "import-cycle") ? soundscript.importOf(name, src.cell, e?.status ?? null, e?.t ?? null, r.exports?.decls ?? new Map()) : cycle();
    }
    const r = checkOf(src.from);
    // two modules with the same texts share one check, so the module name is part of the key
    if (!made.has(r)) made.set(r, new Map());
    const mine = made.get(r), mk = `${name}\u0000${src.cell}`;
    if (!mine.has(mk)) {
      const e = r.exports?.types.get(src.cell) ?? null;
      const c = r.cells.find((x) => x.name === src.cell);
      // a cell rejected because it reads through the cycle: its readers are told of the cycle too
      const cyc = lastCycle !== null && c && c.errors.some((x) => x.rule === "import-cycle") ? `cycle ${lastCycle}` : null;
      mine.set(mk, soundscript.importOf(name, src.cell, cyc ?? e?.status ?? null, cyc ? null : e?.t ?? null, r.exports?.decls ?? new Map()));
    }
    return mine.get(mk);
  };
  // withAfter: an apply's definitions replace the stored variables of the same names (the edges the edit makes)
  const withAfter = (m, vs) => {
    const over = afterDefs.get(m);
    if (!over) return vs;
    const by = new Map(over.map((d) => [d.name, { name: d.name, inputs: d.inputs, definition: d.definition, ss: true, from: null }]));
    // add the runtime-cell imports the edit will add (defineAll's importInputs): a rejected cell reads release
    const rt = new Map(soundscript.RUNTIME_CELLS.map((n) => [soundscript.INPUTS[n], n])), have = new Set([...vs.map((v) => v.name), ...by.keys()]);
    for (const d of over) for (const i of d.inputs) if (!have.has(i) && rt.has(i)) { have.add(i); by.set(i, { name: i, inputs: [], definition: "", ss: false, from: { module: ss_runtimeModule, cell: rt.get(i) } }); }
    return [...vs.map((v) => by.get(v.name) ?? v), ...[...by.values()].filter((d) => !vs.some((v) => v.name === d.name))];
  };
  const records = soundscript.pageRecords({
    nameOf: ss_moduleName,
    // a variable made by a reference to an undefined name (implicit type 2) is not a cell
    varsOf: (m) => withAfter(m, [...ss_pageVars.scope(m)].filter((r) => r.type === 1).map(({ variable: v }) => {
      // an import: resolved, or not run yet (inputs "module <name>", @variable; its definition names the cell)
      const imp = ss_pageVars.importOf(v);
      const stub = !imp && v._inputs.length === 2 && v._inputs[1]._name === "@variable" && String(v._inputs[0]._name).startsWith("module ") ? { module: moduleNamed(v._inputs[0]._name.slice(7)), cell: soundscript.importedCellOf(String(v._definition)) } : null;
      return { name: v._name, inputs: stub ? [] : v._inputs.map((i) => i._name), definition: String(v._definition), ss: ss_isSs(v), from: imp && imp.module !== m ? { module: imp.module, cell: imp.name } : stub?.module && stub.cell ? stub : null };
    })),
    // during an apply, types come from the texts it stores; inputs and edges stay the stored ones until the settle
    stampOf: (m) => [after.get(m) ?? null, afterDefs.get(m) ?? null, viaWorker(m) ? exportsFor(m) : null, ...[...ss_pageVars.scope(m)].filter((r) => !String(r.name).startsWith("dynamic ")).map((r) => r.def)],
    typesOf: (m) => {
      if (viaWorker(m)) { const x = exportsFor(m); if (!x) throw NO_EXPORTS; return x; }
      const r = [...ss_pageVars.scope(m)].some((x) => ss_isSs(x.variable)) ? checkOf(m) : null;
      return { types: r?.exports?.types ?? new Map(), decls: r?.exports?.decls ?? new Map() };
    },
  }, ss_engineSessions.records);
  const moduleNamed = (name) => runtime.mains?.get(name) ?? ss_named.get(name) ?? ss_module._scope.get(`module ${name}`)?._value ?? ss_moduleName.own(name);
  const outside = (module, extra = []) => {
    if (!stack.length) { lastCycle = null; round = new Map(); }
    stack.push(module);
    try {
      const base = ss_outsideNames(module).map((o) => { const imp = o.view ? null : importOf(module._scope.get(o.name)); return imp === NO_EXPORTS ? { ...o, unknown: true } : imp ? { ...o, imp } : o; });
      const named = soundscript.instantiatedModules([...(after.get(module) ?? ss_moduleCells(module).map((c) => c.text)), ...extra]);
      const recOf = (m) => { try { return records.recordOf(m); } catch (e) { if (e === NO_EXPORTS) return null; throw e; } };
      return [...base, ...named.flatMap((n) => { const m = moduleNamed(n); if (!m || m === module) return []; const mod = recOf(m); return [mod ? { name: n, mod } : { name: n, unknown: true }]; })];
    }
    finally { stack.pop(); }
  };
  // index(): module name -> the modules whose SoundScript cells instantiate it, read once per compiled definition
  // A cell compiled as rejected keeps no instantiate call, so it is not found.
  // A watch's module and lane 1's session are not instantiators; the lint page module is (record via viaWorker).
  const namesOf = new WeakMap();
  // a non-SoundScript definition is stored as none, so no pass reads a text twice
  const read = (v) => { let ns = namesOf.get(v._definition); if (ns === undefined) namesOf.set(v._definition, (ns = ss_isSs(v) ? soundscript.instantiatedModules([String(v._definition)]) : [])); return ns; };
  // kept until a SoundScript definition changes (indexStale): a JavaScript redefinition costs no pass
  let indexed = null;
  outside.indexStale = () => { indexed = null; };
  outside.index = () => {
    if (indexed) return indexed;
    const by = new Map();
    for (const v of runtime._variables) if (typeof v._definition === "function") for (const n of read(v)) { if (!by.has(n)) by.set(n, new Set()); by.get(n).add(v._module); }
    return (indexed = by);
  };
  // f(index) once all definitions are read; unread ones go in idle slices (cold: ~5,800 variables, ~150 ms)
  const idle = (g) => (typeof globalThis.requestIdleCallback === "function" ? globalThis.requestIdleCallback(g) : globalThis.setTimeout(() => g({ timeRemaining: () => 8 }), 0));
  outside.indexSoon = (f) => {
    const vs = indexed ? [] : [...runtime._variables].filter((v) => typeof v._definition === "function" && !namesOf.has(v._definition));
    const step = (d) => { while (vs.length && d.timeRemaining() > 2) read(vs.pop()); if (vs.length) idle(step); else f(outside.index()); };
    if (vs.length) idle(step); else f(outside.index());
  };
  // an engine session's module (a watch, lane 1) is made against its start's record, so it is not an instantiator
  // Checking it again here rejects it and loses its instance and request.
  const sessionModule = (m) => { for (const x of ss_engineSessions.sessions.values()) if (x.m === m) return true; return false; };
  outside.instantiatorsOf = (module, by = outside.index()) => new Set([...(by.get(ss_moduleName(module)) ?? [])].filter((m) => m !== module && !sessionModule(m)));
  // only a computed cell counts: an import edge alone leaves the lint page's lintOnEngine uncomputed
  outside.instantiatingVars = (m, module) => [...ss_pageVars.scope(m)].filter((r) => r.reachable && typeof r.def === "function" && read(r.variable).includes(ss_moduleName(module))).map((r) => r.variable);
  outside.instantiatesOnPage = (m, module) => outside.instantiatingVars(m, module).length > 0;
  outside.readersOf = (module, by) => new Set([...outside.consumersOf(module), ...outside.instantiatorsOf(module, by)]);
  outside.consumersOf = (module) => new Set([...runtime._variables].filter((v) => sourceOf(v)?.from === module && !sessionModule(v._module)).map((v) => v._module));
  // isImport: a variable, or onCodeChange's previous snapshot, that is a named import
  // sourceNamed: the module an import record names; after: the texts apply is about to store in a module
  outside.sourceNamed = (name) => sources.get(name) ?? null;
  outside.after = after;
  // for the engines (ss_engineServices): a module by name, its record, and its state cells
  outside.moduleNamed = moduleNamed;
  outside.recordNamed = (n) => { const m = moduleNamed(n); if (!m) return null; try { return records.recordOf(m); } catch (e) { if (e === NO_EXPORTS) return null; throw e; } };
  // an instance's members (engine-host cellsOf): the record's cells, else the module's SoundScript cell names
  outside.cellsNamed = (n) => {
    const m = moduleNamed(n);
    if (!m) return [];
    const rec = outside.recordNamed(n);
    return rec ? rec.cells.map((c) => c.cell) : [...new Set([...ss_pageVars.scope(m)].filter((r) => ss_isSs(r.variable)).map((r) => ss_keyOf(r.name)))];
  };
  // state cells read off compiled variables (no check): a state cell x compiles to viewof x, which takes state
  outside.stateCellsNamed = (n) => {
    const m = moduleNamed(n), st = soundscript.INPUTS.state;
    return m ? [...ss_pageVars.scope(m)].filter((r) => ss_isSs(r.variable) && String(r.name).startsWith("viewof ") && r.inputNames.includes(st)).map((r) => r.name.slice(7)) : [];
  };
  outside.viaWorker = viaWorker;
  outside.afterExports = afterExports;
  outside.afterDefs = afterDefs;
  outside.waiting = waiting;
  outside.stats = stats;
  outside.lacksRecord = (module) => outside(module).some((o) => o.unknown);
  // the keyed check (ss_language's types and fixpoints): keyOf reads the module's outside, which may check the modules
  // it imports (those checks are kept, so a second read finds them)
  outside.keyFrom = keyFrom;
  outside.keyOf = (m) => keyFrom(outside(m), ss_memoStamp());
  outside.keep = keep;
  // not known (null) also when the module's outside cannot be read for its key (a check of an import throws)
  outside.current = (m) => {
    const e = checked.get(m);
    if (!e || !ss_defsOf.same(e.defs, ss_defsOf(m))) return null;
    try { return e.key === outside.keyOf(m) ? e : null; } catch { return null; }
  };
  outside.checkOf = (m, why) => { if (!stack.length) round = new Map(); return checkOf(m, why); };
  ss_engineSessions.latest.put(soundscript, outside);
  outside.isImport = (v) => !!v && v._definition === identity() && typeof v._name === "string";
  return outside;
};
const _sswait_0 = function _ss_wait() {return ({
  // Wait primitives with no timer of their own; the caller gives the scheduler.
  // coalesce: the flag clears before f runs, so a call during f asks for one more run.
  // latch(): the promise settles at the first open(value); later opens do nothing.
  // ss_engineSessions keeps its own latch: an input would remake it, and its state must outlive the page's edits.
  coalesce: (f, schedule) => { let asked = false; return () => { if (asked) return; asked = true; schedule(() => { asked = false; f(); }); }; },
  latch: () => { let open; const promise = new Promise((r) => (open = r)); return { promise, open }; }
});};
const _ss33_0 = function _ss_engineSessions() {
  // No inputs, so it outlives cells remade after load or a checker edit; a session name is never taken twice.
  // latest holds the newest soundscript and ss_outside, read at call time, so a checker edit makes no new engine.
  // ready settles when ss_outside first writes latest; an engine's sources wait for it.
  const sessions = new Map();
  let n = 0;
  let open = null;
  const ready = new Promise((r) => (open = r));
  const latest = { soundscript: null, outside: null, ready, put: (ss, out) => { latest.soundscript = ss; latest.outside = out; open(); }, instantiating: null, settling: new WeakMap() };
  // refused: a lane start's error while module m is checked again carries that settle (the lint client starts again
  // after it). The settle waits in settling until a start takes it: the error a start reads is the runtime's copy
  // (module.value reads through a cell of its own), and it may come after the settle ended
  latest.refused = (m, e) => { const settled = latest.settling.get(m); latest.settling.delete(m); return settled ? Object.assign(new Error(String(e?.message ?? e)), { settled }) : e; };
  // Counts checks of the whole checker module on this thread, by reason; kept here so a checker edit keeps it.
  const onPage = { checkerOnPage: 0, why: {} };
  const countOnPage = (why) => { onPage.checkerOnPage++; onPage.why[why] = (onPage.why[why] ?? 0) + 1; };
  // records: ss_outside's record memo, keyed by the types of a check; kept here so a checker edit keeps it.
  // deferred: modules whose checker-instantiating cell was not computed when the checker's record changed.
  return { sessions, sessionName: (what) => `~${what}-${++n}`, latest, onPage, countOnPage, records: new WeakMap(), deferred: new Map() };
};
const _ss34_0 = function _ss_engineServices(ss_engineSessions,runtime,ss_pageVars,ss_moduleName,ss_module,exportModuleJS,buildModuleNames,ss_named,ss_runtimeModule,invalidation) {
  // Defined once; takes no cell a checker or runtime edit remakes; reads soundscript and ss_outside via latest.
  // Not run by a bun test (no window.lopecode there); the browser checks run it.
  const RT = "@observablehq/runtime@6.0.0", CK = "@tomlarkworthy/soundscript-checker";
  const bytes = (id) => { const c = window.lopecode.contentSync(id); return c.status === 200 ? c : null; };
  const text = (c) => new TextDecoder().decode(c.bytes);
  const { sessions, sessionName } = ss_engineSessions;
  const latest = () => { const l = ss_engineSessions.latest; if (!l.soundscript || !l.outside) throw new Error("engine services: ss_outside is not made yet"); return l; };
  const ss = () => latest().soundscript, out = () => latest().outside;
  const memberErrors = new Set();
  const services = Object.freeze({
    ready: ss_engineSessions.latest.ready,
    sources: async () => {
      // ss_outside is not an input of this cell, so an engine computed before it waits here.
      await ss_engineSessions.latest.ready;
      const names = new Set([...(runtime.mains ?? []).keys()]);
      ss_pageVars.each((r) => { if (typeof r.name === "string" && r.name.startsWith("module ")) names.add(r.name.slice(7)); });
      const modules = [...names].flatMap((n) => { const c = bytes(n); return c ? [[n, text(c)]] : []; });
      const parser = `${CK}/acorn-typescript.js.gz`, pc = bytes(parser);
      return { runtime: text(await window.lopecode.dvfBytes(RT)), modules, capsModule: ss_moduleName(ss_module),
        contents: pc ? [[parser, { status: 200, mime: "application/gzip", bytes: pc.bytes }]] : [], names: { state: ss().INPUTS.state, ref: ss().INPUTS.ref },
        flags: ss().measureFlags, flagsModule: "@tomlarkworthy/soundscript-runtime" };
    },
    hooks: { member: (...a) => ss().member(...a), isVariable: (v) => ss().isVariable(v), moduleOf: (n) => sessions.get(n)?.m ?? out().moduleNamed(n),
      cellsOf: (n, callers) => { ss_engineSessions.latest.instantiating?.(n, callers); return out().cellsNamed(n); }, stateCellsOf: (n) => sessions.get(n)?.states ?? out().stateCellsNamed(n),
      parse: (s) => ss().parseJs(s),
      // Read off the module variables, so an instance does not parse the module's text at its start.
      importsOf: (n) => { const m = out().moduleNamed(n); return m ? [...ss_pageVars.scope(m)].filter((r) => r.type === 1 && String(r.name).startsWith("module ")).map((r) => r.name.slice(7)) : null; },
      // A module made after load has no saved text; the exporter serialises the live module instead.
      gone: (n) => !out().moduleNamed(n),
      // Tells each listener (ss_lintEngine's sessions) when a member of an instance is in error.
      memberError: (n, cell, e) => { for (const h of [...memberErrors]) h(n, cell, e); },
      textOf: async (n) => { const c = bytes(n); if (c) return text(c); try { return (await exportModuleJS(n, { moduleNamesFn: (rt) => { const names = buildModuleNames(rt); for (const [k, m] of ss_named) names.set(m, { name: k, module: m }); return names; } })).source; } catch { return null; } } },
  });
  // The definition keeps the runtime module text: an export writes it, and the page defines services at each load.
  const own = ss_runtimeModule._scope.get("engineServices")?._definition, served = () => services;
  if (own) served.toString = () => String(own);
  ss_runtimeModule.redefine("engineServices", [], served);
  // Edits go through the runtime module forwardEdit: the checker bundle has its own liveEngines, always empty.
  // The observer keeps forwardEdit and liveEngines reached; an unreached liveEngines is remade empty on next read.
  // The observer has its own module so the export does not save it; an edit before it has a value waits, in order.
  let fwd = null;
  // an import in the compiled shape (a "module <name>" variable, then the import cell), which the exporter, module-map and
  // cell-map attribute; a bare module.import() is unattributed. from must be named: the variable names it (ss_moduleName)
  const importAs = (m, from, remote, local = remote) => {
    const mv = `module ${ss_moduleName(from)}`, made = m._scope.get(mv)?._type === 1 ? [] : [m.define(mv, [], () => from)];
    // its text is the exporter's, with the names written in: an export saves it, and importedCellOf reads it unrun
    const def = (_, v) => v.import(remote, local, _);
    def.toString = () => `(_, v) => v.import(${JSON.stringify(remote)}, ${JSON.stringify(local)}, _)`;
    return [...made, m.define(local, [mv, "@variable"], def)];
  };
  const held = [], km = runtime.module();
  const imps = importAs(km, ss_runtimeModule, "forwardEdit");
  const keep = km.variable({ fulfilled: (f) => { fwd = f; for (const [m, d, k] of held.splice(0)) f(m, d, k); } }).define(null, ["forwardEdit"], (f) => f);
  invalidation.then(() => { keep.delete(); for (const v of imps) v.delete(); });
  return { ...services, sessions, sessionName, latest, importAs, onMemberError: (h) => { memberErrors.add(h); return () => memberErrors.delete(h); }, forward: (module, defs, keep = true) => { if (fwd) return fwd(module, defs, keep); held.push([module, defs, keep]); return 0; } };
};
const _ss35_0 = function _ss_sent(ss_pageVars,ss_moduleName,ss_memoStamp,ss_engineServices,queueMicrotask,ss_wait,onCodeChange,invalidation) {
  // What the engines hold of each page module; take() gives the page's difference and records it as sent.
  // Every edit reaches the engines here (defineAll only defines on the page): each send is one message per module.
  // A lint client takes the stamp only after a send, so an edit by any route reaches the engines before use.
  // Not sent: module variables, dynamic variables, and engineServices (the page defines it itself).
  const CK = "@tomlarkworthy/soundscript-checker", RTM = "@tomlarkworthy/soundscript-runtime";
  // the lint page's module on this page is not the engines' copy: they define theirs from LINT_PAGE_SOURCE
  const LP = "@tomlarkworthy/soundscript-lint-page";
  // a variable made for a name read (_type 2, implicit) or a duplicate (_type 3) is not one the page defined
  const own = (r, n) => n !== LP && r.type === 1 && typeof r.name === "string" && !r.name.startsWith("module ") && !r.name.startsWith("dynamic ") && !r.name.startsWith("@") && !(n === RTM && r.name === "engineServices");
  // an import is sent as defineAll sends it; one from an unnamed module or a builtin is not sent
  // importing: a variable defined to become an import (ss_language importInputs), {from, remote} or {module, remote}:
  // sent as that import before the Runtime has computed it into one
  let by = new Map();
  const importing = new WeakMap();
  const importOf = (v) => { const w = ss_pageVars.importOf(v) ?? importing.get(v); return w ? { from: w.from ?? by.get(w.module) ?? null, remote: w.remote ?? w.name } : null; };
  const inputsOf = (v) => { const i = importOf(v); return i ? `import ${i.from} ${i.remote}` : v._inputs.map((x) => x._name).join(","); };
  // base: name -> variable name -> {def, inputs, text}; a module first seen counts as sent as it is
  const base = new Map(), modOf = new Map();
  const CORE = new Set([CK, RTM]), NONE = new Set();
  // set by ss_language: holds(m), verdict(m) (below) and rejected(def), a definition compiled as rejected (this cell
  // does not read the checker)
  const gate = { holds: null, verdict: null, rejected: null };
  // hold: module names whose difference is given but not recorded as sent
  const take = (hold = NONE) => {
    const isHeld = typeof hold === "function" ? hold : (n) => hold.has(n);
    const now = new Map();
    by = ss_moduleName.all();
    ss_pageVars.each((r) => { const n = by.get(r.module); if (n !== undefined && own(r, n)) { modOf.set(n, r.module); (now.get(n) ?? now.set(n, new Map()).get(n)).set(r.name, r.variable); } });
    const out = new Map();
    out.held = new Set();
    // the cells this difference compiles as rejected and were not: their old listeners end before it is sent
    out.rejected = [];
    for (const [n, vs] of now) {
      const b0 = base.get(n);
      // held is decided at the first difference; then writes go to a copy of the base
      let b = b0, decided = false;
      const put = () => { if (!decided) { decided = true; if (isHeld(n)) { out.held.add(n); b = new Map(b0); } } return b; };
      const rec = (v) => ({ def: v._definition, inputs: inputsOf(v), text: null });
      if (!b) { base.set(n, new Map([...vs].map(([k, v]) => [k, rec(v)]))); continue; }
      const defs = [];
      for (const [k, v] of vs) {
        const was = b.get(k), inputs = inputsOf(v), imp = importOf(v);
        // an import is the same while it names the same cell (its definition changes when the Runtime makes it one)
        if (was && was.inputs === inputs && (was.def === v._definition || imp)) continue;
        if (imp) { put().set(k, { def: v._definition, inputs, text: "" }); if (imp.from !== null) defs.push({ module: n, import: { local: k, from: imp.from, remote: imp.remote } }); continue; }
        const text = String(v._definition);
        if (was && was.inputs === inputs && (was.text ??= String(was.def)) === text) { put().set(k, { def: v._definition, inputs, text }); continue; }
        put().set(k, { def: v._definition, inputs, text });
        defs.push({ module: n, name: k, inputs: v._inputs.map((i) => i._name), definition: text });
        if (was && gate.rejected?.(v._definition) && !gate.rejected(was.def)) out.rejected.push(v);
      }
      for (const k of [...b.keys()]) if (!vs.has(k)) { put().delete(k); defs.push({ module: n, name: k, delete: true }); }
      if (defs.length) out.set(n, defs);
    }
    return out;
  };
  // the lint client in use and the memo stamp it was last sent under (ss_language sets both)
  const lint = { client: null, memoAt: null };
  // the new epoch goes before the edit's messages: sent after, an instance reruns its last request mixing the two
  // a new epoch, which drops the instance's memo, only when the memo stamp moved
  const forwardAll = (d, client) => {
    const part = [...(d.get(CK) ?? []), ...(d.get(RTM) ?? [])].filter((x) => !x.import);
    let drop = true;
    if (part.length) {
      const memo = ss_memoStamp.memo();
      drop = memo === null || memo !== lint.memoAt;
      lint.memoAt = memo;
      const e = client?.editDefs ? client.editDefs(CK, drop) : [];
      if (e.length) ss_engineServices.forward(CK, e);
    }
    for (const [n, defs] of d) ss_engineServices.forward(n, defs);
    if (part.length) client?.define(part, true, drop, true);
  };
  // a difference with a newly rejected cell waits until the Runtime computed it (its old listener ended), so no
  // instance value reaches that listener; later sends go after it, in order
  let chain = null;
  const send = (d, client = lint.client) => {
    const waits = (d.rejected ?? []).map((v) => v._module.value(v._name).then(() => {}, () => {}));
    if (!waits.length && !chain) return forwardAll(d, client);
    const c = Promise.all([chain, ...waits]).then(() => forwardAll(d, client));
    chain = c;
    c.catch((e) => console.error(e)).finally(() => { if (chain === c) chain = null; });
  };
  take();
  let lpChanged = false;
  // A checker or runtime edit outside an apply goes to no engine until lint.verdict on the lint page's cells.
  // Not ok ([engine-move]): nothing is forwarded; a change made while the verdict ran is checked again.
  // An edit of a module a page cell instantiates is held until gate.verdict settles those cells (rejected first).
  const vers = new Map(), checking = new Set();
  // checked: modules an apply defined after checking their instantiators (and the readers it defined with them)
  const checked = new Set();
  // a checker or runtime edit whose verdict is known ok for the present stamp (an apply's) is not held
  const holdOf = () => { const core = !!lint.client && !lint.known?.()?.ok; return (n, m = modOf.get(n)) => (CORE.has(n) ? core : !!m && holds(m) && !checked.has(m)); };
  const holds = (m) => !!gate.holds && gate.holds(m);
  // send what is not held; what is held stays not recorded as sent
  const sendFree = (d) => {
    const rest = new Map([...d].filter(([n]) => !d.held.has(n)));
    rest.rejected = d.rejected.filter((v) => !d.held.has(by.get(v._module)));
    if (rest.size) send(rest);
  };
  const verifyModule = (n) => {
    if (checking.has(n)) return;
    checking.add(n);
    const v0 = vers.get(n) ?? 0;
    (async () => {
      try { const m = modOf.get(n); if (m) await gate.verdict?.(m); } catch (e) { console.error(e); }
      checking.delete(n);
      // a change made while its instantiators were checked is checked again
      if ((vers.get(n) ?? 0) !== v0) { queueMicrotask(sync); return; }
      const h = holdOf();
      sendFree(take((x) => x !== n && h(x)));
    })();
  };
  let verifying = null;
  const after = [];
  lint.holding = () => verifying !== null;
  lint.afterHold = (f) => { if (verifying) after.push(f); else f(); };
  const verify = () => {
    if (verifying) return;
    verifying = (async () => {
      let v = null;
      try { v = await lint.verdict?.(); } catch (e) { console.error(e); }
      verifying = null;
      if (v && v.stamp !== lint.stamp?.()) { queueMicrotask(sync); return; }
      if (v?.ok) { const h = holdOf(); sendFree(take((x) => !CORE.has(x) && h(x))); }
      // what waited for the verdict runs now: in the worker when the edit was sent, else on this thread
      for (const f of after.splice(0)) f();
    })();
  };
  const sync = () => {
    const d = take(holdOf());
    checked.clear();
    sendFree(d);
    if (d.held.has(CK) || d.held.has(RTM)) verify();
    for (const n of d.held) if (!CORE.has(n)) verifyModule(n);
    // no checker or runtime difference from the engines: the client takes the stamp
    if (!d.size) lint.client?.align();
    // the lint page checked again may repair the client's failed start
    if (lpChanged) { lpChanged = false; lint.client?.retry?.(); }
  };
  const ask = ss_wait.coalesce(sync, queueMicrotask);
  const off = onCodeChange(({ variable, previous }) => {
    const m = (variable ?? previous)?._module;
    // a temporary variable (module.value's, unnamed) or an engine's dynamic bridge is not a change of the lint page
    const nm = (variable ?? previous)?._name;
    if (m && !lpChanged && typeof nm === "string" && !nm.startsWith("dynamic ") && by?.get(m) === LP) lpChanged = true;
    const n = m && by?.get(m);
    if (n) vers.set(n, (vers.get(n) ?? 0) + 1);
    ask();
  });
  invalidation.then(off);
  // busy: a held difference waits for its verdict, or a send for a rejected cell
  const busy = () => verifying !== null || checking.size > 0 || chain !== null;
  return { take, send, sync, lint, CK, RTM, CORE, gate, checked, importing, busy };
};
const _ss36_0 = async function _ss_lintEngine(ss_engineServices,ss_checkerModule,runtime,ss_module,ss_runtimeModule,realize,ss_pageVars,ss_memoStore,ss_memoStamp,ss_sent,invalidation) {
  // Runs every lint request on an engine instance of the checker (its lintClient); bun tests have no page Runtime.
  // Reads only cells a checker or runtime edit does not remake, so the client, session and instance outlive it.
  // Such an edit reaches the instance via forwardEdit; an edit of workerEngine or its inputs still remakes it.
  const CK = "@tomlarkworthy/soundscript-checker", RTM = "@tomlarkworthy/soundscript-runtime", LP = "@tomlarkworthy/soundscript-lint-page", ENGINE = "workerEngine";
  const latest = ss_engineServices.latest;
  const lintClient = await ss_checkerModule.value("lintClient");
  // a state cell's values are read at each commit (its handle's input event), not after a page compute
  const tellOf = (f) => { let h = null; const tell = () => { try { f(h.value); } catch (e) { console.error("engine:", e); } }; return (x) => { if (!x) return; if (x !== h) { h?.removeEventListener("input", tell); h = x; h.addEventListener("input", tell); } tell(); }; };
  // observe cells of from in a module of its own (not saved), through imports of the compiled shape; f gets their values
  // own: from is a session's bare module, observed in itself. A module variable naming it would make it a page module
  // (ss_moduleName.all: ss_sent would forward its cells), and a bare import is one cell-map cannot attribute
  const observeIn = (from, observe, states, own = false) => {
    const km = own ? from : runtime.module(), made = [];
    // r: told when the cell is in error (the page rejected the lint page's cell)
    for (const [n, f, r] of observe) {
      const st = !!f && states.includes(n), name = st ? `viewof ${n}` : n;
      made.push(...(own ? [] : ss_engineServices.importAs(km, from, name)), km.variable({ ...(st ? { fulfilled: tellOf(f) } : f ? { fulfilled: f } : {}), ...(r ? { rejected: r } : {}) }).define(null, [name], (x) => x));
    }
    return () => { for (const v of made) v.delete(); };
  };
  // an error of the lint page's cells or a checker instance member fails the session; its requests then run here
  const errorsTo = (h) => { const why = (e) => String(e?.message ?? e); const off = ss_engineServices.onMemberError((n, cell, e) => { if (n === CK) h(`${cell}: ${why(e)}`); }); return { rejected: (e) => h(why(e)), off }; };
  const start = async () => {
    let f = () => {}, h = () => {};
    const lp = await ss_module.value(`module ${LP}`), E = errorsTo((why) => h(why));
    const stop = observeIn(lp, [["lintNow", (x) => f(x)], ["showLint", null, E.rejected], ["lintOnEngine", null, E.rejected]], latest().outside.stateCellsNamed(LP));
    const close = () => { E.off(); stop(); };
    // await the first value, so a failed instantiate or a rejected listener ([engine-move]) fails here
    try { await lp.value("lintOnEngine"); await lp.value("showLint"); } catch (e) { close(); throw latest().refused(lp, e); }
    const ask = await lp.value("askLint"), store = await lp.value("storeLint");
    return { ask, store, onAnswer: (g) => { f = g; }, onError: (g) => { h = g; }, close };
  };
  // watch: an instance's cell observed into a state cell; compiled from the module's record at the watch's start
  const RUNTIME = () => new Map(latest().soundscript.RUNTIME_CELLS.map((n) => [latest().soundscript.INPUTS[n], n]));
  const watch = async (module, name, f, type) => {
    const ss = latest().soundscript, rec = latest().outside.recordNamed(module);
    if (!rec) throw new Error(`watch: no module ${module} on the page`);
    const T = `(${type})`;
    const source = `const watched = (${ENGINE}) => ${ENGINE}.instantiate(${JSON.stringify(module)});
const watchSeen = (): StateCell<readonly ${T}[]> => state<readonly ${T}[]>([]);
const watchAdd = (watchSeen: State<readonly ${T}[]>) => action((v: ${T}) => watchSeen.update((l) => [...l, v]));
const watchOn = (watched, watchAdd: Action<[${T}]>) => on(watched.${name}, watchAdd);`;
    const texts = ss.splitCells(source, true);
    const check = ss.checkCells(texts, true, [{ name: ENGINE, imp: ss.engineImport(ENGINE) }, { name: module, mod: rec }]).result;
    const bad = check.cells.filter((c) => c.status !== "ok");
    if (bad.length) throw new Error(`the watch cells do not check: ${bad.map((c) => `${c.name} ${c.status}`).join(", ")}`);
    const mname = ss_engineServices.sessionName("lint-watch"), states = [...check.facts.values()].filter((x) => x.returnsRef).map((x) => x.name);
    const ctx = { ...ss.contextFromCheck(check), inputs: ss.inputsIn(false), module: mname };
    const vars = texts.flatMap((t) => ss.compileCell(t, true, ctx, null));
    const m = runtime.module(), imps = [], R = RUNTIME();
    for (const i of new Set(vars.flatMap((v) => v.inputs))) {
      // in the compiled shape, which module-map and cell-map attribute
      if (R.has(i)) imps.push(...ss_engineServices.importAs(m, ss_runtimeModule, R.get(i), i));
      else if (i.startsWith("ss_imp_")) imps.push(...ss_engineServices.importAs(m, ss_runtimeModule, ENGINE, i));
    }
    const fns = await realize(vars.map((v) => v.definition), runtime);
    const made = vars.map((v, k) => m.variable().define(v.name, v.inputs, fns[k]));
    ss_engineServices.sessions.set(mname, { m, states });
    let n = 0;
    const stop = observeIn(m, [["watchSeen", (l) => { for (; n < l.length; n++) f(l[n]); }], ["watchOn", null]], states, true);
    const close = () => { stop(); ss_engineServices.sessions.delete(mname); for (const v of [...made, ...imps]) v.delete(); };
    try { await m.value("watched"); } catch (e) { close(); throw e; }
    return close;
  };
  // startWhole: the lint page's built cells redefined in a module of their own, on a second Worker engine
  // ss_variable, ss_listen and ss_out name this module: the lint page's name would end the first session's listener
  let wholeEngine = null;
  const startWhole = async () => {
    const lp = await ss_module.value(`module ${LP}`), variable = await lp.value("ss_variable"), listen = await lp.value("ss_listen"), out = await lp.value("ss_out");
    wholeEngine ??= await (await ss_runtimeModule.value("engineFor"))("worker", ss_engineServices);
    const mname = `${LP}${ss_engineServices.sessionName("whole")}`, m = runtime.module(), states = latest().outside.stateCellsNamed(LP);
    // copy only the variables the session reads and their inputs, as built; @variable and invalidation are its own
    // With no ss_rejected the module is not one the tooling hosts, so no edit pass checks it.
    // An implicit variable (a builtin such as Generators) is not copied: this module resolves its own.
    const need = new Set(), walk = (n) => { const v = lp._scope.get(n); if (!v || v._type !== 1 || need.has(n) || n === "@variable" || n === "invalidation") return; need.add(n); if (!(v._inputs.length === 1 && v._inputs[0]._module !== lp)) for (const i of v._inputs) walk(i._name); };
    for (const n of ["lintNow", "showLint", "lintOnEngine", "askLint", "storeLint"]) walk(n);
    for (const name of need) {
      const v = lp._scope.get(name);
      const from = v._inputs.length === 1 && v._inputs[0]._module !== lp ? v._inputs[0] : null;
      // the module name the compiled cells give a Variable and a listener's key is this module's
      if (name === "ss_variable") m.define(name, [], () => (mod, cell) => variable(mod === LP ? mname : mod, cell));
      else if (name === "ss_listen") m.define(name, [], () => (l, cell, inv, mod) => listen(l, cell, inv, mod === LP ? mname : mod));
      else if (name === "ss_out") m.define(name, [], () => Object.assign((...a) => out(...a), out, { cell: (f, cell, mode, mod) => out.cell(f, cell, mode, mod === LP ? mname : mod) }));
      else if (name.startsWith("ss_imp_")) m.define(name, [], () => wholeEngine);
      // importAs may have made it: a second definition would make both fail
      else if (m._scope.get(name)?._type === 1) continue;
      // in the compiled shape, which module-map and cell-map attribute
      else if (from) ss_engineServices.importAs(m, from._module, from._name, name);
      else m.variable().define(name, v._inputs.map((i) => i._name), v._definition);
    }
    ss_engineServices.sessions.set(mname, { m, states });
    let f = () => {}, e = () => {};
    const E = errorsTo((why) => e(why));
    const stop0 = observeIn(m, [["lintNow", (x) => f(x)], ["showLint", null, E.rejected], ["lintOnEngine", null, E.rejected]], states, true), stop = () => { E.off(); stop0(); };
    // g: the instance remade (a checker record settle) or failed; the client moves this lane's requests to lane 0
    let g = () => {};
    m.variable({ pending: () => g("pending"), fulfilled: () => g("ok"), rejected: () => g("failed") }).define(null, ["lintOnEngine"], (x) => x);
    // delete each variable on its own: one delete throws (Generators builtin) and would leave the instance alive
    const close = () => { g = () => {}; stop(); ss_engineServices.sessions.delete(mname); for (const r of ss_pageVars.of(m)) try { r.variable.delete(); } catch {} };
    // never refused: its handles name this module (the callers), which is never deferred; latest().refused would take lane 0's settle
    try { await m.value("lintOnEngine"); await m.value("showLint"); } catch (x) { close(); throw x; }
    const ask = await m.value("askLint"), store = await m.value("storeLint");
    return { ask, store, onAnswer: (h) => { f = h; }, onInstance: (h) => { g = h; }, onError: (h) => { e = h; }, close };
  };
  const client = lintClient({ start, startWhole, memoRaw: (n) => ss_memoStore.raw(n), stamp: () => ss_memoStamp(), checker: CK, runtime: RTM,
    forward: (m, defs, keep) => ss_engineServices.forward(m, defs, keep), resync: () => { if (ss_sent.lint.client === client) ss_sent.sync(); }, now: () => performance.now(), watch });
  // on remake this client stops, so a holder of the old ss_language checks on this thread
  // the whole checks' Worker ends with the cell; otherwise one leaked per remake
  invalidation.then(async () => { client.restart(); client.control.off = true; if (wholeEngine) for (const e of await ss_runtimeModule.value("liveEngines")) if (e.engine === wholeEngine) e.close(); });
  return client;
};
const _ss37_0 = function _ss_outsideNames(ss_pageVars,ss_isSs,soundscript) {return ((module) => {
  // ss_outside without imp
  const names = new Map();
  for (const r of ss_pageVars.of(module)) {
    if (typeof r.name !== "string" || typeof r.def !== "function") continue;
    if (ss_isSs(r.variable)) continue;
    const view = r.name.startsWith("viewof ");
    const name = view ? r.name.slice(7) : r.name;
    if (!/^[\w$]+$/.test(name) || name.startsWith("ss_imp_") || soundscript.RUNTIME_CELLS.some((n) => soundscript.INPUTS[n] === name)) continue;
    names.set(name, view || !!names.get(name));
  }
  return [...names].sort(([a], [b]) => (a < b ? -1 : 1)).map(([name, view]) => (view ? { name, view } : { name }));
});};
const _ss38_0 = function _ss_check(ss_checkerModule,ss_engineSessions,ss_moduleCells,soundscript,ss_outside,ss_memo) {return ((module, why = "ss_check") => {
  // why: the reason a check of the checker module is counted under (ss_engineSessions.onPage).
  if (module === ss_checkerModule) ss_engineSessions.countOnPage(why);
  const cells = ss_moduleCells(module);
  const texts = cells.map((c) => c.text);
  const { result } = soundscript.checkCells(texts, true, ss_outside(module), ss_memo(module, texts));
  return { cells, source: cells.map((c) => c.text).join("\n\n"), result, states: soundscript.cellStates(result) };
});};
const _ss39_0 = function _ss_context(ss_checkerModule,ss_engineSessions,soundscript,ss_outside,ss_memo,ss_runtimeModule,ss_moduleName) {return ((texts, module, why = "ss_context") => {
  if (module && module === ss_checkerModule) ss_engineSessions.countOnPage(why);
  // Only cells the checker accepts run; any other compiles to a definition that raises the checker's messages.
  return { ...soundscript.contextFromCheck(soundscript.checkCells(texts, true, module ? ss_outside(module) : null, ss_memo(module, texts)).result), inputs: soundscript.inputsIn(!!module && module === ss_runtimeModule), module: ss_moduleName(module) };
});};
const _ss40_0 = function _ss_source(soundscript,ss_moduleCells) {return ((module) => soundscript.joinCells(ss_moduleCells(module).map((c) => c.text)));};
const _ss41_0 = function _ss_roundtrip(ss_moduleCells,ss_context,soundscript) {return ((module) => {
  let n = 0;
  const cells = ss_moduleCells(module);
  const ctx = ss_context(cells.map((c) => c.text), module);
  for (const c of cells) {
    for (const d of soundscript.compileCell(c.text, true, ctx, c.key)) {
      const v = module._scope.get(d.name);
      if (!v) throw new Error(`${d.name}: no variable`);
      if (String(v._definition) !== d.definition) throw new Error(`${d.name}: the definition does not recompile to itself`);
      if (JSON.stringify(v._inputs.map((i) => i._name)) !== JSON.stringify(d.inputs)) throw new Error(`${d.name}: inputs ${v._inputs.map((i) => i._name)} vs ${d.inputs}`);
      n++;
    }
  }
  return n;
});};
const _ss42_0 = function _ss_instances() {return (new WeakSet());};
const _ss43_0 = function _ss_deleted(soundscript) {
  // The runtime does not resolve a deleted variable's invalidation; one deletion reaches apply and onCodeChange.
  const done = new WeakSet();
  return (v) => { if (done.has(v)) return; done.add(v); soundscript.release(v._value); };
};
const _ss44_0 = function _ss_instance(ss_pageVars,ss_isSs,realize,runtime,ss_instances,ss_moduleName,soundscript,observe,ss_deleted) {return (async (module, invalidation) => {
  // A copy of module's SoundScript cells in its own module, so a test drives its own state cells and listeners.
  // Inputs its cells do not define (ss, ss_now, ...) are read from module.
  const vars = ss_pageVars.of(module).filter((r) => typeof r.name === "string" && ss_isSs(r.variable)).map((r) => r.variable);
  const names = new Set(vars.map((v) => v._name));
  // Generators, like invalidation, is the runtime's own, so the instance module resolves it itself
  const outside = new Set(vars.flatMap((v) => v._inputs.map((i) => i._name)).filter((n) => !names.has(n) && n !== "invalidation" && n !== "@variable" && n !== "Generators"));
  const fns = await realize(vars.map((v) => String(v._definition)), runtime);
  const inst = runtime.module();
  ss_instances.add(inst);
  // The copy passes its own name, so it shares no handle, listener, crossing or run (out.cell) with module's.
  const copy = ss_moduleName(inst), out = soundscript.out;
  const own = { [soundscript.INPUTS.events]: (_, ...a) => soundscript.events(copy, ...a), [soundscript.INPUTS.listen]: (l, cell, inv) => soundscript.listen(l, cell, inv, copy), [soundscript.INPUTS.cross]: (v, s, p) => soundscript.cross(v, s, p, copy),
    [soundscript.INPUTS.out]: Object.assign((...a) => out(...a), out, { cell: (f, cell, mode) => out.cell(f, cell, mode, copy) }) };
  for (const n of outside) inst.define(n, [], n in own ? () => own[n] : () => module.value(n));
  const made = vars.map((v, i) => inst.define(v._name, v._inputs.map((x) => x._name), fns[i]));
  const cancels = made.map((v) => observe(v, {}));
  invalidation.then(() => { cancels.forEach((c) => c()); for (const { variable: v } of ss_pageVars.of(inst)) { ss_deleted(v); v.delete(); } });
  return inst;
});};
const _sssweep_0 = function _ss_sweep(ss_moduleName,ss_engineSessions,ss_runtimeModule,soundscript,runtime) {return (() => {
  // Stops listeners and events that no variable holds. The keys ("<cell> in <module>" of every variable) hold what a
  // cell's run made until the runtime stores its value, some microtasks later: a sweep can fall between.
  // A lint session's module is a bare module: its name is its sessions entry, the name its cells' runs give.
  // eventKeys: the keys of events cells, the one compiled cell that takes the events runtime cell (tcExprParts)
  const values = new Set(), keys = new Set(), eventKeys = new Set(), named = ss_moduleName.all();
  for (const [n, x] of ss_engineSessions.sessions) if (!named.has(x.m)) named.set(x.m, n);
  const nameOf = (m) => { if (!named.has(m)) named.set(m, ss_moduleName(m)); return named.get(m); };
  const isEvents = (x) => { const ev = x._module === ss_runtimeModule ? "events" : soundscript.INPUTS.events; return x._inputs.some((i) => i._name === ev); };
  for (const x of runtime._variables) {
    values.add(x._value);
    if (typeof x._name !== "string") continue;
    const k = `${x._name} in ${nameOf(x._module)}`;
    keys.add(k);
    if (isEvents(x)) eventKeys.add(k);
  }
  soundscript.sweep(values, keys, eventKeys);
});};
const _ss45_0 = function _ss_lifecycle(ss_isSs,ss_wait,ss_sweep,soundscript,ss_language,ss_outside,ss_engineSessions,queueMicrotask,ss_instances,ss_deleted,onCodeChange,runtime,ss_moduleName,ss_keyOf,invalidation) {
  // onCodeChange diffs snapshots: a variable added and deleted between two gives no event; settle recompiles all.
  // sweep stops orphan listeners and events: the runtime does not resolve a deleted variable invalidation.
  const isSs = ss_isSs;
  const touched = new Set(), redefined = new Set();
  // ss: a SoundScript variable or an outside name changed, so sweep and the listener order run; a JavaScript
  // Redefinition alone only looks for modules that instantiate its module.
  let ssChanged = false;
  const schedule = (ss) => { ssChanged ||= ss; run(); };
  const run = ss_wait.coalesce(() => {
    if (ssChanged) {
      ss_sweep();
      soundscript.listenerOrderChanged();
    }
    ssChanged = false;
    // Once settled, recheck the module's readers in other modules, and its instantiators when its record may change.
    const now = new Set(touched), recs = new Set([...now, ...redefined]);
    touched.clear();
    redefined.clear();
    const again = (ms) => Promise.all(ms.filter((c) => !now.has(c)).map((c) => ss_language.settle(c)));
    for (const m of now) ss_language.settle(m).then(() => again([...ss_outside.consumersOf(m)])).catch((e) => console.error(e));
    // Instantiators are read after the settles (settle is serial); of the checker, only those computed on the page.
    const onPage = (c, m) => !ss_outside.viaWorker(m) || ss_outside.instantiatesOnPage(c, m) || ss_language.selfFed(c) || (ss_engineSessions.deferred.has(c) || ss_engineSessions.deferred.set(c, null), false);
    if (recs.size) ss_outside.indexSoon((by) => { for (const m of recs) again([...ss_outside.instantiatorsOf(m, by)].filter((c) => onPage(c, m))).catch((e) => console.error(e)); });
  }, queueMicrotask);
  // A checker edit remakes this cell, and onCodeChange events in the gap reach no lifecycle.
  // So the snapshot lives in ss_engineSessions (no inputs); a new lifecycle gives the difference as events.
  const snap = (v) => ({ variable: v, _module: v._module, _name: v._name, _definition: v._definition, _inputs: v._inputs.map((i) => i._name) });
  const seen = ss_engineSessions.lifecycleSeen;
  const handle = ({ variable, previous }) => {
    if (variable) { if (previous && seen?.get(variable)?._definition === variable._definition) return; seen?.set(variable, snap(variable)); }
    else seen?.delete(previous.variable);
    const module = variable?._module ?? previous?._module;
    // meta: a module the meta layer manages has one writer, its install; outside writes are not recompiled here
    { const meta = ss_language.route.of?.(module); if (meta && meta.owns(module)) { if (variable === null) ss_deleted(previous.variable); meta.outside(module, { variable, previous }); return; } }
    // A redefined cell (also a JavaScript cell given or losing /** pure */) may change the module's record.
    if (variable && previous && module && !ss_instances.has(module)) redefined.add(module);
    // A cell in another language added, deleted or renamed changes what its SoundScript readers check against.
    // An import made, redefined or removed changes the type a reader takes from it.
    const importChanged = ss_outside.isImport(variable) || ss_outside.isImport(previous);
    const outsideNamed = !isSs(variable) && !isSs(previous) && (variable?._name !== previous?._name || importChanged) && ss_language.hosts(module) && !ss_instances.has(module);
    if (outsideNamed) touched.add(module);
    else if (!isSs(variable) && !isSs(previous)) { if (redefined.has(module)) schedule(false); return; }
    ss_outside.indexStale();
    if (variable === null && !outsideNamed) ss_deleted(previous.variable);
    if (ss_language.hosts(module) && !ss_instances.has(module)) touched.add(module);
    schedule(true);
  };
  const off = onCodeChange(handle);
  if (!seen) ss_engineSessions.lifecycleSeen = new Map([...runtime._variables].map((v) => [v, snap(v)]));
  else {
    const now = runtime._variables;
    for (const v of now) { const p = seen.get(v); if (!p || p._definition !== v._definition) handle({ variable: v, previous: p ?? null }); }
    for (const [v, p] of [...seen]) if (!now.has(v)) handle({ variable: null, previous: p });
  }
  // Listeners of one events cell run in save order: module name, then place among that module's variables (S7.7).
  // A value is placed by the variable its key names ("<cell> in <module>", as the sweep names variables): a listener
  // attaches in its cell's run, before the Runtime stores it as the cell's value. By value when the key names none.
  soundscript.setListenerOrder((values, keys = []) => {
    const want = new Set(values), at = new Map(), seen = new Map(), wantKey = new Set(keys.filter(Boolean)), atKey = new Map();
    const named = ss_moduleName.all();
    for (const [n, x] of ss_engineSessions.sessions) if (!named.has(x.m)) named.set(x.m, n);
    // an unnamed module (an instance copy, "~…") is named only when a key names a "~" module no named one has
    const known = new Set(named.values()), open = [...wantKey].some((k) => { const mn = k.slice(k.indexOf(" in ") + 4); return mn.startsWith("~") && !known.has(mn); });
    const nameOf = (m) => named.get(m) ?? (open ? named.set(m, ss_moduleName(m)).get(m) : null);
    for (const v of runtime._variables) {
      const n = (seen.get(v._module) ?? 0) + 1;
      seen.set(v._module, n);
      if (want.has(v._value) && !at.has(v._value)) at.set(v._value, [v._module, n]);
      const mn = wantKey.size && typeof v._name === "string" ? nameOf(v._module) : null, k = mn === null ? null : `${v._name} in ${mn}`;
      if (k !== null && wantKey.has(k) && !atKey.has(k)) atKey.set(k, [v._module, n]);
    }
    return values.map((x, i) => { const p = (keys[i] && atKey.get(keys[i])) || at.get(x); return p ? [nameOf(p[0]) ?? ss_moduleName(p[0]), p[1]] : null; });
  });
  // the name an error report gives an action: the SoundScript cell whose value it is
  soundscript.actionNamer.of = (a) => { for (const v of runtime._variables) if (v._value === a && isSs(v)) return ss_keyOf(v._name); return null; };
  invalidation.then(() => { off(); soundscript.setListenerOrder(null); soundscript.actionNamer.of = null; });
  return "a change outside apply recompiles its module and stops listeners and events no variable holds";
};
const _ss46_0 = function _ss_language(ss_isSs,ss_keyOf,soundscript,ss_moduleCells,ss_outside,ss_runtimeModule,ss_moduleName,ss_memo,ss_checkerModule,ss_engineSessions,ss_lintEngine,ss_sent,ss_pageVars,ss_memoStamp,ss_check,globalThis,ss_engineServices,realize,runtime,ss_module,ss_keepEntry,repositionSetElement,ss_deleted,ss_memoStore,ss_context,ss_defsOf,ss_wait,EventTarget,Inspector,ss_highlight) {
  const tsx = true;
  const isSs = ss_isSs;
  const keyOf = ss_keyOf;
  const moduleOf = (variables, cell) => variables.find((v) => v?._module)?._module ?? cell?.module?.module;
  const family = (module, key) => (key.startsWith("type ") ? [soundscript.variableName(key)] : [soundscript.variableName(key), soundscript.handleName(key)]).map((n) => module?._scope?.get(n)).filter(isSs);
  // a name read before it is defined has the Runtime's placeholder (_type 2), which a definition takes: not defined
  // (a duplicate, _type 3, is); for apply's duplicate rules (prep, finish) and the imports it adds (importInputs)
  const defined = (module, n) => !!module?._scope?.has(n) && module._scope.get(n)._type !== 2;
  // a cell stored as "<name> (2)" because a cell in another language holds <name> keeps its rejected definition:
  // compiled again it would take <name> (the module's check gives it no message) and break that cell
  const heldByOther = (module, c) => soundscript.isDuplicateKey(c.key) && ((n) => !!n && defined(module, n) && !isSs(module._scope.get(n)))(soundscript.declaredName(c.text));
  const ownKey = (variables) => { const v = variables.find(isSs); return v ? keyOf(v._name) : null; };
  const sourceOf = (v) => soundscript.decompileVariable(String(v._definition));

  const decompile = async (variables) => {
    for (const v of variables) if (isSs(v)) { const s = sourceOf(v); if (s !== null) return s; }
    // a state cell's value variable holds no source; its handle variable does
    const key = ownKey(variables);
    for (const v of family(moduleOf(variables), key)) { const s = sourceOf(v); if (s !== null) return s; }
    throw new Error(`no SoundScript source for ${key}`);
  };

  // the last stored edit's effect, per module and cell, shown on that cell while its text is unchanged
  const lastEffect = new WeakMap();
  // an editor's overlay of draft entries (ss_memo), on its variables array, so it goes with the editor
  const OVERLAY = Symbol.for("soundscript.incr.overlay");
  const overlayOf = (variables) => {
    if (!Object.isExtensible(variables)) return null;
    if (!variables[OVERLAY]) Object.defineProperty(variables, OVERLAY, { value: new Map(), configurable: true });
    return variables[OVERLAY];
  };

  // what check reads of the runtime first: the module, its stored texts, where the edit goes, names it may take
  const prep = (source, variables = [], cell) => {
    const module = moduleOf(variables, cell);
    const cells = ss_moduleCells(module);
    const oldKey = ownKey(variables);
    // an edit that takes the name of another cell is stored as "<name> (2)" and rejected
    const named = soundscript.declaredName(source);
    const takesCell = !!named && named !== oldKey && cells.some((c) => c.key === named);
    const there0 = named && named !== oldKey && defined(module, named) ? module._scope.get(named) : null;
    const takesOther = !takesCell && !!there0 && !isSs(there0) && !variables.includes(there0);
    let otherHint = null;
    if (takesOther) {
      let k = 2;
      while (module._scope.has(soundscript.variableName(`${named} (${k})`))) k++;
      otherHint = `${named} (${k})`;
    }
    const outside = module ? ss_outside(module, [source]).filter((o) => !(takesOther && o.name === named)) : null;
    const q = { source, before: cells.map((c) => c.text), index: cells.findIndex((c) => c.key === oldKey), takesCell, takesOther, named, hint: oldKey, otherHint, outside,
      inputsRuntime: !!module && module === ss_runtimeModule, moduleName: ss_moduleName(module) };
    return { module, oldKey, q };
  };
  const memoOn = (P, variables) => (which, texts) => ss_memo(P.module, texts, which === "after" ? overlayOf(variables) : null);
  // soundscript.lintCore's result with the problems of the names the edit would define that the module has already
  const finish = (P, C, variables) => {
    if (C.early) return { ok: false, store: false, problems: C.problems };
    const own = new Set([...variables, ...(P.oldKey ? family(P.module, P.oldKey) : [])]);
    const dups = [];
    let store = true;
    for (const n of C.defNames) {
      const there = defined(P.module, n) ? P.module._scope.get(n) : null;
      if (there && !own.has(there)) { store = false; dups.push({ line: 1, rule: "duplicate-cell", msg: `${n} is already defined in this module, so this edit is not stored` }); }
    }
    const problems = [...dups, ...C.problems];
    return { ...C, ok: problems.length === 0 && C.state === "ok", store, problems };
  };
  // {ok, store, problems: [{line, rule, msg}] relative to source, effect, defs, texts, state}
  // every edit is stored except one that names no cell; another cell's name is stored as "<name> (2)", rejected
  // lintCore on this thread; a check of the checker module is counted with its reason (ss_engineSessions.onPage)
  const lintHere = (P, variables, why) => { if (P.module === ss_checkerModule) ss_engineSessions.countOnPage(why); return soundscript.lintCore(memoOn(P, variables), P.q); };
  const checkWith = (source, variables = [], cell, why = "check") => {
    const P = prep(source, variables, cell);
    return { P, r: finish(P, lintHere(P, variables, why), variables) };
  };
  const check = (source, variables = [], cell) => checkWith(source, variables, cell).r;
  // the same on an engine: null when a newer request replaced it; on this thread when the client cannot be used
  // every such request goes to lintPort, an engine instance of the checker (ss_lintEngine)
  const lintPort = ss_lintEngine;
  ss_sent.lint.client = lintPort;
  // the verdict ss_sent waits for before an outside edit of the checker or runtime goes to an engine
  // the checker record is made on this thread (no engine may run the new code yet), the lint page checked under it
  // kept per memo stamp, so a held edit is not checked twice
  let verdictAt = null;
  // the verdict itself: no cell of the lint page is compiled as rejected (a rejected cell reads ss_rejected)
  const lintPageOk = () => { const lp = ss_outside.moduleNamed("@tomlarkworthy/soundscript-lint-page"); return !lp || ![...ss_pageVars.scope(lp)].some((r) => r.inputNames.includes(soundscript.INPUTS.rejected)); };
  // from the whole-check lane (its present code is verified; the held edit was not sent)
  // else, on its error, from a check on this thread; null when the stamp moved meanwhile
  const verdictExports = async (stamp) => {
    const C = await lintPort.checkHeld(withExports(ss_checkerModule, { whole: true, before: ss_moduleCells(ss_checkerModule).map((c) => c.text), outside: ss_outside(ss_checkerModule), inputsRuntime: false, moduleName: ss_moduleName(ss_checkerModule) })).catch(() => false);
    if (ss_memoStamp() !== stamp) return null;
    const x = C?.types ? exportsOfReply(ss_checkerModule, C.exports) : null;
    if (x) return { x, via: "lane" };
    const r = ss_check(ss_checkerModule, "verdict").result;
    return { x: { types: r.exports.types, decls: r.exports.decls }, via: "page" };
  };
  ss_sent.lint.verdict = async () => {
    const stamp = ss_memoStamp();
    if (verdictAt?.stamp === stamp) return verdictAt;
    const got = await verdictExports(stamp);
    // a newer stamp: this answer is not used (ss_sent asks again)
    if (!got) return { stamp, ok: false };
    exportsLanded(ss_checkerModule, got.x);
    const lp = ss_outside.moduleNamed("@tomlarkworthy/soundscript-lint-page");
    if (lp) { ss_engineSessions.deferred.delete(lp); ss_outside.waiting.delete(lp); await settle(lp); }
    const ok = lintPageOk();
    verdictAt = { stamp, ok };
    return verdictAt;
  };
  ss_sent.lint.stamp = () => ss_memoStamp();
  // an apply knows its stamp's verdict: ss_sent then sends the edit (ok) or holds it, asking no check (not ok)
  ss_sent.lint.ok = (stamp) => { verdictAt = { stamp, ok: true }; };
  ss_sent.lint.notOk = (stamp) => { verdictAt = { stamp, ok: false }; };
  ss_sent.lint.known = () => (verdictAt?.stamp === ss_memoStamp() ? verdictAt : null);
  // the cells on the page that instantiate a module (as the lifecycle's instantiate recheck)
  const instantiatorsHere = (m) => [...ss_outside.instantiatorsOf(m)].filter((c) => !ss_outside.viaWorker(m) || ss_outside.instantiatesOnPage(c, m) || selfFed(c));
  ss_sent.gate.holds = (m) => instantiatorsHere(m).length > 0;
  ss_sent.gate.verdict = (m) => Promise.all(instantiatorsHere(m).map((c) => settle(c)));
  ss_sent.gate.rejected = (def) => soundscript.compiledKind(String(def))?.callee === "rejected";
  if (typeof globalThis.requestIdleCallback === "function") globalThis.requestIdleCallback(() => lintPort.warm());
  const checkAsync = (source, variables = [], cell) => {
    const P = prep(source, variables, cell);
    // r.epoch: the checker epoch of the result; r.here: checked on this thread
    const at = (r, e = lintPort.epoch(), here = true) => Object.assign(r, { epoch: e, here });
    if (!lintPort.usable()) return Promise.resolve(at(finish(P, lintHere(P, variables, "lint, no worker"), variables)));
    return lintPort.check(P.q, variables).then((C) => (C === null ? null : C === false ? at(finish(P, lintHere(P, variables, "lint, the worker's answer not used"), variables)) : at(finish(P, C, variables), C.epoch, false)));
  };

  // the annotation the current value of a cell in another language suggests; the value is read, never computed
  const annotationIn = (module, name) => {
    const v = module?._scope?.get(name);
    return v && !v._error ? soundscript.annotationOf(v._value) : null;
  };
  // a SoundScript cell is taken bare (type inferred); a cell in another language takes its value annotation
  const paramFix = (p, module) => {
    const m = p.rule === "cell-by-name" ? /^cell ([\w$]+) referenced by name/.exec(p.msg) : p.rule === "free-name" ? /^free name ([\w$]+)$/.exec(p.msg) : null;
    if (!m) return null;
    const name = m[1];
    let ann = null;
    if (p.rule === "free-name") {
      if (!module || !ss_outside(module).some((o) => o.name === name)) return null;
      ann = annotationIn(module, name) ?? "unknown";
    }
    return { name, ann };
  };
  const diagsOf = (source, variables, cell, r) => {
    const starts = [0];
    for (let i = 0; i < source.length; i++) if (source[i] === "\n") starts.push(i + 1);
    const module = moduleOf(variables, cell);
    const diags = r.problems.map((p) => {
      const l = Math.min(Math.max(p.line, 1), starts.length) - 1;
      const to = l + 1 < starts.length ? starts[l + 1] - 1 : source.length;
      const d = { from: starts[l], to: Math.max(to, starts[l]), severity: "error", message: `[${p.rule}] ${p.msg}` };
      const fix = paramFix(p, module);
      if (fix && soundscript.addParameter(source, fix.name, fix.ann)) {
        // the diagnostic covers the name where it is read on that line
        const toks = soundscript.tokensOf(source.slice(d.from, d.to));
        const hit = toks.find((t, i) => t.label === "name" && t.value === fix.name && toks[i - 1]?.label !== ".");
        if (hit) { d.to = d.from + hit.end; d.from += hit.start; }
        d.actions = [{ name: `Add ${fix.ann ? `${fix.name}: ${fix.ann}` : fix.name} as a parameter`, apply: (view) => {
          const e = soundscript.addParameter(view.state.doc.toString(), fix.name, fix.ann);
          if (e) view.dispatch({ changes: e });
        } }];
      }
      return d;
    });
    // what applying would do to the other cells, or, once applied, what it did
    const done = r.key ? lastEffect.get(moduleOf(variables, cell))?.get(r.key) : null;
    const say = r.effect || (done && done.text === source ? done.msg : "");
    if (say) diags.push({ from: 0, to: Math.min(starts[1] ? starts[1] - 1 : source.length, source.length), severity: "info", message: say });
    // `export` is still accepted, so a stored cell round-trips; the form is without it
    const [t0, t1] = soundscript.tokensOf(source, 2);
    if (t0?.label === "export" && t1 && ["const", "let", "function", "async", "type", "interface"].includes(String(t1.value))) {
      const from = t0.start, to = t1.start;
      diags.push({ from, to, severity: "hint", message: "export is not needed", actions: [{ name: "Remove export", apply: (view, f, t) => view.dispatch({ changes: { from: f, to: t } }) }] });
    }
    return diags;
  };
  // on the lint engine when usable, else on this thread; a request a newer one replaced never settles
  // __ssLintDone, when a page sets it, is told when the diagnostics are ready (responsive.ts: a key's latency)
  const lint = (source, variables = [], cell) => {
    // diagnostics carry their check's epoch, which the editor's rechecking mark compares with epoch(), and where it ran
    const tagged = (d, e, where) => { globalThis.__ssLintDone?.({ at: performance.now() }); return Object.assign(d, { epoch: e, where }); };
    if (!lintPort.usable()) return tagged(diagsOf(source, variables, cell, check(source, variables, cell)), lintPort.epoch(), "main");
    return checkAsync(source, variables, cell).then((r) => (r === null ? new Promise(() => {}) : tagged(diagsOf(source, variables, cell, r), r.epoch, r.here ? "main" : "engine")));
  };

  // replaces old with defs after anchor; with tx {made, doomed}, new ones are recorded and old ones only marked
  // all batches are realized first, then defined in one synchronous step, so no reader runs on an edited input
  // runtime cells the definitions take that the module lacks are imported first, as the build does (ss_freeze)
  const RUNTIME = new Map(soundscript.RUNTIME_CELLS.map((n) => [soundscript.INPUTS[n], n])), MV = "module @tomlarkworthy/soundscript-runtime";
  // the memo stamp when the worker was last sent definitions: an edit that leaves it keeps the worker's memo (ss_sent)
  ss_memoStamp.classify(ss_isSs);
  ss_sent.lint.memoAt = ss_memoStamp.memo();
  const importInputs = async (module, defs, tx) => {
    // a plain reader of a cell of another module reads it through an import of its own (soundscript importName)
    for (const i of new Set(defs.flatMap((d) => d.inputs))) {
      if (!i.startsWith("ss_imp_") || defined(module, i)) continue;
      const text = i.slice(7).replace(/\$([0-9a-f]+)\$/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
      const at = text.lastIndexOf(" "), from = ss_outside.sourceNamed(text.slice(0, at));
      // no such module known: the reader reads an undefined name and throws
      // in the compiled shape: its module variable loads, which is how cell-map attributes it (a bare import is not)
      if (from) { const made = ss_engineServices.importAs(module, from, text.slice(at + 1), i); ss_sent.importing.set(made.at(-1), { module: from, remote: text.slice(at + 1) }); tx?.made.push(...made); }
    }
    const want = [...new Set(defs.flatMap((d) => d.inputs))].filter((i) => RUNTIME.has(i) && !defined(module, i));
    if (!want.length) return;
    const fns = await realize(want.map((i) => `(_, v) => v.import(${JSON.stringify(RUNTIME.get(i))}, ${JSON.stringify(i)}, _)`), runtime);
    // the caller's install was stopped while realize waited: nothing is made
    if (tx?.live && !tx.live()) return;
    // a module with no name (a test's, a probe's) is not in the page's module map: its MV holds the runtime module
    // else the map finds no import cell to place (module-map's "error building module dependancy map")
    const mv = ss_moduleName(module).startsWith("~") ? () => ss_runtimeModule : ss_module._scope.get(MV)._definition;
    // made first, then recorded: tx?.made.push(f()) would not call f when there is no transaction (a recompile)
    // checked again after the await: an overlapping call on this module may have defined some of them meanwhile
    const mvMade = defined(module, MV) ? [] : [module.variable().define(MV, [], mv)];
    const fresh = want.flatMap((i, k) => (defined(module, i) ? [] : [[i, module.variable().define(i, [MV, "@variable"], fns[k])]]));
    const made = [...mvMade, ...fresh.map(([, v]) => v)];
    fresh.forEach(([i, v]) => ss_sent.importing.set(v, { from: "@tomlarkworthy/soundscript-runtime", remote: RUNTIME.get(i) }));
    tx?.made.push(...made);
  };
  // others [{module, batches}]: the readers of module in other modules, defined in the same synchronous step
  // defineAll only defines on the page: ss_sent tells the engines (its difference, one message a module)
  const defineAll = async (module, batches, tx = null, afterFirst = null, others = []) => {
    // tx.live(): asked after each await that comes before a variable is made; false (the module was disposed or given a name meanwhile) defines nothing
    const stopped = () => !!tx?.live && !tx.live();
    await importInputs(module, batches.flatMap((b) => b.defs), tx);
    if (stopped()) return null;
    for (const o of others) { await importInputs(o.module, o.batches.flatMap((b) => b.defs), tx); if (stopped()) return null; }
    const all = await realize([...batches, ...others.flatMap((o) => o.batches)].flatMap((b) => b.defs.map((d) => d.definition)), runtime);
    if (stopped()) return null;
    // an apply checked module's instantiators, and readers defined with an edit are checked by it: ss_sent holds neither
    // meta's recheck (tx.recompile) is held as the core's recompile is
    if (tx !== null && !tx.recompile) ss_sent.checked.add(module);
    for (const o of others) ss_sent.checked.add(o.module);
    let k = 0;
    const freed = [];
    const out = batches.map((b, i) => {
      const vs = defineNow(module, b.defs, b.old, b.anchor, tx, all.slice(k, (k += b.defs.length)), b.entry ?? null, freed);
      if (i === 0) afterFirst?.();
      return vs;
    });
    for (const o of others) for (const b of o.batches) defineNow(o.module, b.defs, b.old, b.anchor, tx, all.slice(k, (k += b.defs.length)), null, freed);
    // a rename moves the old name's readers to a placeholder (_type 2) before their batches redefine them; one left with
    // no reader goes, as after a delete, else a later cell of that name is taken for another language's (prep takesOther)
    for (const [m, n] of freed) { const p = m._scope.get(n); if (p?._type === 2 && !p._outputs.size) m._scope.delete(n); }
    // an apply of the checker or the runtime knows its stamp's verdict: the lint page has no rejected cell under it
    if (tx !== null && (module === ss_checkerModule || module === ss_runtimeModule)) (lintPageOk() ? ss_sent.lint.ok : ss_sent.lint.notOk)(ss_memoStamp());
    // now, not at onCodeChange (it reports after the Runtime computed the edit: 15 to 25 ms later, measured)
    ss_sent.sync();
    return out;
  };
  const define = async (module, defs, old, anchor, tx = null) => (await defineAll(module, [{ defs, old, anchor }], tx))[0];
  // entry: {name, entry} of a draft (ss_memo), kept on the new definitions of that cell
  // freed: [module, name] of each old name a rename gave up (defineAll)
  const defineNow = (module, defs, old, anchor, tx, fns, entry = null, freed = []) => {
    const fresh = [], renamed = [];
    // a renamed cell keeps its Variables (and pids): a new name takes an old variable no name took, of the same role
    const isHandle = (n) => soundscript.handleName(keyOf(n)) === n;
    const taken = new Set(defs.map((d) => module._scope.get(d.name)).filter((v) => old.has(v)));
    const spare = [...old].filter((v) => !taken.has(v) && v._type === 1 && isSs(v));
    const next = defs.map((d, i) => {
      let v = module._scope.get(d.name);
      if (!v || !old.has(v)) {
        const k = spare.findIndex((s) => isHandle(s._name) === isHandle(d.name));
        v = k < 0 ? null : spare.splice(k, 1)[0];
        if (v) { renamed.push(v._value); freed.push([module, v._name]); }
      }
      if (!v) {
        v = module.variable({});
        v.pid = "_" + Math.random().toString(36).slice(2, 9);
        fresh.push(v);
        tx?.made.push(v);
      }
      if (entry && keyOf(d.name) === entry.name) ss_keepEntry(fns[i], entry.name, entry.entry);
      v.define(d.name, d.inputs, fns[i]);
      return v;
    });
    // placed before the old variables go, since a deleted anchor has no position
    // meta: a deleted anchor (an outside delete came before this write) has no position: the new ones stay last
    if (anchor && fresh.length && runtime._variables.has(anchor)) {
      let at = [...runtime._variables].indexOf(anchor) + 1;
      for (const v of fresh) repositionSetElement(runtime._variables, v, at++);
    }
    const drop = (v) => { ss_deleted(v); v.delete(); };
    for (const v of old) if (!next.includes(v)) tx ? tx.doomed.push(v) : drop(v);
    // what the old name's run made ends as a deleted cell's does; invalidation alone would leave a parked listener
    for (const x of renamed) soundscript.release(x);
    return next;
  };
  const same = (vs, defs) => vs.length === defs.length && defs.every((d) => {
    const v = vs.find((x) => x._name === d.name);
    return v && String(v._definition) === d.definition && JSON.stringify(v._inputs.map((i) => i._name)) === JSON.stringify(d.inputs);
  });

  // the lint engine's reply is used only for the same q, keys and checker stamp, with no checker edit sent between
  // else null and this thread does the work; exports may move while a request waits, the check is the same
  const sameQ = (a, b) => Object.keys({ ...a, ...b }).every((k) => k === "exports" || (Array.isArray(a[k]) && Array.isArray(b[k])
    ? a[k].length === b[k].length && a[k].every((x, i) => (k === "outside" ? JSON.stringify(x) === JSON.stringify(b[k][i]) : x === b[k][i])) : a[k] === b[k]));
  const inWorker = async (q, again) => {
    if (!lintPort.usable()) return null;
    const stamp = ss_memoStamp(), sent = lintPort.stats.defines;
    const C = await lintPort.check(q, {});
    if (!C || !lintPort.usable() || ss_memoStamp() !== stamp || lintPort.stats.defines !== sent || !sameQ(q, again())) return null;
    return C;
  };
  // {r, plan} from the worker; null when the edit takes another language's cell name or the reply cannot be used
  // modules of at least workerFrom cells go to the worker: the checker (1,255 cells) blocks this thread about 2 s
  // smaller ones stay here so apply does not wait (the tutorial, 47 cells, applies in 33-60 ms)
  const tuning = { workerFrom: 300 };
  const big = (module) => !!module && ss_moduleCells(module).length >= tuning.workerFrom;
  // the counts per module (countsOf): where an apply or a recompile was made, and why a reader was or was not checked
  const byModule = new WeakMap();
  const countsOf = (module) => { if (!byModule.has(module)) byModule.set(module, { apply: { worker: 0, main: 0 }, recompile: { worker: 0, main: 0, skipped: 0 }, readers: { checked: 0, skipped: 0, notLoaded: 0, late: 0 } }); return byModule.get(module); };
  const count = (module, part, k) => { if (module) countsOf(module)[part][k]++; };
  // the checker stays in the worker: the reply's exports (q.exports) make its instantiators' records
  // any other module with instantiators stays on this thread: its readers are checked with the texts it stores
  // a reader with no SoundScript cell has nothing that the texts of this apply could recompile, so it does not count
  const workerTakes = (module) => big(module) && ![...(ss_outside.viaWorker(module) ? ss_outside.consumersOf(module) : ss_outside.readersOf(module))].some((m) => m !== module && ss_moduleCells(m).length > 0);
  // a worker check's exports become the module's record (ss_memoStore.keepExports); waiting modules settle
  const exportsLanded = (module, exports) => {
    if (!exports || !ss_outside.viaWorker(module)) return;
    ss_memoStore.keepExports(ss_moduleName(module), exports);
    const w = [...ss_outside.waiting];
    ss_outside.waiting.clear();
    for (const m of w) settle(m);
  };
  // the request names the exports face this page holds; a reply {same} means those (exportsOf)
  const withExports = (module, q) => (ss_outside.viaWorker(module) ? { ...q, exports: ss_memoStore.faceOf(ss_moduleName(module)) ?? true } : q);
  const exportsOfReply = (module, x) => (x?.same ? ss_memoStore.held(ss_moduleName(module), x.face) : x ?? null);
  // with no usable worker, the checker's record comes from one check on this thread, so waiting modules settle
  // an instantiate of the checker settles deferred modules compiled against another record key (lateInstantiate)
  // no instance runs from a compile against an older record: that instantiate throws until the settle recompiles
  ss_engineSessions.latest.instantiating = (n, callers = []) => {
    if (n !== ss_moduleName(ss_checkerModule) || !ss_engineSessions.deferred.size) return;
    const { late, refuse } = soundscript.lateInstantiate(ss_engineSessions.deferred, { key: ss_outside.recordNamed(n)?.key ?? null, nameOf: ss_moduleName, callers,
      live: (m) => ss_outside.moduleNamed(ss_moduleName(m)) === m, onPage: (m) => ss_outside.instantiatesOnPage(m, ss_checkerModule) });
    // settled: the refused module's settle and the define of its instantiating cells again. It stays in settling until
    // a lint lane's start takes it, so the start waits on it however late the refusal reaches the start
    let settled = null;
    for (const m of late) {
      count(ss_checkerModule, "readers", "late");
      const vs = ss_outside.instantiatingVars(m, ss_checkerModule), was = vs.map((v) => v._definition);
      const p = settle(m).then(() => { if (m === refuse) vs.forEach((v, i) => { if (v._definition === was[i]) v.define(v._name, v._inputs.map((x) => x._name), v._definition); }); });
      p.catch((e) => console.error(e));
      if (m === refuse) settled = p;
    }
    if (settled) ss_engineSessions.latest.settling.set(refuse, settled);
    if (refuse) throw new Error(`${ss_outside.instantiatingVars(refuse, ss_checkerModule)[0]?._name ?? "a cell"} is being checked again: ${n}'s record changed`);
  };
  const recordHere = () => {
    // a held edit's verdict lands the record (ss_sent.lint.verdict): the waiting modules settle then
    if (lintPort.usable() || ss_sent.lint.holding?.()) return false;
    const r = ss_check(ss_checkerModule, "no worker").result;
    exportsLanded(ss_checkerModule, { types: r.exports.types, decls: r.exports.decls });
    return true;
  };
  // when the lint page's instance cannot start, waiting modules take the checker's record from this thread
  // the lint page itself is checked here, not deferred, while its client is down (selfFed)
  const selfFed = (m) => !lintPort.usable() && ss_moduleName(m) === "@tomlarkworthy/soundscript-lint-page";
  lintPort.onDown = () => {
    const lp = [...ss_engineSessions.deferred.keys()].find(selfFed);
    if (lp) ss_engineSessions.deferred.delete(lp);
    if ((lp || ss_outside.waiting.size) && recordHere() && lp) settle(lp).catch((e) => console.error(e));
  };
  const applyInWorker = async (source, variables, cell) => {
    const P = prep(source, variables, cell), keys = () => ss_moduleCells(P.module).map((c) => c.key);
    // readers in other modules are checked here with the texts this apply stores; the worker's reply lacks them
    if (P.q.takesOther || !workerTakes(P.module)) return null;
    const C = await inWorker(withExports(P.module, { ...P.q, keys: keys() }), () => withExports(P.module, { ...prep(source, variables, cell).q, keys: keys() }));
    if (!C || (!C.early && !C.plan)) return null;
    const states = (xs) => new Map(xs.map(([n, state]) => [n, { state }]));
    const r = finish(P, C.early ? C : { ...C, statesBefore: states(C.statesBefore), statesAfter: states(C.statesAfter) }, variables);
    return { P, r, plan: C.plan ?? null, exports: exportsOfReply(P.module, C.exports) };
  };
  // stores the edit whatever its verdict; no cell name: not stored (undefined); another cell's name: "<name> (2)"
  // a cell the checker rejects compiles to a definition that raises its messages
  // every other cell whose compiled form the edit changes is compiled again (accepted state or Events generator)
  // meta: a module the meta layer manages takes its edits through route.of(module).apply (@tomlarkworthy/soundscript-meta)
  const route = { of: null };
  const applyNow = async (source, variables = [], cell) => {
    const routed = route.of?.(moduleOf(variables, cell));
    if (routed) return routed.apply(source, variables, cell);
    const W = await applyInWorker(source, variables, cell);
    const { P, r } = W ?? checkWith(source, variables, cell, "apply on this thread"), stamp = ss_memoStamp();
    count(P.module, "apply", W ? "worker" : "main");
    if (!r.store) return undefined;
    const module = moduleOf(variables, cell);
    const oldKey = ownKey(variables);
    // a Notebook Kit cell converted to SoundScript also takes its shadow variables (display) with it
    const old = new Set([...variables.flatMap((v) => [v, ...(v._shadow?.values() ?? [])]), ...(oldKey ? family(module, oldKey) : [])]);
    const order = [...runtime._variables];
    const anchor = [...old].sort((a, b) => order.indexOf(a) - order.indexOf(b)).at(-1) ?? cell?.variables?.at(-1);
    // every other cell whose compiled form the edit changes is compiled before anything is defined (W: in worker)
    const ctx = W ? null : ss_context(r.texts, module, "apply on this thread");
    const plan = [];
    for (const [i, c] of ss_moduleCells(module).entries()) {
      if (c.key === r.key || c.key === oldKey || heldByOther(module, c)) continue;
      const defs = W ? W.plan[i] : soundscript.compileCell(c.text, tsx, ctx, c.key);
      const fam = family(module, c.key);
      if (!same(fam, defs)) plan.push({ defs, fam });
    }
    // a plain reader takes the value with no boundary, so it must not run once on a type it was not checked for
    // a reader whose import records (type key, status) are unchanged compiles as before: skipped
    // the checker's readers take its record from this apply's own check (worker exports or this thread's)
    const exports = !ss_outside.viaWorker(module) ? null : W ? W.exports : r.after ? { types: r.after.exports.types, decls: r.after.exports.decls } : null;
    const readers = [], recs = (m) => JSON.stringify(ss_outside(m).flatMap((o) => (o.imp ? [[o.name, o.imp.key ?? null, o.imp.why ?? null]] : o.mod ? [[o.name, o.mod.key]] : o.unknown ? [[o.name, "unknown"]] : [])));
    // a module whose checker-instantiating cell is not computed is not checked again (readers.notLoaded)
    // it waits in ss_engineSessions.deferred with its record key; settled on first compute if the key changed
    const deferred = ss_engineSessions.deferred, keyBefore = () => ss_outside.recordNamed(ss_moduleName(module))?.key ?? null;
    const loaded = (m) => !ss_outside.viaWorker(module) || ss_outside.instantiatesOnPage(m, module) || selfFed(m) || (count(module, "readers", "notLoaded"), deferred.has(m) || deferred.set(m, keyBefore()), false);
    const others = [...ss_outside.readersOf(module)].filter((m) => m !== module && loaded(m)), was = new Map(others.map((m) => [m, recs(m)]));
    ss_outside.after.set(module, r.texts);
    ss_outside.afterDefs.set(module, [...r.defs, ...plan.flatMap((p) => p.defs)]);
    if (exports) ss_outside.afterExports.set(module, exports);
    try {
      for (const m of others) {
        if (recs(m) === was.get(m) && !ss_engineSessions.deferred.delete(m)) { count(module, "readers", "skipped"); continue; }
        if (ss_outside.lacksRecord(m) && !(recordHere() && !ss_outside.lacksRecord(m))) { ss_outside.waiting.add(m); count(module, "readers", "skipped"); continue; }
        count(module, "readers", "checked");
        const cells = ss_moduleCells(m), rctx = ss_context(cells.map((c) => c.text), m), batches = [];
        for (const c of cells) {
          if (heldByOther(m, c)) continue;
          const defs = soundscript.compileCell(c.text, tsx, rctx, c.key), fam = family(m, c.key);
          if (!same(fam, defs)) batches.push({ defs, old: new Set(fam), anchor: fam.at(-1) });
        }
        if (batches.length) readers.push({ module: m, batches });
      }
    } finally { ss_outside.after.delete(module); ss_outside.afterExports.delete(module); ss_outside.afterDefs.delete(module); }
    // if any step throws, every touched variable gets its old definition back
    const touchedVars = new Set([...old, ...plan.flatMap((p) => p.fam), ...readers.flatMap((x) => x.batches.flatMap((b) => [...b.old]))]);
    const saved = [...touchedVars].map((v) => ({ v, name: v._name, inputs: v._inputs.map((i) => i._name), definition: v._definition }));
    const tx = { made: [], doomed: [] };
    // recorded before defining, so a lint during the defines (it sees no change left) still says what the edit did
    const msg = soundscript.lintEffect(r.statesBefore, r.statesAfter, true);
    if (!lastEffect.has(module)) lastEffect.set(module, new Map());
    lastEffect.get(module).set(r.key, { text: source, msg });
    let next;
    try {
      const draft = variables[OVERLAY]?.get(r.key);
      [next] = await defineAll(module, [{ defs: r.defs, old, anchor, entry: draft ? { name: r.key, entry: draft } : null }, ...plan.map((p) => ({ defs: p.defs, old: new Set(p.fam), anchor: p.fam.at(-1) }))], tx, () => {
        if (faults.afterEditDefine.has(module)) throw new Error("injected fault after the edited cell was defined");
      }, readers);
    } catch (e) {
      lastEffect.get(module).delete(r.key);
      for (const v of tx.made) v.delete();
      for (const s of saved) s.v.define(s.name, s.inputs, s.definition);
      throw e;
    }
    for (const v of new Set(tx.doomed)) { ss_deleted(v); v.delete(); }
    exportsLanded(module, exports);
    variables[OVERLAY]?.clear();
    // a reused Kit head no longer has shadows; theirs were deleted with the rest of old
    for (const v of next) v._shadow?.clear?.();
    variables.splice(0, variables.length, ...next);
    // the module is at the fixpoint a recompile would make when its texts are the ones the plan was made for
    const q = P.q;
    if (module && !q.takesOther && !q.takesCell && q.index >= 0 && r.key === oldKey) {
      const want = q.before.slice();
      want[q.index] = source;
      const now = ss_moduleCells(module);
      if (now.length === want.length && now.every((c, i) => c.text === want[i])) ss_outside.keep(module, defsOf(module), ss_outside.keyFrom(q.outside, stamp), { fixed: true });
    }
    const stored = await decompile(next);
    lastEffect.get(module).set(r.key, { text: stored, msg });
    return stored;
  };
  // test hook: add a module to afterEditDefine, and an apply there fails after defining the edited cell; a test
  // deletes only its own module, so tests that run at once do not clear each other's
  const faults = { afterEditDefine: new Set() };
  // worker plan of a recompile of module (but skip): [defs or null per cell of ss_moduleCells(module)] or null
  const recompileInWorker = (module, skip) => {
    if (!big(module)) return Promise.resolve(null);
    const q = () => { const cells = ss_moduleCells(module); return withExports(module, { whole: true, before: cells.map((c) => c.text), keys: cells.map((c) => c.key), skip: [skip ?? null],
      outside: ss_outside(module), inputsRuntime: module === ss_runtimeModule, moduleName: ss_moduleName(module) }); };
    return inWorker(q(), q).then((C) => { if (C?.plan) exportsLanded(module, exportsOfReply(module, C.exports)); return C?.plan ?? null; });
  };
  // a module marked at a recompile fixpoint for its current key: a settle of it compiles nothing
  const atFixpoint = (module) => !!ss_outside.current(module)?.fixed;
  const recompileNow = async (module, skip, settling = false) => {
    // a module the meta layer manages has one writer, its install: what the module checks against changed, so meta checks it
    // again; settle waits for that (ss_sent's gate sends an instantiated module's edit once its instantiators are settled)
    { const meta = route.of?.(module); if (meta && meta.owns(module)) { count(module, "recompile", "skipped"); await meta.recheck?.(module); return 0; } }
    // a held checker or runtime is compiled once the verdict is known: a check here takes the page thread ~7 s
    if (ss_sent.lint.holding?.() && (module === ss_checkerModule || module === ss_runtimeModule)) { ss_sent.lint.afterHold(() => settle(module).catch((e) => console.error(e))); count(module, "recompile", "skipped"); return 0; }
    // a module that instantiates the checker before any worker check gave its record waits (exportsLanded)
    if (ss_outside.lacksRecord(module) && !(recordHere() && !ss_outside.lacksRecord(module))) { ss_outside.waiting.add(module); count(module, "recompile", "skipped"); return 0; }
    if (settling && !skip && atFixpoint(module)) { count(module, "recompile", "skipped"); return 0; }
    const stamp0 = ss_memoStamp(), sent0 = lintPort.stats.defines;
    const W = await recompileInWorker(module, skip);
    // the checker or runtime changed while the worker compiled: that edit settles the module again (serial)
    if (!W && big(module) && (ss_memoStamp() !== stamp0 || lintPort.stats.defines !== sent0)) { count(module, "recompile", "skipped"); return 0; }
    count(module, "recompile", W ? "worker" : "main");
    const cells = ss_moduleCells(module), key = ss_outside.keyOf(module);
    const ctx = W ? null : ss_context(cells.map((c) => c.text), module, "recompile on this thread");
    const batches = [];
    for (const [i, c] of cells.entries()) {
      if (c.key === skip || heldByOther(module, c)) continue;
      const defs = W ? W[i] : soundscript.compileCell(c.text, tsx, ctx, c.key);
      const fam = family(module, c.key);
      if (!same(fam, defs)) batches.push({ defs, old: new Set(fam), anchor: fam.at(-1) });
    }
    if (batches.length) await defineAll(module, batches);
    const after = ss_moduleCells(module);
    if (!skip && after.length === cells.length && after.every((c, i) => c.text === cells[i].text)) ss_outside.keep(module, defsOf(module), key, { fixed: true });
    return batches.length;
  };

  // completion at pos in source, with the module's other cells as context: {from, to, options, mode}
  const complete = (source, pos, variables = [], cell) => {
    const module = moduleOf(variables, cell);
    const cells = ss_moduleCells(module);
    const texts = cells.map((c) => c.text);
    const at0 = cells.findIndex((c) => c.key === ownKey(variables));
    const at = at0 < 0 ? texts.length : at0;
    texts[at] = source;
    return soundscript.completionsAt(texts, at, pos, tsx, module ? ss_outside(module) : null, module ? (n) => annotationIn(module, n) : null);
  };
  // the editor's header: the cell's parameters as inputs (not ss or a hidden invalidation), named outputs
  const header = (variables) => {
    const v = variables.find((x) => isSs(x) && soundscript.decompileVariable(String(x._definition)) !== null);
    if (!v) return null;
    const text = soundscript.decompileVariable(String(v._definition));
    const params = new Set(soundscript.paramsOf(text) ?? []);
    const own = new Set(variables);
    const inputs = [...new Set(variables.flatMap((x) => x._inputs))].filter((i) => !own.has(i) && params.has(String(i._name).replace(/^viewof /, "")));
    const outputs = [...new Set(variables.flatMap((x) => [...x._outputs]))].filter((o) => !own.has(o) && typeof o._name === "string" && o._name);
    const name = keyOf(v._name);
    return { inputs, outputs, name, type: name.startsWith("type ") ? null : typesOf(v._module).get(name) ?? null };
  };

  // the checker's value type of each cell of a module, from its keyed check (ss_outside.current); null when not kept
  const defsOf = ss_defsOf;
  const knownTypes = (module) => {
    const e = ss_outside.current(module);
    if (e && !e.types && e.r) e.types = new Map(e.r.cells.map((c) => [c.name, c.value]));
    return e?.types ?? null;
  };
  // types from a lint engine check, kept under the key they were asked with; false when unusable or the key moved
  const typesInWorker = async (module) => {
    if (!big(module)) return false;
    const defs = defsOf(module), key = ss_outside.keyOf(module);
    const q = () => { const cells = ss_moduleCells(module); return withExports(module, { whole: true, before: cells.map((c) => c.text), outside: ss_outside(module), inputsRuntime: module === ss_runtimeModule, moduleName: ss_moduleName(module) }); };
    const C = await inWorker(q(), q);
    const now = defsOf(module);
    if (!C?.types || !ss_defsOf.same(now, defs) || ss_outside.keyOf(module) !== key) return false;
    exportsLanded(module, exportsOfReply(module, C.exports));
    ss_outside.keep(module, defs, key, { types: new Map(C.types) });
    return true;
  };
  // one idle check of the checker in the worker after load takes the first-run cost (about 1.5 s) off the editor
  const later = (f) => (typeof globalThis.requestIdleCallback === "function" ? globalThis.requestIdleCallback(f) : globalThis.setTimeout(f, 0));
  // force (a test): also when the checker's types are known
  const warmUp = (force = false) => {
    if (!lintPort.usable() && ss_outside.waiting.size) recordHere();
    if (!lintPort.usable() || (!force && knownTypes(ss_checkerModule))) return Promise.resolve(false);
    if (!lintPort.idle()) return new Promise((res) => later(() => res(warmUp(force))));
    return typesInWorker(ss_checkerModule);
  };
  later(() => warmUp());
  const typesOf = (module) => {
    if (!module) return new Map();
    try {
      const known = knownTypes(module);
      if (known) return known;
      // during an apply the check is of the texts it stores and is not kept
      const r = ss_outside.checkOf(module, "types");
      return knownTypes(module) ?? new Map(r.cells.map((c) => [c.name, c.value]));
    } catch {
      // no types; kept as known only when the module's outside can be read for its key
      let key = null;
      try { key = ss_outside.keyOf(module); } catch {}
      if (key !== null) ss_outside.keep(module, defsOf(module), key, { types: new Map() });
      return new Map();
    }
  };
  // inspect does not check a module while the page draws: with no types it gives null and the module waits
  // waiting modules are checked one per animation frame, cells in view first; redraws fit in 8 ms of a frame
  const waiting = new Map();
  let draining = false;
  const frame = () => new Promise((r) => window.requestAnimationFrame(r));
  const inView = (node) => { if (!node?.isConnected) return false; const b = node.getBoundingClientRect(); return b.bottom > 0 && b.top < window.innerHeight && b.width > 0; };
  const drain = async () => {
    while (waiting.size) {
      await frame();
      const all = [...waiting];
      const [module, redraws] = all.find(([, r]) => [...r.keys()].some(inView)) ?? all[0];
      waiting.delete(module);
      // on the lint engine when possible; else a module's first decompile is one task and its check the next
      if (!knownTypes(module) && !(await typesInWorker(module))) { ss_moduleCells(module); await frame(); }
      typesOf(module);
      tested.delete(module);
      let t0 = performance.now();
      for (const redraw of redraws.values()) { if (performance.now() - t0 > 8) { await frame(); t0 = performance.now(); } redraw(); }
    }
    draining = false;
  };
  // the cache test reads every definition, so it runs once per module per task, not once per cell
  const tested = new Map(), expire = ss_wait.coalesce(() => tested.clear(), (f) => Promise.resolve().then(f));
  const testedTypes = (module) => {
    expire();
    if (!tested.has(module)) tested.set(module, knownTypes(module));
    return tested.get(module);
  };
  const typesLater = (module, node, redraw) => {
    const types = module ? testedTypes(module) : new Map();
    if (types || !redraw) return types ?? typesOf(module);
    if (!waiting.has(module)) waiting.set(module, new Map());
    waiting.get(module).set(node ?? redraw, redraw);
    if (!draining) { draining = true; drain(); }
    return null;
  };

  // only kinds the normal Inspector cannot read are drawn here; null leaves the value to the Inspector
  // the kind comes from the checker's type, not from the value's shape
  const line = (name, text) => {
    const el = document.createElement("span");
    el.className = text.startsWith("ƒ") ? "observablehq--function observablehq--inspect" : "observablehq--inspect";
    const cellname = document.createElement("span");
    cellname.className = "observablehq--cellname";
    cellname.textContent = `${name} = `;
    const kw = document.createElement("span");
    kw.className = "observablehq--keyword";
    el.append(cellname);
    if (text.startsWith("ƒ")) { kw.textContent = "ƒ"; el.append(kw, text.slice(1)); } else el.append(text);
    return el;
  };
  const inspect = (variable, value, root, { pending = false, redraw = null } = {}) => {
    if (!isSs(variable) || typeof variable._name !== "string") return null;
    const key = keyOf(variable._name);
    // a type cell has no value, so it is drawn while pending; every other cell waits for its value
    if (pending && !key.startsWith("type ")) return null;
    // a state cell is drawn by its handle variable, as a viewof cell, and redrawn on each commit (input event)
    if (variable._name.startsWith("viewof ") && value instanceof EventTarget && "value" in value) {
      const el = document.createElement("div"), shown = new Inspector(el);
      root.__ssHandle?.();
      const draw = () => shown.fulfilled(value.value, key);
      value.addEventListener("input", draw);
      root.__ssHandle = () => value.removeEventListener("input", draw);
      draw();
      return el;
    }
    if (key.startsWith("type ")) {
      const text = sourceOf(variable);
      return text === null ? null : line(key, text.replace(/^[\s\S]*?\btype\s+[\w$]+(?:<[^=]*>)?\s*=\s*/, "").replace(/;\s*$/, ""));
    }
    const type = typesLater(variable._module, root, redraw)?.get(key);
    if (!type) return null;
    // an events cell is the one compiled cell that takes the events runtime cell (tcExprParts), read without a parse
    // in the runtime module this assumes no SoundScript cell takes its events cell by name
    const evIn = variable._module === ss_runtimeModule ? "events" : soundscript.INPUTS.events;
    if (variable._inputs.some((i) => i._name === evIn)) return line(key, `events Events<${type}>`);
    if (type === "Elem" && value && typeof value === "object" && "tag" in value) {
      // an absolute element with no parent yet (Breakout's bricksView) has no box; alone it covers the cells after it
      const pos = (e) => /position\s*:\s*(absolute|relative|fixed)/.exec(String(e?.props?.style ?? ""))?.[1];
      const placed = (e) => pos(e) === "absolute" || (!pos(e) && (e?.children ?? []).some((c) => c && typeof c === "object" && placed(c)));
      if (placed(value)) return line(key, `<${value.tag || "fragment"}> element, positioned by its parent`);
      const el = soundscript.mount(value, root.__ssView ?? null);
      el.classList?.add("ss-view");
      root.__ssView = el;
      return el;
    }
    if (type === "Listener") {
      const text = sourceOf(family(variable._module, key)[0] ?? variable) ?? "";
      const pairs = [...text.matchAll(/\bon\(\s*([\w$]+)\s*,\s*([\w$]+)\s*\)/g)].map((m) => `${m[1]} → ${m[2]}`);
      return line(key, `listener ${pairs.join(" | ") || "?"}`);
    }
    if (typeof value !== "function") return null;
    const action = /^Action<\[(.*)\]>$/.exec(type);
    if (action) return line(key, `ƒ action(${action[1]})`);
    if (type.startsWith("(")) return line(key, `ƒ ${type}`);
    return null;
  };

  // text is SoundScript when its module hosts SoundScript cells and it starts as a cell or type does
  // the editor takes the claim only when the built-in parser rejects the text
  const claimsSource = (source, cell) => {
    const module = cell?.module?.module;
    const [t0, t1] = soundscript.tokensOf(source, 2);
    const first = t0?.label === "export" ? t1 : t0;
    return hosts(module) && !!first && ["const", "let", "function", "async", "type", "interface"].includes(String(first.value));
  };

  // a module hosts SoundScript cells when it is the runtime module or imports ss_rejected, as the build makes them
  const hosts = (module) => !!module && (module === ss_runtimeModule || module._scope.has(soundscript.INPUTS.rejected));
  // toBuiltin: the exact Observable JavaScript text the compiler makes this cell's variables of, as apply would
  const toBuiltin = (source, variables = [], cell, target = "ojs") => {
    if (target !== "ojs") return { reason: "a SoundScript cell compiles to Observable JavaScript, not Notebook Kit JavaScript" };
    const r = check(source, variables, cell);
    const parse = r.problems.find((p) => p.rule === "parse" || p.rule === "check" || p.rule === "compile");
    // the first line of the message; what follows it is about storing, and a pick stores nothing
    if (parse) return { reason: `the text does not parse: ${String(parse.msg).split(";")[0]}` };
    const dup = r.problems.find((p) => p.rule === "duplicate-cell");
    if (dup) return { reason: `${soundscript.declaredName(source) ?? "this name"} is already defined in this module` };
    return { text: soundscript.compileCellText(source, tsx, r.ctx, r.hint) };
  };
  // fromBuiltin: Observable JavaScript to SoundScript; a compiled SoundScript cell gives its own source back
  const fromBuiltin = (source, variables = [], cell, { lang, compiled, expression } = {}) => {
    if (!hosts(moduleOf(variables, cell))) return { reason: `this module does not import rejected as ${soundscript.INPUTS.rejected} from @tomlarkworthy/soundscript-runtime, the mark of a module with SoundScript cells` };
    if (lang !== "ojs" || !compiled) return { reason: "only Observable JavaScript translates to SoundScript" };
    const vars = compiled.map((v) => ({ name: v.name ?? null, inputs: v.inputs ?? [], definition: String(v.definition) }));
    for (const v of vars) if (soundscript.langOf(v.definition) === "ss") { const s = soundscript.decompileVariable(v.definition); if (s !== null) return { text: s }; }
    const t = soundscript.fromObservableVariables(vars, { expression });
    if (typeof t.text !== "string") return t;
    // a translation the checker rejects would be stored as a rejected cell, so the pick is refused with the rule
    const r = check(t.text, variables, cell);
    if (r.state !== "rejected") return t;
    const bad = r.problems.find((p) => p.rule !== "blocked");
    return { reason: `SoundScript rejects the translation: ${bad ? `[${bad.rule}] ${bad.msg}` : r.statesAfter.get(r.key)?.why?.[0] ?? "rejected"}` };
  };

  // edits and recompiles run one at a time, so a recompile never reads a half-defined module
  // settle(module) queues at most one pending recompile per module
  let queue = Promise.resolve();
  // moves: a step started or ended, what ss_scratch's watchdog reads; odd while a step runs (busy): a step's end is
  // counted before the next step starts
  let moves = 0;
  const serial = (f) => { const r = queue.then(() => { moves++; return f(); }); r.then(() => moves++, () => moves++); queue = r.catch(() => {}); return r; };
  const apply = (...a) => serial(() => applyNow(...a));
  const recompile = (module, skip) => serial(() => recompileNow(module, skip));
  const pending = new Set();
  const settle = (module) => {
    if (pending.has(module)) return queue;
    pending.add(module);
    return serial(() => { pending.delete(module); return recompileNow(module, undefined, true); });
  };
  return {
    selfFed,
    id: "ss",
    label: "SoundScript",
    claimsSource,
    hosts,
    toBuiltin,
    fromBuiltin,
    decompile,
    check,
    checkAsync,
    lint,
    complete,
    header,
    inspect,
    apply,
    moves: () => moves,
    route,
    meta: { defineAll, same, family, ownKey, moduleOf },
    busy: () => moves % 2 === 1,
    faults,
    tuning,
    workerTakes,
    countsOf,
    // the checker epoch now (lintPort's) and a listener for its moves; an editor marks diagnostics of an older one
    epoch: () => lintPort.epoch(),
    onEpoch: (f) => lintPort.onEpoch(f),
    typesInWorker,
    warmUp,
    lintPort,
    recompile,
    settle,
    highlight: (text) => ss_highlight(text),
    extension: (codemirror) => codemirror.javascript({ typescript: true, jsx: true })
  };
};
const _ss47_0 = function _ss_registration(plugins,ss_language,invalidation,md) {
  plugins.add("cell_languages", ss_language, { invalidation });
  return md`SoundScript is registered as the editor language \`${ss_language.id}\` (plugin \`cell_languages\`).`;
};
const _ss48_0 = function _ss_highlight(codemirror,lezerhighlight) {
  // TypeScript and JSX colouring with the editor's own parser, as spans with CodeMirror's tok-* classes
  const lang = codemirror.javascript({ typescript: true, jsx: true }).language;
  return (text) => {
    const out = [];
    let at = 0;
    lezerhighlight.highlightTree(lang.parser.parse(text), lezerhighlight.classHighlighter, (from, to, cls) => {
      if (from > at) out.push(text.slice(at, from));
      const span = document.createElement("span");
      span.className = cls;
      span.textContent = text.slice(from, to);
      out.push(span);
      at = to;
    });
    if (at < text.length) out.push(text.slice(at));
    return out;
  };
};
const _ss49_0 = function _ss_highlightCode(ss_highlight) {return ((node) => {
  // Colours an md cell's code blocks with ss_highlight; fences carry no language, so md fetches no highlighter.
  for (const code of node.querySelectorAll("pre > code")) {
    code.classList.add("ss-hl");
    code.replaceChildren(...ss_highlight(code.textContent));
  }
  return node;
});};
const _ss50_0 = function _ss_hl_css() {return ([
  // Syntax colours moved 30% toward the foreground: the light theme's own are 3.2 to 4.4:1 on the alt background.
  [".tok-keyword, .tok-modifier, .tok-controlKeyword, .tok-operatorKeyword", "keyword"],
  [".tok-string, .tok-string2", "string"],
  [".tok-number, .tok-bool, .tok-atom, .tok-null", "literal"],
  [".tok-comment", "comment", "font-style: italic;"],
  [".tok-definition", "definition"],
  [".tok-typeName, .tok-className", "atom"],
  [".tok-propertyName", "variable"],
].map(([sel, c, extra = ""]) => `${sel.split(", ").map((x) => ".ss-hl " + x).join(", ")} { color: color-mix(in srgb, var(--syntax-${c}) 70%, var(--theme-foreground)); ${extra} }`).join("\n"));};
const _ss51_0 = function _ss_hl_style(htl,ss_hl_css) {return (htl.html`<style>${ss_hl_css}
.cell-listing { margin: 0; padding: 8px; white-space: pre-wrap; border: 1px solid var(--theme-foreground-faint); border-radius: 4px; background: var(--theme-background-alt); }
</style>`);};
const _ss52_0 = function _cellListing(cellLanguagesVersion,htl,soundscript,ss_pageVars,cellMap,languageOf,ss_wait,queueMicrotask,onCodeChange) {
  // a language registering makes a new cellListing, so every listing is drawn again
  cellLanguagesVersion;
  return (module, invalidation, { from = null, to = null } = {}) => {
  // A module's cells from from to to (all without), each as its language's decompile, coloured by its highlight.
  // A cell of no registered language is left out.
  const pre = htl.html`<pre class="cell-listing ss-hl">`;
  const keyOf = (name) => soundscript.keyOfVariable(String(name).replace(/^(mutable|initial) /, ""));
  let shown = null, round = 0;
  const draw = async () => {
    const mine = ++round;
    const vars = ss_pageVars.of(module).filter((r) => r.type === 1).map((r) => r.variable);
    const cells = (await cellMap(vars)).get(module) ?? [];
    const parts = [];
    for (const c of cells) {
      const lang = languageOf(c.variables, c);
      if (!lang?.decompile) continue;
      // a cell mid-redefinition may have no source yet; it is drawn on the next change
      let text = null;
      try { text = await lang.decompile(c.variables); } catch {}
      if (typeof text === "string") parts.push({ key: keyOf(c.name), lang, text });
    }
    if (mine !== round) return;
    const keys = parts.map((p) => p.key);
    const a = from === null ? 0 : keys.indexOf(from), b = to === null ? parts.length - 1 : keys.indexOf(to);
    const pick = parts.slice(Math.max(a, 0), b < 0 ? parts.length : b + 1);
    const text = pick.map((p) => p.text).join("\n\n");
    if (text === shown) return;
    shown = text;
    pre.replaceChildren(...pick.flatMap((p, i) => [...(i ? ["\n\n"] : []), ...(p.lang.highlight ? p.lang.highlight(p.text) : [p.text])]));
  };
  const redraw = ss_wait.coalesce(draw, queueMicrotask);
  const off = onCodeChange(({ variable, previous }) => { if ((variable ?? previous)?._module === module) redraw(); });
  draw();
  invalidation.then(off);
  return pre;
  };
};
const _ss53_0 = function _style(htl) {return (htl.html`<style>
.ss-tests td, .ss-tests th { max-width: 28ch; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ss-example { padding: 8px; border: 1px solid var(--theme-foreground-faint); border-radius: 4px; background: var(--theme-background-alt); }
</style>`);};
const _ss54_0 = function _readme_tests(md) {return (md`## Tests

The tests run only when **run the tests** is on, so a page that is only read spends nothing on them. Each test takes \`ss_tests_on\`, which stays pending until then; a pending test has not passed. \`test_ss_ref_handle\` presses **bump** and **reset** on a copy of this module (\`ss_instance\`), so the counter on the page keeps its count.`);};
const _ss55_0 = function _ss_run_tests(Inputs) {return (Inputs.toggle({ label: "run the tests" }));};
const _ss55_1 = (G, _) => G.input(_);
const _ss56_0 = function _ss_tests_on(ss_run_tests,invalidation) {return (ss_run_tests ? true : invalidation);};
const _ss57_0 = function _test_ss_roundtrip(ss_tests_on,ss_roundtrip,ss_module) {
  ss_tests_on;
  const n = ss_roundtrip(ss_module);
  if (n < 5) throw new Error(`${n} SoundScript variables in this module; the example alone has 5 (tally is two)`);
  return `${n} variables recompile to the same text and inputs`;
};
const _ss58_0 = function _test_ss_example_checks(ss_tests_on,ss_check,ss_module) {
  ss_tests_on;
  const { result } = ss_check(ss_module);
  const want = ["tally", "bump", "reset", "doubled"];
  const got = Object.fromEntries(want.map((n) => [n, result.cells.find((c) => c.name === n)?.status]));
  if (want.some((n) => got[n] !== "ok")) throw new Error(`verdicts ${JSON.stringify(got)}`);
  return `${want.join(", ")}: ok`;
};
const _ss59_0 = async function _test_ss_unchanged_source_checks(ss_tests_on,ss_module,ss_language) {
  ss_tests_on;
  const v = ss_module._scope.get("bump");
  const source = await ss_language.decompile([v]);
  const r = ss_language.check(source, [v]);
  if (!r.ok || r.problems.length) throw new Error(JSON.stringify(r.problems));
  return `bump: ok, type ${r.type}`;
};
const _ss60_0 = async function _test_ss_wrong_type_is_stored_and_rejected(ss_tests_on,ss_instance,ss_module,ss_language) {
  ss_tests_on;
  // an edit the checker rejects is stored; the cell then raises the checker's message instead of running
  let end;
  const done = new Promise((r) => (end = r));
  try {
    const inst = await ss_instance(ss_module, done);
    const original = await ss_language.decompile([inst._scope.get("bump")]);
    const source = original.replace("tally: State<number>", "tally: State<string>");
    if (source === original) throw new Error("bump has no tally: State<number> parameter to change");
    const r = ss_language.check(source, [inst._scope.get("bump")]);
    if (r.ok || !r.store || !r.problems.some((p) => p.rule === "inject-state")) throw new Error(`check: ${JSON.stringify(r.problems)}`);
    const lint = await ss_language.lint(source, [inst._scope.get("bump")]);
    if (!lint.some((d) => d.severity === "error")) throw new Error(`lint: ${JSON.stringify(lint)}`);
    const stored = await ss_language.apply(source, [inst._scope.get("bump")]);
    if (stored !== source) throw new Error(`stored ${JSON.stringify(stored)}`);
    let threw = null;
    try { await inst.value("bump"); } catch (e) { threw = e; }
    if (!/^bump does not check: \[inject-state\]/.test(threw?.message ?? "")) throw new Error(`bump gave ${threw?.message ?? "a value"}`);
    await ss_language.apply(original, [inst._scope.get("bump")]);
    if (typeof (await inst.value("bump")) !== "function") throw new Error("bump did not come back after the repair");
    return `stored; bump raises "${threw.message.slice(0, 80)}"; repaired, it is an action again`;
  } finally { end(); }
};
const _ss61_0 = async function _test_ss_breaking_edit_names_its_cells(ss_tests_on,ss_module,ss_language) {
  ss_tests_on;
  // before an edit is stored, the editor says which cells it would break
  const v = ss_module._scope.get("tally");
  const original = await ss_language.decompile([v]);
  const source = original.replace("StateCell<number> => state(0)", 'StateCell<string> => state("0")');
  if (source === original) throw new Error("tally is not StateCell<number> => state(0)");
  const r = ss_language.check(source, [v]);
  // bump, reset and doubled take tally; a cell added later that reads doubled is blocked
  if (!r.store || !/^applying this breaks 3 cells: bump, reset, doubled(; blocks \d+ cells?: [\w, ]+)?$/.test(r.effect)) throw new Error(`effect ${JSON.stringify(r.effect)}`);
  const d = r.statesAfter.get("doubled");
  if (d.state !== "rejected" || !d.why.some((w) => w.includes("string is not assignable to number"))) throw new Error(`doubled ${JSON.stringify(d)}`);
  const back = ss_language.check(original, [v]);
  if (back.effect !== "") throw new Error(`the unchanged source reports ${JSON.stringify(back.effect)}`);
  return r.effect;
};
const _ss62_0 = async function _test_ss_copy_keeps_its_name(ss_tests_on,ss_instance,ss_module,ss_moduleCells,ss_language,runtime) {
  ss_tests_on;
  // a definition copied under another name recompiles under the copy's own name, not the original's
  let end;
  const done = new Promise((r) => (end = r));
  try {
    const inst = await ss_instance(ss_module, done);
    const bump = inst._scope.get("bump");
    inst.variable({}).define("bump_copy", bump._inputs.map((i) => i._name), bump._definition);
    const text = ss_moduleCells(inst).find((c) => c.key === "bump_copy")?.text ?? "";
    if (!text.startsWith("const bump_copy ")) throw new Error(`bump_copy decompiles as ${text.slice(0, 40)}`);
    await ss_language.recompile(inst);
    const named = (n) => [...runtime._variables].filter((v) => v._module === inst && v._name === n).length;
    if (named("bump") !== 1 || named("bump_copy") !== 1) throw new Error(`bump ${named("bump")}, bump_copy ${named("bump_copy")}`);
    await Promise.all([inst.value("bump"), inst.value("bump_copy")]);
    return "bump_copy recompiles as bump_copy; one bump";
  } finally { end(); }
};
const _ss63_0 = async function _test_ss_failed_apply_changes_nothing(ss_tests_on,runtime,ss_instance,ss_module,ss_language) {
  ss_tests_on;
  // apply defines the edit and every cell it recompiles, or none of them
  let end;
  const done = new Promise((r) => (end = r));
  // own: defined variables only; the Runtime's placeholders (_type 2) for runtime inputs the edit read are left
  const snap = (m, own = false) => JSON.stringify([...runtime._variables].filter((v) => v._module === m && (!own || v._type === 1)).map((v) => [v._name, String(v._definition), v._inputs.map((i) => i._name)]));
  try {
    const inst = await ss_instance(ss_module, done);
    const v = inst._scope.get("tally");
    const source = (await ss_language.decompile([v])).replace("state(0)", "state(5)");
    if (!ss_language.check(source, [v]).ok) throw new Error("the edit to tally does not check");
    const before = snap(inst);
    ss_language.faults.afterEditDefine.add(inst);
    let threw = null;
    try { await ss_language.apply(source, [v]); } catch (e) { threw = e; } finally { ss_language.faults.afterEditDefine.delete(inst); }
    if (!threw) throw new Error("the injected fault did not reach apply's caller");
    if (snap(inst) !== before) throw new Error("a failed apply left the module changed");
    // a rename (tally to tally2) that fails gives the Variable its old name back; its own module in the fault set
    const own = snap(inst, true);
    ss_language.faults.afterEditDefine.add(inst);
    try { await ss_language.apply(source.replace("const tally ", "const tally2 "), [v]); threw = null; } catch (e) { threw = e; } finally { ss_language.faults.afterEditDefine.delete(inst); }
    if (!threw || inst._scope.get("tally") !== v || inst._scope.has("tally2") || snap(inst, true) !== own) throw new Error(`a failed rename: ${threw ? "" : "no fault; "}tally ${inst._scope.get("tally") === v ? "kept" : "lost"} its Variable${inst._scope.has("tally2") ? "; tally2 stayed" : ""}`);
    return `the injected fault "${threw.message}" left the module as it was, also on a rename`;
  } finally { end(); }
};
const _ss64_0 = async function _test_ss_instance_keeps_user_ids(ss_tests_on,ss_instance,ss_module,ss_language) {
  ss_tests_on;
  // ss_instance copies each definition as it is, so a cell's own \`id:\` property is left as written
  let end;
  const done = new Promise((r) => (end = r));
  try {
    const a = await ss_instance(ss_module, done);
    const anchor = a._scope.get("doubled");
    const made = await ss_language.apply('const tagged = () => ({ id: "anon", n: 1 });', [], { module: { module: a }, variables: [anchor] });
    if (made === undefined) throw new Error("tagged was not stored");
    const b = await ss_instance(a, done);
    const value = await b.value("tagged");
    const same = String(a._scope.get("tagged")._definition) === String(b._scope.get("tagged")._definition);
    if (value.id !== "anon" || !same) throw new Error(`value ${JSON.stringify(value)}, the copy's definition is the same text: ${same}`);
    return `tagged keeps id "anon"; the copy's definition is the same text`;
  } finally { end(); }
};
const _sstypesfollow_0 = async function _test_ss_types_follow_imports(ss_tests_on,ss_scratch,ss_engineServices,ss_language) {
  ss_tests_on;
  const K = ss_scratch({ bound: true }), { mod } = K;
  // A reader's shown type follows a type change of the cell it imports, also when the reader's own definition is unchanged.
  try {
    const S = await mod(["const rows = (): number[] => [1];"]);
    const M = await mod(["const first = (rows) => rows[0];"], (m) => ss_engineServices.importAs(m, S, "rows"));
    const shown = () => ss_language.header([M._scope.get("first")])?.type ?? null;
    const before = shown(), def = M._scope.get("first")._definition;
    if (!String(before).includes("number")) throw new Error(`before the edit first shows ${before}`);
    await K.apply(S, 'const rows = (): string[] => ["a"];', [S._scope.get("rows")]);
    const after = shown(), same = M._scope.get("first")._definition === def;
    if (!String(after).includes("string")) throw new Error(`rows became string[] and first still shows ${after} (its definition ${same ? "unchanged" : "changed"})`);
    return `first shows ${before}, then ${after} once rows is string[] (its definition ${same ? "unchanged" : "changed"})`;
  } finally { K.dispose(); }
};
const _sshdrthrows_0 = async function _test_ss_header_when_outside_throws(ss_tests_on,ss_scratch,ss_pageVars,ss_engineServices,ss_language) {
  ss_tests_on;
  const K = ss_scratch({ bound: true }), { mod } = K;
  // A cell's header has no type, and does not throw, when its module's outside cannot be read (here the import's lookup throws).
  const importOf0 = ss_pageVars.importOf;
  try {
    const S = await mod(["const rows = (): number[] => [1];"]);
    const M = await mod(["const first = (rows) => rows[0];"], (m) => ss_engineServices.importAs(m, S, "rows"));
    const imp = M._scope.get("rows");
    // first's types are known (kept under its key) before the lookup throws, so the readers ask for the key
    if (!String(ss_language.header([M._scope.get("first")])?.type).includes("number")) throw new Error("first's type is not known before the test");
    ss_pageVars.importOf = (v) => { if (v === imp) throw new Error("an outside that cannot be read (test)"); return importOf0(v); };
    let h = null, drawn;
    try { h = ss_language.header([M._scope.get("first")]); } catch (e) { throw new Error(`header threw: ${e.message}`); }
    if (h?.type !== null) throw new Error(`header gave the type ${h?.type}`);
    // the inspector reads the known types too (testedTypes); with none it leaves the value to the normal Inspector
    try { drawn = ss_language.inspect(M._scope.get("first"), M._scope.get("first")._value, {}); } catch (e) { throw new Error(`inspect threw: ${e.message}`); }
    if (drawn !== null) throw new Error("inspect drew a value with no types");
    return `with the import's lookup throwing, first's header has no type (${h.type}), inspect leaves it to the Inspector, and neither throws`;
  } finally { ss_pageVars.importOf = importOf0; K.dispose(); }
};
const _sscpengine_0 = async function _test_ss_complete_engine_members(ss_tests_on,ss_scratch,ss_language,ss_engineServices,ss_runtimeModule) {
  ss_tests_on;
  const K = ss_scratch({ bound: true }), { mod } = K;
  // Completion offers the one member an Engine has (instantiate) and, inside on(...), the cells of an instance's module.
  const NAME = "@tomlarkworthy/soundscript-test-complete-engine";
  const LN = "const ln = (inst, add: Action<[number]>) => on(inst.x, add);";
  const labels = (F, key, text, pos) => ss_language.complete(text, pos, [F._scope.get(key)], { module: { module: F } }).options.map((o) => o.label);
  const at = (text, before) => text.indexOf(before) + before.length;
  try {
    const INST = `const inst = (workerEngine) => workerEngine.instantiate(${JSON.stringify(NAME)});`;
    K.name(await mod(["const x = (): number => 1;"]), NAME);
    const F = await mod([INST,
      "const seen = (): StateCell<readonly number[]> => state<readonly number[]>([]);",
      "const add = (seen: State<readonly number[]>) => action((v: number) => seen.update((l) => [...l, v]));",
      LN, "const rec = (): { a: number } => ({ a: 1 });", "const useRec = (rec) => rec.a;"], (m) => ss_engineServices.importAs(m, ss_runtimeModule, "workerEngine"));
    const got = {
      record: labels(F, "useRec", "const useRec = (rec) => rec.a;", at("const useRec = (rec) => rec.a;", "rec) => rec.")),
      engine: labels(F, "inst", INST, at(INST, "workerEngine) => workerEngine.")),
      instance: labels(F, "ln", LN, at(LN, "on(inst.")),
      typing: labels(F, "ln", LN.slice(0, at(LN, "on(inst.")), at(LN, "on(inst.")),
    };
    // the control: a record's member is offered in this module, so an empty list below is not the setup
    if (!got.record.includes("a")) throw new Error(`a record's member is not offered: ${JSON.stringify(got)}`);
    if (!got.engine.includes("instantiate")) throw new Error(`an Engine does not offer instantiate: ${JSON.stringify(got)}`);
    if (!got.instance.includes("x")) throw new Error(`on(inst.) does not offer the cell x: ${JSON.stringify(got)}`);
    if (!got.typing.includes("x")) throw new Error(`on(inst. while typing does not offer the cell x: ${JSON.stringify(got)}`);
    return `offered: rec. ${got.record}; workerEngine. ${got.engine}; on(inst. ${got.instance}; and while typing ${got.typing}`;
  } finally { K.dispose(); }
};
const _ssengreplace_0 = async function _test_ss_engine_replaced(ss_tests_on,ss_scratch,ss_engineServices,ss_runtimeModule) {
  ss_tests_on;
  const K = ss_scratch({ bound: true }), { frames, mod, value } = K;
  // An engine cell that runs again closes the old engine once (close ends its Worker; out of liveEngines) and the instance
  // on it is made again on the new engine (spec: "An engine cell that is made again"). The engine cell is this test's
  // own, made as workerEngine is (engineFor with the cell's invalidation), so the page's engines and their instances are
  // not touched. A SoundScript cell takes an Engine only from the runtime module, so inst and ln are JavaScript cells
  // in the compiled form of `inst = (myEngine) => myEngine.instantiate(NAME)` and `ln = (inst, add) => on(inst.x, add)`.
  const NAME = "@tomlarkworthy/soundscript-test-engine-replaced", USER = `${NAME}-user`;
  const ENGINE = (f, s, inv) => f("worker", s, inv);
  let ended = 0;
  try {
    const M = K.name(await mod(["const x = (): number => 1;"]), NAME);
    // inst is not checked, so it stands in for a SoundScript instantiator only while x checks (a checker edit can reject it)
    if (K.verdict(M, "x") !== "ok") throw new Error(`x does not check (${K.verdict(M, "x")}): no instance is made`);
    const F = K.name(await mod([], (m) => {
      for (const [remote, local] of [["engineFor", "engineFor"], ["engineServices", "engineServices"], ["out", "ss_out"], ["on", "ss_on"], ["listen", "ss_listen"]]) ss_engineServices.importAs(m, ss_runtimeModule, remote, local);
    }), USER);
    for (const t of ["const seen = (): StateCell<readonly number[]> => state<readonly number[]>([]);",
      "const add = (seen: State<readonly number[]>) => action((v: number) => seen.update((l) => [...l, v]));"]) await K.apply(F, t);
    F.define("myEngine", ["engineFor", "engineServices", "invalidation"], ENGINE);
    F.define("inst", ["ss_out", "myEngine"], (out, e) => out.cell(() => e.instantiate(NAME), "inst", 1));
    F.define("ln", ["ss_on", "ss_out", "ss_listen", "inst", "add", "invalidation"], (on, out, listen, inst, add, inv) => out.run(() => listen(on(inst.x, add), "ln", inv, USER)));
    // a JavaScript listener cell runs only while observed (the tooling observes a SoundScript one)
    F.variable({}).define(null, ["ln"], (l) => l);
    if (!(await frames(async () => (await value(F, "seen"))?.length === 1))) throw new Error(`the instance did not run: seen ${JSON.stringify(await value(F, "seen"))}, ln ${String(await value(F, "ln")).slice(0, 200)}`);
    const live = await ss_runtimeModule.value("liveEngines"), e0 = await value(F, "myEngine");
    const old = [...live].find((e) => e.engine === e0), inst0 = await value(F, "inst"), page0 = await ss_runtimeModule.value("workerEngine");
    if (!old) throw new Error("the test's engine is not in liveEngines");
    // the old engine's own closes: a count over Worker.prototype.terminate also counts other tests' engines
    const close0 = old.close;
    old.close = () => { ended++; close0(); };
    F._scope.get("myEngine").define("myEngine", ["engineFor", "engineServices", "invalidation"], ENGINE);
    // the instance is made again on the new engine, and its listener runs again
    if (!(await frames(async () => (await value(F, "myEngine")) !== e0 && (await value(F, "inst")) !== inst0 && (await value(F, "seen"))?.length === 2)))
      throw new Error(`the instance was not made again: seen ${JSON.stringify(await value(F, "seen"))}`);
    if (live.has(old)) throw new Error(`the replaced engine is still in liveEngines (${live.size} live)`);
    if ((await ss_runtimeModule.value("workerEngine")) !== page0) throw new Error("the page's workerEngine was made again");
    if (ended !== 1) throw new Error(`the replaced engine closed ${ended} times, not once`);
    return `after its engine cell ran again the old engine is closed once (out of liveEngines), the instance runs on the new engine, and the page's workerEngine is the same`;
  } finally { K.dispose(); }
};
const _ssimponce_0 = async function _test_ss_runtime_import_sent_once(ss_tests_on,ss_scratch,ss_engineServices) {
  ss_tests_on;
  const K = ss_scratch({ bound: true }), { mod, apply } = K;
  // An apply that first uses a runtime cell (state) sends the engines its import once, as an import: no plain
  // definition of ss_state first (importInputs defines it as a thunk the Runtime turns into an import later).
  const NAME = "@tomlarkworthy/soundscript-test-import-once", log = [], f0 = ss_engineServices.forward;
  ss_engineServices.forward = (m, defs, keep) => { if (m === NAME) log.push(...defs.map((d) => (d.import ? `import ${d.import.local}` : d.delete ? `delete ${d.name}` : `def ${d.name}`))); return f0(m, defs, keep); };
  try {
    const X = K.name(await mod(["const x = (): number => 1;"]), NAME);
    await apply(X, "const tally = (): StateCell<number> => state(0);");
    // the Runtime turns the thunk into an import when it computes it: a later sync would send it again
    await K.frames(async () => (await K.value(X, "tally")) === 0);
    const state = log.filter((l) => / ss_state$/.test(l));
    if (state.length !== 1 || state[0] !== "import ss_state") throw new Error(`ss_state reached the engines as ${JSON.stringify(state)}; all: ${JSON.stringify(log)}`);
    return `the first use of state sent ${JSON.stringify(state)} (all: ${log.join(", ")})`;
  } finally { ss_engineServices.forward = f0; K.dispose(); }
};
const _ssmemorace_0 = async function _test_ss_memo_save_after_dispose(ss_tests_on,ss_scratch,getFileAttachmentsMap,FileAttachment,Response,globalThis,ss_memoSave,ss_memoFile) {
  ss_tests_on;
  const K = ss_scratch({ bound: true }), { mod, frames } = K;
  // An idle memo save of a named test module that is still compressing when the test disposes the module writes no
  // file: writeOne sets the file only if the module still has the name it read. The compression of this module's text
  // (the Blob made of a text that names it) is held (Response's blob waits) until dispose has run, then released.
  const NAME = "@tomlarkworthy/soundscript-test-memo-race", files = getFileAttachmentsMap(FileAttachment), blob0 = Response.prototype.blob, Blob0 = globalThis.Blob;
  let release, held = 0, mine = false;
  const gate = new Promise((r) => { release = r; });
  try {
    const M = K.name(await mod(["const x = (): number => 1;"]), NAME);
    globalThis.Blob = new Proxy(Blob0, { construct(t, a, nt) { if (typeof a[0]?.[0] === "string" && a[0][0].includes(NAME)) mine = true; return Reflect.construct(t, a, nt); } });
    Response.prototype.blob = async function () { if (mine) { mine = false; held++; await gate; } return blob0.call(this); };
    const saved = ss_memoSave(M);
    if (!(await frames(async () => held > 0))) throw new Error("the save did not start compressing");
    K.dispose();
    release();
    await saved;
    if (files.has(ss_memoFile(NAME))) throw new Error(`the save wrote ${ss_memoFile(NAME)} after the module was disposed`);
    return `a save compressing while the module was disposed wrote no ${ss_memoFile(NAME)}`;
  } finally { Response.prototype.blob = blob0; globalThis.Blob = Blob0; release(); files.delete(ss_memoFile(NAME)); K.dispose(); }
};
const _ss65_0 = async function _test_ss_typed_import(ss_tests_on,ss_scratch,ss_engineServices,ss_language) {
  ss_tests_on;
  const K = ss_scratch({ bound: true }), { mod, frames, value, verdict } = K;
  // A plain import of a SoundScript cell gives its type without annotation; a `with` import does not.
  const READER = "const total = (rows) => rows.reduce((a, r) => a + r.v, 0);";
  try {
    const S = await mod(["type Row = { v: number };", "const rows = (): Row[] => [{ v: 1 }, { v: 2 }];"]);
    const M = await mod([READER], (m) => ss_engineServices.importAs(m, S, "rows"));
    if (verdict(M, "total") !== "ok" || (await value(M, "total")) !== 3) throw new Error(`plain import: ${verdict(M, "total")}, ${await value(M, "total")}`);
    const W = await mod([READER], (m) => ss_engineServices.importAs(m, S.derive([], m), "rows"));
    if (!verdict(W, "total").startsWith("rejected boundary-unannotated")) throw new Error(`with import: ${verdict(W, "total")}`);
    const R = await mod([READER], (m) => ss_engineServices.importAs(m, S, "rows"));
    if ((await value(R, "total")) !== 3) throw new Error("R.total is not 3");
    R._scope.get("rows").define("rows", [], () => [{ v: 5 }]);
    if (!(await frames(async () => String(await value(R, "total")).startsWith("throws")))) throw new Error(`a redefined import was not checked again: ${verdict(R, "total")}, ${await value(R, "total")}`);
    if (await ss_language.apply('const rows = (): string[] => ["a"];', [S._scope.get("rows")], { module: { module: S } }) === undefined) throw new Error("the edit of rows was not stored");
    if (!(await frames(async () => String(await value(M, "total")).startsWith("throws")))) throw new Error(`an edit of the source was not checked again in the reader: ${verdict(M, "total")}`);
    if (verdict(M, "total").startsWith("ok")) throw new Error(`after the edit: ${verdict(M, "total")}`);
    return "a plain import is typed from its module; with `with`, a redefined import and an edit of the source the reader is checked again";
  } finally { K.dispose(); }
};
const _ss66_0 = async function _test_ss_typed_import_plain(ss_tests_on,ss_scratch,ss_engineServices,soundscript,ss_moduleName,ss_language) {
  ss_tests_on;
  const K = ss_scratch({ bound: true }), { mod, frames, value, verdict } = K;
  // A plain reader reads the compiler import with no boundary, so a function cell crosses (S11.3 would refuse it).
  // A redefinition of the user import does not reach the reader; an apply edit of the source redefines it in-step.
  const READER = "const six = (curried) => curried(2)(3);";
  try {
    const S = await mod(["const curried = () => (k: number) => (x: number): number => k * x;"]);
    const M = await mod([READER], (m) => ss_engineServices.importAs(m, S, "curried"));
    const hidden = soundscript.importName(ss_moduleName(S), "curried");
    if (verdict(M, "six") !== "ok" || (await value(M, "six")) !== 6) throw new Error(`plain reader: ${verdict(M, "six")}, ${await value(M, "six")}`);
    const ins = M._scope.get("six")._inputs.map((i) => i._name);
    if (!ins.includes(hidden) || ins.includes("curried")) throw new Error(`six reads ${ins.join(", ")}`);
    const W = await mod([READER], (m) => ss_engineServices.importAs(m, S.derive([], m), "curried"));
    if (!verdict(W, "six").startsWith("rejected boundary-unannotated")) throw new Error(`with import: ${verdict(W, "six")}`);
    const R = await mod([READER], (m) => ss_engineServices.importAs(m, S, "curried"));
    const seen = [];
    R._scope.get("curried").define("curried", [], () => { seen.push("redefined"); return () => () => "not a number"; });
    if (!(await frames(async () => String(await value(R, "six")).startsWith("throws")))) throw new Error(`a redefined import: ${verdict(R, "six")}, ${await value(R, "six")}`);
    const B = await mod(["const curried = (): number => 1;"]);
    await ss_language.apply('const curried = (): number => "a";', [B._scope.get("curried")], { module: { module: B } });
    const N = await mod([READER], (m) => ss_engineServices.importAs(m, B, "curried"));
    if (verdict(N, "six") !== "blocked") throw new Error(`a reader of a cell that is not ok: ${verdict(N, "six")}`);
    // an edit of the source that keeps the type of what the reader imports does not check the reader again
    const k0 = { ...ss_language.countsOf(S).readers };
    await ss_language.apply("const curried = () => (k: number) => (x: number): number => x * k + 0;", [S._scope.get("curried")], { module: { module: S } });
    if (ss_language.countsOf(S).readers.skipped <= k0.skipped || ss_language.countsOf(S).readers.checked !== k0.checked) throw new Error(`a same-type edit checked its readers: ${JSON.stringify(ss_language.countsOf(S).readers)}`);
    const before = M._scope.get("six")._definition;
    // Even with workerFrom 0, an apply with readers in other modules runs on this thread.
    const L = await mod(["const lone = 1;"]), from0 = ss_language.tuning.workerFrom, c0 = { ...ss_language.countsOf(S).apply };
    ss_language.tuning.workerFrom = 0;
    try {
      if (ss_language.workerTakes(S) || !ss_language.workerTakes(L)) throw new Error(`worker would take: the source of a reader ${ss_language.workerTakes(S)}, a module with no readers ${ss_language.workerTakes(L)}`);
      if (await ss_language.apply("const curried = () => (k: number) => (x: string): string => x;", [S._scope.get("curried")], { module: { module: S } }) === undefined) throw new Error("the edit was not stored");
    } finally { ss_language.tuning.workerFrom = from0; }
    if (ss_language.countsOf(S).apply.main !== c0.main + 1 || ss_language.countsOf(S).apply.worker !== c0.worker) throw new Error(`the apply was not on this thread: ${JSON.stringify(ss_language.countsOf(S).apply)}`);
    const workerUsable = ss_language.lintPort.usable();
    // no frame has passed: the reader was defined again in the edit's own step
    if (M._scope.get("six")._definition === before) throw new Error(`the reader was not defined again with the edit: ${verdict(M, "six")}`);
    if (verdict(M, "six").startsWith("ok")) throw new Error(`after the edit: ${verdict(M, "six")}`);
    return `a plain reader takes a curried function from another module with no boundary; an import with "with" keeps it; a redefined import does not reach the reader; a reader of a cell that is not ok is blocked; an edit of the source defines the reader again in the same step, on this thread (lint worker usable: ${workerUsable})`;
  } finally { K.dispose(); }
};
const _ss67_0 = async function _test_ss_engine_recheck(ss_tests_on,ss_scratch,soundscript,ss_engineServices,ss_runtimeModule,ss_language) {
  ss_tests_on;
  const K = ss_scratch({ bound: true }), { frames, apply, mod } = K;
  // An instantiator of m reads m's record, so a record change recompiles it: through apply in the edit's own step.
  // A /** pure */ given outside apply is handled later by the lifecycle; m is named via ss_named.
  const NAME = "@tomlarkworthy/soundscript-test-engine-recheck";
  // the stored compiled form of ln: "rejected" when its check refused it
  const lnKind = (F) => soundscript.compiledKind(String(F._scope.get("ln")?._definition))?.callee ?? null;
  try {
    const M = K.name(await mod([], (m) => m.define("j", [], () => 1)), NAME);
    await apply(M, "const x = (j: number): number => j + 1;");
    const F = await mod([`const inst = (workerEngine) => workerEngine.instantiate(${JSON.stringify(NAME)});`,
      "const seen = (): StateCell<readonly number[]> => state<readonly number[]>([]);",
      "const add = (seen: State<readonly number[]>) => action((v: number) => seen.update((l) => [...l, v]));",
      "const ln = (inst, add: Action<[number]>) => on(inst.x, add);"], (m) => ss_engineServices.importAs(m, ss_runtimeModule, "workerEngine"));
    if (lnKind(F) !== "rejected") throw new Error(`ln with j not vouched for: ${lnKind(F)}`);
    // outside apply: j is vouched for; the lifecycle settles F after M
    M._scope.get("j").define("j", [], () => /** pure */ 1);
    if (!(await frames(() => lnKind(F) !== "rejected"))) throw new Error("ln was not compiled again after j was vouched for");
    // through apply: x retyped; F is compiled again in the edit's own step (no frame between)
    const k0 = { ...ss_language.countsOf(M).readers };
    await apply(M, "const x = (j: number): string => String(j);", [M._scope.get("x")]);
    if (lnKind(F) !== "rejected") throw new Error(`ln after x was retyped: ${lnKind(F)}`);
    if (ss_language.countsOf(M).readers.checked !== k0.checked + 1) throw new Error(`readers: ${JSON.stringify(ss_language.countsOf(M).readers)}`);
    return "a module that instantiates m is compiled again when m's record changes: a JavaScript cell of m vouched for outside apply (the lifecycle), and an edit of m through apply in its own step";
  } finally { K.dispose(); }
};
const _ssrefusal_0 = async function _test_ss_refusal_settle_outlives_it(ss_tests_on,ss_scratch,ss_engineServices,ss_runtimeModule,ss_engineSessions) {
  ss_tests_on;
  // An instantiate of the checker from a module compiled against an older record is refused, and the module is
  // settled again. A lint lane's start takes that settle from settling and waits on it, also when the refusal reaches
  // the start after the settle ended. That order is forced here: settling is read only after the settle.
  const K = ss_scratch({ bound: true }), CK = "@tomlarkworthy/soundscript-checker", NAME = "@tomlarkworthy/soundscript-test-refusal";
  try {
    const F = K.name(await K.mod([], (m) => ss_engineServices.importAs(m, ss_runtimeModule, "workerEngine")), NAME);
    await K.apply(F, "const asks = (): StateCell<LintAsk | null> => state<LintAsk | null>(null);");
    await K.apply(F, "const stored = (): StateCell<string> => state<string>(\"\");");
    await K.apply(F, `const inst = (workerEngine, asks: Variable<LintAsk | null>, stored: Variable<string>) => workerEngine.instantiate(${JSON.stringify(CK)}, { lintAsk: asks, lintStored: stored });`);
    // an observed inst counts as computed on the page; the first instantiate may itself be refused and settled
    let last = null, wake = () => {};
    F.variable({ fulfilled: () => { last = "ok"; wake(); }, rejected: (e) => { last = e; wake(); } }).define(null, ["inst"], (x) => x);
    K.at = "the first instantiate";
    await K.hang(new Promise((r) => { wake = () => last === "ok" && r(); wake(); }));
    // compiled against an older record: the instantiate, in the same step, is refused and the module is settled
    ss_engineSessions.deferred.set(F, "an older record");
    let refusal = null;
    try { ss_engineSessions.latest.instantiating(CK, [NAME]); } catch (e) { refusal = e; }
    if (!/is being checked again/.test(refusal?.message ?? "")) throw new Error(`not refused: ${refusal?.message ?? "no error"}`);
    const S = ss_engineSessions.latest.settling, settled = S.get(F);
    if (typeof settled?.then !== "function") throw new Error("the refusal left no settle in settling");
    K.at = "the settle after the refusal";
    await K.hang(settled);
    if (S.get(F) !== settled) throw new Error(`after the settle ended, settling does not hold it: ${refusal.message}`);
    S.delete(F);
    return `a refused instantiate (${refusal.message}): settling holds the settle of its module after the settle ended`;
  } finally { K.dispose(); }
};
const _ssrefstart_0 = async function _test_ss_refused_start_takes_its_settle(ss_tests_on,ss_engineSessions,ss_checkerModule) {
  ss_tests_on;
  // A lane-0 start refused while the lint page is checked again throws latest.refused(lp, e). Forced here: the refusal
  // comes after the settle ended. The start still waits on the settle, starts once more, and leaves settling empty
  const L = ss_engineSessions.latest, lp = {}, lintClient = await ss_checkerModule.value("lintClient");
  const settled = Promise.resolve();
  L.settling.set(lp, settled);
  await settled;
  let starts = 0;
  const session = { store: () => {}, onAnswer: (f) => { session.f = f; }, close: () => {}, ask: (x) => session.f({ seq: x.seq, a: JSON.stringify({ r: { ok: true }, hits: null }), fresh: "[]" }) };
  const start = async () => { if (++starts === 1) throw L.refused(lp, new Error("lintOnEngine is being checked again")); return session; };
  const c = lintClient({ start, memoRaw: () => null, stamp: () => 0, checker: "C", runtime: "R" });
  const got = await c.check({ moduleName: "A" });
  if (!got || typeof got !== "object" || starts !== 2 || L.settling.has(lp)) throw new Error(`got ${JSON.stringify(got)}, ${starts} starts, settling holds it: ${L.settling.has(lp)}, failed: ${c.stats.failed}`);
  return "a lane-0 start refused after its settle ended took the settle, started once more and answered; settling is empty";
};
const _sslpstart_0 = async function _test_ss_failed_lint_start_stays_failed(ss_tests_on,ss_moduleName,onCodeChange,ss_checkerModule,ss_sent,ss_pageVars) {
  ss_tests_on;
  // A lane-0 start that reads a lint-page cell and then fails is not started again by the next sync. The read makes a
  // temporary variable on the lint page (unnamed, as module.value makes one), which is not a change of the lint page
  const LP = "@tomlarkworthy/soundscript-lint-page", lp = [...ss_moduleName.all()].find(([, n]) => n === LP)?.[0];
  if (!lp) throw new Error("no lint page module on this page");
  // when(v, gone): v reported (defined) or reported deleted. Reports come in order, after ss_sent's own listener
  const waits = [], named = [];
  const when = (v, gone) => new Promise((r) => waits.push({ v, gone, r }));
  const off = onCodeChange(({ variable, previous }) => {
    const v = variable ?? previous?.variable, x = variable ?? previous;
    for (const w of [...waits]) if (w.v === v && w.gone === (variable === null)) { waits.splice(waits.indexOf(w), 1); w.r(); }
    if (x?._module === lp && typeof x._name === "string" && !x._name.startsWith("dynamic ")) named.push(x._name);
  });
  const temp = async () => { const t = lp.variable(true), seen = when(t, false); t.define(["ss_variable"], (f) => f); await seen; return t; };
  const drop = async (t) => { const gone = when(t, true); t.delete(); await gone; };
  const lintClient = await ss_checkerModule.value("lintClient"), L = ss_sent.lint, keep = L.client;
  let starts = 0, made = null;
  const start = async () => { starts++; made = await temp(); throw new Error("a failed start (test)"); };
  const c = lintClient({ start, memoRaw: () => null, stamp: () => 0, checker: "C", runtime: "R" });
  try {
    // the lint page's imports are redefined when first read (a change of the lint page): read here, and reported,
    // before the client is swapped
    const lazy = [];
    ss_pageVars.each((r) => { if (r.module === lp && typeof r.name === "string" && String(r.variable._inputs[0]?._name).startsWith("module ")) lazy.push(r.name); });
    await Promise.all(lazy.map((n) => lp.value(n).catch(() => null)));
    await drop(await temp());
    named.length = 0;
    L.client = c;
    const first = await c.check({ moduleName: "A" });
    await drop(made);
    ss_sent.sync();
    const second = await c.check({ moduleName: "A" });
    if (first !== false || second !== false || starts !== 1 || c.stats.starts !== 1) throw new Error(`${starts} starts (stats ${c.stats.starts}), answers ${first} and ${second}, failed: ${c.stats.failed}; named lint-page changes in the window: ${JSON.stringify(named)}`);
    return `a start that read a lint-page cell and failed: the next sync did not start it again (1 start, both checks false; ${lazy.length} lazy imports read first)`;
  } finally { off(); if (L.client === c) L.client = keep; }
};
const _ss68_0 = async function _test_ss_typed_import_saved(ss_tests_on,ss_scratch,getFileAttachmentsMap,FileAttachment,exporterRoundTrip,ss_language,ss_runtimeModule,exportModuleJS,runtime,soundscript) {
  ss_tests_on;
  const K = ss_scratch({ bound: true }), { mod, value, cellOf, verdict } = K;
  // A plain reader, exported by exporter-3 and loaded in a fresh Runtime, reads the source through an import cell.
  // The export saves the test modules' memo as attachments; the test removes them again.
  const files = getFileAttachmentsMap(FileAttachment), had = new Set(files.keys());
  const { load, namesOf } = exporterRoundTrip;
  try {
    const S = await mod(["const curried = () => (k: number) => (x: number): number => k * x;"]);
    const M = await mod([], (m) => {
      m.define("module @me/source", [], () => S);
      m.define("curried", ["module @me/source", "@variable"], (_, v) => v.import("curried", _));
    });
    await M.value("curried");
    if (await ss_language.apply("const six = (curried) => curried(2)(3);", [], { module: { module: M } }) === undefined) throw new Error("six not stored");
    if (verdict(M, "six") !== "ok" || (await value(M, "six")) !== 6) throw new Error(`before the save: ${verdict(M, "six")}, ${await value(M, "six")}`);
    const hidden = M._scope.get("six")._inputs.map((i) => i._name).find((n) => n.startsWith("ss_imp_"));
    if (!hidden) throw new Error("six reads no import of its own");
    const names = namesOf([[M, "@me/reader"], [S, "@me/source"], [ss_runtimeModule, "@tomlarkworthy/soundscript-runtime"]]);
    const { source } = await exportModuleJS("@me/reader", { runtime, moduleNamesFn: names });
    const line = source.split("\n").find((l) => l.includes(`"${hidden}"`) && l.includes("main.define("));
    if (!line || !line.includes(`["module @me/source", "@variable"]`)) throw new Error(`the export writes ${hidden} as ${line ?? "nothing"}`);
    const rt2 = new runtime.constructor();
    try {
      const lib2 = rt2.module();
      lib2.define("curried", [], () => (k) => (x) => k * x);
      const rtm2 = rt2.module();
      for (const n of soundscript.RUNTIME_CELLS) rtm2.define(n, [], () => soundscript[n]);
      const app2 = rt2.module(load(source));
      const put = (n, m) => { if (app2._scope.has(n)) app2.redefine(n, [], () => m); else app2.define(n, [], () => m); };
      put("module @me/source", lib2);
      put("module @tomlarkworthy/soundscript-runtime", rtm2);
      const six = await value(app2, "six");
      if (six !== 6) throw new Error(`after loading the export again six is ${six}`);
    } finally { rt2.dispose(); }
    return `the export writes ${hidden} as an import of curried from module @me/source; loaded again in a fresh Runtime six is 6`;
  } finally {
    K.dispose();
    for (const k of [...files.keys()]) if (!had.has(k)) files.delete(k);
  }
};
const _ss69_0 = async function _test_ss_typed_import_cycle(ss_tests_on,ss_scratch,ss_engineServices,ss_moduleName) {
  ss_tests_on;
  const K = ss_scratch({ bound: true }), { mod, value, cellOf, verdict } = K;
  // Two modules that read each other's cells give [import-cycle] naming both.
  try {
    // the cells first: an import first would put an implicit b in B, and the edit would be stored as "b (2)"
    const A = await mod(["const a = (b) => 1;"]), B = await mod(["const b = (a) => a;"]);
    ss_engineServices.importAs(A, B, "b");
    ss_engineServices.importAs(B, A, "a");
    const nA = ss_moduleName(A), nB = ss_moduleName(B);
    for (const [m, n] of [[A, "a"], [B, "b"]]) {
      if (verdict(m, n) !== "rejected import-cycle") throw new Error(`${n}: ${verdict(m, n)}`);
      const msg = cellOf(m, n).errors[0].msg;
      if (!msg.includes(nA) || !msg.includes(nB)) throw new Error(`${n}: the message names not both modules: ${msg}`);
    }
    return `a and b read each other across two modules: both [import-cycle], ${cellOf(B, "b").errors[0].msg}`;
  } finally { K.dispose(); }
};
const _ss73_0 = async function _test_ss_hang_watchdog(ss_tests_on,ss_scratch) {
  ss_tests_on;
  // the watchdog still fires: a wait that never ends, while the apply queue does not move, fails with "hung at". The
  // count of moves is the test's own and never moves, so other tests' applies do not hold the watchdog off
  const K = ss_scratch({ bound: true, moves: () => 0 });
  K.at = "apply (a promise that never settles)";
  const got = await K.hang(new Promise(() => {})).then(() => "settled", (e) => e.message);
  if (got !== `hung at ${K.at}`) throw new Error(`the watchdog gave: ${got}`);
  return `a wait that never ends fails: ${got}`;
};
const _ss70_0 = async function _test_ss_deleted_state_is_not_inherited(ss_tests_on,ss_scratch,runtime,soundscript,onCodeChange) {
  ss_tests_on;
  const K = ss_scratch({ bound: true }), { mod, frames } = K;
  // A state cell deleted outside apply does not pass its state to a new cell with the same text in another module.
  const T = "const deletedKept = (): StateCell<number> => state(0);";
  try {
    const twin = await mod([T]);
    await twin.value("deletedKept");
    const a = await mod([T, "const setKept = (deletedKept: State<number>) => action(() => deletedKept.set(7));"]);
    const set = await a.value("setKept");
    set();
    if (!(await frames(async () => (await a.value("deletedKept")) === 7))) throw new Error("deletedKept did not become 7");
    const doomed = [...runtime._variables].filter((v) => v._module === a && v._name !== soundscript.INPUTS.rejected && !/^(module |@|ss_)/.test(v._name));
    let seen;
    const deletionSeen = new Promise((r) => (seen = r));
    const off = onCodeChange(({ variable, previous }) => { if (variable === null && doomed.includes(previous?.variable)) seen(); });
    let saw = false;
    deletionSeen.then(() => (saw = true));
    try { for (const v of doomed) v.delete(); if (!(await frames(() => saw))) throw new Error("the deletion was not reported in 600 frames"); } finally { off(); }
    const b = await mod([T]);
    const start = await b.value("deletedKept");
    if (start !== 0) throw new Error(`the new deletedKept started at ${start}, the deleted cell's state`);
    return "deletedKept set to 7 and deleted outside apply, with a twin alive: a new deletedKept starts at 0";
  } finally { K.dispose(); }
};
const _ss70b_0 = async function _test_ss_sweep_keeps_a_listener_until_its_variable_goes(ss_tests_on,runtime,soundscript,ss_language,ss_sweep) {
  ss_tests_on;
  // A listener cell's run attaches its listener, and the runtime assigns the value some microtasks later. Two sweeps in
  // that gap, as a page with many SoundScript changes makes, must not end it. Once the variable is deleted with no
  // release (a deletion between two onCodeChange snapshots is not reported), sweeps end it.
  const made = [];
  const frames = async (f) => { for (let i = 0; i < 600 && !(await f()); i++) await new Promise((r) => requestAnimationFrame(r)); return f(); };
  try {
    const m = runtime.module();
    made.push(m);
    m.define(soundscript.INPUTS.rejected, [], () => soundscript.rejected);
    for (const t of [
      "const swCount = (): StateCell<number> => state(0);",
      "const swTick = (swCount: State<number>) => action((n: number) => swCount.update((c) => c + n));",
      "const swTicks = function* () { while (true) yield 1; };",
      "const swOn = (swTicks: Events<number>, swTick: Action<[number]>) => on(swTicks, swTick);",
    ]) if (await ss_language.apply(t, [], { module: { module: m } }) === undefined) throw new Error(`not stored: ${t}`);
    let sweptInGap = 0;
    const listenVar = m._scope.get(soundscript.INPUTS.listen);
    if (!listenVar) throw new Error(`apply defined no ${soundscript.INPUTS.listen} in the module`);
    listenVar.define(soundscript.INPUTS.listen, [], () => (...a) => { const l = soundscript.listen(...a); ss_sweep(); ss_sweep(); sweptInGap += 2; return l; });
    const h = await m.value("swTicks");
    await m.value("swOn");
    const counted = await frames(async () => (await m.value("swCount")) >= 3);
    const during = soundscript.running([h]);
    if (sweptInGap < 2 || !counted || during !== 1) throw new Error(`after ${sweptInGap} sweeps before the value landed: ${during} listeners, swCount ${await m.value("swCount")}`);
    m._scope.get("swOn").delete();
    for (let i = 0; i < 3; i++) ss_sweep();
    const after = soundscript.running([h]);
    if (after !== 0) throw new Error(`swOn deleted with no release: ${after} listeners after 3 sweeps`);
    return `${sweptInGap} sweeps before the value landed: the listener stayed and swCount reached 3; deleted with no release: 3 sweeps ended it`;
  } finally {
    for (const m of made) for (const v of [...runtime._variables]) if (v._module === m) { soundscript.release(v._value); v.delete(); }
  }
};
const _raw_test_ss_ref_handle = async function _test_ss_ref_handle(ss_tests_on,ss_instance,ss_module) { if (ss_tests_on !== true) throw new Error("the tests are off"); let end; const done = new Promise((r) => (end = r)); try { const inst = await ss_instance(ss_module, done); const changed = async (n, from) => { for (let i = 0; i < 600; i++) { const v = await inst.value(n); if (v !== from) return v; await new Promise((r) => requestAnimationFrame(r)); } throw new Error(`${n} stayed ${from} for 600 frames`); }; const [bump, reset] = await Promise.all([inst.value("bump"), inst.value("reset")]); const v0 = await inst.value("tally"); bump(); const v1 = await changed("tally", v0); reset(); const v2 = await changed("tally", v1); if (v1 !== v0 + 1 || v2 !== 0) throw new Error(`${v0} -> ${v1} -> ${v2}`); return `${v0} -> ${v1} -> ${v2}`; } finally { end(); } };
const _sssweepinst_0 = async function _test_ss_sweep_holds_an_instance_while_its_cell_lives(ss_tests_on,ss_scratch,soundscript,ss_runtimeModule,ss_sweep) {
  ss_tests_on;
  // An instance's members are held from the instantiate in its cell's run, before the runtime stores the value, until
  // the cell runs again or is deleted. Each check is two sweeps: the first only marks.
  const K = ss_scratch(), out = soundscript.out, NAME = "~sweep-instances";
  const [objs, idFor] = await Promise.all(["handleObjects", "idFor"].map((n) => ss_runtimeModule.value(n)));
  const alive = (inst) => objs.has(idFor(inst.x)), sweep2 = () => { ss_sweep(); ss_sweep(); };
  const inGap = [];
  let n = 0;
  const made = () => { const inst = {}; inst.x = soundscript.member(inst, null, `${NAME}#${++n}.x`, function* () {}, () => {}); return inst; };
  const body = () => { const inst = made(); sweep2(); inGap.push(alive(inst)); return inst; };
  const later = async () => { const ss_g = out.enter(); try { out.back(ss_g, await out.away(ss_g, null)); return body(); } finally { out.exit(ss_g); } };
  try {
    const m = K.name(await K.mod(), NAME);
    m.define("mk", [], () => out.cell(body, "mk", undefined, NAME));
    m.define("mkLater", [], () => out.cell(later, "mkLater", 3, NAME));
    const a1 = await m.value("mk"), b1 = await m.value("mkLater");
    if (inGap.join() !== "true,true") throw new Error(`two sweeps between the instantiate and the stored value: alive ${inGap.join(", ")} (mk, mkLater after an await)`);
    m._scope.get("mk").define("mk", [], () => out.cell(body, "mk", undefined, NAME));
    const a2 = await m.value("mk");
    sweep2();
    if (alive(a1) || !alive(a2) || !alive(b1)) throw new Error(`mk ran again: the old instance ${alive(a1) ? "kept" : "swept"}, the new ${alive(a2) ? "kept" : "swept"}, mkLater's ${alive(b1) ? "kept" : "swept"}`);
    for (const c of ["mk", "mkLater"]) m._scope.get(c).delete();
    sweep2();
    if (alive(a2) || alive(b1)) throw new Error(`deleted with no release: mk's instance ${alive(a2) ? "kept" : "swept"}, mkLater's ${alive(b1) ? "kept" : "swept"}`);
    return "held through two sweeps in the gap (also after an await); swept after a new run and after a delete";
  } finally { K.dispose(); }
};
const _sssweepkeyless_0 = async function _test_ss_sweep_needs_keys_and_holds_an_unkeyed_instance(ss_tests_on,ss_runtimeModule,soundscript,ss_sweep) {
  ss_tests_on;
  // A sweep with no keys would drop what runs made before the runtime stores it, so it is refused. An instance made
  // outside a keyed run (a JavaScript caller, a cell compiled with no module) is held until release() ends its members.
  const [objs, idFor, idle] = await Promise.all(["handleObjects", "idFor", "idleOf"].map((n) => ss_runtimeModule.value(n)));
  let refused = false;
  try { soundscript.sweep(new Set()); } catch { refused = true; }
  const made = (n) => { const inst = {}; inst.x = soundscript.member(inst, null, `~sweep-unkeyed#${n}.x`, function* () {}, () => {}); return inst; };
  const all = [made(1), soundscript.out.cell(() => made(2), "unkeyedNull", undefined, null)];
  try {
    ss_sweep(); ss_sweep();
    const kept = all.map((i) => objs.has(idFor(i.x)));
    if (!refused || kept.join() !== "true,true") throw new Error(`a sweep with no keys ${refused ? "refused" : "ran"}; kept after two sweeps (no run, module null): ${kept.join(", ")}`);
    for (const i of all) soundscript.release(i.x);
    const left = all.filter((i) => objs.has(idFor(i.x)) || idle.has(idFor(i.x))).length;
    if (left) throw new Error(`release left ${left} of 2 members in handleObjects or idleOf`);
    return "a sweep with no keys refused; unkeyed instances (no run, module null) kept through two sweeps; release() forgets them";
  } finally { for (const i of all) soundscript.release(i.x); }
};
const _sssweepsession_0 = async function _test_ss_sweep_holds_what_a_lint_session_makes(ss_tests_on,soundscript,ss_engineSessions,runtime,ss_runtimeModule,ss_sweep) {
  ss_tests_on;
  // A lint session's module is a bare runtime.module() known by its sessions entry; its runs are keyed by that name.
  const out = soundscript.out, NAME = ss_engineSessions.sessionName("sweep-test"), m = runtime.module();
  const [objs, idFor] = await Promise.all(["handleObjects", "idFor"].map((n) => ss_runtimeModule.value(n)));
  const alive = (inst) => objs.has(idFor(inst.x)), sweep2 = () => { ss_sweep(); ss_sweep(); };
  let inGap = null;
  const body = () => { const inst = {}; inst.x = soundscript.member(inst, null, `${NAME}#1.x`, function* () {}, () => {}); sweep2(); inGap = alive(inst); return inst; };
  ss_engineSessions.sessions.set(NAME, { m, states: [] });
  try {
    m.define("mk", [], () => out.cell(body, "mk", undefined, NAME));
    const inst = await m.value("mk");
    if (!inGap) throw new Error("two sweeps between the instantiate and the stored value dropped the session's instance");
    ss_engineSessions.sessions.delete(NAME);
    m._scope.get("mk").delete();
    sweep2();
    if (alive(inst)) throw new Error("the session closed and its variable deleted: the instance was kept");
    return "a session's instance held through two sweeps in the gap; swept after the session closed";
  } finally { ss_engineSessions.sessions.delete(NAME); for (const v of [...m._scope.values()]) v.delete(); }
};
const _sssweepevents_0 = async function _test_ss_sweep_holds_an_events_handle_while_its_cell_lives(ss_tests_on,ss_scratch,ss_runtimeModule,soundscript,ss_sweep) {
  ss_tests_on;
  // An events cell's run opens its handle; the runtime stores it some microtasks later. Two sweeps in that gap keep it,
  // and a listener then gets its values. Two sweeps after the cell is deleted (no release) end it.
  const K = ss_scratch(), NAME = "~sweep-events";
  const [objs, idFor] = await Promise.all(["handleObjects", "idFor"].map((n) => ss_runtimeModule.value(n)));
  let inGap = null, got;
  const first = new Promise((r) => (got = r));
  try {
    const m = K.name(await K.mod(), NAME);
    // observed, as a page's cells are: an unobserved variable is invalidated after m.value, which ends its listener
    // the compiled shape: an events cell takes the events runtime cell
    m.define(soundscript.INPUTS.events, [], () => soundscript.events);
    m.variable({}).define("ticks", [soundscript.INPUTS.events, "invalidation"], (ev, inv) => { const h = ev(NAME, "ticks", [], async function* () { yield 1; yield 2; }, inv); ss_sweep(); ss_sweep(); inGap = objs.has(idFor(h)); return h; });
    m.variable({}).define("onTicks", ["ticks", "invalidation"], (h, inv) => soundscript.out.run(() => soundscript.listen(soundscript.on(h, (v) => got(v)), "onTicks", inv, NAME)));
    const h = await m.value("ticks");
    if (!inGap) throw new Error("two sweeps between the events cell's run and its stored value ended the handle");
    await m.value("onTicks");
    const v = await first;
    for (const c of ["onTicks", "ticks"]) m._scope.get(c).delete();
    ss_sweep(); ss_sweep();
    if (objs.has(idFor(h))) throw new Error("ticks deleted with no release: the handle was kept after two sweeps");
    // a JavaScript cell that opens a handle with soundscript.events and does not take the events input: held only
    // as a stored value, so two sweeps before the value is stored end it
    const J = K.name(await K.mod(), `${NAME}-js`);
    let jsGap = null;
    J.variable({}).define("ticks", ["invalidation"], (inv) => { const h = soundscript.events(`${NAME}-js`, "ticks", [], function* () { yield 1; }, inv); ss_sweep(); ss_sweep(); jsGap = objs.has(idFor(h)); return h; });
    await J.value("ticks");
    if (jsGap !== false) throw new Error(`a JavaScript cell with no events input: its handle after two sweeps in the gap: ${jsGap ? "held" : "never opened"}`);
    return `held through two sweeps in the gap; a listener got ${v}; swept after a delete; a JavaScript cell's handle is not held in the gap`;
  } finally { K.dispose(); }
};
const _sssweepplain_0 = async function _test_ss_sweep_ends_an_events_handle_when_its_cell_becomes_plain(ss_tests_on,ss_scratch,ss_runtimeModule,soundscript,ss_sweep) {
  ss_tests_on;
  // An events cell redefined as a plain cell of the same name, directly or by the editor's apply (which keeps the
  // variable): two sweeps end the handle, and its generator's finally runs.
  const K = ss_scratch(), A = "~sweep-plain-a", B = "~sweep-plain-b";
  const [objs, idFor] = await Promise.all(["handleObjects", "idFor"].map((n) => ss_runtimeModule.value(n)));
  let returned = false, got;
  const first = new Promise((r) => (got = r));
  try {
    const a = K.name(await K.mod(), A);
    a.define(soundscript.INPUTS.events, [], () => soundscript.events);
    a.variable({}).define("ticks", [soundscript.INPUTS.events, "invalidation"], (ev, inv) => ev(A, "ticks", [], function* () { try { while (true) yield 1; } finally { returned = true; } }, inv));
    a.variable({}).define("onTicks", ["ticks", "invalidation"], (h, inv) => soundscript.out.run(() => soundscript.listen(soundscript.on(h, (v) => got(v)), "onTicks", inv, A)));
    const ha = await a.value("ticks");
    await a.value("onTicks");
    await first;
    a._scope.get("onTicks").delete();
    a._scope.get("ticks").define("ticks", [], () => 1);
    await a.value("ticks");
    ss_sweep(); ss_sweep();
    const b = K.name(await K.mod(), B);
    await K.apply(b, "const ticks = function* () {\n  yield 1;\n};");
    await K.apply(b, "const took = (ticks: Events<number>) => 1;");
    const hb = await b.value("ticks");
    await K.apply(b, "const ticks = () => 1;", [b._scope.get("ticks")]);
    await b.value("ticks");
    ss_sweep(); ss_sweep();
    const kept = [objs.has(idFor(ha)), returned, objs.has(idFor(hb))];
    if (kept[0] || !kept[1] || kept[2]) throw new Error(`after two sweeps: direct redefine handle kept ${kept[0]}, finally ran ${kept[1]}; editor apply handle kept ${kept[2]}`);
    return "redefined as a plain cell, directly and by apply: two sweeps end the handle and its generator returns";
  } finally { K.dispose(); }
};
const _sssweepparked_0 = async function _test_ss_sweep_releases_a_parked_listener_whose_cell_failed(ss_tests_on,ss_scratch,soundscript,ss_runtimeModule,ss_sweep) {
  ss_tests_on;
  // Parked (its events cell pending when its cell was invalidated), then the cell failed: not a value, so not held.
  const K = ss_scratch(), out = soundscript.out, NAME = "~sweep-parked";
  const [feed, idFor] = await Promise.all(["feed", "idFor"].map((n) => ss_runtimeModule.value(n)));
  try {
    const m = K.name(await K.mod(), NAME);
    m.define(soundscript.INPUTS.events, [], () => soundscript.events);
    m.define("ticks", [soundscript.INPUTS.events, "invalidation"], (ev, inv) => ev(NAME, "ticks", [], function* () { while (true) yield 1; }, inv));
    m.define("onTicks", ["ticks", "invalidation"], (h, inv) => out.run(() => soundscript.listen(soundscript.on(h, () => {}), "onTicks", inv, NAME)));
    const h = await m.value("ticks"), l = await m.value("onTicks");
    // the two invalidations in the runtime's order, fed here so no other sweep falls between them and the count
    feed({ t: "eventsInvalidated", hid: idFor(h) });
    feed({ t: "listenerInvalidated", hid: idFor(h), lid: idFor(l), key: `onTicks in ${NAME}` });
    const parked = soundscript.running([h]);
    m._scope.get("onTicks").define("onTicks", ["ticks"], () => { throw new Error("no listen"); });
    await m.value("onTicks").catch(() => {});
    ss_sweep(); ss_sweep();
    if (parked !== 1 || soundscript.running([h]) !== 0) throw new Error(`parked then failed: ${parked} listeners before two sweeps, ${soundscript.running([h])} after`);
    return "a parked listener whose cell failed: swept by two sweeps while its variable exists";
  } finally { K.dispose(); }
};
const _ssmainsname_0 = function _test_ss_module_name_agrees_for_two_mains(ss_tests_on,runtime,ss_moduleName) {
  ss_tests_on;
  // compile names a module by ss_moduleName, ss_sweep by all(): for a module in mains twice both take the first name
  const m = runtime.module(), names = ["~two-mains-a", "~two-mains-b"];
  for (const n of names) runtime.mains.set(n, m);
  try {
    const one = ss_moduleName(m), all = ss_moduleName.all().get(m);
    if (one !== names[0] || all !== names[0]) throw new Error(`ss_moduleName ${one}, all() ${all}`);
    return `both name it ${one}`;
  } finally { for (const n of names) runtime.mains.delete(n); }
};
const _sssweeplisten_0 = async function _test_ss_sweep_holds_a_listener_while_its_cell_lives(ss_tests_on,ss_scratch,soundscript,ss_sweep) {
  ss_tests_on;
  // soundscript-meta's test, with the sweeps called in the listener cell's run: listen() has attached the listener and
  // the runtime has not stored it. Each check is two sweeps: the first only marks.
  const K = ss_scratch(), out = soundscript.out, NAME = "~sweep-listeners";
  const sweep2 = () => { ss_sweep(); ss_sweep(); };
  const inGap = [];
  try {
    const m = K.name(await K.mod(), NAME);
    m.define(soundscript.INPUTS.events, [], () => soundscript.events);
    m.define("ticks", [soundscript.INPUTS.events, "invalidation"], (ev, inv) => ev(NAME, "ticks", [], function* () { while (true) yield 1; }, inv));
    const def = (h, inv) => out.run(() => { const l = soundscript.listen(soundscript.on(h, () => {}), "onTicks", inv, NAME); sweep2(); inGap.push(soundscript.running([h])); return l; });
    m.define("onTicks", ["ticks", "invalidation"], def);
    const h = await m.value("ticks");
    await m.value("onTicks");
    if (inGap[0] !== 1) throw new Error(`two sweeps between listen and the stored value: ${inGap[0]} listeners`);
    m._scope.get("onTicks").define("onTicks", ["ticks", "invalidation"], def);
    await m.value("onTicks");
    sweep2();
    if (inGap[1] !== 1 || soundscript.running([h]) !== 1) throw new Error(`onTicks ran again: ${inGap[1]} listeners in the gap, ${soundscript.running([h])} after`);
    m._scope.get("onTicks").delete();
    sweep2();
    if (soundscript.running([h]) !== 0) throw new Error(`onTicks deleted with no release: ${soundscript.running([h])} listeners after two sweeps`);
    return "held through two sweeps in the gap and after a new run; swept after a delete";
  } finally { K.dispose(); }
};
const _sscompiledmod_0 = async function _test_ss_compiled_cell_names_its_module(ss_tests_on,ss_scratch,ss_acorn) {
  ss_tests_on;
  // a plain cell compiles to out.cell(f, name, mode, module): the runtime keys what the run makes by "<name> in <module>"
  const K = ss_scratch(), NAME = "~compiled-module-name";
  try {
    const m = K.name(await K.mod(), NAME);
    await K.apply(m, "const seven = () => 7;");
    const def = String(m._scope.get("seven")._definition), calls = [];
    const walk = (n) => { if (!n || typeof n.type !== "string") return; if (n.type === "CallExpression" && n.callee.type === "MemberExpression" && n.callee.property.name === "cell") calls.push(n); for (const k in n) { const v = n[k]; if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === "object") walk(v); } };
    walk(ss_acorn.parse(`(${def})`, { ecmaVersion: "latest" }));
    const arg = calls[0]?.arguments[3];
    if (calls.length !== 1 || arg?.type !== "Literal" || arg.value !== NAME) throw new Error(`${calls.length} out.cell calls; the module argument is ${arg ? def.slice(arg.start - 1, arg.end - 1) : "absent"}`);
    return `seven compiles to out.cell(..., "seven", ..., ${JSON.stringify(NAME)})`;
  } finally { K.dispose(); }
};
const _ssrenamekeeps_0 = async function _test_ss_rename_keeps_the_variable(ss_tests_on,ss_scratch) {
  ss_tests_on;
  // An edit that renames a cell redefines the cell's Variable, so its pid (the key of its editor and options) stays.
  const K = ss_scratch({ bound: true });
  try {
    const m = await K.mod(["const a = 1;"]);
    const v = m._scope.get("a"), pid = v.pid;
    await K.apply(m, "const b = 1;", [v]);
    const b = m._scope.get("b");
    const got = { renamed: !!b, sameVariable: b === v, samePid: b?.pid === pid, oldNameGone: !m._scope.has("a") };
    if (!Object.values(got).every(Boolean)) throw new Error(JSON.stringify(got));
    return `a renamed to b: the same Variable, pid ${pid}`;
  } finally { K.dispose(); }
};
const _ssrenamereaders_0 = async function _test_ss_rename_readers(ss_tests_on,ss_scratch) {
  ss_tests_on;
  // A reader of the old name sees it gone, as after a delete, and no placeholder of the old name is left; a reader of
  // the new name reads the cell. The old name defined again is a new Variable, and the old reader reads it.
  const K = ss_scratch({ bound: true }), { mod } = K;
  const err = (p) => p.then((x) => `value ${x}`, (e) => String(e?.message ?? e));
  try {
    const m = await mod(["const base = () => 6;", "const r = (base: number) => base + 1;"]);
    const v = m._scope.get("base");
    await K.apply(m, "const peak = () => 6;", [v]);
    if (m._scope.has("base")) throw new Error(`after the rename base is a variable of _type ${m._scope.get("base")._type}`);
    await K.apply(m, "const s = (peak: number) => peak + 1;");
    const gone = await err(m.value("r")), s = await m.value("s");
    if (gone.startsWith("value") || s !== 7) throw new Error(`r gave ${gone}; s ${s}`);
    await K.apply(m, "const base = () => 2;");
    const again = m._scope.get("base"), r = await err(m.value("r"));
    if (again === v || r !== "value 3") throw new Error(`base again: ${again === v ? "the renamed Variable" : `a new Variable named ${again?._name}`}; r ${r}`);
    return `r: ${gone.slice(0, 60)}; s 7; base defined again is a new Variable and r reads it (3)`;
  } finally { K.dispose(); }
};
const _ssrenamedup_0 = async function _test_ss_rename_onto_a_name_in_use(ss_tests_on,ss_scratch) {
  ss_tests_on;
  // a rename onto another SoundScript cell's name is not stored: both cells keep their Variables, pids and definitions
  const K = ss_scratch({ bound: true });
  const snap = (m) => JSON.stringify([...m._scope.values()].map((v) => [v._name, v.pid ?? null, String(v._definition)]));
  try {
    const m = await K.mod(["const a = 1;", "const c = 2;"]);
    const before = snap(m);
    const stored = await K.apply(m, "const c = 3;", [m._scope.get("a")]).then(() => true, () => false);
    if (stored || snap(m) !== before) throw new Error(`onto c: ${stored ? "stored" : "not stored"}, ${snap(m) === before ? "unchanged" : "changed"}`);
    return "a renamed onto c: not stored; a and c unchanged";
  } finally { K.dispose(); }
};
const _ssrenamestate_0 = async function _test_ss_rename_state_cell(ss_tests_on,ss_scratch,soundscript) {
  ss_tests_on;
  // A state cell has two Variables, its value and its handle (viewof): renamed, each keeps its role. A plain cell
  // renamed into a state cell keeps its Variable as the value; the handle is new.
  const K = ss_scratch({ bound: true }), H = soundscript.handleName;
  try {
    const m = await K.mod(["const t = (): StateCell<number> => state(0);", "const a = 1;"]);
    const [val, hdl, a] = ["t", H("t"), "a"].map((n) => m._scope.get(n));
    await K.apply(m, "const u = (): StateCell<number> => state(0);", [val]);
    if (m._scope.get("u") !== val || m._scope.get(H("u")) !== hdl) throw new Error(`u ${m._scope.get("u") === hdl ? "took the handle" : "is new"}; ${H("u")} ${m._scope.get(H("u")) === val ? "took the value" : "is new"}`);
    await K.apply(m, "const w = (): StateCell<number> => state(1);", [a]);
    if (m._scope.get("w") !== a || m._scope.get(H("w")) === a || (await m.value("w")) !== 1) throw new Error(`w ${m._scope.get("w") === a ? "kept" : "lost"} a's Variable`);
    return `t -> u: value and handle kept by role; a -> state w: a's Variable is the value`;
  } finally { K.dispose(); }
};
const _ssrenamelisten_0 = async function _test_ss_rename_ends_the_old_listener(ss_tests_on,ss_scratch,soundscript) {
  ss_tests_on;
  // The old run's listener (key "onNum in <module>") ends with the rename, before any sweep; the new run's is attached.
  const K = ss_scratch({ bound: true });
  try {
    const m = await K.mod(["const nums = function* () {\n  for (let i = 1; i < 1000000; i++) yield i;\n};", "const add = () => action((v: number) => {});", "const onNum = (nums: Events<number>, add: Action<[number]>) => on(nums, add);"]);
    const h = await m.value("nums"), l0 = await m.value("onNum");
    await K.apply(m, "const onTwo = (nums: Events<number>, add: Action<[number]>) => on(nums, add);", [m._scope.get("onNum")]);
    const l1 = await m.value("onTwo"), n = soundscript.running([h]);
    if (l1 === l0 || n !== 1) throw new Error(`${n} listeners on nums after the rename`);
    return "one listener on nums after the rename, the new run's";
  } finally { K.dispose(); }
};
const _ssplaceholder_0 = async function _test_ss_placeholder_is_not_a_cell(ss_tests_on,ss_scratch) {
  ss_tests_on;
  // A JavaScript cell that reads a name before it is defined makes the Runtime's placeholder (_type 2) for it. A cell
  // of that name defined later is not a duplicate: it is stored under its own name and the reader reads it.
  const K = ss_scratch({ bound: true });
  try {
    const m = await K.mod([], (x) => { x.variable().define("rY", ["Y"], (y) => y); x.variable().define("rX", ["X"], (v) => v); });
    const ph = { Y: m._scope.get("Y"), X: m._scope.get("X") };
    await K.apply(m, "const Y = () => 3;");
    await K.apply(m, "const X = (): StateCell<number> => state(4);");
    const own = (n) => m._scope.get(n) !== ph[n] && m._scope.get(n)?._type === 1;
    const got = { Y: own("Y"), X: own("X"), rY: await m.value("rY").catch((e) => e.message), rX: await m.value("rX").catch((e) => e.message) };
    if (!got.Y || !got.X || got.rY !== 3 || got.rX !== 4) throw new Error(JSON.stringify(got));
    return "plain Y and state X over placeholders: stored as Y and X; their readers read 3 and 4";
  } finally { K.dispose(); }
};
const _ssplaceholderview_0 = async function _test_ss_placeholder_of_a_handle_is_not_a_cell(ss_tests_on,ss_scratch,ss_language) {
  ss_tests_on;
  // Readers of viewof Z (and of V and viewof V) ahead of the state cell: it is stored. Each name is a new Variable
  // with a pid, to which the Runtime moves the placeholder's readers.
  const K = ss_scratch({ bound: true }), state = (n) => `const ${n} = (): StateCell<number> => state(5);`;
  try {
    const m = await K.mod([], (x) => { x.variable().define("rz", ["viewof Z"], (h) => h); x.variable().define("rv", ["viewof V", "V"], (h, v) => [h, v]); });
    const ph = m._scope.get("viewof Z"), r = ss_language.check(state("Z"), [], { module: { module: m } });
    if (!r.store) throw new Error(`Z not stored: ${JSON.stringify(r.problems.map((p) => p.msg))}`);
    await K.apply(m, state("Z"));
    await K.apply(m, state("V"));
    const h = m._scope.get("viewof Z"), [hv, v] = await m.value("rv");
    if (h === ph || !h.pid || m._scope.get("rz")._inputs[0] !== h || (await m.value("rz")) !== (await m.value("viewof Z"))) throw new Error(`viewof Z ${h === ph ? "is the placeholder" : "is new"}`);
    if (hv !== (await m.value("viewof V")) || v !== 5) throw new Error(`rv read ${v}`);
    return `Z stored; rz reads the new handle (pid ${h.pid}); rv reads V's handle and 5`;
  } finally { K.dispose(); }
};
const _ssrealdup_0 = async function _test_ss_another_languages_cell_is_a_duplicate(ss_tests_on,ss_scratch,ss_language,soundscript) {
  ss_tests_on;
  // A defined (_type 1) JavaScript viewof W refuses the state cell W. An edit that takes a JavaScript j's name is stored
  // as "j (2)", rejected, and stays so when the module is compiled again (settle), until j is deleted.
  const K = ss_scratch({ bound: true });
  try {
    const m = await K.mod([], (x) => { x.variable().define("viewof W", [], () => 1); x.variable().define("j", [], () => 5); });
    const r = ss_language.check("const W = (): StateCell<number> => state(0);", [], { module: { module: m } });
    if (r.store || !r.problems.some((p) => p.msg === "viewof W is already defined in this module, so this edit is not stored")) throw new Error(`W: ${JSON.stringify(r.problems.map((p) => p.msg))}`);
    await K.apply(m, "const j = () => 1;");
    await ss_language.settle(m);
    const dup = soundscript.variableName("j (2)"), j = await m.value("j").catch((e) => e.message);
    if (j !== 5 || !m._scope.has(dup)) throw new Error(`after a settle j is ${JSON.stringify(j)}; ${dup} ${m._scope.has(dup) ? "kept" : "gone"}`);
    // the JavaScript j deleted: the next compile gives the edit the name j, on its own Variable
    const v = m._scope.get(dup);
    m._scope.get("j").delete();
    await ss_language.settle(m);
    if (m._scope.get("j") !== v || (await m.value("j")) !== 1) throw new Error(`with j deleted: j is ${m._scope.get("j") === v ? "the edit's Variable" : "another"}`);
    return `W refused; j stays 5 and the edit stays ${dup} after a settle; with j deleted, the edit is j (1)`;
  } finally { K.dispose(); }
};
const _sskitshape_0 = async function _test_ss_scratch_module_imports_have_the_compiled_shape(ss_tests_on,ss_scratch,ss_moduleName,ss_runtimeModule,soundscript) {
  ss_tests_on;
  // A test's module imports ss_rejected as the build does: a "module <name>" variable, then the import cell, which
  // cell-map attributes; a bare module.import() is unattributed while the test runs, before any apply defines that
  // variable. Its cells still compile and run.
  const K = ss_scratch();
  try {
    const m = await K.mod();
    const mv = m._scope.get(`module ${ss_moduleName(ss_runtimeModule)}`);
    const shaped = mv?._type === 1 && (await m.value(mv._name)) === ss_runtimeModule;
    await K.value(m, soundscript.INPUTS.rejected);
    const r = m._scope.get(soundscript.INPUTS.rejected);
    await K.apply(m, "const one = () => 1;");
    const one = await K.value(m, "one");
    if (!shaped || one !== 1) throw new Error(`module variable ${mv ? "present" : "absent"}, ${soundscript.INPUTS.rejected} reads ${r?._inputs.map((i) => i._name)}; one is ${one}`);
    return `${soundscript.INPUTS.rejected} is read through ${mv._name}; one is 1`;
  } finally { K.dispose(); }
};
const _ssunrunimport_0 = async function _test_ss_reader_of_an_import_that_has_not_run(ss_tests_on,ss_scratch,ss_engineServices,ss_runtimeModule,ss_language) {
  ss_tests_on;
  // An import cell as the exporter writes it ("module <name>", @variable; (_, v) => v.import(...)) is an import
  // before it runs: an edit of a reader, and a recompile of a stored reader (as at boot), see the source's cell.
  // A cell with those inputs whose definition is not exactly that form stays a cell of another language.
  const K = ss_scratch(), SRC = "~unrun-src";
  try {
    const S = K.name(await K.mod(), SRC);
    await K.apply(S, "const x = (): number => 1;");
    const U = K.name(await K.mod(), "~unrun-reader");
    ss_engineServices.importAs(U, S, "x");
    await K.apply(U, "const y = (x) => x + 1;");
    // a source with no name of its own: the import's module variable has the name ss_moduleName gave it
    const S2 = await K.mod(["const x = (): number => 2;"]), U2 = await K.mod();
    ss_engineServices.importAs(U2, S2, "x");
    await K.apply(U2, "const y = (x) => x + 1;");
    const edited = `${K.verdict(U, "y")} ${await K.value(U, "y")}, ${K.verdict(U2, "y")} ${await K.value(U2, "y")}`;
    const y = U._scope.get("y"), hidden = y._inputs.map((i) => i._name).find((n) => n.startsWith("ss_imp_"));
    const B = K.name(await K.mod(), "~unrun-boot");
    ss_engineServices.importAs(B, S, "x");
    if (hidden) ss_engineServices.importAs(B, S, "x", hidden);
    ss_engineServices.importAs(B, ss_runtimeModule, "out", "ss_out");
    B.define("y", y._inputs.map((i) => i._name), y._definition);
    await ss_language.recompile(B);
    const booted = `${K.verdict(B, "y")} ${await K.value(B, "y")}`;
    const L = K.name(await K.mod(), "~unrun-lookalike");
    ss_engineServices.importAs(L, S, "x", "other");
    L.define("x", [`module ${SRC}`, "@variable"], (_, v) => _.import("x", v));
    await K.apply(L, "const y = (x) => x + 1;");
    const lookalike = K.verdict(L, "y");
    if (edited !== "ok 2, ok 3" || booted !== "ok 2" || !lookalike.startsWith("rejected boundary-unannotated")) throw new Error(`edited reader: ${edited}; recompiled stored reader: ${booted}; reader of a look-alike: ${lookalike}`);
    return "a reader of an import that has not run checks as a reader of the source's cell, edited and recompiled; a look-alike stays a cell of another language";
  } finally { K.dispose(); }
};
const _sswatchshape_0 = async function _test_ss_lint_watch_imports_have_the_compiled_shape(ss_tests_on,ss_engineSessions,ss_sent,ss_moduleName) {
  ss_tests_on;
  // A lint watch's module imports the runtime cells and its engine in the compiled shape ("module <name>", then the
  // import cell), which cell-map attributes; a bare module.import() is unattributed while the watch runs.
  const before = new Set(ss_engineSessions.sessions.keys());
  const close = await ss_sent.lint.client.watch("@tomlarkworthy/soundscript-area", "area", () => {}, "number");
  try {
    const [name, x] = [...ss_engineSessions.sessions].find(([n]) => !before.has(n) && n.includes("lint-watch")) ?? [];
    if (!x) throw new Error("no lint-watch session");
    const bad = [], seen = [];
    for (const v of x.m._scope.values()) {
      const from = v._type === 1 && v._inputs.length === 1 ? v._inputs[0]._module : x.m;
      if (from === x.m) continue;
      seen.push(v._name);
      if (x.m._scope.get(`module ${ss_moduleName(from)}`)?._value !== from) bad.push(v._name);
    }
    if (!seen.length || bad.length) throw new Error(`${name}: imported with no module variable: ${bad.join(", ") || "(no imports)"}`);
    return `${name}: ${seen.length} imports, each read through a module variable of its module`;
  } finally { close(); }
};
const _sshiddenimport_0 = async function _test_ss_hidden_import_of_a_reader_is_attributed(ss_tests_on,ss_scratch,ss_language,ss_moduleName,ss_engineServices) {
  ss_tests_on;
  // A plain reader of an import reads it through a hidden ss_imp_ import, made in the compiled shape. cell-map
  // attributes an import to the "module <name>" variable that loaded it; one only the unrun import cell reads
  // never loads, so a bare import beside it was unattributed. A failed apply removes what it made and keeps a
  // module variable that another import cell reads.
  const K = ss_scratch();
  const own = (m) => JSON.stringify([...m._scope.values()].filter((v) => v._type === 1).map((v) => [v._name, v._inputs.map((i) => i._name)]).sort());
  const failed = async (m, t) => { ss_language.faults.afterEditDefine.add(m); try { await K.apply(m, t); return false; } catch { return true; } finally { ss_language.faults.afterEditDefine.delete(m); } };
  try {
    const S = K.name(await K.mod(), "@ss-hidden/src");
    await K.apply(S, "const x = (): number => 1;");
    const mv = `module ${ss_moduleName(S)}`;
    const U = K.name(await K.mod(), "@ss-hidden/reader");
    ss_engineServices.importAs(U, S, "x");
    await K.apply(U, "const y = (x) => x + 1;");
    const read = `${K.verdict(U, "y")} ${await K.value(U, "y")}`, loaded = U._scope.get(mv)?._value === S;
    const R = K.name(await K.mod(), "@ss-hidden/held");
    ss_engineServices.importAs(R, S, "x");
    const r0 = own(R), rFailed = await failed(R, "const y = (x) => x + 1;"), rKept = own(R) === r0;
    const B = K.name(await K.mod(), "@ss-hidden/bare");
    B.import("x", S);
    await B.value("x");
    const b0 = own(B), bFailed = await failed(B, "const y = (x) => x + 1;"), bKept = own(B) === b0;
    if (read !== "ok 2" || !loaded || !rFailed || !rKept || !bFailed || !bKept) throw new Error(`reader: ${read}, ${mv} ${loaded ? "loaded" : "never loaded"}; failed apply beside an import cell: ${rFailed ? (rKept ? "kept" : `left ${own(R)}`) : "did not fail"}; beside a bare import: ${bFailed ? (bKept ? "kept" : `left ${own(B)}`) : "did not fail"}`);
    return "the hidden import loads through its module variable; a failed apply leaves each module as it was";
  } finally { K.dispose(); }
};
const _ssimportshape_0 = async function _test_ss_page_lived_imports_have_the_compiled_shape(ss_tests_on,ss_scratch,ss_language,ss_module,ss_runtimeModule,ss_moduleName,ss_engineSessions) {
  ss_tests_on;
  // The modules the core keeps for the page's life import in the compiled shape: a "module <name>" variable, then the
  // import cell. The exporter, module-map and cell-map attribute that shape. Here: the kernel's forwardEdit, lane 0's observers,
  // and every import of the whole-page lint session's module (a builtin it resolves itself, not copied).
  const K = ss_scratch();
  try {
    const m = await K.mod(["const one = () => 1;"]);
    const r = await ss_language.checkAsync("const two = () => 2;", [], { module: { module: m } });
    if (r?.here !== false) return "skipped: the check ran on this thread, so lane 0 of the lint engine did not start";
    const lp = await ss_module.value("module @tomlarkworthy/soundscript-lint-page");
    const bad = [], seen = new Set();
    for (const [from, names] of [[ss_runtimeModule, ["forwardEdit"]], [lp, ["viewof lintNow", "lintNow", "showLint", "lintOnEngine"]]]) {
      for (const n of names) for (const o of from._scope.get(n)?._outputs ?? []) {
        if (o._module === from) continue;
        seen.add(n);
        if (o._module._scope.get(`module ${ss_moduleName(from)}`)?._value !== from) bad.push(`${n} of ${ss_moduleName(from)}`);
      }
    }
    if (!seen.has("forwardEdit") || !seen.has("showLint")) throw new Error(`no reader in another module of ${seen.has("forwardEdit") ? "showLint" : "forwardEdit"}`);
    const whole = [...ss_engineSessions.sessions].find(([n]) => n.startsWith(`${ss_moduleName(lp)}~whole`))?.[1].m;
    if (!whole) throw new Error("no whole-page lint session");
    let n = 0;
    for (const v of whole._scope.values()) {
      const from = v._type === 1 && v._inputs.length === 1 && !String(v._name).startsWith("dynamic ") ? v._inputs[0]._module : whole;
      if (from === whole) continue;
      n++;
      if (whole._scope.get(`module ${ss_moduleName(from)}`)?._value !== from) bad.push(`${v._name} of the whole-page session`);
    }
    if (bad.length) throw new Error(`imported with no module variable: ${bad.join(", ")}`);
    return `${[...seen].join(", ")} and ${n} imports of the whole-page session: each read through a module variable of its module`;
  } finally { K.dispose(); }
};
const _ssimportfollows_0 = async function _test_ss_import_as_follows_an_edit(ss_tests_on,ss_scratch,runtime,ss_engineServices) {
  ss_tests_on;
  // an import in the compiled shape is a live import: an edit of the cell it reads reaches its readers
  const K = ss_scratch(), NAME = "~import-as-follows", km = runtime.module(), seen = [];
  try {
    const S = K.name(await K.mod(), NAME);
    S.define("x", [], () => 1);
    const made = [...ss_engineServices.importAs(km, S, "x"), km.variable({ fulfilled: (x) => seen.push(x) }).define(null, ["x"], (x) => x)];
    const first = await km.value("x");
    S._scope.get("x").define("x", [], () => 2);
    const second = await km.value("x"), mv = km._scope.get(`module ${NAME}`), named = mv?._definition() === S;
    made.forEach((v) => v.delete());
    if (first !== 1 || second !== 2 || !named) throw new Error(`read ${first}, then ${second}; the module variable ${mv ? "gives another module" : "is absent"}`);
    return `read 1, then 2 after the edit; the observer saw ${JSON.stringify(seen)}`;
  } finally { K.dispose(); }
};
const _sslistengap_0 = async function _test_ss_listener_placed_by_its_cell_before_its_value_is_stored(ss_tests_on,ss_scratch,soundscript,ss_engineSessions,runtime) {
  ss_tests_on;
  // S7.7: listeners of one events cell run in the order of their cells (each observed: an unobserved variable is invalidated). a attaches in its cell's run, and a value comes
  // before the Runtime stores a's listener as a's value: a still runs before b. In a named module and a lint session's.
  const K = ss_scratch();
  const order = async (m, NAME) => {
    const calls = [];
    let gate, go, wake;
    const gateP = new Promise((r) => (gate = r)), goP = new Promise((r) => (go = r)), both = new Promise((r) => (wake = r));
    const act = (c) => () => { calls.push(c); if (calls.length === 2) wake(); };
    m.define(soundscript.INPUTS.events, [], () => soundscript.events);
    m.variable({}).define("ticks", [soundscript.INPUTS.events, "invalidation"], (ev, inv) => ev(NAME, "ticks", [], async function* () { await gateP; yield 1; await new Promise(() => {}); }, inv));
    m.variable({}).define("go", [], () => goP);
    m.variable({}).define("a", ["ticks", "go", "invalidation"], async (h, _, inv) => { const l = soundscript.listen(soundscript.on(h, act("a")), "a", inv, NAME); gate(); await both; return l; });
    m.variable({}).define("b", ["ticks", "invalidation"], (h, inv) => soundscript.listen(soundscript.on(h, act("b")), "b", inv, NAME));
    await m.value("b");
    go();
    await m.value("a");
    return calls.join(",");
  };
  const S = ss_engineSessions.sessionName("place-test"), sm = runtime.module();
  try {
    const named = await order(K.name(await K.mod(), "~listener-gap"), "~listener-gap");
    ss_engineSessions.sessions.set(S, { m: sm, states: [] });
    const session = await order(sm, S);
    if (named !== "a,b" || session !== "a,b") throw new Error(`named module ${named}; lint session ${session}`);
    return "a then b, in a named module and in a lint session's module";
  } finally { ss_engineSessions.sessions.delete(S); for (const v of [...sm._scope.values()]) v.delete(); K.dispose(); }
};
const _sslistenkeep_0 = async function _test_ss_listener_place_follows_its_cell(ss_tests_on,ss_scratch,soundscript) {
  ss_tests_on;
  // A cell run again or renamed keeps its listener's place. z's listener has no module in its key (a JavaScript caller):
  // it is placed by its value, a's variable before it.
  const K = ss_scratch(), NAME = "~listener-keep", calls = [], gates = [], waits = [];
  for (let i = 0; i < 3; i++) gates.push(new Promise((r) => waits.push(r)));
  let want = 0, wake = null;
  const act = (c) => () => { calls.push(c); if (calls.length === want) wake(); };
  const value = (i) => { want = 3 * (i + 1); const p = new Promise((r) => (wake = r)); waits[i](); return p; };
  const lis = (c, mod = NAME) => (h, inv) => soundscript.listen(soundscript.on(h, act(c)), c, inv, mod);
  try {
    const m = K.name(await K.mod(), NAME);
    m.define(soundscript.INPUTS.events, [], () => soundscript.events);
    m.variable({}).define("ticks", [soundscript.INPUTS.events, "invalidation"], (ev, inv) => ev(NAME, "ticks", [], async function* () { for (const g of gates) { await g; yield 1; } await new Promise(() => {}); }, inv));
    m.variable({}).define("z", ["ticks", "invalidation"], lis("z", null));
    m.variable({}).define("a", ["ticks", "invalidation"], lis("a"));
    m.variable({}).define("b", ["ticks", "invalidation"], lis("b"));
    await Promise.all(["z", "a", "b"].map((n) => m.value(n)));
    await value(0);
    m._scope.get("b").define("b", ["ticks", "invalidation"], lis("b"));
    await m.value("b");
    await value(1);
    m._scope.get("a").define("a2", ["ticks", "invalidation"], lis("a2"));
    await m.value("a2");
    await value(2);
    if (calls.join(",") !== "z,a,b,z,a,b,z,a2,b") throw new Error(`calls ${calls.join(",")}`);
    return "z,a,b; b run again: z,a,b; a renamed a2: z,a2,b";
  } finally { K.dispose(); }
};
const _ss72_0 = function _ss_test_results(ss_tests_on,htl,tests) {
  ss_tests_on;
  // a long value (an error message) is cut to one line, so the state column stays in view
  return htl.html`<div class="ss-tests">${tests({ filter: (t) => t.name.includes("@tomlarkworthy/soundscript#") })}</div>`;
};

export default function define(runtime, observer) {
  const main = runtime.module();
  const fileAttachments = new Map(["memo-soundscript-checker.json.gz","memo-soundscript-tutorial.json.gz","memo-soundscript-reducer.json.gz","memo-soundscript-area.json.gz","memo-soundscript-model.json.gz","memo-soundscript-mandelbrot-band.json.gz","memo-soundscript-mandelbrot.json.gz","memo-soundscript-breakout.json.gz","memo-soundscript-polyglot.json.gz","memo-soundscript.json.gz","memo-soundscript-spec.json.gz","memo-soundscript-runtime.json.gz","memo-soundscript-lint-page.json.gz"].map((name) => {
    const module_name = "@tomlarkworthy/soundscript";
    const {status, mime, bytes} = window.lopecode.contentSync(module_name + "/" + encodeURIComponent(name));
    const blob_url = URL.createObjectURL(new Blob([bytes], { type: mime}));
    return [name, {url: blob_url, mimeType: mime}]
  }));
  main.builtin("FileAttachment", runtime.fileAttachments(name => fileAttachments.get(name)));
  const $def = (pid, name, deps, fn) => {
    main.variable(observer(name)).define(name, deps, fn).pid = pid;
  };
  $def("_ss0_0", "readme_title", ["md"], _ss0_0);
  $def("_ss1_0", "readme_listing", ["cellListing","ss_module","invalidation"], _ss1_0);
  $def("_ss_viewof_tally", "viewof tally", ["ss_state","ss_ref"], _ss_viewof_tally);
  $def("_ss_tally", "tally", ["Generators","viewof tally"], _ss_tally);
  $def("_ss_bump", "bump", ["ss_action","ss_out","viewof tally"], _ss_bump);
  $def("_ss_reset", "reset", ["ss_action","ss_out","viewof tally"], _ss_reset);
  $def("_ss_doubled", "doubled", ["ss_out","tally"], _ss_doubled);
  $def("_ss3_0", "example_view", ["htl","bump","reset","tally","doubled"], _ss3_0);
  $def("_ss4_0", "readme_example", ["md"], _ss4_0);
  $def("_ss5_0", "readme_use", ["ss_highlightCode","md"], _ss5_0);
  $def("_ss6_0", "readme_capabilities", ["md"], _ss6_0);
  $def("_ss7_0", "readme_storage", ["md"], _ss7_0);
  $def("_ss8_0", "readme_memo", ["md"], _ss8_0);
  $def("_ss9_0", "readme_editing", ["md"], _ss9_0);
  $def("_ss10_0", "readme_limits", ["md"], _ss10_0);
  $def("_ss11_0", "readme_api", ["ss_highlightCode","md"], _ss11_0);
  $def("_ss12_0", "ss_now", [], _ss12_0);
  $def("_ss13_0", "ss_random", [], _ss13_0);
  $def("_ss14_0", "ss_log", [], _ss14_0);
  $def("_ss15_0", "ss_fetch", ["globalThis"], _ss15_0);
  $def("_ss16_0", "viewof ss_module", ["thisModule"], _ss16_0);
  $def("_ss16_1", "ss_module", ["Generators","viewof ss_module"], _ss16_1);
  $def("_ss17_0", "ss_runtimeModule", ["ss_module"], _ss17_0);
  $def("_ss18_0", "ss_checkerModule", ["ss_module"], _ss18_0);
  $def("_ss19_0", "ss_keyOf", ["soundscript"], _ss19_0);
  $def("_ssnamed_0", "ss_named", [], _ssnamed_0);
  $def("_sssteps_0", "ss_steps", ["runtime","ss_pageVars"], _sssteps_0);
  $def("_sskit_0", "ss_scratch", ["ss_language","runtime","ss_engineServices","ss_runtimeModule","soundscript","ss_named","ss_check","getFileAttachmentsMap","FileAttachment","ss_memoFile"], _sskit_0);
  $def("_sspagevars_0", "ss_pageVars", ["ss_module","runtime"], _sspagevars_0);
  $def("_ss20_0", "ss_moduleName", ["FinalizationRegistry","runtime","ss_named","ss_pageVars","WeakRef"], _ss20_0);
  $def("_ss21_0", "ss_isSs", ["soundscript"], _ss21_0);
  $def("_ss22_0", "ss_defsOf", ["ss_pageVars","ss_isSs"], _ss22_0);
  $def("_ss23_0", "ss_moduleCells", ["ss_pageVars","ss_isSs","soundscript","ss_keyOf"], _ss23_0);
  $def("_ss24_0", "ss_memo", ["soundscript","ss_memoStamp","ss_isSs","ss_entryStamps","ss_moduleCells","ss_memoStore","ss_moduleName","ss_keepEntry","ss_memoSave"], _ss24_0);
  $def("_ss25_0", "ss_entryStamps", [], _ss25_0);
  $def("_ss26_0", "ss_memoStore", ["getFileAttachmentsMap","FileAttachment","DecompressionStream","Response","ss_mapSetJson","ss_memoStamp","ss_entryStamps"], _ss26_0);
  $def("_ss27_0", "ss_mapSetJson", [], _ss27_0);
  $def("_ss28_0", "ss_memoFile", [], _ss28_0);
  $def("_ss29_0", "ss_memoSave", ["ss_mapSetJson","getFileAttachmentsMap","FileAttachment","ss_moduleName","ss_moduleCells","ss_memoStore","ss_entryStamps","Response","CompressionStream","ss_memoFile","ss_memoStamp","globalThis","runtime"], _ss29_0);
  $def("_ss30_0", "ss_memoStamp", ["runtime","ss_checkerModule","ss_runtimeModule","ss_acorn","globalThis"], _ss30_0);
  $def("_ss31_0", "ss_keepEntry", [], _ss31_0);
  $def("_ss32_0", "ss_outside", ["ss_module","ss_pageVars","soundscript","ss_instances","ss_runtimeModule","ss_keyOf","ss_defsOf","ss_checkerModule","ss_engineSessions","ss_memoStore","ss_moduleName","ss_memoStamp","ss_moduleCells","ss_memo","ss_isSs","runtime","ss_named","ss_outsideNames","globalThis"], _ss32_0);
  $def("_sswait_0", "ss_wait", [], _sswait_0);
  $def("_ss33_0", "ss_engineSessions", [], _ss33_0);
  $def("_ss34_0", "ss_engineServices", ["ss_engineSessions","runtime","ss_pageVars","ss_moduleName","ss_module","exportModuleJS","buildModuleNames","ss_named","ss_runtimeModule","invalidation"], _ss34_0);
  $def("_ss35_0", "ss_sent", ["ss_pageVars","ss_moduleName","ss_memoStamp","ss_engineServices","queueMicrotask","ss_wait","onCodeChange","invalidation"], _ss35_0);
  $def("_ss36_0", "ss_lintEngine", ["ss_engineServices","ss_checkerModule","runtime","ss_module","ss_runtimeModule","realize","ss_pageVars","ss_memoStore","ss_memoStamp","ss_sent","invalidation"], _ss36_0);
  $def("_ss37_0", "ss_outsideNames", ["ss_pageVars","ss_isSs","soundscript"], _ss37_0);
  $def("_ss38_0", "ss_check", ["ss_checkerModule","ss_engineSessions","ss_moduleCells","soundscript","ss_outside","ss_memo"], _ss38_0);
  $def("_ss39_0", "ss_context", ["ss_checkerModule","ss_engineSessions","soundscript","ss_outside","ss_memo","ss_runtimeModule","ss_moduleName"], _ss39_0);
  $def("_ss40_0", "ss_source", ["soundscript","ss_moduleCells"], _ss40_0);
  $def("_ss41_0", "ss_roundtrip", ["ss_moduleCells","ss_context","soundscript"], _ss41_0);
  $def("_ss42_0", "ss_instances", [], _ss42_0);
  $def("_ss43_0", "ss_deleted", ["soundscript"], _ss43_0);
  $def("_ss44_0", "ss_instance", ["ss_pageVars","ss_isSs","realize","runtime","ss_instances","ss_moduleName","soundscript","observe","ss_deleted"], _ss44_0);
  $def("_sssweep_0", "ss_sweep", ["ss_moduleName","ss_engineSessions","ss_runtimeModule","soundscript","runtime"], _sssweep_0);
  $def("_ss45_0", "ss_lifecycle", ["ss_isSs","ss_wait","ss_sweep","soundscript","ss_language","ss_outside","ss_engineSessions","queueMicrotask","ss_instances","ss_deleted","onCodeChange","runtime","ss_moduleName","ss_keyOf","invalidation"], _ss45_0);
  $def("_ss46_0", "ss_language", ["ss_isSs","ss_keyOf","soundscript","ss_moduleCells","ss_outside","ss_runtimeModule","ss_moduleName","ss_memo","ss_checkerModule","ss_engineSessions","ss_lintEngine","ss_sent","ss_pageVars","ss_memoStamp","ss_check","globalThis","ss_engineServices","realize","runtime","ss_module","ss_keepEntry","repositionSetElement","ss_deleted","ss_memoStore","ss_context","ss_defsOf","ss_wait","EventTarget","Inspector","ss_highlight"], _ss46_0);
  $def("_ss47_0", "ss_registration", ["plugins","ss_language","invalidation","md"], _ss47_0);
  $def("_ss48_0", "ss_highlight", ["codemirror","lezerhighlight"], _ss48_0);
  $def("_ss49_0", "ss_highlightCode", ["ss_highlight"], _ss49_0);
  $def("_ss50_0", "ss_hl_css", [], _ss50_0);
  $def("_ss51_0", "ss_hl_style", ["htl","ss_hl_css"], _ss51_0);
  $def("_ss52_0", "cellListing", ["cellLanguagesVersion","htl","soundscript","ss_pageVars","cellMap","languageOf","ss_wait","queueMicrotask","onCodeChange"], _ss52_0);
  $def("_ss53_0", "style", ["htl"], _ss53_0);
  $def("_ss54_0", "readme_tests", ["md"], _ss54_0);
  $def("_ss55_0", "viewof ss_run_tests", ["Inputs"], _ss55_0);
  $def("_ss55_1", "ss_run_tests", ["Generators","viewof ss_run_tests"], _ss55_1);
  $def("_ss56_0", "ss_tests_on", ["ss_run_tests","invalidation"], _ss56_0);
  $def("_ss57_0", "test_ss_roundtrip", ["ss_tests_on","ss_roundtrip","ss_module"], _ss57_0);
  $def("_ss58_0", "test_ss_example_checks", ["ss_tests_on","ss_check","ss_module"], _ss58_0);
  $def("_ss59_0", "test_ss_unchanged_source_checks", ["ss_tests_on","ss_module","ss_language"], _ss59_0);
  $def("_ss60_0", "test_ss_wrong_type_is_stored_and_rejected", ["ss_tests_on","ss_instance","ss_module","ss_language"], _ss60_0);
  $def("_ss61_0", "test_ss_breaking_edit_names_its_cells", ["ss_tests_on","ss_module","ss_language"], _ss61_0);
  $def("_ss62_0", "test_ss_copy_keeps_its_name", ["ss_tests_on","ss_instance","ss_module","ss_moduleCells","ss_language","runtime"], _ss62_0);
  $def("_ss63_0", "test_ss_failed_apply_changes_nothing", ["ss_tests_on","runtime","ss_instance","ss_module","ss_language"], _ss63_0);
  $def("_ss64_0", "test_ss_instance_keeps_user_ids", ["ss_tests_on","ss_instance","ss_module","ss_language"], _ss64_0);
  $def("_sstypesfollow_0", "test_ss_types_follow_imports", ["ss_tests_on","ss_scratch","ss_engineServices","ss_language"], _sstypesfollow_0);
  $def("_sshdrthrows_0", "test_ss_header_when_outside_throws", ["ss_tests_on","ss_scratch","ss_pageVars","ss_engineServices","ss_language"], _sshdrthrows_0);
  $def("_sscpengine_0", "test_ss_complete_engine_members", ["ss_tests_on","ss_scratch","ss_language","ss_engineServices","ss_runtimeModule"], _sscpengine_0);
  $def("_ssengreplace_0", "test_ss_engine_replaced", ["ss_tests_on","ss_scratch","ss_engineServices","ss_runtimeModule"], _ssengreplace_0);
  $def("_ssimponce_0", "test_ss_runtime_import_sent_once", ["ss_tests_on","ss_scratch","ss_engineServices"], _ssimponce_0);
  $def("_ssmemorace_0", "test_ss_memo_save_after_dispose", ["ss_tests_on","ss_scratch","getFileAttachmentsMap","FileAttachment","Response","globalThis","ss_memoSave","ss_memoFile"], _ssmemorace_0);
  $def("_ss65_0", "test_ss_typed_import", ["ss_tests_on","ss_scratch","ss_engineServices","ss_language"], _ss65_0);
  $def("_ss66_0", "test_ss_typed_import_plain", ["ss_tests_on","ss_scratch","ss_engineServices","soundscript","ss_moduleName","ss_language"], _ss66_0);
  $def("_ss67_0", "test_ss_engine_recheck", ["ss_tests_on","ss_scratch","soundscript","ss_engineServices","ss_runtimeModule","ss_language"], _ss67_0);
  $def("_ssrefusal_0", "test_ss_refusal_settle_outlives_it", ["ss_tests_on","ss_scratch","ss_engineServices","ss_runtimeModule","ss_engineSessions"], _ssrefusal_0);
  $def("_ssrefstart_0", "test_ss_refused_start_takes_its_settle", ["ss_tests_on","ss_engineSessions","ss_checkerModule"], _ssrefstart_0);
  $def("_sslpstart_0", "test_ss_failed_lint_start_stays_failed", ["ss_tests_on","ss_moduleName","onCodeChange","ss_checkerModule","ss_sent","ss_pageVars"], _sslpstart_0);
  $def("_ss68_0", "test_ss_typed_import_saved", ["ss_tests_on","ss_scratch","getFileAttachmentsMap","FileAttachment","exporterRoundTrip","ss_language","ss_runtimeModule","exportModuleJS","runtime","soundscript"], _ss68_0);
  $def("_ss69_0", "test_ss_typed_import_cycle", ["ss_tests_on","ss_scratch","ss_engineServices","ss_moduleName"], _ss69_0);
  $def("_ss70_0", "test_ss_deleted_state_is_not_inherited", ["ss_tests_on","ss_scratch","runtime","soundscript","onCodeChange"], _ss70_0);
  $def("_ss73_0", "test_ss_hang_watchdog", ["ss_tests_on","ss_scratch"], _ss73_0);
  $def("_ss70b_0", "test_ss_sweep_keeps_a_listener_until_its_variable_goes", ["ss_tests_on","runtime","soundscript","ss_language","ss_sweep"], _ss70b_0);
  $def("_raw_test_ss_ref_handle", "test_ss_ref_handle", ["ss_tests_on","ss_instance","ss_module"], _raw_test_ss_ref_handle);
  $def("_sssweepinst_0", "test_ss_sweep_holds_an_instance_while_its_cell_lives", ["ss_tests_on","ss_scratch","soundscript","ss_runtimeModule","ss_sweep"], _sssweepinst_0);
  $def("_sssweepkeyless_0", "test_ss_sweep_needs_keys_and_holds_an_unkeyed_instance", ["ss_tests_on","ss_runtimeModule","soundscript","ss_sweep"], _sssweepkeyless_0);
  $def("_sssweepsession_0", "test_ss_sweep_holds_what_a_lint_session_makes", ["ss_tests_on","soundscript","ss_engineSessions","runtime","ss_runtimeModule","ss_sweep"], _sssweepsession_0);
  $def("_sssweepevents_0", "test_ss_sweep_holds_an_events_handle_while_its_cell_lives", ["ss_tests_on","ss_scratch","ss_runtimeModule","soundscript","ss_sweep"], _sssweepevents_0);
  $def("_sssweepplain_0", "test_ss_sweep_ends_an_events_handle_when_its_cell_becomes_plain", ["ss_tests_on","ss_scratch","ss_runtimeModule","soundscript","ss_sweep"], _sssweepplain_0);
  $def("_sssweepparked_0", "test_ss_sweep_releases_a_parked_listener_whose_cell_failed", ["ss_tests_on","ss_scratch","soundscript","ss_runtimeModule","ss_sweep"], _sssweepparked_0);
  $def("_ssmainsname_0", "test_ss_module_name_agrees_for_two_mains", ["ss_tests_on","runtime","ss_moduleName"], _ssmainsname_0);
  $def("_sssweeplisten_0", "test_ss_sweep_holds_a_listener_while_its_cell_lives", ["ss_tests_on","ss_scratch","soundscript","ss_sweep"], _sssweeplisten_0);
  $def("_sscompiledmod_0", "test_ss_compiled_cell_names_its_module", ["ss_tests_on","ss_scratch","ss_acorn"], _sscompiledmod_0);
  $def("_ssrenamekeeps_0", "test_ss_rename_keeps_the_variable", ["ss_tests_on","ss_scratch"], _ssrenamekeeps_0);
  $def("_ssrenamereaders_0", "test_ss_rename_readers", ["ss_tests_on","ss_scratch"], _ssrenamereaders_0);
  $def("_ssrenamedup_0", "test_ss_rename_onto_a_name_in_use", ["ss_tests_on","ss_scratch"], _ssrenamedup_0);
  $def("_ssrenamestate_0", "test_ss_rename_state_cell", ["ss_tests_on","ss_scratch","soundscript"], _ssrenamestate_0);
  $def("_ssrenamelisten_0", "test_ss_rename_ends_the_old_listener", ["ss_tests_on","ss_scratch","soundscript"], _ssrenamelisten_0);
  $def("_ssplaceholder_0", "test_ss_placeholder_is_not_a_cell", ["ss_tests_on","ss_scratch"], _ssplaceholder_0);
  $def("_ssplaceholderview_0", "test_ss_placeholder_of_a_handle_is_not_a_cell", ["ss_tests_on","ss_scratch","ss_language"], _ssplaceholderview_0);
  $def("_ssrealdup_0", "test_ss_another_languages_cell_is_a_duplicate", ["ss_tests_on","ss_scratch","ss_language","soundscript"], _ssrealdup_0);
  $def("_sskitshape_0", "test_ss_scratch_module_imports_have_the_compiled_shape", ["ss_tests_on","ss_scratch","ss_moduleName","ss_runtimeModule","soundscript"], _sskitshape_0);
  $def("_ssunrunimport_0", "test_ss_reader_of_an_import_that_has_not_run", ["ss_tests_on","ss_scratch","ss_engineServices","ss_runtimeModule","ss_language"], _ssunrunimport_0);
  $def("_sswatchshape_0", "test_ss_lint_watch_imports_have_the_compiled_shape", ["ss_tests_on","ss_engineSessions","ss_sent","ss_moduleName"], _sswatchshape_0);
  $def("_sshiddenimport_0", "test_ss_hidden_import_of_a_reader_is_attributed", ["ss_tests_on","ss_scratch","ss_language","ss_moduleName","ss_engineServices"], _sshiddenimport_0);
  $def("_ssimportshape_0", "test_ss_page_lived_imports_have_the_compiled_shape", ["ss_tests_on","ss_scratch","ss_language","ss_module","ss_runtimeModule","ss_moduleName","ss_engineSessions"], _ssimportshape_0);
  $def("_ssimportfollows_0", "test_ss_import_as_follows_an_edit", ["ss_tests_on","ss_scratch","runtime","ss_engineServices"], _ssimportfollows_0);
  $def("_sslistengap_0", "test_ss_listener_placed_by_its_cell_before_its_value_is_stored", ["ss_tests_on","ss_scratch","soundscript","ss_engineSessions","runtime"], _sslistengap_0);
  $def("_sslistenkeep_0", "test_ss_listener_place_follows_its_cell", ["ss_tests_on","ss_scratch","soundscript"], _sslistenkeep_0);
  $def("_ss72_0", "ss_test_results", ["ss_tests_on","htl","tests"], _ss72_0);
  main.define("module @tomlarkworthy/runtime-sdk", [], async () => runtime.module((await import("/@tomlarkworthy/runtime-sdk.js?v=4")).default));
  main.define("runtime", ["module @tomlarkworthy/runtime-sdk","@variable"], (_, v) => v.import("runtime", _));
  main.define("realize", ["module @tomlarkworthy/runtime-sdk","@variable"], (_, v) => v.import("realize", _));
  main.define("thisModule", ["module @tomlarkworthy/runtime-sdk","@variable"], (_, v) => v.import("thisModule", _));
  main.define("repositionSetElement", ["module @tomlarkworthy/runtime-sdk","@variable"], (_, v) => v.import("repositionSetElement", _));
  main.define("onCodeChange", ["module @tomlarkworthy/runtime-sdk","@variable"], (_, v) => v.import("onCodeChange", _));
  main.define("observe", ["module @tomlarkworthy/runtime-sdk","@variable"], (_, v) => v.import("observe", _));
  main.define("module @tomlarkworthy/plugin-registry", [], async () => runtime.module((await import("/@tomlarkworthy/plugin-registry.js?v=4")).default));
  main.define("plugins", ["module @tomlarkworthy/plugin-registry","@variable"], (_, v) => v.import("plugins", _));
  main.define("module @tomlarkworthy/inspector", [], async () => runtime.module((await import("/@tomlarkworthy/inspector.js?v=4")).default));
  main.define("Inspector", ["module @tomlarkworthy/inspector","@variable"], (_, v) => v.import("Inspector", _));
  main.define("module @tomlarkworthy/cell-map", [], async () => runtime.module((await import("/@tomlarkworthy/cell-map.js?v=4")).default));
  main.define("cellMap", ["module @tomlarkworthy/cell-map","@variable"], (_, v) => v.import("cellMap", _));
  main.define("languageOf", ["module @tomlarkworthy/cell-map","@variable"], (_, v) => v.import("languageOf", _));
  main.define("cellLanguagesVersion", ["module @tomlarkworthy/cell-map","@variable"], (_, v) => v.import("cellLanguagesVersion", _));
  main.define("module @tomlarkworthy/tests", [], async () => runtime.module((await import("/@tomlarkworthy/tests.js?v=4")).default));
  main.define("tests", ["module @tomlarkworthy/tests","@variable"], (_, v) => v.import("tests", _));
  main.define("module @tomlarkworthy/codemirror-6-v2", [], async () => runtime.module((await import("/@tomlarkworthy/codemirror-6-v2.js?v=4")).default));
  main.define("codemirror", ["module @tomlarkworthy/codemirror-6-v2","@variable"], (_, v) => v.import("codemirror", _));
  main.define("module @tomlarkworthy/observablehq-lezer", [], async () => runtime.module((await import("/@tomlarkworthy/observablehq-lezer.js?v=4")).default));
  main.define("lezerhighlight", ["module @tomlarkworthy/observablehq-lezer","@variable"], (_, v) => v.import("lezerhighlight", _));
  main.define("module @tomlarkworthy/soundscript-checker", [], async () => runtime.module((await import("/@tomlarkworthy/soundscript-checker.js?v=4")).default));
  main.define("soundscript", ["module @tomlarkworthy/soundscript-checker","@variable"], (_, v) => v.import("soundscript", _));
  main.define("ss_acorn", ["module @tomlarkworthy/soundscript-checker","@variable"], (_, v) => v.import("acorn", "ss_acorn", _));
  main.define("module @tomlarkworthy/fileattachments", [], async () => runtime.module((await import("/@tomlarkworthy/fileattachments.js?v=4")).default));
  main.define("getFileAttachmentsMap", ["module @tomlarkworthy/fileattachments","@variable"], (_, v) => v.import("getFileAttachmentsMap", _));
  main.define("module @tomlarkworthy/exporter-3", [], async () => runtime.module((await import("/@tomlarkworthy/exporter-3.js?v=4")).default));
  main.define("exportModuleJS", ["module @tomlarkworthy/exporter-3","@variable"], (_, v) => v.import("exportModuleJS", _));
  main.define("buildModuleNames", ["module @tomlarkworthy/exporter-3","@variable"], (_, v) => v.import("buildModuleNames", _));
  main.define("exporterRoundTrip", ["module @tomlarkworthy/exporter-3","@variable"], (_, v) => v.import("exporterRoundTrip", _));
  main.define("module @tomlarkworthy/soundscript-lint-page", [], async () => runtime.module((await import("/@tomlarkworthy/soundscript-lint-page.js?v=4")).default));
  main.define("ss_lintPageEngine", ["module @tomlarkworthy/soundscript-lint-page","@variable"], (_, v) => v.import("workerEngine", "ss_lintPageEngine", _));
  main.define("module @tomlarkworthy/soundscript-runtime", [], async () => runtime.module((await import("/@tomlarkworthy/soundscript-runtime.js?v=4")).default));
  main.define("ss_action", ["module @tomlarkworthy/soundscript-runtime","@variable"], (_, v) => v.import("action", "ss_action", _));
  main.define("ss_out", ["module @tomlarkworthy/soundscript-runtime","@variable"], (_, v) => v.import("out", "ss_out", _));
  main.define("ss_ref", ["module @tomlarkworthy/soundscript-runtime","@variable"], (_, v) => v.import("ref", "ss_ref", _));
  main.define("ss_rejected", ["module @tomlarkworthy/soundscript-runtime","@variable"], (_, v) => v.import("rejected", "ss_rejected", _));
  main.define("ss_state", ["module @tomlarkworthy/soundscript-runtime","@variable"], (_, v) => v.import("state", "ss_state", _));
  return main;
}