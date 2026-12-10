// Export a notebook in headless Chromium with its own exporter-3 and write the HTML.
//   bun tools/lope-cli/probes/browser-export.ts <in.html> <out.html> [--no-prerender]
import { chromium } from "playwright";
import { chromeOptions } from "../../lib/playwright-chrome.js";
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
const [inp, out] = process.argv.slice(2);
const prerender = !process.argv.includes("--no-prerender");
const browser = await chromium.launch(chromeOptions(chromium));
const page = await browser.newPage();
page.on("pageerror", (e) => console.error("pageerror:", e.message));
await page.goto("file://" + resolve(inp));
await page.waitForFunction(() => window.__ojs_runtime, null, { timeout: 60000 });
const html = await page.evaluate(async (prerender) => {
  const rt0 = window.__ojs_runtime;
  let runtime = null;
  for (const v of rt0._variables) if (v._module?._runtime?._computeNow) { runtime = v._module._runtime; break; }
  const deadline = Date.now() + 60000;
  let ex;
  while (!(ex = runtime.mains?.get("@tomlarkworthy/exporter-3"))) {
    if (Date.now() > deadline) throw new Error("exporter-3 not booted");
    await new Promise((r) => setTimeout(r, 200));
  }
  const exportToHTML = await ex.value("exportToHTML");
  // runtime.mains fills in boot-completion order, which varies run to run; use the file's order
  const order = JSON.parse(document.getElementById("bootconf.json").textContent).mains;
  const mains = new Map([...runtime.mains].sort(([a], [b]) => (order.indexOf(a) + 1 || 1e9) - (order.indexOf(b) + 1 || 1e9)));
  const r = await exportToHTML({ mains, runtime, options: { hash: location.hash, ...(prerender ? {} : { prerender: false }) } });
  return r.source ?? r;
}, prerender);
writeFileSync(out, html);
console.log(`${out}: ${html.length} chars`);
await browser.close();
