// The SoundScript runtime, checker and compiler as Observable cells, generated from their TypeScript
// sources (build.ts). A top-level declaration is one cell. Declarations that must share a cell (a
// top-level `let` and every declaration naming it; mutually recursive declarations; a const that
// names itself) are one block cell returning an object, with one projection cell per name used
// elsewhere. Types are erased with ../browser/erase.ts. Names are unique across the files, and
// imports between them are unaliased, so an import is dropped and the name is the cell. A declaration
// that neither the `soundscript` object nor a test cell reaches is left out. Each module ends with the
// test_* cells of runtime-tests.ojs or checker-tests.ojs. What WORKERS_ROOTS reach and neither module keeps is a
// third module, the worker pool add-on, which a module imports only to run compile's islands on workers.
// A SoundScript section (SS_FILES) is cells already: each of its cells is compiled by compileCellText, as the
// notebook compiles a SoundScript cell, and kept whole, type declarations included, so the notebook can check
// and edit it. The TypeScript files that re-export its types (BOOTSTRAP) give no cells.
import { readFileSync } from "node:fs";
import { join, resolve, dirname, relative } from "node:path";
import { fileURLToPath } from "node:url";
import * as acorn from "acorn";
import { parse, type Node } from "../parse.ts";
import { IX_FILES, OW_FILES, MD_FILES, RG_FILES, CP_FILES, TC_FILES, RUNTIME_MODULE } from "../cell-files.ts";
import type { checkSources } from "../core.ts";
import type { splitCells, compileCell, compileCellText, contextFromCheck, acceptedOf, inputsIn } from "../toolchain/ss-toolchain.ts";

type Compile = (src: string) => { _name?: string | null; _inputs?: string[]; _definition: unknown }[];
// What generate takes from a checker: the cells of a loaded checker module (rt.ts), or, at stage 0, what the
// bun transpiler gives (rt-stage0.ts). ss: a SoundScript section's statements.
export type Kit = {
  erase: (ts: string) => string;
  syntaxStub: (definition: string) => string | null;
  INPUTS: Record<string, string>;
  RUNTIME_CELLS: string[];
  ss: (file: string, compile: Compile) => Stmt[];
};
// the functions of a checker that check and compile a SoundScript section
export type Checker = {
  checkSources: typeof checkSources; splitCells: typeof splitCells; compileCell: typeof compileCell; compileCellText: typeof compileCellText;
  contextFromCheck: typeof contextFromCheck; acceptedOf: typeof acceptedOf; inputsIn: typeof inputsIn;
};
const LITE = join(dirname(fileURLToPath(import.meta.url)), "..");
export const ENTRY = join(LITE, "soundscript/entry.ts");
export const RUNTIME = RUNTIME_MODULE;
export const CHECKER = "@tomlarkworthy/soundscript-checker";
export const WORKERS = "@tomlarkworthy/soundscript-workers";
// the declarations no page cell reaches, which bun tools import: a fourth module that only lite/rt.ts loads
export const BUN = "@tomlarkworthy/soundscript-bun";
// the add-on's roots: ss_pool = pagePool()
const WORKERS_ROOTS = ["pagePool"];
// the checker's cells the lint worker observes in its copy of the checker (core.ojs ss_lintPort), and an engine instance of it (lintAnswer), which no other cell takes
const CHECKER_ROOTS = ["lintReply", "lintAnswer"];
// stage 6: the runtime module's cells a page imports that no other cell takes (stdlib/engines.ts)
const RUNTIME_ROOTS = ["hereEngine", "workerEngine", "poolEngine", "poolIndex", "poolSize"];
// in dependency order; where each declaration goes is decided in generate() ("module placement")
// stage 7: the JavaScript files whose every cell is vouched for (S12.9), one trust statement per file: each file
// holds cells that the lint's closure reaches (lintAnswer, .eng/s6/fit.ts), and its cells read only their inputs and
// the builtins of S12.10. The generator writes /** pure */ first in each cell made from these files. The parser cells
// are vouched for in PARSER_CELLS. A /** pure */ first above one declaration of another file vouches for that one
const VOUCHED_FILES = new Set([
  // runtime: what every compiled SoundScript cell already runs on
  "../prelude.runtime.ts", "freeze.ts", "boundary.ts", "stdlib/runtime.ts",
  // checker: the lint (lintAnswerOf, lintRun), the check (core.ts) and the toolchain and parser shells it calls
  "stdlib/lint.ts", "core.ts", "toolchain/ss-toolchain.ts", "toolchain/tc-shell.ts", "intrinsics.ts", "parse.ts",
  "acorn/acorn-shell.ts", "facts.ts", "infer/rg-registry.ts", "jsx/lower.ts",
]);
const RUNTIME_FILES = ["flags.ts", "../prelude.runtime.ts", "freeze.ts", "runtime.ss.ts", "events.ss.ts", "store.ss.ts", "render.ss.ts", "cross.ss.ts", "types.ss.ts", "shape.ss.ts", "checks.ss.ts", "boundary.ts", "jsx/h.ts", "jsx/render.ts", "browser/cells.ts", "pool.ss.ts", "browser/workers.ts", "engine-host.ts", "stdlib/engines.ts"];
const SPLIT = "stdlib/runtime.ts";
// SoundScript sections, in the order of their modules in the notebook, and the files bun reaches that link them
// (types.ts imports types.ss.ts, subtype.ss.ts, walks.ss.ts, island.ss.ts and messages.ss.ts, shape-ss.ts shape.ss.ts, checks-ss.ts checks.ss.ts, runtime-ss.ts runtime.ss.ts, events.ss.ts, store.ss.ts, render.ss.ts and cross.ss.ts, acorn/index.ts the acorn sections, infer-ss.ts the sections of lite/infer, through link.ts)
const INFER = [...IX_FILES, ...OW_FILES, ...MD_FILES, ...RG_FILES, ...CP_FILES].map((f) => `infer/${f}`);
const TOOLCHAIN = TC_FILES.map((f) => `toolchain/${f}`);
export const SS_SOURCES = ["runtime.ss.ts", "events.ss.ts", "store.ss.ts", "render.ss.ts", "cross.ss.ts", "types.ss.ts", "shape.ss.ts", "checks.ss.ts", "subtype.ss.ts", "walks.ss.ts", "island.ss.ts", "messages.ss.ts", "acorn/acorn-types.ss.ts", "acorn/acorn-kids.ss.ts", "acorn/acorn.ss.ts", "acorn/syntax.ss.ts", ...INFER, ...TOOLCHAIN, "stdlib/lint-face.ss.ts"];
// the add-on's SoundScript sections (runtime-ss.ts links pool.ss.ts)
const SS_ADDON_SOURCES = ["pool.ss.ts"];
export const SS_FILES = new Set([...SS_SOURCES, ...SS_ADDON_SOURCES]);
// the module a section's cells go to when no cell of the other module reaches them (its type declarations)
export const SS_HOME: Record<string, string> = { "runtime.ss.ts": RUNTIME, "events.ss.ts": RUNTIME, "store.ss.ts": RUNTIME, "render.ss.ts": RUNTIME, "cross.ss.ts": RUNTIME, "types.ss.ts": CHECKER, "shape.ss.ts": CHECKER, "checks.ss.ts": CHECKER, "subtype.ss.ts": CHECKER, "walks.ss.ts": CHECKER, "island.ss.ts": CHECKER, "messages.ss.ts": CHECKER, "acorn/acorn-types.ss.ts": CHECKER, "acorn/acorn-kids.ss.ts": CHECKER, "acorn/acorn.ss.ts": CHECKER, "acorn/syntax.ss.ts": CHECKER, "pool.ss.ts": WORKERS, "stdlib/lint-face.ss.ts": CHECKER, ...Object.fromEntries([...INFER, ...TOOLCHAIN].map((f) => [f, CHECKER])) };
// the sections whose cells a section takes, checked with it as in the notebook, where they are one module
const SS_CHECKED_WITH: Record<string, string[]> = { "shape.ss.ts": ["types.ss.ts"], "checks.ss.ts": ["types.ss.ts"], "store.ss.ts": ["events.ss.ts"], "render.ss.ts": ["runtime.ss.ts"], "cross.ss.ts": ["runtime.ss.ts"], "subtype.ss.ts": ["types.ss.ts"], "walks.ss.ts": ["types.ss.ts", "subtype.ss.ts"], "acorn/acorn-kids.ss.ts": ["acorn/acorn-types.ss.ts"], "acorn/acorn.ss.ts": ["acorn/acorn-types.ss.ts", "acorn/acorn-kids.ss.ts"], "acorn/syntax.ss.ts": ["acorn/acorn-types.ss.ts", "acorn/acorn-kids.ss.ts", "acorn/acorn.ss.ts", "messages.ss.ts"],
  ...Object.fromEntries(INFER.map((f) => [f, ["types.ss.ts", "subtype.ss.ts", "walks.ss.ts", "island.ss.ts", "shape.ss.ts", "messages.ss.ts", "acorn/acorn-types.ss.ts", "acorn/acorn-kids.ss.ts", "acorn/acorn.ss.ts", "acorn/syntax.ss.ts"]])),
  // the tc cells take the acorn cells and md-facts, which is checked with the infer sections
  ...Object.fromEntries(TOOLCHAIN.map((f) => [f, ["types.ss.ts", "subtype.ss.ts", "walks.ss.ts", "island.ss.ts", "shape.ss.ts", "messages.ss.ts", "acorn/acorn-types.ss.ts", "acorn/acorn-kids.ss.ts", "acorn/acorn.ss.ts", "acorn/syntax.ss.ts", ...INFER]])) };
