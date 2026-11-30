// The engine hooks of a module check (engine.instantiate and on(instance.cell, ...)), and [compile-boundary], the one
// rule for a value that crosses to another engine. Each hook's reports keep the registry's order (drained in turn).

export type MdHookLog = { out: IxDiag[] };
// ch.err / ch.unsupported in the hook: after what the registry reported so far
export const mdHookErr = () => (R: IxReg, H: Mut<MdHookLog>, at: AstNode, rule: string, msg: string): void => {
  H.out = [...H.out, ...R.drain(), { start: at.start, end: at.end, rule, msg }];
};
// [compile-boundary], the one rule for a value that crosses to another engine: its type survives
// structuredClone. True when it does not (the error is reported at at)
export const mdCrossErr = (mdHookErr, uncloneableWith, show) => (ops: RegOps, R: IxReg, H: Mut<MdHookLog>, at: AstNode, what: string, t: Ty, to: string): boolean => {
  const why = uncloneableWith(ops)(t);
  if (why) mdHookErr(R, H, at, "compile-boundary", `${what}: ${show(t)} cannot cross ${to} (${why})`);
  return why !== null;
};
// engines (stage 2). engine.instantiate("<module>", { cell: handle }): the module is the string literal of a module
// given by its record (MdOutside.mod); the result is Instance<{ its ok cells }, "<module>", [the cells a DOM cell reaches]>
export const mdInstantiateType = (mdHookErr, mdImportClash, mdCrossErr, named, show, ERR) => (X: MdCtx, R: IxReg, H: Mut<MdHookLog>, q: IxInstantiateAsk): Ty => {
  const e = q.e, args = e.type === "CallExpression" ? e.arguments : [], lit = args[0], obj = args[1];
  if (lit === undefined || lit.type !== "Literal" || typeof lit.value !== "string") { mdHookErr(R, H, lit ?? e, "engine-module", "instantiate takes the module's name as a string literal, which the checker reads"); return ERR; }
  const name = lit.value, m = X.outside.get(name)?.mod ?? null;
  if (m === null) { mdHookErr(R, H, lit, "engine-module", `${name} is not a checked SoundScript module of this notebook`); return ERR; }
  const clash = [...new Set(m.cells.flatMap((c) => mdImportClash(X, c)))];
  if (clash.length) { mdHookErr(R, H, lit, "import-type-clash", `the type ${clash.join(", ")} of ${name} has the name of another type of this module; rename one`); return ERR; }
  if (args.length > 2 || (obj !== undefined && obj.type !== "ObjectExpression")) mdHookErr(R, H, obj ?? e, "engine-inject", "instantiate takes the module's name and an object literal { cell: handle } of Variable handles");
  for (const [k, t, p] of q.given) {
    const c = k === null ? undefined : m.cells.find((x) => x.cell === k);
    if (k === null) mdHookErr(R, H, p, "engine-inject", "each input is cell: handle, with the cell's plain name");
    else if (c === undefined) mdHookErr(R, H, p, "engine-inject", `${name} has no cell ${k}`);
    else if (t.k === "err") continue;
    else if (t.k !== "named" || t.n !== "Variable" || t.args[0] === undefined) mdHookErr(R, H, p, "engine-inject", `${k}: an input of an instance is a live edge, a Variable<T> parameter, not ${show(t)}`);
    else if (c.t === null) mdHookErr(R, H, p, "engine-inject", `${k} of ${name} is ${c.why ?? "not ok"} there`);
    else if (!R.sub(t.args[0], c.t)) mdHookErr(R, H, p, "engine-inject", `${k}: ${show(t.args[0])} is not assignable to ${show(c.t)}, the type of ${k} of ${name}`);
    else mdCrossErr(X.R.ops, R, H, p, k, t.args[0], "to another engine");
  }
  const props: Mut<Map<string, Prop>> = new Map();
  for (const c of m.cells) if (c.t !== null) props.set(c.cell, { t: c.t, opt: false });
  // the reasons per cell, read by on(...): only an observed cell and what it reaches compute in an instance
  const why: Mut<Map<string, Prop>> = new Map();
  for (const [c, l] of m.moveOf) why.set(c, { t: { k: "tup", els: l.map((v): Ty => ({ k: "lit", v })) }, opt: false });
  return named("Instance", { k: "rec", props }, { k: "lit", v: name }, { k: "tup", els: m.dom.map((v): Ty => ({ k: "lit", v })) }, { k: "tup", els: m.gen.map((v): Ty => ({ k: "lit", v })) }, { k: "rec", props: why });
};
// on(instance.cell, action): the type of an ok cell of the instance's module, which must not read a DOM cell and must
// cross from another engine
export const mdObserveType = (mdHookErr, mdCrossErr, show, ERR) => (X: MdCtx, R: IxReg, H: Mut<MdHookLog>, q: IxObserveAsk): Ty => {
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
  return mdCrossErr(X.R.ops, R, H, q.at, q.cell, t, "from another engine") ? ERR : t;
};
// the engine hook of a cell's check, with the reports in the registry's order
export const mdEngineType = (mdInstantiateType, mdObserveType) => (X: MdCtx, R: IxReg, q: IxEngineAsk): MdEngineTyped => {
  const H: Mut<MdHookLog> = { out: [] };
  const t = q.k === "instantiate" ? mdInstantiateType(X, R, H, q) : mdObserveType(X, R, H, q);
  return { t, out: [...H.out, ...R.drain()] };
};
