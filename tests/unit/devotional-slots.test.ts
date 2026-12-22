// Devotional slots, the model (mw-r9xo1pj.20, slice 1 of 3 of mw-r9xo1pj.12): Morning, Midday and Evening each hold On, a choice and their own settings; today's single
// devotional is the Morning slot; a device without a slots record gets one with Midday and Evening Off, and a second run changes nothing.
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { db } from '../../src/data/db';
import { migrateDevotionalSlots } from '../../src/data/daily/dailyStore';
import { ALL_TICKED, DEFAULT_DEVOTIONAL, DEVOTIONALS, RANDOM, SLOT_IDS, slotFrom, startingSlot, type SlotSettings } from '../../src/data/daily/devotionals';
import { devotionalDraw, setDevotionalDraw } from '../../src/data/repositories/library';
import { devotionalSetting, getMorningSlot } from '../../src/settings/definitions/daily';
import { getSetting } from '../../src/settings/store';
import { getSlots, setSlot } from '../../src/settings/devotionalSlots';

beforeEach(async () => {
  await db.open();
  await db.settings.clear();
  await db.library.clear();
});

afterAll(() => db.close());

// Morning's draw is the shelf's, which settles in the background on a first read (src/data/repositories/library.ts), so it is compared where it does not move
const noDraw = (slot: SlotSettings) => ({ ...slot, draw: '' });
const settingsTable = async () => (await db.settings.toArray()).sort((a, b) => a.key.localeCompare(b.key));

describe('the slots', () => {
  it('are Morning, Midday and Evening', () => {
    expect([...SLOT_IDS]).toEqual(['morning', 'midday', 'evening']);
  });

  it('start as today does: Morning On with Morning and Evening, Midday and Evening Off', async () => {
    const slots = await getSlots();
    // the draw is the shelf's (an empty test shelf reads 'none'; src/data/repositories/library.ts devotionalDraw)
    expect(slots.morning).toEqual({ on: true, choice: DEFAULT_DEVOTIONAL, draw: await devotionalDraw() });
    expect(slots.midday.draw).toBe(ALL_TICKED);
    expect(slots.midday).toEqual(startingSlot(false));
    expect(slots.evening).toEqual(startingSlot(false));
  });

  it('each hold On, a choice and their own settings, and changing one slot leaves the others unchanged', async () => {
    const [a, b] = [DEVOTIONALS[1].id, DEVOTIONALS[2].id];
    await setSlot('midday', { on: true, choice: RANDOM, draw: a });
    let slots = await getSlots();
    expect(slots.midday).toEqual({ on: true, choice: RANDOM, draw: a });
    expect(noDraw(slots.morning)).toEqual(noDraw(startingSlot(true)));
    expect(slots.evening).toEqual(startingSlot(false));

    await setSlot('evening', { on: true, choice: b });
    slots = await getSlots();
    expect(slots.evening).toEqual({ ...startingSlot(true), choice: b });
    expect(slots.midday).toEqual({ on: true, choice: RANDOM, draw: a });

    await setSlot('morning', { choice: RANDOM });
    slots = await getSlots();
    expect(noDraw(slots.morning)).toEqual(noDraw({ ...startingSlot(true), choice: RANDOM }));
    expect(slots.midday.choice).toBe(RANDOM);
    expect(slots.evening.choice).toBe(b);

    await setSlot('midday', { on: false });
    slots = await getSlots();
    expect(slots.midday).toEqual({ on: false, choice: RANDOM, draw: a });
    expect(slots.evening.on).toBe(true);
    expect(slots.morning.on).toBe(true);
  });

  it('keep each slot across a read, and read an unusable record as the starting slot', async () => {
    await setSlot('midday', { on: true, choice: DEVOTIONALS[3].id });
    expect((await getSlots()).midday.choice).toBe(DEVOTIONALS[3].id);
    expect(slotFrom({ on: 'yes', choice: 'nope', draw: 7 })).toEqual(startingSlot(false));
    expect(slotFrom(null, true)).toEqual(startingSlot(true));
    await db.settings.put({ key: 'devotionalSlots', value: '{not json' });
    expect((await getSlots()).midday).toEqual(startingSlot(false));
  });
});

