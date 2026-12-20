// node tools/cloud-brain/connect/stand-in.mjs: the kernel's headers, its sign-in and its POST /auth/connect, as a stand-in around connect.html
import { createServer } from "http"; import { readFileSync } from "fs";
export const CSP = "default-src 'none'; style-src 'unsafe-inline' blob:; script-src 'unsafe-inline' blob:; connect-src 'self' blob: https://public.api.bsky.app; img-src data: https://cdn.bsky.app; form-action 'self'; frame-ancestors 'none'; base-uri 'none'";
export const standIn = (port = 0) => {
  const page = readFileSync(new URL("connect.html", import.meta.url));
  const s = createServer(async (q, r) => {
    const u = new URL(q.url, "http://x"); let body = ""; for await (const d of q) body += d;
    const html = (text) => r.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(text);
    if (u.pathname === "/auth/connect" && q.method === "GET") return r.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "referrer-policy": "no-referrer", "x-frame-options": "DENY", "content-security-policy": CSP }).end(page);
    if (u.pathname === "/auth/connect") {
      const b = JSON.parse(body), t = (q.headers.authorization || "").slice(7);
      if (b.id === "down" || (b.id === "breaks" && !b.peek)) return r.writeHead(503, { "content-type": "application/json" }).end(JSON.stringify({ message: "Try again shortly." }));
      if (b.id === "expires" && !b.peek) return r.writeHead(401, { "content-type": "application/json" }).end("{}");
      const [status, d] = t === "old" ? [401, {}] : b.id === "gone" ? [404, {}]
        : b.peek ? [200, { client: b.id === "ext" ? { extension: "Lopecode Chrome Driver" } : { host: "claude.ai", name: "Claude" }, as: "@" + (t.startsWith("h:") ? t.slice(2) : "you.example.com"), ...(b.id === "full" ? { refused: "full", message: "Full today." } : {}) }]
        : [200, { next: "/done?" + (b.deny ? "denied" : "ok") }];
      return r.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(d));
    }
    if (u.pathname === "/auth/login") return html(`<p>Here you sign in at your own provider. <button>Pretend I did</button><script>document.querySelector("button").onclick = () => { const q = new URLSearchParams(location.search); localStorage.setItem("brain_session", "h:" + q.get("handle")); location.assign(q.get("next")); }</script>`);
    if (u.pathname === "/done") return html("<p>Back in the app: " + (u.search === "?ok" ? "connected" : "cancelled") + '. <a href="/auth/connect?id=claude" onclick="localStorage.clear()">Start again</a>');
    r.writeHead(404).end();
  }).listen(port);
  return { base: "http://localhost:" + s.address().port, close: () => s.close() };
};
if (process.argv[1] === new URL(import.meta.url).pathname) console.log(standIn(+process.argv[2] || 0).base + "/auth/connect?id=claude");
