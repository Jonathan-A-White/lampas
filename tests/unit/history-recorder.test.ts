// tests/unit/history-recorder.test.ts — the recorder of Lampas History (mw-fi2wq9i.2, src/history/recorder.ts): it follows the address and writes stops. The moves are made with the app's own
// openers (src/nav/route.ts), the phone's Back with history.back(), and the clock, the chapter and the paint are the test's.
import 'fake-indexeddb/auto';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Chapter } from '../../src/data/chapter';
import { db, type HistoryStop } from '../../src/data/db';
import { keepStops, listStops } from '../../src/data/repositories/stops';
import { resume } from '../../src/history/journey';
import { arrowsNow, stepAlong } from '../../src/history/arrows';
import { journeyNow, openStop, watchJourney } from '../../src/history/live';
import { historyWritesSettled, startHistoryRecorder, type RecorderSeams } from '../../src/history/recorder';
import { jumpedInPlace } from '../../src/history/means';
import { forgetTrail, restoreLastRoute, saveLastRoute } from '../../src/nav/lastRoute';
import { startEntryNumbers } from '../../src/nav/route';
import { closeVerse, navigate, openHash, openReader, openVerse, replaceHash, watchAddress } from '../support/routes';
import { ASYNC_WAIT_MS } from '../support/timeouts';

const MIN = 60_000;
const DAY = 24 * 60 * MIN;
const T0 = 1_800_000_000_000;
/** Five seconds, in minutes: a first move this soon leaves the chapter the app opened on as no stop (mw-fi2wq9i.3). */
const SOON = 1 / 12;

let clock = T0;
const running: Array<() => Promise<void>> = [];
let unkeep: () => void = () => undefined;

/** A chapter as far as the recorder reads it: verse 1 and verse 14, with these headings. */
const chapterWith = (first?: string, later?: string): Chapter =>
  ({ book: 'x', chapter: 1, verses: [{ n: 1, g: [], e: [], ...(first && { h: first }) }, { n: 14, g: [], e: [], ...(later && { h: later }) }] }) as unknown as Chapter;

const HEADINGS: Record<string, [string?, string?]> = { 'jhn/1': ['The Beginning', 'The Word Became Flesh'], 'gen/1': ['The Creation'], 'heb/11': ['By Faith'], 'oba/1': [],
  'mat/2': ['The Pilgrimage of the Magi'], 'mat/3': ['The Mission of John the Baptist'], 'mat/4': ['The Temptation of Jesus'], 'mat/5': ['The Sermon on the Mount'] };

const load = (book: string, chapter: number): Promise<Chapter> => Promise.resolve(chapterWith(...(HEADINGS[`${book}/${chapter}`] ?? [])));

/** Starts the recorder, and after it what App does on every address change (src/nav/lastRoute.ts saveLastRoute, an effect there, so it runs after the recorder's listener). */
async function start(seams: Partial<RecorderSeams> = {}): Promise<() => Promise<void>> {
  const stop = startHistoryRecorder({ now: () => clock, load, painted: () => Promise.resolve(), ...seams });
  running.push(stop);
  saveLastRoute(window.location.hash);
  unkeep();
  unkeep = watchAddress(() => saveLastRoute(window.location.hash));
  await idle();
  return stop;
}

/** Lets the recorder read the store and write it. */
const idle = historyWritesSettled;

/** A move made after a minute, when the test holds back the paint and so cannot wait for the write. */
function moveOnly(move: () => void): void {
  clock += SOON * MIN;
  move();
}

const timeout = ASYNC_WAIT_MS;
const until = (expectation: () => void | Promise<void>): Promise<void> => vi.waitFor(expectation, { timeout });

/** A move made after `minutes`, then the recorder's work. */
async function after(minutes: number, move: () => void): Promise<void> {
  clock += minutes * MIN;
  move();
  await idle();
}

/** The phone's Back: popstate, then (where the address changed) hashchange. */
async function phoneBack(minutes = 1): Promise<void> {
  clock += minutes * MIN;
  const popped = new Promise<void>((resolve) => window.addEventListener('popstate', () => resolve(), { once: true }));
  window.history.back();
  await popped;
  await idle();
}

async function visibility(state: 'visible' | 'hidden', minutes: number): Promise<void> {
  clock += minutes * MIN;
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(state);
  document.dispatchEvent(new Event('visibilitychange'));
  await idle();
}

const read = (book: string, chapter: number, verse?: number) => () => openReader({ book, chapter, ...(verse !== undefined && { verse }) });

