// Regression tests for the browserless corpus gate. Every case here is a real
// false positive or real miss found while building it against the 221-notebook corpus.
//
//   bun test tests/tools/preflight.test.ts
import { test, expect } from "bun:test";
import { checkHtml, mergeBaseline } from "../../tools/lope-preflight.ts";
import { mkdtempSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, resolve } from "node:path";
import { placeBefore } from "../../tools/repair/lope-fix-attachment-order.ts";

const kinds = (html: string) => checkHtml(html).map((p) => p.kind);
const boot = (mains: string[]) =>
  `<script id="bootconf.json" type="text/plain" data-mime="application/json">\n${JSON.stringify({ mains })}</script>`;
const mod = (id: string, body: string) =>
  `<script id="${id}" \n  type="text/plain"\n  data-mime="application/javascript"\n>\n${body}</script>`;
const att = (id: string, mime = "text/markdown") =>
  `<script id="${id}" type="text/plain" data-mime="${mime}">\nx</script>`;
// the exporter emits `new Map([<names>].map((name) => {...}))` — names only
const loader = (...names: string[]) =>
  `const fileAttachments = new Map([${names.map((n) => JSON.stringify(n)).join(",")}].map((name) => {\n  const module_name = "@a/b";\n  return [name, {url: 1}];\n}));`;

test("a clean notebook has no findings", () => {
  expect(kinds(boot(["@a/b"]) + mod("@a/b", "function define(){}"))).toEqual([]);
});

test("unparseable module source is reported", () => {
  expect(kinds(boot(["@a/b"]) + mod("@a/b", "function define({"))).toContain("syntax");
});

test("base64+gzip blocks hold bytes, not source, so are not parsed", () => {
  // 663 false `syntax` findings came from parsing vendored gzipped bundles
  const packed = `<script id="@a/b/lib.js.gz" type="text/plain"\n  data-mime="application/javascript"\n  data-encoding="base64+gzip"\n>\nH4sIAAAA!!!not-js</script>`;
  expect(kinds(boot(["@a/b"]) + packed + mod("@a/b", "function define(){}"))).toEqual([]);
});

test("a missing imported module is reported, but only inside the mains closure", () => {
  const live = boot(["@a/b"]) + mod("@a/b", `main.define("module @a/gone", () => 1);`);
  expect(kinds(live)).toContain("missing-import");
  // same module, not reachable from mains: the lazy runtime never instantiates it
  const lazy = boot(["@a/other"]) + mod("@a/other", "function define(){}") +
    mod("@a/b", `main.define("module @a/gone", () => 1);`);
  expect(kinds(lazy)).toContain("missing-import-lazy");
  expect(kinds(lazy)).not.toContain("missing-import");
});

test("Observable document-id imports and codegen templates are not block ids", () => {
  // 1577 false findings: `module 1` / `module d/<hex>@n` resolve via the importmap,
  // and `module ${m}` is exporter codegen inside a string literal
  const src = [
    'main.define("module 1", () => 1);',
    'main.define("module d/1a2b3c4d5e6f7a8b@942", () => 1);',
    "const gen = 'main.define(\"module ${ m }\")';",
  ].join("\n");
  expect(kinds(boot(["@a/b"]) + mod("@a/b", src))).toEqual([]);
});

test("an attachment emitted after its module violates the ordering rule", () => {
  const src = loader("doc.md");
  const after = boot(["@a/b"]) + mod("@a/b", src) + att("@a/b/doc.md");
  expect(kinds(after)).toEqual(["attachment-after-module"]);
  const before = boot(["@a/b"]) + att("@a/b/doc.md") + mod("@a/b", src);
  expect(kinds(before)).toEqual([]);
});

test("ordering applies to blocks a module reads off the DOM, not just its loader map", () => {
  // markdown-wiki finds its own docs by querySelectorAll, so they are never in a map
  const after = (src: string) => kinds(boot(["@a/b"]) + mod("@a/b", src) + att("@a/b/undeclared.md"));
  expect(after(`const docs = document.querySelectorAll('script[type="text/plain"]');`)).toEqual(["attachment-after-module"]);
  expect(after(`const doc = lopecode.contentSync("@a/b/undeclared.md");`)).toEqual(["attachment-after-module"]);
  expect(after(`main.variable().define(["FileAttachment"], (FileAttachment) => 1);`)).toEqual(["attachment-after-module"]);
});

test("a module that reads no block during define() may come before blocks under its id", () => {
  // thetarot.online's deck is hoisted ahead of 1.5 MB of scans that a consumer reads later (812455dc)
  const html = boot(["@a/b"]) + mod("@a/b", "function define(){}") + att("@a/b/undeclared.md");
  expect(kinds(html)).toEqual([]);
  // prose about the mechanisms is not a call
  const prose = "const note = 'uses contentSync and querySelectorAll on a FileAttachment';";
  expect(kinds(boot(["@a/b"]) + mod("@a/b", prose) + att("@a/b/undeclared.md"))).toEqual([]);
});

