# tools/

The files at the top of `tools/` are the core tools. A file is core when a content-repo hook or
CI, or another core tool, calls it by path, or when work across many projects uses it (`lope-reader`,
`lope-sync`, `notebook-import` …). A tool that one workflow or skill uses lives in that workflow's
directory, even if CLAUDE.md or a skill names it. Everything else lives in a subdirectory.

## Where a new file goes

| What it is | Where |
|---|---|
| A tool for one project (corepox, tarot, newobs, robocoop-5, cloud-brain …) | `tools/<project>/` |
| A one-off probe, repro, screenshot script or experiment | `tools/scratch/`, which is git-ignored: it stays on this machine |
| A tool the whole repo uses | here, and add a row below in the same commit |

`scripts/commit-guard.sh` refuses an agent's `git commit` that adds a top-level file in `tools/`
without a row naming it in this README. It runs as a Claude Code PreToolUse hook
(`.claude/settings.json`), so a commit from your own shell is not checked. A tool in a subdirectory imports core with `../notebook-import.ts`,
`../lib/…` and so on. Packages resolve from `tools/node_modules` and the repo-root `node_modules`, from any depth.

A core tool does not move. Both content repos call some by path from outside this checkout:
- their prek hooks run `lope-preflight.ts`, `lope-sync.ts`, `lope-token-scan.ts`,
  `check-content-index.ts` and `build-sitemaps.ts`, and read `preflight-baseline.json`. A hook
  skips silently (`test -f … || exit 0`) when its file is missing.
- their `atproto-publish.yml` CI checks out this repo's `main` and runs `tools/atproto-publish.ts`
  and, for lopecode, `tools/atproto-publish-lexicons.ts` and `tools/atproto-publish-modules.ts`, with no skip: the publish job fails.

Layout decided and applied 2026-12-09. Before it, the top level held about 720 files on disk (591
tracked), 210 of them `corepox-*` and 234 `probe-*` counting untracked ones, because CLAUDE.md tip 7 sent all working files to `tools/`.
A first pass that day kept 43 files at the top. A second pass the same day applied the rule above and moved
the rest:

| Moved to | Files |
|---|---|
| `bulk-export/` | `lope-bulk-jumpgate.js`, `bulk-smoke-test.js`, `bulk-export-qc.js`, `bulk-browser-validate.js`: the March 2026 bulk export |
| `repair/` | `lope-add-attachment.ts`, `lope-fix-attachment-order.ts`, `compute-orphans.py`, `strip-orphans.py`, `probe-staleness.ts`, `push-cp-docs.mjs`: corpus repairs, each run once or twice |
| `cw-metrics/` | `code-metrics-cli.ts` |
| `lopeteam/` | `lopeteam-state.ts` (the `lopeteam` skill) |
| `corepox/` | `parts.json`, `refs.json` (git-ignored data) |
| `scratch/` | `claude-code-pairing.js`, an April 2026 module copy, as `claude-code-pairing-2026-04.js` |

## Core tools

### Reading and checking notebooks

| File | Does |
|---|---|
| `lope` | The `lope` CLI (`ls`, `cat`, `unbundle`, `bundle`, `test`) run with Bun from `lopecode/cli/`, the development version of npm's `@lopecode/cli`; rebuilds it when its source or exporter-3 changed. `tools/lope help` |
| `lope-reader.ts` | The older reader. Since 2026-12-11 nothing in `tools/` writes spec files with it (`lope-sync.ts`, `lope-jumpgate.js` and `bulk-export/lope-bulk-jumpgate.js` use `lope ls --spec`, same bytes). Still called with `--get-module` by `robocoop-5/rc5-sandbox.sh`, `prose-qa/pangram-score.ts`, `cloud-brain/library-homes.ts`, and plain by `bulk-export/bulk-export-qc.js`; also the reference the corpus check in `knowledge/maintaining-the-lope-cli.md` compares against. To read a notebook use `lope` |
| `lope-sync.ts` | Module checkout, staleness and drift tracking against `modules/canonical.json`; edits bootconf `mains` |
| `lope-preflight.ts` | Static integrity check over the whole corpus; prek hook in both content repos |
| `preflight-baseline.json` | The baseline `lope-preflight.ts --baseline` compares against |
| `lope-token-scan.ts` | Refuse a notebook whose default hash carries a pairing token; prek hook |
| `check-content-index.ts` | Every lopebooks `content.json` entry points at a notebook that exists |

