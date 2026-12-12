// Helper of scripts/review-push-gate.sh. Reads the PreToolUse hook JSON on stdin. For each `git push`
// in a content repo (lopebooks, lopecode), lists the notebooks whose own module (a bootconf main that
// is not frame) changed between the upstream and HEAD, and refuses the push unless each one was
// reviewed: an Agent call in this session's transcript briefed with review-notebook/reviewer.md and
// naming the notebook, or a line of .claude/skills/review-notebook/runs.md naming it, dated on or
// after its last commit in the range. REVIEW_GATE_SKIP=1 before the git command lets it run.
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { tmpdir, homedir } from "node:os";
import { segments } from "./tree-overwrite-guard.ts";

const ROOT = resolve(import.meta.dir, "..");
const LOPE = join(ROOT, "tools/lope");
const REPOS = (process.env.REVIEW_GATE_REPOS ?? "lopebooks,lopecode").split(",");
const FRAME = [/^@tomlarkworthy\/lopepage/, /^@tomlarkworthy\/save-in-place$/, /^@tomlarkworthy\/module-selection$/, /^@tomlarkworthy\/claude-code-pairing$/];
const SKIP = /^REVIEW_GATE_SKIP=(1|true|yes)$/;

// The directories of the `git push` calls in one command line, following `cd` and `git -C`.
export function findPushes(cmd: string, cwd: string): string[] {
  const out: string[] = [];
  let dir = cwd;
  const expand = (p: string) => (p === "~" ? homedir() : p.startsWith("~/") ? homedir() + p.slice(1) : p);
  for (const seg of segments(cmd)) {
    let k = 0;
    let skip = false;
    while (k < seg.length && seg[k].assign) { if (SKIP.test(seg[k].text)) skip = true; k++; }
    const words = seg.slice(k).map((x) => x.text);
    if (words[0] === "cd" || words[0] === "pushd") {
      const t = words.slice(1).find((x) => !x.startsWith("-"));
      dir = t ? resolve(dir, expand(t)) : homedir();
      continue;
    }
    if (words[0] !== "git" || skip) continue;
    let gitDir = dir;
    let i = 1;
    while (i < words.length && words[i].startsWith("-")) {
      if (words[i] === "-C") { gitDir = resolve(gitDir, expand(words[i + 1] ?? ".")); i += 2; continue; }
      if (words[i] === "-c") { i += 2; continue; }
      i++;
    }
    if (words[i] === "push" && !words.slice(i + 1).some((a) => a === "-n" || a === "--dry-run" || a === "--delete" || a === "-d")) out.push(gitDir);
  }
  return out;
}

const git = (dir: string, ...args: string[]) => {
  const r = spawnSync("git", ["-C", dir, ...args], { encoding: "utf8", maxBuffer: 1 << 28 });
  return r.status === 0 ? r.stdout : null;
};
const lopeCat = (file: string, id: string) => {
  const r = spawnSync(LOPE, ["cat", `${file}:${id}`], { encoding: "utf8", maxBuffer: 1 << 28 });
  return r.status === 0 ? r.stdout : null;
};

// A module synced into a consumer is the canonical's copy: its review belongs to the canonical's home, so a
// consumer whose copy has the md5 of the home's committed spec is not asked for one.
const CANONICAL = (() => { try { return JSON.parse(readFileSync(process.env.REVIEW_GATE_CANONICAL ?? join(ROOT, "modules/canonical.json"), "utf8")); } catch { return {}; } })();
function syncedFromCanonical(top: string, path: string, m: string, hash: string | undefined): boolean {
  const here = join(basename(top), path);
  for (const [repo, home] of Object.entries(CANONICAL[m] ?? {})) {
    if (repo === "upstream" || typeof home !== "string" || home === here) continue;
    try {
      const spec = JSON.parse(readFileSync(join(dirname(top), home.replace(/\.html$/, ".json")), "utf8"));
      if (hash && spec?.modules?.[m]?.hash === hash) return true;
    } catch {}
  }
  return false;
}

