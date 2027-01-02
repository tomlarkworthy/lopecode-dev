/** Accepting a draft (plan/specs/accept-draft-on-atproto.html, R1 to R6) in Chromium, against fake-pds.mjs: no network write.
 *  broker.html is served at id.lopecode.com, with the signer in the place of the owner of lopecode.com's own pages. The live page is in the signer's fake repository, the draft in the fake repository of drafts.cloudbrain.social.
 *  usage: node tools/session/e2e-accept.mjs [screenshot dir]   (run bun tools/session/build-broker.ts first) */
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
import { fakePds, ME, BOB, cidOf } from "./fake-pds.mjs";

const S = process.argv[2] || "tools/scratch/host", BROKER = "https://id.lopecode.com", DRAFTS = "did:plc:ssw2rczt3sjnknlhvrzuvu74", OWNER = "did:plc:j7nm3lrd5h7fm3sfhcv3lhfv";
const PAGE = readFileSync("lopecode/notebooks/broker.html", "utf8").replaceAll(OWNER, ME); // a page of lopecode.com is then a page of the signer
const browser = await chromium.launch(), context = await browser.newContext({ viewport: { width: 1280, height: 800 } }), pds = await fakePds(context);
const errors = [];
context.on("page", (p) => p.on("pageerror", (e) => errors.push(new URL(p.url() || "about:blank").host + ": " + e.message.slice(0, 160))));
await context.route(BROKER + "/**", (r) => r.fulfill({ status: 200, contentType: "text/html", body: PAGE }));
await context.route("https://plc.directory/" + DRAFTS, (r) => r.fulfill({ json: { alsoKnownAs: ["at://drafts.cloudbrain.social"], service: [{ id: "#atproto_pds", type: "AtprotoPersonalDataServer", serviceEndpoint: "https://pds.test" }] } }));
let failed = 0;
const step = async (name, fn) => { try { console.log("ok", name, (await fn()) ?? ""); } catch (e) { failed++; console.log("not ok", name, "\n ", e.message.split("\n").slice(0, 8).join("\n  ")); } };

const drafts = { repo: new Map(), blobs: new Map() };
pds.others.set(DRAFTS, drafts);
const file = (id, text, into, type = "application/javascript") => { const b = Buffer.from(text), cid = cidOf(b); for (const m of into) m.set(cid, b); return { id, encoding: "text", blob: { $type: "blob", ref: { $link: cid }, mimeType: type, size: b.length } }; };
const cover = { $type: "blob", ref: { $link: cidOf("cover") }, mimeType: "image/jpeg", size: 5 };
const put = (store, did, rkey, value) => { const rec = { uri: `at://${did}/com.lopecode.bundle/${rkey}`, cid: cidOf(JSON.stringify(value), 0x71), value }; store.set("com.lopecode.bundle/" + rkey, rec); return rec; };
const KEY = "com.lopecode.bundle/talk", DOC = "site.standard.document/3n4cetz4eat2e";
let live, draft;
const reset = (over = {}) => { // a live page of five files, and a draft that changes two of them
  for (const k of [...pds.repo.keys()]) pds.repo.delete(k);
  pds.blobs.clear(); drafts.repo.clear(); drafts.blobs.clear();
  const both = ["wiki", "css", "data"].map((id) => file("@a/" + id, "same " + id, [pds.blobs, drafts.blobs]));
  pds.repo.set(DOC, { uri: `at://${ME}/${DOC}`, cid: "bafydoc", value: { title: "Talk", publishedAt: "2026-12-01T00:00:00.000Z" } });
  live = put(pds.repo, ME, "talk", { $type: "com.lopecode.bundle", title: "Talk", description: "About talk", createdAt: "2026-12-10T07:41:26.452Z", coverImage: cover, stdDocUri: `at://${ME}/site.standard.document/3n4cetz4eat2e`, bskyPostUri: `at://${ME}/app.bsky.feed.post/3kaaaaaaaaaa2`,
    files: [file("@a/chat", "old chat", [pds.blobs]), both[0], file("@a/list", "old list", [pds.blobs]), both[1], both[2]] });
  draft = put(drafts.repo, DRAFTS, "talk-round-3", { $type: "com.lopecode.bundle", title: "Talk", description: "About talk", createdAt: "2026-12-19T08:15:01.861Z", draftOf: { uri: live.uri, cid: live.cid }, draftIssue: "talk-round-3",
    files: [file("@a/chat", "new chat\r\n é", [drafts.blobs]), both[0], file("@a/list", "\nnew list\n", [drafts.blobs]), both[1], both[2]], ...over });
};
const link = (uri = draft.uri, cid = draft.cid, more = "") => `${BROKER}/?accept=${encodeURIComponent(uri)}&cid=${cid}${more}`;
const open = async (url, wait) => { const p = await context.newPage(); await p.goto(url); await p.waitForSelector(`.atb :text("${wait}")`, { timeout: 20000 }); return p; };
const shoot = async (p, name) => { for (const [width, height] of [[1280, 800], [390, 844]]) { await p.setViewportSize({ width, height }); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name + " scrolls sideways at " + width); await p.screenshot({ path: `${S}/${name}-${width}.png`, fullPage: true }); } };
const shown = (p) => p.locator(".file .ln.out, .file .ln.in").evaluateAll((rows) => rows.map((r) => r.querySelector("b").textContent + r.querySelector("code").textContent));
const text = (p) => p.locator(".atb").innerText();
const bundleWrites = () => pds.calls.filter((c) => /applyWrites|putRecord|uploadBlob/.test(c)).length;

