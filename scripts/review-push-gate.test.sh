#!/usr/bin/env bash
# Tests for scripts/review-push-gate.sh: throwaway "lopebooks" clones of a bare upstream holding a copy
# of the npm-stage notebook; the hook is fed `git push` commands as Claude Code feeds it.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/.." && pwd)"
SUT="$HERE/review-push-gate.sh"
NB="$ROOT/lopebooks/notebooks/@tomlarkworthy_npm-stage.html"
MAIN_TEXT="Publish a package to npm from a notebook."
PASS=0; FAIL=0
ERRF=$(mktemp)

mkrepo() {
  local d; d=$(mktemp -d)
  git -C "$d" init -q --bare up.git
  git -C "$d" clone -q "$d/up.git" lopebooks 2>/dev/null
  local r="$d/lopebooks"
  git -C "$r" config user.email t@t; git -C "$r" config user.name t
  mkdir "$r/notebooks"; cp "$NB" "$r/notebooks/nb.html"
  git -C "$r" add . && git -C "$r" commit -qm base && git -C "$r" push -q -u origin HEAD 2>/dev/null
  echo "$r"
}
edit() { # repo from to
  python3 - "$1/notebooks/nb.html" "$2" "$3" <<'PY'
import sys; p,a,b=sys.argv[1:]; t=open(p).read(); assert a in t, a; open(p,"w").write(t.replace(a,b,1))
PY
  git -C "$1" commit -qam change
}
hook() { # cwd command transcript-file [env...]
  local cwd="$1" cmd="$2" tp="$3"; shift 3
  printf '{"cwd":%s,"transcript_path":%s,"tool_input":{"command":%s}}' \
    "$(jq -Rn --arg v "$cwd" '$v')" "$(jq -Rn --arg v "$tp" '$v')" "$(jq -Rn --arg v "$cmd" '$v')" \
    | env "$@" bash "$SUT" 2> "$ERRF" >/dev/null; echo $?
}
check() { # name expected actual substr
  local ERR; ERR=$(cat "$ERRF")
  if [ "$2" = "$3" ] && { [ -z "$4" ] || echo "$ERR" | grep -qF "$4"; }; then echo "PASS: $1"; PASS=$((PASS+1))
  else echo "FAIL: $1 (rc $3, wanted $2)"; echo "  $ERR"; FAIL=$((FAIL+1)); fi
}
transcript() { # target -> file holding one review Agent call
  local f; f=$(mktemp)
  jq -cn --arg t "$1" '{type:"assistant",message:{content:[{type:"tool_use",name:"Agent",input:{prompt:("Read /x/.claude/skills/review-notebook/reviewer.md and follow it.\nTarget: /x/" + $t)}}]}}' > "$f"
  echo "$f"
}
EMPTY=$(mktemp)

R=$(mkrepo); edit "$R" "$MAIN_TEXT" "Changed."
check "changed main module, no review: refused" 2 "$(hook "$R" "git push" "$EMPTY")" "lopebooks/notebooks/nb.html (@tomlarkworthy/npm-stage)"
check "git -C from the parent: refused" 2 "$(hook "$(dirname "$R")" "git -C lopebooks push" "$EMPTY")" "nb.html"
check "cd then push: refused" 2 "$(hook "$(dirname "$R")" "cd lopebooks && git push origin main" "$EMPTY")" "nb.html"
check "review of this notebook in the transcript: passes" 0 "$(hook "$R" "git push" "$(transcript lopebooks/notebooks/nb.html)")" ""
check "review of another notebook: refused" 2 "$(hook "$R" "git push" "$(transcript lopebooks/notebooks/other.html)")" "nb.html"
check "dry run: passes" 0 "$(hook "$R" "git push --dry-run" "$EMPTY")" ""
check "bypass: passes" 0 "$(hook "$R" "REVIEW_GATE_SKIP=1 git push" "$EMPTY")" ""
check "repo not gated: passes" 0 "$(hook "$R" "git push" "$EMPTY" REVIEW_GATE_REPOS=lopecode)" ""
check "not a push: passes" 0 "$(hook "$R" "git status" "$EMPTY")" ""
RUNS=$(mktemp); echo "- 2999-01-01 \`lopebooks/notebooks/nb.html\`, x: OK" > "$RUNS"
check "runs.md line dated after the commit: passes" 0 "$(hook "$R" "git push" "$EMPTY" REVIEW_GATE_RUNS="$RUNS")" ""
echo "- 2000-01-01 \`lopebooks/notebooks/nb.html\`, x: OK" > "$RUNS"
check "runs.md line dated before the commit: refused" 2 "$(hook "$R" "git push" "$EMPTY" REVIEW_GATE_RUNS="$RUNS")" "nb.html"

