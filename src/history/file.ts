// src/history/file.ts — History as a file (mw-fi2wq9i.12): what Download writes and Bring in reads, to move it to another phone. The format carries a version number; a file of a later one is refused
// rather than guessed at. Bringing in only adds: the stops a phone lacks, and the visits it lacks of a stop it has (by the stop's id), so the same file twice adds nothing. Pure: it is given the
// stops and the clock and imports no app code (only journey.ts's types), so a test runs it as it is.
import type { Left, Means, Stop, Visit } from './journey';

export const HISTORY_FILE_VERSION = 1;

/** A place as the file holds it. */
export interface FilePlace {
  book: string;
  chapter: number;
  verse?: number;
}

/** 'lampas-history-2026-12-21.json', the date of `at` in his zone. */
export function historyFileName(at: number): string {
  const d = new Date(at);
  const two = (n: number): string => String(n).padStart(2, '0');
  return `lampas-history-${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}.json`;
}

export function writeHistoryFile(stops: readonly Stop<FilePlace>[], at: number): string {
  return JSON.stringify({ app: 'lampas', kind: 'history', version: HISTORY_FILE_VERSION, saved: new Date(at).toISOString(), stops });
}

/** What a file turned out to be: its stops, or why it is refused: of a later Lampas, broken, or of something else. */
export type FileRead = { ok: true; stops: Stop<FilePlace>[] } | { ok: false; why: 'newer' | 'broken' | 'other' };

const MEANS: Record<Means, true> = { reference: true, search: true, picker: true, plan: true, talk: true, 'go-to': true, back: true, other: true };

class Broken extends Error {}
const need = (ok: boolean): void => {
  if (!ok) throw new Broken();
};
const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const object = (value: unknown): Record<string, unknown> => {
  need(isObject(value));
  return value as Record<string, unknown>;
};
const text = (value: unknown): string => {
  need(typeof value === 'string' && value !== '');
  return value as string;
};
const amount = (value: unknown): number => {
  need(typeof value === 'number' && Number.isFinite(value) && value >= 0);
  return value as number;
};
const count = (value: unknown): number => {
  need(Number.isInteger(value) && (value as number) >= 1);
  return value as number;
};

/** The stops of a file, each with only what History keeps; throws Broken at the first thing that is not as it was written. */
function stopsOf(list: unknown, knownBook: (book: string) => boolean): Stop<FilePlace>[] {
  need(Array.isArray(list));
  const place = (value: unknown): FilePlace => {
    const { book, chapter, verse } = object(value);
    need(knownBook(text(book)));
    return { book: text(book), chapter: count(chapter), ...(verse !== undefined && { verse: count(verse) }) };
  };
  const visit = (value: unknown): Visit<FilePlace> => {
    const { chapter, start, length, listened, away, heading } = object(value);
    need(typeof listened === 'boolean');
    return { chapter: place(chapter), start: amount(start), length: amount(length), listened: listened as boolean, ...(away === true && { away: true as const }), ...(heading !== undefined && { heading: text(heading) }) };
  };
  const left = (value: unknown): Left<FilePlace> => {
    const { chapter, verse, offset, page, pages, named } = object(value);
    need(typeof offset === 'number' && Number.isFinite(offset));
    return { chapter: place(chapter), verse: count(verse), offset: offset as number, ...(page !== undefined && { page: amount(page) }), ...(pages !== undefined && { pages: amount(pages) }), ...(named !== undefined && { named: count(named) }) };
  };
  const ids = new Set<string>();
  const stops = (list as unknown[]).map((value): Stop<FilePlace> => {
    const stop = object(value);
    const id = text(stop.id);
    need(!ids.has(id) && typeof stop.means === 'string' && Object.hasOwn(MEANS, stop.means) && Array.isArray(stop.visits) && stop.visits.length > 0);
    ids.add(id);
    return {
      id,
      place: place(stop.place),
      ...(stop.heading !== undefined && { heading: text(stop.heading) }),
      ...(stop.parent !== undefined && { parent: text(stop.parent) }),
      ...(stop.ahead !== undefined && { ahead: text(stop.ahead) }),
      ...(stop.from !== undefined && { from: place(stop.from) }),
      ...(stop.left !== undefined && { left: left(stop.left) }),
      means: stop.means as Means,
      visits: (stop.visits as unknown[]).map(visit),
    };
  });
  const byId = new Map(stops.map((s) => [s.id, s]));
  need(!stops.some((s) => circles(byId, s.id)));
  return stops;
}

