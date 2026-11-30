// stage 6 (engines): the lint check's cells a page instance of the checker takes and gives, in SoundScript, so they
// have types in the checker module's record: the page injects lintAsk and lintStored and observes lintAnswer. The
// check is lint.ts's (lintAnswerOf, lintStoredOf). A value a JavaScript cell gives crosses here, at an annotated
// parameter, and is checked against the annotation (S11.4); a member's value is checked where it is made, and its
// structured clone carries that plain data to the page unchanged
export type LintAsk = { readonly seq: number; readonly epoch: number; readonly q: string };
export type LintAnswer = { readonly seq: number; readonly a: string; readonly fresh: string };
export type LintStoredRec = { readonly epoch: number; readonly modules: readonly (readonly [string, string])[] };
// the epoch of the checker's definitions: a page's edit of a checker cell redefines it in the same message
export const lintEpoch = (): number => 0;
// a request: its number, the epoch it is asked under and lintCore's question as JSON text
export const lintAsk = (): LintAsk | null => null;
// the stored entries a page gives: JSON text {epoch, modules: [[module, entries]]}; "" (no record yet) is no epoch
export const lintStored = (): string => "";
export const lintStoredRec = (lintStored: string, lintStoredOf: (s: string) => LintStoredRec): LintStoredRec => lintStoredOf(lintStored);
// the answer to a request asked under lintEpoch once the stored record of that epoch is in (choice 8)
export const lintAnswer = (lintAsk: LintAsk | null, lintEpoch: number, lintStoredRec: LintStoredRec, lintAnswerOf: (x: LintAsk) => LintAnswer): LintAnswer | null =>
  lintAsk === null || lintAsk.epoch !== lintEpoch || lintStoredRec.epoch !== lintEpoch ? null : lintAnswerOf(lintAsk);
