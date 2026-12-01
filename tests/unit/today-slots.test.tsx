// Today's devotional rows, one for each On slot (mw-r9xo1pj.22, slice 3 of 3 of mw-r9xo1pj.12): labelled with the slot, all day, each with its own Seen and Another; two slots on Morning RePhil never show the same
// episode; the rest of Today (the chip's count, the tutor's list) is in today-chip.test.tsx.
import '@testing-library/react/dont-cleanup-after-each';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { db } from '../../src/data/db';
import { ASYNC_WAIT_MS } from '../support/timeouts';
import { DEVOTIONALS, MORNING_REPHIL_ID, RANDOM, slotsLabelled, startingSlot, type DevotionalSlots } from '../../src/data/daily/devotionals';
import { EPISODES, devotionalsToday } from '../../src/data/daily/morningRephil';
import { getDay, getHeard, localDate, markManySeen, markSeen, pinEpisode, setDevotionalPick, unmarkSeen } from '../../src/data/daily/dailyStore';
import { setSlot } from '../../src/settings/devotionalSlots';
import { forgetEpisodes } from '../../src/services/rephilFeed';
import { Today } from '../../src/today/Today';

afterAll(() => {
  cleanup();
  db.close();
});

const timeout = ASYNC_WAIT_MS;
const today = new Date();
const date = localDate(today);
const BOOK = DEVOTIONALS[2];
const oldest = EPISODES[0];
const next = EPISODES[1];
const newest = EPISODES[EPISODES.length - 1];
const before = EPISODES[EPISODES.length - 2];

beforeEach(async () => {
  cleanup();
  forgetEpisodes();
  await db.open();
  await db.settings.clear();
  await db.settings.bulkPut([
    { key: 'resource.logos', value: 'on' },
    { key: 'dailyReview', value: 'off' },
    { key: 'dailyMemorize', value: 'off' },
    { key: 'dailyPlan', value: 'off' },
    { key: 'dailyPsalms', value: 'off' },
    { key: 'dailyDevotional', value: 'on' },
  ]);
});

async function open() {
  window.location.hash = '#/today';
  render(<Today />);
  return within(await screen.findByRole('region', { name: 'Devotional' }, { timeout }));
}

type Section = { getAllByRole: (role: string) => HTMLElement[]; findAllByRole: (role: string, options?: undefined, wait?: { timeout: number }) => Promise<HTMLElement[]> };

/** The rows of the Devotional section, by piece id. */
const row = (section: Section, id: string): HTMLElement => {
  const found = section.getAllByRole('listitem').find((li) => li.getAttribute('data-piece') === id);
  if (!found) throw new Error(`no row ${id}`);
  return found;
};

