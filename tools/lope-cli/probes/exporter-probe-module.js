// Probe: which exporter-3 cells compute headlessly under core.js. main prints one line per cell.
const NAMES = ["streamingModuleOrder","lopemodule","lopebook","inlineModule","inlineGzipModule","escapeScriptTags","arrayBufferToBase64","es_module_shims","runtime_gz","inspector_gz","networking_script","agent_orientation","diskDataUrl","bootconfPrerenderLine","TRACE_MODULE"];
export default function define(runtime, observer) {
  const main = runtime.module();
  main.define("module @tomlarkworthy/exporter-3", async () => runtime.module((await import("/@tomlarkworthy/exporter-3.js?v=4")).default));
  for (const n of NAMES) main.define(n, ["module @tomlarkworthy/exporter-3", "@variable"], (_, v) => v.import(n, _));
  main.define("main", [], async () => {
    const ex = await runtime.module((await import("/@tomlarkworthy/exporter-3.js?v=4")).default);
    const out = [];
    for (const n of NAMES) {
      try {
        const v = await Promise.race([ex.value(n), new Promise((_, r) => setTimeout(() => r(new Error("timeout 5s")), 5000))]);
        out.push(`ok    ${n}: ${typeof v}${typeof v === "string" ? " " + v.length + " chars" : ""}`);
      } catch (e) { out.push(`FAIL  ${n}: ${String(e?.message ?? e).slice(0, 160)}`); }
    }
    return out.join("\n");
  });
  return main;
}
