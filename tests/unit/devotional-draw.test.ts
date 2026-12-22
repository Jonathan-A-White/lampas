// tests/unit/devotional-draw.test.ts — the one draw over sources (mw-r9xo1pj.4): drawPool, and devotionalForDay, anotherDevotional, pickableDevotionals and devotionalToday through it.
import { describe, expect, it } from 'vitest';
import {
  ALL_SOURCES,
  DEFAULT_DEVOTIONAL,
  DEVOTIONALS,
  DEVOTIONAL_SOURCES,
  RANDOM,
  anotherDevotional,
  devotionalForDay,
  drawPool,
  drawSourcesOf,
  pickableDevotionals,
  slotFrom,
  tickedDevotionals,
} from '../../src/data/daily/devotionals';
import { devotionalToday } from '../../src/data/daily/devotionalsToday';

const ticked = DEVOTIONALS.map((d) => d.id);
const everyOwned = new Set(ticked);
const year = Array.from({ length: 400 }, (_, i) => new Date(2026, 0, 1 + i));
const NO_LOGOS = { logos: false };
const idsOf = (pool: readonly { id: string }[]) => pool.map((d) => d.id);

// what a device saved while Morning RePhil was a devotional: the id Which devotional kept for it, which no catalog lists now
const OLD_CHOICE = ['rephil', 'morning'].join(':');

describe('the sources', () => {
  it('names each source once, with who gives it', () => {
    expect(DEVOTIONAL_SOURCES.map((s) => [s.id, s.provider])).toEqual([['logos', 'Logos']]);
  });

  it('is on from Logos itself and its switch: absent reads as On', () => {
    expect(drawSourcesOf(true)).toEqual(ALL_SOURCES);
    expect(drawSourcesOf(true, 'off')).toEqual(NO_LOGOS);
    expect(drawSourcesOf(false, 'on')).toEqual(NO_LOGOS);
    expect(drawSourcesOf(false, 'off')).toEqual(NO_LOGOS);
  });
});

describe('drawPool', () => {
  it('holds the ticked Logos devotionals while the source is on', () => {
    expect(idsOf(drawPool(ticked))).toEqual(ticked);
    expect(drawPool(ticked, NO_LOGOS)).toEqual([]);
  });

  it('holds only the ticked ones', () => {
    expect(idsOf(drawPool([DEFAULT_DEVOTIONAL]))).toEqual([DEFAULT_DEVOTIONAL]);
    expect(drawPool([])).toEqual([]);
  });

  it('a ticked set that held the removed devotional draws from the rest, or gives the default when none is left (mw-qtu3zvz.317)', () => {
    expect(tickedDevotionals(`${OLD_CHOICE},${DEFAULT_DEVOTIONAL}`)).toEqual([DEFAULT_DEVOTIONAL]);
    expect(idsOf(drawPool(tickedDevotionals(`${OLD_CHOICE},${DEFAULT_DEVOTIONAL}`)))).toEqual([DEFAULT_DEVOTIONAL]);
    expect(tickedDevotionals(OLD_CHOICE)).toEqual([]);
    expect(year.map((d) => devotionalForDay(RANDOM, tickedDevotionals(OLD_CHOICE), d).id)).toEqual(year.map(() => DEFAULT_DEVOTIONAL));
  });
});

