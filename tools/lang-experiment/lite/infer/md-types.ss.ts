// The data of the module check port (lite/core.ts checkSources as cells, prefix md): what the entry is given, the
// module's working tables, and the result. Checked with the ix and ow sections and the sections they take.

// a problem as checkSources reports it: a rule, a line and the message
export type MdErr = { readonly rule: string; readonly line: number; readonly msg: string };
export type MdStatus = "ok" | "rejected" | "unsupported" | "blocked";
// what the registry glue hands back: a report of onErr (rule) or onUnsup (rule "unsupported"), with its line
export type MdReport = { readonly rule: string; readonly line: number; readonly msg: string };
export type MdForeignValue = { readonly name: string; readonly marker: string | null; readonly line: number; readonly t: Ty };
export type MdForeign = { readonly reports: MdReport[]; readonly rest: { readonly kind: string; readonly line: number }[]; readonly values: MdForeignValue[] };
export type MdCompiled = { readonly res: IxCompile; readonly out: IxDiag[] };
// one cell's registry (ix-types IxReg), and the same with core.ts's compile hook, whose reports the glue puts back in
// the registry's report buffer
export type MdEngineTyped = { readonly t: Ty; readonly out: IxDiag[] };
export type MdCellReg = { readonly ix: IxReg; readonly withHook: (hook: (e: AstNode, options: Ty | null) => MdCompiled, engine: (q: IxEngineAsk) => MdEngineTyped) => IxReg };
// the registry as the module check calls it (core.ts). loadUser reads the declarations from the tree the check parsed;
// cell takes the start of the cell's function, so the glue knows which cell a report or a gap belongs to
export type MdReg = {
  readonly builtin: Set<string>;
  readonly loadForeign: (text: string) => MdForeign;
  readonly loadUser: (ast: Ast, jsx: boolean, clash: number[]) => MdReport[];
  readonly cell: (at: number) => MdCellReg;
  // an annotation converted with nothing reported or kept, an alias expanded once (core.ts shellFn)
  readonly peekType: (n: AstNode) => Ty;
  // incr2 (D1): every user type declaration converted once, after loadUser; what that reports, at the declarations
  readonly declDiags: () => IxDiag[];
  readonly ops: RegOps;
  readonly globals: { name: string; t: Ty; kind: IxKind }[];
  readonly allowed: Set<string>;
  // CAPABILITIES' names and types
  readonly capabilities: Map<string, string>;
  // t1 (2026-11-24): Object.prototype's own names, read when the checker loads (core.ts PROTO_MEMBERS); the names a
  // compiled cell takes from outside the module by name, a capability or a global (core.ts RESERVED_INPUTS)
  readonly proto: Set<string>;
  readonly inputs: Set<string>;
};
// mod (engines): the outside entry named by a module's name, the record of that module (a cell name never has one)
export type MdOutside = { readonly name: string; readonly view: boolean; readonly imp?: ImportedCell | null; readonly mod?: ModuleRecord | null };
export type MdSources = {
  readonly cells: string; readonly tsx: boolean; readonly foreign: string | null; readonly shell: string | null;
  readonly name: string | null; readonly outside: MdOutside[]; readonly probe: IxProbeAsk | null;
  // d1 (2026-11-24): the prelude names a compiled cell of this module binds from the runtime module (none in it)
  readonly bound: string[];
  // incr2: each cell's entry from an earlier check, by name (lite/core.ts runCheck; null: every cell is checked)
  readonly prior: MdMemo | null;
  // incr2 (D3): the cells' texts, which joined by a blank line are cells (each parsed alone, its parse kept by its text)
  readonly parts: string[] | null;
  // incr2 (D3): the parts' trees kept between checks (lite/stdlib/runtime.ts; null: none kept)
  readonly trees: PartTrees | null;
};
// imp: the parameter reads the variable of that name, the compiler's import of a cell of another module, as it is
export type MdBoundary = { readonly shape: TypeShape; readonly ref: boolean; readonly imp?: string };
export type MdCellRec = {
  readonly name: string; readonly status: MdStatus; readonly line: number; readonly errors: MdErr[]; readonly unsupported: MdErr[];
  readonly blockedBy: string[]; readonly value: string | null;
  // the problems the cell's Checker held (ch.diags, ch.unsup), with their spans
  readonly ch: IxDiag[]; readonly chUnsup: IxDiag[];
  // e1 (2026-11-23): the shapes of the cell's cast calls, in source order
  readonly casts: TypeShape[];
  // open part 6 (HO): for each index or length write in source order, whether the run time checks it
  readonly holes: boolean[];
  // y1 (2026-11-24): whether the cell's value type names a promise (md-value.ss.ts), once its value rules ran
  readonly promises?: boolean;
  // where the cell's function starts (the harness pairs the records with core.ts's Checkers by it)
  readonly at: number;
};
export type MdParamInfo = { readonly name: string; readonly refTyped: boolean; readonly eventsTyped: boolean; readonly boundary: MdBoundary | null };
// facts.ts CellInfo
export type MdInfo = {
  readonly name: string; readonly span: number[]; readonly params: MdParamInfo[]; readonly returnsRef: boolean;
  readonly generator: boolean; readonly compiles: IslandSpec[]; readonly casts: TypeShape[]; readonly holes: boolean[];
  // y1 (2026-11-24): the cell's value type names no promise, so the run time refuses one in it (null: not known)
  readonly strict: boolean | null;
};
// gap: what the port does not implement that this module met (its result is NOT COVERED)
export type MdResult = { readonly port: string; readonly file: string; readonly ok: boolean; readonly module: MdErr[]; readonly cells: MdCellRec[]; readonly facts: MdInfo[]; readonly gap: string | null; readonly probe: IxProbe | null; readonly entries: Map<string, MdEntry>;
  // cross-module types (2026-11-29): the module's type declarations, which a consumer of its cells loads, and each
  // cell's value type
  readonly decls: Map<string, MdDecl>; readonly values: Map<string, Ty | null>;
  // engines (stage 2): the cells whose value holds an Elem (DOM cells)
  readonly dom: Set<string> };