/** The stops in the order he first reached them. */
const stops = async (): Promise<HistoryStop[]> => (await listStops()).sort((a, b) => a.visits[0].start - b.visits[0].start);
const places = (list: HistoryStop[]) => list.map((s) => `${s.place.book} ${s.place.chapter}`);
/** 'Here' as a tab opened now would find it. */
const here = async () => {
  const j = resume(await listStops(), clock);
  const stop = j.here === undefined ? undefined : j.stops.get(j.here);
  return stop && `${stop.place.book} ${stop.place.chapter}`;
};
const visitsOf = (stop: HistoryStop) => stop.visits.map((v) => `${v.chapter.book} ${v.chapter.chapter}`);

beforeEach(async () => {
  clock = T0;
  window.localStorage.clear();
  window.history.replaceState(null, '', '/#/?b=rom&c=8');
  forgetTrail();
  await db.open();
  await db.stops.clear();
});

afterEach(async () => {
  unkeep();
  for (const stop of running.splice(0)) await stop();
  vi.restoreAllMocks();
});

afterAll(() => db.close());

describe('moves that change the address', () => {
  it('records nothing for the chapter the app opens on when he leaves it within ten seconds', async () => {
    await start();
    await after(SOON, () => replaceHash('#/?b=rom&c=8&view=english&weave=off'));
    expect(await stops()).toEqual([]);
  });

  it('makes a stop of a jump, joined to where he was, and the phone’s Back moves here without a new stop', async () => {
    await start();
    await after(SOON, read('gen', 1));
    // a talk link: a new entry at the link's address, which the link opener replaces with the chapter
    await after(1, () => openHash('#/?ref=John.1'));
    await after(0, () => replaceHash('#/?b=jhn&c=1'));
    await phoneBack();

    const [gen, jhn, ...more] = await stops();
    expect(more).toEqual([]);
    expect(places([gen, jhn])).toEqual(['gen 1', 'jhn 1']);
    expect(jhn.parent).toBe(gen.id);
    expect(gen.means).toBe('other');
    expect(await here()).toBe('gen 1');
    expect((window.history.state as { historyStop?: string }).historyStop).toBe(gen.id);
  });

  it('records the phone’s Back, which fires popstate and hashchange, once', async () => {
    await start();
    await after(SOON, read('gen', 1));
    await after(1, read('jhn', 1));
    const events: string[] = [];
    const note = (e: Event) => events.push(e.type);
    window.addEventListener('popstate', note);
    window.addEventListener('hashchange', note);
    await phoneBack();
    window.removeEventListener('popstate', note);
    window.removeEventListener('hashchange', note);
    expect(events).toEqual(['popstate', 'hashchange']);
    const [gen] = await stops();
    expect(gen.visits).toHaveLength(2);
  });

  it('adds no stop and keeps here for the Verse view, Settings and a sheet closed with the phone’s Back', async () => {
    await start();
    await after(SOON, read('gen', 1));
    await after(1, read('jhn', 1));
    const before = await stops();

    await after(1, () => openVerse(3));
    await phoneBack();
    await after(1, () => openVerse(4));
    await after(1, () => closeVerse());
    await after(1, () => navigate('settings'));
    await phoneBack();
    await after(1, () => window.history.pushState({ ...(window.history.state as object), sheet: 1 }, '', window.location.href));
    await phoneBack();

    const now = await stops();
    expect(now.map((s) => s.id)).toEqual(before.map((s) => s.id));
    expect(now.map((s) => s.visits.length)).toEqual(before.map((s) => s.visits.length));
    expect(await here()).toBe('jhn 1');
  });

  it('stays on a Go to made in a sheet when the Reader wrote its view into the sheet’s address first (mw-fi2wq9i.32)', async () => {
    await start();
    // a cross-reference's Open: the Reader has yet to write its view and weave into the new entry
    await after(SOON, read('heb', 11, 3));
    // the chapter picker's sheet takes an entry over it, and only then are the view and weave written, into the sheet's entry alone
    await after(1, () => window.history.pushState({ ...(window.history.state as object | null), sheet: 1 }, '', window.location.href));
    await after(0, () => replaceHash('#/?b=heb&c=11&v=3&view=english&weave=off'));
    // Go to Hebrews 11:20 changes no address, and the sheet then steps back to the entry beneath, whose address is the older one
    await after(0, () => jumpedInPlace({ book: 'heb', chapter: 11, verse: 20 }, { means: 'go-to' }));
    await phoneBack(0);

    const [first, go, ...more] = await stops();
    expect(more).toEqual([]);
    expect([first.place.verse, go.place.verse]).toEqual([3, 20]);
    expect(first.visits).toHaveLength(1);
    expect(journeyNow()?.here).toBe(go.id);
    expect((window.history.state as { historyStop?: string }).historyStop).toBe(go.id);
  });

  it('makes three chapters turned through one stop with three visits', async () => {
    await start();
    await after(SOON, read('gen', 1));
    await after(1, read('gen', 2));
    await after(1, read('gen', 3));
    const [gen, ...more] = await stops();
    expect(more).toEqual([]);
    expect(visitsOf(gen)).toEqual(['gen 1', 'gen 2', 'gen 3']);
  });

  it('turns a page across the end of a book', async () => {
    await start();
    await after(SOON, read('mat', 28));
    await after(1, read('mrk', 1));
    expect((await stops()).map(visitsOf)).toEqual([['mat 28', 'mrk 1']]);
  });

  it('gives a chapter turned back to by the phone’s Back a visit of the same stop', async () => {
    await start();
    await after(SOON, read('gen', 1));
    await after(1, read('gen', 2));
    await phoneBack();
    const [gen, ...more] = await stops();
    expect(more).toEqual([]);
    expect(visitsOf(gen)).toEqual(['gen 1', 'gen 2', 'gen 1']);
  });

  it('keeps fifty jumps of one sitting', async () => {
    await start();
    for (let n = 1; n <= 25; n++) {
      await after(0.1, read('psa', n * 3));
      await after(0.1, read('isa', n * 2));
    }
    const all = await stops();
    expect(all).toHaveLength(50);
    expect(all.slice(1).every((s, i) => s.parent === all[i].id)).toBe(true);
  });

  it('keeps the verse of a jump that names one', async () => {
    await start();
    await after(SOON, read('jhn', 1, 14));
    expect((await stops())[0].place).toEqual({ book: 'jhn', chapter: 1, verse: 14 });
  });
});

