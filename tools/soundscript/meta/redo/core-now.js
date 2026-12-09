const _ss0_0 = function _readme_title(md) {return (md`# SoundScript

This module connects SoundScript to the notebook: the cell language registered with the editor, the listings and the inspector. The checker and compiler are in \`@tomlarkworthy/soundscript-checker\` and the library that compiled cells call is in \`@tomlarkworthy/soundscript-runtime\`. It does not need the tutorial module; a notebook can keep this one and drop the other.

Four SoundScript cells and a view that uses them:`);};
const _ss1_0 = function _readme_listing(cellListing,ss_module,invalidation) {return (cellListing(ss_module, invalidation, { from: "tally", to: "doubled" }));};
const _ss_viewof_tally = function _tally(ss_state,ss_ref) { const state = ss_state; return ss_ref(this, "tally", [], /*{lang:"ss"}*//*ss^{"h":"// A state cell holds a value that actions change. A parameter typed State<number> gets the handle; only an action may write it.\nconst tally = ","t":";"}*/()/*ss:: StateCell<number>*/ => state(0)); };
const _ss_tally = (G, _) => G.input(_);
const _ss_bump = function _bump(ss_action,ss_out,$0) { const action = ss_action; return ss_out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"const bump = ","t":";"}*/(tally/*ss:: State<number>*/) => action(() => tally.update((n) => n + 1)))($0), "bump", 1); };
const _ss_reset = function _reset(ss_action,ss_out,$0) { const action = ss_action; return ss_out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"const reset = ","t":";"}*/(tally/*ss:: State<number>*/) => action(() => tally.set(0)))($0), "reset", 1); };
const _ss_doubled = function _doubled(ss_out,tally) {return (ss_out.cell(() => (/*{lang:"ss"}*//*ss^{"h":"// A parameter without State gets the value, and the cell runs again after each write.\nconst doubled = ","t":";"}*/(tally/*ss:: number*/) => tally * 2)(tally), "doubled", 1));};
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

