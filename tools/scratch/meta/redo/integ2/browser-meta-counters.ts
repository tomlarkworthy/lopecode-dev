// Load a soundscript-meta notebook in Chromium and print meta_registry counters and request counts at 10 s steps,
// to see whether installs or rechecks keep running after boot (the page never reaching networkidle).
// usage: bun browser-meta-counters.ts <notebook.html> [steps]
import { chromium } from "playwright";
import { resolve } from "path";
import { chromeOptions } from "../../../../lib/playwright-chrome.js";
const [nb, stepsArg] = process.argv.slice(2);
const steps = Number(stepsArg ?? 4);
const b = await chromium.launch({ headless: true, ...chromeOptions(chromium, { headless: true }) });
const p = await b.newPage();
let requests = 0;
const byKind = new Map<string, number>();
p.on("request", (r) => { requests++; const k = r.url().slice(0, 12); byKind.set(k, (byKind.get(k) ?? 0) + 1); });
p.on("console", (m) => { if (m.type() === "error") console.log("console.error", m.text().slice(0, 160)); else if (m.text().startsWith("MLOOP")) console.log(m.text().slice(0, 400)); });
await p.goto("file://" + resolve(nb), { waitUntil: "load" });
for (let i = 1; i <= steps; i++) {
  await p.waitForTimeout(10000);
  const c = await p.evaluate(() => {
    const rt = (window as any).__ojs_runtime;
    const v = rt && [...rt._variables].find((x: any) => x._name === "meta_registry");
    const R = v?._value;
    if (!R) return null;
    const prog = (R.latest ?? []).map((m: any) => [m.name, m.revision, m.cells.length]);
    return { installs: R.installs, rechecks: R.rechecks, adopted: R.adopted, top: prog.sort((a: any, b: any) => b[1] - a[1]).slice(0, 3) };
  });
  console.log(`t=${i * 10}s requests=${requests}`, JSON.stringify(c));
}
await b.close();
