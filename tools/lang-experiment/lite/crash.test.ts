// A crash in the checker stays inside one cell or one type declaration: each case forces a throw through a seam of
// cellsWith and compares every other cell with the same source checked without it. Run: bun test ./lite/crash.test.ts
import { test, expect } from "bun:test";
import { cells, cellsWith } from "./rt.ts";

type Item = { rule: string; line: number; msg: string };
type Cell = { name: string; status: string; errors: Item[]; unsupported: Item[] };
const check = (C: any, src: string) => C.checkCells(C.splitCells(src, true), true, null).result;
const verdicts = (r: any) => new Map<string, unknown>(r.cells.map((c: Cell) => [c.name, { status: c.status, errors: c.errors, unsupported: c.unsupported }]));
const base = await cells();
// rgUnloaded is read only for an unknown type name
const C = await cellsWith({ rgUnloaded: () => () => { throw new Error("forced throw"); } });
const FORCED = "checker crashed: forced throw";

// r reads a; b and e are rejected, e by a report of the registry
const CELLS = `const p = () => 1;
const a = () => (x: Undeclared): number => 1;
const r = (a) => a;
const b = () => { const n: number = "s"; return n; };
const e = () => (x: Map<string>): number => 1;
const c = () => 2;`;

test("a crash in one cell's check leaves the other cells' verdicts as they are", () => {
  const r = check(C, CELLS), want = verdicts(check(base, CELLS)), got = verdicts(r);
  expect(r.cells.filter((c: Cell) => c.unsupported.some((u) => u.msg === FORCED)).map((c: Cell) => c.name)).toEqual(["a"]);
  expect(r.cells.find((c: Cell) => c.name === "r").status).toBe("blocked");
  for (const n of ["p", "b", "e", "c"]) expect([n, got.get(n)]).toEqual([n, want.get(n)]);
});

// the users name A in each place an annotation can; G, I and D are declared after A, I recursive
const USERS = `type G<T> = { readonly v: T; readonly a: A };
interface I { readonly n: number; readonly next: I | null }
type D = { readonly k: string };
const param = () => (x: A): number => 1;
const ret = () => (): A[] | null => null;
const member = () => (x: { readonly a: A }): number => 1;
const local = () => { const l: A[] = []; return l.length; };
const generic = () => (x: G<number>): number => 1;
const useI = (): I => ({ n: 1, next: null });
const badI = (): I => ({ n: "s", next: null });
const useD = (): D => ({ k: 1 });
const other = () => 2;`;
const users = ["param", "ret", "member", "local", "generic"];
const notOk = (r: any, names: string[], line: number) => {
  for (const n of names) {
    const c: Cell = r.cells.find((c: Cell) => c.name === n);
    expect([n, c.status]).toEqual([n, "unsupported"]);
    expect(c.unsupported).toContainEqual({ rule: "unsupported", line, msg: FORCED });
  }
};

for (const head of ["type A = Undeclared;", "interface A { readonly n: Undeclared }"]) {
  test(`a crash in the conversion of \`${head}\` is an item on it, and each cell that reaches it is unsupported`, () => {
    const src = `${head}\n${USERS}`, r = check(C, src), want = verdicts(check(base, src)), got = verdicts(r);
    expect(r.exports.decls.get("A").diags.map((d: any) => [d.rule, d.msg])).toEqual([["unsupported", FORCED]]);
    notOk(r, users, 1);
    for (const n of ["useI", "badI", "useD", "other"]) expect([n, got.get(n)]).toEqual([n, want.get(n)]);
  });
}

// W's build throws inside A's: neither may keep a half-built record, so A gets its own item on its own turn
test("a crash inside a nested interface build leaves no record of either", () => {
  const src = `interface W extends A {}\ninterface A { readonly n: Undeclared }\n${USERS}\nconst useW = () => (x: W): number => 1;`;
  const r = check(C, src);
  for (const n of ["W", "A"]) expect([n, r.exports.decls.get(n).diags.map((d: any) => d.msg)]).toEqual([n, [FORCED]]);
  // checkCells joins the cells with a blank line, so A's statement is on line 3
  notOk(r, users, 3);
  notOk(r, ["useW"], 1);
});

