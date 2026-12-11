# Follow-ups

Work that is agreed but not started. Each item has its date, its reason and what is known of its cost.

## 1. One caller for the lint: cut the page-thread fallback down

Asked by Tom, 2026-12-01, to be done after the lint runs on the engine only. That is so since commit `7003e0c9`
(2026-12-02), so this item can start.

Today the lint has two callers of the same checker cells:

- The engine: the lint page module (`lintNow`, `askLint`, `showLint`, `lintOnEngine`) as an instance in a Worker.
- The page thread: `lintHere` in `lite/soundscript/core.ojs`, a direct call of `soundscript.lintCore`. It does not go
  through `hereEngine`.

The page-thread call runs in five cases:

1. Before the engine has answered once (load, first lint).
2. After a checker edit, until the engine holds the same code as the page.
3. While an edit made outside an apply is held for its verdict.
4. When the engine instance fails.
5. When the checker is `[engine-move]`, so no engine may run it.

Only case 5 needs it, and only for apply: an apply checks an edit before it defines it, so without a page-thread check
an unmovable checker cannot be repaired from the editor.

Correction, 2026-12-02, from an audit of the code: the list above is not complete. The page-thread check has two more
callers, and they are not fallbacks:

- An apply of a module with fewer than 300 cells (`tuning.workerFrom` in `core.ojs`) checks on the page thread.
- The language picker of the editor calls the synchronous `check` when a cell changes language.

So `lintHere` and its finishing code stay after this change. The estimate of the audit is about 15 lines removed.

Proposal: keep the page-thread call for case 5 and for an engine that does not start. In cases 1 to 4 the lint waits
and the editor shows its "rechecking" mark.

Expected cost, from the runs of 2026-11-30 and 2026-12-01, not measured for this change:

- The first lint after load waits for the engine: 100 to 600 ms, where the page thread answers in about 50 ms.
- After an outside checker edit, a lint waits 0.6 to 9 s for the verdict, where the page thread answers in 10 to 30 ms.

Expected gain: `lintHere` and its finishing code have one use; the rows that compare the two answers and the counters
of page-thread checks ("lint, no worker", "lint, the worker's answer not used") go.

Not decided: whether to remove the page-thread call altogether and accept that an unmovable checker is repaired
outside the editor.

## 2. Open points from the move of the lint to the engine

Recorded 2026-12-02, with the commit that deleted the old lint worker.

- The page-errors row of the page tests fails in about 1 run in 3: `error building module dependancy map` from
  `@tomlarkworthy/module-map`. Cause found 2026-12-02: a race in module-map. `test_ss_engine_recheck` makes a named
  module, which gets an import cell of the runtime module. A code change starts module-map's scan. The test deletes its
  module in the last pass of the scan. The scan's result still holds the deleted import cell, the module list does not
  hold the module, and `summary` logs the message. Forced 5 times in 5 (`.scratch/mm/force.ts`); 0 in 5 in the control.
  It does no damage. The fix is one line in module-map's `summary` (skip a variable the Runtime no longer holds). That
  is a shared module; Tom decides.
