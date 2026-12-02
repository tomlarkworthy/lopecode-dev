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

- The page-errors row of the page tests failed once in 9 runs: `error building module dependancy map` from
  `@tomlarkworthy/module-map`, for an import of the runtime module whose host module was not in the map. Cause not
  found. It failed once in 5 runs with the wait in `defineAll` and in none of 4 runs without it.
- The row "lint engine: a fresh worker's first check" failed once and passed in every run after. Cause not found.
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
