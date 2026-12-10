# lope-cli: which wrapper runs a lopecode notebook as a command

Prototype, 2026-12-10. The question was which wrapper should run a lopecode CLI whose logic is a
notebook: Rust around QuickJS, Bun, Cosmopolitan, or an npx package on Node. The CLI's interface
is not designed here.

**Superseded for the CLI itself (2026-12-10).** The working CLI is `lopecode/cli/`. `cli-module.js`,
`core.js`, `adapters/` and `build-notebook.ts` here are the prototype copies and have fallen behind it
(no `ls`/`cat`, older `unbundle`). What stays useful here: the wrapper comparison below, `COMMANDS.md`
(the command design) and `probes/` (the evidence `lopecode/cli/README.md` cites).

## What was built

One CLI notebook and one shared boot file. Each wrapper adds only an adapter, so all wrappers run
the same notebook and the same JavaScript.

- **The notebook.** `build-notebook.ts` takes `lopebooks/notebooks/@tomlarkworthy_code-metrics.html`, adds the
  module `@tomlarkworthy/lope-cli-proto` (`proto-module.js`), and makes it the only entry in
  `bootconf.mains`. The module imports the real `parseAst`, `loc`, `cyclomatic` and `halstead`
  cells from `@tomlarkworthy/code-metrics`. Its `main` cell prints those metrics for every cell of
  a module in any notebook.
- **`core.js`, the shared boot.** It reads the notebook's `<script>` blocks, then imports
  `@observablehq/runtime@6.0.0` from the notebook's own block. It computes the bootloader module's
  `stdlib` cell to get `FileAttachments`, forces the entry module's `main` cell, prints the value
  and exits. A cell that throws exits with status 1.
- **Adapters.** Each one supplies argv, file reading, gunzip, base64 and UTF-8 decoding,
  printing, exit, and a module loader that routes through `globalThis.__lope`:

  | File | Lines | Wrapper | Module loading |
  |---|---|---|---|
  | `adapters/node.mjs` | 34 | Node | `node:module` `registerHooks` |
  | `adapters/bun.ts` | 41 | Bun, run directly or through `bun build --compile` | `vm.SourceTextModule` with `importModuleDynamically` |
  | `adapters/qjs.js` + `adapters/qjs-host.c` | 19 + 155 | QuickJS | `JS_SetModuleLoaderFunc2`, in C |
  | `rust/` | 19 | Rust `main` that calls `lope_main` in the same C host | as QuickJS |

  The QuickJS C host is compiled three ways: clang for a native binary, cosmocc for one APE
  binary, and as a static library for Rust.

### Build and run

From the repo root. `build-all.sh` needs bun, clang, xxd, zlib, `codesign` and `~/.cargo/bin/cargo`,
plus two downloads in `tools/scratch/lope-cli/`, each unpacked in its own directory:
- the QuickJS source, `quickjs-2025-09-13-2.tar.xz` from bellard.org, in `dl-quickjs/`;
- `cosmocc.zip` from cosmo.zip, in `dl-cosmocc/`.

```
tools/lope-cli/build-all.sh                    # every arm, into tools/scratch/lope-cli/
bun tools/lope-cli/bench.ts 15                 # medians of 15 runs per arm
node tools/scratch/lope-cli/build-node/main.mjs lopebooks/notebooks/@tomlarkworthy_code-metrics.html @tomlarkworthy/code-metrics
```

`tools/scratch/` is git-ignored, so the built arms stay on the machine that built them. The bench
output quoted below is kept beside this file, in `bench-2026-12-10.txt`.

## What a host has to provide to boot a notebook

Found by running the notebook, one failure at a time, not by reading the bootloader:

1. **gunzip.** The runtime block is `data-encoding="base64+gzip"`. Every engine needs gunzip
   before any notebook code runs.
2. **`runtime.fileAttachments`.** Runtime 6 does not define it. The bootloader cell
   `_define_builtins` sets `__ojs_runtime.fileAttachments = stdlib.FileAttachments`. The
   bootloader's `stdlib` cell gets stdlib by creating a `<script>` element, appending it to
   `document.body`, and importing its id. `core.js` therefore provides a `document` whose
   `appendChild` adds the element to the notebook's blocks. The notebook's own cell then supplies
   stdlib; the host does not copy it.
