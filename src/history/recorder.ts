// src/history/recorder.ts — History's recorder (mw-fi2wq9i.2, mw-fi2wq9i.3): it follows the address and writes the stops of src/history/journey.ts to repositories/stops.ts. It decides by place and
// means, never by whether the browser pushed or replaced. A way in that says its means (src/history/means.ts) is a jump, a new stop, unless he is there already; with none, the chapter beside the
// one he was on is a page turned (another visit) and any other a jump; the voice running on is never a jump. Each Reader entry is given its stop's id (in history.state.historyStop), so the phone's
// own Back and Forward move 'here' and add nothing; an entry with no id reached so is a new stop of means 'back'. The chapter the app opens on, when 'here' is not on it, is a stop once he has
// stayed OPENING_MS. The time he stays is counted while the Reader is the screen shown and the app visible, or while read aloud sounds its chapter; a chapter heard while he is elsewhere is kept
// as listened and 'here' does not move. A stop's heading is read from its chapter, and every write waits for that chapter to be on screen, so the recorder never delays its paint.
import { loadChapter, type Chapter } from '../data/chapter';
import { isClosedDatabase } from '../data/closedDatabase';
import type { HistoryPlace, HistoryStop } from '../data/db';
import { neighbours } from '../data/neighbours';
import { passagesOf } from '../data/passage';
import { getOpenChapter } from '../data/readerChapter';
import { keepStops, listStops } from '../data/repositories/stops';
import { linkOf } from '../nav/links';
import { readerOf, routeOf, watchAddress } from '../nav/route';
import { chapterHeard, subscribeReading } from '../speech/readAloud';
import { setVisibleInterval } from '../ui/visibleInterval';
import { changedStops, current, emptyJourney, headed, heard, jump, land, resume, stay, turn, type Journey, type Means } from './journey';
import { saidNow, watchJumpsInPlace, type Said } from './means';

/** How often the time on screen is counted and kept, so an app the phone kills loses little of it. */
const TICK_MS = 30_000;
/** A shorter stretch than this is not counted: it would make a visit of the chapter he is already leaving, as when a link brings the app back to the front. */
const LEAST_MS = 1000;
/** How long he stays on the chapter the app opened on before it is a stop of its own (the Mayor's choice, cheap to change). */
const OPENING_MS = 10_000;

/** What the recorder reaches the world through; a test gives its own. */
export interface RecorderSeams {
  now: () => number;
  list: () => Promise<HistoryStop[]>;
  keep: (stops: HistoryStop[]) => Promise<void>;
  /** the chapter as the Reader shows it, for its heading */
  load: (book: string, chapter: number) => Promise<Chapter>;
  /** resolves once what is on screen now has been painted */
  painted: () => Promise<void>;
  /** the chapter read aloud is sounding now, and the way to hear it change */
  heard: () => HistoryPlace | null;
  watchHeard: (listener: () => void) => () => void;
}

const SEAMS: RecorderSeams = {
  now: () => Date.now(),
  list: listStops,
  keep: keepStops,
  load: loadChapter,
  painted: () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0))),
  heard: chapterHeard,
  watchHeard: subscribeReading,
};

/** The address as it was when it changed. */
interface Move {
  hash: string;
  at: number;
  /** he came back to an entry he had been on: the phone's Back or Forward */
  returned: boolean;
  /** the stop that entry carries */
  stop?: string;
  /** what the way in said about it */
  said?: Said;
  /** where a jump that changes no address went */
  inPlace?: HistoryPlace;
}

/** The chapter the app opened on, not yet a stop: its id (on its entry from the first), and how long he has stayed. */
interface Opening {
  id: string;
  place: HistoryPlace;
  ms: number;
  listened: boolean;
}

