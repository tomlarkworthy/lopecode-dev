// scripts/tree-overwrite-guard.sh refuses a git command that overwrites a whole working tree
// with uncommitted changes. Incident: `git checkout -q origin/main -- .` in cloud-brain-dev
// overwrote 80 modified + 47 added files.
//
//   bun test ./tests/tools/tree-overwrite-guard.test.ts
import { test, expect } from "bun:test";
import { mkdtempSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { spawnSync } from "node:child_process";

const root = resolve(import.meta.dir, "../..");
const base = mkdtempSync(join(tmpdir(), "tree-overwrite-guard-"));

const git = (dir: string, ...args: string[]) => {
  const r = spawnSync("git", ["-C", dir, ...args], { encoding: "utf8" });
  if (r.status !== 0) throw new Error(r.stderr);
  return r.stdout;
};

let n = 0;
// A repo with one commit; dirty adds a modified tracked file and a staged new file.
function repo(state: "clean" | "dirty" | "untracked") {
  const dir = join(base, `r${n++}`);
  mkdirSync(join(dir, "sub"), { recursive: true });
  git(dir, "init", "-q");
  git(dir, "config", "user.email", "t@t");
  git(dir, "config", "user.name", "t");
  writeFileSync(join(dir, "a.txt"), "a\n");
  writeFileSync(join(dir, "sub/b.txt"), "b\n");
  git(dir, "add", ".");
  git(dir, "commit", "-qm", "init");
  if (state === "dirty") {
    writeFileSync(join(dir, "a.txt"), "changed\n");
    writeFileSync(join(dir, "new.txt"), "new\n");
    git(dir, "add", "new.txt");
  }
  if (state === "untracked") mkdirSync(join(dir, "junk")), writeFileSync(join(dir, "junk/x"), "x\n");
  return dir;
}

function hook(command: string, cwd: string) {
  const r = spawnSync("bash", [resolve(root, "scripts/tree-overwrite-guard.sh")], {
    input: JSON.stringify({ tool_name: "Bash", cwd, session_id: "t", tool_input: { command } }),
    encoding: "utf8",
  });
  return { status: r.status, stderr: r.stderr };
}

test("dirty tree + git checkout <ref> -- . is refused, with count and remedies", () => {
  const d = repo("dirty");
  const r = hook("git checkout -q HEAD -- .", d);
  expect(r.status).toBe(2);
  expect(r.stderr).toContain("git checkout -q HEAD -- .");
  expect(r.stderr).toContain("2 uncommitted changes");
  expect(r.stderr).toContain("git stash");
  expect(r.stderr).toContain("worktree");
});

test("clean tree + the same command passes", () => {
  expect(hook("git checkout -q HEAD -- .", repo("clean")).status).toBe(0);
});

test("dirty tree + checkout of a specific file passes", () => {
  expect(hook("git checkout HEAD -- sub/b.txt", repo("dirty")).status).toBe(0);
});

test("the other wide paths are refused: :/, *, :/*", () => {
  const d = repo("dirty");
  for (const p of [":/", "'*'", "':/*'"]) expect([p, hook(`git checkout origin/main -- ${p}`, d).status]).toEqual([p, 2]);
});

test("git restore --source / -s with a wide path is refused; without a wide path passes", () => {
  const d = repo("dirty");
  expect(hook("git restore --source=HEAD .", d).status).toBe(2);
  expect(hook("git restore -s HEAD -- :/", d).status).toBe(2);
  expect(hook("git restore -s HEAD a.txt", d).status).toBe(0);
});

test("reset --hard on a dirty tree is refused; on a clean tree passes", () => {
  expect(hook("git reset --hard", repo("dirty")).status).toBe(2);
  expect(hook("git reset --hard origin/main", repo("clean")).status).toBe(0);
  expect(hook("git reset --soft HEAD~1", repo("dirty")).status).toBe(0);
});

test("reset --hard ignores untracked files; clean -fdx counts them", () => {
  const d = repo("untracked");
  expect(hook("git reset --hard", d).status).toBe(0);
  const r = hook("git clean -fdx", d);
  expect(r.status).toBe(2);
  expect(r.stderr).toContain("1 uncommitted changes (untracked files included)");
  for (const f of ["-df", "-f -d", "-d --force", "-xdf"]) expect([f, hook(`git clean ${f}`, d).status]).toEqual([f, 2]);
  expect(hook("git clean -fdn", d).status).toBe(0);
  expect(hook("git clean -f", d).status).toBe(0);
  expect(hook("git clean -fdx", repo("clean")).status).toBe(0);
});

test("git -C dir targets that dir, not the hook's cwd", () => {
  const d = repo("dirty");
  const c = repo("clean");
  expect(hook(`git -C ${d} reset --hard`, c).status).toBe(2);
  expect(hook(`git -C ${c} reset --hard`, d).status).toBe(0);
  expect(hook(`git -C "${base}" -C ${d.split("/").pop()} checkout -q origin/main -- .`, base).status).toBe(2);
});

test("chained cd x && git reset --hard targets x", () => {
  const d = repo("dirty");
  const c = repo("clean");
  expect(hook(`cd ${d} && git reset --hard`, c).status).toBe(2);
  expect(hook(`cd ${c} && git reset --hard`, d).status).toBe(0);
  expect(hook(`git status; cd ${d.split("/").pop()} && git fetch -q | cat; git reset --hard HEAD`, base).status).toBe(2);
});

test("ALLOW_TREE_OVERWRITE=1 before the git command passes", () => {
  const d = repo("dirty");
  expect(hook("ALLOW_TREE_OVERWRITE=1 git reset --hard", d).status).toBe(0);
  expect(hook(`cd ${d} && ALLOW_TREE_OVERWRITE=1 git checkout -q HEAD -- .`, base).status).toBe(0);
  expect(hook("ALLOW_TREE_OVERWRITE=0 git reset --hard", d).status).toBe(2);
});

test("text that merely mentions the command is not a git invocation", () => {
  const d = repo("dirty");
  expect(hook(`echo "git reset --hard" && grep -r 'git clean -fdx' .`, d).status).toBe(0);
  expect(hook(`git commit -m "do not git reset --hard"`, d).status).toBe(0);
});
