// Today's devotional rows, one for each On slot (mw-r9xo1pj.22, slice 3 of 3 of mw-r9xo1pj.12): labelled with the slot, all day, each with its own Another; two Random slots on the same draw show two devotionals;
// the rest of Today (the chip's count, the tutor's list) is in today-chip.test.tsx.
import '@testing-library/react/dont-cleanup-after-each';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { db } from '../../src/data/db';
import { ASYNC_WAIT_MS } from '../support/timeouts';
import { DEVOTIONALS, RANDOM, slotsLabelled, startingSlot, type DevotionalSlots } from '../../src/data/daily/devotionals';
import { devotionalsToday } from '../../src/data/daily/devotionalsToday';
import { getDay, localDate, setDevotionalPick } from '../../src/data/daily/dailyStore';
import { setSlot } from '../../src/settings/devotionalSlots';
import { Today } from '../../src/today/Today';

afterAll(() => {
  cleanup();
  db.close();
});

const timeout = ASYNC_WAIT_MS;
const today = new Date();
const date = localDate(today);
const BOOK = DEVOTIONALS[2];

beforeEach(async () => {
  cleanup();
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
  const sources = { logos: true };

  it('draws only the slots that are On', () => {
    const shown = devotionalsToday({ slots: slots({}, { on: true }), kept: {}, date: today, sources });
    expect(Object.keys(shown)).toEqual(['morning', 'midday']);
  });

  it('draws nothing with the Logos source off', () => {
    expect(devotionalsToday({ slots: slots({}, { on: true }), kept: {}, date: today, sources: { logos: false } })).toEqual({});
  });

  it('shows the default devotional for a slot saved on the removed devotional, and draws a Random slot that held it from the rest', () => {
    const old = ['rephil', 'morning'].join(':');
    const shown = devotionalsToday({ slots: slots({ choice: old }, { on: true, choice: RANDOM, draw: `${old},${DEVOTIONALS[1].id}` }, { on: true, choice: RANDOM, draw: old }), kept: { morning: { pick: old } }, date: today, sources });
    expect(shown.morning?.devotional.id).toBe(DEVOTIONALS.find((d) => d.id === startingSlot(true).choice)?.id);
    expect(shown.midday?.devotional.id).toBe(DEVOTIONALS[1].id);
    expect(shown.evening?.devotional.id).toBe(startingSlot(true).choice);
  });

  it('gives two slots both on Random, the same draw, two different devotionals (mw-r9xo1pj.37)', () => {
    const random = { choice: RANDOM, draw: [DEVOTIONALS[0].id, DEVOTIONALS[1].id].join(',') };
    const shown = devotionalsToday({ slots: slots(random, { ...random, on: true }), kept: {}, date: today, sources });
    expect(shown.morning?.devotional.id).toBeDefined();
    expect(shown.midday?.devotional.id).toBeDefined();
    expect(shown.midday?.devotional.id).not.toBe(shown.morning?.devotional.id);
  });

  it('leaves a slot\'s Random to the one thing it has when the draw holds a single devotional', () => {
    const random = { choice: RANDOM, draw: DEVOTIONALS[0].id };
    const shown = devotionalsToday({ slots: slots(random, { ...random, on: true }), kept: {}, date: today, sources });
    expect(shown.midday?.devotional.id).toBe(DEVOTIONALS[0].id);
    expect(shown.morning?.devotional.id).toBe(DEVOTIONALS[0].id);
  });

  it('keeps a Random slot off the devotional another slot has chosen, and a slot\'s own Another pick', () => {
    const draw = [DEVOTIONALS[0].id, DEVOTIONALS[1].id].join(',');
    const fixed = devotionalsToday({ slots: slots({ choice: RANDOM, draw }, { on: true, choice: DEVOTIONALS[0].id }), kept: {}, date: today, sources });
    expect(fixed.morning?.devotional.id).toBe(DEVOTIONALS[1].id);
    const picked = devotionalsToday({ slots: slots({ choice: RANDOM, draw }, { on: true, choice: RANDOM, draw }), kept: { midday: { pick: DEVOTIONALS[0].id } }, date: today, sources });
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
  it('keeps each slot\'s devotional apart, and Morning\'s where it always was', async () => {
    await setDevotionalPick(date, BOOK.id, 'midday');
    await setDevotionalPick(date, DEVOTIONALS[3].id, 'evening');
    const day = await getDay(date);
    expect(day.devotional).toBeUndefined();
    expect(day.slots).toEqual({ midday: { devotional: BOOK.id }, evening: { devotional: DEVOTIONALS[3].id } });
  });
});

describe('Today with three slots On', () => {
  async function three() {
    await setSlot('midday', { on: true, choice: RANDOM });
    await setDevotionalPick(date, BOOK.id, 'midday');
    await setSlot('evening', { on: true, choice: DEVOTIONALS[4].id });
  }

  it('shows three labelled rows, and Another on Midday changes Midday only', async () => {
    await three();
    const user = userEvent.setup();
    const devotional = await open();
    const title = (id: string): string => within(row(devotional, id)).getAllByRole('link')[0].textContent ?? '';
    await devotional.findByText(BOOK.title, undefined, { timeout });
    expect(devotional.getAllByRole('listitem').filter((li) => li.getAttribute('data-piece')).map((li) => li.getAttribute('data-piece'))).toEqual(['devotional', 'devotional.midday', 'devotional.evening']);
    expect(within(row(devotional, 'devotional')).getByText('Morning')).toBeInTheDocument();
    expect(within(row(devotional, 'devotional.midday')).getByText('Midday')).toBeInTheDocument();
    expect(within(row(devotional, 'devotional.evening')).getByText('Evening')).toBeInTheDocument();
    const [morning, midday, evening] = [title('devotional'), title('devotional.midday'), title('devotional.evening')];
    expect(midday).toContain(BOOK.title);
    expect(evening).toContain(DEVOTIONALS[4].title);

    // no row has a Seen or an Another episode: those went with Morning RePhil
    expect(within(row(devotional, 'devotional.evening')).queryByRole('button', { name: 'Seen' })).toBeNull();
    expect(devotional.queryByRole('button', { name: 'Another episode' })).toBeNull();

    // Another on Midday: Midday changes, the others do not
    await user.click(within(row(devotional, 'devotional.midday')).getByRole('button', { name: 'Another devotional' }));
    await waitFor(() => expect(title('devotional.midday')).not.toBe(midday), { timeout });
    expect(title('devotional')).toBe(morning);
    expect(title('devotional.evening')).toBe(evening);
  });

  it('leaves a lone Morning row unlabelled, as it always was', async () => {
    const devotional = await open();
    await devotional.findByRole('link', {}, { timeout });
    expect(devotional.queryByText('Morning')).toBeNull();
  });

  it('shows a lone Midday row labelled', async () => {
    await setSlot('morning', { on: false });
    await setSlot('midday', { on: true, choice: DEVOTIONALS[4].id });
    const devotional = await open();
    expect(await within(await findRow(devotional, 'devotional.midday')).findByText('Midday', undefined, { timeout })).toBeInTheDocument();
  });

  it('opens a device whose Morning was saved on the removed devotional on the default, with a link and no blank card (mw-qtu3zvz.317)', async () => {
    await db.settings.put({ key: 'devotional', value: ['rephil', 'morning'].join(':') });
    const devotional = await open();
    const link = await devotional.findByRole('link', {}, { timeout });
    expect(link.textContent).toContain(DEVOTIONALS.find((d) => d.id === startingSlot(true).choice)?.title);
  });
});

const findRow = async (section: Section, id: string): Promise<HTMLElement> => {
  await section.findAllByRole('listitem', undefined, { timeout });
  return row(section, id);
};
