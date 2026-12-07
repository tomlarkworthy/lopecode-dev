import { test } from "node:test";
import assert from "node:assert/strict";
import { Runtime } from "@observablehq/runtime";
import { runTestVariables } from "../../tools/tools.js";

// runTestVariables runs in page context; give it a window holding a real runtime.
async function run(defineCells, opts = {}) {
  const runtime = new Runtime();
  const main = runtime.module();
  defineCells(main);
  await new Promise((r) => setTimeout(r, 50));
  globalThis.window = { __ojs_runtime: runtime };
  try {
    return await runTestVariables({ testTimeout: 1000, filterStr: null, force: true, ...opts });
  } finally {
    delete globalThis.window;
    runtime.dispose();
  }
}

test("a test that threw before the runner attached and never recomputes is failed with its message at the deadline, not a timeout", async () => {
  const r = await run((m) => {
    m.variable(true).define("test_throws", [], () => { throw new Error("boom"); });
  });
  const t = r.tests.find((t) => t.name === "test_throws");
  assert.equal(t.state, "failed");
  assert.equal(t.error, "boom");
});

test("a test that rejects after the runner attaches is failed with its message", async () => {
  const r = await run((m) => {
    m.variable().define("test_later", [], async () => { await new Promise((r) => setTimeout(r, 100)); throw new Error("late"); });
  });
  const t = r.tests.find((t) => t.name === "test_later");
  assert.equal(t.state, "failed");
  assert.equal(t.error, "late");
});

test("passed and skipped: states still settle", async () => {
  const r = await run((m) => {
    m.variable(true).define("test_ok", [], () => "fine");
    m.variable().define("test_skip", [], () => "skipped: needs a flag");
  });
  const byName = Object.fromEntries(r.tests.map((t) => [t.name, t]));
  assert.equal(byName.test_ok.state, "passed");
  assert.equal(byName.test_skip.state, "skipped");
  assert.equal(byName.test_skip.reason, "needs a flag");
});

test("a test that threw before the runner attached and passes once an input moves is passed", async () => {
  const r = await run((m) => {
    m.variable().define("tick", [], async function* () { yield 0; await new Promise((r) => setTimeout(r, 200)); yield 1; });
    m.variable(true).define("test_eventually", ["tick"], (tick) => {
      if (tick < 1) throw new Error("not yet");
      return "ok";
    });
  });
  const t = r.tests.find((t) => t.name === "test_eventually");
  assert.equal(t.state, "passed");
});
