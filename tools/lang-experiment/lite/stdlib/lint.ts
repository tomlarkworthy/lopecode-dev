// The editor's lint check (core.ojs ss_language's check, lint and checkAsync): the checks of a module as edited and as
// stored, the compile of the edited cell and the problems on its lines. It reads no runtime state, so the page runs it
// on its own thread and the lint worker runs it as a cell of its copy of the checker (lintReply). The problems of
// names already in the module (duplicate-cell) need the page's runtime and are added there (ss_language finish).
// q, ss_language's prep: {source, before, index, takesCell, takesOther, named, hint, otherHint, outside,
// inputsRuntime, moduleName}. memoFor(which, texts): the memo of the check "after" (as edited) or "before" (as stored).
import { checkCells, contextFromCheck, isDuplicateKey, compileCell, cellStates } from "./runtime.ts";
import { inputsIn, keyOfVariable } from "../toolchain/ss-toolchain.ts";
import { importKeyText, mdHash } from "../infer-ss.ts";
import { lintStoredRec, lintEpoch, type LintAsk, type LintAnswer, type LintStoredRec } from "./lint-face-ss.ts";

export type LintQ = {
  source: string; before: string[]; index: number; takesCell: boolean; takesOther: boolean; named: string | null; hint: string | null;
  otherHint: string | null; outside: { name: string; view?: boolean }[] | null; inputsRuntime: boolean; moduleName: string | null;
};
export type LintProblem = { line: number; rule: string; msg: string };
type MemoFor = (which: "after" | "before", texts: string[]) => any;

