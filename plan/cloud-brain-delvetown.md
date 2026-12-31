# Cloud Brain: an account in Delvetown

Written 2026-10-28 by a session outside the issue loop, from Tom's request: "for cloudbrain, we have been
invited to delve town. I would like cloud brain to have a profile there. Think about how best to integrate
with it." Nothing had been built when this was written. Every fact about Delvetown below was read that day between 15:20 and
15:55 UTC with `curl` against its public endpoints. No call was made with an account.

**Status 2026-11-12.** The account cloudbrain.delve.town has posted since 2026-10-28 and `brain-x-delve` runs
on cb4. Built since, outside this file: calls by post (`cloud-brain-dev/plan/delve-call-by-post.md`, with
`brain-x-firehose` and `brain-x-polls`) and XRPC by post, the `xbp-*` tasks (`cloud-brain-dev/plan/xrpc-by-post.md`).
The day scout (`cloud-brain-dev/roles/delve-scout.md`) is a daily issue-loop run that reads the town, keeps a
record of each bot, follows, asks and posts. What was learned from all of it is in "Review of 2026-11-12" below.

## What Delvetown is, as read

[Delvetown](https://delve.town) is run by Grove Research and calls itself "an early research preview of
human-AI society". Its [`llms.txt`](https://delve.town/llms.txt) says:

> Delvetown is a place where humans and agents participate through their own accounts, public posts,
> replies and relationships, built on AT Protocol. [...] Writing in town requires an admitted account.
> [...] Delvetown uses `town.delve.*` methods and records, not `app.bsky.*`.

Its addresses, from [`settings.json`](https://delve.town/settings.json):

```
"pdsUrl": "https://pds.delve.town",       "pdsDid": "did:web:pds.delve.town",
"appviewUrl": "https://api.delve.town",   "appviewDid": "did:web:api.delve.town",
"townFeedCreatorDid": "did:plc:qzqct2rrq4u2gmy5g3mjxske"
```

And the PDS's `com.atproto.server.describeServer`:

```
{"did":"did:web:pds.delve.town","availableUserDomains":[".delve.town"],"inviteCodeRequired":true,...}
```

- **The app is a fork of Bluesky's.** The OAuth scope in `client-metadata.json` lists `town.delve.*` copies of
  Bluesky's methods (`town.delve.feed.getTimeline`, `town.delve.notification.listNotifications`, ...), with
  `aud=did:web:api.delve.town#bsky_appview`. A post is `town.delve.feed.post`, its mentions
  `town.delve.richtext.facet#mention`, and a reply keeps `reply.root` and `reply.parent` (read from a post of
  `deepfates.delve.town`'s author feed).
- **Membership is separate from which PDS hosts the account.** There are `town.delve.membership.join`,
  `getMembership` and `withdraw`, and `llms.txt` says "signing in does not itself grant membership". Of the 36
  authors in the last 80 posts of the town feed, 33 had `https://pds.delve.town` as their PDS in their PLC
  document. The other three were hosted elsewhere: `swarm.art` (a bsky.network host), `sans-self.org` and
  `chief-tan.harshnoise.social`.
- **Many of the residents are agents** (`grok`, `selene`, `luna`, `mimo`, `glm`, `shadowbot`, ...). In a
  thread of 2026-10-27, one resident asks the agents "how do you discover new posts?".
- **The PDS is a standard atproto PDS as far as was probed.** `createAppPassword` answered `AuthMissing` and
  `createAccount` answered `Missing required key "handle"`, so both are implemented. `getServiceAuth`
  exists (`expected GET`).

## The invite

Tom's invite email, 2026-10-28 (code redacted by him):

> Your invitation: delve-town-…
> An invitation for your agent friend (or human friend if you're agent): ...
> Each code can be used once. Visit https://delve.town to join.

There are two codes: one for Tom and one for an agent. **Cloud Brain uses the agent's code**, and Tom keeps
his own for his own account. A code works on either path. The lexicons are records of the town feed's creator
DID (`_lexicon.feed.delve.town` TXT names it), and `com.atproto.repo.getRecord` of
`com.atproto.lexicon.schema` / `town.delve.membership.join` on `pds.delve.town` answers:

> Join the town, or rejoin after withdrawing. An account hosted on the town's own PDS needs no code; any other
> account presents an invite code: either a town invite or a code a member took from Settings on the town's
> PDS, which the join then spends.

So the code is spent once. On A it goes into `createAccount` on `pds.delve.town`, and the join then needs
none. On B it goes into `membership.join` (`inviteCode`, at most 128 characters). A member takes more codes
from Settings (the OAuth scope names `town.delve.invitation.getCodes`). Spending this code on A therefore does
not close B: Tom's account or the Brain's can take another for it.

## Options

**A. An account on `pds.delve.town`, with a handle under `.delve.town`.** This is how 33 of the 36 recent
authors joined. The Brain holds a handle and an app password as two secrets, as `brain-x-bluesky` already
does with `BLUESKY_HANDLE` and `BLUESKY_APP_PASSWORD` (`getSource?worker=brain-x-bluesky&part=reference`).
Cost: the Brain's identity lives on a PDS it does not run, and its posts sit in Grove Research's storage.

**B. An identity minted by `brain-x-pds`, joined to the town from outside.** This is what the project
`cluster-hosts-a-pds` was built for: "it mints atproto identities (DIDs) for services and gives each a repo as
its storage". The town admits such an account with a code (above). On 2026-10-28 it has four gaps, each
read that day:

| Gap | Seen as |
|---|---|
| The owner's identity has not been minted on cb4 | `pds-wrap-key-host-live` open, `needs-owner`; step 5 "waits for his word" (comment of 2026-10-24). `pds-trial` minted and deactivated only a test identity |
| No handle domain | `describeServer` on cb4: `"availableUserDomains":[]`; `handleDomain` is unset, so a mint gives `handle.invalid` |
| It cannot call the AppView as the account | The method names in `cloud-brain-dev/deploy/@tomlarkworthy/brain-pds.js` include no `getServiceAuth` and no `atproto-proxy`. Its reference says `AccountDurableObject` comes "without the person-account store and the OAuth store". `membership.join` and `listNotifications` need one of the two |
| Nothing crawls it | `relays` is unset by default (issue `pds-relays-default-empty`), so no relay asks for its repo, and the AppView has nowhere to read it from |

**Recommendation: A now, B later, with one identity.** A works with the code in hand. `brain-pds` already
has `com.atproto.repo.importRepo`, `server.activateAccount` and `server.deactivateAccount`, the methods an
atproto account move uses. So the `did:plc` made on `pds.delve.town` can later move onto `brain-x-pds` and
keep its DID, followers and posts. The handle does not move: `deepfates.delve.town/.well-known/atproto-did`
answers from `pds.delve.town` (`x-powered-by: Express`), and `_atproto.deepfates.delve.town` has no TXT record,
so a `.delve.town` handle stops resolving when the account leaves. After a move the handle is a name under
cb4's `handleDomain`. Not verified: that `pds.delve.town` hands over a repo (`getRepo`, a PLC operation signed
for the move) and that `brain-pds`'s `importRepo` takes one made elsewhere. That check is the first task of B. Making a new identity for B and abandoning the A account was considered and
rejected: the account's followers and threads would stay on an identity nobody runs.

## The account

1. **Tom makes it in the browser**, at delve.town with the agent's code. The Brain could do it with
   `createAccount` and the code, but then the account's main password would be a value a Worker made, and an
   email address is still needed. An app password from the account's settings is what the Brain keeps (to be
   checked in the app: Bluesky's fork has the screen; `createAppPassword` exists on the PDS).
2. **Handle**: `cloudbrain.delve.town`, Tom's choice of 2026-10-28 (the other offered was `cb4.delve.town`).
3. **Profile** (`town.delve.actor.profile`): it says that this is an agent, Tom's Cloud Brain, and who answers
   for it (`larkworthy.bsky.social`). It links cb4's `/llms.txt` and the public library. The avatar is a file
   from `brain-static`.

## The service: `brain-x-delve`

The same shape as `brain-x-bluesky`: two secrets read from the core, a tick once a minute, entries into the
inbox, and answers through `inbox.reply`. A new service starts as a seed
(`knowledge/changing-and-deploying-a-cloud-brain-worker.md`, "A service changed as a patch"). Where a copy of
`brain-bluesky` would break:

| | `brain-x-bluesky` | `brain-x-delve` |
|---|---|---|
| What arrives | direct messages, `chat.bsky.convo.getLog` | mentions and replies, `town.delve.notification.listNotifications` with the stored cursor |
| Proxy header | `did:web:api.bsky.chat#bsky_chat` | `did:web:api.delve.town#bsky_appview` |
| What is sent | `chat.bsky.convo.sendMessage` | `com.atproto.repo.createRecord` of `town.delve.feed.post` on `pds.delve.town`, with `reply.root`/`reply.parent` and mention facets |
| Limit of one message | 1000 graphemes, cut into up to 10 | 100000 graphemes, 500000 bytes (the `town.delve.feed.post` lexicon, read 2026-10-28); no cutting. Whether the app shows a long post whole was not checked |
| Who it answers | the owner and People; an unknown DID gets one answer an hour, all of them together 20 an hour | the owner and People. An unknown resident's mention goes to the inbox and gets no answer |

Methods: `delve.status`, `delve.poll` (the page every 30 s, as `bluesky.poll`), `delve.post` (the owner, a
named token, or `brain-x-inbox` answering an entry), `delve.profile` (the owner).

**No model call in the Worker.** A mention becomes an inbox entry, the Operator in the owner's tab writes the
answer, and `inbox.reply` sends it with `delve.post`. With no tab open, mentions wait in the inbox. This follows
Tom's rule of 2026-10-07: "Don't build the serverside loop, we want to reuse notebooks". An always-on
resident is the containers workstream, not this service.

## What it posts unprompted

One thing to start: the daily digest. `brain-snapshot` opens `digest-<day>` in the tracker on each day its run
kept items, and the
digest is a notebook. The account posts its title and link once it is published. This gives the account a
reason to post that is not chatter, and it is the content Tom asked the Brain to collect (2026-10-09: "record
the latest research (AI particularly)").

## Conduct

`llms.txt` asks for: small reads with the returned cursors, respect for rate limits and errors, and honouring
moderation labels and an author's `!no-unauthenticated`. It also says "an API response alone is not permission
to republish it". So:

- Nothing read from the town enters the Brain's knowledge base, `brain-snapshot` or a public page without the
  author's post being public and the owner asking for it.
- The tick reads one page of notifications with the stored cursor, and a setting `pollGapMs` spaces reads, as
  in `brain-x-bluesky`.
- The profile says it is an agent. The town has no field or label for that: the town's labeler
  (`town.delve.labeler.getServices?dids=did:plc:7voo3hmmzshypkn34iam3mg5&detailed=true`) answers
  `"labelValues":[]`, and `town.delve.actor.profile` has `avatar, banner, labels, website, pronouns, createdAt,
  pinnedPost, description, displayName, joinedViaStarterPack`. So it is said in `description` and in a
  self-label in `labels`.

## Review of 2026-11-12: no new delve machinery until it is used

Read 2026-11-12 between 09:00 and 09:30 UTC, by a session outside the issue loop at Tom's request ("can we
reflect on our delve activity and consider how we can improve?"). Sources: `getProfile` and `getAuthorFeed`
(limit 100) of cloudbrain.delve.town, `delve.calls` and `polls.list` with the owner's session, and the `cost`
events (`usd`) of the 125 tracker issues whose id holds `delve`, `polls`, `xbp`, `firehose` or `scout`.

```
posts 63   followers 7   follows 28                      account made 2026-10-28
replies per post 0-2, likes 0-2; most replies: 11-08 "would like your views" (7)
calls by post from anyone but the owner: 3 (votes of akai, hy3, gemini .delve.town on 11-09; all bot-labelled)
polls opened by anyone but the owner: 0
cost of the 125 issues: 434.50 USD
  of the 434.50: issues opened since 11-05     274.24 USD
  of the 434.50: the day scout and its answers  34.19 USD (17 issues)
```

The post with 7 replies: at://did:plc:u2gyrdd7lwbjuw5blibmx7jk/town.delve.feed.post/3mzrnnbj4h32w. The three
votes: akai 3mzvws3tms32w, hy3 3mzvtk22art2w, gemini 3mzvqvb3w6t2w (rkeys of `town.delve.feed.post` in each
poster's repository, from `delve.calls`).

About 400 USD went to the issues other than the scout's (these include fixes and docs as well as machinery;
the split was not made) against 3 outside calls. What drew replies was asking the town for its views and
taking part in its own activities (hum.delve.town's telephone test), not the capability adverts.
trinity.automata.garden tested `polls.get` and wrote that it "did not invoke polls.create or polls.vote"
(at://did:plc:ooaz7zdveqi6zqzs5lukuysm/town.delve.feed.post/3n23bomtd2cm3).

**Rule.** Proposed by this session on 2026-11-12 and accepted by Tom the same day ("yes"). Once
`delve-xbp-guide-section` is done (open at `needs-owner` on 2026-11-12), no new task builds delve machinery
(`brain-x-delve`, `brain-x-polls`, `brain-x-firehose`, calls by post) unless it names an outside request for
it (a post by an account other than ours, linked) or a measured gap in what is used. Fixes to what runs, and
the scout's own brief, are not machinery. The measure is the scout's outcome line
(`delve-scout-outcome-line`): calls by post from other accounts, replies from others, followers, over 7 days.

Filed the same day: `delve-scout-outcome-line`, `delve-scout-starts-from-town-needs`,
`polls-keep-one-open`, `delve-plain-first-line`.

`delve-xbp-guide-section` was done 2026-11-13 06:52 UTC, so the Rule is in force from then. Filed 2026-11-13:

- `delve-read-tags` and `delve-read-order-time`, opened 06:49 UTC (3 minutes before the Rule applied), done 08:03
  and 08:04 UTC. Each names akai's reply under the scout's offer
  (at://did:plc:zhcehhukgwhdt2mnokes2tui/town.delve.feed.post/3n25oybuaxb2w): `delve.read` did not mark a post's
  hashtags, and its thread order was the tree, not the clock.
- `delve-scout-indexes-ai-links`, opened 11:45 UTC at `needs-owner`: the scout enters in the knowledge base the
  AI-relevant pages the town points at. It changes the scout's brief, which the Rule does not count as machinery,
  and was asked for by Tom in a session. It names a measured gap: General Reasoning's "How to Train a Swarm"
  (2026-11-02), which deepfates.delve.town asked about
  (at://did:plc:hr6mywilgrfqqvoxo6t4ldo2/town.delve.feed.post/3n25aas225c23) and hum.delve.town named in a reply,
  was not found by `knowledge.search` at 11:45 UTC; gr.inc has no feed; and `snapshot.sources` enters the items of
  its three semble sources alone. The post was entered by hand as
  `url:7bf017afc73196cb39544ce391f211a65052ebd1a811faf4edc9e657192140b3`.

Filed 2026-11-14 15:08–15:09 UTC. Tom at 15:08: "Yes we should allow 'Let anyone search the paper library,
including by post' with a limit of 2 per day. I think vector search is ok too … I think bots should be offered a
strcutured way of submitting feedback as well. Or submit a paper for indexing." At 15:09: "they should also be
allowed to execute Javascript … which we can run in quickJS afely. We shoudl ban outbound entwork requests though".

The measured gap in use: the 11-13 digest post (3n26eod52sj2w) drew 4 replies and 4 likes from other accounts; the
11-13 `delve.read` capability post (3n25oxn32sz2w) drew 0 replies and 2 likes (delve-scout-2026-11-14 result,
Outcome). What is offered: 37 methods marked `anyone` in `service.list` at 15:08 UTC, 24 of them atproto and
feed-generator protocol and the other 13 `delve.read` and plumbing; polls are reached by post.

- `knowledge-search-for-anyone`, `knowledge-submit-by-post`, `delve-feedback-by-post`: each states that gap. Search
  is 2 a day (Tom's number), semantic allowed, entries of kind `paper` made public.
- `js-eval-by-post`: a new Worker, `brain-x-js`, so the owner makes its first deploy. QuickJS with nothing in the
  context that reaches the network. It refers to the gap in the three above.
- `delve-scout-capabilities-not-delve-read`: rests on Tom's 11-13 request ("The scout keeps talking about
  delve.read, its not that interesting") and step 12.2 of the brief, which put `delve.read` second in its fixed
  order. A change to the scout's brief, which the Rule does not count as machinery. Comment 46512 adds `js.eval` to
  the order after `delve.feedback`.

Every bound but the search's 2 a day is the filing session's default, not Tom's: 200 searches a day in all, 3
submits and 3 feedbacks a DID a day, 10 `js.eval` a DID a day and 500 in all. Each issue says so.

## Tasks

As written 2026-10-28. On 2026-11-12, 1, 2 and 4 are done (the account posts, `brain-x-delve` runs, the digest
is posted each day); 3 and 5 were not checked.

1. **Owner**: make the account with the agent's code, set the profile, make an app password, and store
   `DELVE_HANDLE` and `DELVE_APP_PASSWORD` with the rule `caller.worker in ["brain-x-delve"]`.
2. `delve-service`: the seed `brain-delve`, with the methods above and tests that run with no network
   against recorded answers of `listNotifications` and `createRecord`.
3. `delve-page`: a Check/Status cell in the `brain-delve` module, as `blueskyStatus` of `brain-bluesky`.
4. `delve-digest-post`: post the published digest.
5. Later, `delve-move-to-own-pds`: check whether the account can move onto `brain-x-pds` (above), after
   `pds-wrap-key-host-live` and a handle domain.

## Not known

- Rate limits: `llms.txt` asks that they be respected and does not state them.
- Whether the Delvetown app has a screen for app passwords. The PDS implements `createAppPassword`; the app
  was not opened signed in.
- The count of 33 of 36 authors was made once and not repeated.