- A lint request could get more than one answer. Found through the row "lint engine: a fresh worker's first request
  took 0 of the 0 entries". Fixed 2026-12-04 in the lint client, lopebooks commit "one lint request gets one answer".
  - Size before the fix, under forced load: 22 to 32 requests of about 187 were answered twice or more.
  - Cause: the lint instance answers its current request again each time its stored memo is fed or `lintEpoch` is
    defined again. The client fed a store to a lane with a request in its instance, and the start of a lane sent an
    epoch the engines already had.
  - Cost: the diagnostics were equal in every pair of answers, in every run. So no wrong lint was shown. The figures
    differed, and when the second answer won, the page lost the fresh memo entries of the first check.
  - Fix: no store to a lane with a request in its instance (the lane gets it before its next request), and no send of
    an epoch the engines have. `test_checker_lint_client_one_answer` failed 3 of 3 before and passes 3 of 3 after.
    The memo row failed 5 of 8 forced runs before and 0 of 13 after.
  - The row "the warm-up checked the checker in a fresh worker" failed 1 of 13 forced runs after the fix. Probable
    cause, found 2026-12-05 and fixed in the core: a refused lane start read the settle of the lint page after the
    core had deleted it (the settle ended 6 to 120 ms before the refusal reached the start's catch). Forced on the old
    notebook the fault lands in this row. Not shown: that the run of 2026-12-04 had this cause.
  - Open by design: a checker definition forwarded while a request is in the instance gives a second answer with
    equal diagnostics.
  - Not examined: an instance that outlives its client.
- No browser evidence for the fix of the window race. The race: an edit makes a module `[engine-move]`, the cell that
  instantiates it is rejected, and the Worker's answer reaches the action before the old listener has ended. The fix is
  the wait in `defineAll` (`core.ojs`) before the edit goes to live instances. A browser probe that tried to force the
  bad order also passes on the build without the fix. The evidence is in `bun-verify`: 10 of 10 runs of
  `test_spec_S12_window_apply_worker` and `test_spec_S12_window_outside_worker` (`spec.ojs`).
- No test with two instantiating cells where one is rejected and the other stays ok and must still get the edit.
- `test_spec_S11_10` and `test_spec_S11_15` are skipped in `bun-verify` (`bun-verify/capabilities.ts`). Its memo stamp differs from the stored
  one, so the first check of the checker is cold (about 11 s) and the tests' waits end first. In a browser they pass.
- An edit that makes the checker `[engine-move]` takes a whole check on the page thread (about 8 s).
- Against the old lint worker, load to idle is about 2 to 3.7 s longer and an apply after a checker edit is 1.4 to 2
  times longer. A change of the build that lets the page skip the recompile of the lint page at load was described and
  not built.

## 3. Over-rejections found by the soundness probes of 2026-12-03

Six suspected faults of the checker were probed. None accepts a wrong cell. One rejects a valid cell:

- `hasTv` does not walk a record's call or construct signatures. Source 1:
  `const mk = <T,>(g: { (): T }): T => g(); const s: string = mk(() => "s");` is rejected with
  "() => string is not assignable to { () => T'1000001 }". The message shows a raw type variable.
- The one-line change (`hasTv` over `tyKids(t, "all")`) accepts source 1 and then rejects source 2, which is accepted
  today: `ap = <T,>(x: T, g: { (y: T): number }) => g(x); ap("s", (y) => y.length)`. The cause is that
  `ixDeferredArg` does not widen a literal inside a call signature. The two must be fixed together.
- `Map` and `Set` are assignable to `{ new (): string }`. No path builds a value from it: `new g()` is
  `[new-non-intrinsic]`.
- `tyHolds` does not expand type aliases. Two other rules reject every case found, so no test shows a fault.
- Not verified: a memo result that is a DOM element, shared across cells. The Bun tests have no DOM.

The probe scripts are in `lite/soundscript/.scratch/probes/` (not committed).

## 4. A cell that instantiates the checker or the runtime is not checked before an edit of them is sent

Found 2026-12-04 while the spec's statement on the order of an outside edit was corrected (S12.13).

For every other module, an edit is held until each cell on the page that instantiates the module has been checked
against it (`holdOf`, `verifyModule`, `gate.verdict`), and it is sent only after a newly rejected cell has computed.
The six window tests show it.

For the checker and the runtime, the edit is held only until the lint page is checked, and only when a lint page
runs (`lint.verdict`, `lintPageOk`). Another cell that instantiates the checker or the runtime is not settled before
the send. So, by the code, such an instance can run an edit that its instantiating cell is rejected for. No test
shows it: a probe timed out. A test must wait on the end of `ss_sent`'s verify or on `lint.verdict`, not on frames.

Tom decides whether this case must be closed. No notebook cell other than the lint page instantiates either module.

## 5. The settle of the checker right after load takes about 5 s

Seen 2026-12-03 as one slow step of the apply queue; measured 2026-12-04 on a core-only copy that logs each step.

- The step is `settle @tomlarkworthy/soundscript-checker` right after load: 4.6 s. Every other step took 0.7 s or
  less. No check ran on the page thread.
- Inside it: lane 0's cold Worker start ends (3.35 s, begun before the step), lane 1 starts (1.53 s), then three
  checks run in the worker: 54 ms, 1906 ms and 2132 ms.
- So most of the time is two cold whole checks of the checker, about 2 s each, one after the other.
- Corrected 2026-12-04: the two checks are not duplicates. The warm-up asks for the types; the settle asks for the
  recompile plan. So "one whole check in flight per module and question" does not join them. No fix is planned.

## 6. Open points of the lint client, 2026-12-04

- At start-up nothing of the checker or the runtime is held until `ss_language` sets `ss_sent.lint.client`
  (`holdOf` holds them only when the client is set).
- A lane start that is refused because the lint page is checked again waits for that settle and starts once more.
  Since 2026-12-05 the settle stays stored until a lane-0 start takes it; before, it was deleted when it ended, and a
  refusal that arrived later failed the lane (`test_ss_refusal_settle_outlives_it`). Only lane 0 reads it: the
  whole-check lane instantiates a `~whole-N` module, which is never deferred.
- Open: a leftover settle that no start takes stays stored; a later real error then gets one more start before it
  fails. Not tested.
- Open: why the lifecycle defers the lint page with key null about 1 s after a restart, and what the second deferred
  module is.
- The wait that the editor sees during a settle is not timed.
- The row "forced: at boot 28 test cells are pending" of the scratch harness `.scratch/verify-lf.ts` fails in every
  run. It is a fault of that harness's forcing, not of the page.

## 7. Crashes of the checker that are not contained, 2026-12-04

Since lopebooks `67c63303` a throw in one cell's check or in the conversion of one module-level `type` or `interface`
stays in that cell or declaration (`lite/crash.test.ts`, forced throws only; no real input is known).

- Open: a throw in `loadUser`, `loadForeign`, `peekType`, or after the cell loop still makes the whole `checkCells`
  throw. No cell is ok in that case.
- Since lopebooks' next commit the try in `mdStep` covers the whole step, and a crashed cell blocks its readers.
  Before, a throw after the cell's value was kept left a reader ok against the crashed cell (forced throw in
  `mdWritesOf`).
