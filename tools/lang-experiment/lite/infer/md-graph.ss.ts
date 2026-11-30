// The cell graph of core.ts checkSources (lines 154-176): what each cell takes, and the order of checking with its
// cycles.

// the cells a cell is checked after: its parameters that name cells
export const mdDeps = () => (d: MdDef, cellNames: Set<string>): string[] =>
  d.fn.params.flatMap((p) => (p.type === "Identifier" && cellNames.has(p.name) ? [p.name] : []));
// one step of core.ts visit: a cell on the stack again closes a cycle, which every cell on it reports. The walk's
// tables are written in place (r8: a copy of each per step was 25 ms of a check of the checker)
export const mdVisit = () => {
  function visit(marks: Mut<Map<string, number>>, order: Mut<MdDef[]>, cycles: Mut<Map<string, MdErr[]>>, stack: Mut<string[]>, deps: Map<string, string[]>, byName: Map<string, MdDef>, lines: Map<string, number>, n: string): void {
    const st = marks.get(n);
    if (st === 2) return;
    if (st === 1) {
      const cyc = stack.slice(stack.indexOf(n));
      const msg = `dependency cycle ${[...cyc, n].join(" -> ")}`;
      for (const x of cyc) cycles.set(x, [...(cycles.get(x) ?? []), { rule: "cycle", line: lines.get(x) ?? 0, msg }]);
      return;
    }
    marks.set(n, 1);
    stack.push(n);
    for (const d of deps.get(n) ?? []) visit(marks, order, cycles, stack, deps, byName, lines, d);
    stack.pop();
    marks.set(n, 2);
    const def = byName.get(n);
    if (def !== undefined) order.push(def);
  }
  return visit;
};
// the order the cells are checked in, and each cell's cycle errors
export const mdOrder = (mdDeps, mdVisit) => (defs: MdDef[], byName: Map<string, MdDef>, cellNames: Set<string>, lines: Map<string, number>): { order: MdDef[]; cycles: Map<string, MdErr[]> } => {
  const deps = new Map(defs.map((d): [string, string[]] => [d.name, mdDeps(d, cellNames)]));
  const marks: Mut<Map<string, number>> = new Map(), order: Mut<MdDef[]> = [], cycles: Mut<Map<string, MdErr[]>> = new Map(), stack: Mut<string[]> = [];
  for (const d of defs) mdVisit(marks, order, cycles, stack, deps, byName, lines, d.name);
  return { order, cycles };
};
