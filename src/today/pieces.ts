// src/today/pieces.ts — what Today holds on a day, as the pieces that have a box (mw-1fwagb.6): 'review', 'memorize', 'plan', 'devotional' (and 'devotional.midday', 'devotional.evening' for the other slots) and a passage ('psa.5', 'pro.5') for each of the day's
// Psalms and Proverbs, each only while its Settings > Daily switch is On. The Reader's Today chip counts them ('Today · 2 of 6'); Today draws the same list.
import { slotPieceId, type SlotId } from '../data/daily/devotionals';
import { dailyReadings } from '../data/daily/psalmsProverbs';

export interface DailySwitches {
  review: string;
  plan: string;
  psalms: string;
  devotional: string;
  memorize: string;
}

/** The ids of the pieces with a box on `today`, in the order Today draws them. `devotionalDrawn` is whether Today draws a devotional (devotionalToday gave one): with Logos Off and a Logos book
 *  chosen it draws none, so the switch being On leaves no box (mw-r9xo1pj.6). `devotional` is Morning's switch; `more` are the other slots that are On and drawn, each its own piece after it ('devotional.midday', 'devotional.evening'; mw-r9xo1pj.22). */
export function todayPieces(on: DailySwitches, today: Date, devotionalDrawn = true, more: readonly SlotId[] = []): string[] {
  return [
    ...(on.review === 'on' ? ['review'] : []),
    ...(on.memorize === 'on' ? ['memorize'] : []),
    ...(on.plan === 'on' ? ['plan'] : []),
    ...(on.psalms === 'on' ? dailyReadings(today).map((r) => `${r.code}.${r.chapter}`) : []),
    ...(on.devotional === 'on' && devotionalDrawn ? ['devotional'] : []),
    ...more.map(slotPieceId),
  ];
}

/** How many of `pieces` he has ticked. */
export const tickedCount = (pieces: readonly string[], ticked: readonly string[]): number => pieces.filter((p) => ticked.includes(p)).length;
