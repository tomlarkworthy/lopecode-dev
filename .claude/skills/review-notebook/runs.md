# review-notebook runs

Append one line per run: date, target, verdict, findings confirmed / declined. Kept out of SKILL.md so the skill body loads whole.

- 2026-10-07 `lopebooks/notebooks/@tomlarkworthy_liquid-timer.html` (trial, not authored by the
  spawning session): BLOCK, 10 findings, 9 CONFIRMED / 1 PLAUSIBLE by the reviewer, none yet
  verified or acted on by the spawner. 124k subagent tokens, 14m36s. The browser runner could not
  launch (Playwright headless shell missing), so nothing rendered was reviewed; the reviewer fell
  back to `notebook-import.ts`. Five brief defects reported, four fixed in `reviewer.md` the same
  day. Outcome: Tom deleted the notebook on 2026-10-08 ("it is not high quality") rather than fix it.
- 2026-10-10 `lopebooks/notebooks/@tomlarkworthy_cloud-brain.html`, module `@tomlarkworthy/brain-issues`: FIX, 13
  findings, 11 confirmed by the reviewer's own probes against the module's rig and 2 by trace; all 13 acted on
  (lopecode-dev `b629bef8`). 176k subagent tokens, 10m52s. The browser runner could not launch (it wants
  `chromium_headless_shell-1200`); the reviewer ran scratch scripts against build 1234.
- 2026-10-10 `plan/cloud-brain-issues.md`: FIX, 6 findings, 5 fixed (`d59929e6`), 1 declined (a field list inside the
  section kept as pasted). 105k subagent tokens, 3m29s.
- 2026-10-10 `lopebooks/notebooks/@tomlarkworthy_cloud-brain.html`, module `@tomlarkworthy/brain-issues`, changes
  since `5e9a20b6`: FIX, 8 findings, 6 confirmed by the reviewer's probes, 1 plausible, 1 prose; all 8 acted on
  (lopecode-dev `7782ac73`). 196k subagent tokens, 11m52s. The browser runner still could not launch; headless
  `lope-tests.ts` passed 2 of 9 for a harness reason (the vm context's `Object` is the host's, which cel-js rejects).
- 2026-10-10 `lopebooks/notebooks/@tomlarkworthy_cloud-brain.html`, module `@tomlarkworthy/brain-issues`, changes
  since `b629bef8`: FIX, 4 findings, all confirmed by the reviewer's probes; all 4 acted on (lopecode-dev
  `525a8bc7`). 156k subagent tokens, 7m07s. The count fell 13, 8, 4 over three runs on one module in one day.
- 2026-10-10 `lopebooks/notebooks/@tomlarkworthy_cloud-brain.html`, module `@tomlarkworthy/brain-issues`, changes
  since `7782ac73`: FIX, 3 findings, all confirmed by the reviewer's probes and all in one handler
  (`issue.install`); all 3 acted on (lopecode-dev `a0a5ce85`). 147k subagent tokens, 5m58s. Re-reading that handler
  whole afterwards, shape by shape, found 4 more inputs it answered wrongly that no run had named.
- 2026-10-10 the same module, changes since `525a8bc7`: FIX, 4 findings, all confirmed by the reviewer's probes, all
  in `issue.install`, the first a regression made by the round before; all 4 acted on (lopecode-dev `2a5cb517`).
  151k subagent tokens, 4m47s. Five rounds on one handler found 13, 8, 4, 3, 4: this round the handler's shape was
  changed (the key looked up first, an input form removed) where the earlier rounds had patched.
- 2026-10-10 the same module, changes since `a0a5ce85`: FIX, 2 findings, both confirmed by the reviewer's probes, both
  in the migrate shape check of `issue.install` (a mapped state not checked against the target workflow unless an
  issue was there; "undefined" in a refusal); both acted on (lopecode-dev `f9351237`). 160k subagent tokens, 5m00s.
  Seventh run on this module: 13, 8, 4, 3, 4, 2.
- 2026-10-10 `lopebooks/notebooks/@tomlarkworthy_cloud-brain.html`, module `@tomlarkworthy/brain-issues`, changes
  since `2a5cb517` (eighth run): CLEAR, no findings; two asides not acted on. Findings by round on this module:
  13, 8, 4, 3, 4, 2, 0. Rounds 3 to 6 were all in one handler (`issue.install` with `migrate`); what ended it was
  checking the key before the body and removing an input form, not a further patch. Recorded as `pass` on
  `review-fixes-2` on cb4 (events 45, 46). No reviewer could run `lope-browser-runner.ts --run-tests`
  (`chromium_headless_shell-1200` has no executable); each ran the cells by hand in build 1234.
- 2026-10-10 `brain-issues` as deployed by another session (`bee926e17a78`, three bug fixes, read through
  `getSource` and diffed against the build): reviewed by the session that wrote the module, not a fresh agent.
  PASS, 0 defects in the code, 2 about the process (tests never run; compiled module edited by hand, seed not
  committed). Tests 10 of 10 after the port. Recorded as `pass` on the three issues on cb4.
- 2026-10-10 `.claude/skills/brain-maintenance/` (six files, written that day): BLOCK, 8 findings, all acted on
  (`getSource` against the build differs by 130 lines on a correct deploy, 8 with `diff -w -B`; `mod` out of
  scope between two `eval_code` calls; `major` approved after it is live; a second-round submit reusing its key;
  three states matching no row; `rules.md` naming a move the policy lacks; two names for one emitted file; four
  smaller gaps). 144k tokens, 5m50s. Not rerun.
- 2026-10-10 `plan/specs/deploy-verification.html` (`@spec/deploy-verification`, authored by the spawning
  session): FIX, 10 findings and 5 minor. 14 taken, 1 declined (the unused `annotation` import is the
  template's). 148k subagent tokens, 5m22s. Nothing rendered: `lope-browser-runner.ts` wants
  `chromium_headless_shell-1200`, which is not installed. It found what the author could not see from
  inside: the handover's `--filter test_deployer` matched 2 of the deployer's 42 tests.
- 2026-10-10 `lopebooks/notebooks/@tomlarkworthy_cloud-brain.html`, modules brain-deployer, brain-core,
  cloud-brain, brain-shell, changes since `344e904d~3` (deploy verification): BLOCK, 7 findings and 4 minor.
  5 fixed, 1 left for the owner (a spec row), 1 not changed (in `cloudflare-iac.ojs`, ask first); 1 of 4 minor
  fixed. 232k subagent tokens, 11m35s. It could not launch a browser (`chromium_headless_shell-1200` missing).
  What it found that the author had not: two callers that did not know the new result states `verified` and
  `failing`, and a deploy token that could confirm its own deploy.
- 2026-10-11 the same notebook, modules brain-deployer, brain-core, brain-kernel, cloudflare-iac, changes since
  `ff76e3ae`: BLOCK, 2 findings and 1 out of scope, all confirmed and fixed. 123k subagent tokens, 5m30s. All
  three were prose a code change had made false, one of them `/llms.txt`, which programs read.
- 2026-10-11 `@tomlarkworthy/brain-snapshot` (changes since `f4840711~1`), `brain-maintenance/agents/digest.md`
  and `records/snapshot-opens-digest-issue.md`, one agent for the three: FIX, FIX, CLEAR. 9 findings (6 confirmed,
  3 plausible), all taken. 169k subagent tokens, 6m39s. What the author had not seen: the brief's check counted
  items on a `file://` page that cannot read them, and its publish command named a file the landing deletes.
- 2026-10-11 `.claude/skills/brain-maintenance/rules.md`, changes since `60d2b63d~1` (a Bluesky DM to the owner
  is allowed): FIX, 4 findings (2 confirmed, 2 plausible), all taken. 94k subagent tokens, 3m05s. The send
  command failed from a writer's worktree (no token file there), and the loop has no read of a member's DID.
- 2026-10-11 `tools/cloud-brain/digests/research-2026-10-11.html`, module `@digest/research-2026-10-11` (the first
  digest written by the issue loop): FIX, 6 findings (4 confirmed, 2 plausible), all taken (lopecode-dev `53e49fbf`).
  128k subagent tokens, 6m57s. It replayed the loader against cb4 and checked the quoted numbers against stored
  summaries and pages; the browser runner still could not launch. What the author had not seen: a "first seen"
  column that meant the first of the two days covered, and a list of the Brain's Cloudflare services without R2.
- 2026-10-11 `tools/cloud-brain/knowledge-reranking.md`, `@tomlarkworthy/brain-knowledge` (changes since `3f469ba6`) and
  `tools/cloud-brain/knowledge-eval/knowledge-eval.ts`, one agent for the three: FIX, FIX, FIX. 16 findings (13 confirmed,
  3 plausible), all taken; one (the last of a list scores 0, as an absent entry does) is said in the prose and not changed.
  142k subagent tokens, 8m59s. It ran the eval again from the cache and the tables held to the digit; what the author had
  not seen: two example ranks in the record that the results file contradicts, an interval column no code computed, and
  baseline arms that could no longer be made after the deploy they measured.
- 2026-10-11 `lopebooks/notebooks/@tomlarkworthy_cloud-brain.html`, modules brain-library, brain-static, changes
  since `997bbcdf` (a token publishes, served with no origin): BLOCK, 6 findings, all taken (lopecode-dev
  `daf5cc6d`). 156k subagent tokens, 5m52s. It found the path the author's measurement could not: the Library
  panel opened an owner-only notebook as a blob of its own page, which has the opener's session and none of
  the answer's headers. Its browser runner could not launch; it probed the one call in headless shell 1234.
- 2026-10-11 `tools/cloud-brain/records/library-token-put-sandboxed.md`, `agents/digest.md`, `rules.md` of
  brain-maintenance, changes since `997bbcdf`: FIX, 7 findings, all taken. 103k subagent tokens, 4m07s. Three
  were lines the same day's work had made false (no digest written from the brief, no DM sent, no seed with
  the loader).
- 2026-10-11 `tools/cloud-brain/research-talorys.md` (a reading of another project's repository and its Hacker News
  thread): FIX, 8 findings (7 confirmed, 1 plausible), all taken. 91k subagent tokens, 4m43s. It fetched the repository
  and the thread again and every figure and quotation about them held, three counts to within one; what was wrong was
  what the file said of Cloud Brain ("multi-tenant", "four commands", prices "in the method tables").
- 2026-10-11 `@tomlarkworthy/brain-issues` (changes since `878802c3`: `issue.link`, the project workflow), `plan/cloud-brain-issues.md`,
  `records/review-the-default-workflow.md` and `brain-maintenance/agents/spec.md`, one agent for the four: FIX, FIX, FIX, BLOCK.
  18 findings (15 confirmed, 3 plausible), 17 taken (lopecode-dev `3cb43d9b`), 1 declined (the path by `triage` and `ready`
  stays open for a `major` issue: said in the prose). 241k subagent tokens, 10m06s. What the author had not seen: a link named a
  security issue to a caller who could not read it; a project had no way out once approved; the record's own count dropped an
  issue whose id begins `test`; and a second submit under the spec brief's key answered 200 and moved nothing.
- 2026-10-11 `tools/cloud-brain/research-memento-3.md` (a reading of one paper and 25 related sources): FIX, 6 findings
  (4 confirmed, 2 plausible) and 1 minor, all taken. 93k subagent tokens, 4m04s. It fetched the paper and one neighbour
  again; what the author had not seen: the comparison quoted a neighbour's run with another model and left out its run
  with the same model, which used fewer actions than the paper under review.
- 2026-10-11 `plan/cloud-brain-paper-summarizer-persona.md`, changes since main at `cdae8f99` (round 2 of the spec, after review 1611 on cb4): FIX, 7 findings
  (3 confirmed, 4 plausible) and 1 aside, all taken (lopecode-dev `93018451`). 127k subagent tokens, 8m05s. It asked cb4 for the counts and the 30
  searches again and they held. What the author had not seen: the copies kept to put an entry back from would have been written in a writer's
  worktree, which is removed at landing, and `text` run again would have kept a summarized entry as the text as entered.
