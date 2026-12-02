// bun test lite/engine.test.ts: instances of a module in an engine (stage 2 of .design/engines.md, checker side, a
// prototype). A cell takes `engine: Engine` and `x: Variable<T>` (a handle to the cell x, not its values) and calls
// workerEngine.instantiate("<module>", { name: x }); the result is the record of that module's ok cells, read only as the
// first argument of on(...). The module's record (moduleRecordOf) is made from its latest check, as stage 1's imports.
import { test, expect } from "bun:test";
import { cells, cellsWith } from "./rt.ts";
const C = await cells();
// stage 4's rule: instantiate rejects a module with any reason not to move (stage 5 judges each observed cell)

const checked = (cells: string) => C.checkSources({ cells, tsx: true });
// a module's record: its check, its JavaScript cells {name, inputs, vouched}, its imports {local, from: record, cell}
const recordOf = (name: string, r: any, shell: any[] = [], imports: any[] = []) => {
  const inputs = new Map([...r.facts.values()].map((f: any) => [f.name, f.params.map((p: any) => p.name)]));
  return C.moduleRecordOf(name, r.exports.types, r.exports.decls, inputs, shell, imports);
};
// the engines are cells of the runtime module, of type Engine (Tom 2026-11-29: not a capability); a page imports them
const RTM = "@tomlarkworthy/soundscript-runtime";
const ENGINE_T = C.checkSources({ cells: "const f = () => (e: Engine): Engine => e;", tsx: true }).exports.types.get("f").t.ret;
const engineImp = (cell: string) => C.importOf(RTM, cell, "ok", ENGINE_T, new Map());
const RT_REC = { name: RTM, key: "rt", cells: [engineImp("hereEngine"), engineImp("workerEngine")], move: [], moveOf: [], dom: [], gen: [] };
const ENGINES = ["hereEngine", "workerEngine"].map((n) => ({ name: n, imp: engineImp(n) }));
const consumerWith = (CC: any, cells: string, mods: any[], opts: any = {}) => CC.checkRun({ cells, tsx: true, outside: [...ENGINES, ...mods.map((m) => ({ name: m.name, mod: m }))] }, opts);
const consumer = (cells: string, mods: any[], opts: any = {}) => C.checkRun({ cells, tsx: true, outside: [...ENGINES, ...mods.map((m) => ({ name: m.name, mod: m }))] }, opts);
const cellOf = (r: any, n: string) => r.result.cells.find((c: any) => c.name === n);
const rulesOf = (r: any, n: string) => [...cellOf(r, n).errors, ...cellOf(r, n).unsupported].map((e: any) => e.rule);

// the lint shape: a small module that takes a request and replies, with a function from the checker module
const CHECKER = checked("const measure = () => (s: string): number => s.length;");
const LINT_SRC = `type Req = { readonly text: string };
type Reply = { readonly count: number };
const lintRequest = (): Req => ({ text: "" });
const lintReply = (lintRequest: Req, measure: (s: string) => number): Reply => ({ count: measure(lintRequest.text) });`;
const checkerRec = recordOf("@me/checker", CHECKER);
// the checker with measure reading the JavaScript cell dom
const CHECKED_DOM = checked("const measure = (dom) => (s: string): number => s.length;");
// stage 4's builtins: none
const W2 = await cellsWith({ VOUCHED_BUILTINS: () => [] });
const lintRecWith = (CC: any, src: string, extra: any) => {
  const r = CC.checkSources({ cells: src, tsx: true, outside: [{ name: "measure", imp: CC.importOf("@me/checker", "measure", "ok", CHECKER.exports.types.get("measure").t, CHECKER.exports.decls) }] });
  const inputs = new Map([...r.facts.values()].map((f: any) => [f.name, f.params.map((p: any) => p.name)]));
  return CC.moduleRecordOf("@me/lint", r.exports.types, r.exports.decls, inputs, extra.shell ?? [], extra.imports ?? []);
};
const lintRec = (src = LINT_SRC, extra: any = {}) => {
  // a JavaScript cell of the module is a name of it the check reads as a value from another language
  const r = C.checkSources({ cells: src, tsx: true, outside: [...(extra.shell ?? []).map((j: any) => ({ name: j.name, view: false })), { name: "measure", imp: C.importOf("@me/checker", "measure", "ok", CHECKER.exports.types.get("measure").t, CHECKER.exports.decls) }] });
  return recordOf("@me/lint", r, extra.shell ?? [], extra.imports ?? [{ local: "measure", from: checkerRec, cell: "measure" }]);
};
const PAGE = `const ask = (): Req => ({ text: "a b" });
const lint = (workerEngine, ask: Variable<Req>) => workerEngine.instantiate("@me/lint", { lintRequest: ask });
const seen = (): StateCell<readonly Reply[]> => state<readonly Reply[]>([]);
const add = (seen: State<readonly Reply[]>) => action((r: Reply) => seen.update((l) => [...l, r]));
const showLint = (lint, add: Action<[Reply]>) => on(lint.lintReply, add);`;

