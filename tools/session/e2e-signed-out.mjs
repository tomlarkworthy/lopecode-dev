/** What a page does before anybody signs in, in Chromium against fake-pds.mjs.   node tools/session/e2e-signed-out.mjs [screenshot dir] */
import {chromium} from "playwright";
import {createHash} from "node:crypto";
import {gunzipSync} from "node:zlib";
import {readFileSync, writeFileSync} from "node:fs";
import {resolve} from "node:path";
import assert from "node:assert/strict";
import {fakePds, ME, cidOf} from "./fake-pds.mjs";
const S = process.argv[2] || "tools/session", file = resolve(process.env.NOTEBOOKS || "lopecode/notebooks", process.env.PAGE || "lopefeed.html"), A = "@tomlarkworthy/lopepage-urls";
const browser = await chromium.launch(), context = await browser.newContext({viewport: {width: 1000, height: 900}}), pds = await fakePds(context), errors = [];
const step = (n) => console.log("ok", n);
const PANEL = "#view=R100(S70(@tomlarkworthy/session),S30(@tomlarkworthy/session-state))";
const open = async (f) => {
  const p = await context.newPage();
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("file://" + f + "" + PANEL); // the panel must be on screen; PAGE may lay out other modules
  await p.waitForFunction(() => window.__ojs_runtime?.mains?.get("@tomlarkworthy/session")?._scope.get("viewof sessionRows")?._value?.value?.length > 20, null, {timeout: 60000});
  return p;
};
const edit = (p, text) => p.evaluate(({id, text}) => {
  const rt = __ojs_runtime, module = [...rt._variables].find((l) => l._name === "module " + id && l._value?._scope)._value;
  const v = [...rt._variables].find((v) => v._module === module && v._inputs.length === 1 && v._inputs[0]._name === "md" && !v._name);
  v.define(v._name, ["md"], new Function("md", "return md`" + text + "`"));
}, {id: A, text});
const bar = (p) => p.locator(".ses-bar");
const source = `export default function define(runtime, observer) { const main = runtime.module(); main.variable(observer("added")).define("added", [], () => 1); return main; }`;
const cid = (() => { const a = "abcdefghijklmnopqrstuvwxyz234567"; let bits = 0, n = 0, out = "b"; for (const x of [1, 0x55, 18, 32, ...createHash("sha256").update(source).digest()]) { n = n << 8 | x; bits += 8; while (bits >= 5) { out += a[n >> (bits -= 5) & 31]; n &= (1 << bits) - 1; } } return bits ? out + a[n << (5 - bits) & 31] : out; })();
pds.blobs.set(cid, Buffer.from(source));
pds.repo.set("com.lopecode.module/3mzaaaaaaaaaa", {uri: `at://${ME}/com.lopecode.module/3mzaaaaaaaaaa`, cid: "bafymod", value: {id: "@ada/added", source: {ref: {$link: cid}, size: source.length, mimeType: "application/javascript"}, imports: [], attachments: [], createdAt: "2026-12-01T10:00:00Z"}});

const kept = async (p, test, what) => { // the sessions in this browser; waitForFunction takes a Promise as true, so it cannot ask this
  for (let i = 0, list; i < 120; i++) { list = await p.evaluate(async () => (await (await __ojs_runtime.mains.get("@tomlarkworthy/session").value("localSessions")).list())); if (test(list)) return list; await p.waitForTimeout(500); }
  assert.fail(what);
};
const p = await open(file);
await p.locator("header button", {hasText: "Publish page"}).click();
await bar(p).locator("button", {hasText: "Sign in"}).waitFor();
await bar(p).locator("button", {hasText: "cancel"}).click(); step("a clean page offers the sign-in when it is asked to publish");

await p.locator(".ses-add input").fill("@ada/added");
await p.locator(".ses-add button").click();
await p.locator("[role=status]", {hasText: "added @ada/added"}).waitFor({timeout: 20000});
const [{savedAt}] = await kept(p, (l) => l.length === 1, "the added module is not in this browser"); step("a page with only an added module is kept");

