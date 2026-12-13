// Does a real authorization server accept a request whose scopes are written differently from the client's declared ones? No sign-in: it stops at the pushed request.
// node tools/session/scope-probe.mjs [handle]
import crypto from 'node:crypto';
const handle = process.argv[2] || 'bsky.app', j = async (u) => (await fetch(u)).json(), b64 = (b) => Buffer.from(b).toString('base64url');
const {did} = await j('https://public.api.bsky.app/xrpc/com.atproto.identity.resolveHandle?handle=' + handle), doc = await j('https://plc.directory/' + did);
const pds = doc.service.find((s) => s.id.endsWith('#atproto_pds')).serviceEndpoint, issuer = (await j(pds + '/.well-known/oauth-protected-resource')).authorization_servers[0], as = await j(issuer + '/.well-known/oauth-authorization-server');
const {privateKey, publicKey} = crypto.generateKeyPairSync('ec', {namedCurve: 'P-256'}), {kty, crv, x, y} = publicKey.export({format: 'jwk'});
let nonce;
const par = async (declared, scope) => {
  const redirect = 'http://127.0.0.1:8765/callback', client = 'http://localhost?' + new URLSearchParams({redirect_uri: redirect, scope: declared}), url = as.pushed_authorization_request_endpoint;
  for (let i = 0; i < 2; i++) {
    const body = b64(JSON.stringify({typ: 'dpop+jwt', alg: 'ES256', jwk: {kty, crv, x, y}})) + '.' + b64(JSON.stringify({jti: b64(crypto.randomBytes(16)), htm: 'POST', htu: url, iat: Math.floor(Date.now() / 1000), ...nonce && {nonce}}));
    const r = await fetch(url, {method: 'POST', headers: {'content-type': 'application/x-www-form-urlencoded', DPoP: body + '.' + b64(crypto.sign('sha256', Buffer.from(body), {key: privateKey, dsaEncoding: 'ieee-p1363'}))},
      body: new URLSearchParams({response_type: 'code', client_id: client, redirect_uri: redirect, scope, state: b64(crypto.randomBytes(16)), code_challenge: b64(crypto.createHash('sha256').update('v').digest()), code_challenge_method: 'S256'})});
    nonce = r.headers.get('dpop-nonce') || nonce;
    const t = await r.text();
    if (r.status !== 201 && /nonce/.test(t) && !i) continue;
    return r.status + ' ' + (r.ok ? 'accepted' : t.slice(0, 220));
  }
};
const space = 'space:com.lopecode.session?collection=com.lopecode.session&action=read&action=create&action=update&action=delete&manage=create&manage=delete';
console.log(issuer);
for (const [name, declared, asked] of [
  ['same', 'atproto repo:com.lopecode.module', 'atproto repo:com.lopecode.module'],
  ['narrower by action', 'atproto repo:com.lopecode.module', 'atproto repo:com.lopecode.module?action=create'],
  ['the session scope', 'atproto blob:*/* ' + space, 'atproto blob:*/* ' + space],
  ['not declared', 'atproto', 'atproto repo:com.lopecode.module'],
]) console.log(name.padEnd(22), await par(declared, asked));