describe('the heading', () => {
  it('is the chapter’s first, in English, or the one over the verse he jumped to, and none where the chapter has none', async () => {
    await start();
    await after(SOON, read('jhn', 1));
    await after(1, read('gen', 1));
    await after(1, read('jhn', 1, 14));
    await after(1, read('oba', 1));
    expect((await stops()).map((s) => s.heading)).toEqual(['The Beginning', 'The Creation', 'The Word Became Flesh', undefined]);
  });

  it('is left out when the chapter cannot be loaded, and the stop is still kept', async () => {
    await start({ load: () => Promise.reject(new Error('offline')) });
    await after(SOON, read('jhn', 1));
    const [jhn] = await stops();
    expect(jhn.heading).toBeUndefined();
    expect(places([jhn])).toEqual(['jhn 1']);
  });
});

describe('writing', () => {
  it('starts after the chapter is painted', async () => {
    const order: string[] = [];
    let arrived: (() => void) | undefined;
    let drawn: (() => void) | undefined;
    let frames = 0;
    await start({
      load: (book, chapter) => new Promise((resolve) => (arrived = () => (order.push('chapter'), resolve(chapterWith(`${book} ${chapter}`))))),
      painted: () => new Promise((resolve) => (drawn = () => (order.push(`paint ${++frames}`), resolve()))),
      keep: async (kept) => {
        order.push('write');
        await keepStops(kept);
      },
    });
    moveOnly(read('jhn', 1));
    // the Reader has a frame to itself, then the chapter comes, then it is drawn; only then is anything written
    drawn!();
    await until(() => expect(arrived).toBeDefined());
    drawn = undefined;
    arrived!();
    await until(() => expect(drawn).toBeDefined());
    expect(order).toEqual(['paint 1', 'chapter']);
    drawn!();
    await until(() => expect(order).toEqual(['paint 1', 'chapter', 'paint 2', 'write']));
  });

  it('does not wait for a paint when the page is being hidden', async () => {
    let written = 0;
    const stop = await start({
      painted: () => new Promise(() => undefined),
      keep: async (kept) => {
        written += 1;
        await keepStops(kept);
      },
    });
    moveOnly(read('jhn', 1));
    expect(written).toBe(0);
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    document.dispatchEvent(new Event('visibilitychange'));
    await until(async () => expect(places(await stops())).toEqual(['jhn 1']));
    // a recorder whose paint never comes cannot be waited for after the test
    running.splice(running.indexOf(stop), 1);
    await stop();
  });
});