// sections checked as one module, once, each with the sections every one of them is checked with: a cell of one takes cells of the others
const SS_GROUPS = [INFER, TOOLCHAIN];
// a section whose cells take a cell of a TypeScript file of the module, checked with those files as its shell (S9.1)
const SS_SHELL: Record<string, string[]> = { "stdlib/lint-face.ss.ts": ["stdlib/lint.ts"], "acorn/acorn.ss.ts": ["acorn/acorn-shell.ts"], "acorn/syntax.ss.ts": ["acorn/acorn-shell.ts"], ...Object.fromEntries(INFER.map((f) => [f, ["acorn/acorn-shell.ts"]])),
  ...Object.fromEntries(TOOLCHAIN.map((f) => [f, ["acorn/acorn-shell.ts", "toolchain/tc-shell.ts"]])) };
export const BOOTSTRAP = ["stdlib/lint-face-ss.ts", "types.ts", "runtime-ss.ts", "shape-ss.ts", "checks-ss.ts", "acorn/index.ts", "infer-ss.ts", "toolchain/tc-index.ts"];
const CHECKER_FILES = ["parse.ts", "intrinsics.ts", "subtype.ss.ts", "walks.ss.ts", "island.ss.ts", "island.ts", "facts.ts", "messages.ss.ts", "acorn/acorn-shell.ts", "acorn/acorn-types.ss.ts", "acorn/acorn-kids.ss.ts", "acorn/acorn.ss.ts", "acorn/syntax.ss.ts", ...INFER, "infer/rg-registry.ts", "core.ts", "stdlib/lint.ts", "stdlib/lint-face.ss.ts", "stdlib/records.ts", "stdlib/lint-client.ts", "infer/cp-lezer.ts", "complete.ts", "jsx/lower.ts", "browser/erase.ts", "toolchain/ss-toolchain.ts", "toolchain/tc-shell.ts", ...TOOLCHAIN];
// the third-party imports, and the cells of the checker module that provide them
const THIRD_PARTY: Record<string, { namespace?: string; names?: string[] }> = { acorn: { namespace: "acorn" }, "@sveltejs/acorn-typescript": { names: ["tsPlugin"] } };
export const PARSER_FILE = "acorn-typescript.js.gz";
export const PARSER_ENTRY = `export * as acorn from "acorn";\nexport { tsPlugin } from "@sveltejs/acorn-typescript";\n`;
const PARSER_CELLS = [
  `parser_lib = {
  /** pure */
  // acorn and @sveltejs/acorn-typescript, the only code not generated from the TypeScript sources
  const stream = (await FileAttachment("${PARSER_FILE}").stream()).pipeThrough(new DecompressionStream("gzip"));
  const url = URL.createObjectURL(new Blob([await new Response(stream).text()], { type: "text/javascript" }));
  try {
    return await import(url);
  } finally {
    URL.revokeObjectURL(url);
  }
}`,
  "acorn = {\n  /** pure */\n  return parser_lib.acorn;\n}",
  "tsPlugin = {\n  /** pure */\n  return parser_lib.tsPlugin;\n}",
  // the editor's Lezer grammars, which completion reads the cursor's position with (infer/cp-lezer.ts)
  `import { codemirror } from "@tomlarkworthy/codemirror-6-v2"`,
];
// globals a generated cell may take as an input (the runtime resolves them: Generators is its builtin, the rest are on window)
const GLOBALS = new Set(["MessageChannel", "globalThis", "structuredClone", "Event", "EventTarget", "Generators", "Response"]);
// each section's heading and, per module it gives cells to, one sentence on what those cells do in the notebook
// (keyed by source file; a file that gives a module cells and has no sentence for it stops the build)
const SECTIONS: Record<string, { title: string; checkerTitle?: string; runtime?: string; checker?: string; workers?: string }> = {
  "../prelude.runtime.ts": { title: "State cells and actions", runtime: "Each state cell's handle and the record behind it, `action`, and the commit timer. It runs action bodies and does what the cells of the section \"Writes, reads and commits\" decide." },
  "engine-host.ts": { title: "Engines", runtime: "`engineOf` is an engine on the page: `instantiate` gives an instance of a module whose members are listened to with `on`, and each `Variable` input feeds the instance. `engineMain` is the instance side, which runs in a worker or on this thread." },
  "stdlib/engines.ts": { title: "The engine cells", runtime: "`hereEngine` and `workerEngine` are the engines a module imports. They wait for `engineServices`, which the notebook's tooling defines; `forwardEdit` sends an edit of a module to the engines that hold an instance of it." },
  "flags.ts": { title: "Measurement switches", runtime: "`measureFlags` is the one record of the measurement switches the runtime reads. An engine gives each instance the page's record in its place." },
  "freeze.ts": { title: "freeze at run time", runtime: "`freeze` makes the value it returns unwritable: an array or a plain record is frozen, with a record's array, record, Map or Set members, and a Map or Set refuses set, add, delete and clear; a write after it throws. A typed array is returned as it is." },
  "runtime.ss.ts": { title: "Runtime cells in SoundScript", runtime: "Cells of the runtime written in SoundScript, compiled from lite/runtime.ss.ts: mismatch wording and the comparison of copies for the boundary, JSX children and event data, the order of listeners, and the bodies of a rejected cell and of compile." },
  "events.ss.ts": { title: "Delivering events", runtime: "How each value an events cell yields reaches its listeners: `step` takes the delivery state and one event, and returns the next state and the effects that `events`, `listen`, `release` and `sweep` perform. These cells are SoundScript." },
  "store.ss.ts": { title: "Writes, reads and commits", runtime: "What a write, a read and an action call may do, and what a commit applies: `storeStep` takes the store state and one event, and returns the next state and the effects that `action`, `set`, `update` and `commit` perform. These cells are SoundScript." },
  "render.ss.ts": { title: "What a patch changes", runtime: "What `patch` changes on one element: `propOps` gives its prop changes and `childOps` the operations on its children, from plain descriptions of the new element and of the DOM children drawn last time. These cells are SoundScript." },
  "cross.ss.ts": { title: "What a crossing decides", runtime: "The decisions of `cross` and `checkShape` that need no read of the value: the message of a mismatch and how a long path is cut, a value's description from what was read of it, whether a primitive fits its shape, what to do with each declared property of a record, which shape an array element is checked against, and, once per union shape, the tag that picks a member, which members could take each kind of value, and which mismatch a union that no member took reports. These cells are SoundScript." },
  "types.ss.ts": { title: "Types", checker: "How the checker represents a type, and union, substitution, widening and display over those types. These cells are SoundScript." },
  "shape.ss.ts": { title: "Shapes of annotations", checker: "`shapeAt` turns a type into the shape the runtime checks a value from another language against, or says why the type cannot be checked there: a recursive alias is a ref, with its definition listed once, and a function, a promise, an index signature or a type nested too deep is refused. `boundaryShapeAt` also takes a function type as the whole annotation. These cells are SoundScript." },
  "checks.ss.ts": { title: "Keys and stand-ins of a module check", checker: "The decisions of `check`, `checkCells` and `compiler`: the key a check is remembered by, which remembered results and island keys are kept (the 2, 16 or 64 used last), the stand-in of a cell that does not parse and its name, an island's key, and which cells refuse an island. These cells are SoundScript." },
  "boundary.ts": { title: "Values from other languages", checkerTitle: "Shapes for values from other languages", runtime: "`cross` and `checkShape` check a value from a cell in another language against a shape and return a deep-frozen copy; for a function, `cross` returns a function that checks and copies each call's result. They read the value, keep the walk's stack and the objects open and already copied, and freeze the copies; what they decide is in the section \"What a crossing decides\".", checker: "`boundaryShape` gives the checker the shape the section \"Shapes of annotations\" makes of a parameter's annotation, with the error as `{ error }`." },
  "jsx/h.ts": { title: "Elements", runtime: "`h` makes the element values that compiled JSX evaluates to." },
  "jsx/render.ts": { title: "Rendering", runtime: "`create` and `patch` turn element values into DOM nodes, and patch a node in place when its tag is unchanged. They describe the new element and the DOM children as data, and apply the operations that `propOps` and `childOps` return." },
  "browser/cells.ts": { title: "Events and listeners", runtime: "Events cells' handles and generators and the listeners `on` makes. It runs the generators and the actions, and does what the cells of the section \"Delivering events\" decide; `sweep` stops what no variable holds." },
  "pool.ss.ts": { title: "What the pool does next", workers: "`poolStep` takes the pool's state and one event (a job run, a post made or failed, a worker's answer or error) and returns the next state and the effects to perform: post a job to a worker, resolve it or reject it. These cells are SoundScript." },
  "browser/workers.ts": { title: "Worker pool", checkerTitle: "Running an island on the page", workers: "The pool of web workers that runs the islands `compile` makes. It holds the workers and the jobs' promises, and posts and settles as the cells of the section \"What the pool does next\" decide.", checker: "`runHere` runs an island on the page when no pool is given." },
  "stdlib/runtime.ts": { title: "Running a compiled cell", checkerTitle: "Checking a module for the editor and compile", runtime: "What compiled state, events and listener cells call (`ref`, `events`, `listen`), with `viewRef` and `mount`.", checker: "`check` and `checkCells` check a module's cells and keep recent results; `compiler` checks and builds the island of a `compile(...)` call." },
  "parse.ts": { title: "Parser", checker: "Parses TypeScript and TSX with acorn and acorn-typescript, and keeps the comments." },
  "acorn/acorn-shell.ts": { title: "The parser for typed trees", checker: "`acornParse` parses with the parsers of the section \"Parser\" and rebuilds the tree as plain data: each node numbered in pre-order, a node that does not fit its row as `Other`, a syntax error as a value. `acornPartParse` keeps each cell's parse by its text (an LRU); `acornSplits` says whether a module's cells parse one by one as their joined text does, and `acornParseAt` gives one cell's tree moved to where the cell sits in the module. These are the cells of the typed trees that are not checked." },
  "acorn/acorn-types.ss.ts": { title: "Node types", checker: "The type of a parse, generated: one record per node type acorn and acorn-typescript can produce, `Other` for any other node, and `Parse`, the tree or acorn's error. These cells are SoundScript." },
  "acorn/acorn-kids.ss.ts": { title: "Children of a node", checker: "`childrenOf` gives a node's children with the field holding each, in acorn's key order, generated from the node types. These cells are SoundScript." },
  "acorn/acorn.ss.ts": { title: "Typed trees", checker: "`parseTree` calls `acornParse` through the boundary, so each tree is checked against `Parse` and frozen (`parseParts` joins the trees of `acornParseAt`, each crossed once and kept by its text and place); with lines, leading comments, children outside type positions, nodes by number, parents and the check that the numbering is a pre-order. These cells are SoundScript." },
  "acorn/syntax.ss.ts": { title: "Module shape and syntax bans over typed trees", checker: "`syntaxCheck` finds a module's cells and its module-level errors, and per cell the syntax a checked cell may not use, over typed trees; the section \"Checking a module\" takes them from here. These cells are SoundScript." },
  "intrinsics.ts": { title: "Prelude declarations", checker: "The declaration text the checker reads for the prelude, the capabilities, JSX and the allowed globals, and the lists of prelude functions and capability names." },
  "subtype.ss.ts": { title: "Subtyping and unification", checker: "Which type names expand before a comparison, member lookup, subtyping, call signatures, the element type of an iterable, and the unification that infers type arguments, over the checker's types. The Registry passes in what needs its declarations: alias expansion and an interface's members. These cells are SoundScript." },
  "walks.ss.ts": { title: "Walks over a type", checker: "Questions asked of a type by walking it, with aliases expanded: what may not be sent to a worker (`uncloneableWith`), what a `structuredClone` call cannot copy (`cloneProblemWith`), whether undefined is one of its values, which of some names it mentions, and whether it holds a type the checker could not work out (`hasErrWith`). These cells are SoundScript." },
  "infer/cp-lezer.ts": { title: "The parser for the cursor's position", checker: "`cpLezerAt` parses a cell's text with the TypeScript or TSX grammar of `@tomlarkworthy/codemirror-6-v2`, which gives a tree for text that does not parse, and returns the nodes from the top down to the last one before a position, each with its children, as plain data. Completion reads where the cursor is from them. It is the one cell of completion that is not checked." },
  "infer/rg-registry.ts": { title: "Declarations", checker: "`rgRegistryOf` makes the registry the cells of the section \"Declarations over typed trees\" read and write: its tables, the records of functions the cells of the section \"Subtyping and unification\" take, and the three declaration texts loaded."  },
  "infer/ix": { title: "Type checking a cell", checker: "The type checker for one cell, and the facts it records for the ownership rules. These cells are SoundScript." },
  "infer/rg": { title: "Declarations over typed trees", checker: "The declarations the checker knows by name, read from the typed tree of the prelude, the capabilities, JSX, a module's foreign declarations and its own type declarations; the conversion of type syntax to the checker's types, the expansion of aliases and an interface's members, which the cells of the section \"Subtyping and unification\" take. `checkSources` builds its registry from these cells. These cells are SoundScript." },
  "infer/cp": { title: "Completion and cell facts over typed trees", checker: "What the editor offers at the cursor: the mode the text before it is in (a member, a name, a parameter list, a type, a JSX attribute or nothing), the copies of the cell checked with a placeholder there, and the options from the types those checks find; an annotation for a value from another language and the edit that adds a parameter. With them, what the compiler reads from each cell of a source over the typed tree: its parameters, whether it returns `state(...)`, whether it is a generator, its `compile(...)` calls, and the free references to a global. These cells are SoundScript." },
  "infer/ow": { title: "Ownership", checker: "The rules for `mut`, `freeze` and `borrow` over one checked cell, and the action bodies that use a value depending on state; the wording of that report is the cell `captureMessage`. These cells are SoundScript." },
  "island.ss.ts": { title: "The cells an island runs", checker: "`islandWith` orders the cells a `compile(...)` call runs, everything upstream of its outputs and stopping at its inputs and refs, and lists what is wrong with the call. These cells are SoundScript." },
  "island.ts": { title: "Islands", checker: "Reads a `compile(...)` call from a cell and gives it to `islandWith`." },
  "facts.ts": { title: "Cell facts", checker: "`cellsOf` and `factsOf` give what the compiler reads from a cell's function as the cells of the section \"Completion and cell facts over typed trees\" find it, and throw a parse error." },
  "messages.ss.ts": { title: "Reserved names and the action-capture message", checker: "Which names a cell may not use, and the wording of the message for an action that uses a value depending on state. These cells are SoundScript." },
  "stdlib/lint-face.ss.ts": { title: "The lint check on an engine", checker: "`lintAsk` and `lintStored` are what a page gives an instance of this module, and `lintAnswer` is what it gives back, typed: a value of `lintAnswerOf` or `lintStoredOf` is checked where it crosses. An answer is made only for a request asked under the epoch of the stored entries." },
  "stdlib/lint-client.ts": { title: "The lint client of an engine", checker: "`lintClient` is the page's side of the lint on an engine instance of the checker: one request at a time with its epoch, a newer request of the same editor replacing its queued one, the stored memo sent with a module's first request and each answer's new entries kept, and a new epoch on an edit of the checker or the runtime." },
  "stdlib/records.ts": { title: "Module records", checker: "`pageRecords` makes the record of a module of the page's Runtime that an engine instance would run: its cells, their types and which of them may run in another engine. `instantiatedModules` finds the modules a module's cells instantiate." },
  "stdlib/lint.ts": { title: "The editor's lint check", checker: "`lintCore` checks an edit of one cell: the module as edited and as stored, the compile of the cell and the problems on its lines. The editor runs it on the page or in the lint worker, whose copy of this module computes `lintReply` for each `lintRequest`." },
  "core.ts": { title: "Checking a module", checker: "`checkSources` checks every cell of a module and gives each one ok, rejected, unsupported or blocked. The cells before `checkSources` are SoundScript; it hands them a registry built from the cells of the section \"Declarations over typed trees\" as a record of functions, and rejects every cell checked after the registry met a form it does not read." },
  "complete.ts": { title: "Completion", checker: "`completionsAt` runs the module checks the cells of the section \"Completion and cell facts over typed trees\" ask for and gives them the registry those checks built; `annotationOf` reads a value's prototype and own properties for them." },
  "jsx/lower.ts": { title: "Lowering JSX", checker: "Replaces each JSX element with `h(...)` calls and leaves the rest of the text unchanged." },
  "browser/erase.ts": { title: "Erasing types", checker: "Removes type syntax from a cell's text, giving JavaScript." },
  "toolchain/ss-toolchain.ts": { title: "Compiling and decompiling a cell", checker: "`compileCell` turns one cell into runtime variables and `decompileVariable` recovers the cell's text from a variable's definition, by the cells of the section \"The toolchain over typed trees\"; this section gives them sets and records in the shapes its callers pass, and remembers `langOf` and `parseCompiled` per text." },
  "toolchain/tc": { title: "The toolchain over typed trees", checker: "How a cell becomes runtime variables and back: a module's text cut into cells, the context a check gives (accepted cells, generators, events cells), each cell's compiled definition with its types as comments and its inputs bound, a compiled definition read back to its source, type erasure, a notebook module block read into variables, and Observable JavaScript turned into SoundScript text. These cells are SoundScript." },
  "toolchain/tc-shell.ts": { title: "The toolchain's parser calls", checker: "The calls of the section \"The toolchain over typed trees\" that the typed tree cannot answer: acorn's tokenizer and plain JavaScript's parse error, the JSX lowering, the cell facts, acorn's identifier tables and the intrinsics tables; with the name a cell's text declares, its tokens and its parameters for the editor." },
};
// the section a file's cells are under, when it is not the file's own
const SECTION_OF: Record<string, string> = Object.fromEntries([...IX_FILES.map((f) => [`infer/${f}`, "infer/ix"]), ...OW_FILES.map((f) => [`infer/${f}`, "infer/ow"]), ...MD_FILES.map((f) => [`infer/${f}`, "core.ts"]), ...RG_FILES.map((f) => [`infer/${f}`, "infer/rg"]), ...CP_FILES.map((f) => [`infer/${f}`, "infer/cp"]), ...TC_FILES.map((f) => [`toolchain/${f}`, "toolchain/tc"])]);
const TESTS_LINE: Record<string, string> = {
  "@tomlarkworthy/soundscript-runtime": "These run the module's own functions: a write committed by an action, the order of queued action calls, and `cross` against wrong shapes and on a nested value.",
  "@tomlarkworthy/soundscript-checker": "These check, compile, run and decompile fixed sources through `soundscript`.",
};
// each module's test_* cells, Observable JavaScript separated by `// %%` lines; a runtime test takes only runtime cells
const RUNTIME_TESTS = join(LITE, "soundscript/runtime-tests.ojs");
const CHECKER_TESTS = join(LITE, "soundscript/checker-tests.ojs");
function testCells(file: string, compile: Compile, syntaxStub: Kit["syntaxStub"]) {
  const cells = readFileSync(file, "utf8").split(/^\/\/ %%.*$/m).map((x) => x.trim()).filter(Boolean);
  const vs = cells.flatMap((c) => compile(c));
  const names = vs.map((v) => v._name).filter((n): n is string => !!n);
  const bad = vs.filter((v) => !/^test_\w+$/.test(v._name ?? "") || syntaxStub(String(v._definition)) !== null);
  if (bad.length) throw new Error(`${file}: every cell is a test_* cell that compiles: ${bad.map((v) => v._name ?? String(v._definition).slice(0, 80)).join(", ")}`);
  return { cells, names, inputs: [...new Set(vs.flatMap((v) => v._inputs ?? []))] };
}