- Open: a throw inside `mdCrashed` itself still throws the whole check.
- What a partial check wrote changes no later cell but the crashed cell's readers, which are blocked
  (`lite/crash.test.ts`, throws after a view's `State` is recorded and after `mdKeep`). Each write is one the whole check makes too,
  and only adds problems for later cells.
- Open decision: what a partial check did NOT write can let a later cell pass. A throw before the injection leaves no
  `viewTypes` entry, so a later `State<string>` on the same view is ok where the check without the throw rejects it.
  The crashed cell does not run (S8.3), so the later cell is the only writer of the view. Chains through `fnFed`,
  `stateful` or `refInner` give a checker "ok", but the page blocks that cell through the blocked reader. A later
  check without the throw rejects the cell again (the key holds `view:` and `pre:`). A catch that restores the
  fields makes this worse: it also removes the writes that were made (control in `.scratch/crashstate/ctl`).
- A fresh review checked `rgRecover`'s guard against every place the registry's controls change: it misses no state.
- A `test_*` cell can force a crash with the one checker: `checkSources(src, { memo })` with a `memo` that throws for
  one name. It reaches only the start of the step. Not built.

## 8. The type-argument rule of 2026-12-04

Decided 2026-12-04 (Tom): the rule stays and applies to every name. S1.12 states it (lopebooks `a7d51fa0`, notes in
`4fc48594`). The key rule of `Record` is in S2.7 (lopebooks `d32793f9`). The history below is kept; only the two
points at the end are open.

A generic type name with the wrong number of type arguments is `[type]` (lopebooks `9db369c1`). It rejects seven forms
that were accepted.

- No spec sentence states the rule. A statement was drafted and held on 2026-12-04, because the rule is not applied
  to every name. Facts from a probe of 0 to 3 arguments per name:
  - `Array`, `ReadonlyArray`, `Action` and `Js` are ok with any count; extra arguments are ignored
    (`Array<number, string>` is ok). A type parameter with arguments (`T<string>`) is ok too.
  - `Record` with a count other than 2 is `[unknown-type]`, not `[type]`.
  - `extends I1<...>` is unsupported for every count.
  - A default does not lower the count: bare `Dflt` from `type Dflt<X = number>` is `[type]`.
  - Exact: `Map`, `ReadonlyMap` 2; `Set`, `Promise`, `State`, `StateCell`, `Events`, `Variable`, `Mut` and the other
    wrappers 1; `Instance` 5; `Error`, `RegExp`, `Uint8Array` 0; a module alias or interface its own count.
  - Rows for the statement are ready in `lite/soundscript/.scratch/stepcrash/rows.ts` (not committed).
  - Tom decides: remove the rule, or apply it to the names above and then state it.
- S6.18's last sentence (bare `State`, `StateCell`, `Events`) is now a case of the general rule.
- S8.8's "`Promise` with no type argument" is not reachable: the annotation is rejected first. About 5 lines in
  `mdValueType`, `mdValueRules` and the injection rules are dead. They are kept until the rule is decided.
- 2026-12-04 (f): the owner applied the rule to every name. `TYPE_PARAMS` in the checker gives the count of a name
  with no declaration. Bare `Array`, `ReadonlyArray`, `Action`, `Js<...>` and `T<...>` are `[type]` (pushed, notebook
  2dd9220f944c). The statement is still held: some names have no declaration (progress.txt section f).
- 2026-12-04 (g-l): S1.12 states the rule (notebook 477664bfdf37). The 17 arity rows are under S1.12. S6.18's last
  sentence and S8.8's `Promise` clause are cut. The dead lines in `mdValueType`, `mdValueRules`, `mdInjectHandle` and
  `mdInjectBoundary` are deleted. Still open: `extends I1<...>` is unsupported at every count (the heritage clause is
  not read); `new Map<string>()` says "expected 2 type arguments, got 1" (ixExplicit), not the S1.12 form.

## 9. Tests and old files, 2026-12-04

- `nb/buntests.ts --fast` runs 38 bun test files in about 4.5 minutes; it is the gate for a checker or runtime change.
  It leaves out `delivery` (768 s), `attack/live` (369 s), `cp` (174 s), `syntax` (155 s) and `incr` (over 25 minutes).
- Known failure, pinned by name: `lite/infer/infer.test.ts`, the two `mapnoargs` rows where both sides crash on the
  frozen registry for a bare `Map`.
- `prelude.runtime.ts` imports the removed `runtime-ss.ts` and throws on import. `outbound/outbound.ts` and the three
  `ports/*/differential.ts` are removed (no importer, no gate). Kept: `lite/browser/cells.ts` (a checker input of
  `diff.ts`, `rg-diff.ts`, `cp-diff.ts`, `regexp-census.ts`); `bun-live/root.ts` and `engine.ts` (they copy and watch
  the file, they do not import it; `bun-live` cannot start anyway: `engine.ts` imports the missing
  `lite/soundscript/ts-cells.ts`); `run.ts` (imported by `fixtures.ts`, `report.ts`, `lite/browser/selftest.ts`,
  `lite/jsx/proof.ts`).
- Open: `run.ts`'s `loadPort` makes a module that imports `prelude.runtime.ts`, so `fixtures.ts` exits 1 at its first
  port. `lite/infer/attack/quick-gates.sh` and `gates.sh` still run it. Remove the chain or port it to the notebook's
  runtime: not decided.

## 10. A live paired tab lost the lint page's imports, 2026-12-05

- In the owner's paired tab the lint page lost its five imports (`ss_action`, `ss_listen`, `ss_on`, `ss_out`,
  `ss_variable`). Measured in the tab: one load, not reloaded, 72 min. `ss_lintEngine.stats`: starts 42, faults 1,
  replies 0, failed null. `ss_engineSessions.onPage.why`: recompile on this thread 2, types 1, "lint, the worker's
  answer not used" 2, apply on this thread 2, check 1.
