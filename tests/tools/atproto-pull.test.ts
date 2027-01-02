// atproto is the master copy, and git follows it: what atproto-pull.ts writes must be what the publish job would leave
// alone, and what only git has must survive it. The publisher's cells are the real ones; the PDS is faked.
//
//   bun test tests/tools/atproto-pull.test.ts
import { expect, beforeAll, afterAll } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { DOMParser as LinkedomDOMParser } from "linkedom";
import { loadPublisher, publishNotebook, readDeclaration } from "../../tools/atproto-publish.ts";
import { pullNotebook, writeBlocks, writePrerender, declared, toPull, keep, uriOf, listBundles, readLive } from "../../tools/atproto-pull.ts";
import { testNeeding } from "./needs.ts";

const ATPROTO = process.env.ATPROTO_HTML || resolve(import.meta.dir, "../../lopecode/notebooks/atproto.html");
const test = testNeeding("atproto-pull.test.ts", [ATPROTO]);

const DID = "did:plc:testauthor000000000000", PDS = "https://pds.test.invalid", RKEY = "nb";
const CLOSE = "<" + "/script>";
const block = (id: string, body: string, mime = "application/javascript", extra = "") =>
  `<script id="${id}" \n  type="text/plain"\n  data-mime="${mime}"${extra}\n>${body}${CLOSE}\n`;
const page = (blocks: string, { title = "Nb", description = "about" as string | null, head = "" } = {}) =>
  `<!DOCTYPE html>\n<html><head>\n  <title>${title}</title>\n` +
  (description === null ? "" : `  <meta name="description" content="${description}">\n  <meta property="og:description" content="${description}">\n`) +
  `${head}</head><body>\n${blocks}<script id="main">boot()${CLOSE}\n</body></html>\n`;
const A = (body: string) => block("@t/a", `\n${body}\n`), B = block("@t/b", "\nconst b=1;\n");
const V1 = page(A("const a=1;") + B), V2 = page(A("const a=2;") + B), WEB = page(A("const a='web';") + B);

// The key that at-write gives a version kept at that minute, and the time of a commit made then.
const minute = (m: number) => Date.UTC(2027, 0, 1) + m * 60_000;
const keyAt = (m: number) => {
  let v = BigInt(minute(m)) * 1000n << 10n, s = "";
  for (let i = 0; i < 13; i++, v >>= 5n) s = "234567abcdefghijklmnopqrstuvwxyz"[Number(v & 31n)] + s;
  return `${RKEY}--${s}`;
};

let pub: any;
const realFetch = globalThis.fetch;
beforeAll(async () => { if (existsSync(ATPROTO)) pub = await loadPublisher(ATPROTO); });
afterAll(() => { globalThis.fetch = realFetch; pub?.dispose(); });