test("the lint shape checks: an instance of a module that imports the checker, observed with on(...)", () => {
  const L = lintRec();
  expect(L.move).toEqual([]);
  const r = consumer(PAGE, [L]);
  for (const n of ["ask", "lint", "seen", "add", "showLint"]) expect([n, cellOf(r, n).status, rulesOf(r, n)]).toEqual([n, "ok", []]);
  expect(cellOf(r, "showLint").value).toBe("Listener");
});
test("Variable<T>: a handle to a cell of this module whose type is assignable to T; [inject-variable] otherwise", () => {
  const base = "type Req = { readonly text: string };\nconst ask = (): Req => ({ text: \"\" });\n";
  expect(rulesOf(consumer(base + "const k = (ask: Variable<Req>) => 1;", []), "k")).toEqual([]);
  expect(rulesOf(consumer(base + "const k = (ask: Variable<number>) => 1;", []), "k")).toEqual(["inject-variable"]);
  expect(rulesOf(consumer(base + "const k = (gone: Variable<number>) => 1;", []), "k")).toEqual(["inject-variable"]);
  expect(rulesOf(consumer(base + "const k = (now: Variable<number>) => 1;", []), "k")).toEqual(["inject-variable"]);
  // a handle has no members and is not its cell's value
  expect(rulesOf(consumer(base + "const k = (ask: Variable<Req>) => ask.text;", []), "k")).toEqual(["type"]);
  expect(rulesOf(consumer(base + "const k = (ask: Variable<Req>): Req => ask;", []), "k")).not.toEqual([]);
});
test("[engine-module]: the module is a string literal naming a checked module", () => {
  const L = lintRec();
  const call = (arg: string) => consumer(`const lint = (workerEngine) => workerEngine.instantiate(${arg});`, [L]);
  expect(rulesOf(call(`"@me/lint"`), "lint")).toEqual([]);
  expect(rulesOf(call(`"@me/none"`), "lint")).toEqual(["engine-module"]);
  expect(rulesOf(call("`@me/lint`"), "lint")).toEqual(["engine-module"]);
  expect(rulesOf(consumer(`const m = () => "@me/lint";\nconst lint = (workerEngine, m: string) => workerEngine.instantiate(m);`, [L]), "lint")).toEqual(["engine-module"]);
});
test("[engine-inject]: an injected name is a cell of the module, given a Variable whose type fits", () => {
  const L = lintRec();
  const page = (decl: string, obj: string) => consumer(`${decl}\nconst lint = (workerEngine, x: Variable<${decl.includes("number") ? "number" : "Req"}>) => workerEngine.instantiate("@me/lint", ${obj});`, [L]);
  expect(rulesOf(page(`const x = (): Req => ({ text: "" });`, "{ lintRequest: x }"), "lint")).toEqual([]);
  expect(rulesOf(page(`const x = (): Req => ({ text: "" });`, "{ nothing: x }"), "lint")).toEqual(["engine-inject"]);
  expect(rulesOf(page(`const x = (): number => 1;`, "{ lintRequest: x }"), "lint")).toEqual(["engine-inject"]);
  // a value, not a live edge
  expect(rulesOf(consumer(`const lint = (workerEngine) => workerEngine.instantiate("@me/lint", { lintRequest: { text: "" } });`, [L]), "lint")).toEqual(["engine-inject"]);
  expect(rulesOf(page(`const x = (): Req => ({ text: "" });`, "x"), "lint")).toEqual(["engine-inject"]);
});
test("[engine-member]: a member of an instance is read only as the first argument of on(...)", () => {
  const L = lintRec();
  const head = `const lint = (workerEngine) => workerEngine.instantiate("@me/lint");\n`;
  const at = (body: string) => rulesOf(consumer(head + `const use = (lint) => ${body};`, [L]), "use");
  expect(at("lint.lintReply")).toEqual(["engine-member"]);
  expect(at(`lint["lintReply"]`)).not.toEqual([]);
  expect(at("(() => { const { lintReply } = lint; return 1; })()")).not.toEqual([]);
  expect(at("({ ...lint })")).not.toEqual([]);
  expect(at("((i) => i.lintReply)(lint)")).not.toEqual([]);
  // a member that is no cell of the module, or a cell that is not ok there
  const page = (m: string) => consumer(`const lint = (workerEngine) => workerEngine.instantiate("@me/lint");\nconst seen = (): StateCell<readonly Reply[]> => state<readonly Reply[]>([]);\nconst add = (seen: State<readonly Reply[]>) => action((r: Reply) => seen.update((l) => [...l, r]));\nconst show = (lint, add: Action<[Reply]>) => on(lint.${m}, add);`, [L]);
  expect(rulesOf(page("lintReply"), "show")).toEqual([]);
  expect(rulesOf(page("nothing"), "show")).toEqual(["engine-member"]);
  expect(rulesOf(page("lintRequest"), "show")).toEqual(["type"]);
});
test("on(instance.cell, action) is a Listener: the action takes the cell's type, and S7.3 placement holds", () => {
  const L = lintRec();
  const head = `const lint = (workerEngine) => workerEngine.instantiate("@me/lint");\nconst bad = () => action((x: number) => {});\nconst seen = (): StateCell<readonly Reply[]> => state<readonly Reply[]>([]);\nconst add = (seen: State<readonly Reply[]>) => action((r: Reply) => seen.update((l) => [...l, r]));\n`;
  expect(rulesOf(consumer(head + "const s = (lint, bad: Action<[number]>) => on(lint.lintReply, bad);", [L]), "s")).toEqual(["type"]);
  expect(new Set(rulesOf(consumer(head + "const s = (lint, add: Action<[Reply]>) => [on(lint.lintReply, add)];", [L]), "s"))).toEqual(new Set(["listener-placement"]));
});
test("[engine-move]: a module that cannot move, and an observed output a DOM cell reaches", () => {
  const page = (L: any, m = "lintReply", CC: any = C) => consumerWith(CC, `const lint = (workerEngine) => workerEngine.instantiate("@me/lint");\nconst seen = (): StateCell<readonly Reply[]> => state<readonly Reply[]>([]);\nconst add = (seen: State<readonly Reply[]>) => action((r: Reply) => seen.update((l) => [...l, r]));\nconst show = (lint, add: Action<[Reply]>) => on(lint.${m}, add);`, [L]);
  // a JavaScript cell that is not vouched for, in the module or in its import closure
  const js = lintRec(LINT_SRC, { shell: [{ name: "acorn", inputs: [], vouched: false }] });
  expect(js.move.join()).toContain("acorn");
  // lintReply does not reach acorn, so neither call is rejected; an observed cell that reaches it is
  expect([rulesOf(page(js), "lint"), rulesOf(page(js), "show")]).toEqual([[], []]);
  const reaches = lintRec(LINT_SRC.replace("const lintReply = (lintRequest: Req,", "const lintReply = (lintRequest: Req, acorn: number,"), { shell: [{ name: "acorn", inputs: [], vouched: false }] });
  expect(reaches.moveOf).toEqual([["acorn", ["acorn is a JavaScript cell that is not vouched for"]], ["lintReply", ["acorn is a JavaScript cell that is not vouched for"]]]);
  expect([rulesOf(page(reaches), "lint"), rulesOf(page(reaches), "show")]).toEqual([[], ["engine-move"]]);
  expect([...cellOf(page(reaches), "show").errors, ...cellOf(page(reaches), "show").unsupported][0]).toMatchObject({ rule: "engine-move" });
  expect(JSON.stringify(cellOf(page(reaches), "show").errors)).toContain("lintReply of @me/lint cannot run in another engine: acorn is a JavaScript cell");
  const vouched = lintRec(LINT_SRC, { shell: [{ name: "acorn", inputs: ["lintRequest"], vouched: true }] });
  expect(vouched.move).toEqual([]);
  const vouchedBad = lintRec(LINT_SRC, { shell: [{ name: "acorn", inputs: ["window"], vouched: true }] });
  expect(vouchedBad.move.join()).toContain("window");
  // the builtins every engine has; a DOM builtin always blocks; globalThis is not on the list
  const okB = lintRec(LINT_SRC, { shell: [{ name: "acorn", inputs: ["structuredClone", "Response", "DecompressionStream", "Event", "EventTarget", "FileAttachment"], vouched: true }] });
  expect(okB.move).toEqual([]);
  for (const b of ["document", "md", "htl", "Inputs", "HTMLElement", "globalThis"]) expect(lintRec(LINT_SRC, { shell: [{ name: "acorn", inputs: [b], vouched: true }] }).move.join()).toContain("takes " + b);
  const W0 = lintRecWith(W2, LINT_SRC, { shell: [{ name: "acorn", inputs: ["structuredClone"], vouched: true }] });
  expect(W0.move.join()).toContain("takes structuredClone");
  const deep = recordOf("@me/checker", CHECKER, [{ name: "dom", inputs: [], vouched: false }]);
  expect(lintRec(LINT_SRC, { imports: [{ local: "measure", from: deep, cell: "measure" }] }).move.join()).toContain("@me/checker");
  // per cell, through an import: only when the imported cell reaches the blocking one
  expect(lintRec(LINT_SRC, { imports: [{ local: "measure", from: deep, cell: "measure" }] }).moveOf).toEqual([]);
  const deepR = recordOf("@me/checker", CHECKED_DOM, [{ name: "dom", inputs: [], vouched: false }]);
  expect(lintRec(LINT_SRC, { imports: [{ local: "measure", from: deepR, cell: "measure" }] }).moveOf).toEqual([["lintReply", ["@me/checker: dom is a JavaScript cell that is not vouched for"]]]);
  // state cells move: each instance has its own
  expect(lintRec(LINT_SRC + "\nconst st = (): StateCell<number> => state(0);").move).toEqual([]);
  // a DOM cell (its value holds an Elem) that reaches the observed output
  const dom = lintRec(LINT_SRC.replace("const lintReply = (lintRequest: Req,", "const view = () => <p>a</p>;\nconst lintReply = (lintRequest: Req, view: Elem,"));
  expect(dom.dom).toContain("lintReply");
  expect(rulesOf(page(dom), "show")).toEqual(["engine-move"]);
  // control: the same DOM cell that reaches no observed output
  const lazy = lintRec(LINT_SRC + "\nconst view = () => <p>a</p>;");
  expect(rulesOf(page(lazy), "show")).toEqual([]);
});
test("[compile-boundary]: an injected input and an observed output of an instance have a copyable type", () => {
  const src = `type Req = { readonly text: string };
type Reply = { readonly f: (n: number) => number };
const lintRequest = (): Req => ({ text: "" });
const lintReply = (lintRequest: Req): Reply => ({ f: (n: number) => n });
const fnIn = (): ((n: number) => number) => (n: number) => n;`;
  const L = recordOf("@me/lint", checked(src));
  const head = `const lint = (workerEngine) => workerEngine.instantiate("@me/lint");\nconst add = () => action((x: Reply) => {});\n`;
  expect(rulesOf(consumer(head + "const s = (lint, add: Action<[Reply]>) => on(lint.lintReply, add);", [L]), "s")).toEqual(["compile-boundary"]);
  const inj = consumer(`const g = () => (n: number) => n;\nconst lint = (workerEngine, g: Variable<(n: number) => number>) => workerEngine.instantiate("@me/lint", { fnIn: g });`, [L]);
  expect(rulesOf(inj, "lint")).toEqual(["compile-boundary"]);
});
// 1b (2026-12-02): a member past uncloneable's old depth limit, a record's index signature (of a function, of a State)
// and a name structuredClone does not copy (URL) do not cross, as the same member with a named property does not
test("[compile-boundary]: past 8 aliases, an index signature, a URL", () => {
  const head = `const inst = (workerEngine) => workerEngine.instantiate("@me/x");\nconst add = () => action((v: unknown) => {});\nconst ln = (inst, add: Action<[unknown]>) => on(inst.x, add);`;
  const rules = (src: string) => rulesOf(consumer(head, [recordOf("@me/x", checked(src))]), "ln");
  const chain = (n: number) => Array.from({ length: n + 1 }, (_, i) => `type A${i} = ${i === 0 ? "() => number" : `A${i - 1}`};`).join("\n");
  for (const n of [1, 10]) expect(rules(`${chain(n)}\nconst x = (): A${n} => () => 1;`)).toEqual(["compile-boundary"]);
  expect(rules("type R = { readonly f: () => number };\nconst x = (): R => ({ f: () => 1 });")).toEqual(["compile-boundary"]);
  expect(rules("type R = { readonly [k: string]: () => number };\nconst x = (): R => ({ f: () => 1 });")).toEqual(["compile-boundary"]);
  expect(rules("const c = (): StateCell<number> => state(0);\nconst x = (c: State<number>): { readonly [k: string]: State<number> } => ({ c });")).toEqual(["compile-boundary"]);
  expect(rules("const x = (): URL => new URL(\"https://a.b\");")).toEqual(["compile-boundary"]);
  expect(rules("const x = (): { readonly [k: string]: number } => ({ a: 1 });")).toEqual([]);
});
test("an Instance goes into no memo and no state cell", () => {
  const L = lintRec();
  const head = `const lint = (workerEngine) => workerEngine.instantiate("@me/lint");\n`;
  expect(rulesOf(consumer(head + "const keep = (lint) => [lint];", [L]), "keep")).toEqual([]);
  expect(rulesOf(consumer(head + "const m = (lint) => memo((x: number) => lint);", [L]), "m")).toEqual(["memo-pure", "memo-pure"]);
  // a state cell may not hold an instance (Tom 2026-11-29: reject for now)
  expect(rulesOf(consumer(head + "const st = (lint) => state(lint);", [L]), "st")).toEqual(["engine-state"]);
});
test("the instantiating cell is checked again when the module's record changes, and keeps its result otherwise", () => {
  const memo = new Map<string, any>();
  const run = (L: any, seen: string[]) => { const r = consumer(PAGE, [L], { memo: (n: string) => memo.get(n) ?? null, onCell: () => seen.push("x") }); for (const [k, e] of r.entries) memo.set(k, e); return r; };
  const s0: string[] = [], s1: string[] = [], s2: string[] = [], s3: string[] = [], s4: string[] = [];
  run(lintRec(), s0);
  const same = run(lintRec(), s1);
  const added = run(lintRec(LINT_SRC + "\nconst extra = () => 1;"), s2);
  const retyped = run(lintRec(LINT_SRC.replace("readonly count: number", "readonly count: number; readonly at?: number")), s3);
  const reply = LINT_SRC.split("\n").find((l) => l.startsWith("const lintReply")) ?? "";
  const gone = run(lintRec(LINT_SRC.replace(reply, "")), s4);
  expect([s0.length, s1.length]).toEqual([5, 0]);
  expect(cellOf(same, "showLint").status).toBe("ok");
  // a cell added to the module: the instantiating cell, and the cells that read its type, are checked again
  expect(s2.length).toBeGreaterThan(0);
  expect(cellOf(added, "showLint").status).toBe("ok");
  expect(s3.length).toBeGreaterThan(0);
  expect([cellOf(retyped, "showLint").status, rulesOf(retyped, "showLint"), cellOf(retyped, "add").status, rulesOf(retyped, "add")]).toEqual(["ok", [], "ok", []]);
  // the cell removed: its type declaration goes too, so Reply is unknown here as well
  expect(rulesOf(gone, "showLint")).toEqual(["unknown-type", "engine-member"]);
});
test("an Engine has no member but instantiate; a module type of the instance's module clashes with one of this module", () => {
  const L = lintRec();
  expect(rulesOf(consumer("const e = (workerEngine) => workerEngine.other;", [L]), "e")).toEqual(["type"]);
  const r = consumer(`type Reply = string;\nconst lint = (workerEngine) => workerEngine.instantiate("@me/lint");`, [L]);
  expect(rulesOf(r, "lint")).toEqual(["import-type-clash"]);
});
test("a cell of the module that is not ok: [engine-inject] as an input, [engine-member] when observed", () => {
  const L = lintRec(LINT_SRC + `\nconst broken = (): number => "a";`);
  const inj = consumer(`const x = (): number => 1;\nconst lint = (workerEngine, x: Variable<number>) => workerEngine.instantiate("@me/lint", { broken: x });`, [L]);
  expect(rulesOf(inj, "lint")).toEqual(["engine-inject"]);
  const obs = consumer(`const lint = (workerEngine) => workerEngine.instantiate("@me/lint");\nconst add = () => action((n: number) => {});\nconst show = (lint, add: Action<[number]>) => on(lint.broken, add);`, [L]);
  expect(rulesOf(obs, "show")).toEqual(["engine-member"]);
});
test("an Engine is a value of a cell: imported, chosen by a cell, and engine is an ordinary name", () => {
  const L = lintRec();
  // a cell chooses between the two engines; the call is by type, on a parameter of type Engine
  const pick = consumer(`const flag = (): boolean => true;
const chosen = (hereEngine, workerEngine, flag: boolean): Engine => (flag ? workerEngine : hereEngine);
const lint = (chosen) => chosen.instantiate("@me/lint");`, [L]);
  for (const n of ["chosen", "lint"]) expect([n, rulesOf(pick, n)]).toEqual([n, []]);
  // engine is not reserved
  expect(rulesOf(consumer("const engine = (): number => 1;\nconst k = (engine: number) => engine + 1;", []), "k")).toEqual([]);
  // control: .instantiate on a value that is not an Engine is an ordinary call, with no engine rule
  expect(rulesOf(consumer("const o = () => ({ instantiate: (s: string): number => s.length });\nconst k = (o) => o.instantiate(\"@me/none\");", []), "k")).toEqual([]);
});
test("[engine-move]: a module that takes an Engine does not move", () => {
  const src = LINT_SRC + "\nconst takes = (workerEngine): number => 1;";
  const r = C.checkSources({ cells: src, tsx: true, outside: [{ name: "measure", imp: C.importOf("@me/checker", "measure", "ok", CHECKER.exports.types.get("measure").t, CHECKER.exports.decls) }, ENGINES[1]] });
  const rec = recordOf("@me/lint", r, [], [{ local: "measure", from: checkerRec, cell: "measure" }, { local: "workerEngine", from: RT_REC, cell: "workerEngine" }]);
  expect(rec.move.join()).toContain("takes workerEngine, an Engine");
  // a vouched JavaScript cell that takes an Engine blocks the move too
  const js = recordOf("@me/lint", r, [{ name: "spawn", inputs: ["workerEngine"], vouched: true }], [{ local: "workerEngine", from: RT_REC, cell: "workerEngine" }]);
  expect(js.move.join()).toContain("spawn takes workerEngine, an Engine");
  // takes is not observed, so instantiate is ok; observing it is [engine-move]
  const obs = (m: string) => consumer(`const lint = (workerEngine) => workerEngine.instantiate("@me/lint");\nconst add = () => action((n: number) => {});\nconst show = (lint, add: Action<[number]>) => on(lint.${m}, add);`, [rec]);
  expect([rulesOf(obs("takes"), "lint"), rulesOf(obs("takes"), "show")]).toEqual([[], ["engine-move"]]);
});
test("stage 5: an edit that makes an observed cell reach a blocking cell checks the on(...) call again: [engine-move]", () => {
  const memo = new Map<string, any>();
  const run = (L: any, seen: string[]) => { const r = consumer(PAGE, [L], { memo: (n: string) => memo.get(n) ?? null, onCell: () => seen.push("x") }); for (const [k, e] of r.entries) memo.set(k, e); return r; };
  const shell = [{ name: "acorn", inputs: [], vouched: false }];
  const s0: string[] = [], s1: string[] = [], s2: string[] = [], s3: string[] = [];
  const a = run(lintRec(LINT_SRC, { shell }), s0);
  // control: the same record again, nothing checked
  run(lintRec(LINT_SRC, { shell }), s1);
  // the edit: lintReply now takes acorn
  const b = run(lintRec(LINT_SRC.replace("const lintReply = (lintRequest: Req,", "const lintReply = (lintRequest: Req, acorn: number,"), { shell }), s2);
  // and back
  const c = run(lintRec(LINT_SRC, { shell }), s3);
  expect([s0.length, s1.length]).toEqual([5, 0]);
  expect([rulesOf(a, "showLint"), rulesOf(b, "showLint"), rulesOf(c, "showLint")]).toEqual([[], ["engine-move"], []]);
  expect([s2.length > 0, s3.length > 0, cellOf(b, "lint").status]).toEqual([true, true, "ok"]);
});
test("on(...) over an async cell of the instance takes its value; over a generator cell it is [engine-generator]", () => {
  const L = lintRec(LINT_SRC + `
const later = async (lintRequest: Req): Promise<number> => lintRequest.text.length;
const steps = function* (lintRequest: Req): Generator<number> { yield 1; yield lintRequest.text.length; };`);
  const page = (m: string, t: string) => consumer(`const lint = (workerEngine) => workerEngine.instantiate("@me/lint");
const take = () => action((n: ${t}) => {});
const show = (lint, take: Action<[${t}]>) => on(lint.${m}, take);`, [L]);
  expect(rulesOf(page("later", "number"), "show")).toEqual([]);
  expect(rulesOf(page("later", "string"), "show")).toEqual(["type"]);
  expect(rulesOf(page("steps", "number"), "show")).toEqual(["engine-generator"]);
  expect(L.gen).toEqual(["steps"]);
});

