// Type representation, normalisation, printing, subtyping, substitution and inference unification.
// Named types (aliases, interfaces, intrinsic classes, Mut/State/...) stay unexpanded until a Registry
// expands them, so recursive aliases are finite.
// SoundScript cells: each cell's parameters are the cells it takes. Under bun, types.ts links them;
// in the notebook they are compiled cells of @tomlarkworthy/soundscript-checker.

export type Flags = { mutates?: boolean; fresh?: boolean; view?: boolean; retains?: boolean; banned?: boolean; intrinsic?: boolean; plain?: boolean };
export type Param = { n: string; t: Ty; opt: boolean };
export type Fn = { k: "fn"; tps: string[]; ps: Param[]; rest?: Ty | undefined; ret: Ty; flags?: Flags | undefined; decl?: Fn | undefined };
export type Prop = { t: Ty; opt: boolean; flags?: Flags | undefined };
export type Rec = { k: "rec"; props: Map<string, Prop>; index?: Ty | undefined; calls?: Fn[] | undefined; ctors?: Fn[] | undefined; exact?: boolean | undefined; without?: string[] | undefined };
export type Named = { k: "named"; n: string; args: Ty[] };
export type Ty =
  | { k: "num" } | { k: "str" } | { k: "bigint" } | { k: "null" } | { k: "undef" } | { k: "void" }
  | { k: "never" } | { k: "unknown" } | { k: "object" } | { k: "symbol" } | { k: "err" }
  | { k: "lit"; v: string | number | boolean }
  | Rec
  | { k: "arr"; el: Ty }
  | { k: "tup"; els: Ty[] }
  | Fn
  | { k: "union"; ts: Ty[] }
  | Named
  | { k: "tv"; n: string };

export const NUM = (): Ty => ({ k: "num" });
export const STR = (): Ty => ({ k: "str" });
export const BIGINT = (): Ty => ({ k: "bigint" });
export const NULL = (): Ty => ({ k: "null" });
export const UNDEF = (): Ty => ({ k: "undef" });
export const VOID = (): Ty => ({ k: "void" });
export const NEVER = (): Ty => ({ k: "never" });
export const UNKNOWN = (): Ty => ({ k: "unknown" });
export const OBJECT = (): Ty => ({ k: "object" });
export const ERR = (): Ty => ({ k: "err" });
export const SYMBOL = (): Ty => ({ k: "symbol" });
export const TRUE = (): Ty => ({ k: "lit", v: true });
export const FALSE = (): Ty => ({ k: "lit", v: false });
export const BOOL = (TRUE: Ty, FALSE: Ty): Ty => ({ k: "union", ts: [TRUE, FALSE] });
export const lit = () => (v: string | number | boolean): Ty => ({ k: "lit", v });
export const arr = () => (el: Ty): Ty => ({ k: "arr", el });
export const named = () => (n: string, ...args: Ty[]): Ty => ({ k: "named", n, args });
export const rec = () => (props: Record<string, Ty>, opt: string[] = []): Rec => ({
  k: "rec",
  props: new Map(Object.entries(props).map(([k, t]) => [k, { t, opt: opt.includes(k) }])),
});

// Wrappers with fixed meaning. Everything else named is an alias/interface (Registry) or an intrinsic class.
export const WRAPPERS = () => new Set(["Mut", "State", "StateCell", "Action", "Borrowed", "Promise", "Generator", "Iterable", "ArrayLike"]);
// types.ts gives this its TypeScript type, the predicate t is Named; a SoundScript type has no predicates
export const isNamed = () => (t: Ty, n: string): boolean => t.k === "named" && t.n === n;
export const unwrap = () => (t: Ty): Ty => (t.k === "named" && (t.n === "Mut" || t.n === "Borrowed") ? t.args[0] ?? t : t);
// The type a read of the property sees: optional adds undefined.
export const propT = (union, UNDEF) => (p: Prop): Ty => (p.opt ? union([p.t, UNDEF]) : p.t);
// the names of a type parameter list node (acorn-typescript gives each name as an Identifier or a string)
export const tpNames = () => (tp: { readonly params?: readonly { readonly name: string | { readonly name: string } }[] } | null | undefined): string[] =>
  (tp?.params ?? []).map((x) => (typeof x.name === "string" ? x.name : x.name.name));

