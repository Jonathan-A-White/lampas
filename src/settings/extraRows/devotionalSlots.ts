// src/settings/extraRows/devotionalSlots.ts — the rows of the Midday and Evening devotional slots that are not settings (mw-r9xo1pj.21, slice 2 of 3 of mw-r9xo1pj.12). Morning is today's single
// devotional, its rows are the settings of src/settings/definitions/daily.ts; Midday and Evening are one JSON record (src/data/daily/dailyStore.ts readKeptSlots, writeKeptSlot). A slot's On | Off (`slot.<id>.on`) and
// Which devotional (`slot.<id>.choice`) are registry entries the tutor reads and changes (src/settings/entries/devotionalSlots.ts, mw-r9xo1pj.36); its draw row is a row here: the tutor neither reads nor
// changes it (rows.ts isTalkable: its Settings request is full) and it is found by the Settings search all the same. It hangs from the slot being On (and, as Morning's does, only while its choice has it).
import { RANDOM, SLOT_IDS, type SlotId } from '../../data/daily/devotionals';
import { readKeptSlots, type KeptSlotId } from '../../data/daily/dailyStore';
import type { Dependency } from '../define';
import { derivedValue, extraRows, type SettingsRow } from '../row';

/** The slots held as a record rather than as settings: Midday and Evening. */
export const KEPT_SLOT_IDS: readonly KeptSlotId[] = SLOT_IDS.filter((id): id is KeptSlotId => id !== 'morning');

export type SlotPart = 'on' | 'choice' | 'draw';

/** The key of a slot's row (and of what its controls write): 'slot.midday.choice'. */
export const slotKey = (id: SlotId, part: SlotPart): string => `slot.${id}.${part}`;

const NAMES: Record<KeptSlotId, string> = { midday: 'Midday', evening: 'Evening' };
const WHEN: Record<KeptSlotId, string> = { midday: 'at midday', evening: 'in the evening' };

const on = (id: KeptSlotId): Dependency => ({ key: slotKey(id, 'on'), shown: (value) => value === 'on' });
/** The key the draw row depends on: whether the slot is On and its choice has it. */
const shownKey = (id: KeptSlotId): string => `slot.${id}.drawShown`;
const shown = (id: KeptSlotId): Dependency => ({ key: shownKey(id), shown: (value) => value === 'on' });

/** The dependency on a slot being On (the slot's own entry, src/settings/entries/devotionalSlots.ts: `slot.<id>.on` is a registry setting the tutor reads and changes). */
export const slotOnDependency = on;

/** The row of one slot that is not a setting; its On | Off and Which devotional are registry entries (src/settings/entries/devotionalSlots.ts), which the screen draws before these. */
function rowsOf(id: KeptSlotId): SettingsRow[] {
  const name = NAMES[id];
  return [
    {
      key: slotKey(id, 'draw'),
      label: `${name}: In the draw`,
      hint: `The devotionals Random draws from ${WHEN[id]}.`,
      help: `The devotionals Random may show ${WHEN[id]}: tick the ones you want. None ticked shows Morning and Evening.`,
      section: 'daily',
      dependsOn: shown(id),
    },
  ];
}

/** The rows of Midday then Evening, each directly after its Which devotional entry (src/settings/entries/devotionalSlots.ts), which stand after Morning's last row. */
export const middayRows = extraRows(20, rowsOf('midday'), slotKey('midday', 'choice'));
export const eveningRows = extraRows(21, rowsOf('evening'), slotKey('evening', 'choice'));

const slotIdOf = (key: string): KeptSlotId | undefined => KEPT_SLOT_IDS.find((id) => key.startsWith(`slot.${id}.`));

/** The values the slot rows depend on (rows.ts readValues): `slot.<id>.on` is the slot's switch, and `slot.<id>.drawShown` says the slot is On and Random is its choice, with Logos and 'Logos devotionals' On, as Morning's draw is (definitions/daily.ts). */
export const slotValues = derivedValue(
  (key) => /^slot\.(midday|evening)\.drawShown$/.test(key),
  async (key, setting) => {
    const id = slotIdOf(key) as KeptSlotId;
    const slot = (await readKeptSlots())[id];
    if (!slot.on) return 'off';
    const logos = (await setting('resource.logos')) === 'on';
    return slot.choice === RANDOM && logos && (await setting('devotionalLogos')) !== 'off' ? 'on' : 'off';
  },
);
