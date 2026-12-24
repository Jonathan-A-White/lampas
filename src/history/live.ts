// src/history/live.ts — the journey as it is now, for the screens that draw it (mw-fi2wq9i.5): the recorder (src/history/recorder.ts), which holds it, writes it here at each change, so a screen draws a
// stop before it is in the store and knows which one he is on; and a tap on a stop, which the recorder answers when that stop is on the line he is on. The screen reads it through useStops.ts.
import type { HistoryPlace, HistoryStop } from '../data/db';
import { openAtVerse } from '../nav/readerRequest';
import { openReader } from '../nav/route';
import type { Journey } from './journey';

let now: Journey<HistoryPlace> | undefined;
let line: ((stop: string) => boolean) | undefined;
const watchers = new Set<() => void>();

/** The journey of this tab; undefined until the recorder has read the store, and with none running. */
export const journeyNow = (): Journey<HistoryPlace> | undefined => now;

export function watchJourney(watcher: () => void): () => void {
  watchers.add(watcher);
  return () => void watchers.delete(watcher);
}

/** The recorder says how the journey is, and gives the way to a stop on the line he is on (false for a stop on none). It says undefined as it stops. */
export function tellJourney(journey: Journey<HistoryPlace> | undefined, openOnLine?: (stop: string) => boolean): void {
  line = openOnLine;
  if (journey === now) return;
  now = journey;
  watchers.forEach((w) => w());
}

/** He tapped a stop: the Reader opens there, as a new Back step. On the line he is on (what he came from and where he went from here) 'here' moves to it, where he left it; any other is a new stop,
 * joined to where he was, so a tap never moves him across branches unseen (journey.ts `tap` is the rule). */
export function openStop({ id, place: { book, chapter, verse } }: HistoryStop): void {
  if (line?.(id)) return;
  if (verse === undefined) openReader({ book, chapter }, { means: 'other' });
  else openAtVerse(book, chapter, verse, false, { means: 'other' });
}
