// The load work a SoundScript page does after its variables settle, and the wait for it (bun-verify/run.ts, nb/boot.ts).
// Pending: the core's language not made yet; the lint client busy; the checker's record not in while the lint port is usable (the port is idle from its
// start until the warm-up's first request, about 6 s later, so idle alone is not "checked"); a module waiting for the
// record; a held difference.
const CHECKER = "@tomlarkworthy/soundscript-checker";
const valueOf = (rt: any, n: string) => [...rt._variables].find((v: any) => v._name === n && (typeof v._value === "object" || typeof v._value === "function") && v._value)?._value;
export function loadWork(rt: any): string[] {
  const L = valueOf(rt, "ss_language"), O = valueOf(rt, "ss_outside"), S = valueOf(rt, "ss_sent");
  // a SoundScript page whose core never made its language is not loaded (a stop the watchdog then reports)
  if (!L) return rt.mains?.has("@tomlarkworthy/soundscript") ? ["language"] : [];
  const usable = L.lintPort.usable();
  return [usable && !L.lintPort.idle() && "lint", usable && O && O.recordNamed(CHECKER) === null && "record",
    O?.waiting.size && "record waiters", S?.busy?.() && "held"].filter((x): x is string => !!x);
}
// Waits until no load work is pending, with a compute each poll ms (as the settle does). Watchdog of a silent queue:
// throws when the pending reasons and the lint port's counters stay the same for silentMs; a cold check of the
// checker in bun is one silent stretch of 45-90 s
export async function waitLoadWork(rt: any, poll = 100, silentMs = 180000): Promise<void> {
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
