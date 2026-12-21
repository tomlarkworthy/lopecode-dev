// Phase 2 of the Space history import: send the snapshot to colibrisync.import, one channel at a time, resumably.
//
//   bun tools/colibri-backfill/import.ts --channel <space channel rkey> --token NAME [--limit N] [--per 100]
//        [--delay-ms 6000] [--cutoff ISO] [--only-messages|--only-reactions] [--retry-failures] [--dry-run]
//
// Take the snapshot (inventory.ts) after the service that has colibrisync.import is deployed: from then on receive keeps
// a tombstone for each delete and the cid of each edit, so a record changed after the snapshot is never imported as it
// was. --retry-failures reads each failed record again from its PDS and sends it again (Stale, ParentMissing, a 4xx).
//
// Order within a channel: thread roots oldest first, then replies oldest first, then reactions. The Space places each
// message by its own createdAt, so the order of sending changes nothing shown; it only keeps a reply's parent imported
// before it. Progress is a watermark per channel (data/wm-<rkey>.json), written after each answered call. A call
// answered 502 is sent again after a backoff; the service skips what it imported before, so a resend writes no copy.
// ^C finishes the call in flight and writes the watermark.
import { existsSync, readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";

const here = dirname(new URL(import.meta.url).pathname);
const root = join(here, "..", "..");
const args = process.argv.slice(2);
const flag = (n: string) => args.includes(n);
const opt = (n: string, d?: string) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const channelKey = opt("--channel");
const token = opt("--token");
const limit = Number(opt("--limit", "0"));
const per = Math.min(100, Number(opt("--per", "50")));
const delayMs = Number(opt("--delay-ms", "6000"));
// The live copy began 2026-12-19 09:42Z; a message after the cutoff is the live sync's.
const cutoff = opt("--cutoff", "2026-12-19T09:00:00.000Z");
const dry = flag("--dry-run");
const SYNC = "did:plc:bh2q3y65phzrcnoualkwqdkg";
if (!channelKey || (!token && !dry)) throw new Error("usage: import.ts --channel <space channel rkey> --token NAME [--limit N] [--per 100] [--delay-ms 6000] [--cutoff ISO] [--dry-run]");

const channels: { legacy: string; legacyRkey: string; space: string }[] = JSON.parse(readFileSync(join(here, "channels.json"), "utf8"));
const pair = channels.find((c) => c.space.endsWith("/" + channelKey));
if (!pair) throw new Error("no pair for " + channelKey);
const inPair = (ch: unknown) => ch === pair.legacy || ch === pair.legacyRkey;

type Item = { kind: string; uri: string; did: string; cid: string; record: any };
const all: Item[] = readFileSync(join(here, "data", "snapshot.jsonl"), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
const parentUri = (it: Item) => { const p = it.record.parent; return typeof p !== "string" ? null : p.startsWith("at://") ? p : `at://${it.did}/social.colibri.message/${p}`; };
const byTime = (a: Item, b: Item) => String(a.record.createdAt).localeCompare(String(b.record.createdAt)) || a.uri.localeCompare(b.uri);
const msgs = all.filter((it) => it.kind === "message" && it.did !== SYNC && inPair(it.record.channel) && (!cutoff || String(it.record.createdAt) < cutoff));
const mine = new Set(msgs.map((m) => m.uri));
const roots = msgs.filter((m) => !parentUri(m) || !mine.has(parentUri(m)!)).sort(byTime);
const rootSet = new Set(roots.map((m) => m.uri));
const replies = msgs.filter((m) => !rootSet.has(m.uri)).sort(byTime);
const reactions = all.filter((it) => it.kind === "reaction" && it.did !== SYNC && mine.has(parentUri(it) ?? "")).sort(byTime);
// A reply whose parent is not in this channel's snapshot goes in flat: the parent is gone, or in another channel.
const orphan = (m: Item) => !!parentUri(m) && !mine.has(parentUri(m)!);
let items: any[] = [...(flag("--only-reactions") ? [] : [...roots, ...replies]), ...(flag("--only-messages") ? [] : reactions)]
  .map((it) => (it.kind === "message" && orphan(it) ? { ...it, noParent: true } : it));

const retry = flag("--retry-failures");
const mainWm = join(here, "data", `wm-${channelKey}${flag("--only-reactions") ? "-r" : flag("--only-messages") ? "-m" : ""}.json`);
// A retry keeps its own watermark, so the main one keeps every failure until a retry has sent it.
const wmPath = retry ? mainWm.replace(/\.json$/, "-retry.json") : mainWm;
type Wm = { channel: string; items: number; done: number; totals: Record<string, number>; failures: any[]; startedAt: string; updatedAt: string };
const wm: Wm = existsSync(wmPath) ? JSON.parse(readFileSync(wmPath, "utf8"))
  : { channel: pair.space, items: items.length, done: 0, totals: {}, failures: [], startedAt: new Date().toISOString(), updatedAt: "" };
if (wm.items !== items.length) console.error(`note: the watermark counted ${wm.items} items, the snapshot gives ${items.length} now`);
const save = () => { wm.updatedAt = new Date().toISOString(); writeFileSync(wmPath, JSON.stringify(wm, null, 1)); };
console.error(`${pair.space}: ${roots.length} roots, ${replies.length} replies (${replies.filter(orphan).length + roots.filter(orphan).length} with no parent here), ${reactions.length} reactions; ${items.length} items, done ${wm.done}`);
if (retry) {
  // The failed items, read again from their PDS: a record gone is left out. Reactions of those messages follow them.
  const main: Wm = JSON.parse(readFileSync(mainWm, "utf8"));
  const failedUris = new Set(main.failures.flatMap((f: any) => f.uri ? [f.uri] : f.uris ?? []));
  const fresh: any[] = [];
  for (const it of items.filter((x) => failedUris.has(x.uri))) {
    const [did, coll, rkey] = it.uri.slice(5).split("/");
    const doc = await (await fetch(`https://plc.directory/${did}`)).json();
    const pds = doc.service.find((x: any) => x.id === "#atproto_pds").serviceEndpoint;
    const r = await fetch(`${pds}/xrpc/com.atproto.repo.getRecord?repo=${did}&collection=${coll}&rkey=${rkey}`);
    if (!r.ok) { console.error(`gone: ${it.uri}`); continue; }
    const g = await r.json();
    fresh.push({ ...it, cid: g.cid, record: g.value });
  }
  const back = new Set(fresh.map((x) => x.uri));
  items = [...fresh, ...(flag("--only-messages") ? [] : reactions.filter((x) => back.has(parentUri(x)!)))];
  if (wm.items !== items.length) Object.assign(wm, { items: items.length, done: 0, failures: [], totals: {} });
  console.error(`retrying ${fresh.length} of ${failedUris.size} failed, with ${items.length - fresh.length} reactions`);
}
if (dry) process.exit(0);

let stop = false;
process.on("SIGINT", () => { stop = true; console.error("stopping after the call in flight"); });
const tmp = mkdtempSync(join(tmpdir(), "colibri-import-"));
async function call(batch: any[]): Promise<{ status: number; data: any }> {
  const f = join(tmp, "body.json");
  writeFileSync(f, JSON.stringify({ items: batch }));
  const p = Bun.spawn(["bun", "tools/cloud-brain/brain.ts", "curl", "/xrpc/com.lopecode.brain.colibrisync.import", "--as", token!,
    "-X", "POST", "-H", "content-type: application/json", "--data-binary", "@" + f, "--max-time", "600"],
    { cwd: root, env: { ...process.env, BRAIN_BASE: "cb4" }, stdout: "pipe", stderr: "pipe" });
  const [out, err] = [await new Response(p.stdout).text(), await new Response(p.stderr).text()];
  await p.exited;
  const status = Number((err.match(/\[(\d{3})\]/) || [])[1] || 0);
  let data: any = null;
  try { data = JSON.parse(out); } catch { data = { text: out.slice(0, 300) }; }
  return { status, data };
}

let sent = 0, backoff = 60000;
while (!stop && wm.done < items.length && (!limit || sent < limit)) {
  const n = limit ? Math.min(per, limit - sent) : per;
  const batch = items.slice(wm.done, wm.done + n);
  const t0 = Date.now();
  const r = await call(batch.map(({ uri, cid, record, noParent }: any) => ({ uri, cid, record, ...(noParent ? { noParent } : {}) })));
  if (r.status === 200 && r.data && typeof r.data.seen === "number") {
    for (const k of ["written", "skipped", "failed"]) wm.totals[k] = (wm.totals[k] || 0) + r.data[k];
    if (r.data.errors?.length) wm.failures.push(...r.data.errors);
    wm.done += batch.length; sent += batch.length; backoff = 60000;
    save();
    console.error(`${new Date().toISOString()} ${wm.done}/${items.length} +${r.data.written} written ${r.data.skipped} skipped ${r.data.failed} failed (${Date.now() - t0} ms)`);
    await Bun.sleep(delayMs);
  } else if (r.status === 502 || r.status === 0 || r.status >= 500) {
    // The rows of what was done stand; the same items sent again skip it.
    console.error(`${new Date().toISOString()} ${r.status} ${JSON.stringify(r.data).slice(0, 400)}; again in ${backoff / 1000} s`);
    await Bun.sleep(backoff);
    backoff = Math.min(backoff * 2, 900000);
  } else {
    console.error(`stop: ${r.status} ${JSON.stringify(r.data).slice(0, 500)}`);
    break;
  }
}
rmSync(tmp, { recursive: true, force: true });
save();
console.error(`done ${wm.done}/${items.length} ${JSON.stringify(wm.totals)} failures ${wm.failures.length}`);
