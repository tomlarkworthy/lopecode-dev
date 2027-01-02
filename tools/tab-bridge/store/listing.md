# Chrome Web Store listing: Lopecode Chrome Driver

What to paste into each field of the developer dashboard. Made 2026-12-21, last changed 2027-01-02 for version 0.6.0.

Run from `tools/tab-bridge`:

    node store/zip.mjs      # store/out/lopecode-chrome-driver-store.zip: the notebook's download without "key"
    node store/images.mjs   # store/out/promo-440x280.png and store/out/screenshot-1..4.png (1280x800)

`images.mjs` reads the disk icon from `tools/scratch/ext-nb/lopecode.json` (untracked; made by `tools/scratch/build-ext.sh`)
and the frames from `lopecode-videos/content/chrome-driver/clips/amazon/amazon.mp4`.

## Before submitting

1. Commit and push `store/PRIVACY.md`, so the privacy policy URL below answers.
2. Upload `store/out/lopecode-chrome-driver-store.zip` and save as a draft. The store gives it a new ID, not
   `iaagejpedbffogcggnlodinmbpkgadch`. Sign-in works only for an ID that CloudBrain's row `connection-open` lists in
   `extensions`. Add the store ID there (owner, `connection.open`), keeping the old one.
3. Make a test atproto account for the reviewer (a Bluesky account and an app password) and put it in the
   Test instructions below.

## Store listing tab

**Name** (from the manifest): Lopecode Chrome Driver

**Summary** (from the manifest, at most 132 characters): Lets your AI work in the Chrome tab you have open, while you watch.

**Category:** Tools. **Language:** English.

**Description:**

```
Your AI reads, clicks and types in the Chrome tab you have open, while you watch.

You choose the tabs and sites your AI may use. It cannot use your other tabs or other sites. You are already signed in on those sites, and you can take over at any time: solve a check that wants a human, choose a delivery slot, or press Stop.

It works with any AI agent that can use a remote MCP server, such as claude.ai (also on the free plan), Claude Code or Claude Desktop. The extension connects to CloudBrain, a free service. You sign in with a Bluesky or other atproto account. Your AI then uses the address https://cloudbrain.social/my/mcp

How to use it:
1. Install the extension, and pin it from the puzzle-piece menu in Chrome's toolbar.
2. Add https://cloudbrain.social/my/mcp to your AI app as an MCP server (a custom connector in claude.ai).
3. Open a website, click the disk button in Chrome's toolbar, sign in and allow the tab. Then tell your AI: "Use Chrome Driver to tell me what page I have open."

Examples: compare prices across a shop's pages and put the cheapest in the basket; fill in a long form from your notes; collect a table of results from a site.

You can allow several tabs at once, so several AIs can share your browser: each lists the allowed tabs, picks one and works there.

The tools your AI gets: list_tabs, read_page, go_to (on the same site), click, type_text and run_script. If you tick "Let your AI change this panel" (off by default), your AI also gets notebook_ tools: it can run code in the panel and change the panel's notebook, until you untick it or close the panel. Your allowed tabs and sites stay as they are, and it gets no sign-in token. Clicks and typing go through the Chrome DevTools Protocol, so they act as yours do. While your AI works in a tab, Chrome shows the bar "Lopecode Chrome Driver started debugging this browser".

The extension is a Lopecode notebook: the panel shows its code, and you can change it. Source and the full explanation: https://larkworthy-bsky-social.lopecode.com/r/lopecode-chrome-driver
```

**Graphics:** icon 128 is in the zip. Screenshots: `store/out/screenshot-1.png` to `-4.png`. Small promo tile: `store/out/promo-440x280.png`.

**Homepage URL:** https://larkworthy-bsky-social.lopecode.com/r/lopecode-chrome-driver
**Support URL:** https://github.com/tomlarkworthy/lopecode-dev/issues

## Privacy practices tab

**Single purpose:**

```
Lets an AI agent that the user connects read, click and type in the Chrome tabs and sites that the user allows, while the user watches.
```

