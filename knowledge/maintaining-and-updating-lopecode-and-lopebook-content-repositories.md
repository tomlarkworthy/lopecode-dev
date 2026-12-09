---
scope: [local-development, in-notebook]
triggers:
  - "(^Bash |^|[;&|] )(node|bun) +tools/lope-jumpgate\.js"
  - "(^Bash |^|[;&|] )(node|bun) +tools/lope-browser-runner\.ts"
---

# Maintaining and Updating Lopecode & Lopebook Content Repositories

## Source of Truth

**ObservableHQ.com is the canonical source code for all lopecode modules.** The HTML files in the content repositories are generated artifacts — they are bundled from Observable and should be regenerated whenever the Observable source is updated.

The workflow is: **edit on Observable → regenerate HTML via jumpgate → commit to content repo**.

Do not treat the HTML files as source code. If a module needs changing, update it on ObservableHQ first, then regenerate the affected notebooks.

## Repository Structure

- `lopecode/` — Main content repository (submodule at `tomlarkworthy/lopecode`). Contains published notebook HTML files in `lopecode/notebooks/`.
- `lopebooks/` — Development/staging content repository (submodule at `tomlarkworthy/lopebooks`). Contains notebooks in `lopebooks/notebooks/`.

Both repos hold self-contained lopecode HTML files (1-3 MB each). Each core module should have a fresh bundled HTML file here, regenerated after the ObservableHQ source of truth is updated.

## How Notebooks Get Updated

