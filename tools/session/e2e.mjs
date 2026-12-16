/** The whole journey in Chromium against fake-pds.mjs.   node tools/session/e2e.mjs [screenshot dir] */
import {chromium} from "playwright";
import {gunzipSync} from "node:zlib";
import {writeFileSync} from "node:fs";
import {resolve} from "node:path";
import assert from "node:assert/strict";
import {fakePds, ME, cidOf} from "./fake-pds.mjs";
const S = process.argv[2] || "tools/session", file = resolve(process.env.NOTEBOOKS || "lopecode/notebooks", process.env.PAGE || "lopefeed.html"), T = "@tomlarkworthy/";
const browser = await chromium.launch(), context = await browser.newContext({viewport: {width: 1000, height: 900}, acceptDownloads: true}), pds = await fakePds(context);
const open = async (f) => {
  const p = await context.newPage();
  p.on("pageerror", (e) => console.log("pageerror", e.message.slice(0, 200)));
  await p.goto("file://" + f + "#view=R100(S70(@tomlarkworthy/session),S30(@tomlarkworthy/session-state))"); // the panel must be on screen; PAGE may lay out other modules
  await p.waitForFunction(() => window.__ojs_runtime?.mains?.get("@tomlarkworthy/session")?._scope.get("viewof sessionRows")?._value?.value?.length > 20, null, {timeout: 60000});
  return p;
};
const edit = (p, id, text) => p.evaluate(({id, text}) => {
  const rt = __ojs_runtime, rows = [...rt._variables].filter((v) => v._inputs.length === 1 && v._inputs[0]._name === "md" && !v._name);
  const module = [...rt._variables].find((l) => l._name === "module " + id && l._value?._scope)._value, v = rows.find((v) => v._module === module);
  v.define(v._name, ["md"], new Function("md", "return md`" + text + "`"));
}, {id, text});
const chip = (p, text, timeout = 45000) => p.waitForFunction((t) => document.querySelector(".ses-chip:not([hidden])")?.textContent.includes(t), text, {timeout}).catch(async () => assert.fail(`chip: wanted "${text}", is "${await p.locator(".ses-chip").textContent()}"`));
const step = (n) => console.log("ok", n);
const drafts = () => [...pds.drafts.values()], htmlOf = (r) => gunzipSync(pds.blobs.get(r.value.page.ref.$link)).toString();
const A = T + "lopepage-urls", B = T + "runtime-sdk";

const kept = async (p, test, what) => { // the sessions in this browser; waitForFunction takes a Promise as true, so it cannot ask this
  for (let i = 0, list; i < 120; i++) { list = await p.evaluate(async () => (await (await __ojs_runtime.mains.get("@tomlarkworthy/session").value("localSessions")).list())); if (test(list)) return list; await p.waitForTimeout(500); }
  assert.fail(what);
};
const p = await open(file);
const TITLE = await p.evaluate(() => document.title);
assert.equal(await p.locator(".ses-chip").isVisible(), false); step("a page that is only read shows no status");
await edit(p, A, "edited one");
await chip(p, "only in this browser");
await kept(p, (l) => l.length === 1, "the edit is not in this browser"); step("an edit is kept in this browser");
await p.locator(".ses-chip").click();
await p.screenshot({path: S + "/e2e-1-local.png"});
await p.locator(".ses-pop button", {hasText: "Sign in to keep"}).click();
await p.locator(".ses-pop [name=handle]").fill("ada.example.com");
await p.screenshot({path: S + "/e2e-2-handle.png"});
await p.locator(".ses-pop [data-act=oauth]").click();
await chip(p, "saved");
assert.equal(drafts().length, 1);
assert.ok(htmlOf(drafts()[0]).includes("edited one"));
assert.deepEqual(drafts()[0].value.changed, [A]);
assert.ok(pds.asked[0].includes("space:com.lopecode.session") && !/repo:/.test(pds.asked[0])); step("sign-in asks for private sessions only, and the session is saved");

