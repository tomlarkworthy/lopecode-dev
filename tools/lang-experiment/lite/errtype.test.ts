// A handle or boundary parameter whose annotation the checker reads as err gives no diagnostic of its own there
// (mdInjectHandle, mdInjectBoundary): sound only when the cell has an error or is unsupported. Over the corpus of the
// differentials (spec rows, module and registry probes, the page's inline literals, every page module) each such
// cell is checked. Run: bun test ./lite/errtype.test.ts
import { test, expect } from "bun:test";
import { cells, cellsWith } from "./rt.ts";
import { specRejects } from "./soundscript/spec-cases.ts";
import { MODULE_PROBES } from "./infer/probes/module.ts";
import { REGISTRY_PROBES } from "./infer/probes/registry.ts";
import { pageInlines, pageModuleCells, pageSsModules } from "./nb-corpus.ts";

const C0: any = await cells();
// the err returns of the two cells, as the line of the parameter
let hits: number[] = [];
const spy = (f: (...a: any[]) => any) => (...a: any[]) => { const t = f(...a); if (t.k === "err") hits = [...hits, a[a.length - 3].loc?.start.line ?? a[a.length - 3].line]; return t; };
const C: any = await cellsWith({}, ["checkSources"], { mdInjectHandle: spy(C0.mdInjectHandle), mdInjectBoundary: spy(C0.mdInjectBoundary) });

test("a cell with a parameter read as err has an error or is unsupported", () => {
  const corpus: any[] = [...specRejects().map((c) => ({ cells: c.source, shell: c.shell, outside: c.outside, tsx: true })), ...[...MODULE_PROBES, ...REGISTRY_PROBES].map((p) => ({ tsx: false, ...p.src })),
    ...pageInlines().map((x) => ({ cells: x.text, tsx: true })), ...pageSsModules().map((id) => ({ cells: pageModuleCells(id).join("\n\n"), tsx: true }))];
  let found = 0, threw = 0;
  const silent: string[] = [];
  for (const src of corpus) {
    hits = [];
    let r: any;
    // a source that does not parse throws (diff.ts counts 5 such inline literals)
    try { r = C.checkSources(src); } catch { threw++; continue; }
    for (const line of hits) {
      found++;
      const c = r.cells.filter((x: any) => x.line <= line).pop();
      if (!c || (c.errors.length === 0 && c.unsupported.length === 0)) silent.push(`${c?.name ?? "?"} L${line}: ${String(src.cells).slice(0, 80)}`);
    }
  }
  console.log(`${corpus.length} sources (${threw} threw): parameters read as err ${found}; in a cell with no diagnostic ${silent.length}`);
  expect(found).toBeGreaterThan(0);
  expect(silent).toEqual([]);
}, 120000);
