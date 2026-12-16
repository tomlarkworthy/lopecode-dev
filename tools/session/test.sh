#!/bin/bash
# Drives a page that boots @tomlarkworthy/session (PAGE, default lopefeed.html) and ledger.html in Chromium against fake-pds.mjs.   [NOTEBOOKS=dir] tools/session/test.sh [screenshot dir]
set -euo pipefail
cd "$(dirname "$0")/../.."
shots=${1:-$(mktemp -d)}
node tools/session/e2e.mjs "$shots"
node tools/session/e2e-site.mjs "$shots"
node tools/session/e2e-signed-out.mjs "$shots"
