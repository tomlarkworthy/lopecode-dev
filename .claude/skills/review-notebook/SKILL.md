---
name: review-notebook
description: Use after authoring or substantially editing a notebook module, a spec notebook or a doc (`knowledge/*.md`, `plan/*.md`, a README), before reporting it done, and when the user asks to "/review-notebook <target>", "get a fresh review", "have another agent review this". Spawns one subagent that shares no context with this session, has it review the saved file against `reviewer.md`, then verifies and acts on its findings. Not the browser QA pass; that is /qa-notebook.
version: 0.1.0
---

# Review a notebook with a fresh agent

The session that wrote a notebook reads it with the intent already in mind, so it does not see
what the file fails to say. This skill hands the saved file to one subagent that has only the file.

Ported 2026-10-07 from `~/dev/taktile/.claude/commands/review-pr.md`, which spawns fresh-context
reviewers on a PR. **Unverified here:** no measurement in this repo yet of what the reviewer finds
that the author missed. The first runs should record that in `runs.md`.

## Arguments

`$ARGUMENTS`:
- Required: the target. A notebook HTML path, optionally followed by the module ids to review, or
  a markdown path.
- Optional: `--since <git ref>`. Review only what changed since that ref. Default: the whole
  module or doc.

## Steps

Every change is reviewed, however small. There is no size threshold (Tom, 2026-10-07: "don't skip").

1. **Get the work onto disk.** The reviewer reads the file, not the live runtime. After pairing
   work, `export_notebook` first. A reviewer handed a stale file reviews the old notebook.
2. **Name the modules.** Default: the entries of `bootconf.mains` that are not a frame or cargo
   (`lopepage*`, `save-in-place`, `module-selection`, `claude-code-pairing`). The other embedded
   modules are dependencies and are out of scope.
3. **Spawn one `Agent`**: `subagent_type: general-purpose`, `model: opus`, with the prompt below
   and nothing else. Not `fork`: a fork inherits this conversation, which removes the point.
   Do not add what was built, why, what is known to be broken, or what to look at. If the reviewer
   cannot tell what the notebook is for, that is a finding against the notebook.
4. **Carry on with the task** while it runs. When it reports:
   - Verify each finding against the source before acting. The reviewer may be right about the
     problem and wrong about the fix.
   - Fix it, fix part of it, or decline it with a reason.
   - Stop and ask the user when a finding would change what the notebook does or needs a design
     call.
   - Fixes to a module follow CLAUDE.md tip 8 (`lope-sync.ts checkout`, `sync-module.ts`), or the
     pairing channel plus `export_notebook`.
5. **Report** the verdict, the finding count, and one line per finding saying what was done.
   One round by default. Re-run only after fixes that rewrote a cell or a section.

## Reviewer prompt

```
You are reviewing a lopecode notebook or doc that another session wrote. You have no other
context, by design. Working directory: <absolute repo root>.

Read <absolute repo root>/.claude/skills/review-notebook/reviewer.md and follow it.

Target: <absolute path>
Modules: <@user/name, ...>            (omit for a markdown target)
Scope: <whole | changes since <git ref> in <repo path>>
```

## Runs

Append one line per run to `runs.md` beside this file: date, target, verdict, findings confirmed / declined.
- 2026-12-06 `lopebooks/notebooks/soundscript.html`, checker, runtime, spec and tutorial, the day's changes (open JSX tag set,
  early commit, contents list): FIX, 6 findings, 3 fixed, 1 declined in part, 2 left to the owner. 149k subagent tokens, 5m10s.
  What the author had not seen: every attribute that begins `onPointer` was typed as a pointer handler, not the four real names.
- 2026-12-07 `lopebooks/notebooks/@tomlarkworthy_notebook-kit.html`, module `@tomlarkworthy/js-toolchain`, the uncommitted diff
  (notebook-kit 2.12 names): FIX, 2 findings, both taken (lopebooks `d894bb0b`). 95k subagent tokens, 3m35s. What the author had
  not seen: `defineCell` handed the bundled 2.5.6 `observe` the name `initial q`, so the label of a mutable cell would read
  `initial q =`, which neither kit version shows.
- 2026-12-07 `lopebooks/notebooks/soundscript.html`, checker, commit `7ea2b421` (four message fixes): FIX, 1 finding, taken
  (`584509d7`). 104k subagent tokens, 3m51s. The new report-once step dropped a missing-property message when the same literal
  also had a property of the wrong type; no test combined the two.
