#!/usr/bin/env python3
# Applies some hunks of a `diff -U0 <base> <patched>` to <base>: python3 keep-hunks.py <base.js> <udiff> <out.js> <k,k,...>
# Used for 2f193bda (2026-12-11): meta's core on 4f319c99 less the fixes canonical took, as the "ours" of the next merge.
import sys

base, udiff, out, keep = sys.argv[1], sys.argv[2], sys.argv[3], {int(k) for k in sys.argv[4].split(",")}
lines = open(base).read().split("\n")
hunks, cur = [], None
for l in open(udiff).read().split("\n")[2:]:
    if l.startswith("@@"):
        a = l.split()[1][1:].split(",")
        start, n = int(a[0]), (int(a[1]) if len(a) > 1 else 1)
        cur = {"start": start, "n": n, "old": [], "new": []}
        hunks.append(cur)
    elif cur is not None and l[:1] == "-":
        cur["old"].append(l[1:])
    elif cur is not None and l[:1] == "+":
        cur["new"].append(l[1:])
assert max(keep) < len(hunks), f"{len(hunks)} hunks"
for i in sorted(keep, reverse=True):
    h = hunks[i]
    at = h["start"] - 1 if h["n"] else h["start"]  # n == 0: insert after line start
    assert lines[at:at + h["n"]] == h["old"], f"hunk {i} does not match the base"
    lines[at:at + h["n"]] = h["new"]
open(out, "w").write("\n".join(lines))
print(f"{len(keep)} of {len(hunks)} hunks applied")