const copy = S + "/e2e-session.html";
writeFileSync(copy, htmlOf(drafts()[0]));
const q = await open(copy);
assert.equal(await q.evaluate(() => document.title), TITLE);
const rowsOf = (pg) => pg.evaluate(() => __ojs_runtime.mains.get("@tomlarkworthy/session")._scope.get("viewof sessionRows")._value.value.filter((r) => r.edited).map((r) => r.id));
assert.deepEqual(await rowsOf(q), [A]); step("the saved page opens with the same module marked as changed");

await edit(p, A, "edited two");
await chip(p, "saving"); await chip(p, "saved");
assert.ok(htmlOf(drafts()[0]).includes("edited two") && drafts().length === 1); step("the next edit goes to the same session");

await edit(q, B, "from the second tab");
await chip(q, "changed elsewhere");
assert.ok(!htmlOf(drafts()[0]).includes("from the second tab"));
await q.locator(".ses-chip").click();
await q.screenshot({path: S + "/e2e-3-conflict.png"});
await q.locator(".ses-pop button", {hasText: "Keep this as a new session"}).click();
await chip(q, "saved");
assert.equal(drafts().length, 2); step("a second tab does not overwrite the first, and its copy becomes a session");
await q.close();

const blank = await context.newPage(); // the history of changes would bring the second tab's edits, and its session, into the third
await blank.goto("file://" + S + "/e2e-1-local.png");
await blank.evaluate(() => new Promise((ok, no) => { const d = indexedDB.deleteDatabase("lopecode_history"); d.onsuccess = ok; d.onerror = no; })); await blank.close();
const r = await open(copy);
await edit(r, B, "first of the third tab"); await chip(r, "changed elsewhere");
await edit(r, B, "precious");
await r.waitForFunction(() => !document.querySelector(".ses-pop").hidden || document.querySelector(".ses-chip").click(), null, {timeout: 5000});
await r.waitForTimeout(800); // the edit is seen; no save has had time to run
await r.locator(".ses-pop button", {hasText: "Open newer"}).click();
await kept(p, (l) => l.some((s) => s.title === TITLE + " (older copy)"), "no copy was kept");
assert.ok(await p.evaluate(async (title) => { const s = await __ojs_runtime.mains.get("@tomlarkworthy/session").value("localSessions"), c = (await s.list()).find((x) => x.title === title + " (older copy)"); return (await s.get(c.id)).html.includes("precious"); }, TITLE)); step("opening the newer copy keeps this one, with its last edit");
await r.close();

await edit(p, B, "sdk edited");
await p.waitForFunction(() => document.querySelectorAll(".ses-item input").length === 2, null, {timeout: 20000});
await p.locator(`.ses-item[data-module="${B}"] .ses-disc`).click();
await p.screenshot({path: S + "/e2e-4-changed.png"});
await p.locator(`.ses-item[data-module="${A}"] input`).check();
await p.locator(".ses-bar button:enabled", {hasText: "Publish 1 module"}).waitFor();
await p.locator(`.ses-item[data-module="${B}"] input`).check();
await p.locator(".ses-bar button:enabled", {hasText: "Publish 2 modules"}).waitFor();
await p.locator(".ses-bar").scrollIntoViewIfNeeded();
await p.screenshot({path: S + "/e2e-5-select.png"});
await p.locator(".ses-bar button", {hasText: "Publish 2 modules"}).click();
await p.locator(".ses-bar", {hasText: "2 published"}).waitFor({timeout: 30000});
await p.screenshot({path: S + "/e2e-6-published.png"});
const modules = [...pds.repo].filter(([k]) => k.startsWith("com.lopecode.module/")).map(([, r]) => r.value);
assert.deepEqual(modules.map((m) => m.id).sort(), [A, B].sort());
assert.ok(pds.blobs.get(modules.find((m) => m.id === A).source.ref.$link).toString().includes("edited two"));
assert.equal(pds.asked.at(-1), "atproto repo:com.lopecode.module?action=create blob:*/*");
assert.ok(!(await p.evaluate(() => __ojs_runtime.mains.get("@tomlarkworthy/session")._scope.get("account")._value())).scopes.some((s) => s.startsWith("repo:"))); step("two modules are published with a permission that is not kept");
await p.waitForFunction(() => document.querySelectorAll(".ses-item input").length === 0, null, {timeout: 20000}); step("published modules are no longer listed as changed");
await p.locator(".ses-bar button", {hasText: "dismiss"}).click();
await edit(p, A, "edited three");
await p.locator(`.ses-item[data-module="${A}"] input`).check({timeout: 20000});
const missing = p.locator(".ses-bar .ses-focus", {hasText: "No published version was found of"}); await missing.waitFor({timeout: 30000});
assert.match(await missing.textContent(), /@tomlarkworthy\/tests/);
await p.locator(".ses-bar button:enabled", {hasText: "Publish 1 module"}).click();
await p.locator(".ses-bar", {hasText: "1 published"}).waitFor({timeout: 30000});
const versions = [...pds.repo.values()].filter((r) => r.value.id === A);
assert.deepEqual(versions[1].value.prev, {uri: versions[0].uri, cid: versions[0].cid}); step("the next version of a module names the one before it");
await p.locator(".ses-bar button", {hasText: "dismiss"}).click();

