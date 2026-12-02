// Responsiveness of soundscript.html as a person uses it, in the layout Tom opens: real mouse and keyboard input
// (page.mouse, page.keyboard), except the language select, which is set with selectOption (a native select's menu
// cannot be driven by keys in a headless browser). For each gesture: the time from the input event (its timeStamp,
// so input delay counts) to the animation frame in which the result is first true (the frame that paints it); the
// main thread's blocked time (the sum of long tasks, tasks over 50 ms) until 2 s pass with no long task; the
// longest task; the longest animation-frame gap. Long tasks, not frame gaps, measure the blocked time: on this
// machine a headless Chromium gives a near-empty page frames of about 100 ms (see "frame floor"), so a frame gap
// does not show the page's own work. WebKit has no long-task entries; there the frame gaps are used.
// Usage: bun responsive.ts [chromium|webkit ...] [--page file] [--out file] [--throttle n]
import { chromium, webkit, type Page } from "/Users/tom.larkworthy/dev/lopecode-dev/node_modules/playwright/index.mjs";
import { writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
const arg = (k: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : undefined; };
const FILE = arg("--page") ?? join(import.meta.dir, "../../../../lopebooks/notebooks/soundscript.html");
const OUT = arg("--out") ?? join(import.meta.dir, ".scratch/responsive/run.json");
const ONLY = arg("--only")?.split(",") ?? null;
const on = (k: string) => !ONLY || ONLY.includes(k);
const BROWSERS = process.argv.slice(2).filter((a) => a === "chromium" || a === "webkit");
const TUT = "@tomlarkworthy/soundscript-tutorial", CK = "@tomlarkworthy/soundscript-checker", SPEC = "@tomlarkworthy/soundscript-spec";
const LAYOUT = `#view=R100(S50(${TUT}),S25(${CK}),S25(@tomlarkworthy/claude-code-pairing))`;
const SPEC_LAYOUT = `#view=R100(S50(${SPEC}),S50(${CK}))`;
const CELLS = [["tutorial cell", TUT, "width"], ["checker value cell", CK, "lineIn"], ["checker type cell", CK, "$ss$type$Flags"]] as const;
const TYPED = "//abcdefgh";
// --profile dir: a CPU profile of the load and of each gesture (not of single keys or wheel steps) is written there
const PROFILE = arg("--profile");
const cdps = new WeakMap<Page, any>();
const profStart = async (page: Page) => { if (!PROFILE) return; let c = cdps.get(page); if (!c) { c = await page.context().newCDPSession(page); cdps.set(page, c); await c.send("Profiler.enable"); await c.send("Profiler.setSamplingInterval", { interval: 200 }); } await c.send("Profiler.start"); };
const profStop = async (page: Page, name: string) => { if (!PROFILE) return; const { profile } = await cdps.get(page).send("Profiler.stop");
  mkdirSync(PROFILE, { recursive: true }); writeFileSync(join(PROFILE, name.replace(/[^a-z0-9]+/gi, "-") + ".cpuprofile"), JSON.stringify(profile)); };
// a key's result: the text has the key and the lint diagnostics made after the key are ready (core.ojs lint tells
// __ssLintDone), so a key's latency is the time from the key to its diagnostics
// A page without the lint hook (before the lint worker) checks on the main thread: there the key's diagnostics are
// ready when the last long task after the key ends (diag below), and the key's result is the text only
const LINTED = "(!window.__R.lintHook || window.__R.lint.some((x) => x.at >= window.__R.input))";
// --throttle n: the CPU slowed n times (CDP Emulation.setCPUThrottlingRate) from the first gesture after the load
const THROTTLE = Number(arg("--throttle") ?? 1);

// in the page: every animation frame's time, and a result condition tested once per frame
const RECORDER = `(() => { const w = window; if (w.__R) return; const R = w.__R = { frames: [], tasks: null, input: null, cond: null, hit: null, lint: [] };
  w.__ssLintDone = (x) => R.lint.push(x);
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) R.tasks.push([e.startTime, e.duration]); }).observe({ type: "longtask", buffered: true }); R.tasks = []; } catch {}
  const tick = (t) => { const now = performance.now(); R.frames.push(now);
    if (R.cond) { let ok = false; try { ok = !!R.cond(); } catch (e) { R.err = String(e); } if (ok) { R.hit = now; R.cond = null; } }
    requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  for (const k of ["mousedown", "keydown", "wheel"]) addEventListener(k, (e) => { if (R.input === null) R.input = e.timeStamp; }, { capture: true, passive: true });
})()`;
const blockedIn = (frames: number[], a: number, b: number, tasks: [number, number][] | null) => {
  let gap = 0;
  for (let i = 1; i < frames.length; i++) if (frames[i]! >= a && frames[i - 1]! <= b) gap = Math.max(gap, frames[i]! - frames[i - 1]!);
  if (tasks) { let blocked = 0, longest = 0;
    for (const [t, d] of tasks) { const x = Math.min(t + d, b) - Math.max(t, a); if (x > 0) { blocked += x; longest = Math.max(longest, d); } }
    return { blocked: Math.round(blocked), longest: Math.round(longest), longestFrame: Math.round(gap) }; }
  let blocked = 0, longest = 0;
  for (let i = 1; i < frames.length; i++) { if (frames[i]! < a || frames[i - 1]! > b) continue; const g = frames[i]! - frames[i - 1]!; if (g > longest) longest = g; if (g > 50) blocked += Math.min(frames[i]!, b) - Math.max(frames[i - 1]!, a); }
  return { blocked: Math.round(blocked), longest: Math.round(longest) };
};

async function run(browserName: "chromium" | "webkit") {
  const B = browserName === "chromium" ? chromium : webkit;
  const browser = await B.launch();
  const rows: any[] = [];
  const row = (r: any) => { rows.push({ browser: browserName, ...r }); console.log(JSON.stringify(rows.at(-1))); };
  try {
    const open = async (hash: string) => {
      const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
      await page.addInitScript(RECORDER);
      await profStart(page);
      await page.goto(`file://${FILE}${hash}`);
      return page;
    };
    // the quiet wait: 2 s with no frame over 50 ms (cap ms); gives the time it took
    const quiet = async (page: Page, cap = 30000) => {
      const t = await page.evaluate(() => performance.now());
      await page.waitForFunction(([t, cap]) => { const R = (window as any).__R, f = R.frames; const now = performance.now(); if (now - t > cap) return true;
        if (R.tasks) return now - t > 2000 && !R.tasks.some(([s, d]: number[]) => s + d > now - 2000);
        for (let i = f.length - 1; i > 0 && f[i] > now - 2000; i--) if (f[i] - f[i - 1] > 50) return false; return now - t > 2000 && f.length > 1 && f.at(-1) > now - 200; }, [t, cap] as const, { timeout: cap + 30000, polling: 250 });
      return Math.round((await page.evaluate(() => performance.now())) - t);
    };
    // one gesture: arm the condition, act, wait for the condition's frame, then quiet; frame stats from the input on
    const gesture = async (page: Page, name: string, cond: string, act: () => Promise<void>, cap = 30000) => {
      const prof = name !== "key" && name !== "wheel";
      if (prof) await profStart(page);
      const start = await page.evaluate((c) => { const R = (window as any).__R; R.input = null; R.hit = null; R.cond = (0, eval)(c); return performance.now(); }, cond);
      await act();
      await page.waitForFunction(() => (window as any).__R.hit !== null, null, { timeout: 60000, polling: 50 }).catch(() => {});
      const settle = await quiet(page, cap);
      if (prof) await profStop(page, name);
      const r = await page.evaluate(() => { const R = (window as any).__R; const e = R.err; R.err = undefined; return { input: R.input, hit: R.hit, err: e, frames: R.frames.slice(-20000), tasks: R.tasks, now: performance.now(), lint: R.lint.filter((x: any) => x.at >= (R.input ?? Infinity)).map((x: any) => x.at), hook: R.lintHook }; });
      const t0 = r.input !== null && r.input >= start - 1000 ? r.input : start;
      const ends = (r.tasks ?? []).filter(([t]: number[]) => t >= t0).map(([t, d]: number[]) => t + d);
      const diag = r.hook === false ? (ends.length ? Math.round(Math.max(...ends) - t0) : null) : r.lint.length ? Math.round(r.lint[0] - t0) : null;
      const out = { gesture: name, latency: r.hit === null ? null : Math.round(r.hit - t0), diag, ...blockedIn(r.frames, start, r.now, r.tasks), settle, ...(r.err ? { err: r.err.slice(0, 200) } : {}) };
      return out;
    };
    const host = (page: Page, module: string, cell: string) => page.evaluate(([module, cell]) => {
      const rt = (window as any).__ojs_runtime, V = [...rt._variables];
      const v = V.find((x: any) => x._name === cell && (rt.mains.get(module) ? x._module === rt.mains.get(module) : true) && V.find((y: any) => y._name === "editors" && y._value instanceof Map)?._value.has(x));
      const h = V.find((y: any) => y._name === "editors" && y._value instanceof Map)?._value.get(v);
      if (!h) return false;
      h.setAttribute("data-r", cell); ((window as any).__rv ??= {})[cell] = v; return true;
    }, [module, cell] as const);
    const box = async (page: Page, sel: string) => { const b = await page.locator(sel).first().boundingBox(); if (!b) throw new Error(`no box for ${sel}`); return b; };
    // bring a cell into view with the wheel over its pane, as a person scrolls to it
    const wheelTo = async (page: Page, cell: string) => {
      for (let i = 0; i < 400; i++) {
        const where = await page.evaluate((cell) => { const h = document.querySelector(`[data-r="${CSS.escape(cell)}"]`)!; const pane = h.closest(".lp2-pane")!; const b = h.getBoundingClientRect(), p = pane.getBoundingClientRect();
          return { dy: b.top - (p.top + p.height / 3), x: p.left + p.width / 2, y: p.top + p.height / 2 }; }, cell);
        if (Math.abs(where.dy) < 150) return;
        await page.mouse.move(where.x, where.y);
        await page.mouse.wheel(0, Math.max(-800, Math.min(800, where.dy)));
        await page.waitForFunction(() => true);
      }
    };
    const docLen = (cell: string) => `(() => { const h = document.querySelector('[data-r="${cell}"] .cm-content'); const EV = [...window.__ojs_runtime._variables].find((v) => v._name === "EditorView")._value; return h ? EV.findFromDOM(h).state.doc.length : -1; })()`;
    const settleInView = async (page: Page, cell: string) => {
        // the cell is in view and still: cells above it can change height after the wheel stops (an inspector drawn
        // again, a shell made), so the wheel is used again until the cell's place is the same on 5 frames and in view
        for (let k = 0; k < 20; k++) {
          await wheelTo(page, cell);
          await page.waitForFunction((cell) => { const w = window as any; const y = document.querySelector(`[data-r="${CSS.escape(cell)}"]`)!.getBoundingClientRect().top;
            if (w.__y === y) w.__n = (w.__n ?? 0) + 1; else { w.__y = y; w.__n = 0; } return w.__n >= 5; }, cell, { polling: "raf", timeout: 60000 });
          const inView = await page.evaluate((cell) => { const h = document.querySelector(`[data-r="${CSS.escape(cell)}"]`)!; const bar = h.querySelector(".hotbar"); const p = h.closest(".lp2-pane")!.getBoundingClientRect();
            const b = (bar ?? h).getBoundingClientRect(); return b.top >= p.top && b.bottom <= p.bottom; }, cell);
          if (inView) break;
        }
    };
    const editing = async (page: Page, label: string, module: string, cell: string, apply: boolean) => { try { await editing1(page, label, module, cell, apply); } catch (e) { row({ gesture: `${label}: stopped: ${String((e as Error).message).split("\n")[0]}` }); } };
    const editing1 = async (page: Page, label: string, module: string, cell: string, apply: boolean) => {
      if (!(await host(page, module, cell))) { row({ gesture: `${label}: no editor host for ${cell}` }); return; }
      await settleInView(page, cell);
      const hb = await box(page, `[data-r="${cell}"] .hotbar`);
      // a click that opens nothing within 3 s is followed by a second click at the bar's middle; the row says so
      let clicks = 1;
      const openIt = async () => { await page.mouse.click(hb.x + hb.width - 20, hb.y + hb.height / 2);
        const ok = await page.waitForFunction((c) => !!document.querySelector(`[data-r="${c}"] .cm-editor`), cell, { timeout: 3000 }).then(() => true, () => false);
        if (!ok) { clicks = 2; await page.mouse.click(hb.x + hb.width / 2, hb.y + hb.height / 2); } };
      // the open's result is the editor with its first diagnostics (diag: the time from the click to them)
      row({ ...(await gesture(page, `open editor: ${label}`, `() => !!document.querySelector('[data-r="${cell}"] .cm-editor') && ${LINTED}`, openIt)), clicks });
      const line = await box(page, `[data-r="${cell}"] .cm-line`);
      await page.mouse.click(line.x + 4, line.y + line.height / 2);
      await page.keyboard.press("End");
      const len0 = await page.evaluate(docLen(cell));
      const keys: any[] = [];
      for (let i = 0; i < TYPED.length; i++) keys.push(await gesture(page, "key", `() => ${docLen(cell)} === ${len0 + i + 1} && ${LINTED}`, () => page.keyboard.press(TYPED[i]!), 10000));
      row(summarise(`type 10 keys: ${label}`, keys));
      if (apply) {
        const cur = `String(window.__rv[${JSON.stringify(cell)}]._module._scope.get(${JSON.stringify(cell)})?._definition)`;
        const def0 = await page.evaluate(cur);
        row({ ...(await gesture(page, `apply (Shift-Enter): ${label}`, `() => ${cur} !== ${JSON.stringify(def0)}`, () => page.keyboard.press("Shift+Enter"))) });
      }
      const dels: any[] = [];
      for (let i = 0; i < TYPED.length; i++) dels.push(await gesture(page, "key", `() => ${docLen(cell)} === ${len0 + TYPED.length - i - 1} && ${LINTED}`, () => page.keyboard.press("Backspace"), 10000));
      row(summarise(`delete 10 keys: ${label}`, dels));
      if (apply) row({ ...(await gesture(page, `apply again (restore): ${label}`, `() => true`, () => page.keyboard.press("Shift+Enter"))) });
    };
    const summarise = (name: string, ks: any[]) => {
      const lat = ks.map((k) => k.latency ?? Infinity).sort((a, b) => a - b);
      const dg = ks.map((k) => k.diag ?? Infinity).sort((a, b) => a - b);
      return { gesture: name, latency: lat[lat.length >> 1], latencyMax: lat.at(-1), diag: dg[dg.length >> 1], diagMax: dg.at(-1), misses: ks.filter((k) => k.latency === null).length, err: ks.find((k) => k.err)?.err, blocked: ks.reduce((s, k) => s + k.blocked, 0), longest: Math.max(...ks.map((k) => k.longest)), settle: ks.reduce((s, k) => s + k.settle, 0) };
    };

    // load, first interactive, idle
    // the frame floor: animation-frame gaps of a near-empty page in this browser, now
    { const p0 = await browser.newPage(); await p0.setContent("<p>floor</p>");
      const g = await p0.evaluate(async () => { const f: number[] = []; const t0 = performance.now(); while (performance.now() - t0 < 3000) { await new Promise((r) => requestAnimationFrame(r)); f.push(performance.now()); } return f.slice(1).map((x, i) => x - f[i]!).sort((x, y) => x - y); });
      row({ gesture: "frame floor (near-empty page, 3 s)", medianFrame: Math.round(g[g.length >> 1]!), longestFrame: Math.round(g.at(-1)!) }); await p0.close(); }
    const page = await open(LAYOUT);
    await page.waitForFunction(() => { const V = [...(window as any).__ojs_runtime?._variables ?? []]; const ed = V.find((v: any) => v._name === "editors" && v._value instanceof Map)?._value;
      return !!ed && [...ed.values()].some((h: any) => h.isConnected && h.querySelector(".hotbar")) && V.some((v: any) => v._name === "ss_language" && v._value?.apply); }, null, { timeout: 240000, polling: 100 });
    await page.evaluate(() => { (window as any).__R.lintHook = ["ss_lintEngine", "ss_lintPort", "ss_lintWorker"].find((n) => [...(window as any).__ojs_runtime._variables].some((v: any) => v._name === n)) ?? null; });
    const interactive = Math.round(await page.evaluate(() => performance.now()));
    await profStop(page, "load");
    const idle = await page.evaluate(async () => { const t = performance.now(); await new Promise((r) => setTimeout(r, 30000)); return [t, performance.now()]; });
    const { frames: fr, tasks: tk } = await page.evaluate(() => ({ frames: (window as any).__R.frames, tasks: (window as any).__R.tasks }));
    row({ gesture: "load to first interactive", latency: interactive, ...blockedIn(fr, 0, interactive, tk) });
    row({ gesture: "idle 30 s after load", ...blockedIn(fr, idle[0]!, idle[1]!, tk) });
    row({ gesture: "quiet after load (2 s with no long task)", settle: Math.round(idle[1]! - interactive) + (await quiet(page, 240000)) });
    // scroll each pane top to bottom with the wheel
    const panes = await page.evaluate(() => [...document.querySelectorAll(".lp2-pane")].map((p) => { const b = p.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2, name: p.querySelector("h1")?.textContent?.slice(0, 30) ?? "" }; }));
    if (on("scroll")) for (const [i, p] of panes.entries()) {
      await page.mouse.move(p.x, p.y);
      const steps: any[] = [];
      for (let k = 0; k < Number(arg("--wheels") ?? 300); k++) {
        const at = await page.evaluate((i) => { const e = document.querySelectorAll(".lp2-pane")[i]!; return [e.scrollTop, e.scrollHeight - e.clientHeight]; }, i);
        if (at[0]! >= at[1]! - 2) break;
        steps.push(await gesture(page, "wheel", `() => document.querySelectorAll(".lp2-pane")[${i}].scrollTop !== ${at[0]}`, () => page.mouse.wheel(0, 800), 3000));
      }
      row(summarise(`scroll pane ${i + 1} to the bottom (${steps.length} wheel steps; ${p.name})`, steps));
      await page.evaluate((i) => { document.querySelectorAll(".lp2-pane")[i]!.scrollTop = 0; }, i);
    }
    if (THROTTLE > 1) { const cdp = await page.context().newCDPSession(page); await cdp.send("Emulation.setCPUThrottlingRate", { rate: THROTTLE }); row({ gesture: `CPU throttled ${THROTTLE}x from here` }); }
    if (on("edit")) for (const [label, module, cell] of CELLS) await editing(page, label, module, cell, label === "tutorial cell");
    // a page before the lint worker has none
    if (on("edit") && (await page.evaluate(() => (window as any).__R.lintHook))) row({ gesture: "lint worker", ...(await page.evaluate(async () => { const s = (await (window as any).__ojs_runtime.mains.get("@tomlarkworthy/soundscript").value((window as any).__R.lintHook)).stats;
      const ms = [...s.ms].sort((a: number, b: number) => a - b); return { starts: s.starts, failed: s.failed, replies: s.replies, dropped: s.dropped ?? s.superseded, readyMs: Math.round(s.readyMs ?? -1), bootMs: Math.round(s.bootMs ?? -1), firstMs: Math.round(s.ms[0] ?? -1), medianMs: Math.round(ms[ms.length >> 1] ?? -1) }; })) });
    // the language picker on the tutorial cell, both ways
    const sel = `[data-r="width"] select.e5-cell-language`;
    if (on("edit")) for (const to of ["ojs", "ss"]) {
      const before = await page.evaluate(docLen("width"));
      row({ ...(await gesture(page, `switch language to ${to}: tutorial cell (selectOption)`, `() => ${docLen("width")} !== ${before}`, async () => { await page.locator(sel).first().selectOption(to); })) });
    }
    // close the three editors
    if (on("edit")) for (const [label, , cell] of CELLS) {
      if (!(await page.locator(`[data-r="${cell}"] .hotbar`).count())) continue;
      await settleInView(page, cell);
      const hb = await box(page, `[data-r="${cell}"] .hotbar`).catch(() => null);
      if (!hb) continue;
      row({ ...(await gesture(page, `close editor: ${label}`, `() => !document.querySelector('[data-r="${cell}"] .cm-editor')`, () => page.mouse.click(hb.x + hb.width - 20, hb.y + hb.height / 2))) });
    }
    // resize: drag the splitter between the tutorial and the checker 200 px left
    if (on("resize")) {
    const sp = await box(page, ".lp2-splitter");
    const w0 = await page.evaluate(() => document.querySelectorAll(".lp2-pane")[0]!.getBoundingClientRect().width);
    row({ ...(await gesture(page, "resize pane (drag splitter 200 px)", `() => Math.abs(document.querySelectorAll(".lp2-pane")[0].getBoundingClientRect().width - ${w0}) > 150`, async () => {
      await page.mouse.move(sp.x + sp.width / 2, sp.y + 300); await page.mouse.down();
      for (let k = 1; k <= 20; k++) await page.mouse.move(sp.x + sp.width / 2 - 10 * k, sp.y + 300);
      await page.mouse.up(); })) });
    }
    await page.close();
    // the spec module shown: its tests run; then a spec cell's editor and 10 keys
    if (on("spec")) {
    const sp2 = await open(SPEC_LAYOUT);
    await sp2.waitForFunction(() => { const V = [...(window as any).__ojs_runtime?._variables ?? []]; return V.some((v: any) => v._name === "ss_language" && v._value?.apply) && !!V.find((v: any) => v._name === "editors" && v._value instanceof Map)?._value.size; }, null, { timeout: 240000, polling: 100 });
    const t1 = Math.round(await sp2.evaluate(() => performance.now()));
    await profStop(sp2, "spec load");
    row({ gesture: "spec layout: quiet after load", settle: t1 + (await quiet(sp2, 240000)) });
    await editing(sp2, "spec cell", SPEC, "s1_declared", false);
    await sp2.close();
    }
  } finally { await browser.close(); }
  return rows;
}
const all: any[] = [];
for (const b of BROWSERS.length ? BROWSERS : ["chromium", "webkit"]) {
  try { all.push(...(await run(b as "chromium" | "webkit"))); } catch (e) { const msg = String((e as Error).message).split("\n")[0]; console.log(`${b}: ${msg}`); all.push({ browser: b, error: msg }); }
}
if (!existsSync(dirname(OUT))) mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify(all, null, 1));
