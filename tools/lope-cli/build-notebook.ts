#!/usr/bin/env bun
// Build the prototype CLI notebook: the code-metrics notebook plus @tomlarkworthy/lope-cli-proto as its only main.
//   bun tools/lope-cli/build-notebook.ts [out.html] [module.js] [base-notebook.html]
import { readFileSync, writeFileSync } from "node:fs";
import { findSpan, blockContent } from "../lib/notebook-blocks.ts";

const SRC = process.argv[4] ?? "lopebooks/notebooks/@tomlarkworthy_code-metrics.html";
const ID = "@tomlarkworthy/lope-cli-proto";
const out = process.argv[2] ?? "tools/scratch/lope-cli/lope-cli.html";
let html = readFileSync(SRC, "utf8");
const mod = readFileSync(process.argv[3] ?? new URL("./proto-module.js", import.meta.url), "utf8");
const boot = findSpan(html, "bootconf.json")!;
const conf = JSON.parse(blockContent(html, "bootconf.json")!);
conf.mains = [ID];
const block = `<script id="${ID}"\n  type="text/plain"\n  data-mime="application/javascript"\n>\n${mod}\n</script>\n`;
const bootBlock = `<script id="bootconf.json"\n  type="text/plain"\n  data-mime="application/json"\n>\n${JSON.stringify(conf)}\n</script>`;
html = html.slice(0, boot.start) + block + bootBlock + html.slice(boot.end);
writeFileSync(out, html);
console.log(`${out}: ${html.length} bytes, mains ${JSON.stringify(conf.mains)}`);
