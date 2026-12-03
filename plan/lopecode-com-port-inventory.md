# Porting lopecode.com into the Cloud Brain: what it does today

Inventory for a spec. Written 2026-12-03 by a Claude Code session in the owner's checkout, from the
`lopecode.com` submodule at `ef6c0ef` (a `git fetch` of its origin failed in the sandbox, so whether
`main` is ahead of that is not known), live GETs of every route listed below on 2026-12-03 18:38 to
18:45 UTC, DNS read by DNS-over-HTTPS, and the cluster's own references read from cb4 the same hour
(`getSource?worker=…&part=reference` for `brain`, `brain-core`, `brain-x-feed`, `-firehose`,
`-static`, `-library`, `-pds`). Nothing was written to lopecode.com, its repo, its zone or the cluster.

Responses captured that hour are in `plan/lopecode-com-port/fixtures-2026-12-03/` (route headers in
`headers.txt`, JSON bodies, the head tags the render Worker injects), for a parity test of the port.

## What was asked

The owner, 2026-12-03:

> I would like us to take over running lopecode.com within the cluster. I think we should do a full
> port and figure out what needs to be done. Do not take down lopecode.com, build a parrallel service
> and we will do the DNS switch last. We probably we will need to build some services. Create an
> inventory of all functionality we need so we can send it up for a spec.

This file is the inventory. It picks no design; the choices it finds are listed under "Decisions for
the owner".

## The constraint that governs the port: the clients cannot be changed

The hosts and paths below are written into things that are already published and cannot be edited:

- **Records on PDSes.** Each `site.standard.publication` has `url: https://did-<method>-<id>.lopecode.com`
  (the owner's is `3mndgo4hhre22`, answered by `/.well-known/site.standard.publication` today). Each
  companion `app.bsky.feed.post` embeds `https://did-….lopecode.com/r/<slug>`.
- **Scraper caches.** og:image of a rendered bundle is `https://images.lopecode.com/<did>/<cid>`
  (`render/src/worker.ts`, the comment above `coverUrl`), frozen in Bluesky's and others' card caches.
- **Notebook files people hold.** 18 notebooks in `lopecode/notebooks` and `lopebooks/notebooks`
  contain `lopecode.com/oauth` and `contrail.lopecode.com` (`grep -l`, 2026-12-03). A downloaded copy of
  any of them calls those hosts forever.
- **Identities bound to a host name**, listed in their own section below.

So the port is wire-compatible on the same names: same hosts, paths, query parameters, status codes,
content types and CORS. A port that serves the right features at different URLs breaks every item
above. Parity is checked against the fixtures.

## What runs today

Five Cloudflare Workers and one zone. The apex Worker owns the wildcard route and forwards by `Host`.

```
lopecode.com, www         -> apex `lopecode`        src/worker.js          (Workers Builds, auto-deploys on push to main)
did-<m>-<id>.lopecode.com -> apex -> `lopecode-render`   render/src/worker.ts  (service binding)
feed.lopecode.com         -> apex -> `lopecode-feed`     feed/src/worker.ts
images.lopecode.com       -> apex -> `lopecode-media`    media/src/worker.ts
contrail.lopecode.com     -> apex -> `lopecode-contrail` contrail/ (@atmo-dev/contrail, D1, cron */1)
any other subdomain       -> apex 404 "Unknown host"
```

`wrangler.jsonc:27` claims `*.lopecode.com/*`; `src/worker.js:195` forwards the three sibling hosts
listed at `:56`, because the wildcard route shadows a Custom Domain on a sibling (comment at
`wrangler.jsonc:18-23`).

## The inventory

Each row is one thing a client can observe. In tables A to C, "Off-domain" says whether the port can be tested before
the switch at a host that is not lopecode.com (see "Testing before the switch" for why some cannot).

### A. Apex (`lopecode.com`, `www.lopecode.com`)

| # | Contract | Today | Measured 2026-12-03 | Off-domain |
|---|---|---|---|---|
| A1 | `GET /` serves the Lopefeed notebook: the bundle `did:plc:j7nm3lrd5h7fm3sfhcv3lhfv`/`lopefeed`, rendered as B1, without the byline pill | `src/worker.js:28,188` (pin `LOPEFEED_RKEY`), header `x-lopecode-byline: off` at `:42` | 200, 2,638,389 B, 1.26 s | yes |
| A2 | `GET /@<handle>` serves the Ledger bundle (`ledger`), URL kept; the notebook reads the handle from `location.pathname` | `src/worker.js:26,29,185` | 200, 2,603,106 B | yes, if the notebook reads its host generically (not checked) |
| A3 | OAuth client metadata `GET /oauth/client.json` | `pages/public/oauth/client.json` | 200, 640 B; body in fixtures | **no**: `client_id` is this URL |
| A4 | `GET /oauth/callback` page: POSTs the auth result to A5, then tries `opener.postMessage` and `BroadcastChannel("lopecode-oauth")` | `pages/public/oauth/callback.html` | 200; `/oauth/callback.html` 307 to `/oauth/callback` | **no**: it is the registered `redirect_uri` |
| A5 | OAuth relay `POST/GET/OPTIONS /oauth/relay/<state>`: state `^[A-Za-z0-9_-]{16,128}$`, JSON only, 8 KiB cap, 300 s TTL, delete on read, CORS `*` | `src/worker.js:79-80,94-146`, stored with the Cache API | OPTIONS 204 with the CORS headers; GET of an unknown state 404. POST not tried (writes) | yes |
| A6 | `GET /oauth/listener.html`, a bridge iframe. No module loads it or checks its origin (the BroadcastChannel path it serves was abandoned, memory `feedback_oauth_popup_bridging`) | `pages/public/oauth/listener.html` | 307 to `/oauth/listener`, which answers 200, 1,915 B | yes |
| A7 | `GET /spec` 302 to `specs/atproto.md` on GitHub | `pages/public/_redirects` | 302 | yes |
| A8 | 404 page for any other path | `pages/public/404.html`, `not_found_handling` | 404, 850 B | yes |
| A9 | `/robots.txt` with Cloudflare's Content Signals text | not in the repo: a zone setting | 200, 2,676 B; copy in fixtures | n/a |

### B. Per-author origins (`did-<method>-<id>.lopecode.com`)

| # | Contract | Today | Measured | Off-domain |
|---|---|---|---|---|
| B1 | `GET /r/<rkey>`: read the author's DID document (`plc.directory` or `did:web`), read the `com.lopecode.bundle` record and every blob from their PDS, build the page with a vendored copy of exporter-3's `lopebook`, serve it at that origin with scripts and no sandbox | `render/src/worker.ts`, `render.mjs`, `exporter-3.js` (132,184 B, hand-copied, not synced) | 200, 2,638,997 B, 1.37 s for `lopefeed` (90 files) | partly: needs a wildcard of hosts (see below) |
| B2 | Head tags added to B1: `og:*`, `twitter:card`, `og:video`, `<link rel="site.standard.document">`, `<link rel="author" href="https://lopecode.com/@<handle>">`, `at:canonical`, `at:author`, `at:me`, `at:alternate`, `at:standard.site:pub` | `render/src/worker.ts:340-380` | present on `/r/lopefeed`; `render-head-tags-lopefeed.txt` | yes |
| B3 | Byline pill "by @handle · bsky" before `</body>`, omitted when the request carries `x-lopecode-byline: off` | `render/src/page.mjs`, `worker.ts:385` | `/r/atproto` and `/r/lopefeed` carry it (`by @larkworthy.bsky.social`, linking `https://lopecode.com/@larkworthy.bsky.social`); apex `/` does not | yes |
| B4 | `?file=<id>`: one file of the bundle, decoded (`text`, `base64`, `base64+gzip`), as an attachment | `worker.ts:254` | `?file=bootconf.json` 200, 262 B | yes |
| B5 | `?download`: the page with `content-disposition: attachment` | `worker.ts:394` | 200 | yes |
| B6 | ETag = record CID (a strong ETag), `If-None-Match` answers 304 | `worker.ts:301` | **no `etag` header on the HTML response**, with `accept-encoding: identity` or gzip, so the 304 path is dead for pages. The same Worker's `?file=` response does carry `etag` (`headers.txt`), and the HTML carries the `cache-control` set in the same change, so the Worker runs this code and the header is lost on `text/html` only. For comparison, `cb4` sends `etag: W/"3832c0ca…"` with `cache-control: no-cache, no-transform` on its HTML page, and both arrive through the `cloudbrain.social` Custom Domain (same account, same plan). The cluster has met this before: `brain-static.js:294` says "workers.dev removes it from a response it may compress (measured 2026-10-06)", and `:302` sends compressed files "with no-transform so workers.dev leaves the ETag on it". So the likely cause is compression, not an HTML rewrite; not tested on this zone | yes |
| B7 | `GET /.well-known/site.standard.publication`: the newest TID-keyed publication whose `url` is this origin, as text | `render/src/publication.mjs` | 200, `at://…/site.standard.publication/3mndgo4hhre22` | **no** for verification: an indexer compares it with the record's `url` |
| B8 | `GET /` serves the Ledger, scoped to the DID read from `location.hostname` | `src/worker.js:205-213` | 200, 2,603,106 B, 2.80 s | partly |
| B9 | Edge caches: record 60 s, blob immutable by CID, publication 300 s, media record 1 day / 300 s miss | `worker.ts` `fetchRecord`, `fetchBlob`, `publicationUriFor`, `mediaRecordFor` | not measured | yes |

### C. Images (`images.lopecode.com`)

| # | Contract | Today | Measured | Off-domain |
|---|---|---|---|---|
| C1 | `GET/HEAD /<did>/<rkey>`: the poster of the `com.lopecode.media` record whose rkey is the poster CID; type from the record, `immutable`, ETag = CID, `nosniff`; any refusal is a bare 404 | `media/src/worker.ts`, `media.mjs` `decideBlob` | 200 `image/png` 347,470 B, ETag present. A bundle `coverImage` CID with no media record: 404 | yes for the bytes; **no** for URLs already in card caches |
| C2 | `GET/HEAD /<did>/<rkey>/video`: the video, 1 day | same | 200 `video/mp4` 716,714 B | same |

Only one `com.lopecode.media` record exists in the owner's repo (`listRecords`, 2026-12-03).

### D. Bundle index (`contrail.lopecode.com`)

[`@atmo-dev/contrail`](https://www.npmjs.com/package/@atmo-dev/contrail), configured in
`contrail/src/contrail.config.ts`: namespace `com.lopecode`, collection `com.lopecode.bundle`, range on
`createdAt`, search on `title`, `notify: true`; cron each minute; D1 `lopecode-contrail`.

| # | Contract | Measured |
|---|---|---|
| D1 | `com.lopecode.bundle.listRecords` with `did`, `search`, `sort` + `order` (a `-field` prefix is silently ignored, `feed/src/worker.ts:72`), `limit`, `cursor`; records carry `uri, cid, did, collection, rkey, time_us, value` | 200; 17 records from 2 DIDs |
| D2 | `com.lopecode.bundle.getRecord?uri=` | 200, 20,196 B |
| D3 | `com.lopecode.getProfile?actor=` (indexes `app.bsky.actor.profile`) | 200, 749 B |
| D4 | `com.lopecode.getOverview`, `com.lopecode.getCursor` | 200; cursor 42 s behind |
| D5 | `com.lopecode.notifyOfUpdate`: a publisher asks for one URI to be indexed now. Called by at-write after a publish (one cell, `_notifyOfUpdate`, embedded in 18 notebooks) | not called (writes) |
| D6 | `com.lopecode.lexicons`, `com.lopecode.authFull`, `GET /` = `{"status":"ok"}` | 200 |

Clients: at-write (D5) and the Lopefeed and Ledger notebooks (D1). Exact parameters: see "What the
clients call".

### E. Bluesky feed generator (`feed.lopecode.com`)

| # | Contract | Today | Measured |
|---|---|---|---|
| E1 | `/.well-known/did.json` for `did:web:feed.lopecode.com`, service `#bsky_fg` | `feed/src/worker.ts:24` | 200, body in fixtures |
| E2 | `app.bsky.feed.describeFeedGenerator` naming `at://did:plc:a5yddar7vebmgjithmy4skj6/app.bsky.feed.generator/lopecode` (record in `trendingnotebooks.bsky.social`'s repo) | `:32` | 200 |
| E3 | `app.bsky.feed.getFeedSkeleton`: D1 (`listRecords`) sorted by `createdAt` desc, each bundle's `bskyPostUri`, bundles without one skipped | `:59-90`, `skeleton.mjs` | 200; `limit=100` gives **1 post**; `limit=3` gives 0 posts and a cursor |

### F. Lexicon authority

Not a Worker. Two TXT records and records in the owner's repo:

```
_lexicon.lopecode.com         TXT "did=did:plc:j7nm3lrd5h7fm3sfhcv3lhfv"
_lexicon.bundle.lopecode.com  TXT "did=did:plc:j7nm3lrd5h7fm3sfhcv3lhfv"
```

Read by DoH 2026-12-03. Publishing is done by lopecode CI (`knowledge/publishing-and-reading-atproto-records.md`,
"Publishing a schema"); `lopecode.com/scripts/publish-lexicons.ts` is the older tool. The port keeps
both TXT records and moves nothing else.

## Identities bound to a host name

Each of these breaks, or has to be re-registered, if its host stops answering as it does now.

| Identity | Bound to | Who else holds it |
|---|---|---|
| OAuth `client_id` `https://lopecode.com/oauth/client.json`, `redirect_uri` `https://lopecode.com/oauth/callback`, its `scope` list | A3, A4 | every PDS auth server the users sign in through; every notebook with at-login |
| `did:web:feed.lopecode.com` | E1 | the `app.bsky.feed.generator` record in `trendingnotebooks`'s repo; Bluesky's AppView |
| `site.standard.publication.url` = each `did-….lopecode.com` | B7 | each author's repo; standard.site indexers |
| `images.lopecode.com/<did>/<cid>` | C1 | card caches |
| `_lexicon` TXT records | F | every lexicon resolver |

## State

| State | Where | Can it be rebuilt | Size 2026-12-03 |
|---|---|---|---|
| Bundle index | D1 `lopecode-contrail` | yes, from the PDSes: the records are the source. But `brain-x-firehose` replays at most 36 h (`maxBehindUs`), so a first fill needs a backfill by DID or by relay `listRepos`, not the firehose | 17 bundles, 2 DIDs; 1 profile (`getOverview` answered 0 profiles at 18:38 UTC and 1 at about 18:45, after this session's `getProfile` call, so a read may index a profile) |
| OAuth relay slots | Cache API, 300 s | nothing to move | — |
| Edge caches | Cache API | nothing to move | — |
| Pins of A1, A2, B8 | constants in `src/worker.js:25-28` | a setting | 4 values |

## Out of the repo: zone and account settings

Three sources: what answers on the wire, the `lopecode.com` README, and the account API (last bullet).
The dashboard was not opened.

- Nameservers `kami` and `louis.ns.cloudflare.com`: the zone is on Cloudflare already. No MX, no apex
  TXT, no CAA.
- A wildcard `*` record answers for any name (`randomxyz.lopecode.com` resolves), proxied. The README
  says `AAAA 100::`.
- Universal SSL for `lopecode.com` and `*.lopecode.com` (README, one-time setup step 1).
- Custom Domains `lopecode.com`, `www.lopecode.com` on the apex Worker (README step 2).
- Browser Integrity Check is on: `User-Agent: Python-urllib/3.12` gets 403 on `/` (2026-12-03). The
  owner turned it off for `cloudbrain.social` on 2026-11-20 and not for this zone.
- Managed `robots.txt` (A9).
- **Read from the account, 2026-12-03 ~19:20 UTC**, with the owner's wrangler OAuth login (refreshed by
  `wrangler whoami`; scopes include `workers_routes (write)` and `zone (read)`):
  - One account, `a3e2af58…`. It holds both zones, `lopecode.com` (`7c34bd0d…`) and `cloudbrain.social`,
    each on the **Free** plan, and the Workers `cb4`, `lopecode`, `lopecode-render`, `-feed`, `-media`,
    `-contrail` (50 scripts in all).
  - Routes on `lopecode.com`: one, `*.lopecode.com/*` → `lopecode`. On `cloudbrain.social`:
    `*.cloudbrain.social/.well-known/atproto-did` → `cb4`.
  - Custom Domains: `lopecode.com`, `www.lopecode.com` → `lopecode`; `contrail.lopecode.com` →
    `lopecode-contrail` ("bound via the CF dashboard after first deploy", `contrail/wrangler.jsonc`; that
    comment says it takes precedence over the wildcard route, the apex's `wrangler.jsonc:18-23` says the
    precedence is unreliable, and the apex forwards the host either way); `cloudbrain.social` → `cb4`.
  - D1 `lopecode-contrail`: 491,520 B.
  - DNS records, zone settings, rulesets, certificate packs and bot settings answered 403
    (`Authentication error` / `Unauthorized`): this login cannot read them. So Browser Integrity Check,
    Email Obfuscation and the rest are known only by what answers on the wire.

## Operations today

- The apex Worker deploys itself through Workers Builds on a push to `main`. The four siblings deploy
  from `.github/workflows/deploy-workers.yml` with the repo secrets `CLOUDFLARE_API_TOKEN` (Workers
  Scripts:Edit) and `CLOUDFLARE_ACCOUNT_ID`. The two pipelines are not ordered: on 2026-08-30 a feed
  fix shipped to apex and render and left `lopecode-feed` on old code (README, "Day-to-day").
- Tests: `npm test` (node:test in render, feed, media), `npm run typecheck`; a network smoke test
  writes `render/tmp/test-render.html`.
- The repo is public. No Worker declares a secret.
- Observability is on for each sibling (`wrangler.jsonc`). The apex has none declared.

## What the cluster has, against each part

From the references read on 2026-12-03. "Reuse" means a running service does the job as it is;
"extend" means it does part of it; "new" means nothing does.

| Part | Nearest cluster service | Fit | What is missing |
|---|---|---|---|
| Host routing for `lopecode.com` and `*.lopecode.com` | the kernel (`brain`): serves the Brain's notebook at `/`, sends a method outside `com.lopecode.brain` to the core as `anonymous`, and paths a service declares (`/static/*`, `/.well-known/atproto-did`) | **new** | The kernel answers `/` with the Brain's own page. Nothing in its reference dispatches by `Host`. The `cloudbrain.social` route and Custom Domain were made by hand with the wrangler token, outside the deployer (memory `project_cloud_brain_pds_handles_cloudbrain_social`) |
| B1 render | `brain-x-library` serves stored notebook HTML at `/library/<name>` | **new** | Library serves bytes it holds, put by a caller. B1 reads someone else's PDS on each request. Library serves a non-owner's notebook with `Content-Security-Policy: sandbox allow-scripts …`, which removes the origin; B1 needs an origin per author |
| Origin isolation | — | **new requirement** | A page at `did-….lopecode.com` runs an untrusted author's scripts. It must not reach the reader's Brain session. The library reference says a notebook "served from `/library` runs on the address of the Brain. The cells call the Brain as the person who is signed in". The port must not serve rendered bundles on the Brain's host |
| C images | `brain-x-blob` (bytes by CID in PDS shapes), `brain-x-pds` | extend or new | Both serve bytes held by the Brain. C serves bytes from the author's PDS after a record check |
| D index (owner, 2026-12-03: a new index, not Contrail) | `brain-x-firehose` (Jetstream each minute, filter by collection, delivers to a target method) | extend | An entry `collections: ["com.lopecode.bundle"]` can feed a new indexer. The index itself, the `com.lopecode.bundle.*` and `com.lopecode.get*` query methods, `notifyOfUpdate`, and a backfill are new. Firehose `put` is the owner's own session only |
| E feed | `brain-x-feed` | extend | It is filled by `feed.add`, not derived from an index. `getFeedSkeleton` answers only the URI `feed.publish` recorded, and `feed.publish` writes the generator record through `brain-x-bluesky` into the Brain's own account. The live record is in `trendingnotebooks`'s repo and names `did:web:feed.lopecode.com`. Adopting an existing record, and a `did:web` for a host other than the Brain's, are not in its reference. Its own text: "Untested: the write of a record to a real account, and a call from the Bluesky app to this service" |
| A3–A6 OAuth | the kernel has its own OAuth server for MCP connectors | **new** | Different job: A3–A6 make lopecode.com a *client* of the users' PDSes. Static files plus the relay |
| A1, A2, A7–A9 | `brain-x-static` for files | extend | Static files serve under `/static/<path>`, not at the root of another host |
| Deploy | the deployer, `cloud-brain-dev` patches | extend | The deployer mints Worker tokens. It does not make routes or Custom Domains (both were hand-made for `cloudbrain.social`). A new Cloudflare permission is the owner's (rule in `knowledge/working-with-cloud-brain-remote-lopecode-cluster.md`, "Standing rules"); he granted this one in principle on 2026-12-03 ("Decisions for the owner") |
| Cost of anonymous reads | the core charges a priced method to the caller's account; `anonymous` has none and gets 402 | **decision** | Every request to lopecode.com is anonymous. A render of `lopefeed` reads 90 blobs. If the port goes through the core, its methods must be unpriced, or someone pays |

## Defects in today's service, found while measuring

A port that copies behaviour copies these. Each needs a decision: fix, keep, or drop.

1. **B6, no ETag on pages in production.** `render/src/worker.ts:301` sets it; live HTML responses have
   none, while `?file=` responses from the same Worker do (`headers.txt`). `specs/atproto.md` step 16a marks ETag/304 done on 2026-05-05.
2. **Flat redirect `lopecode.com/r/<did>/<rkey>` was specified and not built.** `specs/atproto.md`
   v1 plan item 2. Live: 307 to the URL-encoded path, then 404.
3. **The feed shows one post.** E3 with `limit=100`. The cause is in the design: only bundles with a
   companion post appear, and Share to Bluesky is opt-in (`specs/atproto.md` step 14).
4. **The relay uses the Cache API, which is per data centre.** The callback's POST and the notebook's
   GET can reach different Cloudflare locations. Not observed to fail (the owner's sign-in worked on
   2026-12-03); not tested across locations. A port with a
   global store (a Durable Object row) removes the question.
5. **The render Worker's exporter-3 is a hand-copied snapshot** (memory
   `project_atproto_stdsite_already_built`, 7c). The cluster deploys modules from the notebook corpus,
   so a port can import the canonical one.
6. **Browser Integrity Check refuses scripted clients** on the apex (403 to `Python-urllib`).
7. **The Ledger links to `https://lopecode.com/atproto`**, which answers 404.

## Testing before the switch

Everything in A (but A3 and A4), C, D and E can run at a staging host and be compared with the fixtures. B cannot
fully: it needs one origin per author, and the test of B7 is that the origin equals the record's `url`.

| Option | What it gives | Cost |
|---|---|---|
| A route for one test host in the lopecode.com zone (`next.lopecode.com/*`) to the cluster. Workers routes take the most specific pattern | A–E on a real lopecode.com name, live beside the old service | the zone is in the cluster's account (owner, 2026-12-03), so the deployer can make this route once it has the permission |
| A wildcard under a staging name (`*.next.lopecode.com`) | B with an origin per author | Universal SSL covers one level of wildcard; a second level needs an Advanced Certificate (paid). Not checked on this account |
| Per-author test hosts at one level (`did-plc-…--next.lopecode.com`) | B, origins kept apart | the render code must parse a second host shape; B7 cannot pass, since `url` names the real host |
| `cloudbrain.social` subdomains | — | refused: the owner ruled names under it are handles only (memory above, 2026-11-19) |

B7 and the OAuth identities can only be proved on the real names, at the switch.

## The switch

The zone is already on Cloudflare (nameservers above), and the owner said on 2026-12-03 that it is in
the same Cloudflare account as cb4 (his words: "lopecode.com is in same zone"); the account read below
shows both zones and `cb4` in one account.
So "the DNS switch" is not a nameserver change. It is four objects, read from the account on
2026-12-03: the route `*.lopecode.com/*` and the Custom Domains `lopecode.com`, `www.lopecode.com` and
`contrail.lopecode.com`, moved from the `lopecode` and `lopecode-contrail` Workers to `cb4`, by the
deployer (the owner's answer "Routes and Custom Domains" under "Decisions for the owner"). Moving them back is the rollback. Not yet done or timed. The deployer today has
no code for either object (`cloud-brain-dev/deploy/@tomlarkworthy/cloudflare-iac.js` has no route or
domain call), and the tokens it mints cannot carry a zone permission: `brain-deployer.js:1102` takes only a
permission group whose scopes include `com.cloudflare.api.account` and throws otherwise, and `:1107`
grants it on the account resource. Workers Routes is, by this session's understanding (not checked), a
zone-scoped group, so the mint itself must change.

Before the route moves, the old repo's two deploy paths must be stopped: Workers Builds deploys the apex
`lopecode` on every push to `main` with `routes: [*.lopecode.com/*]` (`lopecode.com/wrangler.jsonc:26-28`),
and `deploy-workers.yml` deploys the siblings. Whether wrangler then fails on a route another Worker holds
or takes it back was not checked; disconnect Workers Builds and disable the workflow first.

The `_lexicon` TXT records stay as they are.

## Decisions for the owner

Answered by the owner on 2026-12-03:

- **Account:** the zone is in cb4's Cloudflare account ("lopecode.com is in same zone").
- **Routes and Custom Domains:** "we need CloudBrain to manage the routes and custom domains". So the
  deployer gains the permission to make, move and delete Workers routes and Custom Domains, and the
  hand-made `cloudbrain.social` route and Custom Domain become ones it manages. A new Cloudflare
  permission is the owner's to grant; this answer is that grant in principle. Its scope (which zones,
  which operations, DNS records or not) is for the spec.
- **Index:** "We can rebuild new indexes." The port does not run `@atmo-dev/contrail` or copy its D1;
  it builds a new index (on `brain-x-firehose` plus a backfill), and keeps the Contrail query methods
  in "What the clients call" wire-compatible on `contrail.lopecode.com`.

Researched by this session on 2026-12-03 at the owner's word ("you have cloudflare access, jsut do
your research"). Each is a recommendation with its evidence; none is decided.

1. **Through the kernel and core, not a front Worker beside them.** Evidence: a free anonymous call
   through kernel, core and a service costs 4 ms p50 over a bare Worker (13.6 against 9.5 ms,
   `tools/cloud-brain/rpc-performance.md`, finding 2); the core already takes paths with rules and
   prices (`/static/*`, `/.well-known/atproto-did`) and logs one line a call with the User-Agent kind of
   an anonymous caller; and "All access control is CEL rules on methods. There is none anywhere else"
   is a standing rule. Every lopecode.com method and path is declared `anonymous`, unpriced. What it
   needs: a host table in the kernel, so a request for `lopecode.com`, `*.lopecode.com` or a listed
   sibling host goes to the core as that host's paths, and the kernel serves none of its own page,
   sign-in, `/auth/*`, `/oauth/*` or `/mcp` on those hosts. Isolation then holds without a sandbox:
   sessions live in the Brain origin's `localStorage` (`brain_session`) and the kernel reads no cookie
   (kernel reference, "Sessions", "Other origins"), so a page on `did-….lopecode.com` cannot reach one,
   and each author's subdomain is its own origin. Cost of the alternative: a Worker on its own route
   has no rule, price or log line from the core, which is the rule above broken.
2. **Keep `did:web:feed.lopecode.com` and the `trendingnotebooks` record.** The record names a
   `did:web`, not a host the Brain must write, so it stays valid if `feed.lopecode.com` answers
   `/.well-known/did.json` and the two `app.bsky.feed.*` methods as today. Dropping it would leave a
   record the Brain cannot delete (the account is not one `brain-x-bluesky` holds) showing as offline.
   The stakes are small: Bluesky's `getFeedGenerator` gives `likeCount: 0`, `isOnline: true`,
   `isValid: true`, and the account has 55 followers (public API, 2026-12-03). What it needs in
   `brain-x-feed`: a way for the owner to record an existing generator URI as published without
   writing it, a `did:web` for a host other than the Brain's, and a filler that `feed.add`s each new
   bundle's `bskyPostUri` from the new index.
3. **Defects.** Fix 1 (ETag: send a weak ETag with `cache-control: no-transform`, the pair that reaches
   clients through `cb4`'s Custom Domain and that `brain-static.js:302` uses for the same reason; to be
   confirmed on a lopecode.com test host), 4 (relay in a Durable Object row), 5 (import the canonical exporter-3; the cluster deploys
   from the corpus) and 7 (Ledger link). Drop 2 (the flat redirect: no client in the corpus calls it,
   per "What the clients call"). Leave 3 to the publishing design (it is the opt-in Share to Bluesky,
   not a fault of the service). 6 is decision 4.
4. **Browser Integrity Check off; managed `robots.txt` as it is.** BIC refuses scripted readers
   (403 to `Python-urllib`), and the owner turned it off for `cloudbrain.social` for that reason on
   2026-11-20. `robots.txt` is a zone setting the port does not touch. Both are dashboard toggles this
   login cannot read or change, so both stay the owner's act.
5. **Rollback: keep the five Workers until the port is measured on the real names, then delete them
   and archive the repo.** Measured means: the fixture parity test passes against `lopecode.com` after
   the switch, one OAuth sign-in completes through the new relay, the feed is opened in the Bluesky app and
   its `getFeedSkeleton` fetch shows as a line in the core's log (with 0 likes, nobody else may open it), and a publish's `notifyOfUpdate` lands in the new
   index. Baseline on the old service: the owner reported on 2026-12-03 that the feed opens in the
   Bluesky app and an OAuth sign-in completes ("no they work today"); which notebook and origin he
   signed in from was not recorded. No calendar wait (memory `feedback_no_calendar_timers_in_the_factory`). Then revoke the
   repo's `CLOUDFLARE_API_TOKEN`.

## What the clients call

Read from the module source in the notebook HTML by a sub-agent on 2026-12-03, two of its claims
checked by hand (`_notifyOfUpdate` at `lopecode/notebooks/atproto.html:4786`; no `event.origin` check in
that file). The code is the same in every notebook that embeds a module.

| Module, cell | Request | Reads | If it fails |
|---|---|---|---|
| `at-login`, OAuth login | `GET https://lopecode.com/oauth/relay/<state>` every 1,500 ms up to 5 min; `state` is 32 base64url characters | 200 JSON `{code, state, iss?, error?, error_description?}`; 404 = keep polling; checks `state` and `iss` | OAuth sign-in fails. App-password sign-in does not use lopecode.com |
| `at-login` | sends `client_id` `https://lopecode.com/oauth/client.json` and `redirect_uri` `https://lopecode.com/oauth/callback` to the user's PDS; the PDS fetches `client.json` | — | `invalid_client`, or `invalid_scope` when a requested scope is not in `client.json` |
| `at-write`, `_notifyOfUpdate` | `POST https://contrail.lopecode.com/xrpc/com.lopecode.notifyOfUpdate`, body `{"uri": "at://…/com.lopecode.bundle/<rkey>"}` | status only | ignored; the index catches up on its next cron |
| `lopefeed`, `_feedFirstPage`, `_loadMorePage` | `GET …/com.lopecode.bundle.listRecords?limit=50[&cursor=]`, no sort | `records[].{uri, cid, value.createdAt, title, description, files[].{id, blob.size, blob.mimeType}, bskyPostUri}`, `cursor` | the feed shows an error |
| `ledger`, `_bundles` | `GET …/com.lopecode.bundle.listRecords?did=<did>&limit=100`; refetches 800 ms after a delete because the index is not read-after-write | as above, plus `stdDocUri`; sorts by `createdAt` itself | the Ledger shows an error |
| `lopefeed`, `ledger`, `at-write` fork box | links and a lazy `<iframe>` to `https://did-….lopecode.com/r/<rkey>` | — | — |
| `ledger` | links to `https://lopecode.com/` and `https://lopecode.com/atproto` | — | `/atproto` answers 404 today |

What modules write that names these hosts:

- `at-write` writes `url: https://did-<did with : as ->.lopecode.com` into `site.standard.publication`,
  `path: /r/<rkey>` into `site.standard.document`, and `https://did-….lopecode.com/r/<rkey>` into the
  companion post's `embed.external.uri`. `tools/atproto-publish.ts:422,460` builds the same URLs in CI.
- `at-write` `_mediaProxy` puts `https://images.lopecode.com/<did>/<poster cid>[/video]` into the
  notebook's `og:image` and `og:video`, which export carries into every saved copy, and parses that
  URL back into a `getRecord` on republish.
- `robocoop-4-engine`, `robocoop-5-engine` and `claude-code-browser` send `HTTP-Referer:
  https://lopecode.com` to OpenRouter. That is attribution, not a call to lopecode.com; it needs nothing.

Nothing in the corpus calls `feed.lopecode.com`; its only client is Bluesky's AppView. Nothing fetches
`images.lopecode.com` from a notebook; its clients are card scrapers and browsers.

## Not verified

- Why the ETag is missing on `text/html` only (B6). First candidate: Cloudflare removing it from a
  response it may compress (`brain-static.js:294`); second: a zone feature that rewrites HTML. The
  zone settings were not read. Whether every Worker runs `ef6c0ef` was not checked.
- Zone settings: this login answers 403 for DNS records, settings, rulesets, certificate packs and bot
  settings (2026-12-03). The zone is Free; the Workers plan of the account was not read. Worker CPU
  limits for B1 (a render reads ~90 blobs and writes ~2.6 MB) were not measured.
- What permission moving a Workers Custom Domain needs (the API is per account, the hostname is in a
  zone).
- Whether a second-level wildcard certificate (`*.next.lopecode.com`) can be had on this Free zone, and
  at what price; `ssl_certs (write)` is in the login's scopes but certificate packs answer 403.
- Whether the Ledger notebook (A2, B8) works on a host other than lopecode.com.
