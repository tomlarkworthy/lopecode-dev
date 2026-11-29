// The Observable compiler for rt.ts: the compile cell of @tomlarkworthy/observablejs-toolchain on a headless Runtime
// (notebook-import.ts), with its parser cell given as the parser bundle the notebook attaches, imported by bun with
// the notebook's own acorn and acorn-walk. No happy-dom notebook load. version: a hash of the module and the three
// bundles, which keys rt.ts's compile memo.
import * as acorn from "acorn";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { gunzipSync } from "node:zlib";
import { blocks } from "../../lib/notebook-blocks.ts";
import { importNotebookModule } from "../../notebook-import.ts";

const ROOT = resolve(import.meta.dir, "../../..");
const NOTEBOOK = ["lopecode/notebooks/@tomlarkworthy_observablejs-toolchain.html", "lopebooks/notebooks/@tomlarkworthy_observablejs-toolchain.html"].map((p) => join(ROOT, p)).find(existsSync);
const TC = "@tomlarkworthy/observablejs-toolchain", AC = "@tomlarkworthy/acorn-8-11-3";
const PARSER = `${TC}/parser-6.1.0.js.gz`, ACORN = `${AC}/acorn-8.11.3.js.gz`, WALK = `${AC}/acorn-walk-8.3.2.js.gz`;
// the parser bundle's specifiers for acorn and acorn-walk, as the parser cell maps them
const SPECIFIERS: Record<string, string> = { "/npm/acorn@8.11.3/+esm": ACORN, "/npm/acorn-walk@8.3.2/+esm": WALK };

const read = () => {
  if (!NOTEBOOK) throw new Error("no @tomlarkworthy_observablejs-toolchain.html in lopecode/ or lopebooks/");
  const bs = new Map(blocks(readFileSync(NOTEBOOK, "utf8")).map((b) => [b.id, b]));
  const text = (id: string) => { const b = bs.get(id); if (!b) throw new Error(`${NOTEBOOK} has no block ${id}`); return b.content; };
  const bytes = (id: string) => gunzipSync(Buffer.from(text(id).replace(/\s/g, ""), "base64")).toString("utf8");
  return { module: text(TC), files: { [PARSER]: bytes(PARSER), [ACORN]: bytes(ACORN), [WALK]: bytes(WALK) } };
};
export const toolchainVersion = (): string => {
  const { module, files } = read();
  const h = createHash("sha256").update(module);
  for (const k of Object.keys(files).sort()) h.update("\0" + k + "\0" + files[k]);
  return h.digest("hex").slice(0, 16);
};

// the module's define without its file attachment map (it reads window.lopecode at define time); the statements
// that make it and give the FileAttachment builtin are found on the tree
function headless(src: string): string {
  const P: any = acorn.parse(src, { ecmaVersion: "latest", sourceType: "module" });
  const def = P.body.find((s: any) => s.type === "ExportDefaultDeclaration").declaration;
  const cut = def.body.body.filter((s: any) =>
    (s.type === "VariableDeclaration" && s.declarations[0].id.name === "fileAttachments") ||
    (s.type === "ExpressionStatement" && s.expression.type === "CallExpression" && s.expression.callee.property?.name === "builtin" && s.expression.arguments[0]?.value === "FileAttachment"));
  if (cut.length !== 2) throw new Error(`${TC}: the file attachment prologue is not the two statements expected`);
  return cut.reverse().reduce((t: string, s: any) => t.slice(0, s.start) + t.slice(s.end), src);
}

export async function ojsCompiler(dir: string): Promise<{ compile: (src: string) => any[]; version: string; dispose: () => void }> {
  const { module, files } = read();
  const version = toolchainVersion();
  const at = join(dir, `toolchain-${version}`);
  mkdirSync(at, { recursive: true });
  const path = (id: string) => join(at, id.split("/").pop()!.replace(/\.gz$/, ""));
  writeFileSync(path(ACORN), files[ACORN]);
  writeFileSync(path(WALK), files[WALK]);
  // the parser's imports of acorn and acorn-walk point at those files, as the parser cell points them at blob URLs
  const p: any = acorn.parse(files[PARSER], { ecmaVersion: "latest", sourceType: "module" });
  const edits = p.body.filter((s: any) => (s.type === "ImportDeclaration" || s.type === "ExportAllDeclaration" || (s.type === "ExportNamedDeclaration" && s.source)) && SPECIFIERS[s.source.value]).map((s: any) => s.source);
  if (edits.length === 0) throw new Error(`${PARSER}: no import of acorn or acorn-walk`);
  const parser = edits.reverse().reduce((t: string, s: any) => t.slice(0, s.start) + JSON.stringify(pathToFileURL(path(SPECIFIERS[s.value])).href) + t.slice(s.end), files[PARSER]);
  writeFileSync(path(PARSER), parser);
  writeFileSync(join(at, "toolchain.js"), headless(module));
  const m = await importNotebookModule(join(at, "toolchain.js"), {
    overrides: { parser: await import(pathToFileURL(path(PARSER)).href), acorn_walk: await import(pathToFileURL(path(WALK)).href) },
  });
  return { compile: await m.value("compile"), version, dispose: m.dispose };
}
