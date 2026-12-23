// tests/unit/history-recorder.test.ts — the recorder of Lampas History (mw-fi2wq9i.2, src/history/recorder.ts): it follows the address and writes stops. The moves are made with the app's own
// openers (src/nav/route.ts), the phone's Back with history.back(), and the clock, the chapter and the paint are the test's.
import 'fake-indexeddb/auto';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Chapter } from '../../src/data/chapter';
import { db, type HistoryStop } from '../../src/data/db';
import { keepStops, listStops } from '../../src/data/repositories/stops';
import { resume } from '../../src/history/journey';
import { historyWritesSettled, startHistoryRecorder, type RecorderSeams } from '../../src/history/recorder';
import { forgetTrail, restoreLastRoute, saveLastRoute } from '../../src/nav/lastRoute';
import { closeVerse, navigate, openHash, openReader, openVerse, replaceHash, watchAddress } from '../support/routes';
import { ASYNC_WAIT_MS } from '../support/timeouts';

const MIN = 60_000;
const DAY = 24 * 60 * MIN;
const T0 = 1_800_000_000_000;

let clock = T0;
const running: Array<() => Promise<void>> = [];
let unkeep: () => void = () => undefined;

/** A chapter as far as the recorder reads it: verse 1 and verse 14, with these headings. */
const chapterWith = (first?: string, later?: string): Chapter =>
  ({ book: 'x', chapter: 1, verses: [{ n: 1, g: [], e: [], ...(first && { h: first }) }, { n: 14, g: [], e: [], ...(later && { h: later }) }] }) as unknown as Chapter;

const HEADINGS: Record<string, [string?, string?]> = { 'jhn/1': ['The Beginning', 'The Word Became Flesh'], 'gen/1': ['The Creation'], 'heb/11': ['By Faith'], 'oba/1': [] };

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
  clock += MIN;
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
  it('records nothing for the chapter the app opens on', async () => {
    await start();
    await after(1, () => replaceHash('#/?b=rom&c=8&view=english&weave=off'));
    expect(await stops()).toEqual([]);
  });

  it('makes a stop of a jump, joined to where he was, and the phone’s Back moves here without a new stop', async () => {
    await start();
    await after(1, read('gen', 1));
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
    await after(1, read('gen', 1));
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
    await after(1, read('gen', 1));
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

  it('makes three chapters turned through one stop with three visits', async () => {
    await start();
    await after(1, read('gen', 1));
    await after(1, read('gen', 2));
    await after(1, read('gen', 3));
    const [gen, ...more] = await stops();
    expect(more).toEqual([]);
    expect(visitsOf(gen)).toEqual(['gen 1', 'gen 2', 'gen 3']);
  });

  it('turns a page across the end of a book', async () => {
    await start();
    await after(1, read('mat', 28));
    await after(1, read('mrk', 1));
    expect((await stops()).map(visitsOf)).toEqual([['mat 28', 'mrk 1']]);
  });

  it('gives a chapter turned back to by the phone’s Back a visit of the same stop', async () => {
    await start();
    await after(1, read('gen', 1));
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
    await after(1, read('jhn', 1, 14));
    expect((await stops())[0].place).toEqual({ book: 'jhn', chapter: 1, verse: 14 });
  });
});

describe('the heading', () => {
  it('is the chapter’s first, in English, or the one over the verse he jumped to, and none where the chapter has none', async () => {
    await start();
    await after(1, read('jhn', 1));
    await after(1, read('gen', 1));
    await after(1, read('jhn', 1, 14));
    await after(1, read('oba', 1));
    expect((await stops()).map((s) => s.heading)).toEqual(['The Beginning', 'The Creation', 'The Word Became Flesh', undefined]);
  });

  it('is left out when the chapter cannot be loaded, and the stop is still kept', async () => {
    await start({ load: () => Promise.reject(new Error('offline')) });
    await after(1, read('jhn', 1));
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

describe('how long he stayed', () => {
  it('counts while the app is visible, and not while it is hidden', async () => {
    await start();
    await after(1, read('jhn', 1));
    await visibility('hidden', 2);
    await visibility('visible', 10);
    await visibility('hidden', 3);
    const [jhn] = await stops();
    expect(jhn.visits.map((v) => v.length)).toEqual([5 * MIN]);
  });

  it('gives the time before a page turn to the chapter he turned from', async () => {
    await start();
    await after(1, read('jhn', 1));
    await after(4, read('jhn', 2));
    await visibility('hidden', 2);
    const [jhn] = await stops();
    expect(jhn.visits.map((v) => v.length)).toEqual([4 * MIN, 2 * MIN]);
  });

  it('is a new visit after thirty minutes away, first of a new sitting, with the way back kept', async () => {
    await start();
    await after(1, read('gen', 1));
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

  it('begins a new sitting with a new visit of the stop he reads on in', async () => {
    await coldOpen();
    await visibility('hidden', 3);
    const [, heb] = await stops();
    expect(heb.visits.map((v) => v.length)).toEqual([MIN, 3 * MIN]);
  });
});