/** A repository whose live bundle is `live`, and was each of `before`, newest first, replaced at minutes 90, 80 and on. */
async function rig(file: string, live: string, before: (string | [string, any])[], over: { live?: any; atproto?: any; sidecar?: any; legacy?: boolean } = {}) {
  const blobs = new Map<string, Uint8Array>(), got: string[] = [];
  const record = async (html: string, more: any = {}, legacy = false) => {
    const files = await pub.extractFiles(html);
    for (const f of files) blobs.set(f.cid, f.bytes);
    if (legacy) {
      const doc = new LinkedomDOMParser().parseFromString(html, "text/html");
      const text = ["#lope-prerender-style", "#lope-prerender", "#lope-prerender-cleanup"].map((s) => doc.querySelector(s)?.outerHTML).join("\n");
      const bytes = new TextEncoder().encode(text), cid = await pub.utils.computeCid(bytes);
      blobs.set(cid, bytes);
      const i = files.findIndex((f: any) => f.id === "prerender.html");
      if (i >= 0) files[i] = { ...files[i], cid, bytes };
    }
    const card = /<title>(.*?)<\/title>/.exec(html)![1], about = /name="description" content="(.*?)"/.exec(html)?.[1];
    return { title: card, ...(about ? { description: about } : {}), createdAt: "2026-01-01T00:00:00Z", stdDocUri: `at://${DID}/site.standard.document/3mdoc`,
      files: files.map((f: any) => ({ id: f.id, encoding: f.encoding, blob: { $type: "blob", ref: { $link: f.cid }, mimeType: f.mime, size: f.size } })), ...more };
  };
  const value = await record(live, over.live, !!over.legacy);
  const versions = await Promise.all(before.map(async (h, i) => ({ uri: `at://${DID}/com.lopecode.bundle.version/${keyAt(90 - 10 * i)}`, value: { record: typeof h === "string" ? await record(h) : await record(...h) } })));
  const uri = `at://${DID}/com.lopecode.bundle/${RKEY}`, json = (b: any, status = 200) => new Response(JSON.stringify(b), { status });
  globalThis.fetch = (async (u: any) => {
    const url = new URL(String(u)), q = url.searchParams;
    if (url.pathname.endsWith("getBlob")) { got.push(q.get("cid")!); return new Response(blobs.get(q.get("cid")!)); }
    if (url.pathname.endsWith("getRecord")) return json({ uri, cid: "livecid", value });
    if (url.pathname.endsWith("listRecords")) return json({ records: q.get("collection") === "com.lopecode.bundle" ? [{ uri, cid: "livecid", value }] : versions });
    throw new Error(`fake fetch: ${u}`);
  }) as any;
  const path = join(mkdtempSync(join(tmpdir(), "atpull-")), "nb.html"), sidecar = path.replace(".html", ".json");
  writeFileSync(path, file);
  writeFileSync(sidecar, JSON.stringify({ notebook: "nb", title: "Nb", publish: { atproto: { did: DID, rkey: RKEY, auto: true, ...over.atproto } }, ...over.sidecar }, null, 2) + "\n");
  const synced: string[] = [];
  const pull = (history: (string | [string, number])[] = [file], dry = false, spec: (p: string) => void = (p) => void synced.push(p)) => {
    const { decl } = readDeclaration(sidecar);
    return pullNotebook(pub, PDS, { html: path, decl: decl! }, { uri, cid: "livecid", value }, dry,
      // A commit with no minute was made after the live version was written.
      () => history.map((h, i) => ({ commit: `c${i}`, at: minute(typeof h === "string" ? 100 : h[1]), html: typeof h === "string" ? h : h[0], title: decl!.title ?? null })), spec);
  };
  const publishes = async () => {
    const { decl } = readDeclaration(sidecar);
    const o = { dryRun: true, json: true, allowNew: false, bumpCreatedAt: false, blobCache: true };
    return (await publishNotebook({ ...pub, resolvePds: async () => ({ pds: PDS }) }, path, decl!, o, null, () => [])).status;
  };
  return { path, sidecar: () => JSON.parse(readFileSync(sidecar, "utf8")), text: () => readFileSync(path, "utf8"), pull, publishes, got, synced };
}

test("an accepted draft: the changed block is written, nothing else, and the publish job finds no change", async () => {
  const r = await rig(V1, WEB, [V1]);
  const out = await r.pull();
  expect([out.status, out.changed, out.added, out.removed, out.head]).toEqual(["pulled", ["@t/a"], [], [], []]);
  expect(r.text()).toBe(WEB);
  expect(r.got.length).toBe(1); // the blob that changed, and no other
  expect(r.synced).toEqual([r.path]);
  expect(await r.publishes()).toBe("unchanged");
});

test("a dry run writes nothing", async () => {
  const r = await rig(V1, WEB, [V1]);
  expect((await r.pull([V1], true)).status).toBe("pulled");
  expect([r.text(), r.synced]).toEqual([V1, []]);
});

test("a commit not published yet, a revert, and a bundle brought in by hand are left as they are", async () => {
  for (const [file, live, before, history, atproto] of [
    [V2, V1, [], [V2, V1], {}],             // pushed, the publish job has not run
    [V1, V2, [V1], [V1, V2, V1], {}],       // git went back to the older version
    [V1, V1, [], [], {}],                   // level, and not committed
    [V2, WEB, [V1], [V2, V1], { base: "livecid" }],
  ] as const) {
    const r = await rig(file, live, [...before], { atproto });
    expect((await r.pull([...history])).status).toBe("level");
    expect([r.text(), r.synced]).toEqual([file, []]);
  }
});

