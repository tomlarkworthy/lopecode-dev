#!/bin/sh
# Takes the extension out of the notebook, as its download button does, into tools/tab-bridge/extension (not in git).
# Press the reload arrow of Lopecode Chrome Driver in chrome://extensions afterwards.
cd "$(dirname "$0")" && node -e '
import("./browser.mjs").then(async ({ makeExtension }) => {
  const { mkdtempSync, cpSync, rmSync } = await import("node:fs"), { tmpdir } = await import("node:os");
  const dir = mkdtempSync(tmpdir() + "/chrome-driver-build-"), made = await makeExtension(dir);
  cpSync(made, "extension", { recursive: true });
  rmSync(dir, { recursive: true });
  console.log("extension/ is made");
})'
