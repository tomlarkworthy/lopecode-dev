// Can a lopecode draft live in a private atproto space? Sign in, save, reopen, check it is not public, delete.
// node tools/session/private-draft.mjs <handle> [--par]   (--par: only ask the auth server whether it accepts the request)
// Uses atproto's localhost development client. Tokens stay in this process's memory and are revoked at the end.
import http from 'node:http'; import crypto from 'node:crypto';
const [handle, flag] = process.argv.slice(2), TYPE = 'com.lopecode.session', COL = 'com.lopecode.session';
const j = async (u, o) => { const r = await fetch(u, o); if (!r.ok) throw new Error(u + ' ' + r.status + ' ' + (await r.text()).slice(0, 300)); return r.json(); };
const b64 = b => Buffer.from(b).toString('base64url'), sha = s => crypto.createHash('sha256').update(s).digest();
const {did} = await j('https://public.api.bsky.app/xrpc/com.atproto.identity.resolveHandle?handle=' + handle);
const doc = await j(did.startsWith('did:web:') ? `https://${ did.slice(8) }/.well-known/did.json` : 'https://plc.directory/' + did);
const pds = doc.service.find(s => s.id.endsWith('#atproto_pds')).serviceEndpoint;
const issuer = (await j(pds + '/.well-known/oauth-protected-resource')).authorization_servers[0];
const as = await j(issuer + '/.well-known/oauth-authorization-server');
const scope = `atproto blob:*/* space:${ TYPE }?collection=${ COL }&action=read&action=create&action=update&action=delete&manage=create&manage=delete`;
const PORT = 8765, redirect = `http://127.0.0.1:${ PORT }/callback`;
const ONCE = 'atproto repo:com.lopecode.module?action=create'; // what a publish asks for, beside the session's own sign-in
const client = 'http://localhost?' + new URLSearchParams({ redirect_uri: redirect, scope: scope + ONCE.slice(7) });
const {privateKey, publicKey} = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
const {kty, crv, x, y} = publicKey.export({ format: 'jwk' }); const nonces = {};
const dpop = async (method, url, init = {}, token) => {
  const u = new URL(url), htu = u.origin + u.pathname;
  for (let i = 0; ; i++) {
    const head = b64(JSON.stringify({ typ: 'dpop+jwt', alg: 'ES256', jwk: { kty, crv, x, y } }));
    const body = b64(JSON.stringify({ jti: b64(crypto.randomBytes(16)), htm: method, htu, iat: Math.floor(Date.now() / 1000), ...nonces[u.origin] && { nonce: nonces[u.origin] }, ...token && { ath: b64(sha(token)) } }));
    const sig = b64(crypto.sign('sha256', Buffer.from(head + '.' + body), { key: privateKey, dsaEncoding: 'ieee-p1363' }));
    const r = await fetch(url, { ...init, method, headers: { ...init.headers, DPoP: `${ head }.${ body }.${ sig }`, ...token && { authorization: 'DPoP ' + token } } });
    const n = r.headers.get('dpop-nonce'), fresh = n && n !== nonces[u.origin]; if (n) nonces[u.origin] = n;
    if (i === 0 && fresh && (r.status === 400 || r.status === 401) && /nonce/.test(await r.clone().text())) continue;
    return r;
  }
};
const form = o => ({ headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(o).toString() });
const signIn = async (scope) => {
  const verifier = b64(crypto.randomBytes(48)), state = b64(crypto.randomBytes(24));
  const par = await dpop('POST', as.pushed_authorization_request_endpoint, form({ response_type: 'code', client_id: client, redirect_uri: redirect, scope, state, code_challenge: b64(sha(verifier)), code_challenge_method: 'S256', login_hint: handle }));
  const parText = await par.text(); console.log('pds', pds, '\nrequest for', scope, '\nauth server', par.status, par.ok ? 'accepted' : parText);
  if (!par.ok || flag === '--par') process.exit(par.ok ? 0 : 1);
  const page = as.authorization_endpoint + '?' + new URLSearchParams({ client_id: client, request_uri: JSON.parse(parText).request_uri });
  console.log('\nOPEN ' + page + '\n');
  if (process.platform === 'darwin') (await import('node:child_process')).spawn('open', [page], { stdio: 'ignore' }).on('error', () => {});
  const params = await new Promise((ok, no) => {
    const s = http.createServer((q, r) => { const u = new URL(q.url, redirect); if (u.pathname !== '/callback') return r.writeHead(404).end();
      r.setHeader('connection', 'close'); r.end('Done. You can close this tab.'); s.close(); ok(u.searchParams); }).listen(PORT, '127.0.0.1');
    setTimeout(() => no(new Error('no sign-in within 9 minutes')), 540000).unref(); });
  if (params.get('error')) throw new Error(params.get('error') + ': ' + params.get('error_description'));
  if (params.get('state') !== state || params.get('iss') !== as.issuer) throw new Error('state or issuer mismatch');
  const tok = await dpop('POST', as.token_endpoint, form({ grant_type: 'authorization_code', code: params.get('code'), code_verifier: verifier, client_id: client, redirect_uri: redirect }));
  if (!tok.ok) throw new Error('token ' + await tok.text());
  const t = await tok.json(); if (t.sub !== did) throw new Error('signed in as another account'); console.log('granted', t.scope);
  return t;
};
const revoke = async (t) => { if (as.revocation_endpoint) console.log('token revoked', (await dpop('POST', as.revocation_endpoint, form({ token: t.refresh_token || t.access_token, client_id: client }))).status); };
const t = await signIn(scope);
const call = async (method, nsid, o = {}, raw) => {
  const url = `${ pds }/xrpc/${ nsid }` + (method === 'GET' ? '?' + new URLSearchParams(o) : ''), t0 = performance.now();
  const r = await dpop(method, url, method === 'GET' ? {} : raw ? { headers: { 'content-type': raw }, body: o } : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(o) }, t.access_token);
  return { ok: r.ok, status: r.status, ms: Math.round(performance.now() - t0), body: Buffer.from(await r.arrayBuffer()) }; };
