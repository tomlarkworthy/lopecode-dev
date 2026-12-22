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
| `run-all.sh` | Runs the messages of all 13 channels, roughly smallest first, then all reactions. Logs to `data/run-all.log`. It does not retry failures. |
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
- 2026-12-21 09:28Z: `run-all.sh` started on the other 12 channels.
- 11:24Z (`3n4z5vmjbso2p`, a 502) and 12:30Z (`3n4z5vj7i2w2p`, a timeout): `import.ts` waited 60 s
  and sent the same 50 again. The first 25 had gone in, so each of the two channels shows 25 `skipped`.
- 12:38Z: `3n4z5vj7i2w2p` ended with 5 failures. 2 were links the Space refused: `InvalidRequest:
  Invalid uri (got "https://www.youtube.com/watch?v=ViP31ILeRuo&t=1915s\n")`. A scan of the 18083
  links in the snapshot found 5 that fail the Space's uri format: a newline at the end, or
  `https:/www…` with one slash. The other 3 failures were `ParentMissing`, replies to those two.
- 13:06Z: `brain-x-colibri-sync` deployed with the link fix (hash `6ad74a64e7dd`, 62 tests, the new one
  `test_colibrisync_a_link_the_space_refuses_is_mended_or_left_out`). A link that fails the format
  is trimmed and read with `new URL`. A link that is still bad is dropped. The scan's 5 all pass after
  the fix. With the fix taken out, the new test fails. Then `--retry-failures` on
  `3n4z5vj7i2w2p`: 5 of 5 written.
- 13:40Z and 14:28–14:36Z: single timeouts and 502s, each sent again. From 15:12Z to 16:43Z most
  `importMessages` calls timed out (`answered 0 The operation was aborted due to
  timeout`). A call of 25 messages took about 8 s, and the service gives up after `fetchMs`, 10 s.
  `import.ts` backed off 60, 120, 240, 480 and 900 s. No message was lost. A call cut off after part of it
  had gone in counted that part as `skipped` when it was sent again, as did the batch the pause cut
  off: the 190 of `3n4z5vnl5s62p` are such resends. The live sync's
  `listMessages` reads timed out in bursts at 13:55, 14:01, 14:38, 15:00, 15:43, 15:57 and 16:59Z. A
  live message with an image timed out at 14:31 and 14:32Z and then went in once (`3n56qxcgqrs25`).
- 16:07Z: paused by hand (Colibri had done maintenance, and a user reported missed messages).
  Checked at 16:10Z: all 17 Slack-bot messages since 2026-12-19 09:42Z are in the Space, and both
  messages posted in the Space are in the legacy repo of foc-space. Other legacy authors were not
  checked. Reads answered in 1.3–2.0 s while paused.
- 16:10Z: resumed on Tom's word. The timeouts came back within 3 minutes.
- 16:43Z: the last channel went on with `--per 10`. Over 98 calls of 10: median 3.7 s, p90 10.6 s,
  max 12.9 s, and still a timeout about every 2 minutes. Colibri's time per call varies, and the
  batch size has little effect on it.
- 17:55Z: messages done. `3n4z5vnl5s62p` had 3 failures: 1 link (`3m54z7rlj4r22`, sent before
  the fix) and 2 `ParentMissing`. `--retry-failures` at 18:15Z: 3 of 3 written.

Messages, per channel (`data/wm-<rkey>-m.json`; `skipped` are resends of calls that had gone in):

```
3n4z5vg5u262p     28    3n4z5vkilio2p    217    3n4z5vhqj562p   1681    3n4z5vmjbso2p  9283 (25 skipped)
3n4z5vec5v62p     43    3n4z5vlqsm62p    193    3n4z5vl32cw2p   2711    3n4z5vj7i2w2p  9626 (25 skipped, 5 failed, retried)
3n4z5vf2rxw2p     59    3n4z5vjqtq62p    827    3n4z5vilr7g2p   2884    3n4z5vnl5s62p 27633 (190 skipped, 3 failed, retried)
                                                3n4z5vgwut62p   1546
total 56731 = 56754 in the snapshot − 23 after the cutoff
```

The 23 messages after the cutoff are 15 of the Slack bot, 5 of foc-space and 3 of
`did:plc:j7nm3lrd5h7fm3sfhcv3lhfv`. Each was found in the Space by its `createdAt` at 16:10Z on
2026-12-21, except foc-space's own 5, which are copies of Space messages.

- 17:55Z: the reactions started (`run-all.sh`, 30 a call). Calls took 17–33 s at 18:14Z.
- 19:35:18Z: one call of 30 in `3n4z5vmjbso2p` answered `30 failed`, each `ReactionFailed` (the
  AppView refused `addReaction`; its answer had left the service's `failures` row, which keeps 20, by
  the time it was read). The calls before and after it went in. `--only-reactions --retry-failures`
  at 20:15Z: 30 of 30 written (`data/wm-3n4z5vmjbso2p-r-retry.json`).
