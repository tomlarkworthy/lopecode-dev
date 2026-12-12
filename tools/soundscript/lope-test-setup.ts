// What a SoundScript notebook needs between boot and its tests:
//   tools/lope test lopebooks/notebooks/soundscript.html --setup tools/soundscript/lope-test-setup.ts --timeout 180000
// 1. It waits for the load work that goes on after the variables settle. Without the wait, 21 tests of the core
//    fail with "hung at apply …" (2026-12-12): they share the checker's queue with the first check of the modules.
// 2. It turns on the "run the tests" toggles of the booted modules, as a click does. The tests behind them wait
//    on `tests_on = run_tests ? true : invalidation`; one that has a value before the click is a fault of the page.
// Both came from tools/lang-experiment/bun-verify (boot-wait.ts, run.ts) on the branch bun-verify-mo-gc.

const CHECKER = "@tomlarkworthy/soundscript-checker";
const valueOf = (rt: any, n: string) => [...rt._variables].find((v: any) => v._name === n && v._value && (typeof v._value === "object" || typeof v._value === "function"))?._value;

// Pending: the core's language not made; the lint client busy; the checker's record not in while the lint port is
// usable (the port is idle from its start until the warm-up's first request, so idle alone is not "checked"); a
// module waiting for the record; a held difference.
function loadWork(rt: any): string[] {
  const L = valueOf(rt, "ss_language"), O = valueOf(rt, "ss_outside"), S = valueOf(rt, "ss_sent");
  if (!L) return rt.mains?.has("@tomlarkworthy/soundscript") ? ["language"] : [];
  const usable = L.lintPort.usable();
  return [usable && !L.lintPort.idle() && "lint", usable && O && O.recordNamed(CHECKER) === null && "record",
    O?.waiting.size && "record waiters", S?.busy?.() && "held"].filter((x): x is string => !!x);
}

// Gives up when the pending reasons and the lint port's counters stay the same for silentMs; a cold check of the
// checker in Bun is one silent stretch of 45-90 s.
async function loaded(rt: any, poll = 100, silentMs = 180000) {
  let sig = "", since = performance.now();
  for (let p = loadWork(rt); p.length; p = loadWork(rt)) {
    const st = valueOf(rt, "ss_language")?.lintPort.stats ?? {};
    const s = JSON.stringify([p, st.starts, st.queued, st.replies, st.faults, st.errors]);
    if (s !== sig) { sig = s; since = performance.now(); }
    else if (performance.now() - since > silentMs) throw new Error(`load work still pending, nothing moved for ${silentMs / 1000} s: ${p.join(", ")}`);
    rt._computeNow();
    await new Promise((r) => setTimeout(r, poll));
  }
}

// Only the toggles of main modules: a view that no main observes has no element to click.
export default async function (rt: any, page: any) {
  if (valueOf(rt, "ss_language") && !rt.mains?.has("@tomlarkworthy/soundscript"))
    process.stderr.write("lope-test-setup: @tomlarkworthy/soundscript is imported, not booted, so its gated tests will time out; add it to --boot\n");
  await loaded(rt);
  const mains = new Set(rt.mains?.values() ?? []);
  const toggles = [...rt._variables].filter((v: any) => v._name?.startsWith?.("viewof ") && mains.has(v._module) && v._value?.querySelector
    && v._value.querySelector("label")?.textContent?.trim() === "run the tests" && v._value.querySelector("input[type=checkbox]"));
  // everything downstream of a toggle; a Set grows while it is walked
  const below = new Set<any>(toggles);
  for (const v of below) for (const o of v._outputs) below.add(o);
  const early = [...below].filter((v) => v._name?.startsWith?.("test_") && v._value !== undefined).map((v) => v._name);
  if (early.length) throw new Error(`these tests ran before "run the tests" was on: ${early.join(", ")}`);
  for (const v of toggles) {
    const box = v._value.querySelector("input[type=checkbox]");
    box.checked = true;
    box.dispatchEvent(new page.Event("input", { bubbles: true }));
  }
}
