// What he deletes in Settings > Memory or About you is not repeated by a talk (mw-fi2wq9i.52): the next request goes under a new talk name, so the mill's own session does not remember it, holds one
// fixed sentence for each earlier answer and no summary of them. His screen keeps every turn. The same for words he takes out by an edit, or has the tutor take out (mw-fi2wq9i.65).
import 'fake-indexeddb/auto';
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AboutYouScreen } from '../../src/AboutYouScreen';
import type { Chapter } from '../../src/data/chapter';
import { db } from '../../src/data/db';
import { getIndex, getNote, listNotes, putNote, setIndex } from '../../src/data/repositories/memory';
import { getProfile, keepProfileNote, learnFromTalk, saveProfile } from '../../src/data/repositories/profile';
import { addTurn, getTalkSummary, keepTalkSummary, listTurns } from '../../src/data/repositories/talks';
import { MemoryScreen } from '../../src/MemoryScreen';
import type { TalkAnswer, TalkRequest, TalkScope } from '../../src/services/talk';
import type { AskOptions } from '../../src/services/tutor';
import { useTalk } from '../../src/useTalk';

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
  await Promise.all([db.settings.clear(), db.talks.clear(), db.talkSummaries.clear(), db.talkPictures.clear()]);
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