- Not reproduced headless (progress.txt sections u, v). The cause is open.
- An export of such a tab writes a lint-page block without the imports.
- The export also writes the pairing token into the prerender (linkTo hrefs, two rendered hash values).
  `tools/lope-token-scan.ts`, the only hook that looks for the token, reads `bootconf.hash` only.
- Rule: an export of a live tab is not committed. It goes through `nb/mergeexport.ts` on a copy, then
  `lope-sync checkout` and `nb/push.ts` for each module (progress.txt section w).
- Fixed 2026-12-05, the repeated starts: `ss_sent` counted any lint-page variable as a change of the lint page, also
  the unnamed variable that `module.value` makes in a failed start. The next sync called `retry()`, so each lint
  request started the lane again. Now only a named variable that does not start with `dynamic ` counts. Test:
  `test_ss_failed_lint_start_stays_failed` (its control, the old line, gives 2 starts).
- Open: a lint-page import that is read for the first time redefines itself (the lint page is not a main, so its
  imports compute only when read). `ss_sent` counts that as a change and calls `retry()`: at most one more start for
  each import. The test reads the imports before its window for this reason.

## 11. The editor-5 fork's deferred shells have no gate, 2026-12-05

- The fork defers the editor shells: `auto_attach` passes `{ lazy: true }`, and a shell mounts when its host nears
  the view (progress.txt section t2). Measured then: 17 of 824 hosts have a shell at the first shells.
