// src/data/learnerToday.ts — the request's `today` (mw-5r3p30.731, docs/ask-tutor.md 'Today'): the items behind the Reader's chip 'Today · 2 of 9', each with its title and whether he
// ticked it, in the order Today draws them. At most TODAY_MAX (Today holds ten at most). Missing when Today holds nothing (every Daily piece Off). The Bible talk's input schema
// holds it; its instructions say how to use it. `done` is missing from every item while Tick boxes is Off: nothing is ticked then, and 'not done' would be a guess.
import { SLOT_IDS, SLOT_NAMES, drawSourcesOf, slotOfPiece, slotsLabelled } from './daily/devotionals';
import { getDay, getHeard, keptOfDay, localDate } from './daily/dailyStore';
import { devotionalsToday } from './daily/morningRephil';
import { dayProgress, getStudyResources } from './repositories';
import { chapterName } from '../plan/chapterName';
import { readPlan } from '../plan/usePlan';
import { dailyMemorizeSetting, dailyPlanSetting, dailyPsalmsSetting, dailyReviewSetting, dailyTicksSetting, devotionalLogosSetting, devotionalRephilSetting, getSlots } from '../settings/definitions/daily';
import { getSetting } from '../settings/store';
import { memorizeLine, memorizeToday } from '../today/memorizeLine';
import { todayPieces } from '../today/pieces';
import { readRanges } from '../today/readToday';
import { passageName } from '../today/tutorFacts';

/** The most items the field carries: more than Today can hold (review, memorize, plan, six passages, three devotionals). */
export const TODAY_MAX = 12;

export type TodayKind = 'review' | 'memorize' | 'plan' | 'psalm' | 'proverb' | 'devotional';

export interface TodayItem {
  kind: TodayKind;
  /** what Today calls it: 'Review: 17 due', 'Review: 12 of 39 done today · 27 due', 'Memorize: 2 verses due', 'Reading plan: 3 John 1', 'Reading plan: Revelation 12 read today, next Revelation 13', 'Psalm 5', the devotional's title ('Midday: Morning and Evening' when more than one slot is On) */
  title: string;
  /** whether he ticked it today; missing while Tick boxes is Off */
  done?: boolean;
}

/** An item with the piece it is: 'review', 'plan', 'devotional' or a passage ('psa.5'), the id Today keeps a tick under (src/data/daily/dailyStore.ts). */
export interface TodayEntry {
  id: string;
  item: TodayItem;
}

/** The field for what Today holds on `now`, or undefined when it holds nothing. */
export async function todayNow(now: Date = new Date()): Promise<TodayItem[] | undefined> {
  return (await todayEntries(now))?.map((entry) => entry.item);
}

/** The items of todayNow with the piece id of each, for the tutor's tick-today command to find an item by. */
export async function todayEntries(now: Date = new Date()): Promise<TodayEntry[] | undefined> {
  const [review, memorize, plan, psalms, slots, ticks] = await Promise.all([
    getSetting(dailyReviewSetting),
    getSetting(dailyMemorizeSetting),
    getSetting(dailyPlanSetting),
    getSetting(dailyPsalmsSetting),
    getSlots(),
    getSetting(dailyTicksSetting),
  ]);
  const day = await getDay(localDate(now));
  const [study, heard, logosSource, rephilSource] = await Promise.all([getStudyResources(), getHeard(), getSetting(devotionalLogosSetting), getSetting(devotionalRephilSetting)]);
  const sources = drawSourcesOf(study.on.includes('logos'), logosSource, rephilSource);
  // the devotional each On slot draws: none with Logos Off and a Logos book chosen, and then it has no piece (mw-r9xo1pj.6); two slots on Morning RePhil show different episodes (mw-r9xo1pj.22)
  const shown = devotionalsToday({ slots, kept: keptOfDay(day), date: now, heard, sources });
  const pieces = todayPieces({ review, plan, psalms, devotional: slots.morning.on ? 'on' : 'off', memorize }, now, shown.morning !== undefined, SLOT_IDS.filter((id) => id !== 'morning' && shown[id] !== undefined));
  const labelled = slotsLabelled(SLOT_IDS.filter((id) => shown[id] !== undefined));
  if (pieces.length === 0) return undefined;
  const items: TodayEntry[] = [];
  for (const id of pieces.slice(0, TODAY_MAX)) {
    const passage = /^(psa|pro)\.(\d+)$/.exec(id);
    let kind: TodayKind;
    let title: string;
    if (id === 'review') {
      const { done, due } = await dayProgress(now.getTime());
      kind = 'review';
      // The words of Today's Review row (src/today/Today.tsx ReviewPiece): with nothing answered yet today it reads as ever, with no '0 of 27' or '0 of 0' (mw-indx1x6.22).
      const left = due === 0 ? 'nothing due' : `${due} due`;
      title = done === 0 ? `Review: ${left}` : `Review: ${done} of ${done + due} done today · ${left}`;
    } else if (id === 'memorize') {
      kind = 'memorize';
      title = memorizeLine(await memorizeToday(now.getTime()));
    } else if (id === 'plan') {
      const started = (await readPlan()).started;
      const next = started?.next;
      const read = readRanges(started?.readOn(localDate(now)) ?? []);
      kind = 'plan';
      // The chapter marked read today and the one still next are two chapters: a title naming only the next one, beside a ticked box, reads as 'Revelation 13 is done' (mw-t3xu9a.11).
      title = read.length > 0 ? `Reading plan: ${read.join(', ')} read today${next ? `, next ${chapterName(next)}` : ''}` : next ? `Reading plan: ${chapterName(next)}` : 'Reading plan';
    } else if (slotOfPiece(id) !== undefined) {
      const slot = slotOfPiece(id)!;
      kind = 'devotional';
      // the title Today shows: Morning RePhil's, or its backup devotional's once every episode is seen (mw-r9xo1pj.2); with more than one slot On, named by its slot as Today names it ('Midday: Morning RePhil #258')
      const name = shown[slot]?.devotional.title ?? 'Devotional';
      title = labelled ? `${SLOT_NAMES[slot]}: ${name}` : name;
    } else if (passage) {
      kind = passage[1] === 'psa' ? 'psalm' : 'proverb';
      title = passageName(passage[1], Number(passage[2]));
    } else continue;
    items.push({ id, item: { kind, title, ...(ticks === 'on' ? { done: day.ticked.includes(id) } : {}) } });
  }
  return items;
}
