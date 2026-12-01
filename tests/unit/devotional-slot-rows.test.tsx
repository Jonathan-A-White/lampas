// The rows of the devotional slots (mw-r9xo1pj.21, slice 2 of 3 of mw-r9xo1pj.12): Settings > Daily holds Morning, Midday and Evening; each has On | Off and, only while it is On, the same controls
// today's single devotional has (Which devotional, In the draw, Morning RePhil order, When all Morning RePhil are seen). The slots are independent: the same choice in two of them holds two sets of settings.
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { db } from '../../src/data/db';
import { MORNING_REPHIL_ID, RANDOM, SLOT_IDS } from '../../src/data/daily/devotionals';
import { setSlot, getSlots } from '../../src/settings/devotionalSlots';
import { readValues, rowOf, visibleRows, groupOf, ROWS } from '../support/settings';
import { isTalkable } from '../../src/settings/rows';
import { applyChanges, currentSettings, undoChange } from '../../src/settings/registry';
import { settingsForTutor } from '../../src/settings/tutorSettings';
import { instructionsOf } from '../support/learner';
import { settingsChangesSchema } from '../../src/settings/grindText';
import '../support/grinds-in-graph';

beforeEach(async () => {
  await db.open();
  await db.settings.clear();
  await db.settings.put({ key: 'resource.logos', value: 'on' });
});

afterAll(() => db.close());

const OTHERS = ['midday', 'evening'] as const;
const PARTS = ['choice', 'draw', 'order', 'backup'] as const;
const drawn = async (query = ''): Promise<string[]> => visibleRows(await readValues(), query).map((r) => r.key);

describe('the slot rows', () => {
  it('give Midday and Evening an On | Off row and a row each for the choice, the draw, the order and the backup, all in Daily', () => {
    for (const id of OTHERS) {
      for (const part of ['on', ...PARTS]) {
        const row = rowOf(`slot.${id}.${part}`);
        expect(row, `slot.${id}.${part}`).toBeDefined();
        expect(row?.section).toBe('daily');
        expect(groupOf('daily').id).toBe('daily');
        expect(row?.hint.length).toBeLessThanOrEqual(90);
        // the tutor reads and changes a slot's On and Which devotional (mw-r9xo1pj.36); its draw, order and backup stay rows of Settings only (its request is full)
        expect(isTalkable(`slot.${id}.${part}`), `slot.${id}.${part}`).toBe(part === 'on' || part === 'choice');
      }
    }
    expect(SLOT_IDS).toEqual(['morning', 'midday', 'evening']);
  });

  it('name each slot on its On | Off row', () => {
    expect(rowOf('dailyDevotional')?.label).toBe('Morning devotional');
    expect(rowOf('slot.midday.on')?.label).toBe('Midday devotional');
    expect(rowOf('slot.evening.on')?.label).toBe('Evening devotional');
  });

  it('draw a slot’s controls only while the slot is On, Morning’s too', async () => {
    // Midday and Evening start Off: only their switches are drawn
    let keys = await drawn();
    for (const id of OTHERS) {
      expect(keys).toContain(`slot.${id}.on`);
      for (const part of PARTS) expect(keys, `slot.${id}.${part}`).not.toContain(`slot.${id}.${part}`);
    }
    expect(keys).toContain('devotional');

    await setSlot('midday', { on: true, choice: RANDOM });
    keys = await drawn();
    for (const part of PARTS) expect(keys, `slot.midday.${part}`).toContain(`slot.midday.${part}`);
    for (const part of PARTS) expect(keys, `slot.evening.${part}`).not.toContain(`slot.evening.${part}`);

    // a slot on a named devotional has no draw and no order
    await setSlot('midday', { choice: 'LLS:20.10.1' });
    keys = await drawn();
    expect(keys).toContain('slot.midday.choice');
    for (const part of ['draw', 'order', 'backup']) expect(keys, part).not.toContain(`slot.midday.${part}`);

    // Morning RePhil has its order and its backup, and no draw
    await setSlot('midday', { choice: MORNING_REPHIL_ID });
    keys = await drawn();
    expect(keys).toContain('slot.midday.order');
    expect(keys).toContain('slot.midday.backup');
    expect(keys).not.toContain('slot.midday.draw');

    await setSlot('midday', { on: false });
    keys = await drawn();
    for (const part of PARTS) expect(keys, `slot.midday.${part}`).not.toContain(`slot.midday.${part}`);

    // Morning: its controls go with its switch
    await db.settings.put({ key: 'dailyDevotional', value: 'off' });
    keys = await drawn();
    expect(keys).toContain('dailyDevotional');
    for (const key of ['devotional', 'devotionalDraw', 'morningRephilOrder', 'morningRephilBackup']) expect(keys, key).not.toContain(key);
  });

  it('keep the same choice in two slots with two sets of settings', async () => {
    await setSlot('midday', { on: true, choice: MORNING_REPHIL_ID, order: 'newest' });
    await setSlot('evening', { on: true, choice: MORNING_REPHIL_ID, order: 'oldest' });
    const slots = await getSlots();
    expect(slots.midday.choice).toBe(slots.evening.choice);
    expect(slots.midday.order).toBe('newest');
    expect(slots.evening.order).toBe('oldest');
    expect(slots.morning.order).toBe('oldest');
    const keys = await drawn();
    for (const id of OTHERS) for (const part of ['on', 'choice', 'order', 'backup']) expect(keys).toContain(`slot.${id}.${part}`);
  });

  it('are found by a search for devotional: the three slots, in Daily', async () => {
    const found = visibleRows(await readValues(), 'devotional');
    const keys = found.map((r) => r.key);
    for (const key of ['dailyDevotional', 'slot.midday.on', 'slot.evening.on']) {
      expect(keys, key).toContain(key);
      const row = ROWS.find((r) => r.key === key);
      expect(row && groupOf(row.section).title).toBe('Daily');
    }
  });
});

