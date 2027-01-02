#!/usr/bin/env bun
/**
 * atproto-pull.ts — copy the live version of each published notebook into a content repository. atproto is the master
 * copy (Tom, 2026-12-19) and git the backup: a draft accepted on id.lopecode.com, or a page published from the browser,
 * is live before git has it. The other direction is atproto-publish.ts. Spec: plan/specs/accept-draft-on-atproto.html, R8 to R11.
 *
 *   bun tools/atproto-pull.ts --repo-root <dir> --publisher <atproto.html> [--file <notebook.html>] [--kept <cids.json>] [--message <file>] [--dry-run]
 *
 * It reads public records and needs no credential. It writes the notebooks and their sidecars, and commits nothing.
 *
 * Each notebook whose sidecar has publish.atproto.auto (or the one of --file) is one of:
 *   level    the file is the live bundle, or a commit of it is (git is ahead and the publish job has work to do) and it was
 *            not put back on the web after a newer commit, or publish.atproto.base names the live bundle (it was brought in by hand)
 *   absent   no live bundle: never published
 *   pulled   the file is a version that was live before: the live one is written over it, also when an older commit holds
 *            the live one and it was put back on the web (`whereLive` of atproto-publish.ts)
 *   held     the live version is in no commit or was put back, and the file holds something that was never live; or it is in
 *            no commit, and git went back from a later version to the one it holds; or it looks put back, and is the first
 *            publish of a commit that git reverted before it was live. Nothing is written, and the exit code is 1.
 *            Merge the two by hand, then set publish.atproto.base.
 *
 * A pull writes the blocks, the title, the description and the cover that the live record changed, and the sidecar's
 * module hashes. publish.atproto.base and prerenderOf leave the sidecar: both speak of the file before. Every other byte stays, so a change made in git outside the blocks (the page's <head>, the bootloader)
 * is kept. The new text is read back as the publish job reads it, and is written only when that job would find no change.
 *   title        to publish.atproto.title when the sidecar declares one, else to <title>
 *   description  to <meta name="description"> and og:description
 *   cover        og:image (or publish.atproto.cover) becomes the address of the blob on the author's PDS. The image
 *                file beside the notebook is left as it is. An og:image changed in git is replaced when the live
 *                cover changed too: the two cannot be compared.
 * A cover changed alone, or a description where the file has none, is not noticed, as in the publish job: it is copied
 * with the next change of a block or the title.
 *
 * A live `prerender.html` replaces the page's wrapper, or is inserted after `<body>`, unless it is the legacy linkedom
 * serialisation of the page's own snapshot: then the page's bytes stay. Not done: the sidecar's dependsOn
 * stays as it was.
 * A live title or description with spaces at its ends, or a description over 2000 characters, fails at each run until it
 * is corrected: the publish job trims and cuts what it reads, so the two can never agree.
 * The order of the blocks is not a difference, as in the publish job: kept blocks stay where they are.
 *
 * --kept names a JSON object, what the last finished run saw: a bundle's URI to its cid, and the same URI in
 * com.lopecode.bundle.version to the key of its newest kept version ("" for none). A notebook is not looked at when both are
 * as kept. The cid alone does not do: a version accepted again can have the cid it had before, and each accept keeps the
 * version it replaces under a new key. The step "Is a live version new?" of atproto-pull.yml asks the same, so a change of
 * these entries is a change there. The keys of a bundle named "nb--x" can hide those of "nb": name none so.
 * The file is written again at the end: a notebook held, or one that failed, is left out, so the
 * next run looks at it again; a bundle no notebook here declares has no entry for its kept versions, and the value
 * "undeclared <cid>", so that a notebook that declares it later is looked at at its next change.
 * Written before anything is committed: save it only once the commit is pushed.
 * --message names a file for the commit message, with the live cid of each notebook pulled. Not written when there is none.
 *
 * Exit codes: 0 done · 1 a notebook is held, or failed
 */