const value = () => p.evaluate(() => __ojs_runtime.mains.get("@ada/added").value("added"));
await p.evaluate(() => { __ojs_runtime.mains.get("@ada/added").redefine("added", [], () => 2); });
await p.locator('.ses-item[data-module="@ada/added"]').waitFor({timeout: 20000});
await p.locator(".ses-add input").fill("@ada/added");
await p.locator(".ses-add button").click();
await p.locator("button", {hasText: "replace the module"}).waitFor({timeout: 20000});
assert.equal(await value(), 2);
await p.locator("button", {hasText: "replace the module"}).click();
await p.locator("[role=status]", {hasText: "added @ada/added"}).waitFor({timeout: 20000});
assert.equal(await value(), 1); step("adding a module that was edited here asks first");

await edit(p, "edited signed out");
await p.locator(`.ses-item[data-module="${A}"] input`).waitFor({timeout: 20000});
await p.locator(".ses-add input").fill("half typed");
await p.locator("header button", {hasText: "Sign in to keep"}).click();
await p.locator("header [name=handle]").fill("nobody.ex");
await kept(p, (l) => l[0].savedAt !== savedAt, "no autosave");
assert.deepEqual([await p.locator(".ses-add input").inputValue(), await p.locator("header [name=handle]").inputValue()], ["half typed", "nobody.ex"]); step("an autosave leaves what is being typed");
assert.equal(await p.locator("header [name=appPassword]").count(), 0);
await p.locator("header [name=handle]").fill("nobody.ex.com");
await p.locator("header [data-act=oauth]").click();
await p.locator("header [data-msg]", {hasText: "No account found for @nobody.ex.com"}).waitFor({timeout: 20000}); step("a sign-in that fails says why");
await p.screenshot({path: S + "/out-1-failed.png"});
await p.setViewportSize({width: 430, height: 900});
await p.waitForTimeout(300);
const widths = await p.evaluate(() => { const root = document.querySelector(".ses").getBoundingClientRect(); return {add: document.querySelector(".ses-add input").getBoundingClientRect().width, over: Math.max(...[...document.querySelectorAll(".ses button")].map((b) => b.getBoundingClientRect().right)) - root.right}; });
await p.screenshot({path: S + "/out-2-narrow.png"});
assert.ok(widths.add > 120 && widths.over <= 0, JSON.stringify(widths)); step("narrow: the add field has room and no button is cut off");
await p.setViewportSize({width: 1000, height: 900});

await p.evaluate(() => { const rt = __ojs_runtime, m = rt.module(); m.variable(true).define("a", [], () => 1); rt.mains.set("@me/made", m); });
await edit(p, "and a module made here");
await p.locator("header [data-act=x]").click(); // the form floats over the list
await p.locator('.ses-item[data-module="@me/made"] input').check({timeout: 30000});
await bar(p).locator("button", {hasText: "Sign in"}).click();
await bar(p).locator("[name=handle]").fill("ada.example.com");
await p.screenshot({path: S + "/out-3-sign-in.png"});
await bar(p).locator("[data-act=oauth]").click();
await bar(p).locator("button:enabled", {hasText: "Publish 1 module"}).waitFor({timeout: 60000}); step("publishing signed out asks for the sign-in, then goes on");
await edit(p, "edited while the bar is open");
await bar(p).locator("button", {hasText: "cancel"}).click();
await p.waitForFunction(() => /^saved/.test(document.querySelector(".ses-chip").textContent), null, {timeout: 60000});
const saved = [...pds.drafts.values()];
assert.equal(saved.length, 1);
writeFileSync(S + "/out-session.html", gunzipSync(pds.blobs.get(saved[0].value.page.ref.$link)).toString());
const q = await open(S + "/out-session.html");
await q.locator('.ses-item[data-module="@me/made"] input').waitFor({timeout: 20000});
assert.ok((await q.locator('.ses-item[data-module="@me/made"]').textContent()).includes("new, made here")); step("a module made here can still be published after the session is opened again");
await q.close();

