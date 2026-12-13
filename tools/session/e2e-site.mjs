/** Sessions between two authors' sites, in Chromium against fake-pds.mjs.   node tools/session/e2e-site.mjs [screenshot dir] */
import {chromium} from "playwright";
import {readFileSync} from "node:fs";
import {gunzipSync} from "node:zlib";
import assert from "node:assert/strict";
import {fakePds, ME, BOB, BOB_HANDLE} from "./fake-pds.mjs";
const S = process.argv[2] || "tools/session", read = (f) => readFileSync(new URL(f, import.meta.url), "utf8");
const NB = process.env.NOTEBOOKS || "lopecode/notebooks";
const browser = await chromium.launch(), context = await browser.newContext({viewport: {width: 1000, height: 900}}), pds = await fakePds(context);
const session = readFileSync(NB + "/session.html", "utf8"), ledger = readFileSync(NB + "/ledger.html", "utf8"), shell = read("./session-page.html");
const published = (did, host) => session.replace("</head>", () => `<link rel="canonical" href="https://${host}/r/note"><meta property="at:canonical" content="at://${did}/com.lopecode.bundle/note"></head>`);
const site = (did) => (route) => {
  const url = new URL(route.request().url()), send = (body, status = 200) => route.fulfill({status, contentType: "text/html; charset=utf-8", body});
  if (url.pathname === "/" || url.pathname.startsWith("/@") || url.pathname === "/sessions") return send(ledger);
  if (url.pathname.startsWith("/session/")) return send(shell);
  if (url.pathname === "/r/note") return send(published(did, url.host));
  return send("404", 404);
};
await context.route("https://ada-example-com.lopecode.com/**", site(ME));
await context.route("https://bob-example-org.lopecode.com/**", site(BOB));
await context.route("https://lopecode.com/@ada.example.com", (r) => r.fulfill({contentType: "text/html; charset=utf-8", body: ledger}));
const ADA = "https://ada-example-com.lopecode.com";
context.on("page", (p) => { p.on("pageerror", (e) => console.log("pageerror", e.message.slice(0, 300))); });
const booted = (p) => p.waitForFunction(() => window.__ojs_runtime?.mains?.get("@tomlarkworthy/session")?._scope.get("viewof sessionRows")?._value?.value?.length > 20, null, {timeout: 60000});
const edit = (p, text) => p.evaluate((text) => {
  const rt = __ojs_runtime, module = [...rt._variables].find((l) => l._name === "module @tomlarkworthy/lopepage-urls" && l._value?._scope)._value;
  const v = [...rt._variables].find((v) => v._module === module && v._inputs.length === 1 && v._inputs[0]._name === "md" && !v._name);
  v.define(v._name, ["md"], new Function("md", "return md`" + text + "`"));
}, text);
const chip = (p, text, timeout = 45000) => p.waitForFunction((t) => document.querySelector(".ses-chip:not([hidden])")?.textContent.includes(t), text, {timeout}).catch(async () => { await p.screenshot({path: S + "/site-fail.png"}); console.log("state", await p.evaluate(() => { const m = __ojs_runtime.mains.get("@tomlarkworthy/session"), st = [...__ojs_runtime._variables].find((v) => v._name === "viewof sessionState" && v._value?.value)._value.value; return JSON.stringify([st, m._scope.get("viewof saving")._value.value, document.getElementById("@tomlarkworthy/session-state").textContent.slice(0, 600)]); }), [...pds.drafts.values()].map((d) => [d.uri, d.cid, d.value.savedAt])); assert.fail(`chip: wanted "${text}", is "${await p.locator(".ses-chip").textContent()}" at ${p.url()}`); });
const step = (n) => console.log("ok", n), shot = (p, n) => p.screenshot({path: `${S}/site-${n}.png`});
const drafts = () => [...pds.drafts.values()], htmlOf = (r) => gunzipSync(pds.blobs.get(r.value.page.ref.$link)).toString();
pds.repo.set("com.lopecode.bundle/note", {uri: `at://${ME}/com.lopecode.bundle/note`, cid: "bafynote", value: {title: "Note", createdAt: "2026-12-01T10:00:00Z", files: [{id: "@ada/spark", blob: {ref: {$link: "x"}, size: 2000, mimeType: "application/javascript"}}]}});
const mod = (rkey, createdAt, prev) => pds.repo.set("com.lopecode.module/" + rkey, {uri: `at://${ME}/com.lopecode.module/${rkey}`, cid: "bafymod" + rkey, value: {id: "@ada/spark", source: {ref: {$link: "x"}, size: 12000}, imports: [], attachments: [], createdAt, ...prev && {prev}}});
mod("3mzaaaaaaaaaa", "2026-12-01T10:00:00Z", {uri: `at://${BOB}/com.lopecode.module/3mb8rw4evy22a`, cid: "bafybobbobbob"}); mod("3mzaaaaaaaaab", "2026-12-05T10:00:00Z");

