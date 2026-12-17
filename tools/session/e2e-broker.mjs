/** The broker journey (spec step 3: R3, R7, R8, R9) in Chromium, against fake-pds.mjs: no network write.
 *  A fixture bundle (import_wizards.html) is put in the fake repository as Bob's; lopefeed.html is served at a fake sandbox host
 *  and broker.html at id.lopecode.com. The page opens the bundle with ?open, is edited, saves to the repository and publishes,
 *  each through the broker window, which signs in with the fake's OAuth.
 *  usage: node tools/session/e2e-broker.mjs [screenshot dir]   (run bun tools/session/build-broker.ts first) */
import { chromium } from "playwright";
import { gunzipSync } from "node:zlib";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { fakePds, ME, BOB, cidOf } from "./fake-pds.mjs";

const S = process.argv[2] || "tools/scratch/host", SANDBOX = "https://k3x7q2m4abcde.sandbox-lopecode.com", BROKER = "https://id.lopecode.com";
const FEED = readFileSync("lopecode/notebooks/lopefeed.html"), PAGE = readFileSync("lopecode/notebooks/broker.html"), FIXTURE = readFileSync("lopecode/notebooks/import_wizards.html", "utf8");
const browser = await chromium.launch(), context = await browser.newContext({ viewport: { width: 1100, height: 900 } }), pds = await fakePds(context);
const errors = [];
context.on("page", (p) => p.on("pageerror", (e) => errors.push(new URL(p.url() || "about:blank").host + ": " + e.message.slice(0, 160))));
await context.route(SANDBOX + "/**", (r) => r.fulfill({ status: 200, contentType: "text/html", body: FEED }));
await context.route(BROKER + "/**", (r) => r.fulfill({ status: 200, contentType: "text/html", body: PAGE }));
let failed = 0;
const step = async (name, fn) => { try { console.log("ok", name, (await fn()) ?? ""); } catch (e) { failed++; console.log("not ok", name, "\n ", e.message.split("\n").slice(0, 8).join("\n  ")); } };

// the fixture, as a publish would have stored it: one blob a block, bytes as extractFiles reads them
const scratch = await context.newPage();
const blocks = await scratch.evaluate((html) => [...new DOMParser().parseFromString(html, "text/html").querySelectorAll("script[data-mime][id]")].map((el) => {
  const encoding = (el.getAttribute("data-encoding") || "text").toLowerCase(), body = el.textContent || "";
  return { id: el.id, mime: el.getAttribute("data-mime"), encoding, b64: encoding === "base64" ? body.replace(/\s/g, "") : btoa(unescape(encodeURIComponent(body))) };
}), FIXTURE);
await scratch.close();
const files = blocks.map(({ id, mime, encoding, b64 }) => {
  const bytes = Buffer.from(b64, "base64"), cid = cidOf(bytes);
  pds.blobs.set(cid, bytes);
  return { id, encoding, blob: { $type: "blob", ref: { $link: cid }, mimeType: mime, size: bytes.length } };
});
const URI = `at://${BOB}/com.lopecode.bundle/fixture`;
pds.repo.set("com.lopecode.bundle/fixture", { uri: URI, cid: cidOf("fixture", 0x71), value: { $type: "com.lopecode.bundle", title: "Import wizards", files, createdAt: new Date().toISOString() } });

const s = await context.newPage();
const scope = () => __ojs_runtime.mains.get("@tomlarkworthy/session")._scope;
const chip = (text, timeout = 60000) => s.waitForFunction((t) => document.querySelector(".ses-chip:not([hidden])")?.textContent.includes(t), text, { timeout })
  .catch(async () => assert.fail(`chip: wanted "${text}", is "${await s.locator(".ses-chip").textContent().catch(() => "")}"`));
const broker = async (click) => { const [w] = await Promise.all([context.waitForEvent("page"), click()]); await w.waitForSelector(".atb h1", { timeout: 90000 }); return w; };
const signIn = async (w) => {
  await w.locator(".atb button", { hasText: /sign in/i }).first().click(); // the widget opens its form
  await w.locator("[name=handle]").fill("ada.example.com");
  await w.locator("[data-act=oauth]").click();
  await w.waitForSelector("button:has-text('Write')", { timeout: 60000 });
};
let main, label;

