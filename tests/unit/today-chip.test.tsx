// tests/unit/today-chip.test.tsx — the Reader's Today chip and the tutor's Today list count the Devotional piece only when Today draws one (mw-r9xo1pj.6): with Logos Off and a Logos book
// chosen, Today draws no devotional (src/data/daily/devotionalsToday.ts devotionalToday), so the chip's 'of n' and the list leave it out.
import 'fake-indexeddb/auto';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { db } from '../../src/data/db';
import { RANDOM } from '../../src/data/daily/devotionals';
import { localDate } from '../../src/data/daily/dailyStore';
import { setSlot } from '../../src/settings/devotionalSlots';
import { todayEntries } from '../../src/data/learnerToday';
import { clearBus } from '../../src/events/bus';
import { TodayChip } from '../../src/today/TodayChip';
import { todayPieces } from '../../src/today/pieces';

const LOGOS_BOOK = 'LLS:20.10.1';
const day = new Date();
const on = { review: 'on', plan: 'on', psalms: 'on', devotional: 'on', memorize: 'on' };

beforeEach(async () => {
  clearBus();
  await db.open();
  await Promise.all([db.reviews.clear(), db.recalls.clear(), db.settings.clear(), db.meta.clear()]);
  await db.meta.bulkPut([{ key: 'wordsSeeded', value: '1' }, { key: 'reviewsSeeded', value: '1' }]);
});
afterEach(cleanup);

/** How many pieces Today holds with every switch On, with the devotional counted or not. */
const holds = (devotionalDrawn: boolean): number => todayPieces({ ...on, devotional: devotionalDrawn ? 'on' : 'off' }, day).length;

describe('todayPieces', () => {
  it('counts each other slot once, after the devotional', () => {
    expect(todayPieces(on, day, true, ['midday', 'evening']).slice(-3)).toEqual(['devotional', 'devotional.midday', 'devotional.evening']);
    expect(todayPieces({ ...on, devotional: 'off' }, day, true, ['midday'])).toContain('devotional.midday');
    expect(todayPieces({ ...on, devotional: 'off' }, day, true, ['midday'])).not.toContain('devotional');
    expect(todayPieces(on, day, true, ['midday', 'evening']).length).toBe(holds(true) + 2);
  });

  it('leaves the devotional out when Today draws none, and keeps it when it does', () => {
    expect(todayPieces(on, day, false)).not.toContain('devotional');
    expect(todayPieces(on, day, true)).toContain('devotional');
    expect(todayPieces(on, day)).toContain('devotional');
    expect(holds(true)).toBe(holds(false) + 1);
  });
});

describe('the Today chip with the devotional switch On', () => {
  const setup = (logos: 'on' | 'off', devotional: string) =>
    db.settings.bulkPut([
      { key: 'resource.logos', value: logos },
      { key: 'dailyDevotional', value: 'on' },
      { key: 'devotional', value: devotional },
    ]);

  it('with Logos Off and a Logos book chosen, does not count the devotional', async () => {
    await setup('off', LOGOS_BOOK);
    render(<TodayChip />);
    expect((await screen.findByTestId('today-chip')).textContent).toBe(`Today · 0 of ${holds(false)}`);
  });

  it('with Logos On and a Logos book chosen, counts it', async () => {
    await setup('on', LOGOS_BOOK);
    render(<TodayChip />);
    expect((await screen.findByTestId('today-chip')).textContent).toBe(`Today · 0 of ${holds(true)}`);
  });

  it('with Logos On and the removed devotional saved as the choice, counts the default devotional (mw-qtu3zvz.317)', async () => {
    await setup('on', ['rephil', 'morning'].join(':'));
    render(<TodayChip />);
    await waitFor(() => expect(screen.getByTestId('today-chip').textContent).toBe(`Today · 0 of ${holds(true)}`));
  });

  it("the tutor's Today list has no devotional with Logos Off and a Logos book chosen", async () => {
    await setup('off', LOGOS_BOOK);
    const entries = (await todayEntries(day)) ?? [];
    expect(entries.map((e) => e.id)).not.toContain('devotional');
    expect(entries).toHaveLength(holds(false));
  });
});

describe('the Today chip and the tutor list with more than one devotional slot On (mw-r9xo1pj.22)', () => {
  const logosOn = () => db.settings.bulkPut([{ key: 'resource.logos', value: 'on' }, { key: 'dailyDevotional', value: 'on' }, { key: 'devotional', value: LOGOS_BOOK }]);

  it('counts each On slot once', async () => {
    await logosOn();
    await setSlot('midday', { on: true, choice: RANDOM });
    await setSlot('evening', { on: true, choice: 'LLS:20.10.2' });
    render(<TodayChip />);
    await waitFor(() => expect(screen.getByTestId('today-chip').textContent).toBe(`Today · 0 of ${holds(true) + 2}`));
  });

  it('counts a slot that is Off no more, and one that draws nothing (Logos Off, a Logos book chosen) not at all', async () => {
    await logosOn();
    await setSlot('midday', { on: true, choice: LOGOS_BOOK });
    await setSlot('evening', { on: false, choice: 'LLS:20.10.2' });
    render(<TodayChip />);
    await waitFor(() => expect(screen.getByTestId('today-chip').textContent).toBe(`Today · 0 of ${holds(true) + 1}`));
    cleanup();
    await db.settings.put({ key: 'resource.logos', value: 'off' });
    render(<TodayChip />);
    await waitFor(() => expect(screen.getByTestId('today-chip').textContent).toBe(`Today · 0 of ${holds(false)}`));
  });

  it("the tutor's Today list names each On slot, and ticking one is by its id", async () => {
    await logosOn();
    await setSlot('midday', { on: true, choice: LOGOS_BOOK });
    await setSlot('evening', { on: true, choice: 'LLS:20.10.2' });
    const entries = (await todayEntries(day)) ?? [];
    expect(entries.filter((e) => e.item.kind === 'devotional').map((e) => e.id)).toEqual(['devotional', 'devotional.midday', 'devotional.evening']);
    const titles = entries.filter((e) => e.item.kind === 'devotional').map((e) => e.item.title);
    expect(titles[0]).toMatch(/^Morning: /);
    expect(titles[1]).toMatch(/^Midday: /);
    expect(titles[2]).toMatch(/^Evening: /);
    expect(entries).toHaveLength(holds(true) + 2);
  });

  it('two Random slots on the same draw are two different items in the list', async () => {
    await db.settings.bulkPut([{ key: 'resource.logos', value: 'on' }, { key: 'dailyDevotional', value: 'on' }, { key: 'devotional', value: RANDOM }, { key: 'devotionalDraw', value: 'LLS:20.10.1,LLS:20.10.2' }]);
    await setSlot('evening', { on: true, choice: RANDOM, draw: 'LLS:20.10.1,LLS:20.10.2' });
    const titles = ((await todayEntries(day)) ?? []).filter((e) => e.item.kind === 'devotional').map((e) => e.item.title);
    expect(titles).toHaveLength(2);
    expect(titles[0].replace(/^\w+: /, '')).not.toBe(titles[1].replace(/^\w+: /, ''));
    expect(localDate(day)).toBeTruthy();
  });
});
