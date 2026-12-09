---
scope: [local-development]
triggers:
  - "(^Bash |^|[;&|] )bun +tools/newobs-[a-z-]+\.ts"
---

# Diagnosing new.observablehq.com Platform Differences

`new.observablehq.com` runs our notebooks on the **notebook-kit** runtime + stdlib.
`observablehq.com` (classic) still runs the legacy runtime. Our modules reach deep into
Observable internals, so each difference surfaces as one broken cell that cascades. This is the
playbook for finding the next one fast.

## The three platforms, and which one you are debugging

| | classic observablehq.com | new.observablehq.com | lopecode HTML |
|---|---|---|---|
| Compiler for the **viewed** notebook | legacy (`viewof x`) | notebook-kit (`viewof$x`) | legacy (jumpgate output) |
| Compiler for **imported** notebooks | legacy, from `api.observablehq.com/….js?v=4` | **`observablehq.com/api/import/@user/slug`** — a third, hybrid format (see below) | legacy, embedded `<script>` |
| stdlib | legacy `@observablehq/stdlib` | `notebook-kit/src/runtime/stdlib` | legacy (vendored) |
| Renders in | iframe `*.static.observableusercontent.com/next/worker-*` | iframe `*.static.observableusercontent.com/chat-worker/*` | the page itself |
| `window.__ojs_runtime` | set by runtime-sdk's `runtime` cell | same | set by the bootloader before any main |

**The single most important consequence:** on the new site a notebook behaves differently
depending on whether it is being *viewed* or *imported*. Viewed → new compiler, new stdlib
conventions. Imported → the same legacy JS classic gets, so it keeps per-module builtins,
`viewof x` names, and `main.builtin(…)` wiring. `@tomlarkworthy/editor-5` viewed as a page and
`editor-5` imported by `svg-lens` are two materially different environments. Always state which
one a bug is in.

`isOnObservableCom()` matches `observableusercontent.com`, so it is **true on both** classic and
new (both render in that iframe). It does not distinguish them.

**Corrected 2026-09-26.** That row used to read "legacy, same endpoint", and it is now false — the
new site does not fetch `api.observablehq.com` for imports at all. Cold load of
`new.observablehq.com/@tomlarkworthy/module-map`, every request logged:

```
147 requests   observablehq.com 60   cdn.jsdelivr.net 57   *.observableusercontent.com 22
  api.observablehq.com module fetches : 0
  /api/import/ fetches                : 18
  e.g. https://observablehq.com/api/import/@tomlarkworthy/flow-queue
```

The served format is `export default function define(runtime)` — **no observer parameter** — using
only `main.define(…)`. Variable names are legacy-spaced while the function names carry the kit `$`
spelling, in the same file: `main.define("mutator main_mutable")` beside
`function mutable$main_mutable(){…}` (legacy emits `mutable main_mutable` for that variable).
Anonymous cells are `cell <document node id>`. Its own imports are bare relative specifiers
carrying no version — `import("./flow-queue")` — and `resolutions` is **inert** on this endpoint,
returning a byte-identical file.

Two claims about it that did **not** reproduce on 2026-09-26 and should not be repeated without
re-measuring: that `/api/import` drops every `md`-mode node (cell-map's 13 md nodes, including the
named `usage` and `detailVizTitle`, are all present, and both formats carry 16 `md`-tagged bodies),
and that the jsdelivr traffic is unrelated — those 57 requests are the `stdlib: "1"` swap pulling
legacy `@observablehq/stdlib` back in.

## Fast triage loop

| Symptom | First suspect |
|---|---|
| red error badges, cascading | one root cell — trace it, the rest is downstream |
| **renders nothing, no error anywhere** | a never-settling promise → `newobs-pending.ts` |
| a cell is `undefined` where classic has a value | name lookup hitting `viewof$x` / `cell 227` |
| some items missing from a list/surface | scope enumeration filtering on legacy names |
| works viewed, breaks imported (or vice versa) | you are in the other environment — see the table above |
| a `mutable` reads `undefined` or won't write | `Mutable` box-vs-generator, or a stale access-runtime pin |

Tools live in `tools/` (all Playwright, all headless by default, `HEADED=1` to watch):