A plain cell compiles to its function applied to its inputs, an ordinary Observable cell, and the Observable runtime decides when it runs: when it is first read, and again whenever one of its inputs was computed again. The runtime does not compare values, so a cell whose input was recomputed to the same value still runs. A cell that calls a built-in or reads a cell of another language has the same shape and also takes the runtime cells it uses (\`ss_action\`, \`ss_cross\`). A state cell is \`ss_ref(this, name, inputs, fn)\`, an events cell \`ss_events(module, name, inputs, fn, invalidation)\` and a listener cell \`ss_listen(value, name, invalidation, module)\`; the module's name and the cell's name identify the handle and the listener, so a cell's next run finds the ones its last run made. Until 2026-11-19 every cell was a call of \`ss.cell\`, which kept a result per cell and skipped the body on equal inputs, and until 2026-11-20 every cell took one object \`ss\` holding the whole runtime; all three are gone.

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
const _ss20_0 = function _ss_moduleName(runtime) {
  // a module's name in runtime.mains, else the name it is imported under (the build compiles its cells with that
  // name); a module that is neither gets a name of its own, the same each time
  const unnamed = new WeakMap();
  // all(): every named module -> its name, in one scan (a later main of the same module wins)
  const all = () => {
    const by = new Map();
    for (const [n, m] of runtime.mains ?? []) by.set(m, n);
    for (const v of runtime._variables) if (typeof v._name === "string" && v._name.startsWith("module ") && v._value && typeof v._value === "object" && !by.has(v._value)) by.set(v._value, v._name.slice(7));
    return by;
  };
  return Object.assign((module) => {
    for (const [n, m] of runtime.mains ?? []) if (m === module) return n;
    for (const v of runtime._variables) if (v._value === module && typeof v._name === "string" && v._name.startsWith("module ")) return v._name.slice(7);
    if (!unnamed.has(module)) unnamed.set(module, `~${Math.random().toString(36).slice(2, 10)}`);
    return unnamed.get(module);
  }, { all });
};
const _ss21_0 = function _ss_isSs(soundscript) {return ((v) => {
  // a SoundScript variable: its definition carries the language marker, or it is the value variable of a
  // SoundScript state cell (Observable's own Generators.input of the handle, which holds no source)
  if (typeof v?._definition !== "function") return false;
  const def = String(v._definition);
  if (soundscript.langOf(def) === "ss") return true;
  const handle = def === soundscript.STATE_VALUE && typeof v._name === "string" ? v._module?._scope?.get(`viewof ${v._name}`) : null;
  return typeof handle?._definition === "function" && soundscript.langOf(String(handle._definition)) === "ss";
});};
const _ss22_0 = function _ss_defsOf(ss_isSs) {
  // the definitions of a module's SoundScript variables in scope order: a cache of a module's check is valid while
  // they are the same (same(a, b): the same functions in the same order)
  const same = (a, b) => a.length === b.length && a.every((d, i) => d === b[i]);
  return Object.assign((module) => { const defs = []; for (const v of module._scope.values()) if (ss_isSs(v)) defs.push(v._definition); return defs; }, { same });
};
const _ss23_0 = function _ss_moduleCells(runtime,ss_isSs,soundscript,ss_keyOf) {return ((module) => {
  // runtime order, one entry per cell: a state cell's two variables give one
  const out = [], seen = new Set();
  for (const v of runtime._variables) {
    if (v._module !== module || typeof v._name !== "string" || typeof v._definition !== "function") continue;
    if (!ss_isSs(v)) continue;
    let text = soundscript.decompileVariable(String(v._definition));
    if (text === null) continue;
    const key = ss_keyOf(v._name);
    // a compiled definition copied under another name (bump_copy) decompiles to the original's name;
    // the variable's own name wins, so recompiling it never defines a second bump
    if (!key.startsWith("type ") && !soundscript.isDuplicateKey(key)) {
      const head = soundscript.declaredNameAt(text);
      if (head && head.name !== key) text = text.slice(0, head.start) + key + text.slice(head.end);
    }
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ key, text, variable: v, definition: v._definition });
  }
  // a name declared again (stored as "<name> (2)", ...) comes after every other cell, so the checker
  // sees it as the later declaration, and the cell with the plain name keeps it
  const dup = out.filter((c) => soundscript.isDuplicateKey(c.key)).sort((a, b) => (a.key < b.key ? -1 : 1));
  return dup.length ? [...out.filter((c) => !soundscript.isDuplicateKey(c.key)), ...dup] : out;
});};
const _ss24_0 = function _ss_memo(soundscript,ss_memoStamp,ss_isSs,ss_entryStamps,ss_moduleCells,ss_memoStore,ss_moduleName,ss_keepEntry,ss_memoSave) {return ((module, texts, overlay = null) => {
  // incr2 (D2): the memo a check of texts hands soundscript.checkCells. A committed cell's entry is a property of
  // its compiled definition function (ss_moduleCells's definition, the one read of _definition); the entry of a
  // cell whose text in texts is a draft goes in overlay (its editor's, cleared on each check, dropped on commit),
  // or nowhere. A definition shared by two cells (bump_copy) keeps the entry of the cell kept last.
  // An entry is used only under the stamp it was made with (ss_entryStamps): an edit of the checker or the runtime
  // changes ss_memoStamp, and every entry made before it is a miss. Off (null) when module is null or
  // SS_MEASURE_INCR is 0.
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
  // a committed cell with no entry of its own reads the stored entry; a stale one has another key, a miss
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
        // a new entry, not one taken from the definition or the store, is what a save must carry
        if (def[ENTRY]?.entry !== entry && kept(name) !== entry) changed = true;
        ss_keepEntry(def, name, entry);
      }
      if (changed) ss_memoSave(module);
    }
  };
});};
const _ss25_0 = function _ss_entryStamps() {return (new WeakMap());};
const _ss26_0 = async function _ss_memoStore(getFileAttachmentsMap,FileAttachment,DecompressionStream,Response,ss_mapSetJson,ss_memoStamp,ss_entryStamps) {
  // incr2: the stored entries of each module, from the build or the last save (ss_memoSave): one attachment per
  // module, ss_memoFile(name) = {stamp, module, entries: JSON}, so the first check after a load reads them. The files
  // are read and unzipped at load (a check reads its memo synchronously); a module's JSON is parsed on its first
  // check. While ss_memoStamp is not a file's stamp (another checker or runtime), it gives null for that module.
  // engine-lint-2: exports, per module, the exports of its check (each cell's status and type, the declarations) that
  // ss_outside makes the checker's record from without checking it: a file's exports {stamp, text}, made by
  // memo-store.ts or a save, then the newest a lint engine check gave (keepExports). exportsOf gives them only while
  // ss_memoStamp() (every definition of the checker and runtime modules) is the stamp they were made under.
  // record-in-worker: they carry each cell's import key and their face (stdlib/lint.ts lintExportsPart). faceOf gives
  // the face held, and held(name, face) those exports, whatever their stamp: a worker check whose face is that one
  // replies {same} without them, and they are kept again under the stamp now (the last two faces are held)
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
  // raw(name): the module's entries as the file holds them (JSON), for the lint engine; null as above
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
  // the JSON codec of Maps and Sets ({$map}, {$set}) of the stored memo; no inputs, so a checker edit does not remake
  // the cells that use it (the checker's stdlib/lint.ts has its own)
  enc: (_k, v) => (v instanceof Map ? { $map: [...v] } : v instanceof Set ? { $set: [...v] } : v),
  dec: (_k, v) => (v && typeof v === "object" && !Array.isArray(v) ? ("$map" in v ? new Map(v.$map) : "$set" in v ? new Set(v.$set) : v) : v)
});};
const _ss28_0 = function _ss_memoFile() {return ((name) => `memo-${name.replace(/^@tomlarkworthy\//, "").replace(/[^\w.-]/g, "_")}.json.gz`);};
const _ss29_0 = function _ss_memoSave(ss_mapSetJson,getFileAttachmentsMap,FileAttachment,ss_moduleName,ss_moduleCells,ss_memoStore,ss_entryStamps,Response,CompressionStream,ss_memoFile,ss_memoStamp,globalThis,runtime) {
  // incr2: a module's live memo written as its attachment ss_memoFile(name), which an export saves: each cell's own
  // entry under the current stamp, else its stored one. save(module) marks the module, and the marked modules are
  // written in the next idle callback, not in the check that kept the entries; save() writes every named module now.
  // The promise settles after that write.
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
      // the text facts are not stored: they are as big as the rest of the entry and a load finds them again
      if (entry) got.push([c.key, entry.t ? { ...entry, t: null } : entry]);
    }
    if (!got.length) return null;
    const exports = ss_memoStore.exportsText(name);
    const text = JSON.stringify({ stamp, module: name, entries: JSON.stringify(got, enc), ...(exports ? { exports } : {}) });
    const gz = await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream("gzip"))).blob();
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
  // FNV-1a (32 bits) over the name and definition of every variable of the checker and runtime modules; worked out
  // again only when one of their definitions changed. It guards what the compile gives too (the worker, fixed).
  // memo(): the stamp of the memo (its entries, their files, the worker's memo): the same without the SoundScript
  // variables that checkCells does not reach through its inputs, plus the parser attachment's bytes. Such a variable
  // cannot write what a check reads (S2.6, S3.1, S3.3, S4.3, S4.6, S4.10); every JavaScript variable stays in. null
  // (a miss) until classify(isSs) gives the test of a SoundScript variable
  // engineServices: the page's services to its engines, defined at load (ss_engineServices); no check and no worker reads it
  // a reader the Runtime adds for module.value(name) (unnamed, observer true, one input) is not a definition
  const own = () => [...runtime._variables].filter((v) => (v._module === ss_checkerModule || v._module === ss_runtimeModule) && typeof v._definition === "function" && v._name !== "engineServices" && !(v._name === null && v._observer === true && v._inputs.length === 1));
  const fnv = (x, s) => { for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return x; };
  const hash = (vs, code = String) => {
    let x = 0x811c9dc5;
    for (const m of [ss_checkerModule, ss_runtimeModule]) for (const p of vs.filter((v) => v._module === m).map((v) => `${v._name}\u0000${code(v._definition)}`).sort()) x = fnv(x, p);
    return (x >>> 0).toString(36);
  };
  let defs = [], h = "", isSs = null, mdefs = [], mins = [], mh = null, parser = null;
  // memo(): a definition as the code that runs, its tokens without the comments (the compiled definition keeps the
  // cell's source and types in comments), by acorn's tokenizer from the parser attachment, whose bytes are in the
  // stamp; its text when it does not tokenize. Once per definition text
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
    // the variables checkCells reaches through its inputs (_inputs: a private field, read here with the others)
    const root = now.find((v) => v._module === ss_checkerModule && v._name === "checkCells"), up = new Set(), todo = root ? [root] : [];
    while (todo.length) { const v = todo.pop(); if (!up.has(v)) { up.add(v); todo.push(...v._inputs); } }
    parser ??= parserHash();
    return (mh = `m${hash(root ? now.filter((v) => up.has(v) || !isSs(v)) : now, codeOf)}.${parser}`);
  };
  return Object.assign(stamp, { memo, classify: (f) => { if (f !== isSs) { isSs = f; mdefs = []; } } });
};
const _ss31_0 = function _ss_keepEntry() {return ((def, name, entry) => {
  // a cell's entry on its compiled definition function (ss_memo); a frozen function keeps none
  try { Object.defineProperty(def, Symbol.for("soundscript.incr.entry"), { value: { name, entry }, configurable: true, writable: true }); } catch {}
});};
const _ss32_0 = function _ss_outside(ss_module,ss_instances,ss_runtimeModule,soundscript,ss_keyOf,ss_checkerModule,ss_engineSessions,ss_memoStore,ss_moduleName,ss_defsOf,ss_moduleCells,ss_memo,ss_isSs,runtime,ss_outsideNames,globalThis) {
  // the module's cells in other languages (Observable JavaScript, raw, imports), by name, sorted: a
  // SoundScript cell may take one through an annotated parameter, checked when its value crosses.
  // view: the module also has viewof <name> (a view, or an imported state cell's handle), so the cell can
  // be taken as State.
  // imp (cross-module types, 2026-11-29): a plain import of a SoundScript cell of a module that holds them
  // gives that cell's type in that module's check (soundscript.importOf). An import with `with` reads a copy
  // (module.derive, which sets _source), whose injections can change its values: it gets none.
  const identity = () => ss_module._scope.get("soundscript")?._definition;
  const sourceOf = (v) => {
    if (!v || v._definition !== identity() || v._inputs.length !== 1) return null;
    const w = v._inputs[0], from = w._module;
    if (from === v._module || from._source != null || ss_instances.has(from)) return null;
    if (from !== ss_runtimeModule && !from._scope.has(soundscript.INPUTS.rejected)) return null;
    // an import of a name the checked module does not define (an implicit variable, _type 2, also after the cell
    // was deleted): the reader is told the module has no such cell ([import-unknown])
    if (w._type === 2) return { from, cell: w._name, absent: true };
    return ss_keyOf(w._name) === w._name && soundscript.langOf(String(w._definition)) === "ss" ? { from, cell: w._name } : null;
  };
  // stack: the modules being checked for their readers, in order; an import back into one of them closes a cycle of
  // imports. A cell that reads through it is [import-cycle] (soundscript.importOf's status "cycle <path>"), with the
  // modules named from the reader's own
  const stack = [], made = new WeakMap(), sources = new Map(), after = new Map();
  let lastCycle = null, partial = false;
  // a source module's check, kept while its SoundScript definitions (the key typesOf keeps its types by) and its own
  // imports' records are the same; after: the texts an edit of that module will store (apply checks its readers with
  // them, before it defines anything), never kept
  const checks = new WeakMap();
  // round: the checks made in one call of outside, each module's once
  let round = new Map();
  // engine-lint-2: the checker module's types (its record, and an import of one of its cells) come from the exports of
  // a check the lint engine made (ss_language: an apply's own check, or a check of the whole module; while
  // an apply checks its readers, afterExports), else the stored ones (ss_memoStore.exportsOf: of the load, then the
  // newest a worker check gave), never from a check of the checker on this thread (6.8 s with no memo). With none,
  // the entry is {name, unknown: true}, a cell in another language to the checker; ss_language does not settle a
  // module that has one (waiting) until a worker check gives them. stats.checkerOnPage counts the checks of the
  // checker on this thread, with every other caller's (ss_engineSessions.onPage: by reason, since load; a browser check
  // asserts 0, or only "no worker" when the worker cannot be used)
  const viaWorker = (m) => m === ss_checkerModule;
  // afterDefs: during an apply, the definitions it will make (their inputs are the record's edges; window, A.1)
  const afterDefs = new Map(), afterExports = new Map(), waiting = new Set(), stats = ss_engineSessions.onPage, NO_EXPORTS = Symbol("no exports");
  const exportsFor = (m) => (after.has(m) ? afterExports.get(m) ?? null : ss_memoStore.exportsOf(ss_moduleName(m)));
  const checkOf = (from) => {
    if (viaWorker(from)) ss_engineSessions.countOnPage("ss_outside");
    if (!partial && round.has(from)) return round.get(from);
    const defs = ss_defsOf(from);
    // an instantiated module is in the key by its record (mod.key): a vouch mark there changes this check (outside-key.test.ts)
    const os = outside(from), key = JSON.stringify(os.map((o) => [o.name, !!o.view, o.imp?.key ?? null, o.mod?.key ?? null]));
    const hit = checks.get(from);
    if (!after.has(from) && hit && hit.key === key && ss_defsOf.same(hit.defs, defs)) { if (!partial) round.set(from, hit.r); return hit.r; }
    const texts = after.get(from) ?? ss_moduleCells(from).map((c) => c.text);
    const r = soundscript.checkCells(texts, true, os, ss_memo(from, texts)).result;
    // a check made inside a partial one saw cycles that its own check would not: it is not kept
    if (partial) return r;
    if (!after.has(from)) checks.set(from, { defs, key, r });
    round.set(from, r);
    return r;
  };
  const importOf = (v) => {
    // stage 6: an import of an engine cell of the runtime module (a JavaScript cell) is typed Engine
    const w = v?._definition === identity() && v._inputs.length === 1 ? v._inputs[0] : null;
    if (w && w._module === ss_runtimeModule && soundscript.ENGINE_CELLS.includes(w._name)) return soundscript.engineImport(w._name);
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
      // the module is being checked: it is checked once more, with each import back into the modules on the stack a
      // cycle, so a cell that does not itself read through the cycle still gives its type (no memo: its entries are kept)
      partial = true;
      let r;
      if (viaWorker(src.from)) ss_engineSessions.countOnPage("ss_outside cycle");
      try { r = soundscript.checkCells(ss_moduleCells(src.from).map((c) => c.text), true, outside(src.from), null).result; } finally { partial = false; }
      const c = r.cells.find((x) => x.name === src.cell), e = r.exports?.types.get(src.cell) ?? null;
      return c && !c.errors.some((x) => x.rule === "import-cycle") ? soundscript.importOf(name, src.cell, e?.status ?? null, e?.t ?? null, r.exports?.decls ?? new Map()) : cycle();
    }
    const r = checkOf(src.from);
    // made once per check of the source, module name and cell (its key hashes the declaration texts). Two modules
    // with the same texts share one check, so the name is part of the key (test_ss_typed_import_plain's flake)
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
  // stage 6 (engines): the record of each module the module's cells instantiate (soundscript.pageRecords), made from
  // the module's variables and its latest check; extra: texts not stored yet (a draft) that may name another module
  // an apply's definitions in place of the stored variables of the same names (the edges the edit makes)
  const withAfter = (m, vs) => {
    const over = afterDefs.get(m);
    if (!over) return vs;
    const by = new Map(over.map((d) => [d.name, { name: d.name, inputs: d.inputs, definition: d.definition, ss: true, from: null }]));
    // and the imports of runtime cells the edit will add (defineAll's importInputs): a rejected cell reads release
    const rt = new Map(soundscript.RUNTIME_CELLS.map((n) => [soundscript.INPUTS[n], n])), have = new Set([...vs.map((v) => v.name), ...by.keys()]);
    for (const d of over) for (const i of d.inputs) if (!have.has(i) && rt.has(i)) { have.add(i); by.set(i, { name: i, inputs: [], definition: "", ss: false, from: { module: ss_runtimeModule, cell: rt.get(i) } }); }
    return [...vs.map((v) => by.get(v.name) ?? v), ...[...by.values()].filter((d) => !vs.some((v) => v.name === d.name))];
  };
  const records = soundscript.pageRecords({
    nameOf: ss_moduleName,
    // a variable made by a reference to a name the module does not define (the Runtime's implicit type 2) is not a cell
    varsOf: (m) => withAfter(m, [...m._scope.values()].filter((v) => v._type === 1).map((v) => {
      // an import: resolved (the Runtime's identity of one variable of another module), or one that has not run yet
      // (inputs "module <name>" and @variable, the cell named in its definition)
      const imp = v._definition === identity() && v._inputs.length === 1 ? v._inputs[0] : null;
      const stub = !imp && v._inputs.length === 2 && v._inputs[1]._name === "@variable" && String(v._inputs[0]._name).startsWith("module ") ? { module: moduleNamed(v._inputs[0]._name.slice(7)), cell: soundscript.importedCellOf(String(v._definition)) } : null;
      return { name: v._name, inputs: stub ? [] : v._inputs.map((i) => i._name), definition: String(v._definition), ss: ss_isSs(v), from: imp && imp._module !== m ? { module: imp._module, cell: imp._name } : stub?.module && stub.cell ? stub : null };
    })),
    // after: during an apply the record is made again for the texts it stores (their types; the inputs, shell and
    // edges are still the stored variables', until the lifecycle's settle after the edit)
    stampOf: (m) => [after.get(m) ?? null, afterDefs.get(m) ?? null, viaWorker(m) ? exportsFor(m) : null, ...[...m._scope.values()].filter((v) => !String(v._name).startsWith("dynamic ")).map((v) => v._definition)],
    typesOf: (m) => {
      if (viaWorker(m)) { const x = exportsFor(m); if (!x) throw NO_EXPORTS; return x; }
      const r = [...m._scope.values()].some(ss_isSs) ? checkOf(m) : null;
      return { types: r?.exports?.types ?? new Map(), decls: r?.exports?.decls ?? new Map() };
    },
  }, ss_engineSessions.records);
  const moduleNamed = (name) => { for (const [n, m] of runtime.mains ?? []) if (n === name) return m; return ss_module._scope.get(`module ${name}`)?._value ?? null; };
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
  // the modules with a plain import of a cell of module, which a change of module checks again
  // instantiate recheck: the modules whose SoundScript cells instantiate a module read its record as an importer reads
  // a cell. index(): module name -> those modules, read on the compiled definitions (which keep the instantiate call),
  // once per definition function. A cell compiled as rejected keeps no call: it is not found. A watch's own module
  // (ss_lintEngine, "~lint-watch-…") or lane 1's session is not one: it is made against the record of its start. The lint page module
  // (@tomlarkworthy/soundscript-lint-page) is one: its record of the checker comes from a worker check (viaWorker)
  const namesOf = new WeakMap();
  // a definition not SoundScript is remembered as none, so a pass reads no text it has read before
  const read = (v) => { let ns = namesOf.get(v._definition); if (ns === undefined) namesOf.set(v._definition, (ns = ss_isSs(v) ? soundscript.instantiatedModules([String(v._definition)]) : [])); return ns; };
  // the index reads only SoundScript definitions, so it is kept until one changes (indexStale, from the lifecycle):
  // a JavaScript redefinition costs no pass
  let indexed = null;
  outside.indexStale = () => { indexed = null; };
  outside.index = () => {
    if (indexed) return indexed;
    const by = new Map();
    for (const v of runtime._variables) if (typeof v._definition === "function") for (const n of read(v)) { if (!by.has(n)) by.set(n, new Set()); by.get(n).add(v._module); }
    return (indexed = by);
  };
  // f(index) once every definition is read: the unread ones in idle slices (cold, the page's ~5,800 variables take
  // about 150 ms, which at load was one long task)
  const idle = (g) => (typeof globalThis.requestIdleCallback === "function" ? globalThis.requestIdleCallback(g) : globalThis.setTimeout(() => g({ timeRemaining: () => 8 }), 0));
  outside.indexSoon = (f) => {
    const vs = indexed ? [] : [...runtime._variables].filter((v) => typeof v._definition === "function" && !namesOf.has(v._definition));
    const step = (d) => { while (vs.length && d.timeRemaining() > 2) read(vs.pop()); if (vs.length) idle(step); else f(outside.index()); };
    if (vs.length) idle(step); else f(outside.index());
  };
  // an engine session's module (a watch, lane 1's whole checks) is made against the record of its start: not one (item A:
  // lane 1's copy of the lint page, checked again here, was rejected and its instance and request were lost)
  const sessionModule = (m) => { for (const x of ss_engineSessions.sessions.values()) if (x.m === m) return true; return false; };
  outside.instantiatorsOf = (module, by = outside.index()) => new Set([...(by.get(ss_moduleName(module)) ?? [])].filter((m) => m !== module && !sessionModule(m)));
  // a cell of m that instantiates module is computed on the page (the lint page's lintOnEngine only once a lint session
  // observes it: an import edge alone leaves it uncomputed)
  outside.instantiatingVars = (m, module) => [...m._scope.values()].filter((v) => v._reachable && typeof v._definition === "function" && read(v).includes(ss_moduleName(module)));
  outside.instantiatesOnPage = (m, module) => outside.instantiatingVars(m, module).length > 0;
  outside.readersOf = (module, by) => new Set([...outside.consumersOf(module), ...outside.instantiatorsOf(module, by)]);
  outside.consumersOf = (module) => new Set([...runtime._variables].filter((v) => sourceOf(v)?.from === module && !sessionModule(v._module)).map((v) => v._module));
  // a variable, or a snapshot of one (onCodeChange's previous), that is a named import (module.value's own reader has no name)
  // the module an import record names, and the texts apply is about to store in a module
  outside.sourceNamed = (name) => sources.get(name) ?? null;
  outside.after = after;
  // stage 6: for the engines (ss_engineServices): a module by name, its record, and its state cells
  outside.moduleNamed = moduleNamed;
  outside.recordNamed = (n) => { const m = moduleNamed(n); if (!m) return null; try { return records.recordOf(m); } catch (e) { if (e === NO_EXPORTS) return null; throw e; } };
  // an instance's members (engine-host cellsOf): the record's cells; with no record yet, the names of the module's
  // SoundScript cells, read off its variables (no check)
  outside.cellsNamed = (n) => {
    const m = moduleNamed(n);
    if (!m) return [];
    const rec = outside.recordNamed(n);
    return rec ? rec.cells.map((c) => c.cell) : [...new Set([...m._scope.values()].filter(ss_isSs).map((v) => ss_keyOf(v._name)))];
  };
  // a module's state cells, read off its compiled variables (no check): a state cell x compiles to viewof x, which
  // takes the runtime's state cell (engine-run "a state cell compiles to viewof <name> taking state")
  outside.stateCellsNamed = (n) => {
    const m = moduleNamed(n), st = soundscript.INPUTS.state;
    return m ? [...m._scope.values()].filter((v) => ss_isSs(v) && String(v._name).startsWith("viewof ") && v._inputs.some((i) => i._name === st)).map((v) => v._name.slice(7)) : [];
  };
  // engine-lint-2 (see exportsFor)
  outside.viaWorker = viaWorker;
  outside.afterExports = afterExports;
  outside.afterDefs = afterDefs;
  outside.waiting = waiting;
  outside.stats = stats;
  outside.lacksRecord = (module) => outside(module).some((o) => o.unknown);
  ss_engineSessions.latest.put(soundscript, outside);
  outside.isImport = (v) => !!v && v._definition === identity() && typeof v._name === "string";
  return outside;
};
const _ss33_0 = function _ss_engineSessions() {
  // the sessions of ss_lintEngine's watch, by module name, and their names, unique for the page. A cell with no
  // inputs, so it outlives every cell a module made after load or a checker edit makes again: a session an old
  // client starts still has its module, and a name is never taken twice.
  // latest (engine-lint-2): the newest soundscript and ss_outside, which ss_outside writes each time it is made. The
  // engine path reads them through it at call time and takes neither as an input, so a checker edit makes no new
  // engine client, engine or instance (the edit is forwarded to the instance). It is the page's only such value;
  // ss_engineServices lists every read of it. ready: settles when ss_outside first writes it (an engine's sources wait for it)
  const sessions = new Map();
  let n = 0, set = null;
  const ready = new Promise((r) => { set = r; });
  const latest = { soundscript: null, outside: null, ready, put: (ss, out) => { latest.soundscript = ss; latest.outside = out; set(); }, instantiating: null };
  // engine-lint-2b: every check of the whole checker module on this thread since load, by reason (ss_outside, ss_check,
  // ss_context and ss_language's lint and apply on this thread count it); kept here, so a checker edit does not reset it
  const onPage = { checkerOnPage: 0, why: {} };
  const countOnPage = (why) => { onPage.checkerOnPage++; onPage.why[why] = (onPage.why[why] ?? 0) + 1; };
  // records: ss_outside's record memo (soundscript.pageRecords keep), by the types of a check, so a checker edit keeps it
  // deferred (record-in-worker): each module whose cell that instantiates the checker was not computed when the
  // checker's record changed (readers.notLoaded), with the record key it was compiled against (null: not known).
  // latest.instantiating(name), which ss_language sets, is called by each instantiate of a module (engine-host cellsOf)
  return { sessions, sessionName: (what) => `~${what}-${++n}`, latest, onPage, countOnPage, records: new WeakMap(), deferred: new Map() };
};
const _ss34_0 = function _ss_engineServices(ss_engineSessions,runtime,ss_moduleName,ss_module,exportModuleJS,ss_runtimeModule,invalidation) {
  // stage 6 (engines): the page's services for the engines of the runtime module (stdlib/engines.ts), defined there
  // as engineServices, which hereEngine and workerEngine take: the texts an engine sends (the Observable Runtime,
  // each module the page has, the checker's parser attachment) and the hooks it reads the page with (stage 9: the
  // page parses a module's imports, so an instance loads no parser at its start).
  // engine-lint-2: defined once. It takes no cell that a checker or runtime edit makes again; the newest soundscript
  // and ss_outside are read at call time through ss_engineSessions.latest. Every read through latest:
  //   soundscript: INPUTS and measureFlags (sources); member, isVariable and parseJs (hooks); in ss_lintEngine's
  //     watch, splitCells, checkCells, engineImport, contextFromCheck, inputsIn, compileCell, RUNTIME_CELLS and INPUTS
  //   ss_outside: moduleNamed, cellsNamed and stateCellsNamed (hooks); in ss_lintEngine, stateCellsNamed (start)
  //     and recordNamed (watch)
  // Not run by a bun test (no window.lopecode there); the browser checks run it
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
      // an engine computed before ss_outside is made waits for it here (ss_outside is not an input of this cell)
      await ss_engineSessions.latest.ready;
      const names = new Set([...(runtime.mains ?? []).keys()]);
      for (const v of runtime._variables) if (typeof v._name === "string" && v._name.startsWith("module ")) names.add(v._name.slice(7));
      const modules = [...names].flatMap((n) => { const c = bytes(n); return c ? [[n, text(c)]] : []; });
      const parser = `${CK}/acorn-typescript.js.gz`, pc = bytes(parser);
      return { runtime: text(await window.lopecode.dvfBytes(RT)), modules, capsModule: ss_moduleName(ss_module),
        contents: pc ? [[parser, { status: 200, mime: "application/gzip", bytes: pc.bytes }]] : [], names: { state: ss().INPUTS.state, ref: ss().INPUTS.ref },
        flags: ss().measureFlags, flagsModule: "@tomlarkworthy/soundscript-runtime" };
    },
    hooks: { member: (...a) => ss().member(...a), isVariable: (v) => ss().isVariable(v), moduleOf: (n) => sessions.get(n)?.m ?? out().moduleNamed(n),
      cellsOf: (n, callers) => { ss_engineSessions.latest.instantiating?.(n, callers); return out().cellsNamed(n); }, stateCellsOf: (n) => sessions.get(n)?.states ?? out().stateCellsNamed(n),
      parse: (s) => ss().parseJs(s),
      // the modules a page module imports, off its module variables (no parse of its text at an instance's start)
      importsOf: (n) => { const m = out().moduleNamed(n); return m ? [...m._scope.values()].filter((v) => v._type === 1 && String(v._name).startsWith("module ")).map((v) => v._name.slice(7)) : null; },
      // stage 8: a module made after load has no saved text; the exporter's serialisation of the live module is one
      gone: (n) => !out().moduleNamed(n),
      // hang: a member of an instance in error, told to each listener (ss_lintEngine's sessions)
      memberError: (n, cell, e) => { for (const h of [...memberErrors]) h(n, cell, e); },
      textOf: async (n) => { const c = bytes(n); if (c) return text(c); try { return (await exportModuleJS(n)).source; } catch { return null; } } },
  });
  ss_runtimeModule.redefine("engineServices", [], () => services);
  // stage 7: an edit goes through the runtime module's forwardEdit cell, not soundscript.forwardEdit (the checker's
  // bundle has its own liveEngines, which no engine cell adds to). The observer keeps that cell and liveEngines
  // reached: an unreached liveEngines would be made again, empty, when next read
  // The observer is in a module of its own (not a variable of the runtime module, which the export would save); an
  // edit before it has the cell's value waits for it, in order
  let fwd = null;
  const held = [], km = runtime.module();
  // the compiled import shape (a module variable, then the import), which cell-map attributes; km.import() left
  // forwardEdit as an unattributed import (cell-map tests, 2026-12-04)
  const mv = km.define("module @tomlarkworthy/soundscript-runtime", [], () => ss_runtimeModule);
  const imp = km.define("forwardEdit", ["module @tomlarkworthy/soundscript-runtime", "@variable"], (_, v) => v.import("forwardEdit", _));
  const keep = km.variable({ fulfilled: (f) => { fwd = f; for (const [m, d, k] of held.splice(0)) f(m, d, k); } }).define(null, ["forwardEdit"], (f) => f);
  invalidation.then(() => { keep.delete(); imp.delete(); mv.delete(); });
  return { ...services, sessions, sessionName, latest, onMemberError: (h) => { memberErrors.add(h); return () => memberErrors.delete(h); }, forward: (module, defs, keep = true) => { if (fwd) return fwd(module, defs, keep); held.push([module, defs, keep]); return 0; } };
};
const _ss35_0 = function _ss_sent(ss_module,ss_moduleName,runtime,ss_engineServices,queueMicrotask,onCodeChange,invalidation) {
  // engine-sync: what the engines hold of each page module: the definition each named variable
  // had when it was last sent (the saved text at load, then each send). take() gives the page's difference from it
  // (changed, added, deleted variables) and records it as sent. ss_language's defineAll sends take() with each edit,
  // and a lint client takes the stamp only after such a send, so an edit made by any route (outside apply too)
  // reaches them before they are used again. onCodeChange only makes that send at once (sync). Not sent: imports,
  // module variables, an instance's dynamic variables, and the runtime's engineServices, which the page defines for
  // itself (ss_engineServices)
  const CK = "@tomlarkworthy/soundscript-checker", RTM = "@tomlarkworthy/soundscript-runtime";
  const identity = ss_module._scope.get("soundscript")?._definition;
  // the lint page's module on this page is not the engines' copy: they define theirs from LINT_PAGE_SOURCE
  const LP = "@tomlarkworthy/soundscript-lint-page";
  // a variable the runtime made for a name read (_type 2, implicit: a global's value, its definition () => x) or a
  // duplicate (_type 3) is not one the page defined
  const own = (v, n) => n !== LP && v._type === 1 && typeof v._name === "string" && !v._name.startsWith("module ") && !v._name.startsWith("dynamic ") && !v._name.startsWith("@") && !(n === RTM && v._name === "engineServices");
  // an import is sent as the import defineAll sends (its module's name and the remote name); an import from a module
  // with no name, or a builtin, is not sent
  let by = new Map();
  const importOf = (v) => (v._definition === identity && v._inputs.length === 1 ? { from: by.get(v._inputs[0]._module) ?? null, remote: v._inputs[0]._name } : null);
  const inputsOf = (v) => { const i = importOf(v); return i ? `import ${i.from} ${i.remote}` : v._inputs.map((x) => x._name).join(","); };
  // base: name -> variable name -> {def, inputs, text}; a module first seen is taken as sent as it is then
  const base = new Map(), modOf = new Map();
  const CORE = new Set([CK, RTM]), NONE = new Set();
  // hold: module names whose difference is given but not recorded as sent (verdict: not yet forwarded)
  const take = (hold = NONE) => {
    const isHeld = typeof hold === "function" ? hold : (n) => hold.has(n);
    const now = new Map();
    by = ss_moduleName.all();
    for (const v of runtime._variables) { const n = by.get(v._module); if (n !== undefined && own(v, n)) { modOf.set(n, v._module); (now.get(n) ?? now.set(n, new Map()).get(n)).set(v._name, v); } }
    const out = new Map();
    out.held = new Set();
    for (const [n, vs] of now) {
      const b0 = base.get(n);
      // held: decided at the first difference, then written to a copy of the base
      let b = b0, decided = false;
      const put = () => { if (!decided) { decided = true; if (isHeld(n)) { out.held.add(n); b = new Map(b0); } } return b; };
      const rec = (v) => ({ def: v._definition, inputs: inputsOf(v), text: null });
      if (!b) { base.set(n, new Map([...vs].map(([k, v]) => [k, rec(v)]))); continue; }
      const defs = [];
      for (const [k, v] of vs) {
        const was = b.get(k), inputs = inputsOf(v);
        if (was && was.def === v._definition && was.inputs === inputs) continue;
        const imp = importOf(v);
        if (imp) { put().set(k, { def: v._definition, inputs, text: "" }); if (imp.from !== null) defs.push({ module: n, import: { local: k, from: imp.from, remote: imp.remote } }); continue; }
        const text = String(v._definition);
        if (was && was.inputs === inputs && (was.text ??= String(was.def)) === text) { put().set(k, { def: v._definition, inputs, text }); continue; }
        put().set(k, { def: v._definition, inputs, text });
        defs.push({ module: n, name: k, inputs: v._inputs.map((i) => i._name), definition: text });
      }
      for (const k of [...b.keys()]) if (!vs.has(k)) { put().delete(k); defs.push({ module: n, name: k, delete: true }); }
      if (defs.length) out.set(n, defs);
    }
    return out;
  };
  // the lint client in use (ss_language sets it): resync(defs) sends the checker's and runtime's part with a new epoch
  const lint = { client: null };
  const send = (d, client = lint.client) => {
    const part = [...(d.get(CK) ?? []), ...(d.get(RTM) ?? [])].filter((x) => !x.import);
    if (part.length && client?.editDefs) { const e = client.editDefs(CK, true); if (e.length) ss_engineServices.forward(CK, e); }
    for (const [n, defs] of d) ss_engineServices.forward(n, defs);
    if (part.length) client?.define(part, true, true, true);
  };
  take();
  let queued = false, lpChanged = false;
  // window: an edit of the checker or the runtime made outside an apply goes to no engine before the
  // page has the verdict on the lint page's cells under the record with it (lint.verdict, ss_language). Until then
  // it is held (not recorded as sent) and the client is not in step, so lints and applies take this thread. One
  // verdict at a time; a newer change runs it again. Not ok ([engine-move]): nothing is forwarded (1a's fault path)
  // the verdict is of a memo stamp; a change made while it ran (the stamp moved) is checked again, not forwarded
  // general (S12 window): an edit of a module that a cell on the page instantiates (ss_outside.instantiatorsOf) goes to
  // no engine before those cells are checked under the record that holds it (gate.verdict: ss_language settles them,
  // so a cell the edit makes [engine-move] is compiled rejected first). gate.holds(name): it has such cells
  const gate = { holds: null, verdict: null }, vers = new Map(), checking = new Set();
  // the edit is sent by the defineAll of the last of its instantiators checked (defineAll asks releases): in that step,
  // or, when it compiles one of their cells as rejected, once that cell has computed (its old listener has ended)
  const releasing = new Map();
  const releases = (n, module) => { const r = releasing.get(n); return !!r && r.v === (vers.get(n) ?? 0) && r.left.size === 1 && r.left.has(module); };
  const holdOf = () => { const core = !!lint.client; return (n, m = modOf.get(n)) => (CORE.has(n) ? core : !!m && holds(m)); };
  const holds = (m) => !!gate.holds && gate.holds(m);
  // send what is not held; what is held stays not recorded as sent
  const sendFree = (d) => { const rest = new Map([...d].filter(([n]) => !d.held.has(n))); if (rest.size) send(rest); };
  const verifyModule = (n) => {
    if (checking.has(n)) return;
    checking.add(n);
    const v0 = vers.get(n) ?? 0;
    (async () => {
      const rel = { left: new Set(), v: v0 };
      releasing.set(n, rel);
      try { const m = modOf.get(n); if (m) await gate.verdict?.(m, rel.left); } catch (e) { console.error(e); } finally { releasing.delete(n); }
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
      // what waited for the verdict (a recompile of the checker or the runtime) runs now: in the worker when the edit
      // was sent, else on this thread
      for (const f of after.splice(0)) f();
    })();
  };
  const sync = () => {
    queued = false;
    const d = take(holdOf());
    sendFree(d);
    if (d.held.has(CK) || d.held.has(RTM)) verify();
    for (const n of d.held) if (!CORE.has(n)) verifyModule(n);
    // nothing of the checker or the runtime differs from what the engines hold: the client takes the stamp
    if (!d.size) lint.client?.align();
    // hang: the lint page checked again may repair the client's failed start (retry)
    if (lpChanged) { lpChanged = false; lint.client?.retry?.(); }
  };
  const off = onCodeChange(({ variable, previous }) => {
    const m = (variable ?? previous)?._module;
    if (m && !lpChanged && by?.get(m) === LP) lpChanged = true;
    const n = m && by?.get(m);
    if (n) vers.set(n, (vers.get(n) ?? 0) + 1);
    if (!queued) { queued = true; queueMicrotask(sync); }
  });
  invalidation.then(off);
  // busy: a held difference is waiting for its verdict
  const busy = () => verifying !== null || checking.size > 0;
  return { take, send, sync, lint, CK, RTM, CORE, gate, holdOf, releases, busy };
};
const _ss36_0 = async function _ss_lintEngine(ss_engineServices,ss_checkerModule,runtime,ss_module,ss_runtimeModule,realize,ss_memoStore,ss_memoStamp,ss_sent,invalidation) {
  // stage 7: every lint request on an engine instance of the checker (the checker's lintClient); ss_language's
  // lintPort. Not run by a bun test (no page Runtime there);
  // engine-run runs lintClient over the same cells.
  // engine-lint-2: a session observes the cells of @tomlarkworthy/soundscript-lint-page (the checker's
  // LINT_PAGE_SOURCE, which build.ts checks and stores compiled, so a load only defines them) from a module of its
  // own; their askLint and storeLint are the page's writes, lintNow its answers.
  // This cell reads only cells that a checker or runtime edit does not make again: runtime, ss_module,
  // ss_runtimeModule, ss_checkerModule, realize, ss_engineServices, ss_memoStore, ss_memoStamp and invalidation
  // (soundscript and ss_outside through ss_engineServices.latest, ss_engineSessions', as ss_engineServices lists;
  // engine-run "no engine cell of the core is downstream of the checker"). The
  // client is the checker's lintClient cell read once (a value, not an input). So one client, its session and its
  // instance outlive such an edit: the edit reaches the instance through forwardEdit (ss_language's defineAll), with
  // the epoch, and the client keeps its rechecking mark. Still made again: by an edit of a runtime cell the instance
  // comes from (workerEngine and its inputs) or one the page cells take, which redefines lintOnEngine
  const CK = "@tomlarkworthy/soundscript-checker", RTM = "@tomlarkworthy/soundscript-runtime", LP = "@tomlarkworthy/soundscript-lint-page", ENGINE = "workerEngine";
  const latest = ss_engineServices.latest;
  const lintClient = await ss_checkerModule.value("lintClient");
  // a state cell's values are read at each commit (its handle's input event, S11.7), not after a page compute
  const tellOf = (f) => { let h = null; const tell = () => { try { f(h.value); } catch (e) { console.error("engine:", e); } }; return (x) => { if (!x) return; if (x !== h) { h?.removeEventListener("input", tell); h = x; h.addEventListener("input", tell); } tell(); }; };
  // the cells of module from observed in a module of its own (not saved), each name of observe; f gets its values
  const observeIn = (from, observe, states) => {
    const km = runtime.module(), made = [km.define("module ~observed", [], () => from)];
    // r: told when the cell is in error (hang: the page rejected the lint page's cell)
    for (const [n, f, r] of observe) {
      const st = !!f && states.includes(n), name = st ? `viewof ${n}` : n;
      made.push(km.define(name, ["module ~observed", "@variable"], (_, v) => v.import(name, _)), km.variable({ ...(st ? { fulfilled: tellOf(f) } : f ? { fulfilled: f } : {}), ...(r ? { rejected: r } : {}) }).define(null, [name], (x) => x));
    }
    return () => { for (const v of made) v.delete(); };
  };
  // hang: an error of the lint page's cells on this page, or of a member of an instance of the checker, fails the
  // session that is told (lintClient's fault): its requests are then checked on this thread
  const errorsTo = (h) => { const why = (e) => String(e?.message ?? e); const off = ss_engineServices.onMemberError((n, cell, e) => { if (n === CK) h(`${cell}: ${why(e)}`); }); return { rejected: (e) => h(why(e)), off }; };
  const start = async () => {
    let f = () => {}, h = () => {};
    const lp = await ss_module.value(`module ${LP}`), E = errorsTo((why) => h(why));
    const stop = observeIn(lp, [["lintNow", (x) => f(x)], ["showLint", null, E.rejected], ["lintOnEngine", null, E.rejected]], latest().outside.stateCellsNamed(LP));
    const close = () => { E.off(); stop(); };
    // the first of the instance is awaited, so an instantiate that fails fails here; so does a lint page whose
    // listener the page rejected (the checker cannot move: [engine-move])
    try { await lp.value("lintOnEngine"); await lp.value("showLint"); } catch (e) { close(); throw e; }
    const ask = await lp.value("askLint"), store = await lp.value("storeLint");
    return { ask, store, onAnswer: (g) => { f = g; }, onError: (g) => { h = g; }, close };
  };
  // stage 8 (the watch): an instance of module on the same engine, its cell name observed by a page cell
  // listener (on), each value added to a state cell whose values f gets. Its cells are made from the module's record
  // at the watch's start, checked and compiled here, in a module of their own named ~lint-watch-<n>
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
      if (R.has(i)) imps.push(m.import(R.get(i), i, ss_runtimeModule));
      else if (i.startsWith("ss_imp_")) imps.push(m.import(ENGINE, i, ss_runtimeModule));
    }
    const fns = await realize(vars.map((v) => v.definition), runtime);
    const made = vars.map((v, k) => m.variable().define(v.name, v.inputs, fns[k]));
    ss_engineServices.sessions.set(mname, { m, states });
    let n = 0;
    const stop = observeIn(m, [["watchSeen", (l) => { for (; n < l.length; n++) f(l[n]); }], ["watchOn", null]], states);
    const close = () => { stop(); ss_engineServices.sessions.delete(mname); for (const v of [...made, ...imps]) v.delete(); };
    try { await m.value("watched"); } catch (e) { close(); throw e; }
    return close;
  };
  // item 3: the whole checks' session (lintClient startWhole), made at the first whole check: the lint page's built
  // cells defined again in a module of their own (no check, no compile), with the engine import given an engine of
  // its own (a second Worker), and ss_variable and ss_listen naming this module, so its handles and its listener are
  // its own (a listener is keyed by its cell and module name: the lint page's name would end the first session's)
  let wholeEngine = null;
  const startWhole = async () => {
    const lp = await ss_module.value(`module ${LP}`), variable = await lp.value("ss_variable"), listen = await lp.value("ss_listen");
    wholeEngine ??= await (await ss_runtimeModule.value("engineFor"))("worker", ss_engineServices);
    const mname = `${LP}${ss_engineServices.sessionName("whole")}`, m = runtime.module(), states = latest().outside.stateCellsNamed(LP);
    // the variables the session reads and their inputs in the lint page, each as built: its definition and inputs (a
    // dynamic import's module cell gives the same runtime module), a static import as an import; the Runtime's own
    // (@variable, invalidation) are the new module's. The one ss_imp_ cell is the engine import (as watch's). Only
    // these: with no ss_rejected the module is not one the tooling hosts, so no edit pass checks it (as watch's)
    const need = new Set(), walk = (n) => { const v = lp._scope.get(n); if (!v || need.has(n) || n === "@variable" || n === "invalidation") return; need.add(n); if (!(v._inputs.length === 1 && v._inputs[0]._module !== lp)) for (const i of v._inputs) walk(i._name); };
    for (const n of ["lintNow", "showLint", "lintOnEngine", "askLint", "storeLint"]) walk(n);
    // an import of the lint page is defined here as the value it has now, a cell cell-map covers (a bare import in a
    // module with no name it cannot attribute; a module variable there fails module-map's build, 2026-12-04). An edit
    // of a runtime cell the page cells take reaches them through follow (below)
    const follow = [];
    for (const name of need) {
      const v = lp._scope.get(name);
      const from = v._inputs.length === 1 && v._inputs[0]._module !== lp ? v._inputs[0] : null;
      // the module name the compiled cells give a Variable and a listener's key is this module's
      if (name === "ss_variable") m.define(name, [], () => (mod, cell) => variable(mod === LP ? mname : mod, cell));
      else if (name === "ss_listen") m.define(name, [], () => (l, cell, inv, mod) => listen(l, cell, inv, mod === LP ? mname : mod));
      else if (name.startsWith("ss_imp_")) m.define(name, [], () => wholeEngine);
      else if (from) { const val = await lp.value(name); m.define(name, [], () => val); follow.push([name, val]); }
      else m.variable().define(name, v._inputs.map((i) => i._name), v._definition);
    }
    ss_engineServices.sessions.set(mname, { m, states });
    let f = () => {}, e = () => {};
    const E = errorsTo((why) => e(why));
    // each copied import defined again when the lint page's value changes (an edit of a runtime cell): the session's
    // lintOnEngine is then made again and the lane is handed over (onInstance), as with the bare imports before
    const stopFollow = follow.length ? observeIn(lp, follow.map(([n, first]) => { let last = first; return [n, (x) => { if (x === last) return; last = x; m._scope.get(n)?.define(n, [], () => x); }]; }), []) : () => {};
    const stop0 = observeIn(m, [["lintNow", (x) => f(x)], ["showLint", null, E.rejected], ["lintOnEngine", null, E.rejected]], states), stop = () => { E.off(); stop0(); stopFollow(); };
    // item A: the instance made again (a settle of the checker's record) or failed; the client gives this lane's requests to lane 0
    let g = () => {};
    m.variable({ pending: () => g("pending"), fulfilled: () => g("ok"), rejected: () => g("failed") }).define(null, ["lintOnEngine"], (x) => x);
    // each variable on its own: the delete of one (the Generators builtin's) throws, and a loop that stopped there left
    // the session's instance and listener alive after its close (item A)
    const close = () => { g = () => {}; stop(); ss_engineServices.sessions.delete(mname); for (const v of [...runtime._variables]) if (v._module === m) try { v.delete(); } catch {} };
    try { await m.value("lintOnEngine"); await m.value("showLint"); } catch (x) { close(); throw x; }
    const ask = await m.value("askLint"), store = await m.value("storeLint");
    return { ask, store, onAnswer: (h) => { f = h; }, onInstance: (h) => { g = h; }, onError: (h) => { e = h; }, close };
  };
  const client = lintClient({ start, startWhole, memoRaw: (n) => ss_memoStore.raw(n), stamp: () => ss_memoStamp(), checker: CK, runtime: RTM,
    forward: (m, defs, keep) => ss_engineServices.forward(m, defs, keep), resync: () => { if (ss_sent.lint.client === client) ss_sent.sync(); }, now: () => performance.now(), watch });
  // made again (rarely now: an edit of one of its inputs): this client stops, so a holder of the old ss_language
  // checks on this thread and does not wait on a session of the old cell
  // the whole checks' engine is this cell's own: its Worker ends with the cell (it leaked one per remake)
  invalidation.then(async () => { client.restart(); client.control.off = true; if (wholeEngine) for (const e of await ss_runtimeModule.value("liveEngines")) if (e.engine === wholeEngine) e.close(); });
  return client;
};
const _ss37_0 = function _ss_outsideNames(runtime,ss_isSs,soundscript) {return ((module) => {
  // ss_outside without imp
  const names = new Map();
  for (const v of runtime._variables) {
    if (v._module !== module || typeof v._name !== "string" || typeof v._definition !== "function") continue;
    if (ss_isSs(v)) continue;
    const view = v._name.startsWith("viewof ");
    const name = view ? v._name.slice(7) : v._name;
    if (!/^[\w$]+$/.test(name) || name.startsWith("ss_imp_") || soundscript.RUNTIME_CELLS.some((n) => soundscript.INPUTS[n] === name)) continue;
    names.set(name, view || !!names.get(name));
  }
  return [...names].sort(([a], [b]) => (a < b ? -1 : 1)).map(([name, view]) => (view ? { name, view } : { name }));
});};
const _ss38_0 = function _ss_check(ss_checkerModule,ss_engineSessions,ss_moduleCells,soundscript,ss_outside,ss_memo) {return ((module, why = "ss_check") => {
  // one check of the module; a cell that does not parse is checked as a stand-in (soundscript.checkCells).
  // why: the reason a check of the checker module is counted under (ss_engineSessions.onPage)
  if (module === ss_checkerModule) ss_engineSessions.countOnPage(why);
  const cells = ss_moduleCells(module);
  const texts = cells.map((c) => c.text);
  const { result } = soundscript.checkCells(texts, true, ss_outside(module), ss_memo(module, texts));
  return { cells, source: cells.map((c) => c.text).join("\n\n"), result, states: soundscript.cellStates(result) };
});};
const _ss39_0 = function _ss_context(ss_checkerModule,ss_engineSessions,soundscript,ss_outside,ss_memo,ss_runtimeModule,ss_moduleName) {return ((texts, module, why = "ss_context") => {
  if (module && module === ss_checkerModule) ss_engineSessions.countOnPage(why);
  // the compile context of a module's cells, from one (remembered) check of the whole module: which
  // cells are generators, which are taken as Events, which the checker accepts (only those run; any
  // other cell compiles to a definition that raises the checker's messages); the runtime module takes its own cells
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
  // A deleted variable's listener ends, or its events stop, once: the runtime does not resolve a
  // deleted variable's invalidation, and one deletion reaches both apply and onCodeChange.
  const done = new WeakSet();
  return (v) => { if (done.has(v)) return; done.add(v); soundscript.release(v._value); };
};
const _ss44_0 = function _ss_instance(runtime,ss_isSs,realize,ss_instances,ss_moduleName,soundscript,observe,ss_deleted) {return (async (module, invalidation) => {
  // A second copy of module's SoundScript cells in a module of its own, so a test drives its own state cells
  // and listeners, not the ones on the page. Inputs its cells do not define (ss, ss_now, ...) are read from
  // module. Deleted on invalidation.
  const vars = [...runtime._variables].filter((v) => v._module === module && typeof v._name === "string" && ss_isSs(v));
  const names = new Set(vars.map((v) => v._name));
  // Generators, like invalidation, is the runtime's own, so the instance module resolves it itself
  const outside = new Set(vars.flatMap((v) => v._inputs.map((i) => i._name)).filter((n) => !names.has(n) && n !== "invalidation" && n !== "@variable" && n !== "Generators"));
  const fns = await realize(vars.map((v) => String(v._definition)), runtime);
  const inst = runtime.module();
  ss_instances.add(inst);
  // the copy's events, listener and crossing cells pass its own name, so they share no handle, listener or
  // crossing with module's
  const copy = ss_moduleName(inst);
  const own = { [soundscript.INPUTS.events]: (_, ...a) => soundscript.events(copy, ...a), [soundscript.INPUTS.listen]: (l, cell, inv) => soundscript.listen(l, cell, inv, copy), [soundscript.INPUTS.cross]: (v, s, p) => soundscript.cross(v, s, p, copy) };
  for (const n of outside) inst.define(n, [], n in own ? () => own[n] : () => module.value(n));
  const made = vars.map((v, i) => inst.define(v._name, v._inputs.map((x) => x._name), fns[i]));
  const cancels = made.map((v) => observe(v, {}));
  invalidation.then(() => { cancels.forEach((c) => c()); for (const v of [...runtime._variables]) if (v._module === inst) { ss_deleted(v); v.delete(); } });
  return inst;
});};
const _ss45b_0 = function _ss_sweep(runtime,soundscript,ss_moduleName) {return (() => {
  // Stops listeners and events that no variable holds. A cell's current listener is also held while its variable
  // exists: the runtime assigns the value some microtasks after the run that attached it, and a sweep can fall between.
  const values = new Set(), keys = new Set(), named = ss_moduleName.all();
  const nameOf = (m) => { if (!named.has(m)) named.set(m, ss_moduleName(m)); return named.get(m); };
  for (const x of runtime._variables) { values.add(x._value); if (typeof x._name === "string") keys.add(`${x._name} in ${nameOf(x._module)}`); }
  soundscript.sweep(values, keys);
});};
const _ss45_0 = function _ss_lifecycle(ss_isSs,queueMicrotask,soundscript,runtime,ss_language,ss_outside,ss_engineSessions,ss_instances,ss_deleted,onCodeChange,ss_moduleName,ss_keyOf,invalidation,ss_sweep) {
  // Edits made outside apply (the editor's delete button, another tool) reach a module through
  // onCodeChange, which diffs snapshots of the runtime's variables. A variable added and deleted
  // between two snapshots produces no event of its own, so on any SoundScript change the whole
  // module is recompiled to its fixpoint (settle), and listeners and events that no variable holds
  // any more are stopped (sweep). The runtime does not resolve a deleted variable's invalidation.
  const isSs = ss_isSs;
  let scheduled = false;
  const touched = new Set(), redefined = new Set();
  // ss: a SoundScript variable or an outside name changed, so sweep and the listener order run; a JavaScript
  // redefinition alone only looks for modules that instantiate its module (none: no more work)
  let ssChanged = false;
  const schedule = (ss) => {
    ssChanged ||= ss;
    if (scheduled) return;
    scheduled = true;
    queueMicrotask(() => {
      scheduled = false;
      if (ssChanged) {
        ss_sweep();
        soundscript.listenerOrderChanged();
      }
      ssChanged = false;
      // a module's readers in other modules are checked again once it is settled (cross-module types), and, when its
      // record may have changed, the modules that instantiate it (instantiate recheck)
      const now = new Set(touched), recs = new Set([...now, ...redefined]);
      touched.clear();
      redefined.clear();
      const again = (ms) => Promise.all(ms.filter((c) => !now.has(c)).map((c) => ss_language.settle(c)));
      for (const m of now) ss_language.settle(m).then(() => again([...ss_outside.consumersOf(m)])).catch((e) => console.error(e));
      // the instantiators once the index is read (settle is serial, so after the settles above); of the checker, only
      // those whose instantiating cell is computed on the page (as apply's readers step)
      const onPage = (c, m) => !ss_outside.viaWorker(m) || ss_outside.instantiatesOnPage(c, m) || ss_language.selfFed(c) || (ss_engineSessions.deferred.has(c) || ss_engineSessions.deferred.set(c, null), false);
      if (recs.size) ss_outside.indexSoon((by) => { for (const m of recs) again([...ss_outside.instantiatorsOf(m, by)].filter((c) => onPage(c, m))).catch((e) => console.error(e)); });
    });
  };
  // an edit of the checker makes this cell again; onCodeChange's events in the gap reach no lifecycle (seen 2026-11-30:
  // the checker's instantiators were not checked again, so [engine-move] was not enforced). Each event updates a
  // snapshot kept in ss_engineSessions (no inputs, outlives this cell); a new lifecycle gives the difference as events
  const snap = (v) => ({ variable: v, _module: v._module, _name: v._name, _definition: v._definition, _inputs: v._inputs.map((i) => i._name) });
  const seen = ss_engineSessions.lifecycleSeen;
  const handle = ({ variable, previous }) => {
    if (variable) { if (previous && seen?.get(variable)?._definition === variable._definition) return; seen?.set(variable, snap(variable)); }
    else seen?.delete(previous.variable);
    const module = variable?._module ?? previous?._module;
    // meta: a module the meta layer manages has one writer, its install; outside writes are not recompiled here
    { const meta = ss_language.route.of?.(module); if (meta && meta.owns(module)) { if (variable === null) ss_deleted(previous.variable); meta.outside(module); return; } }
    // a cell redefined (a JavaScript cell given or losing /** pure */, too) may change the module's record
    if (variable && previous && module && !ss_instances.has(module)) redefined.add(module);
    // a cell in another language added, deleted or renamed changes what its SoundScript readers check against
    // and an import made, redefined or removed changes the type a reader takes from it (cross-module types)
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
  // where a listener's cell is, for the order listeners of one events cell run in: its module's name
  // and its place among that module's variables, which is the order the module is saved in
  soundscript.setListenerOrder((values) => {
    const want = new Set(values), at = new Map(), seen = new Map();
    for (const v of runtime._variables) {
      const n = (seen.get(v._module) ?? 0) + 1;
      seen.set(v._module, n);
      if (want.has(v._value) && !at.has(v._value)) at.set(v._value, [v._module, n]);
    }
    return values.map((x) => { const p = at.get(x); return p ? [ss_moduleName(p[0]), p[1]] : null; });
  });
  // the name an error report gives an action: the SoundScript cell whose value it is
  soundscript.actionNamer.of = (a) => { for (const v of runtime._variables) if (v._value === a && isSs(v)) return ss_keyOf(v._name); return null; };
  invalidation.then(() => { off(); soundscript.setListenerOrder(null); soundscript.actionNamer.of = null; });
  return "a change outside apply recompiles its module and stops listeners and events no variable holds";
};
const _ss46_0 = function _ss_language(ss_isSs,ss_keyOf,soundscript,ss_moduleCells,ss_outside,ss_runtimeModule,ss_moduleName,ss_memo,ss_checkerModule,ss_engineSessions,ss_lintEngine,ss_sent,ss_memoStamp,ss_check,globalThis,realize,runtime,ss_module,ss_engineServices,queueMicrotask,ss_keepEntry,repositionSetElement,ss_deleted,ss_memoStore,ss_context,ss_defsOf,EventTarget,Inspector,ss_highlight) {
  const tsx = true;
  const isSs = ss_isSs;
  const keyOf = ss_keyOf;
  const moduleOf = (variables, cell) => variables.find((v) => v?._module)?._module ?? cell?.module?.module;
  const family = (module, key) => (key.startsWith("type ") ? [soundscript.variableName(key)] : [soundscript.variableName(key), soundscript.handleName(key)]).map((n) => module?._scope?.get(n)).filter(isSs);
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
  // incr2 (D2): an editor's overlay of draft entries (ss_memo), on its variables array, so it goes with the editor
  const OVERLAY = Symbol.for("soundscript.incr.overlay");
  const overlayOf = (variables) => {
    if (!Object.isExtensible(variables)) return null;
    if (!variables[OVERLAY]) Object.defineProperty(variables, OVERLAY, { value: new Map(), configurable: true });
    return variables[OVERLAY];
  };

  // what check reads of the runtime before the checks: the module, its stored texts, where the edit goes and the names
  // it may take (soundscript.lintCore's q)
  const prep = (source, variables = [], cell) => {
    const module = moduleOf(variables, cell);
    const cells = ss_moduleCells(module);
    const oldKey = ownKey(variables);
    // an edit that takes the name of another cell is stored as "<name> (2)" and rejected
    const named = soundscript.declaredName(source);
    const takesCell = !!named && named !== oldKey && cells.some((c) => c.key === named);
    const there0 = named && named !== oldKey ? module?._scope?.get(named) : null;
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
      const there = P.module?._scope?.get(n);
      // an implicit variable (_type 2) is the Runtime's placeholder for a name a cell reads before it is defined: the
      // definition takes its readers, so it is not a duplicate (a JS cell reading viewof X ahead of state X refused X).
      // The Runtime's duplicate marker (_type 3, two definitions of the name) is still refused
      if (there && there._type !== 2 && !own.has(there)) { store = false; dups.push({ line: 1, rule: "duplicate-cell", msg: `${n} is already defined in this module, so this edit is not stored` }); }
    }
    const problems = [...dups, ...C.problems];
    return { ...C, ok: problems.length === 0 && C.state === "ok", store, problems };
  };
  // {ok (the edited cell checks), store (Shift-Enter stores it), problems: [{line, rule, msg}] with lines
  // relative to source, effect, defs, texts, state}. Every edit is stored except one that names no cell;
  // one that takes the name of another cell is stored as "<name> (2)" and rejected.
  // lintCore on this thread; a check of the checker module is counted with its reason (ss_engineSessions.onPage)
  const lintHere = (P, variables, why) => { if (P.module === ss_checkerModule) ss_engineSessions.countOnPage(why); return soundscript.lintCore(memoOn(P, variables), P.q); };
  const checkWith = (source, variables = [], cell, why = "check") => {
    const P = prep(source, variables, cell);
    return { P, r: finish(P, lintHere(P, variables, why), variables) };
  };
  const check = (source, variables = [], cell) => checkWith(source, variables, cell).r;
  // the same on an engine: null when a newer request replaced it; on this thread when the client cannot be used
  // stage 7: every such request (the editor's lint, apply's check and plan, a recompile's plan, the types of a
  // module, the warm-up) goes to lintPort, an engine instance of the checker (ss_lintEngine)
  const lintPort = ss_lintEngine;
  ss_sent.lint.client = lintPort;
  // window: the verdict ss_sent waits for before an outside edit of the checker or the runtime goes to an engine: the
  // checker's record made on this thread (no engine may run the new code yet), then the lint page checked under it;
  // ok when none of its cells is rejected. Kept per memo stamp, so a held edit is not checked twice
  let verdictAt = null;
  const verdictStats = [];
  // the verdict itself: no cell of the lint page is compiled as rejected (a rejected cell reads ss_rejected)
  const lintPageOk = () => { const lp = ss_outside.moduleNamed("@tomlarkworthy/soundscript-lint-page"); return !lp || ![...lp._scope.values()].some((v) => v._inputs.some((i) => i._name === soundscript.INPUTS.rejected)); };
  // the checker's exports for the verdict: from the whole-check lane (its present code is the verified one; the held
  // edit was not sent), else, on its error, from a check on this thread. null: the stamp moved meanwhile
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
    const t0 = performance.now(), got = await verdictExports(stamp);
    // a newer stamp: this answer is not used (ss_sent asks again)
    if (!got) return { stamp, ok: false };
    exportsLanded(ss_checkerModule, got.x);
    const lp = ss_outside.moduleNamed("@tomlarkworthy/soundscript-lint-page"), t1 = performance.now();
    if (lp) { ss_engineSessions.deferred.delete(lp); ss_outside.waiting.delete(lp); await settle(lp); }
    const ok = lintPageOk();
    verdictStats.push({ checkMs: t1 - t0, ms: performance.now() - t0, ok, via: got.via });
    verdictAt = { stamp, ok };
    return verdictAt;
  };
  ss_sent.lint.stamp = () => ss_memoStamp();
  ss_sent.lint.notOk = (stamp) => { verdictAt = { stamp, ok: false }; };
  // the general gate: the cells on the page that instantiate a module (as the lifecycle's instantiate recheck)
  const instantiatorsHere = (m) => [...ss_outside.instantiatorsOf(m)].filter((c) => !ss_outside.viaWorker(m) || ss_outside.instantiatesOnPage(c, m) || selfFed(c));
  ss_sent.gate.holds = (m) => instantiatorsHere(m).length > 0;
  ss_sent.gate.verdict = async (m, left) => {
    const cs = instantiatorsHere(m);
    for (const c of cs) left.add(c);
    await Promise.all(cs.map((c) => settle(c).then(() => left.delete(c))));
  };
  if (typeof globalThis.requestIdleCallback === "function") globalThis.requestIdleCallback(() => lintPort.warm());
  const checkAsync = (source, variables = [], cell) => {
    const P = prep(source, variables, cell);
    // r.epoch: the checker epoch the result was computed under (this thread's: the present one)
    // r.here: checked on this thread (lint's where, taken when the answer comes)
    const at = (r, e = lintPort.epoch(), here = true) => Object.assign(r, { epoch: e, here });
    if (!lintPort.usable()) return Promise.resolve(at(finish(P, lintHere(P, variables, "lint, no worker"), variables)));
    return lintPort.check(P.q, variables).then((C) => (C === null ? null : C === false ? at(finish(P, lintHere(P, variables, "lint, the worker's answer not used"), variables)) : at(finish(P, C, variables), C.epoch, false)));
  };

  // the annotation the current value of a cell in another language suggests; the value is read, never computed
  const annotationIn = (module, name) => {
    const v = module?._scope?.get(name);
    return v && !v._error ? soundscript.annotationOf(v._value) : null;
  };
  // a name the body reads that is a cell of the module: the parameter that takes it. A SoundScript cell is
  // taken bare (its type is inferred); one in another language with its value's annotation, else unknown (S11.3)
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
  // the diagnostics of a check's result r (of source)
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
  // on the lint engine when it can be used (a Promise; a request a newer one of the editor replaced never settles,
  // and the editor drops it), else on this thread; __ssLintDone, when a page sets it, is told when they are ready
  const lint = (source, variables = [], cell) => {
    const t0 = performance.now();
    const ready = (d, where) => { globalThis.__ssLintDone?.({ where, ms: performance.now() - t0, at: performance.now() }); return d; };
    // the diagnostics carry the epoch of their check (epoch), which the editor's rechecking mark compares with epoch()
    const tagged = (d, e) => Object.assign(d, { epoch: e });
    if (!lintPort.usable()) return ready(tagged(diagsOf(source, variables, cell, check(source, variables, cell)), lintPort.epoch()), "main");
    return checkAsync(source, variables, cell).then((r) => (r === null ? new Promise(() => {}) : ready(tagged(diagsOf(source, variables, cell, r), r.epoch), r.here ? "main" : "engine")));
  };

  // Replaces the variables in old with defs; new variables go after anchor.
  // With a transaction tx {made, doomed}, new variables are recorded and old ones are only marked, so
  // the caller can delete them on commit or undo everything.
  // batches [{defs, old, anchor}]: every definition is realized first, then all are defined in one
  // synchronous step, so the runtime never computes a cell between two of them (a reader the edit
  // rejects would otherwise run once on the edited input). afterFirst runs after the first batch.
  // the runtime cells the definitions take that module lacks are imported first, as the build imports them (freeze as ss_freeze)
  const RUNTIME = new Map(soundscript.RUNTIME_CELLS.map((n) => [soundscript.INPUTS[n], n])), MV = "module @tomlarkworthy/soundscript-runtime";
  // the memo stamp when the worker was last sent definitions: an edit that leaves it keeps the worker's memo
  ss_memoStamp.classify(ss_isSs);
  let memoAt = ss_memoStamp.memo();
  // a name an earlier definition read before it was defined is an implicit variable (_type 2): the import replaces it
  const defined = (module, i) => module._scope.has(i) && module._scope.get(i)._type !== 2;
  const importInputs = async (module, defs, tx) => {
    // a plain reader of a cell of another module reads it through an import of its own (soundscript importName)
    for (const i of new Set(defs.flatMap((d) => d.inputs))) {
      if (!i.startsWith("ss_imp_") || defined(module, i)) continue;
      const text = i.slice(7).replace(/\$([0-9a-f]+)\$/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
      const at = text.lastIndexOf(" "), from = ss_outside.sourceNamed(text.slice(0, at));
      // no such module known: the reader reads an undefined name and throws
      if (from) { const v = module.import(text.slice(at + 1), i, from); tx?.made.push(v); }
    }
    const want = [...new Set(defs.flatMap((d) => d.inputs))].filter((i) => RUNTIME.has(i) && !defined(module, i));
    if (!want.length) return;
    const fns = await realize(want.map((i) => `(_, v) => v.import(${JSON.stringify(RUNTIME.get(i))}, ${JSON.stringify(i)}, _)`), runtime);
    // the caller's install was stopped while realize waited: nothing is made
    if (tx?.live && !tx.live()) return;
    // a module with no name (a test's or a probe's) is not in the page's module map: its MV holds the runtime module
    // and loads nothing, so the map finds no import cell there to place (module-map's "error building module dependancy map")
    const mv = ss_moduleName(module).startsWith("~") ? () => ss_runtimeModule : ss_module._scope.get(MV)._definition;
    // made first, then recorded: tx?.made.push(f()) would not call f when there is no transaction (a recompile)
    // checked again after the await: an overlapping call on this module may have defined some of them meanwhile
    const made = [...(defined(module, MV) ? [] : [module.variable().define(MV, [], mv)]), ...want.flatMap((i, k) => (defined(module, i) ? [] : [module.variable().define(i, [MV, "@variable"], fns[k])]))];
    tx?.made.push(...made);
  };
  // others [{module, batches}]: the readers of module in other modules, defined in the same synchronous step
  const defineAll = async (module, batches, tx = null, afterFirst = null, others = []) => {
    // stage 7: the names an edit deletes (an old variable whose name no new definition takes), for the engines
    const goneOf = (bs) => { const now = new Set(bs.flatMap((b) => b.defs.map((d) => d.name))); return [...new Set(bs.flatMap((b) => [...(b.old ?? [])].map((v) => v._name)))].filter((n) => typeof n === "string" && !now.has(n)); };
    const gone = new Map([[module, goneOf(batches)], ...others.map((o) => [o.module, goneOf(o.batches)])]);
    // tx.live(): asked after each await that comes before a variable is made; false (the module was disposed or given a name meanwhile) defines nothing
    const stopped = () => !!tx?.live && !tx.live();
    await importInputs(module, batches.flatMap((b) => b.defs), tx);
    if (stopped()) return null;
    for (const o of others) { await importInputs(o.module, o.batches.flatMap((b) => b.defs), tx); if (stopped()) return null; }
    const all = await realize([...batches, ...others.flatMap((o) => o.batches)].flatMap((b) => b.defs.map((d) => d.definition)), runtime);
    if (stopped()) return null;
    // window: the cells of a module that instantiates another which this step compiles as rejected and were not
    const isRejected = (v) => !!v && soundscript.compiledKind(String(v._definition))?.callee === "rejected";
    const named = [[module, batches], ...others.map((o) => [o.module, o.batches])].flatMap(([m, bs]) => bs.flatMap((b) => b.defs.map((d) => [m, d.name])));
    const wasRejected = new Map(named.map(([m, n]) => [`${ss_moduleName(m)}\u0000${n}`, isRejected(m._scope.get(n))]));
    let k = 0;
    const out = batches.map((b, i) => {
      const vs = defineNow(module, b.defs, b.old, b.anchor, tx, all.slice(k, (k += b.defs.length)), b.entry ?? null);
      if (i === 0) afterFirst?.();
      return vs;
    });
    for (const o of others) for (const b of o.batches) defineNow(o.module, b.defs, b.old, b.anchor, tx, all.slice(k, (k += b.defs.length)));
    // window: such a cell's old listener ends when the Runtime computes it as rejected; no engine gets this step's
    // definitions before that (S12 window: an instance's value must not reach the old listener). An instance disposed
    // by then needs none: the engine keeps the edit for a later start
    const instantiators = new Set([...ss_outside.index().values()].flatMap((ms) => [...ms]));
    const rejectedNow = named.filter(([m, n]) => instantiators.has(m) && !wasRejected.get(`${ss_moduleName(m)}\u0000${n}`) && isRejected(m._scope.get(n)));
    await Promise.all(rejectedNow.map(([m, n]) => m.value(n).then(() => {}, () => {})));
    // stage 6/7: the same definitions, the imports of runtime cells importInputs added and the deletions, go in one
    // message to each engine that holds an instance of the module, in this step (the runtime module's forwardEdit,
    // through ss_engineServices.forward); the lint client adds its new epoch to an edit of the checker or the runtime
    // the new epoch goes before the edit's messages: an instance holds the checker's new definitions only under the
    // new epoch, so a request it answered already is not run again with them and the old epoch's memo (lintAnswer
    // gives null for an older epoch). Sent after them, the instance ran its last request once more in between, a
    // check nobody reads that mixes the two
    // engine-sync: every other difference of the page from what the engines hold goes in the
    // same messages (ss_sent); the edit's own definitions are this call's
    // window: an engine gets a definition of the checker or the runtime only in the step where
    // the lint page is checked under the record that holds it. An apply has done that (its reader check, under a
    // record made with its own definitions, afterDefs): its edit is sent when the lint page is not rejected. A
    // difference made outside an apply is never sent here (it waits for ss_sent's verdict); while one is held the
    // client is not told of the edit, so it stays out of step. A recompile sends only its own definitions
    const coreHere = module === ss_checkerModule || module === ss_runtimeModule;
    // a recompile (no apply checked its instantiators) of a module with instantiators is held as an outside edit
    const hold0 = ss_sent.holdOf(), hold = (n) => hold0(n) && !ss_sent.releases(n, module), holdsHere = (tx === null || !!tx.recompile) && !coreHere && batches.some((b) => b.defs.length) && hold(ss_moduleName(module), module);
    const extra = ss_sent.take(hold);
    const mine = new Set([...(holdsHere ? [] : [[module, batches]]), ...others.map((o) => [o.module, o.batches])].flatMap(([m, bs]) => [...bs.flatMap((b) => b.defs.map((d) => `${ss_moduleName(m)}\u0000${d.name}`)), ...gone.get(m).map((n) => `${ss_moduleName(m)}\u0000${n}`)]));
    const notMine = (n) => (extra.get(n) ?? []).some((d) => !mine.has(`${n}\u0000${d.name ?? d.import.local}`));
    const heldDiff = [...extra.held].some(notMine), heldCore = [...extra.held].some((n) => ss_sent.CORE.has(n) && notMine(n));
    for (const n of extra.held) extra.delete(n);
    const lintOut = coreHere && tx !== null && !lintPageOk(), heldHere = holdsHere || lintOut;
    // not ok: the verdict of this stamp is known (ss_sent asks for no check); held but all of it sent here: recorded as sent
    if (lintOut) ss_sent.lint.notOk(ss_memoStamp());
    else if (!heldDiff && extra.held.size) ss_sent.take();
    for (const [n, ds] of extra) { const keep = ds.filter((d) => !mine.has(`${n}\u0000${d.name ?? d.import.local}`)); if (keep.length) extra.set(n, keep); else extra.delete(n); }
    const lintExtra = [...(extra.get(ss_sent.CK) ?? []), ...(extra.get(ss_sent.RTM) ?? [])].filter((x) => !x.import);
    const lintEdit = !heldHere && !heldCore && (module === ss_checkerModule || module === ss_runtimeModule || lintExtra.length > 0);
    const memo = lintEdit ? ss_memoStamp.memo() : null, drop = memo === null || memo !== memoAt || lintExtra.length > 0;
    if (lintEdit) {
      const epochDefs = lintPort.editDefs("@tomlarkworthy/soundscript-checker", drop);
      if (epochDefs.length) ss_engineServices.forward("@tomlarkworthy/soundscript-checker", epochDefs);
    }
    for (const [m, bs] of [...(heldHere ? [] : [[module, batches]]), ...others.map((o) => [o.module, o.batches])]) {
      const name = ss_moduleName(m), defs = bs.flatMap((b) => b.defs);
      const imps = [...new Set(defs.flatMap((d) => d.inputs))].filter((i) => RUNTIME.has(i)).map((i) => ({ module: name, import: { local: i, from: "@tomlarkworthy/soundscript-runtime", remote: RUNTIME.get(i) } }));
      ss_engineServices.forward(name, [...imps, ...defs.map((d) => ({ module: name, name: d.name, inputs: d.inputs, definition: d.definition })),
        ...gone.get(m).map((n) => ({ module: name, name: n, delete: true })), ...(extra.get(name) ?? [])]);
      extra.delete(name);
    }
    for (const [n, ds] of extra) ss_engineServices.forward(n, ds);
    // the new epoch (above) once, for the edit the lint client is then told of (define, below), in a message of the
    // checker module (an engine holds the checker's lintEpoch only if it holds the checker). drop: the memo stamp
    // moved (not a comment-only edit, nor one of a cell checkCells does not reach); only then a new epoch, and the
    // instance's memo goes
    if (lintEdit) {
      // the lint client is told of an edit of the checker or the runtime, all its definitions in one call
      const name = module === ss_checkerModule ? "@tomlarkworthy/soundscript-checker" : module === ss_runtimeModule ? "@tomlarkworthy/soundscript-runtime" : null;
      // sent: the engines have these definitions already (above)
      const own = name === null ? [] : [...batches.flatMap((b) => b.defs.map((d) => ({ module: name, name: d.name, inputs: d.inputs, definition: d.definition }))), ...gone.get(module).map((n) => ({ module: name, name: n, delete: true }))];
      lintPort.define([...own, ...lintExtra], true, drop, true);
      memoAt = memo;
    }
    if (heldDiff || heldHere) queueMicrotask(() => ss_sent.sync());
    return out;
  };
  const define = async (module, defs, old, anchor, tx = null) => (await defineAll(module, [{ defs, old, anchor }], tx))[0];
  // entry: {name, entry} of a draft (ss_memo), kept on the new definitions of that cell
  const defineNow = (module, defs, old, anchor, tx, fns, entry = null) => {
    const fresh = [];
    const next = defs.map((d, i) => {
      let v = module._scope.get(d.name);
      if (!v || !old.has(v)) {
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
    if (anchor && fresh.length) {
      let at = [...runtime._variables].indexOf(anchor) + 1;
      for (const v of fresh) repositionSetElement(runtime._variables, v, at++);
    }
    const drop = (v) => { ss_deleted(v); v.delete(); };
    for (const v of old) if (!next.includes(v)) tx ? tx.doomed.push(v) : drop(v);
    return next;
  };
  const same = (vs, defs) => vs.length === defs.length && defs.every((d) => {
    const v = vs.find((x) => x._name === d.name);
    return v && String(v._definition) === d.definition && JSON.stringify(v._inputs.map((i) => i._name)) === JSON.stringify(d.inputs);
  });

  // the lint engine's reply to a request q is used only when it is for the texts and the checker this thread has when
  // it comes: the request again (again()) gives the same q and the same keys, the checker's stamp is the same and no
  // checker edit was sent to the worker in between; else null, and the work is done on this thread
  // exports (the face held, withExports) may move while a request waits: the reply is still of the same check
  const sameQ = (a, b) => Object.keys({ ...a, ...b }).every((k) => k === "exports" || (Array.isArray(a[k]) && Array.isArray(b[k])
    ? a[k].length === b[k].length && a[k].every((x, i) => (k === "outside" ? JSON.stringify(x) === JSON.stringify(b[k][i]) : x === b[k][i])) : a[k] === b[k]));
  const inWorker = async (q, again) => {
    if (!lintPort.usable()) return null;
    const stamp = ss_memoStamp(), sent = lintPort.stats.defines;
    const C = await lintPort.check(q, {});
    if (!C || !lintPort.usable() || ss_memoStamp() !== stamp || lintPort.stats.defines !== sent || !sameQ(q, again())) return null;
    return C;
  };
  // apply's check and the compile of every other cell in the worker: {r, plan}; null when the edit takes the name of a
  // cell in another language (its compile context is not the module's) or the reply cannot be used
  // a module of at least workerFrom cells is checked and compiled in the worker on apply, recompile and types; a smaller
  // one on this thread, as before, so its apply does not wait on the worker (measured on this page: the tutorial, 47
  // cells, applies in 33-60 ms here; the checker, 1,255 cells, takes about 2 s here and blocks for it)
  const tuning = { workerFrom: 300 };
  const big = (module) => !!module && ss_moduleCells(module).length >= tuning.workerFrom;
  // where applies and recompiles were checked and compiled
  const counts = { apply: { worker: 0, main: 0 }, recompile: { worker: 0, main: 0, skipped: 0 }, readers: { checked: 0, skipped: 0, notLoaded: 0, late: 0 }, types: 0, warm: 0 };
  // the same counts by the module applied or compiled (countsOf), so a test reads its own module's and not another's
  const byModule = new WeakMap();
  const countsOf = (module) => { if (!byModule.has(module)) byModule.set(module, { apply: { worker: 0, main: 0 }, recompile: { worker: 0, main: 0, skipped: 0 }, readers: { checked: 0, skipped: 0, notLoaded: 0, late: 0 } }); return byModule.get(module); };
  const count = (module, part, k) => { counts[part][k]++; if (module) countsOf(module)[part][k]++; };
  // the checker, whose only readers are instantiators, is still checked in the worker: the reply gives the check's
  // exports (q.exports, ss_outside.viaWorker), which the instantiators' records are made from (engine-lint-2)
  // any other module with instantiators stays on this thread: its readers are checked with the texts it stores
  const workerTakes = (module) => big(module) && ![...(ss_outside.viaWorker(module) ? ss_outside.consumersOf(module) : ss_outside.readersOf(module))].some((m) => m !== module);
  // a worker check's exports become the module's record (ss_memoStore.keepExports, at the definitions now), and each
  // module that waited for that record is settled
  const exportsLanded = (module, exports) => {
    if (!exports || !ss_outside.viaWorker(module)) return;
    ss_memoStore.keepExports(ss_moduleName(module), exports);
    const w = [...ss_outside.waiting];
    ss_outside.waiting.clear();
    for (const m of w) settle(m);
  };
  // record-in-worker: the request names the face of the exports this page holds; a reply {same} means those (exportsOf)
  const withExports = (module, q) => (ss_outside.viaWorker(module) ? { ...q, exports: ss_memoStore.faceOf(ss_moduleName(module)) ?? true } : q);
  const exportsOfReply = (module, x) => (x?.same ? ss_memoStore.held(ss_moduleName(module), x.face) : x ?? null);
  // engine-lint-2b: with no usable worker, a module waiting for the checker's record does not wait for ever: the
  // record is made from one check of the checker on this thread (counted "no worker"), and the waiting modules settle
  // record-in-worker: an instantiate of the checker settles each deferred module whose instantiating cell is now
  // computed and that was compiled against another record key (soundscript.lateInstantiate; counted readers.late).
  // No instance runs from a compile made against an older record: an instantiate by such a module (by the module of
  // its handles; any, when it gives none) throws, and once the settle has recompiled it the cell is defined again
  // (with the same definition when the compile did not change), which instantiates from the new compile
  ss_engineSessions.latest.instantiating = (n, callers = []) => {
    if (n !== ss_moduleName(ss_checkerModule) || !ss_engineSessions.deferred.size) return;
    const { late, refuse } = soundscript.lateInstantiate(ss_engineSessions.deferred, { key: ss_outside.recordNamed(n)?.key ?? null, nameOf: ss_moduleName, callers,
      live: (m) => ss_outside.moduleNamed(ss_moduleName(m)) === m, onPage: (m) => ss_outside.instantiatesOnPage(m, ss_checkerModule) });
    for (const m of late) {
      count(ss_checkerModule, "readers", "late");
      const vs = ss_outside.instantiatingVars(m, ss_checkerModule), was = vs.map((v) => v._definition);
      settle(m).then(() => { if (m === refuse) vs.forEach((v, i) => { if (v._definition === was[i]) v.define(v._name, v._inputs.map((x) => x._name), v._definition); }); }).catch((e) => console.error(e));
    }
    if (refuse) throw new Error(`${ss_outside.instantiatingVars(refuse, ss_checkerModule)[0]?._name ?? "a cell"} is being checked again: ${n}'s record changed`);
  };
  const recordHere = () => {
    // a held edit's verdict lands the record (ss_sent.lint.verdict): the waiting modules settle then
    if (lintPort.usable() || ss_sent.lint.holding?.()) return false;
    const r = ss_check(ss_checkerModule, "no worker").result;
    exportsLanded(ss_checkerModule, { types: r.exports.types, decls: r.exports.decls });
    return true;
  };
  // hang: the checker's record comes from the lint page's instance; when that cannot start (the
  // lint page waits for this record, or is rejected) the waiting modules take the record from this thread
  // so is the lint page itself while its client is down: it is checked here, not deferred (selfFed)
  const selfFed = (m) => !lintPort.usable() && ss_moduleName(m) === "@tomlarkworthy/soundscript-lint-page";
  lintPort.onDown = () => {
    const lp = [...ss_engineSessions.deferred.keys()].find(selfFed);
    if (lp) ss_engineSessions.deferred.delete(lp);
    if ((lp || ss_outside.waiting.size) && recordHere() && lp) settle(lp).catch((e) => console.error(e));
  };
  const applyInWorker = async (source, variables, cell) => {
    const P = prep(source, variables, cell), keys = () => ss_moduleCells(P.module).map((c) => c.key);
    // an apply with readers in other modules (cross-module types) takes this thread: it checks and compiles them with
    // the texts it stores, which the worker's reply does not give
    if (P.q.takesOther || !workerTakes(P.module)) return null;
    const C = await inWorker(withExports(P.module, { ...P.q, keys: keys() }), () => withExports(P.module, { ...prep(source, variables, cell).q, keys: keys() }));
    if (!C || (!C.early && !C.plan)) return null;
    const states = (xs) => new Map(xs.map(([n, state]) => [n, { state }]));
    const r = finish(P, C.early ? C : { ...C, statesBefore: states(C.statesBefore), statesAfter: states(C.statesAfter) }, variables);
    return { P, r, plan: C.plan ?? null, exports: exportsOfReply(P.module, C.exports) };
  };
  // Stores the edit whatever its verdict (not stored, returning undefined: no cell name; another cell's
  // name is stored as "<name> (2)"). A cell the checker does not accept compiles to a definition that raises its messages.
  // Every other cell whose compiled form the edit changes is compiled again too: one that becomes, or
  // stops being, accepted; a generator that became, or stopped being, taken as Events.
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
    // every other cell whose compiled form the edit changes is compiled before anything is defined (in the worker, W)
    const ctx = W ? null : ss_context(r.texts, module, "apply on this thread");
    const plan = [];
    for (const [i, c] of ss_moduleCells(module).entries()) {
      if (c.key === r.key || c.key === oldKey) continue;
      const defs = W ? W.plan[i] : soundscript.compileCell(c.text, tsx, ctx, c.key);
      const fam = family(module, c.key);
      if (!same(fam, defs)) plan.push({ defs, fam });
    }
    // and each reader of module in another module, checked with the texts this edit stores (cross-module types): a
    // plain reader takes the value with no boundary, so it must not run once on a value of the type it was not checked for
    // a reader whose import records (type key, status) the edit leaves as they were compiles as before: skipped
    // the checker's readers take its record from this apply's own check (the worker's exports, or this thread's check)
    const exports = !ss_outside.viaWorker(module) ? null : W ? W.exports : r.after ? { types: r.after.exports.types, decls: r.after.exports.decls } : null;
    const readers = [], recs = (m) => JSON.stringify(ss_outside(m).flatMap((o) => (o.imp ? [[o.name, o.imp.key ?? null, o.imp.why ?? null]] : o.mod ? [[o.name, o.mod.key]] : o.unknown ? [[o.name, "unknown"]] : [])));
    // a module whose cell that instantiates the checker is not computed on the page is not checked again, and the checker's record is not made for it (readers.notLoaded)
    // it is kept in ss_engineSessions.deferred with the key of the record it was compiled against, and is settled when
    // its instantiating cell is first computed if the record's key is another then (instantiating, below)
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
          const defs = soundscript.compileCell(c.text, tsx, rctx, c.key), fam = family(m, c.key);
          if (!same(fam, defs)) batches.push({ defs, old: new Set(fam), anchor: fam.at(-1) });
        }
        if (batches.length) readers.push({ module: m, batches });
      }
    } finally { ss_outside.after.delete(module); ss_outside.afterExports.delete(module); ss_outside.afterDefs.delete(module); }
    // then all of it is defined; if any step throws, every variable touched gets its old definition back
    const touchedVars = new Set([...old, ...plan.flatMap((p) => p.fam), ...readers.flatMap((x) => x.batches.flatMap((b) => [...b.old]))]);
    const saved = [...touchedVars].map((v) => ({ v, name: v._name, inputs: v._inputs.map((i) => i._name), definition: v._definition }));
    const tx = { made: [], doomed: [] };
    // what the edit does is known before anything is defined; it is recorded now, so a lint that runs while
    // the cells are being defined (it sees no change left to make) still says what the edit did
    const msg = soundscript.lintEffect(r.statesBefore, r.statesAfter, true);
    if (!lastEffect.has(module)) lastEffect.set(module, new Map());
    lastEffect.get(module).set(r.key, { text: source, msg });
    let next;
    try {
      const draft = variables[OVERLAY]?.get(r.key);
      [next] = await defineAll(module, [{ defs: r.defs, old, anchor, entry: draft ? { name: r.key, entry: draft } : null }, ...plan.map((p) => ({ defs: p.defs, old: new Set(p.fam), anchor: p.fam.at(-1) }))], tx, () => {
        if (faults.afterEditDefine === module) throw new Error("injected fault after the edited cell was defined");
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
      if (now.length === want.length && now.every((c, i) => c.text === want[i])) fixed.set(module, { defs: defsOf(module), outside: JSON.stringify(q.outside), stamp });
    }
    const stored = await decompile(next);
    lastEffect.get(module).set(r.key, { text: stored, msg });
    return stored;
  };
  // test hook: set afterEditDefine to a module, and an apply there fails after defining the edited cell
  const faults = { afterEditDefine: null };
  // compiles again every cell of module (but skip) whose form the rest of the module changed
  // the plan of a recompile in the worker (as inWorker): [defs or null per cell of ss_moduleCells(module)] or null
  const recompileInWorker = (module, skip) => {
    if (!big(module)) return Promise.resolve(null);
    const q = () => { const cells = ss_moduleCells(module); return withExports(module, { whole: true, before: cells.map((c) => c.text), keys: cells.map((c) => c.key), skip: [skip ?? null],
      outside: ss_outside(module), inputsRuntime: module === ss_runtimeModule, moduleName: ss_moduleName(module) }); };
    return inWorker(q(), q).then((C) => { if (C?.plan) exportsLanded(module, exportsOfReply(module, C.exports)); return C?.plan ?? null; });
  };
  // per module, its definitions, cells in other languages and checker stamp when an apply or a recompile left it at
  // the fixpoint of a recompile; a settle of the module as it was then compiles nothing
  const fixed = new WeakMap();
  const atFixpoint = (module) => {
    const f = fixed.get(module), defs = defsOf(module);
    return !!f && f.stamp === ss_memoStamp() && f.outside === JSON.stringify(ss_outside(module)) && ss_defsOf.same(f.defs, defs);
  };
  const recompileNow = async (module, skip, settling = false) => {
    // a module the meta layer manages has one writer, its install: what the module checks against changed, so meta checks it
    // again; settle waits for that (ss_sent's gate sends an instantiated module's edit once its instantiators are settled)
    { const meta = route.of?.(module); if (meta && meta.owns(module)) { count(module, "recompile", "skipped"); await meta.recheck?.(module); return 0; } }
    // window: the checker or the runtime while their edit is held is compiled once the verdict is known (a check here
    // would take the page thread for the whole checker, ~7 s)
    if (ss_sent.lint.holding?.() && (module === ss_checkerModule || module === ss_runtimeModule)) { ss_sent.lint.afterHold(() => settle(module).catch((e) => console.error(e))); count(module, "recompile", "skipped"); return 0; }
    // a module that instantiates the checker before any worker check gave the checker's record waits (exportsLanded)
    if (ss_outside.lacksRecord(module) && !(recordHere() && !ss_outside.lacksRecord(module))) { ss_outside.waiting.add(module); count(module, "recompile", "skipped"); return 0; }
    if (settling && !skip && atFixpoint(module)) { count(module, "recompile", "skipped"); return 0; }
    const stamp0 = ss_memoStamp(), sent0 = lintPort.stats.defines;
    const W = await recompileInWorker(module, skip);
    // the checker or runtime changed while the worker compiled: that edit settles the module again, after this one
    // (serial), so this thread does not compile it for a checker that is gone
    if (!W && big(module) && (ss_memoStamp() !== stamp0 || lintPort.stats.defines !== sent0)) { count(module, "recompile", "skipped"); return 0; }
    count(module, "recompile", W ? "worker" : "main");
    const cells = ss_moduleCells(module), stamp = ss_memoStamp(), outside = JSON.stringify(ss_outside(module));
    const ctx = W ? null : ss_context(cells.map((c) => c.text), module, "recompile on this thread");
    const batches = [];
    for (const [i, c] of cells.entries()) {
      if (c.key === skip) continue;
      const defs = W ? W[i] : soundscript.compileCell(c.text, tsx, ctx, c.key);
      const fam = family(module, c.key);
      if (!same(fam, defs)) batches.push({ defs, old: new Set(fam), anchor: fam.at(-1) });
    }
    if (batches.length) await defineAll(module, batches);
    const after = ss_moduleCells(module);
    if (!skip && after.length === cells.length && after.every((c, i) => c.text === cells[i].text)) fixed.set(module, { defs: defsOf(module), outside, stamp });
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

  // the checker's value type of each cell of a module, checked again only when one of its definitions changes
  const typeCache = new WeakMap();
  const defsOf = ss_defsOf;
  const cachedTypes = (module, defs) => {
    const hit = typeCache.get(module);
    return hit && ss_defsOf.same(hit.defs, defs) ? hit.types : null;
  };
  // the types of a module's cells from a check on the lint engine, kept as typesOf keeps its own; false when the
  // reply cannot be used (inWorker) or the definitions changed while it was made
  const typesInWorker = async (module) => {
    if (!big(module)) return false;
    const defs = defsOf(module);
    const q = () => { const cells = ss_moduleCells(module); return withExports(module, { whole: true, before: cells.map((c) => c.text), outside: ss_outside(module), inputsRuntime: module === ss_runtimeModule, moduleName: ss_moduleName(module) }); };
    const C = await inWorker(q(), q);
    const now = defsOf(module);
    if (!C?.types || !ss_defsOf.same(now, defs)) return false;
    exportsLanded(module, exportsOfReply(module, C.exports));
    typeCache.set(module, { defs, types: new Map(C.types) });
    counts.types++;
    return true;
  };
  // warm-up: at idle after load, while the worker has no request, one check of the checker in the worker (its types).
  // The worker's first check of the checker runs code not run before (about 1.5 s more); this one takes that cost
  // off the first check an editor asks for
  const later = (f) => (typeof globalThis.requestIdleCallback === "function" ? globalThis.requestIdleCallback(f) : globalThis.setTimeout(f, 0));
  // force (a test): also when the checker's types are known
  const warmUp = (force = false) => {
    if (!lintPort.usable() && ss_outside.waiting.size) recordHere();
    if (!lintPort.usable() || (!force && cachedTypes(ss_checkerModule, defsOf(ss_checkerModule)))) return Promise.resolve(false);
    if (!lintPort.idle()) return new Promise((res) => later(() => res(warmUp(force))));
    return typesInWorker(ss_checkerModule).then((ok) => { counts.warm += ok ? 1 : 0; return ok; });
  };
  later(() => warmUp());
  const typesOf = (module) => {
    if (!module) return new Map();
    const defs = defsOf(module);
    const hit = cachedTypes(module, defs);
    if (hit) return hit;
    let types = new Map();
    try { types = new Map(ss_check(module, "types").result.cells.map((c) => [c.name, c.value])); } catch {}
    typeCache.set(module, { defs, types });
    return types;
  };
  // inspect does not check a module while the page draws: with no types yet it gives null (the normal Inspector
  // draws the value) and the module waits; the waiting modules are checked one per animation frame, those with a
  // cell in view first, and their cells are drawn again, as many as fit in 8 ms of a frame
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
      // the check is made on the lint engine when it can be (typesInWorker); else the first decompile of a module's
      // cells (remembered per definition) is one task and its check the next
      if (!cachedTypes(module, defsOf(module)) && !(await typesInWorker(module))) { ss_moduleCells(module); await frame(); }
      typesOf(module);
      tested.delete(module);
      let t0 = performance.now();
      for (const redraw of redraws.values()) { if (performance.now() - t0 > 8) { await frame(); t0 = performance.now(); } redraw(); }
    }
    draining = false;
  };
  // the cache test reads every definition of the module, so it is made once per module in a task: a redraw of all
  // the cells of a module is one test, not one per cell
  const tested = new Map();
  const testedTypes = (module) => {
    if (!tested.size) Promise.resolve().then(() => tested.clear());
    if (!tested.has(module)) tested.set(module, cachedTypes(module, defsOf(module)));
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

  // How the visualizer shows a value: only the kinds the normal Inspector cannot read are drawn here, as
  // an inspector line (name = …) or, for an element, the element; null leaves the value to the Inspector.
  // The kind comes from the checker's type, not from the value's shape.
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
    // a state cell is drawn as Observable draws a viewof cell, by its handle variable: its value, as the normal
    // Inspector shows it, drawn again on each commit (the handle's input event)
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
    // delta-4: an events cell is the one compiled cell that takes the events runtime cell (tcExprParts), read without
    // a parse; in the runtime module this assumes no SoundScript cell takes its events cell by name (none does)
    const evIn = variable._module === ss_runtimeModule ? "events" : soundscript.INPUTS.events;
    if (variable._inputs.some((i) => i._name === evIn)) return line(key, `events Events<${type}>`);
    if (type === "Elem" && value && typeof value === "object" && "tag" in value) {
      // an element placed by position:absolute against a parent it has not got yet (Breakout's
      // bricksView) has no box of its own; mounted alone it would cover the cells after it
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

  // typed text is SoundScript when its module hosts SoundScript cells, and it starts as a cell or a type does; the
  // editor takes the claim only when the built-in parser rejects the text
  const claimsSource = (source, cell) => {
    const module = cell?.module?.module;
    const [t0, t1] = soundscript.tokensOf(source, 2);
    const first = t0?.label === "export" ? t1 : t0;
    return hosts(module) && !!first && ["const", "let", "function", "async", "type", "interface"].includes(String(first.value));
  };

  // a module can hold SoundScript cells when it is the runtime module or imports rejected as ss_rejected (what any of
  // its cells compiles to when the checker does not accept it), as the build makes every module with SoundScript cells
  const hosts = (module) => !!module && (module === ss_runtimeModule || module._scope.has(soundscript.INPUTS.rejected));
  // The editor's language picker. toBuiltin: the cell as Observable JavaScript cell text, exactly the text
  // Observable's compiler makes this cell's variables of, compiled in its module as apply would.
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
  // fromBuiltin: Observable JavaScript as SoundScript. compiled: the variables the standard compiler made of
  // source; a compiled SoundScript cell gives its own source back, any other cell is translated.
  const fromBuiltin = (source, variables = [], cell, { lang, compiled, expression } = {}) => {
    if (!hosts(moduleOf(variables, cell))) return { reason: `this module does not import rejected as ${soundscript.INPUTS.rejected} from @tomlarkworthy/soundscript-runtime, the mark of a module with SoundScript cells` };
    if (lang !== "ojs" || !compiled) return { reason: "only Observable JavaScript translates to SoundScript" };
    const vars = compiled.map((v) => ({ name: v.name ?? null, inputs: v.inputs ?? [], definition: String(v.definition) }));
    for (const v of vars) if (soundscript.langOf(v.definition) === "ss") { const s = soundscript.decompileVariable(v.definition); if (s !== null) return { text: s }; }
    const t = soundscript.fromObservableVariables(vars, { expression });
    if (typeof t.text !== "string") return t;
    // a translation the checker does not accept would be stored as a rejected cell: the pick is refused, with the rule
    const r = check(t.text, variables, cell);
    if (r.state !== "rejected") return t;
    const bad = r.problems.find((p) => p.rule !== "blocked");
    return { reason: `SoundScript rejects the translation: ${bad ? `[${bad.rule}] ${bad.msg}` : r.statesAfter.get(r.key)?.why?.[0] ?? "rejected"}` };
  };

  // Edits and recompiles run one at a time, so a recompile never reads a module another is halfway
  // through defining. settle(module) queues at most one pending recompile per module.
  let queue = Promise.resolve();
  const serial = (f) => { const r = queue.then(f); queue = r.catch(() => {}); return r; };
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
    verdictStats,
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
    route,
    meta: { defineAll, same, family, ownKey, moduleOf },
    faults,
    counts,
    tuning,
    workerTakes,
    countsOf,
    // the lint engine checks again after an edit of the checker or the runtime: an editor marks its diagnostics so
    // the checker epoch now (lintPort's), and a listener told when it moves; an editor marks diagnostics of an older one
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
  // colours an md cell's code blocks with ss_highlight; a fence without a language, so md fetches no highlighter
  for (const code of node.querySelectorAll("pre > code")) {
    code.classList.add("ss-hl");
    code.replaceChildren(...ss_highlight(code.textContent));
  }
  return node;
});};
const _ss50_0 = function _ss_hl_css() {return ([
  // the editor's syntax colours, 30% toward the foreground: the light theme's own are 3.2 to 4.4:1 on the alt background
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
const _ss52_0 = function _cellListing(cellLanguagesVersion,htl,soundscript,runtime,cellMap,languageOf,onCodeChange,queueMicrotask) {
  // a language registering makes a new cellListing, so every listing is drawn again
  cellLanguagesVersion;
  return (module, invalidation, { from = null, to = null } = {}) => {
  // a module's cells from cell from to cell to (all of them without), in any language registered on
  // cell_languages: each cell's source is its language's decompile, coloured by its highlight when it has one;
  // read again when the module's code changes. A cell of no registered language is left out.
  const pre = htl.html`<pre class="cell-listing ss-hl">`;
  const keyOf = (name) => soundscript.keyOfVariable(String(name).replace(/^(mutable|initial) /, ""));
  let shown = null, queued = false, round = 0;
  const draw = async () => {
    queued = false;
    const mine = ++round;
    const vars = [...runtime._variables].filter((v) => v._module === module && v._type === 1);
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
  const off = onCodeChange(({ variable, previous }) => { if ((variable ?? previous)?._module === module && !queued) { queued = true; queueMicrotask(draw); } });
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
  const snap = (m) => JSON.stringify([...runtime._variables].filter((v) => v._module === m).map((v) => [v._name, String(v._definition), v._inputs.map((i) => i._name)]));
  try {
    const inst = await ss_instance(ss_module, done);
    const v = inst._scope.get("tally");
    const source = (await ss_language.decompile([v])).replace("state(0)", "state(5)");
    if (!ss_language.check(source, [v]).ok) throw new Error("the edit to tally does not check");
    const before = snap(inst);
    ss_language.faults.afterEditDefine = inst;
    let threw = null;
    try { await ss_language.apply(source, [v]); } catch (e) { threw = e; } finally { ss_language.faults.afterEditDefine = null; }
    if (!threw) throw new Error("the injected fault did not reach apply's caller");
    if (snap(inst) !== before) throw new Error("a failed apply left the module changed");
    return `the injected fault "${threw.message}" left the module as it was`;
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
const _ss65_0 = async function _test_ss_typed_import(ss_tests_on,runtime,soundscript,ss_language,ss_check) {
  ss_tests_on;
  // cross-module types (2026-11-29): a plain import of a SoundScript cell gives its type with no annotation; an
  // import with `with` does not; an edit of the source module, or a redefinition of the import, checks the reader again
  const made = [];
  const mod = async (texts, setup = () => {}) => {
    const m = runtime.module();
    made.push(m);
    m.define(soundscript.INPUTS.rejected, [], () => soundscript.rejected);
    setup(m);
    for (const t of texts) if (await ss_language.apply(t, [], { module: { module: m } }) === undefined) throw new Error(`not stored: ${t}`);
    return m;
  };
  const frames = async (f) => { for (let i = 0; i < 600 && !(await f()); i++) await new Promise((r) => requestAnimationFrame(r)); return f(); };
  const value = async (m, n) => { try { return await m.value(n); } catch (e) { return `throws: ${e?.message ?? e}`; } };
  const verdict = (m, n) => { const c = ss_check(m).result.cells.find((x) => x.name === n); return `${c.status} ${[...c.errors, ...c.unsupported].map((e) => e.rule).join(",")}`.trim(); };
  const READER = "const total = (rows) => rows.reduce((a, r) => a + r.v, 0);";
  try {
    const S = await mod(["type Row = { v: number };", "const rows = (): Row[] => [{ v: 1 }, { v: 2 }];"]);
    const M = await mod([READER], (m) => m.import("rows", S));
    if (verdict(M, "total") !== "ok" || (await value(M, "total")) !== 3) throw new Error(`plain import: ${verdict(M, "total")}, ${await value(M, "total")}`);
    const W = await mod([READER], (m) => m.import("rows", S.derive([], m)));
    if (!verdict(W, "total").startsWith("rejected boundary-unannotated")) throw new Error(`with import: ${verdict(W, "total")}`);
    const R = await mod([READER], (m) => m.import("rows", S));
    if ((await value(R, "total")) !== 3) throw new Error("R.total is not 3");
    R._scope.get("rows").define("rows", [], () => [{ v: 5 }]);
    if (!(await frames(async () => String(await value(R, "total")).startsWith("throws")))) throw new Error(`a redefined import was not checked again: ${verdict(R, "total")}, ${await value(R, "total")}`);
    if (await ss_language.apply('const rows = (): string[] => ["a"];', [S._scope.get("rows")], { module: { module: S } }) === undefined) throw new Error("the edit of rows was not stored");
    if (!(await frames(async () => String(await value(M, "total")).startsWith("throws")))) throw new Error(`an edit of the source was not checked again in the reader: ${verdict(M, "total")}`);
    if (verdict(M, "total").startsWith("ok")) throw new Error(`after the edit: ${verdict(M, "total")}`);
    return "a plain import is typed from its module; with `with`, a redefined import and an edit of the source the reader is checked again";
  } finally {
    const all = new Set(made);
    for (const v of [...runtime._variables]) if (all.has(v._module) || v._module?._source != null && all.has(v._module._source)) { soundscript.release(v._value); v.delete(); }
  }
};
const _ss66_0 = async function _test_ss_typed_import_plain(ss_tests_on,runtime,soundscript,ss_language,ss_check,ss_moduleName) {
  ss_tests_on;
  // cross-module types (2026-11-29): a plain reader of a cell of another module reads the compiler's own import of
  // that cell, with no boundary, so a function cell crosses (S11.3 would refuse its type). A redefinition of the user's
  // import does not reach the reader; an edit of the source through apply defines the reader again in the same step.
  const made = [];
  const mod = async (texts, setup = () => {}) => {
    const m = runtime.module();
    made.push(m);
    m.define(soundscript.INPUTS.rejected, [], () => soundscript.rejected);
    setup(m);
    for (const t of texts) if ((at = `apply ${t}`) && await hang(ss_language.apply(t, [], { module: { module: m } })) === undefined) throw new Error(`not stored: ${t}`);
    return m;
  };
  let at = "start";
  const hang = (p) => Promise.race([p, (async () => { for (let i = 0; i < 300; i++) await new Promise((r) => requestAnimationFrame(r)); throw new Error(`hung at ${at}`); })()]);
  const frames = async (f) => { for (let i = 0; i < 600 && !(await f()); i++) await new Promise((r) => requestAnimationFrame(r)); return f(); };
  const value = async (m, n) => { at = `value ${n}`; try { return await hang(m.value(n)); } catch (e) { return `throws: ${e?.message ?? e}`; } };
  const verdict = (m, n) => { const c = ss_check(m).result.cells.find((x) => x.name === n); return `${c.status} ${[...c.errors, ...c.unsupported].map((e) => e.rule).join(",")}`.trim(); };
  const READER = "const six = (curried) => curried(2)(3);";
  try {
    const S = await mod(["const curried = () => (k: number) => (x: number): number => k * x;"]);
    const M = await mod([READER], (m) => m.import("curried", S));
    const hidden = soundscript.importName(ss_moduleName(S), "curried");
    if (verdict(M, "six") !== "ok" || (await value(M, "six")) !== 6) throw new Error(`plain reader: ${verdict(M, "six")}, ${await value(M, "six")}`);
    const ins = M._scope.get("six")._inputs.map((i) => i._name);
    if (!ins.includes(hidden) || ins.includes("curried")) throw new Error(`six reads ${ins.join(", ")}`);
    const W = await mod([READER], (m) => m.import("curried", S.derive([], m)));
    if (!verdict(W, "six").startsWith("rejected boundary-unannotated")) throw new Error(`with import: ${verdict(W, "six")}`);
    const R = await mod([READER], (m) => m.import("curried", S));
    const seen = [];
    R._scope.get("curried").define("curried", [], () => { seen.push("redefined"); return () => () => "not a number"; });
    if (!(await frames(async () => String(await value(R, "six")).startsWith("throws")))) throw new Error(`a redefined import: ${verdict(R, "six")}, ${await value(R, "six")}`);
    const B = await mod(["const curried = (): number => 1;"]);
    await ss_language.apply('const curried = (): number => "a";', [B._scope.get("curried")], { module: { module: B } });
    const N = await mod([READER], (m) => m.import("curried", B));
    if (verdict(N, "six") !== "blocked") throw new Error(`a reader of a cell that is not ok: ${verdict(N, "six")}`);
    // an edit of the source that keeps the type of what the reader imports does not check the reader again
    const k0 = { ...ss_language.countsOf(S).readers };
    await ss_language.apply("const curried = () => (k: number) => (x: number): number => x * k + 0;", [S._scope.get("curried")], { module: { module: S } });
    if (ss_language.countsOf(S).readers.skipped <= k0.skipped || ss_language.countsOf(S).readers.checked !== k0.checked) throw new Error(`a same-type edit checked its readers: ${JSON.stringify(ss_language.countsOf(S).readers)}`);
    const before = M._scope.get("six")._definition;
    // even where the lint engine would check this apply (workerFrom 0), an apply with readers in other modules takes this thread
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
  } finally {
    const all = new Set(made);
    for (const v of [...runtime._variables]) if (all.has(v._module) || v._module?._source != null && all.has(v._module._source)) { soundscript.release(v._value); v.delete(); }
  }
};
const _ss67_0 = async function _test_ss_engine_recheck(ss_tests_on,ss_language,runtime,soundscript,ss_runtimeModule) {
  ss_tests_on;
  // instantiate recheck (S12): a module that instantiates m reads m's record, as an importer reads a cell, so a change
  // of the record compiles it again: an edit of m through apply in the edit's own step; a JavaScript cell of m given
  // /** pure */ outside apply by the lifecycle, later. m is named through runtime.mains (instantiate takes a name)
  const made = [], NAME = "@tomlarkworthy/soundscript-test-engine-recheck";
  let at = "start";
  const hang = (p) => Promise.race([p, (async () => { for (let i = 0; i < 300; i++) await new Promise((r) => requestAnimationFrame(r)); throw new Error(`hung at ${at}`); })()]);
  const frames = async (f) => { for (let i = 0; i < 600 && !f(); i++) await new Promise((r) => requestAnimationFrame(r)); return f(); };
  const apply = async (m, t, old = []) => { at = `apply ${t}`; if (await hang(ss_language.apply(t, old, { module: { module: m } })) === undefined) throw new Error(`not stored: ${t}`); };
  const mod = async (texts, setup = () => {}) => {
    const m = runtime.module();
    made.push(m);
    m.define(soundscript.INPUTS.rejected, [], () => soundscript.rejected);
    setup(m);
    for (const t of texts) await apply(m, t);
    return m;
  };
  // the stored compiled form of ln: "rejected" when its check refused it
  const lnKind = (F) => soundscript.compiledKind(String(F._scope.get("ln")?._definition))?.callee ?? null;
  if (runtime.mains.has(NAME)) throw new Error(`${NAME} is a module of the page`);
  try {
    const M = await mod([], (m) => m.define("j", [], () => 1));
    runtime.mains.set(NAME, M);
    await apply(M, "const x = (j: number): number => j + 1;");
    const F = await mod([`const inst = (workerEngine) => workerEngine.instantiate(${JSON.stringify(NAME)});`,
      "const seen = (): StateCell<readonly number[]> => state<readonly number[]>([]);",
      "const add = (seen: State<readonly number[]>) => action((v: number) => seen.update((l) => [...l, v]));",
      "const ln = (inst, add: Action<[number]>) => on(inst.x, add);"], (m) => m.import("workerEngine", ss_runtimeModule));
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
  } finally {
    // the modules that instantiate NAME first (their instances end), then NAME leaves the page
    for (const v of [...runtime._variables]) if (made.includes(v._module) && v._module !== made[0]) { soundscript.release(v._value); v.delete(); }
    runtime.mains.delete(NAME);
    const all = new Set(made);
    for (const v of [...runtime._variables]) if (all.has(v._module)) { soundscript.release(v._value); v.delete(); }
  }
};
const _ss68_0 = async function _test_ss_typed_import_saved(ss_tests_on,getFileAttachmentsMap,FileAttachment,runtime,soundscript,ss_language,ss_check,exporterRoundTrip,ss_runtimeModule,exportModuleJS) {
  ss_tests_on;
  // cross-module types (2026-11-29): a module with a plain reader, serialised by exporter-3 and loaded again in a
  // fresh Runtime, reads the source cell through the compiler's import, which the export writes as an import cell
  // the export saves the memo of the test's modules as attachments; the test takes them away again
  const made = [], files = getFileAttachmentsMap(FileAttachment), had = new Set(files.keys());
  const mod = async (texts, setup = () => {}) => {
    const m = runtime.module();
    made.push(m);
    m.define(soundscript.INPUTS.rejected, [], () => soundscript.rejected);
    setup(m);
    for (const t of texts) if (await ss_language.apply(t, [], { module: { module: m } }) === undefined) throw new Error(`not stored: ${t}`);
    return m;
  };
  const value = async (m, n) => { try { return await m.value(n); } catch (e) { return `throws: ${e?.message ?? e}`; } };
  const cellOf = (m, n) => ss_check(m).result.cells.find((x) => x.name === n);
  const verdict = (m, n) => { const c = cellOf(m, n); return `${c.status} ${[...c.errors, ...c.unsupported].map((e) => e.rule).join(",")}`.trim(); };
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
    const all = new Set(made);
    for (const v of [...runtime._variables]) if (all.has(v._module) || v._module?._source != null && all.has(v._module._source)) { soundscript.release(v._value); v.delete(); }
    for (const k of [...files.keys()]) if (!had.has(k)) files.delete(k);
  }
};
const _ss69_0 = async function _test_ss_typed_import_cycle(ss_tests_on,runtime,soundscript,ss_language,ss_check,ss_moduleName) {
  ss_tests_on;
  // cross-module types (2026-11-29): two modules that read each other's cells give [import-cycle] that names both
  const made = [];
  const mod = async (texts, setup = () => {}) => {
    const m = runtime.module();
    made.push(m);
    m.define(soundscript.INPUTS.rejected, [], () => soundscript.rejected);
    setup(m);
    for (const t of texts) if (await ss_language.apply(t, [], { module: { module: m } }) === undefined) throw new Error(`not stored: ${t}`);
    return m;
  };
  const value = async (m, n) => { try { return await m.value(n); } catch (e) { return `throws: ${e?.message ?? e}`; } };
  const cellOf = (m, n) => ss_check(m).result.cells.find((x) => x.name === n);
  const verdict = (m, n) => { const c = cellOf(m, n); return `${c.status} ${[...c.errors, ...c.unsupported].map((e) => e.rule).join(",")}`.trim(); };
  try {
    // the cells first: an import first would put an implicit b in B, and the edit would be stored as "b (2)"
    const A = await mod(["const a = (b) => 1;"]), B = await mod(["const b = (a) => a;"]);
    A.import("b", B);
    B.import("a", A);
    const nA = ss_moduleName(A), nB = ss_moduleName(B);
    for (const [m, n] of [[A, "a"], [B, "b"]]) {
      if (verdict(m, n) !== "rejected import-cycle") throw new Error(`${n}: ${verdict(m, n)}`);
      const msg = cellOf(m, n).errors[0].msg;
      if (!msg.includes(nA) || !msg.includes(nB)) throw new Error(`${n}: the message names not both modules: ${msg}`);
    }
    return `a and b read each other across two modules: both [import-cycle], ${cellOf(B, "b").errors[0].msg}`;
  } finally {
    const all = new Set(made);
    for (const v of [...runtime._variables]) if (all.has(v._module) || v._module?._source != null && all.has(v._module._source)) { soundscript.release(v._value); v.delete(); }
  }
};
const _ss70_0 = async function _test_ss_deleted_state_is_not_inherited(ss_tests_on,runtime,soundscript,ss_language,onCodeChange) {
  ss_tests_on;
  // a state cell deleted outside apply (the editor's delete button) while a cell with the same text lives in
  // another module: a new cell with that text starts from state(0), not from the deleted cell's state
  const T = "const deletedKept = (): StateCell<number> => state(0);";
  const made = [];
  const mod = async (texts) => {
    const m = runtime.module();
    made.push(m);
    m.define(soundscript.INPUTS.rejected, [], () => soundscript.rejected);
    for (const t of texts) if (await ss_language.apply(t, [], { module: { module: m } }) === undefined) throw new Error(`not stored: ${t}`);
    return m;
  };
  const frames = async (f) => { for (let i = 0; i < 600 && !(await f()); i++) await new Promise((r) => requestAnimationFrame(r)); return f(); };
  try {
    const twin = await mod([T]);
    await twin.value("deletedKept");
    const a = await mod([T, "const setKept = (deletedKept: State<number>) => action(() => deletedKept.set(7));"]);
    const set = await a.value("setKept");
    set();
    if (!(await frames(async () => (await a.value("deletedKept")) === 7))) throw new Error("deletedKept did not become 7");
    const doomed = [...runtime._variables].filter((v) => v._module === a && v._name !== soundscript.INPUTS.rejected);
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
  } finally {
    for (const m of made) for (const v of [...runtime._variables]) if (v._module === m) { soundscript.release(v._value); v.delete(); }
  }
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
  $def("_ss20_0", "ss_moduleName", ["runtime"], _ss20_0);
  $def("_ss21_0", "ss_isSs", ["soundscript"], _ss21_0);
  $def("_ss22_0", "ss_defsOf", ["ss_isSs"], _ss22_0);
  $def("_ss23_0", "ss_moduleCells", ["runtime","ss_isSs","soundscript","ss_keyOf"], _ss23_0);
  $def("_ss24_0", "ss_memo", ["soundscript","ss_memoStamp","ss_isSs","ss_entryStamps","ss_moduleCells","ss_memoStore","ss_moduleName","ss_keepEntry","ss_memoSave"], _ss24_0);
  $def("_ss25_0", "ss_entryStamps", [], _ss25_0);
  $def("_ss26_0", "ss_memoStore", ["getFileAttachmentsMap","FileAttachment","DecompressionStream","Response","ss_mapSetJson","ss_memoStamp","ss_entryStamps"], _ss26_0);
  $def("_ss27_0", "ss_mapSetJson", [], _ss27_0);
  $def("_ss28_0", "ss_memoFile", [], _ss28_0);
  $def("_ss29_0", "ss_memoSave", ["ss_mapSetJson","getFileAttachmentsMap","FileAttachment","ss_moduleName","ss_moduleCells","ss_memoStore","ss_entryStamps","Response","CompressionStream","ss_memoFile","ss_memoStamp","globalThis","runtime"], _ss29_0);
  $def("_ss30_0", "ss_memoStamp", ["runtime","ss_checkerModule","ss_runtimeModule","ss_acorn","globalThis"], _ss30_0);
  $def("_ss31_0", "ss_keepEntry", [], _ss31_0);
  $def("_ss32_0", "ss_outside", ["ss_module","ss_instances","ss_runtimeModule","soundscript","ss_keyOf","ss_checkerModule","ss_engineSessions","ss_memoStore","ss_moduleName","ss_defsOf","ss_moduleCells","ss_memo","ss_isSs","runtime","ss_outsideNames","globalThis"], _ss32_0);
  $def("_ss33_0", "ss_engineSessions", [], _ss33_0);
  $def("_ss34_0", "ss_engineServices", ["ss_engineSessions","runtime","ss_moduleName","ss_module","exportModuleJS","ss_runtimeModule","invalidation"], _ss34_0);
  $def("_ss35_0", "ss_sent", ["ss_module","ss_moduleName","runtime","ss_engineServices","queueMicrotask","onCodeChange","invalidation"], _ss35_0);
  $def("_ss36_0", "ss_lintEngine", ["ss_engineServices","ss_checkerModule","runtime","ss_module","ss_runtimeModule","realize","ss_memoStore","ss_memoStamp","ss_sent","invalidation"], _ss36_0);
  $def("_ss37_0", "ss_outsideNames", ["runtime","ss_isSs","soundscript"], _ss37_0);
  $def("_ss38_0", "ss_check", ["ss_checkerModule","ss_engineSessions","ss_moduleCells","soundscript","ss_outside","ss_memo"], _ss38_0);
  $def("_ss39_0", "ss_context", ["ss_checkerModule","ss_engineSessions","soundscript","ss_outside","ss_memo","ss_runtimeModule","ss_moduleName"], _ss39_0);
  $def("_ss40_0", "ss_source", ["soundscript","ss_moduleCells"], _ss40_0);
  $def("_ss41_0", "ss_roundtrip", ["ss_moduleCells","ss_context","soundscript"], _ss41_0);
  $def("_ss42_0", "ss_instances", [], _ss42_0);
  $def("_ss43_0", "ss_deleted", ["soundscript"], _ss43_0);
  $def("_ss44_0", "ss_instance", ["runtime","ss_isSs","realize","ss_instances","ss_moduleName","soundscript","observe","ss_deleted"], _ss44_0);
  $def("_ss45b_0", "ss_sweep", ["runtime","soundscript","ss_moduleName"], _ss45b_0);
  $def("_ss45_0", "ss_lifecycle", ["ss_isSs","queueMicrotask","soundscript","runtime","ss_language","ss_outside","ss_engineSessions","ss_instances","ss_deleted","onCodeChange","ss_moduleName","ss_keyOf","invalidation","ss_sweep"], _ss45_0);
  $def("_ss46_0", "ss_language", ["ss_isSs","ss_keyOf","soundscript","ss_moduleCells","ss_outside","ss_runtimeModule","ss_moduleName","ss_memo","ss_checkerModule","ss_engineSessions","ss_lintEngine","ss_sent","ss_memoStamp","ss_check","globalThis","realize","runtime","ss_module","ss_engineServices","queueMicrotask","ss_keepEntry","repositionSetElement","ss_deleted","ss_memoStore","ss_context","ss_defsOf","EventTarget","Inspector","ss_highlight"], _ss46_0);
  $def("_ss47_0", "ss_registration", ["plugins","ss_language","invalidation","md"], _ss47_0);
  $def("_ss48_0", "ss_highlight", ["codemirror","lezerhighlight"], _ss48_0);
  $def("_ss49_0", "ss_highlightCode", ["ss_highlight"], _ss49_0);
  $def("_ss50_0", "ss_hl_css", [], _ss50_0);
  $def("_ss51_0", "ss_hl_style", ["htl","ss_hl_css"], _ss51_0);
  $def("_ss52_0", "cellListing", ["cellLanguagesVersion","htl","soundscript","runtime","cellMap","languageOf","onCodeChange","queueMicrotask"], _ss52_0);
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
  $def("_ss65_0", "test_ss_typed_import", ["ss_tests_on","runtime","soundscript","ss_language","ss_check"], _ss65_0);
  $def("_ss66_0", "test_ss_typed_import_plain", ["ss_tests_on","runtime","soundscript","ss_language","ss_check","ss_moduleName"], _ss66_0);
  $def("_ss67_0", "test_ss_engine_recheck", ["ss_tests_on","ss_language","runtime","soundscript","ss_runtimeModule"], _ss67_0);
  $def("_ss68_0", "test_ss_typed_import_saved", ["ss_tests_on","getFileAttachmentsMap","FileAttachment","runtime","soundscript","ss_language","ss_check","exporterRoundTrip","ss_runtimeModule","exportModuleJS"], _ss68_0);
  $def("_ss69_0", "test_ss_typed_import_cycle", ["ss_tests_on","runtime","soundscript","ss_language","ss_check","ss_moduleName"], _ss69_0);
  $def("_ss70_0", "test_ss_deleted_state_is_not_inherited", ["ss_tests_on","runtime","soundscript","ss_language","onCodeChange"], _ss70_0);
  $def("_ss70b_0", "test_ss_sweep_keeps_a_listener_until_its_variable_goes", ["ss_tests_on","runtime","soundscript","ss_language","ss_sweep"], _ss70b_0);
  $def("_raw_test_ss_ref_handle", "test_ss_ref_handle", ["ss_tests_on","ss_instance","ss_module"], _raw_test_ss_ref_handle);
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
