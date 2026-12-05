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
  it('reads the values at most twice when a dial moves, whatever the number of writes', async () => {
    render(<ToolsScreen />);
    await screen.findByRole('list', { name: 'Tools' });
    await waitFor(() => expect(counter.reads).toBeGreaterThanOrEqual(1));
    // a dial move: a dozen writes, one after the other
    for (let n = 1; n <= 12; n += 1) await db.settings.put({ key: 'tools-test-dial', value: String(n) });
    // let the burst be read, and a little longer for a read that should not come
    await new Promise((resolve) => setTimeout(resolve, 1500)); // a real-time wait: nothing must read in this window, which the settled query would otherwise let a late read into
    expect(counter.reads).toBeLessThanOrEqual(2);
  });
});
