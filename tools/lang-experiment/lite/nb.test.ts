// bun test lite/nb.test.ts: the notebook's SoundScript, as its own toolchain sees it (nb.ts pageCells, a boot of the
// notebook). 1: every SoundScript cell of every SoundScript module recompiles from its own decompiled text to its stored
// definition and inputs, byte for byte; the control (one definition changed in a copy of a module) is reported. 2: the
// page's check accepts every SoundScript cell of the runtime and the checker.
import { test, expect } from "bun:test";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pageCells, ssModules, defsOf, moduleText, RUNTIME, CHECKER, CACHE } from "./nb.ts";

test("every SoundScript cell of every module recompiles to itself from its decompiled text", () => {
  const P = pageCells();
  const mods = Object.entries(P.modules).filter(([, m]) => m.cells.length);
  expect(Object.keys(P.modules).sort()).toEqual(ssModules().sort());
  expect(mods.length).toBeGreaterThanOrEqual(13);
  expect(mods.reduce((n, [, m]) => n + m.cells.length, 0)).toBeGreaterThan(1500);
  expect(mods.flatMap(([id, m]) => m.cells.filter((c) => !c.same).map((c) => `${id} ${c.key}: ${c.why}`))).toEqual([]);
}, 300000);

test("control: a module whose stored definition differs from its recompile is reported", () => {
  const id = "@tomlarkworthy/soundscript-polyglot";
  const text = moduleText(id);
  const P = pageCells(), cell = P.modules[id].cells[0];
  const d = defsOf(text).find((x) => x.pid === cell.pid)!;
  // a space after the definition's first "{": the same function, not the text the toolchain writes
  const at = d.definition.indexOf("{");
  const changed = text.replace(d.definition, () => d.definition.slice(0, at + 1) + " " + d.definition.slice(at + 1));
  expect(changed).not.toBe(text);
  const dir = join(CACHE, "control", "@tomlarkworthy");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "soundscript-polyglot.js"), changed);
  const r = Bun.spawnSync(["bun", "-e", `import { pageCells } from ${JSON.stringify(join(import.meta.dir, "nb.ts"))}; const m = pageCells().modules[${JSON.stringify(id)}]; console.log(JSON.stringify(m.cells.filter((c) => !c.same).map((c) => c.key)));`], {
    env: { ...process.env, SS_MODULES: join(dir, "soundscript-polyglot.js") }, stdin: "ignore", stdout: "pipe", stderr: "pipe",
  });
  expect(r.exitCode).toBe(0);
  expect(JSON.parse(r.stdout.toString().trim().split("\n").at(-1)!)).toEqual([cell.key]);
}, 300000);

test("the page's check accepts every SoundScript cell of the runtime and the checker", () => {
  const P = pageCells();
  for (const id of [RUNTIME, CHECKER]) {
    const states = Object.entries(P.modules[id].states);
    expect(states.length).toBe(P.modules[id].cells.length);
    // a type declaration has no state of its own
    expect(states.filter(([k, s]) => s !== "ok" && !(s === "none" && /^(type|interface) /.test(k)))).toEqual([]);
  }
});
