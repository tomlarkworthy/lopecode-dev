// The injected parameter types of core.ts checkSources (lines 235-301): what each parameter of a cell is given, and the
// rules on it. Errors go straight to the cell's record (L); the registry's reports and [action-pass]/[handle-pass] go
// to the cell's Checker log (C), as core.ts's diag and ch do.

// the annotation of a parameter, pattern or rest element (p.typeAnnotation?.typeAnnotation)
export const mdAnn = () => (p: AstNode): AstNode | null => {
  const a = p.type === "Identifier" || p.type === "ObjectPattern" || p.type === "ArrayPattern" || p.type === "RestElement" ? p.typeAnnotation : null;
  return a !== null && a.type === "TSTypeAnnotation" ? a.typeAnnotation : null;
};
// the plain name of a type reference (ann.typeName.name)
export const mdRefName = () => (ann: AstNode | null): string | null =>
  ann !== null && ann.type === "TSTypeReference" && ann.typeName.type === "Identifier" ? ann.typeName.name : null;
// diag: an error of the cell's record at a node's line
export const mdDiag = () => (X: MdCtx, L: MdL, at: AstNode, rule: string, msg: string): void => {
  L.errors = [...L.errors, { rule, line: X.line(at.start), msg }];
};
// a handle parameter (State<T>, Events<T>, Variable<T>) naming a cell: the cell's inner type must be T both ways
export const mdInjectHandle = (mdDiag, isNamed, show, ixGap) => (K: IxK, C: IxCtls, X: MdCtx, M: MdMod, L: MdL, p: Identifier, ann: AstNode, wrapper: string): Ty => {
  const st = wrapper === "State", name = p.name;
  const inner = wrapper === "Variable" ? M.value.get(name) ?? undefined : (st ? M.refInner : M.eventsInner).get(name);
  const want = K.reg.convert(ann, [], null);
  const wrapped = want.k === "named" && isNamed(want, wrapper);
  const a0 = want.k === "named" && wrapped ? want.args[0] : undefined;
  // core.ts reads want.args[0] unguarded
  if (wrapped && a0 === undefined) return ixGap(C, "State, Events or Variable with no type argument");
  // engines (stage 2): a Variable is a handle to the cell (an input edge for instantiate); its value type must be a T
  if (wrapper === "Variable") {
    if (inner === undefined || a0 === undefined || !K.reg.sub(inner, a0)) mdDiag(X, L, p, "inject-variable", `${name}: the cell's type ${inner === undefined ? "is not known" : show(inner)} is not assignable to ${show(a0 ?? want)}`);
    return want;
  }
  // e1 (2026-11-23), B4: a state cell is written and read, so its type is T both ways; an events cell's values only
  // reach the listener, so what it yields must be a T (a yielded object literal is exact and not the other way)
  const ok = inner !== undefined && a0 !== undefined && K.reg.sub(inner, a0) && (!st || K.reg.sub(a0, inner));
  if (!ok) mdDiag(X, L, p, st ? "inject-state" : "inject-events", `${name} is not a ${st ? "state cell" : "sync generator cell"} ${st ? `of ${show(want)}` : `yielding ${show(a0 ?? want)}`}`);
  return want;
};
// a parameter that names a cell of the module: its value type (null when it takes it as it is), or ERR
export const mdInjectCell = (mdDiag, mdInjectHandle, ERR) => (K: IxK, C: IxCtls, X: MdCtx, M: MdMod, L: MdL, p: Identifier, ann: AstNode | null, wrapper: string | null): { t: Ty; done: boolean } => {
  const name = p.name, v = M.value.get(name);
  if (v === null || v === undefined) { L.blockedBy = [...L.blockedBy, name]; return { t: ERR, done: true }; }
  if (wrapper !== null && ann !== null) return { t: mdInjectHandle(K, C, X, M, L, p, ann, wrapper), done: true };
  if (M.listeners.has(name)) { mdDiag(X, L, p, "listener-placement", `${name} is a listener; no cell may take one, so it ends only when ${name} runs again`); return { t: ERR, done: true }; }
  if (X.takenAsEvents.has(name)) { mdDiag(X, L, p, "inject-events", `${name} is taken as Events elsewhere, so a reader gets the handle; type this parameter Events<...>`); return { t: ERR, done: true }; }
  return { t: v, done: false };
};
// a parameter that names a foreign value
export const mdInjectForeign = (mdDiag, owIter, show) => (K: IxK, X: MdCtx, L: MdL, p: Identifier, fv: MdForeignValue): Ty => {
  if (fv.marker === "effect") mdDiag(X, L, p, "foreign-effect", `checked cell takes /** effect */ foreign ${p.name}`);
  const fit = owIter(K.reg, fv.t);
  if (fit !== null) mdDiag(X, L, p, "iterator-cell", `foreign ${p.name}: ${show(fv.t)} may hold an iterator (${fit}); every cell that takes it would use up the same one`);
  return fv.t;
};
// a shell cell typed as a function crosses as a function from another language does (core.ts shellFn)
export const mdShellFn = () => (X: MdCtx, ann: AstNode | null, wrapper: string | null): boolean => ann !== null && wrapper === null && X.R.peekType(ann).k === "fn";
// the boundary's rules on a parameter's annotation (the last two of the cell in another language's branch)
export const mdBoundaryRules = (mdDiag, boundaryShapeAt, show) => (K: IxK, X: MdCtx, M: MdMod, L: MdL, cell: string, p: Identifier, inner: Ty, st: boolean): MdBoundary | null => {
  const shape = boundaryShapeAt(inner, { expand: K.reg.expand, isAlias: K.reg.isAlias }, !st);
  if (shape.k === "error") { mdDiag(X, L, p, "boundary-type", `${p.name}: ${show(inner)} cannot cross from another language: it is or holds ${shape.error}`); return null; }
  if (!st) return { shape, ref: false };
  const first = M.viewTypes.get(p.name);
  if (first !== undefined && !(K.reg.sub(first.ty, inner) && K.reg.sub(inner, first.ty))) {
    mdDiag(X, L, p, "boundary-state", `viewof ${p.name} is taken as State<${show(first.ty)}> by ${first.cell}; every State to one view has the same type`);
    return null;
  }
  if (first === undefined) M.viewTypes = new Map([...M.viewTypes, [p.name, { ty: inner, cell }]]);
  return { shape, ref: true };
};
// a cell in another language (or a shell cell): the annotation is the type, checked when a value crosses
export const mdInjectBoundary = (mdDiag, mdBoundaryRules, hasErrWith, isNamed, ixGap, ERR) => (K: IxK, C: IxCtls, X: MdCtx, M: MdMod, L: MdL, cell: string, p: Identifier, ann: AstNode | null, wrapper: string | null): Ty => {
  const name = p.name;
  if (ann === null) { mdDiag(X, L, p, "boundary-unannotated", `${name} is a cell in another language; annotate the parameter with the type it must have, e.g. ${name}: number`); return ERR; }
  if (wrapper === "Events") { mdDiag(X, L, p, "boundary-type", `${name} is a cell in another language; it cannot be taken as Events`); return ERR; }
  const view = X.outside.get(name)?.view ?? false;
  if (wrapper === "State" && !view) { mdDiag(X, L, p, "boundary-state", `${name} has no viewof; only an Observable JavaScript view, or a SoundScript state cell imported with its viewof, can be taken as State`); return ERR; }
  const want = K.reg.convert(ann, [], null);
  const st = wrapper === "State";
  const isState = want.k === "named" && isNamed(want, "State");
  const a0 = want.k === "named" && isState ? want.args[0] : undefined;
  if (st && isState && a0 === undefined) return ixGap(C, "State with no type argument");
  const inner = st && a0 !== undefined ? a0 : want;
  if (hasErrWith(X.R.ops)(inner)) return ERR;
  const b = mdBoundaryRules(K, X, M, L, cell, p, inner, st);
  if (b === null) return ERR;
  const mine: Map<string, MdBoundary> = M.boundaries.get(cell) ?? new Map();
  M.boundaries = new Map([...M.boundaries, [cell, new Map([...mine, [name, b]])]]);
  return want;
};
// cross-module types (2026-11-29): the declarations of the imported cell o whose names another declaration of the
// module holds: one of its own, or another import's with a different text
export const mdImportClash = () => (X: MdCtx, o: ImportedCell): string[] => o.decls.flatMap(([n]) =>
  X.decls.has(n) || (X.importTexts.get(n)?.size ?? 0) > 1 ? [n] : []);
