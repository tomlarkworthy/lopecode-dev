# core (recompileNow): a module the meta layer manages is not compiled by the core (2026-12-05). settle reached it as a
# consumer of a named module that changed, and the core defined its cells beside install, a second writer. The module
# goes to meta's recheck instead. Found by test_meta_core_settle_leaves_a_managed_module_alone (control: "the core
# compiled the managed module 1 times"). A transaction marked recompile (meta's recheck for the core) is held as the core's
# recompile is (holdsHere): an engine gets no definition of a module with instantiators before ss_sent's verdict (S12 window).
import sys
for p in sys.argv[1:]:
    s = open(p).read()
    a = '''  const recompileNow = async (module, skip, settling = false) => {
'''
    b = '''  const recompileNow = async (module, skip, settling = false) => {
    // a module the meta layer manages has one writer, its install: what the module checks against changed, so meta checks it
    // again; settle waits for that (ss_sent's gate sends an instantiated module's edit once its instantiators are settled)
    { const meta = route.of?.(module); if (meta && meta.owns(module)) { count(module, "recompile", "skipped"); await meta.recheck?.(module); return 0; } }
'''
    a2 = "holdsHere = tx === null && !coreHere"
    b2 = "holdsHere = (tx === null || !!tx.recompile) && !coreHere"
    if s.count('await meta.recheck?.(module); return 0;') == 1 and s.count(b2) == 1: print(p, 'already'); continue
    if s.count('await meta.recheck?.(module); return 0;') == 0:
        assert s.count(a) == 1, (p, s.count(a)); s = s.replace(a, b)
    assert s.count(a2) == 1, (p, s.count(a2)); s = s.replace(a2, b2)
    open(p, 'w').write(s); print(p, 'patched')
