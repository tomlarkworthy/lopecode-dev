// Which module versions are published, on which prev, and which are refused. Fake records; no network.
//   bun test tests/tools/atproto-publish-modules.test.ts
import { expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { idsIn, plan, readLibrary } from "../../tools/atproto-publish-modules.ts";

const ME = "did:plc:me", THEM = "did:plc:them", md5 = (s: string) => createHash("md5").update(s).digest("hex"), bytes = (s: string) => new TextEncoder().encode(s);

// modules: id → versions of its text, the last is the latest; records: [did, id, text, files?]
function rig(modules: Record<string, any>, records: [string, string, string, Record<string, string>?][]) {
  const dir = mkdtempSync(join(tmpdir(), "mods-"));
  for (const [id, { texts, imports, files = {}, state }] of Object.entries(modules)) {
    mkdirSync(join(dir, id), { recursive: true });
    writeFileSync(join(dir, `${id}.js`), texts.at(-1) + "\n");
    const entries = Object.entries(files as Record<string, string[]>);
    for (const [n, v] of entries) writeFileSync(join(dir, id, n), v.at(-1)!);
    writeFileSync(join(dir, `${id}.json`), JSON.stringify({ hash: md5(texts.at(-1)), versions: texts.slice(0, -1).map(md5), dependsOn: imports, state,
      files: Object.fromEntries(entries.map(([n, v]) => [n, { mime: "text/plain", hash: md5(v.at(-1)!), was: v.slice(0, -1).map(md5) }])) }));
  }
  const blobs = new Map<string, Uint8Array>(), cid = (b: Uint8Array) => "b" + createHash("sha256").update(b).digest("hex");
  const put = (s: string) => { const b = bytes(s); blobs.set(cid(b), b); return { ref: { $link: cid(b) } }; };
  const recs = records.map(([did, id, text, files = {}], i) => ({ uri: `at://${did}/com.lopecode.module/${i}`, cid: "c" + i,
    value: { id, createdAt: String(i), source: put(text + "\n"), attachments: Object.entries(files).map(([name, s]) => ({ name, blob: put(s) })) } }));
  const at = { repositories: [THEM, ME], blobCid: async (b: Uint8Array) => cid(b), getBlob: async (_: string, c: string) => blobs.get(c),
    listRecords: async (did: string) => recs.filter((r) => r.uri.includes(did)) };
  return (ids: string[]) => plan(at, readLibrary(dir), ME, ids);
}

test("a first version follows the one another repository has, when its text is known", async () => {
  const go = rig({ "@a/m": { texts: ["1", "2"] }, "@a/n": { texts: ["1"] }, "@a/o": { texts: ["1"] } }, [[THEM, "@a/m", "1"], [THEM, "@a/n", "strange"]]);
  const p = await go(["@a/m", "@a/n", "@a/o"]);
  expect(p.modules.map((m) => [m.id, m.prev?.uri])).toEqual([["@a/m", `at://${THEM}/com.lopecode.module/0`], ["@a/n", undefined], ["@a/o", undefined]]);
});
test("published already: nothing; an earlier version is published: the new one follows it", async () => {
  const go = rig({ "@a/m": { texts: ["1"] }, "@a/n": { texts: ["1", "2"] } }, [[ME, "@a/m", "1"], [ME, "@a/n", "1"], [THEM, "@a/n", "2"]]);
  const p = await go(["@a/m", "@a/n"]);
  expect(p.same).toEqual(["@a/m"]);
  expect(p.modules.map((m) => [m.id, m.prev.uri])).toEqual([["@a/n", `at://${ME}/com.lopecode.module/1`]]);
});
test("a version that modules/ does not know is not published over, in text or in a file", async () => {
  const go = rig({ "@a/m": { texts: ["1", "2"] }, "@a/n": { texts: ["1"], files: { f: ["x", "y"] } } }, [[ME, "@a/m", "web"], [ME, "@a/n", "1", { f: "web" }]]);
  const p = await go(["@a/m", "@a/n"]);
  expect(p.modules).toEqual([]);
  expect(p.refused.map((r) => r.id)).toEqual(["@a/m", "@a/n"]);
  expect(p.refused[0].why).toContain("published from somewhere else");
});
test("a changed, an added and a state file", async () => {
  const files = { f: ["x", "y"] };
  const go = rig({ "@a/old": { texts: ["1"], files }, "@a/none": { texts: ["1"], files }, "@a/state": { texts: ["1"], files, state: ["f"] }, "@a/same": { texts: ["1"], files } },
    [[ME, "@a/old", "1", { f: "x" }], [ME, "@a/none", "1"], [ME, "@a/state", "1", { f: "mine" }], [ME, "@a/same", "1", { f: "y" }]]);
  const p = await go(["@a/old", "@a/none", "@a/state", "@a/same"]);
  expect(p.modules.map((m) => m.id)).toEqual(["@a/old", "@a/none"]);
  expect(p.same).toEqual(["@a/state", "@a/same"]);
});
test("an import that is not published comes along; one that is, is pinned", async () => {
  const go = rig({ "@a/app": { texts: ["1"], imports: ["@a/new", "@a/done", "@a/far"] }, "@a/new": { texts: ["1"] }, "@a/done": { texts: ["1"] } }, [[ME, "@a/done", "1"], [THEM, "@a/far", "1"]]);
  const p = await go(["@a/app"]);
  expect(p.modules.map((m) => m.id)).toEqual(["@a/app", "@a/new"]);
  expect([p.pins.get("@a/done")!.uri, p.pins.get("@a/far")!.uri]).toEqual([`at://${ME}/com.lopecode.module/0`, `at://${THEM}/com.lopecode.module/1`]);
});
test("ids from the changed paths of a push", () => {
  expect(idsIn(["modules/README.md", "modules/@a/m.js", "modules/@a/m.json", "modules/@a/n/f x.gz", "notebooks/@a_m.html"], ["@a/z"])).toEqual(["@a/m", "@a/n"]);
  expect(idsIn(["modules"], ["@a/z"])).toEqual(["@a/z"]);
});