const C = T + "at-session", pick = (id) => p.locator(`.ses-item[data-module="${id}"] input`);
await edit(p, C, "edited"); await pick(C).check({timeout: 20000}); await missing.locator("button").waitFor({timeout: 30000});
const n = +(await missing.locator("button").textContent()).match(/those (\d+)/)[1]; assert.ok(n > 1);
await p.screenshot({path: S + "/e2e-6b-missing.png"}); await missing.locator("button").click();
await p.locator(".ses-bar button:enabled", {hasText: `Publish ${n + 1} modules`}).waitFor({timeout: 30000});
assert.equal(await p.locator(".ses-item input:checked").count(), n + 1); await p.screenshot({path: S + "/e2e-6c-along.png"});
assert.equal(await missing.locator("button").count(), 0); // one click selects what those import as well
await pick(T + "at-write").click(); await pick(T + "at-write").waitFor({state: "detached"}); await missing.waitFor(); // and an unchecked one is named again
await p.locator(".ses-bar button:enabled", {hasText: `Publish ${n} modules`}).click({timeout: 30000});
await p.locator(".ses-bar", {hasText: `${n} published`}).waitFor({timeout: 60000});
const of = (id) => [...pds.repo.values()].filter((r) => r.value.id === id), refs = of(C)[0].value.imports;
assert.deepEqual(refs.filter((i) => !i.ref).map((i) => i.id), [T + "at-write"]);
assert.equal(refs.find((i) => i.id === T + "at-login").ref.uri, of(T + "at-login")[0].uri);
await p.waitForFunction(() => document.querySelectorAll(".ses-item input").length === 0, null, {timeout: 20000}); step("imports with no published version are named, and published along when asked");
await p.locator(".ses-bar button", {hasText: "dismiss"}).click();

