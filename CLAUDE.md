# Agent Instructions

## Lopecode Development Guide

This repository is designed for agentic development of **lopecode** - a modular, self-serializing notebook system built on the Observable reactive runtime. Cells declare dependencies and automatically recompute when upstream values change — the runtime handles scheduling, not the programmer.

## The Lopecode Project

The aim of Lopecode is to make interactive digatal knowledge creation easier. Easier to author (through bundled authoring tooling), easier to disseminate (via single files with no special runtime, and multiple ways of sharing them (atproto, static file hosting, slack)).

### What is Lopecode?

Lopecode notebooks are single HTML files (1-3MB each). Everything inside is stored uniformly as `<script type="text/plain">` blocks with an `id`, a `data-mime`, and an optional `data-encoding="base64"`. Resolved at runtime via `window.lopecode.contentSync(id)`. By convention:
- **Modules** — `id="@user/module-name"`, `data-mime="application/javascript"`. The Observable notebook source compiled to a `define()` function.
- **File attachments** — `id="@user/module-name/path.ext"` (or legacy `id="file://name"`), MIME-typed (gzipped libs, CSS, images, JSON state, etc.).
- **Bootconf** — `id="bootconf.json"`, JSON config driving `mains` and the default hash layout.
- **Bootloader** — a `<script>` (executable) at the top that initializes the Observable runtime and importmaps.

Work primarily involves authoring new notebooks by composing existing modules differently.

### Running the Agent

