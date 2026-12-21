// Starts Chromium with the extension and opens its real side panel beside a page. Used by e2e.mjs and agent-test.mjs.
// Playwright keeps every page it attaches to visible, which hides a fault, so this starts the browser itself.
import { chromium } from "playwright";
import { execFileSync, spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const here = new URL(".", import.meta.url).pathname;
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let at = ""; export const step = () => at; // what is waited for now
export const until = async (f, what) => { at = String(what ?? f); for (let i = 0; i < 150; i++) { const v = await f().catch(() => null); if (v) return v; await sleep(100); } throw new Error(`gave up: ${what ?? f}`); };

// Opens the notebook as a page, presses its download button and unzips what comes. `brain` first replaces that cell.
export async function makeExtension(dir, { brain } = {}) {
  at = "the browser that downloads"; const page = await chromium.launch();
  try {
    const tab = await page.newPage({ acceptDownloads: true });
    await tab.goto(`file://${process.env.NOTEBOOK ?? join(here, "../../lopebooks/notebooks/lopecode-chrome-extension.html")}`);
    const button = tab.getByRole("button", { name: "Download Lopecode Chrome Driver" });
    await button.waitFor();
    if (brain) {
      await tab.evaluate((brain) => { for (const v of __ojs_runtime._variables) if (v._name === "brain" && v._inputs.length === 0 && typeof v._value === "string") v.define("brain", [], new Function(`return ${JSON.stringify(brain)}`)); }, brain); // as source text, so the export has it
      await tab.getByText(`${brain}/my/mcp`).first().waitFor(); // the steps show the new address, so the files have it too
    }
    at = "the download"; const [zip] = await Promise.all([tab.waitForEvent("download", { timeout: 60000 }), button.click()]);
    await zip.saveAs(join(dir, "lopecode-chrome-driver.zip"));
  } finally { await page.close(); }
  at = "unzip"; execFileSync("unzip", ["-q", "-o", join(dir, "lopecode-chrome-driver.zip"), "-d", join(dir, "lopecode-chrome-driver")]);
  return join(dir, "lopecode-chrome-driver");
}

// `change(ext)` may edit the copy of the extension before it loads. `keep` leaves the temporary profile on disk.
export async function startPanel(url, { brain, change, keep = false } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "chrome-driver-e2e-")), ext = await makeExtension(dir, { brain });
  change?.(ext);
  const browser = spawn(chromium.executablePath(), ["--remote-debugging-port=0", `--user-data-dir=${dir}/profile`, "--no-sandbox", "--no-first-run", "--window-size=1300,900",
    "--no-default-browser-check", "--use-mock-keychain", `--disable-extensions-except=${ext}`, `--load-extension=${ext}`, url], { stdio: "ignore" });
  const close = async () => {
    const gone = new Promise((ok) => (browser.exitCode ?? browser.signalCode) !== null ? ok() : browser.once("exit", ok));
    browser.kill(); await gone;
    if (!keep) rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
  };
  try {
    const devtools = await until(async () => readFileSync(`${dir}/profile/DevToolsActivePort`, "utf8").split("\n")[0], "the browser");
    const targets = async () => (await fetch(`http://127.0.0.1:${devtools}/json/list`)).json();
    const connect = async (t) => {
      const ws = new WebSocket(t.webSocketDebuggerUrl), open = new Map(); let n = 0;
      const gone = () => new Error(`the connection to ${t.url} closed`);
      await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = ws.onclose = () => no(gone()); });
      ws.onclose = () => { for (const f of open.values()) f({ error: gone() }); open.clear(); }; ws.onmessage = (e) => { const d = JSON.parse(e.data); open.get(d.id)?.(d); open.delete(d.id); };
      const send = (method, params) => new Promise((ok, no) => { if (ws.readyState !== 1) return no(gone()); open.set(++n, ({ result, error }) => error ? no(new Error(error.message)) : ok(result)); ws.send(JSON.stringify({ id: n, method, params })); });
      const run = async (fn, ...args) => {
        const { result, exceptionDetails: e } = await send("Runtime.evaluate", { expression: `(${fn})(...${JSON.stringify(args)})`, awaitPromise: true, returnByValue: true, userGesture: true });
        if (e) throw new Error(e.exception?.description ?? e.text);
        return result.value;
      };
      return Object.assign(run, { send, close: () => ws.close() });
    };
    const target = (test, what) => until(async () => (await targets()).find(test), what);
    const sw = await connect(await target((t) => t.url.endsWith("/sw.js"), "the worker"));
    const tabId = await until(() => sw(async (u) => (await chrome.tabs.query({})).find((t) => t.url?.startsWith(u) && t.status === "complete")?.id, url), "the page");
    // The toolbar click itself cannot be made from here. This runs its handler, but the worker has no user gesture,
    // so a page of the extension opens the panel.
    await sw(() => chrome.tabs.create({ url: chrome.runtime.getURL("manifest.json"), active: false }).then(() => {}));
    at = "the opener"; const opener = await connect(await target((t) => t.url.endsWith("/manifest.json"), "a page of the extension"));
    const openPanel = () => opener(async (id) => chrome.sidePanel.open({ windowId: (await chrome.tabs.get(id)).windowId }), tabId);
    const toolbarClick = (id) => sw(async (id) => { chrome.action.onClicked.dispatch(await chrome.tabs.get(id)); }, id);
    at = "the toolbar click"; await toolbarClick(tabId); at = "opening the side panel"; await openPanel();
    const panelTarget = await target((t) => t.url.endsWith("/panel.html"), "the side panel");
    const panel = await connect(panelTarget);
    const nb = await connect(await target((t) => t.url.includes("/notebook.html"), "the notebook"));
    await until(() => nb(() => [...(globalThis.__ojs_runtime?._variables ?? [])].some((x) => x._name === "createTabs")), "the notebook's cells");
    // Runs fn(tabs, ...args) in the notebook: { value } or { error }.
    const use = (fn, ...args) => nb(`async (...args) => { let v; for (const x of __ojs_runtime._variables) if (x._name === "createTabs") v = x._module;
      try { return { value: await (${fn})(await v.value("tabs"), ...args) }; } catch (e) { return { error: e.message }; } }`, ...args);
    return { dir, devtools, targets, target, connect, sw, tabId, openPanel, toolbarClick, panel, panelTarget, nb, use, close, ext };
  } catch (e) { await close(); throw e; }
}