import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { basename, dirname, join, resolve } from "node:path";
import { loadPublisher, assertNoDuplicateTargets, readCard, gitVersions, holds, legacyPrerenderCid, commitOfLive, withoutPrerender, keptVersions, refusal, type Decl, type Version } from "./atproto-publish.ts";
import { blocks as blocksOf, blockSpans, insideABlock } from "./lib/notebook-blocks.ts";
import { blocksIn, cmdSpecSync } from "./lope-sync.ts";

const BUNDLE = "com.lopecode.bundle", VERSION = "com.lopecode.bundle.version";

type Live = { uri: string; cid: string; value: any };
type Target = { html: string; decl: Decl };
type Want = { id: string; mime: string; encoding: string; text: string | null }; // text null: the notebook's block is the live one
export type Pulled = { notebook: string; status: "level" | "absent" | "pulled" | "held" | "failed"; cid?: string; why?: string; changed?: string[]; added?: string[]; removed?: string[]; head?: string[] };

export const uriOf = (d: Decl) => `at://${d.did}/${BUNDLE}/${d.rkey}`;
const versionsOf = (bundleUri: string) => bundleUri.replace(`/${BUNDLE}/`, `/${VERSION}/`);
const cidOfBlob = (b: any): string | null => b?.ref?.$link ?? null;

// ------------------------------------------------------------------ text

const attr = (s: string) => s.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
const opener = (id: string, mime: string, encoding: string) =>
  `<script id="${attr(id)}" \n  type="text/plain"\n  data-mime="${attr(mime)}"${encoding === "text" ? "" : `\n  data-encoding="${attr(encoding)}"`}\n>`;

/** The notebook with each wanted block in it. A changed block keeps its opening tag unless its mime or encoding moved;
 *  a new one goes after the block before it in `want`; one that is not wanted is cut. */
export function writeBlocks(html: string, want: Want[]) {
  const have = blocksOf(html).filter((b) => /\sdata-mime=/.test(b.attrs));
  const byId = new Map(want.map((w) => [w.id, w])), had = new Set(have.map((b) => b.id));
  for (const [name, list] of [["notebook", have], ["live bundle", want]] as const)
    if (new Set(list.map((b) => b.id)).size !== list.length) throw new Error(`the ${name} has two blocks of one id`);
  if (!want.some((w) => had.has(w.id))) throw new Error("the live bundle and the notebook have no block in common");

  const fresh = (w: Want) => opener(w.id, w.mime, w.encoding) + w.text + "</script>\n";
  const before: Want[] = [], after = new Map<string, Want[]>();
  let last: string | null = null;
  for (const w of want) {
    if (had.has(w.id)) last = w.id;
    else if (last === null) before.push(w);
    else after.set(last, [...(after.get(last) ?? []), w]);
  }

  let out = "", at = 0, first = true;
  const done = { changed: [] as string[], added: want.filter((w) => !had.has(w.id)).map((w) => w.id), removed: [] as string[] };
  for (const b of have) {
    out += html.slice(at, b.start);
    at = b.end;
    const w = byId.get(b.id);
    if (!w) {
      done.removed.push(b.id);
      if (html[at] === "\n") at++;
      continue;
    }
    if (first) { out += before.map(fresh).join(""); first = false; }
    const old = html.slice(b.start, b.end);
    if (w.text === null) out += old;
    else {
      const tag = old.slice(0, old.indexOf(">") + 1);
      const mime = /data-mime="([^"]*)"/.exec(b.attrs)?.[1], encoding = /data-encoding="([^"]*)"/.exec(b.attrs)?.[1] ?? "text";
      out += (mime === attr(w.mime) && encoding === w.encoding ? tag : opener(w.id, w.mime, w.encoding)) + w.text + "</script>";
      done.changed.push(b.id);
    }
    const next = after.get(b.id);
    if (next) {
      if (html[at] === "\n") at++;
      out += "\n" + next.map(fresh).join("");
    }
  }
  return { html: out + html.slice(at), ...done };
}

