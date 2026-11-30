// src/settings/devotionalSlots.ts — the devotional slots (mw-r9xo1pj.20, slice 1 of 3 of mw-r9xo1pj.12): Morning, Midday and Evening, each with On, its choice and its own settings (the model is in
// src/data/daily/devotionals.ts, Midday and Evening are kept by src/data/daily/dailyStore.ts). Morning is today's single devotional, still held under its five settings
// (dailyDevotional, devotional, devotionalDraw, morningRephilOrder, morningRephilBackup); getMorningSlot / useMorningSlot (src/settings/definitions/daily.ts, so the data layer's learnerToday may read it) are the ONE place every reader of it comes to, so Today, its chip,
// Another and the tutor read what the Settings > Daily rows write. Nothing is drawn from Midday or Evening yet (slices 2 and 3).
import { readKeptSlots, writeKeptSlot, type KeptSlotId } from '../data/daily/dailyStore';
import type { DevotionalSlots, SlotId, SlotSettings } from '../data/daily/devotionals';
import { dailyDevotionalSetting, devotionalDrawSetting, devotionalSetting, getMorningSlot, morningRephilBackupSetting, morningRephilOrderSetting } from './definitions/daily';
import { setSetting } from './store';

/** All three slots as they stand. */
export async function getSlots(): Promise<DevotionalSlots> {
  const [morning, kept] = await Promise.all([getMorningSlot(), readKeptSlots()]);
  return { morning, ...kept };
}

/** Changes the fields of `change` in slot `id` and leaves every other slot, and the slot's other fields, as they are. Morning's go to its five settings (and so tell the bus as they do). */
export async function setSlot(id: SlotId, change: Partial<SlotSettings>): Promise<void> {
  if (id !== 'morning') {
    await writeKeptSlot(id as KeptSlotId, { ...(await readKeptSlots())[id as KeptSlotId], ...change });
    return;
  }
  if (change.on !== undefined) await setSetting(dailyDevotionalSetting, change.on ? 'on' : 'off');
  if (change.choice !== undefined) await setSetting(devotionalSetting, change.choice);
  if (change.draw !== undefined) await setSetting(devotionalDrawSetting, change.draw);
  if (change.order !== undefined) await setSetting(morningRephilOrderSetting, change.order);
  if (change.backup !== undefined) await setSetting(morningRephilBackupSetting, change.backup);
}
