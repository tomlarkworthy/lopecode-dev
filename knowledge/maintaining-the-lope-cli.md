---
scope: [local-development]
triggers:
  - "^(Edit|Write|MultiEdit) .*lopecode/cli/"
  - "^(Edit|Write|MultiEdit) .*modules/@tomlarkworthy/exporter-3\.js"
  - "(^Bash |^|[;&|] )git +(-C +lopecode +)?tag +cli-v"
  - "(^Bash |^|[;&|] )bun +tools/channel/sync-module\.ts .*exporter-3"
  - "(^Bash |^|[;&|] )node +tools/lope-jumpgate\.js .*exporter-3"
---

# Maintaining the lope CLI

`tools/lope` is how this checkout runs `lope` (`ls`, `cat`, `unbundle`, `bundle`, `test`). It runs the
development copy in `lopecode/cli/` with Bun; the released copy is npm's `@lopecode/cli`. Started
2026-12-10; 0.1.0 published 2026-12-11. 0.1.1 (the Bun pipe fix below, lopecode `0fea4e5`, and
`ls --spec`, `bee9755`) was tagged `cli-v0.1.1` and published 2026-12-11 09:54Z (run 48758311728). 0.2.0 (`lope test`,
lopecode `693ddc3`) was published 2026-12-12 17:30Z, 5 minutes after its job ended (run 49003487412;
its red second attempt is explained in `RELEASING.md`).

## Where it lives

The source is in the **lopecode** repo, not this one: commit changes with `git -C lopecode`.

| file | what it is |
|------|------------|
| `lopecode/cli/lope-cli.js` | the CLI itself, the module `@tomlarkworthy/lope-cli`: commands, parsing, `main` |
| `lopecode/cli/build.mjs` | writes `lope-cli.html`: the exporter-3 notebook with `lope-cli.js` as its only main (git-ignored) |
| `lopecode/cli/core.js`, `blocks.js`, `fs.js` | boots that notebook in-process and gives `main` file access |
| `lopecode/cli/adapters/node.mjs`, `bun.ts`; `bin/lope.mjs` | one adapter per runtime; `bin` picks Bun when `globalThis.Bun` is set |
| `lopecode/cli/headless/` | `lope test` and `lope bundle --prerender`: `host.js` starts `run-tests.js` or `render-prerender.js` in its own process, which boots the notebook with `load-notebook.js` and `capabilities.js` (happy-dom, no browser) |
| `lopecode/cli/commands.test.mjs`, `test-command.test.mjs`, `roundtrip.mjs` | the tests |
| `lopecode/cli/RELEASING.md` | release steps and the release log |
| `lopecode/.github/workflows/cli.yml` | CI: tests on Node 22.15.0 and 24, the command tests again under Bun, a packed install that runs `ls` and `test`; publishes on a `cli-v*` tag |
| `tools/lope` | this checkout's wrapper: rebuilds `lope-cli.html` when `lope-cli.js`, `build.mjs` or the exporter-3 notebook is newer, then runs `bun bin/lope.mjs` |

## A change to the CLI

```sh
cd lopecode/cli
npm test            # builds, then 30 command tests under Node, 18 of `lope test` (they start bun, so it must be on PATH),
                    # and the round trip over notebooks/ (the 48 tests alone: 32 s, 2026-12-12)
npm run test:bun    # the 30 command tests again, under Bun
```

Run both. On 2026-12-11 the Bun adapter cut output off at 65536 bytes through a slow pipe and Node
did not, and CI then ran only one `ls` under Bun, so nothing caught it until it was looked for. A
test now guards that case. npm's 0.1.0 still truncates under `bunx --bun`. Add the test that would have failed before the change.

## `outdated`, `update`, `publish`, `diff`

`update`, `publish` and `dependsOn` in a module's `.json` read imports only after the last `export default function define`: robocoop-5's prompts hold
example imports in strings, which the reader of `ls --spec` counts.

In 0.3.0 (written 2026-12-14, published 2026-12-15). The check of `lopecode/modules/` calls `outdated --json`
(`lopecode/scripts/check-modules.mjs`, with its own tests, which `npm test` runs). A module's hash is the one `ls --spec` prints: md5
of the trimmed text. `lope-sync.ts` strips one newline at each end instead; 227 blocks in the two repos hash differently under the two rules
(2026-12-14), so do not mix them.

`update` writes blocks with exporter-3's `lopemodule` and puts them where the old ones were. It does not go through
`unbundle` and `bundle`, which would write the whole page again and change the block order.

## A change to exporter-3 is a change to the CLI

`lope-cli.html` is built from `lopecode/notebooks/@tomlarkworthy_exporter-3.html`, and `lope bundle`
calls exporter-3's `bundle` cell. A sync-module, jumpgate or save-in-place of exporter-3 into lopecode
therefore changes the CLI's behaviour. `tools/lope` picks the new notebook up on its next run.
Run `npm test` in `lopecode/cli` after one. `cli.yml` also runs on any push that touches that
notebook.

## `tools/lope-runtime.js` is the CLI's file

Since 2026-12-12 it re-exports `lopecode/cli/headless/load-notebook.js`, so a change there reaches
`lope-tests.ts`, `lope-push-ws.js` and the smoke tests as well as `lope test`.

