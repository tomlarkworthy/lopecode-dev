// incr2: the stored memo of a built notebook, made from its page. build.ts calls pageStore when memo-store.json was
// made for another checker. It opens the page, checks every named module that holds SoundScript cells (ss_check) and
// reads each cell's entry off its compiled definition: {stamp: ss_memoStamp.memo(), modules: {name: JSON with Maps and
// Sets tagged}, counts, exports}. exports (engine-lint-2): the checker's check exports {stamp: ss_memoStamp(), text}, kept
// on the page first (ss_memoStore.keepExports), so the modules that instantiate the checker are checked against its record.
import { chromium } from "../../../../node_modules/playwright/index.mjs";

export async function pageStore(html: string): Promise<{ stamp: string; modules: Record<string, string>; counts: string[]; exports: Record<string, { stamp: string; text: string; face: string | null }> }> {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.goto("file://" + html);
    return await page.evaluate(async () => {
      const until = async (f: () => unknown) => { while (!f()) await new Promise((x) => setTimeout(x, 50)); };
      const W = window as any;
      await until(() => W.__ojs_runtime?.mains?.get("@tomlarkworthy/soundscript-spec"));
      const rt = W.__ojs_runtime, core = rt.mains.get("@tomlarkworthy/soundscript");
      const cellsOf = await core.value("ss_moduleCells"), nameOf = await core.value("ss_moduleName"), check = await core.value("ss_check"), stampOf = await core.value("ss_memoStamp");
      const store = await core.value("ss_memoStore"), ss = await core.value("soundscript"), CK = "@tomlarkworthy/soundscript-checker";
      const ENTRY = Symbol.for("soundscript.incr.entry");
      const enc = (_k: string, v: unknown) => (v instanceof Map ? { $map: [...v] } : v instanceof Set ? { $set: [...v] } : v);
      const modules: Record<string, string> = {}, counts: string[] = [], exports: Record<string, { stamp: string; text: string; face: string | null }> = {};
      // the checker first: its exports are the record its instantiators are checked against
      const all = [...new Set([...rt._variables].map((v: any) => v._module))].sort((a: any, b: any) => (nameOf(b) === CK ? 1 : 0) - (nameOf(a) === CK ? 1 : 0));
      for (const m of all) {
        const cells = cellsOf(m);
        // a module with no name of its own (ss_instance's test copies) is named anew on each load: nothing to store
        if (!cells.length || nameOf(m).startsWith("~")) continue;
        const r = check(m).result;
        // with each cell's import key and the face, as a lint worker's reply gives them (stdlib/lint.ts lintExportsPart)
        if (nameOf(m) === CK) { const { types, decls } = r.exports, keys = ss.lintKeysOf(CK, types, decls); store.keepExports(CK, { types, decls, keys, face: ss.lintFaceOf(CK, types, decls, keys) }); exports[CK] = store.exportsText(CK); }
        // the text facts are not stored (core.ojs ss_memoSave does the same)
        const got = cells.flatMap((c: any) => { const e = c.definition?.[ENTRY]; return e?.name === c.key ? [[c.key, e.entry.t ? { ...e.entry, t: null } : e.entry]] : []; });
        modules[nameOf(m)] = JSON.stringify(got, enc);
        counts.push(`${nameOf(m).replace("@tomlarkworthy/", "")} ${got.length}/${cells.length}`);
      }
      return { stamp: stampOf.memo(), modules, counts, exports };
    });
  } finally { await browser.close(); }
}