/** The notebook with its exporter-3 prerender wrapper replaced, or inserted after <body> when it has none. */
export function writePrerender(html: string, wrapper: string) {
  const startTag = '<style id="lope-prerender-style">';
  let at = -1;
  for (let i = html.indexOf(startTag); i >= 0; i = html.indexOf(startTag, i + 1)) {
    if (!insideABlock(html, i)) { at = i; break; }
  }
  if (at < 0) {
    let body: RegExpExecArray | null = null;
    for (const re = /<body[^>]*>/g; ;) {
      const m = re.exec(html);
      if (!m) break;
      if (!insideABlock(html, m.index)) { body = m; break; }
    }
    if (!body) throw new Error("the notebook has no <body> for the prerender");
    const insert = body.index + body[0].length, tail = html.slice(insert);
    return html.slice(0, insert) + "\n" + wrapper + (tail.startsWith("\n") ? "" : "\n") + tail;
  }
  const cleanup = blockSpans(html).find((s) => s.id === "lope-prerender-cleanup" && s.start > at);
  if (!cleanup) throw new Error("the notebook's prerender has no cleanup script");
  return html.slice(0, at) + wrapper + html.slice(cleanup.end);
}

type Head = { title?: string; description?: string | null; cover?: string | null };

/** The notebook with the given values in its <head>; a value left out is not touched, and null removes its tags. */
export async function writeHead(html: string, { title, description, cover }: Head): Promise<string> {
  const metas: [string, string, string | null | undefined][] = [
    ["name", "description", description], ["property", "og:description", description],
    ["property", "og:title", title], ["property", "og:image", cover],
  ];
  const found = new Set<string>();
  let rewriter = new HTMLRewriter();
  if (title !== undefined) rewriter = rewriter.on("head > title", { element: (el) => void el.setInnerContent(title) });
  for (const [key, name, value] of metas) {
    if (value === undefined) continue;
    rewriter = rewriter.on(`head > meta[${key}="${name}"]`, {
      element(el) {
        if (value === null || found.has(name)) return void el.remove();
        found.add(name);
        el.setAttribute("content", value.replaceAll("&", "&amp;").replaceAll("<", "&lt;"));
      },
    });
  }
  // The sizes are of the cover before.
  if (cover !== undefined) for (const side of ["width", "height"])
    rewriter = rewriter.on(`head > meta[property="og:image:${side}"]`, { element: (el) => void el.remove() });
  return rewriter.on("head", {
    element(el) {
      el.onEndTag((end) => {
        for (const [key, name, value] of metas)
          if (typeof value === "string" && name !== "og:title" && !found.has(name)) end.before(`  <meta ${key}="${name}" content="${attr(value)}">\n`, { html: true });
      });
    },
  }).transform(new Response(html)).text();
}

// --------------------------------------------------------------- records

/** Every bundle record of a repository, by URI. */
export async function listBundles(pds: string, did: string): Promise<Map<string, Live>> {
  const all = new Map<string, Live>();
  let cursor = "";
  do {
    const q = new URLSearchParams({ repo: did, collection: BUNDLE, limit: "100", ...(cursor ? { cursor } : {}) });
    const r = await fetch(`${pds}/xrpc/com.atproto.repo.listRecords?${q}`);
    if (!r.ok) throw new Error(`listRecords ${BUNDLE} of ${did} → ${r.status}`);
    const page: any = await r.json();
    for (const rec of page.records) all.set(rec.uri, rec);
    cursor = page.cursor ?? "";
  } while (cursor);
  return all;
}

/** The key of the newest kept version of a bundle, "" when it has none. Keys are listed from the last, and "~" is after every other character of one. */
async function newestVersion(pds: string, did: string, rkey: string): Promise<string> {
  const r = await fetch(`${pds}/xrpc/com.atproto.repo.listRecords?${new URLSearchParams({ repo: did, collection: VERSION, limit: "1", cursor: `${rkey}--~` })}`);
  if (!r.ok) throw new Error(`listRecords ${VERSION} of ${did} → ${r.status}`);
  const key = ((await r.json()) as any).records[0]?.uri.split("/").pop() ?? "";
  return key.startsWith(`${rkey}--`) ? key : "";
}