### Running notebooks

| File | Does |
|---|---|
| `notebook-import.ts` | Load one module into a headless runtime and read its cells from a script |
| `lope-runtime.js` | `loadNotebook()`: boot a whole notebook in Node (happy-dom). Re-exports `lopecode/cli/headless/load-notebook.js` |
| `lope-tests.ts` | Run every `test_*` cell of a notebook, no browser. `lope test` does the same with more of a browser's behaviour; use it for new work |
| `lope-browser-runner.ts` | Run a notebook in headless Chromium (Playwright) and read values |
| `tools.js` | Runtime helpers evaluated in page context by the Playwright tools |
| `headless-pairing-host.ts` | Hold a notebook open in headless Chromium for a pairing session |
| `bulk-smoke-test-worker.js` | Boot one notebook in Node and run its tests; `lope-preflight.ts --boot` and `bulk-export/bulk-smoke-test.js` spawn it |

### Exporting notebook HTML

| File | Does |
|---|---|
| `lope-jumpgate.js` | Export one Observable notebook to lopecode via jumpgate |
| `lope-pid-match.ts` | Carry persistent cell ids across a re-export; `lope-jumpgate.js` imports it |
| `spec-notebook.ts` | Build a spec notebook from a seed of cells (the `spec` skill) |
| `sync-wiki.ts` | Push `scope: in-notebook` knowledge docs into `@tomlarkworthy/markdown-wiki` |

### Pushing to ObservableHQ

| File | Does |
|---|---|
| `lope-push-ws.js` | Push cells over Observable's editing WebSocket |
| `lope-push-files.js` | Upload a module's file attachments |
| `observable-auth.js` | REST auth and document lookup shared by the two above |
| `observable-next.js` | Editing transport for the new Observable site (Notebooks 2.0); `lope-push-ws.js` imports it |

### Publishing

| File | Does |
|---|---|
| `atproto-publish.ts` | Publish a notebook as a new revision of an atproto bundle; content-repo CI runs it |
| `atproto-pull.ts` | The other direction: write the live bundle of each published notebook into its content repository, where git does not have it yet. Writes the files, commits nothing |
| `atproto-publish-lexicons.ts` | Publish lexicon JSON as `com.atproto.lexicon.schema` records |
| `atproto-publish-modules.ts` | Publish the modules of lopecode's `modules/` as `com.lopecode.module` records; lopecode's CI runs it |
| `build-sitemaps.ts` | Sitemaps for tomlarkworthy.github.io; `--check` is a prek hook in both content repos |

### Agent support

| File | Does |
|---|---|
| `safehouse-adb.sb` | Safehouse profile that `metadev` loads to allow `adb` |
| `package.json`, `package-lock.json` | Part of the dependencies; the repo-root `package.json` holds the rest (`happy-dom`, `linkedom`, `acorn`) |

### Not core, left at the top

`.venv-unity/` is a git-ignored virtualenv for `tools/corepox/` scripts; a virtualenv does not
survive a move. The cookie files are `observable-auth.js` state.

### Core directories

| Directory | Holds |
|---|---|
| `lib/` | `notebook-blocks.ts` (script-block parsing), `playwright-chrome.js` |
| `channel/` | `sync-module.ts`: push a module into notebook HTML. The channel server is in `lopecode-plugin/` |
| `triage/` | Includes `cellwise.ts`, `cellwise-diff.ts`: compare modules against Observable cell by cell |
