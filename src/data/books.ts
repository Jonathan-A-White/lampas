// src/data/books.ts — the 66 books of the Bible in canon order, with the codes public/data/index.json uses (canon.ts holds the table). BOOKS is all 66; NT_BOOKS (the 27 read in Greek)
// and OT_BOOKS (the 39 read in Hebrew) are views of it. The Reader's title ('1 John 1') and the buttons at the foot of a chapter are needed before any file has loaded, so the names and the chapter
// counts are here; the picker's grid reads the counts of the New Testament from index.json through loadIndex (src/data/chapter.ts).
// tests/unit/books.test.ts holds this list equal to the index.
import { CANON, type CanonBook } from './canon';
import { CANON_INDEX } from './bookIndex';

export type Book = CanonBook;

/** All 66 books, Genesis to Revelation. */
export const BOOKS: readonly Book[] = CANON;

/** The 27 books of the New Testament, read in Greek. */
export const NT_BOOKS: readonly Book[] = BOOKS.filter((b) => b.lang === 'grc');

/** The 39 books of the Old Testament, read in Hebrew (Aramaic where the book has it). */
export const OT_BOOKS: readonly Book[] = BOOKS.filter((b) => b.lang === 'hbo');

/** The book a code names (any of the 66), or undefined for a code that is not one of them. */
export const bookOf = (code: string): Book | undefined => BOOKS.find((b) => b.code === code);

/** The book a code names when it is one of the 27 of the New Testament; undefined for the Old Testament's codes. For what still holds only the New Testament. */
export const ntBookOf = (code: string): Book | undefined => NT_BOOKS.find((b) => b.code === code);

/** The book a code names when it is one of the 39 of the Old Testament. */
export const otBookOf = (code: string): Book | undefined => OT_BOOKS.find((b) => b.code === code);

/** Whether a book is read in Hebrew: a code of the Old Testament. */
export const isHebrewBook = (code: string): boolean => otBookOf(code) !== undefined;

/** The one helper that names one psalm 'Psalm' wherever a verse or a passage is named, though the book is 'Psalms' (mw-fnvjof.17.472). It takes a bare book name ('Psalms' is 'Psalm') or a chapter title
 * ('Psalms 23' is 'Psalm 23'); any other book keeps its name. A title with no verse after it ('Psalms 23' as the Reader's title) is not run through it: that waits on mw-fnvjof.17.474. */
export const referenceName = (name: string): string => name.replace(/^Psalms(?= \d|$)/, 'Psalm');

/** 'Romans 8', '1 John 1'. */
export const titleOf = (code: string, chapter: number): string => `${bookOf(code)?.name ?? code} ${chapter}`;

/** The short names of the books, in CANON's order: the source's own of the cross-references (scripts/xrefs/refs.ts XREF_BOOKS; tests/unit/xrefs-print.test.ts holds them equal). */
export const shortBooks: readonly string[] = [
  'Gen', 'Exod', 'Lev', 'Num', 'Deut', 'Josh', 'Judg', 'Ruth', '1 Sam', '2 Sam', '1 Kgs', '2 Kgs', '1 Chr', '2 Chr', 'Ezra', 'Neh', 'Esth', 'Job', 'Ps', 'Prov',
  'Eccl', 'Song', 'Isa', 'Jer', 'Lam', 'Ezek', 'Dan', 'Hos', 'Joel', 'Amos', 'Obad', 'Jonah', 'Mic', 'Nah', 'Hab', 'Zeph', 'Hag', 'Zech', 'Mal',
  'Matt', 'Mark', 'Luke', 'John', 'Acts', 'Rom', '1 Cor', '2 Cor', 'Gal', 'Eph', 'Phil', 'Col', '1 Thess', '2 Thess', '1 Tim', '2 Tim', 'Titus', 'Phlm', 'Heb',
  'Jas', '1 Pet', '2 Pet', '1 John', '2 John', '3 John', 'Jude', 'Rev',
];

/** A chapter's title with the book's short name, for a line that has no room for the long one: '1 Thess 5' of '1 Thessalonians 5'; what follows the name is kept. */
export function shortTitleOf(code: string, title: string): string {
  const at = BOOKS.findIndex((b) => b.code === code);
  return at >= 0 && title.startsWith(BOOKS[at].name) ? `${shortBooks[at]}${title.slice(BOOKS[at].name.length)}` : title;
}

/** Whether Lampas holds the book's text: its chapters are in the data index (public/data/index.json), whatever the testament. The one check behind a reference that opens in the Reader. */
export const isHeld = (code: string): boolean => CANON_INDEX.books.some((b) => b.code === code);