await edit(p, A, "edited four");
await p.locator(`.ses-item[data-module="${A}"]`).waitFor({timeout: 20000});
await p.locator("header button", {hasText: "Publish page"}).click();
await p.locator(".ses-bar button:enabled", {hasText: "Publish v1"}).waitFor({timeout: 30000});
await p.locator(".ses-bar").scrollIntoViewIfNeeded();
await p.screenshot({path: S + "/e2e-7-page.png"});
await p.locator(".ses-bar button", {hasText: "Publish v1"}).click();
await p.locator(".ses-bar", {hasText: "v1 is public"}).waitFor({timeout: 60000});
await p.screenshot({path: S + "/e2e-8-public.png"});
const bundle = [...pds.repo].find(([k]) => k.startsWith("com.lopecode.bundle/"))?.[1]; // its rkey comes from the page title
assert.ok(bundle, [...pds.repo.keys()].join());
const all = bundle.value.files.map((f) => pds.blobs.get(f.blob.ref.$link).toString()).join("\n"), id = drafts().find((d) => d.value.title === TITLE).uri.split("/").pop();
assert.ok(all.includes("edited four"));
assert.ok(![...pds.drafts.keys()].some((k) => all.includes(k.split("/")[1])), "a private session is named in the published page"); step("the page is published and does not name the session");
const publicFile = S + "/e2e-public.html";
writeFileSync(publicFile, await p.evaluate(async () => (await __ojs_runtime.mains.get("@tomlarkworthy/session").value("sessionWork")).snapshot({published: true})));
const reader = await open(publicFile);
await reader.waitForTimeout(7000); // longer than an autosave waits
assert.deepEqual(await rowsOf(reader), []);
assert.equal(await reader.locator(".ses-chip").isVisible(), false);
await reader.close(); step("a reader of the published page sees nothing as changed, and starts no session");
await p.locator(".ses-bar button", {hasText: "dismiss"}).click();
const v1 = bundle.cid;
await edit(p, A, "edited for v2");
await p.locator("header button", {hasText: "Publish page"}).click();
await p.locator(".ses-bar", {hasText: "Replaces v1 for readers"}).waitFor({timeout: 30000});
assert.match(await p.locator(".ses-bar .ses-disc", {hasText: "FILES"}).textContent({timeout: 30000}), /FILES ?\d new/); // the rest is in the PDS already
await p.locator(".ses-bar button:enabled", {hasText: "Publish v2"}).click({timeout: 30000});
await p.locator(".ses-bar", {hasText: "v2 is public"}).waitFor({timeout: 60000}).catch(async () => { await p.screenshot({path: S + "/e2e-fail.png"}); assert.fail(await p.locator(".ses-bar").textContent()); });
const rkey = [...pds.repo.keys()].find((k) => k.startsWith("com.lopecode.bundle/")).split("/")[1], v2 = pds.repo.get("com.lopecode.bundle/" + rkey), old = [...pds.repo.keys()].filter((k) => k.startsWith(`com.lopecode.bundle.version/${rkey}--`));
assert.notEqual(v2.cid, v1);
assert.equal(old.length, 1);
assert.ok(v2.value.files.map((f) => pds.blobs.get(f.blob.ref.$link).toString()).join("\n").includes("edited for v2")); step("publishing again replaces the page and keeps v1");
await p.locator(".ses-bar button", {hasText: "dismiss"}).click();
const [down] = await Promise.all([p.waitForEvent("download"), p.locator("header button", {hasText: "Download .html"}).click()]);
assert.equal(down.suggestedFilename(), rkey + ".html"); step("download"); // both come from the page title
pds.fail["com.atproto.repo.uploadBlob"] = {status: 503, body: {error: "Upstream", message: "upstream failure"}};
await edit(p, A, "edited five");
await chip(p, "not saved since", 60000);
delete pds.fail["com.atproto.repo.uploadBlob"];
await p.locator(".ses-chip").click();
await p.screenshot({path: S + "/e2e-9-failed.png"});
await p.locator(".ses-pop button", {hasText: "Try now"}).click();
await p.waitForFunction(() => /^saved/.test(document.querySelector(".ses-chip").textContent), null, {timeout: 30000}); step("a refused save says so, and saves on the next try");

// a module that came with a published page: its version names the one with the same text, though a page keeps the line break that opens a block
const T2 = T + "lopepage-urls", text = await p.evaluate((id) => document.getElementById(id).textContent, T2), bytes = (s) => Buffer.from(s);
assert.ok(text.startsWith("\n"));
const pageBlob = cidOf(bytes(text)), moduleBlob = cidOf(bytes(text.slice(1)));
assert.notEqual(pageBlob, moduleBlob);
pds.blobs.set(pageBlob, bytes(text));
pds.repo.set("com.lopecode.module/3mzbbbbbbbbbb", {uri: `at://${ME}/com.lopecode.module/3mzbbbbbbbbbb`, cid: "bafysame", value: {id: T2, source: {ref: {$link: moduleBlob}, size: 1}, imports: [], attachments: [], createdAt: "2026-11-01T00:00:00Z"}});
const prev = await p.evaluate(async ([id, uri, blob]) => (await __ojs_runtime.mains.get("@tomlarkworthy/session").value("versionOf"))(id, {uri, cid: "c", blob, via: "page"}), [T2, `at://${ME}/com.lopecode.bundle/note`, pageBlob]);
assert.deepEqual(prev, {uri: `at://${ME}/com.lopecode.module/3mzbbbbbbbbbb`, cid: "bafysame"}); step("a module that came with a page names the version with its text");
await browser.close();
