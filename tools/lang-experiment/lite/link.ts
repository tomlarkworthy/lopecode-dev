// Links a file of SoundScript cells for bun, where no Observable runtime wires them: each exported cell is
// called once, with the values of the cells its parameters name. The checker allows a cell no free name but
// the prelude functions and the intrinsics, so each cell's text (erased JavaScript under bun) is evaluated
// again in a scope holding the prelude, as a compiled cell takes each built-in as an input. Parameter names are read from
// that text's parse. Only cells of the same file can be taken.
// The caller passes the prelude: prelude.runtime.ts imports runtime-ss.ts, so this file importing it would be a
// cycle in which runtime-ss.ts links before the prelude's exports exist. runtime-ss.ts passes the runtime module's
// own mut and freeze cells, which events.ss.ts uses, as a compiled cell of that module takes them. given: values for
// names that are not cells of the file (a cell in another language, as acorn/index.ts gives acornParse).
// Each text is evaluated in strict mode, as module code in the notebook is (a write to a frozen value throws), and each
// cell's value is deep-frozen (freeze.ts out). A cell is computed on its first read, once (link.test.ts); a cycle
// between cells throws, naming them.
import * as acorn from "acorn";
import { SsMap, SsSet, SsURL, out, closure, methods } from "./freeze.ts";
import { fnRegEdits, applyRegEdits } from "./fnreg.ts";
// the closure registrations a compiled cell carries (fnreg.ts), as the notebook's compiled cells do
const REG = { closure: "ss_closure", methods: "ss_methods" };

type Cell = (...inputs: never[]) => unknown;
export type Linked<C> = { [K in keyof C]: C[K] extends (...inputs: never[]) => infer V ? V : never };

export function link<C extends Record<string, Cell>>(cells: C, prelude: Record<string, unknown> = {}, given: Record<string, unknown> = {}): Linked<C> {
  // Map and Set in a cell's text are the freezable subclasses, as in a compiled cell
  // the prelude function names come with the prelude (prelude.runtime.ts PRELUDE_NAMES): this file may not import intrinsics
  const names = Array.isArray(prelude.PRELUDE_NAMES) ? (prelude.PRELUDE_NAMES as string[]) : [];
  const scope = [...names.filter((n) => n in prelude), "Map", "Set", "URL", REG.closure, REG.methods];
  const scopeValues = [...scope.slice(0, -5).map((n) => prelude[n]), SsMap, SsSet, SsURL, closure, methods];
  const values = new Map<string, unknown>(), open: string[] = [];
  const value = (name: string): unknown => {
    if (values.has(name)) return values.get(name);
    if (Object.hasOwn(given, name)) return given[name];
    const f: unknown = cells[name];
    if (typeof f !== "function") throw new Error(`link: ${name} is not a cell of this file`);
    if (open.includes(name)) throw new Error(`link: dependency cycle ${[...open.slice(open.indexOf(name)), name].join(" -> ")}`);
    open.push(name);
    try { values.set(name, compute(name, f)); } finally { open.pop(); }
    return values.get(name);
  };
  const compute = (name: string, f: Function): unknown => {
    const text = String(f);
    const node: any = acorn.parseExpressionAt(`(${text})`, 0, { ecmaVersion: "latest" });
    const inputs = node.params.map((p: any) => {
      if (p.type !== "Identifier") throw new Error(`link: ${name} has a parameter that is not a name`);
      return value(p.name);
    });
    const registered = applyRegEdits(text, fnRegEdits(node, REG), 1);
    const cell = new Function(...scope, `"use strict";\nreturn (${registered});`)(...scopeValues);
    return out(cell(...inputs));
  };
  // each cell computed on its first read, once
  const linked = {};
  for (const n of Object.keys(cells)) Object.defineProperty(linked, n, { enumerable: true, get: () => value(n) });
  return linked as Linked<C>;
}
