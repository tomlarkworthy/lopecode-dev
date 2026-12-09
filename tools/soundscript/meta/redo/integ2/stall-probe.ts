// Run a notebook's tests in Chromium as lope-browser-runner does; when the page stops answering, pause it over CDP and
// print the JavaScript stack, a few samples apart. Finds what blocks the main thread (2026-12-04, the S12 timeouts).
// usage: bun stall-probe.ts <notebook.html> [samples]
import { chromium } from "playwright";
import { resolve } from "path";
import { chromeOptions } from "../../../../lib/playwright-chrome.js";
import { runTestVariables } from "../../../../tools.js";
const [nb, samplesArg] = process.argv.slice(2);
const samples = Number(samplesArg ?? 4);
const b = await chromium.launch({ headless: true, ...chromeOptions(chromium, { headless: true }) });
const ctx = await b.newContext();
const p = await ctx.newPage();
await p.addInitScript(() => {
  const original = (window as any).Runtime;
  let captured = false;
  Object.defineProperty(window, "Runtime", {
    get() { return original; },
    set(R: any) {
      const W = function (this: any, ...a: any[]) { const i = new R(...a); if (!captured) { (window as any).__ojs_runtime = i; captured = true; } return i; };
      W.prototype = R.prototype; Object.assign(W, R); (window as any)._OriginalRuntime = R;
      return W;
    },
  });
});
const cdp = await ctx.newCDPSession(p);
await cdp.send("Debugger.enable");
await cdp.send("Debugger.setAsyncCallStackDepth", { maxDepth: 32 });
let paused: any = null;
cdp.on("Debugger.paused", (e: any) => { paused = e; });
await p.goto("file://" + resolve(nb), { waitUntil: "networkidle", timeout: 180000 });
const run = p.evaluate(runTestVariables as any, { testTimeout: 60000, force: true }).then((r: any) => ({ done: r }));
const answers = () => Promise.race([p.evaluate(() => 1).then(() => true), new Promise<boolean>((r) => setTimeout(() => r(false), 3000))]);
let taken = 0, finished = false;
run.then(() => { finished = true; });
while (!finished && taken < samples) {
  await new Promise((r) => setTimeout(r, 2000));
  if (finished || (await answers())) continue;
  paused = null;
  await cdp.send("Debugger.pause");
  for (let i = 0; i < 50 && !paused; i++) await new Promise((r) => setTimeout(r, 100));
  if (!paused) { console.log("no pause event"); continue; }
  taken++;
  console.log(`--- stall sample ${taken}`);
  const fr = paused.callFrames, acornId = fr.find((f: any) => f.functionName === "Wt" || /^(at|qt|Q|H)\./.test(f.functionName))?.location.scriptId, pick = fr.filter((f: any, i: number) => i < 2 || f.location.scriptId !== acornId);
  console.log(`  (${fr.length} frames; frames in acorn's script after the first 2 left out)`);
  const src = new Map<string, string>();
  for (const f of pick.slice(0, 60)) {
    console.log(`  ${f.functionName || "(anon)"}  ${f.url.slice(-60)}:${f.location.lineNumber + 1}:${f.location.columnNumber + 1}`);
    if (!src.has(f.location.scriptId)) src.set(f.location.scriptId, (await cdp.send("Debugger.getScriptSource", { scriptId: f.location.scriptId }) as any).scriptSource);
    const line = src.get(f.location.scriptId)!.split("\n")[f.location.lineNumber] ?? "";
    console.log(`      ${line.slice(Math.max(0, f.location.columnNumber - 140), f.location.columnNumber + 60).replace(/\s+/g, " ")}`);
  }
  for (let st = paused.asyncStackTrace, d = 0; st && d < 12; st = st.parent, d++) {
    console.log(`  -- async: ${st.description}`);
    for (const f of st.callFrames.slice(0, 6)) {
      console.log(`     ${f.functionName || "(anon)"}  ${f.url.slice(-60)}:${f.lineNumber + 1}:${f.columnNumber + 1}`);
      if (!src.has(f.scriptId)) src.set(f.scriptId, (await cdp.send("Debugger.getScriptSource", { scriptId: f.scriptId }) as any).scriptSource);
      console.log(`         ${(src.get(f.scriptId)!.split("\n")[f.lineNumber] ?? "").trim().slice(0, 160)}`);
    }
  }
  await cdp.send("Debugger.resume");
  await new Promise((r) => setTimeout(r, 500));
}
console.log(finished ? "tests finished" : `stopped after ${taken} samples`);
await b.close();
process.exit(0);
