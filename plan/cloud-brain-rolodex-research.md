# Cloud Brain: is there a rolodex service? A research record

Reader: Tom, deciding whether to file a refactor of how the Brain handles people outside the cluster.
They came to: see what each service keeps about such a person today, where it repeats, and what to build, if anything.

Written 2026-12-23 by a Claude Code session outside the loop. Read only: no write method was called and no token was made.

## The question

Tom, 2026-12-23: "We have been doing a lot of service work with at-proto, colibri, delve.town, calendar craft. Also whatsapp and soon discord. Most of these involve people outside of the cluster. So I think we might be due a refactor? To extract what is common throughout and come up with a better handling of external identities? ... My feeling is there is a generic rolodex service."

Short answer, argued below: yes, in part. The Brain already has two halves of a rolodex in two places. The kernel holds **authority**: who is the owner, who is a member, which channel address belongs to which DID. brain-x-delve holds **knowledge**: one `bot/<did>` record of facts about anyone it meets. What is missing is a home for the knowledge half that is not the Delvetown channel, a way to say that two names are one person, and a way to forget a person who was never a member. Per-person counters and room models repeat too, but they are cheap where they are and should mostly stay.

## How this was read

- Each service's reference: `BRAIN_BASE=cb4 bun tools/cloud-brain/brain.ts curl "/xrpc/com.lopecode.brain.getSource?worker=NAME&part=reference"`, run 2026-12-23. A cite below is `NAME ref:LINE`, the line of that text. The same text is the first md cell of the module, so a later version moves the lines; the hash pins the version read.
- Whole modules: the same call without `&part=reference`, `.text` taken with `jq`. A cite `NAME.js:LINE` is a line of that text.
- `cloud-brain-dev` was fetched (`origin/main` at `d3c245a`) but `bun sync.ts` was not run, because it writes into the submodule. So no cite points at `deploy/`.
- Tracker issues were read with the kept token `loop-agents` (`brain.ts curl … --as loop-agents`), reads only: `issue.get`, `issue.list`, `issue.snapshot`, `issue.attachment`. A cite `issue ID` is that issue's body.
- The team-join-leave spec is the attachment `team-join-leave-spec-r5.md` of issue `team-join-leave` (`issue.attachment`), not a repo file. Cites `team-join-leave-spec-r5.md, line N` are lines of its text.
- Working files are in `tools/scratch/rolodex/` (git-ignored scratch).

