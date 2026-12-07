#!/usr/bin/env bash
# PreToolUse(Bash) hook: refuse a git command that overwrites a whole working tree
# holding uncommitted changes -- `git checkout <ref> -- .`, `git restore -s <ref> .`,
# `git reset --hard`, `git clean -fd`. Incident: `git checkout -q origin/main -- .`
# in cloud-brain-dev overwrote 80 modified + 47 added files.
#
# Parsing and the status checks live in tree-overwrite-guard.ts. Exit 2 blocks the
# call with the message on stderr; anything else lets it run. ALLOW_TREE_OVERWRITE=1
# as an assignment before the git command lets it run.
set -u
INPUT=$(cat)
case "$INPUT" in *git*) ;; *) exit 0 ;; esac
command -v bun >/dev/null 2>&1 || exit 0
printf '%s' "$INPUT" | bun "$(dirname "$0")/tree-overwrite-guard.ts"