await step("the bundle opens on the sandbox page, named by its host", async () => {
  await s.goto(SANDBOX + "/?open=" + encodeURIComponent(URI) + "#view=R100(S70(@tomlarkworthy/session),S30(@tomlarkworthy/session-state))");
  await s.waitForFunction(() => window.__ojs_runtime?.mains?.get("@tomlarkworthy/session")?._scope.get("openOnLoad")?._value, null, { timeout: 120000 });
  const o = await s.evaluate(() => { const sc = __ojs_runtime.mains.get("@tomlarkworthy/session")._scope; return { opened: sc.get("openOnLoad")._value, id: sc.get("viewof sessionState")._value.value.page?.id }; });
  main = o.opened.booted.find((id) => id.includes("import-wizard"));
  label = o.id;
  assert.ok(main, JSON.stringify(o.opened.booted));
  assert.equal(label, "k3x7q2m4abcde");
  return `${o.opened.added.length} added, ${main} booted`;
});

await step("an edit is kept in this browser, and the panel says how to keep it in the repository", async () => {
  await s.evaluate((id) => { // a plain cell with no inputs, not a function another cell calls, redefined as the editor would
    const v = [...__ojs_runtime._variables].find((v) => v._module === __ojs_runtime.mains.get(id) && v._name && !/^(viewof|mutable|initial|module )/.test(v._name) && v._inputs.length === 0 && /^function/.test(v._definition.toString()) && typeof v._value !== "function");
    v.define(v._name, [], () => "EDITED_IN_SANDBOX");
  }, main);
  await s.waitForFunction((id) => __ojs_runtime.mains.get("@tomlarkworthy/session")._scope.get("viewof sessionRows")._value.value.find((r) => r.id === id)?.edited, main, { timeout: 30000 });
  await chip("only in this browser");
  const text = await s.locator(".ses-note").first().textContent();
  assert.match(text, /Sign in on id\.lopecode\.com to keep it in your repository/);
  await s.screenshot({ path: S + "/broker-1-kept-here.png" });
});

await step("Save to my repository: the broker signs in, lists one record, and writes it under the page's label (R7, R8)", async () => {
  const w = await broker(() => s.locator(".ses-note button, .ses-note .ses-underline", { hasText: "Save to my repository" }).first().click());
  assert.match(await w.locator(".atb").textContent(), /Sign in to write to your repository/);
  await w.screenshot({ path: S + "/broker-2-signed-out.png" });
  await signIn(w);
  const rows = await w.locator(".atb .rec").allTextContents();
  await w.screenshot({ path: S + "/broker-3-confirm.png" });
  assert.deepEqual(rows.map((r) => r.split(" · ")[0]), ["com.lopecode.session/" + label]);
  await Promise.all([w.waitForEvent("close", { timeout: 15000 }), w.locator("button", { hasText: "Write 1 record" }).click()]); // the broker closes itself once written
  await chip("saved");
  const d = pds.drafts.get("com.lopecode.session/" + label);
  assert.ok(d, "no private record " + label + ": " + [...pds.drafts.keys()]);
  const html = gunzipSync(pds.blobs.get(d.value.page.ref.$link)).toString();
  assert.ok(html.includes("EDITED_IN_SANDBOX"), "the edit is not in the saved page");
  assert.ok(d.value.changed.includes(main), JSON.stringify(d.value.changed));
  assert.ok(pds.asked[0].includes("space:com.lopecode.session"), pds.asked[0]);
  return rows.join(" | ");
});

await step("the sandbox origin holds no sign-in (R3)", async () => {
  const held = await s.evaluate(async () => ({ keys: Object.keys(localStorage), dbs: (await indexedDB.databases()).map((d) => d.name) }));
  assert.ok(!held.keys.some((k) => /atproto\.session/.test(k)), JSON.stringify(held.keys));
  assert.ok(!held.dbs.includes("atproto.oauth"), JSON.stringify(held.dbs));
  const b = await context.newPage(); await b.goto(BROKER + "/"); await b.waitForSelector(".atb");
  const there = await b.evaluate(() => Object.keys(localStorage)); await b.close();
  assert.ok(there.some((k) => /atproto\.session/.test(k)), "the broker origin did not keep the sign-in: " + there);
  return `sandbox: ${held.keys.length} keys, ${held.dbs.length} databases, none a sign-in`;
});