3. **The browser surface a module assumes.** `@tomlarkworthy/acorn-8-11-3` reads its gzipped
   attachments with `window.lopecode.contentSync`, `new Blob`, `URL.createObjectURL`,
   `fetch(blobURL)`, `Response`, `DecompressionStream("gzip")`, and then `import()` of the blob
   URL. `core.js` replaces `Blob`, `Response` and `DecompressionStream` in every engine with
   versions that hold bytes. Node and Bun have native versions, but a native `Blob`'s bytes can
   only be read asynchronously, and a module loader has to read source synchronously.
4. **A module loader.** Modules import each other as `import("/@tomlarkworthy/x.js?v=4")`. The
   loader has to map that specifier, and `blob:` URLs, to block content.

## Results

macOS 27.2.1 on arm64, 2026-12-10. Bun 1.4.0, Node 26.7.0, QuickJS 2025-09-13, cosmocc 14.1.0,
cargo 1.99.0. Times are medians of 15 runs, in two runs of `bench.ts` 25 s apart (both in
`bench-2026-12-10.txt`). Peak memory is the median of 3 runs of `/usr/bin/time -l`.

```
                         workload     boot, then error   engine start   size                   peak RSS
bun --compile             56–63 ms       39–45 ms          11 ms        61.9 MB                 92.2 MB
node                      81–85 ms       56–61 ms          41–42 ms     11 KB JS + 2.4 MB nb    74.1 MB
node through npx          390 ms         (not run)                      same                   (not run)
quickjs rust             143–146 ms      92–104 ms                       3.5 MB                 49.0 MB
quickjs native (clang)   147–153 ms      91–97 ms          5–6 ms        3.3 MB                 47.7 MB
quickjs cosmo (via sh)   183–192 ms     127–131 ms                       8.0 MB                 32.7 MB
```

- **workload:** `@tomlarkworthy/code-metrics` from its own notebook (20 cells).
- **boot, then error:** the same command with a missing notebook path. That boots the runtime and
  stdlib, then fails on the read. It is the floor for any command.
- **engine start:** `-e 0` with the plain engine binary.
- **size:** every binary includes the 2.4 MB notebook.
- **npx and peak RSS were measured by hand**, not by `bench.ts`:
  - npx: median of 7 runs of `npx --yes --offline ./tools/scratch/lope-cli/npx-pkg <args>`. `npx-pkg`
    holds `build-node/main.mjs` with a `#!/usr/bin/env node` line added, `lope-cli.html`, and a
    `package.json` whose `bin` names `main.mjs`. It used no registry.
  - RSS: `/usr/bin/time -l <arm> <args>`, three runs per arm; the medians are appended to
    `bench-2026-12-10.txt`.
- The saved runs label the Node row `node (npx arm)`. It means the adapter the npx package runs,
  started with `node` directly; `bench.ts` now calls it `node`.
- Two numbers here are from earlier runs of the same day, before the final rebuild. Node read
  69–71 ms then. With base64 and UTF-8 decoded in JavaScript rather than in C, one QuickJS run
  read 234 ms; that run was not recorded.

### The same output from every arm

The CLI was run on three modules. The table gives the first characters of each output's md5:

```
                                       node  bun  bun --compile  quickjs native  rust  cosmo
code-metrics (code-metrics.html)       91d7  91d7     91d7            91d7       91d7   91d7
lopepage-urls (quick_start.html)       fdda  fdda     fdda            fdda       fdda   fdda
runtime-sdk (quick_start.html)         273c  273c     273c            273c       273c   273c
```

This matters because lopecode reads cell source back: the exporter, code-metrics and cellwise all
do. Two earlier versions of the Bun adapter failed it:

1. **A plain `import()` of the module.** Bun's transpiler rewrites imported code. Comments are
   dropped, `return(` is removed, and `const y = x ?? 1; return y` becomes `return x ?? 1`, so
   `Function.prototype.toString` returns code the notebook does not contain. A first line of
   `// @bun` turns the rewrite off.
