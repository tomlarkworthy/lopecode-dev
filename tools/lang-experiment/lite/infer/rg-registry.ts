// A registry of declarations made from the registry cells (rg-*.ss.ts): the tables (Maps) they read and write, the
// records of functions the subtype cells take, peek and lax as try/finally, and the three declaration texts loaded.
// The cells come in as a record, so ../core.ts (the shipped cells) and ../acorn/index.ts (the cells linked with a
// parser that has not crossed the boundary yet, for parseTree's own shape) make one the same way.
import { TYPED_ARRAYS, isAliasWith, memberWith, callSigsWith, iterElemWith, subWith, unifyWith, memberOfWith, type Ty, type Rec, type RegOps, type DeclOps, type Fn, type Prop } from "../types.ts";
import { INTRINSIC_DECLS, PRELUDE_DECLS, JSX_DECLS, FN_OWN_MEMBERS } from "../intrinsics.ts";
import type { Ast, AstNode, Parse } from "../acorn/acorn-types.ss.ts";
import type { IxRegCore } from "./ix-types.ss.ts";
import { memo } from "../../prelude.runtime.ts";
import type { RgK, RgDecl, RgValue, RgCtl, RgCtx, RgReport, RgOrigin, RgPeek } from "./rg-types.ss.ts";
import type * as RgCtlCells from "./rg-ctl.ss.ts";
import type * as RgConvertCells from "./rg-convert.ss.ts";
import type * as RgExpandCells from "./rg-expand.ss.ts";
import type * as RgSigCells from "./rg-sig.ss.ts";
import type * as RgLoadCells from "./rg-load.ss.ts";
import type * as RgViewCells from "./rg-view.ss.ts";

// the registry cells and the parser of declaration texts
// a cell file's cells as their values: each export is (inputs) => value
type CellValues<C> = { [K in keyof C]: C[K] extends (...inputs: never[]) => infer V ? V : never };
type RgAll = CellValues<typeof RgCtlCells & typeof RgConvertCells & typeof RgExpandCells & typeof RgSigCells & typeof RgLoadCells & typeof RgViewCells>;
export type RgCells = Pick<RgAll, "rgFreshCtl" | "rgConvert" | "rgExpand" | "rgIfaceRec" | "rgSig" | "rgLiteral" | "rgQuietGo" | "rgSub" | "rgFresh" |
  "rgPeekOpen" | "rgPeekClose" | "rgLoad" | "rgTake" | "rgIsTypedArray" | "rgOriginOf" | "rgHasTypeQuery" | "rgBuiltin" | "rgGlobals" | "rgRestOf" | "rgForeignValues" | "rgSkip" | "rgPeekType" | "rgMayHide">
  & { parseTree: (text: string, jsx: boolean) => Parse };
export type RgRegistry = {
  G: RgK; Q: RgCtl;
  types: Map<string, RgDecl>; values: Map<string, RgValue>; expandMemo: Map<string, Ty>; ifaceMemo: Map<string, Rec>; quietKeys: Set<string>;
  ops: RegOps; decls: DeclOps; core: () => IxRegCore; peek: <X>(f: () => X) => X; lax: <X>(f: () => X) => X;
  isAlias: (n: string) => boolean; expand: (t: Ty) => Ty; ifaceRec: (n: string) => Rec; member: (t: Ty, k: string) => Prop | undefined;
  callSigs: (t: Ty) => Fn[]; iterElem: (t: Ty) => Ty | undefined; sub: (a: Ty, b: Ty) => boolean;
  unify: (p: Ty, a: Ty, m: Map<string, Ty>, tvs: Set<string>) => void; isTypedArray: (t: Ty) => boolean;
  convert: (n: AstNode, c: RgCtx) => Ty; load: (ast: Ast, origin: RgOrigin, typesOnly?: boolean, skip?: Set<number>) => AstNode[];
  take: () => RgReport[]; gap: () => string | null;
};
// the three declaration texts' trees, by a parser; tree: a parse's tree or its error (rg-view.ss.ts rgMustParse)
export const declTreesOf = (parseTree: (text: string, jsx: boolean) => Parse, tree: (p: Parse) => Ast): [Ast, RgOrigin][] =>
  [[tree(parseTree(INTRINSIC_DECLS, false)), "intrinsic"], [tree(parseTree(PRELUDE_DECLS, false)), "prelude"], [tree(parseTree(JSX_DECLS, false)), "jsx"]];