describe('the pure draw of the slots', () => {
  const slots = (...rows: Partial<DevotionalSlots['morning']>[]): DevotionalSlots => ({ morning: { ...startingSlot(true), ...rows[0] }, midday: { ...startingSlot(false), ...rows[1] }, evening: { ...startingSlot(false), ...rows[2] } });
  const sources = { logos: true, rephil: true };

  it('draws only the slots that are On', () => {
    const shown = devotionalsToday({ slots: slots({}, { on: true }), kept: {}, date: today, heard: new Set(), sources });
    expect(Object.keys(shown)).toEqual(['morning', 'midday']);
  });

  it('gives two slots on Morning RePhil two different episodes, the first slot the first', () => {
    const rephil = { choice: MORNING_REPHIL_ID };
    const shown = devotionalsToday({ slots: slots(rephil, rephil, { ...rephil, on: true }), kept: {}, date: today, heard: new Set(), sources });
    expect(shown.morning?.episode?.id).toBe(oldest.id);
    expect(shown.midday).toBeUndefined();
    expect(shown.evening?.episode?.id).toBe(next.id);
  });

  it('takes the next unheard one after the first, in the slot\'s own order', () => {
    const shown = devotionalsToday({ slots: slots({ choice: MORNING_REPHIL_ID, order: 'newest' }, {}, { on: true, choice: MORNING_REPHIL_ID, order: 'newest' }), kept: {}, date: today, heard: new Set(), sources });
    expect([shown.morning?.episode?.id, shown.evening?.episode?.id]).toEqual([newest.id, before.id]);
  });

  it('lets an episode a later slot keeps stay with it, and the earlier slot goes round it', () => {
    const rephil = { choice: MORNING_REPHIL_ID };
    const shown = devotionalsToday({ slots: slots(rephil, {}, { ...rephil, on: true }), kept: { evening: { rephil: oldest.id } }, date: today, heard: new Set(), sources });
    expect(shown.evening?.episode?.id).toBe(oldest.id);
    expect(shown.morning?.episode?.id).toBe(next.id);
  });

  it('lets only the first of two slots that keep the same episode have it', () => {
    const rephil = { choice: MORNING_REPHIL_ID };
    const shown = devotionalsToday({ slots: slots(rephil, {}, { ...rephil, on: true }), kept: { morning: { rephil: next.id }, evening: { rephil: next.id } }, date: today, heard: new Set(), sources });
    expect(shown.morning?.episode?.id).toBe(next.id);
    expect(shown.evening?.episode?.id).toBe(oldest.id);
  });

  it('gives two slots both on Random, the same draw, two different devotionals (mw-r9xo1pj.37)', () => {
    const random = { choice: RANDOM, draw: [DEVOTIONALS[0].id, DEVOTIONALS[1].id].join(',') };
    const noRephil = { logos: true, rephil: false };
    const shown = devotionalsToday({ slots: slots(random, { ...random, on: true }), kept: {}, date: today, heard: new Set(), sources: noRephil });
    expect(shown.morning?.devotional.id).toBeDefined();
    expect(shown.midday?.devotional.id).toBeDefined();
    expect(shown.midday?.devotional.id).not.toBe(shown.morning?.devotional.id);
  });

  it('leaves a slot\'s Random to the one thing it has when the draw holds a single devotional', () => {
    const random = { choice: RANDOM, draw: DEVOTIONALS[0].id };
    const shown = devotionalsToday({ slots: slots(random, { ...random, on: true }), kept: {}, date: today, heard: new Set(), sources: { logos: true, rephil: false } });
    expect(shown.midday?.devotional.id).toBe(DEVOTIONALS[0].id);
    expect(shown.morning?.devotional.id).toBe(DEVOTIONALS[0].id);
  });

  it('keeps a Random slot off the devotional another slot has chosen, and a slot\'s own Another pick', () => {
    const draw = [DEVOTIONALS[0].id, DEVOTIONALS[1].id].join(',');
    const noRephil = { logos: true, rephil: false };
    const fixed = devotionalsToday({ slots: slots({ choice: RANDOM, draw }, { on: true, choice: DEVOTIONALS[0].id }), kept: {}, date: today, heard: new Set(), sources: noRephil });
    expect(fixed.morning?.devotional.id).toBe(DEVOTIONALS[1].id);
    const picked = devotionalsToday({ slots: slots({ choice: RANDOM, draw }, { on: true, choice: RANDOM, draw }), kept: { midday: { pick: DEVOTIONALS[0].id } }, date: today, heard: new Set(), sources: noRephil });
    expect(picked.midday?.devotional.id).toBe(DEVOTIONALS[0].id);
    expect(picked.morning?.devotional.id).toBe(DEVOTIONALS[1].id);
  });

  it('names the rows by slot with more than one On, or one that is not Morning', () => {
    expect(slotsLabelled(['morning'])).toBe(false);
    expect(slotsLabelled(['morning', 'evening'])).toBe(true);
    expect(slotsLabelled(['midday'])).toBe(true);
    expect(slotsLabelled([])).toBe(false);
  });
});

describe('the day record of the slots', () => {
  it('keeps each slot\'s episode and devotional apart, and Morning\'s where it always was', async () => {
    await setDevotionalPick(date, BOOK.id, 'midday');
    await pinEpisode(date, next.id, 'evening');
    await pinEpisode(date, oldest.id);
    const day = await getDay(date);
    expect(day.rephil).toBe(oldest.id);
    expect(day.devotional).toBeUndefined();
    expect(day.slots).toEqual({ midday: { devotional: BOOK.id }, evening: { rephil: next.id } });
  });

  it('Seen on one slot lets that slot\'s episode go, keeps the others\' where they are, and Undo puts all back', async () => {
    await pinEpisode(date, oldest.id);
    const seen = await markSeen(date, oldest.id, 'morning', { evening: next.id });
    let day = await getDay(date);
    expect(day.rephil).toBeUndefined();
    expect(day.devotional).toBe(MORNING_REPHIL_ID);
    expect(day.slots?.evening?.rephil).toBe(next.id);
    expect((await getHeard()).has(oldest.id)).toBe(true);
    await unmarkSeen(date, oldest.id, seen, 'morning');
    day = await getDay(date);
    expect(day.rephil).toBe(oldest.id);
    expect(day.slots).toBeUndefined();
    expect((await getHeard()).has(oldest.id)).toBe(false);
  });

  it('an import that sees an episode a slot keeps lets that slot\'s episode go', async () => {
    await pinEpisode(date, next.id, 'evening');
    await markManySeen(date, [next.id]);
    expect((await getDay(date)).slots).toBeUndefined();
  });
});

