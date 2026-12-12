---
scope: [local-development, in-notebook]
triggers:
  - "(^Bash |^|[;&|] )tools/lope +bundle( |$)"
---

# What Makes a Great Lopebook

A lopebook is a self-contained, single-file HTML notebook built on the Observable runtime. Great lopebooks are reliable, portable, and teach effectively. This guide defines the quality bar for notebooks included in the lopebooks collection.

## Core Requirements

### 1. Runs Offline

A lopebook must work without an internet connection. All JavaScript dependencies should be vendored as `<script type="lope-file">` embedded files, not loaded from CDNs at runtime.

**Do:**
- Vendor libraries as FileAttachments during export
- Use the importmap/bootloader for dependency resolution

**Don't:**
- Import from `cdn.skypack.dev`, `esm.sh`, `unpkg.com`, or other CDNs at runtime
- Depend on external API calls for core functionality (data fetching for demos is acceptable if it degrades gracefully)

### 2. Zero Cell Errors

When a lopebook is opened in a browser, there should be no red `observablehq--error` cells visible. Every cell that computes should succeed.

**Acceptable exceptions:**
- Cells that intentionally error for testing/demonstration purposes (clearly labelled)
- Cells that depend on user input that hasn't been provided yet (should show a prompt, not an error)

**Not acceptable:**
- Broken CDN imports (`Unable to resolve specifier`)
- Undefined variables from missing dependencies
- Null reference errors from DOM queries on elements that don't exist

### 3. Opens on the Correct Page

The notebook's default hash URL should land the user on the intended content. In a lopepage multi-module layout, the hash URL controls which modules are visible and how they're arranged.

**Check:**
- The default view shows the notebook's primary content, not infrastructure modules
- Navigation between sections works
- The layout is sensible at common viewport sizes

### 4. Small File Size

Lopebooks are single HTML files. Smaller is better — it means faster loads and less bandwidth.

| Size | Rating |
|------|--------|
| < 2 MB | Excellent |
| 2–5 MB | Good |
| 5–15 MB | Acceptable if content justifies it (e.g., embedded datasets, images) |
| 15–50 MB | Needs justification — consider whether large assets can be reduced |
| > 50 MB | Too large — must be trimmed |

**Tips for reducing size:**
- Remove unused modules via module-selection
- Compress or downsample embedded images/data
- Don't vendor libraries you don't use
- Check if a lighter alternative exists for heavy dependencies

## Content Quality

### 5. Clear Literate Explanations

Lopebooks are literate programs — the prose matters as much as the code. Each notebook should explain what it does and why.

**Good literate style:**
- Open with a concise summary of what the notebook does and who it's for
- Explain concepts before showing code that uses them
- Use markdown cells to narrate the flow, not just as section headers
- Name cells descriptively — `populationByYear` not `data2`

**Theme aware UI:**
- Uses theme variables or colors picked from @tomlarkworthy/themes

### 6. Progressive Disclosure

Don't overwhelm the reader. Reveal complexity gradually.

**Structure content so that:**
- The first thing visible is the most important — the result, the demo, the key insight
- Implementation details come after the high-level explanation
- Advanced configuration and edge cases are deeper in the notebook
- Infrastructure modules (testing, exporter, etc.) are collapsed or in secondary panels

### 6b. A Feature Notebook Is Written for Its User

A notebook that ships a feature (a widget, a library, a service client) is read by someone who wants
to use it. Its order, as `@tomlarkworthy/npm-stage` has it (lopebooks a48ed6a7):

1. The title, then the live widget, working with example options.
2. One short paragraph: what it does and what it needs.
3. Usage: the import, one annotated call, the options in a table, and what the value is.
4. The example's own cells, if it has any.
5. How it works, for a reader who wants to change it: the code as it is now.
6. The implementation cells, then the tests.

