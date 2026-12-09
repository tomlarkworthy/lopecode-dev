---
name: rc5-train
description: Use when the user asks to "train robocoop-5", "/rc5-train", run the in-notebook agent on goals and improve it from the traces, or stress-test robocoop-5 on Lopecode tasks. Fans out parallel workers; each drives the real chat UI headless on a goal prompt in a private notebook copy, aborts early when a fixable problem derails the run, finds the cause, encodes it as an eval that fails on it, applies a candidate change to its copy, shows the eval pass, and returns a proposal with before/after evidence. Proposals are human-approved before anything touches the canonical notebook.
version: 0.1.0
---

# rc5-train: reflective training of the in-notebook agent

This is `/improve` for robocoop-5. The traces come from real runs of the agent in its own UI, not
from Claude Code sessions.

**Every fix ships with an eval.** A proposal without one is not accepted: the eval is what stops
the defect coming back when the prompt, the model or the tools change. Two layers:

| layer | what | lives in (after approval) | runs with |
|---|---|---|---|
| harness | a model-free probe that drives the tools directly and fails on the bug | `tools/robocoop-5/rc5-sessions/sNN-<slug>.mjs` | `node <probe>` |
| agent | an eval case: a prompt, criteria that fail on the defect, an `oracle` reference solution | `tools/robocoop-5/eval/evals-rc5-train.mjs` (category `rc5-train`) | `node tools/robocoop-5/eval/run.mjs --category rc5-train` |

A harness bug needs both. A prompt, wiki or trigger fix needs the agent eval, and when the fix is a
wiki page the eval carries `{ name: "tool_call_matches", args: { pattern: "<page>.md" } }` so it
also asserts the page was read. A model-only finding needs neither. Workers propose; the orchestrator (you, in the main session) aggregates
and applies only what the user approves. Nothing a worker does writes the canonical
`lopebooks/notebooks/@tomlarkworthy_robocoop-5.html`.

Read `knowledge/training-robocoop-5.md` first (the benchmark method this extends) and
`knowledge/writing-cells-in-module-source.md` (a wiki page with `write-triggers`, the model for new
ones).

## Where a change belongs

Decide this before drafting anything. A worker's cause analysis ends in exactly one of these.

| cause | change | where |
|---|---|---|
| A tool, the apply path, the UI or the engine misbehaves | bug fix | the owning module: `robocoop-5-{srctools,engine,core,context,tools,sessions}`, `file-sync`, `markdown-wiki` |
| Every agent on every task needs it (file model, tool contract, the `$def` format itself) | system prompt edit, as short as possible | `robocoop-5-engine` → `systemPrompt` cell |
| Only tasks that touch construct X need it (viewof, mutable, imports, Plot, file attachments …) | wiki page | `knowledge/<name>.md`, `scope: [..., in-notebook]` |
| The agent attempts X without reading the page for X | a `write-triggers` regex on that page | the page's frontmatter |
| A tool result misleads the agent (says "computes" when the value is wrong, a silent no-op) | a hint in the tool result | the tool in `robocoop-5-srctools` |
| The model stalls or reasons for minutes with no output | nothing to fix in the harness; record the step time and report it | proposal only |

One wiki page per topic, named for the task the agent is doing when it needs it. Do not fold a
topic into a neighbouring page because they often occur together: researching a library (finding
one, reading its docs and versions, choosing) is its own page; making it load offline is the
vendoring page, read later.

The system prompt is sent on every step of every session, so it costs on every call. A wiki page
costs only when read. `write-triggers` make the read enforced rather than hoped for: a
`write_file`/`edit_file` on `/src/…` whose content matches a trigger is refused until the session
has `read_file`d that page (the gate is `wikiGate` in `robocoop-5-srctools` `_fileTools`). Prefer
page + trigger over a prompt line for anything construct-specific.

The gate covers module writes (`write_file`/`edit_file` on `/src/…`) and `attach_file`'s `url`. A problem that happens through `eval_js` (a mutation, a global
side-effect) cannot be gated today; proposing to extend the gate is a valid bug-fix proposal.

