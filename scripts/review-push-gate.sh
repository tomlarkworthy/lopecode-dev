#!/usr/bin/env bash
# PreToolUse(Bash) hook: refuse a `git push` of lopebooks or lopecode that carries a notebook whose
# own module changed with no fresh-context review on record (CLAUDE.md tip 18). Incident: npm-stage
# went to lopebooks (80a90cdf) unreviewed and was written for its implementer, not its user.
#
# The work is in review-push-gate.ts. Exit 2 blocks the call with the message on stderr; anything
# else lets it run. REVIEW_GATE_SKIP=1 as an assignment before the git command lets it run.
set -u
INPUT=$(cat)
case "$INPUT" in *push*) ;; *) exit 0 ;; esac
command -v bun >/dev/null 2>&1 || exit 0
printf '%s' "$INPUT" | bun "$(dirname "$0")/review-push-gate.ts"