// a parameter that names a cell imported from a checked SoundScript module: the cell's type there, which an annotation
// must take; the value does not cross a boundary: the cell reads it through its own import of the cell (S11.15)
export const mdInjectImport = (mdDiag, mdImportClash, mdInjectAnn, importName, show, ERR) => (K: IxK, C: IxCtls, X: MdCtx, M: MdMod, L: MdL, cell: string, p: Identifier, ann: AstNode | null, o: ImportedCell): Ty => {
  const at = `${o.cell} of ${o.from}`;
  if (o.why === "absent") { mdDiag(X, L, p, "import-unknown", `${p.name}: ${o.from} has no cell ${o.cell}`); return ERR; }
  if (o.why !== null && o.why.startsWith("cycle ")) { mdDiag(X, L, p, "import-cycle", `${p.name}: ${at} is read through a cycle of imports, ${o.why.slice(6)}; the checker gives no types across a cycle: break it`); return ERR; }
  if (o.t === null) { L.blockedBy = [...L.blockedBy, `${at} (${o.why ?? "not ok"} there)`]; return ERR; }
  const clash = mdImportClash(X, o);
  const own = clash.filter((n) => X.decls.has(n)).length, other = own === clash.length ? "a type of this module" : own ? "a type of this module or of another import" : "a type another import gives with another text";
  if (clash.length) { mdDiag(X, L, p, "import-type-clash", `${p.name}: the type ${clash.join(", ")} of ${o.from} has the name of ${other}; rename one`); return ERR; }
  const want = ann === null ? null : K.reg.convert(ann, [], null);
  if (want !== null && !K.reg.sub(o.t, want)) { mdDiag(X, L, p, "import-type", `${p.name}: ${show(o.t)}, the type of ${at}, is not assignable to ${show(want)}`); return ERR; }
  const t = mdInjectAnn(K, C, X, L, p, ann, o.t);
  const b: MdBoundary = { shape: { k: "unknown" }, ref: false, imp: importName(o.from, o.cell) };
  const mine: Map<string, MdBoundary> = M.boundaries.get(cell) ?? new Map();
  M.boundaries = new Map([...M.boundaries, [cell, new Map([...mine, [p.name, b]])]]);
  return t;
};
// the name of the compiler's import of the cell `cell` of the module `from`, in a module that reads it plainly: an
// identifier, ss_imp_ and then "<from> <cell>" with each character other than a letter, a digit or _ written $<hex>$
export const importName = () => (from: string, cell: string): string =>
  "ss_imp_" + [...`${from} ${cell}`].map((ch) => {
    const c = ch.charCodeAt(0);
    return (c >= 48 && c <= 57) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c === 95 ? ch : `$${c.toString(16)}$`;
  }).join("");
