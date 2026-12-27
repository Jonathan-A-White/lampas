// What he deletes in Settings > Memory or About you is not repeated by a talk (mw-fi2wq9i.52): the next request goes under a new talk name, so the mill's own session does not remember it, holds one
// fixed sentence for each earlier answer and no summary of them. His screen keeps every turn. The same for words he takes out by an edit, or has the tutor take out (mw-fi2wq9i.65), for a line of
// My study way or his quiz goal taken out, and, for the answers made from History alone, for places deleted from History (mw-fi2wq9i.76).
import 'fake-indexeddb/auto';
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AboutYouScreen } from '../../src/AboutYouScreen';
import type { Chapter } from '../../src/data/chapter';
import { db, type HistoryStop } from '../../src/data/db';
import { getIndex, getNote, listNotes, putNote, setIndex } from '../../src/data/repositories/memory';
import { getProfile, keepProfileNote, learnFromTalk, saveProfile } from '../../src/data/repositories/profile';
import { keepStops, listStops } from '../../src/data/repositories/stops';
import { keepStudyWayLine, listStudyWay } from '../../src/data/repositories/studyWay';
import { addTurn, getTalkSummary, keepTalkSummary, listTurns } from '../../src/data/repositories/talks';
import { PickedSheet, YourHistory } from '../../src/history/YourHistory';
import { MemoryScreen } from '../../src/MemoryScreen';
import type { TalkAnswer, TalkRequest, TalkScope } from '../../src/services/talk';
import type { AskOptions } from '../../src/services/tutor';
import { StudyWayScreen } from '../../src/StudyWayScreen';
import { useTalk } from '../../src/useTalk';
import { DAY, go, made, MIN } from '../support/history-samples';
import { QuizGoalControl, rowOf } from '../support/settings';

const asked = vi.hoisted(() => vi.fn());
vi.mock('../../src/services/talk', async (original) => ({ ...(await original<typeof import('../../src/services/talk')>()), askTalk: asked }));

const chapter = JSON.parse(readFileSync('public/data/rom/8.json', 'utf8')) as Chapter;
const scope: TalkScope = { title: 'Romans 8', chapter, verse: null };
const REF = 'rom.8';
const HOUR = 3_600_000;
const NOTE = 'My brother Zebedee is ill.';
const REPEATED = `As you told me, ${NOTE}`;

beforeEach(async () => {
  asked.mockReset();
  localStorage.clear();
  window.location.hash = '';
  await db.open();
  await Promise.all([db.settings.clear(), db.talks.clear(), db.talkSummaries.clear(), db.talkPictures.clear(), db.stops.clear()]);
});
afterEach(cleanup);
afterAll(() => db.close());

const talk = () => renderHook(() => useTalk('rom', 8, () => undefined)).result;

/** He asks in the Romans 8 talk; what was sent and under which talk name. */
async function says(question: string, answer: () => Promise<TalkAnswer> = async () => ({ answer: 'Yes.', words: [] })): Promise<{ request: TalkRequest; talk: string }> {
  const result = talk();
  const before = (await listTurns(REF)).length;
  const from = asked.mock.calls.length;
  asked.mockImplementationOnce(answer);
  act(() => result.current.say(scope, question));
  await waitFor(async () => expect(await listTurns(REF)).toHaveLength(before + 1));
  const [request, options] = asked.mock.calls[from] as [TalkRequest, AskOptions];
  return { request, talk: options.talk ?? '' };
}

/** A talk of one answer, an hour old, that repeats what he had written, and its running summary. */
async function talkedBefore(): Promise<string> {
  const when = Date.now() - HOUR;
  await addTurn(REF, 'What is hope?', REPEATED, [], when);
  await keepTalkSummary(REF, `He asked about hope. ${NOTE}`, 1, when);
  return `${REF}@${when}`;
}

const tap = async (name: string) => fireEvent.click(await screen.findByRole('button', { name }));

