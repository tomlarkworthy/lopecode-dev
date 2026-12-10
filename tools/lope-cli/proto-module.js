const _target = function _target(argv){return(
argv[0]
)};
const _moduleName = function _moduleName(argv){return(
argv[1]
)};
const _targetCells = async function _targetCells(target,moduleName,lopeHost)
{
  const define = await lopeHost.importFrom(target, moduleName);
  const cells = [];
  const rec = {
    define(...a) {
      const [name, deps, fn] = a.length === 3 ? a : a.length === 2 ? (typeof a[0] === "string" ? [a[0], [], a[1]] : [null, ...a]) : [null, [], a[0]];
      if (typeof fn === "function" && !(deps || []).includes("@variable") && !String(name).startsWith("module ")) cells.push({ name, fn });
      return rec;
    },
    import() { return rec; }
  };
  const mod = { variable: () => rec, define: (...a) => rec.define(...a), builtin() {}, import() { return rec; } };
  define({ module: () => mod, fileAttachments: () => () => null }, () => null);
  return cells;
};
const _rows = function _rows(targetCells,parseAst,loc,cyclomatic,halstead){return(
targetCells
  .map(({ name, fn }) => {
    const ast = parseAst(fn);
    return { name: name ?? "(anonymous)", loc: loc(fn.toString()), cyclomatic: cyclomatic(ast), volume: Math.round(halstead(ast).volume) };
  })
  .sort((a, b) => b.cyclomatic - a.cyclomatic || b.loc - a.loc || b.volume - a.volume || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
)};
const _main = function _main(moduleName,rows){return(
[`${moduleName}: ${rows.length} cells`, "  cc  loc    vol  cell",
 ...rows.map(r => `${String(r.cyclomatic).padStart(4)} ${String(r.loc).padStart(4)} ${String(r.volume).padStart(6)}  ${r.name}`)].join("\n")
)};

export default function define(runtime, observer) {
  const main = runtime.module();
  const $def = (pid, name, deps, fn) => {
    main.variable(observer(name)).define(name, deps, fn).pid = pid;
  };
  main.define("module @tomlarkworthy/code-metrics", async () => runtime.module((await import("/@tomlarkworthy/code-metrics.js?v=4")).default));
  $def("_target", "target", ["argv"], _target);
  $def("_moduleName", "moduleName", ["argv"], _moduleName);
  $def("_targetCells", "targetCells", ["target","moduleName","lopeHost"], _targetCells);
  $def("_rows", "rows", ["targetCells","parseAst","loc","cyclomatic","halstead"], _rows);
  $def("_main", "main", ["moduleName","rows"], _main);
  main.define("parseAst", ["module @tomlarkworthy/code-metrics", "@variable"], (_, v) => v.import("parseAst", _));
  main.define("loc", ["module @tomlarkworthy/code-metrics", "@variable"], (_, v) => v.import("loc", _));
  main.define("cyclomatic", ["module @tomlarkworthy/code-metrics", "@variable"], (_, v) => v.import("cyclomatic", _));
  main.define("halstead", ["module @tomlarkworthy/code-metrics", "@variable"], (_, v) => v.import("halstead", _));
  return main;
}
