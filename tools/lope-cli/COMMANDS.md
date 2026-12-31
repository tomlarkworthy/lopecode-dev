# `lope`: a command line for lopecode developers

A design, 2026-12-10. `ls`, `cat`, `unbundle`, `bundle`, `test` (0.2.0, 2026-12-12), `help` and `version` are built, in `lopecode/cli/`, packaged as `@lopecode/cli` and run in lopecode-dev as `tools/lope`; nothing else is.

The reader is someone who makes lopecode notebooks: one or a few, in their own directory, without
this checkout's corpus tooling. Maintaining the lopecode and lopebooks corpus is a separate job;
its commands are kept out of the tree (see "Maintainer commands" at the end). `README.md`
compares the wrappers (compiled Bun, Node through npx, QuickJS); none is chosen yet.

**Built 2026-12-14 (0.3.0):** `diff`, and `outdated`, `update` and `publish --to <dir>` with a directory of modules or a notebook as the
other side, named by `--from` or `--to`. A recorded origin, the registry and the servers below are still design.

Decisions marked **(Tom, 2026-12-10)** were made in review of an earlier draft.

## The model

A notebook is one HTML file with two kinds of content.

**Blocks.** A block is a `<script>` with an id. Most are `type="text/plain"`. The kinds are:
- modules (`@user/name`);
- files that belong to a module (`@user/name/data.csv`);
- system blocks: the runtime, `es-module-shims` and the inspector;
- `bootconf.json`, which says which modules boot and which layout the page opens with.

**The frame.** Everything else:
- the `<head>`, with the title, description and `og:` card tags;
- the prerendered body (`<div id="lope-prerender">`);
- the executable `networking_script`, bootloader (`main`) and `streaming_sentinel`, which sets
  `window.__lopeStreaming = false` and must come after every block;
- an inline `<style>`, HTML comments and the closing tags.

On save, the exporter reads the card tags back from the live page
(`@tomlarkworthy/exporter-3`).

The blocks are structured data, and their bytes are not significant **(Tom, 2026-12-10)**. A
bundler can write them in exporter-3's order. Exporter-3 generates the frame; see below. Block
order matters in two known cases:
- a module's file blocks must come before the module. The rule is stated in
  `knowledge/resyncing-modules-across-the-corpus.md`, "Ordering". The evidence is a measurement of
  2026-08-13, served by the rate-limited `scratch/rmbt/slow-serve.ts`: 17 of 17 assertions passed in
  the right order, and 4 failed with the module first, with no page error. To rerun it, serve the
  notebook with `slow-serve.ts` and pass its http URL to `scratch/rmbt/probe-annotations-3.ts`;
- `streaming_sentinel` comes last; the streaming loader waits on the flag it sets.

Measured 2026-12-10 with
`bun tools/lope-cli/probes/roundtrip-probe.ts lopecode/notebooks/quick_start.html lopebooks/notebooks/soundscript.html`:

```
quick_start.html   4.9 MB  147 blocks  1543 bytes outside blocks (head 1081)
soundscript.html   5.9 MB  124 blocks  1538 bytes outside blocks (head 1098)
```

The block counts include `main`, `networking_script` and `streaming_sentinel`, which `unbundle`
puts in the frame. Some block ids do not have the `@user/name` form. In `quick_start.html` they
are:
- CSS blocks named by URL (`https://raw.githubusercontent.com/…/global.css`);
- a legacy `file://syntax.css`;
- `d/57d79353bac56631` and `d/c2dae147641e012a@46`, which are modules imported by hash.

**Addresses.** The CLI uses one address form:

```
nb.html                       the notebook
nb.html:@me/plot              a module
nb.html:@me/plot#chart        a cell of that module
nb.html:@me/plot/data.csv     a file of that module (its block id)
https://…/nb.html:@me/plot    the same, in a notebook on the web (read-only)
@tom/plot                     a module in the registry (com.lopecode.module)
observable:@tom/plot          a public Observable notebook, through its export path
```

Parsing, in order:
1. A leading `observable:` is a scheme. What follows is a module id with no notebook.
2. A bare `@user/name` is a registry module.
3. Otherwise the module part starts at the last `:@`, so the `:` in `https:` is not a separator.
4. A block whose id does not begin with `@` is written in quotes after a `:`:
   `nb.html:'d/57d79353bac56631'`. The part starts at the last `:'`. As built, the quotes may be left
   out when the notebook part ends in `.html`: `nb.html:bootconf.json`.

