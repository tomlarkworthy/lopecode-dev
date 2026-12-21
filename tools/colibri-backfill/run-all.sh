#!/bin/sh
# Every channel's messages (smallest first), then every channel's reactions, then a retry of each channel's failures.
# Resumable: each step keeps its watermark in data/. Log: data/run-all.log
cd "$(dirname "$0")/../.." || exit 1
T=colibri-import
CH="3n4z5vg5u262p 3n4z5vec5v62p 3n4z5vf2rxw2p 3n4z5vkilio2p 3n4z5vlqsm62p 3n4z5vjqtq62p 3n4z5vgwut62p 3n4z5vhqj562p 3n4z5vl32cw2p 3n4z5vilr7g2p 3n4z5vmjbso2p 3n4z5vj7i2w2p 3n4z5vnl5s62p"
for c in $CH; do bun tools/colibri-backfill/import.ts --channel $c --token $T --only-messages --per 50 --delay-ms 4000 || exit 1; done
for c in $CH; do bun tools/colibri-backfill/import.ts --channel $c --token $T --only-reactions --per 30 --delay-ms 10000 || exit 1; done
echo ALL-DONE
