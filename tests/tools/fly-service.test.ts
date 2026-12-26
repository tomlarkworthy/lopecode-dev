// brain-x-fly (until 2026-10-14 tools/cloud-brain/brain-fly.ojs; since then changed as a patch in cloud-brain-dev), task 3 of plan/cloud-brain-worker-machine-on-fly.md, issue
// fly-3-brain-fly-service. The service's own tests are its test_* cells. This holds what a cell cannot read: that the
// machine body of the panel's set-up form is MACHINE below (what a machine that exists has is `fly.machine.get?id=`), and
// that the path a caller gives fly.get and fly.post stays under the app. The cells are read from what cb4 runs, as
// cloud-brain-dev/deploy has it after `bun sync.ts`, never retyped: the seed was deleted on 2026-10-14, behind what ran.
import { expect, beforeAll } from "bun:test";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { importNotebookModule } from "../../tools/notebook-import.ts";
import { testNeeding } from "./needs.ts";

const ROOT = resolve(import.meta.dir, "../..");
const module = resolve(ROOT, "cloud-brain-dev/deploy/@tomlarkworthy/brain-fly.js");
const test = testNeeding("fly-service.test.ts", [module], "git submodule update --init cloud-brain-dev, then bun sync.ts https://cb4.endpointservices.workers.dev there");

// The body that first makes a machine. Nothing reads it for a machine that exists.
const MACHINE = {
  "name": "loop",
  "region": "ams",
  "config": {
    "image": "registry.fly.io/cloudbrain:<label>",
    "guest": { "cpu_kind": "performance", "cpus": 2, "memory_mb": 4096 },
    "restart": { "policy": "no" },
    "auto_destroy": false,
    "mounts": [{ "volume": "<volume id>", "path": "/data" }],
    "files": [
      { "guest_path": "/root/.ssh/lopecode-dev.key", "secret_name": "DEPLOY_KEY_LOPECODE_DEV" },
      { "guest_path": "/root/.ssh/lopebooks.key", "secret_name": "DEPLOY_KEY_LOPEBOOKS" },
      { "guest_path": "/root/.ssh/lopecode-plugin.key", "secret_name": "DEPLOY_KEY_LOPECODE_PLUGIN" },
      { "guest_path": "/root/cb4-tokens.json", "secret_name": "BRAIN_TOKENS" }
    ]
  }
};

let fly: any;
beforeAll(async () => {
  if (existsSync(module)) fly = await importNotebookModule(module);
});

test("the machine body of the set-up form is the one above, and the image body is its config whole", async () => {
  const bodies = await fly.value("flyBodies");
  expect(bodies.machine.body).toEqual(MACHINE);
  expect(Object.keys(bodies)).toEqual(["volume", "machine", "image"]);
  // An update of a machine is its whole config (Fly.io has no partial one): the image body's is MACHINE's too, and nothing else is sent.
  expect(bodies.image.body).toEqual({ config: MACHINE.config });
  expect([bodies.image.path, bodies.image.method]).toEqual(["machines/<machine id>", "POST"]);
  for (const b of Object.values<any>(bodies)) expect(["POST", "PUT", "DELETE"]).toContain(b.method);
});

test("a path stays under /v1/apps/APP/, by the address the service would fetch", async () => {
  const flyPath = await fly.value("flyPath");
  const root = "https://api.machines.dev/v1/apps/cloudbrain/";
  for (const [path, to] of [["", root], ["machines", root + "machines"], ["machines/853145b4217618/start", root + "machines/853145b4217618/start"], ["machines?include_deleted=true", root + "machines?include_deleted=true"], ["volumes#x", root + "volumes"]])
    expect(flyPath("cloudbrain", path)).toBe(to);
  for (const path of ["..", "../", "../../other", "machines/..", "machines/../..", "%2e%2e/x", "%2E%2e", ".%2e/x", "..%2fx", "a%2F..%2F..", "/machines", "//evil.example", "https://evil.example/", "a\\..\\b", "%", "%zz", null, undefined, 3])
    expect([path, flyPath("cloudbrain", path as any)]).toEqual([path, null]);
});

test("the ids of work are the queue's without the three labels, in its order", async () => {
  const flyWork = await fly.value("flyWork"), d = await fly.value("flyDefaults");
  expect(d.not).toEqual(["needs-owner", "laptop", "digest"]);
  expect(flyWork([{ id: "b", labels: [] }, { id: "x", labels: ["laptop"] }, { id: "a", labels: ["major"] }, { id: "y", labels: ["digest"] }, { id: "z", labels: ["owner", "needs-owner"] }])).toEqual(["b", "a"]);
});