2. **Rewriting `import()` calls.** Bun 1.4 offers no hook for a dynamic `import()` from module code:
   - a runtime plugin's `onResolve` fires for the entry file only, with or without `--preload`
     (the cloud-brain QuickJS spike hit the same wall, `tools/cloud-brain/spec-as-built.md`,
     "Dead end");
   - `node:module` does not export `registerHooks`;
   - `vm.Script` and `vm.compileFunction` accept `importModuleDynamically` but do not call it.
   The second adapter therefore rewrote each `import(spec)` on the acorn AST. Every cell whose
   source contains `import(` then read differently: `runtime-sdk`'s `test_isImportCell_shapes`
   had volume 461 under Node and 483 under Bun.

`vm.SourceTextModule` does call `importModuleDynamically` in Bun 1.4, and its functions keep their
source text. The current adapter uses it, and its output matches the other arms.

The first comparison also showed Node and QuickJS disagreeing. That was this prototype's fault: a
sort comparator that never returned 0 let each engine order tied rows its own way. Fixed in
`proto-module.js`.

## Each wrapper

**Bun, compiled.** Fastest on the workload, in both runs. One file holds the runtime, the adapter
and the notebook. It has every capability the core tools use today, since they already run under
Bun. Its costs:
- **Size.** 62 MB, against 3.3–8.0 MB for QuickJS.
- **Signing.** macOS killed the first `--compile` output on start (exit 137) until it was
  re-signed with `codesign --force -s -`. `build-all.sh` re-signs it.
- **Other platforms not tried.** `bun build --compile --target=bun-linux-x64` and the other
  targets fetch a Bun runtime for that target, and this machine could not reach the download.

**Node.** Its loader hooks need no workaround. It needs a Node with `module.registerHooks`;
26.7.0 was tested, and the earliest release that has it was not checked. Running it through `npx` cost 390 ms against 81–85 ms
for `node` directly, so npx start-up outweighs every engine difference in the table. A global
install (`npm install -g`) would avoid that; not measured. A single Node binary was not tried:
this Homebrew Node reports "Single executable application is disabled" for `--build-sea`.

**QuickJS, native.** 5–6 ms engine start and a 3.3 MB binary that holds the engine, the host and
the notebook. The workload is about 2.5x slower than Bun: QuickJS interprets, and the others
compile. The C host is 155 lines. It needed two fixes not in QuickJS's documentation:
- `JS_Eval` needs the buffer NUL-terminated even when given a length.
- `JS_NewTypedArray` reads `argv[1]` and `argv[2]` whatever `argc` says.

**QuickJS in Rust. This arm does not test Rust.** crates.io, npm and GitHub were unreachable
here: TLS to them failed with "unable to get local issuer certificate", with and without the
sandbox. So `rquickjs` could not be fetched. The arm is a Rust `main` linked to the same C host,
and its numbers match the clang build. What Rust would add was not tested:
- crates for HTTP, TLS and WebSocket (`ureq`, `rustls`, `tungstenite`);
- QuickJS runtimes with Node-style modules (LLRT).

A real Rust arm needs `cargo vendor` run on a machine that can reach crates.io.

**QuickJS under Cosmopolitan.** One 8.0 MB file holds x86-64 and arm64 code, for Linux, macOS,
Windows and the BSDs. It used the least memory of any arm. Its costs:
- **First run on a Mac compiles a loader.** The file's shell header compiles an APE loader with
  the system `cc` into `$TMPDIR/.ape-1.10`; it did so here on the first run. A Mac with no C
  compiler (no Xcode Command Line Tools) was not tried.
- **Programs that exec it directly get `ENOEXEC`.** The file is a shell-script polyglot. Measured:
  - Node's `spawnSync`, Python's `subprocess.run` and Bun's `spawnSync` all failed with `ENOEXEC`;
  - a shell ran it, and so did git when the file was itself the `pre-commit` hook, because both
    fall back to `sh`.
  Cosmopolitan's `assimilate` makes a native binary for one platform; not tried.