// the texts of the type declarations the cell's type reaches by name (Fn.decl too), in the module's order, the type's
// text (ty, null when not ok) and text(), the text its key is the hash of (made only when asked: lint.ts lintKeysOf
// keeps a key by ty and texts)
export const importKeyText = (tyTextOf) => (from: string, cell: string, status: string | null, t: Ty | null, decls: Map<string, MdDecl>): { texts: readonly [string, string][]; ty: string | null; text: () => string } => {
  if (status === null) return { texts: [], ty: null, text: () => JSON.stringify([from, cell, "absent"]) };
  if (status !== "ok" || t === null) return { texts: [], ty: null, text: () => JSON.stringify([from, cell, status]) };
  const names: Mut<Set<string>> = new Set(), seen: Mut<Set<string>> = new Set();
  const todo: Mut<Ty[]> = [t];
  for (let x = todo.pop(); x !== undefined; x = todo.pop()) {
    if (x.k === "named") { names.add(x.n); todo.push(...x.args); }
    else if (x.k === "arr") todo.push(x.el);
    else if (x.k === "tup" || x.k === "union") todo.push(...(x.k === "tup" ? x.els : x.ts));
    else if (x.k === "fn") todo.push(...x.ps.map((q) => q.t), x.ret, ...(x.rest === undefined ? [] : [x.rest]), ...(x.decl === undefined ? [] : [x.decl]));
    else if (x.k === "rec") todo.push(...[...x.props.values()].map((q) => q.t), ...(x.index === undefined ? [] : [x.index]), ...(x.calls ?? []), ...(x.ctors ?? []));
  }
  const reach = [...names];
  for (let n = reach.pop(); n !== undefined; n = reach.pop()) {
    const d = decls.get(n);
    if (d === undefined || seen.has(n)) continue;
    seen.add(n);
    reach.push(...d.refs);
  }
  const texts = [...decls.values()].filter((d) => seen.has(d.name)).toSorted((a, b) => a.start - b.start).map((d): [string, string] => [d.name, d.text]);
  const ty = tyTextOf(t), kept: readonly [string, string][] = texts;
  return { texts: kept, ty, text: () => JSON.stringify([from, cell, ty, kept]) };
};
// what a consumer is given for the cell `cell` of the module `from`, from that module's latest check: its type when it
// is ok, and the declaration texts it reaches (importKeyText). key: the hash of that text when it was made elsewhere
export const importOf = (mdHash, importKeyText) => (from: string, cell: string, status: string | null, t: Ty | null, decls: Map<string, MdDecl>, key: string | null = null): ImportedCell => {
  const x = importKeyText(from, cell, status, t, decls), k = key ?? mdHash(x.text());
  if (status === null) return { from, cell, t: null, why: "absent", decls: [], key: k };
  if (status !== "ok" || t === null) return { from, cell, t: null, why: status, decls: [], key: k };
  return { from, cell, t, why: null, decls: x.texts, key: k };
};
// engines: the capabilities that exist only on the page, which a module that moves may not take
export const PAGE_CAPS = () => ["compile", "pool"];
// the builtins a vouched JavaScript cell may take: every engine has them (FileAttachment through the engine's
// attachments). [] restores stage 4. The DOM builtins always block; globalThis is not here (its reads are flags)
export const VOUCHED_BUILTINS = () => ["structuredClone", "Response", "DecompressionStream", "Event", "EventTarget", "FileAttachment"];
// stage 6: the cells an engine defines in each instance in place of the module's own (engine-host.ts): such a
// cell of the runtime module (tcPRELUDE_HOME, named again here: the section does not see it) reads nothing in the instance, so it gives no reason and has no inputs there
export const ENGINE_GIVEN = () => ({ module: "@tomlarkworthy/soundscript-runtime", cells: ["measureFlags"] });
export const DOM_BUILTINS = () => ["document", "window", "HTMLElement", "md", "htl", "html", "svg", "Inputs", "DOM"];
// a type that holds the named type n (an Engine a module that moves may not take, Tom 2026-11-29)
export const tyHolds = () => (t: Ty, n: string): boolean => {
  const todo: Mut<Ty[]> = [t];
  for (let x = todo.pop(); x !== undefined; x = todo.pop()) {
    if (x.k === "named") { if (x.n === n) return true; todo.push(...x.args); }
    else if (x.k === "arr") todo.push(x.el);
    else if (x.k === "tup" || x.k === "union") todo.push(...(x.k === "tup" ? x.els : x.ts));
    else if (x.k === "fn") todo.push(...x.ps.map((q) => q.t), x.ret, ...(x.rest === undefined ? [] : [x.rest]));
    else if (x.k === "rec") todo.push(...[...x.props.values()].map((q) => q.t), ...(x.index === undefined ? [] : [x.index]));
  }
  return false;
};
// the record of the module name for a module that instantiates it, from its latest check (types, decls), each cell's
// inputs, its JavaScript cells and its imports. A cell can move when it and every cell it reaches through its inputs
// (into imported modules too) is a SoundScript cell or a vouched JavaScript cell that takes only those and
// VOUCHED_BUILTINS, and none takes one of PAGE_CAPS or an Engine. move: the reasons of all cells; moveOf: per cell
export const moduleRecordOf = (importOf, mdHash, PAGE_CAPS, VOUCHED_BUILTINS, DOM_BUILTINS, ENGINE_GIVEN, tyHolds) => (name: string, types: Map<string, { status: string; t: Ty | null; dom: boolean; gen?: boolean }>, decls: Map<string, MdDecl>, inputs: Map<string, readonly string[]>, shell: readonly ShellCell[], imports: readonly ModuleImport[], keys: Map<string, string> | null = null): ModuleRecord => {
  const cells = [...types].map(([n, e]) => importOf(name, n, e.status, e.t, decls, keys?.get(n) ?? null));
  const given: readonly string[] = name === ENGINE_GIVEN.module ? ENGINE_GIVEN.cells : [];
  const local = new Set([...types.keys(), ...shell.filter((j) => j.vouched || given.includes(j.name)).map((j) => j.name)]);
  const imported = new Map(imports.map((i): [string, ModuleImport] => [i.local, i]));
  // an Engine: a local cell's type, or an imported cell's type in its module's record
  const typeOf = (c: string): Ty | null => {
    const i = imported.get(c);
    if (i !== undefined) return i.from.cells.find((x) => x.cell === i.cell)?.t ?? null;
    return types.get(c)?.t ?? null;
  };
  // each cell's own reasons and its inputs
  const own: Mut<Map<string, readonly string[]>> = new Map(), edges: Mut<Map<string, readonly string[]>> = new Map();
  const add = (n: string, why: string) => { own.set(n, [...(own.get(n) ?? []), why]); };
  for (const [n, ins] of inputs) { edges.set(n, ins); for (const c of ins) if (PAGE_CAPS.includes(c)) add(n, `${n} takes ${c}, which exists only on the page`); }
  for (const j of shell) edges.set(j.name, given.includes(j.name) ? [] : j.inputs);
  for (const [n, ins] of edges) for (const c of ins) { const t = typeOf(c); if (t !== null && tyHolds(t, "Engine")) add(n, `${n} takes ${c}, an Engine; an instance does not start instances`); }
  for (const j of shell) {
    if (given.includes(j.name)) continue;
    if (!j.vouched) add(j.name, `${j.name} is a JavaScript cell that is not vouched for`);
    else for (const c of j.inputs) {
      if (DOM_BUILTINS.includes(c)) add(j.name, `${j.name} is vouched for but takes ${c}, which exists only on the page`);
      else if (!local.has(c) && !imported.has(c) && !VOUCHED_BUILTINS.includes(c)) add(j.name, `${j.name} is vouched for but takes ${c}, which is not a SoundScript or vouched cell`);
    }
  }
  const move: Mut<string[]> = [...own.values()].flatMap((l) => l);
  for (const i of new Set(imports.map((x) => x.from))) for (const why of i.move) move.push(`${i.name}: ${why}`);
  // per cell: its own reasons, those an imported input has in its record, and those of the local cells it reaches
  const at: Mut<Map<string, readonly string[]>> = new Map();
  for (const [n, ins] of edges) {
    const l: Mut<Set<string>> = new Set(own.get(n) ?? []);
    for (const c of ins) { const i = imported.get(c); if (i !== undefined) for (const why of i.from.moveOf.find(([k]) => k === i.cell)?.[1] ?? []) l.add(`${i.from.name}: ${why}`); }
    at.set(n, [...l]);
  }
  for (let grew = true; grew;) {
    grew = false;
    for (const [n, ins] of edges) {
      const cur = at.get(n) ?? [], l: Mut<Set<string>> = new Set(cur);
      for (const c of ins) if (!imported.has(c)) for (const why of at.get(c) ?? []) l.add(why);
      if (l.size > cur.length) { at.set(n, [...l]); grew = true; }
    }
  }
  const moveOf = [...at].filter(([, l]) => l.length > 0).toSorted((x, y) => (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0));
  // the DOM cells, then every cell that reads one (an import's own reach included)
  const dom: Mut<Set<string>> = new Set([...types].flatMap(([n, e]) => (e.dom ? [n] : [])));
  for (let grew = true; grew;) {
    grew = false;
    for (const [n, ins] of inputs) {
      if (dom.has(n)) continue;
      if (ins.some((c) => dom.has(c) || (imported.get(c)?.from.dom.includes(imported.get(c)?.cell ?? "") ?? false))) { dom.add(n); grew = true; }
    }
  }
  const out = [...dom].toSorted(), gen = [...types].flatMap(([n, e]) => (e.gen === true ? [n] : []));
  return { name, cells, move, moveOf, dom: out, gen, key: mdHash(JSON.stringify([name, cells.map((c) => c.key), move, moveOf, out, gen])) };
};
// the annotation of a parameter given a value type: the value must be assignable to it, and not hide an Action
export const mdInjectAnn = (mdDiag, ixHides, isNamed, show, forgotWith, extraParamsWith) => (K: IxK, C: IxCtls, X: MdCtx, L: MdL, p: Identifier, ann: AstNode | null, vt: Ty): Ty => {
  if (ann === null) return vt;
  const want = K.reg.convert(ann, [], null);
  const widenBorrow = vt.k === "named" && isNamed(vt, "Borrowed") && !(want.k === "named" && isNamed(want, "Borrowed"));
  // w1 (2026-11-24): a failure by the forgetting rule says what was left out (subtype.ss.ts forgotWith); open
  // (2026-11-25): one by the parameter count says which parameters to remove (extraParamsWith)
  const PR = { isAlias: K.reg.quiet.isAlias, expand: K.reg.quiet.expand, member: K.reg.quiet.member, fnOwn: (n: string) => K.reg.quiet.fnOwn?.(n) === true };
  const why = widenBorrow || K.reg.sub(vt, want) ? null : extraParamsWith(PR)(vt, want) ?? forgotWith(PR)(vt, want);
  if (widenBorrow || why !== null || !K.reg.sub(vt, want)) mdDiag(X, L, p, "inject-type", `${p.name}: ${show(vt)} is not assignable to ${show(want)}${why !== null ? `: ${why}` : ""}`);
  else ixHides(K, C, p, vt, want, null);
  return want;
};
// one parameter's injected type, by what it names: a cell, a foreign value, a shell cell, a capability, a cell in
// another language; a handle (State, Events) only of a cell
export const mdInjectParam = (mdAnn, mdRefName, mdDiag, mdInjectCell, mdInjectForeign, mdShellFn, mdInjectBoundary, mdInjectImport, mdInjectAnn, named, UNKNOWN, ERR) => (K: IxK, C: IxCtls, X: MdCtx, M: MdMod, L: MdL, cell: string, p: AstNode): Ty => {
  if (p.type !== "Identifier") { mdDiag(X, L, p, "inject-pattern", "an injected parameter must be a plain identifier"); return ERR; }
  const name = p.name, ann = mdAnn(p), ref = mdRefName(ann);
  if (ref === "Source" || ref === "Sub") {
    mdDiag(X, L, p, "inject-events", ref === "Source" ? "Source was renamed Events: type this parameter Events<...>" : "Sub was renamed Listener, and no cell may take a listener");
    return ERR;
  }
  const wrapper = ref === "State" || ref === "Events" || ref === "Variable" ? ref : null;
  if (wrapper === "Variable" && !X.cellNames.has(name)) { mdDiag(X, L, p, "inject-variable", `${name} is not a cell of this module; a Variable is a handle to one`); return ERR; }
  let vt: Ty = ERR;
  if (X.cellNames.has(name)) {
    const r = mdInjectCell(K, C, X, M, L, p, ann, wrapper);
    if (r.done) return r.t;
    vt = r.t;
  } else {
    const fv = X.foreign.get(name), cap = X.R.capabilities.get(name), shell = X.shellNames.has(name), imp = X.outside.get(name)?.imp ?? null;
    if (fv !== undefined) vt = mdInjectForeign(K, X, L, p, fv);
    else if (shell && !mdShellFn(X, ann, wrapper)) vt = UNKNOWN;
    else if (cap !== undefined && !shell) vt = named(cap);
    else if (imp !== null && wrapper === null) return mdInjectImport(K, C, X, M, L, cell, p, ann, imp);
    else if (X.outside.has(name) || shell) return mdInjectBoundary(K, C, X, M, L, cell, p, ann, wrapper);
    else { mdDiag(X, L, p, "inject-unknown", `parameter ${name} names no cell, foreign or capability`); return ERR; }
  }
  if (wrapper !== null) { mdDiag(X, L, p, wrapper === "State" ? "inject-state" : "inject-events", `${name} is not a ${wrapper === "State" ? "state cell" : "sync generator cell"}`); return ERR; }
  return mdInjectAnn(K, C, X, L, p, ann, vt);
};
// every parameter's type, then the parameters whose type holds one lite does not understand
export const mdInject = (mdInjectParam, mdDiag, owMut, hasErrWith) => (K: IxK, C: IxCtls, X: MdCtx, M: MdMod, L: MdL, d: MdDef): Ty[] => {
  const injected: Mut<Ty[]> = [];
  for (const p of d.fn.params) injected.push(mdInjectParam(K, C, X, M, L, d.name, p));
  const hasErr = hasErrWith(X.R.ops);
  for (const [i, t] of injected.entries()) {
    const p = d.fn.params[i], mt = owMut(K.reg, t);
    // an input is never a Mut, annotated so or given one (a foreign value typed Mut<…> included)
    if (mt !== null && p !== undefined && p.type === "Identifier") mdDiag(X, L, p, "mut-cell", `input ${p.name}: ${mt}; an input is never a Mut: the cell it comes from and every other cell that takes it share it`);
    if (t.k !== "err" && hasErr(t) && p !== undefined && p.type === "Identifier") L.blockedBy = [...L.blockedBy, `${p.name} (type not understood)`];
  }
  return injected;
};