describe('Random, drawn from the sources that are on', () => {
  it('draws from the whole ticked list', () => {
    expect(new Set(year.map((d) => devotionalForDay(RANDOM, ticked, d).id)).size).toBeGreaterThan(5);
  });

  it("ignores the day's pick when its source is off, and keeps it while it is on", () => {
    const day = new Date(2026, 10, 19);
    const other = DEVOTIONALS[3].id;
    expect(devotionalForDay(RANDOM, ticked, day, other).id).toBe(other);
    expect(devotionalForDay(RANDOM, ticked, day, other, NO_LOGOS).id).toBe(DEFAULT_DEVOTIONAL);
  });

  it("ignores a day's pick the catalog does not hold (one kept while Morning RePhil was a devotional)", () => {
    const day = new Date(2026, 10, 19);
    expect(devotionalForDay(RANDOM, [DEFAULT_DEVOTIONAL], day, OLD_CHOICE).id).toBe(DEFAULT_DEVOTIONAL);
  });

  it('gives Morning and Evening when the source is off', () => {
    expect(devotionalForDay(RANDOM, ticked, new Date(2026, 10, 19), undefined, NO_LOGOS).id).toBe(DEFAULT_DEVOTIONAL);
  });

  it('keeps a devotional he chose by name, whatever is on', () => {
    expect(devotionalForDay(DEFAULT_DEVOTIONAL, ticked, new Date(2026, 10, 19), undefined, NO_LOGOS).id).toBe(DEFAULT_DEVOTIONAL);
  });

  it('a saved choice the catalog lacks opens on the default devotional', () => {
    expect(devotionalForDay(OLD_CHOICE, ticked, new Date(2026, 10, 19)).id).toBe(DEFAULT_DEVOTIONAL);
  });

  it('draws round the devotionals another slot shows, or from the whole draw when nothing is left', () => {
    const day = new Date(2026, 10, 19);
    const first = devotionalForDay(RANDOM, ticked, day).id;
    expect(devotionalForDay(RANDOM, ticked, day, undefined, ALL_SOURCES, new Set([first])).id).not.toBe(first);
    expect(devotionalForDay(RANDOM, [first], day, undefined, ALL_SOURCES, new Set([first])).id).toBe(first);
  });
});

describe('Another, drawn from the same source', () => {
  it('never offers a Logos devotional with Logos devotionals off', () => {
    expect(anotherDevotional(DEFAULT_DEVOTIONAL, ticked, () => 0, NO_LOGOS)).toBe(DEFAULT_DEVOTIONAL);
  });

  it('draws one other than the one shown', () => {
    for (let i = 0; i < 40; i++) expect(anotherDevotional(DEFAULT_DEVOTIONAL, ticked, () => i / 40)).not.toBe(DEFAULT_DEVOTIONAL);
  });
});

describe('the picker, over the same source', () => {
  it('lists no Logos devotional but the chosen one with Logos devotionals off', () => {
    expect(idsOf(pickableDevotionals(ticked, DEFAULT_DEVOTIONAL, everyOwned, NO_LOGOS))).toEqual([DEFAULT_DEVOTIONAL]);
  });

  it('lists the ticked devotionals while it is on', () => {
    expect(idsOf(pickableDevotionals(ticked, DEFAULT_DEVOTIONAL, everyOwned))).toEqual(ticked);
  });
});

describe("Today's devotional, over the same source", () => {
  const base = { choice: RANDOM, ticked, date: new Date(2026, 10, 19), logosOn: true };

  it('draws a Logos devotional while the source is on', () => {
    for (const date of year.slice(0, 40)) expect(ticked).toContain(devotionalToday({ ...base, date })?.devotional.id);
  });

  it('shows nothing with the Logos source off', () => {
    expect(devotionalToday({ ...base, logosOn: false })).toBeUndefined();
    expect(devotionalToday({ ...base, choice: DEFAULT_DEVOTIONAL, logosOn: false })).toBeUndefined();
  });

  it('a saved choice the catalog lacks shows the default devotional', () => {
    expect(devotionalToday({ ...base, choice: OLD_CHOICE })?.devotional.id).toBe(DEFAULT_DEVOTIONAL);
  });
});

describe('a slot kept before this version', () => {
  it('reads an old choice as the default, an old draw without it, and ignores the order and backup it also kept', () => {
    expect(slotFrom({ on: true, choice: OLD_CHOICE, draw: `${OLD_CHOICE},${DEFAULT_DEVOTIONAL}`, order: 'newest', backup: DEFAULT_DEVOTIONAL })).toEqual({ on: true, choice: DEFAULT_DEVOTIONAL, draw: DEFAULT_DEVOTIONAL });
  });
});
