// src/data/takesOut.ts — whether an edit took words of his away (mw-fi2wq9i.65), so a talk must stop repeating earlier answers, which may hold them (forgetKeptAnswers). Words added, moved,
// respaced, or changed only in case or punctuation take nothing out. Pure.

const wordsOf = (text: string): string[] => text.normalize('NFC').toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter((word) => word !== '');

/** True when a word of `before` is not in `after`. */
export function takesOut(before: string, after: string): boolean {
  const kept = new Set(wordsOf(after));
  return wordsOf(before).some((word) => !kept.has(word));
}
