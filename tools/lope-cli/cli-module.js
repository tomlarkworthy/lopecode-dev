const _scanBlocks = function _scanBlocks(){return(
// Top-level <script id=…> blocks with their raw body. The first closing script tag after an opener ends the
// block: a block that emits script tags must escape its own closer, so phantoms inside it are skipped.
html => {
  const out = [];
  let i = 0;
  for (;;) {
    const at = html.indexOf("<script", i);
    if (at === -1) return out;
    const gt = html.indexOf(">", at);
    if (gt === -1) return out;
    const close = html.indexOf("</scr\ipt>", gt);
    const end = close === -1 ? html.length : close + "</scr\ipt>".length;
    const opener = html.slice(at, gt + 1);
    const m = /^<script\s+id="([^"]+)"/.exec(opener);
    if (m) {
      const attr = n => new RegExp(`${n}="([^"]*)"`).exec(opener)?.[1];
      out.push({ id: m[1], mime: attr("data-mime"), encoding: attr("data-encoding"), body: html.slice(gt + 1, close), start: at, end });
    }
    i = end;
  }
}
)};
const _unattr = function _unattr(){return(
s => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&")
)};
const _unbundle = function _unbundle(scanBlocks,unattr,diskDataUrl,lopeHost){return(
// A notebook written by exporter-3, as the files of an unbundled directory: [[path, string|bytes]].
// Module files hold the raw block text: exporter-3's escapeScriptTags cannot be inverted (its own
// source holds literal </scr\ipt>), and re-escaping raw text changes nothing.
html => {
  const blocks = scanBlocks(html);
  const byId = new Map(blocks.map(b => [b.id, b]));
  const conf = JSON.parse(byId.get("bootconf.json").body);
  const mains = conf.mains;
  const main = byId.get("main")?.body ?? "";
  const bootloader = JSON.parse(/const \{default: define\} = await importShim\(("[^"]*")\)/.exec(main)?.[1] ?? '"@tomlarkworthy/bootloader"');
  const FRAME = new Set(["main", "networking_script", "streaming_sentinel", "lope-prerender-cleanup", "bootconf.json"]);
  const style = [], system = [], modules = [], files = [], unowned = [];
  let bootloaderSource;
  for (const b of blocks) {
    if (FRAME.has(b.id)) continue;
    if (b.mime === "text/css") style.push(b);
    else if (b.encoding === "base64+gzip") system.push(b);
    else if (b.id === bootloader && !mains.includes(bootloader)) bootloaderSource = b.body;
    else if (b.encoding === "base64") files.push(b);
    else modules.push(b);
  }
  const moduleIds = new Set(modules.map(b => b.id));
  const out = [];
  const json = {
    title: undefined, description: undefined, image: undefined, metas: [], head: undefined,
    bootloader, mains, hash: conf.hash, headless: conf.headless,
    tick: conf.tick, tickDelayMs: conf.tickDelayMs, prerender: conf.prerender,
    style: style.map(b => b.id), system: system.map(b => b.id), files: {}, unowned
  };
  for (const b of modules) out.push([`modules/${b.id}.js`, b.body]);
  for (const b of files) {
    const cut = b.id.lastIndexOf("/");
    const owner = b.id.slice(0, cut);
    if (!moduleIds.has(owner)) { unowned.push(b.id); continue; }
    const name = decodeURIComponent(b.id.slice(cut + 1));
    json.files[`${owner}/${name}`] = b.mime;
    out.push([`files/${owner}/${name}`, lopeHost.base64Decode(b.body.trim())]);
  }
  style.forEach((b, i) => out.push([`style/${i}.css`, b.body]));
  for (const b of system) out.push([`system/${b.id}.b64`, b.body.replace(/^\n/, "").replace(/\n$/, "")]);
  if (bootloaderSource != null) out.push(["bootloader.js", bootloaderSource]);
  // the head is lopebook's template: <title>, the managed og tags, preserved metas, then head or the favicon
  const head = html.slice(html.indexOf("<head>"), html.indexOf("</head>"));
  json.title = /<title>([\s\S]*?)<\/title>/.exec(head)?.[1];
  const MANAGED = new Set(["og:title", "og:type", "viewport"]);
  let lastMeta = 0;
  for (const m of head.matchAll(/<meta (name|property)="([^"]*)" content="([^"]*)">/g)) {
    lastMeta = m.index + m[0].length;
    const [, kind, key, content] = m;
    if (MANAGED.has(key)) continue;
    if (key === "description" || key === "og:description") json.description = unattr(content);
    else if (key === "og:image") json.image = unattr(content);
    else json.metas.push({ key: unattr(key), content: unattr(content), isProperty: kind === "property" });
  }
  const tail = head.slice(lastMeta).replace(/^\n  /, "").replace(/\n$/, "");
  if (tail !== `<link rel="icon" href="${ diskDataUrl }">`) json.head = tail;
  // the prerender snapshot follows the theme <style> that opens the div and ends before the cleanup
  // script (exporter-3's book); the theme CSS is regenerated from style/, so it is not kept
  const div = html.indexOf('<div id="lope-prerender"><style>\n');
  if (conf.prerender && div !== -1) {
    const from = html.indexOf("\n</style>", div) + "\n</style>".length;
    const to = html.indexOf('</div>\n<script id="lope-prerender-cleanup">', from);
    out.push(["prerender.html", html.slice(from, to)]);
  }
  out.push(["lopecode.json", JSON.stringify(json, null, 2) + "\n"]);
  return out;
}
)};
const _bundleDir = function _bundleDir(bundle,lopeHost){return(
// The notebook for an unbundled directory, through exporter-3's bundle(): no booted notebook, no fetch.
async dir => {
  const fs = lopeHost.fs;
  const json = JSON.parse(fs.readText(`${ dir }/lopecode.json`));
  const paths = fs.list(dir);
  const specs = new Map();
  for (const p of paths.filter(p => p.startsWith("modules/") && p.endsWith(".js"))) {
    const id = p.slice("modules/".length, -".js".length);
    specs.set(id, { url: id, source: fs.readText(`${ dir }/${ p }`), fileAttachments: new Map() });
  }
  for (const [path, mime] of Object.entries(json.files)) {
    const owner = [...specs.keys()].filter(id => path.startsWith(id + "/")).sort((a, b) => b.length - a.length)[0];
    if (!owner) throw new Error(`no module owns files/${ path }`);
    specs.get(owner).fileAttachments.set(path.slice(owner.length + 1), { bytes: fs.readBytes(`${ dir }/files/${ path }`), mime });
  }
  const style = json.style.map((url, i) => [url, fs.readText(`${ dir }/style/${ i }.css`)]);
  const system = json.system.map(id => [id, fs.readText(`${ dir }/system/${ id }.b64`)]);
  const read = p => paths.includes(p) ? fs.readText(`${ dir }/${ p }`) : undefined;
  const prerenderHTML = read("prerender.html");
  return bundle({
    mains: new Map(json.mains.map(m => [m, true])),
    specs,
    system,
    bootloaderSource: read("bootloader.js"),
    options: {
      style, hash: json.hash, headless: json.headless, tick: json.tick, tickDelayMs: json.tickDelayMs,
      prerender: json.prerender, prerenderHTML, bootloader: json.bootloader,
      title: json.title, description: json.description, image: json.image, metas: json.metas, head: json.head
    }
  });
}
)};
const _main = function _main(argv,lopeHost,unbundle,bundleDir){return(
(async () => {
  const [cmd, ...rest] = argv;
  const fs = lopeHost.fs;
  if (cmd === "unbundle") {
    const [nb, dir = nb.replace(/\.html$/, "")] = rest;
    const files = unbundle(fs.readText(nb));
    for (const [p, data] of files) fs.write(`${ dir }/${ p }`, data);
    return `${ dir }: ${ files.length } files`;
  }
  if (cmd === "bundle") {
    const [dir] = rest;
    const o = rest.indexOf("-o");
    const out = o >= 0 ? rest[o + 1] : dir.replace(/\/$/, "") + ".html";
    const html = await bundleDir(dir);
    fs.write(out, html);
    return `${ out }: ${ html.length } chars`;
  }
  return "usage: lope unbundle <nb.html> [dir] | lope bundle <dir> [-o nb.html]";
})()
)};

export default function define(runtime, observer) {
  const main = runtime.module();
  const $def = (pid, name, deps, fn) => {
    main.variable(observer(name)).define(name, deps, fn).pid = pid;
  };
  main.define("module @tomlarkworthy/exporter-3", async () => runtime.module((await import("/@tomlarkworthy/exporter-3.js?v=4")).default));
  $def("_scanBlocks", "scanBlocks", [], _scanBlocks);
  $def("_unattr", "unattr", [], _unattr);
  $def("_unbundle", "unbundle", ["scanBlocks","unattr","diskDataUrl","lopeHost"], _unbundle);
  $def("_bundleDir", "bundleDir", ["bundle","lopeHost"], _bundleDir);
  $def("_main", "main", ["argv","lopeHost","unbundle","bundleDir"], _main);
  main.define("bundle", ["module @tomlarkworthy/exporter-3", "@variable"], (_, v) => v.import("bundle", _));
  main.define("diskDataUrl", ["module @tomlarkworthy/exporter-3", "@variable"], (_, v) => v.import("diskDataUrl", _));
  return main;
}
