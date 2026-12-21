# FoC history into the Colibri Space

Reader: an agent that must re-run, resume or repair the import of the legacy Feeling of Computing
community into its Colibri Space. Record of the run that started 2026-12-21.

The Space (`did:plc:tsfpkppmorxh3uawnybr3leq`) was created empty on 2026-12-19, and
`brain-x-colibri-sync` has synced it live with the legacy community since 09:42Z that day. This import
brings in the history before that time. It uses `colibrisync.import`, which was added to that service
for this purpose (deployed 2026-12-21 08:36Z, hash `fcbfc5224de2…`, 61 tests). The method's reference
is `getSource?worker=brain-x-colibri-sync&part=reference`, section "colibrisync.import".

## The way in: `bridge.importMessages`, not `postMessage`

Measured 2026-12-21 against a throwaway Space (`did:plc:5nwazmbbc7yfk57gztd732hq`, owned by foc-space):

- **`postMessage` places a message by write time.** Live rkey `3n55s5xztyr2b` decodes to 05:21:32Z,
  16 s after its `createdAt`. History posted that way would sit below the live messages.
- **`importMessages` places it by `createdAt`.** An import of 2020-03-01 got rkey `3gzt2l5mem5k4` and
  listed below the 2021 import and both live posts.
- **The same import twice writes the same record.** Re-importing `old1` with new text gave the same
  rkey; the list showed 5 messages, not 6.
- **It needs a link with `backfill.requestedAt`.** An open channel answers `ChannelNotLinked`, and a
  `createdAt` after `requestedAt` answers `OutsideBackfillRange` (seen).
- **A channel can be open and linked at once.** `postMessage` still answered 200 after the link.
  Removing the link kept the imported messages.
- **The live sync works on imported messages.** `editMessage`, `deleteMessage` and `addReaction` all
  answered 200 on one. A second identical reaction answered `AlreadyReacted`.
- **They do not echo back.** Imported messages carry `author.bridge`, which `pull` skips. foc-space's
  legacy repo held 5 messages and 0 reactions before and after the first real channel.

## Files

| file | does |
|---|---|
| `inventory.ts` | Reads every repo with `social.colibri.message` or `.reaction` (relay `listReposByCollection`) into `data/snapshot.jsonl`. Reads only. |
| `import.ts` | Sends one channel of the snapshot to `colibrisync.import`. Order: roots, then replies, then reactions. Keeps a watermark in `data/wm-<rkey>[-m\|-r].json` and resumes from it. `--retry-failures` reads each failed record again from its PDS and sends it again. |
| `run-all.sh` | Runs the messages of all 13 channels, roughly smallest first, then all reactions. Logs to `data/run-all.log`. It does not retry failures (its header comment says it does; that line is wrong). |
| `av.sh` | One AppView call as foc-space through `colibrisync.appview` (owner session). Used for the probes and the links. |
| `channels.json` | The 13 pairs, copied from `colibrisync.status` settings. |
| `tid.ts` | Decodes a TID rkey to its time. |

Calls go to cb4 (`https://cb4.endpointservices.workers.dev`) as the kept token `colibri-import`
(`brain.ts token colibri-import colibrisync.import colibrisync.status`; value in
`tools/cloud-brain/.emitted/cb4-tokens.json`, never printed). Resume a stopped run by starting
`run-all.sh` again: each channel resumes from its watermark.

**After the run, retry the failures**, one command per channel and mode, messages before reactions:

```
bun tools/colibri-backfill/import.ts --channel <rkey> --token colibri-import --only-messages --retry-failures
bun tools/colibri-backfill/import.ts --channel <rkey> --token colibri-import --only-reactions --retry-failures
```

A retry reads the failures from `wm-<rkey>-m.json` (or `-r`) and keeps its own progress in
`wm-<rkey>-m-retry.json`, so a stopped retry loses nothing. A record gone from its PDS is printed
`gone:` and left out. A `ParentMissing` reply goes in once its parent has: retry the parent's
channel first.

`data/` is git-ignored. It holds the snapshots, the watermarks, the registration config before
linking (`config-before-link.json`) and the link requests.

## What the snapshot holds (2026-12-21, taken after the deploy)

```
309 repos, 56754 messages in the 13 pairs (56684 Slack bot, 70 native by 9 authors, 5 of them foc-space's, which the import skips)
2017-06-13 .. 2026-12-21; 46992 replies, 413 whose parent is not in the snapshot
299 texts over 2048 bytes (cut, as the live sync cuts them); 96 messages with 112 files
22912 reactions on those messages (22898 Slack bot, 14 native)
5 repos unreadable (3 DNS failures, 1 TLS error, 1 HTTP 502): data/snapshot.jsonl.unreadable.txt
```

One repo can be read again with `inventory.ts --only DID --out <file>`.

The snapshot was taken after the deploy on purpose. From the deploy on, `receive` keeps a tombstone
for each delete and the cid of each edit it meets before a message is imported. So a record that
changed after the snapshot fails as `Stale` instead of going in as it was.

## Choices made

- **A message after 2026-12-19T09:00Z is left to the live sync** (`import.ts --cutoff`). A message
  that `receive` posted already has an `l/` row and would be skipped anyway. The cutoff also keeps
  the import away from a message `receive` posts at the same moment. One message falls between the
  cutoff and 09:42Z: `3n4z7kw74wr22` (09:38:06Z, "more bridge testing!"). It is in the Space as
  `3n4z7loz7psl3`, written by the sync's first phase (listed in channel `3n4z5vec5v62p`, 2026-12-21).
- **A reply whose parent is missing fails as `ParentMissing`.** Without that check, a failed parent
  would put its replies in flat, and the reply's row would stop any repair. A reply whose parent is
  not in the channel's snapshot goes in flat with `noParent`, chosen per item by `import.ts`.
- **Slack reactions go under the bridge bot.** A Slack-bot reaction record holds only `emoji` and
  `parent`, so the Slack person is not known. The live sync does the same. Of the first channel's
  15 reactions, 1 was skipped: a second 🙌 record on one message.
- **Pacing.** Messages go 50 a call with 4 s between calls. Reactions go 30 a call with 10 s
  between: each is an `addReaction` write, shared with the live sync's budget of 300 writes per
  300 s.
- **Rejected: a local script calling `colibrisync.appview` directly.** It needs no deploy. But the
  author, byline and facet conversion would have been a copy of the service's code. The service's
  `l/` rows would also not know the imported messages, so later Slack replies and reactions to old
  messages would lose their target.

## Run log

- 2026-12-21 09:25Z: both registrations (`3n4z7soj5fw2p`, `3n4z7tzud2o2p`) linked on the 13
  channels, `requestedAt` 2026-12-21T09:25:10Z. Open channels unchanged.
- 2026-12-21 09:25Z: tester channel `3n4z5vg5u262p` imported: 28 of 28 messages, 18 of 18 replies
  threaded, in `createdAt` order. 14 reactions written, 1 skipped (above).
- 2026-12-21 09:28Z: `run-all.sh` started on the other 12 channels. Its results go below when it
  ends.

## Not done

- Whether a reaction written by `addReaction` notifies anyone has not been checked. The author of
  every imported message is the Space, under a bridged name.
- The throwaway test Space still exists. Delete it with `av.sh community.delete '{}'
  '{"community":"did:plc:5nwazmbbc7yfk57gztd732hq"}'`.
- The links stay on the registrations after the import. Taking them away keeps the messages (seen on
  the test Space).
