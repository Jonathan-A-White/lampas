// tests/unit/history-store.test.ts — the store of Lampas History (mw-fi2wq9i.1): the Dexie table `stops` added at version 36, and repositories/stops.ts, which owns it.
import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';
import { db, type HistoryPlace, type HistoryStop } from '../../src/data/db';
import { keepStops, listStops, stopsSince } from '../../src/data/repositories/stops';
import { back, emptyJourney, headed, jump, resume, stay, turn, within, type Stop } from '../../src/history/journey';

afterAll(() => db.close());

const V35 = {
  words: 'lemma, lesson, state, *lemmas', meta: 'key', settings: 'key', results: '++id, [lemma+when]', answers: '++id, [ref+when]', talks: '++id, [ref+when]', drills: '++id, lemma, [lemma+step]',
  readings: 'ref', grammarKnown: 'term', reviews: '[kind+id], due, kind', grammarLevels: 'id, level', usage: 'key, day, name', tips: 'id, status', talkPictures: '++id, turnId',
  shares: 'id, createdAt', requests: 'txid, sentAt, status', readingHistory: '++id, ref, [lang+at]', missTally: '[lang+unit], lang', ladder: 'lang', drillRuns: '++id, ideaId, at',
  passageLessons: 'key, state', pictureRefs: 'hash, at', talkSummaries: 'ref', library: 'id, kind', exportRows: 'resource', verseLists: '++id, created', recalls: '++id, [ref+lang], when',
  diagrams: '[ref+lang+version]', readingSets: 'id',
};

/** One row for every table of version 35, with each table's key and indexed fields. */
const ROWS: Record<keyof typeof V35, object> = {
  words: { lemma: 'λόγος', lang: 'grc', lemmas: ['λόγος'], gloss: 'word', lesson: 1, state: 'solid', since: 10 },
  meta: { key: 'wordsSeeded', value: 'yes' },
  settings: { key: 'readerView', value: 'greek' },
  results: { id: 1, lemma: 'λόγος', when: 30, right: true },
  answers: { id: 2, ref: 'jhn.1.1', question: 'q', answer: 'a', words: [], when: 31 },
  talks: { id: 3, ref: 'jhn.1', q: 'q', a: 'a', words: [], when: 32 },
  drills: { id: 4, lemma: 'λόγος', step: 'case', when: 33, right: false },
  readings: { ref: 'rom.8.28', verdict: 'good', words: [], note: '', when: 34 },
  grammarKnown: { term: 'genitive', since: 35 },
  reviews: { kind: 'verse', id: 'en:Jer.17.9', step: 6, due: 9_000_000, lastWhen: 36, lapses: 0, rights: 0 },
  grammarLevels: { id: 'case-genitive', level: 'solid', since: 37, how: 'placement' },
  usage: { key: '2026-10-01|verse-selected', day: '2026-10-01', name: 'verse-selected', count: 3 },
  tips: { id: 'try-review', title: 't', body: 'b', day: '2026-10-01', status: 'open' },
  talkPictures: { id: 5, turnId: 3, data: 'abc' },
  shares: { id: 's1', createdAt: 38 },
  requests: { txid: 't1', sentAt: 39, status: 'sent' },
  readingHistory: { id: 6, ref: 'rom.8.28', lang: 'el', verdict: 'good', words: [], at: 40 },
  missTally: { lang: 'el', unit: 'ei', count: 2 },
  ladder: { lang: 'el', showing: 'rom.8.28', skipped: [] },
  drillRuns: { id: 7, ideaId: 'case-genitive', at: 41 },
  passageLessons: { key: 'rom.8', state: 'open' },
  pictureRefs: { hash: 'h1', at: 42, refs: ['Rom.8.28'] },
  talkSummaries: { ref: 'jhn.1', summary: 's', covered: 1, when: 43 },
  library: { id: 'LLS:1', kind: 'bible', state: 'on', since: 44 },
  exportRows: { resource: 'LLS:1', type: 'Bible', title: 'T', series: '', languages: [], refs: [], matched: true },
  verseLists: { id: 8, name: 'Refuge', refs: ['Ps.62.1'], created: 45, updated: 46 },
  recalls: { id: 9, ref: 'Jer.17.9', lang: 'en', when: 47, rung: 0, score: 1, missed: [], asked: [], gap: 0, how: 'said' },
  diagrams: { ref: 'John 1:1', lang: 'greek', version: '1', diagram: { root: 'x' }, at: 48 },
  readingSets: { id: 'mine', name: 'Mine', choices: { 'rev 3:2': 1 } },
};

describe('the version 36 table of stops', () => {
  it('is keyed by the stop id and indexed by the last time he was there', async () => {
    await db.open();
    expect(db.verno).toBe(36);
    expect(db.stops.schema.primKey.name).toBe('id');
    expect(db.stops.schema.primKey.auto).toBe(false);
    expect(db.stops.schema.idxByName['last']).toBeDefined();
  });

  it('opens a version 35 database with data in every table and leaves every row unchanged', async () => {
    db.close();
    await Dexie.delete('lampas');
    const old = new Dexie('lampas');
    old.version(35).stores(V35);
    await old.open();
    const before: Record<string, unknown[]> = {};
    for (const [name, row] of Object.entries(ROWS)) {
      await old.table(name).put(structuredClone(row));
      before[name] = await old.table(name).toArray();
    }
    old.close();

    await db.open();
    expect(db.verno).toBe(36);
    expect(db.tables.map((t) => t.name).sort()).toEqual([...Object.keys(V35), 'stops'].sort());
    for (const [name, row] of Object.entries(ROWS)) {
      expect(await db.table(name).toArray(), name).toEqual([row]);
      expect(await db.table(name).toArray(), name).toEqual(before[name]);
    }
    expect(await listStops()).toEqual([]);
  });
});