const bob = await context.newPage();
await bob.goto("https://bob-example-org.lopecode.com/r/note");
await booted(bob);
await edit(bob, "an edit on bob's page");
await chip(bob, "only in this browser");
await bob.locator(".ses-chip").click();
await shot(bob, "1-not-mine");
assert.ok((await bob.locator(".ses-pop").textContent()).includes("This page is by @" + BOB_HANDLE));
assert.equal(await bob.locator(".ses-item input").count(), 0); assert.equal(await bob.locator(".ses button", {hasText: "Publish page"}).isVisible(), false);
const blocked = await bob.evaluate(async () => {
  const open = window.open; window.open = () => null;
  const work = await __ojs_runtime.mains.get("@tomlarkworthy/session").value("sessionWork");
  return work.actions["Keep as mine"]("ada.example.com").then(() => "kept", (e) => e.message).finally(() => { window.open = open; });
});
assert.match(blocked, /Allow popups/); step("a blocked window is named");
const refused = await bob.evaluate(async () => {
  const rt = __ojs_runtime, at = [...rt._variables].find((v) => v._name === "module @tomlarkworthy/at-session")._value, permit = await at.value("withPermission");
  return permit({session: {did: "did:plc:aaaaaaaaaaaaaaaaaaaaaaaa", handle: "ada.example.com", authType: "oauth"}, scopes: ["blob:*/*"]}, () => "ran").catch((e) => e.message);
});
assert.equal(refused, "Sign in on your own site, not on this page.");
step("another author's page offers only to keep the edits, and cannot ask for a publish permission");
await bob.locator(".ses-pop button", {hasText: "Keep as mine"}).click();
await bob.locator(".ses-pop [name=handle]").fill("ada.example.com");
const [ada] = await Promise.all([context.waitForEvent("page"), bob.locator(".ses-pop [data-act=oauth]").click()]);
await ada.locator(".lg-sesbox", {hasText: "Keep this page as a private session of yours?"}).waitFor({timeout: 60000});
assert.ok(ada.url().startsWith(ADA + "/sessions"));
await shot(ada, "2-receive");
await ada.locator(".lg-sesbox button", {hasText: "Sign in to keep"}).click();
await ada.locator(".lg-sesbox button", {hasText: /^Keep$/}).waitFor({timeout: 30000});
await ada.evaluate(() => { const put = IDBObjectStore.prototype.put; IDBObjectStore.prototype.put = function () { IDBObjectStore.prototype.put = put; throw new Error("no space"); }; });
await ada.locator(".lg-sesbox button", {hasText: /^Keep$/}).click();
await ada.locator(".lg-sesbox", {hasText: "It is not kept yet."}).waitFor(); step("a page the browser did not store is not called kept");
await ada.locator(".lg-sesbox button", {hasText: "Try again"}).click();
await ada.waitForURL(ADA + "/session/*", {timeout: 60000});
await booted(ada);
assert.equal(drafts().length, 1);
assert.ok(htmlOf(drafts()[0]).includes("an edit on bob's page"));
assert.equal(drafts()[0].value.from.uri, `at://${BOB}/com.lopecode.bundle/note`);
assert.equal(await bob.evaluate(() => JSON.stringify(localStorage).includes("refreshJwt")), false);
await chip(bob, "kept on your site");
step("the edits are kept as a session on the reader's own site; no sign-in is left on the other author's");
await chip(ada, "saved");
await edit(ada, "edited in the session");
await chip(ada, "saving"); await chip(ada, "saved");
assert.equal(drafts().length, 1);
assert.ok(htmlOf(drafts()[0]).includes("edited in the session")); step("the opened session saves to itself, with no conflict");
await ada.waitForTimeout(500);
const id = new URL(ada.url()).pathname.split("/").pop();
await ada.reload(); await booted(ada); await chip(ada, "saved");
assert.ok(await ada.evaluate(() => document.documentElement.outerHTML.includes("edited in the session"))); step("a reload opens the last save");