export const union = (show, typeKey, ERR, UNKNOWN, NEVER) => (ts: Ty[]): Ty => {
  function flatten(t: Ty): Ty[] {
    return t.k === "union" ? t.ts.flatMap(flatten) : t.k === "never" ? [] : [t];
  }
  const flat = ts.flatMap(flatten);
  if (flat.some((t) => t.k === "err")) return ERR;
  if (flat.some((t) => t.k === "unknown")) return UNKNOWN;
  const seen = new Set<string>();
  const out: Mut<Ty[]> = [];
  const has = (k: string) => flat.some((t) => t.k === k);
  for (const t of flat) {
    if (t.k === "lit" && ((typeof t.v === "string" && has("str")) || (typeof t.v === "number" && has("num")))) continue;
    const key = show(t);
    if (seen.has(key) && out.some((o) => show(o) === key && typeKey(o) === typeKey(t))) continue;
    seen.add(key);
    out.push(t);
  }
  const kept = out;
  const first = kept[0];
  return first === undefined ? NEVER : kept.length === 1 ? first : { k: "union", ts: kept };
};
// a type in full, with what show() leaves out past depth 6, a closed record and a member's flags (not a parameter's
// name or a signature's flags, which show() and the dedupe before it leave out too): two types with one key are one type. A memo or a dedupe keyed by show() takes two types for one when they differ only deep (holes step 8).
// The key has no depth cut (typekey, 2026-12-02): a cut past 200 levels gave two types one key, so a union lost a member
// and sub took a pair as assumed. It walks no alias, so it ends on every type; what grows a type (an alias expanded
// again) is capped where it is expanded (tyFind, sub)
export const typeKey = () => {
  const fl = (f: Flags | undefined): string => (f === undefined ? "" : `#${f.mutates ? "m" : ""}${f.fresh ? "f" : ""}${f.view ? "v" : ""}${f.retains ? "r" : ""}${f.banned ? "b" : ""}${f.intrinsic ? "i" : ""}`);
  function key(t: Ty): string {
    const k = (x: Ty) => key(x);
    switch (t.k) {
      case "lit": return `L${typeof t.v}:${JSON.stringify(t.v)}`;
      case "arr": return `A(${k(t.el)})`;
      case "tup": return `T(${t.els.map(k).join(",")})`;
      case "union": return `U(${t.ts.map(k).join("|")})`;
      case "named": return `N${t.n}<${t.args.map(k).join(",")}>`;
      case "tv": return `V${t.n}`;
      case "fn": return `F<${t.tps.join(",")}>(${t.ps.map((p) => `${p.opt ? "?" : ""}${k(p.t)}`).join(",")}${t.rest ? `...${k(t.rest)}` : ""})=>${k(t.ret)}`;
      case "rec": {
        const ps = [...t.props].map(([n, p]) => `${JSON.stringify(n)}${p.opt ? "?" : ""}${fl(p.flags)}:${k(p.t)}`);
        return `R${t.exact === true ? "!" : ""}{${ps.join(";")}|${t.index ? k(t.index) : ""}|${(t.calls ?? []).map(k).join(",")}|${(t.ctors ?? []).map(k).join(",")}|${(t.without ?? []).join(",")}}`;
      }
      default: return t.k;
    }
  }
  return (t: Ty): string => key(t);
};
// One walk over a type (2026-12-02): each question the checker asks of a type by walking it is a hit given to tyFind,
// which expands each alias, with its arguments, once per walk (met again on any path, it adds nothing its first
// expansion does not find). A generic alias can still grow without end (L<T> = { n: L<T[]> }), so a part deeper than
// TY_DEEP levels is found, as TY_TOO_DEEP: the safe answer of every question asked this way
export const TY_DEEP = () => 200;
export const TY_TOO_DEEP = () => "a type nested too deep to check";
// a walk over a pair of types expands aliases on both sides with no alias-once step and branches on both: past 10
// levels its cost grows past use (ixHidden at TY_DEEP: the checker module took more than 10 minutes to check, 9.5 s at
// 10). It stops at TY_PAIR_DEEP with its own safe answer
export const TY_PAIR_DEEP = () => 10;
export const tyOnce = (typeKey) => (seen: Mut<Set<string>>, t: Ty): boolean => {
  const k = t.k === "named" && !t.args.length ? t.n : typeKey(t);
  if (seen.has(k)) return false;
  seen.add(k);
  return true;
};
// the parts of t a walk goes into. "data": elements, members, properties, the index signature, type arguments;
// "results": those and each function's result (a function type's, a call or construct signature's); "all": those and
// each parameter and rest parameter
export type TyWalk = "data" | "results" | "all";
export type TyExpand = { readonly isAlias: (n: string) => boolean; readonly expand: (t: Ty) => Ty };
export const tyKids = () => (t: Ty, w: TyWalk): Ty[] => {
  switch (t.k) {
    case "named": return t.args;
    case "arr": return [t.el];
    case "tup": return t.els;
    case "union": return t.ts;
    case "rec": return [...[...t.props.values()].map((p) => p.t), ...(t.index ? [t.index] : []), ...(w === "data" ? [] : [...(t.calls ?? []), ...(t.ctors ?? [])])];
    case "fn": return w === "data" ? [] : w === "results" ? [t.ret] : [...t.ps.map((p) => p.t), ...(t.rest ? [t.rest] : []), t.ret];
    default: return [];
  }
};
// t is nested deeper than TY_DEEP levels, through every part (tyKids "all"; an alias is a leaf, not expanded)
export const tyTooDeep = (tyKids, TY_DEEP) => (t0: Ty): boolean => {
  const todo: Mut<[Ty, number][]> = [[t0, 0]];
  for (let top = todo.pop(); top !== undefined; top = todo.pop()) {
    const [t, d] = top;
    if (d > TY_DEEP) return true;
    for (const x of tyKids(t, "all")) todo.push([x, d + 1]);
  }
  return false;
};
// the first part of t (t itself first) that hit finds: hit gives a text (found), null (nothing below this part) or
// undefined (walk into it: an alias's expansion, else its tyKids). A part already walked to the end adds nothing
export type TyHit = (t: Ty) => string | null | undefined;
export const tyFind = (tyOnce, tyKids, TY_DEEP, TY_TOO_DEEP) => (R: TyExpand, t0: Ty, w: TyWalk, hit: TyHit): string | null => {
  const seen: Mut<Set<string>> = new Set(), done: Mut<Set<Ty>> = new Set();
  function find(t: Ty, depth: number): string | null {
    if (depth > TY_DEEP) return TY_TOO_DEEP;
    if (done.has(t)) return null;
    const h = hit(t);
    if (h !== undefined) return h;
    if (t.k === "named" && R.isAlias(t.n)) return tyOnce(seen, t) ? find(R.expand(t), depth + 1) : null;
    for (const x of tyKids(t, w)) { const v = find(x, depth + 1); if (v !== null) return v; }
    done.add(t);
    return null;
  }
  return find(t0, 0);
};
// cross-module types (2026-11-29): the text form of a type is tyTextOf(t) = JSON.stringify(tyJson(t)), and tyOfJson(JSON.parse(text))
// is t again. A record's props are [name, prop] pairs in their order. A number literal JSON cannot hold (-0, NaN,
// Infinity, -Infinity) keeps its text in s. A field that is undefined is left out by JSON (no checker cell tests whether a field is there).
export type PropJ = { n: string; t: TyJ; opt: boolean; flags?: Flags | undefined };
export type ParamJ = { n: string; t: TyJ; opt: boolean };
export type FnJ = { k: "fn"; tps: string[]; ps: ParamJ[]; rest?: TyJ | undefined; ret: TyJ; flags?: Flags | undefined; decl?: FnJ | undefined };
export type RecJ = { k: "rec"; props: PropJ[]; index?: TyJ | undefined; calls?: FnJ[] | undefined; ctors?: FnJ[] | undefined; exact?: boolean | undefined; without?: string[] | undefined };
export type TyJ =
  | { k: "num" } | { k: "str" } | { k: "bigint" } | { k: "null" } | { k: "undef" } | { k: "void" }
  | { k: "never" } | { k: "unknown" } | { k: "object" } | { k: "symbol" } | { k: "err" }
  | { k: "lit"; v: string | number | boolean; s?: string }
  | RecJ | { k: "arr"; el: TyJ } | { k: "tup"; els: TyJ[] } | FnJ | { k: "union"; ts: TyJ[] }
  | { k: "named"; n: string; args: TyJ[] } | { k: "tv"; n: string };
