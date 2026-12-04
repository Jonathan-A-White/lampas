// src/data/canonOrder.ts — the order the Old Testament is listed in (mw-fnvjof.17.373). Christian is CANON's own (Genesis to Malachi, as every English Bible has it); Jewish is the Tanakh's:
// Torah, Nevi'im, Ketuvim (Ta, Na, Kh: TaNaKh), the same 39 books as Lampas names and counts them (Samuel, Kings and Chronicles stay two books each; the Twelve stay twelve). Only the order of the list
// changes: a book's code, name and chapters are the same in either, and the New Testament is not touched. The choice is kept on this phone (localStorage `lampas.otOrder`, read as Choose a book opens, as
// readerChapter.ts keeps where he read) and read as Christian when nothing, or nothing readable, is kept.
// SEAMS (mw-fnvjof.17.376) are the joins of his institute's slide, where one part ends and the next begins, with a one-line note of the words that stitch them; they are marked in the Jewish order only.
import { BOOKS, bookOf, OT_BOOKS, type Book } from './books';

export type OtOrder = 'christian' | 'jewish';

/** One of the Tanakh's three parts: the heading Choose a book draws where it begins, its letter of TaNaKh and its books in order. */
export interface TanakhPart {
  id: 'torah' | 'neviim' | 'ketuvim';
  heading: string;
  /** Ta, Na or Kh */
  letter: string;
  codes: readonly string[];
}

export const TANAKH_PARTS: readonly TanakhPart[] = [
  { id: 'torah', heading: 'Torah (Law)', letter: 'Ta', codes: ['gen', 'exo', 'lev', 'num', 'deu'] },
  {
    id: 'neviim',
    heading: "Nevi'im (Prophets)",
    letter: 'Na',
    codes: ['jos', 'jdg', '1sa', '2sa', '1ki', '2ki', 'isa', 'jer', 'ezk', 'hos', 'jol', 'amo', 'oba', 'jon', 'mic', 'nam', 'hab', 'zep', 'hag', 'zec', 'mal'],
  },
  { id: 'ketuvim', heading: 'Ketuvim (Writings)', letter: 'Kh', codes: ['psa', 'pro', 'job', 'sng', 'rut', 'lam', 'ecc', 'est', 'dan', 'ezr', 'neh', '1ch', '2ch'] },
];

/** The 39 books of the Old Testament in the order asked for. */
export function otBooksInOrder(order: OtOrder): readonly Book[] {
  if (order === 'christian') return OT_BOOKS;
  return TANAKH_PARTS.flatMap((part) => part.codes.map((code) => OT_BOOKS.find((b) => b.code === code)).filter((b): b is Book => b !== undefined));
}

/** All 66 books with the Old Testament in the order asked for, then the New Testament as before. */
export function booksInOrder(order: OtOrder): readonly Book[] {
  return order === 'christian' ? BOOKS : [...otBooksInOrder(order), ...BOOKS.filter((b) => b.lang !== 'hbo')];
}

/** The part of the Tanakh a book is in, or undefined for a book of the New Testament. */
export const tanakhPartOf = (code: string): TanakhPart | undefined => TANAKH_PARTS.find((p) => p.codes.includes(code));

/** One side of a seam: a book and the chapters of it that stand at the join. */
export interface SeamSide {
  code: string;
  chapters: readonly number[];
}

/** A join of the Jewish order: the chapters that end one part and the chapters that open the next, and the one line that says what stitches them. The quotes are the English Lampas ships. */
export interface Seam {
  id: string;
  before: SeamSide;
  after: SeamSide;
  note: string;
}

export const SEAMS: readonly Seam[] = [
  {
    id: 'torah-neviim',
    before: { code: 'deu', chapters: [34] },
    after: { code: 'jos', chapters: [1] },
    note: "The Law ends at Deuteronomy 34:10 with no prophet like Moses; the Prophets open at Joshua 1:8 with the Book of the Law, to \u201Cmeditate on it day and night.\u201D",
  },
  {
    id: 'neviim-ketuvim',
    before: { code: 'mal', chapters: [4] },
    after: { code: 'psa', chapters: [1, 2] },
    note: "The Prophets end at Malachi 4:4 with \u201CRemember the law of My servant Moses\u201D; the Writings open at Psalm 1:2 with the one who meditates on His law \u201Cday and night,\u201D and Psalm 2:2 with His Anointed One.",
  },
  {
    id: 'ketuvim-new-testament',
    before: { code: '2ch', chapters: [35, 36] },
    after: { code: 'mat', chapters: [1] },
    note: 'The Writings end at 2 Chronicles 36:23 with Cyrus\u2019 \u201Cmay he go up\u201D from the exile; the New Testament opens at Matthew 1 with the son of David, the son of Abraham, carried through \u201Cthe exile to Babylon\u201D (Matthew 1:11-12, 17).',
  },
];

/** The seams a book is a side of (none for most books). */
export const seamsOfBook = (code: string): readonly Seam[] => SEAMS.filter((s) => s.before.code === code || s.after.code === code);

/** The seam a chapter stands in, on either side of the join, or undefined. */
export const seamAt = (code: string, chapter: number): Seam | undefined =>
  SEAMS.find((s) => [s.before, s.after].some((side) => side.code === code && side.chapters.includes(chapter)));

/** '2 Chronicles 35-36', 'Joshua 1': one side of a seam as a reference. */
export function seamSideName(side: SeamSide): string {
  const name = bookOf(side.code)?.name ?? side.code;
  const first = side.chapters[0];
  const last = side.chapters[side.chapters.length - 1];
  return `${name} ${first === last ? first : `${first}-${last}`}`;
}

/** What a seam's mark says to a screen reader: 'Seam: Deuteronomy 34 meets Joshua 1'. */
export const seamLabel = (seam: Seam): string => `Seam: ${seamSideName(seam.before)} meets ${seamSideName(seam.after)}`;

const KEY = 'lampas.otOrder';

function store(): Storage | undefined {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage;
  } catch {
    return undefined;
  }
}

/** The order he chose, or Christian. */
export function getOtOrder(): OtOrder {
  try {
    return store()?.getItem(KEY) === 'jewish' ? 'jewish' : 'christian';
  } catch {
    return 'christian';
  }
}

/** Keeps the order he chose. */
export function setOtOrder(order: OtOrder): void {
  try {
    store()?.setItem(KEY, order);
  } catch {
    // Storage refused: the order holds until the sheet closes
  }
}