await ada.goto(ADA + "/sessions");
await ada.locator(".lg-sesname").first().waitFor({state: "attached", timeout: 60000});
await ada.locator(".lg-eyebrow", {hasText: "COM.LOPECODE.MODULE · 1 MODULE"}).waitFor();
await ada.locator(".lg-disc", {hasText: "VERSIONS"}).click();
await ada.locator(".lg-ver", {hasText: BOB_HANDLE + " · forked from here"}).waitFor();
await shot(ada, "3-ledger");
pds.fail["com.atproto.space.listRecords"] = {status: 503, body: {error: "Upstream", message: "upstream failure"}};
await ada.evaluate(() => new Promise((ok) => { indexedDB.deleteDatabase("lopecode-sessions").onsuccess = ok; }));
await ada.goto(ADA + "/sessions");
await ada.locator(".lg-sesbox", {hasText: "Your sessions could not be read."}).waitFor({timeout: 60000});
assert.equal(await ada.locator(".lg-sesbox", {hasText: "No sessions yet."}).count(), 0);
delete pds.fail["com.atproto.space.listRecords"];
await ada.locator(".lg-sesbox button", {hasText: "Try again"}).click();
await ada.locator(".lg-sesname").first().waitFor({state: "attached"});
assert.equal(await ada.locator(".lg-sesbox").count(), 0); step("a list that could not be read is not shown as empty");
await ada.goto(ADA + "/session/" + id);
await ada.waitForFunction((id) => location.pathname === "/session/" + id && window.__ojs_runtime?.mains?.get("@tomlarkworthy/session"), id, {timeout: 30000}).catch(async (e) => { await shot(ada, "fail"); throw new Error("at " + ada.url()); });
await booted(ada); await chip(ada, "saved"); step("a session that is not in this browser is fetched and opened");

const other = await context.newPage();
await other.goto(ADA + "/session/" + id); await booted(other);
await edit(other, "from the other tab"); await chip(other, "saving"); await chip(other, "saved");
const more = await ada.evaluate(async () => { // what the Ledger's own actions ask for, on top of the drafts
  const at = [...__ojs_runtime._variables].find((v) => v._name === "module @tomlarkworthy/at-login")._value, out = [];
  for (const s of ["repo:com.lopecode.bundle", "repo:app.bsky.feed.post"]) out.push(await (await at.value("ensureScopes"))([s]).then((r) => r.scopes.includes(s), (e) => e.message));
  return out;
});
assert.deepEqual(more, [true, true]); step("a further permission can be added to a sign-in that keeps drafts");
await ada.goto("about:blank");
await ada.goto(ADA + "/sessions"); await ada.locator(".lg-sesname").first().waitFor({timeout: 60000});
await ada.locator(".lg-tablewrap tbody input").first().check();
await ada.locator(".lg-barwrap", {hasText: "SELECTED"}).waitFor();
await ada.setViewportSize({width: 480, height: 900});
await ada.locator(".lg-rowcheck[aria-label^='select session']").waitFor();
assert.equal(await ada.locator(".lg-rowcheck[aria-label^='select session']").isChecked(), true);
await shot(ada, "4-narrow");
const gap = (await ada.locator(".lg-barwrap").boundingBox()).y - (await ada.locator(".lg-rowcheck[aria-label^='select session']").boundingBox()).y;
assert.ok(gap < 160, "the selection bar is " + gap + " px under the list"); step("narrow: the same selection, with its actions under the list");
await ada.setViewportSize({width: 1000, height: 900});
await ada.locator(".lg-barwrap button", {hasText: "Delete session"}).click();
await shot(ada, "4-delete");
await ada.locator(".lg-barwrap button", {hasText: "Yes, delete"}).click();
await ada.locator(".lg-sesbox", {hasText: "No sessions yet."}).waitFor({timeout: 20000});
assert.equal(drafts().length, 0); step("a session is deleted from the Ledger");

await other.close();

await ada.goto(ADA + "/r/note"); await booted(ada);
await edit(ada, "on my own page"); await chip(ada, "saving"); await chip(ada, "saved");
assert.equal(drafts()[0].value.from.label, "note");
await ada.reload(); await booted(ada); await ada.waitForTimeout(3000); // the history of changes may bring the edit and its session back, or not
assert.match(await ada.locator(".ses-chip").textContent(), /^(session from|saved)/); step("a reload soon after the first save is no conflict");
await ada.goto("about:blank"); await ada.goto(ADA + "/session-none");
await ada.evaluate(() => new Promise((ok, no) => { const r = indexedDB.deleteDatabase("lopecode_history"); r.onsuccess = ok; r.onerror = r.onblocked = no; }));
await ada.goto(ADA + "/r/note"); await booted(ada); await chip(ada, "session from");
await ada.locator(".ses-chip").click();
await shot(ada, "5-waiting");
await ada.locator(".ses-pop button", {hasText: "Continue"}).click();
await ada.waitForURL(ADA + "/session/*"); await booted(ada);
assert.ok(await ada.evaluate(() => document.documentElement.outerHTML.includes("on my own page"))); step("the published page offers the session that started from it");

