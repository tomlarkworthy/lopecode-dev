// Bun adapter. Bun 1.4's runtime plugins do not see a dynamic import() and it has no node:module registerHooks,
// so modules are evaluated as vm.SourceTextModule, whose importModuleDynamically hook Bun honours and whose
// functions keep their source text (a plain import() runs Bun's transpiler, which rewrites it).
//   bun tools/lope-cli/adapters/bun.ts <args>   |   bun build --compile tools/lope-cli/adapters/bun.ts
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { boot } from "../core.js";
// @ts-ignore: embedded as text at compile time
import notebookHtml from "../../scratch/lope-cli/lope-cli.html" with { type: "text" };

const lope = () => (globalThis as any).__lope;
const modules = new Map<string, Promise<any>>();
const load = (key: string): Promise<any> => {
  if (!modules.has(key)) {
    modules.set(key, (async () => {
      const m = new (vm as any).SourceTextModule(lope().source(key), { identifier: key, importModuleDynamically });
      await m.link((spec: string, ref: any) => load(lope().resolve(spec, ref.identifier)));
      await m.evaluate();
      return m;
    })());
  }
  return modules.get(key)!;
};
function importModuleDynamically(spec: string, ref: any) {
  const key = lope().resolve(String(spec), ref?.identifier);
  if (!key) throw new Error(`lope-cli: cannot resolve ${spec}`);
  return load(key);
}

await boot({
  argv: process.argv.slice(2),
  notebookHtml,
  readText: (p: string) => readFileSync(p, "utf8"),
  base64Decode: (s: string) => new Uint8Array(Buffer.from(s, "base64")),
  utf8Decode: (u8: Uint8Array) => Buffer.from(u8.buffer, u8.byteOffset, u8.byteLength).toString("utf8"),
  gunzip: (u8: Uint8Array) => Bun.gunzipSync(u8),
  print: (s: string) => process.stdout.write(s + "\n"),
  printErr: (s: string) => process.stderr.write(s + "\n"),
  exit: (c: number) => process.exit(c),
  importId: async (key: string) => (await load(key)).namespace,
});