// a file made before anybody signed in, opened after
const alone = await chromium.launch(), other = await alone.newContext({viewport: {width: 1000, height: 900}}), pds2 = await fakePds(other);
const start = async (f, where = other) => { const t = await where.newPage(); await t.goto("file://" + f + PANEL); await t.waitForFunction(() => window.__ojs_runtime?.mains?.get("@tomlarkworthy/session")?._scope.get("viewof sessionRows")?._value?.value?.length > 20, null, {timeout: 60000}); return t; };
const says = (t, text) => t.waitForFunction((x) => document.querySelector(".ses-chip").textContent.includes(x), text, {timeout: 60000}).catch(async () => assert.fail(`wanted "${text}", is "${await t.locator(".ses-chip").textContent()}"`));
const t = await start(file);
const undo = () => t.evaluate((id) => { const rt = __ojs_runtime, m = [...rt._variables].find((l) => l._name === "module " + id && l._value?._scope)._value, v = [...rt._variables].find((v) => v._module === m && v._inputs.length === 1 && v._inputs[0]._name === "md" && !v._name); if (window.before) v.define(v._name, ["md"], window.before); else window.before = v._definition; }, A);
const clean = () => t.waitForFunction(() => document.querySelector(".ses-chip").hidden, null, {timeout: 30000});
await undo(); // keeps the cell as it was
await edit(t, "a slip"); await says(t, "only in this browser"); await undo(); await clean();
await edit(t, "a longer slip"); await kept(t, (l) => l.length === 1, "not in this browser"); await undo(); await clean();
await kept(t, (l) => l.length === 0, "a session with no changes is still in this browser");
assert.equal(await t.evaluate(async () => (await __ojs_runtime.mains.get("@tomlarkworthy/session-state").value("sessionState")).page), undefined); step("an edit that is undone leaves no session");
await edit(t, "before any sign-in"); await says(t, "only in this browser");
await kept(t, (l) => l.length === 1, "not in this browser");
const [down] = await Promise.all([t.waitForEvent("download"), t.locator("header button", {hasText: "Download .html"}).first().click()]);
await down.saveAs(S + "/out-unsaved.html"); await t.close();
const u = await start(S + "/out-unsaved.html");
assert.ok(!(await u.locator("body").textContent()).includes("Invalid Date"));
await u.locator("header button", {hasText: "Publish page"}).click();
await bar(u).locator("button", {hasText: "Sign in"}).click();
await bar(u).locator("[name=handle]").fill("ada.example.com");
await bar(u).locator("[data-act=oauth]").click();
await says(u, "saved ");
assert.ok(!(await u.locator(".ses-chip").textContent()).includes("Invalid"));
assert.equal(pds2.drafts.size, 1); step("a session from a file is stored after the sign-in, and only then called saved");

// the library module's version is found by its text, though the page names no bundle
const text = await u.evaluate((id) => document.getElementById(id).textContent, "@tomlarkworthy/runtime-sdk"), blob = cidOf(Buffer.from(text.slice(1)));
pds2.repo.set("com.lopecode.module/3mzccccccccccc", {uri: `at://${ME}/com.lopecode.module/3mzccccccccccc`, cid: "bafylib", value: {id: "@tomlarkworthy/runtime-sdk", source: {ref: {$link: blob}, size: 1}, imports: [], attachments: [], createdAt: "2026-11-01T00:00:00Z"}});
await u.evaluate(() => { const rt = __ojs_runtime, m = [...rt._variables].find((l) => l._name === "module @tomlarkworthy/runtime-sdk" && l._value?._scope)._value, v = [...rt._variables].find((v) => v._module === m && v._inputs.length === 1 && v._inputs[0]._name === "md" && !v._name); v.define(v._name, ["md"], new Function("md", "return md`changed`")); });
const row = u.locator('.ses-item[data-module="@tomlarkworthy/runtime-sdk"] input');
await row.check({timeout: 20000}); // before the next save
await bar(u).locator("div", {hasText: "your version of"}).first().waitFor({timeout: 30000});
await bar(u).locator("button:enabled", {hasText: "Publish 1 module"}).click();
await bar(u).locator("a", {hasText: "open version"}).waitFor({timeout: 60000});
const out = [...pds2.repo.values()].find((r) => r.value.prev);
assert.deepEqual(out?.value.prev, {uri: `at://${ME}/com.lopecode.module/3mzccccccccccc`, cid: "bafylib"}); step("a module edited in a page from disk names the version it came from, at once");
await bar(u).locator("button", {hasText: "dismiss"}).click();