- No gate checks this. An eager regression passes every row. Only `.scratch/annotate/shells.ts` shows it, and it
  is not a gate.

## 12. The open JSX tag set, 2026-12-06

- Accepted, not solved: a URL attribute (`href`, `src`, ...) and CSS `url()` in `style` make network requests
  without the `fetch` capability. The renderer drops a URL whose scheme is not http, https, mailto or blob
  (`data:` only for `data:image/`), but it does not ask for `fetch`.
- In the notebook since 2026-12-06: the checker (`ixJsxOpen`, `JSX_DENY`), the renderer (`RENDER_DENY`,
  `attrRefused`), spec S6.21, and the tutorial's `<script />` case (progress.txt section ad).
- The two deny tables are copies: `JSX_DENY` (checker), `RENDER_DENY` (runtime) and `JSX_DENY` in
  infer/frozen/infer.ts. No test compares them.
- A `</script>` in an example file or in a module's text ends its HTML block. The banned-tag example is
  `<script />`.
- infer/frozen has the rule (ported 2026-12-06). diff.ts was run on the probe file only (15 cells SAME), not on
  the corpus.

## 13. A view's event handler commits and computes at once, 2026-12-06

`commitNow` (soundscript-runtime) runs in the renderer's listener after a view's handler returns: the handler's calls
commit together, and `computeAtEnd` runs one compute pass of the page's Runtime before the event's task ends. Every
other caller keeps the `setTimeout(commit, 0)` commit and the frame's compute.
- Private API: `computeAtEnd` reads the bootloader's `window.__ojs_runtime` and uses the Runtime 6 fields
  `_computing` (set to its own pass, so a told generator is pulled again after this pass, not after a frame) and
  `_computeNow`. A Runtime upgrade can break it; the symptom is the old one-frame lag, and
  `test_runtime_view_updated_by_the_end_of_the_event` fails.
- An engine instance in the page has its own Runtime, which `computeAtEnd` does not find: its views keep frame timing.
- A commit while another `_computeNow` waits in its `defer(3)` loses `_computing` to that pass: it falls back to a
  frame. Not seen; not tested.
- Two renderer listeners on one event (a bubbling click) each commit after their own handler: two passes.
- A handler that throws commits nothing at once; its calls that finished commit at the task's commit, as before.

## 14. An exported runtime or checker module declares one identifier twice

Found 2026-12-10 by the soundscript-meta session; agreed by Tom as a follow-up the same day. Not investigated.

`@tomlarkworthy/exporter-3#test_exportModuleJS_every_page_module_loads` fails on `lopebooks/notebooks/soundscript.html`:

```
39f0d36f:  @tomlarkworthy/soundscript-runtime: Identifier '_qi9aew' has already been declared (3375:6)
           @tomlarkworthy/soundscript-checker: the same identifier
ef8627b8:  @tomlarkworthy/soundscript-checker: Identifier '_qi9aew' has already been declared (10178:6)
```

- `_qi9aew` does not occur in the stored module blocks, and those blocks parse. So the id is made at run time: two
  variables of one module get the same generated id, and the exporter names two holders after it.
- Not known: which two variables, and whether the cause is in the notebook (variables defined with no pid) or in the
  bun harness (a generator of ids that repeats). The same id on two commits points at a fixed seed.
- Not known: whether an export from a browser tab fails the same way. If it does, a saved copy of the notebook does
  not load those modules.

The test is not in `nb/buntests.ts`, which is why the gate did not see it. To run it (the bun-verify of branch
`bun-verify-mo-gc`, on a copy so that a save does not touch the tree):

```
bun <worktree>/tools/lang-experiment/bun-verify/run.ts <copy>.html --all \
  --filter test_exportModuleJS_every_page_module_loads --timeout 400000 \
  --hash '#view=S100(@tomlarkworthy/soundscript,@tomlarkworthy/soundscript-spec)&sse_tests&lp_tests&ssviz_tests'
```

## 15. Two cell-map tests are reported to fail on the canonical notebook