/** The next request after a delete: a new name, nothing of the deleted words, and the one after it keeps that name. */
async function goesUnderANewName(old: string): Promise<void> {
  const next = await says('Tell me more');
  expect(next.talk).not.toBe(old);
  expect(next.talk).toMatch(/^rom\.8@\d+$/);
  expect(JSON.stringify(next.request)).not.toContain('Zebedee');
  expect(next.request.history).toEqual([{ q: 'What is hope?', a: 'He has deleted something kept about him since, so this earlier answer is not repeated.' }]);
  expect(next.request.summary).toBeUndefined();
  expect((await says('And then?')).talk).toBe(next.talk);
  // on his own screen nothing is hidden
  expect((await listTurns(REF))[0].a).toBe(REPEATED);
}

describe('after he deletes something in Settings > Memory', () => {
  it('a note: the next request goes under a new talk name', async () => {
    await putNote('book:Romans', NOTE, 'me');
    const old = await talkedBefore();
    render(<MemoryScreen />);
    await tap('Delete: book:Romans');
    await tap('Yes, delete: book:Romans');
    await waitFor(async () => expect(await listNotes()).toEqual([]));
    cleanup();
    await goesUnderANewName(old);
  });

  it('Keep it deletes nothing, and the talk keeps its name', async () => {
    await putNote('book:Romans', NOTE, 'me');
    const old = await talkedBefore();
    render(<MemoryScreen />);
    await tap('Delete: book:Romans');
    await tap('Keep it');
    cleanup();
    const next = await says('Tell me more');
    expect(next.talk).toBe(old);
    expect(next.request.history).toEqual([{ q: 'What is hope?', a: REPEATED }]);
  });

  const importing = async (text: string) => {
    render(<MemoryScreen />);
    const input = await screen.findByLabelText('Memory file');
    fireEvent.change(input, { target: { files: [new File([text], 'memory.json', { type: 'application/json' })] } });
    await tap('Replace my memory');
    await screen.findByText(/^Your memory now holds/);
    cleanup();
  };
  const fileOf = (body: string) => JSON.stringify({ format: 'lampas-memory', version: 1, index: { body, when: 1, by: 'me' }, notes: [] });

  it('a file imported in its place that drops a line: a new talk name', async () => {
    await setIndex(NOTE, 'me');
    const old = await talkedBefore();
    await importing(fileOf('I am learning slowly.'));
    expect((await getIndex()).body).toBe('I am learning slowly.');
    await goesUnderANewName(old);
  });

  it('a file imported that keeps every line leaves the talk its name', async () => {
    await setIndex(NOTE, 'me');
    const old = await talkedBefore();
    await importing(fileOf(`${NOTE}\nI am learning slowly.`));
    expect((await says('Tell me more')).talk).toBe(old);
  });
});

describe('after he deletes something in Settings > About you', () => {
  const removes = async (button: string, gone: () => Promise<void>) => {
    const old = await talkedBefore();
    render(<AboutYouScreen />);
    await tap(button);
    await waitFor(gone);
    cleanup();
    await goesUnderANewName(old);
  };

  it('Remove on a note the tutor learned', async () => {
    await keepProfileNote(NOTE);
    await removes(`Remove: ${NOTE}`, async () => expect((await getProfile()).notes).toEqual([]));
  });

  it('Remove on a thing the tutor learned', async () => {
    await learnFromTalk(REF, [{ field: 'background', value: NOTE }]);
    await removes(`Remove Background: ${NOTE}`, async () => expect((await getProfile()).learned).toBeUndefined());
  });

  it('Clear', async () => {
    await keepProfileNote(NOTE);
    await removes('Clear', async () => expect((await getProfile()).notes).toEqual([]));
  });
});

describe('an answer still on its way when he deletes', () => {
  it('is not repeated either, nor is the summary it writes kept', async () => {
    await putNote('book:Romans', NOTE, 'me');
    for (let i = 0; i < 11; i += 1) await addTurn(REF, `Question ${i}`, 'Yes.', [], Date.now() - HOUR + i);
    await says('What do you know of me?', async () => {
      render(<MemoryScreen />);
      await tap('Delete: book:Romans');
      await tap('Yes, delete: book:Romans');
      await waitFor(async () => expect(await listNotes()).toEqual([]));
      cleanup();
      return { answer: REPEATED, words: [], summary: NOTE };
    });
    expect(await getTalkSummary(REF)).toBeUndefined();
    const next = await says('Tell me more');
    expect(JSON.stringify(next.request)).not.toContain('Zebedee');
  });
});

const KEPT = 'I read in the evening.';
const BOTH = `${KEPT}\n${NOTE}`;

