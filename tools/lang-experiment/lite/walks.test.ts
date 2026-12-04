// Unit tests for the checker's walks over a recursive alias (holdsWith, owIter, ixHidden, Registry.sub): what
// each finds, and the work it does, counted as calls of the registry cell rgExpand (registry.ts's Registry.expand until
// 2026-11-22). Run: bun lite/walks.test.ts
import type { Sources } from "./page-types.ts";
import type { Ty } from "./page-types.ts";
import { cells as rtCells } from "./rt.ts";
const { runCheck, mdRegistry, rgRecord: RG, parseTree, holdsWith, named, UNKNOWN, ixHidden, heldIn, HELD, owIter, mdCheckSources } = await rtCells();

let pass = 0, fail = 0;
const ok = (name: string, cond: boolean, detail: unknown = "") => {
  if (cond) { pass++; console.log(`pass ${name}`); } else { fail++; console.log(`FAIL ${name}: ${JSON.stringify(detail)}`); }
};
let expansions = 0;
const COUNTED = { ...RG, rgExpand: (...a: Parameters<typeof RG.rgExpand>) => { expansions++; return RG.rgExpand(...a); } };
const checkSources = (src: Sources) => runCheck(mdCheckSources, src, {}, COUNTED).result;
const counted = <V>(f: () => V): [V, number] => { expansions = 0; const v = f(); return [v, expansions]; };

// Node: a union of 122 records (as many as the AST types), each holding Node four times
const N = 122;
const TYPES = [
  `type Node = ${Array.from({ length: N }, (_, i) => `R${i}`).join(" | ")};`,
  ...Array.from({ length: N }, (_, i) => `type R${i} = { readonly type: "R${i}"; readonly start: number; readonly a: Node | null; readonly b: readonly Node[]; readonly c: Node | null; readonly d: readonly (Node | null)[] };`),
  `type L1 = { readonly next: L2 | null; readonly on: Listener | null };`,
  `type L2 = { readonly back: L1; readonly v: number };`,
  `type B = { readonly x: { readonly y: Iterable<number> } };`,
  `type T10 = { readonly a: readonly B[][][][][][][][][][]; readonly b: B };`,
  `type HA = { readonly kids: readonly HA[]; readonly u: Action<[]> };`,
  `type HU = { readonly kids: readonly HU[]; readonly u: unknown };`,
  `type Deep13 = Listener[][][][][][][][][][][][][];`,
  `type MS = Mut<number[]> | number;`,
].join("\n");
// the registry a check of these declarations uses, and the record of its methods the cells take
const G = mdRegistry(true, null, COUNTED);
const parsed = parseTree(TYPES + "\nconst z = (): number => 1;", false);
if (!parsed.ok) throw new Error(parsed.message);
G.loadUser(parsed.ast, false, []);
const reg = G.R;
const R = reg.core();
const hidden = (s: Ty, t: Ty) => ixHidden({ R, opaque: null, find: (x: Ty) => heldIn(R, x, HELD.action) }, s, t, 0);
const holds = holdsWith(reg.ops);
const T = (n: string) => named(n);

{
  const [w, n] = counted(() => holds(T("Node"), ["Listener"]));
  ok(`holds(Node, [Listener]): null, ${n} expansions (at most 1000)`, w === null && n <= 1000, { w, n });
  const [w2] = counted(() => holds(T("L2"), ["Listener"]));
  ok("holds finds a Listener inside a cycle", w2 === "Listener", w2);
  const [w3] = counted(() => holds(T("Deep13"), ["Listener"]));
  // 1b (2026-12-02): no depth limit short of TY_DEEP (200); before, a Listener 13 arrays deep was not found
  ok("holds finds a Listener 13 arrays deep", w3 === "Listener", w3);
}
{
  const [w, n] = counted(() => owIter(R, T("Node")));
  ok(`owIter(Node): null, ${n} expansions (at most 1000)`, w === null && n <= 1000, { w, n });
  const [w2] = counted(() => owIter(R, T("T10")));
  ok("owIter finds an alias walked shallow after it was cut off deep", w2 === "Iterable<number>", w2);
}
{
  const [w, n] = counted(() => hidden(T("Node"), T("Node")));
  ok(`hidden(Node, Node): null, ${n} expansions (at most 1000)`, w === null && n <= 1000, { w, n });
  const [w2] = counted(() => hidden(T("HA"), T("HU")));
  ok("hidden finds an Action under a recursive type's unknown", w2 === "Action<[]>", w2);
  const [w3] = counted(() => hidden(T("HA"), UNKNOWN));
  ok("hidden finds an Action given unknown", w3 === "Action<[]>", w3);
}
{
  const orNull = (t: Ty): Ty => ({ k: "union", ts: [t, { k: "null" }] });
  const [w, n] = counted(() => reg.sub(T("Node"), orNull(T("Node"))));
  ok(`sub(Node, Node | null): true, ${n} expansions (at most 500)`, w && n <= 500, { w, n });
  const [w2, n2] = counted(() => reg.sub(T("R7"), T("Node")));
  ok(`sub(R7, Node): true, ${n2} expansions (at most 10)`, w2 && n2 <= 10, { w2, n2 });
  // sub unwraps a Mut member before it scans the union, so this is false, as before the fast path
  ok("sub(MS, MS | null) with MS = Mut<number[]> | number: false", !reg.sub(T("MS"), orNull(T("MS"))));
}
{
  // a cell that captures a Node in a callback, and one that passes a narrowed Node | null on; before the walks were
  // bounded, checking these took 18071772 and 15913355 expansions (0.9 s and 3.4 s)
  const cells = [
    "const g = () => (ns: readonly Node[], a: Node): Node | undefined => ns.find((x) => x.start > a.start);",
    "const h = () => (x: Node): number => x.start;\nconst g = (h: (x: Node) => number) => (n: R1): number => { const x = n.a; return x !== null ? h(x) : 0; };",
  ];
  for (const c of cells) {
    const [r, n] = counted(() => checkSources({ cells: TYPES + "\n" + c, tsx: false }));
    const g = r.cells.find((x) => x.name === "g");
    ok(`checkSources of a cell over Node: g ok, ${n} expansions (at most 100000)`, g?.status === "ok" && n <= 100000, { status: g?.status, n });
  }
}

