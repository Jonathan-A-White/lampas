// src/history/recorder.ts — History's recorder (mw-fi2wq9i.2, mw-fi2wq9i.3): it follows the address and writes the stops of src/history/journey.ts to repositories/stops.ts. It decides by place and
// means, never by whether the browser pushed or replaced. A way in that says its means (src/history/means.ts) is a jump, a new stop, unless he is there already; with none, the chapter beside the
// one he was on is a page turned (another visit) and any other a jump; the voice running on is never a jump. Each Reader entry is given its stop's id (in history.state.historyStop), so the phone's
// own Back and Forward move 'here' and add nothing; an entry with no id reached so is a new stop of means 'back'. The chapter the app opens on, when 'here' is not on it, is a stop once he has
// stayed OPENING_MS. The time he stays is counted while the Reader is the screen shown and the app visible, or while read aloud sounds its chapter; a chapter heard while he is elsewhere is kept
// as listened and 'here' does not move. It keeps where in the text he left each stop (src/history/spot.ts) and answers the two arrows at the foot (src/history/arrows.ts, mw-fi2wq9i.4): Back is the
// browser's own step while the stop's entry is still behind him, so a list he left open there opens again, and is otherwise put in the place of the entry he is on; Forward is always a new entry, for
// opening any sheet drops what the browser had ahead. An arrow held goes all the way, to the sitting's first stop or the end of the branch (mw-fi2wq9i.6). A stop's heading is read from its chapter, as is that of each visit of another chapter (mw-fi2wq9i.103), and every write waits for that chapter to be on screen, so the recorder never delays its paint.
// While History is paused (mw-fi2wq9i.12, src/history/paused.ts) it writes nothing and tells the screens only what is kept (`frozen`): the arrows still go back and forward through what he does
// meanwhile, which going on drops. A delete or a file brought in comes through live.ts editHistory and is made to the store, to what it holds and to what it shows.
import { loadChapter, type Chapter } from '../data/chapter';
import { isClosedDatabase } from '../data/closedDatabase';
import type { HistoryPlace, HistoryStop } from '../data/db';
import { neighbours } from '../data/neighbours';
import { passagesOf } from '../data/passage';
import { getLastVerse, getOpenChapter } from '../data/readerChapter';
import { keepStops, listStops, rewriteStops } from '../data/repositories/stops';
import { linkOf } from '../nav/links';
import { previousAddress } from '../nav/lastRoute';
import { bringBack } from '../nav/readerRequest';
import { entryNumber, openReader, readerOf, replaceReader, routeOf, watchAddress } from '../nav/route';
import { chapterDrawn } from '../reader/drawn';
import { chapterHeard, subscribeReading } from '../speech/readAloud';
import { afterSheetEntryGone } from '../ui/sheetBack';
import { setVisibleInterval } from '../ui/visibleInterval';
import { clearArrows, setArrows, type ArrowPlace, type Way } from './arrows';
import { behind, changedStops, current, edited, emptyJourney, endOfBranch, firstOfSitting, headed, headedVisits, heard, isOnLine, jump, land, leftAt, onward, resume, stay, turn, type Journey, type Means } from './journey';
import { tellEditor, tellJourney, type Edit } from './live';
import { saidNow, watchJumpsInPlace, type Said } from './means';
import { historyPaused, watchPaused } from './paused';
import { spotIn, type Spot } from './spot';

/** How often the time on screen is counted and kept, so an app the phone kills loses little of it. */
const TICK_MS = 30_000;
/** A shorter stretch than this is not counted: it would make a visit of the chapter he is already leaving, as when a link brings the app back to the front. */
const LEAST_MS = 1000;
/** How long he stays on the chapter the app opened on before it is a stop of its own (the Mayor's choice, cheap to change). */
const OPENING_MS = 10_000;
/** How long a step back in the browser may take to land before the place is opened without it (as src/ui/sheetBack.ts waits). */
const LANDING_MS = 3000;

/** How many popstates have been fired. Counted by a listener added as this file loads, so it is heard before any the app adds (Chromium calls window's listeners in the order added, capture ones
 * too): a Reader drawn by a later one numbers its entry and tells of the address with no event (src/nav/route.ts startEntryNumbers), ahead of the recorder's own popstate. */
let pops = 0;
if (typeof window !== 'undefined') window.addEventListener('popstate', () => (pops += 1));

