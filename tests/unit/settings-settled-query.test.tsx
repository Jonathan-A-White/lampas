// The Settings home reads every setting after each write, and a dial move is a dozen writes: a read for each made 'English only' 14 s and 'Greek and Hebrew' again 30 s in
// features/steps/languages.steps.tsx (mw-qtu3zvz.294). useSettledQuery reads once after a burst of writes ends, from the last run alone.
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '../../src/data/db';
import { MAX_WAIT_MS, noteWrite, untilQuiet, useSettledQuery } from '../../src/settings/useSettledQuery';
import { ASYNC_WAIT_MS } from '../support/timeouts';

afterAll(() => db.close());
beforeEach(async () => {
  await db.open();
  await db.settings.clear();
});
afterEach(() => vi.useRealTimers());

// long beside the time a put takes, even on a loaded host
const QUIET_MS = 1000;

/** A hook that reads one setting and counts its reads. */
function counted(): { reads: () => number; value: () => string | undefined } {
  let reads = 0;
  const { result } = renderHook(() =>
    useSettledQuery(
      async () => {
        reads += 1;
        return String((await db.settings.get('n'))?.value);
      },
      [],
      QUIET_MS,
    ),
  );
  return { reads: () => reads, value: () => result.current };
}

describe('useSettledQuery', () => {
  it('reads at once the first time', async () => {
    await db.settings.put({ key: 'n', value: '0' });
    const watched = counted();
    await waitFor(() => expect(watched.value()).toBe('0'));
    expect(watched.reads()).toBe(1);
  });

  it('reads a burst of writes once, after the burst, and shows the last of them', async () => {
    await db.settings.put({ key: 'n', value: '0' });
    const watched = counted();
    await waitFor(() => expect(watched.value()).toBe('0'));
    // twelve writes, one after the other: a read for each was the fault
    for (let n = 1; n <= 12; n += 1) await db.settings.put({ key: 'n', value: String(n) });
    await waitFor(() => expect(watched.value()).toBe('12'), { timeout: ASYNC_WAIT_MS });
    // the first read, and the one after the burst
    expect(watched.reads()).toBe(2);
  });
});

describe('untilQuiet', () => {
  it('waits for the quiet time after the last write', async () => {
    vi.useFakeTimers();
    noteWrite();
    let done = false;
    void untilQuiet(100, Date.now()).then(() => (done = true));
    await act(() => vi.advanceTimersByTimeAsync(90));
    expect(done).toBe(false);
    noteWrite();
    await act(() => vi.advanceTimersByTimeAsync(90));
    expect(done).toBe(false);
    await act(() => vi.advanceTimersByTimeAsync(20));
    expect(done).toBe(true);
  });

  it('stops waiting when the longest wait is past, though the writes never stop', async () => {
    vi.useFakeTimers();
    noteWrite();
    let done = false;
    void untilQuiet(100, Date.now()).then(() => (done = true));
    for (let at = 0; at < MAX_WAIT_MS - 50; at += 50) {
      await act(() => vi.advanceTimersByTimeAsync(50));
      noteWrite();
      expect(done, `waiting at ${at} ms`).toBe(false);
    }
    await act(() => vi.advanceTimersByTimeAsync(100));
    expect(done).toBe(true);
  });
});