/** The live bundles of a repository, and the newest kept version of each of `rkeys`, both by the bundle's URI. The kept versions are read
 *  first: an accept between the two reads then has a key newer than the one kept, and the next run sees it. */
export async function readLive(pds: string, did: string, rkeys: string[]) {
  const newest = new Map(await Promise.all(rkeys.map(async (rkey) => [uriOf({ did, rkey } as Decl), await newestVersion(pds, did, rkey)] as const)));
  return { newest, live: await listBundles(pds, did) };
}

async function blobBytes(pub: any, pds: string, did: string, cid: string): Promise<Uint8Array> {
  const r = await fetch(`${pds}/xrpc/com.atproto.sync.getBlob?${new URLSearchParams({ did, cid })}`);
  if (!r.ok) throw new Error(`getBlob ${cid} → ${r.status}`);
  const bytes = new Uint8Array(await r.arrayBuffer());
  if ((await pub.utils.computeCid(bytes)) !== cid) throw new Error(`the blob ${cid} has other bytes`);
  return bytes;
}

// ------------------------------------------------------------------ pull

// A commit reverted before the publish job had put it live looks like a put-back: the revert is older than the live version.
// Two things tell it apart: the live version is no kept one, and the file's version is in a commit older than the live one's.
async function revertedBeforeLive(pub: any, live: any, commit: string, file: any, snapshots: any[], versions: Iterable<Version>) {
  const cids = (r: any) => JSON.stringify([r.title, withoutPrerender(r).files.map((f: any) => [f.id, cidOfBlob(f.blob)]).sort()]);
  if (snapshots.some((s) => cids(s.value.record) === cids(live))) return false;
  const older = function* () {
    let past = false;
    for (const v of versions) { if (past) yield v; past ||= v.commit === commit; }
  };
  return !!(await commitOfLive(pub, file, older()));
}