describe('the heading of a chapter he turned to (mw-fi2wq9i.103)', () => {
  const headings = (stop: HistoryStop) => stop.visits.map((v) => v.heading);
  const BAPTIST = 'The Mission of John the Baptist';

  it('is that chapter’s own, kept on its visit, and the stop keeps the heading of the place he jumped to', async () => {
    await start();
    await after(SOON, read('mat', 2));
    await after(1, read('mat', 3));
    await after(1, read('mat', 4));
    await after(1, read('mat', 5));
    const [mat, ...more] = await stops();
    expect(more).toEqual([]);
    expect(mat.heading).toBe('The Pilgrimage of the Magi');
    expect(headings(mat)).toEqual([undefined, BAPTIST, 'The Temptation of Jesus', 'The Sermon on the Mount']);
  });

  it('is kept for a chapter the voice runs on to', async () => {
    await start();
    await after(SOON, read('mat', 2));
    await after(0, () => openReader({ book: 'mat', chapter: 3 }, { running: true }));
    const [mat] = await stops();
    expect(headings(mat)).toEqual([undefined, BAPTIST]);
  });

  it('is kept for a chapter heard while he is elsewhere', async () => {
    const v = voice();
    await start(v);
    await after(SOON, read('mat', 2));
    await after(1, () => navigate('settings'));
    await v.hear({ book: 'mat', chapter: 5 });
    listen(2);
    await v.hear(null);
    const [mat] = await stops();
    expect(mat.visits.map((visit) => [visit.chapter.chapter, visit.away, visit.heading])).toEqual([[2, undefined, undefined], [5, true, 'The Sermon on the Mount']]);
  });

  it('is kept for a Back that lands on a turned-to chapter', async () => {
    await start();
    await after(SOON, read('mat', 2));
    await after(1, read('mat', 3));
    await after(1, read('gen', 1));
    await phoneBack();
    const [mat] = await stops();
    expect(visitsOf(mat)).toEqual(['mat 2', 'mat 3', 'mat 3']);
    expect(headings(mat)).toEqual([undefined, BAPTIST, BAPTIST]);
  });

  it('is kept for the new visit after thirty minutes away on a turned-to chapter', async () => {
    await start();
    await after(SOON, read('mat', 2));
    await after(1, read('mat', 3));
    await visibility('hidden', 1);
    await visibility('visible', 40);
    await visibility('hidden', 2);
    const [mat] = await stops();
    expect(headings(mat)).toEqual([undefined, BAPTIST, BAPTIST]);
  });
});

describe('how long he stayed', () => {
  it('counts while the app is visible, and not while it is hidden', async () => {
    await start();
    await after(SOON, read('jhn', 1));
    await visibility('hidden', 2);
    await visibility('visible', 10);
    await visibility('hidden', 3);
    const [jhn] = await stops();
    expect(jhn.visits.map((v) => v.length)).toEqual([5 * MIN]);
  });

  it('gives the time before a page turn to the chapter he turned from', async () => {
    await start();
    await after(SOON, read('jhn', 1));
    await after(4, read('jhn', 2));
    await visibility('hidden', 2);
    const [jhn] = await stops();
    expect(jhn.visits.map((v) => v.length)).toEqual([4 * MIN, 2 * MIN]);
  });

  it('is a new visit after thirty minutes away, first of a new sitting, with the way back kept', async () => {
    await start();
    await after(SOON, read('gen', 1));
    await after(1, read('jhn', 1));
    await visibility('hidden', 1);
    await visibility('visible', 40);
    await visibility('hidden', 2);
    const [gen, jhn] = await stops();
    expect(jhn.visits.map((v) => v.length)).toEqual([MIN, 2 * MIN]);
    expect(jhn.parent).toBe(gen.id);
    expect(await here()).toBe('jhn 1');
  });
});