describe("the migration of today's single devotional", () => {
  it('opens a device with its devotional as Morning, same choice and settings, Midday and Evening Off', async () => {
    const draw = DEVOTIONALS.slice(0, 2).map((d) => d.id).join(',');
    await db.settings.bulkPut([
      { key: 'dailyDevotional', value: 'on' },
      { key: 'devotional', value: RANDOM },
    ]);
    await setDevotionalDraw(draw);
    const before = await settingsTable();
    expect(await migrateDevotionalSlots()).toBe(true);
    const slots = await getSlots();
    expect(slots.morning).toEqual({ on: true, choice: RANDOM, draw });
    expect(await getMorningSlot()).toEqual(slots.morning);
    expect(slots.midday).toEqual(startingSlot(false));
    expect(slots.evening).toEqual(startingSlot(false));
    // today's own keys are kept as they were: only the slots record is new
    expect((await settingsTable()).filter((r) => r.key !== 'devotionalSlots')).toEqual(before);
  });

  it('keeps a Morning devotional that was Off, Off', async () => {
    await db.settings.bulkPut([
      { key: 'dailyDevotional', value: 'off' },
      { key: 'devotional', value: DEVOTIONALS[2].id },
    ]);
    await migrateDevotionalSlots();
    const slots = await getSlots();
    expect(slots.morning).toMatchObject({ on: false, choice: DEVOTIONALS[2].id });
    expect(slots.midday.on).toBe(false);
  });

  // mw-qtu3zvz.317: a device whose Morning devotional, or a slot, was Morning RePhil opens on the default devotional, with nothing lost beside it
  it('opens a device saved on the removed devotional on the default, Morning and a kept slot alike, with its other settings kept', async () => {
    const old = ['rephil', 'morning'].join(':');
    await db.settings.bulkPut([
      { key: 'dailyDevotional', value: 'on' },
      { key: 'devotional', value: old },
      { key: 'dailyTicks', value: 'off' },
      { key: 'devotionalSlots', value: JSON.stringify({ midday: { on: true, choice: old, draw: `${old},${DEVOTIONALS[1].id}`, order: 'newest', backup: DEVOTIONALS[4].id }, evening: { on: true, choice: DEVOTIONALS[2].id, draw: old } }) },
    ]);
    const slots = await getSlots();
    expect(slots.morning).toMatchObject({ on: true, choice: DEFAULT_DEVOTIONAL });
    expect(slots.midday).toEqual({ on: true, choice: DEFAULT_DEVOTIONAL, draw: DEVOTIONALS[1].id });
    expect(slots.evening).toEqual({ on: true, choice: DEVOTIONALS[2].id, draw: 'none' });
    expect((await db.settings.get('dailyTicks'))?.value).toBe('off');
    expect(await getSetting(devotionalSetting)).toBe(DEFAULT_DEVOTIONAL);
  });

  it('writes nothing on a device that holds no devotional setting (its Morning is the default, its other slots read Off)', async () => {
    expect(await migrateDevotionalSlots()).toBe(false);
    expect(await settingsTable()).toEqual([]);
    expect((await getSlots()).midday).toEqual(startingSlot(false));
  });

  it('run twice changes nothing more, and leaves a slot he turned On alone', async () => {
    await db.settings.put({ key: 'devotional', value: RANDOM });
    expect(await migrateDevotionalSlots()).toBe(true);
    const once = await settingsTable();
    expect(await migrateDevotionalSlots()).toBe(false);
    expect(await settingsTable()).toEqual(once);
    await setSlot('evening', { on: true });
    const later = await settingsTable();
    expect(await migrateDevotionalSlots()).toBe(false);
    expect(await settingsTable()).toEqual(later);
    expect((await getSlots()).evening.on).toBe(true);
  });
});