export const tyJson = () => {
  const fnJ = (f: Fn): FnJ => ({
    k: "fn", tps: [...f.tps], ps: f.ps.map((p): ParamJ => ({ n: p.n, t: go(p.t), opt: p.opt })), ret: go(f.ret),
    rest: f.rest === undefined ? undefined : go(f.rest), flags: f.flags, decl: f.decl === undefined ? undefined : fnJ(f.decl),
  });
  const recJ = (t: Rec): RecJ => ({
    k: "rec", props: [...t.props].map(([n, p]): PropJ => ({ n, t: go(p.t), opt: p.opt, flags: p.flags })),
    index: t.index === undefined ? undefined : go(t.index), calls: t.calls === undefined ? undefined : t.calls.map(fnJ),
    ctors: t.ctors === undefined ? undefined : t.ctors.map(fnJ), exact: t.exact, without: t.without === undefined ? undefined : [...t.without],
  });
  const odd = (v: number): string | null => (v !== v ? "NaN" : v - v !== 0 ? (v > 0 ? "Infinity" : "-Infinity") : v === 0 && 1 / v < 0 ? "-0" : null);
  function go(t: Ty): TyJ {
    switch (t.k) {
      case "lit": { const s = typeof t.v === "number" ? odd(t.v) : null; return s === null ? { k: "lit", v: t.v } : { k: "lit", v: 0, s }; }
      case "rec": return recJ(t);
      case "arr": return { k: "arr", el: go(t.el) };
      case "tup": return { k: "tup", els: t.els.map(go) };
      case "fn": return fnJ(t);
      case "union": return { k: "union", ts: t.ts.map(go) };
      case "named": return { k: "named", n: t.n, args: t.args.map(go) };
      default: return t;
    }
  }
  return (t: Ty): TyJ => go(t);
};
export const tyOfJson = () => {
  const fnOf = (f: FnJ): Fn => ({
    k: "fn", tps: [...f.tps], ps: f.ps.map((p): Param => ({ n: p.n, t: go(p.t), opt: p.opt })), ret: go(f.ret),
    rest: f.rest === undefined ? undefined : go(f.rest), flags: f.flags, decl: f.decl === undefined ? undefined : fnOf(f.decl),
  });
  const recOf = (t: RecJ): Rec => ({
    k: "rec", props: new Map(t.props.map((p): [string, Prop] => [p.n, { t: go(p.t), opt: p.opt, flags: p.flags }])),
    index: t.index === undefined ? undefined : go(t.index), calls: t.calls === undefined ? undefined : t.calls.map(fnOf),
    ctors: t.ctors === undefined ? undefined : t.ctors.map(fnOf), exact: t.exact, without: t.without === undefined ? undefined : [...t.without],
  });
  function go(t: TyJ): Ty {
    switch (t.k) {
      case "lit": return t.s === undefined ? { k: "lit", v: t.v } : { k: "lit", v: t.s === "-0" ? -0 : Number(t.s) };
      case "rec": return recOf(t);
      case "arr": return { k: "arr", el: go(t.el) };
      case "tup": return { k: "tup", els: t.els.map(go) };
      case "fn": return fnOf(t);
      case "union": return { k: "union", ts: t.ts.map(go) };
      case "named": return { k: "named", n: t.n, args: t.args.map(go) };
      default: return t;
    }
  }
  return (j: TyJ): Ty => go(j);
};
export const tyTextOf = (tyJson) => (t: Ty): string => JSON.stringify(tyJson(t));
// a parameter that names a variable imported from a checked SoundScript module (cross-module types, 2026-11-29): the
// module, the cell's name there, its type in that module's latest check (null when it has no such cell, why
// "absent", or the cell is not ok, why its status), and the text of each type declaration of that module the type
// reaches, by name; key is the digest of all of these, made once (importOf), which a check is remembered by. The page
// makes one only for a plain import (S11.14): the value does not cross a boundary, and the cell reads it through its
// own import of the cell (MdBoundary.imp)
export type ImportedCell = { readonly from: string; readonly cell: string; readonly t: Ty | null; readonly why: string | null; readonly decls: readonly (readonly [string, string])[]; readonly key: string };
// engines (stage 2): what a module that instantiates another is given for it: each cell as an import (importOf), why
// it cannot move to another engine (move, the whole module: empty when it can; moveOf, per cell, the reasons of the
// cells it reaches through its inputs, cells with none left out), and the cells a DOM cell (a value holding an Elem) reaches
export type ModuleRecord = { readonly name: string; readonly key: string; readonly cells: readonly ImportedCell[]; readonly move: readonly string[]; readonly moveOf: readonly (readonly [string, readonly string[]])[]; readonly dom: readonly string[]; readonly gen: readonly string[] };
// a JavaScript cell of a module, its inputs, and whether it is vouched for; an import of a cell of another module
export type ShellCell = { readonly name: string; readonly inputs: readonly string[]; readonly vouched: boolean };
export type ModuleImport = { readonly local: string; readonly from: ModuleRecord; readonly cell: string };
// t with no closed record type: what a Mut or a state cell holds may be replaced or written by other values
export const inexact = (TY_DEEP) => {
  function go(t: Ty, d: number): Ty {
    if (d > TY_DEEP) return t;
    switch (t.k) {
      case "rec": return { k: "rec", props: new Map([...t.props].map(([k, p]): [string, Prop] => [k, { ...p, t: go(p.t, d + 1) }])), index: t.index, calls: t.calls, ctors: t.ctors };
      case "arr": return { k: "arr", el: go(t.el, d + 1) };
      case "tup": return { k: "tup", els: t.els.map((x) => go(x, d + 1)) };
      case "union": return { k: "union", ts: t.ts.map((x) => go(x, d + 1)) };
      case "named": return { k: "named", n: t.n, args: t.args.map((x) => go(x, d + 1)) };
      default: return t;
    }
  }
  return (t: Ty): Ty => go(t, 0);
};
export const members = () => (t: Ty): Ty[] => (t.k === "union" ? t.ts : t.k === "never" ? [] : [t]);