describe('a cold open', () => {
  const yesterday = () => T0 - DAY;
  const stop = (id: string, book: string, chapter: number, at: number, parent?: string): HistoryStop => ({
    id,
    place: { book, chapter },
    means: 'other',
    ...(parent && { parent }),
    visits: [{ chapter: { book, chapter }, start: at, length: MIN, listened: false }],
  });
  const kept = [stop('j', 'jhn', 1, yesterday()), stop('h', 'heb', 11, yesterday() + 2 * MIN, 'j')];

  /** The phone's history as a cold open rebuilds it from the trail kept: John 1, then Hebrews 11, where he was. */
  async function coldOpen(): Promise<void> {
    await keepStops(kept);
    window.localStorage.setItem('lampas.trail', JSON.stringify(['#/?b=jhn&c=1', '#/?b=heb&c=11']));
    window.history.replaceState(null, '', '/');
    restoreLastRoute();
    await start();
  }

  it('records nothing for the rebuilt trail, and a jump is joined to the stop he was on, however old', async () => {
    await coldOpen();
    expect(await stops()).toEqual(kept);
    expect((window.history.state as { historyStop?: string }).historyStop).toBe('h');
    await after(1, read('col', 1));
    const col = (await stops()).at(-1)!;
    expect(col.parent).toBe('h');
  });

  it('makes a new stop, of means back, of a rebuilt entry reached by the phone’s Back', async () => {
    await coldOpen();
    await phoneBack(0);
    const all = await stops();
    expect(places(all)).toEqual(['jhn 1', 'heb 11', 'jhn 1']);
    expect(all[2]).toMatchObject({ means: 'back', parent: 'h' });
  });

  it('is still of means back when the Reader tells of the address before the recorder hears the popstate', async () => {
    // as a Reader drawn by the Back does: its listener was there before the recorder's, and it numbers the entry and tells of it at once
    let stopNumbering = (): void => undefined;
    const drawReader = () => void (stopNumbering = startEntryNumbers());
    window.addEventListener('popstate', drawReader, { once: true });
    try {
      await coldOpen();
      await phoneBack(0);
      expect((await stops()).at(-1)).toMatchObject({ means: 'back', parent: 'h' });
    } finally {
      window.removeEventListener('popstate', drawReader);
      stopNumbering();
    }
  });

  it('begins a new sitting with a new visit of the stop he reads on in', async () => {
    await coldOpen();
    await visibility('hidden', 3);
    const [, heb] = await stops();
    expect(heb.visits.map((v) => v.length)).toEqual([MIN, 3 * MIN]);
  });
});

/** What read aloud is sounding, as the test sets it, and the recorder's ear on it. */
function voice(): Pick<RecorderSeams, 'heard' | 'watchHeard'> & { hear: (place: { book: string; chapter: number } | null) => Promise<void> } {
  let now: { book: string; chapter: number } | null = null;
  const listeners = new Set<() => void>();
  return {
    heard: () => now,
    watchHeard: (listener) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    async hear(place) {
      now = place;
      listeners.forEach((l) => l());
      await idle();
    },
  };
}

/** A minute or more of listening to what is being heard, then what comes next. */
const listen = (minutes: number) => {
  clock += minutes * MIN;
};

describe('the chapter the app opens on', () => {
  const lengths = (list: HistoryStop[]) => list.map((s) => s.visits.reduce((sum, v) => sum + v.length, 0));

  it('is a stop once he has stayed ten seconds, so its time is kept and the first jump from it has a parent', async () => {
    await start();
    await after(5, read('jhn', 1));
    const [rom, jhn, ...more] = await stops();
    expect(more).toEqual([]);
    expect(places([rom, jhn])).toEqual(['rom 8', 'jhn 1']);
    expect(rom.means).toBe('other');
    expect(rom.heading).toBeUndefined();
    expect(rom.parent).toBeUndefined();
    expect(lengths([rom])).toEqual([5 * MIN]);
    expect(jhn.parent).toBe(rom.id);
  });

  it('is the same when the app opens on an address that names no chapter, as the icon on the home screen does', async () => {
    window.history.replaceState(null, '', '/');
    await start();
    // the Reader writes its chapter into the address once it has it (src/nav/readerAddress.ts)
    await after(0, () => replaceHash('#/?b=rom&c=8'));
    await after(5, read('jhn', 1));
    const [rom, jhn, ...more] = await stops();
    expect(more).toEqual([]);
    expect(places([rom, jhn])).toEqual(['rom 8', 'jhn 1']);
    expect(lengths([rom])).toEqual([5 * MIN]);
    expect(jhn.parent).toBe(rom.id);
  });

  it('is the chapter he comes to when, with no history yet, the app opened on another screen', async () => {
    window.history.replaceState(null, '', '/#/settings');
    await start();
    await after(1, () => navigate('home'));
    await after(0, () => replaceHash('#/?b=rom&c=8'));
    await after(5, read('jhn', 1));
    const [rom, jhn, ...more] = await stops();
    expect(more).toEqual([]);
    expect(places([rom, jhn])).toEqual(['rom 8', 'jhn 1']);
    expect(lengths([rom])).toEqual([5 * MIN]);
    expect(jhn.parent).toBe(rom.id);
  });

  it('is the same after a cold open by a link to a chapter that is not ‘here’', async () => {
    await keepStops([{ id: 'y', place: { book: 'gen', chapter: 1 }, means: 'other', visits: [{ chapter: { book: 'gen', chapter: 1 }, start: T0 - DAY, length: MIN, listened: false }] }]);
    window.history.replaceState(null, '', '/#/?ref=Heb.11');
    await start();
    await after(0, () => replaceHash('#/?b=heb&c=11', { means: 'reference' }));
    await after(5, read('col', 1));
    const [y, heb, col, ...more] = await stops();
    expect(more).toEqual([]);
    expect(places([y, heb, col])).toEqual(['gen 1', 'heb 11', 'col 1']);
    expect(heb.parent).toBe('y');
    expect(heb.means).toBe('other');
    expect(lengths([heb])).toEqual([5 * MIN]);
    expect(col.parent).toBe(heb.id);
  });

  it('keeps a verse a cold open’s link names', async () => {
    window.history.replaceState(null, '', '/#/?ref=Heb.11.3');
    await start();
    await after(0, () => replaceHash('#/?b=heb&c=11', { means: 'reference', verse: 3 }));
    await visibility('hidden', 1);
    expect((await stops()).map((s) => s.place)).toEqual([{ book: 'heb', chapter: 11, verse: 3 }]);
  });

  it('makes no stop when he jumps after five seconds: one stop, the one he jumped to', async () => {
    await start();
    await after(SOON, read('jhn', 1));
    await after(5, () => navigate('settings'));
    expect(places(await stops())).toEqual(['jhn 1']);
  });

  it('is stamped on its entry, so the phone’s Back goes back to it', async () => {
    await start();
    await after(5, read('jhn', 1));
    await phoneBack();
    const all = await stops();
    expect(places(all)).toEqual(['rom 8', 'jhn 1']);
    expect(await here()).toBe('rom 8');
  });

  it('adds up across a trip to Settings, and makes no stop for the time on Settings', async () => {
    await start();
    await after(0.1, () => navigate('settings'));
    await phoneBack(10);
    await visibility('hidden', 0.1);
    const [rom, ...more] = await stops();
    expect(more).toEqual([]);
    expect(lengths([rom])).toEqual([0.2 * MIN]);
  });
});

