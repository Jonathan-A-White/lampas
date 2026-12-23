// src/history/recorder.ts — History's recorder (mw-fi2wq9i.2): it follows the address and writes the stops of src/history/journey.ts to repositories/stops.ts. It decides by place and means, never by
// whether the browser pushed or replaced: the chapter beside the one he was on is a page turned (another visit), any other chapter a jump (a new stop). Each Reader entry is given its stop's id
// (in history.state.historyStop), so the phone's own Back and Forward move 'here' and add nothing; an entry with no id reached so is a new stop of means 'back'. The time he stays is counted while the app
// is visible. A stop's heading is read from its chapter, and every write waits for that chapter to be on screen, so the recorder never delays its paint.
// The ways in that change no address, read-aloud and the means of a jump are not followed yet.
import { loadChapter, type Chapter } from '../data/chapter';
import { isClosedDatabase } from '../data/closedDatabase';
import type { HistoryPlace, HistoryStop } from '../data/db';
import { neighbours } from '../data/neighbours';
import { passagesOf } from '../data/passage';
import { getOpenChapter } from '../data/readerChapter';
import { keepStops, listStops } from '../data/repositories/stops';
import { linkOf } from '../nav/links';
import { readerOf, routeOf, watchAddress } from '../nav/route';
import { setVisibleInterval } from '../ui/visibleInterval';
import { changedStops, emptyJourney, headed, jump, land, resume, stay, turn, type Journey, type Means } from './journey';

/** How often the time on screen is counted and kept, so an app the phone kills loses little of it. */
const TICK_MS = 30_000;
/** A shorter stretch than this is not counted: it would make a visit of the chapter he is already leaving, as when a link brings the app back to the front. */
const LEAST_MS = 1000;

/** What the recorder reaches the world through; a test gives its own. */
export interface RecorderSeams {
  now: () => number;
  list: () => Promise<HistoryStop[]>;
  keep: (stops: HistoryStop[]) => Promise<void>;
  /** the chapter as the Reader shows it, for its heading */
  load: (book: string, chapter: number) => Promise<Chapter>;
  /** resolves once what is on screen now has been painted */
  painted: () => Promise<void>;
}

const SEAMS: RecorderSeams = {
  now: Date.now,
  list: listStops,
  keep: keepStops,
  load: loadChapter,
  painted: () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0))),
};

/** The address as it was when it changed. */
interface Move {
  hash: string;
  at: number;
  /** he came back to an entry he had been on: the phone's Back or Forward */
  returned: boolean;
  /** the stop that entry carries */
  stop?: string;
}

/** The chapter the Reader shows at this address and the verse it names, or undefined for another screen, a link still being resolved and an address the Reader has yet to write its chapter in. */
function placeOf(hash: string): HistoryPlace | undefined {
  if (routeOf(hash) !== 'home' || linkOf(hash)) return undefined;
  const { book = 'rom', chapter, verse, passage } = readerOf(hash);
  if (chapter === undefined) return undefined;
  const named = verse ?? passage;
  return { book, chapter, ...(named !== undefined && { verse: named }) };
}

const chapterOf = ({ book, chapter }: HistoryPlace): HistoryPlace => ({ book, chapter });
const same = (a: HistoryPlace | undefined, b: HistoryPlace): boolean => a?.book === b.book && a.chapter === b.chapter;

function isBeside(from: HistoryPlace, to: HistoryPlace): boolean {
  const { previous, next } = neighbours(from.book, from.chapter);
  return [previous, next].some((n) => n !== null && same(n, to));
}

/** The stop the entry he is on carries, or undefined for an entry with none. */
function entryStop(): string | undefined {
  const stop = (window.history.state as { historyStop?: unknown } | null)?.historyStop;
  return typeof stop === 'string' ? stop : undefined;
}

/** Gives the entry he is on its stop, keeping the rest of its state and its address: the phone's Back to it then finds which stop it was. */
function keepEntryStop(stop: string): void {
  if (entryStop() === stop) return;
  window.history.replaceState({ ...(window.history.state as object | null), historyStop: stop }, '', window.location.href);
}

/** The pericope heading of a place: the one over its verse, or the chapter's first; undefined where there is none. */
function headingOf(chapter: Chapter, verse: number | undefined): string | undefined {
  const passages = passagesOf(chapter.verses);
  return (verse === undefined ? passages[0] : passages.filter((p) => p.first <= verse).pop())?.heading;
}

const newId = (): string => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

/** A write that meets a closed database is dropped quietly (the app is going away); any other failure is logged, and never stops the app. */
function keepFailure(error: unknown): void {
  if (!isClosedDatabase(error)) console.error('could not keep where he has been', error);
}

const visible = (): boolean => document.visibilityState !== 'hidden';

/** Each recorder that has started, as a way to wait for what it has yet to write. */
const recorders = new Set<() => Promise<void>>();

/** Resolves when every recorder has read the store and written what it had to, paint waits and all: a test waits on this before it reads or clears the table. */
export async function historyWritesSettled(): Promise<void> {
  await Promise.all([...recorders].map((settled) => settled()));
}

