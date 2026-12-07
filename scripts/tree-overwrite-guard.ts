// Helper of scripts/tree-overwrite-guard.sh. Reads the PreToolUse hook JSON on stdin,
// splits tool_input.command into simple commands, follows `cd` and `git -C`, and for each
// whole-tree overwrite asks `git status --porcelain` of the target repo.
// Exit 2 with a message on stderr refuses the call.
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { homedir } from "node:os";

type Word = { text: string; assign: boolean };
const OPS = ["&&", "||", ";;", "|&", ";", "|", "&", "\n", "(", ")"];

// Shell words split on control operators. Quotes and backslashes are honoured;
// expansions ($x, $(..)) are kept as literal text.
export function segments(cmd: string): Word[][] {
  const out: Word[][] = [];
  let seg: Word[] = [];
  let cur = "";
  let started = false;
  let isAssign = false; // NAME=value, the `=` unquoted
  const endWord = () => {
    if (started) seg.push({ text: cur, assign: isAssign });
    cur = ""; started = false; isAssign = false;
  };
  const endSeg = () => { endWord(); if (seg.length) out.push(seg); seg = []; };
  let i = 0;
  let sawQuote = false;
  while (i < cmd.length) {
    const c = cmd[i];
    if (c === "\\" && i + 1 < cmd.length) {
      if (cmd[i + 1] === "\n") { i += 2; continue; }
      cur += cmd[i + 1]; started = true; i += 2; continue;
    }
    if (c === "'") {
      const j = cmd.indexOf("'", i + 1);
      const end = j < 0 ? cmd.length : j;
      cur += cmd.slice(i + 1, end); started = true; sawQuote = true; i = end + 1; continue;
    }
    if (c === '"') {
      let j = i + 1;
      while (j < cmd.length && cmd[j] !== '"') {
        if (cmd[j] === "\\" && j + 1 < cmd.length) { cur += cmd[j + 1]; j += 2; continue; }
        cur += cmd[j]; j++;
      }
      started = true; sawQuote = true; i = j + 1; continue;
    }
    if (c === "#" && !started) {
      const j = cmd.indexOf("\n", i);
      i = j < 0 ? cmd.length : j; continue;
    }
    const op = OPS.find((o) => cmd.startsWith(o, i));
    if (op) { endSeg(); sawQuote = false; i += op.length; continue; }
    if (c === " " || c === "\t") { endWord(); sawQuote = false; i++; continue; }
    if (c === "=" && !sawQuote && /^[A-Za-z_][A-Za-z0-9_]*$/.test(cur)) isAssign = true;
    cur += c; started = true; i++;
  }
  endSeg();
  return out;
}

const WIDE = new Set([".", "./", ":/", "*", ":/*", ":/.", "./*"]);
const isWide = (p: string) => WIDE.has(p) || p === ":(top)" || p === ":(top)*";

export type Hit = { kind: "checkout" | "restore" | "reset" | "clean"; dir: string; text: string };

// The whole-tree overwrites in one command line, each with the directory git runs in.
export function findHits(cmd: string, cwd: string): Hit[] {
  const hits: Hit[] = [];
  let dir = cwd;
  let exported = false;
  const home = homedir();
  const expand = (p: string) => (p === "~" ? home : p.startsWith("~/") ? home + p.slice(1) : p);
  for (const seg of segments(cmd)) {
    let k = 0;
    let allow = exported;
    for (;;) {
      while (k < seg.length && seg[k].assign) {
        if (/^ALLOW_TREE_OVERWRITE=(1|true|yes)$/.test(seg[k].text)) allow = true;
        k++;
      }
      const w = seg[k]?.text;
      if (w === "env") { k++; while (seg[k]?.text.startsWith("-")) k++; for (; k < seg.length && /^[A-Za-z_][A-Za-z0-9_]*=/.test(seg[k].text); k++) if (/^ALLOW_TREE_OVERWRITE=(1|true|yes)$/.test(seg[k].text)) allow = true; continue; }
      if (w === "command" || w === "builtin" || w === "nohup" || w === "time" || w === "sudo" || w === "exec") { k++; continue; }
      break;
    }
    const words = seg.slice(k).map((x) => x.text);
    if (!words.length) continue;
    if (words[0] === "export") {
      if (words.slice(1).some((x) => /^ALLOW_TREE_OVERWRITE=(1|true|yes)$/.test(x))) exported = true;
      continue;
    }
    if (words[0] === "cd" || words[0] === "pushd") {
      const t = words.slice(1).find((x) => !x.startsWith("-") || x === "-");
      if (t && t !== "-") dir = resolve(dir, expand(t));
      else if (!t) dir = home;
      continue;
    }
    if (words[0] !== "git" || allow) continue;
    let gitDir = dir;
    let i = 1;
    while (i < words.length && words[i].startsWith("-")) {
      const o = words[i];
      if (o === "-C") { gitDir = resolve(gitDir, expand(words[i + 1] ?? ".")); i += 2; continue; }
      if (o === "-c" || o === "--git-dir" || o === "--work-tree" || o === "--namespace") { i += 2; continue; }
      i++;
    }
    const sub = words[i];
    const args = words.slice(i + 1);
    const text = words.join(" ");
    const kind = classify(sub, args);
    if (kind) hits.push({ kind, dir: gitDir, text });
  }
  return hits;
}