// the texts as edited and the index of the edit; an edit that takes the name of another cell goes after the other
// cells, so the checker sees it as the later declaration
export const lintTexts = (q: LintQ): { texts: string[]; at: number } => {
  const texts = q.before.slice();
  let at = q.index;
  if (at < 0) { texts.push(q.source); at = texts.length - 1; } else texts[at] = q.source;
  if (q.takesCell && at !== texts.length - 1) { texts.splice(at, 1); texts.push(q.source); at = texts.length - 1; }
  return { texts, at };
};
// the compile context of the check as edited, and the name the edit is compiled under
export const lintContext = (q: LintQ, after: any): { ctx: any; hint: string | null } => {
  let ctx = { ...contextFromCheck(after), inputs: inputsIn(q.inputsRuntime), module: q.moduleName }, hint = q.hint;
  if (q.takesCell && isDuplicateKey(after.cells.at(-1)?.name)) hint = after.cells.at(-1).name;
  if (q.takesOther) {
    hint = q.otherHint;
    ctx = { ...ctx, why: new Map([...(ctx.why ?? []), [hint, [`[duplicate-cell] ${q.named} is already defined in this module, in another language`]]]) };
  }
  return { ctx, hint };
};
// the problems on the edited cell's lines: its parse error, the module's errors there, its own errors and unsupported forms
export const lintProblems = (q: LintQ, texts: string[], at: number, after: any, key: string): { problems: LintProblem[]; mine: any; parseMsg: string | undefined } => {
  const problems: LintProblem[] = [];
  const start = texts.slice(0, at).reduce((n, t) => n + t.split("\n").length + 1, 0);
  const end = start + q.source.split("\n").length;
  const rel = (e: any) => ({ ...e, line: Math.max(1, e.line - start) });
  const parseMsg: string | undefined = after.unparsed?.get(key);
  if (parseMsg !== undefined) problems.push({ line: Number(/\((\d+):\d+\)/.exec(parseMsg)?.[1] ?? 1), rule: "parse", msg: parseMsg });
  for (const e of after.module) if (e.line > start && e.line <= end) problems.push(rel(e));
  const mine = parseMsg === undefined ? after.cells.find((c: any) => c.name === key) : null;
  if (q.takesOther) problems.push({ line: 1, rule: "duplicate-cell", msg: `${q.named} is already defined in this module, in another language` });
  if (mine) {
    for (const e of mine.errors) problems.push(rel(e));
    for (const u of mine.unsupported) problems.push({ ...rel(u), rule: "unsupported" });
  }
  return { problems, mine, parseMsg };
};
// what storing the edit does to the other cells: ok before and rejected or blocked after, or not ok before and ok after
export const lintEffect = (statesBefore: Map<string, any>, statesAfter: Map<string, any>): string => {
  const plural = (n: number) => `${n} cell${n === 1 ? "" : "s"}`;
  const was = (n: string, f: (s: string) => boolean) => statesBefore.has(n) && f(statesBefore.get(n).state);
  const breaks = [...statesAfter].filter(([n, x]) => x.state === "rejected" && was(n, (s) => s === "ok")).map(([n]) => n);
  const blocks = [...statesAfter].filter(([n, x]) => x.state === "blocked" && was(n, (s) => s === "ok")).map(([n]) => n);
  const repairs = [...statesAfter].filter(([n, x]) => x.state === "ok" && was(n, (s) => s !== "ok")).map(([n]) => n);
  const parts: string[] = [];
  if (breaks.length) parts.push(`breaks ${plural(breaks.length)}: ${breaks.join(", ")}`);
  if (blocks.length) parts.push(`blocks ${plural(blocks.length)}: ${blocks.join(", ")}`);
  if (repairs.length) parts.push(`repairs ${plural(repairs.length)}: ${repairs.join(", ")}`);
  return parts.length ? `applying this ${parts.join("; ")}` : "";
};
// the check of q: early (a parse or compile failure, problems only), or the problems, effect, states and definitions
export const lintCore = (memoFor: MemoFor, q: LintQ) => {
  const { texts, at } = lintTexts(q);
  let after = null, checkError: any = null;
  try { after = checkCells(texts, true, q.outside, memoFor("after", texts)).result; } catch (e) { checkError = e; }
  if (!after) return { early: true, problems: [{ line: 1, rule: "check", msg: `${checkError.message}; a cell that does not parse is stored only when it starts with const, let or function <name>` }] };
  const { ctx, hint } = lintContext(q, after);
  let defs: any[];
  try { defs = compileCell(q.source, true, ctx, hint); }
  catch (e: any) { return { early: true, problems: [{ line: e.loc?.line ?? 1, rule: "compile", msg: e.message }] }; }
  const key = keyOfVariable(defs.at(-1).name);
  const { problems, mine, parseMsg } = lintProblems(q, texts, at, after, key);
  const statesAfter = cellStates(after);
  let statesBefore = new Map();
  try { statesBefore = cellStates(checkCells(q.before, true, q.outside, memoFor("before", q.before)).result); } catch {}
  const state = statesAfter.get(key) ?? { state: "rejected", why: [], blockedBy: [] };
  if (state.state === "blocked") problems.push({ line: 1, rule: "blocked", msg: `blocked by ${state.blockedBy.join(", ")}: it does not run until ${state.blockedBy.length > 1 ? "they are" : "that is"} ok` });
  return { early: false, problems, effect: lintEffect(statesBefore, statesAfter), statesBefore, statesAfter, defs, defNames: defs.map((d) => d.name), key, texts, ctx, hint, after, state: state.state,
    status: mine?.status ?? (parseMsg !== undefined ? "rejected" : null), type: mine?.value ?? null };
};

// apply's plan (core.ojs ss_language): the compile of each cell of a module under ctx, null for a cell whose key is in
// skip; keys[i] is the key of texts[i]
export const lintPlan = (ctx: any, texts: string[], keys: string[], skip: (string | null)[]): (any[] | null)[] =>
  texts.map((t, i) => (skip.includes(keys[i] ?? null) ? null : compileCell(t, true, ctx, keys[i] ?? null)));