test("a block reachable both ways is reported once", () => {
  const src = loader("doc.md");
  expect(kinds(boot(["@a/b"]) + mod("@a/b", src) + att("@a/b/doc.md")).length).toBe(1);
});

test("percent-encoded attachment ids match their loader-map name", () => {
  const src = loader("lib@5.js.gz");
  const html = boot(["@a/b"]) + att("@a/b/lib%405.js.gz") + mod("@a/b", src);
  expect(kinds(html)).toEqual([]);
});

test("a declared attachment with no block at all is reported missing", () => {
  const src = loader("gone.md");
  expect(kinds(boot(["@a/b"]) + mod("@a/b", src))).toContain("missing-attachment");
});

test("a bootconf main that is not embedded is reported", () => {
  expect(kinds(boot(["@a/absent"]))).toContain("missing-main");
});

test("duplicate block ids are reported", () => {
  const html = boot(["@a/b"]) + mod("@a/b", "function define(){}") + mod("@a/b", "function define(){}");
  expect(kinds(html)).toContain("duplicate");
});

// --------------------------------------------------------------------- reordering

test("placeBefore moves a stray block ahead of its owner and changes nothing else", () => {
  const before = boot(["@a/b"]) + mod("@a/b", "function define(){}") + att("@a/b/doc.md");
  const { html, moved } = placeBefore(before);
  expect(moved).toEqual(["@a/b/doc.md"]);
  expect(html.length).toBe(before.length);            // a pure permutation
  expect(html.indexOf("@a/b/doc.md")).toBeLessThan(html.indexOf('id="@a/b" '));
  expect(checkHtml(html)).toEqual([]);
});

test("placeBefore keeps the relative order of a group", () => {
  const before = boot(["@a/b"]) + mod("@a/b", "function define(){}") +
    att("@a/b/one.md") + att("@a/b/two.md") + att("@a/b/three.md");
  const { html } = placeBefore(before);
  expect(html.indexOf("one.md")).toBeLessThan(html.indexOf("two.md"));
  expect(html.indexOf("two.md")).toBeLessThan(html.indexOf("three.md"));
  expect(html.length).toBe(before.length);
});

test("placeBefore is idempotent and leaves compliant documents untouched", () => {
  const ok = boot(["@a/b"]) + att("@a/b/doc.md") + mod("@a/b", "function define(){}");
  expect(placeBefore(ok).moved).toEqual([]);
  expect(placeBefore(ok).html).toBe(ok);
  const fixed = placeBefore(boot(["@a/b"]) + mod("@a/b", "function define(){}") + att("@a/b/doc.md")).html;
  expect(placeBefore(fixed).moved).toEqual([]);
});

test("placeBefore ignores a block whose owner is not a module in this document", () => {
  const html = boot([]) + att("@nobody/here/doc.md");
  expect(placeBefore(html).moved).toEqual([]);
});

// An observed cell defined WITHOUT the `$def` helper. corepox-map and corepox-game both
// write their views this way, and the regex the gate used to rely on could not see it,
// so importing them produced permanent false `missing-export` findings.
const observedDefine = (name: string) =>
  `export default function define(runtime, observer) {\n` +
  `  const main = runtime.module();\n` +
  `  main.variable(observer(${JSON.stringify(name)})).define(${JSON.stringify(name)}, ["html"], (html) => html\`<i></i>\`);\n` +
  `  return main;\n}`;
const importerOf = (mod: string, name: string) =>
  `export default function define(runtime, observer) {\n` +
  `  const main = runtime.module();\n` +
  `  main.define("module ${mod}", async () => runtime.module((await import("/${mod}.js?v=4")).default));\n` +
  `  main.define(${JSON.stringify(name)}, ["module ${mod}", "@variable"], (_, v) => v.import(${JSON.stringify(name)}, _));\n` +
  `  return main;\n}`;

test("a cell defined through main.variable(observer(n)).define(n, ...) counts as an export", () => {
  const html = boot(["@a/importer"]) + mod("@a/b", observedDefine("viewof galaxyMap")) +
    mod("@a/importer", importerOf("@a/b", "viewof galaxyMap"));
  expect(kinds(html)).toEqual([]);
});

