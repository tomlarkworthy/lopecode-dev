# Dead imports in the study folders

On 2026-12-04 the bun port of SoundScript was removed from `lite/`: the 42 `*.ss.ts` files, their glue
(`lite/core.ts`, `types.ts`, `infer-ss.ts`, `intrinsics.ts`, `toolchain/tc-index.ts`, `toolchain/ss-toolchain.ts`,
`acorn/index.ts`, `infer/rg-registry.ts`, `stdlib/runtime.ts`, the linker files `runtime-ss.ts`,
`checks-ss.ts`, `shape-ss.ts`, `stdlib/lint-face-ss.ts`) and the old build outputs. The notebook
`lopebooks/notebooks/soundscript.html` holds these cells now; `lite/rt.ts` loads them.

These studies import the removed sources. They are records, not runnable. Most already threw before the removal
(`ReferenceError: cells is not defined`). Files with an import of a removed path: `selfhost/` 110, `survey/` 4,
the `lite/**/.scratch` folders 329, the top-level `.scratch/` 3.

One file here is still live: `selfhost/late-code/corpus.ts` (read by `lite/infer/attack/incr.test.ts`). It globs
`lite/*.ss.ts` and `lite/acorn/*.ss.ts`, so it finds fewer sources now; its type import points at `lite/page-types.ts`.
`selfhost/mut-groups-attack/*` and the attack sets that `lite/infer/attack/run-sets.ts` imports are also live.
The archive of the removed files is `nb/.cache/port2/removed-2026-12-04.tar.gz` and `removed-2026-12-04-linkers.tar.gz`.