await step("a write the PDS refuses is shown in the broker and on the page, and the next try saves", async () => {
  pds.fail["com.atproto.space.putRecord"] = { status: 500, body: { error: "InternalServerError", message: "the disk is full" } };
  const w = await broker(() => s.locator(".ses-note button", { hasText: "Save to my repository" }).first().click());
  await w.waitForSelector("button:has-text('Write 1 record')", { timeout: 60000 });
  assert.match((await w.locator(".atb .rec").allTextContents()).join(), /replaces your saved copy/);
  await w.locator("button", { hasText: "Write 1 record" }).click();
  await w.waitForSelector(".atb h1:has-text('Nothing was written')", { timeout: 30000 });
  await chip("not saved since");
  assert.match(await s.locator(".ses-note").first().textContent(), /Not saved: the disk is full/);
  await w.close();
  delete pds.fail["com.atproto.space.putRecord"];
  const again = await broker(() => s.locator(".ses-note button", { hasText: "Save to my repository" }).first().click());
  await again.waitForSelector("button:has-text('Write 1 record')", { timeout: 60000 });
  await Promise.all([again.waitForEvent("close", { timeout: 15000 }), again.locator("button", { hasText: "Write 1 record" }).click()]);
  await chip("saved");
});

await step("after a reload, the edits come back and the next save replaces the same record with no conflict (R4)", async () => {
  const edit = (name, text) => s.evaluate(([id, name, text]) => { // the cell keeps its inputs, as the editor would
    const v = [...__ojs_runtime._variables].find((v) => v._module === __ojs_runtime.mains.get(id) && v._name === name);
    const inputs = v._inputs.map((i) => i._name);
    v.define(name, inputs, new Function(...inputs, `return ${JSON.stringify(text)}`));
  }, [main, name, text]);
  const save = async () => {
    await s.locator(".ses-chip").click();
    const w = await broker(() => s.locator("button", { hasText: "Save to my repository" }).first().click());
    await w.waitForSelector("button:has-text('Write 1 record')", { timeout: 60000 });
    await Promise.all([w.waitForEvent("close", { timeout: 15000 }), w.locator("button", { hasText: "Write 1 record" }).click()]);
    await chip("saved");
  };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  await wait(2500);
  const first = "intro", second = "openModule";
  await edit(first, "EDITED_BEFORE_RELOAD");
  await chip("not saved since"); // a page saved before
  await wait(2500); // local-change-history writes after a quiet moment
  await save();
  await s.reload();
  await s.waitForFunction(() => window.__ojs_runtime?.mains?.get("@tomlarkworthy/session")?._scope.get("openOnLoad")?._value, null, { timeout: 120000 });
  await s.waitForFunction(([id, n]) => [...__ojs_runtime._variables].some((v) => v._module === __ojs_runtime.mains.get(id) && v._name === n && /EDITED_BEFORE_RELOAD/.test(v._definition.toString())), [main, first], { timeout: 30000 })
    .catch(() => assert.fail(`the reload did not bring back the edit of ${first} (R4)`));
  await chip("saved");
  await wait(2500);
  await edit(second, "EDITED_AFTER_RELOAD");
  await chip("not saved since"); // a page saved before
  await save();
  const html = gunzipSync(pds.blobs.get(pds.drafts.get("com.lopecode.session/" + label).value.page.ref.$link)).toString();
  assert.ok(html.includes("EDITED_BEFORE_RELOAD") && html.includes("EDITED_AFTER_RELOAD"), "the saved page lacks one of the two edits");
  return `${first}, then ${second}`;
});

await step("a publish while the repository does not answer writes nothing and says so", async () => {
  pds.fail["com.atproto.repo.getRecord"] = { status: 502, body: { error: "UpstreamFailure", message: "down" }, when: (q) => q.rkey === "down-test" }; // the page still reads Bob's bundle
  try {
  await s.locator("header button", { hasText: "Publish page" }).click();
  await s.locator(".ses-bar input").nth(1).fill("down-test");
  const w = await broker(() => s.locator(".ses-bar button", { hasText: "Publish…" }).click()).catch(async (e) => assert.fail(e.message.split("\n")[0] + " / bar: " + await s.locator(".ses-bar").innerText()));
  await w.waitForSelector(".atb .rec", { timeout: 60000 });
  assert.match((await w.locator(".atb .rec").allTextContents()).join(" | "), /com\.lopecode\.bundle\/down-test · your repository did not answer/);
  await w.locator("button", { hasText: /^Write/ }).click();
  await w.waitForSelector(".atb h1:has-text('Nothing was written')", { timeout: 60000 });
  await s.waitForSelector(".ses-bar :text('did not answer')", { timeout: 30000 });
  assert.ok(!pds.repo.has("com.lopecode.bundle/down-test"));
  await w.close();
  } finally { delete pds.fail["com.atproto.repo.getRecord"]; }
  await s.locator(".ses-bar button", { hasText: "cancel" }).click();
});