// 1b (2026-12-02): each rule its walk serves rejects a program with an alias chain longer than the walk's old depth
// limit (10 or 12, where it answered "none"), as it rejects the same program with a chain of 1 (control, deep)
{
  const chain = (base: string, n: number) => Array.from({ length: n + 1 }, (_, i) => `type A${i} = ${i === 0 ? base : `A${i - 1}`};`).join("\n");
  const arr = (t: string, n: number) => { for (let i = 0; i < n; i++) t = `readonly (${t})[]`; return t; };
  const S = "const s = (): StateCell<number> => state(0);\nconst a = (s: State<number>) => action((v: number) => s.set(v));";
  const rulesOf = (src: string, cell: string) => { const c = checkSources({ cells: src, tsx: true }).cells.find((x: any) => x.name === cell); return [...(c?.errors ?? []), ...(c?.unsupported ?? [])].map((e: any) => e.rule); };
  const cases: [string, string, string, (n: number) => string][] = [
    ["cloneProblem", "type", "c", (n) => `${chain("() => number", n)}\nconst v = (): A${n} => () => 1;\nconst c = (v: A${n}) => structuredClone(v);`],
    ["admitsUndefined", "state-undefined", "s", (n) => `${chain("number | undefined", n)}\nconst s = (): StateCell<A${n}> => state<A${n}>(undefined);`],
    ["holds", "state-in-state", "s", (n) => `${chain("State<number>", n)}\nconst a = (): StateCell<number> => state(0);\nconst s = (a: State<number>): StateCell<readonly A${n}[]> => state<readonly A${n}[]>([a]);`],
    ["owIter", "iterator-capture", "g", (n) => `${chain("Iterable<number>", n)}\nconst g = () => { const it: A${n} = [1, 2].values(); return () => it; };`],
    ["owPromiseIn", "mut-capture", "g", (n) => `${chain("Promise<number>", n)}\nconst g = () => { const p: A${n} = Promise.resolve(1); return () => p; };`],
    ["owTypedIn", "mut-capture", "g", (n) => `${chain("Uint8Array", n)}\nconst g = () => (t: A${n}) => () => t[0];`],
    ["ixHeldIn", "action-pass", "hold", (n) => `${chain("Action<[number]>", n)}\n${S}\nconst hold = (a: Action<[number]>) => { const box: A${n} = a; return JSON.stringify(box); };`],
    ["ixHidden", "action-pass", "hold", (n) => `${S}\nconst hold = (a: Action<[number]>): ${arr("unknown", n)} => { const box: ${arr("Action<[number]>", n)} = ${"[".repeat(n)}a${"]".repeat(n)}; return box; };`],
    ["ixPromiseIn", "action-async", "a", (n) => `${Array.from({ length: n + 1 }, (_, i) => `type P${i} = ${i === 0 ? "object" : `readonly P${i - 1}[]`};`).join("\n")}\nconst s = (): StateCell<number> => state(0);\nconst a = (s: State<number>) => action((v: number): P${n} => { const o: object = { v }; return ${"[".repeat(n)}o${"]".repeat(n)}; });`],
  ];
  for (const [walk, rule, cell, src] of cases) {
    const control = rulesOf(src(1), cell), deep = rulesOf(src(14), cell);
    ok(`${walk}: [${rule}] with a chain of 1 and of 14`, control.includes(rule) && deep.includes(rule), { control, deep });
  }
}