**Take the idiom from the corpus, not from memory.** The ~220 notebooks in `lopecode/notebooks`
and `lopebooks/notebooks` are the record of what works here. Any fix that tells the agent how to
write something (a prompt line, a wiki example, a tool hint, the eval's `oracle`) must quote a
real cell that already does it, cited as `module.cell (notebook file)`, and should be copied from
that cell rather than written fresh (`writing-cells-in-module-source.md` copied its `mutable`
example from `@spond/revised-sars-cov-2-analytics-page`). Count the competing forms before
choosing one; for example, on 2026-09-27 an `on…=${…}` handler appeared inside `htl.html` in 247
notebook files and inside the stdlib `html` in 6:
```
grep -lE '<pattern A>' lopecode/notebooks/*.html lopebooks/notebooks/*.html | wc -l
grep -lE '<pattern B>' lopecode/notebooks/*.html lopebooks/notebooks/*.html | wc -l
```
Counts include embedded copies of the same module, so also name the distinct modules. Read a
cited cell with `bun tools/lope-reader.ts <file> --get-module <module>`. If the corpus has no
precedent, say so in the proposal: a novel idiom needs the user's judgement, not just a passing eval.

**No tactical fixes.** A change must hold for tasks other than the one that exposed it. "When
building a game-theory model, use sliders" is tactical. "A viewof value cell is
`(G, v) => G.input(v)`; reading `.value` does not react" is general. The test: would the change
be written the same way if the prompt had been about a different domain?

## Orchestrator procedure

For the continuous loop (standing authority to merge, pool refilled on each completion), use
`.claude/skills/rc5-training-orchestrator/SKILL.md` instead of steps 5 and 7 below.

1. **Goals.** From the user: one prompt, a list, or a theme ("imports", "reactive UI"). If a theme,
   write 3–6 concrete prompts a Lopecode user would type. Keep one prompt per worker.
2. **Run id.** `RUN=$(date +%Y%m%d-%H%M)`. Worker `k` uses `tools/scratch/rc5-train/$RUN/w<k>/`
   (gitignored) and run names `$RUN-w<k>-*`.
3. **Spawn workers in one message**, `Agent` with `model: "opus"` (the model gate blocks an
   unpinned spawn on Fable), no `isolation` (they share the repo read-only and write only under
   their own dir). Prompt = the worker brief below with GOAL, DIR and NAME filled in. ≤ 4 workers:
   each runs a Chromium and real model calls.
4. **Aggregate.** When all return, read each `DIR/proposal.md`. Open each cited precedent and
   check the fix matches it; a proposal whose idiom has no precedent goes to the user flagged. Merge proposals that name the same
   cause (count them: "found by 3 workers" is the strongest signal). Present a numbered list:
   verified changes first, then unverified, then model-only observations.
5. **Stop for approval.** Apply nothing unapproved.
6. **Apply approved changes to the canonical**, one at a time:
   - module: `bun tools/lope-sync.ts checkout <m>`, port the worker's diff (`diff` the worker's
     `DIR/<m>.js` against a fresh `rc5-sandbox.sh get` of the canonical, never copy the worker's
     whole file over a canonical that may have moved), `sync-module` into the canonical (and
     `markdown-wiki`'s own notebook for that module), `lope-preflight`.
   - wiki: copy `DIR/knowledge/<page>.md` into `knowledge/`, invoke the `document` skill on it,
     then `bun tools/sync-wiki.ts --write --doc <page>.md --notebook <canonical>` for the
     robocoop-5 and markdown-wiki notebooks. Do not sweep the whole corpus as part of this.
   - eval: append the worker's `DIR/eval.mjs` object to `RC5_TRAIN_EVALS` in
     `tools/robocoop-5/eval/evals-rc5-train.mjs`; copy `DIR/probe.mjs` to
     `tools/robocoop-5/rc5-sessions/sNN-<slug>.mjs` (next free NN), pointing it at the canonical.
     `node tools/robocoop-5/eval/run.mjs --category rc5-train --oracle` must stay at 1.00.
     Only the evals with an `oracle` can be checked without a model (9 of the original 54 on
     2026-09-27: the vendoring and reflection ones); the rest score 0.00 under `--oracle` by
     construction, so a scoring-code change (criteria, driver) is checked on those 9 plus a model run.
   - Re-run the no-model probes (`node tools/robocoop-5/boot-smoke.mjs`,
     `tools/robocoop-5/rc5-sessions/s*.mjs` relevant to the change).
   - **Regression, once for the whole batch** (workers never run it). Keep a copy of the canonical
     from before the batch (`rc5-sandbox.sh new tools/scratch/rc5-train/$RUN/pre`). Scope by what
     the batch touched:
     | batch touched | model regression |
     |---|---|
     | only wiki pages / triggers | the `rc5-train` category (each fix's own eval), no wider sweep |
     | a tool hint | + the categories that exercise that tool |
     | system prompt, engine, core, file-sync | the full suite, on `pre` and on the canonical |
     ```
     node tools/robocoop-5/eval/run.mjs --model "$MODEL" --concurrency 4 --timeout 600000 --notebook tools/scratch/rc5-train/$RUN/pre/notebook.html --json tools/scratch/rc5-train/$RUN/pre.json
     node tools/robocoop-5/eval/run.mjs --model "$MODEL" --concurrency 4 --timeout 600000 --json tools/scratch/rc5-train/$RUN/post.json
     ```
     Report per-eval before -> after. A drop on an eval is attributed to a fix by reverting that
     fix alone, not by guessing.
7. **Commit** only when the user asks (lopebooks first with `SKIP=lope-sitemap`, then the gitlink).

## Worker brief

Paste this, filled in, as the worker prompt.

```
You are an rc5-train worker. GOAL prompt: «GOAL». Your dir: DIR. Run name prefix: NAME.
Read .claude/skills/rc5-train/SKILL.md ("Where a change belongs" and "Worker procedure") and
follow the worker procedure. Write nothing outside DIR except files under
tools/robocoop-5/rc5-evals/out/NAME-*. Your deliverable is DIR/proposal.md.
```

## Standing rules (amended by the orchestrator)

Each rule was added after a worker's result had to be fixed, trimmed or redone at merge time. The
orchestrator appends to this list (see `rc5-training-orchestrator`, "Evolving the playbooks").
Follow them on top of the procedure below.

- **Diffs are unified (`diff -u`) against a fresh `rc5-sandbox.sh get` of the canonical.** Two
  normal-format diffs (m26, m30) applied by line number landed a hunk in the wrong function.
- **An eval scores behaviour only.** No criterion may reward reading a wiki page or any other
  process step (m43's `tool_call_matches …md` criterion was removed at merge).
- **An eval is self-contained:** no `readFileSync`; fixtures are inlined. It is copied to
  `tools/robocoop-5/eval/rc5t/` at merge, where relative file reads break.
- **Pass every time limit explicitly** (`--timeout-min 20` to run-one, `--timeout 600000` to
  run.mjs). run.mjs defaults to 120 s; m39's baseline stopped there and scored 0.25 against 0.88.
- **Model budget: at most 3 model runs, `xiaomi/mimo-v2.5-pro` only.** v2.6 timed out in 3 of 3
  goal runs. The probe carries the evidence; model runs are anecdotes.
- **Fixtures come from the corpus** (lopebooks/ or lopecode/ notebooks) with provenance recorded,
  loaded as `@user/<name>`. Seed defects only where the original lacks them.
- **Every eval has negative controls** that score below 1.00, and a scripted correct answer that
  scores 1.00.
- **If the brief names a predecessor's dir, read its proposal first** and do not redo its work.
- **Never print the OpenRouter API key value.**

## Worker procedure

1. **Sandbox.** `tools/robocoop-5/rc5-sandbox.sh new DIR`. Set `MODEL` to the model the baseline
   run reports (run-one's summary line, `model: …`) and pass `--model "$MODEL"` to every `run.mjs`:
   without it `run.mjs` takes `OPENROUTER_MODEL` from `.env`, which is not the notebook's default,
   and the eval then measures a different model from the trace. Always pass `--json` into DIR;
   the default writes `tools/robocoop-5/eval/results/latest.json`, shared by every worker.
2. **Baseline run**, in the background:
   ```
   node tools/robocoop-5/rc5-evals/run-one.mjs --notebook DIR/notebook.html --out NAME-before \
     --timeout-min 20 --model xiaomi/mimo-v2.5-pro "<GOAL>"
   ```
   run-one uses the harness key (`OPENROUTER_API_KEY` from env or `tools/robocoop-4/.env`), the
   same one `run.mjs` uses. Before 2026-09-28 it set no key, so every worker run went through the
   public demo gateway and used up its shared daily quota; `429 … Come back tomorrow` is that
   gateway, not the key. Never pass `--demo` for training.
   A turn that ends on its 40-step cap (`finishReason: max_steps`) is continued once when
   `judgeProgress` (`tools/robocoop-eval/progress.mjs`) says it was still progressing. That means
   a write landed in its last 12 calls, or, for a turn with no writes, ¾ of those calls are distinct.
   The judge refuses when one call repeats 3 times or the last 6 results all failed. The live log
   shows `EXTEND <why>` or `NO-EXTEND <why>`, and each granted extension adds `--timeout-min`.
   `run.mjs` does the same (`extensions` in each result row, `[extend: …]` on the summary line).
   `--extend 0` turns it off, `--extend N` allows N continuations. This lives in the trainer, not the
   product: a user at the 40-step cap still has to type "continue".
   If the agent may ask for files (`request_files`), add `--answer <local paths | URL | skip>`
   (and `--answer-via chat|card` to deliver a URL the way a person would); the live log records
   `ASK <prompt> -> <answer>`. Without `--answer` a request is skipped. When the user would expect
   the result to survive saving (state, settings, anything "next time"), add `--export DIR/saved.html`:
   after the run it exports the live page, reopens the file and writes `out/NAME-before.persist.json`
   (colours, user modules and their cells, erroring cells, before and after). In an eval,
   `setup.answer` answers a request card the same way (a URL, `{files: [{name, content}]}`, or
   `"skip"`, the default).
   Watch `tools/robocoop-5/rc5-evals/out/NAME-before.live.log` with `Monitor` (one line per message;
   `END <outcome>` when it stops). The monitor command must line-buffer and exit on END:
   `tail -n +1 -f out/NAME-before.live.log | awk '{print substr($0,1,300); fflush()} /^END/{exit}'`
   (`cut` block-buffers into a pipe and the monitor delivers nothing). The full trace lands in `out/NAME-before.json`.
3. **Abort early** when the run is derailed by something you can already name: the same error
   three times, a write refused and then retried without the read, an import bound to an empty
   module, a value that is `NaN`/element-instead-of-number, a 400 from the API, a tool that keeps
   returning a plausible value the agent's own action should have changed (w3: `inspect_value`
   read a stale theme 4 times and the agent spent 21 of 27 steps disproving a switch that worked). Write the reason:
   `echo "<reason>" > tools/robocoop-5/rc5-evals/out/NAME-before.abort`. Do not abort a run that is
   merely slow; a long `[rNNNNN]` reasoning step is the model, not the harness.
4. **Analyse** the trace (`out/NAME-before.json`). Check, in order:
   - `agentErrors` and `consoleErrors`. The chat renders in a shadow root; run-one already reads it.
   - `wiki`: which pages were read, and whether each was read only after a gate refusal. A page
     read only after a refusal means the index line or prompt did not steer the read; a construct
     that went wrong with no page covering it means a missing page or trigger.
   - Tool results that claim success. "computes with no runtime error" is not correctness: open
     the values in the result (`values: …`) and look for `NaN`, `[object …]`, elements where
     numbers belong, and cells that do not react to their inputs.
   - Repeated edits to the same cell: what did the agent believe that was false? That belief is
     the cause, not the last error message.
   - Step times: `t` gaps over 60s with a large `reasoning` length are model stalls.
   - What the agent told the user (the last assistant `content`): a wrong claim there ("4 cities",
     "persists across reopenings") is a defect even when every cell computes.
   - The module the agent wrote: `msgs[].tool_calls[].function.arguments` hold the full `write_file`
     content (the live log cuts at 300 chars). The last write plus later `edit_file`s is the module to
     replay as an oracle for the negative control.
   Name one cause, then pick its row in "Where a change belongs".
5. **Encode the defect as an eval, before changing anything.**
   - Harness bug: `DIR/probe.mjs`, driving the tools with no model (pattern:
     `tools/robocoop-5/rc5-sessions/s14-wiki-gate.mjs`, `s10-remote-import.mjs`). Run it against the
     sandbox: it must fail now. It takes the notebook path as `argv[2]` and resolves everything else
     from the repo root (`process.cwd()`), not from its own directory: the orchestrator copies it into
     `tools/robocoop-5/rc5-sessions/` and runs it against the canonical.
   - Agent eval, always (except model-only): `DIR/eval.mjs`, `export default { id: "rc5t-<slug>",
     category: "rc5-train", question, criteria, oracle }`. The question is the GOAL or a narrower
     prompt that still reaches the defect. Criteria come from `tools/robocoop-4/eval/live/criteria.mjs`
     (`variable_equals`, `live_value_contains`, `cell_fn_evaluates`, `tool_call_matches`,
     `no_tool_result_matches`, `tool_result_count_at_most`, …); at least one must fail on exactly
     what went wrong in the trace. A criterion the file lacks goes in that file (with a comment
     naming the eval that needed it), not inside `eval.mjs`.
     Write it so a *different* correct solution also passes: check values and behaviour, not
     spelling. Do not assume the module id: the agent picks it (w1's first check filtered on
     `@user/` and missed a `@tomlarkworthy/pomodoro`). For behaviour (click, wait, read the DOM),
     `setup.init` records the modules that exist, `setup.collect` (an async page expression run after
     the turn) exercises every module created since and returns a verdict string, and
     `collected_equals {equals: "ok"}` scores it. Worked example: `tools/robocoop-5/eval/rc5t/pomodoro-button.mjs`.
     Also check the eval on a replay of the module the agent actually wrote (an oracle whose
     `write_file` content is the trace's module): it must score 0. `oracle` is a scripted correct solution (examples:
     `tools/robocoop-5/eval/evals-vendoring-patterns.mjs`). It must score 1.00:
     ```
     node tools/robocoop-5/eval/run.mjs --evals-file DIR/eval.mjs --only rc5t-<slug> --oracle --json DIR/oracle.json \
       --notebook DIR/notebook.html
     ```
     Under 1.00 means the eval is broken, not the agent.
6. **Draft the change in the sandbox.**
   - module: `rc5-sandbox.sh get DIR @tomlarkworthy/<m>`, edit `DIR/<m>.js`,
     `rc5-sandbox.sh put DIR @tomlarkworthy/<m>`.
   - wiki page: write `DIR/knowledge/<page>.md` (frontmatter `scope: [local-development, in-notebook]`
     and `write-triggers:` regexes if gating), `rc5-sandbox.sh wiki DIR <page>.md`. Keep triggers
     narrow: a trigger that matches ordinary code refuses every write until the page is read.
   - system prompt: edit the `systemPrompt` cell in `DIR/robocoop-5-engine.js`, `put` it.
7. **Verify with the eval.** The probe must pass now. Run the agent eval with the model on a
   pristine copy (`rc5-sandbox.sh new DIR/base`) and on the fixed copy:
   ```
   node tools/robocoop-5/eval/run.mjs --model "$MODEL" --evals-file DIR/eval.mjs --only rc5t-<slug> --notebook DIR/base/notebook.html --json DIR/eval-base.json
   node tools/robocoop-5/eval/run.mjs --model "$MODEL" --evals-file DIR/eval.mjs --only rc5t-<slug> --notebook DIR/notebook.html --json DIR/eval-fixed.json
   ```
   One run each side is an anecdote, not a measurement (model runs are not independent draws):
   say so. Run only your own eval: regression across the suite is the orchestrator's job (step 6
   of its procedure), done once over the whole batch of approved fixes. A new or changed
   `write-triggers` regex also gets a model-free false-positive count: how many corpus cells it
   would gate that do not use the construct (grep the regex over `lopecode/notebooks/*.html
   lopebooks/notebooks/*.html`); report it. A defect the model produces only some of the time (w1:
   bare `html` handlers in 2 of 6 base runs) cannot be shown by one base run: narrow the question
   toward the construct, report the defect's signature count per side ("base 2/6, fixed 0/4"), and
   let the replay-of-the-trace check above prove the eval reaches it. Read the transcript of every
   0.00 before counting it: a timeout with no write is a model stall, not evidence against the change.
   A model run prints only the score; the reason is `--json` → `evals[0].results[i].feedback`.
   If the fixed copy fails differently, analyse that too; iterate up to 3 times, then report what
   you have. A `run-one.mjs --out NAME-after` run is optional, for reading the trace.
8. **Write `DIR/proposal.md`:**
   ```
   ## <one-line cause>
   class: bug | system-prompt | wiki | trigger | tool-hint | model-only
   evidence (before): <quoted trace lines, with t and run name>
   change: <diff of DIR/<m>.js or the page, against the sandbox's original>
   eval: DIR/eval.mjs (id, which criterion catches the defect); DIR/probe.mjs if any
   verified: oracle score; base score -> fixed score; probe fail -> pass
   precedent: <module.cell (file) the idiom was copied from; counts of the competing forms; or "none">
   generality: <why this is not specific to GOAL>
   not verified: <anything you could not check>
   ```
   Return the file's path and a 3-line summary.

## Measurements to report per run

From run-one's summary line and the json: outcome, wall seconds, assistant steps, tool results,
wiki pages read, gate refusals (and whether the read came before or after one), agent errors,
longest step gap. The orchestrator tables these before → after across workers.
