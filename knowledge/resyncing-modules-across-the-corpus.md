---
scope: [local-development]
triggers:
  - "(^Bash |^|[;&|] )bun +tools/channel/sync-module\.ts"
  - "(^Bash |^|[;&|] )bun +tools/lope-sync\.ts +(pull|push|checkout)( |$)"
  - "(^Bash |^|[;&|] )bun +tools/lope-preflight\.ts"
---

# Resyncing modules across the corpus

## Since 2026-12-14: `lopecode/modules/`, one notebook at a time

`lopecode/modules/` holds the latest version of 76 shared modules, and the hash of every earlier version of each. A notebook is
compared with it when it is committed or published, and no other notebook is touched. Tom decided this on 2026-12-14: no more
backfills. The format, the drafts and the two things the check reports are in `lopecode/modules/README.md`; the
commands are `lope outdated`, `update`, `publish` and `diff` (`lopecode/cli/README.md`).

```
tools/lope outdated lopecode/notebooks/ledger.html --from lopecode/modules     # what is behind; exit 3
tools/lope test     lopecode/notebooks/ledger.html --report before.json
tools/lope update   lopecode/notebooks/ledger.html --from lopecode/modules
tools/lope test     lopecode/notebooks/ledger.html --baseline before.json      # exit 3 on a regression
```

Direction, which the sections below call undecidable from a hash, is decided by the list of earlier hashes. Measured 2026-12-14 over
both repos, with `outdated` and `update --dry-run` on every notebook: 6448 copies current, 5543 old, 6 changed, 0 updates refused. The 6
are SoundScript's own `editor-5`, `cell-map` and `visualizer` in its two notebooks, which list them under `draft`.

What an update does to a notebook, on Ledger the same day: 21 modules replaced and 2 added (`js-toolchain`, `ui-testing`, which
`editor-5` now imports). The file went from 2.73 to 3.08 MB. Of its 178 headless tests none regressed and 2 began to pass. The new modules bring 146 more tests; in the full headless run 7 fail and 6 time out, and the ones
that are new are `ui-testing`'s own, 4 of which fail headless in its own notebook too.

- **Which copies are here.** Each came from the module's notebook in `modules/canonical.json`. `themes` had two that differed; the
  lopebooks one was taken, because the lopecode one lacked `inject`, which Observable has. `markdown-wiki` is left out, since
  `sync-wiki.ts` writes it.
- **Where the history came from.** Every version in the git history of both repos, except those made only in the SoundScript notebooks. A
  version that was never canonical counts as old. Its cells were compared with the canonical ones on 2026-12-14, and nothing newer was lost.
- **`canonical.json` is still needed** by `lope-sync checkout` and `sync-module`. `modules/` is not written by them: after a push
  to the canonical notebook, run `check-modules.mjs` on it and then the `lope publish … --base` it prints.
- **`--base` is there because of a review on 2026-12-14.** The first `publish` took a copy made from an old version, and the newer version
  then counted as old in every notebook. Now a stale base is refused. It covers the code; for files only `check-modules.mjs` looks, at the
  notebook's last commits.
- **The check runs in three places:** the `lope-modules` hook in both content repos, the publish job (only for notebooks with
  `publish.atproto.auto`), and by hand: `node lopecode/scripts/check-modules.mjs <notebook.html>`.

The rest of this page is the record of the sweeps until then, and what can break a notebook when its modules change. The second still holds.

## The sweeps, until 2026-12-14

A module is embedded in up to 220 notebooks and most copies are old. This is the
procedure for pushing the declared canonical out to those consumers without breaking
them. Measured on the corpus as of 2026-07-26: 221 notebooks, 217 managed modules,
3369 (notebook, module) pairs where the consumer differs from its canonical.

## Direction is declared, never inferred

`modules/canonical.json` is the only fact about which copy is authoritative. Content
hashes carry no ordering, so "this copy differs from 168 others" says nothing about
which is newer. `lope-sync audit` therefore reports drift but cannot report direction.

Before sweeping a module into ~170 notebooks, verify its canonical really is ahead:

```
bun tools/triage/cellwise.ts --all-minority
```

