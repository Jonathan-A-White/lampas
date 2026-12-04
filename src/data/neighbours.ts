// src/data/neighbours.ts — the chapter before and the chapter after one, across books (Romans 16 is followed by 1 Corinthians 1),
// from the book order and chapter counts in books.ts, the whole canon: Malachi 4 is followed by Matthew 1, Genesis 1 has no previous and Revelation 22 no next (mw-5r3p30.63, mw-uqlxea.2).
import { BOOKS } from './books';
import { hasVerse, lastVerseOf } from './lastVerse';
import { chapterOf, type OpenChapter } from './readerChapter';

export interface Neighbours {
  previous: OpenChapter | null;
  next: OpenChapter | null;
}

/** The chapters either side of a chapter; both null for a book or a chapter that is not there. */
export function neighbours(book: string, chapter: number): Neighbours {
  const at = BOOKS.findIndex((b) => b.code === book);
  const here = BOOKS[at];
  if (!here || !Number.isInteger(chapter) || chapter < 1 || chapter > here.chapters) return { previous: null, next: null };
  let previous: OpenChapter | null = null;
  let next: OpenChapter | null = null;
  if (chapter > 1) previous = chapterOf(book, chapter - 1) ?? null;
  else if (at > 0) previous = chapterOf(BOOKS[at - 1].code, BOOKS[at - 1].chapters) ?? null;
  if (chapter < here.chapters) next = chapterOf(book, chapter + 1) ?? null;
  else if (at < BOOKS.length - 1) next = chapterOf(BOOKS[at + 1].code, 1) ?? null;
  return { previous, next };
}

/** A place in the text: a verse of a chapter of a book. */
export interface VersePlace {
  book: string;
  chapter: number;
  verse: number;
}

export interface VerseNeighbours {
  previous: VersePlace | null;
  next: VersePlace | null;
}

/** The verse before and the verse after one, across chapters and books (Romans 8:39 is followed by Romans 9:1), from the verse counts in
 * public/data/index.json held in the bundle (no fetch), through lastVerseOf: a verse a chapter lacks is passed over (Nehemiah 7:67 is followed by 7:69). Genesis 1:1 has no previous and
 * Revelation 22:21 no next (mw-5r3p30.79, mw-u2w5klk.567). */
export function verseNeighbours(book: string, chapter: number, verse: number): VerseNeighbours {
  if (!Number.isInteger(verse) || !hasVerse(book, chapter, verse)) return { previous: null, next: null };
  const { previous: lastChapter, next: nextChapter } = neighbours(book, chapter);
  let before = verse - 1;
  while (before >= 1 && !hasVerse(book, chapter, before)) before--;
  let after = verse + 1;
  while (after <= lastVerseOf(book, chapter) && !hasVerse(book, chapter, after)) after++;
  const previous: VersePlace | null =
    before >= 1
      ? { book, chapter, verse: before }
      : lastChapter
        ? { book: lastChapter.book, chapter: lastChapter.chapter, verse: lastVerseOf(lastChapter.book, lastChapter.chapter) }
        : null;
  const next: VersePlace | null = after <= lastVerseOf(book, chapter) ? { book, chapter, verse: after } : nextChapter ? { book: nextChapter.book, chapter: nextChapter.chapter, verse: 1 } : null;
  return { previous, next };
}