export type Stmt = { file: string; names: string[]; isLet: boolean; kind: "function" | "class" | "const" | "ss"; text: string; comment: string; exported: boolean; inputs: string[] };
type Group = { file: string; stmts: Stmt[]; module?: string; deps: Set<Group>; name: string };

// the files bundled from entry.ts, by their relative imports
// a bun-only file a source imports a notebook cell's stand-in from; in the notebook the cell is an import (PARSER_CELLS)
// and the Runtime loader a facade takes its cells from
const BUN_ONLY = ["infer/cp-lezer-bun.ts", "rt.ts"];
export function reachable(): string[] {
  const tt = new Bun.Transpiler({ loader: "ts" });
  const seen = new Set<string>();
  const go = (f: string) => {
    if (seen.has(f) || BUN_ONLY.includes(relative(LITE, f))) return;
    seen.add(f);
    for (const i of tt.scanImports(readFileSync(f, "utf8"))) if (i.path.startsWith(".")) go(resolve(dirname(f), i.path));
  };
  go(ENTRY);
  // the listed files are cells by their listing, whether or not a bun file imports them (since the Runtime loader no
  // linker file imports freeze.ts or the acorn shell)
  for (const f of [...SS_FILES, ...CELL_FILES]) go(join(LITE, f));
  seen.delete(ENTRY);
  return [...seen].map((f) => relative(LITE, f)).sort();
}

