#!/usr/bin/env python3
# Meta's core patch (2026-12-11): defineNow places new variables after the anchor only while the anchor is live. A write
# whose anchor an outside delete removed first (meta's grid, test_meta_grid_conflict_delete) placed the cell first
# (indexOf -1); meta's earlier defineNow reused the deleted variable, which left the cell last.
# python3 anchor-live.py <in.js> <out.js> (idempotent)
import sys
t = open(sys.argv[1]).read()
a = "    if (anchor && fresh.length) {"
b = ("    // meta: a deleted anchor (an outside delete came before this write) has no position: the new ones stay last\n"
     "    if (anchor && fresh.length && runtime._variables.has(anchor)) {")
if b not in t:
    assert t.count(a) == 1, "defineNow's placing step not found"
    t = t.replace(a, b)
open(sys.argv[2], "w").write(t)
