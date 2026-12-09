# tools/

The files at the top of `tools/` are the core tools: the ones CLAUDE.md, the knowledge docs, the
skills, `tests/` and the content repos' prek hooks name by path. Everything else lives in a
subdirectory.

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
  and `tools/atproto-publish-lexicons.ts`, with no skip: the publish job fails.

Layout decided and applied 2026-12-09. Before it, the top level held about 720 files on disk (591
tracked), 210 of them `corepox-*` and 234 `probe-*` counting untracked ones, because CLAUDE.md tip 7 sent all working files to `tools/`.

## Core tools

### Reading and checking notebooks

| File | Does |
|---|---|
| `lope-reader.ts` | Read a notebook's modules, cells and attachments without running it |
| `lope-sync.ts` | Module checkout, staleness and drift tracking against `modules/canonical.json`; edits bootconf `mains` |
| `lope-preflight.ts` | Static integrity check over the whole corpus; prek hook in both content repos |
| `preflight-baseline.json` | The baseline `lope-preflight.ts --baseline` compares against |
| `lope-token-scan.ts` | Refuse a notebook whose default hash carries a pairing token; prek hook |
| `check-content-index.ts` | Every lopebooks `content.json` entry points at a notebook that exists |
| `probe-staleness.ts` | Compare each notebook spec's `observable_version` with ObservableHQ to find drifted notebooks |
| `code-metrics-cli.ts` | Code metrics over module cells, reusing `@tomlarkworthy/code-metrics` |

### Running notebooks

| File | Does |
|---|---|
| `notebook-import.ts` | Load one module into a headless runtime and read its cells from a script |
| `lope-runtime.js` | `loadNotebook()`: boot a whole notebook in Node (happy-dom) |
| `lope-tests.ts` | Run every `test_*` cell of a notebook, no browser |
| `lope-browser-runner.ts` | Run a notebook in headless Chromium (Playwright) and read values |
| `tools.js` | Runtime helpers evaluated in page context by the Playwright tools |
| `headless-pairing-host.ts` | Hold a notebook open in headless Chromium for a pairing session |
| `bulk-smoke-test.js`, `bulk-smoke-test-worker.js` | Boot each notebook in Node and run its tests, one subprocess each |
| `bulk-browser-validate.js` | Open each notebook in Chromium and report cell errors |

### Exporting and editing notebook HTML

| File | Does |
|---|---|
| `lope-jumpgate.js` | Export one Observable notebook to lopecode via jumpgate |
| `lope-bulk-jumpgate.js` | The same, in bulk |
| `bulk-export-qc.js` | Compare bulk exports against the existing notebooks |
| `lope-pid-match.ts` | Carry persistent cell ids across a re-export |
| `lope-add-attachment.ts` | Add a local file to a notebook as a module's file attachment |
| `lope-fix-attachment-order.ts` | Move a module's attachment blocks ahead of its module block |
| `compute-orphans.py`, `strip-orphans.py` | Find and remove blocks no booted module reaches |
| `spec-notebook.ts` | Build a spec notebook from a seed of cells (the `spec` skill) |
| `sync-wiki.ts` | Push `scope: in-notebook` knowledge docs into `@tomlarkworthy/markdown-wiki` |

### Pushing to ObservableHQ

| File | Does |
|---|---|
| `lope-push-ws.js` | Push cells over Observable's editing WebSocket |
| `lope-push-files.js` | Upload a module's file attachments |
| `observable-auth.js` | REST auth and document lookup shared by the two above |
| `push-cp-docs.mjs` | Worked example of a one-off `modify_node` push, cited by `knowledge/pushing-cells-to-observablehq.md` |
| `observable-next.js` | Editing transport for the new Observable site (Notebooks 2.0) |

### Publishing

| File | Does |
|---|---|
| `atproto-publish.ts` | Publish a notebook as a new revision of an atproto bundle; content-repo CI runs it |
| `atproto-publish-lexicons.ts` | Publish lexicon JSON as `com.atproto.lexicon.schema` records |
| `build-sitemaps.ts` | Sitemaps for tomlarkworthy.github.io; `--check` is a prek hook in both content repos |

### Agent support

| File | Does |
|---|---|
| `lopeteam-state.ts` | Durable state for the `lopeteam` skill |
| `safehouse-adb.sb` | Safehouse profile that `metadev` loads to allow `adb` |
| `claude-code-pairing.js` | A copy of `@tomlarkworthy/claude-code-pairing` from 2026-04; `live-collaboration-…md` still names it as a `sync-module.ts` source, but `lope-sync.ts checkout` is the current way to get a module |
| `package.json`, `package-lock.json` | Part of the dependencies; the repo-root `package.json` holds the rest (`happy-dom`, `linkedom`, `acorn`) |

### Not core, left at the top

`parts.json`, `refs.json` and `.venv-unity/` are git-ignored local data for `tools/corepox/` scripts,
which name them by cwd-relative path. A virtualenv does not survive a move, so they stayed.
The cookie files are `observable-auth.js` state.

### Core directories

| Directory | Holds |
|---|---|
| `lib/` | `notebook-blocks.ts` (script-block parsing), `playwright-chrome.js` |
| `channel/` | `sync-module.ts`: push a module into notebook HTML. The channel server is in `lopecode-plugin/` |
| `triage/` | Includes `cellwise.ts`, `cellwise-diff.ts`: compare modules against Observable cell by cell |
