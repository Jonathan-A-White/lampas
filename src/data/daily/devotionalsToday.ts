// src/data/daily/devotionalsToday.ts — the PURE choice of what Today shows for each devotional slot that is On (mw-r9xo1pj.2, .22): the day's devotional as devotionalForDay draws it, a book of his Logos library.
// Today, its chip and the tutor's Today list all use it. With Logos Off, or 'Logos devotionals' Off, no Logos book opens anything, so a slot draws nothing and has no piece.
import { RANDOM, SLOT_IDS, devotionalForDay, tickedDevotionals, type Devotional, type DrawSources, type SlotId, type SlotSettings } from './devotionals';

/** What Today's devotional piece is. */
export interface TodaysDevotional {
  devotional: Devotional;
}

const NONE: ReadonlySet<string> = new Set();

export interface TodaysDevotionalInput {
  choice: string;
  ticked: readonly string[];
  date: Date;
  /** what Another drew for the day, while Which devotional is Random */
  pick?: string;
  /** whether the Logos source is on: Logos is On AND 'Logos devotionals' is On (Settings > Daily > Devotional sources, mw-r9xo1pj.4; src/settings/devotionalSources.ts) */
  logosOn: boolean;
  /** the ids of the devotionals another slot shows or has chosen (mw-r9xo1pj.37): Random draws from the rest of its draw */
  avoid?: ReadonlySet<string>;
}

/** The devotional Today shows: the day's devotional as devotionalForDay draws it, or undefined with the Logos source off. */
export function devotionalToday({ choice, ticked, date, pick, logosOn, avoid = NONE }: TodaysDevotionalInput): TodaysDevotional | undefined {
  if (!logosOn) return undefined;
  return { devotional: devotionalForDay(choice, ticked, date, pick, { logos: logosOn }, avoid) };
}

/** What one slot keeps for the day (src/data/daily/dailyStore.ts SlotDay): the devotional Another drew. */
export interface SlotKept {
  pick?: string;
}

/** What Today draws for each slot that is On: the slot's devotional as devotionalToday gives it, and a Random slot draws round what an earlier slot shows (and round a devotional another slot has fixed), so two slots on
 *  the same draw show two devotionals when it holds two. A slot Off, or that draws nothing (Logos Off), is not in the answer. */
export function devotionalsToday({ slots, kept, date, sources }: { slots: Record<SlotId, SlotSettings>; kept: Partial<Record<SlotId, SlotKept>>; date: Date; sources: DrawSources }): Partial<Record<SlotId, TodaysDevotional>> {
  const on = SLOT_IDS.filter((id) => slots[id].on);
  // what a slot has fixed: the devotional it names, or on Random the one Another drew for it
  const fixedBy = (id: SlotId): string | undefined => (slots[id].choice !== RANDOM ? slots[id].choice : kept[id]?.pick);
  const shown: Partial<Record<SlotId, TodaysDevotional>> = {};
  for (const id of on) {
    const avoid = new Set<string>();
    for (const other of on) {
      if (other === id) continue;
      const fixed = fixedBy(other);
      if (fixed !== undefined) avoid.add(fixed);
      const was = shown[other];
      if (was) avoid.add(was.devotional.id);
    }
    const slot = slots[id];
    const one = devotionalToday({ choice: slot.choice, ticked: tickedDevotionals(slot.draw), date, pick: kept[id]?.pick, logosOn: sources.logos, avoid });
    if (one) shown[id] = one;
  }
  return shown;
}
