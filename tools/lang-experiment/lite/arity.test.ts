// Every type name the checker reads with a meaning of its own takes a count of type arguments: a name of WRAPPERS or
// CONVERT_NAMES (but ValueOf, unsupported for any count) with five type arguments is [type] "<name> takes ...".
// Run: bun test ./lite/arity.test.ts
import { test, expect } from "bun:test";
import { cells } from "./rt.ts";

const C: any = await cells();
const names = [...new Set<string>([...C.WRAPPERS, ...C.CONVERT_NAMES])].filter((n) => n !== "ValueOf");

test("each built-in type name has a type argument count", () => {
  const wrong = names.flatMap((n) => {
    const r = C.checkSources({ cells: `const f = () => (v: ${n}<1, 2, 3, 4, 5>): number => 1;`, tsx: true });
    const es = r.cells.flatMap((c: any) => c.errors);
    return es.length === 1 && es[0].rule === "type" && es[0].msg.startsWith(`${n} takes `) ? [] : [`${n}: ${JSON.stringify(es)}`];
  });
  expect(names.length).toBeGreaterThan(10);
  expect(wrong).toEqual([]);
});

// the [rule] msg list and status of the cell named hh
const of = (src: string) => { const c = C.checkSources({ cells: src, tsx: true }).cells.find((x: any) => x.name === "hh"); return { status: c.status, diags: [...c.errors, ...c.unsupported].map((e: any) => `[${e.rule}] ${e.msg}`) }; };

test("a State, Events or Variable of a cell with a wrong count gives the count diagnostic only, and the cell is rejected", () => {
  const cases: [string, string][] = [
    ["const s = () => state(1);\nconst hh = (s: State) => 1;", "State"],
    ["const e = function* () {\n  yield 1;\n};\nconst hh = (e: Events) => 1;", "Events"],
    ["const v = () => 1;\nconst hh = (v: Variable) => 1;", "Variable"],
    ["const s = () => state(1);\nconst hh = (s: State<number, string>) => 1;", "State"],
  ];
  for (const [src, n] of cases) expect(of(src)).toEqual({ status: "rejected", diags: [`[type] ${n} takes 1 type argument, as ${n}<T>`] });
});

test("Record takes the keyword string as its key: another key, an alias of string included, is [type]; a key the checker could not work out is reported once", () => {
  const KEY = "[type] Record takes the keyword string as its key, as Record<string, T>";
  for (const k of ["number", "\"a\"", "\"a\" | \"b\"", "K"]) expect(of(`type K = string;\nconst hh = () => (r: Record<${k}, number>): number => 1;`)).toEqual({ status: "rejected", diags: [KEY] });
  expect(of("const hh = () => (r: Record<Foo, number>): number => 1;")).toEqual({ status: "rejected", diags: ["[unknown-type] unknown type Foo"] });
  expect(of("const hh = () => (r: Record<string, number>): number => 1;")).toEqual({ status: "ok", diags: [] });
});
