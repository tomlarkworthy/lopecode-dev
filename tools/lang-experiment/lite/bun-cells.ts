// Cells only bun reads: the page has no use for them, so the notebook does not hold them. Each is a cell, (inputs) =>
// value, its inputs page cells; rt.ts loads them into a module on top of the page's two. Each stays a wrapper or a small
// test helper: logic the page has is the page's cell, taken as an input.

// the names of the prelude functions, which a mutant made by cellsWith has in scope: the checker's PRELUDE_FNS
export const PRELUDE_NAMES = (PRELUDE_FNS: Set<string>) => [...PRELUDE_FNS];

// the port harness (browser/run.ts, the attack runner) and its controls
export const reset = (rt: any, storeFeed: (e: unknown) => void) => function reset() {
  rt.evalDepth = 0;
  rt.commits = 0;
  storeFeed({ t: "reset" });
};
// the StateCell a cell returned as a handle on a store of its own
export const materialize = (handleOf: (n: string) => any, madeStore: (...a: unknown[]) => void) => function materialize(cell: any, name: string) {
  const h = handleOf(name);
  madeStore(h, cell.initial, false, null);
  return h;
};
// capabilities, deterministic per consuming cell so two definition orders are comparable
export const hash = () => function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};
export const makeRandom = (hash: (s: string) => number) => function makeRandom(seedName: string) {
  let a = hash(seedName);
  return () => {
    a = (a + 1831565813) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
export const makeClock = () => function makeClock() {
  let t = 0;
  return () => (t += 1);
};
export const makeLog = () => function makeLog(cell: string, sink: string[]) {
  return (...args: unknown[]) => void sink.push(`${cell}: ${args.map(String).join(" ")}`);
};
export const generatorish = () => (v: any) => !!v && typeof v.next === "function" && typeof v.return === "function";
export const nameAction = (isAction: (a: unknown) => boolean, actionNames: Map<unknown, string>) => (a: unknown, cell: string) => {
  if (isAction(a) && !actionNames.has(a)) actionNames.set(a, cell);
};

// the shape of an annotation with its error as { error } (frozen/core.ts and frozen/infer.ts read it so)
export const untag = () => (s: any) => (s.k === "error" ? { error: s.error } : s);
export const shapeOf = (untag: (s: any) => any, shapeAt: (...a: any[]) => any) => (t: any, expand: any, isAlias: any) => untag(shapeAt(t, { expand, isAlias }));
export const boundaryShape = (untag: (s: any) => any, boundaryShapeAt: (...a: any[]) => any) => (t: any, expand: any, isAlias: any, fnOk: boolean) => untag(boundaryShapeAt(t, { expand, isAlias }, fnOk));
// a function node; the page's isFnNode takes no undefined
export const isFn = (isFnNode: (n: any) => boolean) => (n: any) => !!n && isFnNode(n);
// the facts of the completion port, as cp-diff.ts compares them
export const factsOf = (cpFactCalls: any, infoOf: (...a: any[]) => any) => (name: string, fn: any, stmt?: any, C = cpFactCalls) =>
  infoOf(C.mdFactsOf(name, { name, fn, stmt: stmt ?? fn }, null, [], undefined, undefined, null), !!stmt);
export const preludeCalls = (cpFactCalls: any) => (fn: any, name: string, C = cpFactCalls) => C.mdPreludeCalls(fn, name);
export const globalRefs = (cpFactCalls: any) => (fn: any, name: string, C = cpFactCalls) => C.cpGlobalRefs(fn, name);
export const membersOf = (CP: any, regOf: (r: any) => any) => (reg: any, t: any, C = CP) => C.cpMembersOf(regOf(reg), t);
export const whyOf = (TOOLCHAIN: any) => (r: any, c: any) => TOOLCHAIN.whyOf(r, c);
export const parseCompiled = (TOOLCHAIN: any) => (definition: string) => TOOLCHAIN.parseCompiled(definition);