Reported 2026-12-10 by the soundscript-meta session from one full run on the working tree; not reproduced on a clean
`39f0d36f`, and not run by the language session.

`test_cell_map_covers_all_runtime_variables` (`"missing":["forwardEdit"]`) and `test_no_unresolved_glue_anywhere`
(`unattributed import output: forwardEdit`). The kernel module's `forwardEdit` import is not defined in the compiled
import shape. Meta's patch `tools/soundscript/meta/redo/sweepfix/km-import-shape.py` makes both pass there. Tom
approved moving that fix into canonical on 2026-12-10; this item closes when it lands and both tests pass. Run them
with the command of item 14 and `--filter test_cell_map`.

## 16. Where the argument check of S11.4 does not reach

The check of a call from another language (`ef8627b8`, 2026-12-10) skips a parameter whose type holds a recursive
alias. Writing those shapes inline in each compiled cell grew the checker module from 1.28 MB to 9.56 MB and the
notebook to 14 MB, near the 16 MiB export limit, so `exitShapeOf` gives no shape for them (211 checker cells). One
table of shapes per module, named from the cells, would let them be checked. Also not checked: async and generator
cells, functions inside a published record or array, and the runtime module's own cells (a guard there is a cycle).
The cost of the argument copies on the 128 checker functions that JavaScript calls was not measured.

## 15, continued: what the two cell-map tests still list

Update 2026-12-11: lopebooks `a1795591` defines `forwardEdit` and the lint page's observers in the compiled import
shape, and neither test lists them now. Both tests still fail on other entries, on the commit before too: `curried`,
`box`, `rows`, and modules whose only imports are from the runtime (`ss_imp_…`, `ss_rejected, @variable, ss_exit,
ss_out, ss_closure`, `Generators`). Likely made by the spec, the tutorial or tests; not traced. One more entry,
`@tomlarkworthy/soundscript-runtime` missing `<anonymous 0>`, `<anonymous 1>`, appeared in 2 of 4 runs before and
after: it depends on timing. This item stays open for those.

## 17. The gate never checks the checker with itself, and never runs with a cold memo

Both found 2026-12-10.

- A first version of the `[js-fn]` rule rejected about 20 cells of the checker. bun-verify and normalise did not see
  it; it showed only as a memo refusal for the lint page. The builder wrote
  `lite/soundscript/.scratch/lintcheck.ts`, which has the page lint all 62 modules with the new checker. It is not in
  `nb/push.ts`. To do: move it out of `.scratch` and run it in the gate after a checker edit.
