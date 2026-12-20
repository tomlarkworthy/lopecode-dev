// Shared by the nb/ tools: our modules, the notebook, the default toolchain (the committed notebook), block splicing.
import { execFileSync } from "child_process";
import { mkdirSync, writeFileSync, existsSync } from "fs";
import { resolve, join } from "path";
import { blocks } from "../../lib/notebook-blocks.ts";

export const ROOT = resolve(import.meta.dir, "../../..");
export const NOTEBOOK = join(ROOT, "lopebooks/notebooks/soundscript.html");
export const SPEC = join(ROOT, "lopebooks/notebooks/soundscript.json");
export const CACHE = join(import.meta.dir, ".cache");
export const OURS = ["raw-cells", "soundscript", "soundscript-area", "soundscript-breakout", "soundscript-checker", "soundscript-lint-page",
  "soundscript-mandelbrot", "soundscript-mandelbrot-band", "soundscript-model", "soundscript-polyglot", "soundscript-reducer",
  "soundscript-runtime", "soundscript-spec", "soundscript-tutorial",
  "soundscript-meta", "ss-editor", "ss-graph", "ss-lopepage", "ss-visualizer"].map((n) => "@tomlarkworthy/" + n);
// the hash lope test opens: the meta, core and spec modules observed, and the test switches of ss-editor, ss-lopepage and ss-visualizer on
export const TEST_HASH = "#view=S100(@tomlarkworthy/soundscript-meta,@tomlarkworthy/soundscript,@tomlarkworthy/soundscript-spec)&sse_tests&lp_tests&ssviz_tests";
export const TOOLCHAIN_MODULES = ["@tomlarkworthy/soundscript-checker", "@tomlarkworthy/soundscript-runtime"];
export const workingCopy = (m: string) => join(ROOT, "modules", m + ".js");

// the notebook as lopebooks HEAD has it, written once per commit; a broken working checker cannot block its own fix
export function committedNotebook(): string {
  const sha = execFileSync("git", ["-C", join(ROOT, "lopebooks"), "rev-parse", "HEAD"], { encoding: "utf8" }).trim();
  const out = join(CACHE, `toolchain-${sha.slice(0, 12)}.html`);
  if (!existsSync(out)) {
    mkdirSync(CACHE, { recursive: true });
    writeFileSync(out, execFileSync("git", ["-C", join(ROOT, "lopebooks"), "show", "HEAD:notebooks/soundscript.html"], { maxBuffer: 256 << 20 }));
  }
  return out;
}

// html with the content of each block in `contents` replaced, every other byte kept. The block keeps its opener and
// the newline the exporter writes around the content
export function spliceBlocks(html: string, contents: Map<string, string>): string {
  const bs = blocks(html), seen = new Set<string>();
  let out = "", at = 0;
  for (const b of bs) {
    if (!contents.has(b.id) || seen.has(b.id)) continue;
    seen.add(b.id);
    // the opener and the whitespace around the content stay as they are
    const raw = html.slice(b.start, b.end), gt = raw.indexOf(">") + 1, body = raw.slice(gt, raw.lastIndexOf("</script>"));
    const lead = /^\s*/.exec(body)![0], trail = /\s*$/.exec(body.slice(lead.length))![0];
    out += html.slice(at, b.start) + raw.slice(0, gt) + lead + contents.get(b.id)!.trim() + trail + "</script>";
    at = b.end;
  }
  const missing = [...contents.keys()].filter((k) => !seen.has(k));
  if (missing.length) throw new Error(`no block ${missing.join(", ")}`);
  return out + html.slice(at);
}

// the ids of the blocks that differ between a and b, and whether the bytes outside blocks and the block order are equal
export function blockDiff(a: string, b: string) {
  const ba = blocks(a), bb = blocks(b), mb = new Map(bb.map((x) => [x.id, x]));
  const outside = (h: string, bs: any[]) => { let s = "", at = 0; for (const x of bs) { s += h.slice(at, x.start); at = x.end; } return s + h.slice(at); };
  return {
    changed: ba.filter((x) => !mb.has(x.id) || mb.get(x.id)!.content !== x.content || mb.get(x.id)!.attrs !== x.attrs).map((x) => x.id),
    added: bb.filter((x) => !ba.some((y) => y.id === x.id)).map((x) => x.id),
    sameOrder: JSON.stringify(ba.map((x) => x.id)) === JSON.stringify(bb.map((x) => x.id)),
    sameOutside: outside(a, ba) === outside(b, bb),
  };
}