const say = (what, r) => { console.log(what.padEnd(34), r.status, (r.ms ?? '') + ' ms', r.ok ? '' : r.body.toString().slice(0, 250)); return r; };
const skey = 'test-' + Date.now().toString(36), space = `at:space/${ did }/${ TYPE }/${ skey }`, at = { space, repo: did, collection: COL, rkey: 'self' };
let made = false;
try {
  const c = say('create the space', await call('POST', 'com.atproto.space.createSpace', { spaceType: TYPE, skey, policy: { $type: 'com.atproto.personalspace.policy' } }));
  made = c.ok; if (!c.ok) throw new Error('no space');
  if (JSON.parse(c.body).space !== space) throw new Error('space is ' + c.body);
  const bytes = crypto.randomBytes(2_600_000);
  const up = say('upload a 2.6 MB blob', await call('POST', 'com.atproto.repo.uploadBlob', bytes, 'application/octet-stream'));
  const blob = up.ok ? JSON.parse(up.body).blob : null, cid = blob?.ref?.$link;
  const record = n => ({ $type: COL, title: 'test draft', n, ...blob && { files: [{ id: 'test', blob }] }, createdAt: new Date().toISOString() });
  say('save', await call('POST', 'com.atproto.space.putRecord', { ...at, record: record(1), validate: false }));
  say('save again', await call('POST', 'com.atproto.space.putRecord', { ...at, record: record(2), validate: false }));
  { const p = say('save, for its cid', await call('POST', 'com.atproto.space.putRecord', { ...at, record: record(2), validate: false })), q = await call('GET', 'com.atproto.space.getRecord', at);
    console.log('   the save names the cid a read gives:', JSON.parse(p.body).cid, JSON.parse(p.body).cid === JSON.parse(q.body).cid); }
  const g = say('reopen', await call('GET', 'com.atproto.space.getRecord', at)); if (g.ok) console.log('   read back n =', JSON.parse(g.body).value.n);
  if (cid) { const b = say('read the blob', await call('GET', 'com.atproto.space.getBlob', { space, repo: did, cid })); console.log('   same bytes', bytes.equals(b.body)); }
  say('save a second session', await call('POST', 'com.atproto.space.putRecord', { ...at, rkey: 'second', record: record(1), validate: false }));
  const l = say('list sessions (records)', await call('GET', 'com.atproto.space.listRecords', { space, repo: did, collection: COL })); console.log('  ', l.body.toString().slice(0, 300));
  if (l.ok) console.log('   rows', JSON.parse(l.body).records.map(r => [r.uri, r.cid, Object.keys(r)]));
  say('delete one session', await call('POST', 'com.atproto.space.deleteRecord', { ...at, rkey: 'second' }));
  say('read the deleted session', await call('GET', 'com.atproto.space.getRecord', { ...at, rkey: 'second' }));
  const s = say('list my spaces', await call('GET', 'com.atproto.space.listSpaces', { spaceType: TYPE, spaceDid: did })); console.log('  ', s.body.toString().slice(0, 300));
  // without spaceDid the target is every authority, which this scope does not cover: 403 on 2026-12-13
  say('list spaces, no spaceDid', await call('GET', 'com.atproto.space.listSpaces', { spaceType: TYPE }));
  const anon = async (nsid, o) => { const r = await fetch(`${ pds }/xrpc/${ nsid }?` + new URLSearchParams(o)); return { ok: r.ok, status: r.status, body: Buffer.from(await r.arrayBuffer()) }; };
  say('STRANGER reads the record', await anon('com.atproto.space.getRecord', at));
  if (cid) { say('STRANGER reads the blob (space)', await anon('com.atproto.space.getBlob', { space, repo: did, cid })); say('STRANGER reads the blob (public)', await anon('com.atproto.sync.getBlob', { did, cid })); }
  console.log('listed in the public repo:', JSON.parse((await anon('com.atproto.repo.describeRepo', { repo: did })).body).collections.includes(COL));
  say('draft token touches a bundle', await call('POST', 'com.atproto.repo.deleteRecord', { repo: did, collection: 'com.lopecode.bundle', rkey: 'no-such-record-draft-test' }));
  console.log('\nA second sign-in: the one-time permission a publish asks for. Nothing is written with it.');
  const once = await signIn(ONCE);
  say('after it, the first one saves', await call('POST', 'com.atproto.space.putRecord', { ...at, record: record(3), validate: false }));
  await revoke(once);
  say('after its end, the first one saves', await call('POST', 'com.atproto.space.putRecord', { ...at, record: record(4), validate: false }));
} finally {
  if (made) { say('delete the space', await call('POST', 'com.atproto.space.deleteSpace', { space })); say('reopen after delete', await call('GET', 'com.atproto.space.getRecord', at)); }
  await revoke(t);
}
process.exit(0);