const isTs = (n: Node) => /^TS/.test(n.type) || (n.type === "ImportDeclaration");
// the end of the comments a file opens with: its header, about the source file; no cell takes them
function headerEnd(src: string): number {
  let at = 0;
  for (const c of parse(src).comments) { if (src.slice(at, c.start).trim()) break; at = c.end; }
  return at;
}
// A SoundScript section: one statement per cell (a type declaration too), its text the Observable cell
// compileCellText gives. Every cell must be accepted by the checker, or it would compile to a stub that throws.
// a cell's text without the export of its statement (found on the tree): the page's cells need none (S1.2); the files
// keep it, as the bun tools import them
export function unexported(t: string): string {
  const st = (parse(t).program as Node & { body: (Node & { declaration?: Node | null })[] }).body[0];
  return st?.type === "ExportNamedDeclaration" && st.declaration ? t.slice(0, st.start) + t.slice(st.declaration.start) : t;
}
// the cell texts of a SoundScript section, its header left out, each without its export
export function ssCellTexts(file: string, C: Pick<Checker, "splitCells">): string[] {
  const src = readFileSync(join(LITE, file), "utf8");
  return C.splitCells(src.slice(headerEnd(src)).trimStart(), false).map(unexported);
}
const groupChecks = new WeakMap<object, Map<string[], ReturnType<typeof checkSources>>>();
// the check a section's cells are compiled from: of the section with those it is checked with, or once for its group
export function sectionCheck(file: string, C: Checker): ReturnType<typeof checkSources> {
  const group = SS_GROUPS.find((g) => g.includes(file));
  if (!groupChecks.has(C)) groupChecks.set(C, new Map());
  const hit = group && groupChecks.get(C)!.get(group);
  if (hit) return hit;
  const withTexts = (SS_CHECKED_WITH[file] ?? []).flatMap((f) => ssCellTexts(f, C));
  const r = C.checkSources({ cells: [...withTexts, ...(group ?? [file]).flatMap((f) => ssCellTexts(f, C))].join("\n\n"), tsx: true, home: SS_HOME[file] ?? null, shell: SS_SHELL[file] ? SS_SHELL[file].map((f) => readFileSync(join(LITE, f), "utf8")).join("\n") : null });
  if (group) groupChecks.get(C)!.set(group, r);
  return r;
}
// the names kitOf reads from a checker's cells
export const KIT_NAMES = ["erase", "TOOLCHAIN", "INPUTS", "RUNTIME_CELLS", "checkSources", "splitCells", "compileCell", "compileCellText", "contextFromCheck", "acceptedOf", "inputsIn", "tcPRELUDE_HOME"];
// the kit of a checker: its cells by name (a loaded checker module's values); syntaxStub is module-js.ts's, from TOOLCHAIN
export function kitOf(c: Record<string, any>): Kit {
  const missing = KIT_NAMES.filter((n) => c[n] === undefined);
  if (missing.length) throw new Error(`the checker has no ${missing.join(", ")}`);
  if (c.tcPRELUDE_HOME !== RUNTIME) throw new Error(`tcPRELUDE_HOME is ${c.tcPRELUDE_HOME}; cell-files.ts says ${RUNTIME}`);
  return { erase: c.erase, syntaxStub: c.TOOLCHAIN.syntaxStub, INPUTS: c.INPUTS, RUNTIME_CELLS: c.RUNTIME_CELLS, ss: checkedSs(c as Checker) };
}
// a SoundScript section's statements, checked and compiled by the checker C
export const checkedSs = (C: Checker) => (file: string, compile: Compile): Stmt[] => {
  const { compileCell, compileCellText, contextFromCheck, inputsIn } = C;
  const texts = ssCellTexts(file, C);
  const r = sectionCheck(file, C);
  const accepted = C.acceptedOf(r);
  const bad = [...r.module.map((e) => `[${e.rule}] ${e.msg}`), ...r.cells.filter((c) => !accepted.has(c.name)).map((c) => `${c.name}: ${c.status} ${c.errors.map((e) => `[${e.rule}] ${e.msg}`).join("; ")}`)];
  if (bad.length) throw new Error(`${file}: the checker does not accept every cell: ${bad.join(" | ")}`);
  // a section of the runtime module takes the runtime cells as its own cells
  const ctx = { ...contextFromCheck(r), inputs: inputsIn(SS_HOME[file] === RUNTIME), module: SS_HOME[file] };
  const shape = (vs: { name: string | null; inputs: string[]; definition: string }[]) => JSON.stringify(vs.map((v) => [v.name, v.inputs, v.definition]));
  return texts.map((t) => {
    const text = compileCellText(t, false, ctx);
    const vs = compile(text).map((v) => ({ name: v._name ?? null, inputs: v._inputs ?? [], definition: String(v._definition) }));
    if (shape(vs) !== shape(compileCell(t, false, ctx))) throw new Error(`${file}: the standard compile of ${t.slice(0, 60)} differs from compileCell`);
    if (vs.length !== 1 || !vs[0].name) throw new Error(`${file}: ${t.slice(0, 60)} is not one named variable`);
    return { file, names: [vs[0].name], isLet: false, kind: "ss", text, comment: "", exported: true, inputs: vs[0].inputs };
  });
};
function statements(file: string, compile: Compile, K: Kit): Stmt[] {
  if (SS_FILES.has(file)) return K.ss(file, compile);
  const src = readFileSync(join(LITE, file), "utf8");
  const P = parse(src);
  const out: Stmt[] = [];
  const at = headerEnd(src);
  for (const s of P.program.body as Node[]) {
    if (s.type === "ImportDeclaration") {
      if (s.importKind === "type") continue;
      const from = s.source.value as string;
      for (const sp of s.specifiers) {
        if (sp.importKind === "type") continue;
        if (from.startsWith(".")) {
          if (sp.type !== "ImportSpecifier" || sp.imported.name !== sp.local.name) throw new Error(`${file}: import ${src.slice(sp.start, sp.end)} from ${from} is aliased or a namespace; cells need the plain name`);
        } else {
          const t = THIRD_PARTY[from];
          const ok = t && (sp.type === "ImportNamespaceSpecifier" ? sp.local.name === t.namespace : sp.type === "ImportSpecifier" && sp.imported.name === sp.local.name && t.names?.includes(sp.local.name));
          if (!ok) throw new Error(`${file}: import ${src.slice(sp.start, sp.end)} from ${from} is not provided by the parser cells`);
        }
      }
      continue;
    }
    if (s.type === "ExportAllDeclaration" || (s.type === "ExportNamedDeclaration" && !s.declaration)) continue;
    const exported = s.type === "ExportNamedDeclaration";
    const d: Node = exported ? s.declaration : s;
    if (isTs(d)) continue;
    let names: string[], kind: Stmt["kind"];
    if (d.type === "FunctionDeclaration") { names = [d.id.name]; kind = "function"; }
    else if (d.type === "ClassDeclaration") { names = [d.id.name]; kind = "class"; }
    else if (d.type === "VariableDeclaration") {
      kind = "const";
      names = [];
      const walk = (p: Node) => {
        if (p.type === "Identifier") names.push(p.name);
        else if (p.type === "ObjectPattern") p.properties.forEach((x: Node) => walk(x.type === "RestElement" ? x.argument : x.value));
        else if (p.type === "ArrayPattern") p.elements.forEach((x: Node | null) => x && walk(x.type === "RestElement" ? x.argument : x));
        else if (p.type === "AssignmentPattern") walk(p.left);
        else throw new Error(`${file}: pattern ${p.type}`);
      };
      d.declarations.forEach((x: Node) => walk(x.id));
    } else throw new Error(`${file}: top-level ${d.type} at line ${P.line(d.start)} is not a declaration`);
    // the comments directly above a declaration are its own; a blank line ends them, and a comment
    // separated from every declaration by a blank line is left out
    // a comment after code on its line belongs to that code
    const lead = P.leading(s).filter((c) => c.start >= at && !src.slice(src.lastIndexOf("\n", c.start - 1) + 1, c.start).trim());
    let k = lead.length;
    for (let next = s.start; k > 0 && !/\n[ \t]*\n/.test(src.slice(lead[k - 1].end, next)); next = lead[--k].start);
    const comment = lead.slice(k).map((c) => src.slice(c.start, c.end)).join("\n");
    // stage 6: a vouch mark (/** pure */ first) above const a = 1, b = 2 vouches for each of its cells
    const marked = lead.length > k && src.slice(lead[k].start, lead[k].end) === "/** pure */";
    const vouch = marked || VOUCHED_FILES.has(file);
    // const a = 1, b = 2 is one cell per name
    const parts = d.type === "VariableDeclaration" && d.kind === "const" && d.declarations.length > 1 && d.declarations.every((x: Node) => x.id.type === "Identifier")
      ? d.declarations.map((x: Node) => ({ names: [x.id.name], ts: `const ${src.slice(x.start, x.end)};` }))
      : [{ names, ts: src.slice(d.start, d.end) }];
    parts.forEach((p: { names: string[]; ts: string }, i: number) => {
      const text = K.erase(p.ts);
      try { acorn.parse(text, { ecmaVersion: "latest", sourceType: "module" }); } catch (e) { throw new Error(`${file}: ${p.names.join(", ")} still has TypeScript after erase: ${(e as Error).message}`); }
      out.push({ file, names: p.names, isLet: d.type === "VariableDeclaration" && d.kind !== "const", kind, text, comment: i ? (vouch ? "/** pure */" : "") : vouch && !marked ? ["/** pure */", comment].filter(Boolean).join("\n") : comment, exported, inputs: freeNames(text, compile) });
    });
  }
  return out;
}

