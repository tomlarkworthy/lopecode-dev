---
scope: [local-development]
topics: atproto; Bluesky; PDS; DID; handle; lexicon; com.lopecode.bundle; com.lopecode.module; com.atproto.lexicon.schema; _lexicon DNS; at-write; atproto-publish.ts; atproto-publish-lexicons.ts; site.standard; Jetstream; private records; permissioned data; spaces; com.atproto.space; brain-x-pds; brain-x-library; brain-x-bluesky; brain-x-feed; brain-x-delve; cloudbrain.social
triggers:
  - "^(Edit|Write|MultiEdit) .*(lopecode/lexicons/|tools/atproto-publish|at-write|at-login|atproto-login|tools/session/)"
---

# Publishing and reading atproto records

Collected 2026-11-07 from `specs/atproto.md`, at-write's own prose (`@tomlarkworthy/at-write` in
`lopecode/notebooks/atproto.html`), six memory entries, the Cloud Brain service guides, and a session
that published `com.lopecode.module`. Each live value below was read that day unless it carries
another date. The design and its history are `specs/atproto.md`; this page is how things are now and
what goes wrong.

## Identities

| Who | DID | Handle | PDS |
|---|---|---|---|
| The owner; lexicon authority of `lopecode.com` | `did:plc:j7nm3lrd5h7fm3sfhcv3lhfv` | `larkworthy.bsky.social` | `https://earthstar.us-east.host.bsky.network` |
| The feed curator (`app.bsky.feed.generator/lopecode`) | `did:plc:a5yddar7vebmgjithmy4skj6` | `trendingnotebooks.bsky.social` | `https://poisonpie.us-west.host.bsky.network` |
| Cloud Brain's cluster identity; holds the module records (brain-x-library) | `did:plc:4gi7shchl6byhpebkv5qt53d` | `root.cloudbrain.social` | `https://cloudbrain.social` (brain-x-pds; plc.directory, 2026-12-12) |

Read the PDS from the DID document (`https://plc.directory/<did>`), never guess it: the owner's is
earthstar, not amanita (`project_atproto_ci_publish` memory, 2026-08-25). An older memory gave the
owner's handle as `tomlarkworthy.bsky.social`; plc.directory answers `larkworthy.bsky.social`.

## Lexicons

**Resolution.** A schema is a `com.atproto.lexicon.schema` record whose rkey is the NSID, in the repo
of the DID that the TXT record `_lexicon.<authority>` names. The authority is the NSID without its last
segment, reversed: `com.lopecode.module` → `lopecode.com`, but `com.lopecode.bundle.version` →
`bundle.lopecode.com`. A three-part name and a four-part name under one prefix need two TXT records.

```
_lexicon.lopecode.com         TXT "did=did:plc:j7nm3lrd5h7fm3sfhcv3lhfv"
_lexicon.bundle.lopecode.com  TXT "did=did:plc:j7nm3lrd5h7fm3sfhcv3lhfv"     added by the owner 2026-11-07

com.atproto.lexicon.schema/com.lopecode.bundle           bafyreihby6h3hcdbdilecpi4byzj6czp6gyfidfcxdaqvufltvy2ysf2w4
com.atproto.lexicon.schema/com.lopecode.bundle.version   bafyreialwki4cwvprrdf724ab5fpfg337avdcrhfmgtazhtmgk6wdyqqzm
com.atproto.lexicon.schema/com.lopecode.module           bafyreia7zhspr4w3clpmkeloevx3l72lwn4ju2qzwg35duwx5zcqy6awla   created 2026-11-07 21:45 UTC by CI
```

Until 2026-11-07 neither bundle schema resolved (no `_lexicon.bundle.lopecode.com`; a memory said so on
2026-05-20), so validators such as atproto-browser showed "record not validated" for records that
published and read fine.

**Not schema'd.** `com.lopecode.media` (1 record in the owner's repo) is live and has no schema record;
at-write's prose describes it ("Posters and video"). `com.lopecode.bundle.crossRef` (4 records) is
retired: at-write's `adoptLegacyCrossRefs()` moves what they hold onto the bundle and deletes them. Do
not write a schema for it.