- **No TLS in the toolchain.** cosmocc's `include/third_party` holds `zlib`, `musl`, `regex` and
  others, and no TLS library; `include/net/http` has HTTP and URL parsing only. HTTPS would have
  to be added in C.
- **Linux and Windows not tried:** there is no VM here.

## What the core tools need from a host

From the imports, and from the names each script calls (`fetch`, `WebSocket`, `spawn`,
`createHash`), in the 23 core scripts at the top of `tools/` on 2026-12-10. A name match was
checked by reading the line. Node and Bun supply all of these. QuickJS supplies only what its host
is given.

| Need | Tools | QuickJS today |
|---|---|---|
| Files | all | yes, `std`/`os` |
| Subprocess (`git`, `bun`) | `lope-sync`, `lope-preflight`, `build-sitemaps`, `lope-jumpgate` | `os.exec`, POSIX only in plain QuickJS |
| gzip | `lope-runtime`, `lope-preflight`, `atproto-publish` | yes, zlib in the host |
| Hashing (`createHash`) | `lope-sync`, `lope-reader`, `lope-preflight` | no |
| Random ids (`randomUUID`) | `lope-tests` | no |
| `fetch` over HTTPS | `atproto-publish*`, `observable-auth`, `lope-push-files`, `lope-push-ws`, `lope-jumpgate`, `observable-next` | no TLS or HTTP client |
| WebSocket (the `ws` package) | `lope-push-ws` | no |
| A DOM (happy-dom, through `lope-runtime`) | `lope-runtime`, `lope-reader`, `lope-tests`, `bulk-smoke-test-worker`, `spec-notebook`, `lope-push-ws` | not tried; happy-dom is plain JS |
| Playwright and a Chromium | `lope-jumpgate`, `lope-browser-runner`, `headless-pairing-host`, `lope-push-ws`, `observable-next` | no |

`check-content-index` and `sync-wiki` need only files. `lope-token-scan` imports `lope-sync`, so it also needs hashing and a subprocess. `lope-pid-match` imports `triage/cellwise.ts`, which fetches from `api.observablehq.com`. `tools.js` runs inside a Chromium page through Playwright, so it needs no host of its own.
Every other core tool needs at least one capability that a QuickJS host would have to add.

## Recommendation

**Bun, compiled, for a single binary.** It was the fastest arm. Its output matched every other
arm once modules were loaded through `vm.SourceTextModule`. It already runs every capability the
core tools use, so it needs no new host code. What it costs: 62 MB per platform, re-signing on
macOS, and builds for other platforms that were not tried.

**Node through npx only where Node is already installed and start-up does not matter.** npx
added about 300 ms to each run.

**QuickJS only if size, memory or a sandbox matter more than capabilities.** It is 3.3–8 MB, uses
half of Bun's memory, and is about 2.5x slower. Every capability beyond files, gzip and processes
has to be written in its host. If QuickJS is chosen, Rust rather than Cosmopolitan, because Rust
has crates for TLS, HTTP and WebSocket and cosmocc ships none of them. Cosmopolitan's one file for
every platform only pays if the CLI stays offline, and on macOS that file needs a C compiler on
first run.

**The decision can wait for the interface design.** `core.js` and the notebook are the same for
every arm, so changing wrapper later costs one adapter plus whatever capabilities the new host
lacks.

## Not done

- Bun's and Cosmopolitan's binaries on Linux or Windows.
- A Node single-executable build (disabled in this Node build) and a global npm install.
- `rquickjs` or LLRT (crates.io unreachable).
- A notebook that boots its whole `mains` headless, `lopepage` included. Only the CLI entry
  module and the bootloader's `stdlib` cell run here; a module that needs a DOM was not tried
  under QuickJS.
- Precompiling module source to QuickJS bytecode, which may lower QuickJS's boot time.
- `proto-module.js` records a module's cells with a hand-written fake runtime. The cell
  `@tomlarkworthy/file-sync.probeDefine` does the same with its own `fakeRuntime`; importing it
  instead was not tried.