**Do not run `npm install` in `lopecode/cli` of this checkout.** It would put a second happy-dom there.
`tools/lang-experiment/bun-verify/capabilities.ts` (branch `soundscript-experiment`) patches the copy in the root `node_modules`, and its patches
would then do nothing, with no error. The root copy is 20.8.4, the version `package.json` pins; a
newer one at the root needs `test-command.test.mjs` run first, since the capabilities patch happy-dom's internals.

## `ls --spec` must stay byte-identical to lope-reader

`ls --spec` reproduces `lope-reader.ts --compute-imports` (and, for a directory, `--manifest`),
quirks included: any `<script id>`, trimmed text hashed with md5, every `<title>` joined, HTML
comments skipped. `dependsOn` comes from the toolchain's own `extractModuleInfo`, imported, not
copied. The spec files and `lope-sync.ts` compare against that output, so check a change to the
`spec` cell over the whole corpus, not only with the tests:

```sh
S=$(mktemp -d)   # outside the repo
for r in lopecode lopebooks; do
  bun tools/lope-reader.ts --manifest $r/notebooks --compute-imports > $S/reader-$r.json 2>/dev/null
  tools/lope ls $r/notebooks --spec > $S/lope-$r.json
  node -e 'const [a,b]=process.argv.slice(1).map(p=>JSON.parse(require("fs").readFileSync(p)));
    const B=new Map(b.map(s=>[s.notebook,JSON.stringify(s)]));
    const bad=a.filter(s=>B.get(s.notebook)!==JSON.stringify(s)).map(s=>s.notebook);
    console.log(a.length,b.length,"differ:",bad.length,bad.slice(0,5))' $S/reader-$r.json $S/lope-$r.json
done
```

2026-12-11: 52 and 208 notebooks, 0 differing. The first version got 40 titles empty: those pages
open with a comment that mentions `<script … id="...">`, which the scanner took for a script. The
directory order differs (lope sorts by path; lope-reader takes Bun's glob order), which is why the
check compares per notebook.

`lope-sync.ts` (`spec-sync`, including its pre-commit hook path), `lope-jumpgate.js` and
`bulk-export/lope-bulk-jumpgate.js` write spec files with `tools/lope ls --spec` since 2026-12-11; before that they called lope-reader. Checked
the same day: `lope-sync.ts spec-sync --check --rebuild` over both repos printed the same 251 lines
with the old and new code apart from the "regenerating … via" label (19.4 s → 5.4 s; both exit 1
on 499 stale entries already in the corpus), and the hook's add-a-dropped-entry path restored
`@tomlarkworthy/flow-queue` in a copy of `@tomlarkworthy_modules.json` identical to the committed
entry. The automated version of that check, the last test in `tests/tools/lope-sync.test.ts`,
fails in this harness with `posix_spawn EBADF`, with the old code as well. A full jumpgate or bulk
jumpgate was not run; each one's call was run alone (exporter-3; a directory of two notebooks) and
matched lope-reader.
A broken `lope` therefore now breaks spec-sync and jumpgate: run the CLI tests before committing a
CLI change. lope-reader is still the reference for the check above, and four scripts still call it
to read modules (listed in `tools/README.md`).

## Releasing

Follow `lopecode/cli/RELEASING.md`. In short: set the same version in `package.json` and the `VERSION`
cell of `lope-cli.js` (a test fails when they differ), push, wait for the `cli` workflow, then
`git -C lopecode tag cli-vX.Y.Z && git -C lopecode push origin cli-vX.Y.Z`.

- Since 0.4.1 (2026-12-19) the job publishes with npm trusted publishing and no token. The trusted publisher on
  npmjs.com (package Settings) is user `tomlarkworthy`, repository `lopecode`, workflow `cli.yml`, `npm publish` allowed.
  Renaming `cli.yml` stops releases until a publisher with the new name is added there. Only the owner can
  add one (2FA), and it expires if no release goes through it within 2 days.
- A publish that ends in `E404 … or you do not have permission` is a refused exchange, not a missing package. The line
  `oidc Failed token exchange request` in the job's log has the reason. `package not found` there was a publisher that
  did not match (2026-12-19). Correct it on npmjs.com, then
  `gh run rerun <run> --failed -R tomlarkworthy/lopecode` (from this checkout, gh looks in lopecode-dev without `-R`).
- `@lopecode/channel` publishes the same way since 0.6.1: repository `lopecode-plugin`, workflow `publish.yml`.
- No workflow uses the `NPM_TOKEN` secrets that are still on the repos (2026-12-19). They are to be deleted, not renewed.
- **On this Mac a fresh release looks missing.** Aikido Device Protection hides versions it has
  not vetted yet: `npm view` lists none, `npx` fails `ETARGET`, the tarball is a 403. Check the
  registry from outside this machine (the web-fetch agent on `https://registry.npmjs.org/@lopecode/cli`).

## Not done

- No pre-commit hook runs the CLI tests. CI on push is the guard; a local exporter-3 commit is not
  stopped by a CLI failure.
- The knowledge docs shipped into the notebook wiki (`scope: in-notebook`) still say
  `bun tools/lope-reader.ts`; six such docs mention it (`maintaining-and-updating-…` 11 times,
  `notebook-programming-concepts.md` 7). The wiki copies had drifted in all 21 notebooks as of
  2026-12-11, before the `tools/lope` switch, and syncing them is a separate job.
