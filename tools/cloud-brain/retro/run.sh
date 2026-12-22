#!/bin/bash
# run.sh   the daily retro of the Cloud Brain factory. Started by boot.sh after it pulled main. One agent, the brief beside
# this file, no tracker workflow. It runs in one of two places:
# - the loop machine (cloudbrain): drain2.ts takes the issue retro-<date> (label needs-retro) and runs boot.sh as the user
#   retro in its box (cloud-brain-dev roles/retro.md), with RETRO_ISSUE, ISSUE_TOKEN, RETRO_DATA=/data/retro, HOME=/data/retro/root;
# - the Fly app cloudbrain-retro, booted hourly (boot.sh lets one boot a day through, from 03:00 Paris time), with neither.
#
# Env: MODEL (claude-opus-5-5), EFFORT (high), BUDGET_USD (60), HOURS (4). RETRO_DATA (/data): the checkout, the logs.
# HOME (/root): the secrets. BRAIN (https://cb4.endpointservices.workers.dev).
# RETRO_ISSUE: the run's issue, which the drain holds; run.sh opens and holds none then, and writes its cost on that one and
# closes it. ISSUE_TOKEN: the session's token for issue.*, kept as `retro-run` in .emitted/cb4-issues-tokens.json for
# issue-as.sh and lock.sh. With no RETRO_ISSUE, run.sh opens and holds retro-<date>. With no ISSUE_TOKEN, the owner's mode
# makes a child of retro-agents for the run, and the token mode writes to no issue.
# The authority, by the files of HOME:
# - owner: cb4.json (or CB4_STATE_FILE), the owner's state, copied into .emitted/cb4.json; an owner session is minted.
# - token: brain-token, a token of the owner's that the run renews in place at its start (`request-token.ts --upgrade`, the
#   set it holds, 168 h; under his standing rule the kernel answers `upgraded` at once). It is kept as `retro` in
#   .emitted/cb4-tokens.json, for `brain.ts curl --as retro`, and RETRO_AS=retro tells pull-sync.py (idle-tokens.py needs the owner: delegation.list is 403 to it).
#   An ask that waits for the owner is commented on the run's issue with its url and code, and the run goes on. A token the
#   kernel does not know (exit 6) stops the run, and the drain gives the issue to the owner.
# Writes: $RETRO_DATA/retro-logs/<date>.jsonl (the stream), the agent's own commits. Never prints a secret.
{
export HOME="${HOME:-/root}"
D="${RETRO_DATA:-/data}"; BRAIN="${BRAIN:-https://cb4.endpointservices.workers.dev}"
# brain.ts and knowledge-docs.ts read the address from BRAIN_URL when there is no state file. git's ssh aliases are boot.sh's
# (GIT_SSH_COMMAND); the old machine's baked boot.sh sets none and uses the image's.
export BRAIN_URL="$BRAIN"
C="$D/lopecode-dev"; cd "$C" || exit 1
say() { echo "retro $(date -u +%H:%M:%SZ) $*"; }
DAY=$(date -u +%F)

git config user.name "cloud-brain retro"; git config user.email "retro@cloudbrain.invalid"
git config submodule.lopebooks.url git@github-lopebooks:tomlarkworthy/lopebooks.git
git config submodule.lopecode-plugin.url git@github-lopecode-plugin:tomlarkworthy/lopecode-plugin.git
git config submodule.lopecode.url git@github-lopecode:tomlarkworthy/lopecode.git
# Partial clones (R12 of retro-on-loop-machine). lopebooks (2 GB packed) is initialised only by a run that needs it (brief.md).
for m in cloud-brain-dev lopecode-plugin lopecode; do
  git submodule update -q --init --filter=blob:none "$m" 2>/dev/null && continue
  # a pointer that is on no remote (lopecode, seen-lopecode-pointer-on-no-remote): take the remote's main
  git submodule update -q --init --filter=blob:none --no-fetch "$m" 2>/dev/null
  git -C "$m" fetch -q origin main && git -C "$m" checkout -q -B main origin/main && say "$m: pointer not on the remote, at origin/main" || say "$m: not checked out"
done
# each submodule checked out at its remote's main, so a change is made on the latest and pushes without a conflict
for m in cloud-brain-dev lopebooks lopecode-plugin lopecode; do
  [ -e "$m/.git" ] || continue
  # -f: sync.ts below rewrites tracked files of cloud-brain-dev/deploy, and without it the next run stayed on the old main (2026-10-24: 4f4213c, 1.5 days behind)
  git -C "$m" fetch -q origin main && git -C "$m" checkout -q -f -B main origin/main || say "$m: not at origin/main"
done
E=tools/cloud-brain/.emitted; mkdir -p "$E" && chmod 700 "$E"
OWNERSTATE="${CB4_STATE_FILE:-$HOME/cb4.json}"; RT=""; CHILD=""; DOCS=retro-docs
# keep FILE NAME JQ: FILE as { NAME: the value JQ gives }, mode 600. The value is read by jq from a file or the environment,
# never from an argument, which ps prints.
keep() { (umask 077; jq -n --arg n "$2" "{(\$n): ($3)}" > "$1.tmp") && chmod 600 "$1.tmp" && mv "$1.tmp" "$1"; }
# The run's tracker token: the session's ISSUE_TOKEN, kept as retro-run.
[ -n "$ISSUE_TOKEN" ] && { keep "$E/cb4-issues-tokens.json" retro-run 'env.ISSUE_TOKEN' && RT=retro-run || say "ISSUE_TOKEN was not kept"; }
IT="$ISSUE_TOKEN"; unset ISSUE_TOKEN  # no child's environment has it
IA=tools/cloud-brain/issue-as.sh; ISSUE=""
# note WHAT TEXT: a comment on the run's issue, keyed ISSUE/WHAT, so once a run.
note() { [ -n "$RT" ] && [ -n "$ISSUE" ] && $IA "$RT" comment "$(jq -n -c --arg k "$ISSUE/$1" --arg id "$ISSUE" --arg b "$2" '{key:$k,id:$id,body:$b}')" >/dev/null 2>&1; }
[ -n "$RETRO_ISSUE" ] && ISSUE="$RETRO_ISSUE"
if [ -f "$OWNERSTATE" ]; then
  MODE=owner
  install -m 600 "$OWNERSTATE" "$E/cb4.json" || { say "the owner state file was not copied"; exit 1; }
  # the secret's session ends 7 days after it was minted (10-22 and 10-24 runs read AuthRequired until they minted one)
  BRAIN_BASE=cb4 bun tools/cloud-brain/brain.ts session >/dev/null || say "no owner session was minted"
  # retro-docs: the retro's token for the knowledge docs (knowledge-docs.ts DOCS_TOKEN); loop-docs is another machine's (retro 2026-10-28)
  grep -q '"retro-docs"' "$E/cb4-tokens.json" 2>/dev/null || \
    BRAIN_BASE=cb4 bun tools/cloud-brain/brain.ts token retro-docs knowledge.put knowledge.list static.put static.list >/dev/null || say "retro-docs was not made"
  # With no ISSUE_TOKEN (the Fly app's boot), the run's tracker token is a child of retro-agents, made with the owner's session
  # and revoked at the end, as before the loop machine ran the retro. It goes with the app cloudbrain-retro.
  if [ -z "$RT" ]; then
    grep -q '"retro-agents"' "$E/cb4-tokens.json" 2>/dev/null || \
      BRAIN_BASE=cb4 bun tools/cloud-brain/brain.ts token retro-agents 'issue.*' --delegate >/dev/null || say "retro-agents was not made"
    RT=$(BRAIN_BASE=cb4 bun tools/cloud-brain/brain.ts agent-token --parent retro-agents out "retro run.sh $DAY" 2>/dev/null | tail -1) && [ -n "$RT" ] && CHILD=1 || say "no run token was made"
  fi
elif [ -s "$HOME/brain-token" ]; then
  MODE=token; DOCS=retro; export RETRO_AS=retro
  rm -f "$E/cb4.json"  # an owner's state a past run in the mode owner left
  # The renewal in place: the set the token holds (brain_whoami), asked again with the token itself for 168 h.
  WHO=$(printf 'authorization: Bearer %s\n' "$(tr -d '\n' < "$HOME/brain-token")" | curl -s -m 30 -H @- -H 'content-type: application/json' -H 'accept: application/json' \
    -X POST -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"brain_whoami","arguments":{}}}' "$BRAIN/mcp" | jq -c '.result.structuredContent // empty' 2>/dev/null)
  TNAME=$(jq -r '.name // "retro"' <<< "$WHO" 2>/dev/null)
  METHODS=$(jq -r 'if (.methods | type) == "array" and (.methods | length) > 0 and all(.methods[]; type == "string") then .methods | join(",") else empty end' <<< "$WHO" 2>/dev/null)
  CAPS=$(jq -r '(.caps // []) | map(tostring) | join(",")' <<< "$WHO" 2>/dev/null)
  if [ -z "$METHODS" ]; then
    say "the token's set was not read as plain methods (whoami: $(jq -c '{name, n: (.methods // [] | length)}' <<< "$WHO" 2>/dev/null)): not renewed; it runs as it is"
  else
    RENEW=$(cd cloud-brain-dev && BRAIN="$BRAIN" timeout 120 bun request-token.ts --name "$TNAME" --upgrade "$HOME/brain-token" --methods "$METHODS" \
      ${CAPS:+--caps "$CAPS"} --hours 168 --reason "the daily retro's renewal of the set it holds, at the start of run $DAY (retro/run.sh)" \
      --out "$HOME/brain-token" --ask-only 2>&1); RC=$?
    while IFS= read -r l; do [ -n "$l" ] && say "token: $l"; done <<< "$RENEW"
    URL=$(sed -n 's/^url: //p' <<< "$RENEW" | head -1); CODE=$(sed -n 's/^code: //p' <<< "$RENEW" | head -1)
    case "$RC" in
      0) ;;
      6) say "the token in $HOME/brain-token is not known (401): the run stops; the owner stages a new one"
         note token-unknown "run.sh: the token in $HOME/brain-token (the retro's, $TNAME) is not known to the kernel (401), so this run stopped before the agent. The owner stages a new one as at first (retro-on-loop-machine, section 9)."
         exit 6 ;;
      7) say "the renewal waits for the owner: the run goes on with the token it has"
         note token-ask "run.sh: the renewal of the retro's token ($TNAME, 168 h) waits for the owner's page: $URL, code $CODE. The run goes on with the token it has (until $(cat "$HOME/brain-token.until" 2>/dev/null || echo "unknown")); the next run polls the same request." ;;
      *) say "the renewal ended with exit $RC: the run goes on with the token it has" ;;
    esac
  fi
  BT=$(tr -d '\n' < "$HOME/brain-token") keep "$E/cb4-tokens.json" retro 'env.BT' || say "the token was not kept in $E"
