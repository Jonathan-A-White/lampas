// src/settings/entries/devotionalSlots.ts — the registry entries of the Midday and Evening devotional slots' On | Off and Which devotional (mw-r9xo1pj.36, after slice 2 of mw-r9xo1pj.12): `slot.<midday|evening>.on` and
// `slot.<midday|evening>.choice`, so the tutor is told them and can change them as it changes Morning's (dailyDevotional, devotional). They are made by hand because the slots are one JSON record, not settings of
// their own (src/data/daily/dailyStore.ts readKeptSlots); a write goes through setSlot, as the Settings screen's own controls do (controls/dailySlots.tsx). The slots' draw, order and backup rows stay rows that are not
// settings (extraRows/devotionalSlots.ts): the tutor sets which devotional a slot shows, not what Random draws from.
import { readKeptSlots, type KeptSlotId } from '../../data/daily/dailyStore';
import { DEVOTIONALS, MORNING_REPHIL, MORNING_REPHIL_ID, RANDOM } from '../../data/daily/devotionals';
import { publish } from '../../events/bus';
import { setSlot } from '../devotionalSlots';
import { slotKey, slotOnDependency } from '../extraRows/devotionalSlots';
import { slotted, type SettingEntry } from '../entry';

const NAMES: Record<KeptSlotId, string> = { midday: 'Midday', evening: 'Evening' };
const WHEN: Record<KeptSlotId, string> = { midday: 'at midday', evening: 'in the evening' };

/** Which devotional's values, as Morning's setting lists them. */
const CHOICES = [{ value: RANDOM, label: 'Random' }, ...DEVOTIONALS.map((d) => ({ value: d.id, label: d.title })), { value: MORNING_REPHIL_ID, label: MORNING_REPHIL.title }];

const ON_OFF = [
  { value: 'on', label: 'On' },
  { value: 'off', label: 'Off' },
];

/** The On | Off entry of a slot. */
function onEntry(id: KeptSlotId): SettingEntry {
  const key = slotKey(id, 'on');
  const label = `${NAMES[id]} devotional`;
  return {
    key,
    label,
    hint: 'Today holds one.',
    help: `Whether Today holds a devotional ${WHEN[id]}, with its own choice and its own settings below. Off to start. Midday, Evening and Morning are independent: the same devotional may be chosen in more than one.`,
    section: 'daily',
    allowed: { kind: 'choice', values: ON_OFF },
    read: async () => ((await readKeptSlots())[id].on ? 'on' : 'off'),
    write: async (value) => {
      await setSlot(id, { on: value === 'on' });
      publish({ kind: 'setting-changed', key, value });
    },
    show: (value) => `${label}: ${value === 'on' ? 'On' : 'Off'}`,
  };
}

/** The Which devotional entry of a slot. */
function choiceEntry(id: KeptSlotId): SettingEntry {
  const key = slotKey(id, 'choice');
  const label = `${NAMES[id]}: Which devotional`;
  return {
    key,
    label,
    hint: 'The one Today shows, or Random.',
    help: `The devotional for ${NAMES[id].toLowerCase()}: Random, Morning RePhil, or one of the devotionals in your Logos library. It is not tied to Morning's choice.`,
    section: 'daily',
    dependsOn: slotOnDependency(id),
    allowed: { kind: 'choice', values: CHOICES },
    read: async () => (await readKeptSlots())[id].choice,
    write: async (value) => {
      await setSlot(id, { choice: String(value) });
      publish({ kind: 'setting-changed', key, value });
    },
    show: (value) => `${label}: ${CHOICES.find((c) => c.value === value)?.label ?? String(value)}`,
  };
}

export const middayDevotionalSlot = slotted(695, [onEntry('midday'), choiceEntry('midday')]);
export const eveningDevotionalSlot = slotted(696, [onEntry('evening'), choiceEntry('evening')]);