test("an older version put back on the web is pulled, also when the version before it was accepted and is in no commit", async () => {
  // git: V1, then V2. Live: V1, V2, and V1 accepted; then with WEB accepted between the two; then with V2 live and accepted twice.
  for (const before of [[V2, V1], [WEB, V2, V1], [V2, WEB, V2, V1]]) {
    const r = await rig(V2, V1, before);
    const out = await r.pull([[V2, 10], [V1, 0]]);
    expect([out.status, out.changed]).toEqual(["pulled", ["@t/a"]]);
    expect(r.text()).toBe(V1);
    expect(await r.publishes()).toBe("unchanged");
  }
});

test("an older version put back, over a file that was never live: held, with the two commits", async () => {
  const mine = page(A("const a=3;") + B);
  const r = await rig(mine, V1, [V2, V1]);
  const out = await r.pull([[mine, 95], [V2, 10], [V1, 0]]);
  expect(out.status).toBe("held");
  expect(out.why).toStartWith("the file holds changes that were never live");
  for (const word of ["livecid", "of commit c2,", "newer commit c1:"]) expect(out.why).toContain(word);
  expect(r.text()).toBe(mine);
});

test("a version put back after a later one was copied in between is pulled, not taken for git going back", async () => {
  const r = await rig(V2, V1, [WEB, V2, WEB, V1]);
  expect((await r.pull([[V2, 20], [WEB, 10], [V1, 0]])).status).toBe("pulled");
  expect(r.text()).toBe(V1);
});

test("a commit reverted before it was live is held, and the revert is not undone; put back later, it is pulled", async () => {
  const early = await rig(V1, V2, [V1]);
  const out = await early.pull([[V1, 85], [V2, 80], [V1, 0]]);
  expect(out.status).toBe("held");
  expect(out.why).toStartWith("git went back from the live");
  expect(out.why).toContain("livecid");
  expect(early.text()).toBe(V1);

  const back = await rig(V1, V2, [V1, V2, V1]); // the revert was published, and then V2 accepted
  expect((await back.pull([[V1, 75], [V2, 65], [V1, 0]])).status).toBe("pulled");
  expect(back.text()).toBe(V2);
});

test("a pull takes base and prerenderOf out of the sidecar and keeps the rest; with nothing pulled they stay", async () => {
  const atproto = { title: "Nb", base: "an-older-cid", prerenderOf: "hash" };
  for (const gone of [atproto, { title: "Nb", base: "an-older-cid" }, { title: "Nb", prerenderOf: "hash" }]) {
    const r = await rig(V1, WEB, [V1], { atproto: gone, sidecar: { modules: { m: { hash: "h" } } } });
    expect((await r.pull()).status).toBe("pulled");
    expect(r.sidecar()).toEqual({ notebook: "nb", title: "Nb", publish: { atproto: { did: DID, rkey: RKEY, auto: true, title: "Nb" } }, modules: { m: { hash: "h" } } });
  }
  const level = await rig(V1, V1, [], { atproto });
  expect((await level.pull()).status).toBe("level");
  const dry = await rig(V1, WEB, [V1], { atproto });
  expect((await dry.pull([V1], true)).status).toBe("pulled");
  for (const r of [level, dry]) expect(r.sidecar().publish.atproto).toMatchObject(atproto);
});

test("edited in git and on atproto: untouched, named, with the live cid", async () => {
  const r = await rig(V2, WEB, [V1]);
  const out = await r.pull([V2, V1]);
  expect([out.status, out.notebook]).toEqual(["held", "nb.html"]);
  expect(out.why).toContain("livecid");
  expect(out.why).toStartWith("the file holds changes that were never live");
  expect(r.text()).toBe(V2);
});

test("the file may be any version that was live, not only the last", async () => {
  const r = await rig(V1, WEB, [V2, V1]);
  expect((await r.pull()).status).toBe("pulled");
  expect(r.text()).toBe(WEB);
});

test("git went back to an older live version before the draft was accepted: held, not undone", async () => {
  const r = await rig(V1, WEB, [V2, V1]);
  const out = await r.pull([V1, V2, V1]);
  expect(out.status).toBe("held");
  expect(out.why).toStartWith("git went back");
  expect(r.text()).toBe(V1);
});

