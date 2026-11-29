// SS_RT_CONTROL=<name> (../rt.ts cells): one broken tc cell, to show a toolchain test runs on the cells (tc.test.ts).
// Until this change tc-shim.ts and tc-preload.ts put a linked copy in place of the test file's imports.
export const CONTROLS: Record<string, Record<string, (...x: any[]) => unknown>> = {
  args: { tcArgsParts: (tcArgParts: any, tcT: any) => (info: any, refs: any, IN: any, mod: any) => info.params.flatMap((p: any, i: number) => [...(i > 0 ? [tcT(",")] : []), ...tcArgParts(p, info.name, refs, IN, mod)]) },
  edits: { tcApplyEdits: () => (src: string) => src },
  ownthis: { tcOwnThis: () => () => null },
  lang: { tcLangOf: () => () => null },
};
