/** Opening a published notebook for editing with ?open=at://…, in Chromium, against the owner's real bundles (needs the network; not in test.sh).
 *  node tools/session/e2e-open.mjs           PAGE (default lopefeed.html) in NOTEBOOKS (default lopecode/notebooks)
 *  opens: each notebook loads, boots, takes its title and layout, and its session row has the bundle as origin, with no cell errors
 *  reload: an edit made after the open is back after a reload of the same address, file:// and http
 *  two origins: a second notebook on another origin has none of the first one's edits
 *  busy notebook: an edit to lopecode-tour, which redefines a cell ~16 times a second, reaches its row within 5 s */
import {chromium} from "playwright";
import {createServer} from "node:http";
import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import assert from "node:assert/strict";
const file = resolve(process.env.NOTEBOOKS || "lopecode/notebooks", process.env.PAGE || "lopefeed.html"), DID = "did:plc:j7nm3lrd5h7fm3sfhcv3lhfv";
const bundle = (rkey) => `at://${DID}/com.lopecode.bundle/${rkey}`;
const server = createServer((req, res) => { res.setHeader("content-type", "text/html"); res.end(readFileSync(file)); }).listen(0, "127.0.0.1");
await new Promise((ok) => server.on("listening", ok));
const http = (host) => `http://${host}.localhost:${server.address().port}/page.html`;
const browser = await chromium.launch();
let failed = 0;
const step = async (name, fn) => { try { console.log("ok  ", name, (await fn()) ?? ""); } catch (e) { failed++; console.log("FAIL", name, e.message.split("\n")[0]); } };
const open = async (context, base, rkey) => {
  const p = await context.newPage(), errors = [];
  p.on("pageerror", (e) => errors.push(e.message.slice(0, 160)));
  await p.goto(base + "?open=" + encodeURIComponent(bundle(rkey)));
  await p.waitForFunction(() => window.__ojs_runtime?.mains?.get("@tomlarkworthy/session")?._scope.get("openOnLoad")?._value, null, {timeout: 90000});
  return {p, errors, opened: await p.evaluate(() => __ojs_runtime.mains.get("@tomlarkworthy/session")._scope.get("openOnLoad")._value)};
};
const row = (p, id) => p.evaluate((id) => __ojs_runtime.mains.get("@tomlarkworthy/session")._scope.get("viewof sessionRows")._value.value.find((r) => r.id === id) ?? null, id);
const waitRow = (p, id, test) => p.waitForFunction(([id, test]) => { const r = __ojs_runtime.mains.get("@tomlarkworthy/session")._scope.get("viewof sessionRows")._value.value.find((r) => r.id === id); return r && new Function("r", "return " + test)(r); }, [id, test], {timeout: 20000});
const edit = (p, id, mark) => p.evaluate(([id, mark]) => { // a plain cell with no inputs, redefined as the editor would
  const v = [...__ojs_runtime._variables].find((v) => v._module === __ojs_runtime.mains.get(id) && v._name && !/^(viewof|mutable|initial|module )/.test(v._name) && v._inputs.length === 0 && /^function/.test(v._definition.toString()));
  v.define(v._name, [], eval(`() => "${mark}"`));
  return v._name;
}, [id, mark]);
const marked = (p, mark) => p.evaluate((mark) => [...__ojs_runtime._variables].filter((v) => v._definition.toString().includes(mark)).map((v) => v._name), mark);

for (const rkey of ["inputs-reference", "suminagashi", "tomlarkworthy-lopecode-tour"]) await step("opens " + rkey, async () => {
  const context = await browser.newContext(), {p, errors, opened} = await open(context, "file://" + file, rkey), id = opened.booted[0];
  assert.ok(id, "booted nothing: " + JSON.stringify(opened));
  await waitRow(p, id, "r.origin?.via === 'page'");
  const r = await row(p, id), state = await p.evaluate((id) => ({title: document.title, hash: location.hash,
    errors: [...__ojs_runtime._variables].filter((v) => v._module === __ojs_runtime.mains.get(id) && v._error).map((v) => v._name)}), id);
  assert.equal(r.origin.uri, bundle(rkey));
  assert.equal(r.edited, false);
  assert.equal(state.title, opened.title);
  assert.equal(state.hash, opened.hash);
  assert.deepEqual(state.errors, []);
  assert.deepEqual(errors, []);
  await context.close();
  return `${opened.added.length} modules added, ${opened.differs.length} differ`;
});

for (const [label, base] of [["file://", "file://" + file], ["http", http("a")]]) await step("an edit survives a reload, " + label, async () => {
  const context = await browser.newContext(), {p} = await open(context, base, "inputs-reference"), A = "@tomlarkworthy/inputs-reference", mark = "EDITED-" + Date.now();
  await p.waitForTimeout(2500); // local-change-history takes changes in a module's first second for its loading
  const name = await edit(p, A, mark);
  await waitRow(p, A, "r.edited");
  await p.waitForTimeout(3000);
  await p.reload();
  await p.waitForFunction(() => window.__ojs_runtime?.mains?.get("@tomlarkworthy/session")?._scope.get("openOnLoad")?._value, null, {timeout: 90000});
  await waitRow(p, A, "r.edited");
  assert.deepEqual(await marked(p, mark), [name]);
  if (label === "http") {
    const other = await open(context, http("b"), "suminagashi");
    await other.p.waitForTimeout(6000);
    assert.deepEqual(await marked(other.p, mark), [], "the edit replayed into another origin's notebook");
  }
  await context.close();
  return name;
});

await step("an edit to a busy notebook reaches its row", async () => {
  const context = await browser.newContext(), {p} = await open(context, "file://" + file, "tomlarkworthy-lopecode-tour"), T = "@tomlarkworthy/lopecode-tour";
  await p.waitForTimeout(5000);
  await edit(p, T, "EDITED");
  const t0 = Date.now();
  await p.waitForFunction((T) => __ojs_runtime.mains.get("@tomlarkworthy/session")._scope.get("viewof sessionRows")._value.value.find((r) => r.id === T)?.edited, T, {timeout: 5000});
  await context.close();
  return `${Date.now() - t0} ms`;
});

await browser.close();
server.close();
console.log(failed ? `${failed} failed` : "all passed");
process.exit(failed ? 1 : 0);
