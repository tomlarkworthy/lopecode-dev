#!/bin/bash
# Builds soundscript-meta on a canonical soundscript.html into <out.html> (2026-12-10).
#   tools/soundscript/meta/upgrade-2026-12-10/build.sh <canon.html> <out.html>
# Steps: upgrade.ts (take the unchanged modules, three-way merge the runtime, the resolved core), push meta and its four
# SoundScript modules through the new compiler, then memos for this runtime.
# BASE_REV: the canonical lopebooks/notebooks/soundscript-meta.html's core and runtime are at (eaefd7e9 for the first
# build, then 33a15a9b, now 4f319c99). core.resolved.js and runtime.resolved.js are meta on 4f319c99 (take-canon.py); upgrade.ts
# refuses either once canon's block changes. CORE, RUNTIME: other resolved files.
# Not tracked on main: tools/lang-experiment/nb/memo.ts (branch soundscript-experiment, 0f7ec0ce), and $R (scratch).
set -euo pipefail
cd "$(dirname "$0")/../../../.."
D=tools/soundscript/meta/upgrade-2026-12-10 M=tools/soundscript/meta/modules R=tools/soundscript/meta/redo
CANON=$1 OUT=$2
BASE_REV=${BASE_REV:-4f319c99}
BASE=$R/base-$BASE_REV.html
[ -f $BASE ] || git -C lopebooks show $BASE_REV:notebooks/soundscript.html > $BASE
bun tools/soundscript/meta/upgrade.ts lopebooks/notebooks/soundscript-meta.html "$CANON" $BASE "$OUT" --core "${CORE:-$D/core.resolved.js}" --runtime "${RUNTIME:-$D/runtime.resolved.js}" | grep -v '^attachment'
cp $M/soundscript-meta.txt $R/final-meta.txt; cp $M/soundscript-meta.txt.stamp $R/final-meta.txt.stamp
bun tools/soundscript/meta/ss-module.ts push "$OUT" @tomlarkworthy/soundscript-meta $R/final-meta.txt | grep 'not ok'
for m in ss-graph ss-visualizer ss-editor ss-lopepage; do
  bun tools/soundscript/meta/ss-module.ts checkout "$OUT" @tomlarkworthy/$m $R/final-$m.txt > /dev/null
  # ss-graph: graph_door resolves a copy of a record (S11.4 copies a JavaScript caller's arguments) by id
  [ $m = ss-graph ] && python3 $D/graph-door-copies.py $R/final-$m.txt
  bun tools/soundscript/meta/ss-module.ts push "$OUT" @tomlarkworthy/$m $R/final-$m.txt | grep 'not ok'
done
bun tools/lang-experiment/nb/memo.ts "$OUT" --keep-file-ids | grep -v '^{"idleMs\|^{"checked'
# a module a taken module imports and the notebook lacks shows here as missing-import
bun tools/lope-preflight.ts "$OUT" | grep -E 'missing-import' || true
