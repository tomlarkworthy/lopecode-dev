#!/bin/sh
# connect.html: brain-connect.js here, with at-login and the runtime of lopecode/notebooks/atproto.html
set -e; cd "$(dirname "$0")/../../.."; D=tools/cloud-brain/connect; T=$(mktemp -d)
tools/lope unbundle lopecode/notebooks/atproto.html "$T/all" >/dev/null
mkdir -p "$T/nb/modules/@tomlarkworthy" "$T/nb/modules/@mbostock" "$T/nb/files"
cp -R "$T/all/system" "$T/all/style" "$T/all/bootloader.js" "$T/nb/"
cp "$T/all/modules/@tomlarkworthy/at-login.js" "$T/all/modules/@tomlarkworthy/atproto.js" $D/brain-connect.js "$T/nb/modules/@tomlarkworthy/"
cp "$T/all/modules/@mbostock/safe-local-storage.js" "$T/nb/modules/@mbostock/"
python3 -I - "$T" <<'PY'
import json, sys
d = json.load(open(sys.argv[1] + "/all/lopecode.json"))
d.update(title="Connect an app to your Cloud Brain", mains=["@tomlarkworthy/brain-connect"], hash="", headless=False, files={}, unowned=[], metas=[])
for k in ("description", "image"): d.pop(k, None)
json.dump(d, open(sys.argv[1] + "/nb/lopecode.json", "w"), indent=2)
PY
tools/lope bundle "$T/nb" -o $D/connect.html; shasum -a 256 $D/connect.html
