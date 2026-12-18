/** A page opened on one module version (?open=…/com.lopecode.module/<tid>), edited, reloaded and saved, in Chromium against fake-pds.mjs.
 *  The module records are the owner's, copied from his repository into the fake one (read only); lopefeed.html is served at fake
 *  sandbox hosts and broker.html at id.lopecode.com.
 *  usage: node tools/session/e2e-module-session.mjs [screenshot dir]   (run bun tools/session/build-broker.ts first) */
import { chromium } from "playwright";
import { gunzipSync } from "node:zlib";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { fakePds, BOB } from "./fake-pds.mjs";

const S = process.argv[2] || "tools/scratch/host", BROKER = "https://id.lopecode.com";
const FEED = readFileSync("lopecode/notebooks/lopefeed.html"), PAGE = readFileSync("lopecode/notebooks/broker.html");
const OWNER = "did:plc:j7nm3lrd5h7fm3sfhcv3lhfv", LIVE = "https://earthstar.us-east.host.bsky.network/xrpc/";
const SVG_LENS = "3n4nzf76bpz2d", AT_LOGIN = "3n4vazkqoym23", AT_LOGIN_OLD = "3n4nze7pvn42x";
const browser = await chromium.launch(), context = await browser.newContext({ viewport: { width: 1100, height: 900 } }), pds = await fakePds(context);
const errors = [];
context.on("page", (p) => p.on("pageerror", (e) => errors.push(new URL(p.url() || "about:blank").host + ": " + e.message.slice(0, 160))));
await context.route(/^https:\/\/[a-z2-7]{13}\.sandbox-lopecode\.com\//, (r) => r.fulfill({ status: 200, contentType: "text/html", body: FEED }));
await context.route(BROKER + "/**", (r) => r.fulfill({ status: 200, contentType: "text/html", body: PAGE }));
let failed = 0;
const step = async (name, fn) => { try { console.log("ok", name, (await fn()) ?? ""); } catch (e) { failed++; console.log("not ok", name, "\n ", e.message.split("\n").slice(0, 8).join("\n  ")); } };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// the owner's records, each with its pinned imports, and their blobs, put in the fake repository under the same rkeys
const copy = async (rkey) => {
  if (pds.repo.has("com.lopecode.module/" + rkey)) return;
  const rec = await (await fetch(`${LIVE}com.atproto.repo.getRecord?repo=${OWNER}&collection=com.lopecode.module&rkey=${rkey}`)).json();
  pds.repo.set("com.lopecode.module/" + rkey, rec);
  for (const b of [rec.value.source, ...rec.value.attachments.map((a) => a.blob)]) {
    const cid = b.ref.$link;
    if (!pds.blobs.has(cid)) pds.blobs.set(cid, Buffer.from(await (await fetch(`${LIVE}com.atproto.sync.getBlob?did=${OWNER}&cid=${cid}`)).arrayBuffer()));
  }
  for (const d of rec.value.imports) if (d.ref?.uri?.startsWith(`at://${OWNER}/com.lopecode.module/`)) await copy(d.ref.uri.split("/").pop());
};
for (const r of [SVG_LENS, AT_LOGIN, AT_LOGIN_OLD]) await copy(r);

let n = 0;
const host = () => `https://k3x7q2m4abcd${"mnopqrst"[n++]}.sandbox-lopecode.com`;
const session = (p) => p.evaluate(() => { // what the session knows; liveModule finds a module that is not a main too
  const sc = __ojs_runtime.mains.get("@tomlarkworthy/session")._scope, v = sc.get("openOnLoad");
  return { opened: v._value ? { title: v._value.title, booted: v._value.booted, kept: v._value.kept, added: v._value.added } : null, error: v._error?.message,
    failed: sc.get("viewof saving")._value.value.failed || null, rows: sc.get("viewof sessionRows")._value.value.map((r) => ({ id: r.id, edited: !!r.edited, via: r.origin?.via })),
    from: sc.get("viewof sessionState")._value.value.page?.from, publishHidden: document.querySelector(".ses-pop button, .ses-panel button") ? null : null };
});
const opened = (p) => p.waitForFunction(() => { const v = window.__ojs_runtime?.mains?.get("@tomlarkworthy/session")?._scope.get("openOnLoad"); return v && (v._value || v._error); }, null, { timeout: 120000 });
// a plain cell of the module, redefined with its inputs as the editor would; answers its name
const edit = (p, id, text, name) => p.evaluate(([id, text, name]) => {
  const module = __ojs_runtime.mains.get("@tomlarkworthy/session")._scope.get("liveModule")._value(id);
  const v = [...__ojs_runtime._variables].find((v) => v._module === module && v._name && (name ? v._name === name : !/^(viewof|mutable|initial|module) /.test(v._name) && !/\.import\(/.test(v._definition.toString()) && !/^test_/.test(v._name)));
  const inputs = v._inputs.map((i) => i._name);
  v.define(v._name, inputs, new Function(...inputs, `return ${JSON.stringify(text)}`));
  return v._name;
}, [id, text, name]);
const holds = (p, id, name, text) => p.waitForFunction(([id, name, text]) => {
  const module = __ojs_runtime.mains.get("@tomlarkworthy/session")?._scope.get("liveModule")?._value?.(id);
  return module && [...__ojs_runtime._variables].some((v) => v._module === module && v._name === name && v._definition.toString().includes(text));
}, [id, name, text], { timeout: 30000 }).then(() => true, () => false);
const editedRow = (p, id) => p.waitForFunction((id) => __ojs_runtime.mains.get("@tomlarkworthy/session")._scope.get("viewof sessionRows")._value.value.find((r) => r.id === id)?.edited, id, { timeout: 30000 });

// open, edit, let local-change-history write, reload: the open must not refuse the edit, and the edit must still be there
const editReload = async (rkey, id, marker, cell) => {
  const p = await context.newPage();
  await p.goto(host() + "/?open=" + encodeURIComponent(`at://${BOB}/com.lopecode.module/${rkey}`));
  await opened(p);
  const before = await session(p);
  assert.equal(before.error, undefined, before.error);
  await wait(2500); // local-change-history ignores the first moments of a module
  const name = await edit(p, id, marker, cell);
  await editedRow(p, id);
  await wait(2500); // it writes after a quiet moment
  await p.reload();
  await opened(p);
  await wait(3000);
  const after = await session(p);
  return { p, name, before, after, kept: await holds(p, id, name, marker) };
};

await step("a module the page lacks: edited, reloaded, the edit is back and the open is not refused", async () => {
  const { p, name, after, kept } = await editReload(SVG_LENS, "@tomlarkworthy/svg-lens", "EDITED_SVG_LENS", "intro");
  await p.close();
  assert.equal(after.error, undefined, after.error);
  assert.equal(after.failed, null, after.failed);
  assert.ok(kept, "the edit of " + name + " is not there after the reload");
  assert.ok(after.rows.find((r) => r.id === "@tomlarkworthy/svg-lens")?.edited, JSON.stringify(after.rows));
  return name;
});

await step("a module the page runs in the same text: edited, reloaded", async () => {
  const { p, name, before, after, kept } = await editReload(AT_LOGIN, "@tomlarkworthy/at-login", "EDITED_AT_LOGIN", "base64url");
  await p.screenshot({ path: S + "/module-session-at-login.png" });
  await p.close();
  assert.ok(before.opened.kept.includes("@tomlarkworthy/at-login"), "the page's at-login was replaced: kept " + before.opened.kept);
  assert.equal(after.error, undefined, after.error);
  assert.equal(after.failed, null, after.failed);
  assert.ok(kept, "the edit of " + name + " is not there after the reload");
  return name;
});

await step("an older version of a module the page runs: it replaces the page's, edited, reloaded", async () => {
  const { p, name, before, after, kept } = await editReload(AT_LOGIN_OLD, "@tomlarkworthy/at-login", "EDITED_OLD_AT_LOGIN", "base64url");
  await p.close();
  assert.ok(!before.opened.kept.includes("@tomlarkworthy/at-login"), "the older at-login was not taken");
  assert.equal(after.error, undefined, after.error);
  assert.equal(after.failed, null, after.failed);
  assert.ok(kept, "the edit of " + name + " is not there after the reload");
  return "kept " + JSON.stringify(before.opened.kept);
});

await step("two modules edited on a module page save to the repository through the broker", async () => {
  const p = await context.newPage(), h = host();
  await p.goto(h + "/?open=" + encodeURIComponent(`at://${BOB}/com.lopecode.module/${SVG_LENS}`));
  await opened(p);
  await wait(2500);
  const a = await edit(p, "@tomlarkworthy/svg-lens", "EDITED_FIRST", "intro"), b = await edit(p, "@tomlarkworthy/grid-container", "EDITED_SECOND", "sg_css");
  await editedRow(p, "@tomlarkworthy/grid-container");
  const pub = await p.evaluate(() => [...document.querySelectorAll("button")].filter((b) => /Publish page/.test(b.textContent) && b.offsetParent).length);
  const [w] = await Promise.all([context.waitForEvent("page"), (async () => { await p.locator(".ses-chip").click(); await p.locator("button", { hasText: "Save to my repository" }).first().click(); })()]);
  await w.waitForSelector(".atb h1", { timeout: 90000 });
  await w.locator(".atb button", { hasText: /sign in/i }).first().click();
  await w.locator("[name=handle]").fill("ada.example.com");
  await w.locator("[data-act=oauth]").click();
  await w.waitForSelector("button:has-text('Write 1 record')", { timeout: 60000 });
  await Promise.all([w.waitForEvent("close", { timeout: 15000 }), w.locator("button", { hasText: "Write 1 record" }).click()]);
  await p.waitForFunction(() => document.querySelector(".ses-chip:not([hidden])")?.textContent.includes("saved"), null, { timeout: 60000 });
  const s = await session(p);
  await p.close();
  const label = new URL(h).host.split(".")[0], rec = pds.drafts.get("com.lopecode.session/" + label);
  assert.ok(rec, "no session record " + label);
  const html = gunzipSync(pds.blobs.get(rec.value.page.ref.$link)).toString();
  assert.ok(html.includes("EDITED_FIRST") && html.includes("EDITED_SECOND"), "the saved page lacks an edit");
  assert.equal(pub, 0, "a Publish page button is shown");
  assert.equal(s.failed, null, s.failed);
  return `${a}, ${b}; origins ${JSON.stringify(s.rows.filter((r) => r.edited).map((r) => r.via))}`;
});

console.log("page errors:", errors.length ? errors : "none");
await browser.close();
console.log(failed ? `${failed} failed` : "all passed");
process.exit(failed ? 1 : 0);