await step("signed out: the draft's title and the sign-in, then the panel after it (R2)", async () => {
  reset();
  const p = await open(link(), "Sign in as the owner");
  await shoot(p, "accept-1-signed-out");
  assert.match(await text(p), /Publish this change to Talk\?\s+Sign in as the owner of this page to publish it\./);
  await p.locator(".atb button", { hasText: /sign in/i }).first().click();
  await p.locator("[name=handle]").fill("ada.example.com");
  await p.locator("[data-act=oauth]").click();
  await p.waitForSelector("button:text-is('Publish')", { timeout: 20000 });
  await p.close();
});

await step("the panel says what changes, from the records alone (R1, R3)", async () => {
  const more = "&title=Evil&rkey=other&draftOf=x";
  await context.route("https://evil.test/", (r) => r.fulfill({ contentType: "text/html", body: `<script>window.answers=[];addEventListener("message",(e)=>answers.push(e.data))</script><button onclick="w=window.open('${link(undefined, undefined, more)}');setInterval(()=>w.postMessage({lopecode:'broker request',verb:'bundle',data:{html:'<p>x',rkey:'other',title:'Evil'}},'*'),100)">go</button>` }));
  const o = await context.newPage(); await o.goto("https://evil.test/");
  const [p] = await Promise.all([context.waitForEvent("page"), o.click("button")]);
  await p.waitForSelector("button:text-is('Publish')", { timeout: 20000 });
  await p.waitForTimeout(500);
  const t = await text(p);
  assert.ok(!/Evil|r\/other|sandbox/.test(t), t);
  assert.match(t, /lopecode\.com\/r\/talk\n/);
  assert.match(t, /2 of 5 files change\n/);
  assert.match(t, /Preview: drafts-cloudbrain-social\.lopecode\.com\/r\/talk-round-3\n/);
  assert.deepEqual(await p.locator(".toc .fn").allTextContents(), ["@a/chat", "@a/list"]);
  assert.deepEqual(await shown(p), ["−old chat", "+new chatU+000D", "+ é", "−old list", "+", "+new list", "+"]); // the last: the new text ends its last line
  assert.deepEqual(await o.evaluate(() => answers), []);
  await shoot(p, "accept-2-review");
  await p.close(); await o.close();
});