describe('time on another screen', () => {
  const lengthOf = async () => (await stops()).flatMap((s) => s.visits.map((v) => v.length)).reduce((a, b) => a + b, 0);

  it('adds no time to the stop for ten minutes on Settings', async () => {
    await start();
    await after(SOON, read('jhn', 1));
    await after(2, () => navigate('settings'));
    await after(10, () => navigate('home'));
    await visibility('hidden', 1);
    expect(await lengthOf()).toBe(3 * MIN);
  });

  it('adds ten minutes with a sheet open over the Reader', async () => {
    await start();
    await after(SOON, read('jhn', 1));
    await after(2, () => window.history.pushState({ ...(window.history.state as object | null), sheet: 1 }, '', window.location.href));
    await visibility('hidden', 10);
    expect(await lengthOf()).toBe(12 * MIN);
  });
});

describe('read aloud', () => {
  it('crossing two chapters with the Reader open is one stop, marked listened', async () => {
    const heard = voice();
    await start(heard);
    await after(SOON, read('jhn', 1));
    await heard.hear({ book: 'jhn', chapter: 1 });
    listen(3);
    await heard.hear({ book: 'jhn', chapter: 2 });
    await after(0, () => openReader({ book: 'jhn', chapter: 2 }, { running: true }));
    listen(3);
    await heard.hear({ book: 'jhn', chapter: 3 });
    await after(0, () => openReader({ book: 'jhn', chapter: 3 }, { running: true }));
    listen(3);
    await heard.hear(null);
    const [jhn, ...more] = await stops();
    expect(more).toEqual([]);
    expect(visitsOf(jhn)).toEqual(['jhn 1', 'jhn 2', 'jhn 3']);
    expect(jhn.visits.map((v) => v.listened)).toEqual([true, true, true]);
    expect(jhn.visits.map((v) => v.length)).toEqual([3 * MIN, 3 * MIN, 3 * MIN]);
  });

  it('with another screen open is recorded as listened, and ‘here’ does not move', async () => {
    const heard = voice();
    await start(heard);
    await after(SOON, read('jhn', 1));
    await after(1, () => navigate('words'));
    await heard.hear({ book: 'gen', chapter: 1 });
    listen(4);
    await heard.hear({ book: 'gen', chapter: 2 });
    listen(4);
    await heard.hear(null);
    expect(await here()).toBe('jhn 1');
    const [jhn, ...more] = await stops();
    expect(more).toEqual([]);
    expect(jhn.visits.filter((v) => v.listened).map((v) => [`${v.chapter.book} ${v.chapter.chapter}`, v.length, v.away])).toEqual([
      ['gen 1', 4 * MIN, true],
      ['gen 2', 4 * MIN, true],
    ]);
    // back on the Reader, his own visit goes on, and the next page turn is one of that chapter's
    await after(1, () => navigate('home'));
    await visibility('hidden', 2);
    await visibility('visible', 1);
    await after(1, () => openReader({ book: 'jhn', chapter: 2 }));
    const [again] = await stops();
    expect(again.visits.filter((v) => !v.away).map((v) => [`${v.chapter.book} ${v.chapter.chapter}`, v.length])).toEqual([
      ['jhn 1', 4 * MIN],
      ['jhn 2', 0],
    ]);
  });

  it('keeps counting while the page is hidden', async () => {
    const heard = voice();
    await start(heard);
    await after(SOON, read('jhn', 1));
    await heard.hear({ book: 'jhn', chapter: 1 });
    await visibility('hidden', 1);
    listen(20);
    await heard.hear(null);
    const [jhn] = await stops();
    expect(jhn.visits.map((v) => [v.length, v.listened])).toEqual([[21 * MIN, true]]);
  });

  it('paused with the page hidden counts no more', async () => {
    const heard = voice();
    await start(heard);
    await after(SOON, read('jhn', 1));
    await heard.hear({ book: 'jhn', chapter: 1 });
    await visibility('hidden', 1);
    listen(2);
    await heard.hear(null);
    listen(20);
    await visibility('visible', 0);
    await visibility('hidden', 0);
    const [jhn] = await stops();
    expect(jhn.visits.map((v) => v.length)).toEqual([3 * MIN]);
  });

  it('that runs on hidden is kept as it goes, so an app the phone kills loses little', async () => {
    const heard = voice();
    await start(heard);
    await after(SOON, read('jhn', 1));
    await heard.hear({ book: 'jhn', chapter: 1 });
    await visibility('hidden', 0);
    listen(5);
    // the next verse: nothing changes in what is heard, and what has been counted is written
    await heard.hear({ book: 'jhn', chapter: 1 });
    const [jhn] = await stops();
    expect(jhn.visits.map((v) => v.length)).toEqual([5 * MIN]);
  });
});