test("a mime changed in git alone is held", async () => {
  const mine = V1.replace(B, block("@t/b", "\nconst b=1;\n", "text/plain"));
  const r = await rig(mine, WEB, [V1]);
  const out = await r.pull();
  expect(out.status).toBe("held");
  expect(out.why).toStartWith("the file holds changes that were never live");
  expect(r.text()).toBe(mine);
});

test("a cover changed alone, then a block: the pull of the block brings the cover", async () => {
  const c = (id: string) => ({ coverImage: { $type: "blob", ref: { $link: id }, mimeType: "image/jpeg", size: 3 } });
  const r = await rig(V1, WEB, [[V1, c("new")], [V1, c("old")]], { live: c("new") });
  expect((await r.pull()).head).toEqual(["cover"]);
  expect(r.text()).toContain("cid=new");
});

test("a description the file never had comes with the next change", async () => {
  const bare = page(A("const a=1;") + B, { description: null }), web = page(A("const a=3;") + B, { description: null });
  const r = await rig(bare, web, [[bare, { description: "d" }]], { live: { description: "d" } });
  expect((await r.pull()).head).toEqual(["description"]);
  expect(await r.publishes()).toBe("unchanged");
});

test("a live file that would swallow the blocks after it is refused", async () => {
  const r = await rig(V1, page(A("const a='<!--<script>';") + B), [V1]);
  await expect(r.pull()).rejects.toThrow("comment it does not close");
  expect(r.text()).toBe(V1);
});

test("a sidecar that cannot be read is named and stops no other", () => {
  const root = mkdtempSync(join(tmpdir(), "atpull-root-")), nb = join(root, "notebooks");
  mkdirSync(nb);
  for (const [name, json] of [["a", "{"], ["b", JSON.stringify({ publish: { atproto: { auto: true } } })], ["c", JSON.stringify({ publish: { atproto: { auto: true, did: DID, rkey: "c" } } })], ["d", "{}"]]) {
    writeFileSync(join(nb, `${name}.html`), V1); writeFileSync(join(nb, `${name}.json`), json);
  }
  const { targets, bad } = declared(root);
  expect([targets.map((t) => t.decl.rkey), bad.map((b) => b.notebook)]).toEqual([["c"], ["a.html", "b.html"]]);
});

test("with a sidecar unread, a bundle that looks undeclared is not settled", () => {
  const of = (cid: string) => new Map([["at://x/a", { uri: "at://x/a", cid, value: {} }]]);
  expect(keep([], of("new"), new Map(), { "at://x/a": "old" }, new Map(), true)).toEqual({ "at://x/a": "old" });
  expect(keep([], of("new"), new Map(), {}, new Map(), true)).toEqual({});
  expect(keep([], of("new"), new Map(), { "at://x/a": "old" }, new Map())).toEqual({ "at://x/a": "undeclared new" });
});

test("what git changed outside the blocks is kept", async () => {
  const mine = V1.replace("</head>", "  <link rel=\"me\" href=\"x\">\n</head>").replace("boot()", "boot(2)");
  const r = await rig(mine, WEB, [V1]);
  expect((await r.pull()).status).toBe("pulled");
  expect(r.text()).toBe(mine.replace("const a=1;", "const a='web';"));
});

test("title and description changed on the web: the HTML head, escaped, and the publish job finds no change", async () => {
  const r = await rig(V1, V1, [V1], { live: { title: 'A & <b> "c"', description: 'x < y & "z"' } });
  const out = await r.pull();
  expect([out.status, out.changed, out.head]).toEqual(["pulled", [], ["title", "description"]]);
  expect(await r.publishes()).toBe("unchanged");
  expect(r.sidecar().title).toBe('A & <b> "c"');
  expect(r.sidecar().publish.atproto.title).toBeUndefined();
});