// one's check throws inside the build of F, read from outside the module; F's half-built record must not reach three
test("a crash while a cell builds an outside interface lets no later cell be accepted against it", () => {
  const src = "const one = () => (x: F): number => x.n;\nconst three = (): F => ({});\nconst other = () => 2;";
  const foreign = "interface F { readonly n: Undeclared }";
  const r = C.checkSources({ cells: src, tsx: true, foreign }), want = verdicts(base.checkSources({ cells: src, tsx: true, foreign }));
  expect(want.get("three")).toMatchObject({ status: "rejected" });
  expect(r.cells.map((c: Cell) => [c.name, c.status])).toEqual([["one", "unsupported"], ["three", "unsupported"], ["other", "ok"]]);
});

// a throws in mdStep outside mdCell: before its key, on a memo hit, after its value is kept. r reads a's value, rs a's
// state; neither may be checked against what a's step left behind
const STEP = `const a = () => { const forceCrash = 1; return state(forceCrash); };
const r = (a: number) => a + 1;
const rs = (a: State<number>) => action(() => a.set(2));
const c = () => 2;`;
const stepCrashed = (r: any, want: Map<string, unknown>) => {
  expect(r.cells.map((c: Cell) => [c.name, c.status])).toEqual([["a", "unsupported"], ["r", "blocked"], ["rs", "blocked"], ["c", "ok"]]);
  expect(r.cells[0].unsupported).toContainEqual({ rule: "unsupported", line: 1, msg: FORCED });
  expect(verdicts(r).get("c")).toEqual(want.get("c"));
};
const stepWant = verdicts(base.checkSources({ cells: STEP, tsx: true }));

test("a throw before a cell's key is made is that cell's", async () => {
  const D = await cellsWith({ mdDeclDiagsOf: () => (D: any, names: any) => { if (names.has("forceCrash")) throw new Error("forced throw"); return []; } });
  stepCrashed(D.checkSources({ cells: STEP, tsx: true }, { memo: () => null }), stepWant);
});

test("a throw after a cell's value is kept blocks its readers", async () => {
  // entries are not read again here, so the other cells' writes need not be real
  const W = await cellsWith({ mdWritesOf: () => (M: any, d: any) => { if (d.name === "a") throw new Error("forced throw"); return {}; } });
  stepCrashed(W.checkSources({ cells: STEP, tsx: true }, { memo: () => null }), stepWant);
});

test("a throw on a memo hit leaves the cell unsupported and gives it no entry", async () => {
  // a's restore throws after it puts back a's value, as a throw in mdShift would; the stand-in puts back only the value,
  // as no cell reads the others' other writes
  const H = await cellsWith({ mdRestore: (ss_SsMap: any) => (M: any, d: any, w: any) => {
    M.value = new ss_SsMap([...M.value, [d.name, w.value]]);
    if (d.name === "a") throw new Error("forced throw");
  } });
  const src = { cells: STEP, tsx: true }, one = H.checkRun(src, { memo: () => null });
  expect(one.result.ok).toBe(true);
  const two = H.checkRun(src, { memo: (n: string) => one.entries.get(n) ?? null });
  stepCrashed(two.result, stepWant);
  expect(two.entries.has("a")).toBe(false);
});