/** What the recorder reaches the world through; a test gives its own. */
export interface RecorderSeams {
  now: () => number;
  list: () => Promise<HistoryStop[]>;
  keep: (stops: HistoryStop[]) => Promise<void>;
  /** the chapter as the Reader shows it, for its heading */
  load: (book: string, chapter: number) => Promise<Chapter>;
  /** resolves once what is on screen now has been painted */
  painted: () => Promise<void>;
  /** resolves once the Reader has drawn the verses of the chapter it shows */
  drawn: () => Promise<void>;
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
  drawn: chapterDrawn,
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
  /** where in the chapter he was when it was made */
  spot?: Spot;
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

const visitKey = ({ start, chapter }: HistoryStop['visits'][number]): string => `${start} ${chapter.book} ${chapter.chapter}`;

/** The visits the `changed` stops have gained since `before` of a chapter other than their stop's place: each has yet to be given that chapter's heading. */
function madeElsewhere(before: Journey<HistoryPlace>, changed: readonly HistoryStop[]) {
  return changed.flatMap((stop) => {
    const had = new Set(before.stops.get(stop.id)?.visits.map(visitKey));
    return stop.visits.filter((v) => v.heading === undefined && !same(stop.place, v.chapter) && !had.has(visitKey(v))).map((visit) => ({ stop: stop.id, visit }));
  });
}

/** The stop the entry he is on carries, or undefined for an entry with none. */
function entryStop(): string | undefined {
  const stop = (window.history.state as { historyStop?: unknown } | null)?.historyStop;
  return typeof stop === 'string' ? stop : undefined;
}

/** How many sheets' entries lie over the one he is on (src/ui/sheetBack.ts). */
const sheetDepth = (): number => (window.history.state as { sheet?: number } | null)?.sheet ?? 0;

/** The place in the trail of the entry he is on: a sheet's entry has the place of the one beneath it. */
const trailPlace = (): number | undefined => (window.history.state as { i?: number } | null)?.i;

/** The stop each history entry of the Reader's belongs to, by the entry's number (src/nav/route.ts entryNumber), so the way back to a stop is a number of steps. It is this page's memory, like the numbers. */
class Entries {
  private readonly stops = new Map<number, string>();

  /** He is on the entry numbered now: what was kept of the ones above it is no longer behind him. */
  note(): void {
    const at = entryNumber();
    if (at === null) return;
    for (const n of [...this.stops.keys()]) if (n >= at) this.stops.delete(n);
    const stop = entryStop();
    if (stop !== undefined) this.stops.set(at, stop);
  }

  /** The entry a step back to `stop` lands on: the last one behind him that was its, the entries of the sheets he left open over it included. Undefined when none is behind. */
  behind(stop: string): number | undefined {
    const at = entryNumber();
    if (at === null) return undefined;
    const known = [...this.stops.keys()].filter((n) => n < at).sort((a, b) => a - b);
    const last = known.findLast((n) => this.stops.get(n) === stop);
    return last === undefined ? undefined : (known.find((n) => n > last) ?? at - sheetDepth()) - 1;
  }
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
  const { now, list, keep, load, painted, drawn, heard: sounding, watchHeard } = { ...SEAMS, ...seams };
  const started = window.location.hash;
  // the chapter on screen; on opening, the one the address names or the one the Reader had open
  let showing = chapterOf(placeOf(started) ?? getOpenChapter());
  // the Reader's last address, for the verse he left from
  let left = placeOf(started);
  const openingAt = (place: HistoryPlace): Opening => ({ id: newId(), place, ms: 0, listened: false });
  // 'link' while the link the app was opened by has yet to be resolved; an address that names no chapter (the home screen's icon) is the Reader on the chapter it had open
  let opening: Opening | 'link' | undefined = linkOf(started) ? 'link' : routeOf(started) === 'home' ? openingAt(left ?? showing) : undefined;
  let journey: Journey<HistoryPlace> | undefined;
  /** while History is paused, the journey as it is kept, which is what the screens are told */
  let frozen: Journey<HistoryPlace> | undefined;
  // the moves made while the store is being read
  const early: Move[] = [];
  /** when the time not yet counted began */
  let mark = now();
  let counting: Counting = {};
  let stopped = false;
  /** a jump made under a sheet: the entry beneath still carries the stop he was on before it, and closing the sheet is no Back to it. That entry is known by its place in the trail, which the
   * sheet's copies, and not by its address: the Reader may have written its view and weave into the sheet's alone (mw-fi2wq9i.32) */
  let beneath: { stop: string; entry: number | undefined; depth: number } | undefined;
  const entries = new Entries();
  /** the step an arrow has asked for and that has yet to land */
  let stepping: { to: ArrowPlace; timer: ReturnType<typeof setTimeout> } | undefined;
  /** the stop an arrow is opening now, by the move being made */
  let landing: string | undefined;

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