- 2026-12-07 the same notebook, checker and spec, commit `584509d7` (spread of a union, `Readonly<T>`): FIX, 3 findings (2
  confirmed, 1 plausible), all taken (`f748eecd`). 109k subagent tokens, 6m40s. Commit language in the spec, a part count that
  grows as a product, and a Map member whose advice was lost beside `undefined`. `f748eecd` itself was not reviewed again.
- 2026-12-09 `tools/soundscript/meta/modules/soundscript-meta.txt` and its README, changes since HEAD (the meta layer renamed, whenInstalled): FIX, 4 findings, all taken. whenInstalled resolved for a revision whose install threw (fixed with R.failed; control: "resolved 3"); the API and the action shared the name removeCell (API now deleteCell); six comments kept old names; the "behaviour is the same" claim now says what was grepped. 109k subagent tokens, 2m11s.
- 2026-12-10 `lopebooks/notebooks/soundscript-meta.html`, module `@tomlarkworthy/soundscript-meta`, changes since lopecode-dev `HEAD` (six pure SoundScript cells pulled out of `install` and `meta_layer`): CLEAR, no findings. 98k subagent tokens, 3m42s. It traced old against new for each cell and ran the notebook's tests in Chromium (all 42 `test_meta_*` passed or skipped as intended).
- 2026-12-10 `lopebooks/notebooks/soundscript-meta.html`, module `@tomlarkworthy/soundscript-meta` (round 2: `mergePlan`, `changeNeedsRecheck`, `runGate`, `run`), with its README section "Second round" and `probe/gaps.ts`: FIX, 4 findings, all in the README or the probe, all taken (a control table that claimed every branch; a gap quote `gaps.ts` did not print; a call count; untracked files cited). 103k subagent tokens, 4m36s. It traced the old run and merge against the new branch by branch, and found no defect in the code.
- 2026-12-11 `tools/soundscript/meta/modules/README.md` § "Rebased on canonical SoundScript", with `upgrade.ts`, the
  `upgrade-2026-12-10/` scripts, meta's fork note and `unnamed` change, notebook `soundscript-meta.html`: BLOCK, 7 findings
  (6 confirmed, 1 plausible), all taken. 115k subagent tokens, 6m41s. What the author had not seen: the md cell still said
  meta manages the spec's modules after the change that stops it; the taken tutorial imports `annotate`, which the notebook
  lacked (preflight `missing-import`); the tracked `ss-graph.txt` lacked the fix the build patched into a scratch checkout;
  and the README's "12 of 15 conflicts were comments" was false. Fixing the first showed the author's own fix overbroad
  (only modules a test names are in `ss_named`).
- 2026-12-11 the same README section and `upgrade-2026-12-10/`, changes in `0e73773f` (the move from `33a15a9b` to
  `4f319c99`: `take-canon.py`, `--runtime`, the stopgap removed): FIX, 6 findings (3 confirmed, 3 plausible), all taken.
  92k subagent tokens, 2m14s. It rebuilt both resolved files byte for byte from the scratch inputs. What the author had
  not seen: the resolution step had no command in the doc and no way through `build.sh`, "6 of 6 sweep tests" counted
  one meta kept from its removed patch, and `build.sh` read lopebooks `main`'s old notebook once the rebase moved to a branch.
- 2026-12-11 `soundscript-meta` moved to canonical `2f193bda` (lopebooks branch `soundscript-meta-rebase` `13ef0abd`, README section, `keep-hunks.py`, `anchor-live.py`, `build.sh`): BLOCK, 3 findings, all taken (lopecode-dev `ba6f4156`). 117k subagent tokens, 6m40s. What the author had not seen: the committed notebook was a part-build. `build.sh` had stopped at the meta push (stale stamp, the refusal filtered out by `grep 'not ok'`), so the fork note, the ss-* modules and the memos were old, while every check passed on it.
- 2026-12-11 the same, moved on to `9731d1d6` (`70ff3c57`, changes since `e25e7041`): FIX, 5 findings, 4 taken, 1 half-declined (`take-canon.py` is tracked; the untracked stamp is now a stop with a message) (`3737dac5`). 133k subagent tokens, 8m10s. It caught the checks table comparing meta on one canonical with a baseline of another.
