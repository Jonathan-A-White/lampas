// src/history/talkMarks.ts — which talk a row of History's thread carries (mw-fi2wq9i.9): a talk with the tutor on a chapter he visited in that row, asked while he was on it. A talk of a screen or one of
// its own is on no passage. Pure: it is given when each kept turn came.
import type { HistoryPlace, HistoryVisit } from '../data/db';
import { placeOf } from '../share/talkPlace';

/** A turn's time is when its answer came, which may be a little after he left the chapter he asked on (cheap to change). */
export const ANSWER_MS = 60_000;

type Visit = Pick<HistoryVisit, 'start' | 'length'> & { chapter: HistoryPlace };

/** Of the kept turns (each its conversation's key and when it came), the talk of a row's visits: the one asked last, undefined for none. */
export function talkMarks(turns: readonly (readonly [ref: string, when: number])[]): (visits: readonly Visit[]) => string | undefined {
  const asked = new Map<string, Array<{ ref: string; when: number }>>();
  for (const [ref, when] of turns) {
    const place = placeOf(ref);
    if (place?.kind !== 'bible') continue;
    // a passage that runs into a later chapter is kept as '16-4:1': it is on each chapter to that one
    const last = Number(/-(\d+):\d+$/.exec(place.unit ?? '')?.[1] ?? place.chapter);
    for (let chapter = place.chapter; chapter <= last; chapter++) {
      const key = `${place.book} ${chapter}`;
      const on = asked.get(key);
      if (on) on.push({ ref, when });
      else asked.set(key, [{ ref, when }]);
    }
  }
  return (visits) => {
    let found: { ref: string; when: number } | undefined;
    for (const { chapter, start, length } of visits) {
      for (const turn of asked.get(`${chapter.book} ${chapter.chapter}`) ?? []) {
        if (turn.when >= start && turn.when <= start + length + ANSWER_MS && (!found || turn.when > found.when)) found = turn;
      }
    }
    return found?.ref;
  };
}
