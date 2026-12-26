// src/history/shelfTime.ts — the Shelf's sums over History's stops (mw-fi2wq9i.16, the vault's plans/lampas-history-2026-12-23/design.md): the time of each book and of each chapter, a chapter's visits,
// newest first, and the books with their times in the order to stand them. Pure: it reads no database, clock or setting. A visit is counted to the chapter it records, whatever its stop's place.

import { TANAKH_PARTS } from '../data/canonOrder';
import { NT_BOOKS } from '../data/books';
import type { Means, Stop, Visit } from './journey';
import type { ShelfBook, ShelfSection } from './Shelf';

/** The names on the shelf's edges in the Jewish order; the Christian order has none, and its shelves break where Shelf.tsx does. */
export const JEWISH_SECTIONS: readonly ShelfSection[] = [
  ...TANAKH_PARTS.map((part) => ({ name: part.heading, codes: part.codes })),
  { name: 'New Testament', codes: NT_BOOKS.map((b) => b.code) },
];

/** What a visit's chapter has to say: its book's code and its number, and the verse where a stop's place names one. */
export interface ChapterPlace {
  book: string;
  chapter: number;
  verse?: number;
}

/** A visit of a chapter, with the stop it belongs to (its heading, how he got there). */
export interface ChapterVisit<P> {
  stop: Stop<P>;
  visit: Visit<P>;
}

const sameChapter = (a: ChapterPlace, b: ChapterPlace): boolean => a.book === b.book && a.chapter === b.chapter;

/** Each stop with only its visits inside [from, to), a stay that ran over the start among them (the rule of journey.ts `within`); a stop with none is left out. */
export function visitsInside<P>(stops: Iterable<Stop<P>>, from: number, to: number): Stop<P>[] {
  return [...stops]
    .map((stop) => ({ ...stop, visits: stop.visits.filter((v) => v.start < to && (v.start >= from || v.start + v.length > from)) }))
    .filter((stop) => stop.visits.length > 0);
}

/** The verse a visit was of, where its stop knows it: the verse he jumped to, when that is in the visit's chapter; else where he left the stop, for its last visit of that chapter. */
export function verseOfVisit<P extends ChapterPlace>(stop: Stop<P>, visit: Visit<P>): number | undefined {
  if (stop.place.verse !== undefined && sameChapter(stop.place, visit.chapter)) return stop.place.verse;
  const { left } = stop;
  const last = [...stop.visits].reverse().find((v) => sameChapter(v.chapter, visit.chapter));
  return left && sameChapter(left.chapter, visit.chapter) && last === visit ? left.verse : undefined;
}

/** How he got to a visit: the jump that made its stop, a page turned (or the voice running on) from another chapter, a return to the chapter, or heard while he was elsewhere in the app. */
export type HowReached<P> = { by: 'means'; means: Means; from?: P } | { by: 'turn'; from: P } | { by: 'again' } | { by: 'away' };

export function arrivalOf<P extends ChapterPlace>(stop: Stop<P>, visit: Visit<P>): HowReached<P> {
  if (visit.away) return { by: 'away' };
  const at = stop.visits.indexOf(visit);
  if (at <= 0) return { by: 'means', means: stop.means, ...(stop.from !== undefined && { from: stop.from }) };
  const before = stop.visits[at - 1].chapter;
  return sameChapter(before, visit.chapter) ? { by: 'again' } : { by: 'turn', from: before };
}

const visitsOf = <P extends ChapterPlace>(stops: Iterable<Stop<P>>): ChapterVisit<P>[] => [...stops].flatMap((stop) => stop.visits.map((visit) => ({ stop, visit })));

/** The time (ms) in each book visited, by its code. */
export function timeByBook<P extends ChapterPlace>(stops: Iterable<Stop<P>>): Map<string, number> {
  const times = new Map<string, number>();
  for (const { visit } of visitsOf(stops)) times.set(visit.chapter.book, (times.get(visit.chapter.book) ?? 0) + visit.length);
  return times;
}

/** The time (ms) in each chapter visited of one book, by its number. */
export function timeByChapter<P extends ChapterPlace>(stops: Iterable<Stop<P>>, book: string): Map<number, number> {
  const times = new Map<number, number>();
  for (const { visit } of visitsOf(stops)) {
    if (visit.chapter.book === book) times.set(visit.chapter.chapter, (times.get(visit.chapter.chapter) ?? 0) + visit.length);
  }
  return times;
}

/** The chapters visited of one book, each with its time, most time first. */
export function chapterTimes<P extends ChapterPlace>(stops: Iterable<Stop<P>>, book: string): Array<{ chapter: number; time: number }> {
  return [...timeByChapter(stops, book)].map(([chapter, time]) => ({ chapter, time })).sort((a, b) => b.time - a.time || a.chapter - b.chapter);
}

/** Every visit of one chapter, newest first. */
export function chapterVisits<P extends ChapterPlace>(stops: Iterable<Stop<P>>, book: string, chapter: number): ChapterVisit<P>[] {
  return visitsOf(stops)
    .filter(({ visit }) => visit.chapter.book === book && visit.chapter.chapter === chapter)
    .sort((a, b) => b.visit.start - a.visit.start);
}

/**
 * The books of the Shelf: `books` in their order, each with its time, then every other book he visited, by name, so that none is dropped. `other` names such a book and gives its length; without it the book
 * is named by its code and is as long as the chapters he visited.
 */
export function shelfBooks<P extends ChapterPlace>(
  stops: Iterable<Stop<P>>,
  books: readonly Omit<ShelfBook, 'time'>[],
  other?: (code: string) => Omit<ShelfBook, 'time'> | undefined,
): ShelfBook[] {
  const kept = [...stops];
  const times = timeByBook(kept);
  const listed = new Set(books.map((b) => b.code));
  const rest = [...times.keys()]
    .filter((code) => !listed.has(code))
    .map((code) => other?.(code) ?? { code, name: code, length: timeByChapter(kept, code).size })
    .sort((a, b) => a.name.localeCompare(b.name));
  return [...books, ...rest].map(({ code, name, length }) => ({ code, name, length, time: times.get(code) ?? 0 }));
}