else
  say "no owner state file ($OWNERSTATE) and no token ($HOME/brain-token)"; note no-authority "run.sh: no owner state file and no $HOME/brain-token, so this run stopped before the agent."; exit 1
fi
say "authority: $MODE"
# the Cloudflare token, when the owner has given one, stays under the git-ignored .emitted/
[ -f "$HOME/cf-token" ] && install -m 600 "$HOME/cf-token" "$E/cf-token" && export CF_TOKEN_FILE="$C/$E/cf-token"
bun install --silent || say "bun install failed at the root"
(cd tools && bun install --silent) || say "bun install failed in tools/"
(cd cloud-brain-dev && bun sync.ts "$BRAIN" >/dev/null 2>&1) || say "cloud-brain-dev sync.ts failed"

mkdir -p "$D/retro-logs"
# A second start on one date (2026-10-21: 05:21 and 06:24 UTC, the second not asked for by anyone seen) gets its own suffix: with the
# same report and log, its stream overwrote the first's, and its report the first's.
SUF=""; git fetch -q origin main 2>/dev/null || say "fetch of main failed: the run's suffix is read from the last fetch"
for n in 2 3 4 5 6 7 8 9; do git cat-file -e "origin/main:plan/retros/$DAY$SUF.md" 2>/dev/null || break; SUF="-$n"; done
[ -n "$SUF" ] && say "a report of $DAY is on main already: this run is $DAY$SUF"
RUN="$DAY$SUF"; START=$(date +%s)
# The run's own issue: RETRO_ISSUE, which the drain holds for it; with none, retro-<date> opened and held now so no loop role
# takes it. Either is closed below with a `cost` event of role `retro`, so the run is counted with the loop's roles
# (issue.runs?role=retro, issue-stats.ts).
if [ -z "$RT" ]; then say "no tracker token: no issue, no cost event"
elif [ -z "$ISSUE" ]; then
  ISSUE="retro-$RUN"
  $IA "$RT" open "{\"key\":\"$ISSUE/open\",\"id\":\"$ISSUE\",\"kind\":\"task\",\"about\":\"cloud-brain-dev\",\"title\":\"Retro $RUN\",\"body\":\"The daily retro's run of $RUN (tools/cloud-brain/retro/). Its report is plan/retros/$RUN.md; run.sh closes this issue with the run's cost.\"}" >/dev/null 2>&1
  $IA "$RT" hold "{\"key\":\"$ISSUE/hold\",\"id\":\"$ISSUE\",\"until\":$(( (START + 6*3600) * 1000 )),\"reason\":\"the daily retro runs; run.sh closes it with its cost\"}" >/dev/null 2>&1
