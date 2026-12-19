// Tools reads every setting to know which doors to draw, and a dial move is a dozen writes: a read for each queued ahead of the next write (mw-qtu3zvz.294 fixed the Settings home;
// mw-qtu3zvz.297 is the same fault on Tools). It reads once after a burst of writes ends, as src/settings/useSettledQuery.ts does for Settings (tests/unit/settings-settled-query.test.tsx).
import 'fake-indexeddb/auto';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '../../src/data/db';
import { clearBus } from '../../src/events/bus';
import { ToolsScreen } from '../../src/ToolsScreen';
import { stubChapterFetch } from '../support/chapter-fetch';

const counter = vi.hoisted(() => ({ reads: 0 }));

vi.mock('../../src/settings/rows', async (importActual) => {
  const actual = await importActual<typeof import('../../src/settings/rows')>();
  return {
    ...actual,
    readValues: (...args: Parameters<typeof actual.readValues>) => {
      counter.reads += 1;
      return actual.readValues(...args);
    },
  };
});

beforeEach(async () => {
  clearBus();
  stubChapterFetch();
  window.history.replaceState(null, '', '/#/tools');
  await db.open();
  await db.settings.clear();
  counter.reads = 0;
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('Tools', () => {
  afterEach(() => vi.restoreAllMocks());

  it('reads the values at most twice when a dial moves, whatever the number of writes', async () => {
    render(<ToolsScreen />);
    await screen.findByRole('list', { name: 'Tools' });
    await waitFor(() => expect(counter.reads).toBeGreaterThanOrEqual(1));
    // The settled query measures its quiet window by performance.now (src/settings/useSettledQuery.ts), so the burst is held on that clock: however slow the host writes, no window closes inside it.
    const clock = { at: performance.now() };
    vi.spyOn(performance, 'now').mockImplementation(() => clock.at);
    // a dial move: a dozen writes, one after the other
    for (let n = 1; n <= 12; n += 1) await db.settings.put({ key: 'tools-test-dial', value: String(n) });
    expect(counter.reads).toBeLessThanOrEqual(2);
    // Dexie tells a live query of the last write a little after the write resolves, and on a loaded host that can be later than the clock moves below: the runs of the writes before it would read, and then its own run would read again (3 reads, seen once at the end of a 16-minute suite). So the runs the burst started are all waiting before the burst ends.
    await new Promise((resolve) => setTimeout(resolve, 300)); // a real-time wait: nothing must read while the held clock keeps every run waiting, and Dexie's notices of the writes need this long to reach the hook
    expect(counter.reads).toBeLessThanOrEqual(2);
    // the burst ends: the quiet window (100 ms) goes by, and the longest wait (2 s) does not need to
    clock.at += 500;
    await waitFor(() => expect(counter.reads).toBe(2));
    // the runs the burst started find a newer one and read nothing: a read that should not come would show here
    clock.at += 5000;
    await new Promise((resolve) => setTimeout(resolve, 300)); // a real-time wait: nothing must read in this window, and the waiting runs look again within 100 ms of it
    expect(counter.reads).toBeLessThanOrEqual(2);
  });
});
