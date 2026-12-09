// Does the page's Runtime go idle? Boot a notebook in Chromium, wait, then for a window record each _computeNow and the
// names of the variables it was asked to compute. A page that never goes quiet keeps ui-testing's settle waiting.
// usage: bun idle-probe.ts <notebook.html> <hash> [wait s] [window s]
import { chromium } from "playwright";
import { resolve } from "path";
import { chromeOptions } from "../../../../lib/playwright-chrome.js";
const [nb, hash = "", waitArg, winArg] = process.argv.slice(2);
const wait = Number(waitArg ?? 90), win = Number(winArg ?? 20);
const b = await chromium.launch({ headless: true, ...chromeOptions(chromium, { headless: true }) });
const p = await (await b.newContext()).newPage();
await p.addInitScript(() => {
  const original = (window as any).Runtime;
  let captured = false;
  Object.defineProperty(window, "Runtime", {
    get() { return original; },
    set(R: any) {
      const W = function (this: any, ...a: any[]) { const i = new R(...a); if (!captured) { (window as any).__ojs_runtime = i; captured = true; } return i; };
      W.prototype = R.prototype; Object.assign(W, R);
      return W;
    },
  });
});
await p.goto("file://" + resolve(nb) + hash, { waitUntil: "load", timeout: 180000 });
await new Promise((r) => setTimeout(r, wait * 1000));
const out = await p.evaluate(async (winMs) => {
  const rt = (window as any).__ojs_runtime;
  const names = new Map<string, number>();
  let passes = 0;
  const orig = rt._computeNow.bind(rt);
  rt._computeNow = function () {
    passes++;
    for (const v of rt._dirty) { const k = `${v._module?._scope ? [...rt.mains ?? []].find(([, m]: any) => m === v._module)?.[0] ?? "?" : "?"}:${v._name ?? "(anon)"}`; names.set(k, (names.get(k) ?? 0) + 1); }
    return orig();
  };
  await new Promise((r) => setTimeout(r, winMs));
  rt._computeNow = orig;
  return { passes, top: [...names].sort((a, b) => b[1] - a[1]).slice(0, 25) };
}, win * 1000);
console.log(JSON.stringify(out, null, 1));
await b.close();
