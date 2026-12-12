#!/bin/bash
# Builds soundscript-meta on a canonical soundscript.html into <out.html> (2026-12-10).
#   tools/soundscript/meta/upgrade-2026-12-10/build.sh <canon.html> <out.html>
# Steps: upgrade.ts (take the unchanged modules, three-way merge the runtime, the resolved core), push meta and its four
# SoundScript modules through the new compiler, then memos for this runtime.
# BASE_REV: the canonical lopebooks/notebooks/soundscript-meta.html's core and runtime are at (eaefd7e9 for the first
# build, then 33a15a9b, 4f319c99, 2f193bda, 9731d1d6, c85942c1, 78499779, fd8389a9, now 48f228c6). core.resolved.js is meta on 48f228c6 (keep-hunks.py, git merge-file, anchor-live.py, startWhole taken from canonical;
# README); runtime.resolved.js is 48f228c6's runtime (changed in c8740ca8 and f55aeb02) as it is. upgrade.ts refuses either once canon's block changes. CORE, RUNTIME: other resolved files, or none for a raw merge (a conflict
# then stops upgrade.ts and leaves <out>.<module>.js for take-canon.py). META: the meta notebook to start from (default
# lopebooks/notebooks/soundscript-meta.html; the rebase is on lopebooks branch soundscript-meta-rebase until merged).
# Not tracked on main: tools/lang-experiment/nb/memo.ts (branch soundscript-experiment, 0f7ec0ce), and $R (scratch).
set -euo pipefail
cd "$(dirname "$0")/../../../.."
D=tools/soundscript/meta/upgrade-2026-12-10 M=tools/soundscript/meta/modules R=tools/soundscript/meta/redo
CANON=$1 OUT=$2
BASE_REV=${BASE_REV:-48f228c6}
BASE=$R/base-$BASE_REV.html
[ -f $BASE ] || git -C lopebooks show $BASE_REV:notebooks/soundscript.html > $BASE
META=${META:-lopebooks/notebooks/soundscript-meta.html} CORE=${CORE:-$D/core.resolved.js} RUNTIME=${RUNTIME:-$D/runtime.resolved.js}
RES=(); [ "$CORE" = none ] || RES+=(--core "$CORE"); [ "$RUNTIME" = none ] || RES+=(--runtime "$RUNTIME")
bun tools/soundscript/meta/upgrade.ts "$META" "$CANON" $BASE "$OUT" ${RES[@]+"${RES[@]}"} | grep -v '^attachment'
# the stamp is local (not tracked): ss-module.ts checkout writes it; push refuses the txt if META's block is not that one
[ -f $M/soundscript-meta.txt.stamp ] || { echo "no $M/soundscript-meta.txt.stamp: ss-module.ts checkout \"$META\" @tomlarkworthy/soundscript-meta into a scratch file, then carry its .stamp over after checking the texts differ only by your edits" >&2; exit 1; }
cp $M/soundscript-meta.txt $R/final-meta.txt; cp $M/soundscript-meta.txt.stamp $R/final-meta.txt.stamp
bun tools/soundscript/meta/ss-module.ts push "$OUT" @tomlarkworthy/soundscript-meta $R/final-meta.txt | grep -E 'not ok|refused'
for m in ss-graph ss-visualizer ss-editor ss-lopepage; do
  bun tools/soundscript/meta/ss-module.ts checkout "$OUT" @tomlarkworthy/$m $R/final-$m.txt > /dev/null
  # ss-graph: graph_door resolves a copy of a record (S11.4 copies a JavaScript caller's arguments) by id
  [ $m = ss-graph ] && python3 $D/graph-door-copies.py $R/final-$m.txt
  bun tools/soundscript/meta/ss-module.ts push "$OUT" @tomlarkworthy/$m $R/final-$m.txt | grep -E 'not ok|refused'
done
bun tools/lang-experiment/nb/memo.ts "$OUT" --keep-file-ids | grep -v '^{"idleMs\|^{"checked'
# a module a taken module imports and the notebook lacks shows here as missing-import
bun tools/lope-preflight.ts "$OUT" | grep -E 'missing-import' || true