test("a declared title is changed where it is declared; a description the head lacks is added, one the live bundle lost is removed", async () => {
  const bare = page(B, { description: null });
  const r = await rig(bare, bare, [bare], { live: { title: "New", description: "now there" }, atproto: { title: "Nb" } });
  expect((await r.pull()).status).toBe("pulled");
  expect(r.sidecar().publish.atproto.title).toBe("New");
  expect(r.text()).toContain("<title>Nb</title>");
  expect(r.text()).toContain('<meta property="og:description" content="now there">');
  expect(await r.publishes()).toBe("unchanged");

  const gone = await rig(V1, V1, [V1], { live: { description: undefined } });
  expect((await gone.pull()).status).toBe("pulled");
  expect(gone.text()).not.toContain("description");
  expect(await gone.publishes()).toBe("unchanged");
});

test("a cover changed on the web: og:image is its blob, and the sizes of the old one go", async () => {
  const html = page(A("const a=1;") + B, { head: '  <meta property="og:image" content="https://x.test/old.jpg">\n  <meta property="og:image:width" content="1200">\n' });
  const coverImage = { $type: "blob", ref: { $link: "covercid" }, mimeType: "image/jpeg", size: 3 };
  const alone = await rig(html, html, [html], { live: { coverImage } });
  expect((await alone.pull()).status).toBe("level"); // not content to the publish job either
  const r = await rig(html, html.replace("const a=1;", "const a=2;"), [html], { live: { coverImage } });
  expect((await r.pull()).head).toEqual(["cover"]);
  expect(r.text()).toContain(`content="${PDS}/xrpc/com.atproto.sync.getBlob?did=${DID}&amp;cid=covercid"`);
  expect(r.text()).not.toContain("og:image:width");
});

test("blocks added, removed and re-encoded on the web", async () => {
  const b64 = block("@t/a/x.bin", Buffer.from([0, 1, 255]).toString("base64"), "application/octet-stream", '\n  data-encoding="base64"');
  const live = page(block("first.json", "{}", "application/json") + A("const a=1;") + b64 + block("last.txt", "$& end", "text/plain"));
  const r = await rig(V1, live, [V1]);
  const out = await r.pull();
  expect([out.added, out.removed]).toEqual([["first.json", "@t/a/x.bin", "last.txt"], ["@t/b"]]);
  expect(r.text()).toBe(live);
  expect(await r.publishes()).toBe("unchanged");
});

test("a file with a closing script tag, or a sidecar that cannot follow, leaves both files as they were", async () => {
  const r = await rig(V1, WEB, [V1]);
  const was = JSON.stringify(r.sidecar());
  await expect(r.pull([V1], false, () => { throw new Error("no spec"); })).rejects.toThrow("no spec");
  expect([r.text(), JSON.stringify(r.sidecar())]).toEqual([V1, was]);

  const evil = new TextEncoder().encode(`x${CLOSE}<img>`), cid = await pub.utils.computeCid(evil);
  const s = await rig(V1, V1, [V1], { live: { files: [{ id: "@t/a", encoding: "text", blob: { ref: { $link: cid }, mimeType: "application/javascript" } }] } });
  const fake = globalThis.fetch;
  globalThis.fetch = (async (u: any) => (String(u).includes(cid) ? new Response(evil) : fake(u))) as any;
  await expect(s.pull()).rejects.toThrow("closing script tag");
  expect(s.text()).toBe(V1);
});

test("a blob with other bytes than its cid is refused", async () => {
  const r = await rig(V1, WEB, [V1]);
  const fake = globalThis.fetch;
  globalThis.fetch = (async (u: any) => (String(u).includes("getBlob") ? new Response("other") : fake(u))) as any;
  await expect(r.pull()).rejects.toThrow("other bytes");
  expect(r.text()).toBe(V1);
});

test("writePrerender inserts after body, then replaces the wrapper even under the old orientation comment", () => {
  const wrapper = (n: string) =>
    `<style id="lope-prerender-style">${n}</style>\n<div id="lope-prerender">${n}</div>\n<script id="lope-prerender-cleanup">cleanup()${CLOSE}`;
  const inserted = writePrerender(V1, wrapper("new"));
  expect(inserted).toBe(V1.replace("<body>\n", `<body>\n${wrapper("new")}\n`));
  const old = wrapper("old");
  const html = `<!DOCTYPE html>\n<!--\nevery asset is a <script type="text/plain" id="..."> block\n-->\n` +
    V1.replace("<body>\n", `<body>\n${old}\n`);
  expect(writePrerender(html, wrapper("new"))).toBe(html.replace(old, wrapper("new")));
  const phantom = page(A("const s = '<style id=\"lope-prerender-style\">';"));
  expect(writePrerender(phantom, wrapper("new"))).toBe(phantom.replace("<body>\n", `<body>\n${wrapper("new")}\n`));
});