fi
PROMPT="Today is $DAY (UTC). You are the daily retro of the Cloud Brain. Read tools/cloud-brain/retro/brief.md whole and do what it says. Your report is plan/retros/$RUN.md; your run's tracker issue is ${ISSUE:-none}. Your authority is the mode '$MODE' of the brief. Your tracker token is ${RT:-none}; your scratch is $D/retro-scratch/<MMDD>.${SUF:+ A report of today is on main already (plan/retros/$DAY.md): this is a further run of the same date, so read that report as the last one.}"
L="$D/retro-logs/$RUN.jsonl"
# the agent's last tool call, cut to 140 characters, with anything long enough to be a secret blanked
lasttool() { tail -n 400 "$L" 2>/dev/null | jq -r 'select(.type=="assistant") | .message.content[]? | select(.type=="tool_use")
  | .name + (if .input.run_in_background then " (bg)" else "" end) + " " + ((.input.command // .input.file_path // .input.description // "") | tostring | gsub("\\s+"; " ") | .[0:140])' 2>/dev/null \
  | tail -1 | sed -E 's/[A-Za-z0-9_+\/=.-]{32,}/…/g; s/(Bearer|token=|key=)[^ ]*/\1…/Ig'; }
# a line of this script's output every 10 min (the drain's log of the run, or fly logs): what the run is on, how long the
# stream has been quiet, and memory. 2026-11-21 ran 11 h with nothing in fly logs after 02:57 until a bun of 3.5 GB was OOM-killed at 13:27.
beat() { while sleep 600; do
  say "beat $(( ($(date +%s) - START) / 60 )) min; stream $(wc -l < "$L" 2>/dev/null) lines, quiet $(( $(date +%s) - $(stat -c %Y "$L" 2>/dev/null || date +%s) )) s;" \
    "avail $(free -m | awk '/^Mem/{print $7}') MB; top $(ps -eo rss=,etimes=,comm= --sort=-rss | head -1 | awk '{printf "%s %d MB %d s", $3, $1/1024, $2}'); last: $(lasttool)"
done; }
beat & BEAT=$!
# The drain kills the run at DRAIN_RETRO_SECONDS (15300): the agent ends early enough for what follows it (summaries 1200 s,
# docs 600 s, pushes) and its own kill (300 s), so the run still closes its issue. SECONDS counts from this script's start.
LIMIT=$(awk -v h="${HOURS:-4}" 'BEGIN{printf "%d", h*3600}'); [ -n "$RETRO_ISSUE" ] && { MAX=$(( 12600 - SECONDS )); [ "$LIMIT" -gt "$MAX" ] && LIMIT=$MAX; }
# all of the volume, not the retro's share: below DISK_STOP_MB the drain starts no session (12-18 22:10 to 12-19 06:43, disk-low-tells-owner R4)
say "volume at start: $(df -m --output=avail "$D" | tail -1 | tr -d ' ') MB free"
# the shared vCPUs' quota, as steal since boot (measure.py's CPU section; retro 2026-12-22)
say "cpu at start: up $(cut -d' ' -f1 /proc/uptime | cut -d. -f1) s, $(head -1 /proc/stat)"
say "starting the agent (${MODEL:-claude-opus-5-5}, effort ${EFFORT:-high}, budget \$${BUDGET_USD:-60})"
# -k: on 2026-11-21 the agent outlived timeout's SIGTERM at 4 h by 7 h 21 min
IS_SANDBOX=1 METADEV=1 BRAIN_BASE=cb4 CLAUDE_CONFIG_DIR="$D/claude" timeout -k 5m "$LIMIT" \
  claude -p "$PROMPT Your time limit is $(( LIMIT / 60 )) minutes." --model "${MODEL:-claude-opus-5-5}" --fallback-model sonnet --effort "${EFFORT:-high}" \
  --max-budget-usd "${BUDGET_USD:-60}" --permission-mode bypassPermissions --output-format stream-json --verbose \
  < /dev/null > "$L" 2>&1
CODE=$?
kill "$BEAT" 2>/dev/null
say "the agent ended with $CODE; $(tail -1 "$L" | jq -r '"usd " + (.total_cost_usd|tostring) + ", turns " + (.num_turns|tostring)' 2>/dev/null); last: $(lasttool)"
# children the agent left (a test run it waited on) would hold memory and the disk while the rest runs
LEFT=$(ps -eo pid=,rss=,etimes=,args= --sort=-rss | awk -v me=$$ '$1!=me && $4 ~ /^(bun|node|claude)/ {printf "%s %d MB %d s %s; ", $1, $2/1024, $3, substr($4,1,40)}')
[ -n "$LEFT" ] && { say "left running: $LEFT"; pkill -KILL -f '^(bun|node|claude)( |$)' 2>/dev/null; }
# A report written and not pushed is pushed here; nothing else is committed for the agent.
if [ -f "plan/retros/$RUN.md" ] && ! git ls-files --error-unmatch "plan/retros/$RUN.md" >/dev/null 2>&1; then
  git add "plan/retros/$RUN.md" && git commit -q -m "retro $RUN: report (committed by run.sh; the agent did not)"
fi
# Each run's scratch holds a whole copy of the record (73 MB on 11-24); on 11-25 32 of them filled the 7.8 GB volume.
find "$D/retro-scratch" -name events.json -mtime +2 -delete 2>/dev/null; say "volume: $(df -m --output=avail "$D" | tail -1 | tr -d ' ') MB free; $D $(du -sm "$D" 2>/dev/null | cut -f1) MB"
# The summary a long doc's entry starts with: made only after a laptop landing, so none since 2026-10-13 (9 due 5 to 45 d
# on 11-28). Here, outside the agent's session, claude has its login. Each doc's row is in .emitted/docs/journal.jsonl.
SUMS=$(BRAIN_BASE=cb4 DOCS_TOKEN=$DOCS timeout 1200 bun tools/cloud-brain/knowledge-docs.ts summarize --due --first-paragraph --usd-max 1 2>&1 | tail -1)
say "knowledge docs: summarize --due: ${SUMS:0:600}"
# its agents' spend as one cost event of the role summarizer on the run's issue, as the laptop's orchestrator wrote it
SUSD=$(echo "$SUMS" | jq -r '.usd // 0' 2>/dev/null)
[ -n "$RT" ] && [ "${SUSD:-0}" != 0 ] && { $IA "$RT" cost "$(jq -n -c --arg id "$ISSUE" --arg tok "$RT" --argjson usd "$SUSD" '{key: ("cost/" + $id + "/summarizer/1"), id: $id, role: "summarizer", round: 1, how: "light", outcome: "ended", seconds: 0, context: 0, token: $tok, usage: {input: 0, cacheWrite: 0, cacheRead: 0, output: 0, requests: 0, advisor: {calls: 0, input: 0, output: 0}}, usd: $usd}')" >/dev/null 2>&1 || say "the summarizer's cost event was not written"; }
# What the agent left uncommitted is named, and kept out of the way: on 2026-11-21 it made the pull refuse, and the report went to a branch.
DIRTY=$(git status --porcelain --untracked-files=no | awk '{print $2}' | tr '\n' ' ')
[ -n "$DIRTY" ] && say "left uncommitted by the agent, not pushed: $DIRTY"
WHERE="main"
if ! { git pull -q --rebase --autostash origin main && git push -q origin HEAD:main; }; then
  git rebase --abort 2>/dev/null
  if git push -q origin "HEAD:refs/heads/retro/$RUN"; then WHERE="retro/$RUN"; say "main did not take the push; the work is on the branch retro/$RUN"; else WHERE=""; say "push failed"; fi
fi
# the docs as main has them now, into the Brain's search (two were stale 10-23 to 10-28: no machine of the retro entered them)
BRAIN_BASE=cb4 DOCS_TOKEN=$DOCS timeout 600 bun tools/cloud-brain/knowledge-docs.ts put --stale --limit=30 >/dev/null 2>&1 || say "knowledge docs: put --stale did not end with 0"
if [ -n "$RT" ] && [ -n "$ISSUE" ]; then
  OUTCOME=reported; { [ "$CODE" = 124 ] || [ "$CODE" = 137 ]; } && OUTCOME=timeout
  git cat-file -e "origin/main:plan/retros/$RUN.md" 2>/dev/null || OUTCOME="${OUTCOME/reported/no-report}"
  # token: the name of the run's token, as the kernel reads it; session: the agent's, which transcripts.ts link reads
  TOKNAME=$(printf 'authorization: Bearer %s\n' "$IT" | curl -s -m 30 -H @- -H 'content-type: application/json' -H 'accept: application/json' \
    -X POST -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"brain_whoami","arguments":{}}}' "$BRAIN/mcp" | jq -r '.result.structuredContent.name // empty' 2>/dev/null)
  BODY=$(jq -s -c --arg id "$ISSUE" --arg tok "${TOKNAME:-$RT}" --arg out "$OUTCOME" --argjson secs $(( $(date +%s) - START )) '
    (map(select(.type=="result")) | last) as $r | (map(select(.type=="assistant")) | last | .message.usage // {}) as $a |
    { key: ("cost/" + $id + "/retro/1"), id: $id, role: "retro", round: 1, how: "light", outcome: $out, seconds: $secs,
      context: (($a.input_tokens // 0) + ($a.cache_read_input_tokens // 0) + ($a.cache_creation_input_tokens // 0)), token: $tok,
      usage: { input: ($r.usage.input_tokens // 0), cacheWrite: ($r.usage.cache_creation_input_tokens // 0),
               cacheRead: ($r.usage.cache_read_input_tokens // 0), output: ($r.usage.output_tokens // 0),
               requests: ($r.num_turns // 0), advisor: { calls: 0, input: 0, output: 0 } },
      usd: ($r.total_cost_usd // 0) } + (if ($r.session_id // "") != "" then { session: $r.session_id } else {} end)' "$L" 2>/dev/null)
  [ -n "$BODY" ] && $IA "$RT" cost "$BODY" >/dev/null 2>&1 || say "the cost event was not written"
  if [ "$OUTCOME" != reported ]; then
    note ended "run.sh: the agent ended with $CODE ($OUTCOME) after $(( ($(date +%s) - START) / 60 )) min. Its last tool call: $(lasttool). Left running at its end: ${LEFT:-none}. Left uncommitted: ${DIRTY:-none}. The stream is $L on the machine $(hostname); the beat lines are in run.sh's output." || say "the end comment was not written"
  fi
  URL="https://github.com/tomlarkworthy/lopecode-dev/blob/${WHERE:-main}/plan/retros/$RUN.md"; [ -z "$WHERE" ] && URL="no push: the report is only in $C"
  $IA "$RT" move "$(jq -n -c --arg k "$ISSUE/close" --arg id "$ISSUE" --arg r "retro $RUN ended ($OUTCOME): $URL" '{key:$k,id:$id,to:"closed",reason:$r}')" >/dev/null 2>&1 || say "$ISSUE was not closed"
  [ -n "$CHILD" ] && BRAIN_BASE=cb4 bun tools/cloud-brain/brain.ts agent-token --parent retro-agents revoke "$RT" >/dev/null 2>&1
fi
exit $CODE
}
