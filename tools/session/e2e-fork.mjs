/** The saved form of a notebook opened with ?open= (spec R6), in Chromium, against the owner's real bundles (needs the network; not in test.sh).
 *  lopefeed.html is served at a fake sandbox origin. For each bundle, Download .html is pressed twice:
 *  with no edit, the file holds exactly the bundle's files (ids, order and blob CIDs);
 *  after one edit to the bundle's main module, only that module's block differs, and the bundle's title and mains are kept.
 *  usage: node tools/session/e2e-fork.mjs [lopefeed.html | live] [rkey ...]
 *  live: no fake host; lopecode.com/?open= redirects to a real <id>.sandbox-lopecode.com, which serves the published lopefeed. */
import { chromium } from "playwright";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";

const [file = "lopecode/notebooks/lopefeed.html", ...rkeys] = process.argv.slice(2);
const LIVE = file === "live", HOST = "https://k3x7q2m4abcde.sandbox-lopecode.com", DID = "did:plc:j7nm3lrd5h7fm3sfhcv3lhfv", OUT = "tools/scratch/host/fork";
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
let failed = 0;
const step = async (name, fn) => { try { console.log("ok", name, (await fn()) ?? ""); } catch (e) { failed++; console.log("not ok", name, "\n ", e.message.split("\n").slice(0, 6).join("\n  ")); } };

const scope = () => __ojs_runtime.mains.get("@tomlarkworthy/session")._scope;
const download = async (p, name) => {
  const [d] = await Promise.all([p.waitForEvent("download", { timeout: 120000 }), p.evaluate(() => __ojs_runtime.mains.get("@tomlarkworthy/session")._scope.get("sessionWork")._value.actions["Download .html"]())]);
  const path = `${OUT}/${name}.html`;
  await d.saveAs(path);
  return path;
};
const compare = (p, uri, path) => p.evaluate(async ([uri, html]) => { // the downloaded file's blocks against the bundle record's files
  const find = (n) => [...__ojs_runtime._variables].find((v) => v._name === n && typeof v._value === "function")._value;
  const record = await find("getRecord")(uri), got = await find("extractFiles")(html), want = record.value.files;
  const strip = (f) => find("blobCid")(f.bytes); // a bundle keeps every byte of a block
  const cids = await Promise.all(got.map(strip));
  return { title: record.value.title, want: want.map((f) => [f.id, f.blob.ref.$link]), got: got.map((f, i) => [f.id, cids[i]]) };
}, [uri, readFileSync(path, "utf8")]);
const edit = (p, id, mark) => p.evaluate(([id, mark]) => { // a plain cell with no inputs, redefined as the editor would
  const v = [...__ojs_runtime._variables].find((v) => v._module === __ojs_runtime.mains.get(id) && v._name && !/^(viewof|mutable|initial|module )/.test(v._name) && v._inputs.length === 0 && /^function/.test(v._definition.toString()) && typeof v._value !== "function"); // not a function another cell calls
  v.define(v._name, [], eval(`() => "${mark}"`));
  return v._name;
}, [id, mark]);

