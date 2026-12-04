// The reject cases of the specification module, the values of its cells spec_rejects_<n> in the notebook (nb.ts), for
// the node tools that count a rule's reject case: fixtures.ts (the registry) and verify.ts (the reference check).
import { defsOf, moduleText, SPEC } from "../nb.ts";

// outside: the cells in other languages the case's module has (section 11); also: the other rules the source breaks
export type SpecReject = { statement: string; rule: string; also?: string[]; source: string; shell?: string; outside?: { name: string; view?: boolean }[] };

// every spec_rejects_<n> cell, one per section, in page order; each takes no input, so its definition is called
export function specRejects(): SpecReject[] {
  const cells = defsOf(moduleText(SPEC)).filter((d) => d.name !== null && /^spec_rejects_\d+$/.test(d.name));
  if (!cells.length) throw new Error(`${SPEC} has no spec_rejects_<n> cell`);
  return cells.flatMap((d) => {
    if (d.inputs.length) throw new Error(`${d.name} takes inputs ${d.inputs.join(", ")}`);
    return new Function(`return (${d.definition});`)()();
  });
}
