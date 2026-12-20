// Gives a fresh agent the relay's three tools and a task, in a browser that is logged in nowhere.
// node tools/tab-bridge/agent-test.mjs <model> <url> <task.txt> <out.json>
// EXTRA=module.js loads one more module into the notebook first. The temporary profile is kept; its path is printed.
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sleep, startPanel, until } from "./browser.mjs";

const [model, url, taskFile, out] = process.argv.slice(2), here = new URL(".", import.meta.url).pathname;
const task = readFileSync(taskFile, "utf8").trim();
const dir = mkdtempSync(join(tmpdir(), "agent-test-")), port = 8700 + Math.floor(Math.random() * 90), log = join(dir, "calls.jsonl");
writeFileSync(log, "");
const relay = spawn("bun", [join(here, "dev-brain.ts"), String(port), log], { stdio: "inherit" });
let b;
try {
  b = await startPanel(url, { keep: true, brain: `http://127.0.0.1:${port}` });
  await until(() => b.panel(() => !document.getElementById("aiButton").hidden), "the sign-in button");
  await b.panel(() => document.getElementById("aiButton").click());
  const mcp = async (method, params) => {
    const r = await fetch(`http://127.0.0.1:${port}/mcp`, { method: "POST", body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) });
    return (await r.json()).result;
  };
  const listed = async () => {
    const r = await mcp("tools/call", { name: "list_tools", arguments: {} });
    return !r.isError && JSON.parse(r.content[0].text).map((t) => t.name);
  };
  await until(async () => (await listed())?.includes("run_script"), "the notebook's tools");
  if (process.env.EXTRA) {
    await b.nb(async (src) => {
      const define = (await import(URL.createObjectURL(new Blob([src], { type: "text/javascript" })))).default;
      __ojs_runtime.module(define, () => ({ pending() {}, fulfilled() {}, rejected(e) { console.error(e); } }));
    }, readFileSync(process.env.EXTRA, "utf8"));
    await sleep(1500);
  }
  console.log("tools:", (await listed()).join(", "));
  writeFileSync(log, "");
  const config = join(dir, "mcp.json");
  writeFileSync(config, JSON.stringify({ mcpServers: { browser: { type: "http", url: `http://127.0.0.1:${port}/mcp` } } }));
  const start = Date.now();
  const agent = spawn("claude", ["-p", task, "--model", model, "--tools", "", "--strict-mcp-config", "--mcp-config", config, "--setting-sources", "",
    "--allowedTools", "mcp__browser", "--system-prompt", "You are Claude, a helpful assistant in a chat app. The person can have connectors that give you tools.",
    "--output-format", "json", "--no-session-persistence", "--max-budget-usd", "3"], { cwd: dir, stdio: ["ignore", "pipe", "inherit"] });
  let text = "";
  agent.stdout.on("data", (d) => (text += d));
  await new Promise((ok) => agent.on("close", ok));
  const parsed = JSON.parse(text), r = Array.isArray(parsed) ? parsed.findLast((m) => m.type === "result") : parsed;
  const seconds = Math.round((Date.now() - start) / 1000);
  const calls = readFileSync(log, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l)).filter((c) => c.tool);
  for (const c of calls) {
    const args = JSON.stringify(c.args?.arguments ?? {}).slice(0, 160);
    console.log(`${c.error ? "ERR" : "ok "} ${c.ms}ms ${c.chars}ch ${c.args?.name ?? c.tool} ${args}${c.error ? " -> " + c.text.slice(0, 160) : ""}`);
  }
  const errors = calls.filter((c) => c.error).length, chars = calls.reduce((n, c) => n + c.chars, 0);
  console.log(`\n${model}: ${calls.length} calls, ${errors} errors, ${seconds} s, ${chars} characters read, $${r.total_cost_usd?.toFixed(3)}\n\n${r.result}`);
  writeFileSync(out, JSON.stringify({ model, task, seconds, calls, result: r }, null, 1));
} catch (e) {
  console.log("FAIL", e.message);
  process.exitCode = 1;
} finally {
  await b?.close();
  relay.kill();
  console.log("kept:", dir, b?.dir ?? "");
}
process.exit();
