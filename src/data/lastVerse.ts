// src/data/lastVerse.ts — a chapter's last verse number, which is not the index's count of its verses (mw-u2w5klk.544, .550, .567). public/data/index.json's `verses` hold how many verses a chapter has; a chapter
// whose Hebrew leaves a verse out inside its run has a last verse number above that count. Read the end of a chapter through lastVerseOf and hasVerse, never as `verses[chapter - 1]`.
import { CANON_INDEX } from './bookIndex';

/**
 * The verses a Lampas chapter lacks inside its run, by book and chapter: Nehemiah 7 has no 7:68, so its 72 verses end at 7:73, the priests and Levites dwelling in their cities.
 * Only a book whose Hebrew leaves a verse out is here; npm run data:build's chapters were swept for a last verse number other than the count (this was the one).
 * scripts/data/lxxChapter.ts reads this same table.
 */
export const LAMPAS_VERSES_LACKING: Readonly<Record<string, Readonly<Record<number, readonly number[]>>>> = { neh: { 7: [68] } };

/** The last verse number of a chapter: the index's count of its verses plus the verses it lacks. 0 for a chapter the index lacks. */
export function lastVerseOf(book: string, chapter: number): number {
  const count = CANON_INDEX.books.find((b) => b.code === book)?.verses[chapter - 1] ?? 0;
  return count === 0 ? 0 : count + (LAMPAS_VERSES_LACKING[book]?.[chapter]?.length ?? 0);
}

/** Whether the chapter has the verse: within its last verse number and not one it lacks. */
export function hasVerse(book: string, chapter: number, verse: number): boolean {
  return verse >= 1 && verse <= lastVerseOf(book, chapter) && !LAMPAS_VERSES_LACKING[book]?.[chapter]?.includes(verse);
}
