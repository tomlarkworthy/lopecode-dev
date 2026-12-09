# core: the kernel module's forwardEdit import in the compiled import shape, so cell-map attributes it
# usage: python3 km-import-shape.py <file>...
import sys
a='''  const imp = km.import("forwardEdit", ss_runtimeModule);
  const keep = km.variable({ fulfilled: (f) => { fwd = f; for (const [m, d, k] of held.splice(0)) f(m, d, k); } }).define(null, ["forwardEdit"], (f) => f);
  invalidation.then(() => { keep.delete(); imp.delete(); });'''
b='''  // the compiled import shape (a module variable, then the import), which cell-map attributes; km.import() left
  // forwardEdit as an unattributed import (cell-map tests, 2026-12-04)
  const mv = km.define("module @tomlarkworthy/soundscript-runtime", [], () => ss_runtimeModule);
  const imp = km.define("forwardEdit", ["module @tomlarkworthy/soundscript-runtime", "@variable"], (_, v) => v.import("forwardEdit", _));
  const keep = km.variable({ fulfilled: (f) => { fwd = f; for (const [m, d, k] of held.splice(0)) f(m, d, k); } }).define(null, ["forwardEdit"], (f) => f);
  invalidation.then(() => { keep.delete(); imp.delete(); mv.delete(); });'''
for p in sys.argv[1:]:
    s=open(p).read(); assert s.count(a)==1,p; open(p,'w').write(s.replace(a,b)); print('patched',p)
