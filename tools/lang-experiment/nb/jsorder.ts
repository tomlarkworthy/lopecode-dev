// bun tools/lang-experiment/nb/jsorder.ts <module.js> [--write]: a plain JavaScript cell whose round trip (jstrip.ts)
// differs only in the order of its inputs gets the order the standard compile gives: its function's parameters and its
// $def inputs. Any other difference is listed and nothing is written.
import { readFileSync, writeFileSync } from "node:fs";
import * as acorn from "acorn";
import { loadOjs } from "../ojs-roundtrip/ojs.ts";
import { variablesOf, plainCells, tripOnce } from "../lite/toolchain/ojs-trip.ts";
import { cells } from "../lite/rt.ts";
const file = process.argv[2], write = process.argv.includes("--write");
let src = readFileSync(file, "utf8");
const { langOf } = await cells();
const log = console.log; console.log = () => {}; const ojs = await loadOjs(); console.log = log;
const fix: { name: string; from: string[]; to: string[]; def: string; back: string }[] = [], other: string[] = [];
for (const cell of plainCells(variablesOf(src), langOf)) {
  const { back, diff } = await tripOnce(ojs, cell);
  if (!diff) continue;
  const v = cell[0], b = back[0];
  const perm = cell.length === 1 && back.length === 1 && b.name === v.name && [...b.inputs].sort().join() === [...v.inputs].sort().join()
    && b.definition === v.definition.replace(`(${v.inputs.join(",")})`, `(${b.inputs.join(",")})`);
  if (perm) fix.push({ name: v.name ?? "", from: v.inputs, to: b.inputs, def: v.definition, back: b.definition }); else other.push(`${v.name}: ${diff}`);
}
for (const o of other) console.log(`OTHER ${o}`);
if (other.length) process.exit(1);
// the $def call of each fixed cell, found on the AST: its third argument is the input list
const ast: any = acorn.parse(src, { ecmaVersion: "latest", sourceType: "module" });
const edits: [number, number, string][] = [];
const todo: any[] = [ast];
for (let n = todo.pop(); n; n = todo.pop()) {
  if (n.type === "CallExpression" && n.callee.name === "$def" && n.arguments[2]?.type === "ArrayExpression") {
    const f = fix.find((x) => x.name === n.arguments[1].value);
    if (f) edits.push([n.arguments[2].start, n.arguments[2].end, JSON.stringify(f.to)]);
  }
  for (const k of Object.keys(n)) { const c = n[k]; if (Array.isArray(c)) { for (const x of c) if (x && typeof x.type === "string") todo.push(x); } else if (c && typeof c.type === "string") todo.push(c); }
}
for (const f of fix) { const at = src.indexOf(f.def); if (at < 0 || src.indexOf(f.def, at + 1) >= 0) throw new Error(`${f.name}: its definition is not found once`); edits.push([at, at + f.def.length, f.back]); }
if (edits.length !== fix.length * 2) throw new Error(`${edits.length} edits for ${fix.length} cells`);
for (const [s, e, t] of edits.sort((a, b) => b[0] - a[0])) src = src.slice(0, s) + t + src.slice(e);
for (const f of fix) console.log(`${f.name}: ${f.from.join(",")} -> ${f.to.join(",")}`);
console.log(`${fix.length} cell(s) reordered${write ? "; written" : ""}`);
if (write && fix.length) writeFileSync(file, src);
ojs.dispose();
process.exit(0);