describe('the tutor and the Midday and Evening slots (mw-r9xo1pj.36)', () => {
  it('is told each slot\'s On | Off and Which devotional, with the values the app accepts', async () => {
    const told = await settingsForTutor();
    const names = told.map((s) => s.name);
    for (const name of ['Midday devotional', 'Midday: Which devotional', 'Evening devotional', 'Evening: Which devotional']) expect(names, name).toContain(name);
    expect(told.find((s) => s.name === 'Midday devotional')?.value).toBe('Off');
    // the instructions list the four keys, the choices as any value of Which devotional
    const text = instructionsOf('bible-talk');
    for (const key of ['slot.midday.on', 'slot.midday.choice', 'slot.evening.on', 'slot.evening.choice']) expect(text, key).toContain(`\`${key}\``);
    expect(text).toMatch(/`slot\.midday\.choice`[^\n]*any value of `devotional`/);
    // the answer schema names each key and the values it takes
    const changes = JSON.stringify(settingsChangesSchema());
    expect(changes).toContain('"LLS:STRMSDSRT"');
    for (const key of ['slot.midday.on', 'slot.midday.choice', 'slot.evening.on', 'slot.evening.choice']) expect(changes, key).toContain(`"${key}"`);
  });

  it('turns Midday On with Streams in the Desert and leaves Morning and Evening as they are, and Undo puts it back', async () => {
    const before = await getSlots();
    const result = await applyChanges([
      { key: 'slot.midday.on', value: 'on' },
      { key: 'slot.midday.choice', value: 'LLS:STRMSDSRT' },
    ]);
    expect(result.refused).toEqual([]);
    expect(result.applied.map((a) => a.key)).toEqual(['slot.midday.on', 'slot.midday.choice']);
    const slots = await getSlots();
    expect(slots.midday).toMatchObject({ on: true, choice: 'LLS:STRMSDSRT' });
    expect(slots.morning).toEqual(before.morning);
    expect(slots.evening).toEqual(before.evening);
    expect(await currentSettings()).toMatchObject({ 'slot.midday.on': 'on', 'slot.midday.choice': 'LLS:STRMSDSRT', 'slot.evening.on': 'off' });
    for (const applied of [...result.applied].reverse()) await undoChange(applied);
    expect((await getSlots()).midday).toEqual(before.midday);
  });

  it('turns Evening On and Off by its own key, and refuses a devotional the app does not list', async () => {
    expect((await applyChanges([{ key: 'slot.evening.on', value: 'on' }])).refused).toEqual([]);
    expect((await getSlots()).evening.on).toBe(true);
    expect((await getSlots()).midday.on).toBe(false);
    expect((await applyChanges([{ key: 'slot.evening.on', value: 'off' }])).refused).toEqual([]);
    expect((await getSlots()).evening.on).toBe(false);
    const bad = await applyChanges([{ key: 'slot.evening.choice', value: 'LLS:NOSUCHBOOK' }]);
    expect(bad.applied).toEqual([]);
    expect(bad.refused).toHaveLength(1);
  });
});
