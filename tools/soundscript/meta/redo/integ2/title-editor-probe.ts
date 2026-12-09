// Open a notebook with ss-editor in view and report each host made by `cellEditor(title_variable, …)`: is it in the
// document, and has it mounted (has children). 2026-12-05: hosts that nobody calls placed() on stay empty.
// usage: bun title-editor-probe.ts <notebook.html> <hash>
import { chromium } from "playwright";
import { resolve } from "path";
import { chromeOptions } from "../../../../lib/playwright-chrome.js";
const [nb, hash] = process.argv.slice(2);
const b = await chromium.launch({ headless: true, ...chromeOptions(chromium, { headless: true }) });
const p = await (await b.newContext()).newPage();
await p.addInitScript(() => {
  const original = (window as any).Runtime;
  let captured = false;
  Object.defineProperty(window, "Runtime", { get() { return original; }, set(R: any) {
    const W = function (this: any, ...a: any[]) { const i = new R(...a); if (!captured) { (window as any).__ojs_runtime = i; captured = true; } return i; };
    W.prototype = R.prototype; Object.assign(W, R); return W; } });
});
await p.goto("file://" + resolve(nb) + hash, { waitUntil: "networkidle", timeout: 180000 });
await p.waitForTimeout(15000);
console.log(JSON.stringify(await p.evaluate(() => {
  const rt = (window as any).__ojs_runtime;
  return [...rt._variables].filter((v: any) => /cellEditor\(title_variable/.test(String(v._definition))).map((v: any) => {
    const h = v._value;
    return { module: rt.mains ? [...rt.mains].find(([, m]: any) => m === v._module)?.[0] : null, reachable: v._reachable, isNode: h instanceof Node, connected: h?.isConnected ?? null, children: h?.childElementCount ?? null, height: h?.getBoundingClientRect?.().height ?? null };
  });
}), null, 1));
await b.close();
