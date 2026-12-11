# Resolves every conflict of a git merge-file -L meta -L base -L canon output to canon's side, and checks the count.
#   python3 take-canon.py <merged.js> <out.js> <conflicts> [<k>=<file> ...]   k (from 1): use the file's text instead
# a72c17ad and 4f319c99: canonical's keyed sweep (ss_sweep cell, sweep(values, liveKeys)) replaced meta's.
import re, sys
src = open(sys.argv[1]).read()
pat = re.compile(r'^<<<<<<< meta\n.*?^=======\n(.*?)^>>>>>>> canon\n', re.S | re.M)
n = len(pat.findall(src))
assert n == int(sys.argv[3]), f"{n} conflicts, want {sys.argv[3]}"
over = {int(k): open(f).read() for k, f in (a.split("=", 1) for a in sys.argv[4:])}
i = 0
def pick(m):
    global i
    i += 1
    return over.get(i, m.group(1))
open(sys.argv[2], "w").write(pat.sub(pick, src))
print(f"take-canon: {n} resolved, {len(over)} by file")