  /** Tells the screens the journey: while paused, only what is kept. */
  const show = (): void => {
    if (journey && !stopped) tellJourney(frozen ?? journey, openOnLine);
  };

  const change = (next: Journey<HistoryPlace>): void => {
    if (!journey) return;
    const changed = changedStops(journey, next);
    if (!frozen) for (const stop of changed) dirty.add(stop.id);
    const turned = madeElsewhere(journey, changed);
    journey = next;
    // the time counted as the recorder stops is for the store alone
    show();
    for (const { stop, visit } of turned) hold(headVisit(stop, visit));
  };

  /** Holds the next write back until `work` is done. */
  const hold = (work: Promise<void>): void => {
    // nothing is kept of the work before, or the chain would hold every one of the sitting
    onScreen = Promise.all([onScreen, work.catch(keepFailure)]).then(() => undefined);
  };

  /** Gives a visit of a chapter other than its stop's place that chapter's first heading. */
  const headVisit = async (stop: string, visit: HistoryStop['visits'][number]): Promise<void> => {
    // one frame first, as paintOf; a hidden page paints none, and the voice may run on there for hours
    if (visible()) await painted();
    const chapter = await load(visit.chapter.book, visit.chapter.chapter).catch(() => null);
    const heading = chapter && headingOf(chapter, undefined);
    if (journey && heading) {
      change(headedVisits(journey, stop, (v) => visitKey(v) === visitKey(visit), heading));
      writeLater();
    }
  };

  const hereStop = () => (journey?.here === undefined ? undefined : journey.stops.get(journey.here));
  const hereChapter = () => current(hereStop())?.chapter;
  /** A stop whose chapter could not be loaded when it was made has no heading (mw-mr4xgrw.269): 'here' when it is such a stop and its chapter is the one on screen, to be asked for again. */
  const unheaded = (): HistoryStop | undefined => {
    const here = hereStop();
    return here && here.heading === undefined && same(here.place, showing) ? here : undefined;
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
    // the data is not the verses: the Reader may have yet to draw them
    await drawn();
    await painted();
  };

  /** Holds the next write back until `place` is drawn. */
  const paint = (place: HistoryPlace, stop: string | undefined): void => hold(paintOf(place, stop));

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
    tell();
  };

  /** The stop an arrow goes to. Before the chapter the app opened on is a stop, Back goes to 'here', the stop it would be joined to. */
  const arrowStop = (way: Way): HistoryStop | undefined => {
    if (!journey) return undefined;
    if (typeof opening === 'object') return way === 'back' ? hereStop() : undefined;
    return way === 'back' ? behind(journey) : onward(journey);
  };

  /** Where in a stop he is put on coming back to it: where he left it, else the verse he went on `from` or came to. */
  const placeIn = (stop: HistoryStop | undefined, from?: HistoryPlace): ArrowPlace | undefined => {
    const at = current(stop)?.chapter;
    if (!stop || !at) return undefined;
    const verse = stop.left && same(stop.left.chapter, at) ? stop.left.named : from && same(from, at) ? from.verse : same(stop.place, at) ? stop.place.verse : undefined;
    return { stop: stop.id, place: { ...chapterOf(at), ...(verse !== undefined && { verse }) } };
  };

  const arrowPlace = (way: Way): ArrowPlace | undefined => {
    const to = placeIn(arrowStop(way), way === 'back' && opening === undefined ? hereStop()?.from : undefined);
    const entry = to && way === 'back' ? entries.behind(to.stop) : undefined;
    return to && { ...to, ...(entry !== undefined && { entry }) };
  };

  /** Tells the foot row where its arrows go. */
  const tell = (): void => {
    if (stopped) return;
    const [back, forward] = [arrowPlace('back'), arrowPlace('forward')];
    setArrows({ ...(back && { back }), ...(forward && { forward }) }, step, allTheWay);
  };

  /** Opens the place an arrow goes to without the browser's step: Forward as a new entry, Back in the place of the one he is on; the chapter on screen needs neither. */
  const open = (way: Way, { stop, place }: ArrowPlace): void => {
    landing = stop;
    try {
      if (same(place, showing) && placeOf(window.location.hash)) moveNow();
      else if (way === 'forward') openReader({ book: place.book, chapter: place.chapter });
      else replaceReader({ book: place.book, chapter: place.chapter });
    } finally {
      landing = undefined;
    }
  };

