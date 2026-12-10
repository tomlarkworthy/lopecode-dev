// Probe: what lies outside blocks, and does decode→re-encode reproduce encoded blocks byte for byte?
import { blocks } from "../../lib/notebook-blocks.ts";
import { gzipSync, gunzipSync } from "node:zlib";
import { readFileSync } from "node:fs";
for (const f of process.argv.slice(2)) {
  const html = readFileSync(f, "utf8");
  const bs = blocks(html);
  let outside = 0, prev = 0; const gaps: number[] = [];
  for (const b of bs) { gaps.push(b.start - prev); outside += b.start - prev; prev = b.end; }
  outside += html.length - prev;
  const enc: Record<string, number> = {}; let gzSame = 0, gzDiff = 0;
  for (const b of bs) {
    const e = /data-encoding="([^"]+)"/.exec(b.attrs)?.[1] ?? "none"; enc[e] = (enc[e] ?? 0) + 1;
    const mime = /data-mime="([^"]+)"/.exec(b.attrs)?.[1] ?? "";
    if (e === "base64+gzip" || (e === "base64" && (mime.includes("gzip") || /\.gz$/.test(b.id)))) {
      const raw = Buffer.from(b.content.trim(), "base64");
      try { const re = gzipSync(gunzipSync(raw)); Buffer.compare(re, raw) === 0 ? gzSame++ : gzDiff++; } catch { gzDiff++; }
    }
  }
  const head = /<head>[\s\S]*?<\/head>/.exec(html)?.[0].length ?? 0;
  const bigGaps = gaps.map((g, i) => [g, bs[i]?.id] as const).filter(([g]) => g > 400).map(([g, id]) => `${g}B before ${id}`);
  console.log(JSON.stringify({ f, size: html.length, blocks: bs.length, outsideBytes: outside, headBytes: head, encodings: enc, gzipReencodeIdentical: gzSame, gzipReencodeDiffers: gzDiff, bigGaps }, null, 1));
}