Every command that reads takes any of these forms. Completion follows from the form: after `:` it
lists the notebook's blocks, and after `#` the module's cells.

## The unbundled directory

`unbundle` writes each module as its raw source, the compiled `define()` JavaScript the block holds,
unchanged **(Tom, 2026-12-10)**.

**The frame is not stored as HTML, because exporter-3 generates it.** Its `lopebook()` cell builds
the whole page from named parameters:
- `title`, `description`, `image`, extra `metas`, and `head`;
- `bodyPrepend`, which holds the prerender: a theme `<style>`, the `<div id="lope-prerender">`
  snapshot (with the theme CSS again inside it) and a cleanup script, all built by `book` from
  `prerenderHTML` and the CSS blocks;
- `cssUrls` and `bootloader`;
- `blocks`.

Those are the only free parts. `agent_orientation`, `networking_script` and the sentinel are fixed
by exporter-3. Read 2026-12-10 from the `@tomlarkworthy/exporter-3` block of `quick_start.html`.
So the directory stores the parameters:

```
chart/
  lopecode.json                       title, description, image, metas, head, cssUrls, bootloader,
                                      boot list, layout, order policy, each module's origin
  prerender.html                      prerenderHTML: the snapshot alone; book rebuilds the rest
  modules/@me/chart.js                a module block, verbatim
  files/@me/chart/sales.csv           a file, decoded
  system/@observablehq/runtime@6.0.0.js   a system block, decoded
  other/<encoded id>                  any block whose id is a URL, file://… or d/…, under its id, percent-encoded
```

**Block order is a function, not a list, so `bundle` needs no booted notebook.** Exporter-3
already orders blocks without the import graph. From its `streamingModuleOrder` cell:

```
// Small blocks first, so each one unblocks the parser sooner: bootconf-declared mains lead (they
// boot the page), then every other module in ascending emitted-block size … Ties break
// alphabetically, so order depends only on content … The import graph is ignored:
// define-time contentSync only needs each module's own attachments to precede it.
```

The inputs are the boot list and each module's emitted block, which includes its files. Both can
be had from the directory. Per-block placeholders in a stored frame were considered and not taken:
the next save from the browser would reorder by size anyway, and a block added in the directory
would have no placeholder.

**The order policy can become a parameter.** `size-asc` is today's, and the only one. Not done
yet: `book` writes `bootconf.json` from a fixed template (`mains`, `hash`, `headless`, and optional
`tick`, `tickDelayMs` and `prerender`), so any other key is dropped by the next browser save. The
key has to go into that template first. Then all three writers can apply the same policy:
- a save from the browser;
- `lope bundle`;
- lopecode.com, which assembles a notebook from a bundle record's files.

The bundle lexicon's `fileEntry` has no position field. The `files` array is ordered, in whatever
order the publisher wrote. Not checked:
how the lopecode.com worker orders blocks today. Its code is on Cloud Brain, not in this
repository.

**Built, 2026-12-10: `unbundle` and `bundle`, in `lopecode/cli/`.** Permission to change exporter-3
was given **(Tom, 2026-12-10)**. The change, in both canonical notebooks:
- `bundle({mains, specs, options, system, bootloaderSource})` is `book`'s body, moved unchanged.
  `book` calls it with specs from the live runtime; the CLI calls it with specs read from the
  directory.
- `book` took the system blocks from exporter-3's own cells, and fetched the bootloader from
  Observable whenever the bootloader was not a main. `system` and `bootloaderSource` are now inputs,
  so a bundle uses the notebook's own copies and needs no network.
- `lopemodule` takes a file as `{bytes, mime}`, so it needs no `fetch`.

Three details differ from the plan above:
- system blocks are kept compressed, as `system/<id>.b64`, not decoded;
- module files keep exporter-3's `</scr\ipt` escape, which cannot be undone;
- the prerender's theme CSS is regenerated from the CSS blocks.

Results, in `lopecode/cli/README.md`:
- two fresh browser exports came back byte for byte;
- all 52 notebooks in `lopecode/notebooks/` keep every block and are stable on a second pass;
- a re-bundled `quick_start.html` boots with the same 4,092 variables and 2,359 ok cells as the
  original.

