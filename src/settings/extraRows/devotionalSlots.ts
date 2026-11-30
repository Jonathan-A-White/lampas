// src/settings/extraRows/devotionalSlots.ts — the rows of the Midday and Evening devotional slots (mw-r9xo1pj.21, slice 2 of 3 of mw-r9xo1pj.12; PROVISIONAL, the Governor to confirm). Morning is today's single
// devotional, its rows are the settings of src/settings/definitions/daily.ts; Midday and Evening are one JSON record (src/data/daily/dailyStore.ts readKeptSlots, writeKeptSlot), not registry settings,
// so each is five rows of its own here: the tutor neither reads nor changes them (rows.ts isTalkable: its Settings request is full) and they are found by the Settings search all the same.
// A slot's On | Off row is `slot.<id>.on`; its choice, draw, order and backup rows hang from it, drawn only while the slot is On (and, as Morning's are, only while its choice has them).
import { MORNING_REPHIL_ID, RANDOM, SLOT_IDS, type SlotId } from '../../data/daily/devotionals';
import { readKeptSlots, type KeptSlotId } from '../../data/daily/dailyStore';
import type { Dependency } from '../define';
import { derivedValue, extraRows, type SettingsRow } from '../row';

/** The slots held as a record rather than as settings: Midday and Evening. */
export const KEPT_SLOT_IDS: readonly KeptSlotId[] = SLOT_IDS.filter((id): id is KeptSlotId => id !== 'morning');

export type SlotPart = 'on' | 'choice' | 'draw' | 'order' | 'backup';

/** The key of a slot's row (and of what its controls write): 'slot.midday.choice'. */
export const slotKey = (id: SlotId, part: SlotPart): string => `slot.${id}.${part}`;

const NAMES: Record<KeptSlotId, string> = { midday: 'Midday', evening: 'Evening' };
const WHEN: Record<KeptSlotId, string> = { midday: 'at midday', evening: 'in the evening' };

const on = (id: KeptSlotId): Dependency => ({ key: slotKey(id, 'on'), shown: (value) => value === 'on' });
/** The keys the draw, the order and the backup rows depend on: whether the slot is On and its choice has them. */
const shownKey = (id: KeptSlotId, part: 'draw' | 'order' | 'backup'): string => `slot.${id}.${part}Shown`;
const shown = (id: KeptSlotId, part: 'draw' | 'order' | 'backup'): Dependency => ({ key: shownKey(id, part), shown: (value) => value === 'on' });

/** The five rows of one slot, in the order Morning's are drawn. */
function rowsOf(id: KeptSlotId): SettingsRow[] {
  const name = NAMES[id];
  return [
    {
      key: slotKey(id, 'on'),
      label: `${name} devotional`,
      hint: `A devotional for ${id === 'midday' ? 'the middle of the day' : 'the evening'}.`,
      help: `Whether Today holds a devotional ${WHEN[id]}, with its own choice and its own settings below. Off to start. Midday, Evening and Morning are independent: the same devotional may be chosen in more than one.`,
      section: 'daily',
    },
    {
      key: slotKey(id, 'choice'),
      label: `${name}: Which devotional`,
      hint: `The one Today shows ${WHEN[id]}, or Random.`,
      help: `The devotional for ${name.toLowerCase()}: Random, Morning RePhil, or one of the devotionals in your Logos library. It is not tied to Morning's choice.`,
      section: 'daily',
      dependsOn: on(id),
    },
    {
      key: slotKey(id, 'draw'),
      label: `${name}: In the draw`,
      hint: `The devotionals Random draws from ${WHEN[id]}.`,
      help: `The devotionals Random may show ${WHEN[id]}: tick the ones you want. Morning RePhil is drawn too while you have an episode left to hear. None ticked shows Morning and Evening.`,
      section: 'daily',
      dependsOn: shown(id, 'draw'),
    },
    {
      key: slotKey(id, 'order'),
      label: `${name}: Morning RePhil order`,
      hint: 'Oldest or newest episode first.',
      help: `Next Morning RePhil episode ${WHEN[id]}: the oldest not yet played, or the newest.`,
      section: 'daily',
      dependsOn: shown(id, 'order'),
    },
    {
      key: slotKey(id, 'backup'),
      label: `${name}: When all Morning RePhil are seen`,
      hint: 'Today shows it instead.',
      help: `The Logos devotional Today shows ${WHEN[id]} once you have seen every Morning RePhil episode, until a new one is posted. It shows only while Logos is On.`,
      section: 'daily',
      dependsOn: shown(id, 'backup'),
    },
  ];
}

/** The rows of Midday then Evening, directly after Morning's last (When all Morning RePhil are seen). */
export const devotionalSlotRows = extraRows(20, KEPT_SLOT_IDS.flatMap(rowsOf), 'morningRephilBackup');

const slotIdOf = (key: string): KeptSlotId | undefined => KEPT_SLOT_IDS.find((id) => key.startsWith(`slot.${id}.`));

/** The values the slot rows depend on (rows.ts readValues): `slot.<id>.on` is the slot's switch, and `slot.<id>.<draw|order|backup>Shown` say the slot is On and its choice has that row (the draw: Random, with Logos and 'Logos
 *  devotionals' On; the order: Random or Morning RePhil; the backup: Random or Morning RePhil, with Logos On, as Morning's are, definitions/daily.ts). */
export const slotValues = derivedValue(
  (key) => /^slot\.(midday|evening)\.(on|drawShown|orderShown|backupShown)$/.test(key),
  async (key, setting) => {
    const id = slotIdOf(key) as KeptSlotId;
    const slot = (await readKeptSlots())[id];
    if (key === slotKey(id, 'on')) return slot.on ? 'on' : 'off';
    if (!slot.on) return 'off';
    const rephilToo = slot.choice === RANDOM || slot.choice === MORNING_REPHIL_ID;
    if (key === shownKey(id, 'order')) return rephilToo ? 'on' : 'off';
    const logos = (await setting('resource.logos')) === 'on';
    if (key === shownKey(id, 'backup')) return rephilToo && logos ? 'on' : 'off';
    if (key === shownKey(id, 'draw')) return slot.choice === RANDOM && logos && (await setting('devotionalLogos')) !== 'off' ? 'on' : 'off';
    return 'off';
  },
);