export const show = () => {
  function show(t: Ty, depth: number): string {
    if (depth > 6) return "…";
    const s = (x: Ty) => show(x, depth + 1);
    switch (t.k) {
      case "num": return "number";
      case "str": return "string";
      case "undef": return "undefined";
      case "lit": return typeof t.v === "string" ? JSON.stringify(t.v) : String(t.v);
      case "arr": return (t.el.k === "union" || t.el.k === "fn" ? `(${s(t.el)})` : s(t.el)) + "[]";
      case "tup": return `[${t.els.map(s).join(", ")}]`;
      case "union": {
        const hasT = t.ts.some((x) => x.k === "lit" && x.v === true), hasF = t.ts.some((x) => x.k === "lit" && x.v === false);
        const rest = t.ts.filter((x) => !(hasT && hasF && x.k === "lit" && typeof x.v === "boolean")).map(s);
        return (hasT && hasF ? [...rest, "boolean"] : rest).join(" | ");
      }
      case "named": return t.args.length ? `${t.n}<${t.args.map(s).join(", ")}>` : t.n;
      case "tv": return t.n;
      case "fn": return `${t.tps.length ? `<${t.tps.join(", ")}>` : ""}(${[...t.ps.map((p) => `${p.n}${p.opt ? "?" : ""}: ${s(p.t)}`), ...(t.rest ? [`...r: ${s(t.rest)}[]`] : [])].join(", ")}) => ${s(t.ret)}`;
      case "rec": {
        const ps = [
          ...[...t.props].map(([k, p]) => `${k}${p.opt ? "?" : ""}: ${s(p.t)}`),
          ...(t.index ? [`[k: string]: ${s(t.index)}`] : []),
          ...(t.calls ?? []).map(s),
        ];
        return `{ ${ps.join("; ")} }`;
      }
      default: return t.k;
    }
  }
  return (t: Ty, depth: number = 0): string => show(t, depth);
};