// a registry with the declaration trees loaded, their reports dropped
export function rgRegistryOf(L: RgCells, strictIndex: boolean, declTrees: [Ast, RgOrigin][]): RgRegistry {
  const Y = new Map<string, RgDecl>(), V = new Map<string, RgValue>(), E = new Map<string, Ty>(), I = new Map<string, Rec>(), K = new Set<string>();
  const Q: RgCtl = L.rgFreshCtl(strictIndex);
  const at = (ts: Ty[], i: number): Ty => ts[i] as Ty;
  const expand = (t: Ty) => L.rgExpand(G, Y, E, I, Q, t), ifaceRec = (n: string) => L.rgIfaceRec(G, Y, E, I, Q, n);
  const decls: DeclOps = { decl: (n) => Y.get(n), expand, ifaceRec, strictIndex: () => Q.strict, at };
  const isAlias = isAliasWith(decls), member = memberWith(decls);
  const isTypedArray = (t: Ty) => L.rgIsTypedArray(t, TYPED_ARRAYS);
  const fnOwn = (n: string) => FN_OWN_MEMBERS.has(n);
  const ops: RegOps = { expand, isAlias, member, isTypedArray, same: (a, b) => a === b, at, fresh: () => L.rgFresh(Q), fnOwn };
  const callSigs = callSigsWith(ops), iterElem = iterElemWith(ops), subOps = subWith(ops, iterElem, callSigs);
  const unifyOps = unifyWith(ops, subOps, iterElem, callSigs), memberOf = memberOfWith(ops);
  const G: RgK = { convert: L.rgConvert, expand: L.rgExpand, ifaceRec: L.rgIfaceRec, sig: L.rgSig, literal: L.rgLiteral, quietGo: L.rgQuietGo, isAlias, memberOf, subOps, at };
  const sub = (a: Ty, b: Ty) => L.rgSub(G, Y, E, I, Q, K, a, b);
  const unify = (p: Ty, a: Ty, m: Map<string, Ty>, tvs: Set<string>) => unifyOps(p, a, m, tvs, 0);
  const peek = <X>(f: () => X): X => { const was: RgPeek = L.rgPeekOpen(Q); try { return f(); } finally { L.rgPeekClose(E, I, Q, was); } };
  const lax = <X>(f: () => X): X => { const s = Q.strict; Q.strict = false; try { return f(); } finally { Q.strict = s; } };
  // rgMayHide memoised per core (Checker.mayHideMemo); memo here, not in a cell, since the walk's key, the core, holds functions
  const core = (): IxRegCore => {
    const c = { isAlias, expand, member, sub, callSigs, iterElem, unify, isTypedArray, fnOwn };
    return { ...c, mayHide: memo((t: Ty) => peek(() => L.rgMayHide(c, t))) };
  };
  const load = (ast: Ast, origin: RgOrigin, typesOnly = false, skip: Set<number> = new Set()) => L.rgLoad(G, Y, V, E, I, Q, ast, origin, typesOnly, skip);
  for (const [ast, origin] of declTrees) load(ast, origin);
  L.rgTake(Q);
  return {
    G, Q, types: Y, values: V, expandMemo: E, ifaceMemo: I, quietKeys: K, ops, decls, core, peek, lax,
    isAlias, expand, ifaceRec, member, callSigs, iterElem, sub, unify, isTypedArray,
    convert: (n, c) => L.rgConvert(G, Y, E, I, Q, n, c), load, take: () => L.rgTake(Q), gap: () => Q.gap,
  };
}