- `nb/push.ts` rewrites the memo before bun-verify, so no test runs the path a stale memo takes. bun-verify skips
  `test_spec_S11_10` with the reason "needs the stored memo matching this host's memo stamp"; without one it fails
  with `s11_late_twice was not checked again when s11_late was renamed`. The soundscript-meta session saw the same
  failure in Chromium on any runtime whose memo was stale (its control: one `void 0;` added to `sweep`), 2 of 2 runs,
  and `test_spec_S12_window_outside_one_step` in about half (that second one was a defect of meta's own, since fixed).
  So a rename does not start the second check when there is no memo. Treated as a race until shown otherwise; not
  investigated. To do: find it, then add a cold-memo run to the gate.

## 18. Smaller items left open on 2026-12-10 and 2026-12-11

- The sweep: `release(instance)` does nothing; only `release` on each member handle ends an unkeyed instance. The gap
  between an events cell's run and its stored value was real (seen by the soundscript-meta session on a slow page) and
  is closed in `9731d1d6`: the handle is held while its key names a live variable. Not run again on a slow page here.
  The lint page's whole-page session does not remap the module name given to `ss_events` (it has no events cells). The lint-session test uses a stand-in session.
- One stall, once, while a builder recompiled `soundscript-lint-page` on an in-between copy with another test run
  going: "load work still pending, nothing moved for 180 s: record waiters". Not seen again; not investigated.
- A failed apply that brought in runtime inputs leaves an `@variable` placeholder (`_type 2`). It has no effect since
  `10f7cb8e`.
- `Js` (S11.18): the refusal of a `Js` value that would cross to another engine is shown as the checker's verdict only;
  no value ran in a worker. `state<Js>(null)` is accepted; what a state does when JavaScript writes `undefined` into
  it was not checked.
- The `importInputs` recheck of soundscript-meta was not taken: in canonical every caller goes through the one queue
  `serial`, so two calls cannot overlap. Not checked in Chromium.
- `defineNow` (core) places new variables at `indexOf(anchor) + 1`. An anchor that was deleted before `defineNow` runs
  gives 0, so the cell goes first on the page. soundscript-meta reached this and now places only after a live anchor.
  Canonical was not seen to reach it; a JavaScript delete of the anchor during the awaits of `defineAll` could. Order
  only, no wrong value. To do: a failing test, then place only when the anchor is found.

## 19. State on 2026-12-11 after the stale-memo work and the review of 4f319c99..9731d1d6

- Item 17, second point, is corrected: the bun gate always runs with a cold memo (bun's stamp never matches the stored
  memo). `test_spec_S11_10` and `S11_15` failed because their 600-frame cap ran out behind the checker's boot recheck,
  which holds the queue `serial` for 13.6 s in bun and 9.5 s in Chromium. Nothing was lost. Since lopebooks `e2652a81`
  the waits count a frame only while the queue is idle, and the skip is gone. Still missing: a cold run in Chromium in
  the gate (copy the notebook, add `void 0;` to `sweep`, `memo.ts --probe` shows 0 reused, run S11 and S12).
- Open decision (Tom): on a cold memo every edit waits behind that recheck. Options: defer the boot recheck as held
  edits are deferred; run it outside `serial` and check the stamp again; leave it.
- `K.hang` with `bound: true` still fails after 600 frames with no step starting or ending; a test that used it during
  a cold boot would fail.
- The spec module holds a stray stored cell `s11_late_twice`, rejected with `[inject-unknown]`.
- Item 15: on canonical alone both cell-map tests pass since `c85942c1` (the whole-page session imports in the compiled
  shape). With the spec tests in the hash they still fail on modules that other tests make and that are alive when
  the cell-map tests run (`~` scratch modules, `curried`, `box`, `rows`; missing `ss_rejected, @variable, ss_exit,
  ss_out, ss_closure`). The count moves with timing (40+ in one run, 13 in the next). Not fixed.
- `startWhole` hung the boot when `importAs` and the copy loop both defined `module @tomlarkworthy/soundscript-runtime`;
  a skip of names already defined removed the hang. The cause was read from that, not traced.

## 20. Cell-map tests and imports, 2026-12-11 (lopebooks 78499779..this commit's parent)

- The two cell-map tests recompute on each runtime change. In a full run they fail at moments and pass at the end; a
  filtered run reports the first result. What SoundScript caused is fixed: bare imports in the test kit, in tests, in
  the lint-watch session and the hidden `ss_imp_` import of `importInputs` (`a4a18ba5`, `d592a4a1`, `66a8b8f6`).
- Found on the way and fixed in `d592a4a1`: the core took a cell for an import only after it was computed (an edited
  or stored reader was rejected), and the checker's `importedCellOf` took a look-alike cell for an import.
- Left, in `@tomlarkworthy/cell-map` (shared, a private fork here; Tom decides): `coverage_failures` compares current
  variables with `liveCellMap`, which is updated later (2,790 missing entries in one wide run); no handling of derived
  modules (`module_derive` re-creates each import bare; 46 entries).
- Wide run of canonical alone, at the end: 11 fail, 1 timed out, none in SoundScript except item 14
  (`exporter-3#test_exportModuleJS_every_page_module_loads`). Others, not traced: 7 in `ui-testing`,
  `cell-map#test_cellmap_contract_a_resolved_global_does_not_hide_a_cell`,
  `editable-md#test_defaultMarkdownParser_preserves_escapes`, `runtime-sdk#test_persistentId`, timeout
  `tests#test_tests_example`.
- Open (Tom decides): since `e2652a81` a step that never ends makes `spec_until` and `K.frames` wait until the runner's
  timeout, with no message. A limit of 600 frames with no queue move was built and not pushed: real steps are longer
  (bun: 2048 to 4096 frames for the `s11_late_twice` step; Chromium cold checker step about 840). It needs a limit
  above the longest step or a signal other than frames. The attempt is in
  `lite/soundscript/.scratch/sweepkeys/r-all-core.js` and `r-all-spec.js`.
- `ss_moduleName`'s lookup is pruned by a FinalizationRegistry; a bun probe removed 194 of 200 entries after a forced
  collection. No notebook test.