**Permission justifications:**

| permission | justification |
|---|---|
| `debugger` | Only in a tab the user allowed, and only while it shows a site the user allowed there. The AI's actions use Page.navigate (go_to, same site only), Input.dispatchMouseEvent (click), Input.insertText and Input.dispatchKeyEvent (type_text), and Runtime.evaluate (read_page, run_script). The notebook in the panel may also send Page.reload, Page.captureScreenshot and Page.handleJavaScriptDialog. The panel holds this fixed list with the parameters each may set and refuses any other command from the notebook. The panel itself sends Page.enable and Emulation.setFocusEmulationEnabled when it attaches. |
| `tabs` | To read the address of an allowed tab before each call, so a call is refused when the tab has gone to a site the user did not allow, to give the user's AI the title and address of the allowed tabs (list_tabs), and to know which tab the user means when they click the toolbar button. |
| `identity` | chrome.identity.launchWebAuthFlow signs the user in to cloudbrain.social with their atproto account (OAuth, authorization code with PKCE). |
| `sidePanel` | The extension's interface is a side panel: sign-in, the allowed sites, Stop, and a log of every call. |
| `storage` | chrome.storage.local keeps the sign-in tokens on the user's computer. chrome.storage.session keeps, for the browser session, the last click on the toolbar button and the layout of the notebook in the panel. |
| Host `https://cloudbrain.social/*` | The sign-in token exchange, and the WebSocket over which the user's AI sends its tool calls. |

**Remote code:** Yes.

```
1. The tool run_script runs JavaScript that the user's AI sends, in an allowed tab, through the Debugger API (Runtime.evaluate). This is the documented exception for the Debugger API. It is limited to the tabs and sites the user allowed.
2. The panel shows the extension's code as a notebook in a sandboxed page (manifest "sandbox"), where the user can read and edit it. That page has no extension APIs and no sign-in token. Its CSP lets it load scripts only from the package, blob: and data:, and connect only to the package and to 127.0.0.1 or localhost (pairing with an agent on the user's computer). It reaches a tab only by messages to the panel, which checks each one against the allowed sites and the list of allowed commands.
3. The user's AI can run code in that sandboxed page, only after the user ticks "Let your AI change this panel" in the panel (off by default, not kept between openings). The code arrives over the sign-in's WebSocket and runs under the same sandbox CSP. The panel shows each such call in its log, and unticking reloads the page from the package.
```

**Data usage**, tick:
- Authentication information (the sign-in tokens)
- Website content (text, links, form fields and script results from an allowed tab, sent to the user's own AI)

Leave the others unticked. Then certify the three statements (not sold, not used for unrelated purposes, not used for credit).

**Privacy policy URL:** https://github.com/tomlarkworthy/lopecode-dev/blob/main/tools/tab-bridge/store/PRIVACY.md

**Test instructions:**

```
1. Open https://example.com, click the disk button in the toolbar (pin it from the puzzle-piece menu first), and sign in with the handle <TEST HANDLE> and app password <APP PASSWORD>. Approve the connection.
2. Click "Allow this tab".
3. In an MCP client (for example claude.ai, Settings, Connectors, Add custom connector), add https://cloudbrain.social/my/mcp and sign in with the same account.
4. Ask: "Use Chrome Driver to tell me what page I have open." The panel's log shows each call.
```

## Distribution tab

Free, public, all regions.

## Expect in review

The `debugger` permission and remote code send the item to an in-depth review, which can take longer than the usual few days.
Since 0.4.0 the sandbox CSP has no `https:` in `script-src` and a `connect-src` of the package and loopback only. Measured
2026-12-21 in the panel: an import and a fetch of a jsdelivr address are refused, `ws://127.0.0.1`, `ws://localhost` and
`http://127.0.0.1` are not, and `e2e.mjs` passes (67 checks). highlight.js can no longer load extra
languages from jsdelivr; the panel's code blocks were coloured the same with the old and the new CSP (two JavaScript blocks, two plain).
