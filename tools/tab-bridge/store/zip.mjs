// Makes store/out/lopecode-chrome-driver-store.zip: the notebook's download with "key" taken out of the manifest, which the store refuses.
import { makeExtension } from "../browser.mjs"; import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs"; import { tmpdir } from "node:os"; import { execFileSync } from "node:child_process";
const here = new URL(".", import.meta.url).pathname, dir = mkdtempSync(tmpdir() + "/chrome-driver-store-"), ext = await makeExtension(dir);
const manifest = JSON.parse(readFileSync(`${ext}/manifest.json`, "utf8")); delete manifest.key;
writeFileSync(`${ext}/manifest.json`, JSON.stringify(manifest, null, 2));
const zip = `${here}out/lopecode-chrome-driver-store.zip`; rmSync(zip, { force: true });
execFileSync("zip", ["-q", "-r", "-X", zip, "."], { cwd: ext }); rmSync(dir, { recursive: true });
console.log(`${zip}, version ${manifest.version}`);