// a cell of the module: its name (a stand-in for a name declared again), function and statement
export type MdDef = { readonly name: string; readonly fn: FnNode; readonly stmt: AstNode };
// a name declared again: its stand-in, the name and where it was declared again
export type MdDup = { readonly ph: string; readonly name: string; readonly pos: number };
// what every cell's check reads of the module
export type MdCtx = {
  readonly R: MdReg; readonly src: string; readonly count: number; readonly line: (pos: number) => number;
  readonly defs: MdDef[]; readonly byName: Map<string, MdDef>; readonly cellNames: Set<string>; readonly shellNames: Set<string>;
  readonly foreign: Map<string, MdForeignValue>; readonly outside: Map<string, MdOutside>;
  // cross-module types: the texts the imported cells give each type declaration name
  readonly importTexts: Map<string, Set<string>>; readonly takenAsEvents: Set<string>; readonly probe: IxProbeAsk | null;
  readonly bound: string[];
  // incr2 (D1): the module's type declarations by name, each with what converting it reports
  readonly decls: Map<string, MdDecl>;
  // incr2: the entries of an earlier check (null: none, or a completion probe, which checks every cell)
  readonly prior: MdMemo | null;
};
// incr2 (D1): a type declaration: its statement's span, the names it holds, and what converting it reported
export type MdDecl = { readonly name: string; readonly start: number; readonly end: number; readonly text: string; readonly refs: Set<string>; readonly diags: IxDiag[] };
// incr2: one cell's check: its record before the declarations' problems are added, and what it met that the port lacks
export type MdCellRun = { readonly gap: string | null; readonly own: MdCellRec };
// incr2: what a cell's check writes to the tables, other than its record
export type MdWrites = {
  readonly value: Ty | null; readonly refInner: Ty | null; readonly eventsInner: Ty | null; readonly stateful: string | null; readonly fnFed: string | null;
  readonly listener: boolean; readonly boundaries: Map<string, MdBoundary> | null; readonly views: [string, { readonly ty: Ty; readonly cell: string }][];
};
// incr2 (r8): what a key reads of a cell's own text, kept in its entry and taken again while the text is the same: the
// text, the names it holds, whether it calls compile and, if so, its string literals; and the facts' returnsRef
export type MdText = { readonly text: string; readonly names: Set<string>; readonly calls: boolean; readonly strs: string[]; readonly ref: boolean };
// incr2: a cell's entry: its key, its record with each position and line relative to the cell's statement, its writes,
// its text facts (null in a stored memo); r8: the digest of all the module's declarations as its key was made (dg) and
// the declaration digests of the names its text holds then (gs), taken by a later check whose dg is the same
export type MdEntry = { readonly key: string; readonly own: MdCellRec; readonly w: MdWrites; readonly t: MdText | null; readonly dg: string; readonly gs: [string, string][] };
export type MdMemo = (name: string) => MdEntry | null;
// incr2: what every cell's key reads of the module that is made once per check
export type MdKeyCtx = { readonly settings: string; readonly dups: Set<string> };
// the tables core.ts's cell loop writes and later cells read
export type MdTables = {
  value: Map<string, Ty | null>; refInner: Map<string, Ty>; eventsInner: Map<string, Ty>; listeners: Set<string>;
  stateful: Map<string, string>; fnFed: Map<string, string>; boundaries: Map<string, Map<string, MdBoundary>>;
  viewTypes: Map<string, { readonly ty: Ty; readonly cell: string }>; out: Map<string, MdCellRec>; probe: IxProbe | null;
};
export type MdMod = Mut<MdTables>;
// one cell's problems as they are collected: errors written straight to the record, and the Checker's two lists
export type MdLogs = { errors: MdErr[]; ch: IxDiag[]; chUnsup: IxDiag[]; blockedBy: string[] };
export type MdL = Mut<MdLogs>;