/** Starts recording; the returned stop unsubscribes, counts the time up to now and resolves when every stop is written. */
export function startHistoryRecorder(seams: Partial<RecorderSeams> = {}): () => Promise<void> {
  const { now, list, keep, load, painted } = { ...SEAMS, ...seams };
  // the chapter on screen; on opening, the one the address names or the one the Reader had open
  let showing = chapterOf(placeOf(window.location.hash) ?? getOpenChapter());
  let journey: Journey<HistoryPlace> | undefined;
  // the moves made while the store is being read
  const early: Move[] = [];
  /** when the time not yet counted began; null while the app is hidden */
  let mark: number | null = visible() ? now() : null;
  let stopped = false;

  const dirty = new Set<string>();
  let onScreen: Promise<unknown> = Promise.resolve();
  let waiting: Promise<void> | null = null;
  let writes: Promise<void> = Promise.resolve();

  /** Writes now what has changed. */
  const write = (): void => {
    const stops = [...dirty].flatMap((id) => journey?.stops.get(id) ?? []);
    dirty.clear();
    if (stops.length > 0) writes = writes.then(() => keep(stops)).catch(keepFailure);
  };

  /** Writes what has changed once the chapter on screen has been painted; a hidden page paints nothing, so there it writes at once. */
  const writeLater = (): void => {
    if (!visible()) return write();
    waiting ??= (async () => {
      let waited: Promise<unknown>;
      do {
        waited = onScreen;
        await waited;
      } while (waited !== onScreen);
      waiting = null;
      write();
    })();
  };

  const change = (next: Journey<HistoryPlace>): void => {
    if (!journey) return;
    for (const stop of changedStops(journey, next)) dirty.add(stop.id);
    journey = next;
  };

  const hereStop = () => (journey?.here === undefined ? undefined : journey.stops.get(journey.here));
  const hereChapter = () => hereStop()?.visits.at(-1)?.chapter;

  /** Counts the time since the last count on the visit he is on, when the chapter on screen is its own (the one he opened the app on is no stop until he jumps). */
  const count = (at: number): void => {
    if (mark === null) return;
    const ms = at - mark;
    mark = at;
    if (journey && ms >= LEAST_MS && same(hereChapter(), showing)) change(stay(journey, { id: newId(), ms, at }));
  };

  /** Gives the entry he is on the id of the stop it shows. */
  const stamp = (hash: string): void => {
    const here = hereStop();
    if (here && window.location.hash === hash && same(hereChapter(), showing)) keepEntryStop(here.id);
  };

  /** Waits for the chapter's paint, giving `stop` (one just made) its heading on the way. */
  const paintOf = async (place: HistoryPlace, stop: string | undefined): Promise<void> => {
    // one frame first: the Reader asks for the chapter itself, and this shares its request
    await painted();
    const chapter = await load(place.book, place.chapter).catch(() => null);
    const heading = chapter && headingOf(chapter, place.verse);
    if (journey && stop !== undefined && heading) {
      change(headed(journey, stop, heading));
      writeLater();
    }
    await painted();
  };

  const follow = ({ hash, at, returned, stop }: Move): void => {
    const place = placeOf(hash);
    if (!journey || !place) return;
    count(at);
    const from = showing;
    showing = chapterOf(place);
    const before = journey;
    const moved = !same(from, showing);
    const kept = returned && stop !== undefined && journey.stops.has(stop) ? stop : undefined;
    if (kept !== undefined) {
      if (kept !== journey.here) change(land(journey, kept, at, showing));
      else if (!same(hereChapter(), showing)) change(turn(journey, { id: newId(), chapter: showing, at }));
    } else if (moved && !same(hereChapter(), showing)) {
      const turned = !returned && same(hereChapter(), from) && isBeside(from, showing);
      const means: Means = returned ? 'back' : 'other';
      change(turned ? turn(journey, { id: newId(), chapter: showing, at }) : jump(journey, { id: newId(), place, chapter: showing, means, at }));
    }
    stamp(hash);
    const made = journey.here !== undefined && !before.stops.has(journey.here) ? journey.here : undefined;
    if (moved || made !== undefined) onScreen = paintOf(place, made).catch(keepFailure);
    writeLater();
  };

  const moveNow = (event?: Event): void => {
    const state = window.history.state as { i?: unknown } | null;
    const stop = entryStop();
    // an entry he has been on is numbered (src/nav/lastRoute.ts) or carries its stop; a new one reached by a fragment has neither
    const returned = event?.type === 'popstate' && (typeof state?.i === 'number' || stop !== undefined);
    const move: Move = { hash: window.location.hash, at: now(), returned, ...(stop !== undefined && { stop }) };
    if (journey) follow(move);
    else early.push(move);
  };

  const leave = (): void => {
    count(now());
    mark = null;
    // the page may not be seen again: nothing is waited for
    write();
  };
  const arrive = (): void => {
    if (visible()) mark ??= now();
  };
  const onVisibility = (): void => (visible() ? arrive() : leave());

  const unwatch = watchAddress(moveNow);
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('pagehide', leave);
  window.addEventListener('pageshow', arrive);
  const untick = setVisibleInterval(() => {
    count(now());
    writeLater();
  }, TICK_MS);

  const loaded = list()
    .catch((error: unknown) => {
      keepFailure(error);
      return null;
    })
    .then((stops) => {
      // a store that cannot be read is left alone: nothing is recorded over it
      if (stops === null) return;
      journey = stops.length > 0 ? resume(stops, now()) : emptyJourney<HistoryPlace>();
      stamp(window.location.hash);
      for (const move of early.splice(0)) follow(move);
    });

  const settled = async (): Promise<void> => {
    await loaded;
    while (waiting) await waiting;
    await writes;
  };
  recorders.add(settled);

  return () => {
    const at = now();
    if (!stopped) {
      stopped = true;
      unwatch();
      untick();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', leave);
      window.removeEventListener('pageshow', arrive);
    }
    return loaded.then(async () => {
      count(at);
      mark = null;
      write();
      await writes;
      recorders.delete(settled);
    });
  };
}
