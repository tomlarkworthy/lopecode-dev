// Phase 1 of the Space history import: read every legacy FoC record from the public repos into a local snapshot.
// Reads only. No sign-in, no Brain call, no write anywhere.
//
//   bun tools/colibri-backfill/inventory.ts [--only DID] [--out data/snapshot.jsonl]
//
// Each line: { kind: "message"|"reaction", uri, did, rkey, cid, record }. Messages are those of the 13 paired legacy
// channels (at-uri, or the Slack bridge bot's bare old rkey). Reactions are all of each repo's; the plan joins them
// to messages by parent.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const RELAY = "https://relay1.us-east.bsky.network";
const PLC = "https://plc.directory";
const here = dirname(new URL(import.meta.url).pathname);
const args = process.argv.slice(2);
const opt = (n: string) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const out = opt("--out") ?? join(here, "data", "snapshot.jsonl");
const only = opt("--only");

export const CHANNELS: { legacy: string; legacyRkey: string; space: string }[] =
  JSON.parse(await Bun.file(join(here, "channels.json")).text());
const byUri = new Map(CHANNELS.map((c) => [c.legacy, c]));
const byRkey = new Map(CHANNELS.map((c) => [c.legacyRkey, c]));
export const channelOf = (ch: unknown) =>
  typeof ch !== "string" ? undefined : byUri.get(ch) ?? byRkey.get(ch);

async function json(url: string, tries = 5): Promise<any> {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(30000) });
      if (r.ok) return await r.json();
      if (r.status === 400 || r.status === 404) return { error: r.status, body: await r.text() };
      throw new Error(`${r.status}`);
    } catch (e) {
      if (i >= tries) throw new Error(`${url}: ${e}`);
      await Bun.sleep(1000 * 2 ** i);
    }
  }
}

async function repos(collection: string): Promise<string[]> {
  const dids: string[] = [];
  let cursor = "";
  do {
    const d = await json(`${RELAY}/xrpc/com.atproto.sync.listReposByCollection?collection=${collection}&limit=2000${cursor ? "&cursor=" + cursor : ""}`);
    for (const r of d.repos ?? []) dids.push(r.did);
    cursor = d.cursor ?? "";
  } while (cursor);
  return dids;
}

async function pdsOf(did: string): Promise<string | undefined> {
  const doc = did.startsWith("did:web:") ? await json(`https://${did.slice(8)}/.well-known/did.json`) : await json(`${PLC}/${did}`);
  return (doc.service ?? []).find((s: any) => s.id === "#atproto_pds" || s.id === did + "#atproto_pds")?.serviceEndpoint;
}

async function* records(pds: string, did: string, collection: string) {
  let cursor = "";
  do {
    const d = await json(`${pds}/xrpc/com.atproto.repo.listRecords?repo=${did}&collection=${collection}&limit=100${cursor ? "&cursor=" + cursor : ""}`);
    if (d.error) return;
    for (const r of d.records ?? []) yield r;
    cursor = d.records?.length ? d.cursor ?? "" : "";
  } while (cursor);
}

if (import.meta.main) {
  const msgRepos = only ? [only] : await repos("social.colibri.message");
  const reactRepos = only ? [only] : await repos("social.colibri.reaction");
  const all = [...new Set([...msgRepos, ...reactRepos])];
  console.error(`${msgRepos.length} repos with messages, ${reactRepos.length} with reactions, ${all.length} in all`);
  const lines: string[] = [];
  const counts = { repos: 0, messages: 0, kept: 0, reactions: 0, noPds: 0, unreadable: 0 };
  const unreadable: string[] = [];
  const queue = [...all];
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let did; (did = queue.shift()); ) {
      const pds = await pdsOf(did).catch(() => undefined);
      if (!pds) { counts.noPds++; unreadable.push(did + " no pds"); continue; }
      const mine: string[] = [];
      try {
      if (msgRepos.includes(did)) for await (const r of records(pds, did, "social.colibri.message")) {
        counts.messages++;
        if (!channelOf(r.value?.channel)) continue;
        counts.kept++;
        mine.push(JSON.stringify({ kind: "message", uri: r.uri, did, rkey: r.uri.split("/").pop(), cid: r.cid, record: r.value }));
      }
      if (reactRepos.includes(did)) for await (const r of records(pds, did, "social.colibri.reaction")) {
        counts.reactions++;
        mine.push(JSON.stringify({ kind: "reaction", uri: r.uri, did, rkey: r.uri.split("/").pop(), cid: r.cid, record: r.value }));
      }
      } catch (e) { counts.unreadable++; unreadable.push(did + " " + pds + " " + String(e).slice(0, 200)); continue; }
      lines.push(...mine);
      if (++counts.repos % 20 === 0) console.error(JSON.stringify(counts));
    }
  }));
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, lines.join("\n") + "\n");
  writeFileSync(out + ".unreadable.txt", unreadable.join("\n") + "\n");
  console.error("done", JSON.stringify(counts), "->", out);
}
