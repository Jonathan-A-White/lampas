// src/data/daily/dailyStore.ts — what Today remembers (mw-1fwagb.5): per LOCAL date, the pieces he ticked himself and the pieces whose link he opened (the opened list is
// for the later stories that count days), and whether the 'what Today could hold' explanation has been shown and then answered. One JSON object in the settings
// store under 'dailyDone' (like readingPlan.ts), outside the settings registry; no Dexie version. A date is 'YYYY-MM-DD' on the phone's clock, never the UTC one, so
// a new local date starts empty. A piece is 'review', 'memorize', 'plan', 'devotional' or a passage ('psa.5', 'pro.5'). Nothing ticks by itself: only setTicked writes a tick.
import { db } from '../db';
import { MORNING_REPHIL_ID, SLOT_IDS, anotherDevotional, slotFrom, startingSlot, type DrawSources, type SlotId, type SlotSettings } from './devotionals';
import { hasUnheard, type SlotKept } from './morningRephil';

const KEY = 'dailyDone';
const EXPLAINED_KEY = 'todayExplained';
const HEARD_KEY = 'morningRephilHeard';
const SLOTS_KEY = 'devotionalSlots';

/** How many dates are kept; the oldest are let go. */
export const KEPT_DAYS = 90;

/** The keys of Settings > Daily (src/settings/definitions/daily.ts). Changing any of them answers the explanation. */
export const DAILY_KEYS: readonly string[] = ['dailyReview', 'dailyMemorize', 'dailyPlan', 'dailyPsalms', 'dailyDevotional', 'devotional', 'devotionalDraw', 'devotionalLogos', 'devotionalRephil', 'todaysDevotional', 'morningRephilOrder', 'morningRephilBackup', 'dailyTicks'];

export interface DayRecord {
  /** the pieces he ticked, in the order he ticked them */
  ticked: string[];
  /** the pieces whose link he tapped, in the order he did */
  opened: string[];
  /** the devotional Another drew for the day (a Logos id), only while one was; it counts only while Which devotional is Random */
  devotional?: string;
  /** the Morning RePhil episode (its id) Today shows for the day: the one he played, or the one Another chose; else the next unheard one is shown */
  rephil?: string;
  /** the same two for the Midday and Evening slots (Morning's are the two above, as before the slots: mw-r9xo1pj.22) */
  slots?: Partial<Record<Exclude<SlotId, 'morning'>, SlotDay>>;
}

/** What one slot keeps for a day: the devotional Another drew (while its choice is Random) and the Morning RePhil episode it shows. */
export interface SlotDay {
  devotional?: string;
  rephil?: string;
}

const slotDay = (v: unknown): SlotDay => {
  const { devotional, rephil } = (typeof v === 'object' && v !== null ? v : {}) as Partial<SlotDay>;
  return { ...(typeof devotional === 'string' && devotional !== '' ? { devotional } : {}), ...(typeof rephil === 'string' && rephil !== '' ? { rephil } : {}) };
};

/** What `slot` keeps on `day`: Morning's are the day's own two fields. */
export const slotDayOf = (day: DayRecord, slot: SlotId = 'morning'): SlotDay => (slot === 'morning' ? slotDay(day) : slotDay(day.slots?.[slot]));

/** What each slot keeps on `day`, as devotionalsToday (morningRephil.ts) takes it. */
export const keptOfDay = (day: DayRecord): Record<SlotId, SlotKept> => ({
  morning: { pick: day.devotional, rephil: day.rephil },
  midday: { pick: day.slots?.midday?.devotional, rephil: day.slots?.midday?.rephil },
  evening: { pick: day.slots?.evening?.devotional, rephil: day.slots?.evening?.rephil },
});

/** `day` with `slot`'s two fields set to `value` (a field left out is let go); everything else of the day stays. */
export function withSlotDay(day: DayRecord, slot: SlotId, value: SlotDay): DayRecord {
  const clean = slotDay(value);
  const next: DayRecord = { ...day };
  if (slot === 'morning') {
    delete next.devotional;
    delete next.rephil;
    return { ...next, ...clean };
  }
  const slots = { ...day.slots, [slot]: clean };
  if (Object.keys(clean).length === 0) delete slots[slot];
  if (Object.keys(slots).length === 0) delete next.slots;
  else next.slots = slots;
  return next;
}

const two = (n: number): string => String(n).padStart(2, '0');

