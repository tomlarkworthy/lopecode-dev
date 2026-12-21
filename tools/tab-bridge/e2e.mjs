// Downloads the extension from the notebook's page, opens its real side panel in Chromium and works in local pages,
// as the notebook and as an AI through dev-brain.ts. node tools/tab-bridge/e2e.mjs
// CONTROL=1 removes the focus emulation; the two checks that name a tab behind another must then fail.
// SHOT=file.png saves the panel.
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { sleep, startPanel, step, until } from "./browser.mjs";

const change = process.env.CONTROL && ((ext) => {
  const p = join(ext, "panel.js"), before = readFileSync(p, "utf8"), after = before.replace(/^.*setFocusEmulationEnabled.*\n/m, "");
  if (after === before) throw new Error("CONTROL removed nothing");
  writeFileSync(p, after);
});
const shopPage = `<!doctype html><title>Shop</title><h1>Milk</h1><p style="display:none">hidden text</p>
<label>Amount <input id=n value=1></label><button id=add onclick="out.textContent='cart: '+n.value+' '+event.isTrusted">Add</button>
<p id=out></p><form action="/search"><input name=q placeholder="Search"></form>
<div id=host></div><button id=under style="position:fixed;left:0;bottom:0">Under</button><div id=lid style="position:fixed;left:0;bottom:0;width:200px;height:80px;background:red"></div>
<input id=off disabled><input type=password value="s3cret" aria-label="PIN">
<script>host.attachShadow({mode:"open"}).innerHTML='<button>Accept cookies</button>';host.shadowRoot.querySelector("button").onclick=()=>{host.remove();document.body.dataset.ok=1}</script>`;
const oddPage = `<!doctype html><title>Odd</title><p>${"word ".repeat(80)}ENDMARK</p><p style="width:300px;font-size:20px">Some words go before <a href="#hit">this link, which wraps</a> and after</p>
<my-btn>Buy now</my-btn><my-el>Slotted words</my-el><select id=sel><option>Red<option>Blue</select><input id=ro readonly value=ro><div contenteditable>Write here</div>
<script>document.querySelector("my-btn").attachShadow({mode:"open"}).innerHTML="<button><slot></slot></button>";document.querySelector("my-el").attachShadow({mode:"open"}).innerHTML="<b><slot></slot></b>"</script>`;
const server = createServer((q, r) => {
  r.setHeader("content-type", "text/html; charset=utf-8");
  r.setHeader("content-security-policy", "default-src 'self' 'unsafe-inline'"); // the notebook's code must run all the same
  r.end(q.url.startsWith("/search") ? `<title>Results</title><h1 id=r>${q.url}</h1>` : q.url === "/odd" ? oddPage : q.url === "/two" ? "<title>Two</title><h1 id=two>two</h1>" : shopPage);
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const { port } = server.address(), shop = `http://shop.localhost:${port}`, other = `http://other.localhost:${port}`;
let failed = 0;
const check = (name, ok, seen) => { if (!ok) failed++; console.log(ok ? "PASS" : "FAIL", name, ok ? "" : JSON.stringify(seen)); };
let b;
const free = createServer(); await new Promise((ok) => free.listen(0, "127.0.0.1", ok)); const brainPort = free.address().port; await new Promise((ok) => free.close(ok));
const brain = `http://127.0.0.1:${brainPort}`;
const server2 = spawn("bun", [new URL("dev-brain.ts", import.meta.url).pathname, String(brainPort)], { stdio: ["ignore", "ignore", "inherit"] });
const deadline = setTimeout(() => { console.log("FAIL took over 150 s", step()); server2.kill(); Promise.resolve(b?.close()).finally(() => process.exit(1)); }, 150000);
try {
  b = await startPanel(`${shop}/`, { brain, change, keep: !!process.env.KEEP });
  const { devtools, targets, target, sw, tabId: shopTab, openPanel, toolbarClick, panel, panelTarget, nb, use } = b;
  check("it is the side panel, not a tab", await until(() => panel(async () => (await chrome.tabs.getCurrent()) === undefined && (await chrome.runtime.getContexts({ contextTypes: ["SIDE_PANEL"] })).length === 1), "the panel's context").catch(() => false), panelTarget);
  const state = () => panel(() => [document.getElementById("state").textContent, document.getElementById("allow").hidden, document.getElementById("stop").hidden].join("|"));
  const press = (id) => panel((id) => document.getElementById(id).click(), id);
  const front = (id) => sw((id) => chrome.tabs.update(id, { active: true }).then(() => {}), id);

  let a = await state(); check("the click allowed the tab it was made on", a === `Allowed: shop.localhost:${port}|true|false`, a);
  a = await until(() => nb(() => [...document.querySelectorAll("[role=status]")].map((e) => e.textContent).find((t) => /Allowed:/.test(t))), "the status cell"); check("the notebook shows the site", a.includes(shop), a);
  a = await nb(() => { try { return typeof parent.document; } catch (e) { return e.name + " " + typeof globalThis.chrome?.debugger; } }); check("the notebook cannot reach the panel or chrome.debugger", a === "SecurityError undefined", a);

  a = await use(async (t) => (await t.current()).snapshot()); const snap = a.value ?? "";
  check("snapshot: text, controls and shadow DOM", /Milk/.test(snap) && /button "Add"/.test(snap) && /Accept cookies/.test(snap) && /"Amount" = "1"/.test(snap), a);
  check("snapshot: no hidden text, no password", !/hidden text|s3cret/.test(snap), snap);
  const ref = (name) => Number(new RegExp(`\\[(\\d+)\\] .*${name}`).exec(snap)?.[1]);
  a = await use(async (t, n, b) => { const x = await t.current(); await x.type(n, "12"); await x.click(b); return x.evaluate(() => out.textContent + " " + [...document.documentElement.children].filter((e) => e.tagName === "DIV").length); }, ref("Amount"), ref("Add"));
  check("type replaces, click is trusted and outlined", a.value === "cart: 12 true 1", a);
  a = await use(async (t, b) => { const x = await t.current(); await x.click(b); return x.evaluate(() => document.body.dataset.ok); }, ref("Accept")); check("clicks inside a shadow root", a.value === "1", a);
  a = await use(async (t) => (await t.current()).click("#under")); check("refuses to click a covered element", /covered by <div id="lid"/.test(a.error), a);
  a = await use(async (t) => (await t.current()).type("#off", "zzz")); check("refuses to type in a disabled field", /cannot be typed in/.test(a.error), a);
  a = await use(async (t) => (await t.current()).evaluate("nope()")); check("a page error is thrown", /nope is not defined/.test(a.error), a);
  a = await use(async (t) => (await (await t.current()).screenshot()).length > 1000); check("screenshot", a.value === true, a);
  a = await use(async (t) => { const x = await t.current(); const e = await x.evaluate("confirm('sure?')").catch((e) => e.message); await x.dialog(false); return e + "|" + (await x.evaluate(() => 1)); });
  check("a dialog is reported and answered", /sure\?\|1$/.test(a.value), a);
  let bad = [];
  for (let i = 0; i < 12; i++) { // the navigation can land before, during or after the wait
    a = await use(async (t, url) => { const x = await t.current(); await x.goto(url); await x.type("[name=q]", "a"); await x.press("Enter"); return x.waitFor("#r"); }, shop + "/");
    if (a.value !== true) bad.push(a);
  }
  check("Enter then waitFor, 12 times", !bad.length, bad);

  a = await use(async (t, url) => { const x = await t.current(); await x.goto(url); const s = await x.snapshot(); const lines = await x.evaluate(() => document.querySelector("a").getClientRects().length);
    await x.click("a"); const err = (f) => f.then(() => "no error", (e) => e.message);
    return { s, lines, hash: await x.evaluate(() => location.hash), sel: await err(x.type("#sel", "Blue")), ro: await err(x.type("#ro", "new")) }; }, shop + "/odd");
  const odd = a.value ?? {};
  check("snapshot: long text whole, slotted text once", /ENDMARK/.test(odd.s) && /button "Buy now"/.test(odd.s) && odd.s.split("Slotted words").length === 2, a);
  check("snapshot: an editable element has a number", /\[\d+\] div "Write here"/.test(odd.s), a);
  check("clicks a link over two lines", odd.lines === 2 && odd.hash === "#hit", a);
  check("refuses to type in a select or a read-only field", /cannot be typed in; for a select, run a script/.test(odd.sel) && /cannot be typed in/.test(odd.ro), a);

  // an agent's tools, through the list that mcp-bridge serves
  const tool = (name, args = {}) => nb(`async (name, args) => { let v; for (const x of __ojs_runtime._variables) if (x._name === "createMcpServer") v = x._module;
    const { content } = await (await v.value("tools")).get(name).handler(args); return content[0].text; }`, name, args).catch((e) => `threw ${e.message}`);
  await tool("go_to", { url: shop + "/odd" });
  await tool("run_script", { script: `document.body.innerHTML = '<button id=x onclick="this.remove()">Dismiss</button><button onclick="document.title=1">Save</button><button onclick="document.title=2">Delete</button>'` });
  a = await tool("read_page"); const num = (n) => new RegExp(`\\[(\\d+)\\] button "${n}"`).exec(a)?.[1]; const save = num("Save"), dismiss = num("Dismiss");
  await tool("click", { target: Number(dismiss) }); await tool("click", { target: save }); // the number as text
  a = await tool("run_script", { script: "return document.title" }); check("a number keeps its element after another is removed", a === '"1"', a);
  await tool("go_to", { url: shop + "/" }); a = await tool("click", { target: Number(save) }); check("a number from the last page is refused", /no element/.test(a), a);

  // the AI, through the Brain's stand-in
  const control = async (path, method = "POST") => (await fetch(`${brain}/test/${path}`, { method })).text(), seen = async () => JSON.parse(await control("state", "GET"));
  const ai = () => panel(() => [document.getElementById("ai").textContent, document.getElementById("aiButton").textContent, document.getElementById("error").textContent].join("|"));
  const aiIs = (text) => until(async () => { const s = await ai(); return s.startsWith(text) && s; }, text).catch(() => ai());
  const mcp = async (name, args = {}) => (await (await fetch(`${brain}/mcp`, { method: "POST", body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }) })).json()).result.content[0].text;
  a = await sw(() => chrome.runtime.id); check("the ID is the one the Brain expects", a === "iaagejpedbffogcggnlodinmbpkgadch", a);
  await nb(() => { globalThis.heard = []; addEventListener("message", (e) => heard.push(JSON.stringify(e.data))); });
  a = await ai(); check("not signed in at first", a === "Your AI is not connected.|Sign in|", a);
  await control("deny"); await press("aiButton"); a = await until(async () => { const s = await ai(); return s.includes("cancelled") && s; }, "a refusal").catch(ai); check("a cancelled sign-in is said", a === "Your AI is not connected.|Sign in|You cancelled the sign-in.", a);
  await press("aiButton"); a = await aiIs("Your AI is connected."); check("sign-in connects", a === "Your AI is connected.|Sign out|", a);
  a = JSON.parse(await mcp("list_tools")).map((t) => t.name).join(); check("the AI lists the tools", ["read_page", "go_to", "click", "type_text", "run_script"].every((t) => a.split(",").includes(t)), a);
  a = await mcp("call_read_tool", { name: "read_page" }); check("the AI reads the page", /Milk/.test(a), a);
  const amount = /\[(\d+)\] .*Amount/.exec(a)?.[1], add = /\[(\d+)\] button "Add"/.exec(a)?.[1];
  await mcp("call_tool", { name: "type_text", arguments: { target: Number(amount), text: "3" } }); a = await mcp("call_tool", { name: "click", arguments: { target: Number(add) } }); check("the AI types and clicks", /cart: 3 true/.test(a), a);
  a = await mcp("call_tool", { name: "run_script", arguments: { script: "return 'x'.repeat(5)" } }); check("the AI runs a script", a === '"xxxxx"', a);
  await control("close?code=4000"); a = await until(async () => { const s = await seen(); return s.sockets === 2 && s.connected && s; }, "a second socket").catch(seen); check("after 8 hours it connects again with a new token", a.refreshes === 1 && a.refused === 0, a);
  await control("close?code=1011"); a = await until(async () => { const s = await seen(); return s.sockets === 3 && s.connected && s; }, "a third socket").catch(seen); check("after a fault it connects again with the same token", a.refreshes === 1, a);
  await control("close?code=4001"); a = await aiIs("Your AI uses another"); check("a second browser takes over", a === "Your AI uses another Chrome window.|Use this one|", a);
  await press("aiButton"); a = await aiIs("Your AI is connected."); check("Use this one takes it back", a.startsWith("Your AI is connected."), a);
  await control("close?code=4003"); a = await aiIs("Your AI is not"); check("an ended connection asks for a sign-in", a === "Your AI is not connected.|Sign in|", a);
  await press("aiButton"); await aiIs("Your AI is connected."); await press("aiButton"); a = [await aiIs("Your AI is not"), (await seen()).connected, await mcp("list_tools")].join(); check("Sign out cuts it off", /not connected.*false,No browser is connected/.test(a), a);
  await press("aiButton"); await aiIs("Your AI is connected.");
  a = await nb(() => heard); check("the notebook never hears a token", a.length > 5 && !a.some((m) => /access-|refresh-|bearer/i.test(m)), a.length);

  // a change made in the panel is in a zip made there
  a = await nb(async () => { const find = (n) => [...__ojs_runtime._variables].find((x) => x._name === n && x._inputs.length); const m = find("buildZip")._module;
    m.variable().define("markerCell", [], () => "made in the panel");
    const blob = await (await m.value("buildZip"))(), zip = await (await m.value("JSZip")).loadAsync(blob);
    return [Object.keys(zip.files).length, (await zip.file("notebook.html").async("text")).includes("made in the panel"), (await zip.file("icon16.png").async("uint8array")).length > 100].join(); });
  check("a zip made in the panel has a cell added there", a === "9,true,true", a);

  // limits
  a = await use(async (t, url) => (await t.current()).goto(url), other + "/"); check("goto another site is refused", /site not allowed/.test(a.error), a);
  a = await use(async (t) => (await t.current()).cdp("Network.getAllCookies")); check("a command off the list is refused", /method not allowed/.test(a.error), a);
  a = await use(async (t) => (await t.current()).cdp("Runtime.evaluate", { expression: "1", contextId: 1 })); check("a parameter off the list is refused", /parameter not allowed/.test(a.error), a);
  a = await nb(() => new Promise((ok) => { addEventListener("message", (e) => e.data?.id === "z" && ok(e.data.error)); parent.postMessage({ chromeDriver: "request", id: "z", op: "allow", args: {} }, "*"); })); check("the notebook cannot allow a tab", /unknown op/.test(a), a);
  const otherTab = await sw(async (url) => (await chrome.tabs.create({ url, active: true })).id, other + "/");
  a = await until(async () => { const s = await state(); return s.startsWith("Your AI works in another tab: shop") && s.endsWith("|false|false") && s; }, "the new tab's state").catch(state); check("another tab is not allowed, and the panel names the one in use", a.endsWith("|false|false"), a);
  a = await use(async (t) => (await t.current()).id); check("current stays in the allowed tab", a.value === shopTab, a);
  a = await mcp("call_read_tool", { name: "read_page" }); check("the AI reads a tab behind another", /Milk/.test(a), a);
  a = await use(async (t) => (await (await t.current()).screenshot()).length > 1000); check("screenshot of a tab behind another", a.value === true, a);
  a = await use(async (t, id) => t.get(id).snapshot(), otherTab); check("its id does not help", /not allowed/.test(a.error), a);

  // a second tab of a site that is already allowed
  const connected = () => nb(async () => { let v; for (const x of __ojs_runtime._variables) if (x._name === "createTabs") v = x._module; return (await v.value("connection")).tabs.length; });
  const second = await sw(async (url) => (await chrome.tabs.create({ url, active: true })).id, shop + "/two"); await until(async () => sw(async (id) => (await chrome.tabs.get(id)).status === "complete" && (await chrome.tabs.get(id)).active, second), "the second tab");
  const before = await connected(); await press("allow"); a = await until(async () => (await connected()) === before + 1, "connection").catch(() => false);
  check("connection changes when a second tab of a site is allowed", before === 1 && a, before);
  a = await use(async (t) => (await t.current()).id); check("the tab allowed last is the one in use", a.value === second, a);
  await front(shopTab); a = await until(async () => (await use(async (t) => (await t.current()).id)).value === shopTab, "the shop's tab").catch(() => false); check("looking at another allowed tab moves the AI there", a === true, a);
  await front(otherTab); await until(async () => (await state()).startsWith("Your AI works in another"), "the other tab"); await press("show");
  a = await until(() => sw(async (id) => (await chrome.tabs.get(id)).active, shopTab), "the shop's tab in front").catch(() => false); check("Show it brings the tab to the front", a === true, a);
  // the AI's tab closes while another is still allowed
  const third = await sw(async (url) => (await chrome.tabs.create({ url, active: true })).id, shop + "/two"); await until(async () => (await state()).endsWith("|false|false"), "the third tab");
  await press("allow"); await until(async () => (await state()).startsWith("Allowed"), "allowing the third tab"); await front(otherTab); await until(async () => (await state()).startsWith("Your AI works in another"), "the other tab");
  await sw((id) => chrome.tabs.remove(id), third); a = await until(async () => { const s = await state(); return s.startsWith("Not allowed: other") && s; }, "the closed tab").catch(state);
  check("the panel says which tabs are still allowed", /Still allowed in another tab: shop/.test(a), a);
  a = await mcp("call_read_tool", { name: "read_page" }); check("the AI does not go on in another tab by itself", /closed or went to another site/.test(a), a);
  await front(shopTab); a = await until(async () => /Milk/.test(await mcp("call_read_tool", { name: "read_page" })), "the shop again").catch(() => false); check("it goes on when the person looks at an allowed tab", a === true, a);
  // Show it, with the AI's tab in another window
  await sw((id) => chrome.windows.create({ tabId: id, focused: false }).then(() => {}), shopTab); await until(async () => (await state()).startsWith("Your AI works in another"), "the moved tab"); const same = await sw(async (id) => (await chrome.windows.getLastFocused()).id === (await chrome.tabs.get(id)).windowId, shopTab); await press("show");
  a = await until(() => sw(async (id) => (await chrome.windows.getLastFocused()).id === (await chrome.tabs.get(id)).windowId, shopTab), "its window").catch(() => false); check("Show it brings its window to the front", a === true && !same, [a, same]);
  await sw(async (ids) => { const { windowId } = await chrome.tabs.get(ids[1]); await chrome.tabs.move(ids[0], { windowId, index: 0 }); await chrome.windows.update(windowId, { focused: true }); }, [shopTab, otherTab]);
  await sw((ids) => chrome.tabs.remove(ids[0]).then(() => chrome.tabs.update(ids[1], { active: true })).then(() => {}), [second, otherTab]);

  // the shop's tab is now behind the other one
  a = await use(async (t, id, url) => { const x = t.get(id); await x.goto(url); await x.click("#add"); return x.evaluate(() => [document.querySelector("#out").textContent].join()); }, shopTab, shop + "/");
  check("click in a tab behind another", a.value === "cart: 1 true", a);
  a = await use(async (t, id) => { const x = t.get(id); await x.type("#n", "4"); await x.press("2"); return x.evaluate(() => document.querySelector("#n").value); }, shopTab);
  check("type and press in a tab behind another", a.value === "42", a);

  // the page moves to another site by itself, then comes back
  await front(shopTab);
  await use(async (t, url) => (await t.current()).evaluate(`setTimeout(() => location.href = ${JSON.stringify(url)}, 50); 0`), other + "/two");
  a = await until(async () => { const s = await state(); return s.startsWith("Not allowed: other") && s; }, "the move");
  a = await use(async (t, id) => t.get(id).evaluate("document.title"), shopTab); check("no access after the tab moves to another site", /not allowed/.test(a.error), a);
  await press("allow"); a = await use(async (t) => (await t.current()).evaluate("document.title")); check("Allow this tab gives it", a.value === "Two", a);
  a = await use(async (t, url) => { const x = await t.current(); await x.goto(url); return x.evaluate("document.title"); }, shop + "/"); check("and it can go back to the first site", a.value === "Shop", a);

  if (process.env.SHOT) { await sleep(1500); writeFileSync(process.env.SHOT, Buffer.from((await panel.send("Page.captureScreenshot", { format: "png" })).data, "base64")); }

  // Stop, during a call
  const pending = use(async (t) => (await t.current()).evaluate("new Promise(() => {})")); await sleep(300); await press("stop");
  a = await pending; check("Stop ends a call that is running", /stopped by you/.test(a.error), a);
  a = await use(async (t) => t.current()); check("no access after Stop", /no tab is allowed/.test(a.error), a);
  a = await mcp("call_read_tool", { name: "read_page" }); check("nor for the AI, which is told what to do", /click Allow this tab/.test(a), a);
  // Stop while a dialog is open, then allow again
  await press("allow"); await until(async () => (await state()).startsWith("Allowed: shop"), "allowing again");
  a = await use(async (t) => (await t.current()).evaluate("document.body.dataset.said = confirm('leave?')")); await press("stop");
  await press("allow"); await until(async () => (await state()).startsWith("Allowed: shop"), "allowing again");
  a = [a.error, (await Promise.race([use(async (t) => (await t.current()).evaluate("document.body.dataset.said")), sleep(5000).then(() => ({ value: "hung" }))]))]; check("Stop cancels an open dialog, and the tab works when allowed again", /leave\?/.test(a[0]) && a[1].value === "false", a);
  await press("stop");
  a = await until(() => sw(async () => (await chrome.debugger.getTargets()).every((t) => !t.attached || t.type !== "page" || !/^http/.test(t.url))), "detaching").catch(() => false);
  // this test's own connections are to the panel, notebook and worker only
  check("no site is attached after Stop", a === true, await targets());

  // closing the panel
  await toolbarClick(shopTab); await until(async () => (await state()).startsWith("Allowed: shop"), "allowing again");
  await use(async (t) => (await t.current()).snapshot());
  await nb(() => parent.postMessage({ chromeDriver: "hash", hash: "#view=@tomlarkworthy/chrome-driver&cc=LOPE-1-TEST" }, "*")); await sleep(200);
  await fetch(`http://127.0.0.1:${devtools}/json/close/${panelTarget.id}`).catch(() => {});
  await until(async () => !(await targets()).some((t) => t.url.endsWith("/panel.html")), "the panel to close");
  await sleep(300); a = await sw(async () => (await chrome.debugger.getTargets()).filter((t) => t.attached && /^http/.test(t.url)).map((t) => t.url)); check("no site is attached after the panel closes", a.length === 0, a);
  await openPanel();
  const nb2 = await target((t) => t.url.includes("/notebook.html"), "the notebook again"); check("the panel remembers the layout and token", nb2.url.endsWith("#view=@tomlarkworthy/chrome-driver&cc=LOPE-1-TEST"), nb2.url);
  a = await until(async () => (await seen()).connected, "the AI's socket").catch(() => false); check("the panel connects the AI again when it opens", a === true, await seen());
  a = await until(async () => JSON.parse(await mcp("list_tools")).some((t) => t.name === "read_page"), "the tools").catch((e) => e.message); check("and the tools are back", a === true, a);
} catch (e) { failed++; console.log("FAIL", e.message); } finally {
  clearTimeout(deadline);
  await b?.close(); server.close(); server2.kill();
}
console.log(failed ? `${failed} failed` : "all passed"); process.exit(failed ? 1 : 0);
