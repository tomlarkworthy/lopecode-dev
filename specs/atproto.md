# Lopecode on ATProto

Status: draft / exploratory. Refining a sketch authored without knowledge of the codebase against what actually exists today.

**How things work now** (identities, lexicons and publishing them, at-write's records and rkeys, Cloud Brain's atproto services, the known traps) is `knowledge/publishing-and-reading-atproto-records.md`, since 2026-11-07. This file is the design and its history; where the two differ, the knowledge file and at-write's prose (`@tomlarkworthy/at-write`, "What one publish writes") are current.

## Milestones

- **2026-04-26 — First light.** First lopebook published to atproto via the v0 prototype (then named lopefeed): `at://did:plc:j7nm3lrd5h7fm3sfhcv3lhfv/dev.lope.bundle/3mkg4yuxhir27` (under the original `dev.lope.bundle` lexicon, since renamed to `dev.lopecode.bundle`). App-password auth, content-addressed file table, single-record bundle. Round-trip publish path proven end-to-end against a real PDS.
- **2026-04-30 — v0 shipped.** `@tomlarkworthy/at-write` (publisher) + `@tomlarkworthy/at-read` (reader) + `@tomlarkworthy/atproto` (headline + shared helpers), all in `lopecode/notebooks/atproto.html`. at-read renders bundles in a sandboxed iframe (`allow-scripts`, opaque origin) using exporter-3's pure `lopebook(blocks, …)` template — same composition code as the export pipeline. Token refresh (401 + 400 ExpiredToken), CID delta uploads, IndexedDB cache, plc.directory + did:web resolve.
- **2026-05-02 — v1 web proxy live.** `lopecode.com` running on Cloudflare: apex Worker routes `*.lopecode.com/*`; `did-*-*.lopecode.com/r/:rkey` serves composed HTML at the per-DID origin (no iframe, no GitHub-Pages framing) via the `lopecode-render` service-bound Worker. Render path uses exporter-3's `lopebook` cell with the bundle's files emitted directly as `<script>` blocks — bundle is the byte-output of exporter-3's serializer, so re-running the full `book` pipeline was the wrong shape; `lopebook` is the chrome wrapper and that's the right seam. atproto blobs cached at the edge (CIDs are immutable). Contrail indexer at `contrail.lopecode.com` (D1-backed, jetstream cron) drives the homepage feed; on-demand backfill via `?actor=`. Skipped the spec's "Step 4 MVP" (302 to GitHub Pages) — went straight to the upgraded inline-render version.
- **2026-05-03 — OAuth + notify.** OAuth surface complete (`lopecode.com/oauth/{client.json,callback.html,relay/<state>}`); `@tomlarkworthy/atproto-login` runs PAR + PKCE + DPoP against the user's PDS, persists DPoP-bound `{accessJwt, refreshJwt, did, pds, dpopKey}` in IndexedDB. at-write fires fire-and-forget `notifyOfUpdate` to Contrail after every publish — bundles indexed within seconds rather than waiting for the 60s jetstream cron.
- **2026-05-03 — Ledger notebook + clean-URL profile.** `@lopecode/ledger` standalone notebook (`lopecode/notebooks/ledger.html`) implements the Ledger design: identity strip, deduped-by-CID stat ribbon, 12-week publish-cadence histogram (Plot.rectY), `Inputs.table` of bundles with web-preview links. Reactive on `location.pathname` (`/@handle`), `?handle=`, and `&did=` hash params via `Generators.observe`. Self-publishing: ships at-write + atproto-login + atproto + safe-local-storage in a 4-tab landing layout (`S100(ledger,module-selection,exporter-3,at-write)`); the user republishes the notebook from inside itself. Apex Worker proxies `lopecode.com/@:handle` through the render Worker for the published rkey (`LEDGER_RKEY` pinned in `lopecode.com/src/worker.js`), so the URL bar stays clean for bookmarking. Replaces the static `/profile` HTML stub from step 8.
- **2026-05-03 — Lopefeed homepage + PDS-direct downloads.** `@lopecode/lopefeed` standalone notebook (`lopecode/notebooks/lopefeed.html`) is the discovery feed (the design's "Edition") and is now served as the homepage at `lopecode.com/` via the apex Worker's `LOPEFEED_RKEY` pin. Editorial layout drives off Contrail's recency `listRecords`; per-bundle download buttons fetch the bundle **directly from the publisher's PDS** (plc.directory → `getRecord` → `getBlob` per-CID → `composeBundle()` reassembles the `<script id data-mime>` table + lopebook chrome client-side) — the lopecode.com render Worker is bypassed entirely for downloads, so authors' PDSes serve their own bytes and the central infra only renders. The shared download primitives (`composeBundle`, IndexedDB cache `idb`) were hoisted from `@tomlarkworthy/at-read` into `@tomlarkworthy/atproto`; at-read re-exports from atproto, lopefeed depends only on atproto.
- **2026-05-03 — Bluesky feed generator live.** `lopecode.com/feed/` Worker on `feed.lopecode.com` (service-binding-only; `did:web:feed.lopecode.com` resolved via `/.well-known/did.json`). Skeleton derives companion-post URIs from Contrail bundle URIs via the shared-rkey convention. Feed-generator record at `at://did:plc:a5yddar7vebmgjithmy4skj6/app.bsky.feed.generator/lopecode` under the `@trendingnotebooks.bsky.social` curatorial account. AppView reports `isOnline: true, isValid: true`; pinnable at `https://bsky.app/profile/trendingnotebooks.bsky.social/feed/lopecode`. Sparse for now (only one author has clicked Share); deferred next move is post-on-traction reposting via the bot — see step 14.
- **2026-05-04 — slug-rkey publish.** `@tomlarkworthy/at-write` switches from `createRecord` (TID rkey) to `putRecord` with `rkey = slugifyMain(bootconf.mains[0])` (`@tomlarkworthy/atproto` → `atproto`, `@lopecode/ledger` → `ledger`, etc.). `getRecord` precheck supplies `swapRecord` for CAS so concurrent edits can't silently overwrite. Companion `app.bsky.feed.post` shares the slug rkey and also uses `putRecord`, so re-Share replaces the prior post instead of minting duplicates. Share-text default trimmed to `"{title} published as a com.lopecode.bundle"` (URL is in the embed card already). Synced into all three self-publishing notebooks (atproto, ledger, lopefeed). Step 16 complete; step 15 (Manage Publishes UI for cleaning up legacy TID-rkey records) is now the cleanup surface for pre-existing duplicates.
- **2026-05-05 — bulk-delete in Ledger.** Step 15 (Manage Publishes UI) ships its first surface inside `@lopecode/ledger` rather than `atproto.html`: the same dense table now carries an auth strip above (login invite when signed-out, identity strip when signed-in) and `Inputs.table(rows, {multiple: isOwner, required: false})` for selection. A `bulkBar` cell renders a sticky bottom bar when `isOwner && ledgerTable.length > 0`, wires the existing `deleteBundle` library through, and bumps a refresh nonce to refetch. Design source: [Lopecode Social Layer (Claude Design)](https://api.anthropic.com/v1/design/h/pn_EcSpIQg4PHrYBi5lMUQ?open_file=Lopecode+Social+Layer.html). The `required: false` is load-bearing — Inputs.table's default emits the full data array on empty selection.
- **2026-05-05 — identity is the title, not the main.** The 2026-05-04 rkey-from-`bootconf.mains[0]` rule fused publication identity with view-target choice — opening `@tomlarkworthy/atproto.html` against a different "main" view (e.g. `@tomlarkworthy/malleable`) still slugged to `atproto`, overwriting the wrong bundle. Switched at-write to `rkey = slugifyTitle(title)` (`utils.slugifyTitle` NFKD-strips non-ASCII, collapses non-rkey chars to `-`, trims, lowercases, caps at 64 chars). The bundle's identity is now its human-meaningful title; renaming a title creates a new record (cleanup via `deleteBundle`), composing modules differently under the same title is a republish (overwrite). Same `swapRecord` CAS protects against concurrent edits. Also: shipped `deleteBundle({session, xrpc, rkey})` library function in at-write — bare `com.atproto.repo.deleteRecord` against `com.lopecode.bundle/{rkey}`, no companion-post handling, no UI yet (step 15's manage surface will use this).
- **2026-05-05 — render Worker ETag/304.** Slug rkeys made `did-{}.lopecode.com/r/{rkey}` URLs stable across republishes, so the prior `cache-control: max-age=300` would let republishes go stale for up to 5 minutes per edge/browser. Switched to `cache-control: public, max-age=0, must-revalidate` with `ETag = record.cid` (and the per-blob CID for `?file=`). Revalidation is one cheap getRecord round-trip — match → `304 Not Modified` with no body, no blob fetches, no render. Mismatch → full render. Same shape applied to `?file=` downloads. The apex Worker's `proxyBundle` already passed request headers through and relayed status/headers, so 304 propagates from `lopecode.com/@:handle` and `lopecode.com/` without changes.
- **2026-05-20 — Bluesky integrating `site.standard.*` natively** ([@esb.lol announcement](https://bsky.app/profile/esb.lol/post/3mmd44oa6g22u), [bluesky-social/atproto#4978](https://github.com/bluesky-social/atproto/discussions/4978)). Phase one rolls out "in the next few days." Bluesky ingests `site.standard.document` + `site.standard.publication` records and uses them to construct enhanced link cards (title, description, thumbnail, estimated reading time from `textContent`). New field on `app.bsky.embed.external`: `associatedRefs[]` — strong refs to standard.site records that the embed represents. Posts that already embedded `associatedRefs` are **not** live-updated when the underlying record edits (anti-misleading guardrail). Publishers are asked to emit `<link rel='site.standard.document' href='at://...'>` on article pages so crawlers can discover the at-uri. **What this means for us:** step 7 (`site.standard.document` sidecar, currently outstanding) becomes load-bearing for Bluesky reach, not just standard.site readers — Bluesky's own link card unfurls richly once the sidecar exists. Step 6 (companion post) needs to populate `embed.external.associatedRefs` with the strong ref to the bundle's document sidecar. Render Worker should emit `<link rel='site.standard.document' href='at://<did>/site.standard.document/<slug>'>` in the served HTML at `did-….lopecode.com/r/:rkey` so plain web shares get the same treatment. See [`site.standard.document` schema](#sitestandarddocument-editorial-sidecar) and step 7 below for the followups. *(Corrected 2026-05-29: `site.standard.document` is `key: tid`, so the `<link>`/`associatedRefs` use the document's TID URI stored on the bundle as `docUri`, not a slug — see [Sidecar rkey convention](#sidecar-rkey-convention).)*
- **2026-05-05 — companion post rkey can't be a slug.** The 2026-05-04 "shared-rkey convention" holds for `com.lopecode.bundle` but **not** for `app.bsky.feed.post`: the Bluesky lexicon declares `key: tid`, so the PDS rejects non-TID rkeys (`bsky post → 400 InvalidRequest: Invalid TID string (got "lopefeed")`). Pivot: companion post uses `createRecord` (TID rkey, server-minted) the first time, and `putRecord` against that *same* TID rkey on re-Share so the post is overwritten, not duplicated. The bundle→post correspondence is recorded *on the bundle* via a new optional `bskyPostUri` field (set on first Share, persists across republishes); post→bundle stays free because `embed.external.uri` encodes the bundle's slug rkey (`did-{}.lopecode.com/r/{slug}`). Affects at-write, the bundle lexicon, and the feed Worker (which previously derived post URI from bundle URI by shared rkey — must now read `bskyPostUri` from the bundle, or have Contrail index it).
- **2026-08-25 — atproto as an upstream target: CI revision publishing.** A notebook in a content repo declares its published bundle in the sibling spec `.json` (`publish.atproto: {did, rkey, auto}`); a push to `main` touching a declared+armed notebook republishes it as a revision. `tools/atproto-publish.ts` (lopecode-dev) is driven by `.github/workflows/atproto-publish.yml` in both content repos. The tool imports the real publisher cells headlessly (`extractFiles`, `utils`, `publishBundleVersion` from at-write; `xrpc` from at-login; via `notebook-import.ts` + linkedom `DOMParser`) — only the widget's ~90-line orchestration is ported. See [CI publishing](#ci-publishing-atproto-as-an-upstream-target). Verified 2026-08-25: headless `extractFiles` over the on-disk HTML reproduces live PDS CIDs byte-for-byte (53/84 blocks identical for `tomlarkworthy-virtual-monorepo`; the 29 diffs are real local edits since the 2026-07-11 publish); the app-password branch of `xrpc` runs unmodified in Bun. The rkey comes from the declaration, never `slugifyTitle` — measured against the 10 live bundles, deriving from current titles would have orphaned 9. Surfaced a live at-write bug: the PDS ignores `rkeyStart`/`rkeyEnd`, so `publishBundleVersion`'s `previousVersion` tip lookup returns a wrong-bundle snapshot (observed: `atproto--3mlpvidznr2d6` for a bundle with zero snapshots of its own). No credentialed CI run has happened yet.
- **2026-08-25 (later) — CI publishing live; at-write refactored into a library (Tier 1).** Three green credentialed runs: lopebooks 32814392059 (virtual-monorepo first CI republish: 24 uploaded / 60 reused, notify 200), lopecode 32819951823 (ledger: chained `previousVersion` to pre-existing `ledger--3mnfpqvh76kt5`; lopefeed: first snapshot, prev absent), lopebooks 32820057761 (virtual-monorepo second republish after the at-write resync: 0 uploaded / 84 reused — the two changed module blobs were already on the PDS from the lopecode run, CID dedup across bundles in one repo). PDS-verified: snapshot `tomlarkworthy-virtual-monorepo--3mtvb3w5ad2ip` has `previousVersion → --3mtv4s26jncgz` — the first correct chain produced by at-write itself, no client shim. Tier 1: the widget's publish core hoisted into named cells (`publishBundle`, `extractCard`, `knownCidsFromPds`, `notifyOfUpdate`, `createAppPasswordSession` in at-login), and the `rkeyStart`/`rkeyEnd` bug fixed at **both** consumers (`publishBundleVersion`, `listBundleVersions`) with a paged client-side `${rkey}--` prefix scan; synced to all 13 embedders in both repos, pushed upstream (at-write v129, at-login v113). `tools/atproto-publish.ts` shrank 582→464 lines by consuming the cells (lopecode-dev `9ff1d4e`). Declarations grew an optional `title` field pinning presentation (ledger/lopefeed local `<title>`s are module ids; without the pin a republish would have downgraded the human titles).

- **2026-11-07 — `com.lopecode.module`, and lexicons published from CI.** Cloud Brain's module-lexicon project (the owner's, 2026-11-07) adds a record for one version of one module, with its imports pinned by strongRef; see [`com.lopecode.module`](#comlopecodemodule-one-module-version) and [Cloud Brain on atproto](#cloud-brain-on-atproto). The schema files are now kept in `lopecode/lexicons/<nsid>.json`, and a push that changes one publishes it from `.github/workflows/atproto-publish.yml` through `tools/atproto-publish-lexicons.ts`; see [Published lexicon records](#published-lexicon-records). Dry run that day: `com.lopecode.bundle` no-change, `com.lopecode.module` would create, `com.lopecode.bundle.version` skipped with a warning (no `_lexicon.bundle.lopecode.com`). The owner dropped `by` from the published schema and made `fileEntry.encoding` a plain string before publishing ("schema are hard to change"); brain-x-pds still writes `by` and `text`/`base64`, which the looser schema allows.

## Design references

The social-layer surfaces (feed, profile, in-notebook panel) are designed in a Claude Design hub. The user picked the locked-in directions in chat:

- **Hub bundle**: `https://api.anthropic.com/v1/design/h/s70n11mn7t3G9AdZ76hUYQ?open_file=Lopecode+Social+Layer.html`
- **Local extracted copy**: `/tmp/design-hub/lopecode/` (README + project + chats)
- **Locked-in surfaces** (after iterating, killed four other variants):
  - **The Edition** (`feed-c.jsx`) — discovery feed, click-to-load previews (bundles can be megabytes), companion-bsky thread on the right rail.
  - **Ledger** (`profile.jsx::ProfileVariantB`) — profile page as a dense table with sparkline-per-row + publish-cadence histogram strip on top.
  - **Inbox** (`panel.jsx::PanelVariantA`) — dockable in-notebook panel for cross-atmosphere activity.
- **Design tokens** (`shared.jsx`): cream/dark/neutral aesthetic toggle; cream is the lopecode default. Colors: `paper #f5efe5`, `ink #1a1814`, `accent #c54f2b`. Type: Source Serif 4 (serif), Inter Tight (sans), JetBrains Mono (mono). Reusable primitives: `Panel`, `MonoLabel`, `Hash`, `Handle`, `RunnablePreview`, `Sparkline`, `ModuleStar`, `TickRow`.

The design medium is React/HTML/CSS; **lopecode-side implementation is a re-render in the host runtime, not a copy of the prototype's structure**. Match the visual output, the tokens, and the composition; rebuild the components with htl/Inputs/lopepage chrome rather than React. The chats are the source of truth for *intent*; the JSX is the source of truth for *visual*.

### The pivot the design forces

Originally these surfaces were specced as **lopecode.com infra**: a static HTML profile page (step 8, ✅), a Cloudflare-Worker feed generator (step 12). The chat reframes them as **lopecode notebooks** themselves — published to atproto like any other bundle, dogfooding the system. Three modules:

| Module | Role | Where it runs |
|---|---|---|
| `@lopecode/lopefeed` | The Edition discovery feed | as a notebook (✅ shipped); apex Worker serves it as the homepage at `lopecode.com/` via `LOPEFEED_RKEY` |
| `@lopecode/ledger` | Ledger profile page | as a notebook (✅ shipped); apex Worker proxies `lopecode.com/@:handle` to the published bundle, ledger reads `location.pathname` for the handle |
| `@tomlarkworthy/inbox` | Cross-atmosphere activity panel | dockable inside any lopecode notebook (drop into lopepage's S25 slot alongside other modules) |

Data source for all three is **Contrail** (`contrail.lopecode.com/xrpc/com.lopecode.bundle.listRecords`, `?did=`, `?search=`, etc.). They never re-implement the indexer; they just call it.

Note: the Bluesky-side `app.bsky.feed.generator` Worker (a *separate* concern — for showing a "lopecode" feed *inside Bluesky clients*) stays as planned step 12, but it's now downstream of the notebook surfaces and can wait until the in-lopecode discovery story is real.

## Goal

Treat ATProto as the **identity + storage + social substrate** for lopecode artifacts, while lopecode remains the **runtime + packaging + portable-execution** substrate. Custom lexicons hold module/app records; a small indexer turns them into feeds, dependency views, forks, and discovery; an optional Bluesky bridge reuses the existing follow graph for distribution.

## What lopecode already gives us

The single most important primitive to pin down: **everything inside a lopecode HTML is a file.** Modules, file attachments, and bootconf are all stored uniformly as `<script id="..." type="text/plain" data-mime="..." data-encoding="...">` blocks, resolved at runtime via `window.lopecode.contentSync(id)`. The id is the lookup key; the MIME determines how the runtime treats the bytes.

- **Files** — the universal storage form. Identity is the `id`. `data-mime` discriminates the kind: `application/javascript` for module source, gzipped libs, CSS, images, JSON state, etc. Binary payloads use `data-encoding="base64"`.
- **Modules** — *just files* with `id="@user/module-name"` and `data-mime="application/javascript"`. The body is a compiled Observable `define(runtime, observer)` function. A module is a set of cells, but its on-disk representation is a single file.
- **Module-scoped attachments** — files with `id="@user/module-name/path.ext"`, owned by that module's namespace.
- **Bootconf** — a file with `id="bootconf.json"` carrying `mains[]`, default `hash`, `headless`. Drives which modules eagerly boot and the default lopepage layout.
- **Cells** — Observable source units *inside* a module's compiled body (`x = ...`, `viewof y = Inputs.range(...)`, `mutable z = ...`). Not separate files. Distinct from runtime *variables* (one cell may produce several). The pairing channel's `define_cell` operates at this granularity by re-emitting the module's file.
- **Lopepage** — `@tomlarkworthy/lopepage`, the multi-module layout shell. The hash URL DSL (`#view=R100(S70(@a/b),S30(@c/d))&open=@a/b`) selects which modules render and how.
- **Exporter** — `@tomlarkworthy/exporter` self-serializes the running runtime back to a single HTML file. **Single-file exports are already a derived artifact**, not a primary input.
- **Jumpgate** — `tools/lope-jumpgate.js` + `@tomlarkworthy/jumpgate`. Today this is what bundles a notebook from ObservableHQ.com into a lopecode HTML. **Going away post-migration** (see below).
- **Pairing channel** — `lopecode-plugin/src/lopecode-channel.ts` + MCP tools (`define_cell`, `eval_code`, `watch_variable`, `list_cells`, `export_notebook`). Live edit/inspect at cell granularity. The natural authoring surface against an atproto-backed (or local-file) module.
- **Internal networking** — `knowledge/lopecode-internal-networking.md` documents the existing fetch/XHR/import interception. The foundation a capability layer sits on; we don't invent it.

## The pivot we are actually proposing

This is not "add atproto on top." It is another transmission mediuem, Observable, local-file, static site and now atproto all can carry the same notebook code.
>
> **Proposed: lopecode is file-first and standalone, optionally distributed via atproto** (or another substrate). Authoring happens against local HTML files or PDS-backed records. 

Two distribution modes coexist post-migration:

1. **Standalone file** — a single HTML is the unit. Edit it, re-export via the existing exporter, ship it. No server, no network. This is what lopecode already does well; we just stop treating it as a derived artifact of Observable.
2. **ATProto-distributed** — modules and apps live as records + blobs in user PDSes. An indexer turns them into feeds, dependency views, forks, etc. Bundles can still be exported for portability.

The substrate-swap part of this document covers mode 2. Mode 1 is preserved as a first-class path; everything below should be readable as "atproto adds a distribution layer to a system that already runs fine from a single file."

## Object model

### One record type: `com.lopecode.bundle`

A *bundle* is the protocol-level unit: a file table + bootloader entry. A *notebook* is one UX over a bundle (lopepage as the userspace shell — a multi-module layout with cells and inputs). Bundles can boot into other UXes too: a single-page app, a CLI-style tool, a game. Schema is the bundle, not the notebook.

Each publish writes one immutable bundle record; the `rkey` is the version. Whether the bundle is consumed as a library (someone imports a module from inside it) or as a standalone runnable thing (booted via whatever userspace shell its bootconf points at) is a *consumption* choice, not a *publish* choice — same record either way.

### Granularity

Because lopecode already represents everything as files, the mapping to atproto is direct:

- **One `<script id data-mime>` block → one atproto blob.** Identity (`id`), MIME, and bytes round-trip with no transformation. Modules (`@user/name`, `application/javascript`), module-scoped attachments (`@user/name/path.ext`, any MIME), and bootconf are all just blobs.
- **A bundle record holds the file table** — `[{id, encoding, blob}]`, where `blob` is an atproto blob ref carrying CID + mimeType + size. This is the same shape v0 already ships.

That's the entire object model for v1.

## Published lexicon records

A lexicon is published as a `com.atproto.lexicon.schema` record whose rkey is the NSID, in the repo of the DID that the TXT record `_lexicon.<authority>` names. The authority is the NSID without its last segment, reversed: `com.lopecode.module` → `lopecode.com`, `com.lopecode.bundle.version` → `bundle.lopecode.com`. Read 2026-11-07:

```
_lexicon.lopecode.com  TXT  "did=did:plc:j7nm3lrd5h7fm3sfhcv3lhfv"     (larkworthy.bsky.social, PDS earthstar.us-east.host.bsky.network)
_lexicon.bundle.lopecode.com  TXT  "did=did:plc:j7nm3lrd5h7fm3sfhcv3lhfv"     (added by the owner later on 2026-11-07)

at://did:plc:j7nm3lrd5h7fm3sfhcv3lhfv/com.atproto.lexicon.schema/com.lopecode.bundle           present  bafyreihby6h3hcdbdilecpi4byzj6czp6gyfidfcxdaqvufltvy2ysf2w4
at://did:plc:j7nm3lrd5h7fm3sfhcv3lhfv/com.atproto.lexicon.schema/com.lopecode.bundle.version   present  bafyreialwki4cwvprrdf724ab5fpfg337avdcrhfmgtazhtmgk6wdyqqzm
at://did:plc:j7nm3lrd5h7fm3sfhcv3lhfv/com.atproto.lexicon.schema/com.lopecode.module           present  bafyreia7zhspr4w3clpmkeloevx3l72lwn4ju2qzwg35duwx5zcqy6awla
```

`com.lopecode.module` was created by the lopecode workflow run 42417311979 at 21:45:10 UTC on 2026-11-07 (commit `693851c`), the first credentialed run of the lexicon step; the same run printed no-change for `com.lopecode.bundle` and the warning for `com.lopecode.bundle.version`. Read back from the PDS afterwards: required `id, source, imports, attachments, createdAt`, no `by`, `encoding` a plain string.

- **`com.lopecode.bundle.version` did not resolve until 2026-11-07.** Its record was in the repo, but a resolver looks for `_lexicon.bundle.lopecode.com`, which did not exist. The owner added it that evening (`TXT "did=did:plc:j7nm3lrd5h7fm3sfhcv3lhfv"`, read over DNS-over-HTTPS), and the dry run after it read all three records as no-change, exit 0.
- **The source of truth is `lopecode/lexicons/<nsid>.json`**: the lexicon document without `$type`. The two bundle files were copied from the live records on 2026-11-07, and each equals its record. The tool reports `com.lopecode.bundle` as no-change; it skips `com.lopecode.bundle.version` before comparing, because `_lexicon.bundle.lopecode.com` does not resolve.
- **Publishing.** `bun tools/atproto-publish-lexicons.ts --publisher lopecode/notebooks/atproto.html [--dry-run] lopecode/lexicons/*.json`, or `--changed <file listing changed paths> --repo-root <dir>` as the workflow runs it. It resolves `_lexicon.<authority>` over DNS-over-HTTPS. With no such record it prints a `::warning::` and skips the file (exit 0), since no resolver could reach the record. It refuses when the session's DID is not the one DNS names, leaves a record holding the same document, and writes a changed one with `putRecord` and `swapRecord` set to the CID it read. A `getRecord` error other than `RecordNotFound` fails the file rather than being taken as no record. Login is at-login's `createAppPasswordSession` and `xrpc`, loaded from `atproto.html` by `loadPublisher` of `tools/atproto-publish.ts`. `--dry-run` needs no credentials.
- **CI.** `lopecode/.github/workflows/atproto-publish.yml` triggers on `lexicons/**` too, and its last step, "Publish lexicons", runs the tool on the changed paths with the repo's `ATPROTO_IDENTIFIER` / `ATPROTO_APP_PASSWORD`. It runs when the notebook step failed too (`!cancelled()`). The workflow checks out `tools/` of lopecode-dev `main`, so the tool must be on that branch before a lexicon push publishes. Only lopecode's workflow has the step; lopebooks' has none.

## Schemas (v1)

Up to three records are written to the author's PDS. The **bundle + `site.standard.document` are always written together — they are the publish** (canonical artifact + its web-metadata representation; neither broadcasts). The **`app.bsky.feed.post` is opt-in** ("Share to Bluesky") — it's the only record that pushes into followers' feeds.

### `com.lopecode.bundle` (canonical, immutable)

The lexicon JSON we publish under `_lexicon.lopecode.com`:

```json
{
  "lexicon": 1,
  "id": "com.lopecode.bundle",
  "defs": {
    "main": {
      "type": "record",
      "key": "tid",
      "record": {
        "type": "object",
        "required": ["title", "files", "createdAt"],
        "properties": {
          "title":       { "type": "string", "maxLength": 200 },
          "files":       { "type": "array", "items": { "type": "ref", "ref": "#fileEntry" } },
          "createdAt":   { "type": "string", "format": "datetime" },
          "description":  { "type": "string", "maxLength": 2000, "description": "Card summary. Canonical home is the HTML head (og:description); copied onto the record at publish so Contrail indexes it without parsing HTML." },
          "coverImageId": { "type": "string", "maxLength": 1000, "description": "id of the file-table entry holding the cover image — a normal base64 attachment carried inside the single HTML, NOT a separate blob. Its file's blob CID becomes site.standard.document.coverImage and the bsky embed thumb; the render Worker serves it at ?file=<id> for og:image." },
          "bskyPostUri": { "type": "string", "format": "at-uri", "description": "Companion app.bsky.feed.post written by Share (TID rkey). Set on first Share; persists across republishes so re-Share overwrites the same post." },
          "docUri":      { "type": "string", "format": "at-uri", "description": "Companion site.standard.document sidecar (TID rkey — the lexicon declares key:tid, so it can't share the bundle slug). Set on first publish-with-sidecar; persists across republishes so re-publish overwrites the same document. Mirrors bskyPostUri." }
        }
      }
    },
    "fileEntry": {
      "type": "object",
      "required": ["id", "encoding", "blob"],
      "properties": {
        "id":       { "type": "string", "maxLength": 1000, "description": "Script tag id, e.g. `@user/module`, `@user/module/asset.png`, `bootconf.json`" },
        "encoding": { "type": "string", "enum": ["text", "base64"] },
        "blob":     { "type": "blob",   "description": "atproto blob ref — CID (v1 raw + sha-256), mimeType, size" }
      }
    }
  }
}
```

`title` defaults to exporter-3's `notebook_title`. `files[]` is one entry per `<script id data-mime>` block in the running runtime; `encoding` mirrors `data-encoding`; the blob's `mimeType` mirrors `data-mime`. Identical to v0's `dev.lopecode.bundle` shape — the rename is the only schema change.

### Card metadata

The canonical lopecode artifact is the **single self-contained HTML file — no server-side resources.** So card data must be carried *inside* the file, in lopecode's universal storage form (`<script id data-mime data-encoding>` blocks). Nothing here is special:

- **title** — `<title>` / `notebook_title` (already exists).
- **description** — text in the HTML head (`og:description`). Carried in the file.
- **cover image** — *just a file attachment*: a `<script id="@user/nb/cover.png" data-mime="image/png" data-encoding="base64">` block, exactly like every image/CSS/lib lopecode already stores. The page displays it via `contentSync(id)` or a `data:` URL; in the head, `og:image` is a `data:` URL. Fully self-contained, zero server.

Not in bootconf — bootconf is boot config (`mains`/`hash`/`headless`), not publication metadata. exporter-3 gains `{description, cover}` params (alongside `notebook_title`) and emits the head tags + the cover attachment.

**The single-file `data:` `og:image` is self-contained but won't unfurl as a thumbnail** on most consumers (Twitter/Slack/Signal/…) — `data:` `og:image` is not spec-forbidden but is empirically unreliable ([Docusaurus #9345](https://github.com/facebook/docusaurus/issues/9345)). Text (`og:title`/`og:description`) unfurls fine. That's an accepted property of serverless single-file mode, not a bug to fix.

**atproto mode upgrades the unfurl for free, without changing the canonical file.** Per the [object model](#granularity), every `<script id data-mime>` block becomes a blob — so the cover attachment is *already* a blob once published, like any other file. No separate upload, no authored "server resource":

- the **bsky embed `thumb`** = that file's blob CID (the lexicon requires `thumb` be a blob; we point it at the file we already carry);
- the **`site.standard.document.coverImage`** = the same blob CID;
- the **render Worker** serves it at `https://did-….lopecode.com/r/:slug?file=<id>` and rewrites `og:image` to that https URL, so a *hosted* lopecode unfurls its thumbnail everywhere.

The bundle record carries only **pointers/denormalizations, not bytes**: `description` (copied from the head so Contrail indexes it without parsing HTML) and `coverImageId` (which file-table entry is the cover). The bytes live once, in the file table. at-write reads `document.title` + the head's `og:description` + the cover attachment at publish and fills these.

| source (in the single file) | standalone HTML | atproto projection |
|---|---|---|
| title (`<title>`) | `og:title` | `bundle.title`, `document.title` |
| description (head meta) | `og:description` | `bundle.description`, `document.description` |
| cover (file attachment) | `og:image` = `data:` (text-only unfurl) | file blob → `thumb` / `document.coverImage`; render Worker → https `og:image` |

`textContent` (standard.site's reading-time field) is deliberately **not** populated — a runnable notebook isn't prose, and there's no OpenGraph equivalent.

### `app.bsky.feed.post` (companion, sidecar)

What at-write writes after a successful bundle publish:

```jsonc
{
  "$type": "app.bsky.feed.post",
  "text": "Published: <title>",
  "embed": {
    "$type": "app.bsky.embed.external",
    "external": {
      "uri":         "https://did-<encoded-did>.lopecode.com/r/<bundle-slug>",
      "title":       "<bundle.title>",
      "description": "<first 200 chars of any user-supplied summary, or empty>"
    }
  },
  "createdAt": "<bundle.createdAt>"
}
```

Standard `app.bsky.feed.post` — no extension fields. `embed.external.uri` is the per-DID web-proxy URL, so the embed card is bookmarkable as a real webpage. The `text` is short and deliberately boring; the embed card carries the actual hook. Replies, likes, reposts on this post are the v1 comments/reactions surface for free.

**Rkey is a TID, not the bundle slug.** The Bluesky lexicon for `app.bsky.feed.post` declares `key: tid`, and the PDS enforces it (`400 InvalidRequest: Invalid TID string`). The companion post can't reuse the bundle's slug rkey — and neither can the `site.standard.document` sidecar (also `key: tid`). Only the bundle is slug-keyed; both sidecars are TID-keyed with their URIs stored back on the bundle (`bskyPostUri`, `docUri`). See [Sidecar rkey convention](#sidecar-rkey-convention).

**Bundle ↔ post correspondence.**

- *Post → bundle*: trivial. The post's `embed.external.uri` is `https://did-<encoded-did>.lopecode.com/r/<bundle-slug>`; the slug parses straight back into a `com.lopecode.bundle/<slug>` URI under the post's repo DID. No extra storage, no index lookup.
- *Bundle → post*: stored on the bundle in the optional `bskyPostUri` field (added to the lexicon above). On first Share, at-write `createRecord`s the post (server mints a TID rkey), then `putRecord`s the bundle to record `bskyPostUri = at://<did>/app.bsky.feed.post/<tid>` under CAS. On every later Share — even after multiple republishes — at-write reads the existing bundle's `bskyPostUri` and `putRecord`s the post at that same TID rkey, so the prior post is overwritten and the timeline never gets duplicates. `bskyPostUri` is preserved across bundle republishes (read existing bundle → carry forward → write new bundle), so the binding survives indefinitely.
- *Re-share after the post was deleted*: `putRecord` against a non-existent rkey is permitted (it just becomes a create at the chosen rkey), so the same TID-rkey path keeps working without needing an existence check. If at-write detects that the post URI is unreachable for some other reason, the fallback is to `createRecord` a fresh post and bump `bskyPostUri` on the bundle — same primitive as first Share.

### `site.standard.document` (editorial, sidecar)

> **⚠️ Implementation status (2026-05-29) — code is source of truth.** This and the surrounding standard.site design notes were drafted assuming a greenfield build. In fact `@tomlarkworthy/at-write` **already ships** `publishStdDoc` / `publishStdPub` / `publishToStdSite` / `getStdDoc` / `unpublishStdDoc`, wired into the Ledger. The implemented design (authoritative) differs from the in-session redesign:
> - ~~**Document uses the bundle's SLUG rkey**~~ **Reversed 2026-06-02: TID rkeys.** A comparison with a working standard.site publisher (@val.town's records) showed a validating appview ignores a slug document and a `self` publication, since both lexicons are `key: tid`. Since then the document and the publication are TID-keyed, and the bundle keeps the document's URI as `stdDocUri` (republish `putRecord`s at it). A legacy `publication/self` was left in place because other documents' `site` point at it. (Corrected in this box 2026-11-07, from at-write's prose.)
> - **A per-author `site.standard.publication` IS created** (TID rkey since 2026-06-02; it was `rkey=self` before) (`publishStdPub`: url, name, description, icon, `preferences.showInDiscover`) — *not* deferred/document-only. `document.site = at://<did>/site.standard.publication/<TID>` (live 2026-11-07: 9 documents name `publication/3mndgo4hhre22`, 2 still name the legacy `/self`).
> - **`textContent` is supported** (optional) — not dropped.
> - **Bundle linkage is via `path: /r/<slug>` + `site`**, not a `content[com.lopecode.runtime]` strongRef. `com.lopecode.runtime` is **unbuilt** (treat as a possible future, not v1).
> - **`com.lopecode.bundle.version` snapshot collection with a version DAG is shipped** (`publishBundleVersion` via atomic `applyWrites`) — the spec lists versioning as deferred v2; that's stale.
>
> The remaining real gaps for the #4978 Bluesky integration are listed in [step 7](#next-steps). The text below is kept for design rationale but the record shape above the line is what's written.

Record written by `_publishStdDoc` as of 2026-05-29 (rkey then the bundle slug; a TID since 2026-06-02, see the box):

```jsonc
{
  "$type":       "site.standard.document",
  "site":        "at://<did>/site.standard.publication/self",  // the author's publication (upserted alongside)
  "title":       "<bundle.title>",
  "path":        "/r/<slug>",                                  // bundle URL relative to publication.url
  "publishedAt": "<first-publish time>",                       // required; PRESERVED across republishes (don't bump discovery feeds)
  "updatedAt":   "<republish time, optional>",
  "description": "<bundle.description, optional>",             // → og:description / bsky card
  "coverImage":  { /* blob ref, <1MB, optional */ },           // = blob of files[bundle.coverImageId] → og:image / bsky thumb
  "textContent": "<optional plaintext>",
  "tags":        ["lopecode", "notebook"],                     // optional
  "bskyPostRef": { /* optional back-link to the companion post, once one exists */ }
}
```

Design rationale (superseded where it conflicts with the box above): field names match the real `site.standard.document` lexicon ([standard.site docs](https://standard.site/docs/lexicons/document/)) — required `site`, `title`, `publishedAt`. `site` accepts an `at://` publication ref (what the code uses) or a plain `https://` URL.

**`site.standard.document` is `key: tid` — confirmed, so it can't share the bundle slug.** The lexicon declares `"key": "tid"` ([MarshalX/atproto](https://github.com/MarshalX/atproto/blob/master/lexicons/site.standard.document.json), [hyperlink-academy/leaflet](https://github.com/hyperlink-academy/leaflet/blob/main/lexicons/site/standard/document.json); slugs/UUIDs cause schema-validation failure). Same trap as `app.bsky.feed.post`. So the document uses a server-minted TID rkey and the bundle stores a **`docUri`** pointer (mirroring `bskyPostUri`): first publish-with-sidecar → `createRecord` the document (TID) → write `bundle.docUri` under CAS; later publishes → `putRecord` the document at that same TID to overwrite. The `site.standard.publication` lexicon is also `key: tid`, which is fine — the deferred shared publication is a one-time record.

`content` is standard.site's open union — `com.lopecode.runtime` is our extension member, and we publish its lexicon under `_lexicon.lopecode.com` too:

```json
{
  "lexicon": 1,
  "id": "com.lopecode.runtime",
  "defs": {
    "main": {
      "type": "object",
      "required": ["bundle"],
      "properties": {
        "bundle": { "type": "ref", "ref": "com.atproto.repo.strongRef" }
      }
    }
  }
}
```

standard.site clients render this as "document with unknown content type"; lopecode-aware clients dereference the bundle and render the runnable thing.

**Bluesky native rendering (announced 2026-05-20, [#4978](https://github.com/bluesky-social/atproto/discussions/4978)).** Bluesky now ingests `site.standard.*` records to construct enhanced link cards (title, description, thumbnail, reading-time from `textContent` if provided). Two concrete asks for publishers:

1. **`associatedRefs` on the companion post's embed.** `app.bsky.embed.external` gained an `associatedRefs[]` field — strong refs to the standard.site record(s) the embed represents. at-write's Share path should populate it:

   ```jsonc
   "embed": {
     "$type": "app.bsky.embed.external",
     "external": { "uri": "https://did-…lopecode.com/r/<slug>", "title": "…", "description": "…" },
     "associatedRefs": [
       { "uri": "at://<did>/site.standard.document/<doc-tid>", "cid": "<doc-cid>" }   // = bundle.docUri
     ]
   }
   ```

   The reciprocal `bskyPostRef` already on the document closes the loop. **Note:** edits to the document record (title/description) do **not** propagate to posts that already embedded `associatedRefs` — Bluesky freezes the embed at post-creation time to avoid misleading retro-edits. Re-Share (which we do via TID-rkey `putRecord`) refreshes the embed.

2. **`<link rel='site.standard.document'>` on served HTML.** The render Worker should emit `<link rel='site.standard.document' href='<bundle.docUri>'>` (the document's TID URI, read from the bundle record) in the `<head>` of bundles served at `did-….lopecode.com/r/<rkey>` (alongside the synthesized `og:*` tags — see [Card metadata](#card-metadata)). That's how Bluesky's link-card crawler discovers the at-uri when somebody pastes a raw lopecode.com URL into a post without going through our Share flow. `rel='site.standard.publication'` is added only if/when a shared publication record lands (v1 is document-only).

Bluesky integration makes the sidecar load-bearing for reach (was: editorial standard.site readers only). The schema doesn't change; the *priority* changes.

### Notebook identity in the rkey

The bundle's `rkey` carries notebook identity, not a version number. Republishing the same notebook overwrites its bundle record at the same URI. Decision recorded 2026-05-04 after the v1 rollout surfaced "duplicates on the feed" as the daily-use cost of TID-versioned rkeys; the identity rule was revised on 2026-05-05 from "main module slug" to "title slug" because a notebook's main is "what view to open" and a notebook's title is "what this thing IS" — composing the same modules under a different title is a different work.

**rkey computation.** Slug derived from the human title and folded into the atproto rkey character set. NFKD-strip non-ASCII so emojis don't survive, collapse non-rkey chars to `-`, trim, lowercase, cap at 64 chars:

```js
// "atproto"          → "atproto"
// "Hello, world!"    → "hello-world"
// "✨ Notebook v2"   → "notebook-v2"
function slugifyTitle(title) {
  const slug = String(title)
    .normalize("NFKD")
    .replace(/[^\x00-\x7F]/g, "")
    .replace(/[^a-zA-Z0-9_.-]+/g, "-")
    .replace(/^[-.]+|[-.]+$/g, "")
    .toLowerCase()
    .slice(0, 64);
  if (!slug) throw new Error(`Cannot slugify title: ${JSON.stringify(title)}`);
  return slug;
}
```

The author DID is *already implied by the repo owning the record*, so a slug-only rkey leaves URIs short and bookmarkable: `at://did:plc:.../com.lopecode.bundle/lopefeed`, `https://did-plc-….lopecode.com/r/lopefeed`. atproto rkey grammar (`[a-zA-Z0-9_~.\-:]{1,512}`) excludes `/` and `@`, so we can't preserve the original `@user/name` shape; URL-encoding doesn't help (`%` is also excluded). The earlier "slugify `bootconf.mains[0]`" rule (2026-05-04) was rejected on 2026-05-05 because main is a view choice, not an identity. The original main is still present in the bundle's bootconf so nothing is lost.

**Publish primitive.** at-write switches from `createRecord` (TID-rkey, append-only) to `putRecord` (caller-chosen rkey, create-or-update):

```js
await xrpc("com.atproto.repo.putRecord", {
  repo: did,
  collection: "com.lopecode.bundle",
  rkey: slugifyTitle(title),
  record: { /* bundle value */ },
  swapRecord: existingCid  // CAS — protects against concurrent edits
});
```

`swapRecord` is atproto's CAS — protects against two clients overwriting each other's edits. First publish omits it; subsequent publishes pass the existing record's CID.

> **⚠️ Correction (2026-08-25, code read).** Shipped at-write does **not** pass `swapRecord` on the bundle. First publish is a bare `putRecord`; republish goes through `publishBundleVersion`'s `applyWrites`, which has no per-op `swapRecord` (at-write carries an explicit comment to that effect). CAS survives only on the `site.standard.publication`/`site.standard.document` sidecars. `tools/atproto-publish.ts` compensates with a re-`getRecord` immediately before the write and aborts on CID drift — a pre-check, not an atomic swap; a browser publish landing inside that window still wins silently.

**Companion post.** Bundles and `site.standard.document` sidecars share the bundle's slug rkey, but `app.bsky.feed.post` is the exception: its lexicon declares `key: tid`, so the PDS rejects slug rkeys (`400 InvalidRequest: Invalid TID string`). The post is therefore created with a server-minted TID rkey on first Share, and the binding is recorded on the bundle (`bskyPostUri` field — see the [`app.bsky.feed.post` schema](#appbskyfeedpost-companion-sidecar)). Re-Share `putRecord`s at the same TID rkey to overwrite, so the timeline still sees one post per bundle.

**Edit-after-publish.** A title-only edit *moves* the bundle to a new rkey (`slugifyTitle` is a pure function of title) — the old record is left behind. That's the right shape for a rename, but means the cleanup surface is load-bearing: the "Manage Publishes" UI is also where you delete the orphan after renaming. A purely structural metadata update (e.g. swapping `files[]` while keeping the title) is a republish at the same rkey under CAS — overwrite, not duplicate.

**Delete.** Bare `deleteRecord` against any owned rkey, exposed today as the `deleteBundle({session, xrpc, rkey})` library function in at-write (no companion-post handling). To clean up the companion post, the caller dereferences `bundle.bskyPostUri` and `deleteRecord`s that URI separately — the post-rkey is opaque (TID, server-minted) and only discoverable via the bundle. The "Manage Publishes" UI will surface this as a Delete button per bundle that walks the bundle → post chain. Note: blob CIDs are reference-counted by the PDS; deleting a record decrements the refs but doesn't necessarily un-pin the blobs (other records or the listBlobs ceiling can keep them alive). Acceptable — bytes are content-addressed, durability is a feature.

**Collision case.** Two bundles under the same DID with the same title slug to the same rkey. Under the current code this is a silent overwrite (putRecord without swapRecord on the second publish, since `getRecord` returns the existing record's CID and the user goes ahead). Acceptable for now: same DID, same title, almost always same intent. If it becomes a footgun the manage UI is where to surface "you have two bundles slug-colliding, rename one."

**Migration.** Existing TID-rkey bundles in users' repos remain valid records — atproto records persist until `deleteRecord`. The "Manage Publishes" UI is the cleanup surface: list, identify duplicates, delete the orphans. New publishes from this point forward use slug rkeys. Worker-side rkey pins (`LOPEFEED_RKEY`, `LEDGER_RKEY`) become permanent constants once each notebook republishes under its slug — no more rkey bumps to promote new builds.

### Sidecar rkey convention

Only the bundle uses the slug rkey. **Both** sidecars (`site.standard.document` and `app.bsky.feed.post`) declare `key: tid`, so neither can reuse the slug; each gets a server-minted TID rkey, and the binding is stored back on the bundle (`docUri`, `bskyPostUri`).

1. `putRecord` for the bundle at `rkey = slugifyTitle(title)`.
2. The document sidecar (`site.standard.document/{tid}`). *First* publish-with-sidecar: `createRecord` (server mints the TID) → write `bundle.docUri = at://<did>/site.standard.document/<tid>` under CAS. *Subsequent* publishes: `putRecord` at the existing TID to overwrite.
3. The companion post (`app.bsky.feed.post/{tid}`), same pattern: *First* Share: `createRecord` → write `bundle.bskyPostUri` under CAS. *Subsequent* Shares: `putRecord` at the existing TID.

Lookup directions:

- *Bundle → document sidecar*: read `bundle.docUri` (one field on the record we already fetched).
- *Bundle → post*: read `bundle.bskyPostUri` (one field on the record we already fetched).
- *Post → bundle*: parse the bundle slug out of the post's `embed.external.uri` (`https://did-<encoded-did>.lopecode.com/r/<bundle-slug>`).
- *Document → post / post → document*: `document.bskyPostRef` and the post's `associatedRefs[]` close the loop directly.

Failure mode: if a sidecar fails, the bundle still lands; sidecars retry out-of-band. A failed `createRecord` leaves the corresponding `docUri`/`bskyPostUri` unset — the next attempt starts fresh.

## How bundles attach to authors

There is no registration step. The author's **DID is the link**, baked into every bundle URI: `at://<did>/com.lopecode.bundle/<rkey>`. Whoever owns the repo at that DID is the author, by atproto construction.

To list one author's bundles, the standard atproto XRPC suffices:

```
GET <pds>/xrpc/com.atproto.repo.listRecords
  ?repo=<did>
  &collection=com.lopecode.bundle
  &limit=50
```

No auth needed (records are public-readable). That's what `lopecode.com/@:handle` does:

1. Resolve handle → DID via `com.atproto.identity.resolveHandle`.
2. `listRecords` for the bundle collection (against the user's PDS, or via `public.api.bsky.app` which proxies for any DID).
3. Render the list.

After Contrail lands (next-steps step 9), the profile page swaps the direct `listRecords` for Contrail's typed XRPC — same answer, with full-text search and recency-sort built in.

### What bundles deliberately don't have

- **No `author` field on the record.** The DID owning the repo is the author. Adding one would invite forgery.
- **No explicit "profile" record they register against.** v1 derives the profile entirely from "this DID's `listRecords`."
- **No `publication` field on the bundle itself.** The `site.standard.document` sidecar can reference a `site.standard.publication` if the author has one — that's how the standard.site reader ecosystem groups documents into a "blog." Not the bundle's concern.

### When curation becomes a feature

If we eventually want pinned bundles, an "about" page, or an author-curated subset of their notebooks, that's a separate record:

- A small `com.lopecode.profile` (mutable, single rkey `self`) listing pinned bundle refs and any human-curated metadata; or
- Just a `site.standard.publication` per author, with their `site.standard.document` sidecars listing into it.

Either way, it's an *additive* layer over the listRecords-derived view. Listed in [Open v1 questions](#open-v1-questions).

### `com.lopecode.module` (one module version)

The schema is `lopecode/lexicons/com.lopecode.module.json`; it is not repeated here. A record is one version of one module: `id` (`@user/name`), `source` (a blob of the compiled module text), `imports` (`{ id, ref }`, `ref` a `com.atproto.repo.strongRef` to the imported version's record), `attachments` (`{ name, encoding, blob }`), `prev` (strongRef to the version it follows, optional), `createdAt`. `key: tid`; a record is never rewritten, a new version is a new record.

- Blobs are content-addressed as in the bundle's `files[]`, so a module record and a bundle in one repo share blobs.
- The schema published is looser than the one brain-x-pds holds (its cell `comLopecodeModuleLexicon`, with `recordSchemas` of `pds_validation` written from it by hand): that one requires `by` (the caller that published) and gives `encoding` the enum `text`/`base64`. A lexicon object allows undeclared fields and a plain string takes either value, so every record brain-x-pds accepts validates against the published schema. The two JSONs differ on purpose; a change to brain-x-pds's is checked against this file by hand.
- Nothing links a bundle to module records yet. Cloud Brain's spec (round 3 of the tracker project `module-lexicon` on cb4, §9 "Later, not this project") leaves bundles referring to module records, and the corpus resolving canonical/stale from records instead of `modules/canonical.json`, to a later project.

## Cloud Brain on atproto

Cloud Brain (`tools/cloud-brain/`, cb4 at `https://cb4.endpointservices.workers.dev`) has its own atproto services, built 2026-10 to 2026-11. Each line is from that service's guide as cb4 ran it on 2026-11-07: Worker `brain-x-NAME`, module `@tomlarkworthy/brain-NAME`, guide `cloud-brain-dev/deploy/@tomlarkworthy/brain-NAME/docs/usage.md` after `bun sync.ts https://cb4.endpointservices.workers.dev` (a checkout not synced that day may predate the module record), or `<brain>/xrpc/com.lopecode.brain.getSource?worker=brain-x-NAME&part=docs`.

| Service | What it does on atproto |
|---|---|
| `brain-x-pds` | The Brain's own PDS. It mints `did:plc` identities for the owner, members and their Workers, with no password or Bluesky account; keeps their signed repos (the keys never leave the service); relays and Bluesky crawl them like any PDS. It holds the `com.lopecode.module` lexicon and refuses a record that does not match it. |
| `brain-x-library` | Keeps lopecode notebooks at `<brain>/library/<name>`, and publishes module versions as `com.lopecode.module` records in the cluster identity's repo. |
| `brain-x-bluesky` | The Brain's Bluesky account: chat DMs in and out of the Brain's inbox, group chats, and the account's feed generator records. |
| `brain-x-feed` | Bluesky feed generators served by the Brain; a caller fills a feed with post URIs, and its `app.bsky.feed.generator` record lives in the Bluesky account's repo. |
| `brain-x-delve` | The Brain's account in Delvetown, a town of people and agents on atproto: mentions and replies reach the inbox, answers go back as replies, and it keeps a record of the bots it meets. |

- **Handles on `cloudbrain.social`** since 2026-11-07: a wildcard AAAA `100::` record and a Workers route `*.cloudbrain.social/.well-known/atproto-did` to the kernel, both made by hand outside the deployer, and brain-x-pds setting `handleDomain=cloudbrain.social`. `root.cloudbrain.social` is `did:plc:4gi7shchl6byhpebkv5qt53d`, the cluster's own identity, on the PDS `https://cloudbrain.social` (its DID document, 2026-12-12; on 2026-11-07 it was `https://cb4.endpointservices.workers.dev`, which still answers `describeRepo` and `listRecords`). Its `/.well-known/atproto-did` answered the DID (200) on 2026-11-07 after that day's kernel deploy of 21:19 UTC, which the hand-made route survived.
- **Module records**: the cluster's repo holds 283 `com.lopecode.module` records of 117 modules (`listRecords`, 2026-12-12). The first is `@tomlarkworthy/ml-library-modules-probe`, 2026-11-07 23:25 UTC; earlier that day the repo listed no collections. `repo` takes the handle or the DID (on 2026-11-07 a handle was `RepoNotFound`; tracker task `pds-repo-param-accepts-handle`, done). `listRecords` there repeats records across pages, tracker task `pds-list-records-paging`; the commands and the workaround are in `knowledge/publishing-and-reading-atproto-records.md`.
- **Two authorities.** The schema record is under `lopecode.com` (the owner's repo, `larkworthy.bsky.social`); the module records are in the cluster's repo (`root.cloudbrain.social`). A reader resolves the schema by NSID, not by the repo a record is in.

## Deferred (v2+)

The early sketch had four lexicons (`module` + `moduleVersion` + `app` + `appVersion`) for cross-notebook module reuse with mutable lineages and immutable versions. v1 doesn't need any of that — bundles are addressed by `at://{did}/com.lopecode.bundle/{slug}`, mutable per notebook id (see [Notebook identity in the rkey](#notebook-identity-in-the-rkey)), and dependencies are resolved at *publish time* by inlining (the file table is the transitive closure).

Three things that would justify revisiting:

- **Cross-notebook module reuse** — if many notebooks want to import the same module without duplicating its bytes. Then: split modules into their own records, addressed by CID; notebooks reference them. *(2026-11-07: started as `com.lopecode.module` for Cloud Brain's services; bundles do not refer to it yet. See [`com.lopecode.module`](#comlopecodemodule-one-module-version).)*
- **Versioned snapshots / "follow across versions"** — *(shipped: `com.lopecode.bundle.version`, rkey `{bundleRkey}--{TID}`, a verbatim snapshot of the bundle before each overwrite, with `previousVersion` chaining them; written by at-write and by CI since 2026-08-25. What follows was the case before.)* Bundles are now mutable per slug (republish overwrites), so the historical version-set is no longer enumerable from `listRecords`. If we eventually want subscribe-to-updates or "show all versions of this notebook" UX, add a separate lineage record (`com.lopecode.line`?) with a `head` ref pointing at the current bundle and a history array (or a parallel snapshot collection with TID rkeys). Additive, not replacing. For now, "follow the author on Bluesky" covers this socially; the deleted-version bytes still exist in atproto blob storage if anyone kept the CIDs.
- **Per-cell records** — for cell-level diff / discussion / live editing. Natural fit for the pairing channel's `define_cell` granularity. Defer until UX demands it.

Until then, the simpler model wins: one notebook per slug, addressed by `at://{did}/com.lopecode.bundle/{slug}`, overwritten in place on republish.

## Capability model (deferred)

Untrusted bundles need to declare what they intend to do — `network: { fetch: [...] }`, `storage`, `dom`, `publish`, `embed` — so at-read can enforce a permission summary before booting the iframe. Today's at-read uses a blanket `sandbox="allow-scripts"`; capability metadata makes that a fine-grained ask. Worth landing in v1 as a small at-read change once the field is decided. Open question is in "v1 plan" below.

## Bluesky reuse

Realistic reuse picture:

**Free**: identity, handles, OAuth, PDS writes, blobs, account follows, posts/likes/replies, custom feed generators.

**Not free**: Bluesky clients won't render `com.lopecode.*` lexicons natively; "follow this module" and "dependency update" semantics live in our app, not theirs.

**Bridge strategy**: when a user publishes/forks/upgrades, optionally also create an `app.bsky.feed.post` linking back to the lopecode object. Custom feed generators can rank these. This gets us into the Bluesky follow graph and existing client UX without requiring Bluesky to understand our records.

## Services

1. **Web app / auth** — OAuth login, session, PDS writes, blob upload. Could be served from a thin worker.
2. **Indexer** — consume firehose / Tap / Jetstream filtered to `com.lopecode.*` (and optionally relevant `app.bsky.*` for the bridge). Compute the graphs above into Postgres or SQLite.
3. **Read API** — hydrate module/app/version pages, dependency trees, feeds, search. The "social brain" read side.
4. **Asset gateway / runtime bridge** — serve module bundles and blobs over HTTPS for the runtime importShim. ATProto blobs aren't browser-ready by themselves; this is where the Leaflet-thread point lands. A small CDN-fronted worker that resolves `did + cid → bytes` is enough for v0.
5. *(optional)* **Bluesky bridge worker** — emit companion posts on publish events.
6. *(optional)* **Custom feed generator** — installable Bluesky feeds for lopecode activity.

We do **not** build a full AppView, a custom relay, or a custom client at start. Indexer + read API + asset gateway is the v0 server footprint.

## What we have today that maps cleanly

| Spec concept | Existing piece |
|---|---|
| Single-file export | `@tomlarkworthy/exporter-3` |
| Multi-module composition | `@tomlarkworthy/lopepage` + bootconf hash DSL |
| Live cell edit (authoring surface) | Pairing channel + MCP tools |
| Files → blobs (uniform mapping) | `<script id="..." type="text/plain" data-mime data-encoding>` ↔ atproto blob in `notebook.files[]` |
| Network/import interception | `knowledge/lopecode-internal-networking.md` |
| Reader is itself a lopecode notebook | `@tomlarkworthy/at-read` runs in the same iframe pattern it serves to readers |

## v0 MVP: a single notebook that publishes and reads lopebooks by DID

The smallest thing that proves the whole stack: one lopecode notebook, three cells, no server-side anything, no indexer. Run it from a `file://` URL, paste a Bluesky handle + app password, publish the running notebook (or another `.html` file) to your PDS, fetch one back by `at://` URI and run it.

### Auth: app passwords

ATProto OAuth requires a public HTTPS `client_id` metadata URL and accepts only registered redirect URIs — `file://` origins are excluded by every reasonable OAuth implementation, and browsers won't honor `file://` as a redirect target. The two ways to get OAuth working from a `file://` notebook both require infra first (hosted client metadata + a loopback or hosted callback that pipes tokens back via `postMessage`). Defer.

App passwords are the file://-friendly path:
- User creates one in Bluesky settings → pastes handle + app-password into the notebook.
- `POST {pds}/xrpc/com.atproto.server.createSession` returns `{accessJwt, refreshJwt, did}`.
- `localStorage` persists tokens across reloads (scoped per file path on file://).
- Real PDS write permissions, including `uploadBlob` and `createRecord`. Revocable independently of main credentials.

Tradeoff: app passwords carry broader scope than fine-grained OAuth scopes will eventually offer. Acceptable for v0; migrate when OAuth infra is worth standing up.

### Lexicon: `dev.lopecode.bundle`

One record type. `files[]` shape: `{id, encoding, blob}` — atproto blob ref carries CID + mimeType + size.

Reference shape: `at://{did}/dev.lopecode.bundle/{rkey}` is the addressable identity. (v1 renames the collection to `com.lopecode.bundle`; the field shape doesn't change.)

### Content-addressed publish

Sizing reality check: across all 39 published notebooks (2,979 script blocks), the largest individual block is 0.32MB — well under the 1MB blob limit. p99 is 0.32MB, median 7KB. Per-file blobs work; per-notebook single-blob doesn't.

Better still: blobs are content-addressed (CID v1, raw codec, SHA-256), and a blob already in a repo gets re-referenced by new records — no re-upload, the existing blob stays pinned. So:

1. For each `<script id data-mime>` block, compute the CID client-side (`crypto.subtle.digest('SHA-256', bytes)` + CID v1 wrap). One tiny WebCrypto call per file.
2. Diff against CIDs already in the user's repo:
   - **Cheap path** (v0): keep a `localStorage` set of CIDs we've ever uploaded from this device. Upload only the misses.
   - **Authoritative path** (later): page through `com.atproto.sync.listBlobs?did={did}` once on session start, cache the set.
3. `uploadBlob` only the new CIDs.
4. Record's `files[]` references all CIDs (new + existing) by content hash.

First publish of a fresh notebook: ~75 uploads (one-time, seconds). Edit one cell in one module → republish: **1 upload**, plus the record write. This is the user's insight: most edits touch a single module, and CID dedup makes everything else free.

Store both the PDS-returned blob ref *and* the locally-computed `sha256` (or full CID) in the `files[]` entry. The PDS ref already carries the CID, so this is no extra storage — it just makes future-publish diffing trivial.

### The notebook: three cells doing real work

1. **Login cell**
   - `viewof creds = Inputs.form({handle, appPassword})` + button.
   - Resolve handle → DID via `com.atproto.identity.resolveHandle` (any AppView, e.g. `public.api.bsky.app`).
   - Discover PDS via `https://plc.directory/{did}` (or `com.atproto.repo.describeRepo`).
   - `com.atproto.server.createSession` → `{did, pds, accessJwt, refreshJwt}` to localStorage.
   - Output: a `session` value other cells depend on.

2. **Publish cell**
   - Input: drag-and-drop a `.html` file, *or* the current notebook's own `document.documentElement.outerHTML`.
   - Walk `document.querySelectorAll('script[data-mime]')` → `{id, mime, encoding, bytes}` table.
   - Compute CID for each, diff against known set, `uploadBlob` the misses.
   - Build `files[]` table, `createRecord` with `collection: "dev.lopecode.bundle"`.
   - Output: the `at://` URI + copy-to-clipboard.

3. **Fetch / view cell**
   - Input: an `at://...` URI or `{did, rkey}`.
   - `com.atproto.repo.getRecord` (no auth needed; PDS records are public-readable).
   - `com.atproto.sync.getBlob?did={did}&cid={cid}` for each file.
   - Reconstruct HTML: emit `<script id={id} type="text/plain" data-mime={mime} data-encoding={encoding}>...</script>` blocks plus the bootloader stub, render via `<iframe srcdoc>` or download.

### Implementation gotchas

- **Bootloader script.** The executable `<script>` at the top of a lopebook isn't a `data-mime` block — it's inline JS. The reconstructor needs a known-good bootloader template. Easiest for v0: treat the bootloader as part of the runtime, hardcoded in the fetch cell, not part of the bundle.
- **PDS endpoint discovery.** Wrap `resolvePds(handleOrDid)` as one cell so login + fetch can share it.
- **Upload concurrency.** ~75 sequential `uploadBlob` calls is sluggish. Cap at 4–8 concurrent. Show progress.

### What v0 deliberately does not do

- No indexer, no read API. Direct PDS access only. Discoverability = "share an `at://` URI."
- No capability declaration. Whatever the notebook was authored to do, runs (within `sandbox="allow-scripts"`).
- No OAuth.
- No fork lineage. Republish creates a new record with a new rkey.
- No companion Bluesky post.
- No importShim rewrite — existing `@user/notebook` resolution stays exactly as it is. The fetched notebook runs because it has the same script-tag structure as a normal lopebook.

v0's `files[]` shape carries forward verbatim into v1's `com.lopecode.bundle` — only the collection name changes.

## v1 plan

v0 proved publish/fetch/render between two endpoints holding the same `at://` URI. v1 makes a published lopebook **shareable, discoverable, and visible to the existing Bluesky social graph** — without inventing a parallel social network.

### What v1 delivers

1. Settled `com.lopecode.bundle` lexicon (we own lopecode.com).
2. Public web proxy per author at `did-….lopecode.com/r/:rkey` (with a flat `lopecode.com/r/:did/:rkey` redirect for embed-card compatibility).
3. Public profile page per author (`lopecode.com/@:handle`) listing their bundles.
4. Companion Bluesky post available on publish (opt-in via "Share to Bluesky") — bundle appears in the author's Bluesky timeline + reachable by Bluesky followers.
5. Custom Bluesky feed (`app.bsky.feed.generator`) surfacing recent lopecode bundles for browse/discovery.
6. `site.standard.document` sidecar so bundles surface in the standard.site reader ecosystem (a long-form publishing community lexicon).

Out of scope: module/moduleVersion split, capability enforcement, custom non-Bluesky notifications, OAuth.

### Records written per publish

Up to four records, all to the author's PDS. Full shapes are in [Schemas (v1)](#schemas-v1):

| Record | Trigger | Purpose |
|---|---|---|
| `site.standard.publication` | always, browser and CI | The author's single publication, upserted at its TID (`url` = the DID subdomain, `name` = `@handle`). Written first: the document's `site` field is its AT-URI. |
| `site.standard.document` | always, browser and CI | Web-metadata representation: `title`/`description`/`coverImage`, `path` = `/r/<slug>`. Makes every publish richly unfurlable (Bluesky plain-URL paste, standard.site readers) and gives the post something to reference. TID rkey, stored on the bundle as `stdDocUri` and re-used as `priorDocUri` so a republish updates in place. |
| `com.lopecode.bundle` | always, browser and CI | Canonical artifact — the file table the user just published. Slug rkey. Written last, so it bakes in the `stdDocUri` the two records above produced. |
| `app.bsky.feed.post` | opt-in ("Share to Bluesky"), **browser only** | Companion post linking to the per-DID web-proxy URL; `associatedRefs` → the document + publication. The only record that **broadcasts** (timeline, replies, reposts, notifications), so CI never writes one; a CI republish carries the existing `bskyPostUri` and the document's `bskyPostRef` forward. TID rkey, stored as `bskyPostUri`. |

**The bundle + document are always written together — they *are* the publish.** Neither broadcasts: both are public records in the author's repo, same category as any other notebook they've published. The opt-in line is drawn at the `app.bsky.feed.post`, because that's the only record that pushes into followers' feeds — drafts and experiments shouldn't auto-spam. (The earlier design also gated the document on Share; that was wrong: it left plain-URL pastes with no rich card, since [step 7d](#next-steps)'s `<link rel>` had nothing to point at, and forced a create-doc-then-post ordering. Always-writing the document removes both problems.) Sidecar URIs aren't derivable from the slug — both are TID-keyed and stored back on the bundle (`docUri`, `bskyPostUri`); see [Sidecar rkey convention](#sidecar-rkey-convention).

After `createRecord` succeeds at-write also calls Contrail's `notify(at://…/com.lopecode.bundle/:rkey)` so the bundle is queryable in the discovery feed immediately, instead of waiting for the next 1-minute Jetstream cycle.

### `lopecode.com` on Cloudflare

We own `lopecode.com`. Stand it up on Cloudflare:

- **Cloudflare Pages** for static surfaces (profile pages, OAuth client metadata + callback page).
- **Cloudflare Worker on `*.lopecode.com`** for the web proxy — wildcard subdomain per encoded DID, serves bundles at their own origin.
- **[Contrail](https://github.com/flo-bit/contrail)** for the indexer/view layer — collection declarations, Jetstream ingestion + backfill, typed XRPC, all running on Workers + D1. Vendored as `vendor/contrail` so the deploy is reproducible from a known-good commit.
- A small **feed-generator Worker** that calls Contrail's typed read endpoint and signs the response.
- **DNS TXT** record `_atproto.lopecode.com` for atproto-side identity (lexicon publication, feed-generator DID).

Why Contrail rather than rolling our own Jetstream listener:

- Handles subscription, cursor, retry, backfill, and collection filtering — we'd otherwise hand-write ~150 lines of Worker code for the same.
- Generates typed XRPC endpoints from collection declarations; profile-page enrichment (`listBundlesByDid`) and any future read views (dependency graph, watches) fall out without extra services.
- Backfill matters: raw Jetstream is forward-only, so a freshly stood-up indexer can't see any bundles published before it started. Contrail walks history.
- Cloudflare-native (Workers + D1) — same target we wanted anyway.

Trade-off: Contrail is pre-alpha; pin a known-good commit. If it ever goes away we re-implement against raw Jetstream — the lexicon and the feed-generator interface don't change.

#### Repository

Source lives in [tomlarkworthy/lopecode.com](https://github.com/tomlarkworthy/lopecode.com), wired into this repo as the `lopecode.com/` submodule. Layout:

```
lopecode.com/
├── pages/                       # Cloudflare Pages app (apex lopecode.com)
│   ├── public/
│   │   ├── @[handle].html       # /@:handle profile page
│   │   ├── r/index.html         # legacy /r/:did/:rkey URL — 302 to did-….lopecode.com
│   │   └── oauth/
│   │       ├── client.json      # atproto OAuth client metadata
│   │       └── callback.html    # postMessages tokens to the opener
│   └── _routes.json
├── workers/
│   ├── proxy/                   # web proxy: wildcard *.lopecode.com
│   │   ├── src/index.ts         # decode Host → DID, fetch bundle, serve HTML
│   │   └── wrangler.toml        # route: *.lopecode.com/*
│   └── feed/                    # app.bsky.feed.generator
│       ├── src/index.ts         # getFeedSkeleton + describeFeedGenerator
│       └── wrangler.toml        # route: feed.lopecode.com
├── contrail/                    # Contrail collection declarations + config
│   ├── src/contrail.config.ts   # collections + feeds (see "Contrail config" below)
│   ├── src/worker.ts            # createWorker(config, { lexicons })
│   └── wrangler.jsonc           # D1 binding + cron */1 * * * *
├── lexicons/                    # com.lopecode.* lexicon JSONs (canonical)
│   └── com.lopecode.bundle.json
├── package.json                 # workspace root, bun
└── README.md
```

#### Contrail config

The whole indexer is a config object. From the docs:

```ts
// contrail/src/contrail.config.ts
import type { ContrailConfig } from "@atmo-dev/contrail";

export const config: ContrailConfig = {
  namespace: "com.lopecode",
  collections: {
    bundle: {
      collection: "com.lopecode.bundle",
      queryable: { createdAt: { type: "range" } },  // ?createdAtMin=...
      searchable: ["title"],                         // FTS5 on D1
    },
    follow: { collection: "app.bsky.graph.follow" }, // for the personalized feed
  },
  feeds: {
    timeline: {
      follow: "follow",            // bundles by people the viewer follows on Bluesky
      targets: ["bundle"],
      maxItems: 500,
    },
  },
};
```

What this gives us out of the box:

- `GET /xrpc/com.lopecode.bundle.listRecords?sort=-createdAt&limit=50` — recency feed of every published bundle. Powers the global "what's new" view.
- `?search=foo` — FTS5 title search across the whole network.
- `?did=did:plc:...` — bundles by a specific author. Powers `lopecode.com/@:handle`.
- `GET /xrpc/com.lopecode.getFeed?feed=timeline&actor=<did>` — bundles by people the viewer follows on Bluesky, fanned out at write time. Reuses existing `app.bsky.graph.follow` records — users don't need to follow lopecode authors twice.

Three operational hooks:

- **Backfill** (`pnpm contrail backfill --remote`) — one-shot historical pull on first deploy. Without it, freshly stood-up indexers can't see bundles published before the cron started.
- **Cron `ingest()`** (1-minute fire) — keeps the index fresh from Jetstream. Already a Worker fit.
- **`notify(uri)`** — at-write calls this synchronously after `com.atproto.repo.createRecord`. Bundle becomes queryable in the feed immediately instead of up-to-60-seconds later.

#### Deployment

- **Pages** (`pages/`) → `lopecode.com` apex via Cloudflare Pages, deployed on push to `main`.
- **Contrail Worker** (`contrail/`) → `wrangler deploy` against the contrail config above; uses `vendor/contrail`'s npm package. Owns its own D1 (binding `DB`); we never write SQL by hand.
- **Feed Worker** (`workers/feed`) → `wrangler deploy`. Public route `feed.lopecode.com`. Calls Contrail's `listRecords` (or `getFeed` for personalized) and reshapes the response into the `app.bsky.feed.generator` skeleton format. Trivial: ~30 lines.
- **Secrets**: feed-generator signing key in `wrangler secret` (used to sign feed skeletons). The OAuth surface needs no secret — `client.json` is public; the callback handles a public-client flow.
- **DNS**: `lopecode.com` → Pages; `feed.lopecode.com` → feed Worker; `contrail.lopecode.com` (or just an internal route) → Contrail Worker; `_atproto.lopecode.com` TXT for atproto identity.

### Server components

Three static surfaces (no per-user state) and two dynamic ones:

| # | What | How |
|---|---|---|
| 1 | **Web proxy** `did-plc-….lopecode.com/r/:rkey` (with `lopecode.com/r/:did/:rkey` redirecting to it) | Wildcard-subdomain Worker; resolves DID → bundle, serves it directly at a per-DID origin. **Top-level navigation, no sandbox.** This is the surface for non-atmosphere visitors arriving via Bluesky embed cards / plain web links / RSS — the bundle behaves like a normal webpage (storage, bookmarks, real fetch). Distinct from the in-notebook reader, which stays sandboxed. |
| 2 | **Profile page** `lopecode.com/@:handle` | v1 ships a static-HTML stub (handle → DID → direct `listRecords`). Long-term: apex Worker resolves the handle and opens the **Ledger** notebook (`@tomlarkworthy/ledger`) with `?did=` in the hash. See [Design references](#design-references). |
| 3 | **OAuth surface** `lopecode.com/oauth/client.json`, `/oauth/callback`, `/oauth/relay/<state>` | Static client metadata + callback page that POSTs to the server-side relay (Cloudflare Cache API, 5-min TTL, delete-on-read, keyed by `state`). The notebook polls the relay. See [Auth](#auth). |
| 4 | **Indexer** | [Contrail](https://github.com/flo-bit/contrail) on Workers + D1, vendored at `vendor/contrail`. One `contrail.config.ts` declares `com.lopecode.bundle` (recency + FTS title search) and a `timeline` feed over `app.bsky.graph.follow`. Contrail handles Jetstream + backfill + typed XRPC. |
| 5 | **Bluesky feed generator** at `feed.lopecode.com` | Cloudflare Worker implementing the `app.bsky.feed.generator` XRPCs (`getFeedSkeleton`, `describeFeedGenerator`). For showing a "lopecode" feed *inside Bluesky clients* — distinct from the in-lopecode discovery feed (the **Edition** notebook, see [Design references](#design-references)), which is what most lopecode users see. |

That's it. Nothing else needs to live server-side for v1.

The lopecode-side discovery + profile + activity-panel surfaces (the Edition, the Ledger, the Inbox) are themselves notebooks — published on atproto, served via the same web-proxy path everything else uses. They appear under [Design references](#design-references) and as steps 11–13 of [Next steps](#next-steps).

### Two read surfaces

A bundle is read in one of two contexts, each with its own origin model and its own threat shape:

| | In-notebook reader | Web proxy |
|---|---|---|
| Where | `at-read` inside any lopecode notebook | `did-plc-….lopecode.com/r/:rkey` |
| Audience | Atmosphere-native — surfing across many bundles | Non-atmosphere visitors landing via Bluesky / RSS / plain web |
| Iframe origin | `blob:null/...` (built locally) | per-DID subdomain on `lopecode.com` |
| Sandbox | `allow-scripts` (no storage, blocks UX hijacking) | none (it's a top-level navigation, not embedded) |
| Storage | none — surfing only, not committing to run | works — bundle is a "real tool" for the visitor |
| Fetches via | direct PDS / AppView | Worker resolves the bundle, serves the HTML |

The web proxy is bootstrap infrastructure for the open web. Atmosphere-native users never need to hit it; their surfing happens in-notebook against PDSes directly.

### Auth

atproto OAuth requires a fetchable `client_metadata.json` whose URL matches the registered `client_id`. `file://` and `blob:` origins (where lopecode notebooks run) aren't fetchable, so the PDS can't validate them as OAuth clients. The notebook itself can never participate in the OAuth dance.

Two-tier model:

- **v0 / fallback: app passwords.** at-write already works this way; documented limitation. Keep this path forever — it works offline, no `lopecode.com` dependency.
- **v1: OAuth via `lopecode.com`.** Hosted `client_metadata.json` at `https://lopecode.com/oauth/client.json`. The notebook itself runs the PAR + PKCE + DPoP flow (`@tomlarkworthy/atproto-login`): mints a 192-bit `state` nonce, generates a non-extractable DPoP keypair (kept in IndexedDB), pushes the auth request to the user's PDS, opens a popup at the resulting authorization URI, and polls `https://lopecode.com/oauth/relay/<state>` for the callback params. The callback page at `https://lopecode.com/oauth/callback` POSTs whatever the auth server hands it to the relay (Cloudflare Cache API, 5-minute TTL, delete-on-read). The notebook redeems the code with PKCE verifier + DPoP proof against the PDS token endpoint, persists the DPoP-bound `{accessJwt, refreshJwt, did, pds, dpopKey}` in IndexedDB, and refreshes on its own. The lopecode.com side is stateless — short-lived encrypted-by-state slots, not a session store. Why a server relay rather than `window.opener.postMessage` / `BroadcastChannel`: notebooks run on origins that don't match the callback origin (`file://`, `did-….lopecode.com`, etc.), and COOP severance plus Chrome's storage partitioning silently break the browser-only paths.

Either auth path produces the same session shape (`{accessJwt, refreshJwt, did, pds}`); at-write's xrpc helper doesn't care which one minted it.

### Lexicon migration

v0's handful of `dev.lopecode.bundle` records on chain are abandoned in place — no migration. They were experiments. v1 publishes to `com.lopecode.bundle` (same `files[]` shape; the rename is the only schema change). at-read can keep accepting `dev.lopecode.bundle` for posterity if the historical records matter, but the discovery feed only indexes `com.lopecode.bundle`.

### Sidecar discipline

Following [the official threadgate / Bluesky-extension guidance](https://docs.bsky.app/blog/posts/wishful-fields): never extend `app.bsky.*` records with custom fields. Always write a separate record in our namespace alongside. Same `rkey` convention where it makes sense, so a fetcher can predict the sidecar URI.

### Trade-offs

- **Three writes per publish.** Each is small and parallel. Failure mode: bundle record can land while companion post or document fails — at-write should retry the sidecars but not block the bundle (canonical artifact is what matters).
- **Bluesky reach depends on a working web proxy.** If `*.lopecode.com` is down, embed cards break for non-atmosphere visitors. Atmosphere users are unaffected — the in-notebook reader doesn't go through `lopecode.com` at all.
- **Custom feed visibility depends on registration.** Feed generator must be published (its URI registered with `app.bsky.feed.generator` record) and discoverable; until users explicitly subscribe, only feed-curators see it.

### Open v1 questions

- **Capability metadata**: declare on `com.lopecode.bundle` (`{networkAccess, allowedOrigins, usesEval, ...}`)? Reader sandbox is currently blanket `allow-scripts`; capability declarations let us surface a permission summary before the iframe boots. Reasonable to land in v1; small at-read change.
- **Author profile shape**: pure derived view (live `listRecords`) is enough for v1, but eventually we'll want a `com.lopecode.profile` record (display name, avatar, pinned bundles) — or, more pragmatically, just reuse `app.bsky.actor.profile`. A `site.standard.publication` is a separate axis: it brands the standard.site/Bluesky *card* (icon + theme), not the lopecode profile. v1 ships no publication (document-only cards). The cheapest branded-card upgrade is **one shared lopecode publication** (project DID, cross-repo strongRef from every document/post) — uniform branding, zero per-author records, and the constant cream/ink/accent palette finally justifies `basicTheme`. Per-author "bring your own publication" (reuse the bsky avatar's blob CID for `icon`) is a further-out v2 step.
- **Comments**: Bluesky replies on the companion post are the v1 answer. A per-bundle thread root that's *not* a Bluesky post is a v2 concern.
- **File provenance** (idea, needs more thought): today a file's `name` (`@user/module`) is convention only — bytes have no owner, the bundle's signing DID just attests "I publish these `(name, CID)` pairs." Anyone can publish a file called `@tomlarkworthy/atproto` containing arbitrary bytes; nothing in the system stops it. A `provenance` field on each manifest entry could point at a canonical publishing event:

  ```json
  { "name": "@tomlarkworthy/atproto",
    "blob": { "$link": "bafy_X" },
    "provenance": "at://did:plc:tomlark/com.lopecode.bundle/abc" }
  ```

  Resolution: fetch that bundle, confirm the DID's signature, confirm the named entry there has the same CID. That cryptographically traces the bytes back to tomlark's repo. Forks would inherit `provenance` for unchanged files and drop (or replace) it for modified ones, giving "unbroken chain back to original publisher" as a verifiable property when present and a visible "modified by Bob" warning when absent. Open: whether to bake this into v1's `com.lopecode.bundle` lexicon, defer to a v2 with cross-notebook module reuse, or skip in favour of a pure social/reputation model.

## v1.1: RSS bridge

After v1 ships, expose RSS feeds for "follow without joining atproto." Universal substrate — every feed reader supports it, every blog ecosystem expects it, no protocol negotiation.

Two endpoints, both Cloudflare Workers wrapping Contrail:

| Endpoint | Source |
|---|---|
| `lopecode.com/feed.xml` | Contrail `listRecords?sort=-createdAt&limit=50` — global recency feed |
| `lopecode.com/@:handle/feed.xml` | resolves handle → DID, then Contrail `listRecords?did=…&sort=-createdAt` — one author's notebooks |

Each `<item>`:

```xml
<item>
  <title>{notebook.title}</title>
  <link>https://lopecode.com/r/{did}/{rkey}</link>
  <guid isPermaLink="false">at://{did}/com.lopecode.bundle/{rkey}</guid>
  <pubDate>{notebook.createdAt}</pubDate>
  <description>{site.standard.document.summary || ""}</description>
</item>
```

`Cache-Control: public, max-age=300` so feed readers don't hammer Contrail. ~30 lines of Worker code per endpoint; one shared XML serializer.

Worth doing once v1's web proxy and indexer are stable. No new records, no new auth, no new lexicon — pure derived view over what v1 already produces.

## Next steps

Bottom-up order. Each step independently shippable; earlier steps unblock later ones. Status as of 2026-05-02 — ✅ shipped, ☐ outstanding.

Public links go through `lopecode.com` from day one, so the *URL* people share on Bluesky / RSS / plain web is stable and branded regardless of where rendering actually happens.

**Foundation**

1. ✅ **Rename `dev.lopecode.bundle` → `com.lopecode.bundle`** in at-write and at-read. v0 records abandoned in place.
2. ✅ **at-read prefills from URL hash.** `…/atproto.html#at=at://did/com.lopecode.bundle/rkey` auto-loads.

**lopecode.com infra (gates all sharing)**

3. ✅ **Cloudflare project stood up**: zone, DNS (wildcard `*` AAAA), Universal SSL for `*.lopecode.com`, Pages skeleton wired to the `lopecode.com/` submodule, apex Worker on the wildcard route forwarding by Host.
4. ✅ **Web proxy Worker** at `*.lopecode.com/r/:rkey`. Apex Worker decodes `Host` → DID, forwards to the `lopecode-render` Worker via service binding. Render Worker resolves the PDS, fetches the bundle record + blobs, and serves composed HTML at the per-DID origin (top-level navigation, no sandbox, real storage, bookmarkable). Skipped the planned 302-to-GitHub-Pages MVP; went straight to inline render. Render path drives exporter-3's `lopebook` cell with bundle files emitted directly as `<script>` blocks — re-running the full `book` pipeline against bundle bytes is the wrong shape (bundle is `book`'s output, not its input). DID encoding: `did:plc:abc` → `did-plc-abc.lopecode.com`. atproto blobs cached at the edge (`cf.cacheTtl: 31536000`) since CIDs are immutable; system modules share CIDs across every bundle so this also warms cross-bundle. First-render ~7s (cold blobs), repeat ~700ms.
5. ✅ **OAuth surface** at `lopecode.com/oauth/client.json` + `/oauth/callback` + `/oauth/relay/<state>`. Static client metadata + a callback page that POSTs the params to a server-side relay (Cloudflare Cache API, 5-minute TTL, delete-on-read, keyed by the OAuth `state` nonce). `@tomlarkworthy/atproto-login` runs the full PAR + PKCE + DPoP flow against the user's PDS, opens the auth popup, polls the relay for the callback params, and exchanges the code for a DPoP-bound access/refresh pair. at-write consumes a `loginWidget` builder factory + `session` + `xrpc` from atproto-login (no bundled auth). atproto's `client_id` is the lopecode.com URL, stable across rendering-host changes. App-password fallback retained but de-emphasized. Why a server relay rather than `window.opener.postMessage` or `BroadcastChannel`: the notebook origin (file://, did-….lopecode.com, etc.) typically differs from the callback origin, and COOP severance + Chrome storage partitioning silently break the browser-only paths.

**Sharing**

6. ◐ **Companion `app.bsky.feed.post` on publish** in at-write. *(2026-11-07: built with a TID rkey and `embed.external.associatedRefs` to the document and publication, opt-in, in lopecode PR #191, and seen live on 2026-05-30 by the session that built it; the status mark was not revisited.)* After bundle publish, the success card surfaces a "Share to Bluesky" panel (textarea pre-filled with title + per-DID lopecode.com URL); clicking writes an `app.bsky.feed.post` with `app.bsky.embed.external` pointing at `https://did-…lopecode.com/r/:slug`. Opt-in rather than automatic by design — not every bundle deserves a public post (drafts, experiments). **Required follow-up (2026-05-05):** the original implementation reused the bundle's slug rkey for the post, but the Bluesky lexicon enforces `key: tid` and the PDS now returns `400 InvalidRequest: Invalid TID string`. Switch to TID rkey: first Share → `createRecord` (server mints TID) → `putRecord` bundle to set `bskyPostUri`; later Shares → read `bundle.bskyPostUri` and `putRecord` post at that same TID to overwrite. See [`app.bsky.feed.post` schema](#appbskyfeedpost-companion-sidecar) for the full flow.
7. ◐ **`site.standard.document` sidecar** — *largely built* (`publishStdDoc`/`publishStdPub`/`publishToStdSite` in at-write, wired into the Ledger; TID-keyed document and per-author publication since 2026-06-02, the document's URI kept on the bundle as `stdDocUri`; see the [status box](#sitestandarddocument-editorial-sidecar)). What's already done: the document + publication record writes, `path`/`site`/`publishedAt`/`description`/`coverImage`/`tags`/`textContent` fields, scope upgrades. **Remaining gaps** for the #4978 Bluesky link-card integration (all need a live paired session to implement + verify against a PDS):
    - **7a. Card metadata into the bundle + head.** The bundle record is currently `{title, files, createdAt}` only. Cover image = a normal **file attachment** (base64 `<script>` block), *not* a new blob. Add `description` + `coverImageId` (pointer into `files[]`) to the bundle record in `_publisher`; teach exporter-3 to take `{description, cover}` params, write the cover attachment, and bake `<title>`/`og:description`/`data:` `og:image` into the HTML head. Then feed `description` + the cover blob (`files[coverImageId].blob`) into the existing `publishToStdSite`/`publishStdDoc` call (which already accept `description`/`coverImage`). See [Card metadata](#card-metadata).
    - ✅ **7b. `associatedRefs` on the companion post.** *(Done: lopecode PR #191, commit `0ca06d8`; the refs are the TID document and publication, not the slug and `/self` below.)* Was: `associatedRefs` exists nowhere yet. Once the companion `app.bsky.feed.post` (step 6) writes the embed, populate `embed.external.associatedRefs[]` with **both** strong refs (per #4978's example): the document (`at://<did>/site.standard.document/<slug>` — derivable from the shared slug) and the publication (`at://<did>/site.standard.publication/self`).
    - **7c. Crawler discovery on served HTML.** *(2026-11-07: the document link is built from the bundle's `stdDocUri`, a TID URI, and the publication is TID-keyed; the slug and `/self` URIs below are the 2026-05 plan.)* Render Worker emits `og:image` (from `files[coverImageId]`) + `<link rel='site.standard.document' href='at://<did>/site.standard.document/<slug>'>` and `<link rel='site.standard.publication' href='at://<did>/site.standard.publication/self'>` at `did-….lopecode.com/r/:rkey`, for plain-URL pastes that bypass Share.

    Note: the in-session "TID + `docUri`", "document-only / publication deferred", and "always-publish (not opt-in)" discussions are superseded — the shipped design is shared-slug + per-author publication, invoked via the Ledger's explicit "publish to standard.site" action. Whether to also auto-write the document on every bundle publish (the [Records written per publish](#records-written-per-publish) framing) is a separate product call, not yet wired.

**Profile + discovery**

8. ✅ **Profile page (v1, static HTML stub)** at `lopecode.com/@:handle`. Client-side handle→DID + `com.atproto.repo.listRecords?collection=com.lopecode.bundle`. Holds the URL until the Ledger notebook (step 11) replaces it.
9. ✅ **Contrail indexer** at `contrail.lopecode.com`. `vendor/contrail` npm, `contrail.config.ts` declares `com.lopecode.bundle` + `app.bsky.graph.follow`, D1-backed (`lopecode-contrail`), 1-minute jetstream cron, on-demand backfill via `?actor=`. Reached via service binding from the apex (custom-domain precedence is unreliable under wildcard routes).
10. ✅ **`notify(uri)` in at-write** after `createRecord`. Fire-and-forget `POST https://contrail.lopecode.com/xrpc/com.lopecode.notifyOfUpdate` with `{uri: created.uri}`; failures are silent (jetstream cron is the safety net). Verified end-to-end: bundle `3mkwwfbzfzd2w` was queryable in Contrail within seconds of publish, well under the 60s cron interval.

**Social layer (notebooks, per [Design references](#design-references))**

11. ✅ **Ledger profile notebook** — `@lopecode/ledger` (`lopecode/notebooks/ledger.html`). Reactive `params` cell reads `location.pathname` (`/@handle`), `&handle=`, and `&did=` from the hash via `Generators.observe`; resolves handle → DID via `com.atproto.identity.resolveHandle`; lists bundles via Contrail's `com.lopecode.bundle.listRecords?did=…`; looks up `app.bsky.actor.getProfile` + `plc.directory` for identity. Renders identity strip, deduped-by-CID stat ribbon (bundles · modules · unique files · unique bytes), 12-week `Plot.rectY` publish-cadence histogram, and an `Inputs.table` with format-callbacks linking titles to per-DID web-preview URLs. Notebook is self-publishing: bundles at-write + atproto-login + atproto + safe-local-storage; landing hash `S100(ledger,module-selection,exporter-3,at-write)` with all four as tabs. Apex Worker proxies `lopecode.com/@:handle` to the published bundle (`LEDGER_RKEY` constant); URL bar stays clean. The cybernetic-table direction from `profile.jsx::ProfileVariantB`; module-starburst + import-gravity + sparkline-per-row deferred until 12 (Edition) lands so the design rev can include them once.
12. ✅ **Edition feed notebook (Lopefeed)** — `@lopecode/lopefeed` (`lopecode/notebooks/lopefeed.html`). Editorial discovery feed driven off Contrail's `listRecords?sort=-createdAt`; apex Worker serves it as the homepage at `lopecode.com/` via the `LOPEFEED_RKEY` pin in `lopecode.com/src/worker.js`. Downloads are **PDS-direct** — the per-bundle button calls `downloadBundle(did, rkey)` which goes plc.directory → `com.atproto.repo.getRecord` → per-blob `com.atproto.sync.getBlob` and reassembles the `<script id data-mime>` table + lopebook chrome client-side via `composeBundle()`, bypassing the lopecode.com render Worker entirely. The shared download primitives (`composeBundle`, IndexedDB cache `idb`) live in `@tomlarkworthy/atproto`; at-read re-exports them, lopefeed imports from atproto directly. Companion-bsky thread on the right rail and click-to-load preview affordance from `feed-c.jsx` are deferred for design polish; the cybernetic-table direction is also deferred so the next design rev can include lopefeed + ledger together.
13. ☐ **Inbox panel notebook** — `@tomlarkworthy/inbox`. A panel module that drops into any lopepage layout slot (S25 alongside other modules). Reads Contrail's recency feed for `app.bsky.graph.follow` targets; sub-tabs for *feed*, *mentions*, *forks*, *publish*. Per `panel.jsx::PanelVariantA`.
14. ◐ **Bluesky `app.bsky.feed.generator` Worker** at `feed.lopecode.com`. `lopecode.com/feed/` worker, reached via service binding from the apex (`feed.lopecode.com` → `FEED`). Implements `app.bsky.feed.getFeedSkeleton`, `app.bsky.feed.describeFeedGenerator`, and `/.well-known/did.json` for `did:web:feed.lopecode.com`. Original v1 skeleton mapped bundle URI → companion post URI via the shared-rkey convention (`com.lopecode.bundle/{rkey}` → `app.bsky.feed.post/{rkey}`); the 2026-05-05 lexicon-rejection finding (post rkey must be a TID) breaks that derivation. **Required follow-up**: skeleton must read each bundle's `bskyPostUri` (added to the lexicon on the same date) — either by fetching each bundle as part of the skeleton response or by indexing `bskyPostUri` in Contrail and reading it alongside the listRecords result. Bundles with no `bskyPostUri` (no Share, or pre-2026-05-05) are skipped — the feed only surfaces deliberately Shared bundles by design. The feed-generator record is registered under `did:plc:a5yddar7vebmgjithmy4skj6` (`@trendingnotebooks.bsky.social`) — kept separate from the human author DID so the Bluesky-side branding can be project-themed. AppView verified: `getFeedGenerator` returns `isOnline: true, isValid: true`. Pin: `https://bsky.app/profile/trendingnotebooks.bsky.social/feed/lopecode`.

    **Companion-post coverage** is the next concern, not the infra. The "Share to Bluesky" panel in at-write is opt-in by design (drafts shouldn't auto-spam), so most bundles don't have a companion post and don't surface in the feed. Auto-share would defeat the design intent. The deferred path: turn `@trendingnotebooks` (which is already a curatorial bot — it weekly-posts top trending Observable notebooks) into the editorial source for this feed by **post-on-traction**: a small worker listens to Contrail for new `com.lopecode.bundle` records, watches for engagement signals (likes ≥ 1 on the author's existing companion post, or some equivalent low-bar threshold), and only then has `@trendingnotebooks` write its own companion post. Skeleton query then becomes "trendingnotebooks' own posts whose embed.external.uri is on lopecode.com," giving the bot editorial control and avoiding raw-publish noise. The current "every author's companion post" mapping keeps working until that lands.

**v1.1**

**Notebook identity (decided 2026-05-04, revised 2026-05-05, see [Notebook identity in the rkey](#notebook-identity-in-the-rkey))**

15. ◐ **Manage Publishes UI** — bulk-delete shipped in Ledger 2026-05-05, edit-title still outstanding. Design source: [Lopecode Social Layer (Claude Design)](https://api.anthropic.com/v1/design/h/pn_EcSpIQg4PHrYBi5lMUQ?open_file=Lopecode+Social+Layer.html) — same vocabulary as the existing Ledger table; the `profile-selection` artboard shows the signed-in bulk-action bar, `profile-signedout` shows the auth invite. Lives in `@lopecode/ledger` rather than `atproto.html` because the Ledger is *already* a per-author table of `com.lopecode.bundle` records — gating row-selection on `currentSession.did === ledger.did` and adding a sticky bulk-action bar costs an order of magnitude less than building a parallel surface. **Shipped 2026-05-05 (bulk-delete):** `viewof ledgerTable` is `Inputs.table(rows, {multiple: isOwner, required: false})` (the `required:false` is load-bearing — without it, an empty selection is reported as the full data array, which would mis-light the bar with all rows); auth strip above the table swaps between `loginWidget()` invite (signed-out) and a "● this is your ledger" identity strip (signed-in to the same DID); a `bulkBar` cell renders a sticky bottom bar when `isOwner && ledgerTable.length > 0`, calling `deleteBundle({session, xrpc, rkey})` per selected row and bumping a `bundlesRefresh` mutable to refetch. Cancel button bumps the same nonce so Inputs.table's reference-tracked selection drops to none. **Still outstanding:** Edit-title flow (`putRecord` with edited title/etc — would re-slug under the 2026-05-05 identity rule, so it's effectively rename = delete-old + create-new under a new rkey, which means it has to coordinate with delete; left as the next step). With step 16 shipped, every author who used at-write before 2026-05-04 has TID-rkey legacy bundles on the feed alongside their slug-rkey publishes; renaming a title under the 2026-05-05 identity rule also leaves a slug-rkey orphan — both are cleaned up here. Zero schema changes.
16. ✅ **at-write switches to `putRecord` with slug rkey** (2026-05-04, revised 2026-05-05). `rkey = slugifyTitle(title)` — bundle identity is its human title (`"malleable"` → `malleable`, `"Hello, world!"` → `hello-world`), not its main module. Republishing the same notebook (same title) overwrites the bundle record at the same URI. `swapRecord` (CAS) protects against concurrent edits. Original 2026-05-04 rule was `slugifyMain(bootconf.mains[0])`, revised when opening a notebook against a different main (e.g. `@tomlarkworthy/atproto.html` viewing `@tomlarkworthy/malleable`) overwrote the wrong bundle — main is "what view to open," title is "what this thing IS." Existing TID-rkey bundles remain valid records, cleaned up via step 15. Worker-side rkey pins (`LOPEFEED_RKEY`, `LEDGER_RKEY` in `lopecode.com/src/worker.js`) become permanent constants once each notebook republishes under its slug — no more rkey bumps to promote new builds. *Companion-post correction (2026-05-05):* the original "post shares the slug rkey" rule was rejected by the PDS (`app.bsky.feed.post.key: tid`); see step 6 follow-up — post uses TID rkey, bundle stores `bskyPostUri`.
16a. ✅ **Render Worker ETag/304** (2026-05-05). Slug rkeys made `did-{}.lopecode.com/r/{rkey}` URLs stable across republishes — without revalidation, the prior `max-age=300` would have served stale builds for 5 minutes per edge after every publish. Switched the render Worker to `cache-control: public, max-age=0, must-revalidate` with `ETag = record.cid`, and per-blob CID for `?file=`. Revalidation cost is one cheap getRecord call.

**v1.1**

17. ☐ RSS bridge at `lopecode.com/feed.xml` and `lopecode.com/@:handle/feed.xml` — see [v1.1 RSS bridge](#v11-rss-bridge).
18. ☐ **Publish to atproto directly from observablehq.com.** `@tomlarkworthy/at-write` and `@tomlarkworthy/exporter-3` are already Observable notebooks; an author working on observablehq.com can in principle `import {publisher} from "@tomlarkworthy/at-write"` and publish without ever exporting to HTML. Today the canonical flow is *Observable → jumpgate → bundled HTML → open HTML → click Publish*; direct publish collapses that to *Observable → click Publish*, which is where authors actually live (per CLAUDE.md "ObservableHQ.com is the canonical source code"). Lower friction = more publishes = denser feed. **Hurdles to validate:** (a) the OAuth flow uses lopecode.com's `/oauth/relay/<state>` worker — confirm CORS works from observablehq.com origin and that the popup-bridging path doesn't hit a different storage-partitioning corner than the file:// case; (b) `exportToHTML` from exporter-3 captures the running runtime — verify it produces the same bundle bytes inside Observable's iframe environment as it does in lopecode (system-module CIDs need to match for cross-publish blob dedup to keep working); (c) bootconf reading — at-write currently dereferences `document.getElementById('bootconf.json')` for the (now-removed) main-slug rule, but title-slug doesn't need it; double-check no other code paths assume lopecode chrome; (d) the Ledger profile + Lopefeed homepage need to keep working when a bundle was published from Observable rather than lopecode (should be fine — bundle bytes are bundle bytes — but worth a smoke test). v1.1 because it's a marketing/distribution move (meet authors where they are) rather than a structural one. Bigger version: an Observable notebook *template* with the publish panel pre-imported, so a click-to-fork on observablehq.com gives someone a ready-to-publish atproto-aware notebook.

Steps 1–6, 8, 9, 10, 11, 12, 14, 16, 16a are done. Remaining v1 work: 7 (standard.document sidecar), 13 (Inbox), 15 (Manage Publishes UI — `deleteBundle` library function shipped 2026-05-05, UI still outstanding); then 17 (RSS) and 18 (publish from observablehq.com) for v1.1. Step 15 is now load-bearing for two cleanup classes: pre-2026-05-04 TID-rkey legacy records, and slug-rkey orphans from title renames under the 2026-05-05 identity rule. The "static HTML profile" at step 8 has been superseded by the Ledger notebook (11); the homepage is served by the Lopefeed notebook (12); the Bluesky-side discovery feed is live but sparsely populated until companion-post coverage improves (see step 14's deferred post-on-traction path).

## CI publishing (atproto as an upstream target)

Added 2026-08-25. Built by two research passes + one implementation pass (Opus 5 subagents); runnable evidence in `scratch/agent-atpub/` (`t1`–`t9` probes). Status: **live** — three green credentialed runs on 2026-08-25 (lopebooks 32814392059 + 32820057761, lopecode 32819951823) publishing virtual-monorepo (×2), ledger, and lopefeed, with PDS-verified `previousVersion` chains. Armed notebooks: `@tomlarkworthy_virtual-monorepo` (lopebooks), `ledger`, `lopefeed`, `atproto` (lopecode) — atproto armed 2026-08-25 against its existing bundle (6 prior snapshots; run 32821501531: 1 uploaded / 88 reused, snapshot `atproto--3mtvc2yultkjk` chains to tip `atproto--3mnehmmt7t2xa`, description/bskyPostUri/stdDocUri carried, createdAt preserved — the publisher notebook now publishes itself).

### Declaration

A notebook's sibling spec `.json` (the file `lope-sync.ts spec-sync` maintains) may carry a top-level `publish` key:

```jsonc
"publish": {
  "atproto": {
    "did":  "did:plc:j7nm3lrd5h7fm3sfhcv3lhfv",
    "rkey": "tomlarkworthy-virtual-monorepo",
    "title": "Ledger",      // optional: pins the published title; else HTML <title>, else prior record
    "auto": true            // arms CI; declared-but-unarmed records the address without automating
  }
}
```

`title` exists because some notebooks' `<title>` is a module id (`@tomlarkworthy/ledger`), not the human title on the live bundle — publishing without the pin would downgrade it (caught in the 2026-08-25 ledger/lopefeed dry-run). Precedence: `decl.title` > HTML `<title>` > prior record's title.

Why the sidecar and not elsewhere: 233/233 notebooks have one, the pre-commit hook fails a notebook without one, `spec-sync` preserves unknown top-level keys (verified 2026-08-25: a spec-sync pass over the declared notebook kept `publish` and updated only the module hash), and it lives in the repo whose push triggers the workflow. `lope-jumpgate.js` regenerates sidecars wholesale, so it now carries `publish` across, next to the existing `theme` carry. Rejected: `modules/canonical.json` (keyed by module; a bundle is a notebook — `atproto.html` hosts three modules and one bundle), `bootconf.json` (boot config inside a 2.4MB file that would ship inside the published bundle), a root manifest (second registry, nothing enforces an entry).

**The rkey is declared, never derived.** at-write derives `rkey = slugifyTitle(title)`; measured against the 10 live bundles on 2026-08-25, only 1 current notebook title round-trips to its live rkey. A CI publish that derived the rkey would have minted orphan records for 9 of 10 — including `tomlarkworthy-virtual-monorepo`, whose title changed on 2026-08-24. Declaring the rkey also decouples title edits from identity, which the browser flow still fuses.

### The tool: `tools/atproto-publish.ts`

Imports the publisher cells headlessly rather than copying them (CLAUDE.md tip 17). Since the 2026-08-25 Tier 1 refactor the publish core itself is a library cell: `publishBundle` / `extractFiles` / `extractCard` / `knownCidsFromPds` / `notifyOfUpdate` / `listBundleVersions` / `utils` / the standard.site writers `publishToStdSite` + `publishStdPub` + `publishStdDoc` + `getStdDoc` from `@tomlarkworthy/at-write`, `xrpc` + `createAppPasswordSession` from `@tomlarkworthy/at-login`, `resolvePds` from `@tomlarkworthy/atproto` — all extracted at runtime from the `--publisher` HTML (the canonical `lopecode/notebooks/atproto.html`) via `sync-module.ts`'s exported `extractModuleContent` — the corpus's byte-span block extractor, which handles phantom nested `<script id="` occurrences an ad-hoc regex gets wrong — and loaded via `notebook-import.ts` with overrides (`DOMParser` from linkedom, in-memory `safeStorage`, `indexedDB: {}`). What remains tool-side is CI policy, not publishing mechanics: declaration resolution, the no-op gate, `--allow-new` refusal, carry-forward, the pre-write CAS re-read (582→464 lines across the refactor; the browser widget's `onPublish` calls the same `publishBundle`). The on-disk notebook HTML **is** the exporter-3 serializer output, so `extractFiles(html)` under linkedom reproduces published blob CIDs byte-for-byte — the standing assumption the whole tool rests on, re-checked on every run by the CID diff against the live record.

Behaviour that deliberately differs from the browser widget:

| concern | browser (at-write) | CI tool | why |
|---|---|---|---|
| rkey | `slugifyTitle(title)` | declared in sidecar | 9/10 derivations wrong, above |
| unknown rkey | silent create | refuse without `--allow-new` | a silent create orphans the live bundle |
| re-run same content | new version snapshot every publish | no-op exit 0 when CIDs+title+description match | unguarded reruns grow the version DAG with identical snapshots |
| blob CID cache | localStorage | `com.atproto.sync.listBlobs` paging (public, ~600 CIDs / <1s) | no device cache in an ephemeral runner; listBlobs is authoritative |
| `description`/`coverImage` on republish | silently stripped when absent locally (at-write bug) | carried forward from prior record | republish must not erase metadata |
| `createdAt` | bumped every publish | preserved (opt-out `--bump-created-at`) | a CI rebuild must not re-float recency feeds |
| concurrent-publish protection | none on the bundle (see CAS correction above) | re-`getRecord` before write, abort on CID drift | pre-check is the best available without touching at-write |
| `previousVersion` | ~~wrong-bundle tip (PDS ignores `rkeyStart`/`rkeyEnd`)~~ **fixed upstream 2026-08-25**: paged `${rkey}--` prefix scan in `publishBundleVersion` and `listBundleVersions` | same fixed cells (tool's client shim removed) | verified live: CI snapshot `--3mtvb3w5ad2ip` chains to `--3mtv4s26jncgz` |
| `site.standard.publication` + `site.standard.document` | written before the bundle | same, same order (2026-08-30) | app-password sessions have unrestricted repo write — scopes exist only for OAuth, and `ensureScopes` returns the session untouched for `authType !== 'oauth'` — so there was nothing to prove; a sidecar failure warns and the bundle still publishes |
| `app.bsky.feed.post` | opt-in ("Share to Bluesky") | never | it is the only record that broadcasts into followers' feeds |
| `bskyPostUri` / `stdDocUri` | carried | carried | binding must survive republish |
| unchanged content, no `stdDocUri` on the bundle | n/a | **not** a no-op: writes the document and republishes to bind it | the backfill path for bundles published before CI wrote sidecars (9/10 live on 2026-08-30) |

`--dry-run` needs no credentials (all reads public; identity from the declaration). `--changed <paths-file>` maps changed files → stems → declarations, skipping undeclared/unarmed notebooks, hard-failing on a malformed armed declaration or two sidecars claiming one `(did, rkey)`. Deletion of the `.html` is a skip — unpublish stays manual (`deleteBundle`).

### The workflows

`.github/workflows/atproto-publish.yml` in **both** content repos (4 of the 10 live bundles are lopecode notebooks). Push-to-main only, paths-filtered to `notebooks/**`; no `pull_request` trigger — the repos are public and forks must never see the secret. Queued concurrency, `cancel-in-progress: false` (cancelling between `uploadBlob` and the record write reports success-that-wasn't). Checkouts are shallow + sparse + blob-less throughout (the lopebooks pack is 929 MiB); the outer lopecode-dev repo supplies `tools/` and is pinned to `main` for now with a TODO to pin a tag; the lopebooks workflow additionally sparse-checkouts `lopecode/notebooks/atproto.html` as the publisher. Changed files come from the GitHub compare API (the shallow clone has no parent commit); `before=000…` publishes nothing, and the API's 300-file cap fails loudly rather than under-publishing. `bun install` is safe from playwright's browser download because bun does not run untrusted lifecycle scripts.

### PR previews (added 2026-08-25)

`.github/workflows/notebook-preview.yml` in both content repos posts a sticky PR comment linking each changed notebook at `rawcdn.githack.com/<repo>/<headSha>/notebooks/<file>.html`. A notebook is one self-contained HTML file, so this IS the preview environment — no build, no server, no secrets (safe on fork PRs; their read-only token drops the comment to the job summary). Host selection was measured: jsDelivr serves `.html` as `text/plain` + `nosniff` (refuses to render by policy); statically.io hung on a 3.8MB GET; githack returned 200 `text/html` with the full payload (its 403s are HEAD-only). githack interposes a one-click "Open the page" notice; probed past it headlessly on PR #124 (lopebooks) — tarot booted with title, 4 cells, live runtime, zero page errors (`scratch/agent-atpub/t10-preview-boot.ts`). Not built: a full-fidelity atproto preview (dedicated preview DID, rkey `<slug>--pr-N`, rendered by the lopecode.com worker) — worth it only if the CDN preview proves insufficient, and it would need a second account plus cleanup-on-close.

### Before first use

All four items from the original checklist resolved 2026-08-25:

1. ~~Set secrets~~ **done** — `ATPROTO_IDENTIFIER` + `ATPROTO_APP_PASSWORD` set on both repos by Tom (`larkworthy.bsky.social`).
2. ~~Watch the first armed run~~ **done** — run 32814392059: upload → `applyWrites` → notify 200, all green; the `BlobNotFound` retry path was not exercised (no blob eviction occurred).
3. ~~Fix the tip lookup~~ **done upstream** — both `rkeyStart` consumers in at-write fixed, verified by the live chain (table above) and offline probe `scratch/agent-atpub/t8-tipfix.ts`.
4. ~~Sidecar question~~ **closed 2026-08-30** — CI writes `site.standard.publication` + `site.standard.document` before the bundle, in the widget's order, so a CI republish updates document metadata in place and the bundle carries `stdDocUri`. CI still writes no bsky post. Covered by `tests/tools/atproto-publish.test.ts` (real publisher cells, faked PDS); not yet exercised against the live PDS by a credentialed run.

Remaining TODOs: pin the workflows' lopecode-dev checkout to a tag (currently `main`); browser-widget Tier 2 (carry-forward of `description`/`coverImage`, `createdAt` policy, CAS re-read inside at-write) awaits sign-off; `tomlarkworthy-lopecode-tour` ownership undecided. ~~Declare the `atproto` bundle~~ done 2026-08-25 (lopecode `3a0e2c7`).

## Core insight

- **a notebook** is the unit of publication; whether it's used as a library or an app is a consumption choice, not a publish choice
- **exports** (single-file HTML) are derived portable artifacts, not canonical
- **ATProto** is the data + identity substrate; not web hosting
- **the social experience** emerges from indexing, feeds, and the existing Bluesky follow graph — not from Bluesky understanding our records natively