/** The date on the phone's clock as 'YYYY-MM-DD'. */
export const localDate = (date: Date): string => `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;

const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((s): s is string => typeof s === 'string') : []);

async function read(): Promise<Record<string, DayRecord>> {
  const row = await db.settings.get(KEY);
  if (typeof row?.value !== 'string') return {};
  try {
    const kept: unknown = JSON.parse(row.value);
    if (typeof kept !== 'object' || kept === null || Array.isArray(kept)) return {};
    const days: Record<string, DayRecord> = {};
    for (const [date, day] of Object.entries(kept)) {
      const { ticked, opened, devotional, rephil, slots } = (day ?? {}) as Partial<DayRecord>;
      days[date] = { ticked: strings(ticked), opened: strings(opened), ...(typeof devotional === 'string' && devotional !== '' ? { devotional } : {}), ...(typeof rephil === 'string' && rephil !== '' ? { rephil } : {}) };
      for (const id of KEPT_SLOTS) days[date] = withSlotDay(days[date], id, slotDay((slots as Record<string, unknown> | undefined)?.[id]));
    }
    return days;
  } catch {
    return {};
  }
}

/** Puts `change` to the record of `date` and keeps only the latest dates. */
function update(date: string, change: (day: DayRecord) => DayRecord): Promise<void> {
  return db.transaction('rw', db.settings, async () => {
    const days = await read();
    days[date] = change(days[date] ?? { ticked: [], opened: [] });
    const kept = Object.keys(days).sort().slice(-KEPT_DAYS);
    const next: Record<string, DayRecord> = {};
    for (const d of kept) next[d] = days[d];
    await db.settings.put({ key: KEY, value: JSON.stringify(next) });
  });
}

/** What he ticked and opened on `date`; empty for a date nothing is kept for. */
export async function getDay(date: string): Promise<DayRecord> {
  return (await read())[date] ?? { ticked: [], opened: [] };
}

/** Ticks `piece` on `date`, or takes the tick away. */
export function setTicked(date: string, piece: string, on: boolean): Promise<void> {
  return update(date, (day) => ({ ...day, ticked: on ? (day.ticked.includes(piece) ? day.ticked : [...day.ticked, piece]) : day.ticked.filter((p) => p !== piece) }));
}

/** `day` with each slot of `others` (the episode it shows now) keeping that episode as its own for the day, so a change to one slot's row does not move the others' (mw-r9xo1pj.22). */
function keepOthers(day: DayRecord, slot: SlotId, others: Partial<Record<SlotId, string>>): DayRecord {
  let next = day;
  for (const [o, rephil] of Object.entries(others)) if (o !== slot && rephil !== undefined) next = withSlotDay(next, o as SlotId, { ...slotDayOf(next, o as SlotId), rephil });
  return next;
}

/** What `others` would change on `day`, as each slot's own two fields before: what Undo puts back. */
const othersBefore = (day: DayRecord, slot: SlotId, others: Partial<Record<SlotId, string>>): Record<string, SlotDay> =>
  Object.fromEntries(Object.keys(others).filter((o) => o !== slot).map((o) => [o, slotDayOf(day, o as SlotId)]));

/** Keeps `id` as the devotional of `slot` (Morning when none is named) on `date` (the tutor's switch for the day and Another both end here). `others`: the episode each other slot shows, kept as its own. */
export function setDevotionalPick(date: string, id: string, slot: SlotId = 'morning', others: Partial<Record<SlotId, string>> = {}): Promise<void> {
  return update(date, (day) => keepOthers(withSlotDay(day, slot, { ...slotDayOf(day, slot), devotional: id }), slot, others));
}

/** Another: draws a devotional for `date` other than `current` (from the draw over `sources`, src/data/daily/devotionals.ts anotherDevotional), keeps it for the date (for `slot`, Morning when none is named) and returns its id.
 *  The ONE function that switches the day's devotional while Which devotional stays Random. */
export async function pickAnotherDevotional(date: string, current: string, ticked: readonly string[], random?: () => number, rephil?: boolean, sources?: DrawSources, slot: SlotId = 'morning', others: Partial<Record<SlotId, string>> = {}): Promise<string> {
  const id = anotherDevotional(current, ticked, random, rephil, sources);
  await setDevotionalPick(date, id, slot, others);
  return id;
}

// --- Morning RePhil (mw-qtu3zvz.15) ---------------------------------------------------------------------------------------------------------

const heardIds = (raw: unknown): string[] => {
  try {
    return typeof raw === 'string' ? strings(JSON.parse(raw)) : [];
  } catch {
    return [];
  }
};

/** The ids of the Morning RePhil episodes he has played, kept on this device (one JSON list under 'morningRephilHeard', like dailyDone; no Dexie version). */
export async function getHeard(): Promise<Set<string>> {
  return new Set(heardIds((await db.settings.get(HEARD_KEY))?.value));
}

/** Whether Morning RePhil has an episode he has not heard: the one test for Random to draw it. */
export async function rephilUnheard(): Promise<boolean> {
  return hasUnheard(await getHeard());
}

/** Keeps that he played episode `id` on `date`: it is heard for good, it stays the day's episode of `slot` (Morning when none is named; and, for Random, that slot's devotional), so Today does not jump to the next one under his thumb. */
export function markHeard(date: string, id: string, slot: SlotId = 'morning'): Promise<void> {
  return db.transaction('rw', db.settings, async () => {
    const heard = heardIds((await db.settings.get(HEARD_KEY))?.value);
    if (!heard.includes(id)) await db.settings.put({ key: HEARD_KEY, value: JSON.stringify([...heard, id]) });
    await update(date, (day) => withSlotDay(day, slot, { rephil: id, devotional: MORNING_REPHIL_ID }));
  });
}

/** Seen: keeps that he has seen episode `id` without playing it, in the same heard set a play uses. Unlike a play it lets the slot's own episode go, so that slot moves on to the next unseen one
 *  (it keeps Morning RePhil as the slot's devotional, so Random does not jump to another under his thumb). `others` is the episode each OTHER slot shows now: Seen keeps each as that slot's own for the day, so the
 *  slot moves and the others stay where they are. Nothing leaves the device: the set is this phone's own (mw-r9xo1pj.2). */
export function markSeen(date: string, id: string, slot: SlotId = 'morning', others: Partial<Record<SlotId, string>> = {}): Promise<SeenBefore> {
  return db.transaction('rw', db.settings, async () => {
    const heard = heardIds((await db.settings.get(HEARD_KEY))?.value);
    const day = await getDay(date);
    const before: SeenBefore = { wasHeard: heard.includes(id), ...slotDayOf(day, slot) };
    const was = othersBefore(day, slot, others);
    if (Object.keys(was).length > 0) before.others = was;
    if (!before.wasHeard) await db.settings.put({ key: HEARD_KEY, value: JSON.stringify([...heard, id]) });
    await update(date, (d) => keepOthers(withSlotDay(d, slot, { devotional: MORNING_REPHIL_ID }), slot, others));
    return before;
  });
}

/** What Seen found, so Undo can put it back: whether the episode was already heard, the slot's own episode and devotional before Seen let them go, and what each other slot kept before Seen kept its episode. */
export interface SeenBefore {
  wasHeard: boolean;
  rephil?: string;
  devotional?: string;
  others?: Record<string, SlotDay>;
}

/** Undo of Seen: takes `id` out of the heard set (unless it was heard before Seen) and gives `date` back the episode and devotional `slot` had, and each other slot what it kept, so Today shows `id` again. */
export function unmarkSeen(date: string, id: string, before: SeenBefore, slot: SlotId = 'morning'): Promise<void> {
  return db.transaction('rw', db.settings, async () => {
    if (!before.wasHeard) {
      const heard = heardIds((await db.settings.get(HEARD_KEY))?.value);
      await db.settings.put({ key: HEARD_KEY, value: JSON.stringify(heard.filter((h) => h !== id)) });
    }
    await update(date, (day) => {
      let next = withSlotDay(day, slot, slotDay(before));
      for (const [o, was] of Object.entries(before.others ?? {})) next = withSlotDay(next, o as SlotId, was);
      return next;
    });
  });
}

/** Seen, for many at once (the YouTube history import, mw-r9xo1pj.3): keeps each of `ids` in the heard set and returns the ones that were not in it. The day's devotional is left alone, but an episode
 *  kept for `date` (by any slot) that is now seen is let go, as Seen lets it, so Today moves on to the next unseen one. Nothing leaves the device. */
export function markManySeen(date: string, ids: readonly string[]): Promise<string[]> {
  return db.transaction('rw', db.settings, async () => {
    const heard = heardIds((await db.settings.get(HEARD_KEY))?.value);
    const added = [...new Set(ids)].filter((id) => !heard.includes(id));
    if (added.length === 0) return [];
    await db.settings.put({ key: HEARD_KEY, value: JSON.stringify([...heard, ...added]) });
    const day = await getDay(date);
    if (SLOT_IDS.some((s) => { const kept = slotDayOf(day, s).rephil; return kept !== undefined && added.includes(kept); })) {
      await update(date, (d) => {
        let next = d;
        for (const s of SLOT_IDS) {
          const { rephil, ...rest } = slotDayOf(next, s);
          if (rephil !== undefined && added.includes(rephil)) next = withSlotDay(next, s, rest);
        }
        return next;
      });
    }
    return added;
  });
}

/** Keeps `id` as the Morning RePhil episode of `slot` (Morning when none is named) on `date` (Another's choice); `others` as for Seen. */
export function pinEpisode(date: string, id: string, slot: SlotId = 'morning', others: Partial<Record<SlotId, string>> = {}): Promise<void> {
  return update(date, (day) => keepOthers(withSlotDay(day, slot, { ...slotDayOf(day, slot), rephil: id }), slot, others));
}

/** Start again: every episode is unheard, and each slot's own episode is let go, so Today shows the first. */
export function clearHeard(date: string): Promise<void> {
  return db.transaction('rw', db.settings, async () => {
    await db.settings.put({ key: HEARD_KEY, value: '[]' });
    await update(date, (day) => {
      let next = day;
      for (const s of SLOT_IDS) next = withSlotDay(next, s, { devotional: slotDayOf(next, s).devotional });
      return next;
    });
  });
}

/** Keeps that he tapped `piece`'s link on `date` (once). It is never a tick. */
export function markOpened(date: string, piece: string): Promise<void> {
  return update(date, (day) => (day.opened.includes(piece) ? day : { ...day, opened: [...day.opened, piece] }));
}

/** Whether the explanation of what Today could hold was shown ('shown'), and then answered by a change to a Daily row ('done'); undefined before it was ever shown. */
export async function getExplained(): Promise<'shown' | 'done' | undefined> {
  const row = await db.settings.get(EXPLAINED_KEY);
  return row?.value === 'shown' || row?.value === 'done' ? row.value : undefined;
}

/** Keeps that the explanation was shown; a done one stays done. */
export function noteExplained(): Promise<void> {
  return db.transaction('rw', db.settings, async () => {
    if ((await getExplained()) === undefined) await db.settings.put({ key: EXPLAINED_KEY, value: 'shown' });
  });
}

/** A setting changed: a Daily row changed after the explanation was shown makes it done, so it is not shown again. */
export function noteDailyChange(key: string): Promise<void> {
  if (!DAILY_KEYS.includes(key)) return Promise.resolve();
  return db.transaction('rw', db.settings, async () => {
    if ((await getExplained()) === 'shown') await db.settings.put({ key: EXPLAINED_KEY, value: 'done' });
  });
}

// --- Devotional slots (mw-r9xo1pj.20) ---------------------------------------------------------------------------------------------------------
// Morning is today's single devotional: it stays under its own keys (dailyDevotional, devotional, devotionalDraw, morningRephilOrder, morningRephilBackup), read through
// src/settings/devotionalSlots.ts getMorningSlot. Midday and Evening are kept here: one JSON object under 'devotionalSlots' in the settings store (like dailyDone; no Dexie version).

/** The two slots this store keeps. */
export type KeptSlotId = Exclude<SlotId, 'morning'>;

const KEPT_SLOTS: readonly KeptSlotId[] = ['midday', 'evening'];

/** Midday and Evening as kept; a slot not kept is Off with the starting settings. */
export async function readKeptSlots(): Promise<Record<KeptSlotId, SlotSettings>> {
  let kept: unknown;
  try {
    const raw = (await db.settings.get(SLOTS_KEY))?.value;
    kept = typeof raw === 'string' ? JSON.parse(raw) : undefined;
  } catch {
    kept = undefined;
  }
  const of = (id: KeptSlotId): unknown => (typeof kept === 'object' && kept !== null ? (kept as Record<string, unknown>)[id] : undefined);
  return { midday: slotFrom(of('midday')), evening: slotFrom(of('evening')) };
}

/** Keeps `slot` as Midday or Evening; the other is left as it is. */
export function writeKeptSlot(id: KeptSlotId, slot: SlotSettings): Promise<void> {
  return db.transaction('rw', db.settings, async () => {
    const kept = await readKeptSlots();
    await db.settings.put({ key: SLOTS_KEY, value: JSON.stringify({ ...kept, [id]: slot }) });
  });
}

/** The settings keys that hold today's single devotional, which is the Morning slot. */
const MORNING_KEYS: readonly string[] = ['dailyDevotional', 'devotional', 'devotionalDraw', 'morningRephilOrder', 'morningRephilBackup'];

/** The migration of mw-r9xo1pj.20: a device that holds today's single devotional (any of the five keys of Morning) and has no slots record gets one, Midday and Evening Off with the starting settings. A device with
 *  none of them has nothing to migrate: its Morning is the default and its Midday and Evening read as Off without a record, so it writes nothing (as the other start-up writes do). Morning is not moved or
 *  changed (so a phone on the older version still reads it). Run again it changes nothing: it returns false when the record is there. */
export async function migrateDevotionalSlots(): Promise<boolean> {
  // looked at first with plain reads: most starts have nothing to move, and an open write transaction on the settings store would hold up every other read of it
  const nothingToMove = async (): Promise<boolean> => (await db.settings.get(SLOTS_KEY)) !== undefined || (await db.settings.bulkGet([...MORNING_KEYS])).every((row) => row === undefined);
  if (await nothingToMove()) return false;
  return db.transaction('rw', db.settings, async () => {
    if (await nothingToMove()) return false;
    await db.settings.put({ key: SLOTS_KEY, value: JSON.stringify(Object.fromEntries(KEPT_SLOTS.map((id) => [id, startingSlot(false)]))) });
    return true;
  });
}
