# core (defineAll, importInputs): an install whose module was disposed or given a name while defineAll waited defines
# nothing (2026-12-04). The caller's transaction may carry live(); it is asked after each await that comes before any variable is
# made. defineAll gives null when live() said no. Found by the Chromium run with a 300 s test limit: test_spec_S12_cleanup
# saw a disposed module of spec_engines with inst and its runtime imports defined again (the realize await spans the
# dispose under load).
import sys
for p in sys.argv[1:]:
    s = open(p).read()
    a1 = '''    const fns = await realize(want.map((i) => `(_, v) => v.import(${JSON.stringify(RUNTIME.get(i))}, ${JSON.stringify(i)}, _)`), runtime);
'''
    b1 = '''    const fns = await realize(want.map((i) => `(_, v) => v.import(${JSON.stringify(RUNTIME.get(i))}, ${JSON.stringify(i)}, _)`), runtime);
    // the caller's install was stopped while realize waited: nothing is made
    if (tx?.live && !tx.live()) return;
'''
    a2 = '''    await importInputs(module, batches.flatMap((b) => b.defs), tx);
    for (const o of others) await importInputs(o.module, o.batches.flatMap((b) => b.defs), tx);
    const all = await realize([...batches, ...others.flatMap((o) => o.batches)].flatMap((b) => b.defs.map((d) => d.definition)), runtime);
'''
    b2 = '''    // tx.live(): asked after each await that comes before a variable is made; false (the module was disposed or given a name meanwhile) defines nothing
    const stopped = () => !!tx?.live && !tx.live();
    await importInputs(module, batches.flatMap((b) => b.defs), tx);
    if (stopped()) return null;
    for (const o of others) { await importInputs(o.module, o.batches.flatMap((b) => b.defs), tx); if (stopped()) return null; }
    const all = await realize([...batches, ...others.flatMap((o) => o.batches)].flatMap((b) => b.defs.map((d) => d.definition)), runtime);
    if (stopped()) return null;
'''
    if s.count('const stopped = () => !!tx?.live') == 1: print(p, 'already'); continue
    for a in (a1, a2): assert s.count(a) == 1, (p, s.count(a), a[:70])
    s = s.replace(a1, b1).replace(a2, b2)
    open(p, 'w').write(s); print(p, 'patched')
