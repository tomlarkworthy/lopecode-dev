// Boot a notebook in Chromium, wait N seconds, print globalThis[key] (last 40 entries) and meta's view of ~ modules.
import { chromium } from "playwright";
import { resolve } from "path";
import { chromeOptions } from "../../../../lib/playwright-chrome.js";
const [nb, key, secs] = process.argv.slice(2);
const b = await chromium.launch({ headless: true, ...chromeOptions(chromium, { headless: true }) });
const p = await b.newPage();
await p.goto("file://" + resolve(nb), { waitUntil: "load" });
await p.waitForTimeout(Number(secs ?? 60) * 1000);
console.log(await p.evaluate((k) => JSON.stringify(((globalThis as any)[k] ?? []).slice(-40)), key));
await b.close();
