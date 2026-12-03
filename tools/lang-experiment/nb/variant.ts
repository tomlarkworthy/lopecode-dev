// bun tools/lang-experiment/nb/variant.ts <core-only|no-raw|core-not-main> <out.html> [source.html]
// A test copy of the notebook with modules left out of the mains (bootconf.json) and their blocks removed:
//   core-only      the core without the tutorial, the specification and the section modules
//   no-raw         raw-cells not booted, so the polyglot module's raw cells have no loaded language
//   core-not-main  the core only as the tutorial's import, so ss_registration never runs (its block stays)
import { readFileSync, writeFileSync } from "fs";
import { blockSpans, blockContent } from "../../lib/notebook-blocks.ts";
import { NOTEBOOK, spliceBlocks } from "./common.ts";

const [kind, out, source] = process.argv.slice(2);
const CORE = "@tomlarkworthy/soundscript", TUTORIAL = "@tomlarkworthy/soundscript-tutorial", RAW = "@tomlarkworthy/raw-cells";
let html = readFileSync(source ?? NOTEBOOK, "utf8");
const conf = JSON.parse(blockContent(html, "bootconf.json")!);
// core-only drops every main named @tomlarkworthy/soundscript-<x> (the tutorial, the specification, the sections)
const plan: Record<string, { drop: string[]; keepBlocks?: string[]; hash: string }> = {
  "core-only": { drop: conf.mains.filter((m: string) => m.startsWith(CORE + "-")), hash: `#view=S100(${CORE})` },
  "no-raw": { drop: [RAW], hash: "" },
  "core-not-main": { drop: [CORE], keepBlocks: [CORE], hash: `#view=S100(${TUTORIAL})` },
};
const p = plan[kind];
if (!p || !out) throw new Error("usage: variant.ts <core-only|no-raw|core-not-main> <out.html>");

for (const m of p.drop) if (!conf.mains.includes(m)) throw new Error(`${m} is not a main of the notebook`);
conf.mains = conf.mains.filter((m: string) => !p.drop.includes(m));
if (p.hash) conf.hash = p.hash;
html = spliceBlocks(html, new Map([["bootconf.json", JSON.stringify(conf, null, 2)]]));
// the blocks of each module left out: the module and its attachments (<module>/<file>)
const gone = p.drop.filter((m) => !p.keepBlocks?.includes(m));
const owned = (id: string) => gone.some((m) => id === m || id.startsWith(m + "/"));
const spans = blockSpans(html).filter((s) => owned(s.id));
for (const s of spans.reverse()) html = html.slice(0, s.start) + html.slice(html[s.end] === "\n" ? s.end + 1 : s.end);
writeFileSync(out, html);
console.log(`${kind}: mains ${conf.mains.length}, ${blockSpans(html).length} blocks (${spans.length} removed) -> ${out}`);