// a's step writes the tables, then throws. A write it made is one the whole step makes too, and each such write only
// adds problems for later cells, so they keep their verdicts. A write it did not make can let a later cell pass (below)
const LEFT: Record<string, { cells: string; tsx: boolean; outside?: { name: string; view?: boolean }[] }> = {
  // c's State on v must have the type a's has (viewTypes)
  view: { cells: "const a = (v: State<number>) => { const forceCrash = 1; return forceCrash; };\nconst c = (v: State<string>) => 2;", tsx: true, outside: [{ name: "v", view: true }] },
  // b reads the state cell a, so an action in c may not use b (refInner, stateful)
  state: { cells: "const a = () => { const forceCrash = 1; return state(forceCrash); };\nconst b = (a): number => a;\nconst c = (b: number) => action(() => b + 1);\nconst k = () => 3;", tsx: true },
  // a takes a function from another language, b passes it on, so c's state may not hold it (boundaries, fnFed)
  fn: { cells: "const a = (f: (x: number) => number) => { const forceCrash = 1; return f; };\nconst b = (a): ((x: number) => number) => a;\nconst c = (b: (x: number) => number) => state(b);\nconst k = () => 3;", tsx: true, outside: [{ name: "f" }] },
};
const sameButReaders = (r: any, S: any) => {
  const want = verdicts(base.checkSources(S));
  for (const c of r.cells as Cell[]) {
    if (c.name === "a") expect(c.unsupported).toContainEqual({ rule: "unsupported", line: 1, msg: FORCED });
    else if (c.name === "b") expect(c.status).toBe("blocked");
    else expect([c.name, verdicts(r).get(c.name)]).toEqual([c.name, want.get(c.name)]);
  }
};

test("what a step wrote before its throw changes no verdict but its readers'", async () => {
  // y's annotation throws after v's State wrote viewTypes; mdWritesOf throws after every write of the step
  const mid = { ...LEFT.view, cells: LEFT.view.cells.replace("(v: State<number>)", "(v: State<number>, y: Undeclared)"), outside: [{ name: "v", view: true }, { name: "y" }] };
  sameButReaders(C.checkSources(mid, { memo: () => null }), mid);
  const Late = await cellsWith({ mdWritesOf: () => (M: any, d: any) => { if (d.name === "a") throw new Error("forced throw"); return {}; } });
  for (const S of Object.values(LEFT)) sameButReaders(Late.checkSources(S, { memo: () => null }), S);
});

// a throw before a's tables are written: c may be ok where the check without the throw rejects it. a is not ok, so it
// does not run (S8.3); c runs alone on v, or is blocked through b on the page. Once a checks, c is checked again
test("what a step did not write before its throw lets no cell run against it", async () => {
  const Early = await cellsWith({ mdDeclDiagsOf: () => (D: any, names: any) => { if (names.has("forceCrash")) throw new Error("forced throw"); return []; } });
  const page = (r: any) => [...Early.tcCellStates({ cells: r.cells, facts: new Map([...r.facts.values()].map((f: any) => [f.name, f])), unparsed: null })].map(([n, s]: any) => [n, s.state]);
  for (const [n, S] of Object.entries(LEFT)) {
    const one = Early.checkRun(S, { memo: () => null }), c = (r: any) => r.cells.find((x: Cell) => x.name === "c").status;
    expect([n, c(base.checkSources(S)), c(one.result)]).toEqual([n, "rejected", "ok"]);
    expect([n, page(one.result)]).toEqual([n, n === "view" ? [["a", "rejected"], ["c", "ok"]] : [["a", "rejected"], ["b", "blocked"], ["c", "blocked"], ["k", "ok"]]]);
    expect([n, c(base.checkRun(S, { memo: (x: string) => one.entries.get(x) ?? null }).result)]).toEqual([n, "rejected"]);
  }
});

test("a report of the registry before a throw stays with that cell", () => {
  // x's annotation reports, y's throws; both are converted in a's injection, outside mdRunChecks' try
  const S = { cells: "const a = (x: Map<string>, y: Undeclared): number => 1;\nconst c = () => 2;\nconst d = (z: Map<string, number>): number => 1;", tsx: true, outside: [{ name: "x" }, { name: "y" }, { name: "z" }] };
  const r = C.checkSources(S), want = verdicts(base.checkSources(S));
  expect([r.cells[0].status, r.cells[0].errors, r.cells[0].unsupported.map((u: Item) => u.msg)]).toEqual(["unsupported", [], [FORCED]]);
  for (const n of ["c", "d"]) expect([n, verdicts(r).get(n)]).toEqual([n, want.get(n)]);
});
