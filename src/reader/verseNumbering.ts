// src/reader/verseNumbering.ts — Settings > Reading > Verse numbers (mw-fnvjof.17.375): Christian shows every verse by Lampas's number; Jewish shows an Old Testament verse by the number the Hebrew Bible gives it
// (src/data/hebrewVerse.ts, from STEPBible's TVTMS): the verse alone where only its number differs (Psalm 51:1 is '3'), the chapter and verse where its Hebrew chapter does too (Malachi 4:1 is '3:19'). The chapter
// keeps Lampas's name ('Malachi 4'), and everything that is not a printed number (the address, the selected verse, links, Logos) stays Lampas's.
import { createContext, useContext } from 'react';
import { hebrewVerse } from '../data/hebrewVerse';
import type { VerseNumbers } from '../settings/definitions/verseNumbers';

/** A verse's number as the choice shows it: `book` is Lampas's code, `chapter` and `verse` Lampas's own. A book or verse the map does not hold is its own number. */
export function shownVerseNumber(book: string, chapter: number, verse: number, numbering: VerseNumbers): string {
  if (numbering !== 'jewish') return String(verse);
  const hebrew = hebrewVerse(book, chapter, verse);
  return hebrew.chapter === chapter ? String(hebrew.verse) : `${hebrew.chapter}:${hebrew.verse}`;
}

/** Whether any of the verses of `chapter` of `book` has a different Hebrew chapter or number (a chapter whose place line says 'Hebrew numbers'). */
export function hasHebrewNumbers(book: string, chapter: number, verses: readonly number[]): boolean {
  return verses.some((verse) => shownVerseNumber(book, chapter, verse, 'jewish') !== String(verse));
}

/** The chapter whose verses are drawn in Hebrew numbers, or null: the Reader provides it for a Jewish choice on an Old Testament chapter that is not the Septuagint's. */
export interface HebrewNumbering {
  book: string;
  chapter: number;
}
const VerseNumberingContext = createContext<HebrewNumbering | null>(null);
export const VerseNumberingProvider = VerseNumberingContext.Provider;

/** The label a verse number of the chapter drawn is shown as: Lampas's number unless the Reader gave Hebrew numbers. */
export function useShownNumber(n: number): string {
  const numbering = useContext(VerseNumberingContext);
  return numbering ? shownVerseNumber(numbering.book, numbering.chapter, n, 'jewish') : String(n);
}
