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
