import re,sys
# usage: python3 resolve.py <merged.js> <out.js>; merged.js: git merge-file -p -L meta -L base -L canon of meta's core,
# eaefd7e9's and 39f0d36f's (upgrade.ts without --core leaves it as <out>.soundscript.js)
src=open(sys.argv[1]).read()
parts=re.split(r'^<<<<<<< meta\n(.*?)^=======\n(.*?)^>>>>>>> canon\n', src, flags=re.S|re.M)
# parts: text, meta, canon, text, ...
def L(s): return s.splitlines(keepends=True)
def res(n, meta, canon):
    m, c = L(meta), L(canon)
    if n==1: return m[0]+c[1]
    if n==2: return ''.join(m[0:4])+''.join(c[1:])
    if n==3: return ''.join(m[0:8]) + c[0].replace('invalidation) {','invalidation,ss_sweep) {') + ''.join(c[1:])
    if n==4: return canon.replace('soundscript.sweep(new Set([...runtime._variables].map((x) => x._value)));','ss_sweep();')
    if n==5: return ''.join(m[0:2])+canon
    if n==6: return c[0]+''.join(m[2:])
    if n==7:
        return (m[0]+m[1]+''.join(c[0:4]) +
          "    // checked again after the await: an overlapping call on this module may have defined some of them meanwhile\n"
          "    const mvMade = defined(module, MV) ? [] : [module.variable().define(MV, [], mv)];\n"
          "    const fresh = want.flatMap((i, k) => (defined(module, i) ? [] : [[i, module.variable().define(i, [MV, \"@variable\"], fns[k])]]));\n"
          "    const made = [...mvMade, ...fresh.map(([, v]) => v)];\n"
          "    fresh.forEach(([i, v]) => ss_sent.importing.set(v, { from: \"@tomlarkworthy/soundscript-runtime\", remote: RUNTIME.get(i) }));\n")
    if n==8: return ''.join(m[3:5])
    if n==9:
        return (m[0] + c[0] +
          "    // meta's recheck (tx.recompile) is held as the core's recompile is\n"
          + c[1].replace('if (tx !== null)','if (tx !== null && !tx.recompile)') + c[2])
    if n==10: return canon
    if n==11: return canon+''.join(m[4:6])
    if n==12: return ''.join(m[0:3])+canon
    if n==13: return canon+meta
    if n==14:
        out=[]
        for line in c:
            if '"ss_lifecycle"' in line:
                out.append(m[1]); out.append(line.replace('"invalidation"]','"invalidation","ss_sweep"]'))
            else: out.append(line)
        return ''.join(out)
    if n==15: return canon+m[-1]
    raise Exception(n)
out=parts[0]; n=0
for i in range(1,len(parts),3):
    n+=1; out+=res(n,parts[i],parts[i+1])+parts[i+2]
assert n==15, n
open(sys.argv[2],'w').write(out)
print('ok',n)
