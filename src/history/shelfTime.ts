// src/history/shelfTime.ts — the Shelf's sums over History's stops (mw-fi2wq9i.16, the vault's plans/lampas-history-2026-12-23/design.md): the time of each book and of each chapter, a chapter's visits,
// newest first, and the books with their times in the order to stand them. Pure: it reads no database, clock or setting. A visit is counted to the chapter it records, whatever its stop's place.

import type { Stop, Visit } from './journey';
import type { ShelfBook } from './Shelf';

/** What a visit's chapter has to say: its book's code and its number. */
export interface ChapterPlace {
  book: string;
  chapter: number;
}

/** A visit of a chapter, with the stop it belongs to (its heading, how he got there). */
export interface ChapterVisit<P> {
  stop: Stop<P>;
  visit: Visit<P>;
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