// stage 9: the parts of section 12 that had no test (engines-spec-draft.md "Untested")
test("stage 9: a handle to an imported cell is [inject-variable]; the engine cells are not capabilities", () => {
  const imp = { name: "measure", imp: C.importOf("@me/checker", "measure", "ok", CHECKER.exports.types.get("measure").t, CHECKER.exports.decls) };
  const r = C.checkRun({ cells: "const k = (measure: Variable<(s: string) => number>) => 1;", tsx: true, outside: [imp] });
  expect(rulesOf(r, "k")).toEqual(["inject-variable"]);
  for (const n of ["hereEngine", "workerEngine", "engine"]) expect(Object.keys(C.tcCAPABILITIES)).not.toContain(n);
});
test("stage 9: instantiate takes two arguments; a third is [engine-inject]", () => {
  const L = lintRec();
  const call = (args: string) => rulesOf(consumer(`const ask = (): Req => ({ text: "" });\nconst lint = (workerEngine, ask: Variable<Req>) => workerEngine.instantiate("@me/lint", ${args});`, [L]), "lint");
  expect(call(`{ lintRequest: ask }`)).toEqual([]);
  for (const bad of [`{ lintRequest: ask }, { latest: ["lintRequest"] }`, `{ lintRequest: ask }, {}`]) expect([bad, call(bad)]).toEqual([bad, ["engine-inject"]]);
});
test("stage 9: html, svg and DOM block a move; a DOM cell's reason names the observed cell", () => {
  for (const b of ["html", "svg", "DOM", "window"]) expect([b, lintRec(LINT_SRC, { shell: [{ name: "acorn", inputs: [b], vouched: true }] }).move.join()]).toEqual([b, expect.stringContaining("takes " + b)]);
  const page = (L: any) => consumer(`const lint = (workerEngine) => workerEngine.instantiate("@me/lint");\nconst seen = (): StateCell<readonly Reply[]> => state<readonly Reply[]>([]);\nconst add = (seen: State<readonly Reply[]>) => action((r: Reply) => seen.update((l) => [...l, r]));\nconst show = (lint, add: Action<[Reply]>) => on(lint.lintReply, add);`, [L]);
  const dom = lintRec(LINT_SRC.replace("const lintReply = (lintRequest: Req,", "const view = () => <p>a</p>;\nconst lintReply = (lintRequest: Req, view: Elem,"));
  const said = JSON.stringify(cellOf(page(dom), "show").errors);
  console.log("dom message", said.slice(0, 300));
  expect(said).toContain("lintReply of @me/lint is or reads a DOM cell");
});
test("stage 9: the type of an instance is the record of the module's ok cells; a change of an imported module's record checks the instantiating cell again", () => {
  const L = lintRec();
  const r = consumer(`const lint = (workerEngine) => workerEngine.instantiate("@me/lint");`, [L]);
  console.log("instance type", String(cellOf(r, "lint").value).slice(0, 200));
  expect(String(cellOf(r, "lint").value)).toContain("lintReply");
  expect(String(cellOf(r, "lint").value)).toContain("lintRequest");
  const memo = new Map<string, any>();
  const run = (L: any, seen: string[]) => { const r = consumer(PAGE, [L], { memo: (n: string) => memo.get(n) ?? null, onCell: () => seen.push("x") }); for (const [k, e] of r.entries) memo.set(k, e); return r; };
  const s0: string[] = [], s1: string[] = [], s2: string[] = [];
  run(lintRec(), s0);
  run(lintRec(), s1);
  // the checker's measure now reads an unvouched JavaScript cell: the lint module's record differs through its import
  const ck2 = recordOf("@me/checker", CHECKED_DOM, [{ name: "dom", inputs: [], vouched: false }]);
  const L2 = lintRec(LINT_SRC, { imports: [{ local: "measure", from: ck2, cell: "measure" }] });
  run(L2, s2);
  expect([s0.length, s1.length, s2.length > 0]).toEqual([5, 0, true]);
});