// the free names of a statement, as the Observable compiler finds them (names it declares are bound
// in a block). The compiler refuses an assignment to a free name; such a name is bound with a let and counted.
function freeNames(text: string, compile: Compile): string[] {
  const assigned: string[] = [];
  for (;;) {
    const v = compile(`_ = {\n${assigned.map((n) => `let ${n};\n`).join("")}${text}\nreturn null;\n}`)[0];
    const err = /Assignment to constant variable ([\w$]+)/.exec(String(v._definition));
    if (err) { assigned.push(err[1]); continue; }
    if (!v._name) throw new Error(`no free names for ${text.slice(0, 80)}: ${String(v._definition).slice(0, 200)}`);
    return [...(v._inputs ?? []), ...assigned];
  }
}

// text for an md template: backslash, backtick and ${ escaped, < as an entity
const mdText = (t: string) => t.replace(/[\\`]|\$\{/g, (x) => "\\" + x).replace(/</g, "&lt;");
const indent = (t: string) => t.split("\n").map((l) => (l ? "  " + l : l)).join("\n");
// a comment kept inside a definition: the Observable compiler copies the text of a body, not what precedes it
function withComment(text: string, comment: string): string {
  if (!comment) return text;
  const body = (acorn.parse(text, { ecmaVersion: "latest", sourceType: "module" }) as any).body[0].body.start;
  return text.slice(0, body + 1) + "\n" + indent(comment) + text.slice(body + 1);
}

// the value names a file exports, read from its tree (export * followed): the keys of ss are entry.ts's
export function exportedNames(file: string): string[] {
  const P = parse(readFileSync(file, "utf8"));
  const out: string[] = [];
  for (const s of P.program.body as Node[]) {
    if (s.exportKind === "type") continue;
    if (s.type === "ExportAllDeclaration") { if (s.exported) out.push(s.exported.name); else out.push(...exportedNames(resolve(dirname(file), s.source.value))); continue; }
    if (s.type !== "ExportNamedDeclaration") continue;
    const d: Node | null = s.declaration;
    if (d === null) { for (const sp of s.specifiers) if (sp.exportKind !== "type") out.push(sp.exported.name); continue; }
    if (isTs(d) || d.declare) continue;
    if (d.type === "VariableDeclaration") for (const x of d.declarations) patternNames(x.id, out);
    else out.push(d.id.name);
  }
  return [...new Set(out)];
}
const patternNames = (p: Node, out: string[]): void => {
  if (p.type === "Identifier") out.push(p.name);
  else if (p.type === "ObjectPattern") p.properties.forEach((x: Node) => patternNames(x.type === "RestElement" ? x.argument : x.value, out));
  else if (p.type === "ArrayPattern") p.elements.forEach((x: Node | null) => x && patternNames(x.type === "RestElement" ? x.argument : x, out));
  else if (p.type === "AssignmentPattern") patternNames(p.left, out);
  else throw new Error(`pattern ${p.type}`);
};
export const entryKeys = (): string[] => exportedNames(ENTRY).filter((k) => k !== "default").sort();

export type Generated = { runtime: string[]; checker: string[]; workers: string[]; bun: string[]; stats: Record<string, unknown> };

// the files whose declarations become cells
export const CELL_FILES = [...RUNTIME_FILES, SPLIT, ...CHECKER_FILES];
export function generate(compile: Compile, ssKeys: string[], K: Kit): Generated {
  const { syntaxStub, INPUTS } = K;
  // the inputs compiled SoundScript cells take for runtime cells (ss_freeze ...), each to the runtime cell it imports
  const RUNTIME_INPUTS = new Map(K.RUNTIME_CELLS.map((n) => [INPUTS[n], n]));
  const files = CELL_FILES;
  const want = reachable(), have = [...files, ...BOOTSTRAP].sort();
  if (JSON.stringify(want) !== JSON.stringify(have)) throw new Error(`entry.ts reaches ${JSON.stringify(want)}; ts-cells.ts lists ${JSON.stringify(have)}`);
  const stmts = files.flatMap((f) => statements(f, compile, K));
  const owner = new Map<string, Stmt>();
  for (const s of stmts) for (const n of s.names) {
    if (owner.has(n)) throw new Error(`${n} is declared in ${owner.get(n)!.file} and ${s.file}; names must be unique across the files`);
    owner.set(n, s);
  }
  for (const n of [...Object.values(THIRD_PARTY).flatMap((t) => [t.namespace, ...(t.names ?? [])]), "parser_lib", "soundscript"]) if (n && owner.has(n)) throw new Error(`${n} is a generated cell's name`);
  const depsOf = (s: Stmt) => s.inputs.filter((n) => owner.has(n)).map((n) => owner.get(n)!);
  // union: a let with every statement that names it
  const parent = new Map(stmts.map((s) => [s, s]));
  const find = (s: Stmt): Stmt => (parent.get(s) === s ? s : find(parent.get(s)!));
  const union = (a: Stmt, b: Stmt) => parent.set(find(a), find(b));
  for (const s of stmts) for (const d of depsOf(s)) if (d.isLet) union(s, d);
  // then strongly connected components (Tarjan) over the unions
  const unit = (s: Stmt) => find(s);
  const units = [...new Set(stmts.map(unit))];
  const members = new Map(units.map((u) => [u, stmts.filter((s) => unit(s) === u)]));
  const edges = new Map(units.map((u) => [u, new Set(members.get(u)!.flatMap(depsOf).map(unit))]));
  let idx = 0;
  const ix = new Map<Stmt, number>(), low = new Map<Stmt, number>(), stack: Stmt[] = [], on = new Set<Stmt>(), sccs: Stmt[][] = [];
  const sc = (v: Stmt) => {
    ix.set(v, idx); low.set(v, idx++); stack.push(v); on.add(v);
    for (const w of edges.get(v)!) {
      if (!ix.has(w)) { sc(w); low.set(v, Math.min(low.get(v)!, low.get(w)!)); }
      else if (on.has(w)) low.set(v, Math.min(low.get(v)!, ix.get(w)!));
    }
    if (low.get(v) === ix.get(v)) { const c: Stmt[] = []; let w: Stmt; do { w = stack.pop()!; on.delete(w); c.push(w); } while (w !== v); sccs.push(c); }
  };
  units.forEach((u) => !ix.has(u) && sc(u));
  const groupOf = new Map<Stmt, Group>();
  const groups: Group[] = sccs.map((c) => {
    const ss = c.flatMap((u) => members.get(u)!).sort((a, b) => stmts.indexOf(a) - stmts.indexOf(b));
    const g: Group = { file: ss[0].file, stmts: ss, deps: new Set(), name: "" };
    ss.forEach((s) => groupOf.set(s, g));
    return g;
  }).sort((a, b) => stmts.indexOf(a.stmts[0]) - stmts.indexOf(b.stmts[0]));
  for (const g of groups) for (const s of g.stmts) for (const d of depsOf(s)) if (groupOf.get(d) !== g) g.deps.add(groupOf.get(d)!);
  // module placement. The test cells' inputs and the soundscript object's names are the roots; a
  // declaration neither reaches is left out. A declaration goes to the runtime module when a runtime test
  // or a name soundscript takes from the runtime's files reaches it, and to the checker otherwise.
  const reachesParser = new Map<Group, boolean>();
  const reaches = (g: Group): boolean => {
    if (!reachesParser.has(g)) { reachesParser.set(g, false); reachesParser.set(g, g.stmts.some((s) => s.inputs.some((n) => n === "acorn" || n === "tsPlugin")) || [...g.deps].some(reaches)); }
    return reachesParser.get(g)!;
  };
  const tests = { [RUNTIME]: testCells(RUNTIME_TESTS, compile, syntaxStub), [CHECKER]: testCells(CHECKER_TESTS, compile, syntaxStub) };
  const rootsOf = (names: string[]) => names.filter((n) => owner.has(n)).map((n) => groupOf.get(owner.get(n)!)!);
  const closure = (start: Group[]) => {
    const seen = new Set<Group>();
    const go = (g: Group) => { if (!seen.has(g)) { seen.add(g); g.deps.forEach(go); } };
    start.forEach(go);
    return seen;
  };
  const runtimeSide = (g: Group) => (RUNTIME_FILES.includes(g.file) || g.file === SPLIT) && !reaches(g);
  const inRuntime = closure([...rootsOf(ssKeys).filter(runtimeSide), ...rootsOf(tests[RUNTIME].inputs), ...rootsOf(RUNTIME_ROOTS)]);
  // a SoundScript section is kept whole: the notebook checks its cells against its type declarations
  const kept = closure([...rootsOf(ssKeys), ...rootsOf(CHECKER_ROOTS), ...rootsOf(tests[CHECKER].inputs), ...inRuntime, ...groups.filter((g) => SS_FILES.has(g.file) && SS_HOME[g.file] !== WORKERS)]);
  for (const g of kept) g.module = inRuntime.has(g) || SS_HOME[g.file] === RUNTIME ? RUNTIME : CHECKER;
  for (const g of closure([...rootsOf(WORKERS_ROOTS), ...groups.filter((g) => SS_HOME[g.file] === WORKERS)])) if (!kept.has(g)) { g.module = WORKERS; kept.add(g); }
  for (const g of groups) if (SS_HOME[g.file] === WORKERS && g.module !== WORKERS) throw new Error(`${g.stmts[0].names[0]} of ${g.file} is taken by the ${g.module} module; the add-on's cells stay in the add-on`);
  const dropped = groups.filter((g) => !kept.has(g));
  for (const g of kept) if (g.module === RUNTIME) {
    if (CHECKER_FILES.includes(g.file)) throw new Error(`runtime cell ${g.stmts[0].names[0]} is declared in the checker's ${g.file}`);
    if (reaches(g)) throw new Error(`runtime cell ${g.stmts[0].names[0]} reaches the parser`);
  }
  for (const g of kept) if (g.module === RUNTIME) for (const d of g.deps) if (d.module !== RUNTIME) throw new Error(`runtime cell ${g.stmts[0].names[0]} takes checker cell ${d.stmts[0].names[0]}`);
  // names other cells take, plus every exported name
  const cells = { [RUNTIME]: [] as string[], [CHECKER]: [] as string[], [WORKERS]: [] as string[], [BUN]: [] as string[] };
  const lineKey = (m: string) => (m === RUNTIME ? "runtime" : m === CHECKER ? "checker" : "workers");
  const shapes = { single: 0, block: 0, ss: 0, groups: [] as string[][] };
  let lastFile = "";
  const emit = (g: Group, src: string) => {
    const r = compile(src);
    if (!r.length || r.some((v) => syntaxStub(String(v._definition)) !== null)) throw new Error(`does not compile: ${String(r[0]?._definition).slice(0, 200)}`);
    cells[g.module!].push(src);
  };
  const emitGroup = (g: Group) => {
    const names = g.stmts.flatMap((s) => s.names);
    const single = g.stmts.length === 1 && names.length === 1 ? g.stmts[0] : null;
    if (single?.kind === "ss") { emit(g, single.text); shapes.ss++; return; }
    if (single) {
      const n = names[0];
      const decl: any = acorn.parse(single.text, { ecmaVersion: "latest", sourceType: "module" }).body[0];
      const x = decl.type === "VariableDeclaration" ? decl.declarations[0].init : null;
      const init = x ? single.text.slice(x.start, x.end) : single.text;
      // an object literal is parenthesised, or it reads as a block
      const plain = single.kind === "const" ? `${n} = ${init.startsWith("{") ? `(${init})` : init}` : withComment(single.text, single.comment);
      const selfRef = (compile(plain)[0]._inputs ?? []).includes(n);
      if (single.kind !== "const" && !selfRef) { emit(g, plain); shapes.single++; return; }
      if (single.kind === "const" && !selfRef && !single.comment) { emit(g, plain); shapes.single++; return; }
      emit(g, `${n} = {\n${indent([single.comment, single.text].filter(Boolean).join("\n"))}\n  return ${n};\n}`);
      shapes.block++;
      return;
    }
    // one block cell, named after the first name it gives out
    // the names a cell outside the group takes, or that a file exports; a let is never one
    const out = names.filter((n) => ssKeys.includes(n) || g.stmts.find((s) => s.names.includes(n))!.exported || [...tests[RUNTIME].inputs, ...tests[CHECKER].inputs].includes(n) || stmts.some((s) => !g.stmts.includes(s) && (kept.has(groupOf.get(s)!) || groupOf.get(s)!.module === BUN) && s.inputs.includes(n)));
    for (const n of out) if (g.stmts.find((s) => s.names.includes(n))!.isLet) throw new Error(`${n} is a let that a cell outside its group takes`);
    g.name = (out[0] ?? names[0]) + "_cells";
    if (owner.has(g.name)) throw new Error(`group name ${g.name} is taken`);
    const body = g.stmts.map((s) => [s.comment, s.text].filter(Boolean).join("\n")).join("\n");
    emit(g, `${g.name} = {\n${indent(body)}\n  return { ${out.join(", ")} };\n}`);
    // stage 6: a group whose statements are all vouched for gives out its names vouched for too
    const pure = g.stmts.every((s) => s.comment.startsWith("/** pure */"));
    for (const n of out) emit(g, pure ? `${n} = {\n  /** pure */\n  return ${g.name}.${n};\n}` : `${n} = ${g.name}.${n}`);
    shapes.groups.push(names);
  };
  for (const g of groups) {
    if (!kept.has(g)) continue;
    const key = SECTION_OF[g.file] ?? g.file;
    if (key !== lastFile) {
      lastFile = key;
      for (const m of [RUNTIME, CHECKER, WORKERS]) {
        if (!groups.some((x) => (SECTION_OF[x.file] ?? x.file) === key && x.module === m && kept.has(x))) continue;
        const sec = SECTIONS[key], line = sec?.[lineKey(m)];
        if (!sec || !line) throw new Error(`SECTIONS has no ${lineKey(m)} sentence for ${key}, which gives that module cells`);
        cells[m].push(`md\`## ${m === CHECKER ? sec.checkerTitle ?? sec.title : sec.title}\n\n${mdText(line)}\``);
      }
    }
    emitGroup(g);
  }
  // a dropped declaration taking a kept group's name the group does not give out has no cell to take
  // (the page's stats count the page's cells only)
  const pageShapes = structuredClone(shapes);
  for (const g of dropped) g.module = BUN;
  for (const g of dropped) emitGroup(g);
  Object.assign(shapes, pageShapes);
  for (const m of [RUNTIME, CHECKER]) if (tests[m].cells.length) cells[m].push(`md\`## Tests\n\n${mdText(TESTS_LINE[m])}\``, ...tests[m].cells);
  // inputs that are neither cells nor the parser's: globals, listed
  const known = new Set([...owner.keys(), ...groups.map((g) => g.name).filter(Boolean), ...tests[RUNTIME].names, ...tests[CHECKER].names, "acorn", "tsPlugin", "parser_lib", "codemirror", "md", "FileAttachment", "soundscript", ...RUNTIME_INPUTS.keys()]);
  const strays = new Set<string>();
  for (const m of [RUNTIME, CHECKER, WORKERS, BUN]) for (const src of cells[m]) for (const v of compile(src)) for (const i of v._inputs ?? []) if (!known.has(i)) strays.add(i);
  const unexpected = [...strays].filter((n) => !GLOBALS.has(n));
  if (unexpected.length) throw new Error(`generated cells take ${unexpected.join(", ")}, which no cell defines and GLOBALS does not list`);
  // cross-module imports: the checker module takes runtime cells
  const runtimeNames = new Set<string>();
  for (const src of cells[RUNTIME]) for (const v of compile(src)) if (v._name) runtimeNames.add(v._name);
  const strayTest = tests[RUNTIME].inputs.filter((n) => !runtimeNames.has(n) && !GLOBALS.has(n));
  if (strayTest.length) throw new Error(`${RUNTIME_TESTS} takes ${strayTest.join(", ")}, which the runtime module does not define`);
  const takes = new Set<string>();
  for (const src of [...cells[CHECKER]]) for (const v of compile(src)) for (const i of v._inputs ?? []) if (runtimeNames.has(i)) takes.add(i);
  const missing = ssKeys.filter((k) => !runtimeNames.has(k) && !cells[CHECKER].some((src) => compile(src).some((v) => v._name === k)));
  if (missing.length) throw new Error(`entry.ts exports ${missing.join(", ")}, which no generated cell defines`);
  for (const k of ssKeys) if (runtimeNames.has(k)) takes.add(k);
  // the runtime cells the checker's compiled cells take, imported under their inputs' names (freeze as ss_freeze). It
  // hosts SoundScript cells (its SoundScript section), so it imports rejected as ss_rejected, which the editor reads
  // as the mark of a module that holds them
  const aliased = new Set(cells[CHECKER].flatMap((src) => compile(src).flatMap((v) => (v._inputs ?? []).filter((i) => RUNTIME_INPUTS.has(i)))));
  if (stmts.some((s) => s.kind === "ss" && SS_HOME[s.file] === CHECKER)) aliased.add(INPUTS.rejected);
  const checker = [
    `md\`# SoundScript checker and compiler\n\nThe SoundScript checker, the compiler from a checked cell to runtime variables, and the editor support. \\\`soundscript\\\` is this module's object: the checker, the compiler and the editor support, with the runtime's names too. Compiled cells take the cells they use from \\\`@tomlarkworthy/soundscript-runtime\\\` instead, so they do not depend on this module. Examples are in \\\`@tomlarkworthy/soundscript-tutorial\\\`.\n\nThe build generates these cells from the TypeScript sources in \\\`tools/lang-experiment/lite/\\\`, so an edit made here is lost at the next build. The parser is the attachment \\\`acorn-typescript.js.gz\\\`.\``,
    ...PARSER_CELLS,
    `soundscript = ({ ${ssKeys.join(", ")} })`,
    ...cells[CHECKER],
    `import { ${[...[...takes].sort(), ...[...aliased].sort().map((i) => `${RUNTIME_INPUTS.get(i)} as ${i}`)].join(", ")} } from "${RUNTIME}"`,
  ];
  const runtime = [
    `md\`# SoundScript runtime\n\nWhat compiled SoundScript cells call: state cells, actions and the write queue, events and listeners, the JSX renderer, and the checks on values from cells in other languages. This module imports nothing. Examples are in \\\`@tomlarkworthy/soundscript-tutorial\\\`.\n\nThe build generates these cells from \\\`tools/lang-experiment/prelude.runtime.ts\\\` and the TypeScript sources in \\\`tools/lang-experiment/lite/\\\`, so an edit made here is lost at the next build.\``,
    ...cells[RUNTIME],
  ];
  // the add-on takes the cells it needs from the other two modules; nothing takes a cell of it but the module that imports ss_pool
  const namesOf = (m: string) => new Set(cells[m].flatMap((src) => compile(src).map((v) => v._name).filter((n): n is string => !!n)));
  const checkerNames = namesOf(CHECKER);
  const workersTakes = [...new Set(cells[WORKERS].flatMap((src) => compile(src).flatMap((v) => v._inputs ?? [])))].sort();
  const workersNames = namesOf(WORKERS);
  for (const m of [RUNTIME, CHECKER]) for (const src of cells[m]) for (const v of compile(src)) for (const i of v._inputs ?? []) if (workersNames.has(i)) throw new Error(`${m} cell ${v._name} takes the add-on's ${i}`);
  // it hosts SoundScript cells, so it imports rejected as ss_rejected, as the checker module does
  const hostsSs = stmts.some((s) => s.kind === "ss" && SS_HOME[s.file] === WORKERS);
  const fromModule = (names: Set<string>, m: string) => { const xs = [...workersTakes.filter((n) => names.has(n)), ...(m === RUNTIME ? workersTakes.filter((i) => RUNTIME_INPUTS.has(i) && i !== INPUTS.rejected).map((i) => `${RUNTIME_INPUTS.get(i)} as ${i}`) : []), ...(m === RUNTIME && hostsSs ? [`rejected as ${INPUTS.rejected}`] : [])]; return xs.length ? [`import { ${xs.join(", ")} } from "${m}"`] : []; };
  const workers = [
    `md\`# SoundScript workers\n\nA worker pool for \\\`compile\\\`. A module whose cells take \\\`pool\\\` imports \\\`ss_pool\\\` from here; a notebook that does not import it starts no worker.\n\nThe build generates these cells from \\\`tools/lang-experiment/lite/browser/workers.ts\\\` and \\\`tools/lang-experiment/lite/pool.ss.ts\\\`, so an edit made here is lost at the next build.\``,
    "ss_pool = pagePool()",
    ...cells[WORKERS],
    ...fromModule(runtimeNames, RUNTIME), ...fromModule(checkerNames, CHECKER),
  ];
  // the bun module takes what it needs from the other three; no page module takes from it
  const bunNames = namesOf(BUN);
  for (const m of [RUNTIME, CHECKER, WORKERS]) for (const src of cells[m]) for (const v of compile(src)) for (const i of v._inputs ?? []) if (bunNames.has(i)) throw new Error(`${m} cell ${v._name} takes the bun module's ${i}`);
  const bunTakes = [...new Set(cells[BUN].flatMap((src) => compile(src).flatMap((v) => v._inputs ?? [])))].filter((n) => !bunNames.has(n)).sort();
  const homeOf = (n: string) => (runtimeNames.has(n) ? RUNTIME : checkerNames.has(n) ? CHECKER : workersNames.has(n) ? WORKERS : RUNTIME_INPUTS.has(n) ? RUNTIME : ["acorn", "tsPlugin", "codemirror"].includes(n) ? CHECKER : null);
  const unhomed = bunTakes.filter((n) => !homeOf(n) && !GLOBALS.has(n));
  if (unhomed.length) throw new Error(`the bun module takes ${unhomed.join(", ")}, which no module gives out`);
  const bun = [RUNTIME, CHECKER, WORKERS].flatMap((m) => {
    const xs = bunTakes.filter((n) => homeOf(n) === m).map((n) => (RUNTIME_INPUTS.has(n) && !runtimeNames.has(n) ? `${RUNTIME_INPUTS.get(n)} as ${n}` : n));
    return xs.length ? [`import { ${xs.join(", ")} } from "${m}"`] : [];
  }).concat(cells[BUN]);
  return {
    runtime, checker, workers, bun,
    stats: { statements: stmts.length, dropped: dropped.flatMap((g) => g.stmts.flatMap((s) => s.names)), tests: { runtime: tests[RUNTIME].names, checker: tests[CHECKER].names }, singleCells: shapes.single, blockCells: shapes.block, soundScriptCells: shapes.ss, groups: shapes.groups, globals: [...strays].sort(), runtimeCells: runtime.length, checkerCells: checker.length, workersCells: workers.length, workersImports: workersTakes.filter((n) => runtimeNames.has(n) || checkerNames.has(n)), imported: takes.size },
  };
}
