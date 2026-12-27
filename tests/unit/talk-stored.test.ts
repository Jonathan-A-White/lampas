// tests/unit/talk-stored.test.ts — the wait a step file's open() makes before it clears the database (mw-fi2wq9i.67): a talk under way, stored late, would land
// in the next scenario's database.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setPending, startRunning, talkKey } from '../../src/pending/pendingAsks';
import { talksStored } from '../support/talk-stored';

const KEY = talkKey('rom.8.28');
const waiting = { phase: 'waiting', question: 'why', startedAt: 1 } as const;

/** Starts a talk as src/useTalk.ts does, asks for the wait, and lets 100 ms of the fake clock go by. */
async function talkUnderWay(): Promise<{ stop: () => void; wait: Promise<void>; returned: () => boolean }> {
  setPending(KEY, waiting);
  const stop = startRunning(KEY);
  let done = false;
  const wait = talksStored().then(() => void (done = true));
  await vi.advanceTimersByTimeAsync(100);
  return { stop, wait, returned: () => done };
}

describe('talksStored', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }); // clock: the time a slow store takes
  });
  afterEach(() => vi.useRealTimers());

  it('does not return while a talk under way is still being stored', async () => {
    const { stop, wait, returned } = await talkUnderWay();
    expect(returned()).toBe(false);
    setPending(KEY, undefined);
    stop();
    await wait;
  });

  it('returns once a talk under way is given up, though its line stays', async () => {
    const { stop, wait, returned } = await talkUnderWay();
    expect(returned()).toBe(false);
    stop();
    await wait;
  });

  it('returns at once for a line nobody is waiting for', async () => {
    setPending(KEY, waiting);
    await talksStored();
  });
});
