// Questions the checker asks of a type by walking it, aliases expanded through RegOps (subtype.ss.ts): what may
// not go to a worker, what structuredClone cannot copy, whether undefined is a value of it, which of some names it
// mentions, and whether it holds a type the checker could not work out. Each is a hit given to tyFind (types.ss.ts),
// which owns the alias expansion, the depth cap (TY_DEEP) and the parts of a type. Under bun,
// types.ts links these cells with types.ss.ts and subtype.ss.ts; in the notebook they are compiled cells of
// @tomlarkworthy/soundscript-checker.

// what structuredClone cannot carry in a value of type t: a function, a symbol, a host object, or a value of an open
// type (unknown, object, a type parameter), which may be one. Mut<X> and Borrowed<X> carry X when mutIsData (a
// structuredClone call), and are refused when not (a worker, core.ts compile: what it is sent is data, not a handle).
// say gives the text for a named type and for an open type
export const CLONEABLE_NAMES = () => ["Error", "RegExp", "RegExpMatchArray", "ArrayBuffer", "DataView"];
export const cloneFind = (tyFind, CLONEABLE_NAMES) => (R: RegOps, t0: Ty, mutIsData: boolean, say: (t: Ty) => string): string | null =>
  tyFind(R, t0, "data", (t: Ty): string | null | undefined => {
    switch (t.k) {
      case "fn": return "a function";
      case "symbol": return "a symbol";
      case "unknown": case "object": case "tv": return say(t);
      case "rec": return t.calls?.length || t.ctors?.length ? "a function" : undefined;
      case "named":
        if (R.isAlias(t.n) || t.n === "Map" || t.n === "Set" || (mutIsData && (t.n === "Mut" || t.n === "Borrowed"))) return undefined;
        return CLONEABLE_NAMES.includes(t.n) || R.isTypedArray(t) ? null : say(t);
      default: return undefined;
    }
  });
// what may not go to a worker: what cloneFind finds, Mut and Borrowed refused
export const uncloneableWith = (cloneFind) => (R: RegOps) => (t: Ty): string | null =>
  cloneFind(R, t, false, (x: Ty) => (x.k === "named" ? x.n : "a value of an open type (unknown, object or a type parameter), which may be a function"));
// what structuredClone cannot copy in a value of type t (infer.ts, a structuredClone call)
export const cloneProblemWith = (cloneFind, show) => (R: RegOps) => (t: Ty): string | null => {
  const open = (x: Ty): string => `may be or hold a function (its type is ${show(x)})`;
  const w = cloneFind(R, t, true, (x: Ty) => (x.k === "named" ? `a ${x.n}` : open(x)));
  return w === null || w.startsWith("may be") ? w : `is or holds ${w}`;
};

// undefined is a value of t: t is undefined, void or unknown, or a union with one of them (aliases expanded); "deep":
// t is nested deeper than TY_DEEP, and undefined may be a value of it
export const admitsUndefinedWith = (tyFind, TY_TOO_DEEP) => (R: RegOps) => (t: Ty): boolean | "deep" => {
  const w = tyFind(R, t, "data", (x: Ty): string | null | undefined =>
    x.k === "undef" || x.k === "void" || x.k === "unknown" ? "yes" : x.k === "union" || (x.k === "named" && R.isAlias(x.n)) ? undefined : null);
  return w === TY_TOO_DEEP ? "deep" : w !== null;
};

// the first of names that t mentions anywhere, a function's parameters and results too (aliases expanded), or null
export const holdsWith = (tyFind) => (R: RegOps) => (t: Ty, names: string[]): string | null =>
  tyFind(R, t, "all", (x: Ty): string | undefined => (x.k === "named" && names.includes(x.n) ? x.n : undefined));

// t holds err, or an alias the checker could not convert (its expansion is err): such a parameter type was reported
// where it is written. Deeper than TY_DEEP: it holds none, as nothing reported it (a caller that finds err takes the
// type as ERR and checks no further: mdInjectBoundary)
export const hasErrWith = (tyFind, TY_TOO_DEEP) => (R: RegOps) => (t: Ty): boolean => {
  const w = tyFind(R, t, "all", (x: Ty): string | undefined => (x.k === "err" || (x.k === "named" && !R.isAlias(x.n) && R.expand(x).k === "err") ? "err" : undefined));
  return w !== null && w !== TY_TOO_DEEP;
};
