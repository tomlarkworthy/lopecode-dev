// exportDiff(notebook, exported): what an export of the running page has that the notebook does not, per module, on
// each module's AST: a named variable more or fewer, and in our modules a definition or its inputs changed. Not
// compared (the stock differences): prerender, block order, loader formatting, unnamed variables and "module X"
// loaders. A module only one side has is a fault too.
import { blocks } from "../../lib/notebook-blocks.ts";
import { defsOf } from "../lite/nb.ts";
import { OURS } from "./common.ts";

export function exportDiff(notebook: string, exported: string): { faults: string[]; onlyIn: string[]; compared: number } {
  const js = (h: string) => new Map(blocks(h).filter((b) => /data-mime="application\/javascript"/.test(b.attrs) && b.id.split("/").length === 2).map((b) => [b.id, b.content]));
  const A = js(notebook), B = js(exported), faults: string[] = [], onlyIn: string[] = [];
  const named = (t: string) => new Map(defsOf(t).filter((d) => d.name !== null && !d.name.startsWith("module ")).map((d) => [d.name!, d]));
  let compared = 0;
  for (const [id, a] of A) {
    const b = B.get(id);
    if (b === undefined) { onlyIn.push(`notebook: ${id}`); continue; }
    // the vendored runtime and inspector blocks are not module source
    if (!id.startsWith("@tomlarkworthy/")) continue;
    let na, nb;
    try { na = named(a); nb = named(b); } catch (e: any) { faults.push(`${id}: does not parse: ${e.message}`); continue; }
    compared++;
    const more = [...nb.keys()].filter((k) => !na.has(k)), less = [...na.keys()].filter((k) => !nb.has(k));
    if (more.length) faults.push(`${id}: the export has more: ${more.join(", ")}`);
    if (less.length) faults.push(`${id}: the export has fewer: ${less.join(", ")}`);
    if (OURS.includes(id)) for (const [k, d] of na) {
      const e = nb.get(k);
      if (e && (e.definition !== d.definition || JSON.stringify(e.inputs) !== JSON.stringify(d.inputs))) faults.push(`${id}: ${k} differs: [${d.inputs}] ${d.definition.slice(0, 80)} -> [${e.inputs}] ${e.definition.slice(0, 80)}`);
    }
  }
  for (const id of B.keys()) if (!A.has(id)) onlyIn.push(`export: ${id}`);
  for (const o of onlyIn) faults.push(`a module only in the ${o}`);
  return { faults, onlyIn, compared };
}
