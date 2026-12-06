// bun tools/lang-experiment/nb/push.ts <module> [--no-verify] [--timeout <ms>] [--toolchain-on-disk] [--allow-rejected]
// --timeout: bun-verify's per-test limit (its default when not given)
// The loop after an edit of modules/<module>.js (a lope-sync checkout): normalise -> jstrip -> a temp copy of the notebook with
// the block -> the memo step on the copy (only when the checker or runtime block changed) -> bun-verify on the copy
// -> sync-module into lopebooks/notebooks/soundscript.html (and the copy's memo blocks) -> the real file must equal
// the tested copy -> lope-sync spec-sync for the sibling .json. Stops at the first failure; the notebook is written
// only after bun-verify passed on the copy.
import { spawnSync } from "child_process";
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "fs";
import { join, relative } from "path";
import { createHash } from "crypto";
import { findSpan, blocks, blockContent, guardedWrite } from "../../lib/notebook-blocks.ts";
import { buildScriptBlock } from "../../channel/sync-module.ts";
import { loadIndex, shaOfBlock } from "../../lope-sync.ts";
import { ROOT, NOTEBOOK, SPEC, CACHE, OURS, TOOLCHAIN_MODULES, workingCopy, spliceBlocks } from "./common.ts";

const argv = process.argv.slice(2);
const mod = argv[0]?.startsWith("@") ? argv[0] : "@tomlarkworthy/" + argv[0];
const out = (s: string) => process.stdout.write(s + "\n");
const fail = (step: string, why: string) => { out(`FAIL ${step}: ${why}`); process.exit(1); };
const sha = (p: string) => createHash("sha1").update(readFileSync(p)).digest("hex").slice(0, 12);
const run = (args: string[]) => { const r = spawnSync("bun", args, { cwd: ROOT, encoding: "utf8", maxBuffer: 256 << 20 }); return { code: r.status ?? 1, text: (r.stdout ?? "") + (r.stderr ?? "") }; };
const last = (t: string, re = /\S/) => t.split("\n").filter((l) => re.test(l)).pop() ?? "";

if (!OURS.includes(mod)) fail("module", `${mod} is not one of our ${OURS.length} modules`);
const js = workingCopy(mod), jsRel = relative(ROOT, js);
if (!existsSync(js)) fail("module", `no working copy ${jsRel}: bun tools/lope-sync.ts checkout ${mod}`);
const co = loadIndex()[jsRel];
if (!co) fail("module", `${jsRel} is not a tracked checkout`);
const now = shaOfBlock(co.canonical, co.module);
if (now !== co.baseSha) fail("module", `the notebook's ${mod} moved since checkout (${co.baseSha.slice(0, 12)} -> ${now?.slice(0, 12)}): bun tools/lope-sync.ts pull ${mod}`);
out(`== ${mod}  notebook ${sha(NOTEBOOK)}  spec ${sha(SPEC)}`);

// 1. normalise (a module with no SoundScript cell passes through; the near-miss guard runs on every module)
// --toolchain-on-disk: compile with the checker of the notebook on disk, not lopebooks HEAD's (a module edit that needs
// a checker change pushed but not committed); --allow-rejected: let normalise write a cell that is rejected on purpose
const n = run([join(import.meta.dir, "normalise.ts"), js, "--module", mod, "--write",
  ...(argv.includes("--toolchain-on-disk") ? ["--toolchain", NOTEBOOK] : []), ...(argv.includes("--allow-rejected") ? ["--allow-rejected"] : [])]);
out(`normalise: ${last(n.text)}`);
if (n.code) fail("normalise", n.text.split("\n").filter((l) => /^(REFUSED|SKIP)|rejected/.test(l)).join("\n  ") || `exit ${n.code}`);

// 1b. every plain JavaScript cell survives the standard decompile then compile (nb/jstrip.ts), inputs in order
const j = run([join(import.meta.dir, "jstrip.ts"), js]);
out(`jstrip: ${last(j.text)}`);
if (j.code) fail("jstrip", j.text.split("\n").filter((l) => l.startsWith("DIFFERS")).join("\n  ").slice(0, 2000) || `exit ${j.code}`);