function classify(sub: string | undefined, args: string[]): Hit["kind"] | null {
  if (sub === "reset") return args.includes("--hard") ? "reset" : null;
  if (sub === "clean") {
    if (args.some((a) => a === "-n" || a === "--dry-run" || (/^-[a-zA-Z]+$/.test(a) && a.includes("n")))) return null;
    const shorts = args.filter((a) => /^-[a-zA-Z]+$/.test(a)).join("");
    const force = shorts.includes("f") || args.includes("--force");
    const dirs = shorts.includes("d");
    return force && dirs ? "clean" : null;
  }
  if (sub === "checkout") {
    const dd = args.indexOf("--");
    if (dd < 0) return null;
    const before = args.slice(0, dd).filter((a) => !a.startsWith("-"));
    const paths = args.slice(dd + 1);
    return before.length && paths.some(isWide) ? "checkout" : null;
  }
  if (sub === "restore") {
    let source = false;
    const paths: string[] = [];
    let afterDD = false;
    for (let j = 0; j < args.length; j++) {
      const a = args[j];
      if (afterDD) { paths.push(a); continue; }
      if (a === "--") { afterDD = true; continue; }
      if (a === "-s" || a === "--source") { source = true; j++; continue; }
      if (a.startsWith("--source=") || /^-s.+/.test(a)) { source = true; continue; }
      if (a.startsWith("-")) continue;
      paths.push(a);
    }
    return source && paths.some(isWide) ? "restore" : null;
  }
  return null;
}

function changes(dir: string, kind: Hit["kind"]): number | null {
  const args = ["-C", dir, "status", "--porcelain"];
  if (kind !== "clean") args.push("--untracked-files=no");
  const r = spawnSync("git", args, { encoding: "utf8" });
  if (r.status !== 0) return null;
  return r.stdout.split("\n").filter((l) => l.length).length;
}

if (import.meta.main) {
  let input: any = {};
  try { input = JSON.parse(await Bun.stdin.text()); } catch { process.exit(0); }
  const cmd: string = input?.tool_input?.command ?? "";
  const cwd: string = input?.cwd || process.cwd();
  if (!cmd.includes("git")) process.exit(0);
  const problems: string[] = [];
  for (const h of findHits(cmd, cwd)) {
    const n = changes(h.dir, h.kind);
    if (!n) continue;
    const what = h.kind === "clean" ? "uncommitted changes (untracked files included)" : "uncommitted changes";
    problems.push(`\`${h.text}\` would overwrite ${h.dir}, whose tree has ${n} ${what}`);
  }
  if (!problems.length) process.exit(0);
  console.error(
    [
      "BLOCKED by scripts/tree-overwrite-guard.sh:",
      ...problems.map((p) => `  - ${p}`),
      "Keep the work first: `git stash -u`, do the operation in a separate worktree (`git worktree add`),",
      "or name the specific paths to overwrite instead of the whole tree.",
      "If the changes are meant to be discarded, prefix the command with ALLOW_TREE_OVERWRITE=1.",
    ].join("\n"),
  );
  process.exit(2);
}
