// stage 6 (engines): the record (moduleRecordOf) of a module of the page's Runtime, which ss_outside gives a check of
// a module that instantiates it. The page adaptor reads the Runtime: each variable of a module, its name, inputs and
// definition text, whether it is SoundScript and, for an import, the cell and module it reads. A JavaScript cell is
// vouched for when its definition's first comment is /** pure */ (vouchedOf). An unnamed variable gives nothing: an
// instance computes only the cells observed by name. engine-records.ts makes the same record from exporter text
import { moduleRecordOf } from "../infer-ss.ts";
import { vouchedOf, inputsIn } from "../toolchain/ss-toolchain.ts";
import * as acorn from "acorn";
import { TS } from "../parse.ts";
import type { ModuleRecord, Ty } from "../types.ts";
import type { MdDecl } from "../infer/md-types.ss.ts";
export type PageVar = { readonly name: string | null; readonly inputs: readonly string[]; readonly definition: string; readonly ss: boolean; readonly from: { readonly module: object; readonly cell: string } | null };
export type RecordPage = {
  // the module's name, and its variables
  readonly nameOf: (module: object) => string;
  readonly varsOf: (module: object) => readonly PageVar[];
  // the types and declarations of the module's SoundScript cells, from its latest check; keys: each cell's import key,
  // when the check that gave them made it (lint.ts lintKeysOf)
  readonly typesOf: (module: object) => { readonly types: Map<string, { status: string; t: Ty | null; dom: boolean; gen?: boolean }>; readonly decls: Map<string, MdDecl>; readonly keys?: Map<string, string> | null };
  // what the record is kept by: the module's definitions (any values compared with Object.is, in order); a record is
  // made again when they differ, or when a record of a module it imports was made again
  readonly stampOf: (module: object) => readonly unknown[];
};
// keep: a memo that outlives this adaptor (a checker edit makes the page's again): by the types a check gave (one
// object per check), the record and what else it was made from (sig), so the same check gives it with no new work
export const pageRecords = (P: RecordPage, keep?: WeakMap<object, { sig: string; rec: ModuleRecord }>) => {
  const IN = inputsIn(false);
  const capOf = new Map(["compile", "pool"].map((c) => [IN[c] ?? c, c]));
  const recs = new WeakMap<object, { stamp: readonly unknown[]; deps: [object, ModuleRecord][]; rec: ModuleRecord }>(), visiting = new Set<object>();
  const recordOf = (module: object): ModuleRecord => {
    const hit = recs.get(module);
    if (hit && !visiting.has(module)) {
      const now = P.stampOf(module);
      if (now.length === hit.stamp.length && now.every((x, i) => Object.is(x, hit.stamp[i])) && hit.deps.every(([m, r]) => recordOf(m) === r)) return hit.rec;
    }
    const name = P.nameOf(module);
    if (visiting.has(module)) return { name, key: "", cells: [], move: [`${name} imports itself through other modules`], moveOf: [], dom: [], gen: [] } as any;
    visiting.add(module);
    try {
      const vars = P.varsOf(module).filter((v) => typeof v.name === "string" && !v.name.startsWith("module ") && !v.name.startsWith("dynamic "));
      const imports = vars.filter((v) => v.from !== null).map((v) => ({ local: v.name!, from: recordOf(v.from!.module), cell: v.from!.cell }));
      const own = vars.filter((v) => v.from === null);
      const { types, decls, keys } = P.typesOf(module);
      const inputs = new Map(own.filter((v) => v.ss).map((v) => [v.name!, v.inputs.flatMap((i) => (capOf.has(i) ? [i, capOf.get(i)!] : [i]))]));
      const shell = own.filter((v) => !v.ss).map((v) => ({ name: v.name!, inputs: v.inputs, vouched: vouchedOf(v.definition) }));
      const sig = keep ? JSON.stringify([name, [...inputs], shell, imports.map((i) => [i.local, i.from.key, i.cell])]) : "", k = keep?.get(types);
      const rec = k && k.sig === sig ? k.rec : moduleRecordOf(name, types, decls, inputs, shell, imports, keys ?? null);
      if (keep && rec !== k?.rec) keep.set(types, { sig, rec });
      recs.set(module, { stamp: P.stampOf(module), deps: vars.filter((v) => v.from !== null).map((v, i) => [v.from!.module, imports[i].from]), rec });
      return rec;
    } finally { visiting.delete(module); }
  };
  return { recordOf };
};
// record-in-worker: an instantiate of a module whose record key is now key. deferred: each module whose instantiating
// cell was not computed when that record changed, with the key it was compiled against (null: not known). A module
// no longer live is dropped; one whose instantiating cell is now computed (onPage) leaves deferred, and is late when
// its key is another. refuse: the late module the instantiate comes from (callers: the modules of its handles; the
// first late one when it names none), whose compile was made against an older record and must not start an instance
export const lateInstantiate = (deferred: Map<object, string | null>, A: { key: string | null; nameOf: (m: object) => string; live: (m: object) => boolean; onPage: (m: object) => boolean; callers: readonly (string | null)[] }) => {
  const late: object[] = [];
  let refuse: object | null = null;
  for (const [m, was] of [...deferred]) {
    if (!A.live(m)) { deferred.delete(m); continue; }
    if (!A.onPage(m)) continue;
    deferred.delete(m);
    if (was !== null && was === A.key) continue;
    late.push(m);
    if (refuse === null && (A.callers.length === 0 || A.callers.includes(A.nameOf(m)))) refuse = m;
  }
  return { late, refuse };
};
// the modules a module's SoundScript cells instantiate: the string literal first argument of each call of a member
// named instantiate, found on the tree (the checker reads only such a literal, engine-module)
// per text, so each check request does not parse the checker's ~900 cells again
const instantiatedOf = new Map<string, string[]>();
export const instantiatedModules = (texts: readonly string[]): string[] => {
  const out = new Set<string>();
  for (const t of texts) {
    let hit = instantiatedOf.get(t);
    if (hit === undefined) {
      hit = instantiatedIn(t);
      if (instantiatedOf.size > 4096) instantiatedOf.delete(instantiatedOf.keys().next().value!);
      instantiatedOf.set(t, hit);
    }
    for (const n of hit) out.add(n);
  }
  return [...out].sort();
};
// no name token "instantiate" read to the end: no such call, and the parse is skipped (most cells)
const noInstantiate = (t: string): boolean => {
  try {
    const it = acorn.tokenizer(t, { ecmaVersion: "latest" });
    for (let k = it.getToken(); k.type !== acorn.tokTypes.eof; k = it.getToken()) if (k.type === acorn.tokTypes.name && k.value === "instantiate") return false;
    return true;
  } catch { return false; }
};
const instantiatedIn = (t: string): string[] => {
  if (noInstantiate(t)) return [];
  const out = new Set<string>();
  const walk = (n: any) => {
    if (!n || typeof n.type !== "string") return;
    if (n.type === "CallExpression" && n.callee.type === "MemberExpression" && !n.callee.computed && n.callee.property.name === "instantiate" && n.arguments[0]?.type === "Literal" && typeof n.arguments[0].value === "string") out.add(n.arguments[0].value);
    for (const k in n) { if (k === "parent") continue; const v = n[k]; if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === "object") walk(v); }
  };
  try { walk(TS.parse(t, { ecmaVersion: "latest", sourceType: "module" })); } catch {}
  return [...out];
};
// a module's text as an ESTree program, for an engine's import closure (engine-host.ts importsOf)
export const parseJs = (text: string): unknown => TS.parse(text, { ecmaVersion: "latest", sourceType: "module" });
// the remote cell of an import variable that has not run yet: the exporter writes it as
// (_, v) => v.import("cell", "local", _), whose first argument this reads on the tree; null for any other text
export const importedCellOf = (definition: string): string | null => {
  try {
    const e: any = (TS.parse(`(${definition})`, { ecmaVersion: "latest" }) as any).body[0].expression;
    const c = e.type === "ArrowFunctionExpression" && e.body.type === "CallExpression" ? e.body : null;
    return c && c.callee.type === "MemberExpression" && c.callee.property.name === "import" && c.arguments[0]?.type === "Literal" && typeof c.arguments[0].value === "string" ? c.arguments[0].value : null;
  } catch { return null; }
};