/** What the time since the last count is for. */
interface Counting {
  /** the chapter on screen, when his stay on it counts */
  stay?: HistoryPlace;
  /** that chapter is being read aloud */
  listened?: boolean;
  /** a chapter read aloud that is not the one on screen */
  heard?: HistoryPlace;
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
const sameCounting = (a: Counting, b: Counting): boolean =>
  a.listened === b.listened && (a.stay === b.stay || (!!b.stay && same(a.stay, b.stay))) && (a.heard === b.heard || (!!b.heard && same(a.heard, b.heard)));

function isBeside(from: HistoryPlace, to: HistoryPlace): boolean {
  const { previous, next } = neighbours(from.book, from.chapter);
  return [previous, next].some((n) => n !== null && same(n, to));
}

/** The stop the entry he is on carries, or undefined for an entry with none. */
function entryStop(): string | undefined {
  const stop = (window.history.state as { historyStop?: unknown } | null)?.historyStop;
  return typeof stop === 'string' ? stop : undefined;
}

/** How many sheets' entries lie over the one he is on (src/ui/sheetBack.ts). */
const sheetDepth = (): number => (window.history.state as { sheet?: number } | null)?.sheet ?? 0;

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

/** A stop's id. Not from Math.random: the recorder takes ids as the app opens, and a test that seeds Math.random for a screen's draw would find it moved on. */
const newId = (): string => `${Date.now().toString(36)}-${crypto.getRandomValues(new Uint32Array(1))[0].toString(36)}`;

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
  const { now, list, keep, load, painted, heard: sounding, watchHeard } = { ...SEAMS, ...seams };
  const started = window.location.hash;
  // the chapter on screen; on opening, the one the address names or the one the Reader had open
  let showing = chapterOf(placeOf(started) ?? getOpenChapter());
  // the Reader's last address, for the verse he left from
  let left = placeOf(started);
  const openingAt = (place: HistoryPlace): Opening => ({ id: newId(), place, ms: 0, listened: false });
  // 'link' while the link the app was opened by has yet to be resolved; an address that names no chapter (the home screen's icon) is the Reader on the chapter it had open
  let opening: Opening | 'link' | undefined = linkOf(started) ? 'link' : routeOf(started) === 'home' ? openingAt(left ?? showing) : undefined;
  let journey: Journey<HistoryPlace> | undefined;
  // the moves made while the store is being read
  const early: Move[] = [];
  /** when the time not yet counted began */
  let mark = now();
  let counting: Counting = {};
  let stopped = false;
  /** a jump made under a sheet: the entry beneath still carries the stop he was on before it, and closing the sheet is no Back to it */
  let beneath: { stop: string; hash: string; depth: number } | undefined;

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
  const hereChapter = () => current(hereStop())?.chapter;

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

  /** Holds the next write back until `place` is drawn. */
  const paint = (place: HistoryPlace, stop: string | undefined): void => {
    // nothing is kept of the paints before, or the chain would hold every one of the sitting
    onScreen = Promise.all([onScreen, paintOf(place, stop).catch(keepFailure)]).then(() => undefined);
  };

  /** What counts from this moment. */
  const taken = (): Counting => {
    const hash = window.location.hash;
    const reader = routeOf(hash) === 'home' && !linkOf(hash);
    const voice = sounding();
    const listened = reader && voice !== null && same(voice, showing);
    return {
      ...(reader && (visible() || listened) && { stay: showing, listened }),
      ...(voice !== null && !listened && { heard: voice }),
    };
  };

  /** Adds `ms` of staying on the chapter on screen: to the visit he is on when it is of that chapter, else to the chapter the app opened on, which may now be a stop. */
  const stayed = (chapter: HistoryPlace, ms: number, at: number, listened: boolean): void => {
    if (!journey) return;
    if (typeof opening === 'object' && same(opening.place, chapter)) {
      opening.ms += ms;
      opening.listened ||= listened;
      if (opening.ms < OPENING_MS) return;
      const { id, place, ms: total } = opening;
      listened = opening.listened;
      opening = undefined;
      change(jump(journey, { id, place, chapter: chapterOf(place), means: 'other', at: at - total, listened }));
      change(stay(journey, { id: newId(), ms: total, at, listened }));
      paint(place, id);
    } else if (same(hereChapter(), chapter)) change(stay(journey, { id: newId(), ms, at, listened }));
  };

  /** Counts the time since the last count, for what counted through it. */
  const count = (at: number): void => {
    const ms = at - mark;
    mark = at;
    if (!journey || ms < LEAST_MS) return;
    if (counting.stay) stayed(counting.stay, ms, at, counting.listened === true);
    if (counting.heard) change(heard(journey, { id: newId(), chapter: counting.heard, ms, at, same }));
  };

  const retake = (): void => {
    counting = taken();
  };

  /** Gives the entry he is on the id of the stop it shows. */
  const stamp = (hash: string): void => {
    if (window.location.hash !== hash) return;
    const here = hereStop();
    if (typeof opening === 'object') {
      if (same(opening.place, showing)) keepEntryStop(opening.id);
    } else if (here && same(hereChapter(), showing)) keepEntryStop(here.id);
  };

  /** The chapter the app opened on is nothing to keep apart when 'here' is on it already (and no other verse of it is named). */
  const unlessHere = (next: Opening): Opening | undefined => {
    const named = next.place.verse;
    return same(hereChapter(), next.place) && (named === undefined || named === hereStop()?.place.verse) ? undefined : next;
  };

  /** A jump as a way in says it: a new stop, unless he is there already. */
  const jumpTo = (place: HistoryPlace, means: Means, at: number, from: HistoryPlace | undefined): void => {
    if (!journey) return;
    const here = hereStop();
    if (here && same(hereChapter(), place) && (place.verse === undefined || place.verse === here.place.verse)) return;
    opening = undefined;
    change(jump(journey, { id: newId(), place, chapter: chapterOf(place), means, at, ...(from && { from }) }));
  };