This compares each canonical, and the biggest non-canonical version, per cell against
ObservableHQ. Verdicts that need a human to read the cells are labelled as such —
"canonical differs while the majority matches upstream" is equally consistent with
unpublished local work and with a missed refresh. Both occur here: `at-write`'s
canonical holds unpublished bsky/standard.site work in `_publisher`, and
`blank-notebook`'s holds three local welcome cells. Neither is behind. Acting on the
distance alone would have destroyed both.

Last full triage: 22 minority canonicals, none behind.

### That census was taken with a differ that under-reported (2026-09-09)

`cellwise` split both sides with regexes until 2026-09-09, and the wrapper regex required
a `_` prefix on the holder: `^const _[A-Za-z0-9_$]+ = `. exporter-3 names the holder after
the pid, so a pid like `sl01` emits `const sl01 = …` and never matched. Those cells were
never keyed, the comparison had nothing to compare, and the verdict came back **CANONICAL
CURRENT**. Two false all-clears, both found by the rewrite:

- `robocoop-5-engine` read as in sync while Observable held `specLockOn`, `specLockPrompt`
  and `reasoningToggle`, which the canonical did not — confirmed by grepping
  `observer("specLockOn")` on both sides, not by the tool.
- `file-sync` read as in sync with a real one-line divergence in `jbApply`
  (`importShim(path)` upstream against `import(path)` locally).

Both sides now go through `parseVariableGroups` (lope-push-ws) with acorn, which takes each
definition from its AST range. Comparison is on what the two compilers agree about: the cell
**body** as a token stream plus comments (Observable emits `function _x(d){return(<expr>)}`
where the exporter emits `function _x(d) { return <expr>; }`), the dep list as a **set**
restricted to names that are cells or runtime builtins, and — added the same day — the set
of **imported symbol names**.