// one walk (2026-12-02): each part tyFind added to a walk (control: a part the walk took before; new: the added part),
// and the cap of a walk that had a smaller one (a chain of 1 and of 14)
{
  const chain = (base: string, n: number) => Array.from({ length: n + 1 }, (_, i) => `type A${i} = ${i === 0 ? base : `A${i - 1}`};`).join("\n");
  const cellOf = (src: string, cell: string) => checkSources({ cells: src, tsx: true }).cells.find((x: any) => x.name === cell);
  const finds = (src: string, cell: string, rule: string) => { const c = cellOf(src, cell); return rule === "blocked" ? (c?.blockedBy ?? []).length > 0 : [...(c?.errors ?? []), ...(c?.unsupported ?? [])].some((e: any) => e.rule === rule); };
  const S = "const a = (): StateCell<number> => state(0);\nconst s = (a: State<number>): StateCell<{ f: ";
  const cases: [string, string, string, string, string][] = [
    ["cloneProblem: a construct signature", "type", "c", "type F = { (): number };\nconst v = (): F => () => 1;\nconst c = (v: F) => structuredClone(v);", "class K {}\ntype F = { new (): K };\nconst v = (): F => K;\nconst c = (v: F) => structuredClone(v);"],
    ["jsonGap: past 10 aliases", "type", "c", `${chain("() => number", 1)}\nconst v = (): A1 => () => 1;\nconst c = (v: A1) => JSON.stringify(v);`, `${chain("() => number", 14)}\nconst v = (): A14 => () => 1;\nconst c = (v: A14) => JSON.stringify(v);`],
    ["hasErr: an index signature", "blocked", "c", "const v = (): { a: Nope } | null => null;\nconst c = (v) => 1;", "const v = (): { [k: string]: Nope } => ({});\nconst c = (v) => 1;"],
    ["hasErr: a rest parameter", "blocked", "c", "const v = (): (x: Nope) => void => (x) => {};\nconst c = (v) => 1;", "const v = (): (...xs: Nope[]) => void => (...xs) => {};\nconst c = (v) => 1;"],
    ["hasErr: inside an alias", "blocked", "c", "const v = (): { a: Nope } | null => null;\nconst c = (v) => 1;", "type B = { a: Nope };\nconst v = (): B | null => null;\nconst c = (v) => 1;"],
    ["hasErr: past 8 levels", "blocked", "c", "const v = (): Nope[][][] => [];\nconst c = (v) => 1;", `const v = (): Nope${"[]".repeat(12)} => [];\nconst c = (v) => 1;`],
    ["holds: a rest parameter", "state-in-state", "s", `${S}(x: State<number>) => void } | null> => state(null);`, `${S}(...x: State<number>[]) => void } | null> => state(null);`],
    // S5.8: a Mut 13 generic expansions down (control), and a generic alias that grows past TY_DEEP (it holds one)
    ["owMutDeep: a growing generic alias", "mut-capture", "a", `type N<T> = { readonly n: T };\nconst a = () => (p: ${"N<".repeat(13)}Mut<number[]>${">".repeat(13)}) => () => p.n;`, "type L<T> = { readonly n: L<readonly T[]> | null };\nconst a = () => (p: L<number>) => () => p.n;"],
  ];
  for (const [name, rule, cell, control, added] of cases)
    ok(`${name}: [${rule}] on the control and on the added part`, finds(control, cell, rule) && finds(added, cell, rule), { control: cellOf(control, cell), added: cellOf(added, cell) });
}

// typekey (2026-12-02): typeKey has no cut, so two types that differ only past 200 levels keep two keys: a union keeps
// both, and sub does not take one pair for another (control 3 levels, deep 202)
{
  const arr = (leaf: string, n: number) => { for (let i = 0; i < n; i++) leaf = `readonly (${leaf})[]`; return leaf; };
  const rulesOf = (src: string) => { const c = checkSources({ cells: src, tsx: true }).cells.find((x: any) => x.name === "c"); return (c?.errors ?? []).map((e: any) => e.rule); };
  const cases: [string, (n: number) => string][] = [
    ["union keeps a member", (n) => `const c = () => { const g = (x: ${arr("number", n)} | ${arr("string", n)}): ${arr("number", n)} => x; return 1; };`],
    ["sub takes no pair for another", (n) => `type A<T> = { readonly v: T };\nconst c = () => { const g = (x: { p: A<${arr("1", n)}>; q: A<${arr("number", n)}> }): { p: A<${arr("number", n)}>; q: A<${arr("string", n)}> } => x; return 1; };`],
  ];
  for (const [name, src] of cases) {
    const control = rulesOf(src(3)), deep = rulesOf(src(202));
    ok(`typeKey: ${name}: [type] at 3 and at 202 levels`, control.includes("type") && deep.includes("type"), { control, deep });
  }
}

console.log(`${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