const MIN = 60_000;
const JHN1: HistoryPlace = { book: 'jhn', chapter: 1 };
const HEB11: HistoryPlace = { book: 'heb', chapter: 11 };

/** The repository's stop and journey.ts's generic one are the same shape: typecheck fails here when they part. */
const asJourneyStop = (s: HistoryStop): Stop<HistoryPlace> => s;
const asStoreStop = (s: Stop<HistoryPlace>): HistoryStop => s;

const byId = (stops: readonly HistoryStop[]) => [...stops].sort((a, b) => a.id.localeCompare(b.id));

describe('the stops repository', () => {
  beforeEach(async () => {
    await db.open();
    await db.stops.clear();
  });

  it('keeps a stop’s place, heading, parent, means and visits through a close and reopen', async () => {
    let j = jump(emptyJourney<HistoryPlace>(), { id: 'j', place: { ...JHN1, verse: 14 }, chapter: JHN1, heading: 'The Beginning', means: 'picker', at: 1000 });
    j = stay(j, { id: 'x', ms: 2 * MIN, at: 1000 + 2 * MIN });
    j = turn(j, { id: 'x', chapter: { book: 'jhn', chapter: 2 }, at: 1000 + 2 * MIN, listened: true });
    j = headed(jump(j, { id: 'h', place: HEB11, means: 'talk', at: 1000 + 3 * MIN }), 'h', 'By Faith');
    j = back(j, 1000 + 4 * MIN);
    await keepStops([...j.stops.values()].map(asStoreStop));

    db.close();
    await db.open();

    const kept = byId(await listStops());
    expect(kept).toEqual(byId([...j.stops.values()].map(asStoreStop)));
    expect(kept[0]).toEqual({ id: 'h', place: HEB11, heading: 'By Faith', parent: 'j', means: 'talk', visits: [{ chapter: HEB11, start: 1000 + 3 * MIN, length: 0, listened: false }] });
    expect(kept[1]).toMatchObject({ id: 'j', place: { book: 'jhn', chapter: 1, verse: 14 }, heading: 'The Beginning', means: 'picker', ahead: 'h' });
    expect(kept[1].visits).toEqual([
      { chapter: JHN1, start: 1000, length: 2 * MIN, listened: false },
      { chapter: { book: 'jhn', chapter: 2 }, start: 1000 + 2 * MIN, length: 0, listened: true },
      { chapter: { book: 'jhn', chapter: 2 }, start: 1000 + 4 * MIN, length: 0, listened: false },
    ]);
    expect(resume(kept.map(asJourneyStop), 1000 + 5 * MIN).here).toBe('j');
  });

  it('writes a stop again over the one of its id', async () => {
    const stop: HistoryStop = { id: 'a', place: JHN1, means: 'other', visits: [{ chapter: JHN1, start: 10, length: 0, listened: false }] };
    await keepStops([stop]);
    await keepStops([{ ...stop, heading: 'The Beginning' }]);
    expect(await listStops()).toEqual([{ ...stop, heading: 'The Beginning' }]);
  });
});

describe('a window of time, across midnight away from UTC', () => {
  const zone = process.env.TZ;
  beforeEach(async () => {
    process.env.TZ = 'America/New_York';
    await db.open();
    await db.stops.clear();
  });
  afterEach(() => {
    process.env.TZ = zone;
  });

  it('returns every stop with a visit inside the local day', async () => {
    const local = (day: number, hour: number, minute = 0) => new Date(2026, 11, day, hour, minute).getTime();
    expect(new Date(local(22, 0)).getTimezoneOffset()).toBe(300);
    const stop = (id: string, ...visits: Array<[number, number]>): HistoryStop => ({
      id,
      place: JHN1,
      means: 'other',
      visits: visits.map(([start, length]) => ({ chapter: JHN1, start, length, listened: false })),
    });
    await keepStops([
      stop('yesterday', [local(21, 20), 5 * MIN]),
      // 23:50 and 00:10 local are both 22 December in UTC: only the local day parts them
      stop('before-midnight', [local(21, 23, 50), 5 * MIN]),
      stop('over-midnight', [local(21, 23, 55), 10 * MIN]),
      stop('after-midnight', [local(22, 0, 10), MIN]),
      stop('came-back', [local(20, 9), MIN], [local(22, 8), MIN]),
      stop('tomorrow', [local(23, 0), MIN]),
    ]);

    const from = local(22, 0);
    const to = local(23, 0);
    const stops = await stopsSince(from);
    expect(within(stops.map(asJourneyStop), from, to).map((s) => s.id)).toEqual(['over-midnight', 'after-midnight', 'came-back']);
    // the store has already let go what ended before the window
    expect(stops.map((s) => s.id).sort()).toEqual(['after-midnight', 'came-back', 'over-midnight', 'tomorrow']);

    const eve = within((await stopsSince(local(21, 0))).map(asJourneyStop), local(21, 0), from);
    expect(eve.map((s) => s.id)).toEqual(['yesterday', 'before-midnight', 'over-midnight']);
  });
});
