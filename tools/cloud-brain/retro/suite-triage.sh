#!/bin/bash
# suite-triage.sh CLONE OUTPUT [GREEN]   what suite.sh runs after a whole run of cloud-brain-dev's tests that failed.
# For each test file with a (fail) line in OUTPUT (bun's output of the whole run in CLONE), it runs the file alone at the
# clone's HEAD, up to 3 times. A file that passes in one of them failed by load or order, not by a change: "time-bound". A
# file whose every failure in all 3 is a time limit ("this test timed out after", or the 600 s of the run) is "at its time
# limit" and is not bisected: on a machine at its CPU quota such a failure comes and goes, and a bisect over it names a
# commit at random. A file that fails otherwise is bisected from GREEN (the last commit whose whole run had no fail) to HEAD
# with that file alone as the test, in a clone of its own, a step that fails by time limits alone skipped (125): "first bad
# <commit> <subject>". With no GREEN, or GREEN not an ancestor of HEAD, it is "fails alone" and no more.
# Why (retro 2026-12-22): on 12-22 the whole run failed 6 tests at eeef677. Four passed alone; push.test.ts failed alone
# from eeef677 on, a commit that changed sandbox.ts and ran 1 of the 16 test files that name it; loopback.test.ts passed
# alone at 02:44 and failed alone at 03:04 by bun's 5 s limit, and a first version of this tool bisected it to 39b610f,
# a commit that only made its scan longer (the flake-aware culprit finding of Google's CI names this hazard).
# One line a file on stdout: `triage tests/X.test.ts: time-bound (...)`, `... at its time limit (...); not bisected`,
# `... fails alone (...); first bad C SUBJECT` or `... fails alone (...); not bisected: WHY`. A run alone has a limit of
# 600 s, and so does a bisect step.
D="$1"; OUT="$2"; GREEN="$3"; B="${RETRO_DATA:-/data/retro}/cbd-bisect"
[ -d "$D/.git" ] && [ -f "$OUT" ] || { echo "usage: suite-triage.sh CLONE OUTPUT [GREEN]" >&2; exit 2; }
files=$(awk '/^tests\/.*\.test\.ts:$/{f=substr($0,1,length($0)-1)} /^\(fail\)/{if(f)print f}' "$OUT" | sort -u)
[ -z "$files" ] && { echo "triage: no (fail) line under a test file"; exit 0; }
# DIR FILE: prints "N pass, M fail, S s"; exit 0 when M is 0, 2 when every failure is a time limit, 1 otherwise
alone() {
  local s=$(date +%s) o c p f t; o=$(cd "$1" && env -u BRAIN -u BRAIN_URL TMPDIR=/tmp timeout 600 bun test "./$2" 2>&1); c=$?
  p=$(grep -E '^ *[0-9]+ pass$' <<<"$o" | tr -dc 0-9); f=$(grep -E '^ *[0-9]+ fail$' <<<"$o" | tr -dc 0-9); t=$(grep -c 'this test timed out after' <<<"$o")
  echo "${p:-0} pass, ${f:-?} fail, ${t} at a time limit, $(( $(date +%s)-s )) s"
  [ "${f:-x}" = 0 ] && [ $c = 0 ] && return 0; { [ $c = 124 ] || { [ -n "$f" ] && [ "$f" = "$t" ]; }; } && return 2; return 1
}
for f in $files; do
  r=""; k=0; timed=1
  for i in 1 2 3; do o=$(alone "$D" "$f"); k=$?; r="$r${r:+; }$o"; [ $k = 0 ] && break; [ $k = 2 ] || timed=0; done
  if [ $k = 0 ]; then echo "triage $f: time-bound (alone: $r)"; continue; fi
  if [ $timed = 1 ]; then echo "triage $f: at its time limit (alone: $r); not bisected"; continue; fi
  if [ -z "$GREEN" ] || ! git -C "$D" merge-base --is-ancestor "$GREEN" HEAD 2>/dev/null; then
    echo "triage $f: fails alone ($r); not bisected: no green commit that is an ancestor of HEAD"; continue
  fi
  rm -rf "$B" && git clone -q "$D" "$B" && cp -a --update=none "$D/deploy/." "$B/deploy/" && ln -sfn "$(readlink "$D/node_modules")" "$B/node_modules" ||
    { echo "triage $f: fails alone ($r); not bisected: no clone"; continue; }
  # a step where the file is absent, or that fails by time limits alone, is skipped (125); another failure is bad
  bad=$(cd "$B" && git bisect start HEAD "$GREEN" >/dev/null 2>&1 &&
    git bisect run bash -c '[ -f "$1" ] || exit 125; o=$(env -u BRAIN -u BRAIN_URL TMPDIR=/tmp timeout 600 bun test "./$1" 2>&1); c=$?; [ $c = 0 ] && exit 0; [ $c = 124 ] && exit 125
      n=$(grep -c "^(fail)" <<<"$o"); t=$(grep -c "this test timed out after" <<<"$o"); [ "$n" -gt 0 ] && [ "$n" = "$t" ] && exit 125; exit 1' sh "$f" 2>/dev/null |
    grep -m1 'is the first bad commit' | cut -c1-12)
  if [ -n "$bad" ]; then echo "triage $f: fails alone ($r); first bad $bad $(git -C "$B" log -1 --format=%s "$bad" | cut -c1-160)"
  else echo "triage $f: fails alone ($r); not bisected: git bisect named no commit"; fi
  git -C "$B" bisect reset >/dev/null 2>&1
done
rm -rf "$B"
