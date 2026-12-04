# core: importInputs checks again after its await which runtime imports are still missing; two overlapping calls on
# one module both found ss_out missing before the await and both defined it (S11_16 in Chromium, 2026-12-04)
import sys
for p in sys.argv[1:]:
    s = open(p).read()
    a = '''    const made = [...(defined(module, MV) ? [] : [module.variable().define(MV, [], mv)]), ...want.map((i, k) => module.variable().define(i, [MV, "@variable"], fns[k]))];'''
    b = '''    // checked again after the await: an overlapping call on this module may have defined some of them meanwhile
    const made = [...(defined(module, MV) ? [] : [module.variable().define(MV, [], mv)]), ...want.flatMap((i, k) => (defined(module, i) ? [] : [module.variable().define(i, [MV, "@variable"], fns[k])]))];'''
    if s.count(b) == 1: print(p, 'already'); continue
    assert s.count(a) == 1, p
    open(p, 'w').write(s.replace(a, b)); print(p, 'patched')
