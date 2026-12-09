// Boot a notebook in Chromium with every http(s) request aborted; report whether #lopepage-2 mounts and what was aborted.
import { chromium } from "playwright";
import { resolve } from "path";
import { chromeOptions } from "../../../../lib/playwright-chrome.js";
const nb = process.argv[2];
const b = await chromium.launch({ headless: true, ...chromeOptions(chromium, { headless: true }) });
const p = await b.newPage();
const aborted: string[] = [];
await p.route(/^https?:/, (r) => { aborted.push(r.request().url()); r.abort(); });
await p.goto("file://" + resolve(nb), { waitUntil: "load" });
const mounted = await p.waitForSelector("#lopepage-2 .lp2-host", { timeout: 30000 }).then(() => true, () => false);
console.log("mounted", mounted, "aborted", aborted.length, aborted.slice(0, 5));
await b.close();
