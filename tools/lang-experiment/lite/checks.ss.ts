// The decisions of stdlib/runtime.ts's check and checkCells: the key a check is remembered by, the recency rule of
// their caches, and the stand-ins for cells that do not parse.
export type CheckOutside = { readonly name: string; readonly view?: boolean; readonly imp?: ImportedCell | null; readonly mod?: ModuleRecord | null };
export type CellText = { readonly declared: string | null; readonly lines: number; readonly parseError: string | null };
export type StoodIn = { readonly texts: readonly (number | string)[]; readonly unparsed: readonly (readonly [string, string])[] };

// the key a check is remembered by
// (an imported cell by its key, importOf)
export const checkKey = () => (source: string, tsx: boolean, outside: readonly CheckOutside[] | null): string =>
  (tsx ? "x" : "s") + (outside !== null && outside.length ? JSON.stringify(outside.map((o) => {
    const i = o.imp ?? null, m = o.mod ?? null;
    return m !== null ? { ...o, imp: i?.key ?? null, mod: m.key } : i === null ? o : { ...o, imp: i.key };
  })) : "") + "\u0000" + source;
// key set to v and moved to the end (most recently used), the oldest dropped past limit
export const lruTouch = () => <V,>(m: Map<string, V>, key: string, v: V, limit: number): Map<string, V> => {
  const out: Mut<Map<string, V>> = new Map([...m].filter(([k]) => k !== key));
  out.set(key, v);
  const first = [...out.keys()][0];
  if (out.size > limit && first !== undefined) out.delete(first);
  return out;
};
// each cell text kept (its index) or a stand-in of the same name and line count for one that does not parse; the k-th
// declaration of a name is "<name> (k)" (core.ts distinctNames)
export const standIns = () => (cells: readonly CellText[]): StoodIn => {
  const seen: Mut<Map<string, number>> = new Map();
  const texts: Mut<(number | string)[]> = [];
  const unparsed: Mut<(readonly [string, string])[]> = [];
  for (const [i, c] of cells.entries()) {
    const name = c.declared;
    const n = name !== null ? (seen.get(name) ?? 0) + 1 : 0;
    if (name !== null) seen.set(name, n);
    if (c.parseError === null) { texts.push(i); continue; }
    if (name === null) continue;
    unparsed.push([n > 1 ? `${name} (${n})` : name, c.parseError]);
    texts.push(`const ${name} = () => $ss$unparsed;` + "\n".repeat(c.lines - 1));
  }
  return { texts: texts, unparsed: unparsed };
};