  /** Asks the Reader for the place as he left it, with the verse he left from glowing. */
  const bring = ({ stop, place }: ArrowPlace): void => {
    const left = journey?.stops.get(stop)?.left;
    const spot = left && same(left.chapter, place) ? left : undefined;
    const { verse = spot?.verse ?? getLastVerse(place.book, place.chapter) ?? 1 } = place;
    bringBack(place.book, place.chapter, spot?.verse ?? verse, { ...(spot && { offset: spot.offset }), ...(spot?.page !== undefined && { page: spot.page, pages: spot.pages }), ...(place.verse !== undefined && { glow: place.verse }) });
  };

  /** He tapped a stop of the thread (src/history/live.ts): one on the line he is on opens as he left it, as a new entry, and 'here' moves to it; any other is not the recorder's to open. */
  const openOnLine = (id: string): boolean => {
    const to = journey && isOnLine(journey, id) ? placeIn(journey.stops.get(id)) : undefined;
    if (!to) return false;
    // the stop he is on, its chapter on screen: he is there, and is not moved back to where he last left it
    if (id === journey!.here && typeof opening !== 'object' && placeOf(window.location.hash) && same(showing, to.place)) return true;
    bring(to);
    open('forward', to);
    return true;
  };

  /** Goes to a place an arrow leads to: by the browser's own step while that is behind him, else by opening it. */
  const go = (way: Way, to: ArrowPlace | undefined): void => {
    if (!to || stepping) return;
    const { place } = to;
    bring(to);
    const at = entryNumber();
    const before = previousAddress();
    const beforeIs = before === null ? undefined : placeOf(before);
    // after a cold open the rebuilt entries carry no stop: the one just behind him is the place when it is of its chapter
    const steps = to.entry !== undefined && at !== null ? at - to.entry : way === 'back' && beforeIs && same(beforeIs, place) && !same(place, showing) ? 1 : 0;
    if (steps <= 0) return open(way, to);
    stepping = {
      to,
      timer: setTimeout(() => {
        stepping = undefined;
        open(way, to);
      }, LANDING_MS),
    };
    window.history.go(-steps);
  };

  /** True when a sheet's entry is still on top: one that has just closed takes it off with a step back of its own, and `then` runs when it has gone. */
  const underSheet = (then: () => void): boolean => {
    if (sheetDepth() === 0) return false;
    afterSheetEntryGone(() => (sheetDepth() > 0 ? undefined : then()));
    return true;
  };

  /** He tapped an arrow. */
  const step = (way: Way): void => {
    if (!underSheet(() => step(way))) go(way, arrowPlace(way));
  };

  /** Where a held arrow goes: back to the sitting's first stop, forward to the end of the branch; undefined when he is there, or there is none. */
  const farPlace = (way: Way): ArrowPlace | undefined => {
    if (!journey) return undefined;
    // the chapter the app opened on is no stop yet: it has no branch ahead, and 'here' is not the one he is on
    const onStop = typeof opening !== 'object';
    const end = way === 'back' ? firstOfSitting(journey, now()) : onStop ? endOfBranch(journey) : undefined;
    const to = end && !(onStop && end.id === journey.here) ? placeIn(end) : undefined;
    const entry = to && way === 'back' ? entries.behind(to.stop) : undefined;
    return to && { ...to, ...(entry !== undefined && { entry }) };
  };

