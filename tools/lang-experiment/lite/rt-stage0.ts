// Stage 0 of rt.ts: the checker's cells with no checker. Types are erased by Bun.Transpiler, as link.ts took them;
// a SoundScript cell is applied to its inputs and its value published (out), with the closure registrations of
// fnreg.ts and Map, Set and URL the freezable classes, as link.ts did. The Runtime links them. Used once per
// change of the sources, to load the checker that compiles stage 1 (rt.ts); nothing else runs it.
import * as acorn from "acorn";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fnRegEdits, applyRegEdits } from "./fnreg.ts";
import { SS_HOME, RUNTIME, type Kit, type Stmt } from "./soundscript/ts-cells.ts";

const LITE = import.meta.dir;
const tt = new Bun.Transpiler({ loader: "ts", deadCodeElimination: false, trimUnusedImports: false });
// the runtime cells a stage-0 cell takes besides its parameters, and their names in another module (tcInputsIn's rule)
const HELPERS = ["out", "closure", "methods", "SsMap", "SsSet", "SsURL", "rejected"];
const inputOf = (n: string, runtimeModule: boolean) => (runtimeModule ? n : `ss_${n}`);

// the Observable compiler's stand-in for a cell that does not parse: a function whose first statement throws a SyntaxError
function syntaxStub(definition: string): string | null {
  const f: any = acorn.parseExpressionAt(definition, 0, { ecmaVersion: "latest" });
  const st = f.body?.type === "BlockStatement" ? f.body.body[0] : null;
  const a = st?.type === "ThrowStatement" && st.argument.type === "CallExpression" ? st.argument.arguments[0] : null;
  return a?.type === "NewExpression" && a.callee.type === "Identifier" && a.callee.name === "SyntaxError" && a.arguments[0]?.type === "Literal" ? String(a.arguments[0].value) : null;
}

// a SoundScript section: each exported cell `name = (inputs) => value`, applied and published
function ss(file: string, compile: Parameters<Kit["ss"]>[1]): Stmt[] {
  const js = tt.transformSync(readFileSync(join(LITE, file), "utf8"));
  const rt = SS_HOME[file] === RUNTIME;
  const [out, closure, methods, SsMap, SsSet, SsURL] = HELPERS.map((n) => inputOf(n, rt));
  const stmts: Stmt[] = [];
  for (const s of (acorn.parse(js, { ecmaVersion: "latest", sourceType: "module" }) as any).body) {
    if (s.type === "ExportNamedDeclaration" && !s.declaration && !s.source && s.specifiers.length === 0) continue;
    const d = s.type === "ExportNamedDeclaration" ? s.declaration : null;
    const x = d?.type === "VariableDeclaration" && d.kind === "const" && d.declarations.length === 1 ? d.declarations[0] : null;
    if (!x || x.id.type !== "Identifier" || (x.init?.type !== "ArrowFunctionExpression" && x.init?.type !== "FunctionExpression"))
      throw new Error(`${file}: a statement at ${s.start} is not an exported cell const name = (inputs) => value`);
    const params = x.init.params.map((p: any) => {
      if (p.type !== "Identifier") throw new Error(`${file}: ${x.id.name} has a parameter that is not a name`);
      return p.name as string;
    });
    const text = js.slice(x.init.start, x.init.end);
    const node = acorn.parseExpressionAt(`(${text})`, 0, { ecmaVersion: "latest" });
    const registered = applyRegEdits(text, fnRegEdits(node, { closure, methods }), 1);
    const cell = `${x.id.name} = {\n  const Map = ${SsMap}, Set = ${SsSet}, URL = ${SsURL};\n  return ${out}((${registered})(${params.join(", ")}));\n}`;
    const vs = compile(cell);
    if (vs.length !== 1 || vs[0]._name !== x.id.name) throw new Error(`${file}: ${x.id.name} does not compile to one variable`);
    stmts.push({ file, names: [x.id.name], isLet: false, kind: "ss", text: cell, comment: "", exported: true, inputs: vs[0]._inputs ?? [] });
  }
  return stmts;
}

export const KIT0: Kit = {
  erase: (ts) => tt.transformSync(ts),
  syntaxStub,
  INPUTS: Object.fromEntries(HELPERS.map((n) => [n, inputOf(n, false)])),
  RUNTIME_CELLS: HELPERS,
  ss,
};
