// bun tools/lang-experiment/nb/exportcheck.ts [notebook.html] [--no-tests | --during [--core-tests] [--match <name prefix>]] [--out export.html]
// Loads the notebook in headless Chromium, runs its tests as verify.ts does (the spec's test cells, then the core's and
// the tutorial's "run the tests" toggles), exports the page (exportToHTML, what export_notebook calls) and compares
// each module of the export with the notebook's block, on the module's AST: the named variables each has, and for our
// modules each definition. Not compared (the stock differences): prerender, block order, loader formatting, modules
// only one side has. Exit 1 when a module has a variable more or less, or one of our definitions differs.
import { chromium } from "playwright";
import { chromeOptions } from "../../lib/playwright-chrome.js";
import { readFileSync, writeFileSync } from "fs";
import { resolve } from "path";
import { exportDiff } from "./exportdiff.ts";
import { NOTEBOOK } from "./common.ts";
const argv = process.argv.slice(2), file = resolve(argv.find((a, i) => !a.startsWith("--") && !["--out", "--match"].includes(argv[i - 1])) ?? NOTEBOOK);
const out = (s: string) => process.stdout.write(s + "\n");
const browser = await chromium.launch({ headless: true, ...chromeOptions(chromium, { headless: true }) });
let html = "";
try {
  const page = await browser.newPage({ viewport: { width: 1100, height: 1400 } });
  await page.route("**/*", (q) => (/^(file|blob|data):/.test(q.request().url()) ? q.continue() : q.abort()));
  await page.goto("file://" + file);
  await page.waitForFunction(() => (window as any).__ojs_runtime?.mains?.has("@tomlarkworthy/soundscript-spec"), null, { timeout: 120000 });
  const toggle = async (m: string) => {
    const tag = await page.waitForFunction((m) => { const rt = (window as any).__ojs_runtime, mod = rt.mains.get(m);
      for (const el of document.querySelectorAll("input[type=checkbox]")) { const label = el.closest("form")?.querySelector("label")?.textContent ?? ""; const cell = el.closest(".observablehq") as any;
        if (label.trim() === "run the tests" && cell?.variable?._module === mod) { el.setAttribute("data-tests-toggle", m); return true; } } return false; }, m, { timeout: 60000, polling: "raf" }).then(() => true, () => false);
    if (!tag) { out(`no test toggle for ${m}`); return; }
    const box = page.locator(`[data-tests-toggle="${m}"]`);
    if (!(await box.isVisible())) await page.locator(`[title="${m}  (drag to a pane edge to dock, or out to save as .js)"]`).first().click();
    await box.check();
  };
  if (argv.includes("--during")) {
    await page.evaluate(() => { const core = (window as any).__ojs_runtime.mains.get("@tomlarkworthy/soundscript"); core.value("ss_named").then((n: any) => ((window as any).__named = n)); (window as any).__mains0 = new Set((window as any).__ojs_runtime.mains.keys()); });
    if (argv.includes("--core-tests")) await toggle("@tomlarkworthy/soundscript");
    // a page before ss_named named a test's module in runtime.mains: the control
    const named = () => [...((window as any).__named?.keys() ?? []), ...[...(window as any).__ojs_runtime.mains.keys()].filter((k: string) => !(window as any).__mains0.has(k))];
    const match = argv.includes("--match") ? argv[argv.indexOf("--match") + 1] : "";
    await page.waitForFunction(`(${named})().some((k) => k.startsWith(${JSON.stringify(match)}))`, null, { timeout: 120000, polling: "raf" });
    const r = await page.evaluate(async (named) => { const rt = (window as any).__ojs_runtime, now = new Function(`return (${named})()`), at = now();
      const v = [...rt._variables].find((v: any) => v._name === "exportToHTML");
      const x = await (await v._module.value("exportToHTML"))({ mains: rt.mains }); return { html: typeof x === "string" ? x : x.source, at, after: now() }; }, String(named));
    html = r.html;
    out(`export taken while named: ${r.at.join(", ")} (at its end: ${r.after.join(", ") || "none"})`);
  } else if (!argv.includes("--no-tests")) {
    await page.evaluate(async () => { const rt = (window as any).__ojs_runtime, m = rt.mains.get("@tomlarkworthy/soundscript-spec");
      await Promise.all([...rt._variables].filter((v: any) => v._module === m && /^test_spec_/.test(v._name)).map((t: any) => m.value(t._name).catch(() => 0))); });
    for (const m of ["@tomlarkworthy/soundscript", "@tomlarkworthy/soundscript-tutorial"]) await toggle(m);
    const ran = await page.evaluate(async () => { const rt = (window as any).__ojs_runtime; let n = 0, failed: string[] = [];
      for (const name of ["@tomlarkworthy/soundscript", "@tomlarkworthy/soundscript-tutorial", "@tomlarkworthy/soundscript-spec"]) { const m = rt.mains.get(name);
        await Promise.all([...rt._variables].filter((v: any) => v._module === m && /^test_/.test(v._name)).map((t: any) => m.value(t._name).then(() => n++, () => { n++; failed.push(t._name); }))); }
      return { n, failed }; });
    out(`tests: ${ran.n} run, ${ran.failed.length} failed ${ran.failed.join(", ")}`);
  }
  if (!html) html = await page.evaluate(async () => { const rt = (window as any).__ojs_runtime;
    const v = [...rt._variables].find((v: any) => v._name === "exportToHTML");
    const r = await (await v._module.value("exportToHTML"))({ mains: rt.mains }); return typeof r === "string" ? r : r.source; });
} finally { await browser.close(); }
if (argv.includes("--out")) writeFileSync(resolve(argv[argv.indexOf("--out") + 1]), html);
const r = exportDiff(readFileSync(file, "utf8"), html);
for (const o of r.onlyIn) out(`only in the ${o}`);
for (const f of r.faults) out("DIFF " + f);
out(`${r.compared} modules compared; ${r.faults.length} differences`);
process.exit(r.faults.length ? 1 : 0);
