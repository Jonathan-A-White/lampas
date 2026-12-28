// tests/unit/history-file.test.ts — History is his (mw-fi2wq9i.12): the file it is downloaded to and brought in from (src/history/file.ts), the rules of deleting (src/history/journey.ts), the
// store's rewrite (repositories/stops.ts) and what the recorder keeps while History is paused and after an edit (src/history/recorder.ts).
import 'fake-indexeddb/auto';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { db, type HistoryPlace, type HistoryStop } from '../../src/data/db';
import { keepStops, listStops, rewriteStops } from '../../src/data/repositories/stops';
import { historyFileName, HISTORY_FILE_VERSION, mergeStops, readHistoryFile, writeHistoryFile } from '../../src/history/file';
import { back, edited, emptyJourney, jump, stay, turn, withoutStops, withoutVisits, type Journey } from '../../src/history/journey';
import { editHistory, journeyNow } from '../../src/history/live';
import { setHistoryPaused } from '../../src/history/paused';
import { visitedNow } from '../../src/history/tutorFact';
import { ASYNC_WAIT_MS } from '../support/timeouts';
import { historyWritesSettled, startHistoryRecorder } from '../../src/history/recorder';
import { arrowsNow, stepAlong } from '../../src/history/arrows';

afterAll(() => db.close());

const MIN = 60_000;
const timeout = ASYNC_WAIT_MS;
const AT = Date.UTC(2026, 11, 21, 7, 10);
const place = (book: string, chapter: number, verse?: number): HistoryPlace => ({ book, chapter, ...(verse !== undefined && { verse }) });

/** Genesis 1, then John 1 from it (with its heading, pages turned to John 2), then Hebrews 11 from John, Back, and Colossians 1: John has two children. */
function walk(): Journey<HistoryPlace> {
  let j = emptyJourney<HistoryPlace>();
  j = jump(j, { id: 'gen', place: place('gen', 1), heading: 'The Creation', means: 'picker', at: AT });
  j = stay(j, { id: 'x', ms: 9 * MIN, at: AT + 9 * MIN });
  j = jump(j, { id: 'jhn', place: place('jhn', 1, 1), chapter: place('jhn', 1), heading: 'The Beginning', means: 'reference', at: AT + 10 * MIN, from: place('gen', 1, 3) });
  j = turn(j, { id: 'x', chapter: place('jhn', 2), at: AT + 12 * MIN });
  j = stay(j, { id: 'x', ms: MIN, at: AT + 13 * MIN });
  j = jump(j, { id: 'heb', place: place('heb', 11, 3), chapter: place('heb', 11), heading: 'By Faith', means: 'reference', at: AT + 14 * MIN });
  j = back(j, AT + 15 * MIN);
  j = jump(j, { id: 'col', place: place('col', 1, 16), chapter: place('col', 1), means: 'talk', at: AT + 16 * MIN });
  return j;
}
const stopsOf = (j: Journey<HistoryPlace>): HistoryStop[] => [...j.stops.values()];
const byId = (stops: readonly HistoryStop[]) => Object.fromEntries(stops.map((s) => [s.id, s]));