The preferred harness is `./metadev`, which uses [safehouse](https://github.com/anthropics/safehouse) to execute Claude Code with `--dangerously-skip-permissions` fully autonomously but safely sandboxed.

### Source of Truth

**ObservableHQ.com is a replica** The HTML files in `lopecode/notebooks/` and `lopebooks/notebooks/` are content respositories for core and user notebooks. When a module changes, sync the changes to ObservableHQ. See `knowledge/maintaining-and-updating-lopecode-and-lopebook-content-repositories.md` for the full workflow.

### File Structure

```
lopecode-dev/
├── lopecode-plugin/             # Channel server + Claude Code plugin (submodule)
│   └── src/lopecode-channel.ts  # The MCP server behind every pairing tool
├── lopecode/                    # Main content repository (submodule)
│   └── notebooks/               # Published notebook HTML files
├── lopebooks/                   # Development/staging content repository (submodule)
│   └── notebooks/               # Staging notebooks
├── tools/                       # Core tools at the top (indexed in tools/README.md); projects in tools/<project>/
│   ├── lope-runtime.js         # Core library: loadNotebook() -> LopecodeExecution
│   ├── tools.js                # Shared Observable runtime utilities
│   ├── lope                    # The lope CLI (ls/cat/unbundle/bundle/test) from lopecode/cli, run with Bun
│   ├── lope-reader.ts          # The older reader; the reference `lope ls --spec` is checked against, and a few scripts' --get-module
│   ├── notebook-import.ts      # Import one module's cells into a node script (headless runtime, no copy)
│   ├── lope-browser-runner.ts          # One-off runtime execution (Playwright)
│   ├── lope-jumpgate.js        # Automated jumpgate export (Playwright); drives lopecode/notebooks/jumpgates.html
│   ├── channel/sync-module.ts   # Corpus tool: push a module into notebook HTML
│   │                            # (the channel SERVER itself lives in lopecode-plugin)
│   ├── staging/                 # Bulk export staging artifacts
│   └── screenshots/             # Test screenshots
├── vendor/                      # Reference submodules
├── tests/                       # Node.js unit tests (node:test)
├── knowledge/                   # Detailed workflow guides (see below)
└── CLAUDE.md                    # This file
```

### Knowledge Directory

Detailed tool reference and workflow guides. Read the relevant file when you need specifics.

Each file's frontmatter carries a `scope:`. `local-development` means this checkout only;
`in-notebook` additionally ships it into the `@tomlarkworthy/markdown-wiki` content blocks via
`bun tools/sync-wiki.ts --write`. Both are enforced — `scripts/check-learnings-triggers.sh`
rejects a doc with no scope or an unknown value, and `sync-wiki.ts` with no arguments exits
nonzero when a notebook's copy differs from the tagged set.

| File | When to read |
|------|-------------|
| `knowledge/maintaining-and-updating-lopecode-and-lopebook-content-repositories.md` | Exporting/updating notebooks, using lope-reader.ts, lope-browser-runner.ts, lope-jumpgate.js |
| `knowledge/maintaining-the-lope-cli.md` | Changing `lopecode/cli` (the `lope` CLI `tools/lope` runs), its tests under Node and Bun, why an exporter-3 change is a CLI change, releasing `@lopecode/cli` |
| `knowledge/bulk-exporting-lopebooks.md` | Bulk export, QC, smoke testing |
| `knowledge/pushing-cells-to-observablehq.md` | Pushing cell changes back to Observable |
| `knowledge/live-collaboration-with-claude-code-pairing.md` | Claude Code pairing: setup, user journeys, MCP tools, distribution |
| `knowledge/development-of-pairing-channel-and-claude-plugin.md` | Channel server architecture, dynamic MCP tools, reactive decoupling patterns |
| `lopecode-plugin/README.md` | The channel server itself — it is a **separate repo** (see below) |
| `knowledge/how-file-attachments-work.md` | File attachment internals |
| `knowledge/lopecode-internal-networking.md` | Fetch/XHR/import interception internals |
| `knowledge/notebook-programming-concepts.md` | Observable runtime internals, lopepage architecture, hash URL DSL |
| `knowledge/what-makes-a-great-lopebook.md` | Quality criteria and best practices for lopebook content |
| `knowledge/js-toolchain-notebook-kit-2-cells.md` | Notebook Kit 2.0 cell compile/decompile (`@tomlarkworthy/js-toolchain`): invertability, multi-out cell model, import handling, ts mode |
| `knowledge/svg-editor-architecture.md` | Growing `@tomlarkworthy/svg-lens` into an SVG editor: layering, the three write-back sinks (source lens / upstream viewof / numerical inversion), interpolated-template holes, gap list |
| `knowledge/training-robocoop-5.md` | Benchmark-driven robocoop-5 improvement: system-vs-raw arms, fidelity anchoring, failure autopsy, what moved numbers, deployment chain |
| `knowledge/resyncing-modules-across-the-corpus.md` | How a notebook gets the latest shared modules (`lopecode/modules/`, since 2026-12-14), and the older corpus sweeps: verifying direction before sweeping, the dependency-gap and block-ordering hazards, the browserless `lope-preflight.ts` gate and why it is differential |
| `knowledge/diagnosing-new-observable-platform-differences.md` | Debugging our notebooks on `new.observablehq.com` (notebook-kit runtime): viewed-vs-imported environments, the `newobs-*.ts` probe tools, offline repro against `vendor/notebook-kit`, in-flight fix testing, per-importer import resolution, known `Mutable`/`FileAttachment`/naming differences |
| `knowledge/designer-resources-for-notebooks.md` | Lopecode's inputs + themes as a Claude Design system: what is in `lopecode/design`, how `/design-sync` is run against it, the three overflow defects and their measurements, how to check a designer's bound copy is current, what is not done |
| `knowledge/preparing-a-good-claude-design-spec-handover.md` | Writing a brief for the Claude Design agent: the boxed not-your-concern list, the from-source inventory of every control/message/state, named artboards, zip packaging — and the Ledger v1 handover that failed without them |
| `knowledge/effective-use-of-fable.md` | Running economically on Fable 5 (2x Opus 5): what to route through subagents, which `model` to pin on an Agent call, when to compact. Injected automatically by `scripts/learnings-model-policy.sh` on a Fable session; `scripts/agent-model-gate.sh` blocks an Agent spawn that does not pin `model`. |
| `knowledge/publishing-and-reading-atproto-records.md` | Anything on atproto: the DIDs/handles/PDSes, lexicon resolution and publishing a schema (CI only), at-write's records and rkeys, notebook CI publish, Cloud Brain's pds/library/bluesky/feed/delve, the gotchas |
| `knowledge/working-with-cloud-brain-remote-lopecode-cluster.md` | Cloud Brain (`tools/cloud-brain/`, `cb4`): where its documents are, its parts, Tom's standing rules, and which of the three pages below to read |
| `knowledge/calling-a-cloud-brain-from-this-checkout.md` | `brain.ts curl`, the state file, a token for an agent, the health check, the logs, the knowledge docs in the Brain's search |
| `knowledge/changing-and-deploying-a-cloud-brain-worker.md` | The change routine for a seed: build, test, deploy under the lock, `redistil`/`apply`/`saw`/`confirm`; a Playwright script in `tools/`; where a service keeps files |
| `knowledge/pairing-with-the-cloud-brain-page.md` | Pairing with the Brain's page on this machine or in a browser of the cluster (`brain.ts page up`) |

### Which Tool to Use

| Task | Tool | Speed |
|------|------|-------|
| **List a notebook's modules, files, boot list; a module's cells and imports** | `tools/lope ls nb.html[:@user/mod]` (`--json`) | ~0.07s |
| **Print a module, one cell, a file or any block** | `tools/lope cat nb.html:@user/mod[#cell \| /file.csv]`, `nb.html:bootconf.json` | ~0.06s |
| **Run a notebook's `test_*` cells, no browser** | `tools/lope test nb.html[:@user/mod[#test_x]]` (`--filter`, `--boot`, `--hash`, `--setup`, `--report`/`--baseline`) | ~2s + the tests |
| Notebook ↔ directory of files (modules/, files/, lopecode.json) | `tools/lope unbundle nb.html dir/`, `tools/lope bundle dir/ -o nb.html` — for one notebook's own edits; corpus module sync stays with `lope-sync.ts`/`sync-module.ts` | ~0.1s |
| **Get a module `.js` to edit** | `lope-sync.ts checkout` (never grep for a copy) | Instant |
| **Check a working copy is still fresh** | `lope-sync.ts status` | ~1s |
| **Find modules whose copies have drifted** | `lope-sync.ts audit [--module X]` | ~1s |
| **Change which modules a notebook boots** | `lope-sync.ts mains list\|add\|remove <nb.html> [@a/b] [--before @c/d]` — edits `bootconf.json` `mains` only; never edit it with a regex (exporter-3's source contains a bootconf template that a regex matches) | Instant |
| **Check the corpus for broken notebooks (no browser)** | `lope-preflight.ts [--baseline f] [--boot]` — module graph + per-cell dep skew (`unused-dep`/`undeclared-ref`). Also a prek pre-commit hook in both content repos, judged against `tools/preflight-baseline.json`, scoped to the notebooks being committed | ~7s / ~60min |
| **Is a notebook behind the shared modules?** | `tools/lope outdated nb.html --from lopecode/modules` | ~0.1s |
| **Bring one notebook up to date** | `tools/lope update nb.html --from lopecode/modules`, then `tools/lope test nb.html`. Only the notebook being committed; there are no corpus sweeps since 2026-12-14 | ~0.1s + the tests |
| **Make a notebook's copy of a module the shared latest** | `node lopecode/scripts/check-modules.mjs nb.html` prints the `tools/lope publish … --base <hash>` to run | ~0.2s |
| Is a minority canonical ahead or behind? | `triage/cellwise.ts --all-minority` (asks Observable; compares cells, deps and imported symbols) | ~15s whole corpus |
| **Why does a cell differ from Observable?** | `triage/cellwise-diff.ts @a/b <lopecode\|lopebooks\|path.js>` — prints both sides of everything cellwise counts | ~1s |
| Reuse a notebook module's functions in a script | `notebook-import.ts` (don't copy code) | Instant |
| **Notebook spec JSON** (a notebook's sibling `.json`: md5 per module, `dependsOn`/`dependedBy`); one per notebook for a directory | `tools/lope ls nb.html --spec`, `tools/lope ls dir/ --spec` — same bytes as `lope-reader.ts --compute-imports` / `--manifest` | ~0.8s / ~3s for lopebooks |
| One-off test run, get computed values | `lope-browser-runner.ts` | ~10s startup |
| Iterative development, pair programming | Pairing channel + MCP tools | Real-time |
| Export notebook via jumpgate | `lope-jumpgate.js` | ~7s |
| Push cells to ObservableHQ | `node --experimental-vm-modules tools/lope-push-ws.js` | ~5s |
| Push file attachments to ObservableHQ | `node tools/lope-push-files.js` (names are one-shot per document) | ~1s each |
| **Ship the knowledge docs into the notebook wiki** | `sync-wiki.ts` — pushes every `scope: in-notebook` doc into `@tomlarkworthy/markdown-wiki`; no args = check, exit 1 on drift | ~3s |
| Bulk export notebooks | `bulk-export/lope-bulk-jumpgate.js` | ~7s each |
| Smoke test notebooks in Node.js | `bulk-export/bulk-smoke-test.js` | ~5s each |
| QC bulk exports against reference | `bulk-export/bulk-export-qc.js` | Instant |
| Claude <-> notebook channel | `lopecode-plugin/src/lopecode-channel.ts` | Real-time |
| Claude <-> notebook channel (npm) | `bunx @lopecode/channel` | Real-time |
| Create new notebook with pairing | See `knowledge/live-collaboration-with-claude-code-pairing.md` § "Creating a New Notebook" | ~2min |
| Define cells via Observable source | `define_cell` MCP tool (via pairing channel) | Instant |
| List cells with source/inputs | `list_cells` MCP tool (via pairing channel) | Instant |
| Export/save notebook in place | `export_notebook` MCP tool (via pairing channel) | ~5-10s |
| **Review a notebook or doc you just wrote** | `/review-notebook <path>` — one fresh-context subagent, read-only, reports findings | minutes, background |

### Cells vs Variables

**Important distinction:**
- A **cell** is Observable source code (what you write)
- A **variable** is a runtime entity (what gets executed)

A single cell can create multiple variables:
- `viewof foo = ...` creates two variables: `viewof foo` (the DOM element) and `foo` (the extracted value)
- `mutable bar = ...` creates three variables: `initial bar`, `mutable bar`, and `bar`

### Lopecode Cell Format

Cells are JavaScript functions in this format:
```javascript
const _cellName = function _cellName(dep1, dep2, md){return(
  md`# Title`
)};
```

Key patterns:
- `md` dependency = markdown cell
- `Inputs` dependency = form inputs
- `htl` dependency = HTML templating
- `_` prefix = internal/named cells
- Numeric names (`_0`, `_1`) = anonymous cells

### Development Workflow

**Notebooks are self-modifying** - they can re-export themselves from the browser. The typical workflow is:

1. **Agent prepares changes** - Write cell modifications as patches or descriptions
2. **Human applies changes** - Open notebook in browser, edit cells, re-export
3. **Agent verifies** - Check the re-exported file for expected changes

Since re-exporting is a human-driven process, agents should:
- Provide clear cell-by-cell change instructions
- Reference cells by module and name (e.g., `@tomlarkworthy/exporter._parameters`)
- Use the tools to read existing cell content before suggesting modifications

### Key Modules

| Module | Purpose |
|--------|---------|
| `@tomlarkworthy/exporter` | Self-serialization to HTML |
| `@tomlarkworthy/lopepage` | Multi-notebook UI layout |
| `@tomlarkworthy/editor-5` | CodeMirror-based code editor (latest) |
| `@tomlarkworthy/observablehq-lezer` | Vendored Observable-JS lezer parser used by editor-5. Built from the dormant [observablehq/lezer](https://github.com/observablehq/lezer) (last commit 2022); grammar does **not** support `?.[` / `?.(` (optional-chain computed-access / optional call) — these render as red squiggles via the lint extension. Migration tracked in issue #23. |
| `@tomlarkworthy/view` | Composite views and reactive forms |
| `@tomlarkworthy/testing` | Reactive unit testing |
| `@tomlarkworthy/robocoop` | AI collaboration features |
| `@tomlarkworthy/module-selection` | Module composition UI |

### Running Node.js Unit Tests

```bash
node --test tests/notebooks/*.test.js
bun test lopecode-plugin/tests/lopecode-channel.test.ts
```

### Tips for Agents

1. **Never read entire HTML files** - Use the tools to extract relevant parts
2. **Start with spec** - Run `tools/lope ls <nb.html>` first to understand a notebook, then `tools/lope cat <nb.html>:<module>` to read a module. `tools/lope` runs the development `lope` CLI from `lopecode/cli` with Bun; changing the CLI itself: `knowledge/maintaining-the-lope-cli.md`
3. **Use pairing channel for iteration** - Connect via MCP for live define/eval/watch
4. **Provide precise instructions** - Reference cells by `module.cellName`
5. **Tests need observation** - Either force reachability or use hash URL with tests module
6. **Git works** - Despite file sizes, diffs are readable because content is uncompressed
7. **Keep working files in project** - Avoid `/tmp` directory. A script for one project goes in `tools/<project>/`, a one-off probe in `tools/scratch/`. The top of `tools/` is core tools only, listed in `tools/README.md`; `scripts/commit-guard.sh` refuses a new top-level file the README does not name
8. **Editing a module — the notebook HTML is the source of truth, the `.js` is a working copy.**
   ```
   bun tools/lope-sync.ts checkout @tomlarkworthy/foo      # from the DECLARED canonical
   …edit modules/@tomlarkworthy/foo.js…
   bun tools/lope-sync.ts status                           # clean / modified / STALE / DIVERGED
   bun tools/channel/sync-module.ts --module @tomlarkworthy/foo \
     --source modules/@tomlarkworthy/foo.js \
     --target <canonical>.html
   ```
   Give the canonical as the only `--target`. Other notebooks take the change when they are next committed. If the module is in
   `lopecode/modules/` (76 that many notebooks share; `lopecode/modules/README.md`), then also
   run `node lopecode/scripts/check-modules.mjs <canonical>.html` before you commit, run the `lope publish … --base` it prints (with `tools/lope`), and commit both. If it
   says newer changes may be missing, bring them in first: a publish on top of them removes them everywhere. The pre-commit hook refuses a notebook
   that is behind `lopecode/modules/` or that changed a shared module without publishing it or listing it under `draft` in its `.json`.

   Then tell the user to hard reload (Cmd+Shift+R). `--target` takes multiple values or a quoted glob; the source is auto-excluded so it never overwrites itself. Sync-module only handles the module `<script>` block — if the module owns file attachments and the target lacks them, re-jumpgate that target.

   **Never pick a canonical by grepping.** A module is embedded in up to 218 notebooks and most copies are stale; `modules/canonical.json` declares the real one per repo (23 modules are canonical in *both* — lopebooks is staging, lopecode is published). `sync-module` refuses a `--source` that isn't declared canonical, and refuses a push whose canonical moved since checkout (a save-in-place, a jumpgate, another agent). Those refusals are the safety net — don't `--force` past one without understanding why it fired; run `lope-sync.ts pull` instead.

   **`upstream: null` means there is nothing to jumpgate.** Most modules are published as `@tomlarkworthy/<name>`, so a stale canonical is fixed by jumpgating down from Observable. A few are owned by a host notebook instead (a blog post embedding its own widget) and were never published — `canonical.json` records that as `"upstream": null`, and `api.observablehq.com/....js` 404s for them. Read it with `upstreamFor(moduleId)` rather than probing. A string value means published under a different slug. Don't assume ownership from a filename: `atproto.html` hosts `at-login`/`at-read`/`at-write`, and a notebook that merely *boots* a module is usually a consumer, not its home.

   **A `.js` already sitting in `modules/` is not evidence of anything.** Most of that directory is a frozen bulk extraction from commit `e6a8bc5` (2026-07-21) that has never been refreshed — it is still tracked in git for now, but it is not authoritative. Run `lope-sync.ts status` (tracked checkouts) or re-`checkout` before trusting any file there.
9. **Prefer imports over private APIs** — Never access private runtime properties (`mod._runtime`, `variable._module`) or internal builtins (`__ojs_runtime`) when the same value is available as an import. Use `@tomlarkworthy/runtime-sdk` for `runtime`, `main`, `onCodeChange`, `importShim`. Use `@tomlarkworthy/fileattachments` for `getFileAttachmentsMap`. Imports are stable, private APIs break.
10. **Blank notebook (theme but no content)?** - Check the `bootconf.json` script in the HTML. An empty `"mains": []` means no modules are booted. Fix by adding lopepage and the main module name (e.g. `["@tomlarkworthy/lopepage", "@tomlarkworthy/my-notebook"]`)
11. **Use `git -C <path>` instead of `cd <path> && git ...`** - Chained `cd` commands silently leave you in the wrong directory if any earlier command fails (the `&&` short-circuits but the shell's cwd is already changed). `git -C <submodule> status` is unambiguous and stateless. Same applies to running tools across both `lopecode/` and `lopebooks/` submodules in one session.
12. **The channel server lives in its own repo, vendored as a submodule.** `@lopecode/channel` — the MCP
   server behind every pairing tool (`define_cell`, `eval_code`, `qa_*`, …) — is its own
   repository, [`tomlarkworthy/lopecode-plugin`](https://github.com/tomlarkworthy/lopecode-plugin),
   vendored here as the `lopecode-plugin` submodule (`git submodule update --init lopecode-plugin`). It owns its source (`src/`),
   tests, build, npm package and Claude Code plugin manifests, and releases itself on a `v*`
   tag. Edit the channel there, not here. `.mcp.json` and the PostToolUse hook in
   `.claude/settings.json` both resolve `lopecode-plugin`, so the submodule must be initialised
   for pairing to work. Only `tools/channel/sync-module.ts` stayed behind — it is a corpus tool
   that merely shared the directory.
13. **Channel server is sandboxed (safehouse) — don't write to `~/...`** - The channel server runs under safehouse and cannot create files under the user's home directory (`~/.cache`, `~/Library`, etc. → `EPERM`). For runtime artifacts a backend tool needs to write (fakefs roots, lock files, caches), default to `/tmp/...`. Tip 7 still applies to *Claude's* test/working files — those go in `tools/` to avoid permission prompts. The two rules don't conflict because they apply to different processes.
14. **See `knowledge/notebook-programming-concepts.md`** - Contains critical info on:
   - Observable runtime lazy evaluation (cells only compute when observed)
   - Lopepage hash URL DSL for multi-module layouts
   - Natural test observation via `latest_state` Map
   - How to force cell computation with `_reachable` and `_computeNow()`
15. **Writing style** - Terse and factual, do not use hyperbole, metaphors or similes in public facing documentation. **Before writing or substantially editing any doc** — `knowledge/*.md`, `plan/*.md`, notebook `md` cells, a README, a PR body — invoke the `document` skill. It carries the house standard (evidence-first, drawn from the hand-written docs) and the specific failure modes of unaided LLM prose here.
16. **Be terse in comments** - Default to no comment. When one is warranted (non-obvious *why*), keep it to one short line.
17. **Never copy notebook code into scripts — import it.** When a node/bun tool needs logic that already lives in a notebook module (a metric, a parser, a formula, a transform), do **not** reimplement or copy it — that copy silently drifts from the canonical source (observed: a hand-copied `code-metrics` formula diverged on cyclomatic complexity). Reuse the real cell instead. Three paths, lightest first:
   - **One module's cells/functions** → `bun tools/notebook-import.ts` (`importNotebookModule(jsPath, { overrides })`) — loads the module into a headless `@observablehq/runtime`, `await m.value("cellName")` returns the cell's value (a function cell gives you a reusable function; a data cell gives computed data). `overrides` inject deps a cell needs (a `require`-based or browser-only builtin, or a feeder input). No browser, no DOM. See `tools/cw-metrics/code-metrics-cli.ts` for a worked example (it feeds `allCells` and reads the real `metricsRows`).
   - **A whole notebook** (needs importmap / file attachments) → `tools/lope-runtime.js` `loadNotebook()`.
   - **Full browser fidelity** (real DOM/APIs) → drive it in Playwright like `tools/lope-jumpgate.js` and read `__ojs_runtime` cell values via `page.evaluate`.
18. **A fresh agent reviews what you write, always.** After authoring or substantially editing a notebook module, a spec notebook or a doc (`knowledge/*.md`, `plan/*.md`, a README), run `/review-notebook <path>` before reporting the work done. It spawns one subagent with no context from this session; the session that wrote a file cannot see what the file fails to say. Save or `export_notebook` first (the reviewer reads the file on disk), carry on while it runs, then verify and act on each finding and report what was done with it. No change is too small to skip it. `/qa-notebook` is the separate browser pass and does not replace it. A `git push` of lopebooks or lopecode is refused by `scripts/review-push-gate.sh` while a notebook whose own module changed has no review on record (this session's transcript, or a `runs.md` line dated on or after its last commit).