// ---- substitution ----
export type Subst = Map<string, Ty>;
export const subst = (union) => {
  function substFn(f: Fn, m: Subst): Fn {
    const inner = f.tps.length ? new Map([...m].filter(([k]) => !f.tps.includes(k))) : m;
    return { ...f, ps: f.ps.map((p) => ({ ...p, t: subst(p.t, inner) })), rest: f.rest && subst(f.rest, inner), ret: subst(f.ret, inner), decl: f.decl ?? f };
  }
  function subst(t: Ty, m: Subst): Ty {
    if (m.size === 0) return t;
    switch (t.k) {
      case "tv": return m.get(t.n) ?? t;
      case "arr": return { k: "arr", el: subst(t.el, m) };
      case "tup": return { k: "tup", els: t.els.map((x) => subst(x, m)) };
      case "union": return union(t.ts.map((x) => subst(x, m)));
      case "named": return t.args.length ? { k: "named", n: t.n, args: t.args.map((x) => subst(x, m)) } : t;
      case "fn": return substFn(t, m);
      case "rec": {
        const props = new Map<string, Prop>();
        for (const [k, p] of t.props) props.set(k, { ...p, t: subst(p.t, m) });
        return { k: "rec", props: props, index: t.index && subst(t.index, m), calls: t.calls?.map((c) => substFn(c, m)), ctors: t.ctors?.map((c) => substFn(c, m)) };
      }
      default: return t;
    }
  }
  return subst;
};
export const hasTv = () => {
  function hasTv(t: Ty, names?: Set<string>): boolean {
    switch (t.k) {
      case "tv": return !names || names.has(t.n);
      case "arr": return hasTv(t.el, names);
      case "tup": return t.els.some((x) => hasTv(x, names));
      case "union": return t.ts.some((x) => hasTv(x, names));
      case "named": return t.args.some((x) => hasTv(x, names));
      case "fn": return t.ps.some((p) => hasTv(p.t, names)) || (!!t.rest && hasTv(t.rest, names)) || hasTv(t.ret, names);
      case "rec": return [...t.props.values()].some((p) => hasTv(p.t, names)) || (!!t.index && hasTv(t.index, names));
      default: return false;
    }
  }
  return hasTv;
};
// Rename a generic function's type parameters to unique names so nested instantiations do not collide.
// fresh: the caller's count of names made so far; the names are n'(fresh+1), n'(fresh+2), ...
export const instantiate = (subst) => (f: Fn, fresh: number): { f: Fn; tvs: string[] } => {
  if (!f.tps.length) return { f, tvs: [] };
  const tvs = f.tps.map((n, i) => `${n}'${fresh + i + 1}`);
  const m: Subst = new Map(f.tps.map((n, i): [string, Ty] => [n, { k: "tv", n: tvs[i] ?? n }]));
  const g = subst({ ...f, tps: [] }, m);
  // subst maps a fn to a fn
  if (g.k !== "fn") throw new Error(`instantiate: subst gave ${g.k}`);
  return { f: { ...g, decl: f.decl ?? f }, tvs };
};

