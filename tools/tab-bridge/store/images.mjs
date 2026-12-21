// Makes the Chrome Web Store pictures in store/out: the 440x280 promo tile and 1280x800 screenshots from the Amazon video.
import { chromium } from "playwright"; import { readFileSync, mkdirSync } from "node:fs"; import { execFileSync } from "node:child_process";
const here = new URL(".", import.meta.url).pathname, out = `${here}out`; mkdirSync(out, { recursive: true });
const head = JSON.parse(readFileSync(`${here}../../scratch/ext-nb/lopecode.json`, "utf8")).head;
const disk = Buffer.from(head.match(/base64,([^"]+)/)[1], "base64").toString().replace(/<svg[^>]*>/, (t) => `<svg x="38" y="70" width="140" height="140" viewBox="${t.match(/viewBox="([^"]*)"/)[1]}" fill="#fff">`);
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="440" height="280"><defs><radialGradient id="g" cx=".3" cy=".45" r=".9"><stop offset="0" stop-color="#26315f"/><stop offset="1" stop-color="#0b0e1c"/></radialGradient></defs>
<rect width="440" height="280" fill="url(#g)"/><rect x="28" y="60" width="160" height="160" rx="34" fill="#000" stroke="#fff" stroke-opacity=".25" stroke-width="2"/>${disk}
<g font-family="-apple-system,Helvetica,Arial,sans-serif" fill="#fff"><text x="210" y="122" font-size="30" font-weight="700">Lopecode</text><text x="210" y="158" font-size="30" font-weight="700">Chrome Driver</text>
<text x="210" y="192" font-size="15" fill="#c8d2ff">Your AI, in the tab you allow</text></g></svg>`;
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 440, height: 280 } });
await p.setContent(`<body style="margin:0">${svg}`); await p.screenshot({ path: `${out}/promo-440x280.png` }); await b.close();
const video = `${here}../../../lopecode-videos/content/chrome-driver/clips/amazon/amazon.mp4`;
for (const [n, t] of [[1, 56], [2, 8], [3, 44], [4, 32]])
  execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-ss", String(t), "-i", video, "-frames:v", "1", "-vf", "scale=1280:720,pad=1280:800:0:40:black", `${out}/screenshot-${n}.png`]);
console.log(`written to ${out}`);
