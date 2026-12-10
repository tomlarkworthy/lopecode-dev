// Node adapter (the npx arm): native ESM loader hooks, node:zlib. Needs a Node with module.registerHooks; tested on 26.7.
import { registerHooks } from "node:module";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { gunzipSync } from "node:zlib";
import sea from "node:sea";
import { boot } from "../core.js";

// an npx package ships lope-cli.html beside the bundled main.mjs; in this checkout it is built into tools/scratch
const beside = new URL("./lope-cli.html", import.meta.url);
const NB = process.env.LOPE_CLI_NOTEBOOK ?? (existsSync(beside) ? beside : new URL("../../scratch/lope-cli/lope-cli.html", import.meta.url));
registerHooks({
  resolve(spec, ctx, next) {
    const parent = ctx.parentURL?.startsWith("lope:") ? decodeURIComponent(ctx.parentURL.slice(5)) : undefined;
    const key = globalThis.__lope?.resolve(spec, parent);
    return key ? { url: "lope:" + encodeURIComponent(key), shortCircuit: true } : next(spec, ctx);
  },
  load(url, ctx, next) {
    if (!url.startsWith("lope:")) return next(url, ctx);
    return { format: "module", source: globalThis.__lope.source(decodeURIComponent(url.slice(5))), shortCircuit: true };
  },
});

await boot({
  argv: process.argv.slice(2),
  notebookHtml: sea.isSea() ? sea.getAsset("lope-cli.html", "utf8") : readFileSync(NB, "utf8"),
  readText: (p) => readFileSync(p, "utf8"),
  fs: {
    readText: (p) => readFileSync(p, "utf8"),
    readBytes: (p) => new Uint8Array(readFileSync(p)),
    write: (p, data) => (mkdirSync(dirname(p), { recursive: true }), writeFileSync(p, data)),
    list: (dir) => readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => relative(dir, join(e.parentPath, e.name))),
  },
  base64Decode: (s) => new Uint8Array(Buffer.from(s, "base64")),
  utf8Decode: (u8) => Buffer.from(u8.buffer, u8.byteOffset, u8.byteLength).toString("utf8"),
  gunzip: (u8) => new Uint8Array(gunzipSync(u8)),
  print: (s) => process.stdout.write(s + "\n"),
  printErr: (s) => process.stderr.write(s + "\n"),
  exit: (c) => process.exit(c),
  importId: (key) => import("lope:" + encodeURIComponent(key)),
});