R=$(mkrepo); edit "$R" "const _p8qjpk = function" "const _p8qjpk = /* dep */ function"
check "a change outside the notebook's own modules: passes" 0 "$(hook "$R" "git push" "$EMPTY")" ""

# With the committed spec beside the notebook, its per-module md5 decides.
mkspecrepo() {
  local r; r=$(mkrepo)
  cp "${NB%.html}.json" "$r/notebooks/nb.json"; git -C "$r" add . && git -C "$r" commit -qm spec && git -C "$r" push -q 2>/dev/null
  echo "$r"
}
spechash() { # repo module
  python3 - "$1/notebooks/nb.json" "$2" <<'PY'
import json,sys; p,m=sys.argv[1:]; d=json.load(open(p)); d["modules"][m]["hash"]="0"*32; open(p,"w").write(json.dumps(d))
PY
  # the html changes too, as it does in a real commit; only a dependency's text, so the spec alone names the module
  edit "$1" "const _p8qjpk = function" "const _p8qjpk = /* x */ function"
}
R=$(mkspecrepo); spechash "$R" "@tomlarkworthy/npm-stage"
check "spec: main module's md5 changed: refused" 2 "$(hook "$R" "git push" "$EMPTY")" "(@tomlarkworthy/npm-stage)"
R=$(mkspecrepo); spechash "$R" "@tomlarkworthy/jest-expect-standalone"
check "spec: dependency's md5 changed: passes" 0 "$(hook "$R" "git push" "$EMPTY")" ""

# A consumer holding the canonical home's copy of a main module was synced, not edited.
R=$(mkspecrepo); spechash "$R" "@tomlarkworthy/npm-stage"
HOME_DIR=$(mktemp -d); mkdir -p "$HOME_DIR/lopebooks/notebooks"
python3 - "$R/notebooks/nb.json" "$HOME_DIR/lopebooks/notebooks/home.json" <<'PY'
import sys,shutil; shutil.copy(sys.argv[1], sys.argv[2])
PY
CANON=$(mktemp); printf '{"@tomlarkworthy/npm-stage":{"lopebooks":"lopebooks/notebooks/home.html"}}' > "$CANON"
# the gate looks for the home beside the pushed repo, so point it at a canonical.json naming a path there
ln -s "$HOME_DIR/lopebooks/notebooks/home.json" "$R/../lopebooks/notebooks/home.json" 2>/dev/null || cp "$HOME_DIR/lopebooks/notebooks/home.json" "$R/notebooks/home.json"
check "consumer with the canonical home's md5: passes" 0 "$(hook "$R" "git push" "$EMPTY" REVIEW_GATE_CANONICAL="$CANON")" ""
printf '{"@tomlarkworthy/npm-stage":{"lopebooks":"lopebooks/notebooks/nb.html"}}' > "$CANON"
check "the canonical home itself: refused" 2 "$(hook "$R" "git push" "$EMPTY" REVIEW_GATE_CANONICAL="$CANON")" "npm-stage"

echo "$PASS passed, $FAIL failed"; [ "$FAIL" = 0 ]