// Shallow literal widening (let bindings, inferred returns, inferred type arguments).
export const widen = (STR, NUM, BOOL, union) => {
  function widen(t: Ty): Ty {
    if (t.k === "lit") return typeof t.v === "string" ? STR : typeof t.v === "number" ? NUM : BOOL;
    if (t.k === "union") return union(t.ts.map(widen));
    return t;
  }
  return widen;
};

export const isPrimitive = (members) => (t: Ty): boolean =>
  members(t).every((m) => ["num", "str", "bigint", "null", "undef", "void", "lit", "symbol", "never", "err"].includes(m.k));

// the intrinsic names (ported from intrinsics.ts, 2026-11-29): the typed array classes, the globals a cell may name,
// and the prelude functions
export const TYPED_ARRAYS = () => "Float32Array Float64Array Int8Array Uint8Array Uint8ClampedArray Int16Array Uint16Array Int32Array Uint32Array".split(" ");
export const ALLOWED_GLOBALS = (TYPED_ARRAYS) => new Set(
  ("Object Array Math JSON Number String Boolean BigInt Symbol Map Set Error TypeError RangeError RegExp Promise " +
    "ArrayBuffer DataView TextEncoder TextDecoder Infinity NaN undefined isNaN isFinite parseInt parseFloat " +
    "encodeURIComponent decodeURIComponent encodeURI decodeURI atob btoa structuredClone URL URLSearchParams").split(" ").concat(TYPED_ARRAYS),
);
export const PRELUDE_FNS = () => new Set(["state", "action", "snapshot", "equals", "on", "read", "messageOf", "memo", "cast"]);