describe('a tap on a stop of the thread', () => {
  const chapterNow = () => window.location.hash.replace(/^#\/\?/, '').replace(/&view.*/, '');
  const tap = async (place: string) => {
    const stop = (await stops()).find((s) => `${s.place.book} ${s.place.chapter}` === place)!;
    await after(1, () => openStop(stop));
  };

  it('on the line he is on moves here and adds no stop, as a new Back step', async () => {
    await start();
    await after(SOON, read('gen', 1));
    await after(1, read('jhn', 1));
    await after(1, read('jhn', 2));
    await after(1, read('heb', 11));
    await after(1, () => navigate('history'));
    const length = window.history.length;
    await tap('jhn 1');
    // the page he left it on, as the arrows do
    expect(chapterNow()).toBe('b=jhn&c=2');
    expect(window.history.length).toBe(length + 1);
    expect(await here()).toBe('jhn 1');
    expect(await stops()).toHaveLength(3);
    await after(1, () => navigate('history'));
    await tap('heb 11');
    expect(chapterNow()).toBe('b=heb&c=11');
    expect(await stops()).toHaveLength(3);
    expect(places([journeyNow()!.stops.get(journeyNow()!.here!)!])).toEqual(['heb 11']);
  });

  it('on the stop he is on opens it again, and it is no new visit', async () => {
    await start();
    await after(SOON, read('gen', 1));
    await after(1, () => navigate('history'));
    await tap('gen 1');
    expect(chapterNow()).toBe('b=gen&c=1');
    const kept = await stops();
    expect(kept).toHaveLength(1);
    expect(kept[0].visits).toHaveLength(1);
  });

  it('of another branch is a new stop, joined to where he was', async () => {
    await start();
    await after(SOON, read('gen', 1));
    await after(1, read('jhn', 1));
    await after(1, read('heb', 11));
    await after(1, () => stepAlong('back'));
    await until(() => expect(chapterNow()).toBe('b=jhn&c=1'));
    await after(1, read('col', 1));
    await after(1, () => navigate('history'));
    await tap('heb 11');
    expect(chapterNow()).toBe('b=heb&c=11');
    const kept = await stops();
    expect(places(kept)).toEqual(['gen 1', 'jhn 1', 'heb 11', 'col 1', 'heb 11']);
    expect(kept[4].parent).toBe(kept[3].id);
  });

  it('is heard by the screens as it moves, and by nobody once the recorder has stopped', async () => {
    const stop = await start();
    const heard = vi.fn();
    const off = watchJourney(heard);
    await after(SOON, read('gen', 1));
    expect(heard).toHaveBeenCalled();
    expect(journeyNow()!.stops.size).toBe(1);
    await stop();
    off();
    expect(journeyNow()).toBeUndefined();
  });
});

describe('the arrows at the foot', () => {
  const chapterNow = () => window.location.hash.replace(/^#\/\?/, '').replace(/&view.*/, '');
  const shown = () => {
    const { back, forward } = arrowsNow();
    const name = (to: typeof back) => to && `${to.place.book} ${to.place.chapter}${to.place.verse === undefined ? '' : `:${to.place.verse}`}`;
    return [name(back), name(forward)];
  };
  /** Taps an arrow and waits for it to have landed. */
  async function tap(way: 'back' | 'forward', want: string): Promise<void> {
    clock += MIN;
    stepAlong(way);
    await until(() => expect(chapterNow()).toBe(want));
    await idle();
  }

  it('go back and forward along the stops he has, add none, and have nowhere to go at the ends', async () => {
    await start();
    expect(shown()).toEqual([undefined, undefined]);
    await after(SOON, read('gen', 1));
    await after(1, read('jhn', 1));
    await after(1, read('heb', 11));
    expect(shown()).toEqual(['jhn 1', undefined]);
    await tap('back', 'b=jhn&c=1');
    expect(shown()).toEqual(['gen 1', 'heb 11']);
    await tap('back', 'b=gen&c=1');
    expect(shown()).toEqual([undefined, 'jhn 1']);
    await tap('forward', 'b=jhn&c=1');
    await tap('forward', 'b=heb&c=11');
    expect(shown()).toEqual(['jhn 1', undefined]);
    expect(places(await stops())).toEqual(['gen 1', 'jhn 1', 'heb 11']);
  });

  it('Back over the pages turned in a stop goes to the page he left in the one before, in one step', async () => {
    await start();
    await after(SOON, read('gen', 1));
    await after(1, read('jhn', 1));
    await after(1, read('jhn', 2));
    await after(1, read('jhn', 3));
    await after(1, read('heb', 11));
    expect(shown()).toEqual(['jhn 3', undefined]);
    await tap('back', 'b=jhn&c=3');
    await tap('back', 'b=gen&c=1');
    expect(shown()).toEqual([undefined, 'jhn 3']);
    await tap('forward', 'b=jhn&c=3');
    expect(await stops()).toHaveLength(3);
  });

  it('Back goes to the place after the app was closed, with nothing of it in the browser’s own history', async () => {
    const at = (book: string, chapter: number, start: number, more: Partial<HistoryStop>): HistoryStop => ({ id: book, place: { book, chapter }, means: 'picker', visits: [{ chapter: { book, chapter }, start, length: MIN, listened: false }], ...more });
    await keepStops([at('gen', 1, T0 - DAY - 9 * MIN, { ahead: 'jhn', left: { chapter: { book: 'gen', chapter: 1 }, verse: 14, offset: -20, named: 14 } }), at('jhn', 1, T0 - DAY, { parent: 'gen' })]);
    window.history.replaceState(null, '', '/#/?b=jhn&c=1');
    await start();
    expect(shown()).toEqual(['gen 1:14', undefined]);
    const length = window.history.length;
    await tap('back', 'b=gen&c=1');
    expect(window.history.length).toBe(length);
    expect(shown()).toEqual([undefined, 'jhn 1']);
    await tap('forward', 'b=jhn&c=1');
    expect(await stops()).toHaveLength(2);
  });

  it('a step that comes down on another place than the arrow showed is put right', async () => {
    await start();
    await after(SOON, read('gen', 1));
    await after(1, read('jhn', 1));
    // the entry behind is another place than the one it was
    vi.spyOn(window.history, 'go').mockImplementation(() => {
      window.history.replaceState({ i: 0 }, '', '/#/?b=rom&c=8');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    await tap('back', 'b=gen&c=1');
    expect(await here()).toBe('gen 1');
    expect(await stops()).toHaveLength(2);
  });

  it('go between two verses of one chapter without a new entry', async () => {
    await start();
    await after(SOON, read('gen', 1));
    await after(1, () => jumpedInPlace({ book: 'gen', chapter: 1, verse: 14 }, { means: 'go-to' }));
    expect(shown()).toEqual(['gen 1', undefined]);
    const length = window.history.length;
    await after(1, () => stepAlong('back'));
    expect(shown()).toEqual([undefined, 'gen 1:14']);
    await after(1, () => stepAlong('forward'));
    expect(shown()).toEqual(['gen 1', undefined]);
    expect(window.history.length).toBe(length);
    expect(await stops()).toHaveLength(2);
  });

  it('show nowhere to go once the recorder has stopped', async () => {
    const stop = await start();
    await after(SOON, read('gen', 1));
    await after(1, read('jhn', 1));
    await stop();
    expect(shown()).toEqual([undefined, undefined]);
  });
});