**Into an existing page.** `bundle chart/ --into site/page.html --at '#demo'` writes the blocks,
the networking script and the bootloader into an ordinary HTML page at a mount element, in place of
`lopebook()`'s page. The page's own head and body stay as they are. Not checked: whether the
bootloader and lopepage work when they do not own the document. Both read `location.hash` for the
layout.

## Example sessions

The commands below come from these sessions. Only `ls`, `cat`, `unbundle`, `bundle` (without `--into`) and `test` (without `--on`) run yet.

```sh
# start a notebook and work on it in the browser
lope new chart.html                       # from the blank template
lope open chart.html                      # browser with the editing modules added; Save writes chart.html

# see what is in it
lope ls chart.html                        # modules, files, what boots, the layout
lope ls chart.html:@me/chart              # cells, their inputs
lope cat chart.html:@me/chart#data        # one cell's source

# reuse modules
lope add chart.html @tom/plot-helpers     # from the registry, with its imports and files
lope add chart.html observable:@tom/plot  # from Observable's public export
lope add chart.html other.html:@tom/x     # from another notebook
lope outdated chart.html                  # modules whose origin has a newer version
lope update chart.html @tom/plot-helpers
lope rm chart.html:@tom/plot-helpers      # refuses while another module imports it

# files
lope add chart.html:@me/chart ./sales.csv           # becomes @me/chart/sales.csv

# edit with an editor, git and an agent, then put it back
lope unbundle chart.html chart/
$EDITOR chart/modules/@me/chart.js
lope bundle chart/ -o chart.html
lope bundle chart/ --into site/index.html --at '#chart'    # or into an existing page

# the page's card, and what it opens
lope meta chart.html title "Sales by region"
lope meta chart.html description "Monthly sales, 2026"
lope meta chart.html image https://example.com/card.png
lope meta chart.html boot add @me/chart
lope meta chart.html layout "#view=R100(S100(@me/chart))"

# check, test, ship
lope check chart.html                     # imports resolve, files present, no pairing token in the layout
lope test chart.html                      # every test_* cell; --on browser for a real browser
lope run chart.html:@me/chart#summary     # compute one cell without a browser and print it
lope publish chart.html --write           # the notebook to lopecode.com (com.lopecode.bundle)
lope publish chart.html:@me/chart --write # the module to the registry (com.lopecode.module)
lope login observable --cookies ./cookies.json
lope publish chart.html:@me/chart --to observable --write

# drive the open notebook from a script
lope live eval 'runtime.mains.size'
lope live watch chart.html:@me/chart#summary   # one JSON line per new value
```

## Commands

