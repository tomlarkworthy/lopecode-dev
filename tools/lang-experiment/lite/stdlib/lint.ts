// The editor's lint check (core.ojs ss_language's check, lint and checkAsync): the checks of a module as edited and as
// stored, the compile of the edited cell and the problems on its lines. It reads no runtime state, so the page runs it
// on its own thread and the lint worker runs it as a cell of its copy of the checker (lintReply). The problems of
// names already in the module (duplicate-cell) need the page's runtime and are added there (ss_language finish).
// q, ss_language's prep: {source, before, index, takesCell, takesOther, named, hint, otherHint, outside,
// inputsRuntime, moduleName}. memoFor(which, texts): the memo of the check "after" (as edited) or "before" (as stored).
import { checkCells, contextFromCheck, isDuplicateKey, compileCell, cellStates } from "./runtime.ts";
import { inputsIn, keyOfVariable } from "../toolchain/ss-toolchain.ts";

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
  return { early: false, problems, effect: lintEffect(statesBefore, statesAfter), statesBefore, statesAfter, defs, defNames: defs.map((d) => d.name), key, texts, ctx, hint, state: state.state,
    status: mine?.status ?? (parseMsg !== undefined ? "rejected" : null), type: mine?.value ?? null };
};

// --- the lint worker's cells: in the worker's copy of the checker, the page redefines lintRequest for each request
// and observes lintReply. lintMemos is the worker's memo, per module, kept between requests (the stored entries of a
// module are put in before its first request); unused on the page, where nothing observes these cells.
export const lintMemos = new Map<string, Map<string, any>>();
export const lintRequest: { seq: number; q: LintQ } | null = null;
// the reply to the newest request: its number, its time, the memo's counts and the part of lintCore's result the page reads
export const lintRun = (x: { seq: number; q: LintQ }) => {
  let mm = lintMemos.get(x.q.moduleName ?? "");
  if (!mm) lintMemos.set(x.q.moduleName ?? "", (mm = new Map()));
  const memo = mm, kept = new Set();
  let found = 0, hits = 0;
  const memoFor = () => ({
    find: (n: string) => { const e = memo.get(n) ?? null; if (e) { found++; kept.add(e.own); } return e; },
    keep: (entries: Map<string, any>) => { for (const [n, e] of entries) { if (kept.has(e.own)) hits++; memo.set(n, e); } },
  });
  const t0 = performance.now(), r: any = lintCore(memoFor, x.q);
  const out = { early: r.early, problems: r.problems, effect: r.effect, key: r.key, defNames: r.defNames, state: r.state, status: r.status };
  return { seq: x.seq, ms: performance.now() - t0, hits: { hits, found, primed: memo.size }, r: out };
};
export const lintReply = lintRequest === null ? null : lintRun(lintRequest);
