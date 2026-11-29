// What core.ts's glue read from a Registry, over the tables: the built-in type names, a cell's globals, foreign.d.ts's
// values and left statements, a name's origin, typed arrays, typeof queries, and the annotation shellFn peeks at.

export const rgBuiltin = (builtinNamesOf) => (Y: RgTypes): Set<string> => builtinNamesOf([...Y]);
// globalsOf: the prelude functions, the allowed intrinsics and undefined, bound in a cell's scope 0
export const rgGlobals = (ERR, UNDEF) => (V: RgValues, preludeFns: Set<string>, allowed: Set<string>): { name: string; t: Ty; kind: RgKind }[] => {
  const out: Mut<Map<string, { name: string; t: Ty; kind: RgKind }>> = new Map();
  for (const name of preludeFns) out.set(name, { name, t: ERR, kind: "prelude" });
  for (const name of allowed) {
    const v = V.get(name);
    if (name === "undefined") out.set(name, { name, t: UNDEF, kind: "global" });
    else if (v !== undefined && v.origin === "intrinsic") out.set(name, { name, t: v.t, kind: "global" });
  }
  for (const name of ["equals", "messageOf"]) {
    const v = V.get(name), b = out.get(name);
    if (v !== undefined && b !== undefined) out.set(name, { ...b, t: v.t });
  }
  return [...out.values()];
};
export const rgForeignValues = () => (V: RgValues): { name: string; marker: string | null; line: number; t: Ty }[] =>
  [...V].flatMap(([name, v]) => (v.origin === "foreign" ? [{ name, marker: v.marker, line: v.node.line, t: v.t }] : []));
export const rgRestOf = (nodeKind) => (rest: AstNode[]): { kind: string; line: number }[] => rest.map((st) => ({ kind: nodeKind(st), line: st.line }));
export const rgOriginOf = () => (Y: RgTypes, n: string): string | null => Y.get(n)?.origin ?? null;
export const rgIsTypedArray = () => (t: Ty, typed: string[]): boolean => t.k === "named" && typed.includes(t.n);
// whether a node holds a typeof type query, remembered per node (memo)
export const rgHasTypeQuery = (childrenOf) => {
  const has = memo((x: AstNode): boolean => x.type === "TSTypeQuery" || childrenOf(x).some((k) => has(k.node)));
  return has;
};
// core.ts peekType inside its peek: the annotation converted, an alias expanded once
export const rgPeekType = (rgBareCtx) => (G: RgK, Y: RgTypes, E: RgExpandMemo, I: RgIfaceMemo, Q: RgCtls, n: AstNode, ast: Ast): Ty => {
  const t = G.convert(G, Y, E, I, Q, n, rgBareCtx(ast, "user"));
  return t.k === "named" && G.isAlias(t.n) ? G.expand(G, Y, E, I, Q, t) : t;
};
// t has, somewhere hidden walks, unknown, object, a type parameter or a function; true past a depth of generic aliases.
// Not memoised here: the registry glue (rg-registry.ts core) memoises it per core with memo, since its key holds functions
export type RgHideR = { readonly isAlias: (n: string) => boolean; readonly expand: (t: Ty) => Ty };
export const rgMayHide = () => {
  function anyHides(R: RgHideR, seen: Mut<Set<string>>, xs: Ty[], d: number): boolean {
    for (const x of xs) if (go(R, seen, x, d)) return true;
    return false;
  }
  function go(R: RgHideR, seen: Mut<Set<string>>, x: Ty, d: number): boolean {
    switch (x.k) {
      case "unknown": case "object": case "tv": case "fn": return true;
      case "named":
        if (!R.isAlias(x.n)) return anyHides(R, seen, x.args, d);
        if (x.args.length) return d > 10 || go(R, seen, R.expand(x), d + 1);
        if (seen.has(x.n)) return false;
        seen.add(x.n);
        return go(R, seen, R.expand(x), d);
      case "arr": return go(R, seen, x.el, d);
      case "tup": return anyHides(R, seen, x.els, d);
      case "union": return anyHides(R, seen, x.ts, d);
      case "rec": return !!x.calls?.length || !!x.ctors?.length || (!!x.index && go(R, seen, x.index, d)) || anyHides(R, seen, [...x.props.values()].map((p) => p.t), d);
      default: return false;
    }
  }
  return (R: RgHideR, t: Ty): boolean => go(R, new Set(), t, 0);
};

// core.ts's glue that reads no runtime state (ported from core.ts, 2026-11-29): the registry cells and the parser of
// declaration texts as one record (rg-diff.ts hands a copy with one cell replaced, rg.test.ts one whose parser holds
// an Other node), a parse's tree or its error, the spans of a tree's top-level type and interface statements, the rule of a gap, and the members a conversion calls
export const rgRecord = (parseTree, rgFreshCtl, rgConvert, rgExpand, rgIfaceRec, rgSig, rgLiteral, rgQuietGo, rgSub, rgFresh, rgPeekOpen, rgPeekClose, rgLoad, rgTake,
  rgIsTypedArray, rgOriginOf, rgHasTypeQuery, rgBuiltin, rgGlobals, rgRestOf, rgForeignValues, rgSkip, rgPeekType, rgMayHide) => ({
  parseTree, rgFreshCtl, rgConvert, rgExpand, rgIfaceRec, rgSig, rgLiteral, rgQuietGo, rgSub, rgFresh, rgPeekOpen, rgPeekClose, rgLoad, rgTake,
  rgIsTypedArray, rgOriginOf, rgHasTypeQuery, rgBuiltin, rgGlobals, rgRestOf, rgForeignValues, rgSkip, rgPeekType, rgMayHide,
});
export const rgMustParse = () => (p: Parse): Ast => { if (!p.ok) throw new Error(p.message); return p.ast; };
export const rgMissingUser = () => (): never => { throw new Error("the user's declarations are not loaded"); };
export const rgUserDeclSpans = () => (ast: Ast): [number, number][] => (ast.program.type === "Program" ? ast.program.body : []).flatMap((st): [number, number][] => {
  const d = st.type === "ExportNamedDeclaration" && st.declaration !== null ? st.declaration : st;
  return d.type === "TSTypeAliasDeclaration" || d.type === "TSInterfaceDeclaration" ? [[st.start, st.end]] : [];
});
export const RG_GAP_RULE = () => "registry-gap";
// w1 (2026-11-24, Step 2): the members a conversion calls that are not Object.prototype's: toJSON (JSON.stringify)
// and then (await, Promise.resolve). No declared member and no object literal key may have one of these names
export const RG_CONVERSION_MEMBERS = () => ["toJSON", "then"];