The model leaves 21 commands (`meta boot` counted under `meta`), plus one group for the live session. Docker grouped its commands
into nouns in 2017, when it had about 40
([blog](https://www.docker.com/blog/whats-new-in-docker-1-13/)). At 21 commands a flat set, like
git's or cargo's, reads better.

| Command | Does |
|---|---|
| `new <nb> [--from <template\|nb\|url>]` | Create a notebook |
| `open <nb\|dir> [--bare] [--with @m…] [--headless]` | Open in a browser with the editing modules added (see below), and start a session |
| `ls <addr>` | List blocks, cells, the boot list and the layout. `--all` adds the system blocks. Built without `--all`: it prints the count of style and system blocks |
| `cat <addr>` | Print a module, a cell or a file. Built; `#cell` prints the compiled function, not the Observable source, until the toolchain decompile is wired in |
| `add <nb> <addr…>` | Add modules with their imports and files. Each source must name a module; a bare notebook is refused. `add <nb>:<module> <path>` adds a local file to that module |
| `rm <addr…>` | Remove a module or file |
| `outdated <nb>` | Compare each module with its origin |
| `update <nb> [@mod…]` | Take the newer version from the origin |
| `diff <addr> <addr>` | Compare two modules cell by cell |
| `unbundle <nb> [dir]` | Write the directory above |
| `bundle <dir> [-o nb \| --into page --at sel] [--prerender]` | Write a notebook, or insert into a page. `--prerender` bakes a fresh snapshot headlessly (built 2026-12-31) |
| `meta <nb> [key [value]]` | Get or set title, description, image, any other `<meta>`, and `layout` |
| `meta <nb> boot [add\|rm <@mod> [--before @m]]` | List or change which modules boot |
| `run <addr> [--on node\|browser\|<session>]` | Compute cells and print their values |
| `test <addr> [--filter s] [--hash h] [--boot @m,…] [--setup f] [--json] [--verbose] [--timeout ms] [--report f] [--baseline f] [--without c] [--gc ms] [--on …]` | Run the `test_*` cells. The flags come from "What `test` has to do" below |
| `check <nb…>` | Static checks, with no execution |
| `publish <addr> [--to lopecode\|observable]` | A notebook to lopecode.com, a module to the registry, or a module to Observable |
| `login <lopecode\|observable> [--cookies f]` | Store credentials. Observable takes a cookie file exported from a signed-in browser |
| `live <eval\|define\|rm\|get\|watch\|save\|stream\|<tool>>` | Act on an open session |
| `completion <shell>` | Print a shell completion script |
| `config` | Show or change settings |
| `help`, `version` | |

`live <tool>` runs a tool that the open notebook registers itself (`register-tools` in the pairing
protocol). This is how a notebook adds commands to the CLI.

## What `test` has to do

**Built 2026-12-12, in 0.2.0**, except `--on browser`. What differs from the plan below:
- The host moved to `lopecode/cli/headless/`, and `tools/lope-runtime.js` re-exports it. The eight
  capabilities are on for `lope test` only. `loadNotebook` alone does not add them, because its other
  callers (`lope-tests.ts`, the push and smoke tools) were not tested with them. So items 1 and 2 of "Order of
  work" were not done; `lope-tests.ts` is as it was.
- **`--setup file`** is new. The plan missed a step of `bun-verify`: `boot-wait.ts` holds the tests until
  SoundScript's checker has done its load work. Without it, 21 core tests failed with `hung at apply …`.
  (Two other tests failed too, which also fail on a slow machine with the wait.) The flag awaits a function between boot and the tests. SoundScript's is
  `tools/soundscript/lope-test-setup.ts`; it also turns on the toggles of item 5, so neither option there was
  needed.
- Item 3: any `"skipped: …"` value is a skip, whether or not it names a capability. A gated test that ran
  before its gate makes SoundScript's setup throw, so no test runs (exit 1), where the plan has that test fail.
- Bun only (item 7).

`lope test` gave the results of `bun-verify`, below, so it can replace it as SoundScript's browserless gate.
`bun-verify` is still on its branch, and other probes import its `capabilities.ts`.

`lopebooks/notebooks/soundscript.html` at `48f228c6`, every module, `&sse_tests&lp_tests&ssviz_tests`, against
`bun-verify` at `78cd25e9`, compared by test name over 599 tests:

```
boot about 24 s        bun-verify   550 passed, 10 failed, 1 timed out, 38 skipped
                       lope test    the same outcome for every test (the packed 0.2.0)
boot about 105-135 s   bun-verify   547 passed, 13 failed, 1 timed out, 38 skipped
                       lope test    the same outcome for every test, three runs
```

The machine was slower for part of the day; why was not found. The three tests that fail only then, in both harnesses, are
`test_reflectsDelete`, `test_reflectsTitleUpdate` and `test_ui_button_by_text`.

```
tools/lope test lopebooks/notebooks/soundscript.html --setup tools/soundscript/lope-test-setup.ts --timeout 180000
```

Added 2026-12-12. The requirements come from the one notebook that already has a browserless test
gate stricter than `lope-tests.ts`: `lopebooks/notebooks/soundscript.html`. Its harness is
`tools/lang-experiment/bun-verify/` (`run.ts`, `capabilities.ts`, `README.md`), on two branches:
- `soundscript-experiment` (pushed; `4594ef81` on 2026-12-11) has seven capabilities;
- `bun-verify-mo-gc` (local, not merged; `fc04b7ed` of 2026-12-05 and `78cd25e9`) adds the eighth,
  `mutation-observers-past-gc`, and the `--gc` flag.

This section reads the second. It boots through `tools/lope-runtime.js`, as `lope-tests.ts` does,
and adds what that runner lacks. `lope test` replaces the harness only when it does all of the
below.

The difference, from the harness's README (2026-11-21, one file, every module):

```
bun-verify --all                           414 pass,  6 fail,  3 timed out, 38 skipped   19.3 s
lope-tests.ts --timeout 60000, no capabilities  348 pass, 14 fail, 62 timed out, 37 skipped   63.6 s
```

**1. The headless host covers eight gaps.** Each is a behaviour of happy-dom or Bun that a test
depends on and a browser has. `capabilities.ts` adds them from `loadNotebook`'s `instrument` hook;
the shared tools are not edited. "Tests lost" was measured on 2026-11-21 with `--all --without X`.

| capability | gap | tests lost |
|---|---|---|
| `inline-module-shim` | an inline `<script type="module-shim">` does not run, so runtime-sdk's `realize` never resolves | 55 |
| `script-innerhtml-is-text` | `script.innerHTML = s` is parsed as HTML; `StateCell<number>` loses `<number>` | 16 |
| `frames` | `requestAnimationFrame` is one `setImmediate` per callback, not one batch per frame | 1 |
| `symbol-keys-on-form-proxies` | `Object.hasOwn(form, symbol)` throws | 2 |
| `worker` | the realm has no `Worker` | the tests of the worker engines |
| `realm-structured-clone` | `structuredClone` is node's, so its results have node's prototypes and a freeze that tells kinds by prototype leaves them unfrozen | not measured alone |
| `realm-messages` | message data from a port or a `Worker` is made in Bun's realm, so a `Map` fails a prototype check | 1 |
| `mutation-observers-past-gc` | happy-dom holds an observer's report function by `WeakRef`; after a GC the observer reports nothing | 0 to 4 per run, by GC timing |

None is specific to SoundScript. The last one fails any test that waits on a `MutationObserver`.
Not measured: how many tests of other notebooks change result with the eight added.

**2. The flags.** Each comes from `run.ts` or from `lope-tests.ts` (`--baseline`); `--on browser` is new.

| flag | need |
|---|---|
| the address | `lope test nb.html:@me/mod` runs one module's tests. The harness's default scope is a module-name pattern; the address form replaces it |
| `--filter s` | a substring of the test name |
| `--hash h` | sets `location.hash`. Suites are armed by a hash flag (`&ssviz_tests`, `&lp_tests`, `&sse_tests`) |
| `--boot @a,@b` | boots only these modules, in place of `bootconf.json`'s list. A two-module boot runs 149 tests in 2.5 s; the full boot takes 5.3 s. It also bisects a failure that depends on a neighbour module. `--mains` in `run.ts`; `boot` is this design's word |
| `--timeout ms` | per test. The default of `lope-tests.ts` is 10 s. SoundScript's checker holds its queue for about 13.6 s at boot in Bun (measured 2026-12-11), so its runs pass 180000 or more |
| `--report f`, `--baseline f` | the CTRF report and the regression diff that `lope-tests.ts` has |
| `--without c` | removes one capability. This is the control that shows a capability is the cause |
| `--gc ms` | a full GC every `ms`. A fault that depends on GC timing then shows in most runs |
| `--on browser` | the same selection, hash and report in Chromium. A race is confirmed there too, because Bun's timing differs |

**3. How a result is read.**
- A test's outcome is its latest value. `test_detectsNewModule` fails on its first value and passes
  on its second.
- A skip is reported as a skip and names the capability that is missing. A skip with no measured
  cause is reported as a failure or a timeout.
- A test behind a gate that has a value before the gate opens is a failure.
- Exit code 3 on any failure or timeout (Conventions).

**4. The summary names the harness.** It prints the CLI version and the list of capabilities in
force. Evidence, 2026-12-12: two ss-visualizer tests failed with `ui.serial: scenario still running
after 30000ms` in a full run and passed 22 of 22 alone. The cause was the harness, not a notebook.
The run used `soundscript-experiment` at `4594ef81`, which never received
`mutation-observers-past-gc` from the unmerged `bun-verify-mo-gc`. Nothing in the output said which
harness had run. The reproduction:

```
--mains ss-visualizer --filter test_ssviz --gc 2 --without mutation-observers-past-gc   18/4/0, 18/4/0, 7/6/9   (pass/fail/timed out)
--mains ss-visualizer --filter test_ssviz --gc 2                                        22/0/0 three times
```

**5. Gated tests.** 19 tests of the SoundScript core and tutorial wait on a "run the tests" toggle
(`tests_on = run_tests ? true : invalidation`). The harness sets the toggle as a click does, from a
name pattern in `run.ts`. Two ways to carry this into `lope test`:
- `test` learns to turn on a named view (`--set run_tests=true`). Cost: a general flag that one
  notebook uses.
- SoundScript arms the toggle from a hash flag, as every other suite does, and `test` needs
  nothing. Cost: a change to the notebook.

Recommendation: the second. Not needed since 2026-12-12: the `--setup` file sets the toggles.

**6. The settle loop stays as it is until its effect is understood.** `lope-runtime.js` calls
`runtime._computeNow()` on every poll, a compute outside any frame that a browser never makes. With
a loop that only counts, `test_spec_S7_7` failed 5 of 5 runs. At `--poll 100` it passes 20 of 20.
The cause is not found (harness README, "Not settled"). `test` keeps the loop and the 100 ms poll.

**7. Runtimes.** The CLI's own tests run under Node and Bun. `worker` uses Bun's `Worker` on a blob
URL, and `realm-messages` corrects a Bun fault. Not checked: either under Node. `test` may be
Bun-only at first, with a message under Node.

**8. What stays outside.** 381 of 649 lines of SoundScript's browser gate need a real browser:
export and reopen, save and reload, typing, layout in px, touch (harness README, "What needs the
browser", 2026-11-21). `--on browser` runs test cells; it does not replace that gate.

**`check`.** SoundScript's commit step counts occurrences of the pairing token (`LOPE-<port>-…`) in
the file and stops above 0. `check` already lists "no pairing token in the layout"; it has to look
in the whole file, since an export also writes the token into `bootconf.json`'s hash.

**Order of work.**
1. Move the eight capabilities into `tools/lope-runtime.js`, one at a time, with `lope-tests.ts`
   run on a sample of notebooks before and after each. `lope-tests.ts` gains them with no release.
2. Give `lope-tests.ts` `--boot`, `--without`, `--gc` and the latest-outcome rule.
3. Build `lope test` over that runner. This adds happy-dom to a package that has no DOM dependency
   today.
4. Reduce `bun-verify` to nothing, or to the gate of item 5 if that is not decided.

## Where modules come from and go to

**com.lopecode.module is the primary remote repository (Tom, 2026-12-10).** Observable's public
export path is a second source.

| Source or target | Status, 2026-12-10 |
|---|---|
| Registry, `@tom/plot` (`com.lopecode.module` records) | Resolution **(Tom, 2026-12-10)**: look under your own DID first; otherwise use the one DID that publishes a module with that id; if several do, ask which. Not built. The lexicon exists (`lopecode/lexicons/com.lopecode.module.json`). Each record is one immutable version; `prev` names the version before it, and each import is pinned to a record. No notebook in either content repo writes or reads it (grep). `publish <nb>:<module>` would write it; `add` and `update` would read it. |
| Observable export, `observable:@tom/plot` | Public; no login needed. Today it is reached through jumpgate in Playwright. `api.observablehq.com/<slug>.js?v=4` is fetchable over HTTPS. Not checked: whether that text works as a module block, with its files. |
| Another notebook file or URL | Works: it is a block copy. `channel/sync-module.ts` already copies modules between files. |
| lopecode.com, a whole notebook (`com.lopecode.bundle`) | Works today for a notebook that has been published before. `atproto-publish.ts` runs the at-write notebook's own cells. It takes the bundle's did and rkey from a sidecar `.json` next to the notebook, and creates a new bundle only with `--allow-new`. Where `lope` keeps that identity is open question 2. |
| Observable, publishing | Needs cookies from a signed-in browser. `login observable --cookies` caches them. `lope-push-ws.js` and `lope-push-files.js` do the push today. |

**Imports can be read without a browser.** A compiled module names each import in a cell. This one
is from `@tomlarkworthy/save-in-place` in `quick_start.html`:

```
main.define("module @tomlarkworthy/exporter-3", async () => runtime.module((await import("/@tomlarkworthy/exporter-3.js?v=4")).default));
```

So `add`, `rm`, `check` and `publish` can walk the import graph from the AST. `publish` needs the
graph to pin imports.

## The CLI's own implementation

The CLI's logic is one notebook module, `@tomlarkworthy/lope-cli`, and the modules it imports. It
carries no editor, layout or visualiser **(Tom, 2026-12-10)**. The prototype's `core.js` already
boots a module like this.

**It reuses canonical lopecode modules wherever one exists (Tom, 2026-12-10).** A script is the
fallback, used only when no module does the job. The candidates, all declared in
`modules/canonical.json`:

| Command | Canonical module | Script today |
|---|---|---|
| `bundle`, `meta`, `live save` | `@tomlarkworthy/exporter-3` | none |
| `publish` (lopecode.com) | `@tomlarkworthy/at-write`, `@tomlarkworthy/at-login` | `atproto-publish.ts` |
| `add` from a notebook | `@tomlarkworthy/import-wizard-notebook` | `channel/sync-module.ts` |
| `add <nb>:<module> <path>` | `@tomlarkworthy/import-wizard-file`, `@tomlarkworthy/fileattachments` | none |
| `add observable:` | `@tomlarkworthy/jumpgate` | `lope-jumpgate.js` |
| `cat <addr>#cell`, `diff` | `@tomlarkworthy/observablejs-toolchain` (classic), `@tomlarkworthy/js-toolchain` (Notebook Kit) | `triage/cellwise-diff.ts` |
| `test` | `@tomlarkworthy/tests` | `lope-tests.ts`, `lope-browser-runner.ts` |
| `run`, `ls` of a live notebook | `@tomlarkworthy/runtime-sdk`, `@tomlarkworthy/module-map` | `notebook-import.ts` |
| `open <dir>` | `@tomlarkworthy/file-sync` | none |
| `open`, `live` | `@tomlarkworthy/claude-code-pairing`, `@tomlarkworthy/save-in-place` | `headless-pairing-host.ts` |

- **Verified headless:** at-write and at-login only. `atproto-publish.ts` runs them through
  `notebook-import.ts`.
- **Not checked:** whether the others run without a DOM. The import wizards are UI modules, so their
  logic may need separating from their views. A module that cannot run headless is a finding against
  that module, not a reason to copy its code into the CLI (CLAUDE.md tip 17).

The host provides what a notebook cannot do by itself. Each capability goes into the module as an
injected value, so the same module can run in a browser with browser versions of them:
- files;
- fetch and WebSocket;
- a cache, for modules fetched from the registry or Observable, and for stored credentials such as
  the Observable cookies;
- launching a browser, for `open`, `--on browser` and jumpgate.

**`open` adds moldability; the file does not carry it.** `lope open chart.html` boots the
notebook's own modules, plus an editing set: lopepage-2, editor-5, module-selection,
claude-code-pairing and save-in-place. The set comes from the CLI's cache. `--with` adds modules to
it, and `--bare` opens without it.
- **Constraint:** a save writes the live page's `runtime.mains` as the boot list, and the exporter
  serializes every booted module (`knowledge/what-a-saved-notebook-opens.md`). Unless the exporter
  excludes the injected set, the first save writes the editor into the file. That needs a change to
  the exporter or to save-in-place; see open question 3.

## Conventions

Sources: [clig.dev](https://clig.dev),
[gh](https://cli.github.com/manual/),
[cobra](https://github.com/spf13/cobra/blob/main/site/content/completions/_index.md).

- **Output.**
  - Data goes to stdout and messages to stderr.
  - `--json` works everywhere. `watch` and `stream` print one JSON object per line.
  - Colour is off when stdout is not a TTY, when `NO_COLOR` is set, or with `--no-color`.
- **Writes.**
  - Editing one named notebook applies directly; `--dry-run` shows the change instead.
  - A write to a remote service needs `--write`.
  - Deleting more than one module needs `--write`.
- **Secrets** are never taken from a flag value. `login` stores them in the cache; CI can use env
  vars. `--cookies` names a file, not the cookies themselves.
- **Exit codes.**
  - 0 means ok, 1 means an error, and 2 means a usage error.
  - 3 means a check or test ran and failed.
  - 4 means authentication is needed, as in gh.
- **Completion.**
  - `lope completion zsh` prints a script that calls a hidden `lope __complete`.
  - The script must call an installed `lope`. On 2026-12-10, a run took 390 ms through npx and
    81–85 ms with plain `node` (`README.md`).
- **Sessions.**
  - `open` writes `~/.local/state/lope/sessions/<name>.json` with the port, token and pid.
  - `live` uses the only open session, or the one named by `-s`.
  - A session is stale when its pid is dead or its `/health` does not answer.

## Open questions

1. **The registry.**
   - Name resolution is decided: your DID, then a unique DID, then ask. The second step needs an
     index of which DIDs publish which module ids. atproto has no cross-repository query, so this
     means an appview or indexer. Not checked: whether a Cloud Brain service already indexes these
     records.
   - Without a terminal, for example in CI, "ask" has to become an error that lists the candidate
     DIDs.
   - Still open: which version `add` takes. The newest record, or the newest on the chain the
     notebook already pins?
2. **Where a module's origin, and a notebook's publish identity, are recorded.** `outdated` and
   `update` need the origin, and `publish` needs the bundle's did and rkey, which today come from a
   sidecar `.json`. Both have to survive a save from the browser. An unknown key in `bootconf.json`
   does not: `book` writes that block from a fixed template. Either the template gains the keys, or
   they go in a block of their own. Not checked: whether a save keeps an extra block.
3. **Excluding the injected editing set from a save.** This fits the same exporter-3 change. If
   `open` records the set it injected (in `bootconf.json` or on the page), the browser's save can
   drop those specs before calling `bundle()`. The alternative is that `open` strips the set from
   the file after each save.
4. **Resolved 2026-12-31: the prerender after a directory edit.** `bundle --prerender` rebuilds a
   fresh snapshot with the `test` host's happy-dom loader, no browser, and writes it into `-o`;
   `prerender.html` in the directory is left as it was. Measured in Bun 3.5 s and Node 3.8 s on
   `lopefeed.html`. Happy-dom is not a browser (cells needing layout or a hash can error, and
   `#lopepage-2` may need `lp2_page` appended), and the compiled binary cannot spawn the script.
5. **Inserting into a page.** Do the bootloader and lopepage work inside a page they do not own,
   with a layout that does not come from `location.hash`?
6. **`open <dir>` with two-way sync.**
   - The file-sync module and the pairing session exist.
   - A watcher that bundles on a file change and unbundles on a browser save does not.
7. **`meta` key names.** `boot` and `layout` were chosen over the internal `mains` and `hash`. Nobody
   new to lopecode has checked the choice.
8. **Resolved and built: `bundle` does not boot the notebook.** The order is exporter-3's
   `streamingModuleOrder`, a function of the boot list and the block sizes.

## Maintainer commands

These scripts serve the two content repos, not a notebook developer, so they are not in the tree
above:
- `lope-sync` (`checkout`, `audit`, `init-canonical` and the rest);
- `sync-module --all-canonical`, `--set-theme` and `--modernize-frame`;
- the `lope-preflight` baselines;
- `sync-wiki`, `build-sitemaps`, `lope-pid-match`, `triage/*` and `bulk-export/*`.

They could become a command set that a maintainer notebook registers (`lope live <tool>`, or a
plugin module), or they could stay scripts. The prek hooks and CI call them by path, so for now
they stay where they are.

Where no canonical module exists, the developer commands fall back to these scripts:

| User command | Script |
|---|---|
| `ls`, `cat` | `lope-reader.ts` |
| `add`, `rm` | `channel/sync-module.ts` (block and file copy), `lope-sync.ts rm-block` |
| `meta boot` | `lope-sync.ts mains` |
| `meta layout` | `spec-notebook.ts` (sets `conf.hash` in a new notebook), `lope-jumpgate.js --hash` (at export). Neither edits the hash of an existing notebook |
| `check` | `lope-preflight.ts`, `lope-token-scan.ts` |
| `run`, `test` | `notebook-import.ts`, `lope-tests.ts`, `lope-browser-runner.ts` |
| `open`, `live` | `headless-pairing-host.ts`, the pairing channel protocol |
| `publish` | `atproto-publish.ts` (runs the at-write notebook's cells), `lope-push-ws.js`, `lope-push-files.js` |
| `add observable:` | `lope-jumpgate.js` |
| `diff` | `triage/cellwise-diff.ts` |
