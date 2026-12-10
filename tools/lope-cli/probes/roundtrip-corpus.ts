// For each notebook: B1 = bundle(unbundle(nb)), B2 = bundle(unbundle(B1)).
// Reports whether B2 === B1 (idempotent) and which non-frame blocks changed content or vanished nb -> B1.
//   bun tools/lope-cli/probes/roundtrip-corpus.ts <nb.html>...
import { spawnSync } from "node:child_process";
import { readFileSync, rmSync } from "node:fs";
const S = "tools/scratch/lope-cli";
const lope = (...a: string[]) => { const r = spawnSync("node", ["tools/lope-cli/adapters/node.mjs", ...a], { env: { ...process.env, LOPE_CLI_NOTEBOOK: `${S}/lope-cli.html` }, encoding: "utf8" }); if (r.status) throw new Error(r.stderr); };
const FRAME = new Set(["main", "networking_script", "streaming_sentinel", "lope-prerender-cleanup", "bootconf.json"]);
const bodies = (html: string) => { const m = new Map<string, string>(); let i = 0;
  for (;;) { const at = html.indexOf("<script", i); if (at < 0) return m; const gt = html.indexOf(">", at); const c = html.indexOf("</scr" + "ipt>", gt);
    const id = /^<script\s+id="([^"]+)"/.exec(html.slice(at, gt + 1))?.[1]; if (id && !FRAME.has(id) && !m.has(id)) m.set(id, html.slice(gt + 1, c).trim()); i = c + 9; } };
for (const nb of process.argv.slice(2)) {
  rmSync(`${S}/c1`, { recursive: true, force: true }); rmSync(`${S}/c2`, { recursive: true, force: true });
  try {
    lope("unbundle", nb, `${S}/c1`); lope("bundle", `${S}/c1`, "-o", `${S}/c1.html`);
    lope("unbundle", `${S}/c1.html`, `${S}/c2`); lope("bundle", `${S}/c2`, "-o", `${S}/c2.html`);
  } catch (e) { console.log(`ERROR ${nb}: ${String(e).split("\n").slice(-3).join(" | ").slice(0, 300)}`); continue; }
  const a = bodies(readFileSync(nb, "utf8")), b1 = readFileSync(`${S}/c1.html`, "utf8"), b = bodies(b1);
  const changed = [...a].filter(([id, v]) => b.has(id) && b.get(id) !== v).map(([id]) => id);
  const gone = [...a.keys()].filter((id) => !b.has(id));
  const unowned = JSON.parse(readFileSync(`${S}/c1/lopecode.json`, "utf8")).unowned;
  console.log(`${b1 === readFileSync(`${S}/c2.html`, "utf8") ? "idempotent    " : "NOT IDEMPOTENT"} blocks ${a.size}->${b.size} changed ${changed.length} gone ${gone.length} unowned ${unowned.length}  ${nb}`);
  if (changed.length) console.log("   changed:", changed.slice(0, 5).join(", "));
  if (gone.length) console.log("   gone:", gone.slice(0, 8).join(", "));
}
