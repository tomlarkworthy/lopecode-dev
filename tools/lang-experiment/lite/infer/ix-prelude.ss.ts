// The prelude's calls, each with a rule of its own (lite/infer.ts preludeCall), and the expressions left from
// infer1: literals of objects, arrays and functions, members, chains, calls, await and yield.

export const ixInferRest = (ixObjLit, ixArrLit, ixMember, ixAwait, ixYield, ixJsx, ixUnsup, union, UNDEF, ERR) => (K: IxK, T: IxTypes, V: IxVars, W: IxFlows, C: IxCtls, env: IxEnv, e: AstNode): Ty | null => {
  switch (e.type) {
    case "ObjectExpression": return ixObjLit(K, T, V, W, C, env, e, null);
    case "ArrayExpression": return ixArrLit(K, T, V, W, C, env, e, null);
    case "ArrowFunctionExpression": case "FunctionExpression": return K.fnExpr(K, T, V, W, C, env, e, null, null);
    case "MemberExpression": return ixMember(K, T, V, W, C, env, e);
    case "ChainExpression": {
      const t = K.infer(K, T, V, W, C, env, e.expression);
      return C.short.has(e.expression.nid) ? union([t, UNDEF]) : t;
    }
    case "CallExpression": case "NewExpression": return K.call(K, T, V, W, C, env, e, null);
    case "AwaitExpression": return ixAwait(K, T, V, W, C, env, e);
    case "YieldExpression": return ixYield(K, T, V, W, C, env, e);
    case "JSXElement": case "JSXFragment": return ixJsx(K, T, V, W, C, env, e);
    case "SequenceExpression": ixUnsup(K, C, e, "comma expression"); return ERR;
    case "TaggedTemplateExpression": ixUnsup(K, C, e, "tagged template"); return ERR;
    default: return null;
  }
};
export const ixAwait = (ixErr, ixAwaited) => (K: IxK, T: IxTypes, V: IxVars, W: IxFlows, C: IxCtls, env: IxEnv, e: AwaitExpression): Ty => {
  if (!env.fi.isAsync) ixErr(K, C, e, "type", "await outside an async function");
  else if (env.fi.inAction) ixErr(K, C, e, "action-async", "await in an action body: an action is synchronous; wait in an async cell and give the result to an action (S6.12)");
  return ixAwaited(K.reg, K.infer(K, T, V, W, C, env, e.argument), false);
};
export const ixYield = (ixErr, ixUnsup, show, UNDEF, UNKNOWN, ERR) => (K: IxK, T: IxTypes, V: IxVars, W: IxFlows, C: IxCtls, env: IxEnv, e: YieldExpression): Ty => {
  if (!env.fi.isGen) ixErr(K, C, e, "type", "yield outside a generator");
  if (e.delegate) { ixUnsup(K, C, e, "yield*"); return ERR; }
  const t = K.check(K, T, V, W, C, env, e.argument, env.fi.yieldCtx, false, false);
  C.yields = [...C.yields, t];
  return UNKNOWN;
};
export const ixPreludeCall = (ixTypeArgs, ixErr, ixSnapshotCall, ixStateCall, ixActionCall, ixReadCall, ixOnCall, ixMemoCall, ixCastCall, ixFact, BOOL, STR, ERR) => (K: IxK, T: IxTypes, V: IxVars, W: IxFlows, C: IxCtls, env: IxEnv, e: CallExpression, name: string, expected: Ty | null): Ty => {
  ixFact(C, { k: "prelude", at: e.nid, name });
  const args = e.arguments, explicit = ixTypeArgs(K, V, env, e.typeArguments);
  if (name === "on") return ixOnCall(K, T, V, W, C, env, e);
  if (name === "cast") return ixCastCall(K, T, V, W, C, env, e, explicit);
  if (name === "equals") {
    if (args.length !== 2) ixErr(K, C, e, "arity", "equals takes two arguments");
    for (const a of args) K.infer(K, T, V, W, C, env, a);
    return BOOL;
  }
  if (name === "messageOf") {
    if (args.length !== 1) ixErr(K, C, e, "arity", "messageOf takes one argument");
    for (const a of args) K.infer(K, T, V, W, C, env, a);
    return STR;
  }
  if (!["snapshot", "state", "action", "read", "memo"].includes(name)) return ERR;
  if (args.length !== 1) ixErr(K, C, e, "arity", `${name} takes one argument`);
  const a = args[0] ?? null;
  if (name === "memo") return ixMemoCall(K, T, V, W, C, env, e, a, expected);
  if (name === "state") return ixStateCall(K, T, V, W, C, env, a, expected, explicit);
  if (name === "action") return ixActionCall(K, T, V, W, C, env, e, a, expected);
  if (name === "read") return ixReadCall(K, T, V, W, C, env, e, a);
  return ixSnapshotCall(K, T, V, W, C, env, e, a);
};
// e1 (2026-11-23), S9.8: cast<T>(v) gives a Cast<T>; T is the one type argument and must have a run-time shape
// (shape.ss.ts shapeAt, the boundary's). The shape of each call is kept by the callee's position, for the compiler
export const ixCastCall = (ixErr, shapeAt, show, named, ERR) => (K: IxK, T: IxTypes, V: IxVars, W: IxFlows, C: IxCtls, env: IxEnv, e: CallExpression, explicit: Ty[] | null): Ty => {
  if (e.arguments.length !== 1) ixErr(K, C, e, "arity", "cast takes one argument: cast<T>(v)");
  for (const a of e.arguments) K.infer(K, T, V, W, C, env, a);
  const t = explicit !== null && explicit.length === 1 ? explicit[0] : undefined;
  if (t === undefined) { ixErr(K, C, e, "cast-type", "cast needs the type to check against as its one type argument: cast<T>(v)"); return ERR; }
  if (t.k === "err") return ERR;
  const s = shapeAt(t, { expand: K.reg.expand, isAlias: K.reg.isAlias });
  if (s.k === "error") { ixErr(K, C, e, "cast-type", `cast<${show(t)}> cannot be checked at run time: it is or holds ${s.error}; cast to plain data (numbers, strings, booleans, null, literal types, arrays, tuples and records of them) and make the rest from it`); return ERR; }
  C.casts = [...C.casts.filter((x) => x[0] !== e.callee.start), [e.callee.start, s]];
  return named("Cast", t);
};
// snapshot(x): a copy of x (structuredClone, or slice for a typed array), so a fresh value: its type is x's with no Mut
export const ixSnapshotCall = (owStripMut, unwrap, ERR) => (K: IxK, T: IxTypes, V: IxVars, W: IxFlows, C: IxCtls, env: IxEnv, e: AstNode, a: AstNode | null): Ty => {
  const t = a !== null ? K.infer(K, T, V, W, C, env, a) : ERR;
  if (t.k === "err") return ERR;
  C.freshAt = e.nid;
  return owStripMut(K.reg.quiet, unwrap(t));
};
export const ixStateCall = (named, isNamed, widen, inexact, ERR) => (K: IxK, T: IxTypes, V: IxVars, W: IxFlows, C: IxCtls, env: IxEnv, a: AstNode | null, expected: Ty | null, explicit: Ty[] | null): Ty => {
  const inner = explicit?.[0] ?? (expected !== null && expected.k === "named" && isNamed(expected, "StateCell") ? expected.args[0] ?? null : null);
  const t = a !== null ? K.check(K, T, V, W, C, env, a, inner, false, false) : ERR;
  return named("StateCell", inner ?? inexact(widen(t)));
};
export const ixActionCall = (ixErr, ixUnsup, ixPromiseIn, ixActionFn, ixFact, named, ERR) => (K: IxK, T: IxTypes, V: IxVars, W: IxFlows, C: IxCtls, env: IxEnv, e: AstNode, a: AstNode | null, expected: Ty | null): Ty => {
  if (a === null || (a.type !== "ArrowFunctionExpression" && a.type !== "FunctionExpression")) { ixUnsup(K, C, e, "action(...) of a non-literal function"); return ERR; }
  const args = expected !== null && expected.k === "named" && expected.n === "Action" ? expected.args[0] : undefined;
  const ctx = args !== undefined && args.k === "tup" ? ixActionFn(args) : null;
  ixFact(C, { k: "action", at: a.nid });
  if (a.async || a.generator) ixErr(K, C, a, "action-async", `the function given to action(...) is ${a.async ? "async" : "a generator"}; an action is synchronous (S6.12)`);
  const f = K.fnExpr(K, T, V, W, C, { ...env, fi: { ...env.fi, inAction: true } }, a, ctx, null);
  if (f.k !== "fn") return ERR;
  const p = a.async || a.generator ? null : ixPromiseIn(K.reg, f.ret, 0);
  if (p) ixErr(K, C, a, "action-async", `the function given to action(...) returns ${p}; an action is synchronous (S6.12)`);
  T.set(a.nid, f);
  return named("Action", { k: "tup", els: f.ps.map((q) => q.t) });
};
// memo(f) (S2.13): the type of f, a function literal that is neither async nor a generator; what f may use and take is
// checked after inference (mdMemoErrs)
export const ixMemoCall = (ixErr, ixUnsup, ERR) => (K: IxK, T: IxTypes, V: IxVars, W: IxFlows, C: IxCtls, env: IxEnv, e: AstNode, a: AstNode | null, expected: Ty | null): Ty => {
  if (a === null) return ERR;
  if (a.type !== "ArrowFunctionExpression" && a.type !== "FunctionExpression") {
    K.infer(K, T, V, W, C, env, a);
    ixUnsup(K, C, e, "memo(...) of a non-literal function");
    return ERR;
  }
  if (a.async || a.generator) ixErr(K, C, a, "memo-pure", `the function given to memo(...) is ${a.async ? "async" : "a generator"}; a stored promise or generator would be shared by every call`);
  return K.check(K, T, V, W, C, env, a, expected, false, false);
};
// read(s): the value as of this point in the call order; only inside an action body
export const ixReadCall = (ixInActionOnly, ixErr, show, ERR) => (K: IxK, T: IxTypes, V: IxVars, W: IxFlows, C: IxCtls, env: IxEnv, e: AstNode, a: AstNode | null): Ty => {
  ixInActionOnly(K, C, env, e, "read-outside-action", "read(...) is only for an action body; a cell takes the value as a parameter");
  const t = a !== null ? K.infer(K, T, V, W, C, env, a) : ERR;
  if (t.k === "err" || a === null) return ERR;
  if (t.k !== "named" || t.n !== "State") { ixErr(K, C, a, "type", `read needs a State<T>, got ${show(t)}`); return ERR; }
  return t.args[0] ?? ERR;
};
// engines (stage 2): on(instance.cell, action), instance a parameter of type Instance: the cell's type there, by the
// module check's hook (md-compile.ss.ts mdObserveType); null when h is not that form
export const ixOnInstance = (ixLookup, ERR) => (K: IxK, T: IxTypes, V: IxVars, W: IxFlows, C: IxCtls, env: IxEnv, h: AstNode): Ty | null => {
  if (h.type !== "MemberExpression" || h.computed || h.object.type !== "Identifier" || h.property.type !== "Identifier") return null;
  const b = ixLookup(V, env, h.object.name);
  if (b === undefined || b === null || b.t.k !== "named" || b.t.n !== "Instance") return null;
  const inst = K.infer(K, T, V, W, C, env, h.object), hook = K.reg.engine;
  return hook === null ? ERR : hook({ k: "observe", at: h, inst, cell: h.property.name });
};
export const ixOnCall = (ixErr, ixOnInstance, named, show, ERR) => (K: IxK, T: IxTypes, V: IxVars, W: IxFlows, C: IxCtls, env: IxEnv, e: CallExpression): Ty => {
  const [h, act] = e.arguments;
  if (e.arguments.length !== 2 || h === undefined || act === undefined) { ixErr(K, C, e, "arity", "on takes an events handle and an action"); return named("Listener"); }
  const out = ixOnInstance(K, T, V, W, C, env, h);
  if (out !== null) {
    if (out.k !== "err") K.check(K, T, V, W, C, env, act, named("Action", { k: "tup", els: [out] }), false, false);
    else K.infer(K, T, V, W, C, env, act);
    return named("Listener");
  }
  const s = K.infer(K, T, V, W, C, env, h);
  if (s.k === "err") return named("Listener");
  if (s.k !== "named" || s.n !== "Events") { ixErr(K, C, h, "type", `on needs an Events<T>, got ${show(s)}`); return named("Listener"); }
  K.check(K, T, V, W, C, env, act, named("Action", { k: "tup", els: [s.args[0] ?? ERR] }), false, false);
  return named("Listener");
};
