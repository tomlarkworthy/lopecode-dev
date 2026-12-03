// bun tools/lang-experiment/nb/jstrip.ts <module.js>: every plain JavaScript cell of the module survives the standard
// Observable JavaScript decompile then compile unchanged (name, inputs in order, definition). Exit 1 on a difference.
import { readFileSync } from "node:fs";
import { loadOjs } from "../ojs-roundtrip/ojs.ts";
import { variablesOf, plainCells, tripOnce } from "../lite/toolchain/ojs-trip.ts";
import { cells } from "../lite/rt.ts";
const t0 = performance.now();
const { langOf } = await cells();
const log = console.log;
console.log = () => {};
const ojs = await loadOjs();
console.log = log;
const t1 = performance.now();
const todo = plainCells(variablesOf(readFileSync(process.argv[2], "utf8")), langOf);
const bad: string[] = [];
for (const cell of todo) { const { diff } = await tripOnce(ojs, cell); if (diff) bad.push(`${cell[0].name}: ${diff}`); }
for (const b of bad) console.log(`DIFFERS ${b}`);
console.log(`${todo.length} JavaScript cells, ${bad.length} differ; load ${((t1 - t0) / 1000).toFixed(1)} s, trips ${((performance.now() - t1) / 1000).toFixed(1)} s`);
ojs.dispose();
process.exit(bad.length ? 1 : 0);
