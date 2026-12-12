# Sound Runtime reflection in soundscript-meta.html

Started 2026-12-02. Tom asked to redo the modules that read and write the Runtime (module list, cell map, visualizer,
lopepage, editor) so that they are sound and glitch free, with the same DOM and feel. Notebook:
`lopebooks/notebooks/soundscript-meta.html` (untracked, a fork of soundscript.html). Nothing here is committed.

The meta layer's names changed on 2026-12-09. Sections before "Names and types" use the old names; the table there maps
them.

## Editing a module of the notebook

The notebook is the source. `ss-module.ts` boots it in bun (happy-dom, the notebook's own compiler and exporter):

```
bun tools/soundscript/meta/ss-module.ts checkout <nb.html> @tomlarkworthy/<m> <m>.txt   # notebook -> cells file
…edit <m>.txt…
bun tools/soundscript/meta/ss-module.ts push <nb.html> @tomlarkworthy/<m> <m>.txt [--main] [--dry] [--progress]
```

A cells file is chunks. `// %% ojs` is Observable JavaScript (defined with the pairing define-cell handler); `// %% ss`
is one SoundScript cell (applied with `ss_language.apply`, checked by the notebook's checker). push prints every
SoundScript cell that is not `ok` with the checker's reasons, serialises the module with exporter-3's `exportModuleJS`,
and writes it into the notebook with sync-module (`--dry` stops before that; `--main` adds the module to bootconf
mains). push refuses when the module in the notebook changed since checkout, and refuses a module with a cell that
does not parse (the compiler turns one into a cell that throws a SyntaxError and reports no failure). One push takes
20-25 s. Every push gives each SoundScript cell of the module a new pid.

Checkout writes the notebook's cells back in the toolchain's form: imports from one module merged into one cell, and a
comment line before a cell dropped. A merge once wrote `import {auto_attach, viewof attachContextManu, attachContextManu}`,
which does not parse (`viewof x` already brings `x`); ss-editor then stopped loading and its 27 tests left the run with no
failure shown (484 -> 461 pass). Compare the full suite's pass count after a checkout, not only its failures.

ss-editor needs one more step after a push: `bun tools/soundscript/meta/redo/work-editor/scratch/post-push.ts <nb>` adds
its `cell_options.json` attachment map (push exports no attachments) and stamps `ss-editor.txt` again.

Tests: `bun tools/lang-experiment/bun-verify/run.ts <nb.html> --all --filter <prefix> --timeout 60000`.

## @tomlarkworthy/ss-graph (the base)

One unchecked cell, `graph_door`, wraps `add`/`delete`/`clear` of `runtime._variables` (every define, redefine,
import, rename, delete and reorder goes through them: vendor/observable-runtime/src/variable.js `variable_defineImpl`)
and `runtime.mains.set/delete`. A microtask after a change it sends each changed module whole, as a `Delta`, to the
SoundScript action `commit`. `graph` is a SoundScript state cell. Writes in one turn commit once (S6.14).

What a reader takes (import from `@tomlarkworthy/ss-graph`):

| cell | language | value |
|---|---|---|
| `runtimeGraph` | SoundScript | `Graph = { rev, order: string[] (module keys, Runtime order), mods: Map<key, ModRec> }` |
| `moduleList` | SoundScript | `{ key, name, cells }[]` |
| `graphCellMap` | JS shell | `Map<Module, cell[]>` in cell-map `liveCellMap`'s shape (`name` is a number for an anonymous cell, `module`, `module_name`, `type`, `lang`, `head`, `importInfo`, `variables` are Variables), plus `key`. `.rev` is the graph revision. A module whose record did not change keeps the same array object. |
| `graphModules` | JS shell | `Map<Module, {name, module, key}>` in modules' `currentModules` shape. `.rev` |
| `graph_door` | JS shell | `.variable(id)` → Variable, `.module(key)` → Module, `.keyOf(module)`, `.idOf(variable)`, `.flushes`, `.quiet()` |

`ModRec = { key, name, rev, vars: VarRec[], facts, cells: CellRec[], unresolved }`. `VarRec = { id, name, kind, inputs:
{name, mod, builtin}[], def (changes on each define), text (definition source), loaded (key of the module the value is) }`.
`CellRec = { key, name, type, lang, head, vars: number[], importInfo }`. The grouping is cell-map's `groupCells`, ported to
checked SoundScript; `test_graph_cells_match_the_old_cell_map` compares it with cell-map's `cellMap` on every module.

Values (a cell's current value, pending, error) are not in the graph. Read them with an observer as before.

## What "sound and glitch free" means here (checks are counts, never elapsed time)

- G1 One revision per turn: N Runtime writes in one turn reach a reader as one revision, and the reader renders once.
- G2 One source: a reader takes the module and cell structure from ss-graph only: not `runtime._variables`,
  `onCodeChange`, `runtime_variables`, `liveCellMap`, `currentModules`, `moduleMap`. Values still come from observers.
- G3 No polling or debounce for structure: no rescans on a timer, no `setTimeout(0)` chains.
- G4 Same DOM: the old module's tests pass against the new module, and the new one renders the same DOM as the old one
  for the same input.
- Pure logic goes in checked SoundScript cells; DOM, CodeMirror, Inspector and Runtime writes stay in JS shell cells,
  which are listed.

## Measured

2026-12-02, bun-verify on a copy: `ss-graph` 6 of 6 tests pass; its cells equal cell-map's on 116 modules.

2026-12-03, `graph_cost` (printed, not a check), bun:

```
copy after the full suite   116 modules  6268 vars  door 0.551 ms/flush  146 records/flush  fold of one edit in soundscript-checker (1526 vars) 1.95 ms
real notebook after boot     68 modules  6037 vars  door 1.066 ms/flush  421 records/flush  fold 2.33 ms
```

Boot flushes carry whole modules, so the per-flush mean is higher with only 19 flushes.

2026-12-03, a race found by load: `outside` ran on a module before its first install ended, diffed against `program`
(cells the Runtime did not hold yet) and dropped them. S12_3/8/9/10 failed in some runs. Fixed by deferring `outside`
until that module's first install ends (`R.deferred`). Full suite on the copy: 471 pass / 23 fail / 1 timed out, against
463 / 24 / 1 before; no test that passed before fails. The core's `ss_lifecycle` hook now hands a module to the meta
layer only if `meta_route.owns(module)`.

2026-12-03, ss-editor on the integrated page. ss-lopepage draws its panes in bun, so the page has about 619 editors
and timing bugs in ss-editor showed. Four causes, all in ss-editor:
- `selectVariable` could set `viewof editedCell.value` to `undefined`. A rerun of `editedCell` then waited for an input
  event that never came, and every editor factory waited behind it. Fix: `cell ?? null`.
- `compile_and_update` added a new variable, awaited `realize`, then moved it: two revisions, the first with the cell in
  the wrong place. Fix: realize first, so the variable is made, defined and placed in one turn.
- The hotbar shell sent no event when made. Fix: it dispatches `"shell"`.
- `viewof command` was `flowQueue()`, which ends a command after 1000 ms. Fix: a queue with no timer.

```
sse (&sse_tests), bun   before 22-23 pass, 1-2 fail/timeout   after 25 pass, 1 skip (no layout), two runs
lp 11/11  ssviz 22/22  meta 5/5  full: 472 pass / 26 fail / 1 timed out
```

The full-suite failures are the baseline set (`redo/work/before.txt`) plus three: the two breakout tests (the sweep race, fixed later the same day) and
`test_ui_button_by_text` (ui-testing's 10 s `ui.serial` limit; six other ui-testing tests fail the same way in the
baseline). In Chromium: tab switch, bump/reset, an edit typed in the editor reaching the view, the add button (the new
cell shows after its anchor with its editor open), delete, and a splitter drag that writes `S32/S68` to the hash and
keeps open editors.

2026-12-03, a race in the door found by load: `test_graph_cell_map_shape` passed, then failed on the same file
(`10 of 95 modules differ ... new 35|simple|@tomlarkworthy/soundscript-checker|undefined|0|| old undefined`). A flush
dropped deleted variables from `byId` at once, but readers get that revision on a later compute (a probe saw a lag of
up to 18 flushes at boot). A reader building in the gap looked up ids of the revision it held against the door's
latest state, which gave cells with `head undefined` and 0 variables. A second gap: a variable deleted and then defined
again with the same function and inputs got its old record back, but its id was not put back in `byId`.
- Fix: `graph_door.variableOf(rec)` and `graph_door.moduleOf(modRec)` resolve the record a reader holds (WeakMaps
  from record to Variable and from record list to Module). `graphCellMap`, `graphModules`, `vizFeed`, ss-editor's
  `switchLanguage` and ss-lopepage's title sync use them.
- The first fix broke boot records. The first delta reaches the graph through a checked input
  (`state(applyDelta(emptyGraph(), graph_door.first))`), which copies it:
  ```
  before  {"rev":8,"mod":68,"modOk":15,"v":5991,"vOk":590,"firstMiss":"builtin rev 1 frozen true"}
  after   {"rev":8,"mod":68,"modOk":68,"v":5991,"vOk":5991,"firstMiss":null}
  ```
  A copy of a first-delta record now resolves by id and `def`, and a copy of a module record by key. The door keeps
  those Variables for its life. The shape test now also fails on a module that cell-map has and `graphCellMap` lacks:
  it compared only modules on both sides, so it passed with 44 modules missing.
- The shape test and `graph_vs_cell_map` compare at one cut: in the `fulfilled` call of a probe reader whose
  revision equals `graph_door.flushes` with nothing pending, the Runtime is read in the same synchronous step. They
  allow no differences, where the old test allowed 2. `graph_probe.at` waits on the values the probe receives, not on a
  5 ms timer.
- New tests: `test_graph_reader_resolves_the_revision_it_holds`, `test_graph_readded_variable_resolves`.

```
graph 9/9 (two runs)  meta 5/5  sse 25 + 1 skip  lp 11/11  ssviz 22/22
full: 474 pass / 26 fail / 1 timed out; outside the baseline only the two breakout tests and test_ui_button_by_text
```

2026-12-03, found by the fresh review: redefining an input of `graph` made the store again from the boot delta, and
the door never resends a module it has sent, so the store lost every module created since boot (the reviewer saw
`graphMods 103 -> 57`, `rev 1042 -> 1`). From-scratch consistency is the point of this work, so it is fixed:
- A new unchecked cell, `graph_seed`, takes a snapshot of every module the Runtime holds now. It reads graph's other
  inputs, so the same compute that makes the store again takes a fresh snapshot. A getter on the door, or a function
  input, does not work: a function cannot cross the checked boundary.
- A revision's number is the door's flush count (`Delta.rev`), so `rev === graph_door.flushes` holds after a remake;
  `applyDelta` ignores a delta the store already has.
- Measured once on a copy, redefining `emptyGraph` with its own definition:
  `before rev 231, 119 mods; after rev 234 = flushes 234, 116 of 116 live modules, moduleList 116, graphCellMap 116`.
  The test `test_graph_seed_is_the_runtime_now` checks a plain snapshot. It does not remake the live store, because
  that gives every module a new record under the tests that run beside it.
- A dead end on the way: a test that redefined `emptyGraph` with a wrapper function dropped the SoundScript mark from
  the definition. The checker then refused `graph` ("emptyGraph is a cell in another language"). Redefine with the
  variable's own `_definition`.

After the remake fix, on the real notebook: graph 10/10 (two runs), meta 5/5, sse 25 + 1 skip, lp 11/11, ssviz 22/22;
full suite 477 pass / 25 fail / 1 timed out, and outside the baseline only the two breakout tests (the sweep race; see below).

Was on a timer until 2026-12-03 evening (see "Editor and visualizer redesign" below, which removed both): tests in
soundscript-meta and ss-lopepage's `tick`; and ss-lopepage's `getPane` looked a module up by key against the door's
latest state.
- Gap 8 for the model: a checked input copies a foreign value, so identity (the cheapest equality, and what a
  WeakMap keys on) does not survive the boundary. The same object reached through an action argument keeps it.


## What the model is missing (found 2026-12-03 by the three rewrites)

Each item is a place where a rewrite would have needed a poll, a scan or an unchecked shell. Split on Tom's question
(2026-12-03): the metaprogramming items are this experiment's to fix; the core-language items went to the language
session, and its answers are below.

### Metaprogramming model (fixed 2026-12-03, in ss-graph)

Each now has a reader in ss-graph and a test there; the graph suite is 14 of 14 (bun, 2026-12-03).

| gap | now | test |
|---|---|---|
| 2 caught up | \`graphCaughtUp()\`: a reader module checks, on each revision it is given, that the door is quiet and the revision is its flush count | \`test_graph_caught_up_has_the_last_write\` |
| 4 reverse edges | \`ModRec.reads\` (input key -> records that read it), \`readersIn(g, key, name)\`, \`graphReaders(key, name)\` | \`test_graph_readers_follow_edits\` (includes an import in another module) |
| 5 own module | \`viewof self = thisVariable()\`: the door hooks \`_fulfilled\` of the variables that read \`thisVariable\` (directly or by an import under any name) and sets the view's value before \`self\` runs | \`test_graph_this_variable_names_its_cell\` (imported as \`me\`; self's first value is the record) |
| 6 empty modules | a module loaded by a \`module …\` variable, or listed in \`mains\`, gets a record with no variables, in the flush and in the snapshot | \`test_graph_holds_a_module_with_no_variables\` |

Why \`_fulfilled\` and not \`_value\`: the Runtime defines \`_value\` on each Variable as non-configurable
(\`vendor/observable-runtime/src/variable.js:32\`), so it cannot become an accessor; \`_fulfilled\` is a configurable
prototype method called right after the assignment (\`runtime.js:280-281\`). Only variables that read \`thisVariable\`
are hooked, so the other assignments pay nothing.

Consumers moved: ss-editor's \`nav\` takes its readers from \`graphReaders\` (it read \`_outputs\`, and did not update when a
reader was added) and is built again only when the cell or the reader list changes; ss-editor and ss-visualizer name
their own module with \`thisVariable\` (runtime-sdk's \`thisModule\` scanned); ss-lopepage's test helpers count frames
and wait on \`graphCaughtUp\` (they used a 10 ms \`setTimeout\`). No \`setTimeout\` is left in the four modules.

The ss-lopepage tests' waits (`lpt.until`), first changed to count animation frames, failed 11 of 11 at 0.0 s: in
the harness 1500 frames pass before the page mounts (`capabilities.ts` runs a frame per timer turn). A frame count is
not a wait for an event. `until` now checks again on each event that can change what it reads: a mutation under
`document.body`, `hashchange`, a graph revision (`graphCaughtUp.next()`), a write to `lp2_counts` or `lp2_titleBox`
(both now EventTargets that send `change`). It has no limit of its own; the runner's limit reports a hang.
With no timer, test_lp_9 failed ("5 revisions, 4 module-list runs"). Its wait returned when `lp2_counts.rev` moved,
which the title cell writes. `revisions` is written by the module-list cell, which reads the same revision and can run
after it. The 10 ms timer had hidden that order. The wait now asks for both. lp suite: 11 of 11, twice (bun,
2026-12-03), 17 s.

A fresh review (2026-12-03, BLOCK, 4 findings, all fixed) found what the suites could not: `editor_panel` and `hotbar`
call `nav` with one argument, so the outputs line went blank (now `nav` reads `graphCaughtUp.latest()`, which is not an
input, so no panel is rebuilt per revision; test `test_sse_nav_lists_readers_with_one_argument`); an empty module set in
or deleted from `mains` scheduled no flush (fixed; the empty-module test now covers `mains`); `until` lost its
"never: …" message (it now throws after 20000 events, and `lpt.waiting` names the wait); a comment named a fallback
that does not exist (removed). After the fixes: graph 14, sse 26, lp 11, ssviz 22, meta 5; full suite 484 pass, the
failures the baseline's plus `ui-testing#test_ui_button_by_text` (its 10 s limit, a shared module, not changed).

As written before the fixes:

2. **No "caught up" signal.** A reader cannot tell that the graph holds every Runtime write made so far. ss-editor
   builds `editorGraph.caughtUp()` (door quiet and every flush seen); ss-lopepage's test helpers still wait with a
   10 ms timer (tests only).
4. **No reverse edges.** ss-editor's `nav` reads `_outputs`.
5. **A cell cannot find its own module.** runtime-sdk's `thisModule()` scans `runtime._variables` for a tagged value.
   Tom (2026-12-03): `@variable` syntax would break the hosted Observable platform; a library is the way, if it can be
   made sound. Plan: the same tag, found by the door when the value is assigned.
6. **Modules with no variables are not in the graph.** ss-lopepage's picker lists 115 names against 119.

### Core language (the language session's answers, 2026-12-03)

1. **A late listener misses an earlier event.** ss-lopepage: the boot hash was applied after a newer hash because the
   listener attached after the first event. Its three sync cells (`lp2_syncFromUrl`, `lp2_syncModules`,
   `lp2_titleSync`) are JS shells that call actions directly. Trace: `tools/soundscript/meta/redo/work-page/tmp/dbg-report.json`.
   Not asked yet.
3. **A checked cell cannot take a `Map` from JavaScript.** Answer: a gap, queued: `Map`, `ReadonlyMap`, `Set`,
   `ReadonlySet` become boundary types, copied frozen, keys primitive. **Done** (language session, experiment `1de7a359`,
   lopebooks `8f306ba0`): primitive keys and elements only; an object key is refused with `[boundary-type]`; an equal
   map delivered again gives the previous copy. No meta module uses it yet. A plain import of a SoundScript cell into a
   checked module crosses with no copy (S11.14). No meta reader waits on it: the ones that read cell structure need
   Module and Variable objects, so they stay JavaScript.
7. **An equal value reruns its readers.** Answer: the rule (S8.4), kept. A cut-off existed and was removed on
   2026-11-19. **My diagnosis of breakout under this number was wrong.** An events cell keeps its generator when its
   inputs are the same (`needsNewGenerator`), so `ticks` rerunning on an equal `over` does not restart the clock. The
   real cause is the sweep race below.
8. **A checked input copies the value, so identity is lost.** Answer: kept for data (S11.5). Carry identity as data,
   an id or key, and look the object up on the JavaScript side. The door already does this (`variableOf` by `id`+`def`,
   `moduleOf` by key).

### The breakout race: a sweep falls between a listener's run and its value (found and fixed 2026-12-03)

Symptom: `test_breakout_listener` and `test_breakout_memo` failed with `playing: 0 clocks pulled` only in the full
suite under load. Passed alone (2 of 2), with each quarter of the other tests (4 runs), and in the full suite on a quiet
machine (75 s). Failed 2 of 2 with 18 CPU-bound loops beside the full suite.

A trace of the test's own copy (`tools/lang-experiment/bun-verify/run-re.ts`, a scratch copy of the runner) showed the
listener attach and then vanish with no error:

```
905ms run onTick
905ms listen() onTick listener#8
915ms frame 11 pull 0 run 0 playing true over false
```

Cause, in the core and runtime, not breakout:

- `onTick`'s run calls `listen()` and returns the listener. The Observable Runtime assigns it to `variable._value` some
  microtasks later.
- `sweep(values)` decides "held" from the values in `runtime._variables`. A new listener is spared at its first sweep
  and released at its second.
- `ss_lifecycle` schedules a sweep after any SoundScript change on the page. With many tests changing modules under
  load, two sweeps land in the window.

Reproduced with no load, every time: two `sweep()` calls right after `onTick`'s definition returns give `pulling 0
running 0` and a world that never changes (`tools/soundscript/meta/redo/work-page/probe9.ts twoSync`).

Rejected first fix: hold a listener until its run is invalidated. The Runtime never resolves a deleted variable's
invalidation, so a variable added and deleted between two `onCodeChange` snapshots (the case the sweep exists for)
would have held its listener forever.

Fix: a cell's current listener is held while a variable with that cell's key exists.
- Runtime `sweep(values, liveKeys = null)`: a candidate listener is held if `liveKeys` has its key.
- Core: new cell `ss_sweep` builds the values and the keys (`<name> in <module name>`) in one pass over
  `runtime._variables`; `ss_lifecycle` calls it.
- Patches: `tools/soundscript/meta/redo/sweepfix/runtime.patch`, `tools/soundscript/meta/redo/sweepfix/core.patch`. Upstream lines: `lite/browser/cells.ts:164`
  (`sweep`) and the core's `ss_lifecycle` in soundscript.html.
- Test: `test_ss_sweep_keeps_a_listener_until_its_variable_goes` (core, gated). It overrides the module's `ss_listen`
  input to sweep twice inside the window, then deletes the listener's variable with no release and checks 3 sweeps
  end it. Against a copy whose `ss_sweep` passes no keys it fails: `after 2 sweeps before the value landed: 0
  listeners, swCount 0`.

The core fix alone did not end the failure: under load the full suite still failed 2 of 2. A trace of every \`sweep\` call
that changed the copy's listener count found one with no keys:

```
1298ms listen() onTick listener#8
1299ms sweep #21 changed listeners 1 -> 0 keys none
```

It came from this experiment's own \`@tomlarkworthy/soundscript-meta\` (\`install\`), which copied \`ss_lifecycle\`'s old
one-argument sweep after each install. It now calls \`ss_sweep\`. After that: breakout-only under load 3 of 3 pass (3 of 3
failed before), and the full suite under load 2 of 2 with both breakout tests passing (478 pass; quiet 479 pass,
including the new test). The two sweep callers are the whole list (searched every module of the notebook for \`.sweep(\`).

Ruled out on the way: a sweep at one point per run (5 placements, all kept the clock), copies sharing the page's
handle (each copy has its own `~` name), the test cell rerunning (one run, no input changed), the generator throwing
(no error line), and a busy main thread inside one process (up to 100 ms a frame).

Fixed the same day: a reorder (`repositionSetElement`, which clears the whole set) gave every module a new record. The
door now sends a module only if its name or its record list changed. `test_graph_reorder_resends_one_module`; with the
skip removed it fails ("7 other modules got a new record").

## Editor and visualizer redesign (2026-12-03 evening)

Tom, 2026-12-03: "you are totally free to redesign the editor and visualizer and anything else in your fork to make it
simpler and sounder (it is known not to be sound)". Method: write the invariants as tests, run them on the current
notebook, change only what fails.

Invariant tests (ss-editor, gated by `sse_tests_enabled`), as first run:

```
test_sse_inv_options_follow_the_cell   afterAdd {c1: "-", added: "c1"}  afterMove {c1: "-"}  revs {add 1, move 1, del 1}
test_sse_inv_rename_is_followed        refreshes 1, transactions 0 (the state was rebuilt, not updated)
test_sse_inv_rename_keeps_a_draft      the draft was replaced by "beta2 = alpha + 1"
test_sse_reorder_by_buttons_and_beside (new strict part) 3 pane syncs with an editor away from its cell
```

Each command is already one graph revision of its module. What failed was identity and placement:

- **Options were keyed by cell name**, and an anonymous cell's name is its index. Adding a cell before one gave the new
  cell its options (`pinned`, which keeps an editor open, and `selected`); the old cell lost them. Now keyed by the
  cell's pid (`optionKey`), with a read of a named cell's old name key for files saved before.
- **A rebuild kept a draft only when the stored text was unchanged.** A rename by another writer changes the stored
  text, so the draft went. Now a rebuild keeps any text that differs from what was last stored for that cell.
- **Editor hosts were placed by a document scan one compute after the pane synced.** `auto_attach` ran
  `document.querySelectorAll(".observablehq")` on each `vizSynced`, so between a pane's sync and that scan a moved
  cell's editor sat elsewhere. Now ss-visualizer has `vizDecorators` (keyed functions `(variable, node) =>
  {el, placed, dispose}`). A pane calls them when it makes a cell's node, places `el` right after the node as a node it
  manages, and disposes it when the cell leaves, in the same sync. `auto_attach` registers `cellEditor` there; it
  registers again only when `cellEditor`'s source changes. A first version registered again on every new closure of
  `cellEditor` (its inputs rerun when a module is added); each time every pane removed every editor and made it again,
  and the strict test saw 17 syncs with editors apart. The one-shot `afterAttach` hooks now run on each pane sync
  (`attach_events`).
- The editor header's outputs were read once when the line was built. Now `readersLeaf` follows each graph revision and
  replaces only its own span when the list of readers changes; the line (and its language picker) is built once.

Not changed, with the reason:
- A pane not shown (lopepage keeps it detached) now has editor hosts for its cells, out of the document. Each is a
  light div until its shell is mounted by an IntersectionObserver.
- The fixture-only test for "a deleted cell's editor closes" was removed: the page path already disposes it
  (`test_sse_*` waits on `!editors.has(v.gamma)`), and the fixture places hosts by hand, as no page does.
- `test_spec_S11_10` (soundscript-spec, the language session's) now skips in every run here, also on the notebook
  copy from before this round (`integ2/nb-review-fixes.html`, 2 of 2 on 2026-12-03 17:04, load average 8-13). It
  polls 10 s against a cold first check of about 11 s in bun (`capabilities.ts:221`). Not a change of this round.

Results (bun, 2026-12-03): sse 29 + 1 skip (layout), ssviz 22, lp 11, graph 14, meta 5; full suite 483 pass, the
failures the baseline's plus `ui-testing#test_ui_button_by_text`. That ui-testing test and 6 others fail the same way
on the original `soundscript.html` (7 of 9 alone, the same module hash `6d50fe977a`), so they are the harness's.

Removed timers: soundscript-meta's tests wait on `meta_route.waitFor` and `ss_language.settle`; ss-lopepage's `until`
wakes on DOM mutations, `hashchange`, graph revisions and `change` events of `lp2_counts`/`lp2_titleBox`, and
`turns()` waits until the page has the door's last flush and then two Runtime compute frames.

### A renamed SoundScript cell keeps its Variable (2026-12-03)

`test_meta_rename_keeps_the_variable` (soundscript-meta), first run:

```
FAIL {"renamed":true,"sameVariable":false,"samePid":false,"oldNameGone":true}
```

A rename gave the cell a new Variable and pid, so its editor and its options (keyed by pid) lost it. Two parts:
- soundscript-meta: a `MetaCell` has an `id` (its first key and the program revision it was added in), kept by `put` and by
  `adopt` (matched by key). `install` keeps each id's key from its last install (`meta_registry.keysOf`); a cell whose id
  had another key, which no cell has now, is compiled against that key's family.
- core (`defineNow`, forked in this notebook): a definition whose name no old variable of the cell has takes an old
  variable that no definition took by name, in order. Patch: `tools/soundscript/meta/redo/sweepfix/core-rename.patch`, for the language session
  with the sweep fix; not sent.

On a copy, then on the notebook: meta 6/6; full suite no new failure or skip.

### Review of the redesign round (2026-12-03), and what was done

Fresh-context review (`/review-notebook`, opus): FIX, 7 findings. All 7 checked against the source.

1. `auto_attach` did not register on a new `vizDecorators` or `editors` (it returned on an equal factory source). Fixed:
   `attachHolder` keeps the registry and `editors`; a new one is registered again, the old registry's entry deleted.
2. Options keyed by pid only: a push or a jumpgate gives every cell a new pid, so all options were lost. Fixed: a named
   cell's options are written under its name too, and read from it when the pid key has none. Anonymous cells keep only
   the pid key; their name is an index.
3. `readersLeaf` ended at the first revision while its pane was detached. Fixed: it updates a detached span, holds it
   with a `WeakRef`, and ends when the span is collected or the variable is deleted.
4. `test_meta_outside_delete` and `test_meta_outside_write_while_install_pending` wait on `meta_route.waitFor`; a lost
   delete gives a TIMEOUT of that test, not its message. Not changed: a message would need a timer. The test's name and
   its comment say what was lost.
5. `test_meta_remove_one_answer` used `ss_language.settle`, which recompiles the module (a second writer). Fixed: it
   waits for install to have the program's current revision (only when it does not yet; `waitFor` resolves only on a
   later install), then `graphCaughtUp()`.
6. Prose that described the old attach path (ss-editor intro, `editor_panel` comments, the "Rename cell" TODO, a stale
   comment line in `lpt`, no `vizDecorators` in ss-visualizer's `why`). Fixed.
7. 10 gated ss-editor tests returned a bare `"skipped"`, which bun-verify counts as a pass. Fixed: `"skipped: run
   ss-editor tests is off"`. The ungated full run now shows them as skips.

The reviewer could not run the lp tests (11 timed out with its hash). Rerun here with
`--hash "$H&lp_tests"`: 11/11, 25 s.

After the fixes (bun, 2026-12-03): graph 14, meta 6, sse 29 + 1 skip (layout), lp 11, ssviz 22; full suite 474 pass,
24 fail, 1 timed out, 73 skipped. The 10 new skips are finding 7; the only failure outside the baseline is
`ui-testing#test_ui_button_by_text` (the harness's, see above). Full output: `redo/integ2/review-fixes-full.txt`.

### Editor state of a deleted cell, and a language pick across modules (2026-12-03, night)

Two invariant tests (ss-editor, gated), first run on a copy:

```
test_sse_inv_deleted_cell_options_do_not_pass_on   {"a":"-","newB":"old b"}
test_sse_inv_language_pick_follows_a_rename        pass alone; in the full sse run 1-6 other tests TIMEOUT
```

- **Options of a deleted cell passed to a new cell with its name.** Finding 2 of the review (options written under a named
  cell's name as well as its pid) made this possible. Now the editor's delete command clears the cell's options under
  both keys (`clearOptions`) and its language pick. A delete by another writer leaves them, as it may be one half of a
  rename.
- **A language pick applied to cells of other modules.** The timeouts were tests whose Shift-Enter was compiled as
  JavaScript (`Assignment to external variable 'beta'`, `Unexpected token (1:7)` on `viewof beta = …`). Bisected on
  copies, two runs each: the delete part alone 2/2 pass, an empty added fixture test 2/2 pass, the language test with or
  without the delete fix 2/2 fail. A log in the compile route showed every fixture's `beta` with the pid `_bo228i`:
  runtime-sdk's `persistentId` sets `pid = contentHash(name + definition)`, so a cell with the same name and source in
  another module has the same pid, and `languageChoice` was keyed by pid alone. A first guess (the fixture's variables have
  no pid, so the key was `undefined`) was wrong: with a pid set, 3 runs still failed 6, 6 and 1 tests.
  Now `languageChoice` and `languageRefusal` are keyed by `languageKey(v)`: the module's graph key and the pid. The test
  checks it with a second module holding the same `beta`.
- Options were not affected: they are keyed by module name, then pid.
- `post-push.ts` stamped `modules/ss-editor.txt` even after a push into a copy, so the next push into the notebook would
  have been refused. It takes `--stamp <cells file>.stamp` now.

After (bun, 2026-12-03): sse 31 + 1 skip (layout), 3 of 3 runs on the copy and 1 on the notebook; full suite 474 pass,
75 skipped (the 2 new gated tests), no failure outside the baseline but `ui-testing#test_ui_button_by_text`.

Not done: `states` (the editor's CodeMirror state per cell) is a `Map` keyed by Variable and never cleared, so it holds a
deleted cell's state until the page is reloaded. A new cell is a new Variable, so nothing passes on; it is memory only.

Review of this part (`/review-notebook`, opus, 2026-12-03): FIX, 3 findings, all fixed.
1. `test_sse_inv_options_follow_the_cell` failed in Chromium in 5 of 6 runs alone (bun: 6 of 6 pass). A cell another writer
   defined has no pid until code gives it one (`persistentId`, lazily); `optionKey` then used the index, which an add
   before it changes. Older than this round (the pre-round file: 4 of 6). Now `optionKey` gives such a cell a random pid
   (not `persistentId`, whose hash is equal for two anonymous cells of equal source in one module). The test deletes
   `c1.pid` before `setOption`, so it no longer depends on timing: with the old `optionKey` it fails
   (`afterAdd.c1: "-"`), with the new one it passes.
2. `languageRefusal`'s comment said `pid ->`. Fixed.
3. `post-push.ts --stamp` with no path threw after it had written the notebook. It checks before now.
Also: `states` is a `WeakMap` (it was only read with `get`/`set`, keyed by Variable), so a deleted cell's state is
no longer held. Not measured: a WeakMap's entries cannot be counted.

After: sse 31 + 1 skip; full suite 474 pass, 75 skipped, the same skips as before, no failure outside the baseline but
`ui-testing#test_ui_button_by_text`.

`pinOnCreate` is still a set of pids alone; it holds only a pid the core made at random for a new cell, until that
cell's editor opens.

## Pushing SoundScript into the editor (2026-12-03, night; Tom: "work in your own world, see how far you can push soundscript and metaprogramming")

### Language picks are SoundScript state

Before: `languageChoice` was a JavaScript `Map` that six places wrote. Both bugs of the round above were in it. Now:
- `ed_langPicks: StateCell<readonly LangPick[]>`, written only by the actions `ed_pickLanguage(key, lang, from)` and
  `ed_dropLanguage(key, from)` (`from` `""` drops any pick, `"picker"` only a picked one). An array, not a `Map`: this
  notebook's forked core gives `[unknown-type] unknown type ReadonlyMap` (the language session's Map/Set fix, lopebooks
  8f306ba0, came after the fork).
- `languageChoice` is now a JavaScript wrapper object over it: `get` reads the handle's committed value (`viewof
  ed_langPicks.value`), `set`/`delete`/`dropIf` call the actions. The cells that use it depend on the handle, not the
  value, so a pick reruns no cell.
- A write commits after the call returns (S6.14). The test measures it: `before: "none"` right after `set`. So no code
  may read its own write at once. Each open editor listens for the handle's `input` event (one per commit) and moves its
  highlighting to the language its text now routes to. The old code moved it only on the editor's own updates, so a pick
  made elsewhere (the new-cell pick of create-cell, another editor) did not reach an open editor until it was typed in.
  `test_sse_inv_open_editor_follows_a_committed_pick` checks the parse tree's top node; with the listener removed it
  times out (control, 1 run).
- `test_sse_inv_language_pick_follows_a_rename` also checks that `dropIf(key, "new")` keeps a picked language. To know
  the drop has committed, the test makes one more write after it and waits for that write's commit.

Results (bun, 2026-12-03): sse 32 + 1 skip; full suite 474 pass, 76 skipped (+1 gated test), no failure outside the
baseline but `ui-testing#test_ui_button_by_text`.

### Language refusals are SoundScript state (2026-12-04)

`languageRefusal` was the last JavaScript `Map` of picker state: the reason a pick was refused, with the text it was
refused for, so a picker built again (the nav is built again whenever a module changes) shows it while the text is the
same. Now `ed_langRefusals: StateCell<readonly LangRefusal[]>`, written only by `ed_refuseLanguage(key, text, message)`
and `ed_clearRefusal(key)`; `languageRefusal` is the same kind of wrapper as `languageChoice`. A deleted cell's refusal
is now cleared with its pick (the Map kept it for the page's life). The picker writes the reason into its own span at
once, so it never reads its own write. `test_sse_language_refusal_is_state` sets, replaces and clears one through the
handle's commits. It has no behavioural control: on the old module it fails only because `ed_langRefusals` does not
exist. sse 33 + 1 skip; the module before the change 32 + 1 skip.

### Cell options are SoundScript state

Before: `viewof options = Inputs.input(json)`, changed in place (`_.set`, `delete`) by `setOption`, `clearOptions`, the
attach-menu cell and test cleanups, each then dispatching `input` by hand. Now:
- `ed_savedOptions` (JavaScript) reads `cell_options.json` into rows; `ed_options: StateCell<readonly CellOpt[]>` starts
  from them (a state cell made from an input, so readers wait for the file as before).
- The only writers are the actions `ed_setOption`, `ed_clearCellOptions` and `ed_clearModuleOptions`. `getOption` reads
  the committed rows (`optionOf`, from the handle).
- `save_options` reads `ed_options` (the value), so it runs once per commit. It writes the file in its old nested form
  and dispatches an editor event `saved`.
- `test_sse_cell_options_round_trip` now states the commit rule: right after `setOption`, `getOption` still gives the old
  value; after the handle's commit it gives the new one; then the saved attachment has it. No app path read an option
  right after writing it (`selected` is read when a later command gathers the selection, `pinned` when an editor mounts).

Results (bun, 2026-12-03): sse 32 + 1 skip; full suite 474 pass, 76 skipped, the same skips, no failure outside the
baseline but `ui-testing#test_ui_button_by_text`.

### Closing the meta layer's spec gaps

12 of the full suite's failures were the meta layer's own (its intro lists them). All 12 are closed (2026-12-04).

**S7_7 (listener order after an edit): a race in the runtime, not in meta.** Unpatched notebook 2/2 fail with
`beats not run first then second: ["second,first"]`, always one value. The core's placer (`setListenerOrder`) found a
listener's cell by value (`v._value === listener`). A listener attaches while its cell runs, before the Runtime stores
the cell's value, so a value delivered in between placed the new listener last. A placement with an unplaced listener
holds for that value only, so the next value was in order again. Now the runtime gives the placer each listener's cell
and module (`listen(l, cell, invalidation, module)` already had them), and the core places by name when the value is
not stored yet. Patched copy 2/2 S7 8/8; full suite on the copy 475 pass, nothing new. Patch for upstream:
`tools/soundscript/meta/redo/sweepfix/listener-place-by-cell.patch` (runtime + core), not sent. The same race exists in the canonical
`soundscript.html`; there the test passes because the lifecycle's timing differs (not measured further).

**S8_8 (draft overlay and rollback).** Meta's `apply` now hands the editor overlay's draft entry to the install that
stores that text, and clears the overlay once stored. Install defines in one transaction like the core's apply:
if a define throws, what it made is deleted and the touched variables get their old definitions back. Then program
adopts the Runtime's cells, so program and Runtime agree (`test_meta_failed_install_puts_program_back`).
Dead end: that test first failed with `n=2` and no throw. I took it for a race in `apply`'s wait
(`revisionOf + 1`) and changed `apply` to wait for its own text. That made 5 S8 tests time out: an edit replaced by a
later edit before install is in no installed program. A log in install showed the real cause.
`ss_language.faults.afterEditDefine` is one slot for the page, and the spec's S8_8 test, running at the same time,
overwrote it. Reverted; meta tests use `meta_registry.faults` (a set of modules).

Full suite (bun, 2026-12-03, load 4-5): 477 pass, 22 fail, 1 timed out, 76 skipped. Gone from the failures:
S7_7, S8_8. Still the meta layer's: S11_17, S12_13, S12_cleanup, the five S12_window tests, the two typed-import tests.

**S11_17 (readers in other modules).** Install now runs the core apply's readers step: a reader whose import
records (`ss_outside`: type key, status) changed is compiled again and defined in the same `defineAll` call
(`others`). Copy 478 pass, nothing new (2026-12-03).

**Typed imports: a change that is not a text change.** `test_ss_typed_import` failed with `a redefined import was not
checked again`. The core's lifecycle hands a managed module's changes to `meta.outside` and returns; meta only diffed
SoundScript texts, so an import made or redefined under unchanged texts was never checked. The core now passes the
change (`meta.outside(module, { variable, previous })`), and meta queues `R.recheck(name)`: the installed program
installed again on the module's chain, readers step included. It fires when a variable that is not SoundScript is
added, deleted or renamed, or an import changes; a JavaScript cell redefined under its name does not (that looped on
install's own writes). Three faults found on the way, in order:

```
930 recheck triggers in one test     an engine's instantiate makes one import per name; each queued an install
  -> one pending recheck per module
427 rechecks over the suite           most changed nothing the cells check against
  -> skip when the module's outside records equal those of its last install: 22 run, 368 skipped
module.value(n) reads                 it makes and deletes an unnamed variable: two triggers per read
  -> unnamed variables are excluded
```

`test_meta_one_writer` asserted that a managed edit is not counted as an apply; `test_ss_typed_import_plain` needs
it counted where the check ran. Meta's apply checks on this thread, so it now counts `apply.main`, and the meta test
asserts two checks on this thread, none in a worker, two installs.

**The S12 "hang" was a fixture at its time limit.** With recheck, all of S12, S7_4 and two `modules` tests timed out
together in 4 of 5 full runs (load 15-min average 8.6), and in none of 9 later runs (load 4.5). Instruments, in order:

1. An install map showed one open install, `~spec-s12-a-user@30`; its only `await` is `defineAll`.
2. Stage marks in `defineAll` written with `console.log` removed the hang (3 runs). Written silently into a
   `globalThis` map they did not.
3. A delay of 6 animation frames at any one `await` of `defineAll` made the group hang every time. Dead end: the
   hang was the delay. The harness stops firing frames; the same delay as `setTimeout(20)` hung nothing.
4. Timing `spec_s12` from its start:

```
base (no recheck)   done 58.8 s, 58.5 s      test limit 60 s
recheck             done 66.7 s, 60.3 s
```

So no deadlock: the fixture ran at the limit before recheck, and recheck moved it past. Where an apply's time went
(one full run, all tests, 2026-12-04):

```
meta apply check   1.4 s in 340 applies
waiting for install 27.8 s
installing          largest module 0.86 s in 25 installs (define 755 ms, readers 37 ms, compile 14 ms)
```

The wait was install being a reactive cell on `program`: each commit waited for a Runtime compute of the whole page,
which in a full run holds every other test. Install now listens for `viewof program`'s `input` event (S6.14) and
starts a run per commit (`R.queued` keeps one per revision). Fixture: 58.5-58.8 s -> 37.2-40.2 s (4 runs).

Two faults this exposed:

- **A JavaScript cell that reads `viewof X` before state `X` is defined blocked `X`.** The Runtime makes an implicit
  placeholder (`_type` 2) for the read name, and the core's `duplicate-cell` rule counted it. The push of the new
  install refused `program` with `viewof program is already defined in this module`. The rule now counts only
  `_type` 1. Patch: `tools/soundscript/meta/redo/sweepfix/duplicate-implicit.patch`. No core test cell yet.
- **An outside write was undone by an install that started before the write was reported.**
  `test_meta_outside_write_while_install_pending` timed out:

  ```
  OWT deleted          rt: ["n"]            twice deleted from the Runtime
  OWT pending resolved rt: ["n","twice"]    the install of n = 5 defined twice again
  MOUT undefined -> twice                   the only change meta.outside saw
  ```

  The lifecycle reports after a Runtime compute; the old install also waited for one, so the report came first by
  luck. `runOne` now compares the Runtime's cells with what the last install left (`R.snap`) before it installs; a
  difference is adopted first, and the adoption's commit starts the install.

Full suite on the notebook (bun, 2026-12-04, load 3.5-5): 481 pass, 19 fail, 1 timed out, 75 skipped. Against the
run before recheck: gone `test_ss_typed_import`, `test_ss_typed_import_plain`; new
`@tomlarkworthy/modules#test_reflectsTitleUpdate` (`initial title not detected`). That test polls for 3 s with
`setTimeout` in its own `new Runtime()`; alone it passes 2/2, in the full suite it now overlaps the S12 fixture's
work, which runs earlier. It is an elapsed-time check in a shared module, not changed here. Still the meta layer's:
S12_13, S12_cleanup and the five S12_window tests (`no value came back`).

**Review round 3 (fresh agent, 2026-12-04): BLOCK, 6 findings, all taken.** The intro still listed S7_7, S8_8, S11_17 and
the typed-import tests as missing, and named one fork of the core where there are four changes across core and
runtime: both rewritten, with the patch paths. The README's opening count and two relative patch paths: fixed. A
browser-run sentence dated 2026-12-03 did not hold: the reviewer's browser run failed S11_16 (`ss_out is defined more
than once`), which passes under bun in both files (checked 2026-12-04); the intro now says that, and that it was not
run in soundscript.html in a browser. One finding was traced from the source, not run: an outside report made while
an install runs, after a newer commit, took the install's own writes for an edit and reverted the commit.
`test_meta_commit_during_install_is_kept` drives it through a test hook (`meta_registry.hooks`, run after the defines);
without the fix it fails `n is 2, not 3`. While an install runs, `outside` now diffs against the texts it is
installing (`meta_registry.inflight`).

**The S12 group: an edit made before `meta_route` ran.** S12_13, S12_cleanup and the five S12_window tests failed
`no value came back`. The engine instance's check said `[engine-inject] ~spec-s12-13 has no cell n`, and the module
had no `n` at all. A trap on `Variable.prototype.delete` (taken from an existing variable; one made for the trap
changed the timing and hid the fault) caught the deletion with meta's state:

```
TNTRACE false [{"names":["~uxrrnwfn"],"prog":[["~uxrrnwfn",1,"twice"]],"inflight":["~uxrrnwfn"]}]
```

Program revision 1 held `twice` alone, yet the Runtime had `n`. The test runs from boot; its first apply came before
`meta_route` had set `ss_language.route.of`, so the core's apply defined `n`. The second apply was routed; meta took
the module as new, program held that one cell, and install deleted `n`. Now `apply` and `remove` adopt the Runtime's
SoundScript cells, in the same commit as the edit, when meta has not seen the module
(`test_meta_first_edit_keeps_cells_meta_did_not_see`; control without it: `program lost n: ["twice"]`). S12 on a copy
20/20.

Full suite on the notebook (bun, 2026-12-04): 490 pass, 12 fail, 1 timed out. soundscript.html in the same session:
487 pass, 11 fail, 1 timed out. The failures are the same tests (cell-map x2, editable-md, runtime-sdk persistentId,
seven ui-testing, tests example), except `@tomlarkworthy/modules#test_reflectsTitleUpdate`, the elapsed-time check
above, which fails only here.

**Review round 4 (fresh agent, 2026-12-04): BLOCK, 3 findings, all taken.** The intro said every gap passes without
naming `test_reflectsTitleUpdate`: named. Two more relative patch paths (lines that round 3's "fixed" did not cover):
made full. One traced from the source, not run: `installOne` cleared `R.inflight` before its caller set `R.snap`, so an
outside report in that microtask diffed against the old snapshot. `runOne` and `R.recheck` now clear it in the same
step as they set the snapshot. Not reached by a test; the existing hook runs before the clear in both versions.

**cell-map: two imports made in code.** Both notebooks failed `test_cell_map_covers_all_runtime_variables` and
`test_no_unresolved_glue_anywhere`; here with `main missing runtimeGraph` and `main missing forwardEdit`. Both were
imports made with `module.import()` in modules that live as long as the page: `graphCaughtUp`'s private module
(ss-graph) and the core's kernel module (`ss_engineServices`). cell-map attributes the compiled import shape (a
`module X` variable, then `define(name, ["module X", "@variable"], (_, v) => v.import(name, _))`); both now use it.
Full suite on a copy and on the notebook (2026-12-04): 492 pass, 10 fail, 1 timed out; the two cell-map tests pass.
Core change: `tools/soundscript/meta/redo/sweepfix/km-import-shape.py`. soundscript.html still fails them (it has the same
kernel module and other test-made modules).


**The duplicate rule, tested (2026-12-04).** `test_meta_core_duplicate_rule_skips_placeholders` reads `viewof later`
before any cell defines it (an implicit variable, `_type` 2), then checks a state cell `later`: stored. It defines
`viewof twin` twice in JavaScript (the duplicate marker, `_type` 3), then checks a state cell `twin`: refused. A plain
name does not reach the rule (the lint renames it to `<name> (2)` first), so the test uses handles. Controls on a copy:
with the original rule (`there && !own.has(there)`) the placeholder half fails; with `_type === 1` the duplicate half
fails (`a duplicated handle was stored`).

**Cross-chain reader writes, measured (bun, 2026-12-04).** A counter in `installOne` over a full run: 4 reader writes,
none into a module whose own install was running. No change made on that count.

**An install loop in Chromium.** `lope-browser-runner --run-tests` never reached `networkidle`. Sampling
`meta_registry` every 10 s (`tools/soundscript/meta/redo/integ2/browser-meta-counters.ts`) found it:

```
t=30s {"installs":1046,"adopted":1400,"detail":[{"n":"~pixqvbtn","rev":580,...
t=40s {"installs":1372,"adopted":1889,"detail":[{"n":"~pixqvbtn","rev":904,...
```

Two-cell test modules at revision 900 and rising. Logging each put of `outside` showed reports made during an install,
before its defines, adopting the text the Runtime still held as an outside edit:

```
MLOOP ~dk7qsyh0 outside put a const a = () => 1; base const a = () => 9; prog const a = () => 9; inflight true
```

Review round 3 had made the base the texts in flight, which fixed a commit lost during an install but called the old
text, still in the Runtime before the defines, an edit. Each such put made a new revision, whose install drew another
report. Now a text equal to either the last install's (`snap`) or the one in flight is not an edit, and a key is
deleted from outside only when the last install left it and the one in flight keeps it.
`test_meta_report_before_the_defines_is_not_an_edit` reports through a hook run before the defines
(`meta_registry.hooks` with `{ before }`); with the round-3 base it fails `n is 1, not 2`. After the fix the counters
stop at 436 installs by t=50 s and stay there.

**S11_16 in Chromium: `ss_out is defined more than once`.** The core's `importInputs` finds the runtime imports a
module lacks, awaits `realize`, then defines them. Two overlapping calls on one module (A, B, C import each other)
both found `ss_out` missing before the await. It now checks again after the await
(`tools/soundscript/meta/redo/sweepfix/import-inputs-recheck.py`). Chromium runs: failed in the reviewer's run and in
`browser-fix.json`, passed in `browser-ii.json` with the patch. Bun never showed it.

Dead end: holding each managed reader on its own chain while another module's install writes it (a `busy` set and a
`holds` map, rechecking a held reader later). It did not fix S11_16, the race being inside one `importInputs` window,
and it broke S12_cleanup in Chromium (`18 variables left`): the deferred rechecks ran on modules their tests had
disposed. Reverted.

**The lp suite timed out under bun on every backup (2026-12-04).** `lp2_page` waited on `apply_theme`, which waited on
`css`, which fetches the theme files from raw.githubusercontent.com. TLS to that host fails in this machine's shell
(`curl: (60) SSL certificate problem`). Run with `NODE_TLS_REJECT_UNAUTHORIZED=0`: 11/11, 26 s. In Chromium with every
http(s) request aborted (`tools/soundscript/meta/redo/integ2/offline-mount.ts`), `#lopepage-2` mounts: the notebook serves
those URLs from its own blocks. A harness effect, not a notebook fault. With `lp_tests`, `sse_tests` and `ssviz_tests`
all on in one run, lp and one ssviz test time out on the shared `ui.serial`; run each flag alone.

Full suite (bun, 2026-12-04, after both fixes): 494 pass, 10 fail, 1 timed out, the same failure set as before. Meta
11/11, sse 32 + 1 skip, lp 11, ssviz 22, graph 14. Chromium: 548 pass, 6 fail, 26 timed out. soundscript.html in
Chromium: 500 pass, 9 fail, 31 timed out. Here and not there: `test_ss_sweep_keeps_a_listener_until_its_variable_goes`
(timed out). It is not in soundscript.html at all, and its body never started: like the 17 other runtime-sdk
`test_ss_*` timeouts it reads `ss_tests_on`, which is `invalidation` (never resolves) until `ss_run_tests` is on.

**Review round 5 (fresh agent, 2026-12-04): BLOCK, 4 findings, all taken.** (1) The intro said the sweep test "passed
there"; it is not in soundscript.html (fixed before the report arrived, reworded again). (2) The fork list left out
`ss_sweep` and the runtime's `sweep(values, liveKeys)`, which `install` imports: added with `core.patch` and
`runtime.patch`. (3) The intro compared results with a newer canonical without saying so: it now says the fork predates
lopebooks `842ffaac` (checked: `ss_scratch` is in `842ffaac`, not in `e797fff9` or the fork). (4) The patch paths are
untracked: the intro says they are local and not committed. Not rerun by the reviewer: the bun figures and the controls.

## Order, dispose and the lint sessions (2026-12-04, after the first commit)

**A new cell goes beside the cell it was made from.** `program`'s order is now the cells' order. `apply` with no own
key and a `cell.variables` (the core's anchor) calls the new action `insert(name, after, key, text)`, which puts the
cell after `after`. `install` anchors a new cell's variables after the nearest earlier cell the Runtime holds.
`test_meta_new_cell_goes_beside`; control (the module before this change): `program a,b,c,d, Runtime a,b,c,d; expected
a,d,b,c`.

A run of new cells is one batch. As separate batches each went right after the anchor, so two inserts coalesced into
one install came out reversed: control `program a,x,y,b, Runtime a,y,x,b`
(`test_meta_new_cells_in_one_install_keep_their_order`, which holds an install with `hooks.before` while two inserts
commit). A new cell before every cell the Runtime holds went last; handled the same day, see below.

**A disposed module leaves `program`.** The dispose branch of `outside` (no normal variable left) calls the new action
`forget(name)`, clears meta's maps for the name, and rejects edits still waiting for an install of it.
`test_meta_disposed_module_leaves_program` (control: timed out) and `test_meta_edit_pending_at_dispose_is_rejected`
(control: `the edit queued behind the dispose ended: installed`).

**An install into a disposed module.** A recheck queued by the deletion of a module's imports ran after its test's
dispose and defined every cell and runtime import again in the dead module. `installOne` now lets go of a module an
install already wrote whose variables are all deleted, at its start and again after the `before` hook, and returns a
marker so `runOne` tells no waiter. `test_meta_recheck_after_dispose_writes_nothing`; control: `the recheck wrote the
disposed module again: ["module @tomlarkworthy/soundscript-runtime","ss_out","a"]`. A dispose during the core's
`realize` inside `defineAll` is not checked.

**cell-map failed when a test came before it, not because of the test.** Adding `test_meta_new_cell_goes_beside` made
both cell-map tests fail, 3 runs of 3; without it, 0 of 1. Variants ruled out `forget` (still failed without it) and
the `cell` argument (still failed with plain applies). Logging every compute of `coverage_failures`, with each module's
name and whether meta holds it, showed two modules that stayed failing to the end in the failing arm only:

```
79 CMFAIL 38491 ~i35205e0 inst false meta false prog false ["Generators","ss_state","ss_ref","ss_on","ss_out","ss_action"]
82 CMFAIL 38434 ~4126759m inst false meta false prog false ["viewof lintNow",null,"showLint",null,"lintOnEngine",null]
```

A trap on `runtime.module` placed inside `ss_lintEngine` (bun-verify does not run a script added to the page) named
their makers: `startWhole` (the whole checks' session, made at the first whole check and kept for the page) and
`observeIn`. Both used bare `module.import()`, which cell-map cannot attribute in a module with no name. When that
session starts depends on the load, so whether cell-map sampled it depended on what ran before.

Tried and dropped for `startWhole`: the compiled import shape with a `module ~from-N` variable, with
`module @tomlarkworthy/soundscript-runtime` as a constant, and with `ss_module`'s loader definition. Each gave
"error building module dependancy map" on module-map's rebuilds (62 to 74 against 30) and broke 4 lp tests (`0 host
renders for one hash change`); `WFAIL` logs showed the session failing (`module … is defined more than once`,
`ss_out is not defined`). A computed compiled import has turned itself into a bare one, so a copy of the lint page's
variables copies whichever state each is in. Kept: each import of the lint page becomes a cell holding the value it has
(`await lp.value(name)`). Those values did not follow an edit of a runtime cell the page cells take (review round 6); fixed
later the same day, see "Lane 1 follows a runtime edit" below. Lane 0 observes the lint page
itself and follows the edit. `observeIn` uses the compiled shape (a `module ~observed` variable); lp passed with that half alone.
Patch: `tools/soundscript/meta/redo/sweepfix/lint-session-import-shape.py`.

Combined copy (2026-12-04): bun 499 pass, 10 fail, 1 timed out (the same failure set as before); meta 16, sse 32 + 1
skip, lp 11, ssviz 22, graph 14. Chromium: 555 pass, 4 fail, 26 timed out; the two cell-map tests, which failed in every
earlier Chromium run here, pass: `test_graph_cells_match_the_old_cell_map` and `test_graph_cell_map_shape`.

**Review round 6 (fresh agent, 2026-12-04): FIX, 5 findings, all taken.** It ran Chromium again (555 / 4 / 26) and read
the patch against the live core. (1) The patch's header said both sessions took the compiled shape; `startWhole` takes
values. Header rewritten; the fourth replacement was a no-op (`b4 = a4`) and is gone; "already" now checks the half
asked for. The script applied to `soundscript-meta.before-importinputs.html` patched it once, then said "already"
twice (all, then `--only=obs`). (2) The core comment said a runtime-cell edit makes lane 1 again; it does not (above).
Comment changed in the core; no restart built, since no test edits a runtime cell. (3) The intro said a module
variable in a nameless module fails; `observeIn` has one and passes. Narrowed to what failed. (4) A new cell that
compiles to no variables set `run` to the last batch, which could be an edited cell's further up: `run` now moves on
only from a new cell that made a batch (no cell text found that compiles to nothing; not tested). (5)
`test_meta_disposed_module_leaves_program` and `test_meta_edit_pending_at_dispose_is_rejected` left their scratch
module when they failed early: both now dispose in `finally`.

**`ss-module.ts push` dropped a module's file attachments (found 2026-12-04).** The push deletes the module and
makes it again, so the new module had no `FileAttachment` builtin and the exporter wrote no attachment preamble.
ss-editor then read `cell_options.json` as undefined: 20 sse tests failed, `undefined is not an object (evaluating
'optionsFile.json')`. Control: pushing the unchanged cells gave the same 20. The push now names the module's
attachments from the notebook's `<module>/<name>` blocks and gives the new module a resolver for them. The map has to be
of the notebook's realm: the exporter finds it by patching that realm's `Map.prototype.get`, and a map made in the
tool's realm gave `map undefined`. No module in the committed notebook had lost its preamble (checked: 19 modules with
attachment blocks, all with one).

**A new cell first (2026-12-04).** `insert(name, "", key, text)` puts the cell first in `program`. The core's
`defineNow` places new variables only after an anchor, so the install anchors a run of new cells that comes before every
held cell on the variable just before the module's first cell in `runtime._variables` (another module's, or an
import's). `test_meta_new_cell_goes_first`; control (program side kept, install change removed): `program z,a,b,
Runtime a,b,z`. Meta 17/17.

First version, dropped: the anchor computed at every install start with `ss_moduleCells(module)` and `family`. The full
suite then failed 7 S12 spec tests at once (`null is not an object (evaluating 'key.startsWith')`, all at 10.8 s): at
that point `ss_moduleCells` met a variable name `ss_keyOf` gives null for. Kept: the anchor is found only when a new cell
does come before every held cell, by a scan for the module's first SoundScript variable (`ss_isSs`), with no key.

**Name identity (2026-12-04).** After a dispose: a managed module's name is `~` plus a random id held in a `WeakMap`
on the module object (`ss_moduleName`, core line 113), so no later module gets a disposed one's name. A first test of a reused name was wrong for this reason: it named both modules in `runtime.mains`, and the core's
apply took them, not meta.

A managed module that is then given a name (`runtime.mains.set`) is the core's from then: `route.of` answers null for
it. Meta kept its `~` entry in `program` and in `meta_registry.modules`, and a recheck queued under the old name could
still run `installOne` on it. Once, with that probe alone, the core's apply of the next edit never returned, and since
the apply queue is shared every other meta test timed out (14 of 18); with another probe before it, it returned. That
hang was not seen again. Now `installOne` lets go of a module whose name is no longer its program entry's (`letGo`,
shared with the dispose branch: the state goes, a waiting edit is rejected, the entry leaves `program`).
`test_meta_module_given_a_name_is_let_go` queues a stale recheck beside the core's apply; control (old install), 2 runs
of 2: `a 5; "~p5jaygms" in program true, in meta_registry.modules true`. The hang is not shown fixed: the control did
not hang. Boot adoption (`begin`) adopts by name only for modules `managed` accepts, so the same reasoning covers it;
not tested.

**Review round 7 (fresh agent, 2026-12-04): FIX, 6 findings; 5 taken, 1 measured below.** (1) A named module was let
go only at a later run under its old name: `route.of`, which the core calls for every change and edit of a module, now
lets go of a module meta holds under a name it no longer has. (2) Named then disposed: `installOne` checked `gone()`
first, and `outside` looked the module up by its new name and let nothing go. `away()` is now checked first.
`test_meta_named_then_disposed_leaves_program`; control (the module before this round): timed out at 30 s. (3)
`runOne`'s outside check could adopt a named module under its new name: it lets go first, and `outside` adopts only a
module `managed` accepts (traced, not tested). (5) The README gave the wrong reason names are not reused (fixed above).
(6) A recheck that let its module go counted as a recheck. (4) The intro's Chromium counts: the reviewer ran Chromium
build 1234 and got 588 tests, 516 / 8 / 64, and 586 / 507 / 9 / 70 on the notebook before this round; the intro's
figures came from build 1200. Rerun recorded below.

**Lane 1 follows a runtime edit (2026-12-04).** `lint-session-import-shape.py` made lane 1's copies of lint-page
imports constants, which an edit of a runtime cell did not reach; the bare imports before it did, so the patch had
made it worse. `tools/soundscript/meta/redo/sweepfix/lane1-follow.py`: `startWhole` observes each copied import in the
lint page (`observeIn`) and defines the session's constant again when the value changes. The cells stay constants,
which cell-map attributes. `test_meta_lane1_follows_a_runtime_edit`, gated (`#meta_lane_tests`), since it redefines a
lint-page import to a `Proxy` of its value (the same behaviour, a new identity) and so makes lane 0 again too. It starts
lane 1 with one whole check (`ss_lintEngine.check({ whole: true, … })`). Control (core without the patch): `lane 1 kept
ss_state as it was at its start`.

Dead end on the way: the test first imported `ss_lintEngine` and `ss_engineServices`. A cell's inputs do not depend on
its gate, so the gated test computed the lint engine at boot. That timed out 5 S12 tests and 5 lp tests, on the copy
with the core patch and on the copy without it alike. Now the test reads both from the core module inside the gated
branch: S12 20/20, lp 11/11, meta 19 + 1 skip.

**Real notebook after round 7 and lane 1 (2026-12-04).** bun full: 503 pass, 10 fail, 1 timed out (the baseline, but
`test_reflectsTitleUpdate` passed and `test_ui_button_by_text` failed: both elapsed-time checks). lp, ssviz and
`meta_lane_tests` runs: no failure outside the baseline but `test_ui_button_by_text`. Two load-dependent failures, both
also on the copy from before this round, so not made by it, and both races not yet found:
- full run with `sse_tests`: 8 sse timeouts in the first run; 43 and 44 timeouts in two more runs, against 43 and 43 on
  the copy before this round (load average 10.4 over 15 min, 4.1 after). sse alone: 33 + 1 skip, twice on each copy.
- Chromium (build 1234; build 1200 was never what ran here, so review 7's build explanation does not hold): the
  morning's 555 / 4 / 26 had S12 20 of 20 passing. In the evening the same file (`before-review6fix.html`) gave 538 /
  7 / 40, S12 14 of 20 timed out; the current notebook gave 530 / 10 / 50, S12 20 of 20 timed out.

### The two timeout races were not hangs (2026-12-04, night)

**Chromium S12.** A trace of the core's page-wide apply queue (`tools/soundscript/meta/redo/integ2/nb-trace.html`, logs
`APPLYQ`, `TRM`, `DA`, `RZ`) showed one apply that never ended. Its last log line was the last line of the whole run,
and all 341 `realize` calls settled. `lope-browser-runner.ts` starts all 590 tests at once with one limit per test, and the
core applies one edit at a time for the whole page, so the tests whose applies are at the end of that queue reach the
limit. The runner then closes the page, with an apply still running. Control: the same run with `--test-timeout 300000`
passed S12 20 of 20 (S12 had timed out 14 to 20 of 20 at 60 s). `tools/soundscript/meta/redo/integ2/stall-probe.ts`
pauses a stalled page over CDP and prints its stack. Every sample was in `@tomlarkworthy/observablejs-toolchain`'s
`roundtripped` (it decompiles 5,113 cells once; 1.1 s). That is a one-time cost, not a loop, and it ends long before the 60 s limit, so it does not explain a test that runs out of time.

The 24 core and tutorial tests that still time out at 300 s are gated (`ss_tests_on`, `tests_on`). A gate that is off
gives `invalidation`, so such a test stays pending; bun-verify reports it as skipped.

**bun full run with `sse_tests`.** The other SoundScript session found the cause (lopecode-dev 805d6de5, branch
`soundscript-experiment`): `bun-verify/run.ts` ended its boot wait when the lint port was idle, before the first lint
request was queued, so tests could start before the checker's record existed. With that fix and `--timeout 180000`
(the Mac is in Low Power Mode; a cold check of the checker takes 33 s, 11 s on 2026-12-02): full + `sse_tests` 521 /
12 / 1 twice, all baseline; the 43 sse timeouts are gone.

### Dispose inside the core's defineAll (2026-12-04, night)

The 300 s Chromium run showed a real defect that the 60 s limit hid: `test_spec_S12_cleanup` and the five window tests
found `5 variables left (inst, module @tomlarkworthy/soundscript-runtime, @variable, ss_rejected, ss_release)`. These
are what a meta install defines, without the `hereEngine` import that `spec_engines`' `use` makes. So an install of
the `-clash` module defined its cells after `X.dispose()`: `installOne` checked `away()` and `gone()` before `defineAll`,
not across its awaits (`importInputs`, `realize`).

`tools/soundscript/meta/redo/sweepfix/define-all-live.py` (core): `defineAll` and `importInputs` ask the transaction's
`live()` after each await and before any variable is made. `defineAll` gives `null` when it says no. Meta supplies
`live` (`!away() && !gone()`; `gone()` also holds for a module that had variables when the install started and has none now, so a dispose during a first install, before any `R.snap`, is seen too), deletes what was made before the first await, and lets the module go or reports it
outside. `test_meta_dispose_inside_define_all_defines_nothing` disposes the module at the core's check point (hook
`during`), on a later install and on a first one. Review round 8 found the first-install case: `gone()` read `R.snap`, which a
first install does not have yet. Control (the old `gone()`): `first install: 5 variables defined after the dispose:
module @tomlarkworthy/soundscript-runtime, ss_state, ss_ref, viewof c, c`. A first version of the test disposed the
module before it counted what was left, so that control passed; the count now comes first. Control (meta change, core without the patch): `the core did not ask the install's live()`. That control
shows only that the check point exists; the S12 runs below are the evidence for the race.

Results: Chromium at 300 s, S12 20 of 20 including cleanup (before: 6 failures, `5 variables left`). One
`test_spec_S11_10` failure in that run did not repeat: S11 in bun gave 25 + 1 skip twice on the fixed copy and twice
on the notebook before the fix. bun full at 180 s: 502 / 12 / 1 against 501 / 12 / 1 before the fix, the same
baseline set.

### The core's settle was a second writer of a managed module (2026-12-05)

`recompileNow` did not ask `route.of`. `settle` reaches the modules that import from a changed module
(`consumersOf`) and the cells on the page that instantiate it (`instantiatorsOf`, the S12 gate). For a module that meta
manages, the core compiled and defined its cells beside `install`.
`test_meta_core_settle_leaves_a_managed_module_alone` makes a managed module import `k` from a named module and
edits `k`. Control (core without the patch): `the core compiled the managed module 1 times; d 3`. Only the compile
count catches the defect: `d` follows `k` through the Runtime import either way, so its check confirms the setup only.

`tools/soundscript/meta/redo/sweepfix/recompile-managed.py` (core): `recompileNow` counts a managed module as skipped and
waits for `meta.recheck(module)`. Three steps were needed. `test_spec_S12_window_outside_here` and `_worker` found all three:
1. `R.recheck` skipped a module whose outside records had not changed. A change to one of the module's own
   JavaScript cells (`raw` in `test_spec_S12_window_outside_*`) is not in those records, so the module was never compiled
   again and `ln` was never rejected. A recheck the core asks for is forced.
2. The core held a recompile's edit from the engines (`holdsHere` applies only with `tx === null`). Install passes a
   transaction. A forced recheck marks it `recompile`, and `defineAll` holds it the same way.
3. `ss_sent`'s gate sends an instantiated module's edit when `settle` of each instantiator ends. `recompileNow`
   returned before meta's recheck had run, so the engine got the new `out` while `ln` was still compiled ok
   (`the instance computed [{"out":{"value":30}}]`). `recompileNow` now waits for the recheck. This cannot deadlock:
   install does not wait for the core's queue.

Also: when `defineAll` throws, `installOne`'s catch puts the old variables back only while `alive()` holds. Before,
a module disposed while the install ran got its old variables back.
`test_meta_failed_install_after_dispose_puts_nothing_back` disposes the module in the fault check that runs after
the first batch is defined. Control (the old catch): `1 variables put back after the dispose: n`.

Read and left as they are: `core-now.js:974` (`ss_instance`) makes its module after its `realize`. `:851` (lint watch)
makes its module just before its `realize`, but no map or registry holds it, so nothing can dispose it while it waits. The core's own apply (`defineAll` at line 1579) has no `live`, but
it writes only named modules, and nothing on the page disposes a named module. The hang seen once with a named module:
every waiter is answered by `tell` or rejected by `letGo`, and a dispose reaches `letGo` through `outside`. No path
leaves a waiter unanswered.

### An editor shown alone was empty; lp_9 counted other tests' modules (2026-12-05)

**ss-editor.** `cellEditor` made its shell only when a pane's attach called `placed()`. A cell that shows
`cellEditor(v)` by itself (ss-editor's own example, `cellEditor(title_variable, { pinned: true })`) got an empty host:
in Chromium it was in the document with 0 children and 0 px high (`tools/soundscript/meta/redo/integ2/title-editor-probe.ts`).
Another session found the same defect in its editor-5 fork through annotate's pencil editor. Now `cellEditor` mounts at once
unless it is called with `lazy: true`, which `auto_attach` passes. After: 1 child, 705 px high.
`test_sse_cell_editor_mounts_unless_lazy` waits with `editorWhen` for the shell of `cellEditor(v)` and checks that a lazy
host has none. Control (no mount at once): the test times out, as no shell is made and no editor event comes. A timeout
is a weak failure, but it is the absence the test is about. A first version waited with a `MutationObserver` on the host;
in bun it never fired, and the test timed out with the fix too.

**ss-lopepage.** In full bun runs `test_lp_9_counts_per_graph_revision` (and `test_lp_10`, which waits for it) failed in
4 of 5 full runs before the fix (3 timed out, 1 failed with `1 lp_modules writes`), on the notebook with and without the
ss-editor change. Filtered,
it passed. It counted `lp_modules` writes for the whole page and waited for `moduleWrites === w0 + 1`. Other tests add
named modules meanwhile (`runtime.mains.set` in the meta and S12 tests), so the count went past `w0 + 1` and the wait
never ended. Now `lp2_add_module_sync` records the names it wrote (`lp2_counts.names`), and the test counts only the
writes that add or remove its own module, and writes of an unchanged list. It also adds and removes a second module
during its turns, so the run itself exercises the case. Graph revisions are page-wide too: the test checks at most one
module-list run for each revision and at least 5 runs (one per turn). A first version asked for exactly one run per
revision; in 1 of 6 full runs it failed with "9 revisions, 7 module-list runs", as revisions that come before one
Runtime compute share one run of the module-list cell. Control (the old counting with the second module): the
test times out every run.

Results on the notebook: bun full with `sse_tests`, `lp_tests` and `ssviz_tests`: 545 / 9 / 1, the baseline. The command
(bun-verify from a worktree at 0364f388, which has the boot-wait fix; the lp tests need this view in the hash):

```
H='#view=S100(@tomlarkworthy/soundscript-meta,@tomlarkworthy/soundscript,@tomlarkworthy/soundscript-spec)'
NODE_TLS_REJECT_UNAUTHORIZED=0 bun <worktree>/tools/lang-experiment/bun-verify/run.ts $PWD/lopebooks/notebooks/soundscript-meta.html \
  --all --timeout 180000 --hash "$H&sse_tests&lp_tests&ssviz_tests"
```

Review of this part found two more page-wide counts in lp_9, both fixed: a write that keeps the sorted names but changes
a key or the Runtime order was taken as a write of an unchanged list (the test now compares the written list,
`lp2_counts.list`, name and key in Runtime order), and its `caughtUp` did not wait for the module-list cell
(`c.listRev`), so `runs` could be read one behind `revs`. With the fix,
on a copy, 5 full runs gave no lp_9 failure.

Two races were seen in full runs only. Both are found: the first in the meta layer (next section), the second in the
harness:
- `test_lp_8_one_render_per_layout_change` failed in 1 of 8 full runs with `0 host renders for one hash change` (the
  three lp tests that wait for it failed with it), and in none of the 12 full runs after. The layout did change. The
  test counts renders with a `MutationObserver` on the host. happy-dom 20.8.4, the DOM of the bun runs, holds an
  observer's report function only by a `WeakRef` (`MutationObserverListener`), so after a garbage collection the
  observer gets no records. With `Bun.gc(true)` between two `appendChild` calls, `takeRecords` gives 1 record, then 0.
  Chromium does not have this fault (not run in Chromium; the DOM standard keeps an observer while it observes).
  Fix, in bun-verify: the capability `mutation-observers-past-gc` keeps the report function on the listener object
  that the node holds (worktree branch `bun-verify-mo-gc`, not on `soundscript-experiment`). Control, with a full GC
  every 50 ms (`run.ts --filter test_lp --gc 50`, `&lp_tests` in the hash): without the capability `test_lp_8` failed
  with the same message in 4 of 8 runs, with it in 0 of 8. Full runs on the notebook of lopebooks `5c652f6d`: 546 / 9 / 1
  in 4 runs without the capability and in 4 runs with it, the same 9 failures and 1 timeout. 546 is the baseline 545
  above plus `test_meta_delete_then_apply_again`, added in the next section.
  Not run again: the first version of `test_sse_cell_editor_mounts_unless_lazy` above, whose `MutationObserver` never
  fired in bun.

### A late outside report dropped the edit made after it (2026-12-05)

`test_spec_S12_10` failed with `null is not an object (evaluating 'key.startsWith')` in 4 of 20 full runs (the 6 S12
tests that wait for it failed with it). The test does a raw `ln.delete()` on a module that meta manages, then applies
`ln` again as a new cell.

1. The raw delete reaches `meta_route.outside` later: through `meta_watch` on the next graph revision, or through the
   core's `ss_lifecycle`. Until then, `program` still has `ln`.
2. `apply` puts `ln` with no old key, so `program` has two cells `ln`.
3. The late report diffs the Runtime (no `ln`) against the last install (`ln`) and `program` (`ln`). It takes `ln` as
   deleted from outside and drops it, which removes both cells.
4. The install leaves no `ln`. `apply`'s `waitFor` resolves on that install, `family(module, "ln")` is empty, and
   `decompile([])` gives the core's `family` a `null` key.

Fix: `apply` and `remove` call `outside(module)` before their edit. A write not yet reported then goes into `program`
before the edit, and `outside` records the Runtime as its base (`R.snap`), so the late report finds no difference. A module that `begin` adopts in the same call is not passed to `outside`: `program`'s committed value does not have
the adopt yet, so `outside` would adopt it again (review).

`test_meta_delete_then_apply_again` does the raw delete and the new apply in one turn, then waits until install has
the program's current revision and the graph has caught up. It checks one cell `twice` in `program` and `twice = 2`.
Control (no fix): it failed with the same `key.startsWith` error.

### Outside writes: the merge rules and the grid that tested them (2026-12-05)

The Runtime takes uncoordinated writes by design: raw `define` and `delete`, other tools, the core. The meta layer is
the opt-in model over that part, so merging an outside write into `program` is its job. Until now holes in the merge
were found one at a time, by load in full runs (the late report above, the restore after a dispose, the settle as a
second writer). `meta_grid` tests the merge case by case instead.

The grid: a module with `n = 1`, `twice = n * 2` and `a = 10` gets an edit through `apply`. An outside write is made at
one moment of that edit:
- writes: delete `a`; redefine `a` (core `defineAll`); add `b`; rename `a` to `c`; a JavaScript variable; move the import `k`
  that a cell `d` reads from a module where `k` is a number to one where it is a string; that import move and the
  redefine of `a` in one turn; the delete of `a` and the add of `b` at one moment;
- moments: idle (written and settled before the edit), before-apply (written, not yet reported), and in the edit's
  install: `before` its defines, `during` the core's `defineAll` (`tx.live`), `after` its defines;
- reports: at once (`outside(module)` after the write), or late (left to `meta_watch` and the lifecycle).

The edit is `n = 2` (independent), or `a = 12` for the two conflict columns (redefine, delete). A case passes
when, once all is settled, program and the Runtime hold the same cells in the same order with the same texts, the
values match, and the edit and the write are both kept. In a conflict, the winner is one of the two writes. When the
write came before the edit (idle, before-apply), the edit wins. For the import change, `d` must be rejected. Settled
is counted in rounds, not time: the graph caught up, install at the program's revision, the module's chain done, the
graph caught up with no new revision.

The first run, before any fix, had 4 columns (delete, redefine, add, JavaScript variable). It failed 3 of them
(delete, redefine, add) in every install-time case with a late report:

```
an outside delete of a: before/late: program keys n,twice,a; program n,twice,a, Runtime n,twice
an outside redefine of a: during/late: a: program const a = () => 10;, Runtime const a = () => 11;
an outside new cell b: after/late: program keys n,twice,a; program n,twice,a, Runtime n,twice,a,b
```

Each rule below was added for a column that failed. Each column passed after its rule was added:

1. **The base is what the install left.** At the end of an install, `R.snap`, the base of the next outside diff, was
   the Runtime at that moment. An outside write made during the install was in it, so a later report found no
   difference and the write was lost. Now the base is the cells the install compiled (`left`, from `installOne`). If
   the Runtime differs from it when the install ends, `outside` runs at once (`synced`).
2. **Two cells never have one key.** With rule 1, an add reported at once was put twice: once by the report, once by
   the sync at the end. The second put read `program`'s committed value, which did not have the first put yet.
   `program` then held `b` twice:
   `after/now: program keys n,twice,a,b,b; program n,twice,a,b,b, Runtime n,twice,a,b`. `withCell` now replaces the
   cell under the key when no cell is under the old key, so one Runtime cell reported twice is one cell in `program`.
   (The core does not replace on a reused name: an edit that takes another cell's name is stored as `<name> (2)` and
   rejected, S1.6.)
3. **`apply` returns the text it stored.** In conflict cases, `apply` returned the outside write's text
   (`apply returned "const a = () => 11;"`) or threw the null key (an outside delete after its defines left `family`
   empty). It now returns `source`. The cell's variables may since belong to a later write, or be gone.
4. **What the cells check against is a sync point too.** An import moved during the install, after the cells were
   compiled, left `d = 2`: `k` pointed at the string module, but `d` was not checked again. No text changed, so no
   diff saw it. `synced` now calls `R.importsMoved`, which asks for a recheck when the module's import records differ
   from what the install compiled against (`importRecs` against `R.seenImports`, rule 7).
5. **A graph revision asks for a recheck.** An import moved while the module was idle was never checked again in the
   grid's settle (`idle/late: settled, before the edit: d after the import moved to a string k: 2`). `meta_watch`
   diffs only texts, and the lifecycle's report comes on no event the settle can wait for. `meta_watch` now also
   calls `R.importsMoved` for each managed module whose graph record changed. With the import records unchanged it
   asks for no recheck (rule 7).
6. **A recheck merges first.** Found by review, not by the grid. With rule 5, a write that changes a text and an import
   in one turn gets a recheck from `meta_watch` that runs before the commit of the text's `put` (the commit is on
   `setTimeout(commit, 0)`, the recheck a microtask on the chain). The recheck then installs the old program, and the
   commit's install puts the write back. The recheck now compares the Runtime with `R.snap`, as `runOne` does, and
   when they differ merges and leaves the install to the commit. The column `test_meta_grid_text_and_import` makes
   such a write. The review expected only an extra install. The control showed a lost write: without the rule, the
   outside redefine of `a` was lost (`a = 10, not 11`) in `idle/late` and `before-apply/late`, in 2 of 2 runs; with
   it, in 0 of 2.
7. **Only the module's own imports ask for a recheck.** `recs` lists every SoundScript module of the page by name and
   key (`o.mod`), for example `["~spec-s12-a","deur0t.wwii0d.c17"]` in the records of a grid module that names no such
   module. With rules 4 and 5 comparing `recs`, each module a test made anywhere asked every managed module for a
   recheck. A change in another module reaches its readers through that module's install (the readers step), so rules
   4 and 5 now compare `importRecs`: the import and unknown entries only. `R.recheck`, which the lifecycle and the
   core's settle call, still compares the full `recs`. Per-module recheck counts in the grid were 0 or 1 a case with
   either comparison, so no measurement here shows a gain; the narrower comparison is what rules 4 and 5 are for.
8. **A recheck waits while an edit is staged.** Found by the second review (2026-12-05), PLAUSIBLE, not measured. Rule
   6 compares the Runtime with `R.snap`, but `outside` moves `R.snap` to the Runtime when it merges. A report followed
   by an import recheck in one turn passed rule 6's check, and the recheck defined the old program for one turn
   before the commit's install put the write back. The settled state was right, so the grid cannot see it.
   `meta_route` now marks a module in `R.staged` when it calls `put`, `drop`, `insert` or `adopt`; `schedule` clears
   the mark at the commit, and a recheck of a marked module does nothing. Every one of those actions makes a new
   revision (`bump`), so each mark is cleared at a commit. A failed recheck now adopts the Runtime, as a failed run
   does; before, a write made during it was in `R.snap` and not in `program`, and the next install deleted it (also
   from the review, not measured).

**The grid runs in every test run, as turns of ui-testing's queue.** With the grid on, four full runs went from
546 / 9 / 1 to 553 / 10 / 1: the 8 grid tests of that time passed, and `test_ui_button_by_text` failed in 4 of 4 with
`ui.serial: scenario still running after 10000ms`. It passed in every earlier run. Rule 7 did not change that (4 of 4
again). With the grid tests returning at once and every rule kept, it passed in 2 of 2; with the grid cases run one
at a time through a queue of the grid's own, it failed in 3 of 3. The cause is ui-testing's `settle`: it waits until
the whole Runtime is idle for two macrotasks, and the grid keeps the Runtime busy for about 40 s, so a scenario that
starts then waits past its 10 s limit. ui-testing is a shared module and is not changed here.

From 2026-12-05 to 2026-12-06 the grid was gated behind `&meta_grid_tests`. The gate is gone: each case now runs as a
turn of ui-testing's own queue (`ui.serial(() => run(...), { timeout: 120000 })`), through its public API. A scenario's
10 s timer starts when its turn starts, and no case runs during a scenario. Full runs with the grid on (2026-12-06):
558 or 559 pass, 9 fail, 1 timed out, the baseline failures, in 3 of 3 runs. Command for the grid alone:

```
H='#view=S100(@tomlarkworthy/soundscript-meta,@tomlarkworthy/soundscript,@tomlarkworthy/soundscript-spec)'
NODE_TLS_REJECT_UNAUTHORIZED=0 bun <worktree>/tools/lang-experiment/bun-verify/run.ts $PWD/lopebooks/notebooks/soundscript-meta.html \
  --all --filter test_meta_grid --timeout 300000 --hash "$H"
```

The baseline failures (9 fail, 1 timed out) are all in shared modules and none is in soundscript-meta (2026-12-06):
- 7 are ui-testing tests:
  - 4 fail in ui-testing's own notebook under bun-verify too, on happy-dom's form inputs (a range reads `NaN`, a
    select `null`): `test_ui_byLabel_on_an_in_memory_form`, `test_ui_scenario_restores_what_it_touched`,
    `test_ui_set_range_awaits_downstream`, `test_ui_text_then_select`. On this page the middle two first wait out the
    10 s limit, because `--all` keeps the Runtime computing.
  - `test_ui_toggle_off_zeroes_total` passes in ui-testing's own notebook under bun-verify and in Chromium on this
    page, and times out on this page under bun-verify, in every full run. Not investigated further.
  - 2 look ui-testing up by name and fail in every notebook where it is not a main
    (`ui: no module "@tomlarkworthy/ui-testing"`): `test_ui_ambiguous_name_asks_for_scope`,
    `test_ui_unknown_cell_is_a_clear_error`. In Chromium (`lope-browser-runner.ts --suite test_ui_`) only these 2 fail.
- `editable-md` (an escape), `runtime-sdk` (`test_persistentId`) and `tests` (`test_tests_example`, a timeout).

The page goes idle in Chromium: `redo/integ2/idle-probe.ts` counted 0 Runtime compute passes in 20 s, 120 s after
boot with the full-run hash.

In a bun-verify run whose hash shows soundscript-meta, all of its cells compute, so the grid tests run at the same
time as each other even with `--filter`. A diagnostic that kept the case's module in a global was overwritten by
whichever case started last: per-module counts need a map keyed by module name.

**In Chromium the grid's settle returned too early.** The second review ran the grid with `lope-browser-runner.ts`
and got a failure bun-verify never showed. Three runs (2026-12-05) failed 3, 2 and 2 of 11 tests, all in the
`during/late` cell, for example:

```
an outside new cell b: during/late: program n,twice,a, Runtime n,twice,a,b; program keys n,twice,a
```

In `during` the write's `defineAll` is not awaited, so it can land after the install has ended (`synced`). Then only
`meta_watch` reports it. The settle waited on `graphCaughtUp()`, which resolves when its own reader gets the
revision. `meta_watch` is another reader, and its merge is a put that commits on `setTimeout`. So the case read
`program` before the merge. `meta_watch` now records the revision it handled (`R.watched`), and the settle waits for
that revision and for the commit of a staged put (`R.staged`), both on events. With that: 11 of 11 in 3 of 3 Chromium
runs. Control, the staged mark (rule 8) without the new settle: 3 failed in 2 of 2 runs, so the settle is the fix.
The write was merged in each case once the settle waited, so it was read early, not lost. A caller outside the grid
that reads `program` right after a raw write has the same window: `meta_route.waitFor` covers an edit, not a report.
For that caller, `meta_route.settled(module)` (2026-12-06) waits for the graph, reports the module to `outside`, and
waits for the staged merge's commit and install. `test_meta_settled_after_a_raw_write` makes a raw redefine of `a`
that the test does not report, with `meta_watch` told to skip the module (`R.unwatched`): `program` has `a = 10` when
read at once and `a = 11` after `settled`. Controls in Chromium (2026-12-06):

```
settled                     a = 11 in program in 8 of 8 runs
graphCaughtUp() alone       a = 10 in program in 3 of 4 runs (the merge staged, not committed)
settled without its report  passed 4 of 4: the core's lifecycle (runtime-sdk _check_for_code_change) merged it first
```

So the wait is what the test shows; the report in `settled` is a fallback for a page where neither `meta_watch` nor the
lifecycle reports, which no test here makes. In the first runs of the `graphCaughtUp()` arm the throwing test showed
as a timeout in `lope-browser-runner.ts`, not as a failure; returned as a value, it read `program const a = () => 10;`.

Results (2026-12-05): 10 grid tests (8 kinds, 2 conflicts), each 5 moments by 2 reports, 100 cases, and
`test_meta_grid_write_during_recheck`, all pass in bun-verify and in Chromium (`lope-browser-runner.ts --run-tests
--suite test_meta_grid --test-timeout 400000`, 11 of 11 in 3 of 3 runs). `tools/tools.js` now reads the `skipped:`
prefix as bun-verify does (state `skipped`, a TAP `# SKIP`); before, `lope-browser-runner.ts` counted a skipped test as
passed (2026-12-06). With the gate gone (2026-12-06), `--filter test_meta` gives 35 pass and 1 skipped (`test_meta_lane1_follows_a_runtime_edit`,
which needs `#meta_lane_tests` in the hash); `--filter test_spec` gives 161 pass.

An outside write during a recheck: `test_meta_grid_write_during_recheck` moves an import (so the program is checked
again and the install has a batch) and redefines `a` in that install's `before` hook, reported late. It passes on a copy
(2026-12-05). Control: with the recheck's end-of-install base put back to the Runtime (`synced(name, null)`), it failed
in 2 of 2 runs with `a: program const a = () => 10;, Runtime const a = () => 10;, value 10`. A forced recheck of an
unchanged program makes no batch, so its install has no moment for a write; that case is not covered.

Not covered: a write to another module that this one's readers
step changes. The conflict rule for install-time moments is "one of the two"; which one wins there depends on the
order of the defines and is not decided here.

### Names and types (2026-12-09)

Tom asked for better names and types. Behaviour is the same except for `whenInstalled`, below. No caller outside this
module used the old names: a grep of `tools/soundscript` and the notebook found only this module, old snapshots in
`redo/`, and the pre-checkout sources `js-cells.js`, `js-defs.txt` and `soundscript-meta.js`. Old -> new:

```
meta_route                    -> meta_layer           (the cell; its calls are listed at its top)
meta_route.outside            -> meta_layer.mergeOutsideWrite
meta_route.remove             -> meta_layer.deleteCell   (the action it calls is removeCell)
meta_route.settled            -> meta_layer.whenSettled
meta_route.waitFor            -> meta_layer.whenInstalled   (resolves at once if installed; see below)
meta_route.managed            -> meta_layer.manages
begin / letGo (inside)        -> claim / release
put(name, old, key, text)     -> editCell(module, key, text) and renameCell(module, from, key, text)
insert / drop / forget        -> insertCell / removeCell / removeModule
adopt / bump                  -> adoptModule / updateModule
MetaCell / MetaText / MetaModule -> ProgramCell / CellSource / ProgramModule
new types                        ModuleName, CellKey, CellId (string aliases); newCellId makes "key@revision"
R.snap                        -> R.base               (the sync base of rule 1)
R.inflight                    -> R.installing
R.seen / R.seenImports / R.keysOf -> R.recsAtInstall / R.importsAtInstall / R.keysAtInstall
R.outside / R.letGo           -> R.mergeOutsideWrite / R.release
R.watched                     -> R.watchedRev
R.faults / R.hooks / R.unwatched -> R.test.faults / R.test.hooks / R.test.unwatched
synced / tell (in install)    -> rebase / notifyWaiters
```

The actions take a module name (`name: ModuleName`); `meta_layer`'s calls that change a cell take a Runtime module.
The API's call is `deleteCell` so that it does not share a name with the action `removeCell`.

`put` did two jobs. With `old` equal to `key` or `""` it edited or added a cell; with another `old` it renamed one.
These are now two actions. The core still calls `route.of(module)` and reads `{owns, apply, outside, recheck}`;
`meta_layer` builds that object from its own calls, so the core patches did not change.

A call that takes a Runtime module (`apply`, `deleteCell`, `mergeOutsideWrite`, `whenSettled`, `owns`, `manages`,
`recheck`) differs from one that takes a module name, the key of `program` (`revisionOf`, `whenInstalled`).

`waitFor(name, r)` resolved only at an install that ended after the call. Called for a revision already installed,
it waited for the next install. Six call sites in the tests and meta_grid guarded against that with `if (installed < r)`.
`whenInstalled(name, r)` resolves at once in that case, and its default `r` is the committed revision. One test
depended on the old behaviour without saying so: `test_meta_new_cells_in_one_install_keep_their_order` read
`revisionOf` inside an install hook, before its two inserts committed, then waited for that revision. It failed
after the rename (`program a,b, Runtime a,b; expected a,x,y,b`). It now waits for the revision plus 2.

A failed install still sets `installed` to its revision, and install then adopts the Runtime as a newer revision.
So `installed >= r` does not mean that revision r was installed. The fresh review found that `whenInstalled` resolved
for a failed revision. `R.failed` now keeps each failed revision and its error, and `whenInstalled` rejects with that
error. `test_meta_failed_install_puts_program_back` asks for the failed revision after the adopt and expects the
injected fault. Control, the check removed: `whenInstalled of the failed revision 2: resolved 3` (1 of 1 runs).

Types: the SoundScript cells (`program`, the actions, the types) are checked; `0 SoundScript cells not ok` at push.
`install`, `meta_layer`, `meta_registry` and `meta_watch` are Observable JavaScript, and nothing checks them. The call
list at the top of `meta_layer` documents their signatures; it is not checked.

Checks: bun-verify `--filter test_meta`: before 35 pass, 1 skipped; after the rename 34 pass, 1 fail (the test above);
after its fix, and after the review's fixes, 35 pass, 1 skipped.

### The meta layer's decisions in SoundScript (2026-12-10)

Tom: "see if you can move them to soundscript" (the four Observable JavaScript cells above). Six decisions moved; the
Runtime work did not. Probes, each a cell pushed to `redo/try-probe.html`:

```
probe_module_call (meta_registry: Js) => meta_registry.modules.size
  [no-member] property modules on Js/unknown; narrow it first
probe_define_all (ss_language: Js) => await ss_language.meta.defineAll(...)
  [reserved-name] ss_language is reserved ... rename it
  [no-member] property meta on Js/unknown; narrow it first
probe_call  typeof f === "function" ? f() : ...          [type] object is not callable
probe_variable (install: Variable<unknown>)               [inject-variable] install is not a cell of this module
probe_map   (a: ReadonlyMap<string, string>, ...)         [unknown-type] unknown type ReadonlyMap
probe_map   (a: Map<string, string>, b: Map<...>)         ok
declare function probeDefine(name: string): number /** effect */
  NOT STORED: unsupported top-level statement (TSDeclareFunction)
probe_alias (probe_core: { readonly hosts: (m: number) => boolean })   (probe_core = ss_language, an OJS cell)
  [boundary-type] probe_core: ... cannot cross from another language: it is or holds hosts: a function
probe_fn    (probe_count: (name: string) => number)                   ok; runs, gives 1
probe_async (probe_later: (name: string) => Promise<number>)          ok; runs, gives 6
probe_badfn (probe_bad: (name: string) => number), probe_bad returns {not: "a number"}
  threw: probe_bad(...): expected number, found an object
```

A checked cell in this notebook cannot hold a Runtime module, a Variable of another language, or a record holding a
function, and cannot take a core cell under its own name (every one is named `ss_…`). It can take a function from an
Observable JavaScript cell at a function type, sync or async; the result is checked at run time. So the Runtime work
could move behind such functions over data (a module's name, its cells' texts), one Observable JavaScript cell per
effect. That was not done here: it is the next slice, and it changes the shape of `install` (its chain, defines and
waiters as a set of effect cells). In this round `install`'s defines, its awaits, the waiters' promises and
`meta_registry` stay in JavaScript. Moving `meta_registry` into state cells was not tried: an
action's writes commit once at its end, and `install` and `meta_layer` write `R.staged`, `R.installing` and `R.base`
and read them back in the same turn, which the grid's race tests guard.

What moved, as pure SS cells that `install` and `meta_layer` call (the pattern of `ss-editor`'s `cellChanges`):

| cell | was |
|---|---|
| `textsDiffer(a, b)` | the same comparison written three times (`runOne`, `R.recheck`, `rebase`) |
| `outsideEdits(now, base, inFlight, inProgram)` → `OutsideEdit[]` | the two loops of `mergeOutsideWrite` |
| `renameSources(cells, keyAtInstall, held)` | the rename test in `installOne`'s loop |
| `installSteps(CellState[])` → `InstallStep[]` | the batch grouping in that loop (`run`, `prevVar`; review round 6) |
| `removedKeys(runtimeKeys, cells, from)` | the delete loop after it |
| `modulesToRun(program, installed, queued)` | the two skips in `schedule` |

The checker refused the first `installSteps`: `[mutating-method] write to a number[], which is not Mut` (an array
pushed into a step, then appended to as the open run). A run of new cells is contiguous, up to the next held cell, so
the step is now built whole with `slice`.

A JavaScript caller's arguments are not checked at run time: `textsDiffer(1, 2)` from an Observable JavaScript cell
threw `number is not iterable`, the body's own error, and `outsideEdits(null, …)` threw `null is not an object`.
What is checked is each function's body; the eight calls of the six functions from JavaScript are trusted.

Each cell has a table test (`test_meta_texts_differ`, `test_meta_outside_edits`, `test_meta_rename_sources`,
`test_meta_install_steps`, `test_meta_removed_keys`, `test_meta_modules_to_run`). Control, `redo/try-ctl.html`:
`installSteps` changed to make each new cell its own step gives

```
FAIL test_meta_install_steps: a run of new cells is one step: [{"cells":[1],"after":0},{"cells":[2],"after":0}], expected [{"cells":[1,2,3],"after":0}]
FAIL test_meta_new_cells_in_one_install_keep_their_order: program a,x,y,b, Runtime a,y,x,b; expected a,x,y,b
bun-verify: 39 pass, 2 fail
```

so `install` reaches the SS cell, and the old integration test still guards it.

Size (non-empty lines, code / comment, tests not counted):

```
Observable JavaScript   505 / 180  ->  497 / 171
SoundScript              35 /  17  ->   85 /  42
```

The JavaScript lost 8 lines of code; the SoundScript gained 50. Checked code is 85 of 582 code lines, 15% (6%
before). The gain is that the merge's diff and the install plan are checked and tested alone, not size. The six
tests add 83 lines.

Checks, 2026-12-10: bun-verify `--filter test_meta` 35 pass, 1 skipped before; 41 pass, 1 skipped after (the six new
tests). Chromium (lope-browser-runner, `--suite test_meta`), two runs: 41 passed, 1 skipped each. Full bun run (all suites): 564 pass, 10 fail, 1 timed out, against 559 / 9 / 1
on 2026-12-09: the six new tests, the same nine shared-module failures and the same timeout, and
`@tomlarkworthy/modules#test_reflectsTitleUpdate` failing ("initial title not detected"), the elapsed-time check the
notebook's opening cell records as failing only in the full run (2026-12-04).

### Second round: the merge and the run gate (2026-12-10)

Tom: "we are not expecting shrinkage but easier maintanance, can you keep going. It will also highlight language gaps
in soundscript".

Moved, as checked cells with table tests:

| cell | was |
|---|---|
| `mergePlan(MergeFacts)` → `MergePlan` (`none`, `release`, `adopt`, `defer`, `edits`) | the five exits of `mergeOutsideWrite` |
| `changeNeedsRecheck(variable, previous)` | the lifecycle's recheck rule at the top of `mergeOutsideWrite` |
| `runGate(kind, RunFacts, force)` → `skip`, `skipRecheck`, `release`, `go` | the first lines of `runOne` and of `R.recheck` |

`runOne` and `R.recheck`'s body are now one function, `run(kind, name, force)`, in `install`. Before the merge, their
differences were listed and each is a named branch: the gate (`runGate`); on `GONE` an install returns before the sweep
and a recheck goes on with `left = null`; only an install marks the revision installed, records a failure and tells
the waiters; a recheck counts. A module with no registry entry (`installOne` gives `undefined`) is an install, as
before.

#### Branches no other test guards

Four of the moved branches were broken, one line each, in a copy of the module, and `test_meta` and `test_spec_S`
were run in bun. The first two copies were made before `run` replaced `runOne` and `R.recheck`, so they have two
fewer tests. The other branches (release on dispose, adopt, none, skip, recordsMoved) were not broken in any copy.

```
mergePlan: `return { kind: "defer" }` never reached      test_meta 42 pass, 1 fail (its table test)   test_spec_S 161 pass
changeNeedsRecheck: `return false` first                 test_meta 42 pass, 1 fail (its table test)   test_spec_S 161 pass
runGate: an install never gives "release"                test_meta 44 pass, 1 fail (its table test)   test_spec_S 161 pass
runGate: `f.staged` left out of the skipRecheck test     test_meta 44 pass, 1 fail (its table test)   test_spec_S 161 pass
```

- defer: the new `test_meta_report_before_the_first_install_keeps_the_cell` reports at the install's `before` hook of
  a new module's first install. Without defer the report removed the cell: "program has [], not [n]". It passes with
  defer.
- `runGate`'s release: `installOne`'s `away()` releases the same module a moment later, so nothing observable changes
  without it. Two guards for one case.
- `changeNeedsRecheck` and the staged skip: no test found what they prevent. The core's settle asks for a recheck
  (`force`) of the same changes, which may be why `test_meta_grid_js` passes without the first. Not removed: both have
  dated review findings behind them, and Chromium was not run on these controls.

#### The run itself in SoundScript: tried, not taken

A copy of the module (not committed): `runOnChain(kind, name, force)` as an async SoundScript cell (12 lines) over six Observable
JavaScript effect cells (`meta_run_facts`, `meta_merge_first`, `meta_install_now`, `meta_finish_run`,
`meta_release_named`, `meta_count_recheck_skip`). bun `test_meta` 45 pass, 1 skipped; Chromium `test_meta` twice 45 / 1
skip; Chromium `test_spec_S` 162 pass. Not taken: each effect cell is one line that calls `meta_registry.fx`, a record
`install` fills with its private functions, because a record of functions cannot cross (gap 1) and the effects need
`install`'s closure. The sequence reads well; the indirection around it costs more than the sequence.

#### Language gaps

Measured with `tools/soundscript/meta/probe/gaps.ts <notebook>`, which asks a notebook's own checker, on this notebook
and on canonical `soundscript.html` (lopebooks `39f0d36f`, 2026-12-07).

1. A record of functions cannot cross from another language.
   `[boundary-type] js_record_of_fns: { count: (name: string) => number } cannot cross from another language: it is or holds count: a function`
   (both cores). One function at a function type crosses, its result checked per call (`gave 3`; a wrong result threw
   `probe_bad(...): expected number, found an object` in the notebook; `gaps.ts`'s `p12` prints `js_bad(...): expected
   number, found an object whose prototype is not Object.prototype`, as its object is made in bun's realm). Workaround: one Observable JavaScript cell per effect, and a
   checked cell that lists each as a parameter (`try-orch`: six). Proposed: a record whose members are functions at
   function types crosses, each member wrapped as a single function is. Cost: the boundary check of a record walks its
   members; one more case in `[boundary-type]`.
2. A throw from another language reaches a checked `catch` as a new error that has lost the original.
   `messageOf(e)` gave `"js_throws(...) threw: a Error object"` for `throw new Error("boom")`, and handing `e` to a
   JavaScript function threw `js_sink argument 1: expected data, found a TypeError object` (both cores). Workaround:
   the `catch` that keeps the error stays in JavaScript; `whenInstalled` rejects with the install's own error
   (`test_meta_failed_install_puts_program_back` checks "injected fault"). Proposed: the wrapper keeps the message
   (`threw: boom`), and a caught value can be handed back to the language it came from unchanged. Cost: a value the
   checker may hold and pass but not read, which is the opaque handle Tom approved on 2026-11-21; no statement of
   either spec mentions one.
3. A Runtime module, or a Variable of a cell in another language, cannot be held.
   `[no-member] property size on Js/unknown; narrow it first`; `Variable<T>` is only for a SoundScript cell of the same
   module (`[inject-variable]`). Workaround: modules are passed by name and `meta_registry.modules` maps names to
   modules. Proposed: the same opaque handle as gap 2.
4. The core's cells cannot be inputs: they are all named `ss_…`.
   `[reserved-name] ss_language is reserved: the compiler names what it inserts into a compiled cell ss_… and $ss$…`
   (both cores). Workaround: an Observable JavaScript cell under another name, which then meets gaps 1 and 3.
   Proposed: reserve only the names the compiler inserts, or have the core export its API under names without the
   prefix.
5. A JavaScript caller's arguments to a checked function are not checked: `p10(1)` for `(a: Map<string, string>) =>
   a.size` gave `undefined` (both cores). Workaround: none; the nine calls from `install` and `meta_layer` to eight checked functions are trusted.
   Proposed: check arguments where a checked function crosses out, as results are checked where a function crosses
   in. Cost: one check per call.

Fork only, fixed in canonical: `ReadonlyMap` (`[unknown-type]` here, accepted there) and a function whose result is a
`Map` (`[boundary-type] ... which the boundary does not check` here, accepted there). `declare function` in a cell is
not stored in either (`unsupported top-level statement (TSDeclareFunction)`); S1.7 and S9.3 say a notebook module has
no foreign declarations, so that is the design, not a gap.

Not tried: `meta_registry` in state cells. An action's writes commit once at its end (S6.14), and `install` and
`meta_layer` write `R.staged`, `R.installing` and `R.base` and read them back in the same turn.

Checks, 2026-12-10, on the pushed module: bun `test_meta` 45 pass, 1 skipped; Chromium `test_meta` (`--test-timeout
400000`) twice 45 passed, 1 skipped; Chromium `test_spec_S` 162 pass (on the copy before `test_meta_run_gate` was
added); full bun run 568 pass, 10 fail, 1 timed out, the same eleven shared-module names as the first round's run
(564 / 10 / 1) and the four new tests.

### Rebased on canonical SoundScript (2026-12-10)

Tom: "you should upgrade to latest soundscript though". The notebook's core and runtime were forks of lopebooks
`eaefd7e9` (2026-12-02; the closest of 60 canonical commits, 124 differing lines in the core and 14 in the runtime). It now
has canonical `4f319c99` (2026-12-11, the keyed sweep), with meta's changes carried over. Canonical moved seven times
during the work (`39f0d36f`, `ef8627b8` S11.4, `327f4244` S11.18, `33a15a9b`, `a72c17ad`, `544a15bf`, `4f319c99`), so
the build is a script that can be run again:

```
tools/soundscript/meta/upgrade-2026-12-10/build.sh <canon.html> <out.html>
```

- `upgrade.ts`: the checker, spec, tutorial, breakout, reducer, model and both mandelbrot modules have no meta changes
  and are taken as they are, with every soundscript attachment canonical has (the tutorial's example files were stale:
  `test_examples_check_as_expected` gave `counter: 6 cells, 0 rejected; want 12, 0` in bun-verify until they were taken). The runtime
  is three-way merged with `git merge-file` (clean until `a72c17ad`). The core had 15 conflicts against `39f0d36f`;
  `python3 resolve.py <merged.js> <out.js>` made the first `core.resolved.js`. Canonical's core then
  stayed the same (sha256 of its block) until `a72c17ad`; the resolution on `4f319c99` is described below. `--core` (and `--runtime`, added for
  `4f319c99`) replaces the module rather than merging it, so `upgrade.ts` refuses it when canonical's block does not
  hash to `<resolved>.canon.sha256`. The tutorial now
  imports `@tomlarkworthy/annotate`, which meta lacked (`lope-preflight.ts`: `missing-import`, found by review);
  `upgrade.ts` copies it, and `build.sh` ends with the preflight's `missing-import` lines.
- `build.sh` reads the installed notebook, so its merge base is the canonical that notebook is at: `BASE_REV`, now
  `4f319c99` (the first build used `eaefd7e9`). It is read only for a module with no resolved file. The rebased
  notebook is on lopebooks branch `soundscript-meta-rebase` (c385e25e, not pushed, 2026-12-11) until it is merged;
  lopebooks `main` still has the `eaefd7e9` fork. Until then give `META=` a copy of the branch's notebook. It needs two inputs not tracked on main: `tools/lang-experiment/nb/memo.ts`
  (branch `soundscript-experiment`) and the scratch directory `tools/soundscript/meta/redo/`.
- The 15 conflicts by what `resolve.py` does with each (corrected 2026-12-11; this list first said 12 were reworded
  comments, which a review found false):
  - 1, 2, 5, 6, 11, 12, 13, 15: canonical's lines with meta's added line kept. Canonical had changed the code next to it
    (15: the tests' `$def` lists now use `ss_scratch`).
  - 3, 14: canonical's new signature and input list, with meta's `ss_sweep` added.
  - 4: canonical's `schedule` on `ss_wait.coalesce`, its sweep call replaced by meta's `ss_sweep()`.
  - 7: `importInputs` now records each import it makes in `ss_sent.importing`. Meta's recheck skips an import defined
    meanwhile, so the records go by variable, not by index.
  - 8, 9, 10: canonical moved sending to the engines into `ss_sent` (`holdOf`, `checked`, `sync`). 8 keeps meta's two
    lines, 10 takes canonical's. In 9 the old `holdsHere` term for meta's recheck (`tx.recompile`) became `if (tx !==
    null && !tx.recompile) ss_sent.checked.add(module)`. The language session confirmed the mapping: `holdOf` holds
    `holds(m) && !checked.has(m)`.
- Meta's SoundScript cells and its four SoundScript modules (ss-graph, ss-visualizer, ss-editor, ss-lopepage) are
  pushed again through the new compiler (S11.4 wraps a function-valued cell in `ss_exit`).
- The memos are made for this runtime: `nb/memo.ts --keep-file-ids` (added for this; soundscript-experiment
  `0f7ec0ce`).

What the upgrade needed in meta's own code:

- `ss_language.counts` is gone (only `countsOf(module)` is left): 35 meta tests failed with `undefined is not an object
  (evaluating 'ss_language.counts.apply')` until the two global writes were removed.
- A spec test that names a module (`ss_scratch`'s `name`, the S12 tests' `named`) puts it in the core's `ss_named` now,
  not in `runtime.mains`, under a name that starts with `~`. Meta's `unnamed` read any `~` name as no name, so
  `route.of` gave meta's route for them. `test_spec_S12_window_outside_one_step` then failed in Chromium (`the
  rejecting edit reached an instance with a listener`): 3 of 3 on the build, 0 of 3 on canonical. It also failed 2 or 3
  of 3 with each of these taken out in turn: the stopgap, the listener cells, and the `checked` term. A module in
  `ss_named` is now named: 3 of 3 pass. The spec's tests that name their modules (the S12 window and engine tests) now
  check the core with meta beside it, not meta's route; unnamed `mod` modules are still meta's.
- S11.4 gives a JavaScript caller's arguments to a SoundScript function as deep-frozen copies. ss-graph's
  `readersIn(g, …)` then returned records of the copy, which `graph_door.variableOf` (a WeakMap by record) did not
  know. ss-editor's nav listed no readers: `test_sse_nav_lists_readers_with_one_argument` failed with `outputs line:
  rawSoundScriptObservable JavaScriptJavaScript`. `variableOf` now falls back to the live variable of the record's id
  while its definition matches, and `moduleOf` to the module of the key (`graph-door-copies.py`).

Two defects the move exposed, both canonical's, both handed to the language session:

1. **A sweep ends an engine instance made in the gap.** In a full bun run with meta, `test_spec_S12_8_map`, `9`, `10`,
   `11` and `13` failed with `no value came back`. They passed with meta not booted, with the spec alone, and with
   meta and S12 alone. Full runs of variants:

   ```
   try-up4  as merged                                    S12_8/9/10/11/13 fail; ss_sent idle (waits [], chain false)
   B        placer by value only                         the same five fail
   C        sweep without liveKeys                       the five, S12_12, S7_5, S7_6, test_ss_engine_replaced fail
   D        ss_sweep does nothing                        S12 all pass
   E        held(h) also when owners.has(h)              S12 all pass, 618 pass
   F        E's drops logged                             S12_10: {"dropped":1892,"instDropped":true}
   ```

   F settles it: S12_10's own instance was dropped as an owner before its cell stored it. Meta calls `ss_sweep()`
   after every install, and meta's tests install through the whole run, so a sweep falls in that gap. The core's
   lifecycle sweeps only after its own SoundScript changes. Meta carried E as a stopgap (`runtime-stopgap.ts`, removed
   2026-12-11), which kept every owned handle for ever. Fixed in canonical `a72c17ad` and `4f319c99`: a compiled cell
   names its module (`out.cell(f, name, mode, module)`), and a member handle is held while the run that made its
   instance is the newest run of a live key. `sweep(values, liveKeys)` now throws without the keys; meta's `install`
   calls the core's `ss_sweep`, which passes them. Without the stopgap, on `4f319c99`: no S12 test failed in a full
   bun run, and the core's `test_ss_sweep_*` passed 6 of 6: canonical's 5 and meta's
   `test_ss_sweep_keeps_a_listener_until_its_variable_goes`, kept, which now calls canonical's `ss_sweep`.
2. **S11_10 fails on a cold memo.** In Chromium, `test_spec_S11_10` (`s11_late_twice was not checked again when
   s11_late was renamed`) failed 3 of 3 runs with canonical's memos and meta's runtime. Suite `test_spec_S1`, two runs
   each:

   ```
   I  canonical runtime                    S11_10 pass 2/2
   J  + sweep liveKeys                     S11_10 fail 2/2
   K  + listener cells                     S11_10 fail 2/2
   L  + `void 0;` in sweep, nothing else   S11_10 fail 2/2
   ```

   L moves only the memo stamp. With memos made for the runtime, the spec passed 175/175 twice. bun-verify already
   skips S11_10 for this reason (bun's module text differs from the browser's, so the stamp never matches there).
   The language session took the cold path as a defect to find and kept `tools/soundscript/meta/redo/try-upL.html` (not committed, 6 MB) as its reproduction.

`test_exportModuleJS_every_page_module_loads` (exporter-3) fails with `Identifier '_qi9aew' has already been declared`.
It fails on canonical `39f0d36f` alone too (the language session ran it), so meta inherits it.

`test_spec_S11_17` (`control: the watch saw 2, throws`) failed in 5 of 5 filtered bun runs of the spec with meta booted.
It passed in every full run and in canonical's filtered runs (2 of 2). Probable cause, read from the test and not
instrumented: its control makes S2 and M2 with `X.mod` (unnamed modules, which meta manages), raw-defines `rows`, and
expects the core's glitch (the old `total` gives `NaN` once). Meta merges that outside write and installs both cells in
one step, so the watch sees `2, throws` and no `NaN`. In a full run the merge may come too late to prevent the glitch.
Not changed: the test's control assumes the core's lifecycle.

Moving from `33a15a9b` to `4f319c99` (2026-12-11): the core merge had 3 conflicts and the runtime 2, all in the sweep.
`take-canon.py` takes canonical's side of each, except runtime conflict 1, where `forgetListener` keeps meta's
`listenerObjects.cells` delete and `forgetHandle` takes canonical's `idleOf` delete (`runtime-4f319c99-1.js`).
To do such a move again: build meta on the old canonical, then merge without the resolved files, then resolve:

```
CORE=none RUNTIME=none META=<meta on the old canon> BASE_REV=<old canon> build.sh <new canon.html> <out.html>
                                     # stops at a conflict; leaves <out>.soundscript.js and <out>.soundscript-runtime.js
python3 take-canon.py <out>.soundscript.js core.resolved.js <n> [<k>=<file> ...]
python3 take-canon.py <out>.soundscript-runtime.js runtime.resolved.js <n> [<k>=<file> ...]
                                     # then write each .canon.sha256: sha256 of the new canon's block
```

For `4f319c99` the inputs were `redo/final2.html` (meta on `33a15a9b`, scratch) and `BASE_REV=33a15a9b`, with `3` and
`2 1=runtime-4f319c99-1.js`. Any other meta input gives other conflicts (the build from `a72c17ad` gives 4 and 7), and
the count check fails.
`core.resolved.js` and `runtime.resolved.js` are now meta on `4f319c99`; they differ from canonical by 112 and 7 lines.
`test_examples_check_as_expected` times out in Chromium with or without meta (canonical `33a15a9b`, hash
`S100(@tomlarkworthy/soundscript)`): it waits on the tutorial's `tests_on`.

Checks, 2026-12-11, on the build from `4f319c99` (`final4.html`; the notebook differs from it only in the fork note and
the pids of anonymous and type cells):

```
bun full                      630 pass, 11 fail, 1 timed out   the ten old shared-module names + exporter-3; no S12
bun test_ss_sweep             6 pass
Chromium test_meta, twice     45 passed, 1 skipped
Chromium test_spec, twice     176 passed
preflight                     2 unused-dep, the same as canonical
```

On `33a15a9b` with the stopgap (2026-12-10): bun full 623 / 11 / 1, bun `test_spec` 174 / 1 (S11_17), Chromium spec 176.

Before the upgrade, on the same harness: bun full 568 pass, 10 fail, 1 timed out. The new passes are canonical's new
tests.

### Moved to canonical `2f193bda`, then `9731d1d6`: four fixes taken there (2026-12-11)

The language session put four of meta's core fixes into canonical, in its own form: `593a42aa` (a rename keeps its
Variable; old and new are paired by role, handle or value), `10f7cb8e` (`duplicate-cell` passes over the implicit
placeholder; one helper `defined(module, n)`), `a1795591` (`ss_engineServices.importAs`: the kernel module and the lint
page's observers import in the compiled shape) and `2f193bda` (the runtime gives the placer the keys it keeps; no
`listenerObjects.cells`). It did not take the `importInputs` recheck: in canonical every `defineAll` runs in the one
page-wide queue, and meta's installs call `defineAll` on per-module chains, so the overlap is meta's.

How the core was made. Not the `take-canon.py` path above: meta's copies had to come out first, which a merge cannot do.

```
diff -U0 <4f319c99 core> core.resolved.js(4f319c99)          26 hunks
python3 keep-hunks.py <4f319c99 core> <udiff> <ours.js> 4,5,6,7,12,13,14,15,16,17,20,21,22,23,24,25
git merge-file -p <ours.js> <4f319c99 core> <2f193bda core>   1 conflict (the lint session's observeIn: meta's follow
                                                              kept, canonical's own=true taken)
python3 anchor-live.py <merged.js> core.resolved.js            then sha256 of 2f193bda's block
```

The cores are the blocks of `git show <rev>:notebooks/soundscript.html` (`tools/lope cat`, which adds a newline). The
hunks dropped: 0-3 (import shape, `module ~observed`), 8-11 (placer by cell, `_type 2`), 18-19 (rename). Kept: 4-6 (the
whole checks' session copies its lint-page imports and follows them), 7, 20-23 (`route`, `meta`), 12-17 (`tx.live`, the
`importInputs` recheck, the `checked` term), 24-25 (the kept sweep test). `runtime.resolved.js` is 2f193bda's runtime as
it is: meta's only runtime patch was `listenerObjects.cells`.

Hunks 4-6 were dropped in the first build (final5) and put back. Canonical's whole checks' session still imports the lint
page with a bare `module.import`, which cell-map cannot attribute. Full bun runs:

```
canonical 2f193bda alone      test_cell_map_covers_all_runtime_variables  missing Generators
final5 (4-6 dropped)          the same test                               missing Generators, ss_rejected x2
final6 (4-6 kept)             the same test                               missing ss_rejected x2
```

The `ss_rejected` entries are `ss_scratch`'s `K.mod` (`m.import("rejected", …)`, a bare import) in the modules of the two
listener tests below: they hang, so their `finally` never disposes them. `test_meta_lane1_follows_a_runtime_edit`
(gated, `#meta_lane_tests`) passes on final6.

`test_meta_grid_conflict_delete` failed on final5 (`before/late: program n,twice,a, Runtime a,n,twice`), and on cores
merged onto `593a42aa`, `10f7cb8e` and `a1795591` alike, so `593a42aa` brought it. Its `defineNow` takes a spare only when
`isSs(v)`. A variable deleted by a raw write has no name and no SoundScript definition, so it is no longer reused; the
grid's write passes that deleted variable as its anchor, and `indexOf(anchor) + 1` is 0, so `a` went first. Meta's
earlier `defineNow` reused the deleted variable, which left `a` last. A probe of `defineNow` showed the anchor not in
`runtime._variables` exactly on the failing writes. `anchor-live.py`: new variables are placed after the anchor only while
it is live. All 11 `test_meta_grid` tests pass with it (filtered, final6). Tried first and not kept: passing meta's
install anchor as a function evaluated at define time; the grid still failed, because the bad anchor comes from the
grid's own direct `defineAll`, not from install.

Then `9731d1d6` (canonical's fix of the sweep race below), with the cores as above:

```
git merge-file -p core.resolved.js(2f193bda) <2f193bda core> <9731d1d6 core>   no conflict -> core.resolved.js
runtime.resolved.js = <9731d1d6 runtime>
each .canon.sha256 = sha256 of 9731d1d6's block (what upgrade.ts compares)
```

**The sweep race (canonical's, fixed in `9731d1d6`).** On `2f193bda`, `test_ss_listener_place_follows_its_cell` and
`test_ss_listener_placed_by_its_cell_before_its_value_is_stored` timed out in full and filtered bun runs with meta. They
also timed out with meta out of `mains` and only ss-visualizer booted beside canonical's core. Canonical alone passed them
(filtered, 23 s). The runtime feed, logged:

```
open hid 1438 "ticks in ~listener-keep"; run; make; made
open/made ~sweep-unkeyed#1.x, #2.x          canonical's test_ss_sweep_* (ss_sweep() twice)
sweep; sweep
return 1438; forgetHandle 1438
listen hid 1438 "b in ~listener-keep"; a; z   attached to an ended handle; no value comes
```

`sweep()` held a plain handle only while it was a value (`values.has(h)`). Load-dependent: a slower page put the second
sweep in the gap. The language session took it as a canonical defect. In `9731d1d6` a handle is also held while its key
names a live variable. With meta on `9731d1d6` both tests pass in the full run, and both cell-map tests too: the
`ss_rejected` entries were the hung tests' scratch modules (`ss_scratch`'s `K.mod`, a bare `m.import("rejected", …)`),
which their `finally` never disposed.

**A cell over another language's name under meta (open).** `test_ss_another_languages_cell_is_a_duplicate` (new in
`10f7cb8e`) fails with meta booted: `after a settle j is "j is defined more than once"; $ss$2$j gone`. It passes on the
same build with meta out of `mains`. The test edits an unnamed `mod` module, which meta manages; canonical stores such an
edit as `j (2)` and its recompiles skip it (`heldByOther`). Meta's install compiles every cell, so it defines `j` beside
the JavaScript `j`. The storing rule (`takesOther`) is in canonical since its first commit, so meta on `4f319c99` behaved
the same; only the test is new. Not investigated further.

**`build.sh` stopped without a message (found by review).** The first commit of this move (lopebooks `13ef0abd`) held a
build that had stopped at the meta push: the stamp `modules/soundscript-meta.txt.stamp` was from an older checkout,
`ss-module.ts` printed `refused: … changed since checkout`, and `| grep 'not ok'` hid that line, so `set -e` ended the
script after `upgrade.ts` had written its output. That notebook had the old fork note, the ss-* modules as compiled on
`4f319c99` and the old memos. Its checks passed (they are recorded in `e25e7041`), but it was not the build described
here. The grep now passes `refused`, and the stamp was taken again from the branch notebook (its text differed from the
txt only in this round's edits). The stamp is a local file, not tracked; `build.sh` now stops with a message when it is
missing.

**Three stale modules (found by review).** `soundscript-area`, `soundscript-polyglot` and `soundscript-lint-page` were
canonical `eaefd7e9`'s blocks unchanged (sha256 equal) since the first rebase: `upgrade.ts`'s `TAKE` did not list them.
Canonical's compiled cells now name their module (`ss_out.cell(…, "area", 1, "@tomlarkworthy/soundscript-area")`). They
are now in `TAKE`.

`test_ui_button_by_text` (ui-testing) fails in the full runs with meta and not in the canonical run or the `4f319c99`
run; ui-testing fails 7 tests in all of them. Not investigated. The 11 `test_lp_*` (ss-lopepage) time out in the full
runs; they time out filtered on `final4` (4f319c99) too. The `4f319c99` full run skipped 61 tests and these skipped 41,
so the lp tests likely did not run there.

Checks, 2026-12-11. The committed notebook is `final9.html`; it differs from `final8.html` only in the fork note's text
(review 2: "six" sweep tests, the lint page named).

```
bun full, final8              650 pass, 13 fail, 12 timed out
bun full, canonical 9731d1d6  535 pass, 11 fail,  1 timed out   same failures as 2f193bda alone (534 / 11 / 1)
Chromium test_meta, final8 twice, final9 once   45 passed, 1 skipped
Chromium test_spec, final8 twice                176 passed
```

Beyond canonical 9731d1d6's failures: the duplicate test, `test_ui_button_by_text`, `test_reflectsTitleUpdate` (the
elapsed-time check, 2026-12-04) and the 11 lp timeouts. Canonical's cell-map coverage failure (`Generators`) does not
occur with meta (the copied imports of hunks 4-6).

### Moved to canonical `c85942c1`, then `78499779`: the lint-session copy out (2026-12-11)

Canonical moved three commits past `9731d1d6` (`e2652a81` test waits count a frame only while the
queue is idle; `913011c0` `sweep(values, liveKeys, eventKeys)`; `c85942c1` the whole checks' session imports with
`importAs`), then `78499779` (four listener tests make `ticks` in the compiled shape). The runtime changed only at
`913011c0` and is canonical's as it is.

```
git merge-file -p core.resolved.js(9731d1d6) <9731d1d6 core> <c85942c1 core>   2 conflicts
git merge-file -p <that> <c85942c1 core> <78499779 core>                       0 conflicts
```

- `startWhole`: canonical's whole. Meta's hunks 4-6 (each lint-page import copied as a value, lane 1 follows the copies)
  are gone; `importAs` makes a real import, which cell-map attributes and which follows an edit itself. The fork note
  bullet for `lint-session-import-shape.py` / `lane1-follow.py` is removed.
- The `ss_language` export line: meta's `route`, `meta` kept beside canonical's `busy()`.
- Meta calls no `sweep` directly, only canonical's `ss_sweep`, so `eventKeys` came with the merge.

Meta's core differs from canonical's by 68 diff lines (79 on `9731d1d6`): hunks 7, 12-17, 20-25 and anchor-live.

The previous section's cell-map `Generators` failure (canonical alone, avoided by meta's hunks 4-6) is fixed in canonical:
`c85942c1`'s `startWhole` does not copy an implicit variable, and canonical `c85942c1` alone passes both cell-map tests
(`check10-canon.log`). Meta on `78499779` passes them too, without hunks 4-6.

**On `c85942c1`, two listener tests hung under meta and not alone.** `test_ss_listener_place_follows_its_cell` and
`test_ss_listener_placed_by_its_cell_before_its_value_is_stored` timed out at 400 s (final10); `test_ssviz_viewof_renders_one_node_holding_the_view` failed (ui.serial scenario still running after
30000ms; it passed on final8 and final11, not investigated); cell-map then failed on
`ss_rejected` in their scratch modules. Their `ticks` was a JavaScript cell calling `soundscript.events` with no events
input, so `913011c0` held its handle only as a stored value, and meta's more frequent sweeps fell in the gap before the
value landed. Read from the diff and the test, not traced. Canonical kept the rule (no compiled form opens a
keyed handle without the events input, by an AST walk of 13 modules in the session that owns canonical; soundscript-meta and its four SoundScript modules call no
`.events(` at all) and canonical changed the tests in `78499779`.

Checks, 2026-12-11, bun-verify from `soundscript-experiment` `4594ef81`:

```
bun full, final10 (c85942c1)    648 pass, 15 fail, 14 timed out   + 2 listener timeouts, 2 cell-map, 1 ssviz; test_ui_button_by_text passed
bun full, canonical c85942c1    539 pass, 10 fail,  1 timed out
bun full, final11 (78499779)    652 pass, 13 fail, 12 timed out   same set as final8
bun full, canonical 78499779    539 pass, 10 fail,  1 timed out   same set as canonical c85942c1
Chromium test_meta, final10 and final11 twice each   45 passed, 1 skipped
Chromium test_spec, final10 and final11 twice each   176 passed
Chromium test_meta, final12 once                     45 passed, 1 skipped
```

Beyond canonical 78499779's failures on final11: the duplicate test, `test_reflectsTitleUpdate`, the 11 lp timeouts, and
`test_ui_button_by_text`, which passed in final10 and failed in final11 (not investigated). The committed notebook is
`final12.html` (final11 with the fork note's `sweep` signature corrected, review), lopebooks branch
`soundscript-meta-rebase` on `78499779`. That branch is local until it is merged into lopebooks `main` and pushed; until
then lopebooks `main`'s `soundscript-meta.html` is the `9731d1d6` build, and `build.sh`'s default `META` reads that one.

### Moved to canonical `fd8389a9` (2026-12-11)

Canonical moved four commits past `78499779`: `a4a18ba5` (`ss_scratch`'s `K.mod` imports `ss_rejected` with `importAs`),
`d592a4a1` (an import cell that has not run is still an import; the checker takes only the exact compiled form as one),
`66a8b8f6` (`importInputs` makes the hidden `ss_imp_` import with `importAs`; `ss_sent.importing` entries for it are
`{module, remote}`), `fd8389a9` (review fixes). The runtime block is unchanged (`d5ec013c`).

`git merge-file -p core.resolved.js(78499779) <78499779 core> <fd8389a9 core>` gave no conflict. Meta's `importInputs`
recheck changes only the runtime-input part after the `realize` await; canonical's `ss_imp_` part comes before it with no
await, and the runtime-input entries keep canonical's `{from, remote}`. soundscript-meta and its four SoundScript modules
do not write `ss_sent.importing`, call `importInputs` or use `ss_moduleName.own` (new in `d592a4a1`: it maps a generated `~name` back to its module). Meta's core differs from canonical's by
68 diff lines, as on `78499779`.

Checks, 2026-12-11, bun-verify from `soundscript-experiment` `4594ef81` (`dc574810` has no bun-verify change):

```
bun full, final13 (fd8389a9)    656 pass, 13 fail, 12 timed out   same set as final11
bun full, canonical fd8389a9    543 pass, 10 fail,  1 timed out   same set as canonical 78499779
Chromium test_meta, final13 twice   45 passed, 1 skipped
Chromium test_spec, final13 twice   176 passed
```

The committed notebook is `final13.html`, lopebooks branch `soundscript-meta-rebase` `d607ae3d`, a merge of `fd8389a9`.
That commit is local until the branch is pushed; the remote branch is at `ef0948e0` (the `78499779` build).

### Moved to canonical `48f228c6`; the language gaps again (2026-12-12)

Canonical moved past `fd8389a9`: `c8740ca8` (S11.3, a record of functions crosses from another language), `f55aeb02`
(S11.6, one wrapper per holder; runtime cell `heldWrappers`), `48f228c6` (`ss_language.faults.afterEditDefine` is a Set
of modules, not one slot). The runtime block changed (sha256 `14197ccd`, `runtime.resolved.canon.sha256`) and is canonical's as it is. `git merge-file` of the core
from `fd8389a9` gave no conflict; meta's core differs from canonical's by 68 diff lines, as before.

One meta change: the install's fault check read the slot as one module (`afterEditDefine === module`); it is
`afterEditDefine.has(module)` now. The comment above it described the one slot and had a sentence cut in two; both fixed.
Meta's own tests do not set `afterEditDefine` (they use `meta_registry.test.faults`). That set was kept because
canonical's one slot was overwritten by tests running at once; canonical's Set makes it redundant. It is not removed:
meta's tests would have to move to canonical's Set.

Checks, 2026-12-12, bun-verify from `soundscript-experiment` `4594ef81`:

```
bun full, final14 (48f228c6)    662 pass, 14 fail, 12 timed out
bun full, canonical 48f228c6    550 pass, 10 fail,  1 timed out   same set as canonical fd8389a9
Chromium test_meta, final14 twice    45 passed, 1 skipped
Chromium test_spec, final14 twice    181 passed
Chromium test_ssviz, final14 twice   22 passed
Chromium test_meta, final15 once     45 passed, 1 skipped
```

Against final13, final14 adds `test_ssviz_custom_inspector_nodes_carry_their_variable` and
`test_ssviz_error_and_pending_states` (`ui.serial: scenario still running after 30000ms`) and drops
`test_ui_button_by_text`. The 30 s is ui-testing's limit on one scenario's own turn. The same message failed one other
ssviz test on final10 and none on final8, final11 or final13; the suite passes 22 of 22 in Chromium on its own.

Traced by the session that maintains canonical soundscript (2026-12-12): a harness fault. `check10.sh`, `check11.sh`,
`check13.sh` and `check14.sh` ran bun-verify from a worktree at `4594ef81`, which lacks the `mutation-observers-past-gc`
capability (`fc04b7ed`, branch `bun-verify-mo-gc`). Without it, happy-dom drops a MutationObserver's report function at a
GC, and `vt.until` never wakes. That session's measurement, ss-visualizer alone (`run.ts <nb> --mains ss-visualizer
--filter test_ssviz --gc 2 [--without mutation-observers-past-gc]`, hash `&ssviz_tests`), as pass/fail/timed out:
without the capability 18/4/0, 18/4/0 and 7/6/9; with it 22/0/0 three times. Its logs and tracer are in
`tools/lang-experiment/lite/soundscript/.scratch/ssviz-trace/` (`mo-*.log`, `mo2-*.log`, `analyze.ts`); not rerun here.
Rerun here: the full runs, with the harness at `78cd25e9`, which has the capability (`check16-bw-*.log`; command:
`bun $S/bw/tools/lang-experiment/bun-verify/run.ts <html> --all --timeout 400000 --hash "<check14.sh's hash>"`):

```
bun full, final15, harness 78cd25e9           663 pass, 13 fail, 12 timed out   no ssviz failure
bun full, canonical 48f228c6, harness 78cd25e9  550 pass, 10 fail,  1 timed out   same set as check14-canon.log
```

The harness fix accounts for the ssviz failures only. The 11 `test_lp_*` timeouts at 400 s, `test_reflectsTitleUpdate`
and meta's duplicate test still fail, and canonical's 10 failures and 1 timeout are unchanged. `test_ui_button_by_text`
fails again (`ui.serial: scenario still running after 10000ms`); it passed in final14. Against final14: 2 ssviz failures
fewer, 1 more `test_ui_button_by_text`, so 14 fail becomes 13. Later check scripts must run bun-verify from a revision that
contains `fc04b7ed` (branch `bun-verify-mo-gc`, for example `78cd25e9`). It is not on `soundscript-experiment` yet, so a
newer `soundscript-experiment` revision does not have it.

**The language gaps, probed again** with `tools/soundscript/meta/probe/gaps.ts` (2026-12-12; it now also runs `p8` with
the record made in bun's realm and in the page's (`p8page`), and `p9js`, a caught value handed to a sink typed `Js`):

```
                                   fd8389a9                          c8740ca8 / 48f228c6
p8      record of functions        [boundary-type] refused           checks; bun-realm record refused at run time
p8page  record made in the page    (does not check)                  gave 4
p9      caught value, sink unknown expected data, found a TypeError  same
p9js    caught value, sink Js      gave -1                           gave -1
p11     message of a JS throw      "js_throws(...) threw: boom"      same
p10     JS caller's argument       expected a Map, found number 1    same
```

Gap 1 (a record of functions) is closed in canonical `c8740ca8`. The bun-realm refusal of `p8` is the probe's, as `p12`'s
is: a notebook cell makes the record in the page's realm. Gap 2 is closed in part: the message is kept since `ef8627b8`
(2026-12-10), and a caught value goes back to JavaScript by the `Js` type (`327f4244`, `33a15a9b`, `544a15bf`); at
`unknown` it is refused by design. Gap 5 is closed by `ef8627b8`, except for generic and rest functions, recursive alias
parameters, async cells and nested functions (`tools/lang-experiment/lite/FOLLOWUPS.md` item 16 on
`soundscript-experiment`). Gaps 3 (a Runtime module or Variable held) and 4 (core cells as inputs) stand. Commits from
the session that owns canonical; the probe results are this session's.

The committed notebook is `final15.html` (final14 with the install comment below, review), lopebooks branch
`soundscript-meta-rebase`, a merge of `48f228c6` on top of `4f2c81c3` (final14). It is local until the branch is pushed; the
remote branch is at `ef0948e0`.
