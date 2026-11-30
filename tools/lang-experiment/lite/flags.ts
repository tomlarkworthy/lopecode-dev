// stage 6 (engines, 2026-11-29): the measurement switches, one frozen record of strings, the only place the runtime
// reads them. On the page it is made from the bun process's environment (SS_MEASURE_* names, except SS_MEASURE_INCR)
// and from globalThis.SS_MEASURE_INCR (which verify.ts sets on a page before it loads). An engine defines this cell
// in each instance with the page's record (engine-host.ts), so no cell of an instance reads globalThis.
export const measureFlags: Readonly<Record<string, string>> = ((g: { process?: { env?: Record<string, string | undefined> }; SS_MEASURE_INCR?: unknown }) => Object.freeze(Object.fromEntries([
  ...Object.entries(g.process?.env ?? {}).filter((e): e is [string, string] => e[0].startsWith("SS_MEASURE_") && e[0] !== "SS_MEASURE_INCR" && typeof e[1] === "string"),
  ...(g.SS_MEASURE_INCR === undefined ? [] : [["SS_MEASURE_INCR", String(g.SS_MEASURE_INCR)]]),
])))(globalThis as never);
