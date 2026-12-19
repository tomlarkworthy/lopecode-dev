/** A PDS and its sign-in in memory, behind Playwright's routes: public records, blobs and the space calls. A token may do what its scope says and no more. */
import {createHash} from "node:crypto";
export const ME = "did:plc:aaaaaaaaaaaaaaaaaaaaaaaa", HANDLE = "ada.example.com", BOB = "did:plc:bbbbbbbbbbbbbbbbbbbbbbbb", BOB_HANDLE = "bob.example.org";
const PDS = "https://pds.test", B32 = "abcdefghijklmnopqrstuvwxyz234567";
export const cidOf = (bytes, codec = 0x55) => { // CIDv1, sha-256
  const b = Buffer.concat([Buffer.from([1, codec, 0x12, 32]), createHash("sha256").update(bytes).digest()]);
  let bits = 0, v = 0, s = "b";
  for (const x of b) { v = v << 8 | x; bits += 8; while (bits >= 5) { s += B32[v >> bits - 5 & 31]; bits -= 5; } v &= (1 << bits) - 1; }
  return bits ? s + B32[v << 5 - bits & 31] : s;
};
const declared = new Set((await (await fetch("https://lopecode.com/oauth/client.json")).json()).scope.split(" ")); // the live client: a server compares a request with it word for word (scope-probe.mjs)
// a real server spells a granted space scope in its own way, and gives a listed private record no uri (earthstar, 2026-12-13)
const granted = (s) => s.startsWith("space:") ? `space:com.lopecode.session?authority=${ME}&collection=com.lopecode.session&manage=create&manage=delete` : s;
export const fakePds = async (context) => {
  const st = {repo: new Map(), drafts: new Map(), blobs: new Map(), space: false, fail: {}, calls: [], asked: [], others: new Map()}, tokens = new Map(), pending = new Map();
  let tid = 0;
  const cors = {"access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*"};
  const reply = (route, body, status = 200) => route.fulfill({status, headers: cors, contentType: Buffer.isBuffer(body) ? "application/octet-stream" : "application/json", body: Buffer.isBuffer(body) ? body : JSON.stringify(body)});
  const page = (rows, q) => { const n = +q.limit || 50, from = +q.cursor || 0; return {records: rows.slice(from, from + n), ...from + n < rows.length && {cursor: String(from + n)}}; };
  await context.route("https://plc.directory/**", (r) => reply(r, {alsoKnownAs: ["at://" + (r.request().url().includes(BOB) ? BOB_HANDLE : HANDLE)], service: [{id: "#atproto_pds", type: "AtprotoPersonalDataServer", serviceEndpoint: PDS}]}));
  await context.route("https://contrail.lopecode.com/**", (r) => reply(r, {records: [...st.repo].filter(([k]) => k.startsWith("com.lopecode.bundle/")).map(([, v]) => v)}));
  await context.route("https://lopecode.com/oauth/relay/**", (r) => { const p = pending.get(decodeURIComponent(r.request().url().split("/").pop())); return p?.seen ? reply(r, {code: p.state, state: p.state, iss: PDS}) : reply(r, {}, 404); });
  await context.route(/public\.api\.bsky\.app/, (r) => { if (r.request().url().includes("nobody.ex.com")) return reply(r, {error: "InvalidRequest", message: "Unable to resolve handle"}, 400); const bob = /bob\.example|bbbbbbbb/.test(r.request().url()); return reply(r, bob ? {did: BOB, handle: BOB_HANDLE} : {did: ME, handle: HANDLE, displayName: "Ada"}); });
  await context.route(PDS + "/**", async (route) => {
    const req = route.request(), url = new URL(req.url()), method = url.pathname.split("/").pop(), q = Object.fromEntries(url.searchParams);
    if (req.method() === "OPTIONS") return route.fulfill({status: 204, headers: cors});
    if (url.pathname.endsWith("oauth-protected-resource")) return reply(route, {authorization_servers: [PDS]});
    if (url.pathname.endsWith("oauth-authorization-server")) return reply(route, {issuer: PDS, authorization_endpoint: PDS + "/authorize", token_endpoint: PDS + "/token", pushed_authorization_request_endpoint: PDS + "/par"});
    if (method === "par") { const f = Object.fromEntries(new URLSearchParams(req.postData())); st.asked.push(f.scope); const not = f.scope.split(" ").find((s) => !declared.has(s)); if (not) return reply(route, {error: "invalid_scope", error_description: `Scope "${not}" is not declared in the client metadata`}, 400); pending.set(f.state, f); return reply(route, {request_uri: f.state}); }
    if (method === "authorize") { pending.get(q.request_uri).seen = true; return route.fulfill({contentType: "text/html", body: "<title>allow</title>"}); }
    if (method === "token") { const f = pending.get(new URLSearchParams(req.postData()).get("code")), t = "t" + tokens.size; tokens.set(t, f.scope.split(" ")); return reply(route, {access_token: t, refresh_token: "r" + t, sub: st.sub || ME, scope: f.scope.split(" ").map(granted).join(" ")}); }
    st.calls.push(method);
    if (method.endsWith("createSession")) { // an app password writes every public record and no private one
      if (JSON.parse(req.postData()).password !== "aaaa-bbbb-cccc-dddd") return reply(route, {error: "AuthenticationRequired", message: "Invalid identifier or password"}, 401);
      tokens.set("app", ["blob:*/*", "repo:com.lopecode.module", "repo:com.lopecode.bundle", "repo:com.lopecode.bundle.version"]);
      return reply(route, {did: ME, handle: HANDLE, accessJwt: "app", refreshJwt: "rapp"});
    }
    if (st.fail[method] && (!st.fail[method].when || st.fail[method].when(q))) return reply(route, st.fail[method].body, st.fail[method].status); // when(q): only the calls it names
    const raw = req.postDataBuffer(), body = /json/.test(req.headers()["content-type"] || "") && raw ? JSON.parse(raw) : null, priv = method.includes(".space.");
    const scopes = tokens.get((req.headers().authorization || "").split(" ")[1]) || [], may = (p) => scopes.some((s) => s.split("?")[0] === p);
    if (priv ? !may("space:com.lopecode.session") : /uploadBlob$/.test(method) ? !may("blob:*/*") : /(put|create|delete)Record$/.test(method) && !may("repo:" + body.collection)) return reply(route, {error: "ScopeMissingError", message: "not allowed: " + (body?.collection || method)}, 403);
    const no = (error) => reply(route, {error, message: error}, 400);
    if (method.endsWith("uploadBlob")) { const cid = cidOf(raw); st.blobs.set(cid, raw); return reply(route, {blob: {$type: "blob", ref: {$link: cid}, mimeType: req.headers()["content-type"], size: raw.length}}); }
    if (method.endsWith("createSpace")) { st.space = true; return reply(route, {}); }
    if (priv && !st.space) return no("SpaceNotFound");
    const all = priv ? st.drafts : st.repo, did = (u) => `at://${ME}/${u}`;
    if (method.endsWith("getLatestCommit")) return reply(route, {cid: "commit" + (st.commits || 0), rev: String(st.commits || 0)});
    if (method.endsWith("applyWrites") && body.writes.some((w) => !may("repo:" + w.collection))) return reply(route, {error: "ScopeMissingError", message: "not allowed: " + body.writes.find((w) => !may("repo:" + w.collection)).collection}, 403);
    if (!priv && /(put|create|delete)Record$|applyWrites$/.test(method)) { // the repo's commit moves with every public write that is let through
      if (body?.swapCommit && body.swapCommit !== "commit" + (st.commits || 0)) return reply(route, {error: "InvalidSwap", message: "commit moved"}, 400);
      st.commits = (st.commits || 0) + 1;
    }
    if (/(put|create)Record$/.test(method)) {
      const key = `${body.collection}/${body.rkey || "3mzzzzzzzzz" + String.fromCharCode(97 + tid / 26, 97 + tid++ % 26)}`, rec = {uri: did(key), cid: cidOf(JSON.stringify(body.record), 0x71), value: body.record};
      all.set(key, rec);
      return reply(route, {uri: rec.uri, cid: rec.cid});
    }
    if (method.endsWith("applyWrites")) {
      const refused = body.writes.find((w) => !may("repo:" + w.collection));
      if (refused) return reply(route, {error: "ScopeMissingError", message: "not allowed: " + refused.collection}, 403);
      const gone = body.writes.filter((w) => w.$type.endsWith("#delete"));
      for (const w of gone) st.repo.delete(`${w.collection}/${w.rkey}`);
      if (gone.length) return reply(route, {results: gone.map(() => ({}))});
      for (const w of body.writes) st.repo.set(`${w.collection}/${w.rkey}`, {uri: did(`${w.collection}/${w.rkey}`), cid: cidOf(JSON.stringify(w.value), 0x71), value: w.value});
      return reply(route, {results: body.writes.map((w) => { const {uri, cid} = st.repo.get(`${w.collection}/${w.rkey}`); return {uri, cid}; })});
    }
    if (method.endsWith("sync.listBlobs")) return reply(route, {cids: [...st.blobs.keys()]});
    const other = st.others.get(q.repo || q.did); // a repository that is only read: {repo, blobs}
    if (other && method.endsWith("getRecord")) { const rec = other.repo.get(`${q.collection}/${q.rkey}`); return rec ? reply(route, rec) : no("RecordNotFound"); }
    if (other && method.endsWith("getBlob")) return other.blobs.has(q.cid) ? reply(route, other.blobs.get(q.cid)) : no("BlobNotFound");
    if (method.endsWith("getRecord")) { const rec = all.get(`${q.collection}/${q.rkey}`); return rec ? reply(route, rec) : no("RecordNotFound"); }
    if (method.endsWith("listRecords")) return reply(route, page([...all].filter(([k]) => k.startsWith(q.collection + "/")).map(([k, r]) => (priv ? {collection: q.collection, rkey: k.split("/")[1], cid: r.cid, value: r.value} : r)).reverse(), q));
    if (method.endsWith("deleteRecord")) { all.delete(`${body.collection}/${body.rkey}`); return reply(route, {}); }
    if (method.endsWith("getBlob")) return st.blobs.has(q.cid) ? reply(route, st.blobs.get(q.cid)) : no("BlobNotFound");
    return reply(route, {error: "MethodNotImplemented", message: "Method Not Implemented"}, 501);
  });
  return st;
};