- `addReaction` timeouts at 18:10, 18:15, 19:11, 19:36, 19:40 and 21:40Z, and on 2026-12-22 at
  10:00Z; 502s from Colibri at 20:31, 21:01, 22:00 and 22:01Z. Each call was sent again after 60 s
  (120 s at 22:01Z, the second failure in a row). Its reactions that had gone in counted as `skipped`.
- 2026-12-21 22:54:52Z to 2026-12-22 07:12:25Z: 35 calls had no answer at all (`0 {"text":""}`:
  `brain.ts curl` reached nothing). Cause: the internet connection of the machine that ran the import
  was down (Tom, 2026-12-22). `import.ts` backed off to 900 s. No progress for 8 h 18 min. The first
  call that went in, at 07:12:25Z, was 30 `skipped`, so the call before the outage had gone in.
- 07:12:52Z to 07:55:29Z: 13 more calls with no answer, between calls that went in, in clusters about
  10 minutes apart. Cause not known.
- 2026-12-22 10:05:18Z: reactions done, `ALL-DONE` in `data/run-all.log`. No channel has a failure
  left (the 30 in `wm-3n4z5vmjbso2p-r.json` are written, per its `-r-retry.json`).

Reactions, per channel (`data/wm-<rkey>-r.json`, written / skipped):

```
3n4z5vg5u262p     14 / 1     3n4z5vkilio2p     60 / 1     3n4z5vhqj562p    866 / 10    3n4z5vmjbso2p  3854 / 75 (30 failed, retried 30/30)
3n4z5vec5v62p     11 / 0     3n4z5vlqsm62p     89 / 1     3n4z5vl32cw2p   1134 / 23    3n4z5vj7i2w2p  4541 / 85
3n4z5vf2rxw2p     25 / 0     3n4z5vjqtq62p    290 / 3     3n4z5vilr7g2p   1200 / 82    3n4z5vnl5s62p  9513 / 115
                                                          3n4z5vgwut62p    844 / 37
sent 22904 = written 22441 + skipped 433 + failed 30 (retried, written)
```

`skipped` is a reaction already in the Space: a resend after a timeout, or a second record of the
same emoji by the same reactor on one message (the bridge bot holds one per emoji).

The snapshot's 22912 reactions on the 56754 messages are the 22904 sent plus 8 on messages after
the cutoff. All 8 are Slack-bot reactions, and each was found on its message in the Space with
`channel.listMessages` on 2026-12-22 (channels `3n4z5vmjbso2p` and `3n4z5vec5v62p`).

**152 reactions with a bare-rkey `parent` were not imported; 4 of them have a likely target.**
152 reaction records in the snapshot name their `parent` by a bare rkey. `import.ts` and the service both read a bare rkey as a message of the
reaction's own repo (the module's reference: "A `parent` is an at-uri, or a bare rkey of the
record's own repo"). None of the 152 resolves that way. 4 of them match exactly one message of
another author in the snapshot:

```
💯  on 3mn6idrwfup2m (did:plc:j7nm3…, 2026-05-31T21:15Z)
💡  on 3mn6i2ccirx2g (did:plc:j7nm3…, 2026-05-31T21:10Z)
🏳️‍⚧️ on 3mndyg4t35v22 (Slack bot, 2026-06-03T01:46Z), by two reactors
```

The other 148 match no message in the snapshot. Unverified: that legacy Colibri meant a bare rkey as
"any repo". It is the only reading that finds a parent for any of the 152.

- 2026-12-22, on Tom's word: the 4 sent with `parent` rewritten to the one matching message's at-uri
  (`data/bare-rkey-4.json`, one `colibrisync.import` call with `colibri-import`): `{"seen":4,"written":4,
  "skipped":0,"failed":0}`. Each was found on its message with `channel.listMessages`: 💯 and 💡 in
  `3n4z5vec5v62p`, 🏳️‍⚧️ ×2 in `3n4z5vg5u262p`. The other 148 stay out: no message in the snapshot
  has their rkey.
- 2026-12-22: the test Space `did:plc:5nwazmbbc7yfk57gztd732hq` ("FoC import test (delete me)") was
  deleted on Tom's word (`community.delete` answered 200; `actor.listCommunities` then listed only the Flock and
  Feeling of Computing).

## Not done

- Whether a reaction written by `addReaction` notifies anyone has not been checked. The author of
  every imported message is the Space, under a bridged name.
- The service reads a bare-rkey `parent` as the reaction's own repo. A live legacy reaction in that
  form would be skipped, as the 152 were. Not changed.
- The `colibri-import` token is kept, for a later repair.
- The links stay on the registrations after the import. Taking them away keeps the messages (seen on
  the test Space).