await edit(ada, "a second save"); await chip(ada, "saving"); await chip(ada, "saved");
await ada.goto("about:blank"); await ada.goto(ADA + "/r/note"); await booted(ada);
await edit(ada, "third"); await chip(ada, "saving"); await chip(ada, "saved");
await edit(ada, "fourth"); await chip(ada, "saving"); await chip(ada, "saved");
const last = drafts().map((d) => d.cid).join();
await ada.reload(); await booted(ada); await ada.waitForTimeout(8000);
const said = await ada.locator(".ses-chip").textContent();
assert.ok(!said.includes("elsewhere"), "after a second save and a reload: " + said); step("a reload soon after a later save is no conflict");

const gone = await ada.evaluate(() => { const was = localStorage.getItem("atproto.session.v1"); localStorage.removeItem("atproto.session.v1"); return was; });
await ada.reload(); await booted(ada); await edit(ada, "signed out on my own site"); await chip(ada, "sign in to save").catch(() => chip(ada, "only in this browser", 1000));
await ada.locator(".ses-chip").click();
await ada.locator(".ses-pop .ses-login button", {hasText: "Sign in"}).waitFor({timeout: 5000}); step("signed out on your own site, an edit offers the sign-in");
await ada.evaluate((was) => localStorage.setItem("atproto.session.v1", was), gone);
await ada.reload(); await booted(ada);

const visit = await context.newPage();
await visit.goto("https://bob-example-org.lopecode.com/r/note"); await booted(visit);
await edit(visit, "a visitor's edit"); await chip(visit, "only in this browser");
await visit.waitForTimeout(9000); // longer than an autosave waits
const ids = await (visit.evaluate(async () => (await (await __ojs_runtime.mains.get("@tomlarkworthy/session").value("localSessions")).list()).map((s) => s.id)));
assert.ok(ids.length > 0);
await visit.goto("https://bob-example-org.lopecode.com/session/" + ids[0]); await booted(visit);
await edit(visit, "a visitor's second edit"); await chip(visit, "only in this browser");
await visit.locator(".ses-chip").click();
await visit.locator(".ses-pop .ses-login button", {hasText: "Keep as mine"}).waitFor({timeout: 5000}); step("a visitor's session on another author's site still offers to keep it as theirs");
await visit.close();

const signIn = await ada.evaluate(() => Object.entries(localStorage).filter(([, v]) => v.includes("did:plc:aaaa"))); // the same sign-in, made on another site
for (const [name, url] of [["lopecode.com", "https://lopecode.com/@ada.example.com"], ["another author's site", "https://bob-example-org.lopecode.com/@ada.example.com"]]) {
  const p = await context.newPage();
  await p.addInitScript((items) => items.forEach(([k, v]) => localStorage.setItem(k, v)), signIn);
  const before = pds.calls.length;
  await p.goto(url);
  await p.locator(".lg-sesbox", {hasText: "Your sessions are on your own site."}).waitFor({timeout: 60000});
  assert.equal(await p.locator(".lg-sesname").count(), 0);
  assert.ok(!pds.calls.slice(before).some((m) => m.includes(".space.")));
  await shot(p, "6-" + name.slice(0, 7));
  await p.close();
  step("on " + name + " the Ledger reads no session and links to the author's own site");
}
// what was found in review: each failed before the fix
const put = (p, id, page) => p.evaluate(async ([id, page]) => { const m = [...__ojs_runtime._variables].find((v) => v._name === "module @tomlarkworthy/at-session")._value; await (await m.value("localSessions")).put(id, page); }, [id, page]);
await put(ada, "3mzsynced", {html: "<p>", title: "日本語", cid: "bafyc1", savedAt: "2026-12-10T10:00:00.000Z", changed: []});
pds.fail["com.atproto.space.listRecords"] = {status: 502, body: {error: "Upstream", message: "upstream failure"}};
const down = (r) => r.fulfill({status: 500, body: "down"}); await context.route("https://contrail.lopecode.com/**", down);
await ada.goto("about:blank"); await ada.goto(ADA + "/sessions");
const copy = ada.locator(".lg-tablewrap tbody tr", {hasText: "日本語"}); await copy.waitFor({timeout: 60000});
assert.match(await copy.textContent(), /the copy in this browser/); assert.match(await copy.textContent(), /2026-12-10 10:00/);
await ada.locator(".lg-notice", {hasText: "could not be read"}).waitFor(); step("the sessions are listed when the index of bundles is down");
await copy.locator("input").check();
await ada.locator(".lg-barwrap", {hasText: "your PDS was not read"}).waitFor();
assert.equal(await ada.locator(".lg-barwrap button", {hasText: "Delete"}).count(), 0);
const [file] = await Promise.all([ada.waitForEvent("download"), ada.locator(".lg-barwrap button", {hasText: "Download .html"}).click()]);
assert.equal(file.suggestedFilename(), "session.html"); step("a session that was not read from the PDS is not called local, and is not deleted");
await context.unroute("https://contrail.lopecode.com/**", down);
delete pds.fail["com.atproto.space.listRecords"];