await step("Publish page: the broker writes the fork to the signer's repository at the address asked (R9, R6)", async () => {
  await s.locator("header button", { hasText: "Publish page" }).click();
  await s.screenshot({ path: S + "/broker-4-publish-bar.png" });
  const address = s.locator(".ses-bar input").nth(1);
  assert.equal(await address.inputValue(), "fixture"); // the bundle's own rkey, in the signer's repository
  await address.fill("my-fork");
  const w = await broker(() => s.locator(".ses-bar button", { hasText: "Publish…" }).click());
  await w.waitForSelector("button:has-text('Write 3 records')", { timeout: 60000 });
  const rows = await w.locator(".atb .rec").allTextContents();
  await Promise.all([w.waitForEvent("close", { timeout: 120000 }), w.locator("button", { hasText: "Write 3 records" }).click()]);
  await s.waitForSelector(".ses-bar :text('public')", { timeout: 120000 });
  const b = pds.repo.get("com.lopecode.bundle/my-fork");
  assert.ok(b, "no bundle my-fork: " + [...pds.repo.keys()].join(", "));
  assert.deepEqual(b.value.files.map((f) => f.id), files.map((f) => f.id), "the published files are not the bundle's");
  const differ = b.value.files.filter((f, i) => f.blob.ref.$link !== files[i].blob.ref.$link).map((f) => f.id);
  assert.deepEqual(differ, [main], "blocks that differ from the bundle");
  assert.equal(pds.repo.get("com.lopecode.bundle/fixture").value.title, "Import wizards", "the original was changed");
  assert.ok(!rows.some((r) => r.startsWith("com.lopecode.bundle.version")), "a first publish lists a version: " + rows);
  return rows.join(" | ");
});

await step("publishing again lists the version it keeps, and writes it", async () => {
  await s.locator(".ses-bar button", { hasText: "dismiss" }).click();
  await s.locator("header button", { hasText: "Publish page" }).click();
  await s.locator(".ses-bar input").nth(1).fill("my-fork");
  const w = await broker(() => s.locator(".ses-bar button", { hasText: "Publish…" }).click());
  await w.waitForSelector("button:has-text('Write 4 records')", { timeout: 60000 });
  const rows = await w.locator(".atb .rec").allTextContents();
  assert.ok(rows.some((r) => /^com\.lopecode\.bundle\/my-fork · replaces version 1/.test(r)), rows.join(" | "));
  await w.locator("button", { hasText: "Write 4 records" }).click();
  await s.waitForSelector(".ses-bar :text('public')", { timeout: 120000 });
  const versions = [...pds.repo.keys()].filter((k) => k.startsWith("com.lopecode.bundle.version/my-fork"));
  assert.equal(versions.length, 1, "versions: " + versions);
  return rows.join(" | ");
});

await step("the broker refuses a page that is not a session origin (R7)", async () => {
  const opener = `<!doctype html><script>window.answers=[];addEventListener("message",(e)=>{if(e.data?.lopecode==="broker ready")e.source.postMessage({lopecode:"broker request",verb:"session",data:{html:"<p>x"}},e.origin);if(e.data?.lopecode==="broker answer")answers.push(e.data)});</script><button onclick="window.open('${BROKER}/','lopecode-broker')">go</button>`;
  const out = [];
  for (const h of ["https://lopecode.com", "https://k3x7q2m4abcd.sandbox-lopecode.com"]) {
    await context.route(h + "/probe", (r) => r.fulfill({ status: 200, contentType: "text/html", body: opener }));
    const p = await context.newPage(); await p.goto(h + "/probe");
    const w = await broker(() => p.click("button"));
    assert.match(await w.locator(".atb").textContent(), /did not come from a sandbox-lopecode\.com session/);
    await p.waitForFunction(() => answers.length);
    const code = await p.evaluate(() => answers[0].error.code);
    assert.equal(code, "Refused");
    out.push(code + " " + h.slice(8));
    await p.close();
  }
  return out.join(", ");
});

console.log("pageerrors", errors.length ? errors : "none");
await browser.close();
process.exit(failed ? 1 : 0);
