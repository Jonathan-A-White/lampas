// src/data/lastVerse.ts — a chapter's last verse number, which is not the index's count of its verses (mw-u2w5klk.544, .550, .567). public/data/index.json's `verses` hold how many verses a chapter has; a chapter
// whose Hebrew leaves a verse out inside its run has a last verse number above that count. Read the end of a chapter through lastVerseOf and hasVerse, never as `verses[chapter - 1]`.
import { CANON_INDEX } from './bookIndex';

/**
 * The verses a Lampas chapter lacks inside its run, by book and chapter: Nehemiah 7 has no 7:68, so its 72 verses end at 7:73, the priests and Levites dwelling in their cities.
 * The New Testament's are the verses the critical text brackets or omits: Luke 17:36, Acts 8:37, 15:34 and 24:7 (their chapter files have no such verse, so each ends one number past its count).
 * Only a chapter whose file leaves a verse out is here; tests/unit/last-verse-readers.test.ts reads every chapter file named and fails when this table is stale.
 * scripts/data/lxxChapter.ts reads this same table.
 */
export const LAMPAS_VERSES_LACKING: Readonly<Record<string, Readonly<Record<number, readonly number[]>>>> = {
  neh: { 7: [68] },
  luk: { 17: [36] },
  act: { 8: [37], 15: [34], 24: [7] },
};

/** The last verse number of a chapter whose index count is `count`: the count plus the verses it lacks. 0 for a chapter with no count. For a reader that holds the index itself (a BookIndex it was handed). */
export function lastVerseFrom(book: string, chapter: number, count: number | undefined): number {
  return !count ? 0 : count + (LAMPAS_VERSES_LACKING[book]?.[chapter]?.length ?? 0);
}

/** The last verse number of a chapter: the index's count of its verses plus the verses it lacks. 0 for a chapter the index lacks. */
export function lastVerseOf(book: string, chapter: number): number {
  return lastVerseFrom(book, chapter, CANON_INDEX.books.find((b) => b.code === book)?.verses[chapter - 1]);
}

/** Whether the chapter, whose index count is `count`, has the verse: within its last verse number and not one it lacks. */
export function hasVerseFrom(book: string, chapter: number, verse: number, count: number | undefined): boolean {
  return verse >= 1 && verse <= lastVerseFrom(book, chapter, count) && !LAMPAS_VERSES_LACKING[book]?.[chapter]?.includes(verse);
}

/** Whether the chapter has the verse: within its last verse number and not one it lacks. */
export function hasVerse(book: string, chapter: number, verse: number): boolean {
  return hasVerseFrom(book, chapter, verse, CANON_INDEX.books.find((b) => b.code === book)?.verses[chapter - 1]);
}

/** The verse numbers of a chapter whose index count is `count`, ascending: 1 to its last verse number, less the verses it lacks. */
export function verseNumbersFrom(book: string, chapter: number, count: number | undefined): number[] {
  return Array.from({ length: lastVerseFrom(book, chapter, count) }, (_, k) => k + 1).filter((n) => hasVerseFrom(book, chapter, n, count));
}