| Tool | Answers |
|---|---|
| `newobs-probe.ts <url>` | what errors, in which frame, plus every console line |
| `HEADED=1 newobs-fork-blank.ts [url]` | exports a Fork from the live page and boots it as a real `blob:`; `PATCH=1`, `BOOT_FILE=`, `EVAL=`, `GEN2=1`, `CDP=1`, `SETTLE=ms`, `CHROME_BIN=`; writes `scratch/newobs-fork-g1*.html`, `tools/screenshots/newobs-fork-g1*.png` |
| `newobs-fa-capture.ts` | the live `FileAttachment` builtin shape of an imported module (exporter-3's `nkRuntime` module, hardcoded), and what `getFileAttachments` captures from it |
| `newobs-probe-repin.ts <url>` | same, but rewrites a pinned module version **in flight** — test a version bump before touching Observable. `NO_REPIN=1` for the baseline |
| `newobs-imports.ts <url>` | every notebook module fetched, with its pinned version + resolution context |
| `newobs-pin-audit.ts [slug…]` | which of our notebooks pin `@mootari/access-runtime` below the fix |
| `newobs-trace.ts <url> "<needle>"` | **CDP pause-on-all-exceptions** → the real throw site with source, even when the runtime swallows and re-wraps the error |
| `newobs-cellstate.ts <url> <names>` | per-variable `reachable / computed / error / value` — the classic-vs-new diff table |
| `newobs-inspect-runtime.ts <url>` | walks the live runtime (modules, `_builtins`, scope) with the access-runtime repin applied |
| `newobs-pending.ts <url>` | every **reachable-but-never-computed, unerrored** variable with its inputs' states — finds *hangs*, which carry no error and no error badge |
| `newobs-scroll-probe.ts <url>` | does lazy rendering pull in more modules (and more stale pins) on scroll |
| `newobs-mutable-repro.ts` | offline repro: notebook-kit stdlib + `@observablehq/runtime@6` + the **real** served module JS |
| `newobs-inspect-fa.ts`, `newobs-inspect-write.ts` | worked examples of reading the live runtime: what `FileAttachment` resolves to, and calling the suspect function by hand in the page |
| `newobs-fileattach-fix-test.ts` | worked example of running one function against **both** platform shapes, asserting old-fails/new-passes |
| `newobs-fileattach-live-test.ts`, `newobs-cellmap-live-test.ts` | worked examples of patching a served module's **source** in flight |
| `newobs-gridcontainer-live-test.ts` | worked example of A/B-ing a cell in the **viewed** notebook, which has no interceptable source — redefines the variable in the live page |
| `newobs-importedmodule-probe.ts` | worked example of racing the current vs candidate implementation against a live variable, with a timeout, to tell "wrong" from "hangs" |
| `newobs-netlog.ts <url>` | what the page actually fetches — use it before assuming a source is interceptable |
| `newobs-scope-probe.ts`, `newobs-grid-candidates.ts` | dump a module's `_scope` keys and a widget's own candidate list — the classic-vs-new naming diff |
| `newobs-importdef.ts <url>` | every distinct `_definition` containing `import(`, with its inputs — how to see a compiler's import shape rather than guess it |
| `local-grid-check.ts <html>` | the lopecode/legacy-runtime leg of the regression matrix, from a local file |

**Since at least 2026-11-07 Observable answers a default Playwright launch with "Failed to verify
your browser — Code 21"** and no runtime frame is ever found. Launching with
`ignoreDefaultArgs: ["--enable-automation"]` and `--disable-blink-features=AutomationControlled`
got through (headed, `tools/newobs/newobs-fork-blank.ts`). Every tool in the table above except `newobs-fork-blank.ts` and `newobs-fa-capture.ts` lacks
these flags.

Recommended order:

1. **`newobs-probe.ts`** — get the exact error text and which cells carry it. Errors cascade, so
   most of the list is downstream of one root cell.
2. **`newobs-trace.ts <url> "<part of the message>"`** — the runtime wraps cell errors in
   `RuntimeError` at a single minified site, so the stack you see in the console is useless. This
   attaches CDP `Debugger.setPauseOnExceptions: "all"` and prints the true frames *with source*.
   This is what turns "Cannot create property 'value' on number '0'" into
   "`$0.value = $0.value + 1` in access-runtime's `captureRuntime`" in one run.
   Note the notebook iframe shares the page's CDP session — attach to the **page**, not the frame
   (`newCDPSession(frame)` throws "does not have a separate CDP session").
3. **`newobs-cellstate.ts` on classic and new, same cell list** — the sharpest signal. A cell that
   is `computed: false, err: null` on classic but errored on new was never *reached* on classic
   (Observable is lazy — unobserved cells never run, so latent bugs stay invisible). A cell that
   holds a real value on classic and `null` on new is a genuine regression. This is how the
   editor-5 "Example" cell errors were shown to be `editedCell === null`, not broken machinery.
4. **`newobs-pending.ts` when nothing renders and nothing errors.** An empty
   `.observablehq--error` set does not mean healthy — see the import-cell section. Read only the
   *roots* (all inputs `ok`), and only the ones on the path to your symptom: a healthy notebook
   has ~10 permanently-pending roots that are supposed to be pending — keepalive generators
   (`backgroundJobs`, `dynamic observe …`), `bootloader`, `submit_summary`, `notebook_name`,
   `current_theme`, `editor_manager`. Of the 10 roots in the grid-container hang, exactly one
   (`viewof liveCellMap`) mattered. Total pending count is still a good A/B metric (39 → 15).
5. **`newobs-inspect-runtime.ts` / a bespoke `frame.evaluate`** — once `window.__ojs_runtime` is
   available, stop inferring and read the runtime. Find variables by `_name`, check
   `_value`/`_error`, and *call the suspect function by hand* in the page. Calling
   `jsonFileAttachment("x.json", {a:1})` in the live realm is what proved the "Blob" error came
   from a mis-derived class, not from the `new Blob([bytes])` line it appeared to be on. Better
   still, run the **current and candidate implementations side by side** on the live variable,
   each wrapped in a `Promise.race` timeout — that is what turned "importedModule looks wrong"
   into "current: HUNG, fixed: resolved, 175 vars" in a single run, before editing anything
   (`newobs-importedmodule-probe.ts`).
6. **Reproduce offline with notebook-kit** (next section) before proposing a fix.

Reading the probes: names are looked up across **all** modules, so `newobs-cellstate.ts` returns
an *array* per name — the same cell name legitimately exists in several modules, and a single
`ok` among `unreached`s is normal. `absent` means no module defines it at all.

## Reproducing offline with notebook-kit

`vendor/notebook-kit` has the runtime the new site ships. You can drive it in Bun with no
browser, and — the important part — you can load the **real module JS Observable serves**:

```ts
import { Runtime } from "../vendor/notebook-kit/node_modules/@observablehq/runtime/src/index.js";
import { Mutable } from "../vendor/notebook-kit/src/runtime/stdlib/mutable.ts";

const runtime = new Runtime({ Mutable: () => Mutable });   // minimal builtins, add as needed
const define = (await import("./newobs-fixtures/access-runtime-939.js")).default;
define(runtime, (name) => name === "runtime" ? myObserver : noopObserver);
```

Points that make this work:

- **Do not import `stdlib/index.ts`** — it does `document.querySelector` at module top level.
  Import the individual stdlib modules you need and hand-build the builtins record.
- Fetch fixtures from `https://api.observablehq.com/@user/slug.js?v=4` (add
  `&resolutions=<docId>@<version>` to get a *specific* consumer's view of the dependency graph).
  Keep them under `tools/newobs-fixtures/` so the test is deterministic.
- Observe only the cell under test. Everything else stays unobserved and never computes, so you
  do not need `md`, `Inputs`, `htl` or a DOM.
- Error messages differ between engines: Chromium says
  "Cannot create property 'value' on number '0'", JSC/Bun says
  "Attempted to assign to readonly property". Assert on behaviour, not the string.
- `globalThis.document = { baseURI: "…" }` is enough of a DOM stub for the file-attachment code.

Worked examples: `tools/newobs/newobs-mutable-repro.ts`, `tools/newobs/newobs-fileattach-fix-test.ts`
(the latter runs the *same* function against both platform shapes and asserts old-fails/new-passes).

## Testing a fix without touching Observable

Playwright request interception lets you rewrite what the page loads, so you can measure a fix on
the live site before publishing anything. Two flavours, both in use:

- **Version bump** (`newobs-probe-repin.ts`): route `**/<docId>@<old>.js*`, fetch the new version
  server-side, `route.fulfill` with it.
- **Source patch** (`newobs-fileattach-live-test.ts`): route `**/<slug>.js*`, fetch the served
  text, apply exact string replacements to the compiled cell bodies **and** to the matching
  `main.variable(observer("x")).define("x", [deps…], _x)` line if dependencies change, then
  fulfill. Throw if a replacement target is not found — a silently no-op patch reads as "the fix
  didn't help".

Serve with `content-type: text/javascript; charset=utf-8` and
`access-control-allow-origin: *`.

**Use the function form of `.replace` for the source splice: `src.replace(OLD, () => NEW)`.**
`String.prototype.replace(OLD, NEW)` interprets `$1`, `$&`, `$$`, `` $` `` in the *replacement string* —
so any fix whose new source contains those (e.g. the naming helpers' `'$1$'` / `'$1 '`) gets silently
mangled into invalid JS, the served module throws at load, and the whole notebook cascades to a
blank/absent state that looks nothing like your hypothesis. Cost two live runs on the lookupVariable
fix. The `() => NEW` callback form disables all `$` substitution. (`newobs-cellmap-live-test.ts` happened
to dodge this because its `NEW` had no `$`.) Always `node --check` the spliced source locally before
trusting a live A/B.

**Neither works on the viewed notebook's own cells.** Only *imported* modules are fetched as
`api.observablehq.com/<slug>.js?v=4`; the viewed notebook is server-rendered into the worker
frame, and a network log shows no request carrying its source. So there is nothing to intercept —
which matters whenever the bug is in a cell defined in the notebook you are looking at.

- **Variable redefinition** (`newobs-gridcontainer-live-test.ts`): let the page settle, then in
  `frame.evaluate` find the variable in `__ojs_runtime._variables`, `eval` the replacement factory
  from the working copy, and `v.define(name, v._inputs.map(i => i._name), fn)`. The runtime
  recomputes every dependent. Wait ~12s and measure the DOM. Same A/B discipline: `NO_PATCH=1`
  first.

  Two traps in that harness:
  - **Do not brace-match to slice a cell out of a working copy.** Comments contain braces
    (`// {frame: {h}, atoms: {name: {x,y,w,h}}}`) and a naive scanner runs to EOF, producing a
    silent `SyntaxError: Unexpected end of input` from the `eval` and a run that looks like "the
    fix didn't help". Cells are emitted as `const _id = …` at column 0 — slice to the next
    `\nconst _`, then assert the slice starts and ends the way you expect.
  - Find the notebook frame by `observableusercontent`, not `chat-worker` — the latter is new-site
    only, so a classic regression run silently falls back to `page.mainFrame()`, where
    `__ojs_runtime` is undefined.

Always capture the `NO_PATCH=1` / `NO_REPIN=1` baseline in the same session; "9 errors" only means
something against "23 errors".

## Import version resolution (the thing that wastes the most time)

Observable pins imports per document in a `resolutions` array, readable without auth:

```sh
curl -s https://api.observablehq.com/document/@user/slug | jq '.resolutions'
```

Entries look like `{specifier: "@mootari/access-runtime", value: "e1c39d41e8e944b0@939"}`. A value
**with** `@version` is a hard pin; **without** it tracks latest.

**Resolution context is per importer, not per root.** Each imported notebook is fetched as
`….js?v=4&resolutions=<thatDoc>@<version>`, and *that* document's map decides the versions of its
own transitive imports. So:

- Fixing the pin in the notebook you are viewing does nothing for the notebooks it imports.
- On the new site the viewed notebook has **no** resolution context at all (new compiler), so its
  map is never consulted — only the imported notebooks' maps matter.
- A stale pin anywhere on the path to a shared module re-breaks the whole subtree. Audit the
  whole path: `bun tools/newobs/newobs-pin-audit.ts`.
- `newobs-imports.ts` prints `<module> || resolutions: <docId>@<v>` for every fetch, which tells
  you exactly **which** document to go fix.

Fix in the Dependencies panel on observablehq.com, updating the offending row only — "Update all"
bumps every dependency of that notebook.

## Known differences (each one cost a debugging session)

### `Mutable` — legacy box vs bare generator

Legacy stdlib `Mutable(v)` returns `{generator, value}`. notebook-kit's returns the **generator
itself** with a `value` accessor. Legacy-compiled `mutable x` is
`main.define("mutable x", ["Mutable","initial x"], (M,_) => new M(_))`, so under notebook-kit that
variable *is* a generator, the runtime unwraps it, and `mutable x` settles to the yielded value.
Consequences:

- writes (`mutableX.value = …`) throw — assigning a property on a primitive;
- reads (`x = _.generator`) silently become `undefined`.

`@mootari/access-runtime@947+` duck-types both shapes (`m.generator ? m : wrap(m)`); `@939` does
not, which broke `runtime-sdk`'s `runtime` → `module-map` → everything.

**Any of our own legacy `mutable` cells has the same latent problem.** Find them with
`grep -l 'new M(_)' modules/@tomlarkworthy/*.js`. A per-notebook remedy is a module-local cell
named `Mutable` that returns the legacy box — module scope shadows the builtin for every cell in
that notebook.

### `FileAttachment` — three differences

For the **viewed** notebook (imported modules do carry a per-module builtin; since runtime 6.1.0 it is stored as `[() => FileAttachment]`, see below):

1. `FileAttachment` is a single **runtime-level** builtin, so `module._builtins` holds only
   `@variable, invalidation, visibility`. Anything doing
   `module._builtins.get("FileAttachment")` gets `undefined`.
2. The registry is keyed by **resolved href**, not plain name.
3. `Inputs.file()` yields a raw `File`, not a FileAttachment wrapper — so
   `sample.__proto__.__proto__.constructor` lands on `Blob` (File extends Blob), and constructor
   arity differs (classic `new K(name, mimeType)` vs `FileAttachmentImpl(href, name, mimeType)`,
   whose `.json()` reads `this.href`).

(1) and (2) are fixed in `@tomlarkworthy/fileattachments`. (3) is not: it only affects the
attachment *write* path, which is inert on Observable anyway (`save_options` is reachable but
never settles on classic). See `knowledge/how-file-attachments-work.md`.

Note the capture hack in `getFileAttachmentsMap` — patch `Map.prototype.get/has`, call
`FileAttachment("")`, keep `this`. notebook-kit **memoises unknown names**, so the probe must also
no-op `Map.prototype.set` or it registers `document.baseURI` as a bogus attachment.

#### `@observablehq/runtime` 6.1.0 stores every builtin as a definition (measured 2026-11-07)

The new site now runs runtime 6.1.0 (notebook-kit `765261e`). Its `module.builtin` changed:

```js
// 6.0.0  — what lopecode files ship
function module_builtin(name, value) { this._builtins.set(name, value); }
// 6.1.0
function module_builtin(name, ...value) {
  this._builtins.set(name, value.length < 2 ? [constant(value[0])] : value);
```

So on the new site `module._builtins.get(x)` is `[() => value]` (or `[inputs, definition]`) for
every module, imported ones included; `String()` of it prints `()=>e`. `/api/import` also passes
`fileAttachments` an array of `{name, href, mimeType}` rather than a resolver over `{url}`.

Offline, no browser (`node tools/nk-repro/repro.mjs` from the repo root, notebook-kit 2.9.1 from npm):

```
rt600  builtin stored as function  exporter-3 b87dbcd getFileAttachments    -> [["x.js.gz",{"name":"x.js.gz","href":"https://static.example/x","mimeType":"application/gzip"}]]
rt600  builtin stored as function  fileattachments fileAttachmentEntries    -> [["x.js.gz",{"name":"x.js.gz","href":"https://static.example/x","mimeType":"application/gzip","url":"https://static.example/x"}]]
rt610  builtin stored as array  exporter-3 b87dbcd getFileAttachments    -> undefined
rt610  builtin stored as array  fileattachments fileAttachmentEntries    -> [["x.js.gz",{"name":"x.js.gz","href":"https://static.example/x","mimeType":"application/gzip","url":"https://static.example/x"}]]
```

`b87dbcd` is lopecode's last exporter-3 with its own capture. Row 1 has no `url`, which the
exporter's `lopemodule` reads, so the `href` half was needed even on 6.0.0. Setup once:
`(cd tools/nk-repro && npm install)`; module sources are extracted from the notebook HTML at run
time.

Consequence: Fork on `new.observablehq.com/@tomlarkworthy/exporter-3` opened a blank page. The
exporter's capture called the array, the `TypeError` was swallowed, every module shipped without
its attachments, and the child died on `File not found: notebook-kit-runtime-2.5.6.js.gz`.

```
before   modules with attachments 8 of 14, 0 chars rendered, 0 .observablehq nodes, no exporter UI
after    modules with attachments 14 of 14, 304 .observablehq nodes, 0 errored variables, exporter UI
gen 2    (forked from the fork) the same: 14 of 14, 304 nodes, 0 errored
old site 11 modules with attachments and 175 nodes, before and after
```

Fix, in the module that owns the abstraction: `@tomlarkworthy/fileattachments` gained
`moduleFileAttachment(module)` (unwraps the definition form) and `fileAttachmentEntries(module)`
(`name -> {url, mimeType}` from any shape). Every `_builtins` read in that module goes through the
first. exporter-3 deleted its own copy of the capture and imports
`{fileAttachmentEntries as getFileAttachments}`. Published 2026-11-07: fileattachments v471 (v475 after review fixes),
exporter-3 v17370. Tests: `test_moduleFileAttachment_unwraps_definition_form`,
`test_fileAttachmentEntries_normalises_every_shape`.

Measured with `tools/newobs/newobs-fork-blank.ts` (export through the real `actionHandler("tab")`, boot as
a real `blob:`; `PATCH=1` swaps in `newobs-getFileAttachments-patch.js`, the A/B arm used before
the fix existed; `BOOT_FILE=` boots a saved HTML; `EVAL=`/`GEN2=1` run code in the child).

Among the canonical modules, the only other `_builtins.get` reader is the legacy exporter-2
(not changed). Any other `_builtins` read added later has the same exposure on the new site.

**Still open:** the fork logs two `Cannot read properties of undefined (reading 'value')` page
errors from exporter-3's notebook-kit `Mutable` builtin
(`main.value("module @tomlarkworthy/js-toolchain")…toolchain.value("nkRuntime")`) in the
runtime-sdk and cell-map blocks. Read after boot, the same builtin resolves to a function, and the
child and its own fork render with 0 errored variables, so it is some other instance during boot.
Not found which.

### Import cells — shape *and* name both change (this one hangs, it does not error)

For the **viewed** notebook, the two compilers emit completely different import cells:

| | legacy | notebook-kit |
|---|---|---|
| variable name | `module 1`, `module 2`, … | `cell 227`, `cell 226`, … |
| definition | `async t => t.import(name, alias, await mod)` | `async (__variable) => { … __variable._module._runtime.module(_.default) … }` |

Both have exactly one input, `@variable`, and both stringify to something containing `import(`.

Two consequences bite together:

- Anything filtering on `_name.startsWith("module ")` (cell-map's `isModuleVar`) no longer
  recognises them, so they fall through into the *ordinary named variable* path.
- `cell-map`'s `importedModule(v)` then probed them with `{import: (...a) => resolve(a[2])}`,
  which the notebook-kit definition rejects with
  `Cannot read properties of undefined (reading '_runtime')`.

That throw landed in `new Promise(async (resolve, reject) => { … throw err })` — **an async
executor**. The throw goes to the async function's own returned promise, which nobody awaits, so
`reject` is never called and the outer promise *never settles*. Result: an unhandled-rejection
pageerror plus an eternally pending `viewof liveCellMap` → `findCell` → `selectVariable` →
`editorTemplate`/`shellTemplate` → `cellEditor` → every consumer of editor-5. Symptom is a cell
that renders **nothing at all**, with `reachable: true, computed: false, err: null` — no error
badge anywhere. `newobs-pending.ts` lists every such variable and its inputs' states; the roots
(all inputs `ok`) are the real suspects.

Fix is one probe object that satisfies both protocols:

```js
const rt = v._module?._runtime;
let captured = null;
const probe = {
  import: (...args) => { captured ??= args[2]; },                              // legacy
  _outputs: [],
  _module: { _runtime: { module: (...args) => {                                // notebook-kit
    const m = rt.module(...args); captured ??= m; return m;
  } } }
};
try { await v._definition(probe); return captured; } catch { … return captured; }
```

`runtime.module(definition)` is memoised per definition, so re-calling it hands back the same
Module the real import created — no side effects. Fixed in `@tomlarkworthy/cell-map`.

**Never leave a failure path that neither resolves nor rejects.** A hang is far more expensive to
diagnose than an error, because nothing in the UI marks it.

### Cell naming — canonicalise at the boundary, never write the platform spelling back

The new compiler emits `viewof$x` / `mutable$x` where legacy uses `viewof x` / `mutable x`. Any
lookup-by-name (`lookupVariable`, `module-map`'s `"module "` prefix scan, editor-5's
`hotbarTemplate`) must handle both. This is why `title_variable` is `undefined` on the new site,
which leaves `editedCell === null`, which errors every cell in editor-5's Example section.

`lookupVariable` (runtime-sdk) **used to be** a bare `module._scope.get(name)` inside a 1000-frame
retry loop, so a legacy-spelled name didn't error — it returned `undefined` (and the loop counter
`retries` started `undefined`, so `retries++ < 1000` was `NaN < 1000` → the loop never even ran).
**Fixed (runtime-sdk `lookupVariable`, Observable node 1266):** it now tries the name plus both
canonicalised spellings (`viewof x` ⇄ `viewof$x`), legacy first, so `lookupVariable('viewof drawing',
mod)` resolves `viewof$drawing` on the new site while staying byte-identical in behaviour on
classic/lopecode. This was the whole svg-lens bug: `drawingCode = cellEditor(await
lookupVariable('viewof drawing', svgLensModule), {pinned:true})` got `undefined` → `cellEditor(undefined)`
rendered an **empty editor shell** (a real `HTMLDivElement` with no `.cm-editor` — computes fine, no
error badge; the tell is `_scope.get('viewof drawing')` MISS but `_scope.get('viewof$drawing')` HIT).

**The rule: legacy spelling is canonical; the `$` form is a platform detail that must not escape
the boundary.** Anything that writes names back into *source code* — grid-container's `include:`
and `layout:` literals, editable-md, any self-editing view — would otherwise bake `viewof$freq`
into source that is then broken on classic and in lopecode. Two helpers, applied at every exit
from the runtime:

```js
const canonName   = n => typeof n === 'string' ? n.replace(/^(viewof|mutable)\$/, '$1 ') : n;
const platformName= n => String(n).replace(/^(viewof|mutable) /, '$1$');
const scopeHas    = (m, n) => m._scope.has(n) || m._scope.has(platformName(n));
```

**Canonicalise at *every* exit, not just the obvious one.** In grid-container the misses were, in
the order they were found: the include filter, `keyOf` (atom key), `candidateNames`,
`templateRoots` / `instantiateTemplate`, the atom label at construction — and finally the
Inspector's `fulfilled(value, name)` callback, which **re-writes the label from the raw runtime
name after construction** and silently undid the constructor-time fix. Grep for every writer of a
name into the DOM (`textContent =`, `setAttribute`) before calling it done.

Two knock-on effects of the same difference, both in **scope enumeration** (cell pickers, "add
cell" menus, candidate lists):

- `module._scope.has('viewof ' + name)` is how derived viewof *values* are filtered out. It misses
  on the new site, so `amp` **and** `viewof$amp` both show up as separate candidates. Use
  `scopeHas`.
- Import cells sit in `_scope` under `cell 222`…`cell 227` (see the section above), so a `"module "`
  prefix filter leaks all of them into the list. Detect structurally instead:

```js
const isImportVar = v => typeof v?._name === 'string' &&
  (v._name.startsWith('module ') ||
   v._inputs?.length === 1 && v._inputs[0]?._name === '@variable' &&
   String(v._definition).includes('import('));
```

Cosmetic leftover, not worth chasing: `@tomlarkworthy/visualizer` writes the raw name into each
atom's `cell="viewof$amp"` attribute. Nothing reads it.

### The same naming difference reaches an observer FACTORY, where it hangs nothing and errors nothing

Reported 2026-09-27: "editor-5 does not work properly on the new website, but it does on the old."
Measured, `tools/scratch/e5-shells.ts`, same notebook on both hosts:

```
old.observablehq.com   cm-editor nodes 2   errorBadges 0
observablehq.com       cm-editor nodes 1   errorBadges 2
```

The missing one is the anonymous cell `cellEditor(title_variable, { pinned: true })`. Its host is a
real `<div class="cell-editor">` with the shell markup in it and **no CodeMirror** — the same
"empty editor shell" signature as the svg-lens `lookupVariable` bug above, reached by a different
route.

`cellEditor` clones `shellTemplate` through `cloneViaSandbox(template, name => …)` and switches on
the name it is handed:

```js
if (name === 'viewof edit') { … editView = view; … syncOpen(); }
```

`shellTemplate` is the **viewed** notebook's own variables, so the compiler names them. Measured
with `tools/scratch/e5-template.ts`:

```
old   shellTemplate: editedCell, viewof editedCell,  selectVariable, viewof edit,  edit, hotbar_shell
new   shellTemplate: editedCell, viewof$editedCell, selectVariable, viewof$edit, edit, hotbar_shell
```

So the branch never fires, `editView` stays `null`, `syncOpen()` computes `open = !!(editView &&
editView.value)` = false, and the heavy editor is never opened — **even with `pinned: true`**. No
error, no hang, no badge: the shell renders, so every static check and the whole error-set
comparison reads clean. Cell sets were identical (53 named cells both sides); only the cm-editor
count separated them.

**This is a class, not a one-off.** Four modules compare an observer-factory name against a
`viewof ` spelling: `editor-5` and `editor-6` (`'viewof edit'`), `parametric-svg`
(`'viewof svgTargetName'`, `'viewof svgTargetModule'`, `'viewof svgEditorArgs'`), `robocoop-3`
(`'viewof robocoopPrototype'`, `'viewof agent_prompt'`, `'viewof agent_config'`,
`'viewof agent_runtime'`).

**Fixed in the boundary, not in the consumers** — `@tomlarkworthy/dataflow-templating`'s
`instantiateDataflow`, Observable v1458 -> v1459. The clone's own wiring must keep whatever the
platform emitted, because the template's dependents reference it; only the name handed *out* is
canonicalised:

```js
const canonName = (n) => typeof n === "string" ? n.replace(/^(viewof|mutable)\$/, "$1 ") : n;
…
const t = mod.variable(observers(canonName(v._name))).define(v._name, inputs, v._definition);
```

`canonName` is the identity on every legacy name, which is what makes the classic leg a provable
no-op rather than a hopeful one. Regression matrix, both arms captured in the same session
(`tools/scratch/e5-fix-live.ts`, `NO_PATCH=1` for the baseline; the module is served from
`/api/import/` on the new site and `api.observablehq.com/….js?v=4` on classic, so both are
interceptable):

```
new      baseline cm 1, pinnedHostCm 0   ->  fixed cm 2, pinnedHostCm 1
classic  baseline cm 2, pinnedHostCm 1   ->  fixed cm 2, pinnedHostCm 1   (identical)
local    baseline cm 2, pinnedHostCm 1   ->  fixed cm 2, pinnedHostCm 1   (identical)
         242 in-notebook tests, same 6 pre-existing failures; preflight same 2 findings
published, no interception: new site cm 2, pinnedHostCm 1
```

The entry side (`value(name)`, `observe(name)`, `params`) was left alone deliberately: no caller in
the corpus passes a `viewof`/`mutable` name into any of them — the two `module.value("mutable m")`
hits are test fixtures on a raw runtime Module, not on an instance.

**Still open on editor-5's new-site page**: 2 error badges, `save_options` and its sink
`editor_jobs`, both `TypeError: Failed to construct 'Blob'`. That is difference (3) in the
FileAttachment section — `Inputs.file()` yields a raw `File`, so
`sampleFileAttachment.__proto__.__proto__.constructor` is `Blob`, and `createFileAttachment` then
calls `new Blob(name, mimeType)`. Not fixed: it needs a platform branch on constructor arity in
`@tomlarkworthy/fileattachments`, and that path is inert on Observable either way.

### `runtime._global` is a FEATURE PROBE, and the two runtimes disagree about a miss

Tom, 2026-09-27: "Live editing a cell doesn't work on the new site (e.g. changing the title of
`observablehq.com/@tomlarkworthy/editor-5` from the demo cell). It works on the old site."

The editor rendered, accepted the keystrokes, and the ▶ button did nothing — the typed text stayed
in the editor and the cell kept its old value. No error badge, no hang, nothing in the DOM.

`runtime-sdk`'s `realize` turns cell source into a function, and it picks its mechanism by asking
the runtime whether `importShim` exists:

```js
if (runtime._global('importShim')) { …es-module-shims path… } else { …eval path… }
```

`_global` is not the same function on the two runtimes, and the difference is only visible on a
**miss**:

```
legacy      function window_global(name){ return globalThis[name] }        -> undefined
kit (min.)  function Ye(e){ if (e in globalThis) return globalThis[e]; throw re }
            re = the runtime's own stale sentinel, `function re(){throw re}`
```

So on notebook-kit the probe *throws* before either branch is chosen. The runtime's own
`module_resolve` (`runtime/src/module.js:141-163`) wraps its `_global` call in try/catch for
exactly this reason; `realize` did not. `compile_and_update` (editor-5) ends in
`catch (e) { console.error(e) }`, and `viewof apply` only writes back when the result is a string —
so a thrown sentinel becomes a **silent no-op**. That is the whole symptom.

Fixed by wrapping the probe, in `@tomlarkworthy/runtime-sdk`'s `realize`, Observable v1403 -> v1404,
both canonicals:

```js
const globalOrUndefined = name => {
    try { return runtime._global(name); } catch (e) { return undefined; }
};
if (globalOrUndefined('importShim')) { … }
```

Both `document` and `window` inside the shim branch go through it too. On legacy and in a lopecode
HTML `_global` never throws, so the guard is provably the identity there — which is what makes the
classic and local legs a no-op rather than an untested claim. A/B with
`tools/scratch/e5-edit-ab.ts` (`NO_PATCH=1` for the baseline arm; runtime-sdk is an *imported*
module on both hosts, so its source is interceptable):

```
new      baseline  applied false  stale sentinel logged   ->  fixed  applied true, no sentinel
classic  baseline  applied true                           ->  fixed  applied true   (identical)
local    baseline  applied true, shim branch taken        ->  fixed  applied true   (identical)
         in-notebook tests 245 = 239 passed / 5 failed / 1 timeout on BOTH arms, 0 differing
         preflight vs baseline: 0 NEW, 0 resolved
published, no interception: new site applied true
```

**The local arm had to be rebuilt to mean anything.** The first run read base 242 / fix 245, which
looks like the fix adding three tests. It was not: `sync-module` had pushed the *current canonical*
runtime-sdk into the fix arm while the base arm still held editor-5's older embedded copy, and the
three extras (`test_isImportCell_shapes`, `test_importedModule_notebook_kit`,
`test_importedModule_legacy_shapes`) are cells the canonical has and that copy lacked. Syncing the
**unmodified** canonical into the base arm first made the pair differ by 19 lines — the guard and
its comment, nothing else — and the counts then matched exactly. A differential whose arms differ
in two things measures neither.

**How the probe lied first, too.** `e5-edit-ab.ts` originally read the title by scanning
`rt._variables` for `_name === "title"`, and reported `titleBefore: "Bootloader - Notebook 1.0
stdlib"` with `applied: false` on *both* arms — the bootloader also defines `title`
([[feedback-runtime-lookup-by-name-hits-another-modules-cell]]). Reading `title_variable._value`,
the variable the editor is actually pointed at, is what separated the arms.

**The transferable part:** any bare call to a runtime internal used as a capability check is a
platform bug waiting to happen, because the two runtimes only have to agree on the *hit*. Grep for
`_global(` before assuming this was the last one.

### DOM assumptions

`divToVar` maps a `.observablehq` div to a variable via `div.variable` or
`v._observer._node === div`; `module-map`'s `notebookImports` scrapes `.observablehq--import`
text. Both are legacy-DOM contracts. `.observablehq--error` / `.observablehq--inspect` classes do
exist on the new site (that is what the probes count), but do not assume more than that.

Also: the new site **renders cells lazily**, so a probe that never scrolls sees fewer cells than a
human does. `newobs-scroll-probe.ts` checks whether scrolling pulls in more modules. Cell counts
vary run to run — compare error *sets*, not counts.

### Noise you can ignore

`Cannot create property 'langApiRestored' on string 'self'` (Observable's own highlight.js),
`function g(){throw g}` as a pageerror (a runtime sentinel escaping), and
~~`error building module dependancy map undefined …` from module-map's `summary`~~ — **struck
2026-09-25, this was never noise.** Both halves of the old entry were wrong: `main_modules.length`
measured `1`, not empty, and the map did *not* build — `dependsOn`/`dependedBy` were present on
20/20 entries with every array empty, because all 41 cross-link lookups missed (`v._value` is never
a Module under notebook-kit). It was also firing **10 times on classic**, for `tests`, `ui-testing`,
`invoke-variable`, `spectral-layout` and `file-sync`. Fixed by `lookupModuleEntry` in
`@tomlarkworthy/module-map`: new site `nonEmptyDependsOn 0 -> 10, totalLinks 0 -> 41`; classic
`10 -> 0`. This entry is left here, struck rather than deleted, because it is exactly the
misclassification the next paragraph warns about.

`Cannot sourceModule for h` **used** to be on this list and no longer is: it was the import-cell
hang announcing itself, and it should not appear now. If you see it again, `importedModule` has
met a *third* compiler shape — read `v._definition.toString()` before assuming anything.

Beware the general form of that mistake: a message gets classified as noise while the thing it
reports is silently fatal. `console.error` followed by a swallowed or never-settled promise looks
identical to a cosmetic warning in a console dump.

## Checklist for the next platform bug

1. Which environment — viewed or imported? (`viewof$x` in the cell name ⇒ viewed.)
2. Errors or a **hang**? `newobs-probe.ts` for the error text and cell set; `newobs-pending.ts`
   when the symptom is "renders nothing" with a clean error set.
3. `newobs-trace.ts` with a fragment of the message → the real throw site.
4. `newobs-cellstate.ts` on classic **and** new → regression or merely newly-reached?
5. Is it a stale pin? `newobs-pin-audit.ts` + `newobs-imports.ts`.
6. Reproduce offline against notebook-kit with the real served module JS.
7. Prove the fix in flight with a baseline in the same session — `route.fulfill` for an imported
   module, variable redefinition for a cell in the viewed notebook.
8. Fix in the utility module that owns the concern, never in each consumer. But **check that the
   module actually owns it**: grid-container's naming bug looked like a `lookupVariable` problem
   and grid-container turns out never to import `lookupVariable` — it hand-rolls its own name
   handling in seven places. Grep the consumer before fixing the utility.
9. Regression matrix, all three legs, every time: **new** (the fix), **classic** (must be
   byte-identical — the whole point is that one change serves both), **local lopecode HTML**
   (`lope-browser-runner.ts` or a bespoke Playwright check on the `file://` notebook). Run the
   module's own tests too if it has any — cell-map's `test_importedModule` exercises the legacy
   probe path directly.
10. Push: `sync-module.ts` into the canonical HTML(s), then `lope-push-ws.js --cells <names>`
   (see `knowledge/pushing-cells-to-observablehq.md`), then re-run the full matrix against the
   **published** version — a `--dry-run` first, since `--cells` silently drops imports.
   Note `modules/*.js` working copies are gitignored; the committed artifact is the notebook HTML.
