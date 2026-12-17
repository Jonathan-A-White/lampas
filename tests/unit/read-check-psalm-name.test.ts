// tests/unit/read-check-psalm-name.test.ts — mw-fnvjof.17.467: the Reading check names one psalm in the singular ('Psalm 23:1', as the Verse view's heading does,
// mw-fnvjof.17.463) in its request's reference, and the learner memory chosen for that reference is the same as before: notes are kept by book name, so a note kept
// while the reference read 'Psalms 23:1' is still found. The mill is a fake askVerseRead; the recorder is tests/support/fake-recorder.ts.
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Verse } from '../../src/data/chapter';
import { db } from '../../src/data/db';
import { putNote } from '../../src/data/repositories/memory';
import { learnerMemory } from '../../src/data/learnerMemory';
import type { VerseReadAnswer } from '../../src/services/reading';
import { FakeRecorder, stubRecorder } from '../support/fake-recorder';
import { useReadChecks, type KeepAnswer } from '../../src/useReadChecks';

const asked = vi.hoisted(() => ({ requests: [] as { reference: string; memory?: { index: string; notes: { name: string; text: string }[] } }[] }));
vi.mock('../../src/services/reading', async (original) => ({
  ...(await original<typeof import('../../src/services/reading')>()),
  askVerseRead: vi.fn(async (request: (typeof asked.requests)[number]) => {
    asked.requests.push(request);
    return { verdict: 'well-read', focus_words: [], note: 'Well read.' };
  }),
}));
vi.mock('../../src/services/deviceKey', () => ({ getDeviceKeyBytes: () => new Uint8Array(32) }));

const verse: Verse = {
  n: 1,
  g: [{ t: 'Κύριος', tr: 'kyrios', s: 'G2962', l: 'κύριος', p: 'N-NSM' } as Verse['g'][number]],
  e: [{ t: 'The Lord is my shepherd', g: [0] }],
};

beforeEach(async () => {
  stubRecorder();
  asked.requests = [];
  await db.open();
  await db.settings.clear();
});
afterEach(() => db.close());

/** He reads verse 1 of the chapter titled `title` and the request the mill got comes back. */
async function requestFor(book: string, chapter: number, title: string): Promise<(typeof asked.requests)[number]> {
  FakeRecorder.durationMs = 5000;
  const kept: VerseReadAnswer[] = [];
  const keep: KeepAnswer = (_unit, got) => void kept.push(got);
  const { result } = renderHook(() => useReadChecks(book, chapter, title, 'english', undefined, keep));
  await act(async () => result.current.press(verse));
  await act(async () => result.current.release());
  await waitFor(() => expect(kept).toHaveLength(1));
  return asked.requests[0];
}

describe('the Reading check names a psalm in the singular', () => {
  it('Psalm 23:1 reads "Psalm 23:1", though the chapter is titled "Psalms 23"', async () => {
    expect((await requestFor('psa', 23, 'Psalms 23')).reference).toBe('Psalm 23:1');
  });

  it('another book keeps its name: Romans 8:1', async () => {
    expect((await requestFor('rom', 8, 'Romans 8')).reference).toBe('Romans 8:1');
  });

  it('a note kept under the book while the reference read "Psalms 23:1" is still sent with the reading of Psalm 23:1', async () => {
    await putNote('book:Psalms', 'He knows this psalm by heart.', 'me', 1);
    // what the old reference found, the new one finds as well
    const old = await learnerMemory('Psalms 23:1');
    expect(old?.notes.map((n) => n.name)).toEqual(['book:Psalms']);
    const request = await requestFor('psa', 23, 'Psalms 23');
    expect(request.memory).toEqual(old);
  });
});
