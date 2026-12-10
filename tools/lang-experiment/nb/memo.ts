// bun tools/lang-experiment/nb/memo.ts <in.html> [--out <out.html>] [--probe]
// Without --probe: opens <in.html> in headless Chromium, waits by state until the page's load work is idle, has the
// worker check the checker (its exports go into the memo), saves every module's memo (ss_memoSave()), exports the page
// (exportToHTML, what export_notebook calls) and takes from that export only the memo-*.json.gz attachment blocks. They
// are spliced into <in.html> in place (default: written back to <in.html>). Refused, nothing written: a memo id added
// or missing, an attribute changed, a saved memo whose stamp is not the page's, or any other byte of the file changed.
// --probe: load only, and report the first worker check of the checker (ms, entries found, reused, checked).
// --keep-file-ids: rewrite only the memo ids <in.html> already has; an exported id it lacks is skipped and printed. An id
// the file has and the export lacks is still refused.
import { chromium } from "playwright";
import { chromeOptions } from "../../lib/playwright-chrome.js";
import { readFileSync, writeFileSync } from "fs";
import { resolve } from "path";
import { gunzipSync } from "zlib";
import { blocks } from "../../lib/notebook-blocks.ts";
import { spliceBlocks, blockDiff } from "./common.ts";
const argv = process.argv.slice(2), inPath = resolve(argv[0]);
const outPath = argv.includes("--out") ? resolve(argv[argv.indexOf("--out") + 1]) : inPath, probe = argv.includes("--probe"), keepFileIds = argv.includes("--keep-file-ids");
const out = (s: string) => process.stdout.write(s + "\n");
const MEMO = /^@tomlarkworthy\/soundscript\/memo-.*\.json\.gz$/;
const browser = await chromium.launch({ headless: true, ...chromeOptions(chromium, { headless: true }) });
let code = 0;
try {
  const page = await browser.newPage();
  await page.route("**/*", (q) => (/^(file|blob|data):/.test(q.request().url()) ? q.continue() : q.abort()));
  const t0 = Date.now();
  await page.goto("file://" + inPath);
  await page.waitForFunction(() => (window as any).__ojs_runtime?.mains?.get("@tomlarkworthy/soundscript"), null, { timeout: 120000 });
  // the values the idle predicate reads (a lazily computed cell has no value until something asks)
  await page.evaluate(() => { const core = (window as any).__ojs_runtime.mains.get("@tomlarkworthy/soundscript");
    (window as any).__nb = {}; for (const n of ["ss_language", "ss_outside", "ss_sent", "ss_memoStamp", "ss_memoStore", "ss_memoSave", "ss_checkerModule"]) core.value(n).then((v: any) => ((window as any).__nb[n] = v)); });
  await page.waitForFunction(() => { const nb = (window as any).__nb, L = nb.ss_language, O = nb.ss_outside, S = nb.ss_sent;
    return L && O && S && nb.ss_memoStamp && nb.ss_checkerModule && !(L.lintPort.usable() && !L.lintPort.idle()) && !O.waiting.size && !S.busy?.() && nb.ss_memoStamp.memo() !== null; }, null, { timeout: 300000, polling: 100 });
  const idleMs = Date.now() - t0;
  // the first worker check of the checker on this load
  const worker = await page.evaluate(async () => { const nb = (window as any).__nb, L = nb.ss_language, t = performance.now();
    // the figures of this request's own answer (r.hits)
    const send = L.lintPort.check; let mine: any = null;
    L.lintPort.check = (q: any, owner: any) => send(q, owner).then((r: any) => { if (q.whole && q.moduleName === "@tomlarkworthy/soundscript-checker") mine = r; return r; });
    const ok = await L.typesInWorker(nb.ss_checkerModule);
    L.lintPort.check = send;
    return { ok, ms: Math.round(performance.now() - t), hits: { ...mine?.hits }, stored: !!nb.ss_memoStore("@tomlarkworthy/soundscript-checker") }; });
  out(JSON.stringify({ idleMs, worker }));
  if (!probe) {
    const stamp = await page.evaluate(() => (window as any).__nb.ss_memoStamp.memo());
    // the save writes the entries a check on this thread made under the current stamp (the worker's stay in the
    // worker), so every SoundScript module is checked here once first
    const checked = await page.evaluate(async () => { const core = (window as any).__ojs_runtime.mains.get("@tomlarkworthy/soundscript");
      const [names, cellsOf, check] = await Promise.all(["ss_moduleName", "ss_moduleCells", "ss_check"].map((n) => core.value(n)));
      const done: [string, number, number][] = [];
      for (const [m, n] of names.all()) { if (!cellsOf(m).length) continue; const t = performance.now(); check(m, "memo"); done.push([n.replace("@tomlarkworthy/", ""), cellsOf(m).length, Math.round(performance.now() - t)]); }
      return done; });
    out(JSON.stringify({ checked }));
    const saved = await page.evaluate(() => (window as any).__nb.ss_memoSave());
    const html = await page.evaluate(async () => { const rt = (window as any).__ojs_runtime;
      const v = [...rt._variables].find((v: any) => v._name === "exportToHTML");
      const r = await (await v._module.value("exportToHTML"))({ mains: rt.mains }); return typeof r === "string" ? r : r.source; });
    const src = readFileSync(inPath, "utf8");
    const mine = blocks(src).filter((b) => MEMO.test(b.id)), theirs = new Map(blocks(html).filter((b) => MEMO.test(b.id)).map((b) => [b.id, b]));
    const fault: string[] = [];
    const ids = (xs: string[]) => JSON.stringify([...xs].sort());
    if (keepFileIds) {
      const missing = mine.filter((b) => !theirs.has(b.id)).map((b) => b.id), skipped = [...theirs.keys()].filter((id) => !mine.some((b) => b.id === id));
      if (missing.length) fault.push(`memo ids the export lacks: ${ids(missing)}`);
      for (const id of skipped) theirs.delete(id);
      if (skipped.length) out(JSON.stringify({ skipped }));
    } else if (ids(mine.map((b) => b.id)) !== ids([...theirs.keys()])) fault.push(`memo ids differ: ${ids(mine.map((b) => b.id))} vs ${ids([...theirs.keys()])}`);
    const norm = (a: string) => a.replace(/\s+/g, " ").trim();
    for (const b of mine) { const t = theirs.get(b.id); if (t && norm(t.attrs) !== norm(b.attrs)) fault.push(`${b.id}: attributes ${b.attrs} -> ${t.attrs}`); }
    const stamps: Record<string, string> = {};
    for (const [id, t] of theirs) { try { stamps[id] = JSON.parse(gunzipSync(Buffer.from(t.content.replace(/\s+/g, ""), "base64")).toString("utf8")).stamp; } catch (e: any) { fault.push(`${id}: does not read: ${e.message}`); } }
    const stale = Object.entries(stamps).filter(([, s]) => s !== stamp);
    if (stale.length) fault.push(`${stale.length} memo(s) not under the page's stamp ${stamp}: ${stale.map(([i, s]) => `${i.replace(/^.*memo-/, "")}=${s}`).join(", ")}`);
    const next = spliceBlocks(src, new Map([...theirs].filter(([id]) => mine.some((b) => b.id === id)).map(([id, t]) => [id, t.content])));
    const d = blockDiff(src, next);
    const other = d.changed.filter((id) => !MEMO.test(id));
    if (other.length || d.added.length || !d.sameOrder || !d.sameOutside) fault.push(`other bytes changed: ${JSON.stringify({ other, ...d, changed: undefined })}`);
    out(JSON.stringify({ stamp, saved, memoChanged: d.changed.filter((id) => MEMO.test(id)).map((i) => i.replace(/^.*memo-/, "")), bytes: [src.length, next.length] }));
    if (fault.length) { for (const f of fault) out("REFUSED " + f); code = 1; }
    else { writeFileSync(outPath, next); out(`written ${outPath}`); }
  }
} finally { await browser.close(); }
process.exit(code);
