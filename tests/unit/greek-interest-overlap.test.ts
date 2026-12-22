// Two moves of a dial that overlap (the Hebrew raise from setLanguages('both') and a tap on the Greek dial) each read both levels at their start and wrote the shared managed
// settings (weave, readerView, newWordsADay) in the wrong order, so the settings could disagree with the dial (mw-qtu3zvz.180, found by mw-qtu3zvz.175).
// The test makes the writes land at random times (a random delay on every db.settings call, a fixed seed per round) and starts both moves at once.
import 'fake-indexeddb/auto';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '../../src/data/db';
import { clearBus } from '../../src/events/bus';
import { getGoal, getGreekInterest, getHebrewInterest, getNewWordsADay, getReaderView, getWeave, setGreekInterest, setLanguages } from '../../src/data/repositories';

afterAll(() => db.close());
beforeEach(async () => {
  clearBus();
  window.localStorage.clear();
  await db.open();
  await db.settings.clear();
});
afterEach(() => vi.restoreAllMocks());

/** A small seeded generator (mulberry32), so a round that fails can be run again. */
const seeded = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/** Every call of these db.settings methods waits a random 0 to 3 ms first. */
function delayWrites(random: () => number): void {
  for (const name of ['get', 'put', 'delete', 'toArray'] as const) {
    const original = db.settings[name].bind(db.settings) as (...args: unknown[]) => Promise<unknown>;
    vi.spyOn(db.settings, name).mockImplementation(((...args: unknown[]) =>
      // a real-time wait: the point of the test is that a write lands at an unpredictable time
      new Promise((resolve) => setTimeout(resolve, Math.floor(random() * 4))).then(() => original(...args))) as never);
  }
}

describe('a language chosen while the Greek dial is tapped', () => {
  for (let round = 1; round <= 10; round += 1) {
    it(`round ${round}: ends with the weave Solid and the Greek view, whichever lands first`, async () => {
      // both dials at 0, each left at 4 (Reading) when its language was dropped
      await db.settings.bulkPut([
        { key: 'greekInterest', value: '0' },
        { key: 'hebrewInterest', value: '0' },
        { key: 'greekKept.level', value: '4' },
        { key: 'hebrewKept.level', value: '4' },
        { key: 'readerView', value: 'english' },
        { key: 'weave', value: 'off' },
        { key: 'newWordsADay', value: '0' },
      ]);
      delayWrites(seeded(round));
      await Promise.all([setLanguages('both'), setGreekInterest(3)]);
      vi.restoreAllMocks();
      expect(await getHebrewInterest()).toBe(4);
      expect(await getGreekInterest()).toBeGreaterThanOrEqual(3);
      expect(await getWeave()).toBe('solid');
      expect(await getReaderView()).toBe('greek');
      expect(await getNewWordsADay()).toBe(5);
    });
  }
});

describe('the Greek dial lowered while the Hebrew dial is raised past it', () => {
  for (let round = 1; round <= 10; round += 1) {
    it(`round ${round}: the Hebrew dial at 4 keeps the Goal the Greek step 3 would turn off`, async () => {
      await db.settings.bulkPut([
        { key: 'greekInterest', value: '4' },
        { key: 'hebrewInterest', value: '0' },
        { key: 'hebrewKept.level', value: '4' },
        { key: 'readerView', value: 'greek' },
        { key: 'weave', value: 'solid' },
        { key: 'newWordsADay', value: '5' },
        { key: 'goal', value: 'John 3:16' },
      ]);
      delayWrites(seeded(round));
      await Promise.all([setLanguages('both'), setGreekInterest(3)]);
      vi.restoreAllMocks();
      expect(await getHebrewInterest()).toBe(4);
      expect(await getGreekInterest()).toBe(3);
      expect(await getWeave()).toBe('solid');
      expect(await getReaderView()).toBe('greek');
      expect(await getGoal()).toBe('John 3:16');
    });
  }
});