// The base is a version whose blocks, title and description are the file's, compared without prerender.html; a live
// version whose wrapper alone differs from git is "level" through whereLive, so it is not pulled back.
export async function pullNotebook(
  pub: any, pds: string, { html: path, decl }: Target, live: Live | undefined, dryRun = false,
  versions: (htmlPath: string) => Iterable<Version> = gitVersions,
  specSync: (htmlPath: string) => void = syncSpec,
): Promise<Pulled> {
  const notebook = basename(path);
  if (!live) return { notebook, status: "absent" };
  const cid = live.cid, text = readFileSync(path, "utf8"), mine = { html: text, title: decl.title ?? null };
  const level: Pulled = { notebook, status: "level", cid };
  if (cid === decl.base || (await holds(pub, mine, live.value))) return level;
  let read: Promise<any[]> | undefined;
  const kept = () => (read ??= keptVersions(pub, pds, decl.did, decl.rkey));
  const { commit, over, why: refused } = await refusal(pub, path, decl.rkey, live, versions(path), kept);
  if (!refused) return level;

  const snapshots = await kept();
  const now = live.value;
  const local = new Map<string, any>((await pub.extractFiles(text)).map((f: any) => [f.id, f]));
  let legacyPre: Promise<string | null> | null = null;
  const legacyPreCid = () => (legacyPre ??= legacyPrerenderCid(pub, text, [...local.values()]));
  // holds() compares neither, and a change of one in git must not be written over.
  const sameKinds = (record: any) => record.files.every((f: any) => {
    const l = local.get(f.id);
    return l && l.mime === f.blob.mimeType && l.encoding === (f.encoding || "text");
  });
  // The oldest match is the base: a later one may differ by a cover the file never had.
  const matches: any[] = [];
  let why = "the file holds changes that were never live", later = false;
  for (const s of snapshots) {
    const record = s.value.record, base = withoutPrerender(record);
    if ((await holds(pub, mine, base)) && sameKinds(base)) {
      if (later) { why = "git went back from a version that was live later than the one the file holds"; break; }
      matches.push(record);
    } else if (!over && !later && !matches.length) later = !!(await commitOfLive(pub, record, versions(path)));
  }
  if (over && matches.length && (await revertedBeforeLive(pub, live.value, commit!, matches[0], snapshots, versions(path))))
    return { notebook, status: "held", cid, why: `git went back from the live com.lopecode.bundle/${decl.rkey} (${cid}), which is in commit ${commit!.slice(0, 9)} and was never live before. ` +
      `To publish what git holds, set publish.atproto.base to "${cid}" in the sidecar; to keep the live version, put that commit's notebook back in git.` };
  if (!matches.length) return { notebook, status: "held", cid, why: `${why}, and ${refused}` };
  const was = matches.at(-1);

  const want: Want[] = await Promise.all(now.files.map(async (f: any): Promise<Want> => {
    const encoding = f.encoding || "text", mime = f.blob.mimeType, blob = cidOfBlob(f.blob)!, l = local.get(f.id);
    if (l && l.cid === blob && l.mime === mime && l.encoding === encoding) return { id: f.id, mime, encoding, text: null };
    // A live prerender.html serialised by CI's old linkedom parser is the same snapshot as the page's: keep the page's bytes.
    if (f.id === "prerender.html" && l && l.mime === mime && l.encoding === encoding && (await legacyPreCid()) === blob)
      return { id: f.id, mime, encoding, text: null };
    const bytes = await blobBytes(pub, pds, decl.did, blob);
    const body = encoding === "base64" ? Buffer.from(bytes).toString("base64") : new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
    if (f.id === "prerender.html") return { id: f.id, mime, encoding, text: body };
    if (/<\/script/i.test(body)) throw new Error(`the live file ${f.id} holds a closing script tag and cannot be a block`);
    // An HTML parser ends such a script only at a second closing tag, and takes the blocks after it.
    if (/<!--[\s\S]*<script/i.test(body.slice(body.lastIndexOf("-->") + 1))) throw new Error(`the live file ${f.id} opens a script inside a comment it does not close, and cannot be a block`);
    return { id: f.id, mime, encoding, text: body };
  }));
  const blocksWant = want.filter((w) => w.id !== "prerender.html");
  const { html: blocksHtml, ...counts } = writeBlocks(text, blocksWant);
  let swapped = blocksHtml;
  const pre = want.find((w) => w.id === "prerender.html");
  if (pre && pre.text !== null) {
    swapped = writePrerender(swapped, pre.text);
    (local.has("prerender.html") ? counts.changed : counts.added).push("prerender.html");
  }

  const sidecarPath = path.replace(/\.html$/, ".json"), sidecar = JSON.parse(readFileSync(sidecarPath, "utf8")), at = sidecar.publish.atproto;
  const head: Head = {}, moved: string[] = [];
  const stale = "base" in at || "prerenderOf" in at; // both speak of the file before
  delete at.base;
  delete at.prerenderOf;
  if (now.title !== was.title) {
    moved.push("title");
    if (at.title) at.title = now.title; else head.title = now.title;
    if ("title" in sidecar) sidecar.title = now.title;
  }
  if ((now.description || null) !== readCard(pub, text).description) { moved.push("description"); head.description = now.description || null; }
  const cover = cidOfBlob(now.coverImage);
  if (cover !== cidOfBlob(was.coverImage)) {
    moved.push("cover");
    const url = cover && `${pds}/xrpc/com.atproto.sync.getBlob?did=${decl.did}&cid=${cover}`;
    if (at.cover && url) at.cover = url; else { delete at.cover; head.cover = url; }
  }
  const next = Object.keys(head).length ? await writeHead(swapped, head) : swapped;

  // As the publish job reads it: the same blocks, title and description, or nothing is written.
  const card = readCard(pub, next);
  if (!(await holds(pub, { html: next, title: at.title ?? null }, now)) || (head.description && card.description !== now.description) || (head.title && card.title !== now.title))
    throw new Error("the text written is not the live bundle when it is read back; nothing was written");
  if (!dryRun) {
    const sidecarWas = readFileSync(sidecarPath, "utf8");
    try {
      writeFileSync(path, next);
      if (moved.length || stale) writeFileSync(sidecarPath, JSON.stringify(sidecar, null, 2) + "\n");
      specSync(path);
    } catch (e) {
      writeFileSync(path, text);
      writeFileSync(sidecarPath, sidecarWas);
      throw e;
    }
  }
  return { notebook, status: "pulled", cid, ...counts, head: moved };
}