  /** He held an arrow: all the way, adding no stop. */
  const allTheWay = (way: Way): void => {
    if (!underSheet(() => allTheWay(way))) go(way, farPlace(way));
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

  const follow = ({ hash, at, returned, stop, said, inPlace, spot }: Move): void => {
    if (!journey) return;
    count(at);
    const address = inPlace ?? placeOf(hash);
    if (!address) {
      // another screen: what was counted up to here is kept
      entries.note();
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
      entries.note();
      paint(place, undefined);
      return retake();
    }
    // the chapter the app opened on, left by the cross-reference of one of its verses, was being read: Back must find it, and not the stop he was on before
    if (typeof opening === 'object' && said?.means === 'reference' && cameFrom && same(cameFrom, opening.place) && hereStop()) {
      const { id, place: opened, ms } = opening;
      change(jump(journey, { id, place: opened, chapter: chapterOf(opened), means: 'other', at: at - ms }));
      opening = undefined;
    }
    // any other way left before it was a stop, it is none
    if (opening && !same(opening.place, showing)) opening = undefined;
    const closed = returned && beneath !== undefined && stop === beneath.stop && trailPlace() === beneath.entry && sheetDepth() < beneath.depth;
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
    // where he was in the stop he has left, for the arrows: the one a jump is joined to, else the one he was on
    const stopLeft = made !== undefined ? hereStop()?.parent : journey.here !== before.here ? before.here : undefined;
    if (spot && stopLeft !== undefined && same(current(journey.stops.get(stopLeft))?.chapter, from)) {
      // the verse he left from this time, or the time before, or came to: the first of them still in view
      const { left: before, place: cameTo } = journey.stops.get(stopLeft)!;
      const verses = [cameFrom, before && { ...before.chapter, verse: before.named }, cameTo].flatMap((p) => (p?.verse !== undefined && same(p, from) ? [p.verse] : []));
      const named = verses.find((n) => n >= spot.verse && n <= spot.last);
      const { verse, offset, page, pages } = spot;
      change(leftAt(journey, stopLeft, { chapter: from, verse, offset, ...(page !== undefined && { page, pages }), ...(named !== undefined && { named }) }));
    }
    if (inPlace && made !== undefined && sheetDepth() > 0 && before.here !== undefined) beneath = { stop: before.here, entry: trailPlace(), depth: sheetDepth() };
    stamp(hash);
    entries.note();
    const bare = made === undefined ? unheaded() : undefined;
    if (bare) paint(bare.place, bare.id);
    else if (moved || made !== undefined) paint(place, made);
    retake();
    writeLater();
  };

  const take = (move: Move): void => {
    if (journey) follow(move);
    else early.push(move);
  };

  /** the popstates there had been at the last move */
  let popsSeen = pops;

  const moveNow = (event?: Event): void => {
    const popped = pops !== popsSeen || event?.type === 'popstate';
    popsSeen = pops;
    const here = placeOf(window.location.hash);
    if (stepping && popped) {
      const { to, timer } = stepping;
      clearTimeout(timer);
      stepping = undefined;
      // the browser's step came down on another place than the arrow showed: that place is put here
      if (!here || !same(here, to.place)) return open('back', to);
      landing = to.stop;
      try {
        moveNow();
      } finally {
        landing = undefined;
      }
      return;
    }
    const state = window.history.state as { i?: unknown } | null;
    const stop = landing ?? entryStop();
    // an entry he has been on is numbered (src/nav/lastRoute.ts) or carries its stop; a new one reached by a fragment has neither
    const returned = landing !== undefined || (popped && (typeof state?.i === 'number' || stop !== undefined));
    const said = saidNow();
    const spot = spotIn(showing.book, showing.chapter);
    take({ hash: window.location.hash, at: now(), returned, ...(stop !== undefined && { stop }), ...(said && { said }), ...(spot && { spot }) });
  };
  const jumpedHere = (place: HistoryPlace, said: Said): void => {
    const spot = spotIn(showing.book, showing.chapter);
    take({ hash: window.location.hash, at: now(), returned: false, said, inPlace: place, ...(spot && { spot }) });
  };

  /** History was paused, or he goes on. Paused, what is counted so far is written and nothing more is; going on, the journey is the one kept, and the chapter on screen is a stop once he stays on it,
   * as when the app opens. */
  const pauseChanged = (): void => {
    if (!journey || historyPaused() === (frozen !== undefined)) return;
    count(now());
    if (!frozen) {
      write();
      frozen = journey;
    } else {
      journey = frozen;
      frozen = undefined;
      opening = unlessHere(openingAt(showing));
      if (placeOf(window.location.hash)) stamp(window.location.hash);
      beneath = undefined;
    }
    retake();
    show();
  };

  /** A delete or a file brought in: the store is changed after what is waiting to be written, and so is what the tab holds. */
  const edit = async (changeStops: Edit): Promise<void> => {
    await loaded;
    if (!journey) return rewriteStops(changeStops);
    count(now());
    write();
    const done = writes.then(() => rewriteStops(changeStops));
    writes = done.catch(keepFailure);
    journey = edited(journey, changeStops([...journey.stops.values()]));
    if (frozen) frozen = edited(frozen, changeStops([...frozen.stops.values()]));
    beneath = undefined;
    retake();
    show();
    await done;
  };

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
  const unwatchPaused = watchPaused(pauseChanged);
  tellEditor(edit);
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
      if (historyPaused()) frozen = journey;
      show();
      if (typeof opening === 'object') opening = unlessHere(opening);
      stamp(window.location.hash);
      entries.note();
      for (const move of early.splice(0)) follow(move);
      // opened again on a stop with no heading, there is no move to ask for it
      const bare = routeOf(window.location.hash) === 'home' && !linkOf(window.location.hash) ? unheaded() : undefined;
      if (bare) paint(bare.place, bare.id);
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
      clearTimeout(stepping?.timer);
      stepping = undefined;
      clearArrows(step);
      tellJourney(undefined);
      tellEditor(undefined);
      unwatch();
      unwatchPlace();
      unwatchHeard();
      unwatchPaused();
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
