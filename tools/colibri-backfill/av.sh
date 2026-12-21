#!/bin/sh
# One AppView call as foc-space, through colibrisync.appview (owner session). Usage: av.sh METHOD 'PARAMS_JSON' ['INPUT_JSON']
# Prints {status, body}.
cd "$(dirname "$0")/../.." || exit 1
M="social.colibri.beta.$1"; P="${2:-{\}}"; I="$3"
if [ -n "$I" ]; then B="{\"method\":\"$M\",\"params\":$P,\"input\":$I}"; else B="{\"method\":\"$M\",\"params\":$P}"; fi
BRAIN_BASE=cb4 bun tools/cloud-brain/brain.ts curl /xrpc/com.lopecode.brain.colibrisync.appview --owner -X POST -H 'content-type: application/json' --data-binary "$B" 2>/dev/null
