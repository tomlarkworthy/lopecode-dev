#!/usr/bin/env bun
/**
 * atproto-publish-modules.ts — publish modules of lopecode's modules/ as `com.lopecode.module` records.
 *
 *   bun tools/atproto-publish-modules.ts --publisher <atproto.html> --modules <dir> --did <did> [--dry-run] (--all | --changed <paths.txt> | <@user/name>…)
 *
 * --changed takes the module ids from paths such as modules/@user/name.js or modules/@user/name/file. The line `modules` is all of them.
 *
 * For each module the newest record of it in the repository of --did is read first:
 *   the same text and files             nothing is written
 *   an earlier version (the .json's)    a new record, with that one as prev
 *   anything else                       it was published from somewhere else: refused (exit 1), the others go on
 * With no record there, prev is the newest record in another repository of at-module's list when its text is one we know.
 * An import that is in modules/ and not yet published is published with it, before it. Other imports are pinned to their newest
 * record; one that nobody has published is named with no ref. The writer is at-module's publishModules.
 *
 * Credentials (not needed for --dry-run): ATPROTO_IDENTIFIER, ATPROTO_APP_PASSWORD
 */
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { loadPublisher } from "./atproto-publish.ts";
import { extractModuleContent } from "./channel/sync-module.ts";
import { importNotebookModule } from "./notebook-import.ts";

const md5 = (b: string | Uint8Array) => createHash("md5").update(b).digest("hex");
const textHash = (b: Uint8Array) => md5(Buffer.from(b).toString("utf8").trim()); // the hash in a module's .json

type Spec = { hash: string; versions: string[]; dependsOn?: string[]; state?: string[]; files?: Record<string, { mime: string; hash: string; was?: string[] }> };
type Rec = { uri: string; cid: string; value: any };

export async function loadAtModule(publisherPath: string) {
  const src = extractModuleContent(readFileSync(publisherPath, "utf8"), "@tomlarkworthy/at-module");
  if (src === null) throw new Error(`${publisherPath} has no @tomlarkworthy/at-module`);
  const p = join(mkdtempSync(join(tmpdir(), "atmod-")), "at-module.js");
  writeFileSync(p, src);
  const m = await importNotebookModule(p, { overrides: { URLSearchParams } });
  const names = ["publishModules", "listRecords", "getBlob", "blobCid", "repositories"] as const;
  return { ...(await m.values([...names])), dispose: m.dispose } as any;
}

export function readLibrary(dir: string) {
  const lib = new Map<string, { spec: Spec; source: Uint8Array; files: { name: string; mime: string; encoding: string; bytes: Uint8Array }[] }>();
  for (const user of readdirSync(dir).filter((d) => d.startsWith("@")))
    for (const f of readdirSync(join(dir, user)).filter((f) => f.endsWith(".json"))) {
      const id = `${user}/${f.slice(0, -5)}`, spec: Spec = JSON.parse(readFileSync(join(dir, user, f), "utf8"));
      const source = new Uint8Array(readFileSync(join(dir, `${id}.js`)));
      if (textHash(source) !== spec.hash) throw new Error(`${id}.js is not the version its .json names`);
      const files = Object.entries(spec.files ?? {}).map(([name, x]) => ({ name, mime: x.mime, encoding: "base64", bytes: new Uint8Array(readFileSync(join(dir, id, name))) }));
      lib.set(id, { spec, source, files });
    }
  return lib;
}

