# core (ss_lintEngine): the lint engine's two page-lived session modules made of cells cell-map attributes (2026-12-04).
# observeIn: its imports in the compiled shape (a `module ~observed` variable, then define(name, ["module ~observed",
# "@variable"], (_, v) => v.import(name, _))). startWhole: each import of the lint page becomes a cell holding the value
# it has (`await lp.value(name)`); the compiled shape there failed (a copied computed import is a bare one), see the
# README. Those values do not follow an edit of a runtime cell: lane 1 keeps the cells of its start (not fixed).
# --only=obs|whole applies one half.
import sys
only = None
if sys.argv[1].startswith("--only="): only = sys.argv.pop(1)[7:]
for p in sys.argv[1:]:
    s = open(p).read()
    a1 = '''    const km = runtime.module(), made = [];
    // r: told when the cell is in error (hang: the page rejected the lint page's cell)
    for (const [n, f, r] of observe) {
      const st = !!f && states.includes(n), name = st ? `viewof ${n}` : n;
      made.push(km.import(name, from), km.variable({'''
    b1 = '''    const km = runtime.module(), made = [km.define("module ~observed", [], () => from)];
    // r: told when the cell is in error (hang: the page rejected the lint page's cell)
    for (const [n, f, r] of observe) {
      const st = !!f && states.includes(n), name = st ? `viewof ${n}` : n;
      made.push(km.define(name, ["module ~observed", "@variable"], (_, v) => v.import(name, _)), km.variable({'''
    a2 = '''      else if (from) m.import(from._name, name, from._module);'''
    b2 = '''      else if (from) { const val = await lp.value(name); m.define(name, [], () => val); }'''
    a3 = '''    for (const name of need) {
      const v = lp._scope.get(name);'''
    b3 = '''    // an import of the lint page is defined here as the value it has now, a cell cell-map covers (a bare import in a
    // module with no name it cannot attribute; a module variable there fails module-map's build, 2026-12-04). An edit
    // of a runtime cell the page cells take does not reach these values: lane 1 keeps the runtime cells of its start until it
    // fails or the engine is made again (lane 0, which observes the lint page itself, follows the edit)
    for (const name of need) {
      const v = lp._scope.get(name);'''
    if (only != 'whole' and s.count(b1) == 1) or (only != 'obs' and s.count(b2) == 1): print(p, 'already'); continue
    for a in ((a1,) if only != 'whole' else ()) + ((a2, a3) if only != 'obs' else ()): assert s.count(a) == 1, (p, a[:50])
    if only != "whole": s = s.replace(a1, b1)
    if only != "obs": s = s.replace(a2, b2).replace(a3, b3)
    open(p, 'w').write(s); print(p, 'patched')