/** True when the stops above `id` come round to one already passed: a walk up them would never end. */
function circles(stops: ReadonlyMap<string, Stop<FilePlace>>, id: string): boolean {
  const passed = new Set<string>();
  for (let at: string | undefined = id; at !== undefined; at = stops.get(at)?.parent) {
    if (passed.has(at)) return true;
    passed.add(at);
  }
  return false;
}

/** Reads a file. `knownBook` says whether a book's code is one the app has. */
export function readHistoryFile(content: string, knownBook: (book: string) => boolean = () => true): FileRead {
  let file: unknown;
  try {
    file = JSON.parse(content);
  } catch {
    return { ok: false, why: 'broken' };
  }
  if (!isObject(file) || file.app !== 'lampas' || file.kind !== 'history') return { ok: false, why: 'other' };
  if (typeof file.version === 'number' && file.version > HISTORY_FILE_VERSION) return { ok: false, why: 'newer' };
  try {
    need(file.version === HISTORY_FILE_VERSION);
    return { ok: true, stops: stopsOf(file.stops, knownBook) };
  } catch (error) {
    if (!(error instanceof Broken)) throw error;
    return { ok: false, why: 'broken' };
  }
}

const visitKey = (v: Visit<FilePlace>): string => `${v.start} ${v.chapter.book} ${v.chapter.chapter}`;

/** The visits of `kept` with those of `brought` it lacks, a visit both have kept at its longer stay; `kept` itself when the file adds nothing. */
function mergeVisits<P extends FilePlace>(kept: Visit<P>[], brought: readonly Visit<P>[]): Visit<P>[] {
  const visits = [...kept];
  const unmatched = new Set(visits.map((_, i) => i));
  let changed = false;
  for (const visit of brought) {
    const at = [...unmatched].find((i) => visitKey(visits[i]) === visitKey(visit));
    if (at === undefined) {
      visits.push(visit);
      changed = true;
      continue;
    }
    unmatched.delete(at);
    if (visit.length > visits[at].length || (visit.listened && !visits[at].listened)) {
      visits[at] = { ...visits[at], length: Math.max(visits[at].length, visit.length), listened: visits[at].listened || visit.listened };
      changed = true;
    }
  }
  return changed ? visits.sort((a, b) => a.start - b.start) : kept;
}

export interface Merged<P> {
  /** every stop: those kept (the same object where nothing changed), then the new ones */
  stops: Stop<P>[];
  /** stops the phone did not have */
  added: number;
  /** stops it had that gained a visit or a longer stay */
  updated: number;
}

/** Brings the stops of a file into those kept: nothing kept is taken away or moved. */
export function mergeStops<P extends FilePlace>(kept: readonly Stop<P>[], brought: readonly Stop<P>[]): Merged<P> {
  const stops = new Map(kept.map((s) => [s.id, s]));
  const news: string[] = [];
  let updated = 0;
  for (const stop of brought) {
    const had = stops.get(stop.id);
    if (!had) {
      stops.set(stop.id, stop);
      news.push(stop.id);
      continue;
    }
    const visits = mergeVisits(had.visits, stop.visits);
    if (visits === had.visits) continue;
    stops.set(had.id, { ...had, visits });
    updated += 1;
  }
  // a stop deleted here and brought back may say it came from one that now came from it: the newcomer then stands at the top of its own thread
  for (const id of news) {
    if (circles(stops as ReadonlyMap<string, Stop<FilePlace>>, id)) {
      const top = { ...stops.get(id)! };
      delete top.parent;
      stops.set(id, top);
    }
  }
  return { stops: [...stops.values()], added: news.length, updated };
}
