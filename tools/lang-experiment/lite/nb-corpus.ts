// The notebook's SoundScript, as the sources the differentials check (diff.ts, rg-diff.ts, cp-diff.ts, tc-diff.ts): the
// text of each SoundScript cell as the page decompiles it (nb.ts pageCells), grouped as the page groups them, and the
// code held in string literals of the page's cells (what collect.ts chose from the .ojs files).
import * as acorn from "acorn";
import { RUNTIME, CHECKER, defsOf, moduleText, pageCells, ssModules } from "./nb.ts";

// A section: a run of SoundScript cells of one module, in page order, between two variables that are not SoundScript
// (the section's md heading, a cell in another language). key: the module and the first cell's key.
export type PageSection = { key: string; module: string; cells: string[]; keys: string[] };
export function pageSections(ids = [RUNTIME, CHECKER]): PageSection[] {
  const out: PageSection[] = [];
  for (const id of ids) {
    const byPid = new Map(pageCells().modules[id].cells.map((c) => [c.pid, c]));
    let run: { key: string; text: string }[] = [], last: string | null = null;
    const end = () => { if (run.length) out.push({ key: `${id}#${run[0].key}`, module: id, cells: run.map((c) => c.text), keys: run.map((c) => c.key) }); run = []; };
    for (const d of defsOf(moduleText(id))) {
      const c = d.pid ? byPid.get(d.pid) : undefined;
      if (!c) { if (!d.from) { end(); last = null; } continue; }
      if (d.pid !== last) run.push(c);
      last = d.pid;
    }
    end();
  }
  return out;
}
// every SoundScript cell of a module, in page order (the module as the page checks it)
export const pageModuleCells = (id: string): string[] => pageCells().modules[id].cells.map((c) => c.text);
export const pageSsModules = (): string[] => ssModules().filter((id) => pageCells().modules[id]?.cells.length);

// The code in string literals of the page's cells: of every cell of the modules other than the runtime and the checker,
// and of the test cells of those two; a literal is code when it holds => and starts as a declaration does.
export function pageInlines(): { key: string; module: string; text: string }[] {
  const out: { key: string; module: string; text: string }[] = [];
  for (const id of ssModules()) {
    const core = id === RUNTIME || id === CHECKER;
    for (const d of defsOf(moduleText(id))) {
      if (d.from || (core && !d.name?.startsWith("test_"))) continue;
      const walk = (n: any) => {
        if (!n || typeof n.type !== "string") return;
        let s: string | null = null;
        if (n.type === "TemplateLiteral" && n.expressions.length === 0) s = n.quasis[0].value.cooked;
        if (n.type === "Literal" && typeof n.value === "string") s = n.value;
        if (s && /=>/.test(s) && /^\s*(const|type|interface|\/\/|function)/.test(s)) out.push({ key: `${id}#${Bun.hash(s).toString(36)}`, module: id, text: s });
        for (const k in n) { if (k === "loc") continue; const v = n[k]; if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === "object") walk(v); }
      };
      walk(acorn.parseExpressionAt(`(${d.definition})`, 0, { ecmaVersion: "latest" }));
    }
  }
  return out;
}
// the section that holds the cell keyed key (a cell's name, or "type X" for a type declaration)
export function pageSectionOf(key: string, ids = [RUNTIME, CHECKER]): PageSection {
  const id = ids.find((m) => pageCells().modules[m].cells.some((c) => c.key === key));
  const text = id && pageCells().modules[id].cells.find((c) => c.key === key)!.text;
  const s = pageSections(ids).find((x) => x.module === id && x.cells.includes(text!));
  if (!s) throw new Error(`nb-corpus.ts: no SoundScript cell ${key} in ${ids.join(", ")}`);
  return s;
}
// the decompiled text of the SoundScript cell keyed key
export function pageCellText(key: string, ids = [RUNTIME, CHECKER]): string {
  for (const id of ids) { const c = pageCells().modules[id].cells.find((x) => x.key === key); if (c) return c.text; }
  throw new Error(`nb-corpus.ts: no SoundScript cell ${key} in ${ids.join(", ")}`);
}