// The sidecar's hashes, with the lope CLI of `lopecode` for a module the sidecar does not list yet. spec-sync answers 1
// both when it changed a file and when it could not, and its check does not count a module the sidecar lacks.
let lopecode = "";
function syncSpec(path: string) {
  const ls = (html: string) => {
    execFileSync("bun", [join(lopecode, "cli/build.mjs")], { stdio: ["ignore", "ignore", "pipe"] });
    const spec = JSON.parse(execFileSync("bun", [join(lopecode, "cli/bin/lope.mjs"), "ls", html, "--spec"], { encoding: "utf8", maxBuffer: 1 << 29, stdio: ["ignore", "pipe", "pipe"] }));
    return spec?.modules ? spec : null;
  };
  const quiet = console.log;
  console.log = () => {};
  try {
    cmdSpecSync([path], false, false, ls);
    const listed = JSON.parse(readFileSync(path.replace(/\.html$/, ".json"), "utf8")).modules ?? {};
    const lacks = [...blocksIn(readFileSync(path, "utf8")).keys()].filter((m) => m.startsWith("@tomlarkworthy/") && !(m in listed));
    if (lacks.length || cmdSpecSync([path], true) !== 0) throw new Error("its sidecar cannot be brought in step (lope-sync.ts spec-sync); nothing was written");
  } finally { console.log = quiet; }
}

// ------------------------------------------------------------------ main

/** The armed notebooks, and the sidecars that cannot be read, which stop no other notebook. */
export function declared(root: string): { targets: Target[]; bad: Pulled[] } {
  const dir = join(root, "notebooks"), targets: Target[] = [], bad: Pulled[] = [];
  for (const f of readdirSync(dir).filter((f) => f.endsWith(".json")).sort()) {
    const html = join(dir, f.replace(/\.json$/, ".html"));
    if (!existsSync(html)) continue;
    try {
      const decl = JSON.parse(readFileSync(join(dir, f), "utf8")).publish?.atproto;
      if (decl?.auto !== true) continue;
      if (!decl.did || !decl.rkey) throw new Error("publish.atproto has no did or no rkey");
      targets.push({ html, decl });
    } catch (e: any) { bad.push({ notebook: basename(html), status: "failed", why: `${f}: ${e.message}` }); }
  }
  return { targets, bad };
}

/** The notebooks whose live cid, or newest kept version, is not the one the last finished run kept. */
export const toPull = (targets: Target[], live: Map<string, Live>, newest: Map<string, string>, kept: Record<string, string>) =>
  targets.filter(({ decl }) => {
    const uri = uriOf(decl);
    return !live.has(uri) || live.get(uri)!.cid !== kept[uri] || newest.get(uri) !== kept[versionsOf(uri)];
  });

/** What the next run compares with. With a sidecar unread, a bundle that looks undeclared may be its own: it stays as it was kept. */
export function keep(targets: Target[], live: Map<string, Live>, newest: Map<string, string>, kept: Record<string, string>, results: Map<string, Pulled>, unread = false) {
  const names = new Set(targets.map((t) => uriOf(t.decl))), out: Record<string, string> = {};
  const asKept = (uri: string) => { for (const k of [uri, versionsOf(uri)]) if (k in kept) out[k] = kept[k]; };
  for (const [uri, { cid }] of live) {
    const r = results.get(uri);
    if (!names.has(uri)) { if (!unread) out[uri] = `undeclared ${cid}`; else asKept(uri); }
    else if (!r) asKept(uri);
    else if (r.status === "level" || r.status === "pulled") { out[uri] = cid; out[versionsOf(uri)] = newest.get(uri)!; }
  }
  return out;
}