await step("each refusal has its text and no Publish button (R2)", async () => {
  const refused = async (url, re) => { const p = await open(url, "Close"); const t = await text(p); assert.match(t, re); assert.equal(await p.locator("button:text-is('Publish')").count(), 0); await p.close(); };
  const before = bundleWrites();
  await refused(link(`at://${BOB}/com.lopecode.bundle/x`), /Nothing was published\s+This preview was not made by/);
  await refused(link(draft.uri, "bafyother"), /The preview changed after you opened it/);
  await refused(`${BROKER}/?accept=${encodeURIComponent(draft.uri)}`, /The preview changed after you opened it/);
  put(pds.repo, ME, "talk", { ...live.value, title: "Talk 2" });
  const p = await open(link(), "Close"); assert.match(await text(p), /Your live page changed after this preview was made/); await shoot(p, "accept-3-moved"); await p.close();
  put(pds.repo, ME, "talk", { ...draft.value, draftOf: undefined });
  await refused(link(), /^(?![\s\S]*Nothing was published)[\s\S]*This preview is already live\./);
  reset({ draftOf: undefined });
  await refused(link(), /is not a preview of another page/);
  pds.others.set(OWNER, { repo: new Map([["com.lopecode.bundle/theirs", live]]), blobs: new Map() });
  reset({ draftOf: { uri: `at://${OWNER}/com.lopecode.bundle/theirs`, cid: live.cid } });
  const wrong = await open(link(), "belongs to another account"); // and a way to the right one
  assert.match(await text(wrong), /You are signed in as @ada\.example\.com/);
  assert.equal(await wrong.locator("button:text-is('Publish')").count(), 0);
  await wrong.locator(".atb button").first().click();
  assert.ok(await wrong.locator(".atb :text-matches('sign out', 'i')").first().isVisible(), "no sign-out: " + await text(wrong));
  await shoot(wrong, "accept-5-not-owner");
  await wrong.close();
  reset(); drafts.repo.clear();
  await refused(link(), /Could not read the preview or your live page/);
  reset(); pds.blobs.delete(live.value.files[2].blob.ref.$link);
  await refused(link(), /Could not read the preview or your live page: Your live page's file @a\/list could not be read \(400\)\./);
  reset(); drafts.blobs.set(draft.value.files[2].blob.ref.$link, Buffer.from("tampered"));
  await refused(link(), /Could not read the preview or your live page: The preview's file @a\/list is not the one its record names\./);
  reset(); reset({ files: [...draft.value.files, draft.value.files[0]] });
  await refused(link(), /Nothing was published\s+@a\/chat\s+Close/);
  assert.equal(bundleWrites(), before, "something was written");
  return "11 refused, nothing written";
});

const press = async (p, wait) => { await p.locator("button:text-is('Publish')").click(); await p.waitForSelector(`.atb h1:text("${wait}")`, { timeout: 20000 }); return text(p); };

await step("a preview that changes after the panel is drawn is not published, and nothing is written (R5)", async () => {
  reset();
  const p = await open(link(), "2 of 5 files change"), before = bundleWrites();
  put(drafts.repo, DRAFTS, "talk-round-3", { ...draft.value, title: "round 4" });
  assert.match(await press(p, "Nothing was published"), /The preview changed after you opened it\. Open it again and read the new one\./);
  await shoot(p, "accept-8-preview-changed");
  assert.equal(pds.repo.get(KEY).cid, live.cid);
  assert.equal(bundleWrites(), before);
  await p.close();
});

await step("a live page that moves after the panel is drawn is not replaced, and nothing is written (R6)", async () => {
  reset();
  const p = await open(link(), "2 of 5 files change"), before = bundleWrites(), other = put(pds.repo, ME, "talk", { ...live.value, title: "by someone else" });
  assert.match(await press(p, "Nothing was published"), /Your live page changed after/);
  assert.equal(pds.repo.get(KEY).cid, other.cid);
  assert.equal(bundleWrites(), before);
  await p.close();
});

await step("one that moves during the publish is not replaced either (R6)", async () => {
  reset();
  const p = await open(link(), "2 of 5 files change");
  let other;
  const onUpload = (r) => { if (!other && /uploadBlob/.test(r.url())) other = put(pds.repo, ME, "talk", { ...live.value, title: "by someone else" }); };
  context.on("request", onUpload);
  assert.match(await press(p, "Nothing was published"), /Your live page changed after/);
  context.off("request", onUpload);
  assert.ok(other, "no upload was seen");
  assert.equal(pds.repo.get(KEY).cid, other.cid);
  assert.deepEqual([...pds.repo.keys()].filter((k) => k.startsWith("site.")), [DOC]);
  assert.equal(pds.repo.get(DOC).cid, "bafydoc", "the site entry was changed");
  await p.close();
});

await step("a title, a description and removed files are shown for what they are (R3)", async () => {
  reset(); reset({ title: "Talk 2", description: "Another one", files: live.value.files });
  let p = await open(link(), "0 of 5 files change");
  assert.deepEqual(await p.locator(".file h3 .fn").allTextContents(), ["Changed title", "Changed description"]);
  assert.deepEqual(await shown(p), ["−Talk", "+Talk 2", "−About talk", "+Another one"]);
  await p.close();
  reset({ files: [] }); reset({ files: live.value.files.slice(0, 1) });
  p = await open(link(), "4 of 5 files change");
  assert.deepEqual(await p.locator(".file h3 .fn").allTextContents(), ["Removed @a/wiki", "Removed @a/list", "Removed @a/css", "Removed @a/data"]);
  await p.close();
});

const diffOf = (was, now) => { // the changed lines as diff has them
  const dir = mkdtempSync(join(tmpdir(), "accept-")), [a, b] = ["a", "b"].map((n) => join(dir, n));
  writeFileSync(a, was); writeFileSync(b, now);
  try { execFileSync("diff", [a, b]); return []; } catch (e) { if (e.status !== 1) throw e; return String(e.stdout).split("\n").filter((l) => /^[<>]/.test(l)).map((l) => (l[0] === "<" ? "−" : "+") + l.slice(2)); }
};
const block = (html, id) => { const at = html.indexOf(">", html.indexOf(`<script id="${id}" `)) + 1; return html.slice(at, html.indexOf("</script>", at)); };
const LEDGER = readFileSync("lopecode/notebooks/ledger.html", "utf8"), PICTURE = LEDGER.slice(LEDGER.search(/^<style id="lope-prerender-style">/m), LEDGER.indexOf("</script>", LEDGER.search(/^<script id="lope-prerender-cleanup">/m)) + 9);
const WAS = block(PAGE, "@tomlarkworthy/at-broker"), NOW = WAS.split("\n").flatMap((l, i) => i % 97 === 5 ? [] : i % 89 === 7 ? [`${l} // ${i}`, `new <b>line</b> ${i}`] : [l]).join("\n");
const own = (rkey, over = {}) => { // a page of lopecode.com, and a draft of it
  reset();
  const more = rkey === "broker" ? [] : ["text/html"], title = { lopefeed: "Lopefeed", ledger: "Ledger", broker: "lopecode · broker" }[rkey];
  const conf = file("bootconf.json", '{"mains":["@a/own"]}', [pds.blobs, drafts.blobs], "application/json"), same = file("@a/same", "same", [pds.blobs, drafts.blobs]);
  const was = put(pds.repo, ME, rkey, { $type: "com.lopecode.bundle", title, createdAt: "2026-12-10T07:41:26.452Z", files: [...more.map((t) => file("prerender.html", PICTURE, [pds.blobs], t)), same, file("@a/other", "a\n", [pds.blobs]), file("@a/own", WAS, [pds.blobs]), conf] });
  const now = put(drafts.repo, DRAFTS, rkey, { $type: "com.lopecode.bundle", title, draftOf: { uri: was.uri, cid: was.cid }, files: [...more.map((t) => file("prerender.html", over.picture ?? PICTURE.replace("<div", "\n<div"), [drafts.blobs], t)), same, file("@a/other", "b\n", [drafts.blobs]), file("@a/own", NOW, [drafts.blobs]), conf] });
  return { was, now };
};
for (const rkey of ["lopefeed", "ledger", "broker"]) await step(`lopecode.com's own ${rkey} is published from its draft, each line shown as diff has it (R1, R3, R7)`, async () => {
  const { now } = own(rkey), p = await open(link(now.uri, now.cid), "Publish, or leave"), code = diffOf(WAS, NOW), names = ["@a/own", "@a/other", ...rkey === "broker" ? [] : ["prerender.html"]];
  assert.deepEqual(await p.locator(".file h3 .fn").allTextContents(), names);
  const lines = await shown(p);
  assert.ok(code.length > 20);
  assert.deepEqual(lines.slice(0, code.length), code);
  if (rkey !== "broker") { assert.deepEqual(lines.slice(code.length + 2), diffOf(PICTURE, PICTURE.replace("<div", "\n<div"))); assert.equal(await p.locator("details").getAttribute("open"), null); }
  assert.equal(await p.locator(".care").count(), rkey === "broker" ? 1 : 0);
  assert.equal(await p.locator(".code b:text('line')").count(), 0, "code was read as markup");
  await shoot(p, "accept-6-" + rkey);
  await p.locator("button:text-is('Publish')").click();
  await p.waitForSelector(".atb h1:text('Published')", { timeout: 20000 });
  assert.deepEqual(pds.repo.get("com.lopecode.bundle/" + rkey).value.files, now.value.files);
  assert.ok(now.value.files.every((f) => pds.blobs.has(f.blob.ref.$link)));
  await p.close();
  return code.length + " lines";
});

await step("a first picture that holds a handler is not published (R4)", async () => {
  const at = PICTURE.indexOf(">", PICTURE.indexOf('<div id="lope-prerender"')) + 1, { now } = own("ledger", { picture: PICTURE.slice(0, at) + '<img src="x" onerror="alert(1)">' + PICTURE.slice(at) });
  const p = await open(link(now.uri, now.cid), "Nothing was published");
  assert.match(await text(p), /prerender\.html · <img onerror> · line \d+/);
  assert.equal(await p.locator("button:text-is('Publish')").count(), 0);
  await shoot(p, "accept-7-fault");
  await p.close();
});

const isDraft = (v) => {
  assert.deepEqual(v.files, draft.value.files);
  assert.deepEqual([v.title, v.description, v.createdAt, v.bskyPostUri, v.stdDocUri], ["Talk", "About talk", live.value.createdAt, live.value.bskyPostUri, live.value.stdDocUri]);
  assert.deepEqual([...pds.repo.keys()].filter((k) => k.startsWith("site.standard.document/")), [DOC]);
  const doc = pds.repo.get(DOC).value;
  assert.deepEqual([doc.path, doc.publishedAt, !!doc.updatedAt], ["/r/talk", "2026-12-01T00:00:00.000Z", true]);
  assert.deepEqual(v.coverImage, cover);
  assert.ok(!("draftOf" in v) && !("draftIssue" in v), Object.keys(v).join());
};

await step("Publish writes the shown draft's files at the live address, and keeps the version before (R4, R5)", async () => {
  reset();
  const p = await open(link(), "2 of 5 files change"), before = pds.calls.length;
  const t = await press(p, "Published");
  await shoot(p, "accept-4-done");
  assert.match(t, /It can take a minute to show\.[\s\S]*Open the live page/);
  assert.match(await p.locator(".atb main a").getAttribute("href"), /^https:\/\/ada-example-com\.lopecode\.com\/r\/talk$/);
  isDraft(pds.repo.get(KEY).value);
  for (const f of draft.value.files) assert.ok(pds.blobs.has(f.blob.ref.$link), "no blob for " + f.id);
  const uploads = pds.calls.slice(before).filter((c) => /uploadBlob/.test(c)).length, kept = [...pds.repo].filter(([k]) => k.startsWith("com.lopecode.bundle.version/talk--"));
  assert.equal(uploads, 2);
  assert.equal(kept.length, 1);
  assert.deepEqual(kept[0][1].value.record.files, live.value.files);
  assert.ok(!pds.repo.has("com.lopecode.bundle/talk-round-3"));
  await p.close();
  return `${uploads} uploads, ${kept[0][0]}`;
});

await step("a repository that lost a blob is given every file's bytes", async () => {
  reset();
  const p = await open(link(), "2 of 5 files change"), before = pds.calls.length;
  let once = false;
  pds.fail["com.atproto.repo.applyWrites"] = { status: 400, body: { error: "BlobNotFound", message: "Could not find blob" }, when: () => once ? false : once = true };
  await press(p, "Published");
  delete pds.fail["com.atproto.repo.applyWrites"];
  isDraft(pds.repo.get(KEY).value);
  const uploads = pds.calls.slice(before).filter((c) => /uploadBlob/.test(c)).length;
  assert.equal(uploads, 2 + 5);
  await p.close();
});

await step("Cancel writes nothing and closes the tab", async () => {
  reset();
  const p = await open(link(), "2 of 5 files change"), before = bundleWrites();
  await p.locator("button:text-is('Cancel')").click();
  await p.waitForTimeout(500);
  if (!p.isClosed()) { assert.match(await text(p), /You can close this tab/); await p.close(); }
  assert.equal(bundleWrites(), before);
});

console.log("pageerrors", errors.length ? errors : "none");
await browser.close();
process.exit(failed ? 1 : 0);