describe('the file', () => {
  const text = writeHistoryFile(stopsOf(walk()), AT);

  it('carries a version number and its name the date', () => {
    expect(JSON.parse(text)).toMatchObject({ app: 'lampas', kind: 'history', version: HISTORY_FILE_VERSION });
    expect(historyFileName(AT)).toBe('lampas-history-2026-12-21.json');
  });

  it('brought in on an empty phone gives the same stops, visits, branches and headings', () => {
    const read = readHistoryFile(text);
    expect(read.ok).toBe(true);
    if (!read.ok) return;
    const merged = mergeStops([], read.stops);
    expect(merged.stops).toEqual(stopsOf(walk()));
    expect(merged).toMatchObject({ added: 4, updated: 0 });
  });

  it('keeps the heading of a visit of another chapter, and reads a file without one (mw-fi2wq9i.103)', () => {
    const stops = stopsOf(walk()).map((s) => (s.id === 'jhn' ? { ...s, visits: s.visits.map((v) => (v.chapter.chapter === 2 ? { ...v, heading: 'The Wedding at Cana' } : v)) } : s));
    const read = readHistoryFile(writeHistoryFile(stops, AT));
    expect(read).toEqual({ ok: true, stops });
    // the walk's own file has no visit heading: it still comes in
    const old = readHistoryFile(text);
    expect(old).toEqual({ ok: true, stops: stopsOf(walk()) });
  });

  it('brought in twice adds nothing', () => {
    const read = readHistoryFile(text);
    if (!read.ok) throw new Error('refused');
    const once = mergeStops([], read.stops).stops;
    const twice = mergeStops(once, read.stops);
    expect(twice).toMatchObject({ added: 0, updated: 0 });
    expect(twice.stops).toEqual(once);
    // and the same file on the phone it came from
    expect(mergeStops(stopsOf(walk()), read.stops)).toMatchObject({ added: 0, updated: 0 });
  });

  it('adds the visits a phone does not have to a stop it has, and keeps the longer stay of one it has', () => {
    const kept = byId(stopsOf(walk()));
    const gen = kept.gen;
    const brought = [{ ...gen, visits: [{ ...gen.visits[0], length: 20 * MIN }, { chapter: place('gen', 2), start: AT + 60 * MIN, length: MIN, listened: false }] }];
    const merged = mergeStops([gen], brought);
    expect(merged).toMatchObject({ added: 0, updated: 1 });
    expect(merged.stops[0].visits.map((v) => [v.chapter.chapter, v.length])).toEqual([[1, 20 * MIN], [2, MIN]]);
  });

  it('never makes a circle of parents', () => {
    const [a, b] = [
      { id: 'a', place: place('gen', 1), means: 'other' as const, parent: 'b', visits: [{ chapter: place('gen', 1), start: AT, length: 0, listened: false }] },
      { id: 'b', place: place('gen', 2), means: 'other' as const, visits: [{ chapter: place('gen', 2), start: AT, length: 0, listened: false }] },
    ];
    // b is new here and says it came from a, which came from b
    const merged = byId(mergeStops([a], [{ ...b, parent: 'a' }]).stops);
    expect(merged.b.parent).toBeUndefined();
  });

  it('refuses a newer file, a broken one and one of something else', () => {
    const file = JSON.parse(text);
    const why = (t: string) => {
      const read = readHistoryFile(t);
      return read.ok ? 'read' : read.why;
    };
    expect(why(JSON.stringify({ ...file, version: HISTORY_FILE_VERSION + 1, stops: 'a new shape' }))).toBe('newer');
    expect(why(text.slice(0, text.length / 2))).toBe('broken');
    expect(why('not json at all')).toBe('broken');
    expect(why(JSON.stringify({ ...file, stops: [{ id: 'x' }] }))).toBe('broken');
    expect(why(JSON.stringify({ ...file, version: 'one' }))).toBe('broken');
    expect(why(JSON.stringify({ ...file, stops: [file.stops[0], file.stops[0]] }))).toBe('broken');
    expect(why(JSON.stringify({ ...file, stops: [{ ...file.stops[0], id: 'a', parent: 'b' }, { ...file.stops[0], id: 'b', parent: 'a' }] }))).toBe('broken');
    expect(why(JSON.stringify({ app: 'lampas', version: 3, notes: [] }))).toBe('other');
    expect(why('[1,2]')).toBe('other');
    expect(readHistoryFile(text, (book) => book !== 'col')).toEqual({ ok: false, why: 'broken' });
  });
});

describe('deleting', () => {
  it('joins the children of a stop in the middle to its parent, and Forward goes on down', () => {
    const next = byId(withoutStops(stopsOf(walk()), new Set(['jhn'])));
    expect(Object.keys(next).sort()).toEqual(['col', 'gen', 'heb']);
    expect(next.heb.parent).toBe('gen');
    expect(next.col.parent).toBe('gen');
    // Forward from Genesis was to John, and John's last was Colossians
    expect(next.gen.ahead).toBe('col');
    // the verse he left John from is gone with John
    expect(next.col.from).toBeUndefined();
  });

  it('leaves a child of a deleted first stop at the top of its own thread', () => {
    const next = byId(withoutStops(stopsOf(walk()), new Set(['gen'])));
    expect(next.jhn.parent).toBeUndefined();
    expect(next.jhn.from).toBeUndefined();
  });

  it("moves 'here' to the parent when 'here' is deleted", () => {
    const j = walk();
    expect(j.here).toBe('col');
    const after = edited(j, withoutStops(stopsOf(j), new Set(['col'])));
    expect(after.here).toBe('jhn');
    // and up past every one that goes
    expect(edited(j, withoutStops(stopsOf(j), new Set(['col', 'jhn']))).here).toBe('gen');
    expect(edited(j, []).here).toBeUndefined();
  });

  it('of a day takes the visits begun on it, and the stops with none left', () => {
    let j = walk();
    j = turn(j, { id: 'x', chapter: place('col', 2), at: AT + 24 * 60 * MIN });
    const day = (v: { start: number }) => v.start >= AT - 60 * MIN && v.start < AT + 12 * 60 * MIN;
    const next = withoutVisits(stopsOf(j), day);
    expect(next.map((s) => s.id)).toEqual(['col']);
    expect(next[0].visits.map((v) => v.chapter.chapter)).toEqual([2]);
    expect(next[0].parent).toBeUndefined();
  });

  it('rewrites the store: what goes is deleted, what changes is written, delete all leaves no row', async () => {
    await db.open();
    await db.stops.clear();
    await keepStops(stopsOf(walk()));
    await rewriteStops((stops) => withoutStops(stops, new Set(['jhn'])));
    expect((await listStops()).map((s) => s.id).sort()).toEqual(['col', 'gen', 'heb']);
    expect((await db.stops.get('col'))?.parent).toBe('gen');
    await rewriteStops(() => []);
    expect(await db.stops.count()).toBe(0);
  });
});

