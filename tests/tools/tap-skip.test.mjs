import { test } from "node:test";
import assert from "node:assert/strict";
import { generateTAPReport } from "../../tools/tools.js";

test("a skipped test is a TAP SKIP, counted apart from passes", () => {
  const r = generateTAPReport([
    { state: "passed", name: "test_a", module: "@x/m", value: "ok" },
    { state: "skipped", name: "test_b", module: "@x/m", reason: "needs a flag" },
    { state: "failed", name: "test_c", module: "@x/m", error: "boom" },
  ]);
  assert.match(r.output, /^ok 2 - @x\/m#test_b # SKIP needs a flag$/m);
  assert.match(r.output, /^# pass 1$/m);
  assert.match(r.output, /^# skip 1$/m);
  assert.equal(r.passed, 1);
  assert.equal(r.failed, 1);
});