await ada.evaluate(() => { const s = JSON.parse(localStorage.getItem("atproto.session.v1")); s.scopes = s.scopes.filter((x) => !/^repo:/.test(x)); localStorage.setItem("atproto.session.v1", JSON.stringify(s)); });
await ada.goto("about:blank"); await ada.goto(ADA + "/sessions");
const note = ada.locator(".lg-tablewrap").last().locator("tbody tr", {hasText: "Note"}); await note.locator("input").check({timeout: 60000});
const signedIn = () => ada.evaluate(() => JSON.parse(localStorage.getItem("atproto.session.v1")).accessJwt), token = await signedIn();
pds.fail["com.atproto.repo.applyWrites"] = {status: 500, body: {error: "Down", message: "no writes today"}};
const wipe = async () => { await ada.locator(".lg-barwrap button", {hasText: /^Delete/}).click(); await ada.locator(".lg-barwrap button", {hasText: "Yes, delete"}).click(); };
await wipe(); await ada.locator(".lg-barwrap", {hasText: "no writes today"}).waitFor({timeout: 30000}); await shot(ada, "7-not-deleted");
delete pds.fail["com.atproto.repo.applyWrites"];
await ada.locator(".lg-barwrap button", {hasText: "dismiss"}).click(); await note.locator("input").check(); await wipe();
await note.waitFor({state: "detached", timeout: 30000});
assert.ok(![...pds.repo.keys()].includes("com.lopecode.bundle/note")); assert.equal(await signedIn(), token);
assert.match(pds.asked.at(-1), /repo:com\.lopecode\.bundle /); step("a sign-in for sessions deletes a bundle with a permission for that once, and says when it failed");

await ada.evaluate(() => { const s = JSON.parse(localStorage.getItem("atproto.session.v1")); s.scopes = ["atproto", "repo:com.lopecode.bundle"]; localStorage.setItem("atproto.session.v1", JSON.stringify(s)); });
await ada.goto("about:blank"); await ada.goto(ADA + "/sessions");
const waits = (r) => r.fulfill({status: 404, json: {}, headers: {"access-control-allow-origin": "*"}}); await context.route("https://lopecode.com/oauth/relay/**", waits);
await ada.locator(".lg-sesbox button", {hasText: "Allow sessions"}).click({timeout: 60000});
await ada.locator(".lg-sesbox button", {hasText: "cancel"}).click(); await ada.locator(".lg-sesbox button", {hasText: "Allow sessions"}).waitFor(); step("waiting for the PDS can be cancelled");
await context.unroute("https://lopecode.com/oauth/relay/**", waits);
const allow = (who) => ada.evaluate(async (who) => {
  const at = [...__ojs_runtime._variables].find((v) => v._name === "module @tomlarkworthy/at-session")._value, [allow, open] = [await at.value("allowSessions"), await at.value("openPopup")];
  const said = await allow({...who, popup: open()}).then((s) => `${s.did} ${s.handle}`, (e) => e.message);
  return [said, JSON.parse(localStorage.getItem("atproto.session.v1")).accessJwt];
}, who);
const [typed, kept] = await allow({handle: ME});
assert.equal(typed, ME + " ada.example.com"); step("a DID typed on the author's own site signs in");
pds.sub = BOB;
assert.deepEqual(await allow({handle: "ada.example.com"}), ["That was another account. Nothing was changed.", kept]);
delete pds.sub; step("another account picked in the PDS's window is not stored");
await ada.goto("about:blank"); await ada.goto("https://bob-example-org.lopecode.com/sessions");
await ada.evaluate(() => localStorage.setItem("atproto.session.v1", JSON.stringify({did: "did:plc:aaaaaaaaaaaaaaaaaaaaaaaa", handle: "ada.example.com", authType: "oauth", scopes: ["atproto"]})));
await ada.reload(); await ada.locator(".lg-sesbox", {hasText: "signed in as another account"}).waitFor({timeout: 60000}); step("another account at /sessions is told where its own are");
await browser.close();
