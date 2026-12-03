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
- The row "lint engine: a fresh worker's first request took 0 of the 0 entries" fails rarely. Reproduced 2026-12-03:
  4 of 8 runs, with the core tests switched on while the lint rows run (`.scratch/verify-lf.ts --lint-forced`,
  `FORCE=1`). No fix yet. Since the rows read `hits` of their own request, the figures are the request's own.
  - Seen in the Worker message log of a failing run: the request goes out with the whole memo (884 entries). The
    instance answers that request twice, back to back: first with the right figures, then with 0 found and 0
    checked. The page resolves the request with the second answer. Just before, the start of the lint's other lane
    had forwarded the unchanged `lintEpoch` to every checker instance, also to the one still checking.
  - Ruled out by logging in a failing run: the memo file was readable and the memo stamp did not move. The page reads
    the memo file at load only, so a save or a test's clean-up does not change what the worker gets.
  - Why the page takes the second answer, read from the code and not forced: `showLint` is
    `on(lintOnEngine.lintAnswer, takeLint)`, and `takeLint` sets the state cell `lintNow`, which the client reads as a
    variable. Two answers that arrive before that reader runs become one, the last. A probe that delivers both answers
    in one task hung twice and gave no result.
  - Not confirmed: that the forward of `lintEpoch` causes the second answer. With that forward forced alone, the first
    answer resolved the request in 8 of 8 runs; answers per request were not counted there.
  - Not compared: the diagnostics of the two answers. Until they are, wrong lint from the second answer is not ruled
    out.
  - Fixes proposed, not built: the lint client's start sends `lintEpoch` to its own lane's engine only (today the
    forward goes to every engine that holds a checker instance; the forward has no per-engine target); the page takes
    an answer per value, not the latest value of a state cell.
  - The other form, "5 cells checked again" with 46 entries found, was a row reading another request's figures through
    the shared `stats.lastHits`. That field is gone.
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

## 4. The spec's statement on the order of an outside edit is wrong

Found 2026-12-03. The item `_ss426_0` in the spec's open questions says that the order of an edit and the check of
the cells that instantiate the module is not specified, and that an `[engine-move]` edit can reach an instance before
the instantiating cell is rejected. The six window tests assert the opposite, and the code agrees with the tests.

Facts from `ss_sent`, for the new text, which belongs under S12.13:

- An edit of a module is held until every cell that instantiates the module on this page has been checked against it.
- If the edit makes such a cell rejected, the edit is sent only after that cell has computed as rejected.
- The edit then reaches each engine in one message per module.
- The checker module and the runtime module are different. An edit of either waits for the lint page's verdict when a
  lint page is running, and is not held otherwise.
- Not checked: whether "an instance never runs an edit that its instantiating cell is rejected for" holds for the
  checker and the runtime module.

Two drafts of the sentence were held because a clause was not exact. The comment of the one-step window test ("the
spec puts neither first") changes with the statement.

## 5. One recompile takes about 5 s under load

Seen 2026-12-03 in the core-only phase: one `settle` step of the apply queue took 208 to 276 frames, every other step
4 or fewer. Not looked into. It may be a cold worker.
