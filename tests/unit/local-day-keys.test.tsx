// tests/unit/local-day-keys.test.tsx — a day in a name or a key is the phone's own (mw-mr4xgrw.243): at 8 p.m. in New York on December 26, 2026 the UTC day is already the 27th.
// Memory's Export names its file by the phone's day, and a usage row and a daily record are kept under that day.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { downloadSeam } from '../../src/audio/clip';
import { localDate, setTicked } from '../../src/data/daily/dailyStore';
import { db } from '../../src/data/db';
import { listUsage, recordUsage } from '../../src/data/repositories/usage';
import { MemoryScreen } from '../../src/MemoryScreen';

const EVENING = '2026-12-27T01:00:00.000Z'; // 8 p.m. on December 26 in New York
const DAY = '2026-12-26';
const zone = process.env.TZ;

beforeEach(async () => {
  process.env.TZ = 'America/New_York';
  vi.useFakeTimers({ toFake: ['Date'] }); // clock: the evening the file is saved on
  vi.setSystemTime(new Date(EVENING));
  await db.open();
  await Promise.all([db.usage.clear(), db.settings.clear()]);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  if (zone === undefined) delete process.env.TZ;
  else process.env.TZ = zone;
});
afterAll(() => db.close());

describe('at 8 p.m. in New York on December 26, 2026', () => {
  it('is an evening whose UTC day is the next one', () => {
    expect(new Date().getTimezoneOffset()).toBe(300);
    expect(new Date().getHours()).toBe(20);
  });

  it('saves the memory export under the 26th', async () => {
    const saved: string[] = [];
    vi.spyOn(downloadSeam, 'save').mockImplementation((name) => void saved.push(name));
    render(<MemoryScreen />);
    const button = await screen.findByRole('button', { name: 'Export' });
    await act(async () => fireEvent.click(button));
    await screen.findByText(`Saved lampas-memory-${DAY}.json.`);
    expect(saved).toEqual([`lampas-memory-${DAY}.json`]);
  });

  it('keeps a usage row under the 26th', async () => {
    await recordUsage('screen:memory');
    expect(await listUsage()).toEqual([{ key: `${DAY}|screen:memory`, day: DAY, name: 'screen:memory', count: 1 }]);
  });

  it('keeps a daily record under the 26th', async () => {
    await setTicked(localDate(new Date()), 'review', true);
    const row = await db.settings.get('dailyDone');
    expect(JSON.parse(String(row?.value))).toEqual({ [DAY]: { ticked: ['review'], opened: [] } });
  });
});
