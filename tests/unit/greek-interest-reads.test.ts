// The settings reads of the dial's repository (src/data/repositories/greekInterest.ts) take their row from the copy readTogether holds, not a db.settings.get each (mw-qtu3zvz.299,
// after mw-qtu3zvz.296): a run that reads the settings of the dials (Settings' values, the tutor's request) makes at most a few table reads.
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '../../src/data/db';
import { clearBus } from '../../src/events/bus';
import { placeInterest, setLanguages } from '../../src/data/repositories';
import { ROWS, readValues } from '../../src/settings/rows';
import { readTogether } from '../../src/settings/store';

afterAll(() => db.close());
beforeEach(async () => {
  clearBus();
  window.localStorage.clear();
  await db.open();
  await db.settings.clear();
});

const getKeys = async (run: () => Promise<unknown>): Promise<string[]> => {
  const get = vi.spyOn(db.settings, 'get');
  try {
    await run();
    return get.mock.calls.map((c) => String(c[0]));
  } finally {
    get.mockRestore();
  }
};

describe('the dials read the settings store through the run\'s copy', () => {
  it('reads the values of the rows the dials decide in at most 5 calls', async () => {
    const rows = ROWS.filter((r) => ['greekInterest', 'hebrewInterest', 'languages', 'depth'].includes(r.dependsOn?.key ?? '') || r.key === 'greekInterest' || r.key === 'hebrewInterest');
    expect(rows.length).toBeGreaterThan(5);
    const keys = await getKeys(() => readValues(rows));
    expect(keys.length, keys.join(' ')).toBeLessThanOrEqual(5);
  });

  it('reads no row from the table itself while the Languages row is read with the dials', async () => {
    await db.settings.bulkPut([
      { key: 'greekInterest', value: '3' },
      { key: 'hebrewInterest', value: '2' },
    ]);
    const keys = await getKeys(() => readValues(ROWS.filter((r) => r.key === 'languages' || r.dependsOn?.key === 'languages')));
    expect(keys, keys.join(' ')).toEqual([]);
  });

  it('places a phone whose two dials are saved from the one copy', async () => {
    await db.settings.bulkPut([
      { key: 'greekInterest', value: '3' },
      { key: 'hebrewInterest', value: '2' },
    ]);
    let placed: unknown;
    const keys = await getKeys(() => readTogether(async () => (placed = await placeInterest())));
    expect(placed).toEqual({ greek: 3, hebrew: 2 });
    expect(keys, keys.join(' ')).toEqual([]);
  });

  it('still reads the table after a write of the run, so a dial moved is seen', async () => {
    await db.settings.bulkPut([
      { key: 'greekInterest', value: '3' },
      { key: 'hebrewInterest', value: '0' },
      { key: 'hebrewKept.level', value: '2' },
    ]);
    await readTogether(() => setLanguages('both'));
    expect((await db.settings.get('hebrewInterest'))?.value).toBe('2');
    expect((await db.settings.get('hebrewKept.level'))).toBeUndefined();
  });
});