describe('Today with three slots On', () => {
  async function three() {
    await setSlot('midday', { on: true, choice: RANDOM });
    await setDevotionalPick(date, BOOK.id, 'midday');
    await setSlot('evening', { on: true, choice: MORNING_REPHIL_ID, order: 'newest' });
  }

  it('shows three labelled rows, each with its own Seen and Another acting on that row only', async () => {
    await three();
    const user = userEvent.setup();
    const devotional = await open();
    const title = (id: string): string => within(row(devotional, id)).getAllByRole('link')[0].textContent ?? '';
    await devotional.findByText(newest.title, undefined, { timeout });
    expect(devotional.getAllByRole('listitem').filter((li) => li.getAttribute('data-piece')).map((li) => li.getAttribute('data-piece'))).toEqual(['devotional', 'devotional.midday', 'devotional.evening']);
    expect(within(row(devotional, 'devotional')).getByText('Morning')).toBeInTheDocument();
    expect(within(row(devotional, 'devotional.midday')).getByText('Midday')).toBeInTheDocument();
    expect(within(row(devotional, 'devotional.evening')).getByText('Evening')).toBeInTheDocument();
    const [morning, midday] = [title('devotional'), title('devotional.midday')];
    expect(midday).toContain(BOOK.title);
    expect(title('devotional.evening')).toContain(newest.title);

    // Seen on Evening: Evening moves on, Morning and Midday do not
    await user.click(within(row(devotional, 'devotional.evening')).getByRole('button', { name: 'Seen' }));
    await within(row(devotional, 'devotional.evening')).findByText(before.title, undefined, { timeout });
    expect(title('devotional')).toBe(morning);
    expect(title('devotional.midday')).toBe(midday);

    // Another on Midday: Midday changes, the others do not
    const evening = title('devotional.evening');
    await user.click(within(row(devotional, 'devotional.midday')).getByRole('button', { name: 'Another devotional' }));
    await waitFor(() => expect(title('devotional.midday')).not.toBe(midday), { timeout });
    expect(title('devotional.midday')).not.toBe(midday);
    expect(title('devotional')).toBe(morning);
    expect(title('devotional.evening')).toBe(evening);
  });

  it('Another episode on Morning moves Morning only, and Undo of a Seen brings its episode back', async () => {
    await setSlot('morning', { choice: MORNING_REPHIL_ID });
    await setSlot('evening', { on: true, choice: MORNING_REPHIL_ID });
    const user = userEvent.setup();
    const devotional = await open();
    const link = (id: string): string => within(row(devotional, id)).getAllByRole('link')[0].textContent ?? '';
    await devotional.findByText(next.title, undefined, { timeout });
    expect(link('devotional')).toContain(oldest.title);
    expect(link('devotional.evening')).toContain(next.title);

    await user.click(within(row(devotional, 'devotional')).getByRole('button', { name: 'Another episode' }));
    await within(row(devotional, 'devotional')).findByText(EPISODES[2].title, undefined, { timeout });
    expect(link('devotional.evening')).toContain(next.title);

    await user.click(within(row(devotional, 'devotional.evening')).getByRole('button', { name: 'Seen' }));
    await within(row(devotional, 'devotional.evening')).findByText(oldest.title, undefined, { timeout });
    expect(link('devotional')).toContain(EPISODES[2].title);
    await user.click(await devotional.findByRole('button', { name: 'Undo' }));
    await within(row(devotional, 'devotional.evening')).findByText(next.title, undefined, { timeout });
    expect(link('devotional')).toContain(EPISODES[2].title);
  });

  it('leaves a lone Morning row unlabelled, as it always was', async () => {
    const devotional = await open();
    await devotional.findByRole('link', {}, { timeout });
    expect(devotional.queryByText('Morning')).toBeNull();
  });

  it('shows a lone Midday row labelled', async () => {
    await setSlot('morning', { on: false });
    await setSlot('midday', { on: true, choice: MORNING_REPHIL_ID });
    const devotional = await open();
    expect(await within(await findRow(devotional, 'devotional.midday')).findByText('Midday', undefined, { timeout })).toBeInTheDocument();
  });
});

const findRow = async (section: Section, id: string): Promise<HTMLElement> => {
  await section.findAllByRole('listitem', undefined, { timeout });
  return row(section, id);
};