const USAGE = "usage: bun tools/atproto-pull.ts --repo-root <dir> --publisher <atproto.html> [--file <notebook.html>] [--kept <cids.json>] [--message <file>] [--dry-run]";

if (import.meta.main) {
  const o: Record<string, string> = {};
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--dry-run") o.dryRun = "1";
    else if (["--repo-root", "--publisher", "--file", "--kept", "--message"].includes(argv[i]) && argv[i + 1]) o[argv[i].slice(2)] = argv[++i];
    else { console.error(`atproto-pull: ${argv[i]}\n${USAGE}`); process.exit(1); }
  }
  if (!o["repo-root"] || !o.publisher || (o.file && o.kept)) { console.error(USAGE); process.exit(1); }
  lopecode = resolve(dirname(o.publisher), "..");

  assertNoDuplicateTargets(resolve(o["repo-root"]));
  const { targets: all, bad } = declared(resolve(o["repo-root"]));
  for (const r of bad) console.error(`${r.status.padEnd(7)} ${r.why}`);
  const targets = o.file ? all.filter((t) => t.html === resolve(o.file)) : all;
  if (o.file && !targets.length) { console.error(`atproto-pull: ${o.file} has no sidecar in ${o["repo-root"]}/notebooks with publish.atproto.auto`); process.exit(1); }
  const kept: Record<string, string> = o.kept && existsSync(o.kept) ? JSON.parse(readFileSync(o.kept, "utf8")) : {};

  const pub = await loadPublisher(resolve(o.publisher));
  const live = new Map<string, Live>(), newest = new Map<string, string>(), pdsOf = new Map<string, string>();
  for (const did of new Set(targets.map((t) => t.decl.did))) {
    const { pds } = await pub.resolvePds(did);
    pdsOf.set(did, pds);
    const read = await readLive(pds, did, targets.filter((t) => t.decl.did === did).map((t) => t.decl.rkey));
    for (const [uri, rec] of read.live) live.set(uri, rec);
    for (const [uri, key] of read.newest) newest.set(uri, key);
  }

  const results = new Map<string, Pulled>();
  for (const t of toPull(targets, live, newest, kept)) {
    const uri = uriOf(t.decl);
    let r: Pulled;
    try { r = await pullNotebook(pub, pdsOf.get(t.decl.did)!, t, live.get(uri), !!o.dryRun); }
    catch (e: any) { r = { notebook: basename(t.html), status: "failed", why: e.message }; }
    results.set(uri, r);
    const what = r.status === "pulled"
      ? [["changed", r.changed!], ["added", r.added!], ["removed", r.removed!], ["head", r.head!]].filter(([, l]) => l.length).map(([n, l]) => `${n} ${(l as string[]).join(", ")}`).join(" · ")
      : r.why ?? "";
    (r.why ? console.error : console.log)(`${r.status.padEnd(7)} ${r.notebook}${r.cid ? ` ${r.cid}` : ""}${what ? `\n        ${what}` : ""}`);
  }
  console.log(`${targets.length} declared, ${results.size} looked at${o.dryRun ? ", nothing written (--dry-run)" : ""}`);

  if (!o.dryRun) {
    const pulled = [...results.entries()].filter(([, r]) => r.status === "pulled");
    if (o.message && pulled.length)
      writeFileSync(o.message, `atproto-pull: ${pulled.map(([, r]) => r.notebook.replace(/\.html$/, "")).join(", ")}\n\n${pulled.map(([uri, r]) => `${uri} ${r.cid}`).join("\n")}\n`);
    if (o.kept) writeFileSync(o.kept, JSON.stringify(keep(targets, live, newest, kept, results, bad.length > 0), null, 2) + "\n");
  }
  pub.dispose();
  process.exit([...bad, ...results.values()].some((r) => r.status === "held" || r.status === "failed") ? 1 : 0);
}
