# core (ss_lintEngine startWhole): lane 1's copies of the lint page's imports follow their values (2026-12-04).
# lint-session-import-shape.py made each a constant holding the value at the session's start, so an edit of a runtime
# cell the page cells take did not reach lane 1 (the bare imports before it did). Each copied import is now observed in
# the lint page (observeIn) and the session's constant is defined again when the value changes.
import sys
for p in sys.argv[1:]:
    s = open(p).read()
    a1 = '''      else if (from) { const val = await lp.value(name); m.define(name, [], () => val); }'''
    b1 = '''      else if (from) { const val = await lp.value(name); m.define(name, [], () => val); follow.push([name, val]); }'''
    a2 = '''    for (const name of need) {
      const v = lp._scope.get(name);'''
    b2 = '''    const follow = [];
    for (const name of need) {
      const v = lp._scope.get(name);'''
    a3 = '''    const stop0 = observeIn(m, [["lintNow", (x) => f(x)], ["showLint", null, E.rejected], ["lintOnEngine", null, E.rejected]], states), stop = () => { E.off(); stop0(); };'''
    b3 = '''    // each copied import defined again when the lint page's value changes (an edit of a runtime cell): the session's
    // lintOnEngine is then made again and the lane is handed over (onInstance), as with the bare imports before
    const stopFollow = follow.length ? observeIn(lp, follow.map(([n, first]) => { let last = first; return [n, (x) => { if (x === last) return; last = x; m._scope.get(n)?.define(n, [], () => x); }]; }), []) : () => {};
    const stop0 = observeIn(m, [["lintNow", (x) => f(x)], ["showLint", null, E.rejected], ["lintOnEngine", null, E.rejected]], states), stop = () => { E.off(); stop0(); stopFollow(); };'''
    a4 = '''    // of a runtime cell the page cells take does not reach these values: lane 1 keeps the runtime cells of its start until it
    // fails or the engine is made again (lane 0, which observes the lint page itself, follows the edit)'''
    b4 = '''    // of a runtime cell the page cells take reaches them through follow (below)'''
    if s.count(b1) == 1: print(p, 'already'); continue
    for a in (a1, a2, a3, a4): assert s.count(a) == 1, (p, a[:60])
    s = s.replace(a1, b1).replace(a2, b2).replace(a3, b3).replace(a4, b4)
    open(p, 'w').write(s); print(p, 'patched')
