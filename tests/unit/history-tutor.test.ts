// tests/unit/history-tutor.test.ts — the tutor reads History only when it asks, and only while its switch is on (mw-fi2wq9i.11, src/history/tutorFact.ts): the fact `visited` finds stops by heading
// and by plain words for time, newest first, at most 30 with how many more there are; with the switch off it says only that his history is off; and it rides in no request that did not ask for it.
import 'fake-indexeddb/auto';
import { act, renderHook, waitFor } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Chapter } from '../../src/data/chapter';
import { db, type HistoryStop } from '../../src/data/db';
import { keepStops } from '../../src/data/repositories/stops';
import { addTurn, deleteTurns, keepFetched, keepTalkSummary, listTurns } from '../../src/data/repositories/talks';
import { learnerMemory } from '../../src/data/learnerMemory';
import { learnerProfile } from '../../src/data/learnerProfile';
import { exportMemory, getIndex, importMemory, listNotes, putNote, setIndex } from '../../src/data/repositories/memory';
import { changeLearned, editProfileNote, getProfile, keepProfileNote } from '../../src/data/repositories/profile';
import { keepRequest } from '../../src/data/repositories/requests';
import { getQuizGoal, setQuizGoal } from '../../src/data/repositories/settings';
import { keepStudyWayLine, listStudyWay } from '../../src/data/repositories/studyWay';
import { currentSettings } from '../../src/settings/registry';
import { settingsForTutor } from '../../src/settings/tutorSettings';
import { tuneTheWeights } from '../../src/tutor/weightsRun';
import { placesOf, PLACES_MAX, visitedNow, visitedQuery } from '../../src/history/tutorFact';
import { historyTutorSetting } from '../../src/settings/definitions/historyTutor';
import { setSetting } from '../../src/settings/store';
import { askBack, askedNames, bibleTalkClient, lampasRegistry, lookingLine, withTutorFacts } from '../../src/tutor/registry';
import { scopeRef, type TalkAnswer, type TalkRequest, type TalkScope } from '../../src/services/talk';
import type { AskOptions } from '../../src/services/tutor';
import { useTalk } from '../../src/useTalk';

