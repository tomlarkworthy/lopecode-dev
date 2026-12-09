// GENERATED from the corpus by tools/mermaid-lens/extract.mjs -- do not hand-edit.
// Every mermaid`...` template in the seven named lopebooks notebooks, de-duplicated.
// None of the extracted sources contain `${...}` template holes, and none contain \n
// escapes (the compiled cells store real newlines), so no unescaping was needed.

export const FIXTURES = [
  {
    name: "stateDiagram_observable_substrate",
    kind: "not-flowchart",
    hasHole: false,
    sources: ["@tomlarkworthy_lopecode-tour.html","@tomlarkworthy_lopecode-substrate-2026.html","@tomlarkworthy_observable-notes.html"],
    src: "\nstateDiagram-v2\n\nobservablehq.com --> user\nuser --> cell: <a href=\"https#colon;//observablehq.com/@tmcw/codemirror-inside-of-observable\">codemirror</a>\n\nuser --> FileAttachment: upload\ncell --> user: <a href=\"https#colon;//observablehq.com/blog/bringing-the-typescript-language-server-to-observable\">LSP</a>\n\ncell --> user: <a href=\"https#colon;//github.com/observablehq/lezer\">highlight</a>\nstate ___.static.observableusercontent.com {\ncell --> variable: <a href=\"https#colon;//github.com/observablehq/parser\">parse</a> + compile\nvariable --> cell:  <a href=\"observablejs-toolchain\">decompile</a>\ncell --> module: <a href=\"https#colon;//github.com/observablehq/runtime?tab=readme-ov-file#moduleimportname-alias-from\">import _ from _</a>\nvariable --> main_module: <a href=\"https#colon;//github.com/observablehq/runtime?tab=readme-ov-file#modulevariableobserver\">define</a>\n\nFileAttachment --> stdlib: <a href=\"https#colon;//github.com/observablehq/stdlib/blob/main/src/fileAttachment.js\"> part of </a>\nmodule --> runtime: <a href=\"https#colon;//github.com/observablehq/runtime?tab=readme-ov-file#runtimemoduledefine-observer\">defines</a>\nstate static {\n\n  main_module --> runtime\nruntime --> main_module: <a href=\"https#colon;//observablehq.com/@mootari/access-runtime\">access-runtime</a>\n\n  stdlib --> runtime\n  runtime --> inspector\n}\n  inspector --> DOM: <a href=\"https#colon;//github.com/observablehq/inspector\">inspect</a>\n\n}\n\nDOM --> observablehq.com: iframe\n"
  },
  {
    name: "graph_td_tour",
    kind: "flowchart",
    hasHole: false,
    sources: ["@tomlarkworthy_lopecode-tour.html","@tomlarkworthy_lopecode-substrate-2026.html","@tomlarkworthy_micro-kernel-design.html","@tomlarkworthy_observable-notes.html"],
    src: "graph TD\nA-->D\nA-->C\nB-->D[\"D 🕣\"]\nC-->E\nD-->E\n"
  },
  {
    name: "flowchart_td_robocoop3",
    kind: "flowchart",
    hasHole: false,
    sources: ["@tomlarkworthy_robocoop3-training.html"],
    src: "flowchart TD\n    Start([Prompt])\n    End([End])\n    Start --> Pick[LLM call]\n    Pick -- \"function_call\" --> Type{Tool type?}\n\n    Type -- \"Lifecycle tool\" --> Human\n    \n    Human --> End\n    Human --> Respond\n\n    Type -- \"Task tool\" --> Respond\n\n    Respond -- \"function_output\" --> Pick\n\n\n    \n"
  },
  {
    name: "sequence_sticky_roundtrip",
    kind: "not-flowchart",
    hasHole: false,
    sources: ["tomlarkworthy_lopecode-newsletter-002.html","@tomlarkworthy_lopecode-live-2026.html"],
    src: "sequenceDiagram\n  actor U as author\n  participant E as editor-5\n  participant T as observablejs-toolchain\n  participant R as observable-runtime-v6\n  participant S as sticky\n  U->>E: types sticky(Inputs.range(...), 50)\n  E->>T: compile (high → low)\n  T->>R: define(function _dial(sticky, Inputs) { … 50 … })\n  U->>S: drags the slider to 83\n  S->>R: toString() ⇒ function _dial(sticky, Inputs) { … 50 … }\n  Note over S: acorn patches the slot\n  S->>R: swaps in function _dial(sticky, Inputs) { … 83 … } — silent, no recompute\n  U->>E: opens the cell\n  E->>R: toString() ⇒ function _dial(sticky, Inputs) { … 83 … }\n  E->>T: decompile (low → high)\n  T-->>E: sticky(Inputs.range(...), 83)\n  E-->>U: shows sticky(Inputs.range(...), 83)"
  }
];

export const FLOWCHARTS = FIXTURES.filter((f) => f.kind === "flowchart");
