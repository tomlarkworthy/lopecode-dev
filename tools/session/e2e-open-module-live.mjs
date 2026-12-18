/** Live, nothing served locally and nothing written: the Ledger's "edit a copy" on svg-lens, through lopecode.com/?open, to the sandbox's editor.
 *  usage: node tools/session/e2e-open-module-live.mjs */
import { chromium } from "playwright";
const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1200, height: 900 } }), errs = [];
const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message.slice(0, 120)));
await p.goto("https://larkworthy-bsky-social.lopecode.com/");
const row = p.locator(".lg-row", { hasText: "@tomlarkworthy/svg-lens" }).first();
await row.waitFor({ timeout: 90000 });
const rowHref = await row.locator("a", { hasText: "edit a copy" }).getAttribute("href");
await row.locator(".lg-disc").click();
const verHrefs = await row.locator(".lg-ver a", { hasText: "edit ↗" }).evaluateAll((as) => as.map((a) => a.getAttribute("href")));
if (!/^https:\/\/lopecode\.com\/\?open=at%3A%2F%2F.*com\.lopecode\.module%2F[a-z2-7]{13}$/.test(rowHref) || !verHrefs.length || !verHrefs.every((h) => h.startsWith("https://lopecode.com/?open=at%3A%2F%2F"))) throw new Error("edit links: " + JSON.stringify({ rowHref, verHrefs }));
console.log("links: row and", verHrefs.length, "versions");
const [pop] = await Promise.all([ctx.waitForEvent("page"), row.locator("a", { hasText: "edit a copy" }).click()]);
pop.on("pageerror", (e) => errs.push("sandbox: " + e.message.slice(0, 120)));
await pop.waitForURL(/sandbox-lopecode\.com/, { timeout: 30000 });
await pop.waitForFunction(() => window.__ojs_runtime?.mains?.has("@tomlarkworthy/svg-lens"), null, { timeout: 120000 });
await pop.waitForTimeout(4000);
if (await pop.title() !== "@tomlarkworthy/svg-lens") throw new Error("title " + await pop.title());
console.log("host:", new URL(pop.url()).host, "title:", await pop.title(), "hash:", await pop.evaluate(() => decodeURIComponent(location.hash)));
await pop.screenshot({ path: "tools/scratch/host/open-module-live.png" });
console.log("pageerrors", errs.length ? errs : "none");
await b.close();