const asked = vi.hoisted(() => vi.fn());
vi.mock('../../src/services/talk', async (original) => ({ ...(await original<typeof import('../../src/services/talk')>()), askTalk: asked }));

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

  it('carry the heading of the chapter their name begins with, and are found by any chapter’s heading (mw-fi2wq9i.103)', () => {
    const magi = stop('magi', 'mat', 2, NOW - DAY, { heading: 'The Pilgrimage of the Magi' }, 60_000);
    magi.visits.push({ chapter: { book: 'mat', chapter: 5 }, start: NOW - HOUR, length: 60_000, listened: false, heading: 'The Sermon on the Mount' });
    expect(placesOf([magi], 'sermon', NOW).places).toEqual([{ place: 'Matthew 2–5', heading: 'The Pilgrimage of the Magi', when: 'Thu 2026-12-24 11:00', stayed: '2 min' }]);
    expect(placesOf([magi], 'today', NOW).places.map((p) => [p.place, p.heading])).toEqual([['Matthew 5', 'The Sermon on the Mount']]);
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

describe('with the switch turned Off, what earlier answers of the talk took from History stays home (mw-fi2wq9i.50)', () => {
  const chapter = JSON.parse(readFileSync('public/data/rom/8.json', 'utf8')) as Chapter;
  const scope = { title: 'Romans 8', chapter, verse: null };
  const REF = 'rom.8';
  const PLACE = 'Hebrews 11';
  const HEADING = 'The Cloud of Witnesses';
  const FIRST = 'What did I read lately?';
  const SECOND = 'What is hope?';
  const PLAIN = 'Hope is a sure expectation.';
  const FROM_HISTORY: TalkAnswer = { answer: `You read ${HEADING} in ${PLACE} yesterday.`, words: [], memory_update: [{ name: 'index', append: `Reading ${HEADING}, ${PLACE}.` }] };

  beforeEach(async () => {
    asked.mockReset();
    localStorage.clear();
    await Promise.all([db.talks.clear(), db.talkSummaries.clear(), db.talkPictures.clear()]);
    await keepStops([stop('f', 'heb', 11, Date.now() - HOUR, { heading: HEADING })]);
  });

  const talk = () => renderHook(() => useTalk('rom', 8, () => undefined)).result;
  /** He says `question`; the mill answers with each of `answers` in turn (the first asks, when there are two); resolves once the turn is kept. */
  async function says(result: ReturnType<typeof talk>, question: string, ...answers: TalkAnswer[]): Promise<{ request: TalkRequest; name: string }> {
    const before = (await listTurns(REF)).length;
    const from = asked.mock.calls.length;
    for (const answer of answers) asked.mockImplementationOnce(async () => answer);
    act(() => result.current.say(scope, question));
    await waitFor(async () => expect(await listTurns(REF)).toHaveLength(before + 1));
    const [request, options] = asked.mock.calls[from] as [TalkRequest, AskOptions];
    return { request, name: options.talk as string };
  }
  const fromHistory = (result: ReturnType<typeof talk>) => says(result, FIRST, { answer: 'One moment.', words: [], asks: ['visited'] }, FROM_HISTORY);
  const plain = (result: ReturnType<typeof talk>, question = SECOND, answer = PLAIN) => says(result, question, { answer, words: [] });
  const switchOff = () => setSetting(historyTutorSetting, 'off');

  it('the next request holds that place and that heading nowhere, and still holds what he said and the plain answer', async () => {
    const result = talk();
    // the plain answer comes first: one given after the History answer is from History too (mw-fi2wq9i.53)
    await plain(result);
    await fromHistory(result);
    expect(asked.mock.calls[2][0].asked.visited.places[0]).toMatchObject({ place: PLACE, heading: HEADING });
    // the passage that answer asked for, as the app keeps it once read (keepFetched)
    await keepFetched((await listTurns(REF))[1].id!, [{ reference: `${PLACE}:1`, english: 'Now faith is the substance.' }]);
    const on = await plain(result, 'And so?', 'A follow-up.');
    expect(JSON.stringify(on.request)).toContain(PLACE);
    await switchOff();
    const { request } = await plain(result, 'And then?');
    const sent = JSON.stringify(request);
    expect(sent).not.toContain(PLACE);
    expect(sent).not.toContain(HEADING);
    expect(sent).not.toContain('A follow-up.');
    expect(sent).toContain(FIRST);
    expect(sent).toContain(SECOND);
    expect(sent).toContain(PLAIN);
    // on his own screen nothing is hidden
    expect((await listTurns(REF))[1].a).toContain(PLACE);
  });

  it('a running summary that covers such a turn is left out and made again from the turns', async () => {
    const result = talk();
    await fromHistory(result);
    for (let i = 1; i < 13; i += 1) await addTurn(REF, `Question ${i}?`, `Answer ${i}.`, [], Date.now() + i);
    await keepTalkSummary(REF, `He asked about ${PLACE}, ${HEADING}.`, 3);
    await switchOff();
    const later = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 1000); // clock: after the seeded turns
    const first = await says(result, 'And then?', { answer: 'Then this.', words: [], summary: 'He asked three things.' });
    expect(first.request.summary).toBeUndefined();
    expect(first.request.fold?.map((t) => t.q)).toEqual([FIRST, 'Question 1?', 'Question 2?']);
    expect(first.request.fold?.[1].a).toBe('Answer 1.');
    expect(JSON.stringify(first.request)).not.toContain(PLACE);
    expect(JSON.stringify(first.request)).not.toContain(HEADING);
    // the summary made with the switch Off is carried the next time, and the fold goes on from it
    const next = await says(result, 'And after?', { answer: 'After that.', words: [] });
    later.mockRestore();
    expect(next.request.summary).toBe('He asked three things.');
    expect(next.request.fold?.map((t) => t.q)).toEqual(['Question 3?']);
  });

  it('the talk goes by a new name, the same on every turn after; a talk with no such turn keeps its name', async () => {
    const result = talk();
    const before = await fromHistory(result);
    expect((await plain(result)).name).toBe(before.name);
    await db.talks.clear();
    const clean = await plain(result);
    await switchOff();
    expect((await plain(result, 'And then?')).name).toBe(clean.name);

    await db.talks.clear();
    await setSetting(historyTutorSetting, 'on');
    const old = await fromHistory(result);
    await switchOff();
    const first = await plain(result, 'And then?');
    const second = await plain(result, 'And after?');
    expect(first.name).not.toBe(old.name);
    expect(second.name).toBe(first.name);
  });
});

describe('with the switch turned Off, a memory line written from a History answer is sent from no talk (mw-fi2wq9i.51)', () => {
  const chapterOf = (book: string, n: number) => JSON.parse(readFileSync(`public/data/${book}/${n}.json`, 'utf8')) as Chapter;
  const ROMANS = { book: 'rom', n: 8, scope: { title: 'Romans 8', chapter: chapterOf('rom', 8), verse: null } };
  const JOHN = { book: 'jhn', n: 1, scope: { title: 'John 1', chapter: chapterOf('jhn', 1), verse: null } };
  type Where = typeof ROMANS;
  const PLACE = 'Hebrews 11';
  const HEADING = 'The Cloud of Witnesses';
  const INDEX_LINE = `Reading ${HEADING}, ${PLACE}.`;
  const NOTE_LINE = `Was at ${PLACE} yesterday.`;
  const PLAIN_LINE = 'He likes short answers.';
  const PLAIN_NOTE_LINE = 'Asks about the Word.';
  const FROM_HISTORY: TalkAnswer = {
    answer: `You read ${HEADING} in ${PLACE} yesterday.`,
    words: [],
    // the note of John is new, so its first line is also its one-line summary in the index
    memory_update: [
      { name: 'index', append: INDEX_LINE },
      { name: 'book:John', append: NOTE_LINE },
    ],
  };

  beforeEach(async () => {
    asked.mockReset();
    localStorage.clear();
    await Promise.all([db.talks.clear(), db.talkSummaries.clear(), db.talkPictures.clear()]);
    await keepStops([stop('f', 'heb', 11, Date.now() - HOUR, { heading: HEADING })]);
  });

  const talk = (where: Where) => renderHook(() => useTalk(where.book, where.n, () => undefined)).result;
  async function says(result: ReturnType<typeof talk>, where: Where, question: string, ...answers: TalkAnswer[]): Promise<TalkRequest> {
    const ref = `${where.book}.${where.n}`;
    const before = (await listTurns(ref)).length;
    const from = asked.mock.calls.length;
    for (const answer of answers) asked.mockImplementationOnce(async () => answer);
    act(() => result.current.say(where.scope, question));
    await waitFor(async () => expect(await listTurns(ref)).toHaveLength(before + 1));
    return asked.mock.calls[from][0] as TalkRequest;
  }
  const fromHistory = (result: ReturnType<typeof talk>, answer = FROM_HISTORY) => says(result, ROMANS, 'What did I read lately?', { answer: 'One moment.', words: [], asks: ['visited'] }, answer);
  const plain = (result: ReturnType<typeof talk>, where: Where, memory_update?: TalkAnswer['memory_update']) =>
    says(result, where, 'What is hope?', { answer: 'A sure expectation.', words: [], ...(memory_update ? { memory_update } : {}) });
  /** The plain answer's lines, then the History answer's, both in Romans 8 with the switch On. */
  async function remembers() {
    const romans = talk(ROMANS);
    await plain(romans, ROMANS, [
      { name: 'index', append: PLAIN_LINE },
      { name: 'word:λόγος', append: PLAIN_NOTE_LINE },
    ]);
    await fromHistory(romans);
    expect((await getIndex()).body).toContain(INDEX_LINE);
    return romans;
  }
  const switchTo = (value: 'on' | 'off') => setSetting(historyTutorSetting, value);
  const holdsNothingOfHistory = (request: unknown) => {
    const sent = JSON.stringify(request);
    expect(sent).not.toContain(INDEX_LINE);
    expect(sent).not.toContain(NOTE_LINE);
    expect(sent).not.toContain(HEADING);
  };
  const memoryKept = async () => ({ index: await getIndex(), notes: await listNotes() });

  it('a request made in another talk holds that line nowhere, and still holds the plain answer’s', async () => {
    await remembers();
    await switchTo('off');
    const request = await plain(talk(JOHN), JOHN);
    holdsNothingOfHistory(request);
    expect(request.memory?.index).toContain(PLAIN_LINE);
  });

  it('the same talk after New talk sends the line in no request', async () => {
    const romans = await remembers();
    await deleteTurns('rom.8');
    await switchTo('off');
    const request = await plain(romans, ROMANS);
    holdsNothingOfHistory(request);
    expect(request.memory?.index).toContain(PLAIN_LINE);
  });

  it('On again, the line is sent again, and Settings > Memory kept it all the while', async () => {
    await remembers();
    const before = await memoryKept();
    await switchTo('off');
    await plain(talk(JOHN), JOHN);
    expect(await memoryKept()).toEqual(before);
    await switchTo('on');
    const sent = JSON.stringify(await plain(talk(JOHN), JOHN));
    expect(sent).toContain(INDEX_LINE);
    expect(sent).toContain(NOTE_LINE);
    expect(await memoryKept()).toEqual(before);
  });

  it('learnerMemory, which every other sender of memory reads through, holds no such line with the switch Off', async () => {
    await remembers();
    await switchTo('off');
    const memory = await learnerMemory('John 1:1', 'λόγος');
    holdsNothingOfHistory(memory);
    expect(memory?.index).toContain(PLAIN_LINE);
    expect(memory?.notes).toEqual([{ name: 'word:λόγος', text: PLAIN_NOTE_LINE }]);
    // the emptied note is not listed in the index either
    expect(memory?.index).not.toContain('book:John');
  });

  it('a line he writes or edits himself in Settings > Memory is his, and is sent with the switch Off', async () => {
    await remembers();
    const index = (await getIndex()).body;
    const edited = `Was at ${PLACE} on Thursday.`;
    // he edits the note's line, and leaves the index's as the tutor wrote it
    await putNote('book:John', edited, 'me');
    await setIndex(`${index}\nI am learning slowly.`, 'me');
    await switchTo('off');
    let memory = await learnerMemory('John 1:1');
    expect(memory?.index).not.toContain(INDEX_LINE);
    expect(memory?.index).toContain('I am learning slowly.');
    expect(memory?.notes).toEqual([{ name: 'book:John', text: edited }]);
    // he takes the index line out and types the very same words himself
    await setIndex(index.replace(INDEX_LINE, ''), 'me');
    await setIndex(index, 'me');
    memory = await learnerMemory('John 1:1');
    expect(memory?.index).toContain(INDEX_LINE);
  });

  it('a History answer that rewrites a note does not take the line he had written there', async () => {
    await putNote('book:John', PLAIN_LINE, 'me');
    const romans = talk(ROMANS);
    await fromHistory(romans, { ...FROM_HISTORY, memory_update: [{ name: 'book:John', replace: `${PLAIN_LINE}\n${NOTE_LINE}`, directed: true }] });
    expect((await listNotes())[0].text).toContain(NOTE_LINE);
    await switchTo('off');
    expect((await learnerMemory('John 1:1'))?.notes).toEqual([{ name: 'book:John', text: PLAIN_LINE }]);
  });

  it('a line noted on a turn kept before the app marked the memory is held back too, also after New talk', async () => {
    await setIndex(INDEX_LINE, 'tutor');
    await addTurn('rom.8', 'What did I read?', 'That one.', [], Date.now(), { changes: [], refused: [], fromHistory: { noted: [INDEX_LINE] } });
    await switchTo('off');
    expect(await learnerMemory()).toBeUndefined();
    await deleteTurns('rom.8');
    expect(await learnerMemory()).toBeUndefined();
  });
});

describe('with the switch turned Off, what an answer from History passed on is sent nowhere (mw-fi2wq9i.53)', () => {
  const chapter = JSON.parse(readFileSync('public/data/rom/8.json', 'utf8')) as Chapter;
  const scope: TalkScope = { title: 'Romans 8', chapter, verse: null };
  const quiz: TalkScope = { title: 'Romans 8', chapter, verse: chapter.verses[0], quiz: true };
  const REF = 'rom.8';
  const PLACE = 'Hebrews 11';
  const HEADING = 'The Cloud of Witnesses';
  const AGAIN = `As I said, you were in ${PLACE} yesterday.`;
  const NOTE = `Reads ${PLACE} these days.`;
  const BACKGROUND = `Studying ${HEADING}.`;
  const INDEX_LINE = `Reading ${HEADING}, ${PLACE}.`;
  const HISTORY_ANSWER: TalkAnswer = { answer: `You read ${HEADING} in ${PLACE} yesterday.`, words: [] };

  beforeEach(async () => {
    asked.mockReset();
    localStorage.clear();
    await Promise.all([db.talks.clear(), db.talkSummaries.clear(), db.talkPictures.clear(), db.requests.clear()]);
    await keepStops([stop('f', 'heb', 11, Date.now() - HOUR, { heading: HEADING })]);
  });

  const talk = () => renderHook(() => useTalk('rom', 8, () => undefined)).result;
  async function says(result: ReturnType<typeof talk>, where: TalkScope, question: string, ...answers: TalkAnswer[]): Promise<TalkRequest> {
    const ref = scopeRef('rom', 8, where);
    const before = (await listTurns(ref)).length;
    const from = asked.mock.calls.length;
    for (const answer of answers) asked.mockImplementationOnce(async () => answer);
    act(() => result.current.say(where, question));
    await waitFor(async () => expect(await listTurns(ref)).toHaveLength(before + 1));
    return asked.mock.calls[from][0] as TalkRequest;
  }
  const fromHistory = (result: ReturnType<typeof talk>, extra: Partial<TalkAnswer> = {}, where = scope) =>
    says(result, where, 'What did I read lately?', { answer: 'One moment.', words: [], asks: ['visited'] }, { ...HISTORY_ANSWER, ...extra });
  const plain = (result: ReturnType<typeof talk>, extra: Partial<TalkAnswer> = {}, where = scope) => says(result, where, 'Tell me more', { answer: 'A sure expectation.', words: [], ...extra });
  const switchTo = (value: 'on' | 'off') => setSetting(historyTutorSetting, value);
  const holdsNothingOfHistory = (sent: unknown) => {
    const text = JSON.stringify(sent);
    expect(text).not.toContain(PLACE);
    expect(text).not.toContain(HEADING);
  };

  it('the answer after it, which names the place again and keeps it in Memory and as a note, is held back too', async () => {
    const result = talk();
    await fromHistory(result);
    await plain(result, { answer: AGAIN, memory_update: [{ name: 'index', append: INDEX_LINE }], profile_update: [{ field: 'note', value: NOTE }] });
    expect((await getIndex()).body).toContain(INDEX_LINE);
    await switchTo('off');
    holdsNothingOfHistory(await plain(result));
    holdsNothingOfHistory(await plain(talk(), {}, { ...scope, verse: chapter.verses[0] }));
  });

  /** A request's text with letter case and spacing taken out of the comparison. */
  const loose = (sent: unknown) => JSON.stringify(sent).toLowerCase().replace(/\s+/g, ' ');
  const ELSEWHERE: TalkScope = { ...scope, verse: chapter.verses[0] };
  const COPIED_LINE = `Note: READING the  cloud of witnesses,  HEBREWS 11. Often.`;
  const COPIED_NOTE = `reading THE CLOUD of Witnesses,   hebrews 11.`;
  const COPIED_GOAL = `Quiz me: reading the cloud of witnesses, hebrews  11.`;

  it('a line, a note, a learned value and a study way line that copy a marked line in another talk, or after New talk, are held back too (mw-fi2wq9i.56)', async () => {
    await fromHistory(talk(), { memory_update: [{ name: 'index', append: INDEX_LINE }] });
    await db.talks.clear();
    await plain(talk(), {
      memory_update: [{ name: 'index', append: COPIED_LINE }],
      profile_update: [{ field: 'note', value: COPIED_NOTE }, { field: 'background', value: COPIED_NOTE }],
    });
    await plain(talk(), { study_way_line: COPIED_GOAL }, quiz);
    await keepStudyWayLine(COPIED_GOAL);
    await db.talks.clear();
    const on = await plain(talk(), {}, quiz);
    expect(loose(on.memory)).toContain('note: reading the cloud of witnesses, hebrews 11. often.');
    expect(on.learner_profile?.notes).toEqual([COPIED_NOTE]);
    expect(on.study_way).toEqual([COPIED_GOAL]);
    await db.talks.clear();
    await switchTo('off');
    for (const where of [scope, ELSEWHERE, quiz]) {
      const sent = loose(await plain(talk(), {}, where));
      expect(sent).not.toContain('cloud of witnesses');
      expect(sent).not.toContain('hebrews 11');
    }
    // the words of that answer are not marked (ruling 2): it is kept as said
    expect((await getIndex()).body).toContain(COPIED_LINE);
  });

  it('a note a History answer taught, copied into a memory line by another talk, is held back too (mw-fi2wq9i.56)', async () => {
    await fromHistory(talk(), { profile_update: [{ field: 'note', value: NOTE }] });
    await db.talks.clear();
    await plain(talk(), { memory_update: [{ name: 'index', append: NOTE.toUpperCase() }] }, ELSEWHERE);
    await db.talks.clear();
    await switchTo('off');
    expect(loose(await plain(talk()))).not.toContain('hebrews 11');
  });

  it('a plain answer in another talk that writes what holds no marked line is not marked, and is sent with the switch Off (mw-fi2wq9i.56)', async () => {
    const line = 'He likes short answers.';
    const note = 'Asks about the Word.';
    // near the marked line, but not the whole of it
    const near = 'Reading The Cloud of Witnesses again.';
    await fromHistory(talk(), { memory_update: [{ name: 'index', append: INDEX_LINE }] });
    await db.talks.clear();
    await plain(talk(), { memory_update: [{ name: 'index', append: `${line}\n${near}` }], profile_update: [{ field: 'note', value: note }] }, ELSEWHERE);
    await switchTo('off');
    const request = await plain(talk());
    expect(request.memory?.index).toContain(line);
    expect(request.memory?.index).toContain(near);
    expect(request.learner_profile?.notes).toEqual([note]);
  });

  it('a note and a learned value a History answer taught are sent with the switch On and in no request with it Off', async () => {
    await fromHistory(talk(), { profile_update: [{ field: 'note', value: NOTE }, { field: 'background', value: BACKGROUND }] });
    await db.talks.clear();
    const on = await plain(talk());
    expect(on.learner_profile?.notes).toEqual([NOTE]);
    expect(on.learner_profile?.learned).toEqual([{ field: 'background', value: BACKGROUND }]);
    await db.talks.clear();
    await switchTo('off');
    holdsNothingOfHistory(await plain(talk()));
    // on his own screen, About you, nothing is hidden
    expect((await getProfile()).notes.map((n) => n.text)).toEqual([NOTE]);
    expect((await getProfile()).learned?.[0].value).toBe(BACKGROUND);
  });

  it('a note or a learned value he edits himself is his, and is sent with the switch Off', async () => {
    await fromHistory(talk(), { profile_update: [{ field: 'note', value: NOTE }, { field: 'background', value: BACKGROUND }] });
    await switchTo('off');
    expect(await learnerProfile()).toBeUndefined();
    expect(await editProfileNote(NOTE, `I read ${PLACE}.`)).toBe('saved');
    expect(await changeLearned('background', `I am in ${PLACE}.`)).toBe('saved');
    expect(await learnerProfile()).toMatchObject({ notes: [`I read ${PLACE}.`], learned: [{ field: 'background', value: `I am in ${PLACE}.` }] });
  });

  it('export, clear, import: the line stays held back with the switch Off', async () => {
    await putNote('book:John', 'He likes short answers.', 'me');
    await fromHistory(talk(), { memory_update: [{ name: 'index', append: INDEX_LINE }] });
    const file = await exportMemory();
    expect((JSON.parse(file) as { fromHistory?: string[] }).fromHistory).toEqual([INDEX_LINE]);
    await Promise.all([db.settings.clear(), db.talks.clear()]);
    expect((await importMemory(file)).status).toBe('imported');
    expect(await exportMemory()).toBe(file);
    expect((await learnerMemory())?.index).toContain(INDEX_LINE);
    await switchTo('off');
    expect((await learnerMemory('John 1:1'))?.index).not.toContain(INDEX_LINE);
    expect((await learnerMemory('John 1:1'))?.notes).toHaveLength(1);
  });

  it('a file without the field imports as before and takes no mark away; a field that is not a list of strings is a bad file', async () => {
    await putNote('book:John', 'He likes short answers.', 'me');
    const file = await exportMemory();
    expect(file).not.toContain('fromHistory');
    await fromHistory(talk(), { memory_update: [{ name: 'index', append: INDEX_LINE }] });
    const marked = await exportMemory();
    expect((await importMemory(file)).status).toBe('imported');
    expect(await exportMemory()).toBe(file);
    // the mark kept on the phone stays, so the line is held back again if it comes back
    await setIndex(INDEX_LINE, 'tutor');
    await switchTo('off');
    expect(await learnerMemory()).not.toHaveProperty('index', expect.stringContaining(INDEX_LINE));
    for (const fromHistoryField of ['x', [1], {}]) {
      expect((await importMemory(JSON.stringify({ ...JSON.parse(marked), fromHistory: fromHistoryField }))).status).toBe('bad-file');
    }
  });

  it('a talk with no History answer in it sends the same with the switch Off as On, but for the switch', async () => {
    await putNote('book:Romans', 'He likes short answers.', 'me');
    await keepProfileNote('He is a teacher.');
    await addTurn(REF, 'What is hope?', 'A sure expectation.', [], Date.now() - HOUR);
    const next = async () => {
      const request = await plain(talk());
      await db.talks.delete((await listTurns(REF)).at(-1)!.id!);
      return JSON.stringify(request).replaceAll('"historyTutor":"off"', '"historyTutor":"on"');
    };
    const on = await next();
    await switchTo('off');
    expect(await next()).toBe(on);
  });

  it('a study way line and a quiz goal he keeps from a History answer are sent with the switch On only', async () => {
    const line = `Quiz me on ${PLACE}.`;
    const goal = `learning ${HEADING}`;
    await fromHistory(talk(), { study_way_line: line, quiz_goal_offer: goal }, quiz);
    // his taps: Keep this, and Yes, from now on
    await keepStudyWayLine(line);
    await setQuizGoal(goal);
    await db.talks.clear();
    const on = await plain(talk(), {}, quiz);
    expect(on.study_way).toEqual([line]);
    expect(on.quiz_goal).toBe(goal);
    await db.talks.clear();
    await switchTo('off');
    holdsNothingOfHistory(await plain(talk(), {}, quiz));
    holdsNothingOfHistory(await settingsForTutor());
    holdsNothingOfHistory(await currentSettings());
    // on his own screens they stay
    expect(await listStudyWay()).toEqual([line]);
    expect(await getQuizGoal()).toBe(goal);
  });

  it('a study way line he had kept already is his own', async () => {
    const line = `Quiz me on ${PLACE}.`;
    await keepStudyWayLine(line);
    await fromHistory(talk(), { study_way_line: line }, quiz);
    await db.talks.clear();
    await switchTo('off');
    expect((await plain(talk(), {}, quiz)).study_way).toEqual([line]);
  });

  it('a setting change a History answer offers is not told as the offer waiting', async () => {
    const result = talk();
    await fromHistory(result, { setting_offer: { key: 'quizGoal', value: `learning ${HEADING}` } });
    await switchTo('off');
    const request = await plain(result);
    expect(request.pending_offer).toBeUndefined();
    holdsNothingOfHistory(request);
  });

  it('a request to the makers whose summary a History answer wrote is not listed with the switch Off', async () => {
    const summary = `Show ${PLACE} in History`;
    await fromHistory(talk(), { feedback_offer: { summary } });
    // what his tap on Send keeps
    await keepRequest({ txid: 't1', kind: 'tutor-ask', summary, words: 'Can you?', app_version: '1', sentAt: Date.now() });
    await db.talks.clear();
    expect((await plain(talk())).requests?.map((r) => r.summary)).toEqual([summary]);
    await db.talks.clear();
    await switchTo('off');
    holdsNothingOfHistory(await plain(talk()));
  });

  it('a running summary a History answer wrote is not sent, though the turns it covers are plain', async () => {
    const result = talk();
    for (let i = 0; i < 12; i += 1) await addTurn(REF, `Question ${i}?`, `Answer ${i}.`, [], Date.now() - HOUR + i);
    await fromHistory(result, { summary: `He was in ${PLACE}.` });
    await switchTo('off');
    holdsNothingOfHistory(await plain(result));
  });

  it('what a History answer records as missed is not told to the nightly run with the switch Off', async () => {
    await fromHistory(talk(), { misses: [{ wanted: `open ${HEADING}`, why: `no way to open ${PLACE}` }] });
    const night = async (days: number) => {
      const sent: unknown[] = [];
      await tuneTheWeights({
        now: () => new Date(Date.UTC(2030, 0, days, 4)),
        ready: () => true,
        ask: async (request) => {
          sent.push(request);
          return { lists: {}, reasons: [] };
        },
        forward: async () => undefined,
      });
      await db.settings.delete('tutorTuned');
      return sent;
    };
    expect(JSON.stringify(await night(1))).toContain(HEADING);
    await switchTo('off');
    const off = await night(2);
    expect(off).toHaveLength(1);
    holdsNothingOfHistory(off);
  });
});