// 2. the copy with the block
const html = readFileSync(NOTEBOOK, "utf8"), span = findSpan(html, mod)!;
const block = buildScriptBlock(mod, readFileSync(js, "utf8"));
// unchanged = the same content; the build wrote a newline before </script> that sync-module does not, so the raw
// blocks can differ on a no-op
if (blockContent(html, mod) === readFileSync(js, "utf8").replace(/\n$/, "")) {
  out("block: unchanged; nothing to verify or push");
  const s = run(["tools/lope-sync.ts", "spec-sync", "--check", relative(ROOT, NOTEBOOK)]);
  out(`spec-sync --check: ${last(s.text)}`);
  out(`== done  notebook ${sha(NOTEBOOK)}  spec ${sha(SPEC)}`);
  process.exit(s.code);
}
mkdirSync(CACHE, { recursive: true });
const copy = join(CACHE, "push-" + mod.replace(/^@tomlarkworthy\//, "") + ".html");
writeFileSync(copy, html.slice(0, span.start) + block + html.slice(span.end));
out(`block: changed; copy ${relative(ROOT, copy)}`);

// 3. the memo step, on the copy, when a block the memo stamp covers changed
const memo = TOOLCHAIN_MODULES.includes(mod);
if (memo) {
  const m = run([join(import.meta.dir, "memo.ts"), copy]);
  out(`memo: ${m.text.split("\n").filter((l) => l.startsWith("{") || l.startsWith("REFUSED")).join("\n  ")}`);
  if (m.code) fail("memo", "refused (above)");
} else out("memo: skipped (neither the checker nor the runtime changed)");

// 4. bun-verify on the copy
if (!argv.includes("--no-verify")) {
  const v = run(["tools/lang-experiment/bun-verify/run.ts", copy, ...(argv.includes("--timeout") ? ["--timeout", argv[argv.indexOf("--timeout") + 1]!] : [])]);
  out(`bun-verify: ${last(v.text, /^bun-verify:/)}`);
  if (v.code) fail("bun-verify", v.text.split("\n").filter((l) => /^(FAIL|TIMEOUT)/.test(l)).slice(0, 10).join("\n  ") || `exit ${v.code}`);
} else out("bun-verify: skipped (--no-verify)");

// 5. push: sync-module, then the copy's memo blocks; the notebook must then be the tested copy
const s = run(["tools/channel/sync-module.ts", "--module", mod, "--source", jsRel, "--target", relative(ROOT, NOTEBOOK)]);
out(`sync-module: ${last(s.text)}`);
if (s.code) fail("sync-module", s.text);
if (memo) {
  const tested = readFileSync(copy, "utf8"), MEMO = /^@tomlarkworthy\/soundscript\/memo-/;
  const real = readFileSync(NOTEBOOK, "utf8");
  guardedWrite(NOTEBOOK, real, spliceBlocks(real, new Map(blocks(tested).filter((b) => MEMO.test(b.id)).map((b) => [b.id, b.content]))), "", "memo blocks");
}
if (readFileSync(NOTEBOOK, "utf8") !== readFileSync(copy, "utf8")) fail("push", `the notebook is not the tested copy ${relative(ROOT, copy)}`);
out("push: the notebook is the tested copy");

// 6. the sibling .json
// spec-sync exits 1 when it rewrote a hash (its pre-commit "re-stage" signal); --check after it is the test. The
// modules the spec never listed are reported by both and are not this tool's to add (spec-sync --rebuild)
const p = run(["tools/lope-sync.ts", "spec-sync", relative(ROOT, NOTEBOOK)]);
out(`spec-sync: ${p.text.split("\n").find((l) => /updated|up to date/.test(l))?.trim() ?? last(p.text)}`);
const pc = run(["tools/lope-sync.ts", "spec-sync", "--check", relative(ROOT, NOTEBOOK)]);
if (pc.code) fail("spec-sync --check", pc.text);
out(`== done  notebook ${sha(NOTEBOOK)}  spec ${sha(SPEC)}`);