test("two blocks of one id are refused", () => {
  expect(() => writeBlocks(page(B + B), [{ id: "@t/b", mime: "application/javascript", encoding: "text", text: null }])).toThrow("two blocks of one id");
});

test("one changed cid of 14 gives one notebook to pull, and only what is settled is kept", async () => {
  const targets = Array.from({ length: 14 }, (_, i) => ({ html: `/r/n${i}.html`, decl: { did: DID, rkey: `n${i}`, auto: true } }));
  const live = new Map(targets.map((t) => [uriOf(t.decl), { uri: uriOf(t.decl), cid: "c1", value: {} }]));
  live.set(`at://${DID}/com.lopecode.bundle/other`, { uri: "", cid: "c1", value: {} });
  const newest = new Map(targets.map((t) => [uriOf(t.decl), `${t.decl.rkey}--3a`]));
  const ran = (ts: typeof targets, held?: string) => new Map(ts.map((t) => [uriOf(t.decl), { notebook: "", status: t.decl.rkey === held ? "held" : "level" } as any]));

  const first = toPull(targets, live, newest, {});
  expect(first.length).toBe(14);
  const kept = keep(targets, live, newest, {}, ran(first));
  expect(kept[`at://${DID}/com.lopecode.bundle/other`]).toBe("undeclared c1");
  expect(toPull(targets, live, newest, kept)).toEqual([]);

  live.get(uriOf(targets[3].decl))!.cid = "c2";
  const second = toPull(targets, live, newest, kept);
  expect(second.map((t) => t.decl.rkey)).toEqual(["n3"]);
  const after = keep(targets, live, newest, kept, ran(second, "n3"));
  expect(toPull(targets, live, newest, after).map((t) => t.decl.rkey)).toEqual(["n3"]); // held: looked at again
  expect(Object.keys(after).length).toBe(27); // 13 settled, each with its kept version, and the undeclared one
});

// A, then B, then the same A accepted again: the live cid is the one kept, and the accept kept B under a new key.
test("the same cid with a newer kept version is looked at, and with the same kept version it is not", () => {
  const t: any = { html: "", decl: { did: DID, rkey: RKEY } }, uri = uriOf(t.decl), versions = `at://${DID}/com.lopecode.bundle.version/${RKEY}`;
  const live = new Map<string, any>([[uri, { uri, cid: "a", value: {} }]]), at = (key: string) => new Map([[uri, key]]);
  const level = new Map([[uri, { notebook: "nb", status: "level" } as any]]);
  for (const [was, now] of [["nb--3a", "nb--3c"], ["", "nb--3a"]]) {
    const kept = keep([t], live, at(was), {}, level);
    expect(kept).toEqual({ [uri]: "a", [versions]: was });
    expect(toPull([t], live, at(was), kept)).toEqual([]);
    expect(toPull([t], live, at(now), kept)).toEqual([t]);
    // Not looked at, or its sidecar unread: both stay as they were. Looked at: the new key. Held: neither.
    expect(keep([t], live, at(now), kept, new Map())).toEqual(kept);
    expect(keep([], live, new Map(), kept, new Map(), true)).toEqual(kept);
    expect(toPull([t], live, at(now), keep([t], live, at(now), kept, level))).toEqual([]);
    expect(keep([t], live, at(now), kept, new Map([[uri, { notebook: "nb", status: "held" } as any]]))).toEqual({});
  }
  expect(toPull([t], live, at(""), { [uri]: "a" })).toEqual([t]); // kept before there was an entry for the versions
});