**Publishing a schema.** The files are `lopecode/lexicons/<nsid>.json`, the lexicon document without
`$type`. A push to lopecode `main` that changes one runs the last step of
`.github/workflows/atproto-publish.yml`, which runs `tools/atproto-publish-lexicons.ts` with the repo's
`ATPROTO_IDENTIFIER` / `ATPROTO_APP_PASSWORD` (the owner's app password). To publish a file no push
changed (one skipped before its `_lexicon` TXT record existed, or a push the workflow skipped: a
first push, or over 300 changed files), dispatch the workflow by hand with
`notebooks: lexicons/<nsid>.json`. There is no other way here that has his credentials: before this, a session concluded that the schema needed his login and that no
tool existed, while the workflow and the secrets were already in the repo. Dry run, no credentials:

```
bun tools/atproto-publish-lexicons.ts --publisher lopecode/notebooks/atproto.html --dry-run lopecode/lexicons/*.json
```

It refuses a session whose DID is not the one DNS names, prints `no-change` for an equal record, writes
a changed one under `swapRecord`, and skips with `::warning::` a file whose `_lexicon` record is missing.
The workflow checks out lopecode-dev `main` for its tools, so a tool change lands there first.

**Designing a published schema.** The owner, 2026-11-07: "schema are hard to change". Published:
`com.lopecode.module` without `by` (the repo's DID already says who wrote a record) and with
`fileEntry.encoding` a plain string, not an enum. A lexicon object takes undeclared fields and a plain
string takes any value, so brain-x-pds's stricter copy (requires `by`, enum `text`/`base64`) writes
records that validate against the published one. Publish the looser schema; validate tighter at the
writer.

## Publishing a notebook

at-write is the publisher; its prose, "What one publish writes", is the reference. In short (read
2026-11-07):

| record | rkey |
|---|---|
| `com.lopecode.media` | the poster blob's CID |
| `site.standard.publication` | TID, once per author |
| `site.standard.document` | TID; `putRecord` at the bundle's `stdDocUri` on republish |
| `app.bsky.feed.post` | TID, only when Share to Bluesky is ticked |
| `com.lopecode.bundle` | `slugifyTitle(title)`, written last |
| `com.lopecode.bundle.version` | `{bundleRkey}--{TID}`, a snapshot of the bundle about to be overwritten |

- **TID where the lexicon says `key: tid`.** `app.bsky.feed.post` refused a slug (`400 InvalidRequest:
  Invalid TID string`, 2026-05-05). `site.standard.*` were slug/`self` until 2026-06-02, when a
  comparison with a working standard.site publisher showed a validating appview ignores them; both are
  TID since, and the bundle keeps their URIs (`stdDocUri`, `bskyPostUri`).
- **From CI.** A notebook's sidecar `.json` declares `publish.atproto: { did, rkey, title?, auto }`;
  `tools/atproto-publish.ts`, run by the same workflow in both content repos, republishes it on a push.
  The rkey is declared, never derived from the title: deriving it from the titles of 2026-08-25 would
  have orphaned 9 of 10 live bundles. The tool runs at-write's cells headlessly (`notebook-import.ts`)
  and adds only CI policy. CI writes no `app.bsky.feed.post`.
- **CI does not replace a bundle published from somewhere else** (written 2026-12-14). `atproto-publish.ts` compares the live
  bundle's files, title and description with the last 60 commits of the notebook and its sidecar. If none matches, the
  notebook fails and nothing of it is written. To go on: bring what the live bundle holds into the notebook, then set
  `publish.atproto.base` to the cid the error names. A cover changed alone on the web is not noticed, and an `og:image` in git
  replaces it. A renamed notebook stops too, because the search does not follow renames.
  On 2026-12-14, 19 of the 205 declared bundles were live, and all 19 matched the newest commit; a first version that looked only at commits
  of the `.html` refused 8 of them, whose titles were declared later in the `.json` alone. A refusal in CI can take minutes
  (61 versions read in 198 s from a shallow clone), a match takes seconds.
- **CI does not replace a version put back on the web after git's.** When the live bundle is in an older commit, and a newer commit made
  before the live version was written holds one of the kept versions (`com.lopecode.bundle.version`), somebody accepted the older version
  again. The notebook fails, and the error names both commits and the two ways on: run the copy job with
  `-f all=true`, or set `publish.atproto.base` to the live cid to publish over it. The copy job can bring the live version in only while git's newest notebook is one that was live: take a later
  change out first. A version reverted in git after it went live is published as before. A revert committed in the minutes before the version
  it takes back went live is refused too; set `base` there. `whereLive` in `atproto-publish.ts` is the rule.
- **The same question is asked before the commit**, by the `lope-atproto-live` hook in both content repos:
  `atproto-publish.ts --check-live --publisher lopecode/notebooks/atproto.html <notebook.html>`. It needs no credentials. The file being
  committed counts as a version too, so a commit that brings the live bundle into git passes. A server that cannot be reached is a warning,
  and a lopecode-dev checkout whose `atproto-publish.ts` has no `--check-live` skips the hook; CI asks again in both cases. 1.5 s for
  `ledger` and `lopefeed` (2026-12-14). A refusal has been seen only on the fake server of `tests/tools/atproto-publish.test.ts`.
- **The bundle's write is conditional** in at-write's `publishBundleVersion`: it reads the repo's commit, checks the bundle is
  still the one read before, and sends `applyWrites` with `swapCommit`. `swapCommit` covers the whole repo, so `InvalidSwap` is
  any other write to it, and it looks again, up to 5 times; a moved bundle is `BundleMoved`. Tested on fake servers and read in
  the PDS source (`applyWrites.ts`); a refusal by a real PDS has not been seen. The standard.site records (and, from the
  widget, the poster and a shared post) are written before the bundle, so a `BundleMoved` at that last moment leaves them.
- **Blobs** are CID v1 raw + sha-256 and dedupe per repo, across bundles: a republish uploaded 0 of 84
  blocks because another notebook's run had uploaded the 2 changed ones (lopebooks run 32820057761).

## A live version copied back into git

atproto is the master copy and git the backup (the owner, 2026-12-19). That holds for the pages lopecode.com serves itself too: the
Lopefeed, the Ledger and the broker, which is the page at id.lopecode.com (the owner, 2027-01-01). A draft accepted at
`https://id.lopecode.com/?accept=<draft at-uri>&cid=<draft cid>`, or a page published from a browser, is live before git has it.
`.github/workflows/atproto-pull.yml` in lopebooks and lopecode copies it in, at 23 minutes past each hour, with `tools/atproto-pull.ts`.
GitHub starts it late: the last 12 scheduled runs in `lopecode`, read on 2027-01-01, were 5.4 to 9.1 hours apart.
The tool's header is the reference for what it writes and what it holds back. The design is `plan/specs/accept-draft-on-atproto.html`.

```
gh workflow run atproto-pull.yml -R tomlarkworthy/lopebooks                 # now; add -f all=true to look at every notebook again
bun tools/atproto-pull.ts --repo-root lopebooks --publisher lopecode/notebooks/atproto.html --dry-run     # 1.5 s, no credential
```

Run on 2026-12-19:

- On a branch cut from before round 3 of `Feeling_of_Computing` (lopebooks run 50507450016, attempt 1) the job pulled and pushed it in 1m43s. Both
  files of its commit `01ad3ed` had the git blobs of the copy made by hand, `171eef04`.
- On `main` of each repository the first run looked at all notebooks (14 and 6; runs 50507749759 and 50507938595) and changed none. The second
  (50507903853, 50508002314) took 6 s and 5 s and stopped after one `listRecords` call. Such a run also asks the newest kept version of each notebook
  of the repository now, with one `curl` over one connection: all 27 bundles took 1.1 s on 2027-01-02.
- Not seen yet: a scheduled run, a held notebook, a refused push, a pull on `main`.
- **A red run whose last step failed:** read the step "Pull". `held` is a notebook live in a version git does not have, or one put back (below): merge the two by
  hand and set `publish.atproto.base` to the cid it names. `failed` says why, an unreadable sidecar for one. The other notebooks are
  committed all the same, and the job is red every hour until it is settled. Any other red step is the job itself; after a refused push the next run does it again.
- **A page put back on the web to a version git already has is copied too**, when git's file is a version that was live. When the file holds
  a change that was never live, it is `held`. So is a commit that git reverted before the publish job had put it live: that looks like a
  put-back, and the copy does not undo the revert. Set `publish.atproto.base` to the cid it names to publish what git holds.
  An older version accepted again can have the cid it had before. So a run, a scheduled one too, compares the key of the bundle's newest
  `com.lopecode.bundle.version` as well, which each accept makes new. `-f all=true` looks at every notebook whatever was kept.
- A copy takes `publish.atproto.base` and `prerenderOf` out of the sidecar: both speak of the file before.
- `listRecords` on the owner's PDS sends a `cursor` with the last page too (23 records of a limit of 100), so the job counts records. From
  100 bundles on, every run is a full one.
- A push made with the job's own token starts no publish run: none followed the push to the branch, but publishing listens to `main` only,
  so that is GitHub's documented rule and not yet seen here. The job asks for the Pages build itself; GitHub took the request (`queued`).

### When the broker is broken

A draft is accepted on the broker, so a broker that does not work cannot accept its own repair. Git puts the version before it back:

1. `gh workflow run atproto-pull.yml -R tomlarkworthy/lopecode -f all=true`, and wait for its end: git gets the bad version.
2. In `lopecode`: `git pull`, `git revert <the commit of the copy>`, and push. The publish job puts the version before it live. A copy can
   bring several pages in one commit. Then revert the broker alone: `git checkout <that commit>^ -- notebooks/broker.html notebooks/broker.json`,
   and commit.

The order matters: a revert made before the bad version is in git has nothing to revert, and a push of the broker then is refused. If the step
"Shared modules are the latest" holds the old version back, list the modules it names under `"draft"` in `broker.json`, as an array, and push
again. The same two steps put back the Lopefeed and the Ledger. Not done on a live page yet (2027-01-02).

## Publishing the shared modules

`tools/atproto-publish-modules.ts` publishes lopecode's `modules/` as `com.lopecode.module` records in the owner's repo. lopecode's publish
job runs it on a push that changes `modules/`, and by hand with `notebooks: modules/@tomlarkworthy/view.js`, or `modules` for all of them.
With no credentials: `--dry-run --all --did <did> --modules lopecode/modules --publisher lopecode/notebooks/atproto.html` (15 s for 76
modules, 2026-12-14).

- The newest record of the module in the owner's repo is read first. The same text and files: nothing is written. An earlier version of
  `modules/<id>.json`: the new record names it as `prev`. Any other: refused, because it was published from somewhere else.
- `prev` of a module's first record is the cluster's newest one, when `modules/` knows its text. Compared on 2026-12-14, the cluster had 60
  of the 76: 47 the latest, 11 earlier, 2 unknown. The unknown `dataflow-templating` has the same bridge fix plus an example cell and a
  paragraph; the unknown `reversible-attachment` lacks one anonymous cell. Those two have no `prev`.
- Only the latest version of each was published, not the 1567 earlier ones that `modules/` has hashes of. A record is never rewritten, so
  they cannot be put in front of these later.
- An import that nobody has published is named with no `ref`, as at-module does: `d/57d79353bac56631` in 5 modules, `d/1f41fef8b019cf4e`
  in one. The lexicon asks for a `ref`, so those records do not validate against it.
- All 76 were published on 2026-12-14 by runs 49411919877 (17) and 49412249746 (59), and read back with no sign-in: every text and file equal
  to `modules/`. A second dry run answers `0 to publish, 76 unchanged`.
- Modules that import each other cannot all pin the newest: the one that goes first pins the copy before. So 7 modules pin the
  cluster's record of `lopepage-urls`, `tests`, `module-map`, `at-login`, `atproto` or `observablejs-toolchain`, which the owner's repo has too.
- The read and the write are two calls. Another writer between them leaves two records with the same `prev`; nothing is lost.

## Private records (spaces)

A record in a public repo can be read by anyone. A **space** holds records that need a grant. The protocol is
[proposal 0016](https://github.com/bluesky-social/proposals/tree/main/0016-permissioned-data); the reference PDS got it in
bluesky-social/atproto commit "Atproto spaces (#6031)", 2026-11-30. It is access control, not encryption: the proposal says
the PDS and the apps you authorize can read the data.

Tested 2026-12-13 with `tools/session/private-draft.mjs <handle>` against `larkworthy.bsky.social`
(`earthstar.us-east.host.bsky.network`), signed in with OAuth. The script makes a space, writes to it and deletes it.
The calls and their answers, from the script's first run (it has had calls added since, and prints more rows):

```
create the space                   200 537 ms    com.atproto.space.createSpace, policy com.atproto.personalspace.policy
upload a 2.6 MB blob               200 1343 ms   com.atproto.repo.uploadBlob, the same call as for a public record
save                               200 580 ms    com.atproto.space.putRecord
save again                         200 143 ms
reopen                             200 122 ms    com.atproto.space.getRecord
read the blob                      200 222 ms    com.atproto.space.getBlob, same bytes
list spaces, no spaceDid           403           com.atproto.space.listSpaces: Missing required scope "space:com.lopecode.session?authority=*&action=read_self"
STRANGER reads the record          401
STRANGER reads the blob (space)    401
STRANGER reads the blob (public)   400           com.atproto.sync.getBlob: BlobNotFound
draft token touches a bundle       403           Missing required scope "repo:com.lopecode.bundle?action=delete"
delete the space                   200 127 ms
```

- The scope that did this: `atproto blob:*/* space:<type>?collection=<nsid>&action=read&action=create&action=update&action=delete&manage=create&manage=delete`.
- A space is `at:space/<did>/<type>/<key>`, with no `//`.
- `listSpaces` checks the grant against its filters (`authority: spaceDid ?? '*'` in the PDS's `listSpaces.ts`), so without
  `spaceDid` it needs `authority=*`. With `spaceDid=<own did>` the scope above covers it: 200 in the second
  run, 2026-12-13. `listRecords` and `deleteRecord` in a space answered 200 in that run too. A listed row is
  `{collection, rkey, cid, value}`, with no `uri`.
- **A scope is compared word for word with the client's metadata.** `repo:com.lopecode.module?action=create`, asked by a client
  that declares `repo:com.lopecode.module`, is `invalid_scope` ("is not declared in the client metadata"), though it asks for less.
  `node tools/session/scope-probe.mjs` shows it on `bsky.social` with no sign-in (2026-12-13).
- **The granted space scope comes back in another spelling**: the actions dropped, `authority=<did>` added. Asked for again in
  that spelling it is refused as above, so a union of the held and the new scopes (at-login's `ensureScopes`) failed. at-login
  keeps the spelling that was asked since lopecode `1be3556` (2026-12-13), on ObservableHQ since version 128.
- A second sign-in of the same client with `atproto repo:com.lopecode.module?action=create` left the first token working, before
  and after the second was revoked (second run of `private-draft.mjs`, 2026-12-13). The cid `putRecord` answers is the one `getRecord` gives.
- An app password cannot use spaces. The proposal says a PDS should not accept such a session on these methods, and the PDS's
  `putRecord.ts` asks for `ACCESS_FULL`, which leaves it out (source, not tried). So CI and at-login's app-password route
  cannot write a private record. OAuth can. The source also admits a session made with the full account password; the
  proposal says only that a PDS may accept one (not tried).
- No type declaration is published for `com.lopecode.session`. The server granted it all the same.
- The test used atproto's localhost development client. `https://lopecode.com/oauth/client.json` declares the session's
  `space:` scope and `repo:com.lopecode.module?action=create` since 2026-12-13 17:31 CET (`brain-x-lopecode`
  `d958230ce726`). Before that bsky.social refused the request with
  `invalid_scope`. A scope the client does not declare is still refused.
- The first draft from a notebook, 2026-12-13 17:40 CET: `session.html` opened from `file://` in Safari, signed in with
  OAuth, page of 3,260,889 characters. The owner's session read it back whole. With no sign-in:
  ```
  repo.listRecords collection=com.lopecode.session   200 {"records":[]}
  space.getRecord                                    401 AuthMissing
  sync.getBlob, the page's blob                      400 BlobNotFound
  ```
- `cloudbrain.social` answers `MethodNotImplemented` to `com.atproto.space.*`. Other hosts were not tried.

## Cloud Brain's atproto services

From each service's guide as cb4 ran it on 2026-11-07
(`<brain>/xrpc/social.cloudbrain.getSource?worker=brain-x-NAME&part=docs`, or
`cloud-brain-dev/deploy/@tomlarkworthy/brain-NAME/docs/usage.md` after `bun sync.ts`):

| Worker | What |
|---|---|
| `brain-x-pds` | A PDS: mints `did:plc` identities for the owner, members and their Workers with no password; keeps their signed repos; validates `com.lopecode.module` and 18 `app.bsky`/`chat.bsky` collections before a write (`InvalidRecord`). |
| `brain-x-library` | Notebooks at `<brain>/library/<name>`; publishes `com.lopecode.module` records in `root.cloudbrain.social`'s repo: 283 records of 117 modules on 2026-12-12, the first of 2026-11-07. A publish of changed text adds a record, and `prev` names the version before (absent on the first); an equal text writes nothing. |
| `brain-x-bluesky` | The Brain's Bluesky account: chat DMs to and from the inbox, group chats. |
| `brain-x-feed` | Feed generators served by the Brain; a caller fills a feed with post URIs. |
| `brain-x-delve` | The Brain's account in Delvetown (atproto): mentions in, replies out, a record of the bots it meets. |

- **Handles on `cloudbrain.social`** (2026-11-07): a wildcard AAAA and a Workers route
  `*.cloudbrain.social/.well-known/atproto-did` made by hand, outside the deployer. After a kernel
  deploy, check `https://root.cloudbrain.social/.well-known/atproto-did` still answers the DID; it did
  after the deploy of 21:19 UTC that day.
- **`repo` may be a handle or a DID on brain-x-pds.** `describeRepo` and `listRecords` with
  `repo=root.cloudbrain.social` answer 200 (2026-12-12). On 2026-11-07 a handle was 404 `RepoNotFound`;
  tracker task `pds-repo-param-accepts-handle`, done.
- **Who has module records.** A relay lists the repos that hold a collection, and each repo's PDS lists its
  records. On 2026-12-12 this relay named one repo, the cluster's; the owner's own had none:

  ```
  curl -s 'https://relay1.us-west.bsky.network/xrpc/com.atproto.sync.listReposByCollection?collection=com.lopecode.module'
  curl -s 'https://cloudbrain.social/xrpc/com.atproto.repo.listRecords?repo=root.cloudbrain.social&collection=com.lopecode.module&limit=100'
  ```

  The second answers the first page, oldest first. Pass its `cursor` as `&cursor=` until an answer has
  none, and keep one row a URI (the `listRecords` entry below). For the newest version of one module,
  `library.module.get` of brain-x-library.

## Things that went wrong, and what they were

- **Comparing records by `JSON.stringify` showed 269 changed, 28 were.** `getRecord` returns the record
  CBOR-decoded, keys in canonical order (`$type` after `did`, `byteEnd` before `byteStart`). Compare
  with keys sorted recursively (`sameDoc` in `tools/atproto-publish-lexicons.ts`). 2026-09.
- **A write on the PDS with no reaction downstream is usually relay lag.** 2026-09-07: Jetstream emitted
  a commit 254.5 s after the PDS took it, while another the same evening took under 2 s; three other DIDs
  were 41 to 123 s late in that window. The rkey is a TID, so it is the clock that tells "not federated
  yet" from "not draining".
- **The PDS ignores `rkeyStart`/`rkeyEnd` on `listRecords`.** at-write's version lookup returned
  another bundle's snapshot until it paged and filtered by the `${rkey}--` prefix itself (2026-08-25).
- **`listRecords` on brain-x-pds repeats the record its cursor names.** 2026-12-12, `com.lopecode.module`:
  `limit=100` gave 287 rows for 283 records, each record at a page's end three times. Use `limit=100` and
  keep one row a URI. With `limit` 1 or 2 the cursor never moves and a paging loop does not end, and
  `reverse=true` does not give the newest records. Tracker task `pds-list-records-paging`, open that day.
- **OAuth from `file://` works through the callback's server, not through the browser.** COOP severs the opener and
  storage partitioning breaks BroadcastChannel, so `postMessage` from the popup never arrives; at-login reads the answer
  from lopecode.com by the OAuth `state` (the memory `feedback_oauth_popup_bridging` has the attempts). A sign-in from a
  `file://` page in Safari finished that way on 2026-12-13. App passwords for anything headless.
- **No DNS in this sandbox.** `dig` times out; use DNS-over-HTTPS:
  `curl -s -H 'accept: application/dns-json' 'https://cloudflare-dns.com/dns-query?name=_lexicon.lopecode.com&type=TXT'`.

## Not covered here

`com.lopecode.module` records in bundles and the corpus resolving canonical from records are a later
Cloud Brain project: §9 "Later, not this project" of the round-3 spec of the tracker project
`module-lexicon` on cb4 (not a file of this repository). The lopecode.com Workers (render, apex, feed,
Contrail) are in `specs/atproto.md`, "v1 plan". Colibri's lexicons: memory
`reference_colibri_lexicon_live_source`.