for (const rkey of rkeys.length ? rkeys : ["inputs-reference", "suminagashi", "sheet"]) {
  const uri = `at://${DID}/com.lopecode.bundle/${rkey}`, ctx = await browser.newContext({ acceptDownloads: true }), p = await ctx.newPage(), errors = [];
  if (!LIVE) await ctx.route(HOST + "/**", (r) => r.fulfill({ status: 200, contentType: "text/html", body: readFileSync(file) }));
  p.on("pageerror", (e) => errors.push(e.message.slice(0, 160)));
  await p.goto((LIVE ? "https://lopecode.com" : HOST) + "/?open=" + encodeURIComponent(uri));
  if (LIVE) assert.match(new URL(p.url()).hostname, /^[a-z2-7]{13}\.sandbox-lopecode\.com$/);
  await p.waitForFunction(() => window.__ojs_runtime?.mains?.get("@tomlarkworthy/session")?._scope.get("openOnLoad")?._value, null, { timeout: 120000 });
  const main = await p.evaluate(() => __ojs_runtime.mains.get("@tomlarkworthy/session")._scope.get("openOnLoad")._value.booted[0]);
  await p.waitForTimeout(8000); // past the scans of the boot, and sheet's cells made at render time
  await step(`${rkey}: no edit gives the bundle as published`, async () => {
    const r = await compare(p, uri, await download(p, rkey + "-0"));
    const changed = await p.evaluate(() => __ojs_runtime.mains.get("@tomlarkworthy/session")._scope.get("viewof sessionRows")._value.value.filter((r) => r.edited || r.made).map((r) => r.id));
    if (rkey === "sheet") { // sheet makes its alias cells at render, so its own block reads as changed (the spec's sheet question)
      assert.deepEqual(r.got.filter(([id, cid]) => !r.want.some(([w, c]) => w === id && c === cid)).map(([id]) => id), ["@tomlarkworthy/sheet"]);
      return `${r.want.length} files, sheet's own block differs, as accepted`;
    }
    assert.deepEqual(r.got, r.want, `rows read as changed: ${JSON.stringify(changed)}`);
    return `${r.want.length} files`;
  });
  await step(`${rkey}: one edit replaces that module alone`, async () => {
    const mark = "FORK_" + Date.now();
    await edit(p, main, mark);
    await p.waitForFunction((id) => __ojs_runtime.mains.get("@tomlarkworthy/session")._scope.get("viewof sessionRows")._value.value.find((r) => r.id === id)?.edited, main, { timeout: 20000 });
    const path = await download(p, rkey + "-1"), r = await compare(p, uri, path), html = readFileSync(path, "utf8");
    const differ = r.got.filter(([id, cid], i) => !r.want.some(([w, c]) => w === id && c === cid)).map(([id]) => id);
    assert.deepEqual(differ, [main], "blocks that differ from the bundle");
    assert.deepEqual(r.got.map(([id]) => id), r.want.map(([id]) => id), "block ids or order");
    assert.ok(html.includes(mark), "the edit is not in the file");
    const ls = JSON.parse(execFileSync("tools/lope", ["ls", path, "--json"], { encoding: "utf8" }));
    return `title ${JSON.stringify(ls.title ?? r.title)}, mains ${JSON.stringify(ls.mains ?? ls.bootconf?.mains)}`;
  });
  if (errors.length) console.log("  pageerrors", errors);
  await ctx.close();
}
await step("lopecode-tour: the session head lists the shared modules that run in another version (R13)", async () => {
  const uri = `at://${DID}/com.lopecode.bundle/tomlarkworthy-lopecode-tour`, ctx = await browser.newContext(), p = await ctx.newPage();
  if (!LIVE) await ctx.route(HOST + "/**", (r) => r.fulfill({ status: 200, contentType: "text/html", body: readFileSync(file) }));
  await p.goto((LIVE ? "https://lopecode.com" : HOST) + "/?open=" + encodeURIComponent(uri));
  if (LIVE) assert.match(new URL(p.url()).hostname, /^[a-z2-7]{13}\.sandbox-lopecode\.com$/);
  await p.waitForFunction(() => window.__ojs_runtime?.mains?.get("@tomlarkworthy/session")?._scope.get("openOnLoad")?._value, null, { timeout: 120000 });
  const r = await p.evaluate(() => { const s = __ojs_runtime.mains.get("@tomlarkworthy/session")._scope;
    const head = s.get("sessionHead")._value({ publishPage() {} });
    return { differs: s.get("viewof sessionState")._value.value.page?.differs, text: [...head.querySelectorAll(".ses-from")].map((e) => e.textContent).join(" | ") }; });
  await ctx.close();
  for (const id of ["@tomlarkworthy/runtime-sdk", "@tomlarkworthy/module-map"]) assert.ok(r.differs?.includes(id), id + " not in " + JSON.stringify(r.differs));
  assert.match(r.text, /shared modules? runs? here in another version/);
  assert.doesNotMatch(r.text, /upgrade/i);
  return `${r.differs.length}: ${r.text.split(" | ").pop().slice(0, 160)}`;
});
await browser.close();
process.exit(failed ? 1 : 0);
