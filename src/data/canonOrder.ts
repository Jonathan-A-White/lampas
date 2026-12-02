// src/data/canonOrder.ts — the order the Old Testament is listed in (mw-fnvjof.17.373). Christian is CANON's own (Genesis to Malachi, as every English Bible has it); Jewish is the Tanakh's:
// Torah, Nevi'im, Ketuvim (Ta, Na, Kh: TaNaKh), the same 39 books as Lampas names and counts them (Samuel, Kings and Chronicles stay two books each; the Twelve stay twelve). Only the order of the list
// changes: a book's code, name and chapters are the same in either, and the New Testament is not touched. The choice is kept on this phone (localStorage `lampas.otOrder`, read as Choose a book opens, as
// readerChapter.ts keeps where he read) and read as Christian when nothing, or nothing readable, is kept.
import { BOOKS, OT_BOOKS, type Book } from './books';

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