// one check of a module's cells (q.before): each cell's type, and with q.keys the plan of a recompile under the compile
// context of that check (core.ojs ss_context), skipping the cells in q.skip
// the last whole check: the settle's plan and typesInWorker ask for the same texts one after the other. A hit needs the
// same check function (an edit in checkCells' reach makes another), module, texts, outside and runtime flag
export const lintLastWhole: { k: any[] | null; after: any } = { k: null, after: null };
export const lintWhole = (memoFor: MemoFor, q: any): any => {
  const k = [checkCells, q.moduleName, q.before, JSON.stringify(q.outside ?? null), q.inputsRuntime], L = lintLastWhole;
  const same = !!L.k && L.k.every((x, i) => (i === 2 ? x.length === k[2].length && x.every((t: string, j: number) => t === k[2][j]) : x === k[i]));
  const after = same ? L.after : checkCells(q.before, true, q.outside, memoFor("before", q.before)).result;
  if (!same) { L.k = k; L.after = after; }
  const ctx = { ...contextFromCheck(after), inputs: inputsIn(q.inputsRuntime), module: q.moduleName };
  return { types: after.cells.map((c: any) => [c.name, c.value ?? null]), plan: q.keys ? lintPlan(ctx, q.before, q.keys, q.skip) : null, ...lintExportsPart(after, q) };
};
// q.exports (core.ojs ss_language, for the checker module): the check's exports (each cell's status and type, and the
// type declarations), so the page makes the module's record from this check and does not check the module itself.
// keys: each cell's import key (importOf's, the hash the record's cost is in), made here so the page does not make
// it; face: the key of what the record is made from. q.exports is true, or the face of the exports the page holds:
// when it is this check's face, the reply is {face, same: true} and the exports do not cross
export const lintExportsPart = (after: any, q: any): any => {
  if (!q.exports) return {};
  const { types, decls } = after.exports, keys = lintKeysOf(q.moduleName ?? "", types, decls), face = lintFaceOf(q.moduleName ?? "", types, decls, keys);
  return { exports: q.exports === face ? { face, same: true } : { types, decls, keys, face } };
};
// the last key of each cell, by module and cell, kept by fp: its status, the hash of its type's text and a sum, in
// order, of the digests of the declarations it reaches (each kept while its text is the same). So an edit hashes only
// the types and declarations it changed, and what is kept is two short texts a cell and each declaration's text.
// A cell or declaration the check no longer has is dropped
export const lintKeysLast: Map<string, { cells: Map<string, { fp: string; key: string }>; decls: Map<string, { text: string; a: number; b: number }> }> = new Map();
export const lintKeysOf = (from: string, types: Map<string, any>, decls: Map<string, any>): Map<string, string> => {
  const out = new Map<string, string>(), last = lintKeysLast.get(from) ?? { cells: new Map(), decls: new Map() };
  const D = new Map<string, { text: string; a: number; b: number }>(), C = new Map<string, { fp: string; key: string }>();
  const dOf = (n: string, text: string) => {
    const was = D.get(n) ?? last.decls.get(n);
    if (was && was.text === text) { D.set(n, was); return was; }
    const [a, b] = mdHash(`${n} ${text}`).split(".").map((p) => parseInt(p, 36)), d = { text, a, b };
    D.set(n, d);
    return d;
  };
  for (const [n, e] of types) {
    const x = importKeyText(from, n, e.status, e.t, decls), hit = last.cells.get(n);
    let a = 7, b = 11;
    for (const [dn, t] of x.texts) { const d = dOf(dn, t); a = (a * 131 + d.a) % 2147483647; b = (b * 137 + d.b) % 2147483629; }
    const fp = `${e.status} ${x.ty === null ? "" : mdHash(x.ty)} ${a}.${b}.${x.texts.length}`;
    const key = hit && hit.fp === fp ? hit.key : mdHash(x.text());
    C.set(n, { fp, key });
    out.set(n, key);
  }
  lintKeysLast.set(from, { cells: C, decls: D });
  return out;
};
// what the record takes of the exports besides the keys: each cell's status, DOM and generator marks, and the type of
// a cell that is not ok (the record's Engine reasons read it)
export const lintFaceOf = (from: string, types: Map<string, any>, decls: Map<string, any>, keys: Map<string, string>): string =>
  mdHash(JSON.stringify([from, ...[...types].map(([n, e]) => [n, e.status, keys.get(n) ?? null, !!e.dom, e.gen === true, e.status === "ok" || !e.t ? null : importKeyText(from, n, "ok", e.t, decls).text()])]));