describe('the recorder', () => {
  let clock = AT;
  let stopRecorder: (() => Promise<void>) | undefined;
  const goTo = async (book: string, chapter: number): Promise<void> => {
    clock += MIN;
    window.location.hash = `#/?b=${book}&c=${chapter}`;
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await historyWritesSettled();
  };
  const start = async (): Promise<void> => {
    stopRecorder = startHistoryRecorder({ now: () => clock, load: () => Promise.reject(new Error('no chapter')), painted: () => Promise.resolve(), heard: () => null, watchHeard: () => () => undefined });
    await historyWritesSettled();
  };
  const kept = async (): Promise<string[]> => (await listStops()).map((s) => `${s.place.book} ${s.place.chapter}`).sort();

  beforeEach(async () => {
    clock = AT;
    setHistoryPaused(false);
    window.history.replaceState(null, '', '#/?b=rom&c=8');
    await db.open();
    await db.stops.clear();
    await start();
  });
  afterEach(async () => {
    await stopRecorder?.();
    setHistoryPaused(false);
  });

  it('writes no stop while paused, keeps the arrows, and goes on where it left off', async () => {
    await goTo('gen', 1);
    await goTo('jhn', 1);
    const before = await db.stops.toArray();
    setHistoryPaused(true);
    await goTo('heb', 11);
    clock += 5 * MIN;
    await goTo('col', 1);
    expect(await db.stops.toArray()).toEqual(before);
    // the screens are told only what is kept
    expect([...journeyNow()!.stops.values()].map((s) => s.place.book).sort()).toEqual(['gen', 'jhn', 'rom']);
    // the arrows still go back through what he did while paused
    expect(arrowsNow().back?.place.book).toBe('heb');
    stepAlong('back');
    await vi.waitFor(() => expect(window.location.hash).toContain('b=heb'), { timeout });
    setHistoryPaused(false);
    // the chapter on screen as he goes on is a stop once he has stayed on it, as when the app opens; what else he opened while paused is gone
    await goTo('psa', 8);
    expect(await kept()).toEqual(['gen 1', 'heb 11', 'jhn 1', 'psa 8', 'rom 8']);
    const stops = await listStops();
    const of = (book: string) => stops.find((s) => s.place.book === book)!;
    expect(of('heb').parent).toBe(of('jhn').id);
    expect(of('psa').parent).toBe(of('heb').id);
  });

  it('tells the tutor he has paused it, when it asks to read it', async () => {
    await goTo('gen', 1);
    expect(await visitedNow()).not.toHaveProperty('paused');
    setHistoryPaused(true);
    expect(await visitedNow()).toMatchObject({ paused: true });
  });

  it('starts paused when the phone was left paused', async () => {
    await goTo('gen', 1);
    await stopRecorder?.();
    setHistoryPaused(true);
    await start();
    await goTo('jhn', 1);
    expect(await kept()).toEqual(['gen 1', 'rom 8']);
  });

  it('does not write back a stop deleted through it', async () => {
    await goTo('gen', 1);
    await goTo('jhn', 1);
    const jhn = (await listStops()).find((s) => s.place.book === 'jhn')!;
    await editHistory((stops) => withoutStops(stops, new Set([jhn.id])));
    expect(await kept()).toEqual(['gen 1', 'rom 8']);
    expect(journeyNow()!.here).toBe(jhn.parent);
    await goTo('heb', 11);
    expect(await kept()).toEqual(['gen 1', 'heb 11', 'rom 8']);
    await editHistory(() => []);
    expect(await db.stops.count()).toBe(0);
    expect(journeyNow()!.stops.size).toBe(0);
  });
});