// an edit that breaks a cell the exporter needs
const theme = (fn) => u.evaluate((fn) => { const rt = __ojs_runtime, v = [...rt._variables].find((v) => v._name === "theme_assets" && v._module === [...rt._variables].find((l) => l._name === "module @tomlarkworthy/themes" && l._value?._scope)._value); window.was ||= [v._inputs.map((i) => i._name), v._definition]; fn ? v.define("theme_assets", [], () => { throw new Error("a typo"); }) : v.define("theme_assets", ...window.was); }, fn);
await theme(true);
await u.locator("header", {hasText: "The page cannot be written"}).waitFor({timeout: 90000});
await u.screenshot({path: S + "/out-4-broken.png"});
await theme(false); step("a broken cell of the exporter's leaves the panel, which says so");
await u.waitForTimeout(1000);
await u.locator("header button", {hasText: "Try now"}).click();
await says(u, "saved ");

await u.evaluate(() => { IDBObjectStore.prototype.put = () => { throw new Error("no space"); }; });
await u.evaluate(() => { const rt = __ojs_runtime, m = rt.mains.get("@tomlarkworthy/session"); m._scope.get("sessionWork")._value.say({dirty: true}); m._scope.get("sessionWork")._value.save(); });
await says(u, "saving"); await says(u, "saved "); step("a browser that stores nothing does not stop the save to the PDS");
await alone.close();

// signed out again
const third = await chromium.launch(), c3 = await third.newContext({viewport: {width: 1000, height: 900}}), pds3 = await fakePds(c3);
// a newer file in the place of the one that was edited
const nb = S + "/out-replaced.html", built = readFileSync(file, "utf8"); writeFileSync(nb, built);
const v1 = await start(nb, c3), changedIn = (t) => t.evaluate(() => __ojs_runtime.mains.get("@tomlarkworthy/session")._scope.get("viewof sessionRows")._value.value.filter((r) => r.edited).map((r) => [r.id.split("/")[1], r.changes.length]));
await edit(v1, "my edit"); await says(v1, "only in this browser");
await v1.waitForFunction((id) => [...__ojs_runtime._variables].find((v) => v._name === "viewof sessionState" && v._value?.value)._value.value.modules[id], A, {timeout: 30000});
await v1.waitForTimeout(3000); // the history is written
const at = built.indexOf(`<script id="${A}"`), end = built.indexOf("return main;", at); assert.ok(at > 0 && end > at);
writeFileSync(nb, built.slice(0, end) + 'main.variable(observer("theirs")).define("theirs", [], () => 1);\n  ' + built.slice(end));
await v1.goto("about:blank"); const v2 = await start(nb, c3); await v2.waitForTimeout(3000);
assert.deepEqual(await changedIn(v2), []);
await says(v2, "session from"); await v2.locator(".ses-chip").click();
const [old] = await Promise.all([v2.waitForEvent("download"), v2.locator(".ses-pop button", {hasText: "Download it"}).click()]);
await old.saveAs(S + "/out-old.html"); assert.ok(readFileSync(S + "/out-old.html", "utf8").includes("my edit")); step("a newer file is not taken for an edit made here, and the edits made before are offered");
await v2.close(); await v1.close();
const w = await start(file, c3);
await edit(w, "published with an app password");
await w.locator(`.ses-item[data-module="${A}"] input`).check({timeout: 30000});
await bar(w).locator("button", {hasText: "Sign in"}).click();
await bar(w).locator("[name=handle]").fill("ada.example.com");
await bar(w).locator("[name=appPassword]").fill("wrong"); await bar(w).locator("[data-act=apppw]").click();
await bar(w).locator("[data-msg]", {hasText: "Wrong handle or app password"}).waitFor({timeout: 20000});
await bar(w).locator("[name=appPassword]").fill("aaaa-bbbb-cccc-dddd");
await w.screenshot({path: S + "/out-5-app-password.png"});
await bar(w).locator("[data-act=apppw]").click();
await bar(w).locator("button:enabled", {hasText: "Publish 1 module"}).click({timeout: 60000});
await bar(w).locator("a", {hasText: "open version"}).waitFor({timeout: 60000});
assert.deepEqual([[...pds3.repo.values()].map((r) => r.value.id), pds3.drafts.size, pds3.asked.length], [[A], 0, 0]);
await says(w, "only in this browser"); step("an app password publishes, and keeps no private session");
await third.close();
assert.deepEqual(errors, []);
await browser.close();