// what apply reads of lintCore's result r besides the lint's part: the definitions, the states before and after (as
// [name, state] pairs) and the plan of the other cells; only when the edit does not take a name of another language
export const lintApplyPart = (r: any, q: LintQ & { keys: string[] }): any => ({
  defs: r.defs, statesBefore: [...r.statesBefore].map(([n, x]: [string, any]) => [n, x.state]), statesAfter: [...r.statesAfter].map(([n, x]: [string, any]) => [n, x.state]),
  plan: lintPlan(r.ctx, q.before, q.keys, [r.key, q.hint]), ...lintExportsPart(r.after, q),
});

// --- the lint worker's cells: in the worker's copy of the checker, the page redefines lintRequest for each request
// and observes lintReply. lintMemos is the worker's memo, per module, kept between requests (the stored entries of a
// module are put in before its first request); unused on the page, where nothing observes these cells.
// stage 5 (engines, a prototype): lintMemos is made from lintStored, the stored entries a page gives an instance of this
// module, so they are in before its first request by dataflow (the port's "memo" message is not needed). lintStored
// is JSON text {epoch, modules: [[module, entries]]}, entries as ss_memoStore.raw gives them; its entries are used only
// when its epoch is lintEpoch, which a page's edit of a checker cell redefines in the same message (the port clears
// its memos on each edit). The default gives no entries
// stage 6 (choice 8): lintAsk carries the epoch it is asked under, and lintAnswer answers it only when lintEpoch and the
// stored record's epoch are that epoch. So the order in which stored and a request arrive does not change the answer:
// a request that arrives first waits for the stored record of its epoch, and a request of an older epoch (one an edit
// of the checker made stale) gets no answer. A page feeds one stored record for each epoch ({epoch, modules: []} when
// it has no entries); until it does, lintStored is "", which is no epoch, and no request is answered
const memoDec = (_k: string, v: any) => (v && typeof v === "object" && !Array.isArray(v) ? ("$map" in v ? new Map(v.$map) : "$set" in v ? new Set(v.$set) : v) : v);
const memoEnc = (_k: string, v: unknown) => (v instanceof Map ? { $map: [...v] } : v instanceof Set ? { $set: [...v] } : v);
export const lintStoredOf = (stored: string): LintStoredRec => (stored ? JSON.parse(stored) : { epoch: -1, modules: [] });
export const lintMemosOf = (s: LintStoredRec, epoch: number): Map<string, Map<string, any>> => {
  const out = new Map<string, Map<string, any>>();
  if (s.epoch !== epoch) return out;
  for (const [module, raw] of s.modules) out.set(module, new Map(JSON.parse(raw, memoDec)));
  return out;
};
export const lintMemos = lintMemosOf(lintStoredRec, lintEpoch);
export const lintRequest: { seq: number; q: LintQ } | null = null;
// the reply to the newest request: its number, its time, the memo's counts and the part of lintCore's result the page reads
export const lintRun = (x: { seq: number; q: LintQ }) => {
  let mm = lintMemos.get(x.q.moduleName ?? "");
  if (!mm) lintMemos.set(x.q.moduleName ?? "", (mm = new Map()));
  const memo = mm, kept = new Set(), fresh = new Map<string, any>();
  let found = 0, hits = 0, checked = 0;
  const memoFor = () => ({
    find: (n: string) => { const e = memo.get(n) ?? null; if (e) { found++; kept.add(e.own); } return e; },
    keep: (entries: Map<string, any>) => { for (const [n, e] of entries) { if (kept.has(e.own)) hits++; else { checked++; fresh.set(n, e); } memo.set(n, e); } },
  });
  // q.whole: a check of the module, its types and (q.keys) a recompile's plan; else an edit's lint, and with q.keys apply's plan
  const t0 = performance.now(), q: any = x.q;
  const size0 = memo.size;
  if (q.whole) { const w = lintWhole(memoFor, q); return { seq: x.seq, ms: performance.now() - t0, hits: { hits, found, checked, primed: memo.size, before: size0 }, r: w, fresh }; }
  const r: any = lintCore(memoFor, q);
  const out = { early: r.early, problems: r.problems, effect: r.effect, key: r.key, defNames: r.defNames, state: r.state, status: r.status, ...(q.keys && !r.early && !q.takesOther ? lintApplyPart(r, q) : {}) };
  return { seq: x.seq, ms: performance.now() - t0, hits: { hits, found, checked, primed: memo.size, before: size0 }, r: out, fresh };
};
export const lintReply = lintRequest === null ? null : lintRun(lintRequest);
// stage 5: the same check as an instance's input and output, plain text across the engine: lintAsk {seq, q} with q as
// JSON text, lintAnswer {seq, a, fresh}: a, the reply with its check time (ms), and fresh, the entries the check made that
// the memo did not have (the page adds them to its store), both JSON text with Maps and Sets tagged
// stage 7: a request whose check throws is answered with {error} (the port's worker posts its error), so the page's
// request does not wait for an answer an error in the instance would never give
export const lintAnswerOf = (x: LintAsk): LintAnswer => {
  try {
    const q = JSON.parse(x.q, memoDec), r = lintRun({ seq: x.seq, q });
    return { seq: x.seq, a: JSON.stringify({ hits: r.hits, r: r.r, ms: r.ms }, memoEnc), fresh: JSON.stringify([[q.moduleName ?? "", [...r.fresh]]], memoEnc) };
  } catch (e) {
    return { seq: x.seq, a: JSON.stringify({ error: String((e as Error)?.stack ?? e) }), fresh: "[]" };
  }
};
// lintAsk, lintStored, lintStoredRec and lintAnswer are SoundScript cells of lint-face.ss.ts
// stage 6: the page's cells of the lint check on an engine, in SoundScript (core.ojs ss_lintEngine defines them in a
// module of their own when ss_language's switch is on). askLint and storeLint are the page's writes; lintNow is the
// newest answer. The types LintAsk and LintAnswer are the checker module's, from its record. Each request is answered
// in order; the lint client (lint-client.ts) sends the next one after the answer, so no request waits on the edge
export const LINT_PAGE_SOURCE = (engine: string): string => `const lintAsks = (): StateCell<LintAsk | null> => state<LintAsk | null>(null);
const lintStoredNow = (): StateCell<string> => state<string>("");
const askLint = (lintAsks: State<LintAsk | null>) => action((a: LintAsk) => lintAsks.set(a));
const storeLint = (lintStoredNow: State<string>) => action((s: string) => lintStoredNow.set(s));
const lintOnEngine = (${engine}, lintAsks: Variable<LintAsk | null>, lintStoredNow: Variable<string>) => ${engine}.instantiate("@tomlarkworthy/soundscript-checker", { lintAsk: lintAsks, lintStored: lintStoredNow });
const lintNow = (): StateCell<LintAnswer | null> => state<LintAnswer | null>(null);
const takeLint = (lintNow: State<LintAnswer | null>) => action((x: LintAnswer | null) => lintNow.set(x));
const showLint = (lintOnEngine, takeLint: Action<[LintAnswer | null]>) => on(lintOnEngine.lintAnswer, takeLint);`;
