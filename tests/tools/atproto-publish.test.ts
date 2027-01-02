// CI must write the standard.site sidecars on every publish, in the browser's
// order (publication → document → bundle) so the bundle bakes in `stdDocUri`.
// Before 2026-08-30 the tool skipped them, and 9 of the 10 live bundles carry no
// `stdDocUri` — so /r/<slug> emits no <link rel="site.standard.document"> and no
// indexer can verify them.
//
// The publisher cells are the REAL ones, extracted from lopecode/notebooks/atproto.html
// and run headlessly; only the PDS is faked. No credentials, no network.
//
//   bun test tests/tools/atproto-publish.test.ts
import { expect, beforeAll, afterAll } from "bun:test";
import { existsSync, writeFileSync, mkdtempSync, renameSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { execFileSync } from "node:child_process";
import { Window } from "happy-dom";
import { DOMParser as LinkedomDOMParser } from "linkedom";
import { loadPublisher, publishNotebook, checkLive, gitVersions, holds, type Opts, type Decl } from "../../tools/atproto-publish.ts";
import { testNeeding } from "./needs.ts";

// ATPROTO_HTML names another atproto.html. In a checkout whose lopecode is empty the tests are skipped, with one line.
const ATPROTO = process.env.ATPROTO_HTML || resolve(import.meta.dir, "../../lopecode/notebooks/atproto.html");
const test = testNeeding("atproto-publish.test.ts", [ATPROTO]);

const DID = "did:plc:testauthor000000000000";
const PDS = "https://pds.test.invalid";
const RKEY = "test-bundle";
const session = { did: DID, handle: "tester.bsky.social", pds: PDS, accessJwt: "jwt", authType: "app-password" };

const notebookHtml = (body: string) =>
  `<html><head><title>Test Bundle</title>` +
  `<meta property="og:description" content="a test bundle"></head><body>\n` +
  `<script id="@t/a" type="text/plain" data-mime="application/javascript">${body}<` + `/script>\n` +
  `<script id="bootconf.json" type="text/plain" data-mime="application/json">{"mains":[]}<` + `/script>\n` +
  `</body></html>`;

// ------------------------------------------------------------- fake PDS

type Rec = { cid: string; value: any };
type Write = { op: string; collection: string; rkey: string };

class FakePds {
  repo = new Map<string, Map<string, Rec>>();
  writes: Write[] = [];
  refuse: string | null = null; // collection whose writes 403
  private n = 0;
  commit = "commit0";
  beforeApply: (() => void) | null = null; // another writer, just before the bundle is written
  private cid() { return `cid${++this.n}`; }
  private tid() { return `3mtid${String(++this.n).padStart(8, "a")}`.slice(0, 13); }

  put(collection: string, rkey: string, value: any) {
    if (!this.repo.has(collection)) this.repo.set(collection, new Map());
    const rec = { cid: this.cid(), value };
    this.commit = `commit${this.n}`;
    this.repo.get(collection)!.set(rkey, rec);
    return rec;
  }
  get(collection: string, rkey: string) { return this.repo.get(collection)?.get(rkey) ?? null; }
  all(collection: string) { return [...(this.repo.get(collection) ?? new Map()).entries()]; }

  private json(body: any, status = 200) {
    return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  }
  private uri(collection: string, rkey: string) { return `at://${DID}/${collection}/${rkey}`; }

  // The at-login `xrpc(session, path, init)` shape.
  xrpc = async (_s: any, path: string, init: any = {}) => {
    const [name, qs] = path.split("?");
    const q = new URLSearchParams(qs || "");
    const body = typeof init.body === "string" ? JSON.parse(init.body) : {}; // uploadBlob posts raw bytes
    switch (name) {
      case "com.atproto.repo.getRecord": {
        const rec = this.get(q.get("collection")!, q.get("rkey")!);
        if (!rec) return this.json({ error: "RecordNotFound" }, 400);
        return this.json({ uri: this.uri(q.get("collection")!, q.get("rkey")!), cid: rec.cid, value: rec.value });
      }
      case "com.atproto.repo.listRecords": {
        const records = this.all(q.get("collection")!).map(([rkey, rec]) => ({
          uri: this.uri(q.get("collection")!, rkey), cid: rec.cid, value: rec.value,
        }));
        return this.json({ records });
      }
      case "com.atproto.repo.uploadBlob":
        return this.json({ blob: { $type: "blob", ref: { $link: this.cid() }, mimeType: "application/octet-stream", size: 1 } });
      case "com.atproto.repo.putRecord": {
        if (this.refuse === body.collection) return this.json({ error: "Forbidden" }, 403);
        if ("swapRecord" in body && (this.get(body.collection, body.rkey)?.cid ?? null) !== body.swapRecord) return this.json({ error: "InvalidSwap" }, 400);
        const rec = this.put(body.collection, body.rkey, body.record);
        this.writes.push({ op: "put", collection: body.collection, rkey: body.rkey });
        return this.json({ uri: this.uri(body.collection, body.rkey), cid: rec.cid });
      }
      case "com.atproto.repo.createRecord": {
        if (this.refuse === body.collection) return this.json({ error: "Forbidden" }, 403);
        const rkey = this.tid();
        const rec = this.put(body.collection, rkey, body.record);
        this.writes.push({ op: "create", collection: body.collection, rkey });
        return this.json({ uri: this.uri(body.collection, rkey), cid: rec.cid });
      }
      case "com.atproto.repo.deleteRecord": {
        this.repo.get(body.collection)?.delete(body.rkey);
        return this.json({});
      }
      case "com.atproto.sync.getLatestCommit":
        return this.json({ cid: this.commit, rev: "rev" });
      case "com.atproto.repo.applyWrites": {
        const other = this.beforeApply;
        this.beforeApply = null;
        other?.();
        if (body.swapCommit !== this.commit) return this.json({ error: "InvalidSwap", message: `Commit was at ${this.commit}` }, 400);
        const results = body.writes.map((w: any) => {
          const rkey = w.rkey;
          const rec = this.put(w.collection, rkey, w.value);
          this.writes.push({ op: w.$type.split("#")[1], collection: w.collection, rkey });
          return { cid: rec.cid, uri: this.uri(w.collection, rkey) };
        });
        return this.json({ results });
      }
      default:
        throw new Error(`fake pds: unhandled ${name}`);
    }
  };

  // Public reads the tool does with bare fetch (getBundle, listBundleVersions, notify).
  fetch = async (url: any, init: any = {}) => {
    const u = String(url);
    if (u.startsWith("https://contrail.lopecode.com/")) return this.json({ ok: true });
    if (u.startsWith(`${PDS}/xrpc/`)) return this.xrpc(null, u.slice(`${PDS}/xrpc/`.length), init);
    throw new Error(`fake fetch: unexpected ${u}`);
  };

  collectionsWritten() { return this.writes.map((w) => w.collection); }
}

// ------------------------------------------------------------------ rig

let pubReal: Awaited<ReturnType<typeof loadPublisher>>;
// Read here, not in beforeAll: when loadPublisher threw before the read, afterAll put `undefined` in fetch's place
// and every later file of the run had no fetch (issue tests-tools-fail-in-a-fresh-worktree).
const realFetch = globalThis.fetch;
const dir = mkdtempSync(join(tmpdir(), "atpub-test-"));

beforeAll(async () => {
  if (existsSync(ATPROTO)) pubReal = await loadPublisher(ATPROTO);
});
afterAll(() => { globalThis.fetch = realFetch; pubReal?.dispose(); });

const opts = (over: Partial<Opts> = {}): Opts => ({
  dryRun: false, json: true, allowNew: true, bumpCreatedAt: false, blobCache: false, ...over,
});
const decl: Decl = { did: DID, rkey: RKEY, auto: true };

function rig(html: string) {
  const pds = new FakePds();
  globalThis.fetch = pds.fetch as any;
  const pub = { ...pubReal, xrpc: pds.xrpc, resolvePds: async () => ({ pds: PDS }) };
  const file = join(dir, `nb-${Math.random().toString(36).slice(2)}.html`);
  writeFileSync(file, html);
  return { pds, pub, file };
}

// Newest first. Each is a notebook, or [notebook, the minute it was committed]; with no minute, long before anything went live.
const T0 = Date.UTC(2027, 0, 1), minute = (m: number) => T0 + m * 60_000;
const committed = (...htmls: (string | [string, number])[]) => () =>
  htmls.map((h, i) => ({ commit: `c${i}`, at: typeof h === "string" ? 0 : minute(h[1]), html: typeof h === "string" ? h : h[0], title: null }));
// The key that at-write gives the version kept at that minute.
const keyAt = (m: number, rkey = RKEY) => {
  let v = BigInt(minute(m)) * 1000n << 10n, s = "";
  for (let i = 0; i < 13; i++, v >>= 5n) s = "234567abcdefghijklmnopqrstuvwxyz"[Number(v & 31n)] + s;
  return `${rkey}--${s}`;
};

// Build a prior bundle whose file table matches `html` byte for byte.
async function priorFiles(html: string) {
  const files = await pubReal.extractFiles(html);
  return files.map((f: any) => ({ id: f.id, encoding: f.encoding, blob: { $type: "blob", ref: { $link: f.cid }, mimeType: f.mime, size: f.size } }));
}

const PRERENDER = `<style id="lope-prerender-style">.x{}</style>\n<div id="lope-prerender"><p>snapshot</p></div>\n<script id="lope-prerender-cleanup">void 0;<` + `/script>\n`;
const PRERENDER_SVG = `<style id="lope-prerender-style">.x{}</style>\n<div id="lope-prerender"><svg viewBox="0 0 10 10"><path d="M0 0L10 10"></path></svg></div>\n<script id="lope-prerender-cleanup">void 0;<` + `/script>\n`;
const PRERENDER_SVG_STYLE = `<style id="lope-prerender-style">.x{}</style>\n<div id="lope-prerender"><svg><style>.p{}</style><path d="M0 0" /></svg></div>\n<script id="lope-prerender-cleanup">void 0;<` + `/script>\n`;
const withPrerender = (body: string, prerender = PRERENDER) => notebookHtml(body).replace("<body>\n", "<body>\n" + prerender);

// ---------------------------------------------------------------- tests

test("new bundle: publication, then document, then bundle carrying stdDocUri", async () => {
  const { pds, pub, file } = rig(notebookHtml("const a=1;"));
  const res = await publishNotebook(pub as any, file, decl, opts(), session);

  expect(res.status).toBe("published");
  expect(pds.collectionsWritten()).toEqual([
    "site.standard.publication",
    "site.standard.document",
    "com.lopecode.bundle",
  ]);
  const [[docRkey, doc]] = pds.all("site.standard.document");
  expect(doc.value.path).toBe(`/r/${RKEY}`);
  expect(doc.value.title).toBe("Test Bundle");
  expect(doc.value.description).toBe("a test bundle");
  const [[pubRkey]] = pds.all("site.standard.publication");
  expect(doc.value.site).toBe(`at://${DID}/site.standard.publication/${pubRkey}`);
  const bundle = pds.get("com.lopecode.bundle", RKEY)!;
  expect(bundle.value.stdDocUri).toBe(`at://${DID}/site.standard.document/${docRkey}`);
  expect(res.stdDocUri).toBe(bundle.value.stdDocUri);
  expect(res.sidecarWarning).toBeNull();
  // CI never broadcasts.
  expect(pds.repo.has("app.bsky.feed.post")).toBe(false);
});

test("republish with a prior stdDocUri: same document TID, updated in place", async () => {
  const oldHtml = notebookHtml("const a=1;");
  const { pds, pub, file } = rig(notebookHtml("const a=2;"));
  const docRkey = "3mdocexisting";
  const pubRkey = "3mpubexisting";
  pds.put("site.standard.publication", pubRkey, {
    $type: "site.standard.publication", url: `https://${DID.replace(/:/g, "-")}.lopecode.com`,
    name: "@tester.bsky.social", preferences: { showInDiscover: true },
  });
  pds.put("site.standard.document", docRkey, {
    $type: "site.standard.document", site: `at://${DID}/site.standard.publication/${pubRkey}`,
    title: "Test Bundle", path: `/r/${RKEY}`, publishedAt: "2026-01-01T00:00:00.000Z",
    bskyPostRef: { $type: "com.atproto.repo.strongRef", uri: `at://${DID}/app.bsky.feed.post/3mpost`, cid: "postcid" },
  });
  pds.put("com.lopecode.bundle", RKEY, {
    $type: "com.lopecode.bundle", title: "Test Bundle", description: "a test bundle",
    files: await priorFiles(oldHtml), createdAt: "2026-01-01T00:00:00.000Z",
    stdDocUri: `at://${DID}/site.standard.document/${docRkey}`,
  });
  pds.writes = [];

  const res = await publishNotebook(pub as any, file, decl, opts(), session, committed(oldHtml));

  expect(res.status).toBe("published");
  expect(pds.all("site.standard.document").length).toBe(1);
  expect(pds.writes.filter((w) => w.collection === "site.standard.document")).toEqual([
    { op: "put", collection: "site.standard.document", rkey: docRkey },
  ]);
  expect(res.stdDocUri).toBe(`at://${DID}/site.standard.document/${docRkey}`);
  const doc = pds.get("site.standard.document", docRkey)!;
  expect(doc.value.publishedAt).toBe("2026-01-01T00:00:00.000Z"); // not re-floated
  expect(doc.value.bskyPostRef.uri).toBe(`at://${DID}/app.bsky.feed.post/3mpost`); // carried, not dropped
  expect(pds.get("com.lopecode.bundle", RKEY)!.value.stdDocUri).toBe(res.stdDocUri);
});

test("prior without stdDocUri and identical files: not short-circuited, document created", async () => {
  const html = notebookHtml("const a=1;");
  const { pds, pub, file } = rig(html);
  pds.put("com.lopecode.bundle", RKEY, {
    $type: "com.lopecode.bundle", title: "Test Bundle", description: "a test bundle",
    files: await priorFiles(html), createdAt: "2026-01-01T00:00:00.000Z",
  });
  pds.writes = [];

  const res = await publishNotebook(pub as any, file, decl, opts(), session);

  expect(res.status).toBe("published"); // NOT "unchanged"
  expect(pds.collectionsWritten()).toEqual([
    "site.standard.publication",
    "site.standard.document",
    "com.lopecode.bundle.version", // the republish still snapshots
    "com.lopecode.bundle",
  ]);
  expect(pds.all("site.standard.document").length).toBe(1);
  const [[docRkey]] = pds.all("site.standard.document");
  expect(pds.get("com.lopecode.bundle", RKEY)!.value.stdDocUri).toBe(`at://${DID}/site.standard.document/${docRkey}`);
  expect(res.stdDocUri).toBe(`at://${DID}/site.standard.document/${docRkey}`);
  expect(pds.get("com.lopecode.bundle", RKEY)!.value.createdAt).toBe("2026-01-01T00:00:00.000Z");
});

test("identical files WITH a stdDocUri still short-circuits", async () => {
  const html = notebookHtml("const a=1;");
  const { pds, pub, file } = rig(html);
  pds.put("com.lopecode.bundle", RKEY, {
    $type: "com.lopecode.bundle", title: "Test Bundle", description: "a test bundle",
    files: await priorFiles(html), createdAt: "2026-01-01T00:00:00.000Z",
    stdDocUri: `at://${DID}/site.standard.document/3mdocexisting`,
  });
  pds.writes = [];

  const res = await publishNotebook(pub as any, file, decl, opts(), session);
  expect(res.status).toBe("unchanged");
  expect(pds.writes).toEqual([]);
});

const COVER = { $type: "blob", ref: { $link: "bafcover" }, mimeType: "image/png", size: 3 };

test("a cover with no media record gets one, also when nothing else changed; one that is there is kept", async () => {
  const html = notebookHtml("const a=1;");
  const { pds, pub, file } = rig(html);
  pds.put("com.lopecode.bundle", RKEY, {
    $type: "com.lopecode.bundle", title: "Test Bundle", description: "a test bundle",
    files: await priorFiles(html), createdAt: "2026-01-01T00:00:00.000Z",
    stdDocUri: `at://${DID}/site.standard.document/3mdocexisting`, coverImage: COVER,
  });
  pds.writes = [];

  await publishNotebook(pub as any, file, decl, opts({ dryRun: true }), session);
  expect(pds.writes).toEqual([]);
  const warnings: string[] = [], realWarn = console.warn;
  console.warn = (...a: any[]) => void warnings.push(a.join(" "));
  let res: any;
  try { res = await publishNotebook(pub as any, file, decl, opts({ json: false }), session); }
  finally { console.warn = realWarn; }
  expect(warnings).toEqual([]);
  expect(res.status).toBe("unchanged");
  expect(pds.writes).toEqual([{ op: "put", collection: "com.lopecode.media", rkey: "bafcover" }]);
  expect(pds.get("com.lopecode.media", "bafcover")!.value.poster).toEqual(COVER);
  await publishNotebook(pub as any, file, decl, opts(), session);
  expect(pds.writes.length).toBe(1);
});

test("a first publish with an og:image writes the media record before the bundle", async () => {
  const { pds, pub, file } = rig(notebookHtml("const a=1;").replace("<title>", '<meta property="og:image" content="data:image/png;base64,AAAA"><title>'));
  const res = await publishNotebook(pub as any, file, decl, opts(), session);
  expect(res.status).toBe("published");
  const cover = pds.get("com.lopecode.bundle", RKEY)!.value.coverImage;
  expect(pds.get("com.lopecode.media", cover.ref.$link)!.value.poster).toEqual(cover);
  expect(pds.collectionsWritten()[0]).toBe("com.lopecode.media");
});

test("a sidecar failure warns and still publishes the bundle", async () => {
  const { pds, pub, file } = rig(notebookHtml("const a=1;"));
  pds.refuse = "site.standard.publication";
  const warnings: string[] = [];
  const realWarn = console.warn;
  console.warn = (...a: any[]) => void warnings.push(a.join(" "));
  let res: any;
  try { res = await publishNotebook(pub as any, file, decl, opts(), session); }
  finally { console.warn = realWarn; }

  expect(res.status).toBe("published");
  expect(res.sidecarWarning).toContain("site.standard.publication 403");
  expect(warnings.join("\n")).toContain("publishing the bundle anyway");
  expect(pds.get("com.lopecode.bundle", RKEY)).not.toBeNull();
  expect(pds.get("com.lopecode.bundle", RKEY)!.value.stdDocUri).toBeUndefined();
  expect(pds.all("site.standard.document").length).toBe(0);
});

// ------------------------------------------- the live bundle came from somewhere else

const live = async (pds: FakePds, html: string, over: any = {}) => {
  const rec = pds.put("com.lopecode.bundle", RKEY, {
    $type: "com.lopecode.bundle", title: "Test Bundle", description: "a test bundle",
    files: await priorFiles(html), createdAt: "2026-01-01T00:00:00.000Z", ...over,
  });
  pds.writes = [];
  return rec;
};
const [V1, V2, V3, WEB] = ["const a=1;", "const a=2;", "const a=3;", "const a='web';"].map(notebookHtml);

test("a live bundle no commit holds is not replaced, and nothing is written", async () => {
  const { pds, pub, file } = rig(V3);
  const web = await live(pds, WEB);
  await expect(publishNotebook(pub as any, file, decl, opts(), session, committed(V3, V2, V1))).rejects.toThrow(web.cid);
  expect(pds.writes).toEqual([]);
  // Declared as brought in, that one may be replaced.
  const res = await publishNotebook(pub as any, file, { ...decl, base: web.cid }, opts(), session, committed(V3, V2, V1));
  expect(res.status).toBe("published");
});

test("a title edited on the web alone is not replaced", async () => {
  const { pds, pub, file } = rig(V2);
  await live(pds, V1, { title: "Renamed on the web" });
  await expect(publishNotebook(pub as any, file, decl, opts(), session, committed(V2, V1))).rejects.toThrow("somewhere else");
  expect(pds.writes).toEqual([]);
});

test("two quick pushes: the live bundle may be any earlier commit", async () => {
  const { pds, pub, file } = rig(V3);
  await live(pds, V1);
  expect((await publishNotebook(pub as any, file, decl, opts(), session, committed(V3, V2, V1))).status).toBe("published");
});

test("a bundle published between the last read and the write is kept", async () => {
  const { pds, pub, file } = rig(V2);
  await live(pds, V1);
  pds.beforeApply = () => void pds.put("com.lopecode.bundle", RKEY, { title: "web" });
  await expect(publishNotebook(pub as any, file, decl, opts(), session, committed(V2, V1))).rejects.toThrow("BundleMoved");
  expect(pds.get("com.lopecode.bundle", RKEY)!.value.title).toBe("web");
});

test("an unrelated write at that moment does not stop the publish", async () => {
  const { pds, pub, file } = rig(V2);
  await live(pds, V1);
  pds.beforeApply = () => void pds.put("app.bsky.feed.like", "3mlike", {});
  expect((await publishNotebook(pub as any, file, decl, opts(), session, committed(V2, V1))).status).toBe("published");
});

test("a bundle created while a first publish runs is kept", async () => {
  const { pds, pub, file } = rig(V2);
  const put = pds.xrpc;
  (pub as any).xrpc = async (s: any, path: string, init: any) => {
    if (path === "com.atproto.repo.putRecord" && JSON.parse(init.body).collection === "com.lopecode.bundle") pds.put("com.lopecode.bundle", RKEY, { title: "web" });
    return put(s, path, init);
  };
  await expect(publishNotebook(pub as any, file, decl, opts(), session)).rejects.toThrow("BundleMoved");
  expect(pds.get("com.lopecode.bundle", RKEY)!.value.title).toBe("web");
});

// The table of 5.6 of the spec lopecode-pages-atproto-master. git is newest first with the minute of each commit; `lives` is
// what was live, oldest first, with the minute it was written, so each but the last is kept at the next one's minute.
const [A, B, C, E, D] = ["const v='A';", "const v='B';", "const v='C';", "const v='E';", "const v='D';"].map(notebookHtml);
const history = async (pds: FakePds, lives: [string, number][], over: any = {}) => {
  for (const [i, [html]] of lives.slice(0, -1).entries())
    pds.put("com.lopecode.bundle.version", keyAt(lives[i + 1][1]), { record: { title: "Test Bundle", description: "a test bundle", files: await priorFiles(html) } });
  return live(pds, lives.at(-1)![0], over);
};
const ROWS: { name: string; git: [string, number][]; lives: [string, number][]; refused?: [holds: string, newer: string]; hookPasses?: boolean }[] = [
  { name: "A accepted after B was live", git: [[D, 40], [B, 10], [A, 0]], lives: [[A, 5], [B, 15], [A, 30]], refused: ["c2", "c1"] },
  { name: "A accepted after E, which is in no commit", git: [[D, 50], [B, 10], [A, 0]], lives: [[A, 5], [B, 15], [E, 30], [A, 40]], refused: ["c2", "c1"] },
  { name: "B reverted in git, not published yet", git: [[A, 20], [B, 10], [A, 0]], lives: [[A, 5], [B, 15]] },
  { name: "an ordinary push after a published revert", git: [[C, 30], [A, 20], [B, 10], [A, 0]], lives: [[A, 5], [B, 15], [A, 25]] },
  { name: "quick pushes, the first is live", git: [[C, 2], [B, 1], [A, 0]], lives: [[V1, -20], [A, 5]] },
  { name: "quick pushes, the second is live", git: [[C, 2], [B, 1], [A, 0]], lives: [[A, 5], [B, 6]] },
  { name: "a copied version reverted in git", git: [[B, 60], [A, 50], [B, 10], [A, 0]], lives: [[A, 5], [B, 15], [A, 30]] },
  { name: "B reverted before it was live: refused though it need not be", git: [[A, 12], [B, 10], [A, 0]], lives: [[A, 5], [B, 15]], refused: ["c1", "c0"], hookPasses: true },
];
for (const row of ROWS) test(`a push and --check-live, ${row.refused ? "refused" : "passed"}: ${row.name}`, async () => {
  const { pds, pub, file } = rig(row.git[0][0]);
  const now = await history(pds, row.lives);
  // The hook asks before the commit: the file is the newest version, and git has the others.
  const before = () => committed(...row.git)().slice(1);
  const why = await checkLive(pub as any, file, decl, before);
  expect(why === null).toBe(!row.refused || !!row.hookPasses);
  const push = () => publishNotebook(pub as any, file, decl, opts(), session, committed(...row.git));
  if (!row.refused) {
    expect((await push()).status).toBe("published");
    return;
  }
  const error: Error = await push().then(() => { throw new Error("published"); }, (e) => e);
  for (const said of [error.message, ...(why === null ? [] : [why])])
    for (const word of [now.cid, `of commit ${row.refused[0]},`, `newer commit ${row.refused[1]}:`, "gh workflow run atproto-pull.yml -f all=true)", "publish.atproto.base"]) expect(said).toContain(word);
  expect(pds.writes).toEqual([]);
  // The two ways on: git brings it in, or declares that it may be replaced.
  expect(await checkLive(pub as any, file, { ...decl, base: now.cid }, before)).toBeNull();
  writeFileSync(file, row.lives.at(-1)![0]);
  expect(await checkLive(pub as any, file, decl, before)).toBeNull();
  writeFileSync(file, row.git[0][0]);
  expect((await publishNotebook(pub as any, file, { ...decl, base: now.cid }, opts(), session, committed(...row.git))).status).toBe("published");
});

test("--check-live refuses a put-back also when the file is git's own newest version", async () => {
  const { pds, pub, file } = rig(B);
  await history(pds, [[A, 5], [B, 15], [A, 30]]);
  expect(await checkLive(pub as any, file, decl, committed([B, 10], [A, 0]))).toContain("put back");
});

test("the kept versions of a bundle whose name begins the same say nothing, and hide none of this one's", async () => {
  const git = committed([D, 40], [B, 10], [A, 0]);
  const other = async (pds: FakePds) => pds.put("com.lopecode.bundle.version", keyAt(30, `${RKEY}--more`), { record: { title: "Test Bundle", description: "a test bundle", files: await priorFiles(B) } });
  const alone = rig(D);
  await live(alone.pds, A);
  await other(alone.pds);
  expect((await publishNotebook(alone.pub as any, alone.file, decl, opts(), session, git)).status).toBe("published");

  const both = rig(D);
  await history(both.pds, [[A, 5], [B, 15], [A, 30]]);
  await other(both.pds);
  globalThis.fetch = both.pds.fetch as any;
  await expect(publishNotebook(both.pub as any, both.file, decl, opts(), session, git)).rejects.toThrow("put back");
});

test("the kept versions cannot be read: nothing is published", async () => {
  const { pds, pub, file } = rig(D);
  await history(pds, [[A, 5], [B, 15], [A, 30]]);
  const fetchWas = globalThis.fetch;
  globalThis.fetch = (async (u: any, i: any) => (String(u).includes("com.lopecode.bundle.version") ? new Response("down", { status: 503 }) : fetchWas(u, i))) as any;
  await expect(publishNotebook(pub as any, file, decl, opts(), session, committed([D, 40], [B, 10], [A, 0]))).rejects.toThrow("503");
  expect(pds.writes).toEqual([]);
});

test("gitVersions reads past the edge of a shallow checkout", () => {
  const root = mkdtempSync(join(tmpdir(), "atpub-git-"));
  const git = (cwd: string, ...a: string[]) => execFileSync("git", ["-C", cwd, "-c", "user.name=t", "-c", "user.email=t@t", "-c", "commit.gpgsign=false", ...a], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  const origin = join(root, "origin"), clone = join(root, "clone");
  execFileSync("git", ["init", "-q", origin]);
  git(origin, "config", "uploadpack.allowFilter", "true");
  git(origin, "config", "uploadpack.allowAnySHA1InWant", "true");
  const commit = (name: string, text: string) => { writeFileSync(join(origin, name), text); git(origin, "add", "."); git(origin, "commit", "-qm", "v"); };
  for (const v of [V1, V2, V3]) commit("nb.html", v);
  commit("nb.json", JSON.stringify({ publish: { atproto: { title: "Declared later" } } }));
  execFileSync("git", ["clone", "-q", "--depth=1", `file://${origin}`, clone], { stdio: "ignore" });
  expect([...gitVersions(join(clone, "nb.html"))].map((v) => [v.html, v.title])).toEqual([[V3, "Declared later"], [V3, null], [V2, null], [V1, null]]);
  const seconds = Number(git(origin, "log", "-1", "--format=%ct"));
  expect([...gitVersions(join(clone, "nb.html"))][0].at).toBe(seconds * 1000);

  // A file that cannot be fetched is an error, not a version that does not match.
  const cut = join(root, "cut");
  execFileSync("git", ["clone", "-q", "--depth=1", `file://${origin}`, cut], { stdio: "ignore" });
  expect(() => { for (const v of gitVersions(join(cut, "nb.html"))) if (v.html === V2) renameSync(origin, `${origin}-gone`); }).toThrow();
});

// --- --check-live, the pre-commit question
test("check-live passes when the live bundle is a commit, the file itself, the declared base or absent", async () => {
  const { pds, pub, file } = rig(notebookHtml("const a=2;"));
  expect(await checkLive(pub as any, file, decl, committed())).toBeNull();
  await live(pds, notebookHtml("const a=1;"));
  expect(await checkLive(pub as any, file, decl, committed(notebookHtml("const a=1;")))).toBeNull();
  await live(pds, notebookHtml("const a=2;"));
  expect(await checkLive(pub as any, file, decl, committed())).toBeNull();
  const foreign = await live(pds, notebookHtml("const a=9;"));
  expect(await checkLive(pub as any, file, { ...decl, base: foreign.cid }, committed())).toBeNull();
});

test("check-live stops when the live bundle was published from somewhere else, and writes nothing", async () => {
  const { pds, pub, file } = rig(notebookHtml("const a=2;"));
  const foreign = await live(pds, notebookHtml("const a=9;"));
  const why = await checkLive(pub as any, file, decl, committed(notebookHtml("const a=1;")));
  expect(why).toContain("published from somewhere else");
  expect(why).toContain(foreign.cid);
  expect(pds.writes).toEqual([]);
});

// The publish job refreshes the wrapper in CI before it publishes, so the live record's wrapper is not the
// committed one; its blocks still are that commit's, and the next publish must still find where it came from.
test("commitOfLive ignores a refreshed prerender wrapper but holds the blocks to a commit", async () => {
  const { commitOfLive } = await import("../../tools/atproto-publish.ts");
  const liveHtml = withPrerender("const a=1;").replace("<p>snapshot</p>", "<p>refreshed</p>");
  const liveRecord = { title: "Test Bundle", description: "a test bundle", files: await priorFiles(liveHtml) };
  const staleCommit = withPrerender("const a=1;");
  expect(await holds(pubReal, { html: staleCommit, title: null }, liveRecord)).toBe(false);
  expect(await commitOfLive(pubReal, liveRecord, committed(staleCommit)())).toBe("c0");
  expect(await commitOfLive(pubReal, liveRecord, committed(withPrerender("const a=2;"))())).toBeNull();
  expect(await holds(pubReal, { html: liveHtml, title: null }, liveRecord)).toBe(true);
});

test("publish carries the exporter-3 prerender wrapper as prerender.html; an older record without it still holds", async () => {
  const html = withPrerender("const a=1;");
  const files = await pubReal.extractFiles(html);
  const pre = files.find((f: any) => f.id === "prerender.html");
  expect([pre.mime, pre.encoding, new TextDecoder().decode(pre.bytes)]).toEqual(["text/html", "text", PRERENDER.trimEnd()]);
  const { pds, pub, file } = rig(html);
  const res = await publishNotebook(pub as any, file, decl, opts(), session);
  expect(res.status).toBe("published");
  const rec = pds.get("com.lopecode.bundle", RKEY)!;
  const entry = rec.value.files.find((f: any) => f.id === "prerender.html");
  expect([entry.encoding, !!entry.blob.ref.$link]).toEqual(["text", true]);
  const files2 = await priorFiles(html);
  const legacy = { title: "Test Bundle", description: "a test bundle", files: files2.filter((f: any) => f.id !== "prerender.html") };
  expect(await holds(pubReal, { html, title: null }, legacy)).toBe(true);
  expect(await holds(pubReal, { html, title: null }, { ...legacy, files: files2 })).toBe(true);
  expect(await holds(pubReal, { html: withPrerender("const a=2;"), title: null }, { ...legacy, files: files2 })).toBe(false);
});

test("CI extracts an SVG prerender snapshot as the browser serialises it, and keeps its legacy linkedom cid matching", async () => {
  const html = withPrerender("const a=1;", PRERENDER_SVG);
  const files = await pubReal.extractFiles(html);
  const pre = files.find((f: any) => f.id === "prerender.html");
  const browserDoc = new (new Window().DOMParser)().parseFromString(html, "text/html");
  const browser = ["#lope-prerender-style", "#lope-prerender", "#lope-prerender-cleanup"].map((s) => browserDoc.querySelector(s)!.outerHTML).join("\n");
  const legacyDoc = new LinkedomDOMParser().parseFromString(html, "text/html");
  const legacyBody = ["#lope-prerender-style", "#lope-prerender", "#lope-prerender-cleanup"].map((s) => legacyDoc.querySelector(s)!.outerHTML).join("\n");
  expect(new TextDecoder().decode(pre.bytes)).toBe(browser);
  expect(browser).toContain('<path d="M0 0L10 10"></path>');
  expect(legacyBody).toContain('<path d="M0 0L10 10" />');
  const browserCid = await pubReal.utils.computeCid(new TextEncoder().encode(browser));
  const legacyCid = await pubReal.utils.computeCid(new TextEncoder().encode(legacyBody));
  expect(pre.cid).toBe(browserCid);
  expect(legacyCid).not.toBe(browserCid);

  const good = { title: "Test Bundle", description: "a test bundle", files: await priorFiles(html) };
  const swap = (cid: string) => ({
    ...good,
    files: good.files.map((f: any) => f.id === "prerender.html" ? { ...f, blob: { ...f.blob, ref: { $link: cid } } } : f),
  });
  expect(await holds(pubReal, { html, title: null }, good)).toBe(true);
  expect(await holds(pubReal, { html, title: null }, swap(legacyCid))).toBe(true);
  expect(await holds(pubReal, { html, title: null }, swap("bafkreinotsaprerender"))).toBe(false);

  // A snapshot whose SVG holds a <style> still yields every block: the wrapper is sliced from the source, not parsed.
  const styled = withPrerender("const a=1;", PRERENDER_SVG_STYLE);
  const styledFiles = await pubReal.extractFiles(styled);
  expect(styledFiles.map((f: any) => f.id)).toEqual(["@t/a", "bootconf.json", "prerender.html"]);
  expect(new TextDecoder().decode(styledFiles.find((f: any) => f.id === "prerender.html").bytes)).toBe(PRERENDER_SVG_STYLE.trimEnd());
});