/** He writes `value` in the field named `label`. */
const type = async (label: string, value: string) => fireEvent.change(await screen.findByLabelText(label), { target: { value } });
const leave = (label: string) => fireEvent.blur(screen.getByLabelText(label));

describe('after he takes words out with Edit and Save', () => {
  it('a note in Settings > Memory: the next request goes under a new talk name', async () => {
    await putNote('book:Romans', BOTH, 'me');
    const old = await talkedBefore();
    render(<MemoryScreen />);
    await tap('Edit: book:Romans');
    await type('Note: book:Romans', KEPT);
    await tap('Save');
    await screen.findByRole('button', { name: 'Edit: book:Romans' });
    cleanup();
    await goesUnderANewName(old);
  });

  it('a note the tutor learned, in About you', async () => {
    await keepProfileNote(NOTE);
    const old = await talkedBefore();
    render(<AboutYouScreen />);
    await tap(`Edit: ${NOTE}`);
    await type('Note', KEPT);
    await tap('Save');
    await screen.findByRole('button', { name: `Edit: ${KEPT}` });
    cleanup();
    await goesUnderANewName(old);
  });

  it('a thing the tutor learned, in About you', async () => {
    await learnFromTalk(REF, [{ field: 'background', value: NOTE }]);
    const old = await talkedBefore();
    render(<AboutYouScreen />);
    await tap(`Change Background: ${NOTE}`);
    await type('Learned value', KEPT);
    await tap('Save');
    await screen.findByRole('button', { name: `Change Background: ${KEPT}` });
    cleanup();
    await goesUnderANewName(old);
  });

  it('a note edited only to add a line leaves the talk its name', async () => {
    await putNote('book:Romans', NOTE, 'me');
    const old = await talkedBefore();
    render(<MemoryScreen />);
    await tap('Edit: book:Romans');
    await type('Note: book:Romans', BOTH);
    await tap('Save');
    await screen.findByRole('button', { name: 'Edit: book:Romans' });
    cleanup();
    expect((await says('Tell me more')).talk).toBe(old);
  });
});

describe('after he takes words out of a field saved as he types', () => {
  it('a line out of the Index, then the field left', async () => {
    await setIndex(BOTH, 'me');
    const old = await talkedBefore();
    render(<MemoryScreen />);
    await type('Index', KEPT);
    leave('Index');
    await waitFor(async () => expect((await getIndex()).body).toBe(KEPT));
    cleanup();
    await goesUnderANewName(old);
  });

  it('Background emptied of the words, then the field left', async () => {
    await saveProfile({ background: BOTH });
    const old = await talkedBefore();
    render(<AboutYouScreen />);
    await type('Background', KEPT);
    leave('Background');
    await waitFor(async () => expect((await getProfile()).background).toBe(KEPT));
    cleanup();
    await goesUnderANewName(old);
  });

  it('Background, with the screen left while the field is open', async () => {
    await saveProfile({ background: BOTH });
    const old = await talkedBefore();
    render(<AboutYouScreen />);
    await type('Background', KEPT);
    await waitFor(async () => expect((await getProfile()).background).toBe(KEPT));
    cleanup();
    await goesUnderANewName(old);
  });

  it('Background, with the app put away while the field is open', async () => {
    await saveProfile({ background: BOTH });
    const old = await talkedBefore();
    render(<AboutYouScreen />);
    await type('Background', KEPT);
    await waitFor(async () => expect((await getProfile()).background).toBe(KEPT));
    // nothing is unmounted and nothing is blurred: the phone may close the app from here
    const hidden = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    fireEvent(document, new Event('visibilitychange'));
    await waitFor(async () => expect((await listTurns(REF))[0].forgotten).toBe(true));
    hidden.mockRestore();
    cleanup();
    await goesUnderANewName(old);
  });

  it.each(['Age', 'Why'])('%s emptied, then the field left', async (label) => {
    await saveProfile(label === 'Age' ? { age: 'Zebedee' } : { why: NOTE });
    const old = await talkedBefore();
    render(<AboutYouScreen />);
    await type(label, '');
    leave(label);
    cleanup();
    await goesUnderANewName(old);
  });

  it('a letter typed and taken back in the Index before the field is left: the talk keeps its name', async () => {
    await setIndex(NOTE, 'me');
    const old = await talkedBefore();
    render(<MemoryScreen />);
    await type('Index', `${NOTE} x`);
    await type('Index', NOTE.slice(0, -2));
    await type('Index', NOTE);
    leave('Index');
    await waitFor(async () => expect((await getIndex()).body).toBe(NOTE));
    cleanup();
    expect((await says('Tell me more')).talk).toBe(old);
  });
});