// The notebook's own mains whose block differs between up and HEAD. The committed sibling spec (.json, kept by
// the content repos' pre-commit hook) has an md5 per module; with no spec at HEAD the blocks are read with lope.
function changedMains(top: string, up: string, path: string, tmp: string): string[] {
  const spec = (ref: string) => { try { return JSON.parse(git(top, "show", `${ref}:${path.replace(/\.html$/, ".json")}`) ?? "null"); } catch { return null; } };
  const own = (mains: string[] = []) => mains.filter((m) => !FRAME.some((f) => f.test(m)));
  const headSpec = spec("HEAD");
  if (headSpec?.modules && headSpec?.bootconf) {
    const baseSpec = spec(up);
    return own(headSpec.bootconf.mains).filter((m) => headSpec.modules[m]?.hash !== baseSpec?.modules?.[m]?.hash && !syncedFromCanonical(top, path, m, headSpec.modules[m]?.hash));
  }
  const head = join(tmp, "head.html");
  const base = join(tmp, "base.html");
  const headText = git(top, "show", `HEAD:${path}`);
  if (headText == null) return [];
  writeFileSync(head, headText);
  const baseText = git(top, "show", `${up}:${path}`);
  if (baseText != null) writeFileSync(base, baseText);
  let mains: string[] = [];
  try { mains = JSON.parse(lopeCat(head, "bootconf.json") ?? "{}").mains ?? []; } catch {}
  return own(mains).filter((m) => (baseText == null ? null : lopeCat(base, m)) !== lopeCat(head, m));
}

export type Changed = { repo: string; path: string; modules: string[]; lastCommitDay: string };

// Notebooks of the push whose own modules changed; null when the repo is not gated or has no upstream.
export function changedNotebooks(dir: string): Changed[] | null {
  const top = git(dir, "rev-parse", "--show-toplevel")?.trim();
  if (!top || !REPOS.includes(basename(top))) return null;
  const up = git(top, "rev-parse", "--verify", "-q", "@{u}")?.trim();
  if (!up) return null;
  const paths = (git(top, "diff", "--name-only", "--diff-filter=AM", `${up}..HEAD`, "--", "notebooks/*.html") ?? "").split("\n").filter(Boolean);
  const out: Changed[] = [];
  const tmp = mkdtempSync(join(tmpdir(), "review-push-gate-"));
  try {
    for (const path of paths) {
      const modules = changedMains(top, up, path, tmp);
      if (!modules.length) continue;
      const lastCommitDay = (git(top, "log", "-1", "--format=%cs", `${up}..HEAD`, "--", path) ?? "").trim();
      out.push({ repo: top, path, modules, lastCommitDay });
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
  return out;
}

// Whether the notebook has a review on record: in this session's transcript, or in runs.md.
export function reviewed(nb: Changed, transcript: string | null, runsMd: string | null): boolean {
  const rel = join(basename(nb.repo), nb.path);
  if (transcript) {
    for (const line of transcript.split("\n")) {
      if (!line.includes("reviewer.md") || !line.includes(rel)) continue;
      try {
        const d = JSON.parse(line);
        for (const b of d?.message?.content ?? []) {
          const p = b?.type === "tool_use" && b?.name === "Agent" ? String(b?.input?.prompt ?? "") : "";
          if (p.includes("review-notebook/reviewer.md") && p.includes(rel)) return true;
        }
      } catch {}
    }
  }
  if (runsMd) {
    for (const line of runsMd.split("\n")) {
      const day = line.match(/^- (\d{4}-\d{2}-\d{2}) /)?.[1];
      if (day && line.includes(rel) && day >= nb.lastCommitDay) return true;
    }
  }
  return false;
}

if (import.meta.main) {
  let input: any = {};
  try { input = JSON.parse(await Bun.stdin.text()); } catch { process.exit(0); }
  const cmd: string = input?.tool_input?.command ?? "";
  const cwd: string = input?.cwd || process.cwd();
  if (!/\bpush\b/.test(cmd)) process.exit(0);
  const tp: string = input?.transcript_path ?? "";
  const transcript = tp && existsSync(tp) ? readFileSync(tp, "utf8") : null;
  const runsPath = process.env.REVIEW_GATE_RUNS ?? join(ROOT, ".claude/skills/review-notebook/runs.md");
  const runsMd = existsSync(runsPath) ? readFileSync(runsPath, "utf8") : null;
  const missing: Changed[] = [];
  for (const dir of findPushes(cmd, cwd)) for (const nb of changedNotebooks(dir) ?? []) if (!reviewed(nb, transcript, runsMd)) missing.push(nb);
  if (!missing.length) process.exit(0);
  console.error(
    [
      "BLOCKED by scripts/review-push-gate.sh: these notebooks' own modules changed and have no review on record.",
      ...missing.map((m) => `  - ${join(basename(m.repo), m.path)} (${m.modules.join(", ")})`),
      "Run `/review-notebook <path>` on each (CLAUDE.md tip 18), act on the findings, append its line to",
      ".claude/skills/review-notebook/runs.md, then push again. A review in this session's transcript or a",
      "runs.md line naming the notebook, dated on or after its last commit here, counts.",
      "Only with the user's word: `REVIEW_GATE_SKIP=1 git -C <repo> push`.",
    ].join("\n"),
  );
  process.exit(2);
}
