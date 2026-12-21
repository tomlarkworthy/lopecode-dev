// Draws the cover picture: node tools/tab-bridge/cover.mjs <folder of icons> <out.png>. The icons: claude, openai (simple-icons), google-colour, chrome-colour.
import { chromium } from "playwright"; import { readFileSync } from "node:fs";
const [dir, out] = process.argv.slice(2), raw = (n) => readFileSync(`${dir}/${n}.svg`, "utf8");
const at = (svg, x, y, s, fill) => svg.replace(/<title>.*?<\/title>/, "").replace(/<svg[^>]*>/, (t) => `<svg x="${x - s / 2}" y="${y - s / 2}" width="${s}" height="${s}" viewBox="${t.match(/viewBox="([^"]*)"/)[1]}"${fill ? ` fill="${fill}"` : ""}>`);
const head = JSON.parse(readFileSync(new URL("../../tools/scratch/ext-nb/lopecode.json", import.meta.url))).head;
const disk = Buffer.from(head.match(/base64,([^"]+)/)[1], "base64").toString();
const tile = (x, y, s) => `<rect x="${x - s / 2}" y="${y - s / 2}" width="${s}" height="${s}" rx="${s * .24}" fill="#fff"/>`;
const Y = 290, ai = [[118, "claude", "#D97757"], [290, "openai", "#000"], [462, "google-colour"]];
const arrow = (d) => `<path d="${d}" fill="none" stroke="#9fb4ff" stroke-width="7" stroke-linecap="round" marker-end="url(#h)" marker-start="url(#h)"/>`;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630"><defs>
<radialGradient id="g" cx=".5" cy=".45" r=".75"><stop offset="0" stop-color="#26315f"/><stop offset="1" stop-color="#0b0e1c"/></radialGradient>
<marker id="h" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4.2" markerHeight="4.2" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#9fb4ff"/></marker></defs>
<rect width="1200" height="630" fill="url(#g)"/>
${ai.map(([y, n, c]) => tile(170, y, 132) + at(raw(n), 170, y, 78, c)).join("")}
${arrow(`M262 118C370 118 370 ${Y - 60} 462 ${Y - 60}`)}${arrow(`M262 ${Y}H462`)}${arrow(`M262 462C370 462 370 ${Y + 60} 462 ${Y + 60}`)}
<rect x="490" y="${Y - 120}" width="240" height="240" rx="44" fill="#000" stroke="#fff" stroke-opacity=".25" stroke-width="2"/>${at(disk, 610, Y, 176, "#fff")}
${arrow(`M758 ${Y}H900`)}${at(raw("chrome-colour"), 1025, Y, 200)}
<text x="600" y="588" text-anchor="middle" font-family="-apple-system,Helvetica,Arial,sans-serif" font-size="46" font-weight="700" fill="#fff">Lopecode Chrome Driver</text></svg>`;
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1200, height: 630 } });
await p.setContent(`<body style="margin:0">${svg}`); await p.screenshot({ path: out }); await b.close();