Notebooks originate on [observablehq.com](https://observablehq.com) and are exported to lopecode format via **jumpgate**. Jumpgate fetches a notebook from the Observable API, combines it with a frame (typically `@tomlarkworthy/lopepage`), and serializes everything into a single offline-capable HTML file.

### Automated Export with lope-jumpgate.js

`tools/lope-jumpgate.js` automates the jumpgate process via Playwright:

```bash
# Export a notebook
node tools/lope-jumpgate.js \
  --source @tomlarkworthy/exporter-2 \
  --output lopecode/notebooks/@tomlarkworthy_exporter-2.html

# With debugging
node tools/lope-jumpgate.js \
  --source @tomlarkworthy/exporter-2 \
  --output lopecode/notebooks/@tomlarkworthy_exporter-2.html \
  --verbose --headed

# Custom frame and timeout
node tools/lope-jumpgate.js \
  --source @tomlarkworthy/my-notebook \
  --frame @tomlarkworthy/lopepage \
  --output output.html \
  --timeout 180000
```

| Arg | Default | Description |
|-----|---------|-------------|
| `--source <name>` | the non-frame entries of the output spec's `bootconf.mains` | Observable notebook shorthand. Required only when there is no spec to derive it from |
| `--frame <name>` | the `lopepage*` entry of the output spec's `bootconf.mains`, else `@tomlarkworthy/lopepage` | Frame notebook shorthand |
| `--jumpgate <path>` | `lopecode/notebooks/jumpgates.html` | Path to jumpgate HTML |
| `--output <path>` | (required) | Where to write the exported HTML |
| `--hash <hash>` | existing spec or side-panel | Hash for bootconf (e.g. `#view=@author/notebook`) |
| `--theme <name>` | existing spec or none | Theme name (e.g. `near-midnight`) |
| `--no-carry-mains` | false | Ignore the spec's `bootconf.mains` — the pre-2026-08-13 behaviour. Use when deliberately narrowing what a notebook boots, or to export one source at a time under Observable's rate limit |
| `--dry-run` | false | Print the resolved frame/sources/mains as JSON and exit, without launching a browser |
| `--timeout <ms>` | `120000` | Max wait for export |
| `--headed` | false | Show browser for debugging |
| `--verbose` | false | Show browser console logs |

`--source` stays the primary — it drives the title and the default hash — and carried mains are
appended after it. An explicit `--frame` swaps the recorded frame out rather than adding to it.
The spec's `bootconf` is kept in step with the HTML by the `lope-spec-sync` pre-commit hook.

Jumpgate writes per-module upstream URLs to the `.json` spec file as `"upstreams"`, a `host → module → url` map (currently only `observablehq.com` is populated). For the single-source case the map has one entry; for multi-source bundles it records every primary. `lope-push-ws.js` reads `upstreams["observablehq.com"][--module]` as a default `--target`, so pushes don't need an explicit URL after the first jumpgate. Older specs that only have a top-level `"observablehq.com"` string are still honored as a fallback.

Alongside the URL, jumpgate records `"observable_version"` (monotonic integer from Observable's `version`) and `"observable_update_time"` (ISO timestamp from `update_time`). These are the local "last-known-good" pointers for drift detection — `bun tools/repair/probe-staleness.ts` walks every spec, fetches the current document via `https://api.observablehq.com/document/<author>/<slug>` in parallel, and reports any local version that's behind the remote. Specs missing these fields (older exports) show as `unknown:` until re-jumpgated.

Exit codes: `0` = success, `1` = failure

### An in-place jumpgate rebuilds the *whole bundle*, not one module

Jumpgate reconstructs the notebook from the Observable document plus a frame, so re-exporting
over an existing file to refresh **one** module also replaces everything else in it. Measured on
`@tomlarkworthy_editor-5.html` (2026-08-02, refreshing a single pushed cell):

- **The frame defaults to `@tomlarkworthy/lopepage`** — hash and theme come from the existing
  spec, the frame does not. Pass `--frame @tomlarkworthy/lopepage-2` when that is what the
  notebook uses, or the layout regresses. — *fixed 2026-08-13, see below.*
- **Anything added to the HTML after the last export is dropped.** `@tomlarkworthy/save-in-place`
  — module block *and* its `mains` entry — is in the local file but in neither the Observable
  document nor the frame, so it vanished silently. The notebook still boots; it just loses
  save-in-place. — *fixed 2026-08-13 for anything named in `mains`; still true for a module
  present in the HTML but absent from `mains`.*
- **21 sibling modules were swapped for Observable's current copies**, drifting them off their
  declared canonicals (`lope-sync.ts audit` then showed this notebook as a population of one for
  `lopepage-2`, `cell-map`, `exporter-3`, `themes`, `command-palette`, …). — **still true.**

So: to refresh one module from Observable, jumpgate to a **scratch path**, diff it
(`lope-reader.ts --get-module` for the module, the `<script id>` set for blocks), then apply just
that module with `sync-module`. Jumpgate in place only when the whole bundle is meant to be
re-imported.

#### 2026-08-13: mains and the frame now round-trip

The first two bullets were one defect — `lope-jumpgate.js` never read `bootconf.mains`, so a
regeneration declared exactly `[--frame, ...--source]` and silently dropped every other main.
Reproduced on `@tomlarkworthy_cell-map.html` with the pre-fix tool:

```
recorded  ["@tomlarkworthy/lopepage-2","@tomlarkworthy/cell-map","@tomlarkworthy/save-in-place"]
--source @tomlarkworthy/cell-map
          ["@tomlarkworthy/lopepage",  "@tomlarkworthy/cell-map"]
```

Two losses in one run: the frame downgraded `lopepage-2` → `lopepage`, and `save-in-place` gone.
`mains` now resolves into frame + sources — the `lopepage*` entry is the frame, the rest are
sources — and the same command reproduces the recorded list exactly.

**That works only because the spec is now maintained.** `mains` and `hash` are read from the
`.json` sidecar, which had been written only by jumpgate while `save-in-place` and `sync-module`
rewrote the HTML's `bootconf` block without touching it: on 2026-08-13, **187 of 229 specs recorded
different `mains` than their own HTML**. `@tomlarkworthy_exporter-3.json` was the case that
surfaced it, still carrying `observable_update_time` `2026-07-23T02:55:00.669Z` and
`mains: ["lopepage","exporter-3"]` against an HTML reading
`["lopepage-2","exporter-3","save-in-place"]`.

So `bun tools/lope-sync.ts spec-sync` — already the `lope-spec-sync` pre-commit hook in both
content repos — now resyncs `bootconf` from the HTML block alongside the module hashes, and the
whole corpus was resynced in one pass. `theme` is preserved rather than overwritten: the exporter
never writes one into the block (0 of 231 notebooks), so the spec is its only record. Measured the
same day, `theme` is the **only** key the spec has and the HTML lacks, and the HTML has no key the
spec lacks — which is what makes a whole-object merge faithful. All 205 recorded themes survived
the resync.

Verified by `--dry-run` (which prints the resolved frame/sources/mains without launching a browser)
over all 229 notebooks with specs, after the resync: 212 reproduce their HTML's `mains` exactly, 14
differ only by the frame moving to index 0 (set-identical — a jumpgate export has always emitted
the frame first), **0 lose or gain a main**. Then a real browser export of `cell-map` reproduced
`["lopepage-2","cell-map","save-in-place"]` and booted clean in headless Chromium.

The three frame-only notebooks (`@tomlarkworthy_lopepage.html` ×2, `_lopepage-2.html`) have nothing
but a frame in `mains`, so they still need an explicit `--source`:
`Error: --source is required (no spec bootconf mains to derive it from)`.

Carrying mains means carrying sources, so a multi-main notebook now fetches several Observable
documents per export — the rate-limit hazard `lope-bulk-jumpgate` already hits. `--no-carry-mains`
restores the old single-source behaviour, which is also how to export one source at a time.

### A jumpgate re-mints persistent ids, and now carries them back

`persistentId` (runtime-sdk) is `contentHash(v._name + v._definition.toString())`, so a pid is
a function of the **compiled text** of the cell, not of the cell's identity. Observable's
compiler and exporter-3 lay the same cell out differently — wrapper form (`{return(x)}` against
`{ return x; }`), brace placement, dep order, whitespace — so a jumpgate mints a new pid for a
cell that did not change. Measured 2026-09-27 on a fresh export of
`@tomlarkworthy/exporter-3` against the lopebooks canonical it replaces:

```
392 of 428 pids changed, across 22 of the 50 module blocks
  exporter-3 94/160   annotate 55/55   editor-5 51/148   cell-map 48/95
  visualizer 45/62    js-toolchain 35/36   module-map 19/53   lopepage-2 7/55
```

That matters because a pid is an address. `lp2_anchor` stores `{pid, offset}` to hold the
viewport, annotations key on it, and `persistentIdToVariableRef` is a `Map` from it — so churn
silently detaches stored state from the cells it pointed at, with nothing static to see.

`tools/lope-pid-match.ts` carries the old pids onto the new export. **The jumpgate runs it
automatically**, against the previous contents of `--output`:

```
bun tools/lope-pid-match.ts <new> <old> [--module @a/b] [--write] [--json]

--pid-ref <path>   the reference, when --output is a scratch path with no history
--no-pid-match     (on lope-jumpgate.js) leave every pid fresh
```

Matching is by cell **name**, the half of the hash input that does not depend on the compiler,
and a name must be unique on both sides. Anonymous cells fall back to `cellwise.ts`'s `sig()`
normalised body, and only when that body is unique among the anonymous cells on both sides.
A proposal is **dropped** rather than resolved if it would collide with another cell's final pid
or with any other top-level binding: two cells sharing a pid is worse than churn.

The rewrite is an AST pass over the two sites exporter-3 emits per cell — `const <pid> =` and
`$def("<pid>", name, deps, <pid>)`, plus `$nk`'s per-output-variable array. It is not a textual
rename, because exporter-3's own suite contains the fixture text ``$def("_e3keep", "n", [],
_e3keep);`` inside a template literal, which a search-and-replace would corrupt.

**Held**, on that same export (`scratch/.pid-base.html` against `scratch/.pid-remap.html`):

```
392 pids restored, 0 dropped, 36 left fresh
diff              1568 lines, = 392 x 2 sites x 2 sides, and every hunk is a pid token only
named cell bodies 137/137 identical by sig(), dep lists identical
preflight         3 unused-dep before, the same 3 after
--run-tests       300 tests, 291 passed / 5 failed / 4 timeout — identical sets both ways
second run        0 restored (idempotent)
```

The 36 left fresh are the cells that genuinely did not exist in the reference: 35 named
(`themes.inject`, module-map's 16 `mergeModuleEntries`/`lookupModuleEntry` cells,
observablejs-toolchain's 8 new `test_extractModuleInfo_*`, runtime-sdk's `isImportCell`,
exporter-3's `test_additionalMainUrl_leaves_no_resolutions_pin`) and 7 anonymous whose body
changed. A new cell **should** get a new pid, so that remainder is the correct answer rather
than a shortfall.

**What it does not do.** It cannot recover a pid for a cell that was renamed, nor for an
anonymous cell whose body changed — the identity is genuinely unknown there, and guessing would
point stored state at the wrong cell. `sync-module` needs none of this: it copies a block
verbatim, so no pid is recomputed on that path.

### How lope-jumpgate.js Works Internally

1. Launches Playwright Chromium with `--disable-web-security` (needed for file:// + API fetches)
2. Pre-sets `window.rEPseDFzXFSPYkNz` via `addInitScript` — this overrides `urlQueryFieldView` which reads query params from this global instead of `location.search`
3. Pre-sets `localStorage.frame` — the frame input uses `localStorageView`, not URL params
4. Navigates to the jumpgate notebook HTML with query params: `source`, `load_source=true`, `export_state`
5. Waits for Observable runtime, forces all variables reachable (jumpgate cells are lazy in headless)
6. Polls the `exported` variable until it has a `.source` property
7. Clicks the download button and captures the file via Playwright's download handler

### Output Naming Convention

Notebook files follow the pattern: `@author_notebook-name.html` (slashes become underscores).

Examples:
- `@tomlarkworthy/exporter-2` → `@tomlarkworthy_exporter-2.html`
- `@tomlarkworthy/jumpgate` → `@tomlarkworthy_jumpgate.html`

### One project, one multi-home notebook

A project whose modules are only ever used together ships as a **single** notebook that is home
to all of them. `atproto.html` hosts `at-login`/`at-read`/`at-write`; `corepox.html` hosts 16
modules; `@tomlarkworthy_mip.html` hosts `mip`, `glpk-canonicalization`, `expression-fuzzer`,
`glpk-js` and `mathjs`.

The reason is size. Every export carries the same frame closure, so the five separate exports of
the MIP project (2026-09-08) were 50-55 modules each and mutually near-identical, and the mip
bundle already contained 4 of the 5 as transitive dependencies:

```
                               bytes  modules  project modules it already carried
mip                          2814709       54  mip, glpk-canonicalization, glpk-js, mathjs
glpk-canonicalization        2525890       51  glpk-canonicalization, mathjs
glpk-js                      2503858       50  glpk-js
mathjs                       2533674       50  mathjs
expression-fuzzer            2590952       52  expression-fuzzer, glpk-canonicalization, mathjs
                          ----------
                            12969083
```

The merged replacement is **2741564 bytes / 55 modules** — smaller than the single largest file
it replaced, and 4.7x less than the set. (Sizes from `git cat-file -s` at `lopebooks@338857c4`,
the commit that shipped the five.)

One run, every primary as a `--source`:

```
node tools/lope-jumpgate.js \
  --source @tomlarkworthy/mip,@tomlarkworthy/glpk-canonicalization,@tomlarkworthy/expression-fuzzer,\
@tomlarkworthy/glpk-js,@tomlarkworthy/mathjs,@tomlarkworthy/save-in-place,@tomlarkworthy/module-selection \
  --no-carry-mains --theme ocean-floor \
  --hash "#view=S100(@tomlarkworthy/mip,@tomlarkworthy/glpk-canonicalization,...)" \
  --output lopebooks/notebooks/@tomlarkworthy_mip.html
```

- One `S100(...)` stack is one tab per module, primary first.
- **`module-selection` and `save-in-place` go in `mains` but not in the hash.** A first attempt
  put `module-selection` in the layout as `R100(S75(...),S25(@tomlarkworthy/module-selection))`;
  Tom's correction was "it should not have the module-selector open". As cargo mains they stay
  reachable from the lopepage-2 menu without taking a pane.
- **Everything the hash names must also be a source.** The run before that one listed five
  primaries but still referenced `module-selection` in the hash, and the block simply was not in
  the bundle — caught by diffing the block ids, not by any error:
  ```
  grep -o '<script id="[^"]*"' out.html   ->  no @tomlarkworthy/module-selection, no save-in-place
  ```
  A hash pane naming an unembedded module is silent: the runtime is lazy, so nothing throws.
- 7 primaries in one run exported in **~9 s** with no throttling (2026-09-08, two consecutive
  runs). This contradicts the standing hazard in `resyncing-modules-across-the-corpus.md` that
  even 2 primaries can trip Observable's rate limiter. Both are true — it is intermittent — so
  try the single run first and fall back to solo-export-and-merge only when it actually fails.

Then declare **every** module's canonical to be that one file in `modules/canonical.json`.

### Adding or removing a notebook: what else has to change

The HTML and its `.json` sidecar are not the whole change. Four other things track the notebook
set; three are pre-commit hooks that reject the commit one at a time, so discovering them by
trial costs a round trip each.

| what | how |
|---|---|
| `modules/canonical.json` | one entry per module the notebook is home to |
| `tools/preflight-baseline.json` | `bun tools/lope-preflight.ts --update-baseline tools/preflight-baseline.json <notebook.html>` — merges only the notebooks named and sweeps entries whose file is gone |
| `<repo>/sitemap.xml` | `bun tools/build-sitemaps.ts --only <repo>` |
| `content.json` (root **and** `lopebooks/`) | the catalogue the my-lopebooks index renders. Two copies, both need the edit |

Two of those flags are load-bearing:

- **`--update-baseline`, never `--json`, at the committed baseline.** `--json` writes a *whole*
  baseline for the notebooks the run looked at (`lope-preflight.ts`, the `if (jsonOut)` block),
  so aiming it at `tools/preflight-baseline.json` over a handful of files deletes the other ~230
  entries. `--update-baseline` was added 2026-09-08 after two sessions hand-wrote the merge in
  python; the second one was another session doing the same dance with `foc-viewer`.
- **`--only <repo>`.** The bare `build-sitemaps.ts` rewrites both content repos. Running it
  during the MIP collapse churned all 51 `lastmod` values in `lopecode/sitemap.xml`, which then
  had to be reverted by hand.

`lastmod` comes from `git log -1 --format=%cI` (`build-sitemaps.ts:42`), **not** mtime, falling
back to today only for a path with no commit at all. A changed date is therefore a real commit,
not noise — reverting three of them (`mermaid-lens`, `Feeling_of_Computing`, `linux-claude`) as
suspected mtime churn during the same session was wrong: another session had committed all three
that day, and the revert left those entries stale until the next run.

`bun tools/check-content-index.ts` gates the catalogue. When it was first run (2026-09-08) it
found 7 dangling entries nobody had noticed: `blank-notebook` (lives in `quick_start.html`, as
`canonical.json` already recorded), a `parameteric-svg`/`parametric-svg` typo, and three slugs —
`ndd`, `observable-tour`, `debugger--claude-channel` — whose HTML is not in the repo at all.
`debugger--claude-channel` still has an orphaned `.json` sidecar with no `.html` beside it.

### Bulk Export with lope-bulk-jumpgate.js

`tools/bulk-export/lope-bulk-jumpgate.js` exports multiple notebooks in one run. It drives the `@tomlarkworthy/bulk-jumpgate` module (embedded in `lopecode/notebooks/jumpgates.html` alongside `@tomlarkworthy/jumpgate`) headlessly via Playwright — each notebook gets its own fresh runtime that's disposed after export, keeping memory bounded.

```bash
# Export from a spec file
node tools/bulk-export/lope-bulk-jumpgate.js --spec export_spec.json --output ./exported

# Inline spec for a single notebook
node tools/bulk-export/lope-bulk-jumpgate.js \
  --spec '{"additionalMains":["@tomlarkworthy/lopepage"],"notebooks":[{"name":"@tomlarkworthy/lopecode-tour"}]}' \
  --output ./exported

# With debugging
node tools/bulk-export/lope-bulk-jumpgate.js --spec export_spec.json --output ./exported --verbose --headed
```

| Arg | Default | Description |
|-----|---------|-------------|
| `--spec <path\|json>` | (required) | Export spec: path to JSON file, or inline JSON string |
| `--output <dir>` | (required) | Output directory for exported HTML files |
| `--bulk-jumpgate <path>` | `lopecode/notebooks/jumpgates.html` | Path to bundle containing the bulk-jumpgate module |
| `--timeout <ms>` | `600000` | Max wait for entire export (10 min) |
| `--headed` | false | Show browser window |
| `--verbose` | false | Show browser console logs |

Exit codes: `0` = all exported, `1` = some failed, `2` = setup error

**Spec format:**
```json
{
  "additionalMains": ["@tomlarkworthy/lopepage"],
  "notebooks": [
    { "name": "@tomlarkworthy/lopecode-tour" },
    { "name": "@tomlarkworthy/exporter" }
  ]
}
```

**How it works internally:**

1. Loads the bulk-jumpgate notebook in Playwright with the hash URL `#view=S100(@tomlarkworthy/bulk-jumpgate)` so cells are observed
2. Shims two variables for headless operation:
   - `directoryHandle` → dummy object (skips native File System Access picker)
   - `save_file` → triggers browser downloads (Playwright captures to output dir)
3. Sets the export spec via the textarea input
4. Waits for `main_defines` to resolve (fetches additionalMains from Observable API)
5. Clicks "Start export" — the notebook's own `bulk_export` function drives the flowQueue pipeline
6. Each notebook export: fetches define from API → creates runtime → runs `exportToHTML` → disposes runtime → saves via download
7. Polls the notebook's log textarea for "Export complete."

## Workflow: Updating a Notebook in lopecode

```bash
# 1. Export the latest version
node tools/lope-jumpgate.js \
  --source @tomlarkworthy/notebook-name \
  --output lopecode/notebooks/@tomlarkworthy_notebook-name.html

# 2. Verify the export
bun tools/lope-reader.ts lopecode/notebooks/@tomlarkworthy_notebook-name.html

# 3. Commit and push in the lopecode submodule
cd lopecode
git add notebooks/@tomlarkworthy_notebook-name.html
git commit -m "Update @tomlarkworthy/notebook-name via jumpgate"
git push
cd ..
```

### Mass-fix Workflow: One Module → All Consumer Notebooks

When fixing a shared module (e.g., the bootloader, file-sync, editor-5) you need to land the same change in every notebook that embeds that module as a `<script id="@author/module">` block. Five phases, in order:

**1. Edit and verify locally.** Edit the cell via the pairing channel or by syncing a `.js` source into one canary notebook. Reload and confirm the fix works in the browser.

**2. Open a PR on the lopecode submodule for human review.** The PR should contain *only* the surgical edit to the canonical notebook (e.g., `lopecode/notebooks/@tomlarkworthy_bootloader.html` if the module ships in the bootloader). The mass-sync churn comes later.

```bash
git -C lopecode checkout -b fix-foo
git -C lopecode add notebooks/@tomlarkworthy_bootloader.html
git -C lopecode commit -m "..."
git -C lopecode push -u origin fix-foo
cd lopecode && gh pr create --title "..." --body "..." && cd ..
```

**3. After PR merge, push the cell back to ObservableHQ** (Observable is the source of truth — see `knowledge/pushing-cells-to-observablehq.md`):

```bash
node --experimental-vm-modules tools/lope-push-ws.js \
  lopecode/notebooks/@tomlarkworthy_bootloader.html \
  --module @tomlarkworthy/bootloader \
  --cookies-file tools/.observable-cookies.json \
  --cells inputs
```

The decompilation phase prints one `error loading module module @tomlarkworthy/X RuntimeError: Module status must not be unlinked or linking` per transitive import. These are **non-fatal** — wait for `Push complete!`.

**4. Re-jumpgate the canonical notebook.** This canonicalises the artifact against ObservableHQ so downstream syncs use a real export, not your hand-patched HTML:

```bash
node tools/lope-jumpgate.js \
  --source @tomlarkworthy/bootloader \
  --output lopecode/notebooks/@tomlarkworthy_bootloader.html
```

The diff will be enormous (often 10-20k lines for a 6-line semantic change — Observable reorders things on export). **Trust `grep -c` of your marker string**, not the line count. Verify by reading the cell body in the new file, not the diff.

**5. Bulk-sync to all consumers.** `tools/channel/sync-module.ts` accepts repeatable `--target` flags and glob patterns. It byte-preserves the source's `<script>` tag, so re-syncs against an unchanged source produce zero diff:

```bash
bun tools/channel/sync-module.ts \
  --module @tomlarkworthy/bootloader \
  --source lopecode/notebooks/@tomlarkworthy_bootloader.html \
  --target "lopecode/notebooks/*.html" \
  --target "lopebooks/notebooks/*.html"
```

The source path is auto-excluded from glob expansion, so it never overwrites itself. Output is `updated=N inserted=M unchanged=K failed=L (T targets)`.

**6. Commit + push the mass changes**, then bump submodule pointers in the outer repo:

```bash
git -C lopecode commit -am "Sync <module> fix into N consumer notebooks" && git -C lopecode push origin main
git -C lopebooks commit -am "Sync <module> fix into N consumer notebooks" && git -C lopebooks push origin main
# Outer repo: update submodule pointers without checking out the submodules
git update-index --cacheinfo 160000,<lopecode-sha>,lopecode
git update-index --cacheinfo 160000,<lopebooks-sha>,lopebooks
git commit -m "Bump submodules: <module> fix" && git push origin main
```

#### Gotcha: lopebooks may be on a detached HEAD

The lopebooks submodule often sits at a detached HEAD that's one commit ahead of `main` (in-progress work from another session). Attach to main *without* disturbing the working tree:

```bash
git -C lopebooks update-ref refs/heads/main HEAD
git -C lopebooks symbolic-ref HEAD refs/heads/main
```

Don't `git checkout main` — that overwrites your synced notebooks with the old `main` content.

#### Gotcha: pre-push divergence recovery

If `git push origin main` is rejected because someone else (or another worktree) pushed in the meantime:

1. `git -C <submodule> reset --hard origin/main` — drop your local commit and adopt theirs.
2. Recover any *new* files from your dropped commit via the reflog: `git -C <submodule> show <reflog-sha>:path/to/new-file.html > path/to/new-file.html`.
3. Re-run the bulk sync (step 5) — it's idempotent against the canonical source.
4. Re-commit and push.

The bulk sync is safe to re-run because `sync-module.ts` byte-compares the existing script block against the source's; identical blocks are skipped (`unchanged=N`).

### Replacing a Notebook (e.g., exporter → exporter-2)

```bash
# Export the new version
node tools/lope-jumpgate.js \
  --source @tomlarkworthy/exporter-2 \
  --output lopecode/notebooks/@tomlarkworthy_exporter-2.html

# Remove old, add new, commit
cd lopecode
git rm notebooks/@tomlarkworthy_exporter.html
git add notebooks/@tomlarkworthy_exporter-2.html
git commit -m "Replace exporter with exporter-2"
git push
cd ..
```

## Key Jumpgate Cells (for debugging)

The jumpgate notebook (`@tomlarkworthy/jumpgate` module) has these important cells:

| Cell | Input mechanism | Purpose |
|------|----------------|---------|
| `source` | `urlQueryFieldView("source")` | Observable notebook URL to export |
| `frame` | `localStorageView("frame")` | Frame notebook URL |
| `export_state_text` | `urlQueryFieldView("export_state")` | JSON config for export (title, hash) |
| `load_source` | `urlQueryFieldView("load_source")` | Toggle to trigger API fetch |
| `exported` | computed | Final export result with `.source` (HTML) and `.report` |
| `output` | mutable | Progress updates during export |

## Patching Runtime Variables from Playwright

When driving lopecode notebooks from Playwright, you may need to redefine variables. Key rules:

- **Use `module.redefine(name, inputs, fn)`** — never set `v._definition` directly (it won't trigger recomputation)
- **Find the module owner:** `for (const v of rt._variables) { if (v._name === 'foo' && v._module) { v._module.redefine(...); break; } }`
- **Redefining breaks downstream closures.** If cell B captures cell A's value in a closure, redefining A gives B a new value — but any UI element (button, textarea) that was created by B still holds the OLD closure. The button must also recompute.
- **Prefer changing the notebook HTML** over runtime redefines when possible (e.g., bumping a timeout). Runtime redefines are fragile due to closure propagation.
- **If you must redefine a closure-captured value** (like `timeout_ms` inside a flowQueue), redefine the upstream dependency (e.g., `flowQueue` itself) so the entire chain recomputes. Or better yet, just edit the HTML source.

## Debugging Jumpgate Failures

When jumpgate fails, always rerun with `--verbose`:

```bash
node tools/lope-jumpgate.js --source @tomlarkworthy/notebook --output out.html --verbose 2>&1
```

**Reading the output:** Most browser errors (`invalid module`, `selectVariable is not a function`, `error loading module`) are normal noise from module resolution. Filter for the real signal:

```bash
# Extract only jumpgate log lines
... 2>&1 | grep '\[lope-jumpgate\]'
```

**Common failures:**

| Symptom | Cause | Fix |
|---------|-------|-----|
| `exported variable not found` after timeout | Source notebook doesn't exist on Observable (404) | Verify the notebook name is correct and published on ObservableHQ |
| `page.goto: Timeout` with `networkidle` | Page makes ongoing API requests that never settle | Change `waitUntil` to `'domcontentloaded'` in lope-jumpgate.js |
| `Export error: Load source not ticked` | `load_source` query param not propagating | Check `addInitScript` is setting `window.rEPseDFzXFSPYkNz` correctly |
| `"module N"` reference in exported HTML | Source notebook imports a module that isn't "shared" on Observable | Share the dependency notebook on ObservableHQ, then re-jumpgate |

**Tip:** The jumpgate fetches from `api.observablehq.com` — you can verify a notebook exists with:
```bash
curl -sI "https://api.observablehq.com/@tomlarkworthy/notebook-name.js?v=4" | head -1
# Should return HTTP/2 200, not 404
```

## Tool Reference: lope-reader.ts (Fast Static Analysis)

No browser needed, instant results. Use this for exploring notebook structure without running code. Outputs JSON specs by default.

```bash
# Get notebook spec (JSON: title, bootconf, modules with hashes, files)
bun tools/lope-reader.ts notebook.html

# Get raw source code for a specific module
bun tools/lope-reader.ts notebook.html --get-module @tomlarkworthy/tests

# Generate manifest of all notebooks in a directory
bun tools/lope-reader.ts --manifest lopecode/notebooks
```

### Comparing module versions across notebooks

```bash
bun tools/lope-reader.ts notebook1.html --get-module @tomlarkworthy/view > /tmp/v1.js
bun tools/lope-reader.ts notebook2.html --get-module @tomlarkworthy/view > /tmp/v2.js
diff /tmp/v1.js /tmp/v2.js
```

### Finding where a module is used

```bash
grep -l "module-name" lopecode/notebooks/*.html
```

## Tool Reference: lope-browser-runner.ts (One-off Runtime Execution)

For test runs and runtime queries (starts fresh browser each time):

```bash
# Run all tests in a notebook
bun tools/lope-browser-runner.ts notebook.html --run-tests

# Run tests with JSON output
bun tools/lope-browser-runner.ts notebook.html --run-tests --json

# Filter by module/test name
bun tools/lope-browser-runner.ts notebook.html --run-tests --suite @tomlarkworthy/tests

# Increase timeout for slow tests
bun tools/lope-browser-runner.ts notebook.html --run-tests --test-timeout 60000

# Get computed cell value
bun tools/lope-browser-runner.ts notebook.html --get-cell myVariable
```

Exit codes: `0` = passed, `1` = failed, `2` = error

A test whose value is a string starting `skipped:` (a gate that did not run, with its reason) is reported as skipped
since 2026-12-06: TAP `ok N - name # SKIP reason`, a `# skip N` line, state `skipped` in `--json`. A skip does not change
the exit code. bun-verify reads the same prefix.

## Verifying Exports

```bash
# Check structure (JSON spec)
bun tools/lope-reader.ts lopecode/notebooks/NOTEBOOK.html

# Run tests if the notebook has any
bun tools/lope-browser-runner.ts lopecode/notebooks/NOTEBOOK.html --run-tests
```

## Diagnosing notebook .html diffs

A re-jumpgated `.html` often shows a huge diff (hundreds → thousands of lines) that is almost entirely **bundler/stdlib boot-cell churn** — `htl`, `d3`, `marked`, `lodash`, `stdlib`, `inputs`, `define_builtins`, `boot`, etc. These are NOT pushable to ObservableHQ; they're emitted by the jumpgate bundler from upstream library versions, and ObservableHQ stores cells, not bundles. Don't try to push them.

To find the *actual* cell-level changes in a single module's source, diff the lope-reader output for that module across both versions:

```bash
# Old version (HEAD)
git -C lopecode show HEAD:notebooks/X.html > /tmp/X-OLD.html
bun tools/lope-reader.ts /tmp/X-OLD.html --get-module @user/mod > /tmp/X-OLD.cells.js

# New version (working tree)
bun tools/lope-reader.ts lopecode/notebooks/X.html --get-module @user/mod > /tmp/X-NEW.cells.js

diff -u /tmp/X-OLD.cells.js /tmp/X-NEW.cells.js
```

The diff that comes out of *that* is what you'd actually push via `lope-push-ws.js --cells <name1>,<name2>`. If the per-module diff is empty, the .html change is pure bundler noise — `git checkout` the file or just don't push.

Quick heuristic from the raw HTML diff: cell names like `_htl_*`, `_d3_*`, `_marked_*`, `_lodash*`, `_stdlib*`, `_inputs_*`, `_define_builtins`, `_boot`, `_library` are bundler-internal. Module-author cells (yours) are everything else.
