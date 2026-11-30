// compile({inputs, refs, outputs, options}) typed from the cell graph (core.ts checkSources compileType, lines 181-215):
// (args: {inputs}) => Promise<{outputs}>. The hook runs while a cell is inferred, so it reads the module's tables as
// they were when that cell's inference began (MdIsland); its reports keep the registry's order (drained in turn).

export type MdIsland = {
  readonly X: MdCtx; readonly value: Map<string, Ty | null>; readonly refInner: Map<string, Ty>; readonly out: Map<string, MdCellRec>;
};
export type MdHookLog = { out: IxDiag[] };
// ch.err / ch.unsupported in the hook: after what the registry reported so far
export const mdHookErr = () => (R: IxReg, H: Mut<MdHookLog>, at: AstNode, rule: string, msg: string): void => {
  H.out = [...H.out, ...R.drain(), { start: at.start, end: at.end, rule, msg }];
};
// the problems of the island: what island.ss.ts finds, and island cells that are async, generators or not ok
export const mdIslandProblems = (mdHookErr, islandWith) => (S: MdIsland, R: IxReg, H: Mut<MdHookLog>, e: AstNode, sp: MdSpec): boolean => {
  const cells = S.X.defs.map((d) => ({ name: d.name, params: d.fn.params.map((p) => (p.type === "Identifier" ? p.name : "")), refCell: S.refInner.has(d.name) }));
  const isl = islandWith(new Set(S.X.R.capabilities.keys()))(cells, { inputs: sp.inputs, refs: sp.refs, outputs: sp.outputs });
  let bad = false;
  for (const p of isl.problems) { mdHookErr(R, H, e, "compile-island", p.msg); bad = true; }
  for (const n of isl.order) {
    const d = S.X.byName.get(n), r = S.out.get(n);
    if (d === undefined || r === undefined) continue;
    if (d.fn.async || d.fn.generator) { mdHookErr(R, H, e, "compile-island", `island cell ${n} is ${d.fn.async ? "async" : "a generator"}; an island runs synchronously`); bad = true; }
    if (r.status !== "ok" || r.errors.length) { mdHookErr(R, H, e, "compile-island", `island cell ${n} is ${r.status === "ok" ? "rejected" : r.status}`); bad = true; }
  }
  return bad;
};
// one side of the call: each named cell's value type, which must cross to a worker
export const mdIslandSide = (mdHookErr, uncloneableWith, show) => (S: MdIsland, R: IxReg, H: Mut<MdHookLog>, e: AstNode, names: string[]): { t: Rec; bad: boolean } => {
  const props: Mut<Map<string, Prop>> = new Map();
  let bad = false;
  for (const n of names) {
    const t = S.value.get(n);
    if (t === null || t === undefined) { if (S.X.cellNames.has(n)) mdHookErr(R, H, e, "compile-island", `${n} has no usable type`); bad = true; continue; }
    const why = uncloneableWith(S.X.R.ops)(t);
    if (why) { mdHookErr(R, H, e, "compile-boundary", `${n}: ${show(t)} cannot cross to a worker (${why})`); bad = true; }
    props.set(n, { t, opt: false });
  }
  return { t: { k: "rec", props: props }, bad };
};
// the hook: asks for the options' type first when the call has options, then types the call
export const mdCompileType = (mdSpecOf, mdHookErr, mdIslandProblems, mdIslandSide, named, show, ERR) => (S: MdIsland, R: IxReg, e: AstNode, options: Ty | null): MdCompiled => {
  const H: Mut<MdHookLog> = { out: [] };
  const sp = mdSpecOf(e);
  if (sp === null) {
    H.out = [...H.out, ...R.drain(), { start: e.start, end: e.end, rule: "unsupported", msg: "compile takes { inputs, refs, outputs, options } with literal arrays of cell names" }];
    return { res: { k: "done", t: ERR }, out: H.out };
  }
  const at = sp.options;
  if (at !== null && options === null) return { res: { k: "options", at }, out: [] };
  if (at !== null && options !== null && options.k !== "err" && !R.sub(options, { k: "rec", props: new Map([["runtime", { t: named("Pool"), opt: true }]]) }))
    mdHookErr(R, H, at, "compile-options", `${show(options)} is not assignable to { runtime?: Pool }`);
  const bad0 = mdIslandProblems(S, R, H, e, sp);
  const args = mdIslandSide(S, R, H, e, sp.inputs), refs = mdIslandSide(S, R, H, e, sp.refs), res = mdIslandSide(S, R, H, e, sp.outputs);
  const t: Ty = bad0 || args.bad || refs.bad || res.bad ? ERR : { k: "fn", tps: [], ps: [{ n: "args", t: args.t, opt: false }], ret: named("Promise", res.t) };
  return { res: { k: "done", t }, out: [...H.out, ...R.drain()] };
};
// engines (stage 2). engine.instantiate("<module>", { cell: handle }): the module is the string literal of a module
// given by its record (MdOutside.mod); the result is Instance<{ its ok cells }, "<module>", [the cells a DOM cell reaches]>
export const mdInstantiateType = (mdHookErr, mdImportClash, uncloneableWith, ENGINE_MOVE_WHOLE, named, show, ERR) => (X: MdCtx, R: IxReg, H: Mut<MdHookLog>, q: IxInstantiateAsk): Ty => {
  const e = q.e, args = e.type === "CallExpression" ? e.arguments : [], lit = args[0], obj = args[1], opt = args[2];
  if (lit === undefined || lit.type !== "Literal" || typeof lit.value !== "string") { mdHookErr(R, H, lit ?? e, "engine-module", "instantiate takes the module's name as a string literal, which the checker reads"); return ERR; }
  const name = lit.value, m = X.outside.get(name)?.mod ?? null;
  if (m === null) { mdHookErr(R, H, lit, "engine-module", `${name} is not a checked SoundScript module of this notebook`); return ERR; }
  const clash = [...new Set(m.cells.flatMap((c) => mdImportClash(X, c)))];
  if (clash.length) { mdHookErr(R, H, lit, "import-type-clash", `the type ${clash.join(", ")} of ${name} has the name of another type of this module; rename one`); return ERR; }
  if (ENGINE_MOVE_WHOLE && m.move.length) mdHookErr(R, H, lit, "engine-move", `${name} cannot run in another engine: ${m.move.join("; ")}`);
  if (args.length > 3 || (obj !== undefined && obj.type !== "ObjectExpression")) mdHookErr(R, H, obj ?? e, "engine-inject", "instantiate takes the module's name and an object literal { cell: handle } of Variable handles");
  // stage 5: the options { latest: ["cell", ...] }: an injected input whose edge holds only its newest value (a value
  // fed while the instance has not taken the last one replaces it)
  if (opt !== undefined) {
    const given = new Set(q.given.map(([k]) => k));
    const p = opt.type === "ObjectExpression" && opt.properties.length === 1 ? opt.properties[0] : undefined;
    const arr = p !== undefined && p.type === "Property" && !p.computed && p.key.type === "Identifier" && p.key.name === "latest" && p.value.type === "ArrayExpression" ? p.value : null;
    if (arr === null) mdHookErr(R, H, opt, "engine-inject", "instantiate's options are { latest: [\"cell\", ...] }, literal names of injected cells");
    else for (const x of arr.elements) if (x === null || x.type !== "Literal" || typeof x.value !== "string" || !given.has(x.value)) mdHookErr(R, H, x ?? opt, "engine-inject", "each latest cell is the literal name of a cell this call injects");
  }
  for (const [k, t, p] of q.given) {
    const c = k === null ? undefined : m.cells.find((x) => x.cell === k);
    if (k === null) mdHookErr(R, H, p, "engine-inject", "each input is cell: handle, with the cell's plain name");
    else if (c === undefined) mdHookErr(R, H, p, "engine-inject", `${name} has no cell ${k}`);
    else if (t.k === "err") continue;
    else if (t.k !== "named" || t.n !== "Variable" || t.args[0] === undefined) mdHookErr(R, H, p, "engine-inject", `${k}: an input of an instance is a live edge, a Variable<T> parameter, not ${show(t)}`);
    else if (c.t === null) mdHookErr(R, H, p, "engine-inject", `${k} of ${name} is ${c.why ?? "not ok"} there`);
    else if (!R.sub(t.args[0], c.t)) mdHookErr(R, H, p, "engine-inject", `${k}: ${show(t.args[0])} is not assignable to ${show(c.t)}, the type of ${k} of ${name}`);
    else { const why = uncloneableWith(X.R.ops)(t.args[0]); if (why) mdHookErr(R, H, p, "engine-boundary", `${k}: ${show(t.args[0])} cannot cross to another engine (${why})`); }
  }
  const props: Mut<Map<string, Prop>> = new Map();
  for (const c of m.cells) if (c.t !== null) props.set(c.cell, { t: c.t, opt: false });
  // the reasons per cell, read by on(...) (ENGINE_MOVE_WHOLE false)
  const why: Mut<Map<string, Prop>> = new Map();
  if (!ENGINE_MOVE_WHOLE) for (const [c, l] of m.moveOf) why.set(c, { t: { k: "tup", els: l.map((v): Ty => ({ k: "lit", v })) }, opt: false });
  return named("Instance", { k: "rec", props }, { k: "lit", v: name }, { k: "tup", els: m.dom.map((v): Ty => ({ k: "lit", v })) }, { k: "tup", els: m.gen.map((v): Ty => ({ k: "lit", v })) }, { k: "rec", props: why });
};
// on(instance.cell, action): the type of an ok cell of the instance's module, which must not read a DOM cell and must
// cross from another engine
export const mdObserveType = (mdHookErr, uncloneableWith, show, ERR) => (X: MdCtx, R: IxReg, H: Mut<MdHookLog>, q: IxObserveAsk): Ty => {
  const it = q.inst;
  if (it.k !== "named" || it.n !== "Instance") return ERR;
  const [rec, lit, dom, gen, moves] = it.args, name = lit !== undefined && lit.k === "lit" ? String(lit.v) : "the module";
  const t = rec !== undefined && rec.k === "rec" ? rec.props.get(q.cell)?.t : undefined;
  if (t === undefined) { mdHookErr(R, H, q.at, "engine-member", `${name} has no cell ${q.cell} that is ok there`); return ERR; }
  // stage 5: what the observed cell reaches; an edit that makes it reach a blocking cell changes the record, so this
  // instance's type, so this call is checked again
  const mv = moves !== undefined && moves.k === "rec" ? moves.props.get(q.cell)?.t : undefined;
  if (mv !== undefined && mv.k === "tup" && mv.els.length) { mdHookErr(R, H, q.at, "engine-move", `${q.cell} of ${name} cannot run in another engine: ${mv.els.map((x) => (x.k === "lit" ? String(x.v) : "")).join("; ")}`); return ERR; }
  if (dom !== undefined && dom.k === "tup" && dom.els.some((x) => x.k === "lit" && x.v === q.cell)) { mdHookErr(R, H, q.at, "engine-move", `${q.cell} of ${name} is or reads a DOM cell; an observed output cannot depend on the page`); return ERR; }
  // Tom 2026-11-29, question 5: an async cell gives one value per run, as any cell. Each value of a generator is not
  // simple: an observer the engine adds later reads the generator's cell as an input, and the Runtime computes it for
  // the latest value only, so a value yielded before it computed is lost (measured, engine-run.test.ts)
  if (gen !== undefined && gen.k === "tup" && gen.els.some((x) => x.k === "lit" && x.v === q.cell)) { mdHookErr(R, H, q.at, "engine-generator", `${q.cell} of ${name} is a generator cell; an instance's generator cell cannot be observed (its values are not each delivered)`); return ERR; }
  const why = uncloneableWith(X.R.ops)(t);
  if (why) { mdHookErr(R, H, q.at, "engine-boundary", `${q.cell}: ${show(t)} cannot cross from another engine (${why})`); return ERR; }
  return t;
};
// the engine hook of a cell's check, with the reports in the registry's order
export const mdEngineType = (mdInstantiateType, mdObserveType) => (X: MdCtx, R: IxReg, q: IxEngineAsk): MdEngineTyped => {
  const H: Mut<MdHookLog> = { out: [] };
  const t = q.k === "instantiate" ? mdInstantiateType(X, R, H, q) : mdObserveType(X, R, H, q);
  return { t, out: [...H.out, ...R.drain()] };
};