describe('after the tutor takes words out because he asked', () => {
  /** An answer that changes memory, a millisecond or more after he asked, as a real one does (a fake answer can come back in the same one). */
  const changes = (update: NonNullable<TalkAnswer['memory_update']>) => async (): Promise<TalkAnswer> => {
    const called = Date.now();
    await waitFor(() => expect(Date.now()).toBeGreaterThan(called));
    return { answer: REPEATED, words: [], memory_update: update };
  };
  const OTHER = 'rom.9';

  /** The turn that asks for the change, then what the next requests of this talk and of another one carry. */
  async function goneFromBothTalks(update: NonNullable<TalkAnswer['memory_update']>): Promise<void> {
    const old = await talkedBefore();
    const when = Date.now() - HOUR;
    await addTurn(OTHER, 'Who is Israel?', REPEATED, [], when);
    await says('Forget that', changes(update));
    const next = await says('Tell me more');
    expect(next.talk).not.toBe(old);
    expect(next.talk).toMatch(/^rom\.8@\d+$/);
    expect(next.request.history?.map((h) => h.a)).not.toContain(REPEATED);
    expect(next.request.summary).toBeUndefined();
    const result = renderHook(() => useTalk('rom', 9, () => undefined)).result;
    asked.mockImplementationOnce(async () => ({ answer: 'Yes.', words: [] }));
    const from = asked.mock.calls.length;
    act(() => result.current.say(scope, 'And here?'));
    await waitFor(async () => expect(await listTurns(OTHER)).toHaveLength(2));
    const [request, options] = asked.mock.calls[from] as [TalkRequest, AskOptions];
    expect(options.talk).not.toBe(`${OTHER}@${when}`);
    expect(request.history?.map((h) => h.a)).not.toContain(REPEATED);
  }

  it('a note removed', async () => {
    await putNote('book:Romans', NOTE, 'me');
    await goneFromBothTalks([{ name: 'book:Romans', remove: true, directed: true }]);
    expect(await listNotes()).toEqual([]);
  });

  it('the Index removed', async () => {
    await setIndex(NOTE, 'me');
    await goneFromBothTalks([{ name: 'index', remove: true, directed: true }]);
    expect((await getIndex()).body).toBe('');
  });

  it('a note replaced, a line taken out', async () => {
    await putNote('book:Romans', BOTH, 'me');
    await goneFromBothTalks([{ name: 'book:Romans', replace: KEPT, directed: true }]);
    expect((await getNote('book:Romans'))?.text).toBe(KEPT);
  });

  it('the Index replaced, a line taken out', async () => {
    await setIndex(BOTH, 'me');
    await goneFromBothTalks([{ name: 'index', replace: KEPT, directed: true }]);
    expect((await getIndex()).body).toBe(KEPT);
  });

  it('an append takes nothing out: the talk keeps its name', async () => {
    await putNote('book:Romans', NOTE, 'me');
    const old = await talkedBefore();
    await says('Note that', changes([{ name: 'book:Romans', append: KEPT }]));
    expect((await getNote('book:Romans'))?.text).toBe(`${NOTE}\n${KEPT}`);
    expect((await says('Tell me more')).talk).toBe(old);
  });
});

const PLACE = 'Zarephath';
const PLAIN = 'Hope waits.';
const FROM_HISTORY = `Yesterday you read about ${PLACE}.`;
const FORGOTTEN = 'He has deleted something kept about him since, so this earlier answer is not repeated.';
const FROM = { changes: [], refused: [], fromHistory: { noted: [] } };

/** Two places he has been, a stop each, two days apart. */
async function beenToTwoPlaces(): Promise<HistoryStop[]> {
  const journey = made(Date.now() - 3 * DAY, [go('gen 1', 5 * MIN)]);
  const later = made(Date.now() - DAY, [go('psa 8', 5 * MIN)], journey);
  await keepStops([...later.stops.values()] as HistoryStop[]);
  return listStops();
}