Import module *names* are not comparable: Observable writes an id-referenced notebook as
`from "4"` where lopecode writes the slug. Measured over 201 published modules, comparing
symbols alone gives 199 equal and 2 differing, and both differences are real
(`ledger` importing at-write's new API, `robocoop-5-srctools` importing `py`/`localDisk`).

Same 267 modules, old differ -> new:

```
in sync with Observable          141 -> 172
shared local divergence           43 ->  16
canonical differs, majority ok    12 ->   8
```

The 25-odd that moved were compiler formatting the text differ called real change. So read
"none behind" above as *not contradicted by a differ that could not see a whole class of
cell* — the census has not been retaken since the rewrite.

`triage/cellwise-diff.ts <@a/b> <lopecode|lopebooks|path.js>` prints both sides of everything
cellwise counts, including a working copy mid-merge. Reach for it before believing a verdict.
A `viewof`/`mutable` placeholder (`$0`, `$1`) is compared as the input it stands for, not by its
number: the two compilers number them in different orders, and until 2026-10-13 a cell with two
such inputs printed `DIFFER` after a push that had made it the same (annotate's `a2Store`).

## The three ways a resync breaks a notebook

Neither is visible in a source diff, which is why the gate is not optional.

1. **A dependency gap.** A newer module can import a block the target does not embed.
   This is already realised in the corpus: 186 notebooks carry an `editor-5` that
   imports `@tomlarkworthy/modules` without embedding it. The Observable runtime is
   lazy, so an unmet import outside the `bootconf.mains` closure never resolves and
   never throws — the notebook looks fine until something observes the cell.
   `sync-module --all-canonical` skips such targets by default and reports them; `--carry-deps` copies
   the missing blocks from the canonical notebook, the only place they are known
   current. 414 blocks were carried to cover all 3369 pairs; no canonical is itself
   missing a block it declares.

2. **A dependency that is present but too old.** This is the one that actually bit,
   and `--carry-deps` does not cover it: carrying only fills blocks a target LACKS.
   The sweep pushed a newer `observablejs-toolchain`, which imports `acorn_walk_url`,
   into 186 notebooks whose `@tomlarkworthy/acorn-8-11-3` predates that export. Every
   block present, nothing missing, 44 cells failing at runtime in one notebook alone.

   The cause is a module embedded corpus-wide but **not declared in canonical.json**,
   so the sweep never updates it while updating everything that depends on it. 92
   modules are undeclared; the 8 holding more than one version are the dangerous ones,
   and they are all vendored library wrappers (`acorn-8-11-3`,
   `isomorphic-git-1-30-1`, `lightning-fs-4-6-0`, `@mootari/access-runtime`,
   `jszip-3-10-1`, `@mbostock/safe-local-storage`, `escodegen`, `dexie-4`). Before
   sweeping a module, check what it imports is declared too.

   `lope-preflight`'s `missing-export` check exists because of this: it compares each
   generated `v.import("name", …)` against the names the source block `$def`s.

3. **Ordering.** A module's own content blocks must appear *before* its module block.
   Carried attachments are inserted immediately before the anchor, never appended.
   `lope-fix-attachment-order.ts` repairs existing violations; it asserts the byte
   count is unchanged, since the rewrite must be a pure permutation of inert
   `type="text/plain"` blocks.

## Procedure

```
# 0. baseline the corpus (static ~4s; --boot ~60min, reuses bulk-smoke-test-worker.js)
bun tools/lope-preflight.ts --json tools/preflight-baseline.json

# 1. verify direction for anything whose canonical is a minority version
bun tools/triage/cellwise.ts --all-minority

# 2. dry run, read the dependency-gap report
bun tools/channel/sync-module.ts --all-canonical

# 3. apply a batch  (--module/--repo/--limit scope it)
bun tools/channel/sync-module.ts --all-canonical --write --carry-deps

# 4. gate: non-zero exit only for findings that were NOT there before
bun tools/lope-preflight.ts --baseline tools/preflight-baseline.json

# 5. carrying a module in leaves the sibling .json spec incomplete. Since 2026-12-07
#    the pre-commit hook adds the missing `@tomlarkworthy/` entries itself and asks for a re-stage;
#    --rebuild also refreshes every entry's dependedBy (one runtime boot).
bun tools/lope-sync.ts spec-sync --rebuild
```

A clean sheet is not the bar — the corpus carries 265 pre-existing static findings.
The gate is differential.

The sweep lives in `sync-module` rather than in a tool of its own: it is the same
block injection, sourced from `canonical.json` and aimed at every consumer instead of
at hand-listed targets. Unlike single-module mode it defaults to a dry run.

## Result of the 2026-07-26 sweep

3369 pairs updated, 414 blocks carried, every notebook touched. The gate reported 0
new findings and 263 resolved; corpus static findings went 265 -> 2. `lope-sync audit`
went from 116 modules with drifted consumers to 14 (all one notebook another session
was mid-export on) and from 32 minority smells to 0. A repeat run is a no-op.

It also broke 186 notebooks, caught afterwards by the `missing-export` check added in
response (see hazard 2) and fixed by declaring `acorn-8-11-3` canonical and resyncing
it. Corpus `missing-export` findings: 735 before the sweep, 691 after the fix. The two
that dominate what remains are pre-existing and unrelated — `exporter-3`/`module-map`
import `sourceModule` from `observablejs-toolchain` (447) and `claude-code-pairing`
imports `fileSyncTools` from `file-sync` (221); neither source defines the name any
more, and both are latent until those cells are observed.

One thing the sweep exposed rather than caused: two notebooks embed
`@tomlarkworthy/bootloader` twice — the compiled block followed by a raw
Observable-format copy. `contentSync` resolves by id so the first wins and the second
is dead weight, but `blocksIn` was hashing the last, which made audit report all 220
bootloader consumers permanently stale against a block that never runs. `blocksIn`
now takes the first occurrence, matching both the runtime and `extractModuleScriptTag`.
The duplicate blocks themselves are still there; preflight reports them as `duplicate`.

## When a module diverged BOTH ways against Observable

The sweep above moves a canonical out to consumers. A different case: the canonical and
Observable have each moved since they last agreed, so neither is a refresh of the other and
a jumpgate down would destroy real work. Worked on `robocoop-5` (6 modules in one bundle) on
2026-09-09, `lopebooks@0470770b`.

**Establish it is actually two-sided before treating it as one.** `git log -S` on the bundle
is the cheap test — if a marker from the Observable side appears in no local commit, nothing
was lost locally, it was simply never brought down:

```
for c in $(git -C lopebooks log --format=%h -12 -- notebooks/@tomlarkworthy_robocoop-5.html); do
  git -C lopebooks show $c:notebooks/... | grep -c specLockOn
done          # 0 in every commit -> the 2026-08-18 ship was never jumpgated down
```

**Then classify each divergent cell by which side has tokens the other lacks.** Tokenise both
definitions, take the set differences, and the answer usually falls out without reading either:

```
core.createAgentSession    only-OBS: ACTUALLY, Ambient, CAVEAT …   only-LOCAL: (none)   -> take Observable
engine.systemPrompt        only-OBS: (none)   only-LOCAL: Pyodide, Mount, DATAFLOW …    -> keep local
core.createOpenRouterClient only-OBS: Reasoning, Sampling, WIRE …  only-LOCAL: STREAM_IDLE_MS, AbortController, ECONNRESET
                                                                                        -> hand-merge
```

That test turned 40 apparent divergences into **21 pure additions, 10 one-sided takes and 2
hand-merges**. A third of the apparent conflicts were not conflicts at all: all 10 of
`robocoop-5-context`'s "differs" were compiler formatting the comparator now normalises.

**Write the resolution down as a plan, not as edits.** `tools/scratch/rc5-merge.ts` takes a
JSON plan naming every divergent cell — `take` (replace definition and dep list with
Observable's), `add`, `custom` (a hand-merged body in a file), `import` — and splices the
working copy by AST range, then re-parses before writing. Cells not named are kept local, so
the plan is the record of what was decided about each one. The alternative — editing 40 cells
by hand — leaves nothing to review and no way to tell a deliberate keep from a missed cell.

**Verification, in this order.** Static checks cannot see any of this:

1. `cellwise-diff` the working copy (`… <@a/b> modules/@a/b.js`) until `absent` is empty and
   what remains is only the local-ahead set you meant to keep.
2. `sync-module` into the canonical, then `lope-preflight --baseline <scratch copy>`. The rc5
   merge: **0 new findings, 1 resolved** (an unused `importShim` dep dropped with `applyLib`).
3. Boot it and force the merged cells — `lope-browser-runner <nb> --get-cell <name>`. The
   whole point is the imports: `session` computing at all proves `zeroToolCallGate`,
   `monitorsView`, `rc5_monitorBus`, `rc5_specGate` and `specGateCheck` all resolved.
4. `--run-tests` against the file **and against `git show HEAD:<path>`**. 152/155 both times,
   same three unrelated failures — that comparison is the point; an absolute count says nothing
   (see the `--boot` note at the end of this file).

**What blocks the other direction.** Pushing the local half up needs every module it imports to
exist upstream. `@tomlarkworthy/pyodide` and `@tomlarkworthy/local-disk` both 404 on
`api.observablehq.com`, so srctools' `run_python` work cannot go up, and `systemPrompt` was
held back with it rather than advertise tools that Observable's build does not register.
`robocoop-5-core` and the rest of the engine did go up and now read `== OBSERVABLE`. Check
what a cell imports before assuming a push will land.

## Swapping the frame (lopepage -> lopepage-2)

`sync-module --modernize-frame` is a resync of a different kind: it changes which
modules boot, not just what a block contains.

```
bun tools/channel/sync-module.ts --modernize-frame          # dry run
bun tools/channel/sync-module.ts --modernize-frame --write
```

Per notebook it rewrites only the `"mains"` array of the last parseable
`bootconf.json` block (`lopepage` -> `lopepage-2`, `save-in-place` appended),
installs the two frame modules if absent, and **deletes the old lopepage block**.
The deletion is the part that is easy to get wrong: dropping a module from `mains`
does not stop it running, because module discovery instantiates every module
`<script>` in the DOM. A lopepage block left behind boots a competing GoldenLayout
overlay on top of lopepage-2.

Layout hashes are left alone — lopepage-2 parses the same `R`/`C`/`S` DSL,
recursively, so `R100(S70(x),C30(S50(y),S50(z)))` renders unchanged. (What it does
reject is a stack containing a group, `S(S(),S())`; nothing in the corpus had one.)

Two skips, both mandatory:

- **The module's own canonical notebook.** Deleting the block there destroys the
  module, and the notebook cannot host both frames at once. Caught the hard way —
  the first run emptied `@tomlarkworthy_lopepage.html`, which the next
  `--all-canonical` dry run reported as "canonical has no block".
- **Notebooks where a surviving module still imports lopepage** (`jumpgate` does, in
  two notebooks). Deleting the block there creates a `missing-import`.

The 2026-07-26 run modernised 191 notebooks. `lope-preflight` reported 0 new
findings: every notebook already carried lopepage-2's dependency closure
(`modules`, `visualizer`, `themes`, `runtime-sdk`, `plugin-registry`,
`command-palette`, `claude-code-pairing`, `local-change-history`, `editor-5`) from
the earlier resync sweep, so no `--carry-deps` pass was needed.

Static checks cannot see a frame regression, so sample-boot a handful in a browser
across the layout variants (plain `S`, `R`+`S`, nested `C`, one with file
attachments). Run them **one at a time** — several headless Chromiums loading 2 MB
notebooks concurrently produce screenshot timeouts that look exactly like a wedged
renderer, and a 30-minute A/B chasing one is 30 minutes wasted.

## Switching the theme

The theme is **not** a `bootconf` field. `sync-module --set-theme <name>` switches it
in the three places it is actually baked:

1. The bootloader's `importShim(...css)` list and `document.adoptedStyleSheets`.
2. The `<script id="<url>" data-mime="text/css">` blocks holding those bytes. Nothing
   is fetched at boot, so a URL with no matching block is a silently blank stylesheet.
3. The sibling `.json` spec's `bootconf.theme` — `lope-jumpgate` reads it to pick the
   theme on the next export, so skipping it means the next jumpgate reverts the switch.

A theme is a triple: `theme-X.css` + `abstract-{light,dark}.css` +
`syntax-{light,dark}.css`. Going from a light theme to a dark one swaps all three, so
the target list and its bytes are copied from a **donor notebook already on that
theme** rather than reconstructed from a table — the donor is known to boot.

The other five stylesheets (`global`, `inspector`, `highlight`, `plot`, `index`) and
`file://syntax.css` are theme-independent and byte-identical across themes.

A fourth place exists but is rare: three notebooks ship a baked prerender snapshot
(`<style id="lope-prerender-style">` plus a copy inside the shadow root), holding the
concatenated theme CSS — `themeCss` in exporter-3, the style block contents joined by
`\n` in bootloader order. `--set-theme` rebuilds it. `prerender: true` in bootconf is
a flag for the *next* export, not evidence a snapshot is already baked; check for a
`lope-prerender-style` occurrence that is not the `${ themeCss }` template inside the
exporter-3 module source.

The 2026-07-26 run moved 209 notebooks (207 parchment, 2 near-midnight) to
`ocean-floor` and updated 202 specs; `lope-preflight` reported 0 new findings.

## Cost

The sweep rewrites a block in every one of the 221 notebooks, ~652 MB of new git
blobs. The two submodule object stores are already 3.3 GB and 9.3 GB over 1410
commits (~9 MB/commit), so this is roughly 70 commits' worth of ordinary churn.

## What the static checks catch

`lope-preflight.ts`, browserless, whole corpus in ~4s:

| check | meaning |
|---|---|
| `syntax` | a module block does not parse as ESM |
| `missing-import` | `main.define("module @x/y")` with no embedded `@x/y` block |
| `missing-attachment` | a loader-map name with no matching block |
| `missing-export` | an imported symbol the source block does not define |
| `attachment-after-module` | a module's content block emitted after the module |
| `missing-main` | a `bootconf.mains` entry that is not embedded |
| `duplicate` | a repeated block id |

Findings outside the `bootconf.mains` closure get a `-lazy` suffix: real, worth fixing,
but not a boot regression, so they do not gate.

Two exclusions matter, both false-positive sources found the hard way:
`data-encoding="base64+gzip"` blocks hold encoded bytes rather than source, and
`main.define("module 1")` / `"module d/<hex>@n"` / `"module ${m}"` are Observable
document-id imports and exporter codegen inside string literals, not block ids.

## The `--boot` layer is differential only

`--boot` really instantiates each notebook in node and runs its in-notebook tests. It
catches what static analysis cannot, but its absolute signal is not clean. Compare against a
boot baseline; never read a raw `--boot` count as breakage.

The `Module status must not be unlinked or linking` reports that notebooks embedding the
toolchain tests used to produce on git-clean files were the harness, not the notebooks: its
ESM registry cached raw `vm.Module`s and re-checked `status` per caller, so a concurrent
import handed the linker a module mid-link. Fixed 2026-09-09 by memoising the link+evaluate
promise per specifier. Any boot baseline taken before that date is measuring the old bug.
