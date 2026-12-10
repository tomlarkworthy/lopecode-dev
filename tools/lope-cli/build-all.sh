#!/bin/bash
# Rebuild every arm into tools/scratch/lope-cli/. Needs the dl-quickjs and dl-cosmocc downloads there.
set -euo pipefail
cd "$(dirname "$0")/../.."
S=tools/scratch/lope-cli
bun tools/lope-cli/build-notebook.ts
mkdir -p $S/build-node $S/build-bun
bun build tools/lope-cli/adapters/node.mjs --target=node --format=esm --outfile=$S/build-node/main.mjs >/dev/null
cp $S/lope-cli.html $S/build-node/lope-cli.html
bun build --compile tools/lope-cli/adapters/bun.ts --outfile $S/build-bun/lope-bun >/dev/null
codesign --force -s - $S/build-bun/lope-bun 2>/dev/null   # bun's linker signature is rejected (SIGKILL) once the payload is appended
for a in native cosmo lib; do tools/lope-cli/build-qjs.sh $a >/dev/null 2>&1; done
( cd tools/lope-cli/rust && CARGO_TARGET_DIR=../../scratch/lope-cli/rust-target ~/.cargo/bin/cargo build --release --offline -q )
ls -la $S/build-node/main.mjs $S/build-bun/lope-bun $S/build-native/lope-qjs $S/build-cosmo/lope-qjs.com $S/rust-target/release/lope-cli-rust
