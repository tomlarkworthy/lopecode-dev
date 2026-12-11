# ss-graph graph_door: a copy of a VarRec (S11.4 copies a JavaScript caller's arguments into a SoundScript function)
# resolves to the live variable of its id while its definition matches; a module record by key. Seen: ss-editor's nav
# listed no readers (test_sse_nav_lists_readers_with_one_argument) once readersIn's arguments were copies.
import sys
p = sys.argv[1]; s = open(p).read()
a = '''    variableOf: (rec) => { if (!rec) return undefined; const v = varOf.get(rec); if (v) return v; const f = snapVar.get(rec.id); return f && f.def === rec.def ? f.v : undefined; },
    moduleOf: (modRec) => modOf.get(modRec.vars) ?? (modRec.rev === snapRev ? snapMod.get(modRec.key) : undefined),'''
b = '''    // a copy made by a call from JavaScript into a SoundScript function (S11.4 copies each argument) resolves to the live
    // variable of its id while that variable's record has the same definition, and its module records by key
    variableOf: (rec) => {
      if (!rec) return undefined;
      const v = varOf.get(rec); if (v) return v;
      const f = snapVar.get(rec.id); if (f && f.def === rec.def) return f.v;
      const c = byId.get(rec.id); return c && recs.get(c)?.def === rec.def ? c : undefined;
    },
    moduleOf: (modRec) => modOf.get(modRec.vars) ?? (modRec.rev === snapRev ? snapMod.get(modRec.key) : undefined) ?? byKey.get(modRec.key),'''
done = []
if s.count(b) != 1:
    assert s.count(a) == 1, "graph_door lookups not found"
    s = s.replace(a, b); done.append("lookups")
m = "the door's latest state has dropped what that revision still lists."
n = " A copy of a record (a JavaScript caller's argument, S11.4) is looked up in the door's latest state by its id, and resolves while that variable's \\`def\\` is the copy's."
if s.count(m + n) != 1:
    assert s.count(m) == 1, "graph_door md line not found"
    s = s.replace(m, m + n); done.append("md")
open(p, "w").write(s); print("graph-door-copies:", ", ".join(done) or "already")