/** A plain answer, then one made from History with its summary, an hour old. */
async function talkedFromHistory(ref = REF): Promise<string> {
  const when = Date.now() - HOUR;
  await addTurn(ref, 'What is hope?', PLAIN, [], when);
  await addTurn(ref, 'Where was I?', FROM_HISTORY, [], when + 1, FROM);
  await keepTalkSummary(ref, `He asked about hope and ${PLACE}.`, 2, when + 1, false, true);
  return `${ref}@${when}`;
}

async function deletesEverything(): Promise<void> {
  render(<YourHistory onChoose={() => undefined} />);
  await tap('Your history');
  fireEvent.click(await screen.findByRole('button', { name: /^Delete everything/ }));
  await tap('Delete everything');
  await screen.findByText('Your history is deleted.');
  cleanup();
}

/** He taps a place to delete, and then one of its two buttons; `at` is the time on it that he tapped. */
async function deletesPicked(button: 'stop' | 'day', stop: HistoryStop, at = stop.visits[0].start): Promise<void> {
  const closed = vi.fn();
  render(<PickedSheet picked={{ stop, at }} onClose={closed} />);
  fireEvent.click(await screen.findByRole('button', { name: new RegExp(`^Delete this ${button}`) }));
  await waitFor(() => expect(closed).toHaveBeenCalled());
  cleanup();
}

/** The next request after a delete from History: the plain answer is told, the one from History is not, nor its summary, and the talk has a new name. */
async function forgetsTheHistoryAnswer(old: string): Promise<void> {
  const next = await says('Tell me more');
  expect(next.talk).not.toBe(old);
  expect(next.talk).toMatch(/^rom\.8@\d+$/);
  expect(JSON.stringify(next.request)).not.toContain(PLACE);
  expect(next.request.history).toEqual([
    { q: 'What is hope?', a: PLAIN },
    { q: 'Where was I?', a: FORGOTTEN },
  ]);
  expect(next.request.summary).toBeUndefined();
  expect((await says('And then?')).talk).toBe(next.talk);
  // on his own screen nothing is hidden
  expect((await listTurns(REF))[1].a).toBe(FROM_HISTORY);
}

describe('after he deletes places from History', () => {
  it('Delete everything: no answer made from History is told again', async () => {
    await beenToTwoPlaces();
    const old = await talkedFromHistory();
    await deletesEverything();
    expect(await listStops()).toEqual([]);
    await forgetsTheHistoryAnswer(old);
  });

  it('Delete this stop', async () => {
    const [stop] = await beenToTwoPlaces();
    const old = await talkedFromHistory();
    await deletesPicked('stop', stop);
    expect(await listStops()).toHaveLength(1);
    await forgetsTheHistoryAnswer(old);
  });

  it('Delete this day', async () => {
    const [stop] = await beenToTwoPlaces();
    const old = await talkedFromHistory();
    await deletesPicked('day', stop);
    expect(await listStops()).toHaveLength(1);
    await forgetsTheHistoryAnswer(old);
  });

  it('a summary not marked as from History that covers such an answer goes too', async () => {
    await beenToTwoPlaces();
    const old = await talkedFromHistory();
    await keepTalkSummary(REF, `He asked about hope and ${PLACE}.`, 2, Date.now() - HOUR);
    await deletesEverything();
    await forgetsTheHistoryAnswer(old);
  });

  it('a talk with no answer from History keeps its name, its answers and its summary', async () => {
    await beenToTwoPlaces();
    const when = Date.now() - HOUR;
    await addTurn(REF, 'What is hope?', PLAIN, [], when);
    await keepTalkSummary(REF, 'He asked about hope.', 1, when);
    await talkedFromHistory('rom.9');
    await deletesEverything();
    expect((await getTalkSummary(REF))?.summary).toBe('He asked about hope.');
    expect(await getTalkSummary('rom.9')).toBeUndefined();
    const next = await says('Tell me more');
    expect(next.talk).toBe(`${REF}@${when}`);
    expect(next.request.history).toEqual([{ q: 'What is hope?', a: PLAIN }]);
  });

  it('a delete that takes no visit away forgets nothing', async () => {
    const [stop] = await beenToTwoPlaces();
    const old = await talkedFromHistory();
    await deletesPicked('day', stop, Date.now() - 10 * DAY);
    expect(await listStops()).toHaveLength(2);
    expect(await getTalkSummary(REF)).toBeDefined();
    const next = await says('Tell me more');
    expect(next.talk).toBe(old);
    expect(next.request.history?.[1].a).toBe(FROM_HISTORY);
  });
});