- 2026-10-11 `plan/cloud-brain-i1842.md` (the spec of the Operator's own tab, first writing): FIX, 7 findings (6 confirmed, 1 plausible),
  all taken (lopecode-dev `0a26c20a`). 92k subagent tokens, 4m04s. What the author had not seen: the check that closes the project piped
  a page into `lope-reader.ts`, which reads no stdin, and the pairing check opened a layout that still had the pane the spec removes.
- 2026-10-11 `plan/cloud-brain-i1842.md`, the uncommitted diff of round 2 (after review 1951 on cb4): FIX, 5 findings (4 confirmed, 1 plausible),
  all taken. 93k subagent tokens, 1m41s. What the author had not seen: one command line was given two opposite pass conditions (task 1's run in the
  old shell and task 3's in the new), and the check of the inbox pump passed on a signed-out page where the pump polls nothing.
- 2026-10-11 `plan/cloud-brain-owner-acts-on-what-waits-for-him.md` (the spec of the block that shows one issue at a time, first writing, draft `906aa771`):
  FIX, 8 findings (6 confirmed, 2 plausible), all taken (lopecode-dev `99cefd01`). 114k subagent tokens, 5m16s. What the author had not seen: the
  refusal list named 8 of the tracker's 13 procedures and left `issue.review` and `issue.lock` open, the refusing function has a second caller, and
  the draft into a row's box would have left its buttons disabled and written over what the owner had typed.
- 2026-10-11 `plan/cloud-brain-worker-machine-on-fly.md` (the spec of a worker machine on Fly.io, first writing, before its landing): FIX, 9 findings
  (5 confirmed, 4 plausible) and 7 minor, all taken (lopecode-dev `728e3f11`). 114,587 subagent tokens, 5m22s. What the author had not seen: the machine's
  token file used names no brief or tool reads, the test that starts the machine was not the loop's own table of step 3, and `fly.down` stopped a loop in
  the middle of a landing.
- 2026-10-11 `plan/cloud-brain-worker-machine-on-fly.md`, changes since `728e3f11` (round 2 of the spec, after review 2886 on cb4, before its landing):
  FIX, 12 findings (8 confirmed, 4 plausible) and 6 minor, all taken (lopecode-dev `59da6348`). 119,461 subagent tokens, 4m41s. Not run again after the
  fixes, which rewrote the section it read. What the author had not seen: `lock.sh renew` answers exit 0 for a lock that ended and nobody took, so the
  round's signal of a lost lock never came; the watch's second argument was taken; and one empty pass under a usage limit stopped the machine for good.
- 2026-10-12 `plan/cloud-brain-orchestrator-as-steps.md` (the spec of the issue loop's orchestrator as a program and processes, first writing, draft
  `18d8c32c`): FIX, 11 findings (7 confirmed, 4 plausible), all taken. 129,699 subagent tokens, 6m54s. What the author had not seen: an overseer is on
  no issue and so could not have the event the design reads for "which agents run"; the rows that start an agent did not say that none runs on the
  issue already; and the event that records a run named the pid of a process not yet started.
- 2026-10-12 `plan/cloud-brain-orchestrator-as-steps.md` (round 2 of that spec, the diff since `1904d03d`, draft `eb4784e0`): FIX, 10 findings and 4
  smaller, all taken. 118,280 subagent tokens, 4m28s. What the author had not seen: the bound on writers started again counted runs the view keeps
  one of a role and round; a second resume of one token in one round had the first one's key; and an issue labeled `needs-owner` at `in-progress`
  stays in the queue, so the row that reads the owner's answer never took it.
- 2026-10-12 `plan/cloud-brain-orchestrator-as-steps.md` (round 3 of that spec, the diff since `41d44c77`, draft `6ff3ad66`): FIX, 7 findings (4
  confirmed, 3 plausible) and 2 smaller, all taken. 123,933 subagent tokens, 4m19s. What the author had not seen: the role of a run in the record
  (`spec-writer`, `overseer`) is not the prefix of its token (`spec`, `over`), so the condition the round was written to mend read a role no run
  has; and a task told its writer to ask "in a comment", the form the same spec says nothing reads.
- 2026-10-20 `tools/cloud-brain/retro/brief.md` with `run.sh` and `boot.sh` (a daily agent with the owner's authority on
  Fly, authored by the spawning session): BLOCK, 10 findings (6 confirmed, 4 plausible), 9 taken (lopecode-dev `38e235e4`),
  1 moot (the model id; the run had already accepted it, and the default became Opus). 121k subagent tokens, 5m16s. What
  the author had not seen: the tracker token and the deploy lock both needed a kept parent token the machine never had,
  and a Cloudflare token would have sat in an un-ignored path of a public repository the agent commits to.
- 2026-10-20 `tools/cloud-brain/retro/brief.md`, rewritten for the cluster's health (second run): BLOCK, 5 findings
  (2 confirmed, 1 confirmed-false-claim, 2 plausible) and 2 minor, all taken in the brief and `pull-sync.py`; the stale
  "loop work" line of `cloud-brain-dev/README.md` it named is left to the retro (a direct machinery change). 104k subagent
  tokens, 2m40s. What the author had not seen: the push recipe the brief cited was the loop's worktree path, which
  cannot run on the retro machine, and `measure.py` silently printed no deploy table because nothing wrote its input.
- 2026-10-21 `plan/cloud-brain-agentic-redesign.md` (the redesign of the issue loop as labels, one resumed session and one review guard, first
  writing): FIX, 10 findings (9 confirmed, 1 plausible), all taken; 2 had been fixed by the author between the spawn and the report. 120k subagent
  tokens, 3m18s. What the author had not seen: a yield that left `worker-processing` on would never be started again by its own wake rule; a wait
  written before its label is due at once; an expired wait is in no read, so nothing named noticed it; and the session store on `/data` was said to
  exist (`useradd --create-home` has no `-d`).
- 2026-10-21 `cloud-brain-dev` `brain-issues.js` since tag `base` (tracker changes 1 to 4 of the redesign, branch `redesign-tracker`),
  `plan/cloud-brain-issues-policy-v10.md` and `tools/cloud-brain/migrate-labels.ts`, one agent for the three: FIX, 6 findings (2 confirmed,
  4 plausible) and 3 minor, all sent back to the builder. 171k subagent tokens, 6m26s. What the author had not seen: a worker's own token
  could call `issue.receive` and write a "deploy.confirmed" line for its own wait; a logged deployer line carries `worker: "brain-deployer"`
  beside `target`, and the handler read `worker` first; two lines of one ray shared a comment key, so `confirmed` after `verified` was dropped.
- 2026-10-21 `cloud-brain-dev` branch `redesign-drain` `c364fca` (`drain2.ts`, `deploy.ts`, the sessions on the volume, the worker and reviewer
  briefs; TypeScript and markdown, not a notebook): BLOCK, 14 findings (8 confirmed, 6 plausible), all sent back; the same reviewer then
  verified the fix commit `167c67a`: 10 fixed, 4 partly, one new (boot recovery reclaimed another machine's sessions). 142k + 193k subagent
  tokens, 4m08s + 1m52s. What the author had not seen: the deploy token reached an agent running as root, since the hand-off was named in
  the header and not called; a worker under `bypassPermissions` could write a `SessionStart` hook into the shared persisted home that
  would run in the reviewer's session with the reviewer's token; and an owner-held deploy was yielded on and never sent again.
- 2026-10-22 `plan/cloud-brain-agentic-redesign.md`, changes since `76cf02be` (the amendments made while building it): FIX, 9 findings and
  4 minor, all taken (one a tracker change: a `waiting` line now swaps `waiting-deploy` for `needs-owner`, so an issue carries one routing
  label at every step). 113k subagent tokens, 4m20s. What the author had not seen: the method was `issues.receive` in §2 and §3.4 and
  `issue.receive` in §5 and the code; §3.3 held two designs for the agent's home in one paragraph; and the header still said "not built".
  A separate read-only agent then checked the four branches against each other (fields, keys, order of events, auth, env): 5 runtime
  mismatches none of the four per-branch reviews could see, since each branch was built against prose about its neighbours.
- 2026-10-22 `plan/cloud-brain-agentic-redesign.md` §12 (the landing and the first live hours, written from the landing agent's reports):
  FIX, 11 findings (9 confirmed, 2 plausible), all taken. 130k subagent tokens, 2m37s. It read the 176 events of the record and the
  two logs against every figure: the hashes, seqs, counts and dollars held; what the author had wrong was the date (the landing was
  the 21st, the author wrote the 22nd and 23rd), two of eight turns left out of a table whose total counted them, a 14 s race
  written as 1 s, and two placeholders ("01:0x") left in place of times the record had.
- 2026-10-20 `knowledge/working-with-cloud-brain-remote-lopecode-cluster.md`, section "The dashboard chat" (ad-6b): FIX, 7 findings (6 confirmed,
  1 plausible), all taken. 101k subagent tokens, 2m24s. What the author had not seen: in demo mode the vision mark comes from the gateway's
  catalog, not OpenRouter's, and the Operator's brief tells the Operator to send the owner to the dashboard chat, not to forward the question.
- 2026-10-27 `plan/retros/2026-10-27.md` and `cloud-brain-dev` `40e3daf` (push.ts/drain2.ts land a dev patch on a service
  issue), authored by the spawning session: BLOCK, 9 findings and 2 minor, all taken (`cloud-brain-dev` `f4b77e1`, the report).
  123k subagent tokens, 6m37s. What the author had not seen: three more lost patches from 10-22 and 10-23 outside the
  window it searched, and that no test failed with the new `devWork` check forced true.
- 2026-10-31 `plan/retros/2026-10-31.md`, authored by the spawning session: FIX, 5 findings, all confirmed and taken (a table
  header naming one of two checks, two patches not named, a negative median unexplained, a heading that said 21 missing
  where the body found 5, a line reference into a git-ignored file). 77k subagent tokens, 3m37s.
- 2026-11-01 `plan/retros/2026-11-01.md`, authored by the spawning session: FIX, 6 findings (4 confirmed, 2 plausible), all
  taken (a wait dated by the wrong state, a seq cited wrong, two reads counted as made where one was, a before row and the
  issue's bar left out, an observation left with nobody, an ask count with no method). 89k subagent tokens, 3m20s.
- 2026-11-06 `plan/retros/2026-11-06.md`, authored by the spawning session: FIX, 6 findings (5 confirmed, 1 plausible), all
  taken (a hand-back said to need one start where the code needs a second pass 600 s later, three runs called none, a delay
  left out, a wait read as its label, `$S` undefined, a token's file the tool does not search). 100k subagent tokens, 3m58s.
- 2026-10-24 `cloud-brain-dev/AGENTS.md` and `CLAUDE.md`, the new opening section "How the Brain is built, and how to decide": FIX, 3
  findings confirmed and 1 plausible, all taken (cloud-brain-dev `b1f1c19`). 105,623 subagent tokens, 3m27s. What the author had not seen: the
  two files gave opposite reading orders, the summary dropped the cases `philosophy.md` still leaves to the owner, and a session with no role
  could not tell whether the read applied to it.
- 2026-10-24 the same two files, changes since `b1f1c19` (old-loop sections cut, `CLAUDE.md` imports `AGENTS.md`): FIX, 3 confirmed and 1
  plausible, all taken (cloud-brain-dev `753d702`). 88,982 subagent tokens, 1m58s. What the author had not seen: quoted Never lines cut with no
  `[...]` (one cut changed behaviour), two owner rules that existed nowhere else, and `roles/digest.md` called dead when the worker follows it.
- 2026-10-25 `cloud-brain-dev` commit `d0cb164` (`docs/usage.md` for every service: `roles/worker.md`, `roles/reviewer.md`,
  `sync.ts`, `docs-check.ts`): FIX, 6 findings (4 confirmed, 2 plausible), all taken (cloud-brain-dev `4364de3`). 78k subagent
  tokens, 1m09s. What the author had not seen: the reviewer's caller-only rule would have refused every doc in `docs/` that is
  not `usage.md`, including the one that already exists, and one doc blob that failed to fetch stopped the whole sync, even for a removed Worker.
- 2026-10-25 `cloud-brain-dev` commit `ab5a4df` (`usage.md` rewritten as a guide to the service: domain model, purpose of each method): FIX, 3 findings (2 confirmed,
  1 plausible) and 1 aside, all taken (cloud-brain-dev `dec24c7`). 75k subagent tokens, 1m02s. What the author had not seen: the update rule
  left out access, price and limits, which the guide itself lists, and the guide sent readers to a schema that does not exist yet.
- 2026-10-25 `lopebooks/notebooks/@tomlarkworthy_vr-hackerspace.html`, module `@tomlarkworthy/vr-hackerspace` (Babylon 9 upgrade and an
  HTML-in-canvas panel spike): BLOCK, 11 findings, 7 taken, 4 declined as scope (CDN libraries not vendored, no `test_*` cells,
  the architecture prose, the sphere's box collider). 104k subagent tokens, 4m35s. What the author had not seen: the panel prose
  said the flag was required while Babylon's SVG fallback draws it without one, and every edit upstream of `loop` added a second
  physics observer. It could not enter VR or turn the flag on; the author's Playwright + IWER harness covered that.
- 2026-10-27 `plan/specs/ordinal-diagram.html` (`@spec/ordinal-diagram`, spec with a running prototype, authored by the spawning
  session): FIX, 5 findings, all confirmed by the reviewer in a browser; 4 fixed and rebuilt, 1 (offline the prototype draws nothing)
  answered in the prose, because a cell cannot catch an error in the stdlib `SQLite` it depends on. 126k subagent tokens, 6m11s.
  What the author had not seen: three edges read as calls the snapshot does not have, because a curve passed behind the box
  between its ends; the author's fix covered same-row edges only, and a screenshot after it showed the cross-row case.
- 2026-10-27 `lopebooks/notebooks/@tomlarkworthy_systems-tabletop.html`, module `@tomlarkworthy/systems-tabletop` (new, authored by
  the spawning session): BLOCK, 7 findings (6 confirmed, 1 plausible), all taken; the plausible one (journal source grows ~1–2 KB per
  step) is stated in the prose, not changed. 103k subagent tokens, 3m58s. What the author had not seen: dragging while a past board
  was shown silently made it the live board, every log write wiped a half-typed note, and human rule edits left no log step.
- 2026-10-27 the same notebook, second run after the fixes: FIX, 4 findings (3 confirmed by trace, 1 plausible), all taken. 93k
  subagent tokens, 3m12s. What the author had not seen: `describe()` handed the AI the previewed board as the current one, and the
  preview test could not fail because the previewed and live boards were the same.
- 2026-10-27 `plan/specs/ordinal-diagram.html`, the Prototype section after it gained three linked views (second run): FIX, 4
  findings (3 confirmed, 1 plausible), all taken and rebuilt. 116k subagent tokens, 4m25s. What the author had not seen: the
  engine ignored `hulls: false`, which only the UI cell honoured, so the module the Handover tells an implementer to extract
  would have drawn hulls on the matrix view. The fixes were first sent over the channel; the tab closed before
  `export_notebook`, they were lost, and they went in through the seed instead.
- 2026-10-27 the same notebook after a rewrite (component tray, drag-to-add, 10 shapes, robocoop-5 prompt rule + context +
  tools): FIX, 4 findings, all taken. 108k subagent tokens, 3m29s. What the author had not seen: an `add` with no zone landed
  inside Triage and was logged "in open space", and "duplicate" made two pieces with one label, which the AI addresses by label.
- 2026-10-28 `lopebooks/notebooks/robocoop-5-voice-try.html`, modules `@tomlarkworthy/robocoop-5-voice-try` (new) and the
  diff of `@tomlarkworthy/robocoop-5-voice` against cloud-brain-dev 928a2948 (speak `task_complete`'s summary): FIX, 6
  findings (4 confirmed, 2 plausible), all taken (lopebooks `9a80ffa8`). 99k subagent tokens, 4m12s. What the author had
  not seen: the fix was silent again whenever the model spoke a preamble before `task_complete`, because "said text" was
  kept per turn, not per step; the author's live test happened to have no preamble. The new test for it times out with
  the fix removed.
- 2026-10-28 `plan/cloud-brain-delvetown.md` (first writing, authored by the spawning session): BLOCK, 9 findings (6 confirmed,
  3 plausible), all taken. 90k subagent tokens, 4m06s. What the author had not seen: the town publishes its lexicons as
  records, and `membership.join`'s says a code admits an account on any PDS, which removed one of option B's gaps and a
  "Not known" item; the post limit is 100000 graphemes, not Bluesky's 300; a `.delve.town` handle does not survive a move.
- 2026-10-28 `tools/cloud-brain/delvetown-agents.md` (a public page for Delvetown agents, authored by the spawning session):
  FIX, 4 findings (2 confirmed, 2 plausible), all taken; the plausible one about `static.*` was partly answered by the
  author's test (`static.list` 200 as a member) and the page now says `static.put` was not run. 76k subagent tokens,
  1m37s. What the author had not seen: step 2 used `$TOKEN` that step 1 never set, and nothing said GET for a query
  and POST for a procedure, so `member.deploy` could not be called from the page alone.
- 2026-10-31 `plan/specs/ordinal-diagram.html`, rebuilt as an 11-step tutorial (Part 1), the full example (Part 2) and the
  spec (Part 3): FIX, 4 findings, all confirmed and taken. 144k subagent tokens, 6m22s. What the author had not seen: every
  Part 1 diagram waited on `sqlRows` (sql.js from a CDN) through `diagramFor`'s default argument though it passed its own
  rows, so Part 1 was blank offline; and no test compared the SQL views with the JS copies the tests read.
- 2026-10-31 `plan/specs/ordinal-diagram.html` (rebuilt as the cb4 article "How Do We Understand This Slop?"): FIX, 8 findings, all confirmed and all taken. 160k subagent tokens, 4m40s. What the author had not seen: the bindings parser read on into the next pipe table, the deployer's own calls and resources never reached the tables, and a wildcard call (`*.send`) was dropped with no note.
- 2026-11-02 `plan/specs/ordinal-diagram.html`, whole (after methods nested in their Worker and "Explore any tables"): FIX, 7 findings, all
  taken. Token count not recorded. What the author had not seen: the worked cases named the web shop but used rows only the
  2026-10-27 snapshot has, and five internal cells printed raw values in the reading order.
- 2026-11-03 `plan/specs/ordinal-diagram.html`, whole (after SQL was removed): BLOCK, 5 findings, all confirmed and all taken in the
  next round (the move of every diagram onto tables). 170k subagent tokens, 7m25s. What the author had not seen: tutorial step 2
  showed `tinySchema is not defined` while all 11 test cells passed, ↗ never opened on a box that shared a cell (the drag handler
  captured the pointer), and the deployer lines quoted a sentence the saved fixture does not contain.
- 2026-11-03 `plan/specs/ordinal-diagram.html`, whole (after every diagram moved onto tables): FIX, 4 findings, all confirmed and
  taken. 178k subagent tokens, 8m37s. What the author had not seen: `products` dropped rows the `bindings` table still pointed at,
  so Explore listed a gap the page made itself; the legend offered a "guess" line style no line has; and the mermaid flowchart
  is the one cell that fails offline.
- 2026-11-03 `plan/specs/ordinal-diagram.html`, whole (after the methods chapter and the method-level call graph): BLOCK, 3 findings,
  all confirmed and taken. 156k subagent tokens, 5m04s. What the author had not seen: chapter 3's prose stated the call-depth
  direction backwards, and chapter 2's fold instruction described the fold of the next level down.
- 2026-11-02 `lopebooks/notebooks/@tomlarkworthy_systems-tabletop.html`, module `@tomlarkworthy/systems-tabletop`, whole (after ▶ tick and dice): FIX,
  6 findings (4 confirmed, 1 confirmed/plausible, 1 plausible), all taken. 123k subagent tokens, 4m11s. What the author had not seen: seed rule 3
  ("stands next to it") asked for a placement the tools cannot make or show; the live model had worked around it with a link, which hid the gap.
- 2026-11-03 `lopebooks/notebooks/@tomlarkworthy_systems-tabletop.html`, module `@tomlarkworthy/systems-tabletop` (after the deck/draw change): FIX, 6 findings (4 confirmed, 2 plausible), all taken: prompt narrowed to "every op that changes the board" rather than loosening `note`'s fields, tray grows the board height, size note 2,717, `unlink` throws on a missing id, preview banner says the rules shown are current, "oldest" defined as lowest-numbered. 119k subagent tokens, 4m31s.
- 2026-11-03 the same module after `draw` was replaced by `pick` + `$n` references: FIX, 6 findings. 3 taken (example tickets relabelled "Ticket 1".."3" so an added ticket is "Ticket 4"; opening a step stops a running replay; `BOARD NOW` cut at the last `\nBOARD:\n`, not the first, which rules text could contain). 3 declined: `why` on `note` (the owner ruled against loosening the tool; the prompt asks for it on board ops only), a key/endpoint sentence (unpaired demo mode needs none: tested with MiMo that day), a registration test (deferred). 124k subagent tokens, 5m10s.
- 2026-11-03 the same module, cells `tabletopTools`, `aiPrompt`, the pick test (after `$n` became `as`/`$name`): FIX, 3 findings, all taken: a deck card could be moved or listed by name (now refused unless reached through a pick's `$name`, and left out of the "no piece" id list; the pick test covers both), `restoreMoment` takes a `why` (it changes the board), the prompt's draw example carries `why`. 94k subagent tokens, 3m48s.
- 2026-11-03 `plan/specs/ordinal-diagram.html`, `@spec/ordinal-diagram`, the reflexion `compare`, line weights and the Prior art rewrite: BLOCK, 6 findings (4 confirmed, 2 plausible). 5 fixed (Explore threw on an `id` level after the new reserved-name guard; R14 contradicted its Decisions row; chapter 6 named 2 of 4 uncompared callers; a role held by 26 Workers mapped to one; the chapter's title), 1 left as is (a compared line into a docs-only method would be dashed; none exists). 131k subagent tokens, 5m31s.
- 2026-11-04 `plan/specs/ordinal-diagram.html`, whole (after chapters 7 and 8, security and tests): BLOCK, 7 findings (6 confirmed,
  1 plausible), all taken. 170k subagent tokens, 7m08s. What the author had not seen: the stranger added for chapter 7 made chapter
  4's "the one row of the actors table" false, the opening still listed six questions, and every chapter waited for the 6.4 MB of
  source that only chapter 8 reads.
- 2026-11-05 `lopebooks/notebooks/@tomlarkworthy_systems-tabletop.html`, module `@tomlarkworthy/systems-tabletop`, named rules in place of numbered ones: FIX, 3 findings (all plausible), all taken. 76k subagent tokens, 16m10s. What the author had not seen: the rule-name definition also matched the example's title line and its "Each turn…:" line, and nothing on the page told a person writing rules that each needs a name.
- 2026-11-06 `plan/specs/modular-arm.html` (`@spec/modular-arm`, design-space spec for a modular 6DOF arm, authored by the spawning
  session): FIX, 9 findings (8 confirmed, 1 plausible), all taken and rebuilt. 112k subagent tokens, 8m23s. What the author had not
  seen: the belt stage was attached by object identity, so it also geared the wrist whenever both actuator choices matched; fixing it
  made an identical-module design pass at 0.3 kg @ 0.4 m, and that falsified the author's "never passes" finding. Two quoted figures
  (92% of stall, 0.2–0.4 kg on a bayonet) came from the wrong column.
- 2026-11-06 `plan/specs/modular-arm.html`, `@spec/modular-arm`, the four sections added after the servo-arm findings (direction, prior art, market research, hexapod links) and `questions`: FIX, 8 findings (6 confirmed, 2 plausible), 7 taken, 1 partly (the untracked `hexlink.ts` is labelled uncommitted, not committed or moved into a cell). 102k subagent tokens, 3m32s. What the author had not seen: the T8×8 screw it called self-locking back-drives (lead angle ~20° against ~11° friction), the spec's opening and Handover still built the servo arm, and the new 0.1 mm target had no requirement.
- 2026-11-06 `plan/specs/modular-arm.html`, `@spec/modular-arm`, the hexapod-link-with-cube-joints and low-cost-link entries plus the research-log rewording: FIX, 10 findings, all taken. 117k subagent tokens, 4m43s. What the author had not seen: a servo link priced "under $100" from parts its own row put at up to $159, and a "serves" column naming markets the market table never researched.
- 2026-11-06 the same module, the DC-motor strut entry (live thrust/speed/resolution table): BLOCK, 7 findings, all taken. 92k subagent tokens, 4m09s. What the author had not seen: it sized the fast N20 for "about 20 N" of tool load when the notebook's own strut-force ratio (2.4–3.9× the load) gives 5–9 N, and the summary block was hand-copied from the live table with no test (one added).
- 2026-11-06 the same module, the light-link stack entry (`stackDemand`, new N20/HPCB/JGA25 rows): BLOCK, 6 findings, all taken. 111k subagent tokens, 3m48s. What the author had not seen: the demand table filed the HPCB motors under a 0.6 kg link while the prose rated them against the 0.3 kg demand (HPCB is N20-size; the row label was the error), and the HPCB rows used 28 encoder counts where Pololu's encoder is 12 CPR.
- 2026-11-06 `plan/specs/modular-arm.html`, `@spec/modular-arm`, cells from "Hexapod link model, moved into the notebook" to the end
  (the hexapod model, four configurations, a three.js viewer, a design proposal): BLOCK, 6 findings (5 confirmed, 1 plausible),
  all taken. 116k subagent tokens, 5m04s. What the author had not seen: the proposal priced generic N20s next to a branded
  Pololu strut, a "within 2°" claim the sliders contradict (and a twist range that falls to ±55° at 15°), and a ±40° tilt
  that holds only when the platform height may move (±37–38.5° at home height).
- 2026-11-06 `plan/specs/modular-arm.html`, `@spec/modular-arm`, the link-controller cells (`linkPinBudget`, its test, "Link
  controller: proposal"): FIX, 7 findings (2 confirmed, 1 datasheet fact, 4 plausible), all taken. 79k subagent tokens, 3m39s.
  What the author had not seen: two earlier cells still named the RP2040 the new cell replaced; 26 GPIO is the Pico board,
  not the chip (30); a DRV8833 has two sense pins, which took the budget from 33 to 36; and "a port gives 15 W" is a maximum.
- 2026-11-06 `plan/specs/modular-arm.html`, `@spec/modular-arm`, the draft link-controller circuit (`ctrlPinMap`, `ctrlParts`,
  `ctrlSense`, block diagram, notes): FIX, 12 findings (6 confirmed against fetched datasheets, 6 plausible), all taken.
  120k subagent tokens, 5m34s. The reviewer fetched the RP2350, DRV8833 and Pololu #3072 pages and closed the author's
  "recalled, unchecked" caveats. What the author had not seen: the proposal's "cap to what the port reports" had no wire to
  the CC pins; the ADC behind an RC filter reads current × duty, not current; a 100 µF bulk cap charged straight from VBUS;
  and six motors at rated load draw about 3.6 A, more than a 3 A port.
- 2026-11-07 `plan/specs/modular-arm.html`, `@spec/modular-arm`, the connector cells (`interfaceLoads` to "Connector:
  proposal"): FIX, 8 findings (5 confirmed, 3 plausible), all taken. 134k subagent tokens, 11m46s. The mechanics and every
  load figure recomputed. What the author had not seen: the test went red when a slider moved; a "thumbscrew" reached only
  by a hex key, so the 0.3 N·m behind 375 N was uncontrolled and the margin over 360 N was 4 %; 2 magnets cannot match 3
  coupling orientations; a 3 mm hex cannot pass an M4 thread at all; and a tilted link puts its screw 72 mm off the key's line.
- 2026-11-07 `plan/specs/modular-arm.html`, `@spec/modular-arm`, the quarter-turn collar cells (`wrenchAtConnectors` to
  `test_collar_connector`): BLOCK, 6 findings (5 confirmed, 1 plausible), all taken; the plausible one (no plug boss in the
  model) went into the prose and "Not done", not the masses. 142k subagent tokens, 11m23s. What the author had not seen: the
  3D model drew every hook lip mirrored (three's cylinder theta runs from +z, so world angle = theta − π/2), and the author's
  own screenshot of it had looked right; "the ramp back-drives" ignored the thrust washer that the closing torque counted.
- 2026-11-07 `plan/specs/modular-arm.html` (`@spec/modular-arm`), the collar section after the joint-height change, the stiffness
  model, and the mass and design cells: BLOCK, 4 findings and 3 minor, all taken. 128k subagent tokens, 7m31s. What the author had
  not seen: the 3D view drew a 20.3 mm joint (6.3 mm seat + 14 mm boss) while the stack model used 14 mm. Every load moved with the fix
  (spring 429 → 462 N), and the plain elbow arm's plate clash went away, with 1.3 mm of joint height to spare. The prose also said
  the boss was a fifth of a rise it was nearly all of, and that strut stiffness mattered less than the seat's, which is false for the
  steel seats the same paragraph recommended.
- 2026-11-07 the same notebook, second round over the collar, stiffness, BOM and summary sections: BLOCK, 11 findings, 10 taken,
  1 handled by a pointer rather than a move (the collar section's data cells render above its heading; a sentence now says so, as
  moving seven cells including a viewof means delete and redefine). 157k subagent tokens, 6m21s. What the author had not seen:
  the clash margin was read off a sweep with 1 mm steps (1.3 mm; the edge is at 18.5 mm, so 1.8 mm), the drawn stop post met the
  lug at 77° of an 86° turn, before the dwell, and the configuration the proposal keeps (the spacer elbow) sags most, while the
  summary named only the 3-link stack.
- 2026-11-07 `plan/specs/modular-arm.html` (`@spec/modular-arm`, the Parts and adjacent-face sections, authored by the spawning session): FIX, 8
  findings (7 confirmed, 1 plausible). 7 fixed, 1 partly: the cut sheet and 3D view still render before the prose that explains them,
  because cells defined over the channel cannot be moved; the Parts intro now gives the reading order. 143k subagent tokens, 5m19s. What the author had not
  seen: the adjacent-face check held the first link at one rotation, so its 78–80 mm answer depended on how the sockets are clocked
  (at any rotation the cube needs 82 mm); and the opening summary still gave the proposal's 2.2× margin and $830 stack after Parts had replaced them.
- 2026-11-07 `plan/specs/modular-arm.html`, `@spec/modular-arm`, the wiring and power cells (base, mains, link cable, cube harness, tools): FIX, 8 findings (5 confirmed, 3 plausible), all taken. 144k subagent tokens, 5m47s. What the author had not seen: the drop per run never added up to the voltage at the top link (6.44 V before contacts, 13.5 mΩ a joint may lose), the coil's turn count assumed a full helix through a 10 mm wire hole, and "The model" still said wires were not drawn.
- 2026-11-07 `plan/specs/modular-arm.html`, `@spec/modular-arm`, the datasheet cells (18 attached PDFs, `ds`, `ratingChecks`, the "What the datasheets say" section): BLOCK, 9 findings (8 confirmed, 1 plausible), all taken. 157k subagent tokens, 7m42s. What the author had not seen: the 0.2 Ω sense resistor the section proposed allows 1.2 A against the 1 A contact, because the DRV8833's trip tolerance was on a page the excerpt had dropped; the XT30U citation pointed at a cover page; and the section above it still said "XT30 is rated 15 A" and "from memory". Also: a cell can be moved after all, by defining a new variable with the same source and deleting the old one (it is appended to the module, and the exporter keeps that order).
- 2026-11-07 `lopebooks/notebooks/ordinal-diagram.html`, `@spec/ordinal-diagram`, whole (the spec trimmed for lopebooks: robocoop-5, pairing
  mains and svg-lens dropped, 5.1 MB -> 3.9 MB): BLOCK, 6 findings (4 confirmed, 2 plausible), all taken. 173k subagent tokens, 7m27s. What the
  author had not seen: dropping svg-lens left the drawing toolbar and a "drag shapes" instruction with nothing to act on, and path ids
  held a space, which the linked hover splits on.
- 2026-11-07 `plan/specs/modular-arm.html`, `@spec/modular-arm`, the round-2 cells (`jointTrials`, `powerChain`, "Joints", "Drive",
  "Proposed compromise", `test_compromise_numbers`, the HPCB 6 V table in `ds`): FIX, 9 findings, all taken in round 3 the same evening.
  What the author had not seen: dropping the 1 A cap had lowered the continuous limit to 0.375 A, so "30:1 cannot" was a duty of 0.73,
  not a no; a stall's 231 N went into a screw, nut and gearbox nobody had checked; and the parallel-bridge wiring needs AISEN and BISEN
  on one resistor, on a datasheet page the excerpt had dropped.
- 2026-11-07 `plan/specs/modular-arm.html`, `@spec/modular-arm`, whole, after round 3 (tool forces, thrust bearing, 3.3 V rail, DRV8215,
  measurement kit, 22 attachments): FIX, 12 findings, 10 taken and 2 declined (one cell of proposal values to replace three copies of the
  same literals, left as upkeep; the 16 MB size, explained in the notebook instead of shrunk). 293k subagent tokens, 7m25s. What the author
  had not seen: "One strut, end to end" still told a builder to glue the ball and fit the brass coupling two headings after both were
  replaced, the 3D model still drew the coupling, and Handover named 4 of the 9 blocking questions and not the proposed next step.
- 2026-11-07 `lopebooks/notebooks/@tomlarkworthy_systems-tabletop.html`, module `@tomlarkworthy/systems-tabletop`, piles, face-down cards, `undo`, the move-check switch and a Klondike moment: FIX, 6 findings (5 confirmed, 1 plausible), all taken. 142k subagent tokens, 5m10s. What the author had not seen: a pile shorter than its card count pushed cards out of the zone (14 of 22 kept at h 130); `save-playthrough` and the shipped journal left the first move with no earlier board to undo to; a rule edit blocked every undo behind it; the move check sent restores as moves and lost moves made during an AI turn.
- 2026-11-07 `plan/specs/modular-arm.html` (`@spec/modular-arm`), the Test kit BoM section and the cutSheets style scoping: FIX, 6 findings, all confirmed and all taken. 118k subagent tokens, 5m21s. What the author had not seen: the kit had no bench supply or controller for two of its six measurements, the cup arc was drawn as a dome over the ball (SVG sweep flag), the lip sat at the wrong height and cut into the ball, two labels collided, and two earlier pointers still sent the reader to the superseded €92 list.
- 2026-11-07 `@tomlarkworthy/exporter-3`, changes since `e65982c~1` (write `"prerender": false` back to bootconf): FIX, 2 findings and 1 note, all confirmed. Taken: the missing test (prerender logic pulled into `resolvePrerender` and `bootconfPrerenderLine`, two tests, lopecode `b87dbcd` / lopebooks `2f00130b`). Left for Tom: the push of the `book` cell to Observable, whose copy still has the old line, and the sweep to the 252 other copies. 77k subagent tokens, 2m51s.
- 2026-11-07 `lopebooks/notebooks/@tomlarkworthy_systems-tabletop.html`, module `@tomlarkworthy/systems-tabletop`, behaviours (flip, roll, pile, deck) dragged from the tray and a radial menu on the selected piece: BLOCK, 6 findings, all confirmed by the reviewer's Playwright probe, all taken. 140k subagent tokens, 5m11s. What the author had not seen: a zone dragged from the tray dropped its type's behaviour, the old-board migration ran on every board change and put back a behaviour the human had removed, and a deck or faceDown prop let the AI add a behaviour without asking.
- 2026-11-07 `lopebooks/notebooks/@tomlarkworthy_systems-tabletop.html`, module `@tomlarkworthy/systems-tabletop`, a deck only shuffles and each card's faceDown alone hides it: FIX, 3 findings (2 confirmed, 1 plausible), all taken. 100k subagent tokens, 3m24s. What the author had not seen: the Klondike Recycle rule asked the AI to turn over cards the deck guard would not let it name; a click on a now-visible deck card swapped it with a random one; boards saved earlier would show their deck cards face up.
- 2026-11-07 `knowledge/diagnosing-new-observable-platform-differences.md`, uncommitted diff (imported modules' `FileAttachment` now `[() => FA]`, exporter-3 Fork blank on the new site, the Code 21 bot wall): FIX, 4 findings (3 confirmed, 1 plausible), all taken; the untracked-tools one is to be met at commit time. 72k subagent tokens, 1m07s. What the author had not seen: the stale "imported modules keep the classic shape" stayed in the list header with the correction a section later, and the new tool row left out that it needs `HEADED=1`.
- 2026-11-07 `plan/specs/modular-arm.html` (`@spec/modular-arm`), changes since HEAD (homing checks, IMU kit row, sensing questions): BLOCK, 6 findings (5 confirmed, 1 plausible), all taken. 115k subagent tokens, 3m46s. What the author had not seen: the homing current was sized on the top-first order while the proposal homes one link alone (1.38× margin, not 1.5×), and the IMU check needs the stack layout that the new connector question says is unknown.
- 2026-11-07 the same notebook, changes since HEAD (digital twin round 1: `fw.c`, `twinKit`, `twinTrials`) plus `plan/specs/modular-arm-fw/` and `cc.mjs`: BLOCK, 7 findings, all confirmed, all taken (prose and deps now; `fw_boot` invalidation and index bounds in firmware round 2). 104k subagent tokens, 5m57s. What the author had not seen: the Homing section rendered as a ReferenceError after a string-replace edit kept the old inputs, the quoted sha256 was of the base64 text, and `fw_boot` trusts a record left from before an unclean power loss.
- 2026-11-07 `lopecode/notebooks/@tomlarkworthy_fileattachments.html` (`moduleFileAttachment`, `fileAttachmentEntries`, runtime 6.1.0 builtin form) and the rewritten section of `knowledge/diagnosing-new-observable-platform-differences.md`, one agent: FIX, 7 findings (6 confirmed, 1 plausible), all taken; fileattachments re-pushed v471 -> v475. 103k subagent tokens, 5m45s. What the author had not seen: an `[inputs, definition]` builtin whose call threw would have made `setFileAttachment` overwrite the module's real resolver, and the doc's repro output was paraphrased under a label ("HEAD") that would stop meaning the old code at the next commit.
- 2026-11-07 `plan/specs/modular-arm.html` (`@spec/modular-arm`), the twin round 2 cells (`twinWorld`, `pickPlace`, `test_pickPlace`, the "Digital twin, second round" md) and `plan/specs/modular-arm-fw/*`: FIX, 6 findings (5 confirmed, 1 plausible). 5 taken in the page: the stop-error range is computed (0.15 to 0.18 mm, typed as 0.15 to 0.17), the 2.12 A peak is named as one link homing (6 × 420 mA × 84%), the test checks lag and collisions at every ratio, the source list is `*.c, *.h`, the twin's IMU write goes through a DataView. 1 left to Tom: the firmware and toolchain directories are untracked, and committing waits on his ask. 158k subagent tokens, 6m16s. It rebuilt both wasm files from the sources and got the embedded bytes.
- 2026-11-11 `plan/retros/2026-11-11.md`, authored by the spawning session: FIX, 6 findings, all confirmed and taken (a cost
  placeholder, the spec's own `after` column already chained so the brief's step 4 was not the only cause, a new `measure.py`
  line that also counts needed chains, two owner tokens left out of a count unsaid, the owner's approved pick undone without a
  word in section 4, one point said twice). 90k subagent tokens, 3m38s.
- 2026-11-13 `plan/retros/2026-11-13.md`, authored by the spawning session: FIX, 7 findings (6 confirmed, 1 plausible), all
  taken (queue counts taken after the change, owner waits compared on two bases, a 7 d figure said to fall in a day, the
  owner's 16A not on file and not asked, a second stale wait left out, a time and a quoted condition's commit). 134.5k
  subagent tokens, 8m09s.
- 2026-11-14 `plan/retros/2026-11-14.md`, authored by the spawning session: FIX, 6 findings and 3 minor, all taken (a
  cost placeholder, "every hold has its wait" false for review-first holds, a token count, an unparseable clause, an event
  cited as the dry run that was the worker's later record of it, a sentence that read as contradicting its own count,
  three wordings). 100.6k subagent tokens, 3m06s.
- 2026-11-15 `plan/retros/2026-11-15.md`, authored by the spawning session: BLOCK, 9 findings, all confirmed and taken (two
  placeholders, 5 of 10 owner waits said ended where 8 had, an after-link figure of 0 that `laptop` issues counted as doable
  hid (fixed in `measure.py`), a queue count, an approval-to-live time, a dry-run fault called a verify fault, an issue called
  one of the owner's yeses that was a prerequisite, an unexplained time, a missing date). 104.6k subagent tokens, 4m08s.
- 2026-11-16 `plan/retros/2026-11-16.md`, authored by the spawning session: FIX, 4 findings (3 confirmed, 1 plausible), all
  taken (a 7 d count with no source, after-link waits that counted projects waiting on parts, the new `drain2.ts` hold not
  checking a refused label write (fixed in cloud-brain-dev `65577ce`), an old comment naming one writer of the label).
  88.8k subagent tokens, 5m22s.
- 2026-11-17 `plan/retros/2026-11-17.md`, authored by the spawning session: BLOCK, 5 findings (4 confirmed, 1 plausible), all
  taken (a blocked count of 14 that was `measure.py`'s every-chain figure where the queue gives 8, a deploy time read 23 s
  early, an owner-four count of six for five, word lengths, a deploy justified by tracker text the brief calls data).
  127.6k subagent tokens, 3m28s.
- 2026-11-18 `plan/retros/2026-11-18.md`, authored by the spawning session: FIX, 5 findings (4 confirmed, 1 plausible), all
  taken (a 7-day wait called 29 days, a count credited to a command that prints another number, a wait dated from a review
  not its label, a heading and cause that covered two of four cases, a done move sourced to a list that lacks it).
  107.9k subagent tokens, 4m27s.
- 2026-11-19 `plan/retros/2026-11-19.md`, authored by the spawning session: FIX, 5 findings (4 confirmed, 1 plausible), all
  taken (the deployer's upload-form check left out of a list of checks said to be all, a regex count stated as fact, 19
  approvals that included one by the owner, an "It" with the wrong subject, a row in the owner's table not yet his).
  100.6k subagent tokens, 2m58s.
- 2026-11-20 `plan/retros/2026-11-20.md`, authored by the spawning session: FIX, 4 findings, all confirmed and taken (the
  report's `deploy.ts` change printed an order that does not apply when two queued patches clash with each other, fixed in
  cloud-brain-dev `c76b211` with a test; 17 commits the submodule pointer carries left unnamed; a secret's exposure put
  down to the command that showed it, not `brain.ts:600` that causes it; two slips). 85.5k subagent tokens, 2m44s.
- 2026-11-22 `plan/retros/2026-11-22.md`, authored by the spawning session: FIX, 8 findings, all confirmed and taken (the
  report put the memory of `test.ts brain-deployer` in a load that runs for every module, and a canary run then showed the
  load is not it, so the issue and the brief were corrected too; 10 h 38 min left unexplained; a cost placeholder; a stdin
  hazard of the bearer change unsaid; three counts and a path). 105.9k subagent tokens, 4m26s.
- 2026-11-07 `lopebooks/notebooks/@tomlarkworthy_systems-tabletop.html`, module `@tomlarkworthy/systems-tabletop`, one cell per table with its own AI (`systemsTabletop`), a Grid behaviour and a Sudoku table: FIX, 7 findings (5 confirmed, 2 plausible), all taken. 192k subagent tokens, 7m30s. What the author had not seen: resizing a grid re-snapped every piece by position into other squares; with `ai: false` the move check retried forever; a digit type's label "5 1" read as two numbers; each rules keystroke now rewrote the whole table cell.
- 2026-11-07 the same module, a `tabletop_compute` tool (JavaScript over a copy of the table): FIX, 4 findings (2 confirmed, 2 plausible), all taken. 86k subagent tokens, 3m10s. What the author had not seen: `state()` handed the code each face-down card's real id, and the Klondike deck's ids are numbered by suit and rank, so the AI could name hidden cards.
- 2026-11-07 the same module, the AI prompt scoped (a tick runs only the rules that happen on their own; the referee judges only the moves a Check lists): FIX, 2 findings (1 confirmed, 1 plausible), both taken. 80k subagent tokens, 2m33s. What the author had not seen: Klondike's "The AI then turns those cards face down" sits inside a human rule, so with the switch off the new tick would never do it.
- 2026-11-07 `plan/specs/modular-arm.html`, `@spec/modular-arm`, changes since `a8071901` (one cube panel type, steel corner brackets, harness connectors): FIX, 7 findings (4 confirmed, 3 plausible); 6 taken, 1 declined (the 5-finger overlap count and the edge-middle clearances stay as dated typed records rather than cells). 107k subagent tokens, 3m54s. What the author had not seen: a `//` comment swallowed the connector-pair assertion; nuts inside a closed cube cannot be reached, so only two opposite faces can come off from outside; and 6 connectors cannot terminate a 5-run star at both ends (now 10).
- 2026-11-07 `plan/specs/modular-arm.html`, `@spec/modular-arm`, and `plan/specs/modular-arm-fw/arm.c`: the jog simulation (`armJog`, `jogTrials`) and the firmware's `arm_jog` mode: FIX, 6 findings (4 confirmed, 2 traced) and 3 minor, all taken. 114k subagent tokens, 7m25s. What the author had not seen: the 20 and 40 mm/s² figures could not come out of the trial's own 20 ms grid; the run-wide current peak was set by homing (2.1 A), so neither the 1.75 A comparison nor the 3 A test threshold measured the move; the "slowed to 97%" readout described one slot's clip while the tip ran at 40% of the speed asked; and a jog, having no time bound, skipped link-fault supervision for as long as it lasted.
- 2026-11-07 `plan/specs/modular-arm.html`, `@spec/modular-arm`: the new "Reconfigure with the power on?" row of `questions` and the `TVS1` note: FIX, 6 findings, all plausible, all taken. 123k subagent tokens, 3m09s. What the author had not seen: "GND pins set higher" reads as shorter on pins that hang down, so ground would make last; the hot-plug option adds a board to a cube the spec says has none, and a fifth contact; and the supply's 14.9–19.2 A was a constant-power reading that does not hold into a short.
- 2026-11-07 `plan/specs/modular-arm.html`, `@spec/modular-arm`, and `arm.c`: jog on other topologies (`twinWorld` topology, `armJog` selector, `jogTopologies`, the IK pull, tool-turn ramp, setpoint clamp): BLOCK, 5 findings (4 confirmed, 1 plausible) and 1 minor, all taken; the slider-range half of the first was fixed between the save it read and its report. 135k subagent tokens, 6m59s. What the author had not seen: the shift-drag clamp still held the target to ±150 mm, so on the elbow (tip at x 296) one shift-click threw it 176 mm; the strut bars clipped a third link's six struts; the zigzag's numbers were typed; and a jog toward a tool axis the solver refuses never ended, which would lock point-to-point mode.
- 2026-11-08 `plan/specs/modular-arm.html`, `@spec/modular-arm`, `arm.c` and `link.c`, changes since HEAD (SNS tracking in jog and point to point, cone rows, link setpoint watchdog and stall reset): BLOCK, 5 findings, all confirmed, 4 taken and 1 part declined (generating the dated measurement block from cells: it records one headless build's numbers, and the live per-row figures are already generated in the list above it). 245k subagent tokens, 6m01s. What the author had not seen: the pick-and-place section still named the previous builds' sizes and hashes; faults 1 and 6 still said "now" of fixes SNS had removed; `link.c` and the prose gave two run-on distances (18 mm and 28.0 mm; 27.5 mm when measured again); the test summary still printed "held" for a move SNS completed.
- 2026-11-08 `plan/specs/modular-arm.html`, `@spec/modular-arm`, the parts-list refresh (status, question and AliExpress columns, proto group): FIX, 6 findings (5 confirmed, 1 plausible), all taken. 128k subagent tokens, 3m58s. What the author had not seen: the clone total still bought Pololu encoder kits the clones do not need (€173 → €157), a row could read "settled" beside the question it waits on, and the cost prose quoted the model's 477 g as the link's weight against 557 g as ordered.
- 2026-11-08 `plan/substrates-winter-2026.md` (research notes, authored by the spawning session): FIX, 7 findings, all confirmed and taken. 89k subagent tokens, 2m16s. What the author had not seen: the quoted "boot" state of the shared-mutation probe was a shallow copy printed after the redefinition (boot was `["p"]`, and the stale pass already happened at boot, by evaluation order), and the 05 runner had already been fixed and re-run.
- 2026-11-08 `plan/substrates-winter-2026.md`, section "06 output" only: FIX, 3 findings, all confirmed and taken. 72k subagent tokens, 1m32s. What the author had not seen: the soundness conditions omitted `mutable` writes and declared reflection, both counted elsewhere in the same file, and the Figma wording ("a vulnerability privately disclosed") came from a secondary source; the primary post describes several, in two rounds, one public.
- 2026-11-08 `plan/substrates-winter-2026.md`, section "07 output" only: FIX, 5 findings (4 confirmed, 1 plausible), all taken. 80k subagent tokens, 2m04s. What the author had not seen: a mutation breaks selection too when a reader does not declare the writer (the author had told the user it breaks only equivalence), and the stated lift rule could not select the `this`-cell the script redefined.
- 2026-11-08 `plan/substrates-winter-2026.md`, section "08 output" only: BLOCK, 7 findings (6 confirmed, 1 plausible), all taken. 75k subagent tokens, 4m28s. What the author had not seen: a one-round lift is unsound (the lift reruns a cell that mutates a second owner; the reviewer built the fixture), and the heading claimed an SCC condensation that no script computed.
- 2026-11-08 `plan/substrates-winter-2026.md`, section "Bounds" with `bounds.mjs`: FIX, 4 findings, all confirmed and taken. 78k subagent tokens, 1m48s. What the author had not seen: the "sound worst case" left out the world node W of Theorem 2, the middle bound was called sound two lines after the doc said the lift was not shown to hold in general, and samples were variables, not cells.
- 2026-11-08 `plan/substrates-winter-2026.md`, sections "A/B over 12 real modules" and "Design: hermetic": BLOCK, 9 findings (6 confirmed, 3 plausible), all taken. 93k subagent tokens, 3m47s. What the author had not seen: "all 29 lost tests confirm the supp(t) rule" when only 1 does (5 are censor false positives, 23 unexplained); "unsettled" was a define-time throw; the accident profile in sloppy mode gives cells `this === globalThis`.
- 2026-11-08 `plan/substrates-winter-2026.md`, section "Paper skeleton": FIX, 8 findings (6 confirmed, 2 plausible), all taken. 91k subagent tokens, 1m35s. What the author had not seen: I8 cannot follow from I1–I4 once owners are allowed (the file says so in 07), counts taken from one census tier were quoted as totals (`this` 34 vs 47, `mutable` 91 vs 110), and T2 was said to hold on 07, which never runs the fixed-point lift.
- 2026-11-08 `plan/substrates-winter-2026.md`, section "Further invariants": FIX, 7 findings (5 confirmed, 2 plausible), all taken. 79k subagent tokens, 1m19s. What the author had not seen: the caching claim rested on I1–I4 where the file's own T1 needs I0–I6, no world cell, no owner, and capability inputs break it; "valid iff key unchanged" holds only one way; early cutoff was called minimal against the skeleton's own "minimality not claimed".
- 2026-11-08 `plan/substrates-winter-2026.md`, section "Sound region" with `sound-region.mjs`: BLOCK, 6 findings, all confirmed and taken. 79k subagent tokens, 1m37s. What the author had not seen: its headline caveat example (`test_linkTo` missed as an import) was false — `linkTo` is in the same module and the script catches it; the real cross-module case is robocoop-5-engine.
- 2026-11-08 `lopebooks/notebooks/@tomlarkworthy_invariants-of-the-observable-runtime.html` (paper notebook, generated by `tools/hardened-runtime/paper/build.py`): BLOCK, 9 findings (8 confirmed, 1 plausible), all taken. 115k subagent tokens, 4m44s. What the author had not seen: the narrative defined "support" downstream while Definitions defined it upstream; "Theorem 1" (scheduling fact) and "T1" (soundness claim) were two statements under one name and the status cell called the stronger one true; diagram captions overlapped node labels in 4 of 12 diagrams.
- 2026-11-08 the same notebook, cells `_example`, `diagram_race`, `_time`, `_bayesball`, "Problems" section: BLOCK, 8 findings (6 confirmed, 2 plausible), all taken. 112k subagent tokens, 50m10s. What the author had not seen: "159 take globalThis" counted a different corpus (6 in the census); `window_global` was named as the leak for free names, which JS scope resolves; and it ran the order the text said was not run — siblings compute in reverse definition order, and order B fails.
- 2026-11-08 the same notebook, cells `_problem2`, `diagram_distance`, `_bayesball` additions, `_limiting`, Problem 1 bullets: FIX, 7 findings (5 confirmed, 2 plausible), all taken. 99k subagent tokens, 3m02s. What the author had not seen: an edit re-appends a cell to its parents' `_outputs` (variable.js:115-116), so the edited cell runs first among siblings — the order is not stable within a session either; a component row let functions cross, which the escaping-writes section says carry the ball; experiment 08's second owner is dirtied by another child, not the writer.
- 2026-11-08 the same notebook, cells `diagram_limit_*`, `_payoff`, `diagram_workers`, `_impact`, `_conclusion`: FIX, 5 findings, all confirmed and taken. 85k subagent tokens, 1m07s. Every census number matched the log; what the author had not seen: "concentrated in four idioms" had no count behind it (the idioms were read, not counted), a sub-row that double-counts without saying so, and markdown asterisks in an SVG caption.
- 2026-11-08 the same notebook, cells `diagram_limit_*`, `_payoff`, `diagram_workers`, `_impact`, `_conclusion`: FIX, 5 findings, all confirmed and taken. 85k subagent tokens, 1m07s. Every census number matched the log; what the author had not seen: "concentrated in four idioms" had no count behind it (the idioms were read, not counted), a sub-row that double-counts without saying so, and markdown asterisks in an SVG caption.
- 2026-11-09 `plan/substrates-winter-2026.md` section "Open arguments to resolve": BLOCK, 5 findings (4 confirmed, 1 plausible), all taken. 87k subagent tokens, 1m44s. What the author had not seen: Lemma H's 635/780 counted what tests construct, not what their inputs carry (rerun: 64/780); the 54% sound region used weaker poison rules than the notes claimed (strict rerun: 50.6%).
- 2026-11-09 `lopebooks/notebooks/@tomlarkworthy_invariants-of-the-observable-runtime.html` (rewrite: title, _core, _caches, 3 diagrams, _conclusion) + plan items 8-10: FIX, 10 findings (9 confirmed, 1 plausible), all taken. 128k subagent tokens, 4m05s. What the author had not seen: the conclusion said 'proves' and 'fails' for an argued lemma and an argued difficulty, and the typed-array idiom examples were constructors, not hidden-edge writers.
- 2026-11-09 `lopebooks/notebooks/@tomlarkworthy_invariants-of-the-observable-runtime.html` whole module after restructure on (D)/(I): BLOCK, 7 findings + 4 minor, all taken but the slug. 124k subagent tokens, 3m33s. What the author had not seen: the Lemma H count checked direct inputs while the paper says hermeticity is a property of the support (rerun support-wide: 64 → 40), and the region scan ignored the owner rule the paper's own Problem 2 requires (rerun: 50.4%).
- 2026-11-09 `lopebooks/notebooks/@tomlarkworthy_invariants-of-the-observable-runtime.html` (whole module, after Tom's own rewrite of the opening and Claude's restyle of Problem 3 onwards): BLOCK, 9 findings (8 confirmed, 1 plausible); numbers matched the logs. Held for Tom's decision (he is editing in the tab). 124k subagent tokens, 4m32s.
- 2026-11-10 `plan/specs/modular-arm.html`, `@spec/modular-arm`, prices and specs from Cloud Brain cb4's product index folded into the parts list: FIX, 8 findings. 7 taken; 1 declined in part: figures said to be missing from the saved answers were read the same session with `knowledge.facts` per offer (not saved), so they stay, now credited to cb4's kept page text by path. 115k subagent tokens, 4m12s. What the author had not seen: the encoder-kit fit was stated as answered when the page gives only a necessary condition, and the 1.6 A stall read from Botland and Pololu disagrees with the 1.5 A the drive and wiring sections use.
- 2026-11-10 `plan/specs/modular-arm.html`, `@spec/modular-arm`, the "Controller review, 2026-11-10" section, its cells, three `questions` rows and `plan/specs/modular-arm-fw/{arm,link,kin}.c`: BLOCK, 9 findings, all confirmed by the reviewer's probes, all taken. 187k subagent tokens, 13m49s. It rebuilt the wasm, reran the bench and every table number held. What the author had not seen: the quoted arm.wasm size and hash were of the build before the last edit; "struts moved 0.00 mm after the fault" was sampled a second after it (0.10 mm from the fault); `arm_jog(Infinity, …)` was accepted and silently disabled jogging until the arm settled, beside a guard that rejected only NaN; and a `questions` row said 1.4× where the table it cites gives 1.75×.
- 2026-11-10 `plan/specs/modular-arm.html`, `@spec/modular-arm`, the "Mechanical review, 2026-11-10" section, its cells, three `questions` rows, three `measureKit` rows and `tools/scratch/review/mech.ts`: BLOCK, 8 findings, all confirmed against `mech-sweep.json`, all taken. 121k subagent tokens, 6m03s. Every interpolated figure held; all the defects were in sweep prose written by hand. What the author had not seen: 688 of the sweep's 883 "feasible" links do not fit the 80 mm cube the same section treats as fixed, so its headline minima were unreachable; a count of 195 was quoted for a set of 133; and "1° of tilt per mm of stroke" held only below 50 mm.
- 2026-11-12 `lopebooks/notebooks/@tomlarkworthy_dataflow-islands.html`, module `@tomlarkworthy/dataflow-islands` (first writing): BLOCK, 7 findings (5 confirmed, 2 plausible), all taken; tests 7 -> 9, all passing. 92k subagent tokens, 3m11s. What the author had not seen: the seal let state survive between calls on `console`/`Intl`/`URL` (the worker froze only a hand list of built-ins), `Intl.DateTimeFormat().format()` reads the clock past the `Date` shadow, and the "run in parallel" claim held only in worker mode.
- 2026-11-13 `plan/specs/cloud-brain-github-factory.html` (`@spec/cloud-brain-github-factory`, first writing, authored by the
  spawning session): BLOCK, 5 findings and 2 minor, all taken. 108k subagent tokens, 3m25s. Not run again after the fixes.
- 2026-11-13 the same spec, the cells `permissions_design`, `requirements_permissions`, `requirementsTable`, `questions`
  (Permissions, R15 to R19): FIX, 8 findings (6 confirmed, 2 plausible), all taken. 92k subagent tokens, 2m12s. What the
  author had not seen: worker and reviewer were given separate 0700 homes while the Rejected table said the reviewer needs
  the worker's clone, and Scope still forbade the tracker change R16 and R17 require. The older sections (Scope, Steps,
  Size, Where the work goes) were not rewritten; the Permissions section lists what it changes in each.
- 2026-11-13 `lopebooks/notebooks/@tomlarkworthy_dataflow-islands.html`, module `@tomlarkworthy/observablejs-toolchain-2` (first writing): BLOCK, 6 findings, all confirmed. 3 prose findings taken (editor not wired to v2, allowlist wording, the 34 dropped cells); 3 code findings (no scope tracking, `_sourceExpression:` text skips the check, import-cell message) recorded in the module's prose and held while the owner decides whether to continue. 95k subagent tokens, 3m28s. What the author had not seen: six impure cells pass because `declared` is one set for the whole cell.
- 2026-11-13 `plan/specs/cloud-brain-github-factory.html` (`@spec/cloud-brain-github-factory`), the cells `questions` and
  `permissions_design` after the owner's answers, and whether the rest agrees: FIX, 9 findings (7 confirmed, 2 plausible).
  8 taken, 1 taken in part (the Permissions section was not moved above Open questions; its "a question below" was
  reworded). 112k subagent tokens, 3m46s. What the author had not seen: the answers were recorded in the questions table
  and in a change list while Scope, Size, Outcome and Handover still said the old thing, and Handover named commits that
  exist only in a worktree, for a loop worker that cannot read it.
- 2026-11-18 `tools/lang-experiment/selfhost/NOTES.md` (self-hosting lite/types.ts in SoundScript, authored by the spawning session): BLOCK, 9 findings (8 confirmed, 1 plausible). 8 taken (verify outcome stated, line breakdown, 17-line shim, scratch copy removed, type-cell claim, diff counts, tsc cause, pointers to the spec); 1 left as PROSE PENDING (the introduction). 98k subagent tokens, 2m. What the author had not seen: the Gates list pointed at a verify run that had failed and aborted, and a line breakdown that contradicted its own table.
- 2026-11-22 `knowledge/pushing-cells-to-observablehq.md` section "New site: HTTP edits route (`--next`)", `tools/observable-next.js` and the `lope-push-ws.js` diff: FIX, 7 findings (5 confirmed, 2 plausible), all taken. 89k subagent tokens, 2m03s. What the author had not seen: `notebookIdFromTarget` was never called, so the doc's "@user/slug rejected" was false; a 409 was retried with the same stale version six times; a fetch failure in `send` was an unhandled rejection that killed the push. The reader was then rewritten onto `/api/export`, found the same hour.
- 2026-11-22 `lopebooks/notebooks/Feeling_of_Computing.html`, modules foc-chat and foc-data, changes since `f4848d60~1` (edit your own message in place): BLOCK, 5 findings (4 confirmed, 1 plausible), all taken (lopebooks `c380b742`). 105k subagent tokens, 3m59s. What the author had not seen: an edit wiped every mention and channel-link facet from the PDS record; a marked span ending in an emoji split the surrogate pair and saved a facet ending mid-character; one cached edit box was moved between the channel row and the thread pane, leaving one with no body; `swapRecord` guarded only the getRecord-to-putRecord gap.
- 2026-11-24 `plan/retros/2026-11-24.md`, authored by the spawning session: BLOCK, 9 findings (8 confirmed, 1 plausible), all
  taken. 97k subagent tokens, 4m14s. What the author had not seen: the owner's act it gave (`deploy-deployer.ts --set
  ownerDm=…`) is refused by the tool, which took four keys only, so no command could set the DM address (fixed in
  cloud-brain-dev `8aa3e51`); and the fix's `issue.hold` is the calendar hold `AGENTS.md` 57 names, argued around unquoted.
- 2026-11-25 `plan/retros/2026-11-25.md`, authored by the spawning session: FIX, 7 findings (all confirmed), all taken.
  118.6k subagent tokens, 4m31s. What the author had not seen: the policy (seq 28403) takes a project from `building` to
  `spec` in three moves (`close`, `reopen`, `spec`), so "no move" was false in the report, in two tracker comments and in
  the two briefs already pushed (corrected in cloud-brain-dev `704d4af`); and the review it blamed had named the return as
  the owner's in a note.
- 2026-11-26 `plan/retros/2026-11-26.md`, authored by the spawning session: BLOCK, 5 findings (4 confirmed, 1 plausible), all
  taken. 101k subagent tokens, 4m00s. What the author had not seen: the new `needs-owner` span tally in `measure.py` counted
  5 of the retro's own label removals as the owner's (fixed: 30 his, 5 the retro's), and the report said three earlier
  reports gave a bare "0 events in his tab" where two had named his laptop sessions.
- 2026-11-27 `plan/retros/2026-11-27.md`, authored by the spawning session: BLOCK, 7 findings, all confirmed and taken.
  79.8k subagent tokens, 5m10s. What the author had not seen: the `DRAIN_RESUMES_MAX` bound had fired 8 times on 11-07,
  not once, in the author's own query output, which was the stated reason for leaving `ownersAct` unchanged; two
  placeholders were in the committed draft; one wait was 4.4 d, not 5.0.
- 2026-11-28 `plan/retros/2026-11-28.md`, with the retro's paragraph in `knowledge/calling-a-cloud-brain-from-this-checkout.md`
  and `brief.md`, authored by the spawning session: FIX, 5 findings, all confirmed and taken. 117.5k subagent tokens, 5m14s.
  What the author had not seen: the new `run.sh` summarize step's spend reached no cost event (one is now written, role
  `summarizer`), a revoke justified by a 7 d count the tool itself marked sampled, and 18 dry-run answer files left beside
  the journal the brief points the next run at.
- 2026-11-29 `plan/retros/2026-11-29.md`, authored by the spawning session: FIX, 8 findings (7 confirmed, 1 plausible),
  all taken, 2 already fixed in the draft before the report came. 109k subagent tokens, 11m32s. What the author had not
  seen: the 7 d call count was said to have dropped an 11-21 spike that is the 11-22 bucket and still in the window, and
  the `arxiv` zeros were put down to a holiday on the wrong day.
- 2026-11-30 `plan/retros/2026-11-30.md`, with cloud-brain-dev `9b7ab00` and `suite.sh`, authored by the spawning session: FIX, 7
  findings, all confirmed and taken. 133k subagent tokens, 6m53s. What the author had not seen: the 15 h before a hand-back
  was mostly a wait for the next drain pass (due 06:35, ran 19:34), not for the deployer's hash to move; and the count of
  self-approvals left out two refused at the day's cap (13, not 11), a figure already posted on the tracker.
- 2026-11-30 `plan/retros/2026-11-30-2.md` (the trial retro on the loop machine), authored by the spawning session: FIX, 5
  findings, all confirmed and taken. 95.6k subagent tokens, 3m30s. What the author had not seen: the DM / no-DM split of
  owner asks gave no method, and the reviewer's own reading got 33 DM spans where the report had 13 (the four open asks hold
  either way); the Cloudflare figures it called unexplained were run 1 summing across the period's restart on the 19th; and
  a tracker comment said two retros a day follow from both of the owner's acts, where only one of them does that.
- 2026-12-01 `plan/retros/2026-12-01.md`, authored by the spawning session: BLOCK, 10 findings (8 confirmed, 2 plausible),
  all taken. 124.5k subagent tokens, 5m49s. What the author had not seen: the diagnosis called the scout's figures flat
  where the goal's 7-day callers had risen 4 to 11 and substance 23 to 38 in the same week (the issue it filed said the
  same; corrected on the tracker); the brief-size table's stated method gave other numbers than the one used.
- 2026-12-02 `plan/retros/2026-12-02.md`, authored by the spawning session: FIX, 6 findings, all confirmed and taken.
  103.6k subagent tokens, 4m50s. What the author had not seen: the posted tracker comment said 11-30 run 2's suite had 0
  fails where it had 2 (corrected on the tracker, #56818), and the secret check's 2 matching lines were 6.
- 2026-12-02 `lopebooks/notebooks/@tomlarkworthy_stdlib-table.html`, module `@tomlarkworthy/stdlib-table` (new spike, authored by the spawning session): BLOCK, 6 findings (5 confirmed, 1 plausible). 5 taken (title and section md cells with the table moved to the top, `<title>` set by hand because the export kept the copied notebook's, Copy cell keeps `dataName`, "N of M rows" when truncated, null/NaN shown empty and the footer in the theme font); 1 stated in the prose rather than fixed (stdlib is imported from jsdelivr, so the page fails offline; vendoring left for later). 82k subagent tokens, 2m53s. What the author had not seen: Copy cell dropped the `{dataName}` option, so a pasted cell copied a broken one. Found while fixing, not by the reviewer: `new Event(...)` bound `Event` as a cell input, and after a reload `dataTable` never computed; now `window.Event`.
- 2026-12-02 `lopebooks/notebooks/@tomlarkworthy_stdlib-table.html`, modules observablehq-stdlib-5-8-8 and stdlib-table (whole) and
  sticky (changes since lopebooks HEAD): FIX, 6 findings (5 confirmed, 1 plausible), all 6 taken. 91k subagent tokens, 3m16s. What the
  author had not seen: date filters with `ne`/`in`/`nin` silently wrong (stdlib compares `Date` by identity), and `stickySource`
  copying the compiler's `$0` where a cell names `viewof x`. While fixing, a tab reload replayed old cell versions, and the next export
  saved them; caught by reading the saved file, not by any test.
- 2026-12-02 `plan/specs/soundscript-meta.html` (`@spec/soundscript-meta`, first draft of the sound metaprogramming spec, authored by the spawning session): FIX, 8 findings (6 confirmed, 2 plausible) and 1 minor, all taken in the seed and rebuilt before the page was opened. 122k subagent tokens, 4m57s. What the author had not seen: R3's check ran a probe that makes a raw `delete` (an outside write by the spec's own model) against soundscript.html, bun-verify defaults to soundscript.html so every check tested the wrong notebook, and three blocking questions could only be answered by the handover's own step 1, so the spec could never become ready.
- 2026-12-02 `lopebooks/notebooks/soundscript-meta.html`, module `@tomlarkworthy/soundscript-meta` and the diff of its forked core (step 1 of the sound metaprogramming spec, authored by the spawning session): BLOCK, 5 findings (4 confirmed, 1 plausible). 3 fixed (an edit after a commit waited for the previous revision; disposed modules were held for ever; prose left out `adopt` and used spec-only R labels); 2 answered in the prose and canonical.json rather than fixed (11 spec tests regress because cross-module rechecks are not carried over, which is step 2 and waits on the owner; the forked core is unprotected from a canonical sweep). 101k subagent tokens, 3m58s. What the author had not seen: the browser runner reproduced the regressions twice where the author had only bun-verify.
- 2026-12-02 `lopebooks/notebooks/@tomlarkworthy_stdlib-table.html`, module `@tomlarkworthy/stdlib-table` (after scroll loading, type picker, summary toggle, derived columns): BLOCK, 4 findings (3 confirmed, 1 plausible). 3 fixed with a new test (+ Filter stored "3750" as a string on the `other` column `mass` and matched 0 rows; an empty value became `eq 0`; prose missed `lte` on the last bin), import lines added for the 4th; its title suggestion declined (Tom chose the title). 107k subagent tokens, 4m00s.
- 2026-12-02 `lopebooks/notebooks/soundscript.html`, module `@tomlarkworthy/soundscript`, changes since lopebooks `e797fff9` (refactor batches G to I: `ss_scratch`, `ss_wait`, `ss_pageVars`, comments rewritten): FIX, 5 findings (4 confirmed, 1 plausible), all sent to the builder. 171k subagent tokens, 3m04s. What the author had not seen: `ss_engineSessions` took `ss_wait` as an input while two comments, and the lifecycle's snapshot, rely on it having none; and `ss_pageVars.all()` copies every variable where `ss_moduleName` used to stop at the first match.
- 2026-12-03 `lopebooks/notebooks/soundscript-meta.html`, modules ss-graph, ss-visualizer, ss-editor, ss-lopepage,
  soundscript-meta: BLOCK, 8 findings, all confirmed by the reviewer's runs. 5 fixed (graph_door left `mains` wrapped on
  invalidation; stale meta intro and `outside` comment; stale module names and Observable links in ss-visualizer; unused
  `keepalive`), 2 sent to the rewriting agents (ss-editor add-button test; ss-lopepage prose and its never-resolving
  gate), 2 parts declined: `ss_rejected`/`ss_release` are imports the SoundScript compiler adds, and the four modules
  are not added to `canonical.json` (an untracked experiment notebook, not corpus). The "skipped" values of the
  ss-visualizer and ss-editor gates are kept: bun-verify reports them as SKIP. 218k subagent tokens, 10m26s.
- 2026-12-03 `lopebooks/notebooks/soundscript-meta.html`, module `@tomlarkworthy/ss-editor` (whole): FIX, 8 findings (5 confirmed, 3 plausible).
  Taken: own title plus a cell on what differs from editor-5 with the language-entry shape, `getOption` `||` to `??`, paste awaits each
  `compile_and_update` in order, stale `findCell` comment, debug logs, TODO typos, 7 unreferenced cells and 13 unused imports removed.
  Declined: gated tests returning "skipped" (bun-verify counts them as SKIP; lope-browser-runner's pass count is that runner's matter);
  anonymous-cell option keys by position (inherited from editor-5 and cell-map's numbering; needs a pid key across both); refusal shown
  only in the console (left as found). 200k subagent tokens, 5m53s.
- 2026-12-03 `lopebooks/notebooks/soundscript.html`, modules `@tomlarkworthy/soundscript` and `soundscript-checker`, changes since lopebooks `f07fcd66` (checker cuts, one parser crossing, one keyed check per module, probe counters removed): FIX, 4 findings (3 confirmed, 1 plausible), all sent to the builder. 179k subagent tokens, 11m08s. What the author had not seen: `test_ss_roundtrip` never settles with the tests switched on, before and after the change, while both of our harnesses report all pass; five type cells of the deleted flow check were left; and the new key runs `outside()` on a path that used to compare definitions only.
- 2026-12-03 `lopebooks/notebooks/soundscript-meta.html`, module `@tomlarkworthy/ss-graph` (whole): BLOCK, 5 findings (all confirmed).
  Taken: a redefined input of `graph` re-seeded the store from boot and lost every later module (fixed: `graph_seed` snapshot,
  revisions numbered by flush count; measured 116 of 116 modules after a remake); intro narrowed to the ss-* readers, naming
  command-palette and exporter-3 as cell-map readers; the probe observer's destructuring outside its `try` guarded; one `md`
  cell naming what a reader imports (one cell, not one per group). Declined: unresolved glue carried from cell-map
  (inherited; cell-map's own `test_no_unresolved_glue_anywhere` fails on the same entries). 162k subagent tokens, 12m50s.
- 2026-12-03 `lopebooks/notebooks/soundscript.html`, modules `@tomlarkworthy/soundscript`, `soundscript-runtime`, `soundscript-checker`, changes since lopebooks `b99e03d3` (types "not known", completion of engine members, engine closed on replacement, one change stream): FIX, 4 findings (2 confirmed, 2 plausible), all sent to the builder. 140k subagent tokens, 6m02s. What the author had not seen: since the one change stream, a first use of a runtime cell reaches the engines as a plain definition and then again as an import (seen with a forward log); and the new engine test replaces the page's real `workerEngine`, so switching the tests on resets the tutorial's instances.
- 2026-12-03 `lopebooks/notebooks/soundscript-meta.html`, modules ss-graph, ss-editor, ss-lopepage, ss-visualizer, changes
  since `tools/scratch/meta/redo/*.before-meta-gaps.txt` (reverse edges, caught-up, thisVariable, empty modules): BLOCK,
  4 findings, all confirmed and fixed. 139k subagent tokens, 13m05s. What the author had not seen: two of `nav`'s three
  callers passed no readers, so the editor's outputs line went blank, and no test reads that line; an empty module set in
  `mains` scheduled no flush; the event-driven `until` had lost its "never: <what>" message.
- 2026-12-03 `lopebooks/notebooks/soundscript-meta.html`, modules ss-editor, ss-visualizer, ss-lopepage, soundscript-meta (the
  editor/visualizer redesign round): FIX, 7 findings, 6 fixed, 1 declined (a hang has no message without a timer). 167k subagent
  tokens, 13m33s. What the author had not seen: a source-gated registration that a new registry bypassed, pid-keyed options that
  a push or a jumpgate drops, and 10 gated tests the runner counted as passes. Its lp run timed out on a wrong hash; rerun: 11/11.

- 2026-12-03 `lopebooks/notebooks/soundscript.html`, modules soundscript, -checker, -runtime, -spec, changes since
  `bd9003f8` (Map and Set at the input boundary, the held-names table, the toolchain wrappers removed, the worker rule
  for readers): FIX, 2 findings, both confirmed by the reviewer's probes, both sent to the builder. 171k subagent
  tokens, 9m02s, no browser (another agent held it). What the author had not seen: a parameter typed as a union of a
  Map and a record with no required fields gets the earlier Map copy when `{}` arrives after it, because the
  equal-copy test compares own keys and a frozen Map copy has none. All gates had passed.
- 2026-12-03 `lopebooks/notebooks/soundscript-meta.html`, module ss-editor, changes since `redo/soundscript-meta.before-langkey.html`
  (languageKey, clearOptions) and `post-push.ts`: FIX, 3 findings, all fixed. 125k subagent tokens, 7m32s. What the author had not
  seen: an options test that passes 6 of 6 in bun failed 5 of 6 in Chromium (a cell with no pid yet keyed by its index).

- 2026-12-03 `plan/lopecode-com-port-inventory.md` (inventory of lopecode.com for a port into the Cloud Brain, authored by the spawning session): FIX, 7 findings, all confirmed and taken, one with a corrected line (sibling forwarding is `src/worker.js:195`, not 193). 100k subagent tokens, 2m09s. What the author had not seen: its own fixture showed the render Worker sends an ETag on `?file=` and not on HTML, which rules out the stale-deploy reading the doc offered; five Workers called six; a profile count that changed between two reads made by the same session.
- 2026-12-03 `plan/lopecode-com-port-inventory.md`, second run over the account read and the recommendations: FIX, 6 findings and 2 minor, all taken. 110k subagent tokens, 2m40s. What the author had not seen: the ETag comparison with cb4 had a second variable (`no-transform`), and the cluster's own `brain-static.js:294,302` already records the cause; the deployer's `mint` refuses any non-account permission group, so a zone route needs more than a resource change; and the old repo's Workers Builds would redeploy the wildcard route after the switch.
- 2026-12-04 `lopebooks/notebooks/soundscript-meta.html`, module `@tomlarkworthy/soundscript-meta`, whole module, plus the
  README section "Closing the meta layer's spec gaps": BLOCK, 6 findings (5 confirmed, 1 plausible), all taken. 111k
  subagent tokens, 3m12s. What the author had not seen: the intro still listed four closed gaps as open and named one
  fork where there are four; and an outside report during an install with a newer commit reverted that commit. That
  one was traced from the source only; a test hook drove it and the control fails `n is 2, not 3`.
- 2026-12-04 the same module, changes since round 3 (`begin`, `inflight`, two tests) and the README's last sections:
  BLOCK, 3 findings (2 confirmed, 1 plausible), all taken. 94k subagent tokens, 3m20s. What the author had not seen:
  the intro's "every test passes" left out the one that fails only here, and the round-3 fix cleared its base one
  microtask before the snapshot replaced it.
- 2026-12-04 `lopebooks/notebooks/soundscript-meta.html`, module `@tomlarkworthy/soundscript-meta` plus nine README sections (round 5): BLOCK, 4 findings, all confirmed and taken (intro prose: a test said to pass in a file that lacks it, `ss_sweep` missing from the fork list, the fork base not named, untracked patch paths). 113k subagent tokens, 4m07s. It ran the Chromium suite and matched 548/6/26.
- 2026-12-04 `lopebooks/notebooks/soundscript.html`, modules soundscript, -checker, -runtime, -spec, changes since
  `35b7f0df` (one equal-copy test at the boundary, shared binding helpers, the hang guard on the apply queue, the
  lint client's one answer and its wait on a settle, S12.13): FIX, 3 findings (2 confirmed, 1 plausible), all sent
  to the builder. 191k subagent tokens, 9m43s, no browser. What the author had not seen: the new rule on held edits
  had no statement number while a test comment cited S12.13 for it, and the test of the hang guard itself waits on
  the page-wide queue, so with the whole suite on it ends only after every other test goes quiet.
- 2026-12-04 `lopebooks/notebooks/soundscript-meta.html`, module `@tomlarkworthy/soundscript-meta` changes since
  lopecode-dev `5dc11919`, the README section on order and dispose, and `lint-session-import-shape.py` (round 6): FIX,
  5 findings (3 confirmed, 2 plausible), all taken; one (lane 1 does not follow a runtime-cell edit) taken as a
  documented limit, not a fix. 134k subagent tokens, 4m29s; it ran Chromium itself (555 / 4 / 26). What the author had
  not seen: the patch's header described the shape that had been tried and dropped, and the comment that justified the
  dropped shape's replacement claimed a restart that no code makes.
- 2026-12-04 `lopebooks/notebooks/soundscript.html`, module `@tomlarkworthy/soundscript-checker`, changes since `ad30ae47` (crash
  containment, the type-argument rule): FIX, 2 findings (1 confirmed, 1 plausible), both taken. 130k subagent tokens, 3m47s. What the
  author had not seen: the try in `mdStep` began after the key and text were computed, against its own comment, and the new rule had
  no spec statement. It checked `rgRecover`'s guard against every place the registry's controls change and found it complete.
- 2026-12-04 `lopebooks/notebooks/soundscript-meta.html`, module `@tomlarkworthy/soundscript-meta` changes since
  lopecode-dev `cf9e7b3d` and the README sections added since (round 7): FIX, 6 findings (5 confirmed, 1 plausible),
  5 taken; the Chromium counts one measured again. 117k subagent tokens, 5m17s. What the author had not seen: a named
  module was let go only by a run under its old name, which nothing schedules, and `outside` looks a module up by
  its current name, so a module named then disposed was never let go. Its build explanation for the Chromium counts
  was wrong: every run here used build 1234, and the counts move with load.
- 2026-12-04 `lopebooks/notebooks/soundscript-meta.html`, module `@tomlarkworthy/soundscript-meta` changes since
  lopecode-dev `37b04095` (an install stops when its module is disposed inside the core's `defineAll`), the patch
  `define-all-live.py` and two README sections (round 8): FIX, 4 findings (1 confirmed, 3 plausible), all taken.
  100k subagent tokens, 5m37s; it ran Chromium at 180 s (558 / 7 / 26, S12 20 of 20). What the author had not seen:
  a first install has no `R.snap`, so `gone()` missed a dispose there (control after the fix: 5 variables defined),
  and the intro still called the S12 timeouts a race not yet found. The author's first test of that case disposed
  the module before counting, so its control passed.
- 2026-12-03 `plan/retros/2026-12-03.md`, authored by the spawning session: FIX, 7 findings, all checked and taken.
  125k subagent tokens, 4m35s. What the author had not seen: `--verify` without `--settings` covers the build check
  that refused the owner but not `--set`'s binding check (a note added on the tracker, #57130), and the days at
  `needs-owner` were days since the issue was opened (13.3 d where the label had been on 10.4 d).
- 2026-12-04 `plan/retros/2026-12-04.md`, authored by the spawning session: FIX, 5 findings, all confirmed and taken.
  119.9k subagent tokens, 4m33s. What the author had not seen: the sweep count was the log's 7-day total (44, where the
  hold's sweep had 39, also on the tracker; corrected #58292), section 4 recommended a rollback without saying what it
  undoes, and two quoted test results had no saved output. Re-running them to save them showed the 6 timeouts pass alone
  at the default limit, so they fail under load.
- 2026-12-05 `plan/retros/2026-12-05.md`, authored by the spawning session: BLOCK, 6 findings (5 confirmed, 1 plausible),
  all taken. 89k subagent tokens, 3m11s. What the author had not seen: its "8 of 8 issues opened at `needs-owner` got no
  DM" counted `ask-dm` keys only, and 3 of the 8 had a held, review or token DM (also on the tracker; corrected #59378);
  a test time quoted from the run cut at 900 s beside the counts of the 1,800 s run.
- 2026-12-04 `lopecode/notebooks/@tomlarkworthy_exporter-3.html`, module `@tomlarkworthy/exporter-3`, changes since lopecode `51cab3b~1` (`disk_svg_markup`; `diskDataUrl` from the markup string, so `lopebook` needs no DOM): CLEAR, no findings. 76k subagent tokens, 3m31s. Its one gap, the disk icon not seen rendered, was covered by the author's Chromium probe (`disk_svg('white')` is the same `SVGSVGElement`, 4 children, before and after).
- 2026-12-04 `lopebooks/notebooks/soundscript.html`, modules `@tomlarkworthy/soundscript-checker` and `soundscript-spec`, changes
  since `43d56057` (S1.12 type arguments, S2.15 `[generator-placement]`): FIX, 4 findings, all confirmed by the reviewer's probes on
  the old and new checker; all 4 taken. 126k subagent tokens, 4m28s. What the author had not seen: neither new statement said it
  rejects code that was accepted before; S2.15 was shown between S2.11 and S2.12; and the builder's claim that two older generator
  clauses were unreachable was wrong (both rules still fire beside the new one).
- 2026-12-05 `lopebooks/notebooks/soundscript.html`, modules `@tomlarkworthy/soundscript`, `soundscript-checker`, `soundscript-spec`,
  changes since `a7d51fa0` (the refused-start race in the core, the Record key rule, no follow-on error on a bare State): FIX, 3
  findings (2 confirmed, 1 plausible test gap), all taken. 106k subagent tokens, 2m57s. What the author had not seen: the new Record
  message tells a user whose key is an alias of `string` that the key must be string, and the spec intro still said one rule per row.
- 2026-12-05 `lopebooks/notebooks/soundscript.html`, same three modules, changes since `0427e5a4` (the moved `refused` helper and
  its test, the Record key message and row): CLEAR, 0 findings. 99k subagent tokens, 3m53s. The reviewer ran the new test and
  both of its controls in a browser; the controls fail as the commit says.
- 2026-12-05 `tools/scratch/meta/modules/soundscript-meta.txt` (round 9: the core's settle no longer writes a managed module, `recompile-managed.py`; restore after a dispose) and its README section: FIX, 3 findings (1 confirmed, 2 plausible), all in the README prose, all taken (lopecode-dev `994b96af`). 112k subagent tokens, 7m03s. The reviewer's Chromium run at 300 s: 568 / 4 / 26, every `test_meta_*` and S12 test passing. What the author had not seen: the README gave the wrong reason why `core-now.js:851` is safe (its module is made before the await, not after).
- 2026-12-05 `lopebooks/notebooks/soundscript-meta.html`, ss-editor and ss-lopepage (`cellEditor` mounts at once unless `lazy`; lp_9 counts only its own module's writes) and their README section: FIX, 4 findings (2 confirmed, 2 plausible), all taken (lopebooks after `1a1fb817`). 112k subagent tokens, 7m57s. What the author had not seen: lp_9 still had two page-wide counts (sorted names hide a key change; `caughtUp` did not wait for the module-list cell), and the README gave no command; the reviewer's own hash timed out all lp tests.
- 2026-12-05 `tools/scratch/meta/modules/soundscript-meta.txt` and `modules/README.md`, uncommitted changes (round 11: `meta_route.apply`/`remove` adopt an unreported outside write first; `test_meta_delete_then_apply_again`): no blocking defect, 2 findings (1 plausible, 1 confirmed minor), both taken (lopebooks `5c652f6d`). 86k subagent tokens, 2m55s. What the author had not seen: a module `begin` adopts in the same call was then adopted again by `outside`, as `program`'s committed value does not have the adopt yet.
- 2026-12-05 `lopebooks/notebooks/soundscript.html`, modules `soundscript-tutorial`, `soundscript`, `soundscript-checker`, `editor-5` (fork),
  changes since `e46af575` (a tutorial start written by Tom in the page, merged from a live-tab export; a core fix; a checker message):
  FIX, 5 findings (4 confirmed, 1 plausible) plus 1 outside scope. 107k subagent tokens, 6m37s. What the author had not seen: the new
  first example shows no source and no prose names its cells; deleting the old section removed the only sentence that says how to open
  an editor; the new checker message had no test.
- 2026-12-05 `tools/scratch/meta/modules/README.md` (`3edeb134`) and bun-verify `mutation-observers-past-gc` (`fc04b7ed`, branch `bun-verify-mo-gc`): FIX, 4 findings (2 confirmed, 2 plausible), all taken (`fb34fba7`, `78cd25e9`). 78k subagent tokens, 1m13s. What the author had not seen: the README called the cause found with no run linking it to the failure. The control it asked for (`--gc 50`) then showed `test_lp_8` failing in 4 of 8 runs without the capability and 0 of 8 with it. Also: a table row filled from runs with the capability, under a column that counts runs without it.
- 2026-12-05 `lopebooks/notebooks/soundscript.html`, module `@tomlarkworthy/soundscript-tutorial` and the `cell_options.json` attachment, changes since lopebooks `e47d91a0` (listings that repeated live cells removed; 48 SoundScript cells pinned open), plus the cards rows of `verify.ts`: FIX, 4 findings (2 confirmed, 2 plausible). 3 taken (verify clicked a bar that reads "close" before its CodeMirror exists, which closes a pinned editor: now decided by the bar text at five sites; the cells row's `n >= 31` and unasserted editor count tightened; the intro's "the code under an example is its editor" narrowed to SoundScript examples, since the Observable cells are not pinned); 1 left to the owner (the pins live in editor-5's attachment, so a jumpgate or an export from an unreloaded tab resets them). 129k subagent tokens, 3m42s.
- 2026-12-05 `lopebooks/notebooks/soundscript-meta.html`, module `@tomlarkworthy/soundscript-meta` (`meta_grid`, `install`, `meta_route`,
  `meta_watch`) and its README section on outside writes, first round: FIX, 5 findings, all taken. 117k subagent tokens, 4m36s. What the
  author had not seen: a recheck asked for by `meta_watch` ran before the commit of a merged put and installed the old program; the
  control then showed that loses a write (rule 6).
- 2026-12-05 the same module and section, changes since `8403e9f9~1` (second round): FIX, 6 findings (3 confirmed, 2 plausible, 1 minor),
  5 taken, 1 declined in the module (the runner gap: `tools/tools.js` counts a `skipped:` result as passed; said in the README). 128k
  subagent tokens, 3m44s. It ran the grid in Chromium with `lope-browser-runner.ts`, which the author had only run in bun-verify, and got a
  `during/late` failure there: the grid's settle resolved on `graphCaughtUp`'s own reader before `meta_watch` merged the write (3, 2, 2
  of 11 failing in 3 runs; 0 in 3 after the fix; the staged mark alone did not fix it).
- 2026-12-05 `plan/specs/soundscript-vs-bun.html` (`@spec/soundscript-vs-bun`, first draft of the SoundScript-live vs bun experiment, authored by the spawning session): FIX, 10 findings (8 confirmed, 2 plausible), all taken in the seed and rebuilt before the page was opened. 100k subagent tokens, 3m20s. What the author had not seen: the Problem section left out the 5853 ms fresh-boot row, which is the one arm C is (against it a checker edit is 2.2x slower live); H2a, H3 and H4 had no refutation rule; horde has no original JavaScript or differential to make a twin from.
- 2026-12-06 `plan/specs/reactive-feedback-experiments.html` (`@spec/reactive-feedback-experiments`, the neutral rewrite of the 2026-12-05 SoundScript-vs-bun spec, on Web-Bench): FIX, 7 findings (3 confirmed, 4 plausible), all taken in the seed and rebuilt before the page was opened. 96k subagent tokens, 3m38s. What the author had not seen: 5 of the 9 projects the hash sample drew need an SCSS, UnoCSS or vite build that a notebook arm lacks, so the eligibility rule was replaced (no dependency beyond the test harness, no "NO JS" task text), which left 8 projects and no sample; and a slower SoundScript boot under 4x throttling would have counted as race flakes against S.
- 2026-12-06 `tools/reactive-exp/README.md` (handover step 1 of the reactive-feedback experiment, authored by the spawning
  session): FIX, 6 findings (5 confirmed, 1 plausible), all taken: R2 stated as not holding for S, the per-apply page file
  listed as a deviation, `page.ts` now refuses a notebook outside `sessions/` (it clears the input's hash in place), clone
  commit and build commands recorded, stray files listed, Tom's questions written out. 92k subagent tokens, 2m47s.
- 2026-12-06 the same module, README section, `tools/tools.js` and `lope-browser-runner.ts`, changes since `HEAD~1` (third round: grid ungated, `meta_route.settled`, skipped state): FIX, 4 findings (2 confirmed, 1 plausible, 1 minor), all taken. 108k subagent tokens, 4m14s. What the author had not seen: the test of `settled` could not fail on the report it was named for; the controls then showed the core's lifecycle merges first (report not needed on this page, 4 of 4), and that the wait is (`graphCaughtUp()` alone left `a = 10` in 3 of 4 Chromium runs).
- 2026-12-06 `tools/reactive-exp/README.md` settle section and `settle.cjs`: FIX, 5 findings (4 confirmed, 1 plausible), all
  taken. 77k subagent tokens, 1m34s. It re-ran S at 0 and 2 frames and got the table's numbers. What the author had not seen:
  the reproduction command had no settle, and `reload`, `blur` and `focus` (used 3, 4 and 7 times in the 8 projects' tests)
  were not wrapped.
- 2026-12-06 `tools/reactive-exp/README.md` calc1 results section: BLOCK, 6 findings (5 confirmed, 1 plausible), all taken.
  97k subagent tokens, 2m32s. What the author had not seen: checker rule counts were 4x (each hook text is stored 4 times
  in a transcript), "6 `mutable` cells" was 6 occurrences of 2 cells and J- also kept its calculator state outside the
  dataflow, the load range was 6-34 not 4-13, and run.json's lopebooks commit was HEAD, not the base's source.
- 2026-12-06 `lopecode/notebooks/atproto.html`, module `@tomlarkworthy/at-publish`, uncommitted diff (an expired session sends Publish to sign-in, then retries): FIX, 2 findings (1 confirmed, 1 plausible), both taken: the signed-out check moved into a pure cell `atp_signedOut` with its own test (the `atp_open` tests had replaced it with a stub), and the DID comparison dropped, because a second account signed in from another tab would have turned any publish error into "session expired". 83k subagent tokens, 2m34s.
- 2026-12-06 `lopecode/notebooks/ledger.html`, module `@tomlarkworthy/ledger`, uncommitted diff (`params` reads a handle name from a `<label>.lopecode.com` host, task 2 of the owner's part of cb4 project `lopecode-com-seo`): FIX, 2 findings (1 confirmed, 1 plausible). Taken: the decoder lifted into a cell `parseHostHandle(hostname)` with `test_parseHostHandle` (15 hosts; passes in bun and Chromium). Declined: hyphenated service hosts missing from the reserved list. The list is the server's `reservedLabels` default, and the author compared the two decoders on 200,000 random labels with 0 mismatches. The reviewer could not see the server's source, which is served by `getSource`. 72k subagent tokens, 6m21s.
- 2026-12-07 `tools/reactive-exp/soundscript-friction.md` (SoundScript checker friction from the Raft runs, first writing): BLOCK, 11 findings and 2 minor, all taken.
  96k subagent tokens, 2m57s. What the author had not seen: "never less" contradicted the doc's own cost table; the task-1 count left out
  the smoke runs that every other figure included; two S-arm final failures were missing; a quote was credited to the wrong session; the
  "narrowing" row counted a note that follows missing-field errors; and the `{ }` cascade example was a Map spread, which the doc calls sound.
- 2026-12-06 `plan/retros/2026-12-06.md`, authored by the spawning session: FIX, 8 findings and 4 smaller, all confirmed and
  taken. 110k subagent tokens, 4m20s. What the author had not seen: a fix for two of the stale refusals it called uncovered
  had landed at 17:46 the day before (`8bfc080`), the 11 "same class" issues were mostly timers the proposed check cannot
  catch, and the issue it filed named a test file and a commit that do not hold the 38 cells (corrected on the tracker, #61341).
- 2026-12-07 `plan/retros/2026-12-07.md`, authored by the spawning session: BLOCK, 6 findings, all confirmed and taken.
  106.8k subagent tokens, 4m20s. What the author had not seen: `measure.py`'s pass-to-live list matched `"live"` in a
  comment's key, which every DM key (`deliver/…`) contains, so it measured pass to the first DM and counted 5 of the 8
  held issues the report called invisible as live in under 0.5 h (fixed, `de145c6c`); and a quoted table cut without saying so.
- 2026-12-07 four docs changed by the improve-bulk commit `0ce2528a` (`knowledge/calling-a-cloud-brain-from-this-checkout.md`, `pushing-cells-to-observablehq.md`, `resyncing-modules-across-the-corpus.md`, CLAUDE.md `mains` row): FIX, 3 findings, all confirmed and taken. 80k subagent tokens, 1m23s. What the author had not seen: "the section above" pointed at the wrong section for the 15,000-character test; the spec-sync hook adds only `@tomlarkworthy/` entries; exporter-3 carries a bootconf template in its source, not a second block.
- 2026-12-08 `plan/retros/2026-12-08.md`, whole: FIX, 7 findings, all taken. 117k subagent tokens, 4m. What the author had not seen:
  the "7 a day" demand behind the cap ask counted each refused patch again on each day it was sent (new patches were 7, 4, 3).
- 2026-12-09 `plan/retros/2026-12-09.md`, whole: BLOCK, 7 findings (5 confirmed, 2 plausible), all taken. 121k subagent tokens, 4m25s.
  What the author had not seen: "each read is the live check of a deployed change" was true of 2 of the 5 reads, and the same
  sentence had gone to the owner in the issue body (corrected by comment #66491).
- 2026-12-07 `tools/reactive-exp/soundscript-friction.md` (final-task failures, "Where the extra edits go"): FIX, 7 findings (6 confirmed, 1 plausible), all taken; `episodes.py` now prints the per-start breakdown, and its run-start test was fixed (a read between edits had started a new run). 94k subagent tokens, 2m19s.
- 2026-12-07 `tools/reactive-exp/feedback-design.md` (first draft): BLOCK, 9 findings and 1 minor (7 confirmed, 2 plausible), all taken; two of them also corrected `soundscript-friction.md` (7 S final failures, not 6; tasks 2–4 run three nodes, not three or five). 96k subagent tokens, 2m40s.
- 2026-12-07 `tools/reactive-exp/environment-design.md` (the P / J+ / S+ design after Tom asked whether environments beat plain JavaScript, first writing): BLOCK, 8 findings (7 confirmed, 1 plausible), all taken; the validation placeholder is filled when the run ends. 87k subagent tokens, 2m05s. What the author had not seen: 45 per arm was below the doc's own estimate once Holm's correction applies (exact Fisher power 0.72), and the 86% baseline came from Opus and feedback runs, where the Haiku-blind runs had 96%.
- 2026-12-07 `tools/reactive-exp/environment-design.md`, second round (calibration and the stop rule): BLOCK, 8 findings (7 confirmed, 1 plausible), all taken. 98k subagent tokens, 1m55s. What the author had not seen: a second hung judge counted as a fail where the first was counted as a pass (re-judged: it passes, so J+ is 9 of 9), an S+ failure called undiagnosed that had its reason recorded, and the S+ checker's rejections left out of "the feedback is never used".
- 2026-12-08 `tools/reactive-exp/bughunt.md` (the mps3 bug-hunt write-up, authored by the spawning session): FIX, 7 findings (6 confirmed, 1 plausible), all taken. 106k subagent tokens, 2m22s. It re-ran tally.ts, stats and per-bug.py and every number held; what the author had not seen: the union paragraph drew a general conclusion from p1 and p2 that p3 contradicts, "widest gap B11" was wrong (B07 is wider), and "values barely used" held only for the pilot.
- 2026-12-08 `tools/reactive-exp/scratch/mps3/analysis-plan-p4.md` and `bughunt.md` "How the arms worked" (authored by the spawning session; run p4 already started): BLOCK, 7 findings, all confirmed and taken, by a dated amendment to the plan that changes no test, and by fixes to the section. 99k subagent tokens, 3m00s. What the author had not seen: under Holm over four tests the plan's power claim was false for the two-sided tests, and most J+ sessions had listed candidate bugs they never wrote, which gives a second reading of the keep-going arm.
- 2026-12-08 `tools/reactive-exp/bughunt.md`, the p4 section and its summary lines: FIX, 10 findings (9 confirmed, 1
  plausible), all taken. 104k subagent tokens, 2m24s. Every number reproduced; what the author had not seen: the 26→33
  bug growth called "mostly splits" when six of the seven new bugs came only from p4, bug ids that collide with the
  doc's older table, and a one-sided p given for a test planned two-sided.
- 2026-12-08 `tools/reactive-exp/scratch/mps3/analysis-plan-p5.md` (pre-registration, before any scored session): FIX,
  6 findings (3 confirmed, 3 plausible), all taken as amendment 1. 112k subagent tokens, 3m06s. What the author had not
  seen: the process script would have silently dropped every I session, the uptake check could only fail on a
  whole-file rewrite, and one daemon crash would have ended the run before any verify.
- 2026-12-08 `tools/reactive-exp/bughunt.md`, the p5 summary and section: BLOCK, 6 findings (5 confirmed, 1 plausible),
  all taken. 113k subagent tokens, 3m19s. Every test number matched its source; what the author had not seen: the
  memory figures were first-run boot peaks presented as poller load at the last run, and two measures the frozen plan
  lists (Write/Edit calls, removed cells per run) were left out without saying so.
- 2026-12-09 `plan/specs/npm-stage-service.html`, module `@spec/npm-stage-service`, whole (new spec): BLOCK, 6 findings, all taken in the seed before the page was opened. 113k subagent tokens, 3m38s. What the author had not seen: the kernel's test target is `brain`, not `brain-kernel` (`test.ts` exits 2), and a token refused at Save had no state, string or drawing.
- 2026-12-09 the same spec, whole, after the rewrite to an anonymous call identified by an atproto JWT: FIX, 7 findings (5 confirmed, 2 plausible), all taken in the seed and rebuilt. 106k subagent tokens, 3m41s. What the author had not seen: R7 built the packument from the query's name and version alone, so a staged version would lose `dependencies`, `main` and `exports`.
- 2026-12-09 `tools/README.md` (new core-tools index), whole: BLOCK, 4 findings, all taken (`c7663b08`). 93k subagent tokens,
  1m39s. What the author had not seen: `metadev:29` loads `tools/safehouse-adb.sb`, which the core list left out, so a cleanup
  would have broken the harness; and the content repos' prek hooks skip silently when their tool is missing.
- 2026-12-09 `tools/README.md` again, whole, after the tools/ refactor rewrote it: FIX, 7 findings (6 confirmed, 1 plausible),
  all taken (`6270aa09`). 94k subagent tokens, 2m05s. What the author had not seen: the content repos' atproto-publish CI runs
  `tools/atproto-publish*.ts` from this repo's `main` with no skip, and three packages core tools import live only in the root
  `package.json`.
- 2026-12-09 `tools/README.md`, changes since `6270aa09` (second pass, 43 -> 27 top files): FIX, 3 findings, all taken (`5d3ff101`). 81k subagent tokens, 1m47s. What the author had not seen: `lope-preflight.ts --boot` builds the worker path with `join()`, which the import check misses, so every notebook reported boot-crash.
- 2026-12-10 `lopecode/notebooks/atproto.html`, module `@tomlarkworthy/at-login`, changes since HEAD (handle parsing, typeahead, remembered handle): FIX, 4 findings, all taken. 91k subagent tokens, 2m39s. What the author had not seen: the typeahead pre-highlighted row 0, so Enter on a fully typed handle swapped in suggestion 0 instead of signing in.
- 2026-12-10 `tools/lope-cli/README.md` (CLI wrapper prototype: node, bun, QuickJS native/Rust/Cosmopolitan), whole: FIX, 7 findings
  (6 confirmed, 1 plausible), all taken. 93k subagent tokens, 2m. What the author had not seen: the host-needs table came from
  string matches (`WebSocket` in a list of global names put lope-preflight under network tools), `lope-reader` loads happy-dom
  through lope-runtime, and a 60 MB `.bun-build` file sat untracked in the directory. An advisor pass the same hour also overturned
  the Bun verdict: `vm.SourceTextModule` hooks dynamic import in Bun 1.4 and keeps cell source, which the README had ruled out.
- 2026-12-10 the same README, whole, after the rewrite that reversed the Bun verdict: FIX, 6 findings, all taken. 93k subagent
  tokens, 1m51s. Every md5, bench range and version reproduced; what the author had not seen: the npx and RSS figures had no
  script or command behind them, the bench file labelled plain `node` as the npx arm, and the code pinned Node 22.15 while the
  README called the minimum unchecked.
- 2026-12-10 `tools/lope-cli/COMMANDS.md` (the `lope` command plan), whole: FIX, 4 findings, all taken. 88k subagent tokens,
  1m41s. What the author had not seen: write defaults differ by mode, not by script (single-module `sync-module`, `lope-sync
  checkout` and `build-sitemaps` write with no dry run), so the `--write` rule changes seven defaults, not two; the core-script
  count (23, not 21) and the row count (52, not 58) were wrong; the inventory behind the "Replaces" column was never saved.
- 2026-12-10 `tools/lope-cli/COMMANDS.md`, rewritten from the developer's side, whole: FIX, 10 findings (9 confirmed, 1
  plausible), all taken. 81k subagent tokens, 1m14s. What the author had not seen: the gaps between blocks hold an inline
  `<style>` and comments as well as the head, so `unbundle` must keep them; the gzip probe skipped the `base64+gzip` blocks
  (extended: 0 of 21 and 0 of 33 re-encode identically); no script writes the layout `hash`.
- 2026-12-10 `tools/lope-cli/COMMANDS.md` v3 (Tom's decisions: raw-source unbundle, frame file, registry), whole: FIX, 8 findings
  (6 confirmed, 2 plausible), all taken. 94k subagent tokens, 2m21s. What the author had not seen: `streaming_sentinel` must
  stay last and block ids exist outside `@user/…` (URL CSS, `file://`, `d/<hash>`); two scripts already write the layout hash;
  the publish examples broke the doc's own `--write` rule; "works today" for lopecode.com needs a prior bundle and sidecar.
- 2026-12-10 `tools/lope-cli/COMMANDS.md` v4 (registry resolution, exporter-3 order, canonical-module reuse), whole: FIX, 4
  findings, all taken. 89k subagent tokens, 1m46s. What the author had not seen: the `:@` rule split `observable:@tom/plot`
  wrongly; the doc said three different things about where `bundle`'s frame comes from; the headless-boot unknown for
  `bundle` was missing from the open questions; the ordering numbers were cited to a doc that does not hold them.
- 2026-12-10 `tools/lope-cli/COMMANDS.md` v5 (exporter-3 order, lopebook parameters), whole: BLOCK, 6 findings, all taken. 104k
  subagent tokens, 2m47s. What the author had not seen: `book` fetches the bootloader from Observable and takes system blocks
  from its own cells (so `bundle()` had to take both as inputs); `bootconf.json` is written from a fixed template, so unknown
  keys die on save; the ordering probe is in the repo after all.
- 2026-12-10 `lopecode/cli/` (README, code, exporter-3 `bundle` split), whole: FIX, 6 findings (5 confirmed, 1 plausible); 5
  taken, 1 left to Tom (README links point at uncommitted `tools/lope-cli/`). 113k subagent tokens, 4m06s. What the author had
  not seen: 6 lopebooks notebooks failed the round trip because `lopemodule` strips `@N` from `d/<hash>@N` ids (now
  normalised; 208/208 pass); the stale-copy count was 258, not 228; `bundle` with no path crashed.
- 2026-12-10 `lopecode/cli/` after `ls`/`cat`/exit codes/binary, whole: BLOCK, 7 findings, 6 taken, 1 left to Tom (links to
  uncommitted `tools/lope-cli/`). 104k subagent tokens, 2m23s. What the author had not seen: text file blocks (`markdown-wiki`'s
  36 `.md`) came back as JavaScript modules, and the round-trip check compared text only so it passed; a file added under
  `files/` was dropped silently; a 59 MB `.bun-build` artifact sat in `cli/` unignored.
- 2026-12-10 `lopecode/cli/` after the text-file fix, whole with emphasis on file blocks: FIX, 6 findings (5 confirmed, 1
  plausible), all taken. 109k subagent tokens, 3m42s. What the author had not seen: a module's `.css` file became a page style on
  the next unbundle; the round-trip check ignored a block's role and the bootconf/head; text bodies lost the newline that
  `contentSync` serves. The stricter check it asked for then found a second bug the reviewer had not: two `<title>`s from an older
  head (`atproto.html`).
- 2026-12-10 `lopecode/cli/` third round (role rule, head, roundtrip check), whole: FIX, 8 findings (7 confirmed, 1 plausible),
  all taken. 120k subagent tokens, 4m25s. What the author had not seen: block ids with `..` wrote outside the target directory;
  a text `.css`/`.js` file of a module was still re-roled (ownership was not checked first); the check's role rule was the CLI's
  own, so it could not see a misfiling; head content before the last meta was dropped (`Source-last programming.html` lost a
  `<style>`). Each of the three rounds found a hole in the round-trip check itself.
- 2026-12-10 `lopecode/cli/` packaging (package.json, bin, cli.yml workflow, READMEs, tools/lope), whole: FIX, 7 findings (5
  confirmed, 2 plausible), all taken. 110k subagent tokens, 9m23s; it stood up a local npm registry to try npx, bunx and npm -g.
  What the author had not seen: the shipped README said "not yet published", which turns false on publish (moved to an unpacked
  RELEASING.md); CI only passes with the exporter-3 change committed alongside; npm automation tokens no longer exist; tools/lope
  rebuilt lope-cli.html non-atomically.
- 2026-12-11 `plan/retros/2026-12-11.md`, whole: BLOCK, 7 findings, all confirmed and taken (2 tracker comments correct the issues opened). 102k subagent tokens, 4m14s. What the author had not seen: the hold watch's self-hold half had worked (it opened `hold-unreported-4af81365`), and the oldest `logs.deploys` window that 504'd had no `deploy.released` line, so the report's cause for the 504s was timing only.
- 2026-12-11 `soundscript-meta` moved on to canonical `c85942c1` then `78499779` (lopebooks branch `soundscript-meta-rebase` `0e4ad653`, README section, fork note, `build.sh`, `core.resolved.js`; changes since `d0892174~1`): FIX, 6 findings, all taken (`7840536d`, lopebooks `ef0948e0`): a canonical `78499779` baseline run added (539/10/1), the `Generators` cell-map note, the ssviz test named, the branch said to be local until merged, the fork note's `sweep` signature, "the other session" and "five modules" reworded. 111k subagent tokens, 3m27s. What the author had not seen: the meta-only failure list was measured against `c85942c1`, whose tests `78499779` changed.
- 2026-12-11 `knowledge/maintaining-the-lope-cli.md` (new: maintaining the lope CLI), whole: FIX, 3 findings (all confirmed), all
  taken. 78k subagent tokens, 2m10s. What the author had not seen: the exporter-3 trigger fired only on a hand edit, not on the
  sync-module or jumpgate the doc itself names as the risk.
- 2026-12-11 `lopecode/cli/` `ls --spec` (uncommitted diff) and `knowledge/maintaining-the-lope-cli.md`: FIX, 4 findings (3
  confirmed, 1 plausible) plus 1 cosmetic, all taken. 82k subagent tokens, 3m. What the author had not seen: a file ending inside
  `</script` sent the scanner back to the top forever; lope-reader returned at once on the same file.
- 2026-12-11 `soundscript-meta` moved on to canonical `fd8389a9` (README section, fork note, `build.sh`, `core.resolved.js`; changes since `7098b727~1`): FIX, 2 findings, both taken: the section now says `d607ae3d` is local (remote branch at `ef0948e0`), and names `d592a4a1` as where `ss_moduleName.own` comes from. 80k subagent tokens, 1m45s. It re-derived the merge byte for byte and found every hash and count in the section correct.
- 2026-12-12 `lopebooks/notebooks/@tomlarkworthy_npm-stage.html`, npm-stage, whole (builder rewrite `e80ad216`): FIX, 5 findings, all taken (`81e240b3`). 110k subagent tokens, 3m19s. What the author had not seen: the load-time status read asked for the rpc scope, so an OAuth sign-in without it opened a window with no click, or, blocked, left no button that could recover.
- 2026-12-12 `lopebooks/notebooks/@tomlarkworthy_npm-stage.html`, npm-stage, commit `7c543447` (package only `pkg` and `files`): FIX, 2 findings, both taken
  (lopebooks next commit). 104k subagent tokens, 2m58s. The prose pointed at file attachments, whose `ArrayBuffer` broke `tgz`; and `files()` runs on every draw, not every press.
- 2026-12-12 `soundscript-meta` moved to canonical `48f228c6`, gaps probed again (README section, fork note and install comment, `gaps.ts`, `build.sh`; changes since `29b2f7e4~1`): FIX, 4 findings (3 confirmed, 1 plausible), all taken (lopebooks `2d0df93b`): `build.sh` said the runtime was unchanged in the commit that changed it; a sha256 prefix written as a commit; the lopebooks commit not named; the install comment no longer said why meta keeps its own fault set. 86k subagent tokens, 1m55s. It reran `gaps.ts` on final13 and final14 and every row of the table held.
- 2026-12-12 `knowledge/what-makes-a-great-lopebook.md`, § 6b (feature notebooks) and its trigger: FIX, 2 findings. 1 taken (exporter-3 is
  no model for the order: its pitch is 8 bullets ending in its history), 1 declined (a `create_module` trigger fired 0 times in 7 days of
  replay; `lope bundle` fired 4, all true). 77k subagent tokens, 1m07s.
- 2026-12-12 `.claude/skills/document/SKILL.md`, the name-the-reader step: FIX, 4 findings, all taken (no row for explainers and blogs;
  "the rest of this skill" pointed records at the user-facing rules; `plan/*.md` design docs belong to the spec skill; version). 69k subagent tokens, 37s.
- 2026-12-12 `tools/soundscript/meta/modules/README.md`, changes since `c7218823~1` (the ssviz 30 s failures were the harness): FIX, 4 findings, all confirmed and taken. 80k subagent tokens, 1m08s.
- 2026-12-12 `plan/retros/2026-12-12.md`, whole: FIX, 6 findings, all confirmed and taken. 106k subagent tokens, 3m17s. What the author had not seen: the report's count of its own tracker writes was wrong (7 and 4 for 5 and 3), and its owner's table pointed at a superseded brain-db block.
- 2026-12-13 `plan/retros/2026-12-13.md`, whole: FIX, 9 findings (7 confirmed, 2 plausible), all taken. 95k subagent tokens, 4m. What the author had not seen: the minute table showed only slow calls while the prose said every caller failed (3 calls answered in under 1.2 s), and an hours figure of 12-12 belonged to another issue.
- 2026-12-12 `knowledge/publishing-and-reading-atproto-records.md`, changes since HEAD (module records, paging bug): FIX, 2 findings, both taken. 111k subagent tokens, 1m07s. What the author had not seen: the example `curl` answers the oldest 100 of 283 records with nothing saying so, and a publish of equal text adds no record.
- 2026-12-12 `specs/atproto.md`, changes since HEAD (Cloud Brain on atproto: PDS address, module records): FIX, 1 finding, taken. 102k subagent tokens, 0m58s. What the author had not seen: a tracker slug named with no word that it is a task, or that it is done.
- 2026-12-12 `tools/session/session.html` (prototype), modules `@tomlarkworthy/session`, `@tomlarkworthy/session-state`: BLOCK, 9 findings, 7 fixed, 1 in part (tests: unnamed cells added to the notebook, the rest in `tools/session/check*.mjs`), 1 left to the owner (the `sticky` lookup fix is only in the prototype copy). 137k subagent tokens, 5m08s. What the author had not seen: a module made on the page has no script block, so it had no row and could not be marked new.
- 2026-12-12 `tools/session/session.html`, modules `@tomlarkworthy/session` and `@tomlarkworthy/session-state`, whole (second review, after the import was changed to work in place): BLOCK, 8 findings, 7 taken, 1 in part (imports are checked by `import-save.mjs` and `import-deps.mjs` in Chromium, not by `test_*` cells). 158k subagent tokens, 11m05s. What the author had not seen: the in-place fix covered only modules already on the page; a dependency brought in with an import still got a second live copy.
- 2026-12-13 `knowledge/publishing-and-reading-atproto-records.md` § "Private records (spaces)", uncommitted: BLOCK, 4 findings, 3 taken, 1 left to the owner (the cited script is not in git; commit them together). 100k subagent tokens, 1m10s. What the author had not seen: the 403 on `listSpaces` came from the missing `spaceDid` filter, not from the scope being too narrow.
- 2026-12-13 `plan/designs/web-editing/README.md` (screens for web editing): BLOCK, 8 findings, all taken. 132k subagent tokens, 1m41s. What the author had not seen: `client.json` has no `repo:com.lopecode.module` scope, the module lexicon has no field for the description and note the screens showed (both removed), and the author drawn has no module records.
- 2026-12-13 `@tomlarkworthy/ledger`, the sessions and modules sections (worktree `web-editing`, uncommitted): FIX, 10 findings, all taken. 167k subagent tokens, 7m13s. What the author had not seen: a failed browser write was reported as kept, a failed list read also said "No sessions yet.", and on a phone the selection bar was 4017 px down the page.
- 2026-12-13 `knowledge/publishing-and-reading-atproto-records.md` § "Private records (spaces)", second round, uncommitted: FIX, 4 findings, 3 taken, 1 waiting on the owner (the cited `tools/session/` scripts are not in git; commit them with the doc). 105k subagent tokens, 56s. What the author had not seen: "Spaces need OAuth" was false, since the PDS source also admits a full-password session.
- 2026-12-13 `@tomlarkworthy/session`, `session-state`, `at-session`, `at-module` (worktree `web-editing`, uncommitted): first round BLOCK (184k subagent tokens, 12m51s), all taken: signed-out paths were dead ends, an added module was not saved, a typed field was wiped by each autosave. Second round BLOCK, 10 findings, 9 taken and the test finding in part (217k, 13m57s). What the author had not seen: "Open newer" kept the last save and not the live page while saying both were kept; Add replaced an edited module without asking; a module that came with a page was published with no `prev`.
- 2026-12-13 the same four modules, third round: BLOCK, 12 findings, all taken (173k subagent tokens, 12m25s). What the author had not seen: a session that was never stored read "saved Invalid Date · private, in your PDS"; a module edited in a page from disk was published with no `prev` though its version was published; one broken cell upstream of the exporter took the panel and the autosave with it. The third round's fixes were not reviewed again.
- 2026-12-13 `lopecode/notebooks/session.html`, modules `@tomlarkworthy/session`, `session-state`, `at-session`, `at-module`, fourth round, whole: BLOCK, 9 findings, all taken (cell order by documenting the limit). 177k subagent tokens, 10m40s. What the author had not seen: the bar promised that the PDS asks before a publish, which an app password skips; an export that throws was reported as kept in this browser; `<your handle>.lopecode.com` is not the address. The fixes were tested (`tools/session/test.sh`, 55 steps) and not reviewed again.
- 2026-12-13 `lopecode/notebooks/ledger.html`, modules `@tomlarkworthy/ledger` and `@tomlarkworthy/at-login` (also in `atproto.html`), changes since `a174710`: BLOCK, 11 findings, all taken. 180k subagent tokens, 5m34s. What the author had not seen: with a sign-in for sessions, the bulk delete of bundles used the old token and reported nothing; with the PDS unread, a stored session was called local and its delete was not sent; with contrail down the sessions did not show. Each of the three has a browser step now. The fixes were not reviewed again.
- 2026-12-13 `lopecode/notebooks/atproto.html`, modules `@tomlarkworthy/at-login`, `at-module`, `at-session`, changes since `a174710`: FIX, 8 findings, all taken (2 by stating the case in the prose: a deleted session is stored again, and the import cycle). 152k subagent tokens, 5m46s. What the author had not seen: `allowSessions` stored whichever account was picked in the PDS's window, though `withPermission` compared it; a DID typed on the owner's own site was refused; the first example could not save, because the default sign-in holds no `space:` scope. Two browser steps and `test_signInAs_refuses_another_account` cover the first two. The fixes were not reviewed again.
- 2026-12-13 `lopecode/notebooks/ledger.html` and `lopecode/notebooks/atproto.html`, modules `@tomlarkworthy/ledger`, `at-write`, `at-session` (and `at-login` after the fixes), changes since `fb20aa4` (the Ledger's sign-in for drafts only, one permission a publish): BLOCK, 4 findings, all taken. 192k subagent tokens, 4m41s. What the author had not seen: on another author's site the form refused OAuth and still took and stored an app password; a publish from at-write with a drafts-only sign-in waited 12 s and then wrote without its scope; no cancel while the window waits. The tests it asked for caught a bug in the author's own cancel fix (the permission was released when it was granted). The fixes were not reviewed again.
- 2026-12-14 `plan/retros/2026-12-14.md`, whole: BLOCK, 10 findings (8 confirmed, 2 plausible), all taken. 141k subagent tokens, 5m05s. What the author had not seen: about half the feed's `/lc/feed/*` 200s are `did.json`/`describeFeedGenerator`, so every share of slow answers had the wrong denominator, and the issue already filed stated an unmeasured cause (a US colo) that the report itself called unknown.
- 2026-12-14 `lopecode/notebooks/atproto.html`, module `@tomlarkworthy/at-write` (conditional bundle write), with
  `tools/atproto-publish.ts` (CI stops when the live bundle is not one git knows), its tests and the knowledge page: BLOCK, 5
  findings, all taken. What the author had not seen: a failed `git fetch` was reported as a foreign publish; the prose said
  `BundleMoved` writes nothing, when the sidecar records are already written. The fixes were not reviewed again.
- 2026-12-14 `lopecode/notebooks/@tomlarkworthy_lopepage-2.html` (lopepage-2 and its tests: a tab boots a module that is only in
  the file) and `lopebooks/notebooks/@tomlarkworthy_stream-operators.html` (`debugger` removed): FIX, 4 findings, 3 taken, 1
  declined (stream-operators has no tests; not part of the change). 160k subagent tokens, 16m40s. What the author had not seen: `+`
  offered to create a module the file already held, and the next save wrote the empty one over its source; opening the
  bootloader added it to the boot list. The fixes were not reviewed again.
- 2026-12-14 `lopecode/modules/`, `lope outdated|update|publish|diff`, `scripts/check-modules.mjs`, the publish workflows and their docs (uncommitted): BLOCK, 11 findings (10 confirmed, 1 plausible), all taken. 148k subagent tokens, 9m19s. What the author had not seen: the documented order, publish and then commit, skipped the only check for a stale base, so a second person's `publish` made the first one's version "old" in every notebook. `publish` now needs `--base`.
- 2026-12-14 the same, round 2 by the same reviewer on the fixes: FIX, 10 of 11 fixed, 5 new findings (4 confirmed, 1 plausible), all taken; those fixes have tests and were not reviewed again. 194k subagent tokens in all. The worst: `publish` refused an old file with advice (`lope update <module>`) that would have replaced the author's new code; `update --files` exists for that now.
- 2026-12-15 `plan/retros/2026-12-15.md`, whole: FIX, 10 findings (8 confirmed, 2 plausible), 9 taken, 1 taken in part (the self-test is kept after a pass; the 5 s `sql/schema` read is what recurs). 106k subagent tokens, 4m07s. What the author had not seen: brain-db's `sql/schema` read is paid on every AppView call, not only on a new instance.
- 2026-12-16 `plan/retros/2026-12-16.md`, the daily retro report, whole: FIX, 8 findings (7 confirmed, 1 plausible), all taken. 110k subagent tokens, 4m01s. What the author had not seen: a recovery claimed for three methods held for one, and a date-based commit scan that skipped 14 commits merged to main a day after their dates.
- 2026-12-15 `lopecode/notebooks/session.html`, module `@tomlarkworthy/session`, uncommitted (`runtime.mains` guards for ObservableHQ), with `tools/session/fake-pds.mjs` (`getLatestCommit`, `swapCommit`): FIX, 3 findings, all taken. 85k subagent tokens, 4m04s. What the author had not seen: the fake's `putRecord`/`createRecord` returned before the new commit counter, so they never moved the commit, and a refused `applyWrites` moved it. The import without `mains` now refuses before changing anything (fixed while the review ran).
- 2026-12-16 `lopecode/notebooks/lopefeed.html` and `atproto.html` (lopecode-host, lopepage-2 draft, session moved to atproto.html, session.html deleted, tools/session on PAGE): FIX, 3 findings, all taken (lopecode `381a825`): a step() moved into a comment, the host intro overstating what lopepage-2 drops, a stale comment. 170k subagent tokens, 10m28s. Earlier round on session.html: FIX, 6 findings, all taken; the draft had been cut from an old copy of lopepage-2 that lacked the dormant-module boot.
- 2026-12-12 `tools/lope-cli/COMMANDS.md`, the uncommitted section "What `test` has to do" (what `lope test` needs
  before it replaces SoundScript's bun harness): BLOCK, 4 findings, all confirmed against git and all taken. 76k
  subagent tokens, 1m21s. What the author had not seen: the MutationObserver fix and `--gc` are on an unmerged local
  branch (`bun-verify-mo-gc`), not on `soundscript-experiment`, so "an older copy of the harness" was wrong; and the
  harness has eight capabilities, not seven (`realm-structured-clone` was left out).
- 2026-12-12 `lopecode/cli` (module `@tomlarkworthy/lope-cli`, `headless/`, README) and `tools/soundscript/lope-test-setup.ts`, `lope test` for 0.2.0: FIX, 11 findings (10 confirmed by fixtures, 1 plausible), all acted on; three by documenting a limit (an endless loop, test times, user permissions). 147k subagent tokens, 5m55s. What the author had not seen: the ported realm-clone code turned a Blob or a MessagePort into `{}`.
- 2026-12-12 `plan/specs/notebook-contribution.html`, module `@spec/notebook-contribution`, whole: FIX, 8 findings (7 confirmed, 1 plausible), all taken. 148k subagent tokens, 2m48s. What the author had not seen: the proposed merge needs each cell's base text, which the history never saves; and a hostile page could stamp its file as the visitor's own notebook, so that Publish replaced it.
- 2026-12-12 `@tomlarkworthy/local-change-history` (drafts keyed by page address), both canonicals, changes since HEAD: FIX, 4 findings (all confirmed), 3 taken (lopecode `98879a5`, lopebooks `be465eca`), 1 left to the owner (the first screen has no description or usage; it predates the change). 129k subagent tokens, 5m11s. What the author had not seen: the commit that joins two old drafts kept only the newer tree, so deleting a cell of the older draft was not recorded and it came back on reload.
- 2026-12-12 `lopebooks/notebooks/@tomlarkworthy_sticky.html`, module `@tomlarkworthy/sticky`, the uncommitted lookup fix (`cellOf`): FIX, 4 findings, 3 taken (both tests now delete what they define; the rules say the cell must call sticky itself), 1 declined as outside the change (prose order). 111k subagent tokens, 9m12s. What the author had not seen: the older `stickySource` test left variables that failed `lopepage-urls#test_cell_map_covers_all_runtime_variables`.
- 2026-12-12 the same, with the write now announced to `onCodeChange` (`runtime._variables.add(self)`): FIX, 4 findings: wording taken; one history entry and git commit per drag step kept (cost given to the owner, who said yes); prose order declined as before; one reload in 14 that restored nothing left open, `local-change-history` suspected. 133k subagent tokens, 17m26s.
- 2026-12-12 `lopecode/notebooks/@tomlarkworthy_local-change-history.html`, module `@tomlarkworthy/local-change-history`, the uncommitted replay fix (unnamed cells, builtins, pids): BLOCK, 4 findings, 3 taken, 1 declined as outside the change (no opening paragraph). 126k subagent tokens, 6m52s. What the author had not seen: the new test ran on the page's own runtime, so every visit recorded a deletion and a commit in the reader's drafts; and a check placed outside the try let one unreadable entry stop the replay.
- 2026-12-13 `lopecode/notebooks/session.html`, module `@tomlarkworthy/session`, changes since `404ded0` (`injectBlock` defined here, not imported from `import-wizard-notebook`): FIX, 2 findings, both taken. 145k subagent tokens, 6m00s. What the author had not seen: the two import-wizard modules were left in the file with nothing using them, and `session.json` kept the edge (`spec-sync` updates hashes and adds entries; it does not remove edges).
- 2026-12-16 `lopebooks/notebooks/Feeling_of_Computing.html`, module `@tomlarkworthy/foc-chat`, the uncommitted diff (`.fc-thread` min-height: 0, FoC narrow-layout report): FIX, 1 finding (plausible), taken (editor max-height 110px in the narrow thread). 100k subagent tokens, 7m26s. What the author had not seen: holding the thread at 260px let a signed-in draft push the Reply bar out of the pane.
- 2026-12-17 `plan/specs/sandbox-sessions.html`, `@spec/sandbox-sessions`, whole: FIX, 6 findings (4 confirmed, 2 plausible), all taken in the seed and rebuilt (page never connected, file unchanged since build). 99k subagent tokens, 2m52s. What the author had not seen: the confirm drawing gave a module record a name as its rkey (they are TIDs), and R8 named `standard.site`, which is no NSID, so the broker allowlist as written would refuse the bundle's document record.
- 2026-12-17 `lopecode/notebooks/atproto.html` `@tomlarkworthy/session` and `@tomlarkworthy_local-change-history.html` `@tomlarkworthy/local-change-history`, changes since HEAD (openBundle, ?open, scan bound, replay of modules loaded after boot): FIX, 5 findings (2 confirmed, 3 plausible), 4 taken, 1 in part (Use prose written; the behaviour test is `tools/session/e2e-open.mjs`, which needs the network, not a cell). 106k subagent tokens, 6m27s. What the author had not seen: `replay_git` read its last set of modules from `this`, which is empty while a first run is still awaiting, so a module added during boot replayed everything twice.
- 2026-12-17 the same two modules, round 2 after the round-1 fixes: BLOCK, 9 findings (5 confirmed, 4 plausible), 8 taken, 1 declined (a cell test for `replayGitCommits({only})` and `openBundle`; `tools/session/e2e-open.mjs` exercises both against real bundles). 131k subagent tokens, 10m11s. What the author had not seen: `openHere` let `?open` run on `file:` and localhost, where at-login keeps a sign-in in the same storage; now refused there while one is stored. Two of its fixes, taken as written, broke the open (a `#view=` test never true on a page with a default layout; `sessionWork` as an input restarted the open); `e2e-open.mjs` caught both.
- 2026-12-17 `lopecode/notebooks/atproto.html` `@tomlarkworthy/at-login`, changes since HEAD (no sign-in on a sandbox-lopecode.com page): FIX, 3 findings (2 confirmed, 1 plausible), all taken (lopecode, the commit after `8c2ca3b`). 80k subagent tokens, 3m06s. What the author had not seen: the refusal threw before `startOAuth`'s try, so the widget's blank OAuth popup stayed open; and the widget still drew the whole form. Checked after on a sandbox host served lopefeed: the widget shows the refusal with 0 inputs, the popup is closed.
- 2026-12-17 `lopecode/notebooks/atproto.html` `@tomlarkworthy/session`, changes since HEAD (Download .html on a `?open` page gives the notebook: `assembleFork`, `forkOfBundle`; the differing list in the panel): FIX, 4 findings (2 confirmed, 2 plausible), all taken. 93k subagent tokens, 2m23s. What the author had not seen: "opened with ?open" was read as "no `at:canonical` meta", which a saved file of an `/r/` page also has, so its second download would have become a fork; modules added with Add were left out of the fork.
- 2026-12-17 `plan/specs/sandbox-sessions.html` `@spec/sandbox-sessions`, changes since HEAD (R6/R13 checks, two questions, a trap): FIX, 3 findings, all taken. 82k subagent tokens, 1m08s. The R6 check asserted an exact sheet fork while the new question accepted an inexact one; Checks did not list the script R6 and R13 cite.
- 2026-12-17 `lopecode/notebooks/atproto.html`, at-broker (new), session and at-session (the sandbox save and publish through the broker): FIX, 7 findings, all taken. 109k subagent tokens, 2m37s. What the author had not seen: the broker kept a PDS error to itself, so the page waited on the window and its `Conflict` state could not happen; an autosave queued behind a broker save set the page back to unsaved; the broker listed a version record a first publish does not write and left out `site.standard.publication`; an export that failed left a blank window open. e2e-broker.mjs gained a refused-write step and a republish step for them (8/8).
- 2026-12-17 `lopecode/notebooks/broker.html` (broker-page) and `tools/session/build-broker.ts`: FIX, 5 findings, all taken. 98k subagent tokens, 3m30s. A sign-in made during a write rebuilt the panel under it; `replaceChildren` on the body removed the content blocks a later lazy import needs; the build hard-coded broker-page's imports and took it from a `modules/` working copy over its canonical.
- 2026-12-17 `brain-lopecode.js` (brain-x-lopecode, the `id.lopecode.com` broker host): FIX, 4 findings, 3 taken, 1 documented. 88k subagent tokens, 1m32s. `lopecodeSetting` read no text setting, so `brokerHost` and `sandboxZone` were always their defaults, and the new test passed on the 404 it got instead. Fixed and redeployed (`442ae2fdb211`); the test fails on the old code.
- 2026-12-17 `plan/specs/sandbox-sessions.html`, changes since `dfa6e10f` (step 3 and 4 notes, R3 and R7–R10 checks): BLOCK, 5 findings, all taken. 103k subagent tokens, 2m06s. What the author had not seen: the spec called `id.lopecode.com` live while the `broker` bundle was unpublished, and the R10 check passed on the 404, which carries the same headers; R9's "the original is unchanged" held only because the test published at another rkey, in a fake with one repository for every DID. The check text now says what is tested.
- 2026-12-17 `lopecode/notebooks/atproto.html` + `broker.html`, at-broker, session and broker-page cells rewritten after the first reviews: FIX, 4 findings, 3 taken, 1 declined after a test (lopecode `6e19826`). 127k subagent tokens, 3m58s. What the author had not seen: describeRecords and runRequest took any read error for "nothing there", so a PDS that did not answer led to a publish that kept no version of the page it replaced (a control run on the old copy shows "new"). Declined: "a reload loses seen and the next save is a Conflict". The e2e step written to show it found seen kept over the reload.
- 2026-12-18 `lopecode/notebooks/atproto.html` session and `ledger.html` ledger, changes since HEAD (open one module version, edit links on module rows): FIX, 3 findings + 1 minor, all taken (lopecode `dcbe542`). 109k subagent tokens, 4m02s. What the author had not seen: the same-text skip also skipped a replace the user asked for over unsaved edits (`overwrite`), so the edits stayed.
- 2026-12-18 the same, round 2: session changes since `dcbe542` and the spec's R14 and last questions: FIX, 4 findings + 1 minor, all taken (lopecode `9e38f36`; R14's checks now assert). 108k subagent tokens, 5m04s. Correction to the line above: its `overwrite: true` test was not added; the opensModule test was. What this round found that the author had not: the opened module became a main only when kept, not when changed in place.
- 2026-12-18 `lopebooks/notebooks/Feeling_of_Computing.html`, foc-chat and foc-data, the Brain draft `feeling-of-computing-mentions` accepted (worktree commit dc23af9f, not pushed): FIX, 4 findings (2 confirmed, 1 confirmed-plausible, 1 plausible), all sent back to the Brain as round 2 on `foc-composer-no-mentions` on the owner's choice. 127k subagent tokens, 4m20s. What the author had not seen: the worktree in the scratchpad made the prek preflight hook exit 0 (`test -f ../tools/lope-preflight.ts || exit 0`), hiding 7 NEW undeclared-ref findings.
- 2026-12-18 `lopebooks/notebooks/Feeling_of_Computing.html`, foc-chat and foc-data, round 2 of the Brain draft `feeling-of-computing-mentions` (lopebooks 340760e2): FIX, 4 findings (2 confirmed, 2 plausible), none blocking; pushed, the four filed to the Brain as follow-ups. 139k subagent tokens, 4m07s. Round 1's four points all fixed.
- 2026-12-18 `plan/retros/2026-12-18.md` (the daily retro's report), whole: FIX, 4 findings and 2 minor, all taken. 76k subagent tokens, 1m44s. What the author had not seen: two uses the report promised the next retro (the boot log, ktls.py) were in no brief, the same dropped-handover failure the report diagnosed.
- 2026-12-18 `lopecode/notebooks/lopefeed.html`, lopefeed and ledger, the uncommitted diff (Edit a copy on each card; the Ledger's link to the author's site on lopecode.com): BLOCK, 5 findings, all taken (lopecode `da9788e`). 111k subagent tokens, 4m24s. What the author had not seen: lopefeed.html kept the old ledger, because a sync with two targets wrote only the first and the author's probe served ledger.html alone; and the first rule tested the viewed author's site, so a reader on their own site looking at another author's ledger would have been sent there to sign in.
- 2026-12-19 `plan/specs/accept-draft-on-atproto.html`, whole: FIX, 10 findings (7 confirmed, 3 plausible), all taken, not re-reviewed. 179k subagent tokens, 7m43s. What the author had not seen: the accept link named no version, so a draft republished after the owner read it would have gone live unread; and the git pull would have undone a revert pushed in git.
- 2026-12-19 `lopebooks/modules/README.md`, whole: FIX, 4 findings (3 confirmed, 1 plausible), all taken (lopebooks `13dc6355`).
  89k subagent tokens, 1m08s. What the author had not seen: the change command could not be run for the four modules that no
  notebook here has, and `--base` taken from the current `.json` passes the stale-copy check every time.
- 2026-12-19 `knowledge/publishing-and-reading-atproto-records.md`, the paragraph on lopebooks' `modules/`: FIX, 3 findings (confirmed), all
  taken. 94k subagent tokens, 0m58s. What the author had not seen: the jszip import of `lazer-cut-shell-joints` is in no notebook here.
- 2026-12-19 `lopecode/notebooks/atproto.html` at-broker and `broker.html` broker-page, changes since HEAD (accepting a draft): FIX, 7 findings, all confirmed and taken, not re-reviewed. 141k subagent tokens, 3m06s. What the author had not seen: a signer with the wrong account had no way to sign out; a refused publish had already rewritten the public `site.standard.document`, which the author's own race test passed over.
- 2026-12-19 `lopebooks/notebooks/@tomlarkworthy_lazer-cut-shell-joints.html` (new here; shell-joints and single-stroke-font) and `lopebooks/modules/README.md`:
  BLOCK, 6 findings (5 confirmed, 1 plausible), 3 taken, 3 left to the owner (four red cells that the original has too, no `test_*` cells, the font
  notebook's own old copy). 133k subagent tokens, 9m20s. What the author had not seen: the panels were pale text on white in the dark theme.
- 2026-12-19 `lopebooks/notebooks/@tomlarkworthy_single-stroke-font.html` (opentype.js pinned, shared modules updated) and `lopebooks/modules/README.md`,
  changes since HEAD: FIX, 2 findings, both confirmed and left to the owner (no prose on purpose or usage; no `test_*` cell for the font loading).
  119k subagent tokens, 2m31s.
- 2026-12-19 `lopebooks/notebooks/@tomlarkworthy_lazer-cut-plant-pot.html` (footer import removed, shared modules updated) and `lopebooks/modules/README.md`,
  changes since HEAD: CLEAR, no findings in the change; 5 older defects, all confirmed, taken up in the redesign that followed. 128k subagent tokens, 17m10s.
- 2026-12-19 the same notebook, `@tomlarkworthy/lazer-cut-plant-pot` rewritten (sizes as options, joints worked out, art removed), whole: BLOCK, 5 findings
  (4 confirmed, 1 plausible), all taken, not re-reviewed. 115k subagent tokens, 2m53s. What the author had not seen: two pots in one saucer overlapped above
  5 mm wood, because the plates stick out by the thickness; the author's saucer test looked at the feet only.
- 2026-12-19 the same notebook, changes since `c8b3b3f4`: BLOCK, 4 findings, 3 taken, 1 declined (no drain holes: Tom asked for that; the notebook now says so).
  104k subagent tokens, 2m34s. What the author had not seen: the notebook did not say that no pot has been cut from it.
- 2026-12-19 the same notebook, width and depth apart, changes since `891962cc`: FIX, 3 findings, all taken, not re-reviewed. 107k subagent tokens, 4m45s.
  What the author had not seen: a wall turned over does not fit and nothing said so; the larger test sweep blocked the page for 2 s at load.
- 2026-12-19 the same notebook, saucer removed, changes since `eb43e664`: FIX, 3 findings, all taken. 97k subagent tokens, 3m08s. Not seen by the author:
  nothing said that the bottom plate needs glue. Then with a photo added: FIX, 2 findings, both taken, not re-reviewed. 103k subagent tokens, 2m29s.
- 2026-12-19 `lopecode/notebooks/lopefeed.html`, module `@tomlarkworthy/lopefeed`, the uncommitted diff (cover thumbnails): FIX, 3 findings
  (2 confirmed, 1 plausible), all taken. 120k subagent tokens, 2m43s. What the author had not seen: the picture's column was also kept on
  cards with no picture, so at 760px their buttons wrapped; and the preview had moved between the MODULES button and its table.
- 2026-12-19 `tools/atproto-pull.ts` and the refactor of `atproto-publish.ts`: FIX, 8 findings, 7 taken, 1 documented (untrimmed or over-long text
  fails at each run), not re-reviewed. What the author had not seen: a sidecar lacking a module was reported as pulled, and a git revert was undone.
- 2026-12-19 `lopebooks/notebooks/Feeling_of_Computing.html`, round 3 as accepted on atproto (foc-chat, foc-data): FIX, 5 findings, none taken here:
  the version is live already, so git takes it as it is and the findings go to the Brain as round 4.
- 2026-12-19 `tools/atproto-pull.ts` since `485a05d5`, `.github/workflows/atproto-pull.yml` and its section of `knowledge/publishing-and-reading-atproto-records.md`:
  FIX, 6 findings (5 confirmed), 5 taken, 1 documented (the gate reads one DID), not re-reviewed. 143k subagent tokens, 6m07s. What the author had not seen:
  with an unreadable sidecar the new live version was kept as seen, so the next hourly run was green and skipped it.
- 2026-12-20 `lopebooks/notebooks/@tomlarkworthy_tab-bridge.html`, module `@tomlarkworthy/tab-bridge` (new), with `tools/tab-bridge/`: BLOCK, 10 findings, 9 taken, 1 left to the owner (the extension is not committed). 132k subagent tokens, 3m22s. What the author had not seen: `press("Enter")` then `waitFor` threw in 5 of 9 runs, because the wait began in the page the navigation replaced; the author's one run had passed.
- 2026-12-20 `lopecode/cli/headless/capabilities.js` (ninth capability, `base-uri-without-a-search`, with its test and README line): FIX, 2 findings, both taken (the test did not cover the Document getter; the README figure could not be checked and is removed). 79k subagent tokens, 3m35s. The reviewer's own probe of five `<base>` cases matched happy-dom with and without the patch.
- 2026-12-20 `lopebooks/notebooks/@tomlarkworthy_tab-bridge.html`, module `@tomlarkworthy/tab-bridge`, rebuilt for the side panel: BLOCK, 7 findings, all taken except that the extension is still not in git (owner's call). 127k subagent tokens, 2m45s. What the author had not seen: `snapshot` cut every text run at 200 characters with no mark, and `click` on a link over two lines hit the paragraph and reported success.
- 2026-12-20 the candidate of `lopebooks/notebooks/soundscript.html` with the five meta modules (`.scratch/world/cand.html`), cells
  `install` and three `test_meta_held_*` tests of soundscript-meta, `nav` of ss-editor, `test_ss_rename_onto_a_name_in_use` of the core:
  FIX, 3 findings (2 confirmed, 1 plausible), all taken (lopebooks `b4a33182`). 116k subagent tokens, 11m29s. What the author had not
  seen: the narrowed rename test passed when a refused rename left a stray variable, and meta had a copy of the core's `heldByOther`.
- 2026-12-20 the same candidate after those fixes, the soundscript-meta intro cell, the `heldByOther` export and the rename test: FIX,
  6 findings, 4 taken (lopebooks `b4a33182`), 2 left to Tom (three core comments on a rename onto a cell's name, not checked; the intro
  as one 449-word cell). 102k subagent tokens, 5m39s. What the author had not seen: the rename test counted a hang as "not stored".
- 2026-12-20 `lopebooks/notebooks/@tomlarkworthy_tab-bridge.html`, modules `tab-bridge` and `mcp-bridge` (new, uncommitted): BLOCK, 10 findings,
  all taken. 127k subagent tokens, 7m7s. What the author had not seen: the numbers an agent clicks by were given out again after each action,
  so an old number clicked another button (Save became Delete) with no error, and every test passed.
- 2026-12-20 `plan/specs/personal-mcp-endpoint.html`, `@spec/personal-mcp-endpoint` (new, uncommitted): BLOCK, 12 findings, all taken. 232k
  subagent tokens, 8m49s. What the author had not seen: the evidence said two test runs filled a basket, and the task they ran
  said not to; and `/my` had no methods named for the data it draws.
- 2026-12-20 `lopebooks/notebooks/lopecode-chrome-extension.html`, modules `lopecode-chrome-extension`, `tab-bridge`, `mcp-bridge` (new, lopebooks `42879924`): BLOCK, 7 findings,
  all confirmed and taken, except that the cited test is not pushed yet. 157k subagent tokens, 15m56s. What the author had not seen: the limits said no command opens a tab, and a click on a
  link does; and Stop with a dialog open left the page frozen.
- 2026-12-20 `lopebooks/notebooks/lopecode-chrome-extension.html`, changes since `6366c678` (the name Lopecode Chrome Driver, the AI goes on in a tab behind another): FIX, 2 findings, both
  taken. 168k subagent tokens, 9m45s. What the author had not seen: with the AI's tab closed the panel no longer said that other tabs were still allowed, and Show it did nothing for a tab in another window.
- 2026-12-20 `lopebooks/notebooks/lopecode-chrome-extension.html`, changes since `52854ba5` (the text rewritten as three steps): BLOCK, 6 findings, 5 taken, 1 (the service is still titled "Your browser")
  filed on the Brain as `tabs-service-title-chrome-driver`. 162k subagent tokens, 4m17s. What the author had not seen: the cloud-brain-dev clone holds no service source, and the shorter text had lost that page code can run on after Stop.
- 2026-12-20 `lopebooks/notebooks/lopecode-chrome-extension.html`, changes since `1cbfda14` (the text after its review, step 3 is to use it): FIX, 3 findings, 1 taken, 2 wait for publishing
  (the server change `chrome-driver-on-by-default` live, and lopecode-dev pushed for the link to `e2e.mjs`). 111k subagent tokens, 3m8s.
- 2026-12-20 `tools/cloud-brain/connect/connect.html` (the Cloud Brain's connect page as a small notebook), whole: BLOCK, 6 findings, all taken. 100k subagent tokens, 2m58s. What the author had not
  seen: a session another notebook left on the host turned the widget into its signed-in card, and every failed call left the page stuck or said the wrong thing.
- 2026-12-20 `lopebooks/notebooks/lopecode-chrome-extension.html`, changes since `d0cdaa06` (the zip is dropped on chrome://extensions as it is): FIX, 3 findings, all taken. 112k subagent tokens, 3m45s.
  What the author had not seen: the page no longer told a Load unpacked user how to update.
- 2026-12-20 `lopebooks/notebooks/lopecode-chrome-extension.html`, changes since HEAD `339fa377` (the title is now "Lopecode Chrome Driver Remote MCP"): FIX, 1 finding, taken. 116k subagent tokens, 1m36s.
  The spec rebuild leaves the top-level `title` of the `.json` as it was, so it kept the old name.
- 2026-12-20 `plan/retros/2026-12-20.md`, whole: FIX, 7 findings (5 confirmed, 2 plausible), all taken. 73k subagent tokens, 1m43s. What the author had not seen: the owner's label command lacked `--key`, so it would stop before sending; the drain's start pass was cited at the wrong file and does route stale holds; the 2b table's "UTC days" were windows from 02:16.
- 2026-12-21 `tools/tab-bridge/store/listing.md` and `PRIVACY.md` (Chrome Web Store listing, privacy policy), whole: BLOCK, 13 findings (9 confirmed, 4 plausible), 12 taken in the docs, 1 left to the owner (the sandbox CSP `https:`). What the author had not seen: more than one tab and site can be allowed at once, while the text said one; the storage justification named something kept in memory only. 93k subagent tokens, 2m12s.
- 2026-12-21 `lopebooks/notebooks/lopecode-chrome-extension.html`, changes since HEAD (sandbox CSP without `https:`, with a loopback-only `connect-src`; 0.4.0): FIX, 2 findings, both taken (the sentence now says fetch and WebSocket only, images, styles and popups not limited; new `test_the_notebook_runs_no_code_from_the_web`, which fails on `https:`, `wss://cloudbrain.social` or no `connect-src`). 105k subagent tokens, 3m41s. What the author had not seen: with no `default-src`, images and popups still reach the web, so "cannot fetch anything" was false.
- 2026-12-21 `tools/colibri-backfill/README.md`, whole: FIX, 6 findings (5 confirmed, 1 plausible), all taken. 80k subagent tokens, 1m23s. What the author had not seen: the README never named the token, and an interrupted --retry-failures erased the failures it had not reached.
- 2026-12-21 `plan/cloud-brain-factory-gaps.md`, whole (gap list for a Raft-like factory and guest safety): BLOCK, 10 findings (9 confirmed, 1 plausible), all taken. 96k subagent tokens, 2m10s. What the author had not seen: the 42 % in "28–42 %" was rework, not loop overhead; `tracker-latency-grows` was already done; the cited retros live only in a worktree; four line numbers were off under a "spot-checked" claim.
- 2026-12-21 the same doc, the stranger-chain bullet, section K and phases 1 and 4: FIX, 7 findings (5 confirmed, 2 plausible), all taken. 85k subagent tokens, 1m29s. What the author had not seen: the scout's token also holds `knowledge.put`; `delve-limits-*` reaches the worker with third-party text; the cited README line covered page sends only.
- 2026-12-21 `plan/cloud-brain-factory-gaps.md` rewritten as the teams plan, whole: FIX, 7 findings (5 confirmed, 2 plausible), all taken. 96k subagent tokens, 1m41s. What the author had not seen: the 3,464 MB p95 was measured on a 7,944 MB machine, with a 7,731 MB max that a 4 GB machine cannot hold; `issue.list`'s `total` counts hidden issues, a count leak across teams.
- 2026-12-21 `tools/colibri-backfill/README.md`, changes since 94ffc9ff (run log of the message import): FIX, 6 findings, all taken (lopecode-dev 84a1cf87 → next commit). The breakdown of the 23 after the cutoff added to 21; a channel's end time was 10 min early.
- 2026-12-21 `plan/retros/2026-12-21.md`, whole: FIX, 3 findings (2 confirmed, 1 plausible), all taken. 86k subagent tokens, 2m04s. What the author had not seen: the count of spans routed in the same minute was 32, not 34 (its parts summed to 40 of 38); askReread's exclusions, left "not known", were readable from the run's own data (two of four are never sent back); and alternative (c) would have caught all three cases of the week.
- 2026-12-22 `tools/colibri-backfill/README.md`, changes since 66b0a924 (reactions done, outage, bare-rkey reactions): FIX, 4 findings, all taken (`abe2f5e8`). 95k subagent tokens, 1m32s. What the author had not seen: Tom's outage note covered 35 of 48 empty answers, and the bold line counted 4 not-imported reactions where 152 were.
- 2026-12-22 `tools/cloud-brain/post-mortems/pm-deployer-memory-limit.md`, whole: BLOCK, 7 findings, all taken. 193k subagent tokens, 3m01s. What the author had not seen: the stated cause did not cover the deployer's own dry run (5 of 18 kills), and seven tick deploys had lost their verdict the same day.
- 2026-12-22 `tools/cloud-brain/post-mortems/pm-deployer-memory-limit.md` and `tools/cloud-brain/deployer-memory/rig.ts`, whole: BLOCK, 9 findings, all taken. 134k subagent tokens, 6m37s. What the author had not seen: with a 128 MB heap the two fixes do stop the `brain-x-issues` kill; peaks with no limit had said they did not.
- 2026-12-22 `plan/retros/2026-12-22.md` (daily retro report), whole: FIX, 7 findings (6 confirmed, 1 plausible), all taken. 94k subagent tokens, 3m32s. What the author had not seen: a needs-owner count (22) that its own measure and section 4 contradicted (25), and a measure.py check described as run on the 02:15 reading when the hand-made log held the 02:34 counters.
- 2026-12-23 `lopebooks/notebooks/@tomlarkworthy_suminagashi.html`, module `@tomlarkworthy/suminagashi`, changes since HEAD (footer cell, import and block removed): CLEAR, no findings in the change. 108k subagent tokens, 6m33s. One finding from before the change, left to the owner: the 8 gated `test_*` cells return `not run: …`, which the runner counts as passed; `skipped:` would report them as skipped.
- 2026-12-23 `lopebooks/notebooks/@tomlarkworthy_webtile-publisher.html`, modules `webtile-publisher` and `webtile-frame`, whole: FIX, 8 findings, all taken (2 had been fixed in the source while the review ran). 158k subagent tokens, 4m07s. What the author had not seen: an account with no notebooks put 13 cells in error, an update replaced the chosen picture with the cover, and an invalid form value left the old one in the tile with no message.
- 2026-12-23 the same notebook after it moved from bundles to `com.lopecode.module` records, whole: BLOCK, 8 findings: 6 taken, 1 declined (`worker-src 'self'` in the preview is what the standard host does; the page now says so), 1 waits on the owner (suminagashi has no module record). 151k subagent tokens, 5m15s. What the author had not seen: the layout form listened in the capture phase, so a tile was published one edit behind its colour and link fields.
- 2026-12-23 `lopebooks/notebooks/soundscript.html`, module `@tomlarkworthy/soundscript-tutorial`, the new section 11 (`sec_meta` to `test_meta_demo_edit`): BLOCK, 5 findings (4 confirmed, 1 plausible), all taken. 120k subagent tokens, 8m13s. What the author had not seen: the prose said `apply` refuses text that does not check, and it stores and installs it; an import of `viewof program` with `program` renders as a statement that does not parse.
- 2026-12-23 `plan/cloud-brain-rolodex-research.md`, whole: FIX, 9 findings, all taken. 117k subagent tokens, 3m13s. What the author had not seen: the proposed `people.person.*` methods sat in the kernel's `people.*` namespace, which no token may name (`brain.js:1408`); delve records were said to be keyed by Delvetown DIDs against its own reference.
- 2026-12-24 `scratch/bulk-improve/multi-host-design-r1.md` (multi-host loop design, whole): FIX, 9 findings (7 confirmed, 2 plausible), all taken. 102k subagent tokens, 3m02s. What the author had not seen: the deploy token cannot be a lease child (a child has no caps), and revoking `host-NAME` revokes no session token as written.
- 2026-12-24 `scratch/bulk-improve/multi-host-design-r2.md` (Session logs; Federated compute, twice): BLOCK 5, FIX 7, FIX 6 findings, all taken. What the author had not seen: R25 counts issues not sessions; the team isolation of today (bwrap, teamGate, per-team proxy); the deployer already refuses the owner's four and shared modules.
- 2026-12-24 `scratch/bulk-improve/multi-host-design-r3.md` (round 3 diff): FIX, 5 findings, all taken in r4. The move named files that were not in tools/cloud-brain/fly, and Fly's run.sh runs from the lopecode-dev checkout.
- 2026-12-25 `tools/cloud-brain/post-mortems/pm-landing-page-sketch-built.md`, whole: FIX, 7 findings (all confirmed), all taken. 265k subagent tokens, 2m57s. What the author had not seen: the trace left out the owner's approval of the spec, the gate between his pick and the build; `/front` was linked from two public pages; the colour values are not in the spec.
- 2026-12-26 `lopecode/notebooks/@tomlarkworthy_lopepage-2.html` (`lopepage-2`, `lopepage-2-tests`, diff since HEAD: themeable header): FIX, 4 findings (3 confirmed, 1 plausible), all taken. 172k subagent tokens, 3m09s. What the author had not seen: a `side: "end"` header item was cut off when the tabs did not fit; the usage example had no import.
- 2026-12-26 `lopebooks/notebooks/@tomlarkworthy_tarot.html`, modules `tarot` and `tarot-app`, the move to mimo-v2.6-flash: BLOCK, 8 findings, 7 already in HEAD. Taken: script injection through a `?r=` share link (`readingMd`, with a test) and the stale reasoning comment. Left to the owner: the restart defects, the "only network call" claim, deck sizes, "Copied" on failure, more tests. 127k subagent tokens, 3m24s.
- 2026-12-26 same notebook, second round (`lopepage-2-config` added, diff since HEAD): BLOCK, 7 findings (6 confirmed, 1 plausible), all taken. 139k subagent tokens, 8m23s. What the author had not seen: `{"end":null}` is valid JSON and booted a blank page, with the editor that could undo it on that page; the test helper did not wait for the files to be read again.
- 2026-12-26 `tools/scratch/lp2-header/cloud-brain.proposed.js` (cb4 page module, front bar moved into `lopepage-2`), changes since live: FIX, 6 findings, all confirmed ones taken; the deploy-order one goes into the deploy steps. 141k subagent tokens, 2m16s. What the author had not seen: with a notebook open beside the front, "Sign in" lay over "How it works" below about 1200 px; the author had tried the split at 1280 only.
- 2026-12-26 `plan/specs/cloud-brain-control-plane.html`, module `@spec/cloud-brain-control-plane`, whole, two rounds: BLOCK 9 findings, then BLOCK 8, all taken; the fixes after round two were not reviewed again. 185k + 220k subagent tokens, 4m37s + 5m46s. What the author had not seen: an owner signed in through a PDS is not the owner's tab (115 of 471 methods), and a token with the cap `session` cannot approve an issue (`caller.present`).
- 2026-12-27 `lopebooks/notebooks/cloudbrain.html`, modules `@tomlarkworthy/cloudbrain-client` and `cloudbrain-services`, whole: BLOCK, 11 findings
  (9 confirmed, 2 plausible), all taken; the first also needs a kernel change, which waits for the owner's deploy. 186k subagent tokens, 5m30s. What the author had
  not seen: any account signed in at the Brain was taken for its owner; a page with no list said "None failed its tests"; one 502 ended a key request; and
  "Stop asking" could still end with a key.
- 2026-12-27 `plan/specs/cloud-brain-control-plane.html`, the spec, whole: BLOCK, 12 findings (all confirmed), all taken; two of them became open questions for
  the owner (where cloning lives, an owner's key on lopecode.com). 245k subagent tokens, 18m30s. What the author had not seen: Clone was drawn twice and nothing built it.
- 2026-12-29 `lopebooks/notebooks/@tomlarkworthy_lazer-cut-box.html`, module `@tomlarkworthy/lazer-cut-box`, whole: FIX, 5 findings (all confirmed), all taken. 97k subagent tokens, 4m11s. What the author had not seen: every slider endpoint that threw, bottom-tusk validation running with bottom tusks off, and no comb in the assembly tests.
- 2026-12-30 `lopebooks/notebooks/@tomlarkworthy_lazer-cut-box.html`, module `@tomlarkworthy/lazer-cut-box`, whole: FIX, 2 findings (both confirmed), both taken. 87k subagent tokens, 6m56s. What the author had not seen: relief slits left the comb at 1 mm thickness with 1 mm cut correction, and a non-finite public option hung `edgeSlots`; the follow-up sweep also found relief crossing a hole into the outer border, so the clamp now checks every loop in the part.
- 2026-12-30 `lopebooks/notebooks/@tomlarkworthy_lazer-cut-box.html`, module `@tomlarkworthy/lazer-cut-box`, side-wall decorative tabs (changes since HEAD): FIX, 1 finding (confirmed), taken. 76k subagent tokens, 2m16s. What the author had not seen: the side preview and how-it-works prose did not say the new tabs and holes were decorative and took no comb.
- 2026-12-30 `lopebooks/notebooks/@tomlarkworthy_lazer-cut-box.html`, module `@tomlarkworthy/lazer-cut-box`, tenon corner radius (changes since HEAD): FIX, 1 finding (confirmed), taken. 107k subagent tokens, 3m36s. What the author had not seen: with a thin tusk margin the default radius rounded a minimum-width tenon into its tusk hole; the radius now clamps clear of every tusk hole and the thin-margin box is in the hole tests.
- 2026-12-30 `lopecode/notebooks/@tomlarkworthy_three-0-160-0.html`, module `@tomlarkworthy/three-0-160-0`, whole: FIX, 1 finding (confirmed), taken. What the author had not seen: the documented version and import contract had no regression test; added `test_three_revision`, published module version 2.
- 2026-12-30 `lopebooks/notebooks/@tomlarkworthy_lazer-cut-box.html`, module `@tomlarkworthy/lazer-cut-box`, 3D view, tenon radius and stack rounding (changes since HEAD): FIX, 2 findings (both confirmed), both taken. What the author had not seen: nonzero kerf made the 3D viewer overlap compensated parts, and the `boxViewer` implementation cell appeared above the demo; the viewer now uses nominal geometry through `nominalBox`/`viewerParts`, with `test_3d_view_uses_nominal_kerf`.
- 2026-12-31 `cloud-brain-dev/deploy/@tomlarkworthy/brain-google.js`, new Cloud Brain service `brain-x-google` (whole): FIX, 6 findings (5 confirmed, 1 plausible), 5 taken, 1 declined. 220k subagent tokens, 9m46s. What the author had not seen: a team tag alone does not admit a member (`brain-core` forwards a member with no grant as anonymous with a signer, so the handler must name the grant and answer 403); a body stream error after headers escaped the fetch catch and became 500; the answer secret scan missed base64 and percent-encoded forms; lexicon `errors` lists named errors the handler never returns.
- 2026-12-31 `lopecode/notebooks/lopefeed.html`, module `@tomlarkworthy/lopefeed`, changes since HEAD (remote semantic search draft accepted): FIX, 3 findings (all confirmed); not changed in the accepted draft, left for the worker's next round. 158k subagent tokens, 15m44s. What the author had not seen: the match count read `7 of 5 match` when remote rows were added to a short first page, because the numerator counted remote matches and the denominator counted only loaded rows; the new dependency test used `__ojs_runtime` and private runtime fields; and the contrail endpoint literal appeared in three cells.
- 2026-12-31 `cloud-brain-dev/deploy/@tomlarkworthy/brain-trending.js` and its `docs/usage.md`, new Cloud Brain service `brain-x-trending` (whole): FIX, 5 findings (4 confirmed, 1 plausible), all taken. 208k subagent tokens, 7m56s. What the author had not seen: the `tries` lexicon said failed ticks while the code counts every attempt; a second post, or a tick past the next minute, could post the same notebook twice because the claim gated the attempt number and not an in-flight post (a `posting` lease with `cas` takeover and `deleteIf` release now guards `run` and `tick`); `usage.md` carried internals the guide leaves out and omitted granted accounts for `status`; and the `status` descriptions said it answers the secret where it answers only a boolean.
- 2026-12-31 `cloud-brain-dev/plan/lopecode-com-seo/live.md`, the 2026-12-31 update appended to the R15 live record (whole): FIX, 6 findings (3 confirmed, 3 plausible), all taken. 156k subagent tokens, 12m. What the author had not seen: the update mixed 30 sitemap URLs (28 bundle URLs plus two author homes), the apex and 28 bundle pages; the khinsen home's static text is 34 characters, outside the claimed 716–781 and below the 695 spot read; `lope meta` is only in the design, not the shipped 0.4.1 CLI; and the R15 preamble's 22:43:11 reading named no 301.
- 2026-12-31 `cloud-brain-dev/deploy/@tomlarkworthy/brain-trending.js` and its `docs/usage.md`, mentions through a people cross-link (whole): FIX, 7 findings (all confirmed), all taken and deployed as `cf0d637cea45`. 236k subagent tokens, 15m0s. What the author had not seen: the seed's `test_x = async () => {…}` cells compiled to functions that return an async function, so the runner fulfilled them and counted 14 vacuous passes; the emit's `resources` gains `xrpc` for the new call; `usage.md` said one post a day where `trending.post` is not bounded by the day row; the reference described team owners where the code compares author and publisher logins; the guide left out the owner fallback, the last post's time, and named the secret store.
- 2026-12-31 `cloud-brain-dev/deploy/@tomlarkworthy/brain-people.js` and its `docs/usage.md`, people cross-links and `person.resolve` for mentions (whole): FIX, 4 findings (all confirmed), all taken; deployed as `bc9cdc2d92dc` with the cross-link channel changed to the host `observablehq.com`. 349k subagent tokens, 18m54s. What the author had not seen: the `cap.what` 1–140 bound and the `met.handle` 1–253 bound were enforced by handlers but absent from the lexicons and both documents; `usage.md` said a room's facts are read by the sessions of that room, where only `brain-x-colibri` reads them and a token of the owner's reads none; `usage.md` said every fact carries the message that shows it, where a `help` fact keeps no message; and the reference's `person.take` refusal was broader than `recordOf`, which accepted falsy non-null `kind`/`help` and wrong-typed `handle`/`first`/`last`.
- 2026-12-31 `cloud-brain-dev/deploy/@tomlarkworthy/brain-people.js` and its `docs/usage.md`, after the channel-as-host change and the first round of fixes (whole): FIX, 2 findings (1 confirmed, 1 plausible), both taken and deployed as `602532283349`. 311k subagent tokens, 16m47s. What the author had not seen: the `test_people_rules_admit_the_callers_of_each_method` value still said "9 rules" where the service declares 12 methods; and `person.unlink` deleted `asklink/<did>` before `changeJoins` ran, so a 503 Busy refusal lost the open ask (the delete is now an op of the joins change).
- 2026-12-31 `cloud-brain-dev/deploy/@tomlarkworthy/brain-trending.js` and its `docs/usage.md`, after `trending.remove` and the channel-as-host change (whole): FIX, 3 findings (all confirmed), all taken and deployed as `6acc45d2d562`. 191k subagent tokens, 7m52s. What the author had not seen: a failed `tries/<day>` write after the `try/<day>/<n>` claim stranded the day with no retry (the guard is gone; `ran` and `tries` are re-read inside the `posting` lease); the reference said an author's mention stands in parentheses where the publisher fallback replaces the owner's name (reworded, with a test); and the day rows `ran/`, `tries/`, `error/`, `try/` grew with no bound (a new day's first attempt now deletes the earlier days' rows).
- 2026-12-31 `lopecode/cli/README.md`, the `bundle --prerender` additions (changes since HEAD): BLOCK, 2 findings (both confirmed), both taken. 96k subagent tokens, 3m09s. What the author had not seen: the top of the README and the `test` section still said only `test` runs the notebook, though `bundle --prerender` boots and executes it; and `load-notebook.js` does set `location.hash` from bootconf before boot, so the stated hash limitation was wrong (the real limit is no `--hash` override).
- 2026-12-31 `cloud-brain-dev/plan/lopecode-com-seo/live.md`, the rewritten prerender section (changes since HEAD): CLEAR, no findings. 180k subagent tokens, 14m46s. It spot-checked the browserless runs and the 7/3-character differences in the snapshot lengths against its own runs, and all the carry/emission claims held.
- 2026-12-31 `plan/specs/pluggable-compute.html`, `@spec/pluggable-compute` (whole), draft of the pluggable-compute spec: FIX, 8 findings (5 confirmed, 3 plausible), all taken before handover. 206k subagent tokens, 9m05s. What the author had not seen: the lease sentence gave two rules for one expiry; the panel drawing expected jobs and a log that no listed call returned; `effective.width` was never enforced on claim; a job token with no `until` inherits its parent's, so `COMPUTE_DELEGATE` must have none; the options schema and the drawing disagreed on which limits exist; the handover omitted `docs/usage.md`.
- 2026-12-31 the same file, after the 8 fixes (whole): BLOCK, 8 findings (7 confirmed, 1 plausible), all taken. 282k subagent tokens, 12m32s. What the author had not seen: the first round's `x-brain-holder` correction was wrong (the delegation id is `x-brain-via`; `x-brain-holder` is `secret:<name>`); a false rule is 401 `AuthRequired`, not 403; the loop stores a token sealed once and never stores its secret, and `loop.enrolled` returns the stored sealed text; R5 needed R12's kind row, which the size order cut first; the manifest `needs.secrets` entries are objects, not names; `delegation.create` is a core method; R10 pointed at defaults R4 did not state; the panel heading and `copy_title` needed their roles named.
- 2026-12-31 `lopecode/notebooks/atproto.html`, module `@tomlarkworthy/at-write` (whole): FIX, 2 findings (1 confirmed, 1 plausible), the confirmed prose mismatch fixed, the size-limit one left as is (largest of the 24 wrappers is 941,124 B, under the 1,000,000 B cap). 177k subagent tokens, 10m19s. What the author had not seen: the lexicon table and Pipeline step 2 still said `files` held one entry per script block, though `extractFiles` now adds `prerender.html`; and `writePrerender`'s first `<style id="lope-prerender-style">` match can sit inside exporter-3's source, which would replace a span of the module instead of inserting after `<body>` (fixed in `tools/atproto-pull.ts` via `insideABlock`, with `blockSpans` skipping HTML comments).
- 2026-12-31 `cloud-brain-dev/plan/lopecode-com-seo/live.md`, changes since HEAD (prerender carry/serve/backfill record): FIX, 3 findings (2 confirmed, 1 plausible), all taken. 141k subagent tokens, 4m09s. What the author had not seen: the update heading still said "prerender open" while the next sections recorded it done (fixed before return), and before/after same-day readings were unlabelled (the pre-backfill reading now says so); `virtual-monorepo`'s old `og:title` came from the `coding-tools` bundle, not a module.
- 2026-12-31 the same file, changes since lopecode-dev `427310b9` (the 0.5.1 inset-fix record): FIX, 4 findings, all taken. 194k subagent tokens, 9m46s. What the author had not seen: `Object.assign(..., { inset: '0' })` is in `@tomlarkworthy/lopepage-2`'s `lp2_host`/`lp2_page`, not in `load-notebook.js`; the earlier text had `#lopage-2`; `cli-v0.5.0` tags `34f32fc` (`06f394c` is the release-notes commit); the "21 wrappers" list left out `@tomlarkworthy_lopecode-tour`.