  const follow = ({ hash, at, returned, stop, said, inPlace }: Move): void => {
    if (!journey) return;
    count(at);
    const address = inPlace ?? placeOf(hash);
    if (!address) {
      // another screen: what was counted up to here is kept
      retake();
      return writeLater();
    }
    const place = said?.verse !== undefined && address.verse === undefined ? { ...address, verse: said.verse } : address;
    const before = journey;
    const from = showing;
    showing = chapterOf(place);
    const moved = !same(from, showing);
    const cameFrom = said?.from ?? (left?.verse !== undefined ? left : undefined);
    left = place;
    if (opening === 'link') {
      opening = unlessHere(openingAt(place));
      stamp(hash);
      paint(place, undefined);
      return retake();
    }
    // the chapter the app opened on, left before it was a stop, is none
    if (opening && !same(opening.place, showing)) opening = undefined;
    const closed = returned && beneath !== undefined && stop === beneath.stop && hash === beneath.hash && sheetDepth() < beneath.depth;
    if (returned) beneath = undefined;
    const kept = returned && !closed && stop !== undefined && journey.stops.has(stop) ? stop : undefined;
    if (kept !== undefined) {
      opening = undefined;
      if (kept !== journey.here) change(land(journey, kept, at, showing));
      else if (!same(hereChapter(), showing)) change(turn(journey, { id: newId(), chapter: showing, at }));
    } else if (said?.means && !returned) {
      jumpTo(place, said.means, at, cameFrom);
    } else if (!opening && moved && !same(hereChapter(), showing)) {
      const turned = !returned && (said?.running === true || (same(hereChapter(), from) && isBeside(from, showing)));
      if (turned) change(turn(journey, { id: newId(), chapter: showing, at }));
      else change(jump(journey, { id: newId(), place, chapter: showing, means: returned ? 'back' : 'other', at, ...(cameFrom && { from: cameFrom }) }));
    } else if (!opening && !moved && !hereStop()) {
      // with no history yet and the app opened on another screen, the chapter he comes to is the one it opened on
      opening = openingAt(place);
    }
    const made = journey.here !== undefined && !before.stops.has(journey.here) ? journey.here : undefined;
    if (inPlace && made !== undefined && sheetDepth() > 0 && before.here !== undefined) beneath = { stop: before.here, hash, depth: sheetDepth() };
    stamp(hash);
    if (moved || made !== undefined) paint(place, made);
    retake();
    writeLater();
  };

  const take = (move: Move): void => {
    if (journey) follow(move);
    else early.push(move);
  };

  const moveNow = (event?: Event): void => {
    const state = window.history.state as { i?: unknown } | null;
    const stop = entryStop();
    // an entry he has been on is numbered (src/nav/lastRoute.ts) or carries its stop; a new one reached by a fragment has neither
    const returned = event?.type === 'popstate' && (typeof state?.i === 'number' || stop !== undefined);
    const said = saidNow();
    take({ hash: window.location.hash, at: now(), returned, ...(stop !== undefined && { stop }), ...(said && { said }) });
  };
  const jumpedHere = (place: HistoryPlace, said: Said): void => take({ hash: window.location.hash, at: now(), returned: false, said, inPlace: place });

  const soundingChanged = (): void => {
    const at = now();
    // a verse going by changes nothing: what has been counted is kept now and then all the same, for the app may be hidden, with no tick
    if (sameCounting(counting, taken()) && at - mark < TICK_MS) return;
    count(at);
    retake();
    writeLater();
  };

  const leave = (): void => {
    count(now());
    counting = {};
    // the page may not be seen again: nothing is waited for
    write();
  };
  const arrive = (): void => {
    count(now());
    retake();
  };
  const onVisibility = (): void => {
    arrive();
    // hidden, nothing is painted and the app may not be seen again
    if (visible()) writeLater();
    else write();
  };

  const unwatch = watchAddress(moveNow);
  const unwatchPlace = watchJumpsInPlace(jumpedHere);
  const unwatchHeard = watchHeard(soundingChanged);
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('pagehide', leave);
  window.addEventListener('pageshow', arrive);
  const untick = setVisibleInterval(() => {
    arrive();
    writeLater();
  }, TICK_MS);
  retake();

  const loaded = list()
    .catch((error: unknown) => {
      keepFailure(error);
      return null;
    })
    .then((stops) => {
      // a store that cannot be read is left alone: nothing is recorded over it
      if (stops === null) return;
      journey = stops.length > 0 ? resume(stops, now()) : emptyJourney<HistoryPlace>();
      if (typeof opening === 'object') opening = unlessHere(opening);
      stamp(window.location.hash);
      for (const move of early.splice(0)) follow(move);
      retake();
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
      unwatchPlace();
      unwatchHeard();
      untick();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', leave);
      window.removeEventListener('pageshow', arrive);
    }
    return loaded.then(async () => {
      count(at);
      counting = {};
      write();
      await writes;
      recorders.delete(settled);
    });
  };
}
