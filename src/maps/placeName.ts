// src/maps/placeName.ts — the place a map sheet is for, as it is written.
import { bookOf, referenceName } from '../data/books';
import type { MapRef } from './types';

/** 'Genesis 10:19', 'Genesis 10:1-19' or 'Genesis 10': the place the sheet is for. */
export function placeName(ref: MapRef): string {
  const book = bookOf(ref.book)?.name ?? ref.book;
  if (ref.from === undefined) return `${book} ${ref.chapter}`;
  // one psalm's verse is 'Psalm 23:1'; the chapter alone keeps the book's name (mw-fnvjof.17.474)
  const chapter = `${referenceName(book)} ${ref.chapter}`;
  return ref.to === undefined || ref.to === ref.from ? `${chapter}:${ref.from}` : `${chapter}:${ref.from}-${ref.to}`;
}