test("the newest kept version is this bundle's own, an accept between the two reads is seen by the next run, and a refused read stops the run", async () => {
  // As a PDS lists: keys below the cursor, from the last.
  let keys = ["nb--3a", "nb--3b", "nba--3z", "na--3y"], accept = () => {}, status = 200;
  globalThis.fetch = (async (u: any) => {
    const q = new URL(String(u)).searchParams, collection = q.get("collection")!;
    const names = collection === "com.lopecode.bundle" ? ["nb"] : keys.filter((k) => k < q.get("cursor")!).sort().reverse().slice(0, Number(q.get("limit")));
    accept(); // after this answer is made, and before the next request
    return new Response(JSON.stringify({ records: names.map((k) => ({ uri: `at://${DID}/${collection}/${k}`, cid: "a" })) }), { status: collection === "com.lopecode.bundle" ? 200 : status });
  }) as any;
  const uri = (rkey: string) => `at://${DID}/com.lopecode.bundle/${rkey}`, t: any = { html: "", decl: { did: DID, rkey: "nb" } };
  expect([...(await readLive(PDS, DID, ["nb", "nc", "a"])).newest]).toEqual([[uri("nb"), "nb--3b"], [uri("nc"), ""], [uri("a"), ""]]);

  accept = () => { keys = [...keys, "nb--3c"]; accept = () => {}; };
  const first = await readLive(PDS, DID, ["nb"]), kept = keep([t], first.live, first.newest, {}, new Map([[uri("nb"), { notebook: "nb", status: "level" } as any]]));
  const second = await readLive(PDS, DID, ["nb"]);
  expect(toPull([t], second.live, second.newest, kept)).toEqual([t]);

  status = 503;
  await expect(readLive(PDS, DID, ["nb"])).rejects.toThrow("503");
});

test("every page of a long list is read", async () => {
  globalThis.fetch = (async (u: any) => {
    const c = new URL(String(u)).searchParams.get("cursor");
    return new Response(JSON.stringify(c ? { records: [{ uri: "b", cid: "2" }] } : { records: [{ uri: "a", cid: "1" }], cursor: "n" }));
  }) as any;
  expect([...(await listBundles(PDS, DID)).keys()]).toEqual(["a", "b"]);
});

// The publish job refreshes the wrapper in CI without committing it, so a record CI published differs from git
// only in prerender.html. The base is found without that file, so the next web edit is pulled; and a live version
// whose wrapper alone changed is "level", not pulled back over git.
const pre = (label: string) =>
  `<style id="lope-prerender-style">.x{}</style>\n<div id="lope-prerender"><p>${label}</p></div>\n<script id="lope-prerender-cleanup">cleanup()${CLOSE}\n`;
const withPre = (html: string, wrapper: string) => html.replace("<body>\n", `<body>\n${wrapper}`);

test("a web edit after CI published a refreshed wrapper is pulled onto the base without prerender.html", async () => {
  const committed = pre("committed"), refreshed = pre("refreshed");
  const file = withPre(V1, committed), live = withPre(WEB, committed);
  const r = await rig(file, live, [withPre(V1, refreshed)]);
  const out = await r.pull([file]);
  expect([out.status, out.changed, out.added, out.removed]).toEqual(["pulled", ["@t/a"], [], []]);
  expect(r.text()).toBe(live);
});

test("a live version whose prerender wrapper alone differs from git is level and not pulled", async () => {
  const file = withPre(V1, pre("committed"));
  const r = await rig(file, withPre(V1, pre("refreshed")), [file]);
  const out = await r.pull([file]);
  expect(out.status).toBe("level");
  expect([r.text(), r.synced, r.got]).toEqual([file, [], []]);
});

test("a live prerender.html in the legacy linkedom serialisation keeps the page's own wrapper bytes", async () => {
  const PRE_SVG = `<style id="lope-prerender-style">.x{}</style>\n<div id="lope-prerender"><svg><path d="M0 0"></path></svg></div>\n<script id="lope-prerender-cleanup">cleanup()${CLOSE}\n`;
  const withSvgPre = (html: string) => html.replace("<body>\n", `<body>\n${PRE_SVG}`);
  const file = withSvgPre(V2), live = withSvgPre(WEB);
  const r = await rig(file, live, [file], { legacy: true });
  const out = await r.pull([file]);
  expect([out.status, out.changed, out.added]).toEqual(["pulled", ["@t/a"], []]);
  expect(r.text()).toContain("const a='web';");
  expect(r.text()).toContain(`<svg><path d="M0 0"></path></svg>`);
  expect(r.text()).not.toContain(`<path d="M0 0" />`);
});
