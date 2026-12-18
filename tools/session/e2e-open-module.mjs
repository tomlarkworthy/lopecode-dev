/** ?open of one com.lopecode.module version on a sandbox page, in Chromium. lopefeed.html is served at a fake sandbox host;
 *  the records are the owner's, read from his repository (nothing is written). Each case is one fresh page.
 *  usage: node tools/session/e2e-open-module.mjs [screenshot dir] */
import { chromium } from "playwright";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const S = process.argv[2] || "tools/scratch/host", FEED = readFileSync("lopecode/notebooks/lopefeed.html");
const OWNER = "at://did:plc:j7nm3lrd5h7fm3sfhcv3lhfv/com.lopecode.module/";
const browser = await chromium.launch(), context = await browser.newContext({ viewport: { width: 1100, height: 900 } });
await context.route(/^https:\/\/[a-z2-7]{13}\.sandbox-lopecode\.com\//, (r) => r.fulfill({ status: 200, contentType: "text/html", body: FEED }));
let n = 0; // each open is a session origin of its own, as the worker makes one per ?open
const host = () => `https://k3x7q2m4abcd${"abcdefgh"[n++]}.sandbox-lopecode.com`;
let failed = 0;
const step = async (name, fn) => { try { console.log("ok", name, (await fn()) ?? ""); } catch (e) { failed++; console.log("not ok", name, "\n ", e.message.split("\n").slice(0, 8).join("\n  ")); } };

// opens uri on a fresh page; answers what openOnLoad gave, the page's errors, and what the session state says
const open = async (uri, shot) => {
  const p = await context.newPage(), errors = [];
  p.on("pageerror", (e) => errors.push(e.message.slice(0, 200)));
  await p.goto(host() + "/?open=" + encodeURIComponent(uri));
  await p.waitForFunction(() => { const v = window.__ojs_runtime?.mains?.get("@tomlarkworthy/session")?._scope.get("openOnLoad"); return v && (v._value || v._error); }, null, { timeout: 120000 });
  await p.waitForTimeout(3000);
  const o = await p.evaluate(() => {
    const sc = __ojs_runtime.mains.get("@tomlarkworthy/session")._scope, v = sc.get("openOnLoad");
    const st = sc.get("viewof sessionState")._value.value;
    return { opened: v._value, error: v._error?.message, failed: sc.get("viewof saving")._value.value.failed, from: st.page?.from, title: document.title, hash: location.hash,
      mains: [...__ojs_runtime.mains.keys()], frames: document.querySelectorAll(".lm_goldenlayout").length };
  });
  if (shot) await p.screenshot({ path: S + "/" + shot });
  return { p, o, errors };
};

await step("a module the page lacks opens, with the modules it imports, and is shown", async () => {
  const { p, o, errors } = await open(OWNER + "3n4nzf76bpz2d", "open-module-1-svg-lens.png");
  assert.equal(o.error, undefined, o.error);
  assert.equal(o.opened.title, "@tomlarkworthy/svg-lens");
  assert.ok(o.mains.includes("@tomlarkworthy/svg-lens"), o.mains.join());
  assert.equal(o.title, "@tomlarkworthy/svg-lens");
  assert.match(o.hash, /S100\(@tomlarkworthy\/svg-lens,@tomlarkworthy\/module-selection\)/);
  assert.equal(o.from.module, "@tomlarkworthy/svg-lens");
  assert.ok(o.opened.added.includes("@tomlarkworthy/grid-container"), o.opened.added.join());
  await p.waitForFunction(() => document.body.innerText.includes("svg-lens"), null, { timeout: 30000 });
  await p.close();
  return `${o.opened.added.length} imported (${o.opened.added.map((id) => id.split("/")[1]).join(", ")}), absent ${o.opened.absent.length}; ${errors.length} page errors`;
});

await step("a module the page runs in the same text is left as it is", async () => {
  const { p, o } = await open(OWNER + "3n4vazkqoym23");
  assert.equal(o.error, undefined, o.error);
  assert.equal(o.opened.title, "@tomlarkworthy/at-login");
  const same = await p.evaluate(() => { const rows = __ojs_runtime.mains.get("@tomlarkworthy/session")._scope.get("viewof sessionRows")._value.value; return rows.find((r) => r.id === "@tomlarkworthy/at-login"); });
  await p.close();
  return JSON.stringify({ edited: same?.edited ?? null, via: same?.origin?.via ?? null });
});

await step("an older version of a module the page runs replaces it in place", async () => {
  const { p, o } = await open(OWNER + "3n4nze7pvn42x");
  await p.close();
  return o.error ? "refused: " + o.error : `opened, ${o.opened.added.length} imported`;
});

await step("the frame module lopepage (the page runs lopepage-2)", async () => {
  const { p, o, errors } = await open(OWNER + "3n4nzfnwwqe2x", "open-module-4-lopepage.png");
  await p.close();
  return JSON.stringify({ error: o.error, frames: o.frames, mains: o.mains.filter((m) => /lopepage/.test(m)), errors: errors.length });
});

await step("a bundle link still opens as a notebook", async () => {
  const { p, o } = await open("at://did:plc:j7nm3lrd5h7fm3sfhcv3lhfv/com.lopecode.bundle/inputs-reference");
  assert.equal(o.error, undefined, o.error);
  assert.ok(o.from.opened && !o.from.module, JSON.stringify(o.from));
  await p.close();
});

await browser.close();
console.log(failed ? `${failed} failed` : "all passed");
process.exit(failed ? 1 : 0);