test("a define on a module built inside a cell body is not that block's export", () => {
  // `@tomlarkworthy/modules` and `svg-lens` both call `.define("name", ...)` on modules they
  // create at runtime; counting those would silence real missing exports.
  const inner =
    `export default function define(runtime, observer) {\n` +
    `  const main = runtime.module();\n` +
    `  main.variable(observer()).define(null, [], () => {\n` +
    `    const mod = runtime.module();\n` +
    `    mod.variable().define("galaxyMap", [], () => 1);\n` +
    `    return mod;\n  });\n  return main;\n}`;
  const html = boot(["@a/importer"]) + mod("@a/b", inner) +
    mod("@a/importer", importerOf("@a/b", "galaxyMap"));
  expect(kinds(html)).toEqual(["missing-export"]);
});

// ------------------------------------------------------------ --update-baseline

// Deliberately non-canonical: unsorted keys, `kind` before `detail`, and a key whose
// notebook does not exist. Only the named targets may change.
const P = (kind: string, detail: string) => ({ kind, detail });
const messy = () => ({
  "z/nb.html": [P("syntax", "b"), P("duplicate", "a")],
  "ghost/deleted.html": [P("syntax", "x")],
  "a/nb.html": [P("unused-dep", "u")],
});

test("mergeBaseline rewrites only target keys and keeps every other entry as it was", () => {
  const base = messy();
  const { out, added, changed, removed } = mergeBaseline(base, { "m/new.html": [P("syntax", "n")] }, ["m/new.html"]);
  expect([added, changed, removed]).toEqual([1, 0, 0]);
  // ghost kept; untouched entries keep key order, field order and problem order
  // (the new key goes before the first existing key that sorts after it: "z/nb.html")
  expect(JSON.stringify(out)).toBe(JSON.stringify({
    "m/new.html": [{ detail: "n", kind: "syntax" }],
    "z/nb.html": base["z/nb.html"],
    "ghost/deleted.html": base["ghost/deleted.html"],
    "a/nb.html": base["a/nb.html"],
  }));
});

test("mergeBaseline: an unchanged target is a byte-identical no-op", () => {
  const base = messy();
  const { out, changed } = mergeBaseline(base, { "a/nb.html": [P("unused-dep", "u")] }, ["a/nb.html"]);
  expect(changed).toBe(0);
  expect(JSON.stringify(out)).toBe(JSON.stringify(base));
});

test("mergeBaseline removes a key only for a clean target, a named gone path, or the sweep list", () => {
  expect(Object.keys(mergeBaseline(messy(), {}, ["a/nb.html"]).out)).toEqual(["z/nb.html", "ghost/deleted.html"]);
  expect(Object.keys(mergeBaseline(messy(), {}, ["ghost/deleted.html"], ["ghost/deleted.html"]).out))
    .toEqual(["z/nb.html", "a/nb.html"]);
  expect(Object.keys(mergeBaseline(messy(), {}, [], [], ["ghost/deleted.html"]).out)).toEqual(["z/nb.html", "a/nb.html"]);
});

test("mergeBaseline puts a new key in sorted position in a sorted file", () => {
  const base = { "a.html": [P("x", "1")], "c.html": [P("x", "3")] };
  expect(Object.keys(mergeBaseline(base, { "b.html": [P("x", "2")] }, ["b.html"]).out)).toEqual(["a.html", "b.html", "c.html"]);
});

test("--update-baseline with a path keeps entries for notebooks missing on disk", () => {
  const ROOT = resolve(import.meta.dir, "../..");
  const dir = mkdtempSync(join(tmpdir(), "preflight-baseline-"));
  const nb = join(dir, "n.html");
  writeFileSync(nb, boot(["@a/b"]) + mod("@a/b", "function define({"));
  const rel = relative(ROOT, nb);
  const basePath = join(dir, "baseline.json");
  const base = { "lopecode/notebooks/ghost-deleted.html": [{ detail: "x", kind: "syntax" }] };
  writeFileSync(basePath, JSON.stringify(base, null, 1) + "\n");
  const r = Bun.spawnSync(["bun", join(ROOT, "tools/lope-preflight.ts"), "--update-baseline", basePath, nb],
    { cwd: ROOT, stdin: "ignore", stdout: "pipe", stderr: "pipe" });
  expect(r.exitCode).toBe(0);
  expect(r.stdout.toString()).toContain("1 added, 0 changed, 0 removed");
  const out = JSON.parse(readFileSync(basePath, "utf8"));
  expect(out["lopecode/notebooks/ghost-deleted.html"]).toEqual(base["lopecode/notebooks/ghost-deleted.html"]);
  expect(out[rel].map((p: any) => p.kind)).toContain("syntax");
  // a notebook path in the baseline slot is refused, not overwritten with JSON
  const bad = Bun.spawnSync(["bun", join(ROOT, "tools/lope-preflight.ts"), "--update-baseline", nb],
    { cwd: ROOT, stdin: "ignore", stdout: "pipe", stderr: "pipe" });
  expect(bad.exitCode).toBe(2);
  expect(readFileSync(nb, "utf8")).toContain("function define({");
}, 30_000);
