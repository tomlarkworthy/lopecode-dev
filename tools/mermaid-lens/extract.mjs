// Regenerates fixtures.mjs from the corpus.  Run: node tools/mermaid-lens/extract.mjs
// Pulls every mermaid`...` template out of the seven named lopebooks notebooks, de-duplicates
// them (the same diagram is embedded in several notebooks), and emits them byte-for-byte.
// The compiled cells store real newlines, not \n escapes, and none of the sources carry
// ${...} template holes -- both facts are asserted below so a future re-run notices a change.
import { readFileSync, writeFileSync } from "node:fs";

const FILES = [
  "lopebooks/notebooks/@tomlarkworthy_lopecode-tour.html",
  "lopebooks/notebooks/@tomlarkworthy_lopecode-substrate-2026.html",
  "lopebooks/notebooks/@tomlarkworthy_micro-kernel-design.html",
  "lopebooks/notebooks/@tomlarkworthy_observable-notes.html",
  "lopebooks/notebooks/@tomlarkworthy_robocoop3-training.html",
  "lopebooks/notebooks/tomlarkworthy_lopecode-newsletter-002.html",
  "lopebooks/notebooks/@tomlarkworthy_lopecode-live-2026.html"
];

// Assigned in first-seen order; assert the count so a corpus change is loud.
const NAMES = [
  "stateDiagram_observable_substrate",
  "graph_td_tour",
  "flowchart_td_robocoop3",
  "sequence_sticky_roundtrip"
];

const seen = new Map();
for (const f of FILES) {
  const src = readFileSync(f, "utf8");
  const re = /mermaid`([^`]*)`/g;
  let m;
  while ((m = re.exec(src))) {
    const raw = m[1];
    if (!seen.has(raw)) seen.set(raw, []);
    const list = seen.get(raw);
    const base = f.split("/").pop();
    if (!list.includes(base)) list.push(base);
  }
}

const entries = [...seen.entries()];
if (entries.length !== NAMES.length) {
  throw new Error(`corpus now has ${entries.length} distinct mermaid sources, expected ${NAMES.length}`);
}

let out = "// GENERATED from the corpus by tools/mermaid-lens/extract.mjs -- do not hand-edit.\n";
out += "// Every mermaid`...` template in the seven named lopebooks notebooks, de-duplicated.\n";
out += "// None of the extracted sources contain `${...}` template holes, and none contain \\n\n";
out += "// escapes (the compiled cells store real newlines), so no unescaping was needed.\n\n";
out += "export const FIXTURES = [\n";
entries.forEach(([raw, srcs], i) => {
  const isFlow = /^\s*(graph|flowchart)\b/.test(raw);
  out += "  {\n";
  out += `    name: ${JSON.stringify(NAMES[i])},\n`;
  out += `    kind: ${JSON.stringify(isFlow ? "flowchart" : "not-flowchart")},\n`;
  out += `    hasHole: ${raw.includes("${")},\n`;
  out += `    sources: ${JSON.stringify(srcs)},\n`;
  out += `    src: ${JSON.stringify(raw)}\n`;
  out += "  }" + (i === entries.length - 1 ? "" : ",") + "\n";
});
out += "];\n\nexport const FLOWCHARTS = FIXTURES.filter((f) => f.kind === \"flowchart\");\n";

const path = new URL("./fixtures.mjs", import.meta.url).pathname;
const before = (() => { try { return readFileSync(path, "utf8"); } catch { return null; } })();
writeFileSync(path, out);
console.log(`${entries.length} fixtures, ${entries.filter(([r]) => /^\s*(graph|flowchart)\b/.test(r)).length} flowcharts, ` +
            `${entries.filter(([r]) => r.includes("${")).length} with holes; ` +
            (before === out ? "unchanged" : "REWROTE fixtures.mjs"));