// What to write: modules for publishModules, the pins of their imports, and the ones refused.
export async function plan(at: any, lib: ReturnType<typeof readLibrary>, did: string, ids: string[]) {
  const others: string[] = at.repositories.filter((d: string) => d !== did);
  const newest = (records: Rec[]) => {
    const m = new Map<string, Rec>();
    for (const r of records) if (!m.has(r.value.id) || m.get(r.value.id)!.value.createdAt < r.value.createdAt) m.set(r.value.id, r);
    return m;
  };
  const own = newest(await at.listRecords(did, "com.lopecode.module"));
  const elsewhere = newest((await Promise.all(others.map((d) => at.listRecords(d, "com.lopecode.module")))).flat());
  const blob = (uri: string, ref: any) => at.getBlob(uri.split("/")[2], ref.ref.$link) as Promise<Uint8Array>;
  const known = (spec: Spec, hash: string) => hash === spec.hash || spec.versions.includes(hash);

  const modules: any[] = [], refused: { id: string; why: string }[] = [], same: string[] = [], seen = new Set<string>(), queue = [...ids];
  while (queue.length) {
    const id = queue.shift()!;
    if (seen.has(id)) continue;
    seen.add(id);
    const m = lib.get(id);
    if (!m) { refused.push({ id, why: "is not in modules/" }); continue; }
    const mine = own.get(id), spec = m.spec;
    let prev = mine, current = false;
    if (mine) {
      current = mine.value.source.ref.$link === await at.blobCid(m.source);
      let odd = !current && !known(spec, textHash(await blob(mine.uri, mine.value.source))) ? "its text" : "";
      const theirs = new Map<string, any>(mine.value.attachments.map((a: any) => [a.name, a]));
      if (theirs.size !== m.files.length) current = false;
      for (const f of m.files) {
        const a = theirs.get(f.name);
        if (a?.blob.ref.$link === await at.blobCid(f.bytes) || a && spec.state?.includes(f.name)) continue;
        current = false;
        if (a && !spec.files![f.name].was?.includes(md5(await blob(mine.uri, a.blob)))) odd ||= f.name;
      }
      if (odd) { refused.push({ id, why: `the newest record, ${mine.uri}, is a version modules/ does not know (${odd}): it was published from somewhere else. Bring what it holds into modules/ first` }); continue; }
    } else {
      const theirs = elsewhere.get(id);
      if (theirs && known(spec, textHash(await blob(theirs.uri, theirs.value.source)))) prev = theirs;
    }
    if (current) { same.push(id); continue; }
    const imports = [...new Set(spec.dependsOn ?? [])];
    modules.push({ id, source: m.source, files: m.files, imports, prev: prev && { uri: prev.uri, cid: prev.cid } });
    queue.push(...imports.filter((d) => lib.has(d)));
  }
  const pins = new Map([...elsewhere, ...own].map(([id, r]) => [id, { uri: r.uri, cid: r.cid }]));
  return { modules, pins, refused, same };
}

export const idsIn = (paths: string[], all: string[]) =>
  paths.some((p) => /^modules\/?$/.test(p)) ? all : [...new Set(paths.map((p) => /^modules\/(@[^/]+\/[^/]+?)(\.js|\.json|\/.+)$/.exec(p)?.[1]).filter(Boolean) as string[])];

async function main() {
  const argv = process.argv.slice(2);
  const die = (m: string): never => { console.error(`atproto-publish-modules: ${m}`); process.exit(1); };
  const flag = (n: string) => { const i = argv.indexOf(n); return i >= 0 ? argv.splice(i, 2)[1] : undefined; };
  const has = (n: string) => argv.includes(n) && !!argv.splice(argv.indexOf(n), 1);
  const dryRun = has("--dry-run"), everything = has("--all");
  const publisher = flag("--publisher") ?? die("--publisher <atproto.html> is required"), dir = flag("--modules") ?? die("--modules <dir> is required");
  const did = flag("--did") ?? die("--did is required"), changed = flag("--changed");
  if (argv.some((a) => a.startsWith("--"))) die(`unknown option ${argv.find((a) => a.startsWith("--"))}`);

  const lib = readLibrary(dir), all = [...lib.keys()];
  const listed = changed ? idsIn(readFileSync(changed, "utf8").split("\n").map((l) => l.trim()), all) : everything ? all : argv;
  const ids = listed.filter((id) => lib.has(id) || !changed); // a module that left modules/ keeps its records
  if (!ids.length) { console.log("no modules to publish"); return; }

  const at = await loadAtModule(resolve(publisher));
  const { modules, pins, refused, same } = await plan(at, lib, did, ids);
  for (const id of same) console.log(`no-change ${id}`);
  let failed = refused.length;
  for (const r of refused) console.error(`REFUSED ${r.id}: ${r.why}`);
  if (dryRun) for (const m of modules) console.log(`would publish ${m.id} (${m.source.length} bytes, ${m.files.length} files) prev ${m.prev?.uri ?? "none"}; imports without a record: ${m.imports.filter((d: string) => !pins.has(d) && !modules.some((x: any) => x.id === d)).join(", ") || "none"}`);
  else if (modules.length) {
    const identifier = process.env.ATPROTO_IDENTIFIER, password = process.env.ATPROTO_APP_PASSWORD;
    if (!identifier || !password) die("ATPROTO_IDENTIFIER and ATPROTO_APP_PASSWORD are required (or pass --dry-run)");
    const pub = await loadPublisher(resolve(publisher));
    const session = await pub.createAppPasswordSession({ identifier, password });
    if (session.did !== did) die(`the session is ${session.did}, not ${did}`);
    for (const r of await at.publishModules({ session, xrpc: pub.xrpc, modules, pins })) {
      if (r.error) { failed++; console.error(`FAIL ${r.id}: ${r.error}`); } else console.log(`published ${r.id} ${r.uri} ${r.cid}`);
    }
    pub.dispose();
  }
  console.log(`${modules.length} to publish, ${same.length} unchanged, ${refused.length} refused${dryRun ? " (dry run)" : `, ${failed} failed in all`}`);
  process.exit(failed ? 1 : 0);
}

if (import.meta.main) main();
