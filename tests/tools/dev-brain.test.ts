// tools/tab-bridge/dev-brain.ts takes the address of tabs.connect in both spellings at the sign-in and at the socket,
// as the kernel does, and no other address.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { resolve } from "node:path";

let p: ReturnType<typeof Bun.spawn>, me = "";
beforeAll(async () => {
  const free = Bun.serve({ port: 0, hostname: "127.0.0.1", fetch: () => new Response() }), port = free.port;
  free.stop(true);
  me = `http://127.0.0.1:${port}`;
  p = Bun.spawn(["bun", resolve(import.meta.dir, "../../tools/tab-bridge/dev-brain.ts"), String(port)], { stdout: "pipe", stderr: "inherit" });
  await (p.stdout as ReadableStream).getReader().read(); // its first line comes when it listens
});
afterAll(() => p.kill());

const REDIRECT = "https://iaagejpedbffogcggnlodinmbpkgadch.chromiumapp.org/", client_id = "lopecode-tab-bridge";
const authorize = (resource: string, verifier = "v") => fetch(`${me}/my/oauth/authorize?` + new URLSearchParams({
  client_id, redirect_uri: REDIRECT, resource, response_type: "code", code_challenge_method: "S256", state: "s",
  code_challenge: new Bun.CryptoHasher("sha256").update(verifier).digest("base64url") }), { redirect: "manual" });

for (const ns of ["social.cloudbrain", "com.lopecode.brain"]) test(`a sign-in and a socket at ${ns}.tabs.connect`, async () => {
  const resource = `${me}/xrpc/${ns}.tabs.connect`, asked = await authorize(resource);
  expect(asked.status).toBe(302);
  const code = new URL(asked.headers.get("location")!).searchParams.get("code")!;
  const r = await fetch(`${me}/my/oauth/token`, { method: "POST", body: new URLSearchParams({ client_id, resource, grant_type: "authorization_code", code, code_verifier: "v", redirect_uri: REDIRECT }) });
  expect(r.status).toBe(200);
  const { access_token } = await r.json() as any;
  const ws = new WebSocket(resource.replace("http", "ws"), ["brain", `bearer.${access_token}`]);
  const said = await new Promise((ok) => { ws.onopen = () => ws.send("ping"); ws.onmessage = (e) => ok(e.data); ws.onerror = () => ok("refused"); });
  ws.close();
  expect(said).toBe("pong");
});

test("another address is refused", async () => {
  expect((await authorize(`${me}/xrpc/social.cloudbrain.tabs.other`)).status).toBe(400);
});
