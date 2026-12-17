/** The broker journey on the live hosts, up to the sign-in: nothing is written, and no account is used.
 *  lopecode.com/?open= sends to a real <id>.sandbox-lopecode.com; an edit there; Save to my repository and Publish page
 *  each open the real id.lopecode.com, which asks for a sign-in; Cancel comes back to the page as a cancel.
 *  usage: node tools/session/e2e-broker-live.mjs [rkey]   (default inputs-reference, of lopecode's repository) */
import { chromium } from "playwright";
import assert from "node:assert/strict";

const RKEY = process.argv[2] || "inputs-reference", URI = `at://did:plc:j7nm3lrd5h7fm3sfhcv3lhfv/com.lopecode.bundle/${RKEY}`, S = "tools/scratch/host";
const browser = await chromium.launch(), context = await browser.newContext({ viewport: { width: 1100, height: 900 } }), errors = [];
context.on("page", (p) => p.on("pageerror", (e) => errors.push(new URL(p.url() || "about:blank").host + ": " + e.message.slice(0, 160))));
let failed = 0;
const step = async (name, fn) => { try { console.log("ok", name, (await fn()) ?? ""); } catch (e) { failed++; console.log("not ok", name, "\n ", e.message.split("\n").slice(0, 6).join("\n  ")); } };
const s = await context.newPage();
const chip = (text) => s.waitForFunction((t) => document.querySelector(".ses-chip:not([hidden])")?.textContent.includes(t), text, { timeout: 60000 })
  .catch(async () => assert.fail(`chip: wanted "${text}", is "${await s.locator(".ses-chip").textContent().catch(() => "")}"`));
const broker = async (click) => {
  const [w] = await Promise.all([context.waitForEvent("page"), click()]);
  await w.waitForSelector(".atb h1", { timeout: 90000 });
  return w;
};
let label, main;

await step("lopecode.com/?open sends to a new sandbox origin, which opens the bundle", async () => {
  await s.goto("https://lopecode.com/?open=" + encodeURIComponent(URI));
  label = new URL(s.url()).hostname.split(".")[0];
  assert.match(new URL(s.url()).hostname, /^[a-z2-7]{13}\.sandbox-lopecode\.com$/);
  await s.waitForFunction(() => window.__ojs_runtime?.mains?.get("@tomlarkworthy/session")?._scope.get("openOnLoad")?._value, null, { timeout: 120000 });
  main = await s.evaluate(() => __ojs_runtime.mains.get("@tomlarkworthy/session")._scope.get("openOnLoad")._value.booted.find((id) => !/lopepage|session|lopecode-host/.test(id)));
  return `${label}, ${main}`;
});

await step("an edit is kept in this browser and offers Save to my repository", async () => {
  await s.evaluate((id) => {
    const v = [...__ojs_runtime._variables].find((v) => v._module === __ojs_runtime.mains.get(id) && v._name && !/^(viewof|mutable|initial|module )/.test(v._name) && v._inputs.length === 0 && /^function/.test(v._definition.toString()) && typeof v._value !== "function");
    v.define(v._name, [], () => "EDITED_LIVE");
  }, main);
  await chip("only in this browser");
  await s.locator(".ses-chip").click();
  assert.ok(await s.locator("button", { hasText: "Save to my repository" }).first().isVisible());
});

await step("Save to my repository opens id.lopecode.com, which names the session and asks for a sign-in", async () => {
  const w = await broker(() => s.locator("button", { hasText: "Save to my repository" }).first().click());
  const text = await w.locator(".atb").innerText();
  assert.match(text, /Allow this session to write\?/);
  assert.match(text, new RegExp(`Session ${label} · `));
  assert.match(text, /Sign in to write to your repository/);
  await w.screenshot({ path: S + "/live-broker-save.png" });
  await Promise.all([w.waitForEvent("close"), w.locator("button", { hasText: "Cancel" }).click()]);
  await chip("only in this browser"); // a cancel is no failure
  return w.url();
});

await step("Publish page opens id.lopecode.com with the bundle's own address", async () => {
  const open = s.locator("button", { hasText: "Open session panel" }).first();
  if (!await open.isVisible()) await s.locator(".ses-chip").click(); // the pop-up may still be open from the step before
  await open.click();
  await s.locator("header button", { hasText: "Publish page" }).click();
  assert.equal(await s.locator(".ses-bar input").nth(1).inputValue(), RKEY);
  const w = await broker(() => s.locator(".ses-bar button", { hasText: "Publish…" }).click());
  assert.match(await w.locator(".atb").innerText(), /Sign in to write to your repository/);
  await Promise.all([w.waitForEvent("close"), w.locator("button", { hasText: "Cancel" }).click()]);
  await s.waitForSelector(".ses-bar :text('Cancelled')", { timeout: 15000 });
});

await step("the sandbox origin holds no sign-in (R3)", async () => {
  const held = await s.evaluate(async () => ({ keys: Object.keys(localStorage), dbs: (await indexedDB.databases()).map((d) => d.name) }));
  assert.ok(!held.keys.some((k) => /atproto\.session/.test(k)) && !held.dbs.includes("atproto.oauth"), JSON.stringify(held));
});

console.log("pageerrors", errors.length ? errors : "none");
await browser.close();
process.exit(failed ? 1 : 0);