How the notebook came to be, what an earlier version did, and what the implementer weighed do not
belong in it. Those go in a commit message or a `knowledge/` record. (2026-12-12: the first
npm-stage, lopebooks `80a90cdf`, opened with "The panel, top to bottom" and "Calls", written for
whoever would build it. Tom: "The notebook should be about the feature, not how you got there, and
secondary to the widget.")

**Ship the UI as a builder.** The reusable thing is a function that takes options and returns a
view, `exporter({handler, style, output})` or `npmStage({pkg, files, title, download, stage})`.
The notebook's demo is one call of it with example options. A UI written as one cell that reads
the notebook's other cells cannot be reused or given a second configuration; Tom called the first
npm-stage panel "a hardcoded mess of HTML".

**One feature, at the level of what it wraps.** Expose what the underlying system can express and
stop there. npm takes a manifest and files, so `npmStage` takes `pkg` and `files`. Generating
`index.js` from function source was cut on review as "an overreach": something cleverer belongs in
another notebook that composes with this one by passing `files`.

### 7. Link Difficult Topics

Not everything needs to be explained inline. For complex background topics, link to external resources rather than writing a textbook.

**Good linking practice:**
- Link to authoritative sources (MDN, Wikipedia, original papers)
- Briefly summarize what the link covers so readers can decide whether to follow it
- Don't link to ephemeral content (tweets, blog posts that may disappear) — prefer stable references

## Robustness

### 8. Idempotent Cells

Re-running cells shouldn't break state or produce different results. Avoid cells that append to arrays or mutate shared state without reset. Observable's dataflow model naturally encourages this — lean into it rather than fighting it with imperative mutation.

### 9. Graceful Degradation

If a notebook has features that need a server (auth, serverless cells, external APIs), the rest of the notebook should still work. Explain what's unavailable and why, rather than showing a wall of red errors.

## Documentation Style

### 10. Use Markdown Cells for Documentation

Notebook documentation should be written as `md` tagged template literal cells, not as code comments. These render as visible, formatted markdown in the notebook UI, making the notebook self-documenting for readers.

```
section_header = md`## My Section
Description of what this section does.`
```

Code comments are invisible to notebook readers — reserve them for implementation details within complex cells. Use markdown cells to organize the notebook into labeled sections, explain architecture, and guide the reader through the module's structure.

## Content Hygiene

### 10. No Stale Content

Commented-out experiments, TODO cells, "test123" placeholders, and dead code shouldn't ship. A lopebook is a published artifact — clean it up before inclusion.

### 11. Self-Describing Title

The notebook name should tell you what it does without opening it. `@tomlarkworthy/dijkstra` is good. `@tomlarkworthy/e1` is not.

### 12. Meaningful Defaults

Interactive inputs should have sensible initial values so the notebook looks good on first load — not empty or blank until the user interacts. The reader should see a working example immediately.

### 13. Self-Testing

Notebooks should include `test_*` cells that verify critical functionality. These cells are automatically discovered by the testing infrastructure (`lope-browser-runner.ts --run-tests`) and serve as regression guards.

**Good test cells:**
- Verify key UI elements render (DOM queries)
- Check computed values match expectations
- Validate that imports resolve correctly

**Why:** Reactive dataflow means upstream changes can silently break downstream cells. Embedded tests catch this before users do.

## Validation Checklist

Before adding a notebook to lopebooks:

- [ ] Opens in browser with zero cell errors (`node tools/bulk-export/bulk-browser-validate.js`)
- [ ] Works offline (disconnect network and reload)
- [ ] Default hash URL shows the intended content
- [ ] File size is justified for the content
- [ ] Has explanatory prose, not just code
- [ ] Primary content is visible first (progressive disclosure)
- [ ] A feature notebook opens with its widget, then usage, then how it works; no history (6b)
- [ ] A reusable UI is a function of options, and the demo is one call of it (6b)
- [ ] No broken external links in the visible content
- [ ] Cells are idempotent — no shared mutable state
- [ ] Degrades gracefully if server features are unavailable
- [ ] No stale/dead content (TODOs, commented-out experiments)
- [ ] Name is self-describing
- [ ] UI elements use theme variables
- [ ] Interactive inputs have meaningful defaults
- [ ] Has `test_*` cells covering critical functionality