describe('an answer still on its way when he deletes from History', () => {
  /** An answer that comes back after he deleted everything, a millisecond or more after he asked, with a summary of the talk. */
  const afterDeleting = (answer: string) => async (): Promise<TalkAnswer> => {
    const called = Date.now();
    await waitFor(() => expect(Date.now()).toBeGreaterThan(called));
    await deletesEverything();
    return { answer, words: [], summary: `He was told: ${answer}` };
  };
  const elevenTurns = async (last: typeof FROM | undefined) => {
    for (let i = 0; i < 10; i += 1) await addTurn(REF, `Question ${i}`, 'Yes.', [], Date.now() - HOUR + i);
    await addTurn(REF, 'Question 10', 'Yes.', [], Date.now() - HOUR + 10, last);
  };

  it('one from History is not sent again, nor is the summary it writes kept', async () => {
    await beenToTwoPlaces();
    await elevenTurns(FROM);
    await says('Where was I?', afterDeleting(FROM_HISTORY));
    expect(await getTalkSummary(REF)).toBeUndefined();
    const next = await says('Tell me more');
    expect(JSON.stringify(next.request)).not.toContain(PLACE);
    expect(next.request.history?.at(-1)).toEqual({ q: 'Where was I?', a: FORGOTTEN });
  });

  it('one not from History is sent, and its summary kept', async () => {
    await beenToTwoPlaces();
    await elevenTurns(undefined);
    await says('What is hope?', afterDeleting(PLAIN));
    expect((await getTalkSummary(REF))?.summary).toBe(`He was told: ${PLAIN}`);
    const next = await says('Tell me more');
    expect(next.request.history?.at(-1)).toEqual({ q: 'What is hope?', a: PLAIN });
  });
});

describe('after he takes a line out of My study way', () => {
  const onTheStudyWay = async () => {
    await keepStudyWayLine(NOTE);
    const old = await talkedBefore();
    render(<StudyWayScreen />);
    return old;
  };

  it('Delete', async () => {
    const old = await onTheStudyWay();
    await tap(`Delete: ${NOTE}`);
    await waitFor(async () => expect(await listStudyWay()).toEqual([]));
    cleanup();
    await goesUnderANewName(old);
  });

  it('Edit and Save that takes a word out', async () => {
    const old = await onTheStudyWay();
    await tap(`Edit: ${NOTE}`);
    await type('Study way line', 'My brother is ill.');
    await tap('Save');
    await screen.findByRole('button', { name: 'Edit: My brother is ill.' });
    cleanup();
    await goesUnderANewName(old);
  });

  it('Edit and Save that only adds forgets nothing', async () => {
    const old = await onTheStudyWay();
    await tap(`Edit: ${NOTE}`);
    await type('Study way line', `${NOTE} Ask often.`);
    await tap('Save');
    await screen.findByRole('button', { name: `Edit: ${NOTE} Ask often.` });
    cleanup();
    expect((await says('Tell me more')).talk).toBe(old);
  });
});

describe('after he clears his quiz goal', () => {
  const withAGoal = async () => {
    await db.settings.put({ key: 'quizGoal', value: NOTE });
    const old = await talkedBefore();
    render(<QuizGoalControl row={rowOf('quizGoal')!} />);
    await screen.findByText(`Kept: ${NOTE}`);
    return old;
  };

  it('Clear', async () => {
    const old = await withAGoal();
    await tap('Clear');
    await screen.findByText('No goal kept');
    cleanup();
    await goesUnderANewName(old);
  });

  it('a new goal saved over the old one forgets nothing', async () => {
    const old = await withAGoal();
    fireEvent.change(screen.getByRole('textbox', { name: 'Quiz goal' }), { target: { value: 'to read John' } });
    await tap('Save');
    await screen.findByText('Kept: to read John');
    cleanup();
    expect((await says('Tell me more')).talk).toBe(old);
  });
});
