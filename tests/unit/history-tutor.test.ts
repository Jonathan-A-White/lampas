// tests/unit/history-tutor.test.ts — the tutor reads History only when it asks, and only while its switch is on (mw-fi2wq9i.11, src/history/tutorFact.ts): the fact `visited` finds stops by heading
// and by plain words for time, newest first, at most 30 with how many more there are; with the switch off it says only that his history is off; and it rides in no request that did not ask for it.
import 'fake-indexeddb/auto';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { db, type HistoryStop } from '../../src/data/db';
import { keepStops } from '../../src/data/repositories/stops';
import { placesOf, PLACES_MAX, visitedNow, visitedQuery } from '../../src/history/tutorFact';
import { historyTutorSetting } from '../../src/settings/definitions/historyTutor';
import { setSetting } from '../../src/settings/store';
import { askBack, askedNames, bibleTalkClient, lampasRegistry, lookingLine, withTutorFacts } from '../../src/tutor/registry';
import type { TalkRequest } from '../../src/services/talk';

afterAll(() => db.close());
beforeEach(async () => {
  await db.open();
  await Promise.all([db.settings.clear(), db.stops.clear()]);
  window.location.hash = '';
});

/** Thursday 24 December 2026, noon (the tests run in UTC). */
const NOW = Date.UTC(2026, 11, 24, 12, 0, 0);
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

const stop = (id: string, book: string, chapter: number, start: number, extra: Partial<HistoryStop> = {}, length = 9 * 60_000): HistoryStop => ({
  id,
  place: { book, chapter },
  means: 'other',
  visits: [{ chapter: { book, chapter }, start, length, listened: false }],
  ...extra,
});

const FAITH = stop('faith', 'heb', 11, NOW - DAY, { heading: 'By Faith' });
const OLDER_FAITH = stop('older', 'rom', 4, NOW - 6 * DAY, { heading: 'Abraham Justified by Faith' });
const TODAY = stop('today', 'jhn', 1, NOW - HOUR, { heading: 'The Beginning' });

describe('the places a search finds', () => {
  const all = [OLDER_FAITH, TODAY, FAITH];

  it('are every stop for no words, the last visited first, with place, heading, time and stay', () => {
    expect(placesOf(all, '', NOW)).toEqual({
      now: 'Thu 2026-12-24 12:00',
      places: [
        { place: 'John 1', heading: 'The Beginning', when: 'Thu 2026-12-24 11:00', stayed: '9 min' },
        { place: 'Hebrews 11', heading: 'By Faith', when: 'Wed 2026-12-23 12:00', stayed: '9 min' },
        { place: 'Romans 4', heading: 'Abraham Justified by Faith', when: 'Fri 2026-12-18 12:00', stayed: '9 min' },
      ],
      more: 0,
    });
  });

  it('are those with the words of a heading, newest first', () => {
    expect(placesOf(all, 'faith', NOW).places.map((p) => p.place)).toEqual(['Hebrews 11', 'Romans 4']);
  });

  it('are those of the time asked for, alone or with words', () => {
    expect(placesOf(all, 'yesterday', NOW).places.map((p) => p.place)).toEqual(['Hebrews 11']);
    expect(placesOf(all, 'faith yesterday', NOW).places.map((p) => p.place)).toEqual(['Hebrews 11']);
    expect(placesOf(all, 'romans', NOW).places.map((p) => p.place)).toEqual(['Romans 4']);
    expect(placesOf(all, 'sheep', NOW)).toMatchObject({ places: [], more: 0 });
  });

  it('name a stop that ran on over chapters, and say it was listened to', () => {
    const run = stop('run', 'jhn', 1, NOW - HOUR, {}, 60_000);
    run.visits.push({ chapter: { book: 'jhn', chapter: 2 }, start: NOW - HOUR + 60_000, length: 60_000, listened: true });
    expect(placesOf([run], '', NOW).places).toEqual([{ place: 'John 1–2', when: 'Thu 2026-12-24 11:01', stayed: '2 min', listened: true }]);
  });

  it(`are at most ${PLACES_MAX}, with how many more there are`, () => {
    const many = Array.from({ length: PLACES_MAX + 7 }, (_, i) => stop(`s${i}`, 'psa', i + 1, NOW - (i + 1) * HOUR));
    const found = placesOf(many, '', NOW);
    expect(PLACES_MAX).toBe(30);
    expect(found.places).toHaveLength(30);
    expect(found.more).toBe(7);
    expect(found.places[0].place).toBe('Psalms 1');
    expect(found.places[29].place).toBe('Psalms 30');
  });
});

describe('the switch', () => {
  it('is On until he turns it off', async () => {
    expect(historyTutorSetting.default).toBe('on');
    expect(historyTutorSetting.hint.length).toBeGreaterThan(20);
  });

  it('off: the fact says only that his history is off', async () => {
    await keepStops([FAITH, TODAY]);
    await setSetting(historyTutorSetting, 'off');
    expect(await visitedNow('faith')).toEqual({ history: 'off' });
    expect(await visitedNow()).toEqual({ history: 'off' });
    expect(await lampasRegistry().read('visited')).toEqual({ ok: true, value: { history: 'off' } });
  });

  it('on: the fact reads what is kept', async () => {
    await keepStops([FAITH]);
    expect((await visitedNow('faith')) as { places: unknown[] }).toMatchObject({ places: [{ place: 'Hebrews 11', heading: 'By Faith' }], more: 0 });
  });
});

describe('the fact visited', () => {
  it('is a fact of the registry, not core, whose line says how to search it', () => {
    const fact = lampasRegistry().fact('visited');
    expect(fact).toBeDefined();
    expect(fact?.core).toBeFalsy();
    expect(fact?.tell).toContain('visited:');
  });

  it('is asked for by name, with or without words', () => {
    expect(visitedQuery('visited')).toBe('');
    expect(visitedQuery('visited: faith yesterday')).toBe('faith yesterday');
    expect(visitedQuery('Visited : faith')).toBe('faith');
    expect(visitedQuery('variants')).toBeUndefined();
    expect(visitedQuery('visitedness')).toBeUndefined();
  });

  it('answers an ask-back under the name asked, and the looking line says history', async () => {
    await keepStops([stop('f', 'heb', 11, Date.now() - HOUR, { heading: 'By Faith' })]);
    const names = askedNames(['visited: faith']);
    const asked = await askBack(names, 0);
    expect(asked['visited: faith']).toMatchObject({ places: [{ place: 'Hebrews 11' }] });
    expect(lookingLine(['visited: faith', 'visited'])).toBe('Looking at your history');
  });

  it('rides in no request that did not ask for it, even when a screen’s up-front list names it', async () => {
    await keepStops([stop('f', 'heb', 11, Date.now() - HOUR, { heading: 'By Faith' })]);
    window.location.hash = '#/';
    await bibleTalkClient().applyWeights({ Reader: ['visited'] }, 'grist', Date.now());
    expect(await bibleTalkClient().upFront('Reader')).toContain('visited');
    const request = await withTutorFacts({ question: 'Hello' } as unknown as TalkRequest, 1);
    expect(request.facts).not.toHaveProperty('visited');
    expect(JSON.stringify(request)).not.toContain('By Faith');
    await bibleTalkClient().applyWeights({ Reader: [] }, 'grist', Date.now());
  });
});
