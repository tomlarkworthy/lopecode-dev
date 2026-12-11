// lope-sync `mains` and spec-sync's insert-only add of unlisted modules.
//
//   bun test tests/tools/lope-sync.test.ts
import { test, expect } from "bun:test";
import { mkdtempSync, writeFileSync, readFileSync, copyFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { blockSpans, blockContent } from "../../tools/lib/notebook-blocks.ts";
import { cmdMains, cmdSpecSync, bootconfIn, blocksIn, jsonTopLevelValueSpan } from "../../tools/lope-sync.ts";

const ROOT = resolve(import.meta.dir, "../..");

const capture = (fn: () => number): [number, string] => {
  const lines: string[] = [];
  const log = console.log, err = console.error;
  console.log = console.error = (...a: unknown[]) => { lines.push(a.join(" ")); };
  try { return [fn(), lines.join("\n")]; } finally { console.log = log; console.error = err; }
};
const tmpDir = (p: string) => mkdtempSync(join(tmpdir(), p));

// The writer module comes FIRST and quotes a bootconf.json opener whose body also
// has a "mains" key — the text a regex edit used to hit.
const writer =
  `<script id="@a/writer" \n  type="text/plain"\n  data-mime="application/javascript"\n>\n` +
  `  const t = '<script id="bootconf.json">{"mains": ["@a/writer"]}<\\/script>';\n</script>`;
const bootconf =
  `<script id="bootconf.json" \n  type="text/plain"\n  data-mime="application/json"\n>\n` +
  `{\n  "mains": [\n    "@a/writer",\n    "@a/tail"\n  ],\n  "hash": "#view=S100(@a/writer)",\n  "headless": true\n}\n</script>`;
const tail = `<script id="@a/tail" type="text/plain" data-mime="application/javascript">\nconst t = 1;</script>`;
const extra = `<script id="@a/extra" type="text/plain" data-mime="application/javascript">\nconst e = 1;</script>`;
const fixture = `<html><body>\n${writer}\n\n${extra}\n\n${bootconf}\n\n${tail}\n</body></html>`;

const nb = (html = fixture) => {
  const p = join(tmpDir("mains-"), "n.html");
  writeFileSync(p, html);
  return p;
};

test("jsonTopLevelValueSpan finds only the top-level key", () => {
  const t = `{"a": {"mains": [1]}, "mains" : [ "x", "]" ] , "b": 2}`;
  const [s, e] = jsonTopLevelValueSpan(t, "mains")!;
  expect(t.slice(s, e)).toBe(`[ "x", "]" ]`);
  expect(jsonTopLevelValueSpan(t, "nope")).toBeNull();
});

test("mains list prints the real block's mains, not the writer's template", () => {
  const [code, out] = capture(() => cmdMains(nb(), { op: "list" }));
  expect(code).toBe(0);
  expect(out.split("\n")).toEqual(["@a/writer", "@a/tail"]);
});

test("mains add appends, keeps the layout, and leaves every other byte alone", () => {
  const p = nb();
  expect(capture(() => cmdMains(p, { op: "add", module: "@a/extra" }))[0]).toBe(0);
  const after = readFileSync(p, "utf8");
  expect(after).toBe(fixture.replace(`"@a/tail"\n  ]`, `"@a/tail",\n    "@a/extra"\n  ]`));
  expect(bootconfIn(after)!.mains).toEqual(["@a/writer", "@a/tail", "@a/extra"]);
  expect(blockContent(after, "@a/writer")).toBe(blockContent(fixture, "@a/writer"));
  expect(blockSpans(after).map((s) => s.id)).toEqual(blockSpans(fixture).map((s) => s.id));
});

test("mains add is idempotent", () => {
  const p = nb();
  capture(() => cmdMains(p, { op: "add", module: "@a/extra" }));
  const once = readFileSync(p, "utf8");
  const [code, out] = capture(() => cmdMains(p, { op: "add", module: "@a/extra" }));
  expect(code).toBe(0);
  expect(out).toContain("already in mains");
  expect(readFileSync(p, "utf8")).toBe(once);
});

test("mains add --before inserts ahead of the named main", () => {
  const p = nb();
  expect(capture(() => cmdMains(p, { op: "add", module: "@a/extra", before: "@a/tail" }))[0]).toBe(0);
  expect(bootconfIn(readFileSync(p, "utf8"))!.mains).toEqual(["@a/writer", "@a/extra", "@a/tail"]);
  const q = nb();
  expect(capture(() => cmdMains(q, { op: "add", module: "@a/extra", before: "@a/nope" }))[0]).toBe(1);
  expect(readFileSync(q, "utf8")).toBe(fixture);
});

test("mains remove then add restores the file byte for byte", () => {
  const p = nb();
  expect(capture(() => cmdMains(p, { op: "remove", module: "@a/tail" }))[0]).toBe(0);
  expect(bootconfIn(readFileSync(p, "utf8"))!.mains).toEqual(["@a/writer"]);
  expect(capture(() => cmdMains(p, { op: "add", module: "@a/tail" }))[0]).toBe(0);
  expect(readFileSync(p, "utf8")).toBe(fixture);
  expect(capture(() => cmdMains(p, { op: "remove", module: "@a/gone" }))[0]).toBe(0);
});

test("mains refuses an unknown notebook, a missing bootconf, and an unembedded module", () => {
  expect(capture(() => cmdMains("/nonexistent/n.html", { op: "list" }))[0]).toBe(1);
  const noConf = nb(`<html>${writer}\n${tail}</html>`);
  const [c1, o1] = capture(() => cmdMains(noConf, { op: "add", module: "@a/tail" }));
  expect(c1).toBe(1);
  expect(o1).toContain("no parseable top-level bootconf.json");
  const p = nb();
  expect(capture(() => cmdMains(p, { op: "add", module: "@a/not-embedded" }))[0]).toBe(1);
  expect(readFileSync(p, "utf8")).toBe(fixture);
});

// ----------------------------------------------------------------- spec-sync

const specFixture = (html: string, modules: Record<string, any>) => {
  const dir = tmpDir("specsync-");
  const p = join(dir, "n.html");
  writeFileSync(p, html);
  const bc = bootconfIn(html);
  writeFileSync(join(dir, "n.json"), JSON.stringify({ notebook: "n", bootconf: bc, modules }, null, 2) + "\n");
  return p;
};
const tomFixture = fixture.replaceAll("@a/", "@tomlarkworthy/");

test("spec-sync inserts an unlisted module, exits 1 once, then is stable at 0", () => {
  const hashes = blocksIn(tomFixture);
  const p = specFixture(tomFixture, {
    "@tomlarkworthy/writer": { hash: hashes.get("@tomlarkworthy/writer"), dependedBy: ["x"] },
    "@tomlarkworthy/tail": { hash: hashes.get("@tomlarkworthy/tail") },
  });
  const specPath = p.replace(/\.html$/, ".json");
  const before = JSON.parse(readFileSync(specPath, "utf8"));
  // the regeneration also returns a different writer entry: insert-only must ignore it
  const regen = () => ({ modules: {
    "@tomlarkworthy/writer": { hash: "zzz", dependsOn: ["changed"] },
    "@tomlarkworthy/extra": { hash: "stale-from-reader", dependsOn: ["@tomlarkworthy/tail"] },
  } });
  const [c1, o1] = capture(() => cmdSpecSync([p], false, false, regen));
  expect(c1).toBe(1);
  expect(o1).toContain("1 module entr(ies) added");
  const after = JSON.parse(readFileSync(specPath, "utf8"));
  expect(after.modules["@tomlarkworthy/writer"]).toEqual(before.modules["@tomlarkworthy/writer"]);
  expect(after.modules["@tomlarkworthy/extra"]).toEqual({ hash: hashes.get("@tomlarkworthy/extra"), dependsOn: ["@tomlarkworthy/tail"] });

  const bytes = readFileSync(specPath, "utf8");
  const [c2] = capture(() => cmdSpecSync([p], false, false, () => { throw new Error("must not regenerate"); }));
  expect(c2).toBe(0);
  expect(readFileSync(specPath, "utf8")).toBe(bytes);
});

test("spec-sync fails when an unlisted module cannot be added, and --check never regenerates", () => {
  const hashes = blocksIn(tomFixture);
  const p = specFixture(tomFixture, {
    "@tomlarkworthy/writer": { hash: hashes.get("@tomlarkworthy/writer") },
    "@tomlarkworthy/tail": { hash: hashes.get("@tomlarkworthy/tail") },
  });
  const specPath = p.replace(/\.html$/, ".json");
  const bytes = readFileSync(specPath, "utf8");
  const boom = () => { throw new Error("regen must not run"); };
  const [c0, o0] = capture(() => cmdSpecSync([p], true, false, boom));
  expect(c0).toBe(0);
  expect(o0).toContain("lacks  @tomlarkworthy/extra");
  const [c1, o1] = capture(() => cmdSpecSync([p], false, false, boom));
  expect(c1).toBe(1);
  expect(o1).toContain("could not be added");
  const [c2] = capture(() => cmdSpecSync([p], false, false, () => ({ modules: {} })));
  expect(c2).toBe(1);
  expect(readFileSync(specPath, "utf8")).toBe(bytes);
});

// End to end through the real `tools/lope ls --spec` on a copy of a corpus notebook.
// Fails with posix_spawn EBADF under the metadev harness (2026-12-11, old code too); run it in a plain shell.
const real = join(ROOT, "lopecode/notebooks/@tomlarkworthy_modules.html");
test.skipIf(!existsSync(real))("spec-sync CLI adds a dropped entry back via lope ls --spec", () => {
  const dir = tmpDir("specsync-real-");
  const html = join(dir, "@tomlarkworthy_modules.html");
  copyFileSync(real, html);
  const spec = JSON.parse(readFileSync(real.replace(/\.html$/, ".json"), "utf8"));
  delete spec.modules["@tomlarkworthy/flow-queue"];
  const specPath = html.replace(/\.html$/, ".json");
  writeFileSync(specPath, JSON.stringify(spec, null, 2) + "\n");
  const run = () => Bun.spawnSync(["bun", join(ROOT, "tools/lope-sync.ts"), "spec-sync", html], { cwd: ROOT, stdin: "ignore", stdout: "pipe", stderr: "pipe" }).exitCode;
  expect(run()).toBe(1);
  const after = JSON.parse(readFileSync(specPath, "utf8"));
  expect(after.modules["@tomlarkworthy/flow-queue"].hash).toBe(blocksIn(readFileSync(html, "utf8")).get("@tomlarkworthy/flow-queue"));
  // insert-only: every other entry is as it was, apart from hash restamps
  const noHash = (o: any) => Object.fromEntries(Object.entries<any>(o).map(([k, v]) => [k, { ...v, hash: undefined }]));
  const { ["@tomlarkworthy/flow-queue"]: _, ...rest } = after.modules;
  expect(noHash(rest)).toEqual(noHash(spec.modules));
  const bytes = readFileSync(specPath, "utf8");
  expect(run()).toBe(0);
  expect(readFileSync(specPath, "utf8")).toBe(bytes);
}, 60_000);
