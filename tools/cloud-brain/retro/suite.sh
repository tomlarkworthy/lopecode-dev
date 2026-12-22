#!/bin/bash
# suite.sh   cloud-brain-dev's whole suite as the loop's sandbox runs it: as the user retro, in a clone of its own under
# /data/retro (not the system's temporary directory, which one test refuses), with lopecode-dev's tools/node_modules.
# Run as root in the submodule, 7 tests failed every day from 11-10 to 11-28 (the movers and drain2 refuse root; one
# found ../tools/cloud-brain/brain.ts); as retro in the root-owned submodule, others fail on EACCES (retro 2026-11-29).
# The limit is 1800 s: the suite took 318 s on 12-03, 772 s on 12-04 and 977 s on 12-05, past the 900 s of before (retro 2026-12-05).
# Usage: tools/cloud-brain/retro/suite.sh [bun test args]   from lopecode-dev; bun's output on stdout, its exit code.
# With no args, as the retro (not root): a run with no fail writes its commit to $RETRO_DATA/suite-green; a run with a fail
# ends with suite-triage.sh's lines (each failing file alone, and a bisect from that commit, or SUITE_GREEN, of one that fails alone).
# On the loop machine the retro is that user already, in its box (RETRO_DATA=/data/retro): no user to make and nothing to chown.
C=$(cd "$(dirname "$0")/../../.." && pwd); D="${RETRO_DATA:-/data/retro}/cbd-suite"
if [ "$(id -u)" != 0 ]; then
  rm -rf "$D" && git clone -q "$C/cloud-brain-dev" "$D" || exit 2
  cp -a "$C/cloud-brain-dev/deploy/." "$D/deploy/" && ln -sfn "$C/tools/node_modules" "$D/node_modules" || exit 2
  echo "suite.sh: cloud-brain-dev $(git -C "$C/cloud-brain-dev" rev-parse --short HEAD) as $(id -un) in $D"
  # the box's environment has not the image's PLAYWRIGHT_BROWSERS_PATH: 2 tests of tab-tests failed on 11-30 with no chromium in $HOME/.cache
  [ -z "$PLAYWRIGHT_BROWSERS_PATH" ] && [ -d /opt/ms-playwright ] && export PLAYWRIGHT_BROWSERS_PATH=/opt/ms-playwright
  O="${RETRO_DATA:-/data/retro}/suite-out.txt"; G="${RETRO_DATA:-/data/retro}/suite-green"
  (cd "$D" && env -u BRAIN -u BRAIN_URL TMPDIR=/tmp timeout 1800 bun test "${@:-tests/}") 2>&1 | tee "$O"; code=${PIPESTATUS[0]}
  # a whole run (no args) with no fail is the green commit suite-triage.sh bisects from; a red one is triaged (retro 2026-12-22)
  if [ $# = 0 ] && [ "$code" = 0 ]; then git -C "$D" rev-parse HEAD > "$G"
  elif [ $# = 0 ]; then "$(dirname "$0")/suite-triage.sh" "$D" "$O" "${SUITE_GREEN:-$(cat "$G" 2>/dev/null)}"; fi
  exit "$code"
fi
# the machine's root filesystem is new at each boot, so /etc/passwd lost the user made the day before (retro 2026-11-30)
id retro >/dev/null 2>&1 || useradd -M -d /data/retro -u 1002 -U retro || exit 2
mkdir -p /data/retro && chown retro: /data/retro || exit 2
rm -rf "$D" && git clone -q "$C/cloud-brain-dev" "$D" || exit 2
# deploy/ as sync.ts wrote it (its service modules are git-ignored)
cp -a "$C/cloud-brain-dev/deploy/." "$D/deploy/" && ln -sfn "$C/tools/node_modules" "$D/node_modules" && chown -R retro: "$D" || exit 2
echo "suite.sh: cloud-brain-dev $(git -C "$C/cloud-brain-dev" rev-parse --short HEAD) as retro in $D"
runuser -u retro -- env HOME=/data/retro TMPDIR=/tmp bash -c 'cd "$1" && shift && timeout 1800 bun test "${@:-tests/}"' sh "$D" "$@"