Module hashes read (first 12 hex of `getSource`'s `hash`):

```
brain (kernel)        3dbb001ac851    brain-x-colibri       ec0b8fe361a3
brain-core            08c0ec767391    brain-x-colibri-sync  81f261537a11
brain-x-delve         95ed1f3634d6    brain-x-bluesky       79f4d33f203c
brain-x-whatsapp      7b98d7596607    brain-x-mail          dbeb0bdb8f6c
brain-x-my            bee7bff0273a    brain-x-pds           d521d33c950e
brain-x-polls         71220eafc265    brain-x-session       7975c595f57d
brain-x-lopecode      235c0e5d4ae1    brain-x-feed          ad6557d66496
brain-x-inbox         fe41f5f9ec7c    brain-x-firehose      92d3fe0398c1
                                      brain-x-judge         9875dcd35d4d
```

## What each service does today

| Service | Names an outside person by | Linked to another name? | Keeps | Decides to act by | Who writes the facts |
|---|---|---|---|---|---|
| kernel `brain` | DID; a channel address (`address/<channel>/<address>`) | Yes: address → DID, by the person's sign-in on `/link`, or by the owner's `people.link` (ref:41, 70-74) | `member/<did>`, `address/…`, `handle/<did>`, `didkey/<did>` of strangers, `strangers/<minute>`, invites, `connection-of/<did>/<id>` (ref:43-44, 267) | owner / member / stranger; grants; room cap of a turn (ref:13-21, 165-176) | owner's session; the person, for their own link and join |
| `brain-core` | DID | No | `person/<did>` (allowance), `mcalls/<did>/<day>` (ref:285) | membership and grants pushed by the kernel's `people.sync` (ref:271); calls by post as the poster (ref:78-91) | the kernel |
| `brain-x-delve` | any atproto DID it meets: Delvetown, Colibri rooms, Bluesky (ref:218) | No. Reads no kernel `address/` row (kernel ref:72 says no Worker can) | `bot/<did>`: kind, help, caps, rooms, askedIn and 20 more fields (ref:218-245); `invite/<did>`; per-DID day rows (ref:55) | `known/<did>` from `delve.know`; owner's `stateless` verdict (ref:270); `replyNamed` DID list and the `bot` profile label (ref:201-202); `requestsPerDid` 30, `refusedPerDid` 5 (ref:556-558) | code; the owner's tab; a token (`delve.person.note`, never a Worker, ref:251-259) |
| `brain-x-colibri` | DID (Colibri / Bluesky) | No | `guest/<community>` room row with `owner`, `bound.answer` DID list, `rules` (ref:223-228); `gmsg/<message>` with `author` (ref:282); `gcount/<day>/bot:<did>` (ref:294); `gone/<team>/<did>` (ref:162) | room `answer` list and rules; kind from `delve.person.get` (ref:277); bot bounds; requester role read from Colibri (ref:161-167); `ownDids`, handles under `.cloudbrain.social` (ref:273) | owner's session (`colibri.guest.put`); the room owner's message, proved by the AppView (`colibri.guest.rule`, ref:348-355) |
| `brain-x-colibri-sync` | DID | No | `name/<did>` profile cache, `avatar/<registration>/<did>` (ref:179-180) | none: it copies messages | code |
| `brain-x-bluesky` | DID | DID is the address (kernel ref:72) | `known/<did>` (copy of all members), `asked/<did>` (last "not one of them" reply), `quiet/<did>`, `heard/<convo>` holds 20 messages of anyone in a group (ref:17, 62) | member or owner; groups the owner is in (ref:57-60) | kernel (`bluesky.know { all }`) |
| `brain-x-whatsapp` | phone number | Yes, through the kernel's link page (ref:25) | `known/<number>`, `took/<number>` hourly count, `asked/<number>`, `code/<code>` (ref:13) | linked number; 60 messages an hour (ref:21); a link at most once an hour a number (ref:25) | kernel (`whatsapp.claim`, `whatsapp.know`) |
| `brain-x-mail` | email address, DKIM-verified or `unverified:` (ref:35) | Yes, through the kernel; an unverified address binds to no DID | `known/<address>`, `last/<address>`, `count/<hour>/<sender>` (ref:12) | known mailbox and linked address | kernel (`mail.know`) |
| `brain-x-my` | the signed-in DID, member or not (kernel ref:249) | No | `added/<did>`, `used/<day>/<did>`, `reports/<day>/<did>`, `key/<did>` (ref:15) | any signer; its own day bounds | the person |
| `brain-x-pds` | DIDs it mints (the Brain's own: root, agents, chat DIDs) | `controller` is `owner` or a member's DID (ref:293-295) | `identities` table (ref:276) | controller, named Workers (ref:317-334) | owner, member |
| `brain-x-polls` | Delvetown DID | No | `vote/<id>/<did>/<rkey>`, `poster/<id>/<did>` (ref:66, 95) | a profile with the `bot` self-label is an agent (ref:121) | code |
| `brain-x-judge` | signer DID, stranger allowed | No | rows keyed by judge DID (ref:15) | contest's `judges` DID list (ref:13); `kind` human or ai, declared at `judge.start` (ref:23) | owner (contest), the judge |
| `brain-x-session` | tenant = member DID | No | sessions per tenant (ref:205) | owner or member only (ref:225); `payer` from team tags (ref:74) | kernel tags |
| `brain-x-lopecode` | author DID, handle label | label → DID, first verified serve wins (ref:103) | `origin/<label>` | none: serves public records | code |
| `brain-x-feed`, `brain-x-inbox`, `brain-x-firehose` | post URIs; `body.address`; author DIDs in filters | No | `feed_posts.adder`; inbox entries; firehose `authors` lists in settings (colibri ref:35) | none of their own | owner |
| `brain-x-discord` (not built) | HMAC pseudonym of guild + user id, 12 hex | By design, no (issue `fmr-discord-service`) | no table | `config.guilds` channel list; owner and his tokens only | owner |

### Notes

- **A DID is not a person today.** Delve's setup tells the owner to link a member "with the member's two DIDs": `people.link { channel: "delve", address: "<your Delvetown DID>", did: "<your Brain DID>" }` (delve ref:709-715). A Delvetown account lives on `pds.delve.town` (ref:705), a Colibri or Bluesky account elsewhere. `bot/<did>` is keyed by the post's author, and nothing in delve reads the kernel's `address/` rows. So one person can have a `bot/` record under their Delvetown DID and a second, or none, under the DID Colibri sees. The tracker's "The CRM is already one record per atproto DID … Nothing to unify" (issue `guest-room-userandagents`) is true of DIDs and not of people. Whether any real person has two `bot/` records today was not checked: `delve.bots` needs a token of the owner's.
- **The kernel already links proven addresses.** A channel sends a stranger `/link?channel=NAME&code=CODE`; they sign in with atproto and press Link; the kernel learns the address from `NAME.claim` and takes the answer only from `brain-x-NAME` (kernel ref:74). That is a proof of control of both names. The owner can also assert a link with no proof (`people.link`, ref:41). The rows are the kernel's alone (ref:72).
- **Two more proofs exist.** An atproto service JWT proves a DID's key signed a call (kernel ref:182; delve `requestInvite`, ref:80-86). Delve's `callsXrpc` with `by: "token"` records that proof on a person (ref:226-227).
- **The authority/knowledge split is already stated.** "A claim is no permission" (delve ref:241); "a room's rule can only narrow what root does there" (issue `colibri-guest-rooms`, decision 1); "No rule adds a channel or a DID" (colibri ref:243). The team-join-leave spec rejected "a new Worker for members" because "it would hold the kernel's most guarded powers" (`team-join-leave-spec-r5.md`, section 6). A rolodex that keeps facts and grants nothing fits that line.
- **Room facts are fenced by room.** `delve.person.get` gives a token the record without the facts of a room; only the owner's tab and `brain-x-colibri` get them (delve ref:249). The open requirement R10: "A guest session reads what the Brain knows of the author from that room, and nothing learned in another room" (issue `gru-room-members`). Any shared store must keep that fence.
- **A failed person read already stops a channel.** "An intake whose tracker or person read fails writes no `gmsg/` row … The next alarm reads that channel again" (colibri ref:267). colibri depends on delve for every guest message now.
- **Calendar craft was not found.** Searched: the 40 services of `/llms.txt`; every fetched module text for `calendar` and `craft` (one hit, a doc's file name inside the page module); `plan/`, `knowledge/`, `tools/cloud-brain/` (md) and `plan/specs/*.html`, `lopebooks`/`lopecode` notebook names; the tracker's 3263 issues by `issue.snapshot` (two hits, both about "calendar timers"); `knowledge.search?q=calendar%20craft`; memory. A member's Worker (`brain-m-*`) is left out of `/llms.txt` (core ref:55) and was not readable. **Question for Tom: what and where is calendar craft?**

## The duplications found

Enumerated first, then grouped.

1. **Human or bot is decided five ways.**
   - delve `bot/<did>.kind` `{ value, by }`, `by` one of `owner`, `room-owner`, `self`, `seen`; null counts as a bot (delve ref:239).
   - delve replies: the author's `bot` profile label, unless `replyPeople` (delve ref:201).
   - polls: the `bot` self-label on the Delvetown profile (polls ref:121).
   - judge: `kind` human or ai, declared by the judge at `judge.start` (judge ref:23).
   - colibri: an agent is a DID the PDS registry answers with handle `<persona>--<team>.cloudbrain.social` (colibri ref:153-157), plus `ownDids` and any handle under `.cloudbrain.social` (ref:273). Colibri's own `isBot` is false for the bots of the mosh and for root (issue `colibri-guest-rooms`).
   colibri reads delve's kind and writes none, so kind is not stored twice. It is decided by different rules for the same person in different places.
2. **A copy of who is known, in each channel.** The kernel's member list and address rows are mirrored into `known/` rows of bluesky (`bluesky.know { all }`, kernel `brain.js:2622`), whatsapp, mail and delve (`NAME.know`, `brain.js:2753, 2771`). This is deliberate: a channel refuses to send to an unknown address on its own (`whatsapp.js:159`). The kernel's `NATIVE` is `["bluesky"]` (`brain.js:2709`), so delve's `known/` is fed only by `people.link`/`unlink`; whether it matches the members today was not checked.
3. **Allow lists of DIDs in five places.** colibri `bound.answer` per room (ref:226), delve `replyNamed` in settings (ref:202), judge `judges` per contest (ref:13), firehose `authors` filters (colibri ref:35), colibri `ownerDid`/`bridgeDid`/`rootDid`/`ownDids` settings (ref:374-389). Each names people by DID with no shared notion of "this person is answered here".
4. **Two admission queues.** delve's `invite/<did>` from `delve.requestInvite` and `delve.decide`, which "makes nobody a member: the owner's `people.put` does that" (delve ref:20); and the kernel's `people.invite`/`people.join` (kernel ref:35-66).
5. **Two room models.** The kernel's room of an inbox entry: participants cap a turn's methods (kernel ref:165-176), used by bluesky groups and delve threads. colibri's guest room: owner, channels, answer list, rules, dollars (colibri ref:223-243). Different purposes; both answer "who else reads this reply".
6. **Per-person counters in nine services.** delve `requests/<day>/<did>`, `refused/<day>/<did>`, `replyDid/<day>/<did>`, `reads/<day>/<did>`, `method/<day>/<method>/<did>` (ref:55); colibri `gcount/<day>/bot:<did>` (ref:294) and the open `answersPerPersonDay` (issue `colibri-guest-person-bound`); whatsapp `took/<number>`; mail `count/<hour>/<sender>`; bluesky `asked/<did>`; my `used/<day>/<did>`; core `mcalls/<did>/<day>`; kernel `asks/<day>/<hash of IP>` (ref:94). No bound spans channels: a person on Colibri and Delvetown has two budgets.
7. **Handle caches in four places.** kernel `handle/<did>`, delve `bot/<did>.handle`, colibri-sync `name/<did>`, lopecode `origin/<label>`.
8. **Team membership in two places.** kernel member tag `team:T` (kernel ref:46) and Colibri's `requester` role in the team's Space, read live (colibri ref:161-167), reconciled by `gone/<team>/<did>` tombstones (ref:169-173).

The three that matter most: 1 (human/bot), the linking gap behind "a DID is not a person", and 6 (no cross-channel bound). 2, 7 and 8 are caches with a clear owner and cost little.

## The common model

One entity, the **person**, keyed by one primary DID, holding knowledge and no authority.

```
person/<did>
  names:   [{ kind: did|whatsapp|mail|discord|…, value, proof: signin|serviceJwt|owner|claimed, by, at }]
  kind:    { value: human|bot, by: owner|room-owner|self|seen|label, ref, at }     # delve's field, plus `label`
  help:    more|normal|brief                                                         # owner's tab alone, as today
  facts:   [{ what, how: claimed|seen, ref, room?, at }]   (≤20, newest)             # delve's caps
  rooms:   [{ room, askedIn: [{ ref, at }] }]                                        # fenced by room
  first, last, source
```

Methods, with today's rules carried over. They take the prefix `person.`, not `people.`: the kernel's `people.*` is its own admin namespace, and no token may name it, as a name or a prefix (kernel ref:94; `brain.js:1408`, `UNHELD`). The guest session notes with a token today, so a `people.*` name would lock it out.


| Method | Caller | From |
|---|---|---|
| `person.get ?did=&room=` | owner's tab; a named Worker gets that room's facts only; a token gets none | `delve.person.get` |
| `person.note { did, ref, kind? \| fact? \| asked? , by? }` | owner's tab, a token; a Worker only for `seen` facts of its own channel, if Tom allows it | `delve.person.note`, its `FactKept` 409 |
| `person.find ?name=` | named Workers | new: whatsapp number or Delvetown DID → primary DID |
| `person.forget { did }` | owner; and the person, signed in | new |
| `person.count { did, scope, day }` | named Workers | optional, for a cross-channel bound |

Who gives what up:

- **brain-x-delve** gives up `kind`, `help`, `caps`, `rooms`, `askedIn` and `delve.person.*`. It keeps the ladder (`told`, `asked`, `callsXrpc`, `refRead`, `conversation`, rungs), its counters and its invite queue, all Delvetown-specific.
- **brain-x-colibri** reads `person.get` in place of `delve.person.get`. It keeps rooms, rules, bounds, counters and dollars.
- **brain-x-polls, judge, delve replies** may read `kind` as one input; each keeps its own rule, since a poll's "agent" is a published self-label and not the Brain's verdict.
- **The kernel** keeps `member/`, grants, `address/` and the link page. It tells the people service of a proven link (`names` with `proof: signin`), as it tells channels today. The people service never makes anyone a member and never answers a permission.
- **Channels** keep their `known/` rows and counters.

## Linking

What evidence exists today, strongest first:

1. **Sign-in on `/link`.** The person proves control of the address (the channel sent a code to it) and of the DID (atproto sign-in) in one act (kernel ref:74). Proven.
2. **A service JWT.** Proves the DID's key signed this request (kernel ref:182). Proves one name only.
3. **The owner's `people.link`.** An assertion with no proof (kernel ref:41). Tom has the authority to make it; it is not evidence about the person.
4. **The same handle across services.** Not proof: handles move, and lopecode guards against a label changing hands (lopecode ref:103).
5. **A person saying so** in a room. A claim.

A safe rule:

- A link that **merges** two names into one person needs 1, or 3 by the owner. Nothing else merges.
- A claimed link (4, 5) is kept as a fact with `proof: claimed` and is shown to sessions as a claim. It never merges records and never widens what anyone may do.
- Linking never grants. Permission stays with the kernel's member rows and grants, read at each call.
- An unlink is the owner's or the person's, and splits the names again.
- A Discord author stays a pseudonym. The service HMACs guild and user id so that no record of a person is made (issue `fmr-discord-service`). Linking a Discord user would undo that, and should not be done without a fresh decision.

## Alternatives, with costs

**(a) A new `brain-x-people` service.** One Worker, one `rows` table, the methods above.
Cost: one service patch and its tests; a move of the `bot/` person fields out of delve; colibri's read changes target. One more hop on each guest message, as today's hop to delve. It is a single point of failure for every channel that reads it, the same failure colibri has today with delve (colibri ref:267). It gives a place for `forget` that a non-member can use, a place that is not the Delvetown channel, and a name that tells a new channel (discord, whatsapp) where people go.

**(b) Grow brain-x-delve's `bot/` records into the rolodex.** Cheapest now: the fields, the note method and the room fence exist, and colibri already reads them.
Cost: every channel depends on the Delvetown Worker (reference 750 lines, module 838 KB). Its records are one per DID, not one per person. Its about 70 row kinds (ref:55) and its listener share the failure modes of the person store. delve is on the removal test's exception list (`team-join-leave-spec-r5.md`, section 5, `service-parts`), so forget would have to be added there anyway. The name stays wrong for whatsapp and email.

**(c) atproto-native: person records in a repo the Brain owns, under a lexicon.**
Cost: a repo on `brain-x-pds` is public, "`pdsPublic` is always true" (pds ref:294). Facts about people who never agreed, room facts fenced by R10, and help levels would be published. The private alternative, `com.atproto.space.*`, is not served: "cloudbrain.social's PDS answers MethodNotImplemented to `com.atproto.space.*`" (issue `team-colibri-chat`). A deletion from a public repo does not remove copies others took. Fits only facts a person publishes about themself; that is their own repo's job, not the Brain's.

**(d) Leave it.**
Cost: each new channel adds its own allow list, its own human/bot rule and its own counters. A person on two channels has two records and two budgets. A non-member cannot be forgotten: no method deletes `bot/<did>` (the only delete of a `bot/` row in `brain-x-delve.js` is in a test rig, line 5886), and the removal spec leaves public acts "under their own DID with no membership" in place (`team-join-leave-spec-r5.md`, line 65).

**Recommendation: (a), small.** Move the knowledge half of `bot/<did>` into `brain-x-people`, add `names` with the linking rule above, add `forget`. Leave counters, rooms, rules, invite queues and channel `known/` rows where they are. Do not put any permission in it. Do not choose (c) for private facts.

What would change this: if Tom wants a cross-channel per-person bound now, `person.count` joins the service and every channel's intake gains a hop; that raises the single-point-of-failure cost and is worth deciding separately.

## Migration order

1. **Let the open colibri work finish first.** `gru-room-members`, `gru-guest-brief` and `colibri-guest-person-bound` are open and change `brain-colibri.js`; `gru-guest-brief` changes how kind is noted (`by: self | seen`). Starting a move under them would rebase three tasks.
2. **New service, empty, with a read-through.** `brain-x-people` answers `person.get` from its own row, else from `delve.person.get`, and copies the record on first read. delve and colibri unchanged.
3. **Writes move.** `delve.person.note` writes to people (or people takes the note and delve's method forwards). The roles that note (`roles/colibri-guest.md`) call the new method. A test holds R10's fence on the new service.
4. **colibri reads people.** Its `Calls` list changes `delve.person.get` to `person.get`. Its "An intake that fails" behaviour stays.
5. **Backfill and freeze.** Copy the remaining `bot/` person fields; delve stops writing `kind`, `help`, `caps`, `rooms`, `askedIn`.
6. **Names.** The kernel tells people of each proven link and unlink. `people.link` by the owner arrives as `proof: owner`.
7. **Forget.** `person.forget` for owner and person, called directly for a non-member. For members it joins the kernel's `FORGETS`, which does not exist in the deployed kernel (no match in `brain.js` at `3dbb001ac851`): it is specified in the `team-join-leave` spec, section 5, and arrives with `tjl-kernel-remove`, open and waiting for Tom's own deploy. So this step waits for that task. Kernel removal covers members only. `tjl-forget-part` writes the test that a service with `<did>` rows has a forget. delve's own ladder rows for a forgotten DID are a separate decision.
8. **New channels use it from the start**: whatsapp and mail need nothing (their names already arrive through the kernel); discord stays pseudonymous.

What the tracker's projects touch:

| Project | Touches |
|---|---|
| `colibri-guest-rooms` (building; `cgr-live-check` open) | Built the person fields and `delve.person.get/note` (`cgr-delve-person`, done). Its own text asks "Extend the CRM of `brain-x-delve`, or move people into a place both services read." |
| `guest-room-userandagents` (building) | `gru-room-members`, `gru-guest-brief` change kind noting and the person read. Tom's words there: "make sure that CRM is somehow unified as its against at proto account". |
| `factory-market-research` | `fmr-discord-service` keeps Discord authors as pseudonyms and stores no person. |
| `team-join-leave` | The forget parts (`tjl-forget-*`, mostly done), `tjl-forget-part` (open: the test that a service with `<did>` rows has a forget), `tjl-kernel-remove` (open; waits for Tom himself to deploy). Removal covers members only. |
| `team-colibri-chat` | Team Spaces, the requester role and `colibri.forget`'s `gone/` rows; agent identities from the PDS. No outside-person facts. |
| `spaces-admin-guests`, `colibri-guest-person-bound` | A public guest room (cloudbrain-guests) and a per-human bound: the first place where many strangers arrive and a forget path matters. |

## Risks

- **Facts about people who never agreed.** The record already holds them: 13 members of Userandagents.org were noted `human` by the owner on 2026-12-23, two more already were (issue `guest-room-userandagents`); one of the 15 is the community's own account, `userandagents.org`, marked human, and `gru-guest-brief` will note what a human says they work on. A shared service makes those facts easier to read from more places. Keep the room fence, keep `facts` short and in the session's words, keep "nothing on health, family, money, beliefs or where they live" (issue `gru-guest-brief`, design 5.5) as a check in the service, not only in the brief.
- **Deletion on request.** Today none for a non-member (above). After the move, one method. Copies outside the store remain: tracker issues that name an author (`colibri-ask-*` bodies carry `- author:`, colibri ref:314), log lines, bluesky `heard/<convo>`, whatsapp pictures in public static files that "nothing deletes" (whatsapp ref:31). A forget report must list what it did not reach, as the team-join-leave removal report does.
- **Single point of failure.** Every guest intake would stop while the service fails, as it stops today when delve fails. Keep the read cheap (one row), and let a channel answer conservatively (treat as unknown, count as bot) only where its spec says so; today colibri waits and retries, which loses nothing.
- **The kernel's own member records.** They must stay the only authority. The people service must not be read by the core or by a rule. A merge of names must not let a linked address inherit a member's rights unless the kernel's `address/` row says so; the people service's `names` is a copy, never the source.
- **A wrong merge.** Two people merged by an owner's typo share facts across rooms. Keep `proof` and `by` on each name and an unlink that splits.

## What was not read

- Calendar craft: not found (searches above).
- `cloud-brain-dev/deploy/` after `bun sync.ts`: not run, to avoid writes in the submodule. Cites are to `getSource` text at the hashes above.
- References read in part: the kernel lines 120-246 (OAuth, hosted names, MCP) skimmed; delve's Activities, Calling by a post and jobs sections (ref:409-675) not read beyond the per-DID settings; pds beyond identities, service auth, removal, minting and storage; session beyond tenants and payer.
- Not read at all: brain-x-loop, brain-x-knowledge (beyond its head), brain-x-library, brain-x-npm, brain-x-bundles, brain-x-git, brain-x-topic, brain-x-static beyond its head. `team-join-leave-spec-r5.md` names knowledge, npm, library, static and git among stores keyed by member DID; they hold member data, not outsiders', by that spec.
- Live data: no `delve.bots`, `colibri.guest.list` or `people.list` was called (owner-only). How many `bot/` records exist, and whether a person has two, is unknown.
- `guest-room-userandagents-spec-r2.md` and `colibri-guest-rooms-spec-r2.md` attachments: only the parts quoted in their task issues were read.
