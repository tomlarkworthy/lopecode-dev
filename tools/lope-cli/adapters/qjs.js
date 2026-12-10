// QuickJS adapter: std/os from quickjs-libc, gunzip and the notebook from the C host (qjs-host.c).
import * as std from "std";
import * as os from "os";
import { boot } from "../core.js";

globalThis.setTimeout = os.setTimeout;
globalThis.clearTimeout = os.clearTimeout;
await boot({
  argv: scriptArgs.slice(1),
  notebookHtml: globalThis.__lopeNotebookHtml,
  readText: (p) => { const s = std.loadFile(p); if (s === null) throw new Error(`cannot read ${p}`); return s; },
  base64Decode: globalThis.__lopeBase64Decode,
  utf8Decode: globalThis.__lopeUtf8Decode,
  gunzip: globalThis.__lopeGunzip,
  print: (s) => std.out.puts(s + "\n"),
  printErr: (s) => std.err.puts(s + "\n"),
  exit: (c) => { std.out.flush(); std.err.flush(); std.exit(c); },
  importId: (key) => import(key),
});
