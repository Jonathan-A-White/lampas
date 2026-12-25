// src/history/live.ts — the journey as it is now, for the screens that draw it (mw-fi2wq9i.5): the recorder (src/history/recorder.ts), which holds it, writes it here at each change, so a screen draws a
// stop before it is in the store and knows which one he is on; and a tap on a stop, which the recorder answers when that stop is on the line he is on. The screen reads it through useStops.ts.
// While History is paused (mw-fi2wq9i.12) it writes here what is kept, not what he does meanwhile. A delete or a file brought in goes through it too (editHistory), so it never writes back what went.
import type { HistoryPlace, HistoryStop } from '../data/db';
import { rewriteStops } from '../data/repositories/stops';
import { openAtVerse } from '../nav/readerRequest';
import { openReader } from '../nav/route';
import type { Journey } from './journey';

/** A change to the stops kept: given all of them, those to keep. It must give the same answer for the same stops, for it is run on the store and on what the tab holds. */
export type Edit = (stops: HistoryStop[]) => HistoryStop[];

let now: Journey<HistoryPlace> | undefined;
let line: ((stop: string) => boolean) | undefined;
let editor: ((change: Edit) => Promise<void>) | undefined;
const watchers = new Set<() => void>();

/** The recorder says how to change the stops it holds and keeps; undefined as it stops. */
export function tellEditor(edit: ((change: Edit) => Promise<void>) | undefined): void {
  editor = edit;
}

/** Changes the stops kept, through the recorder when one is running; resolves when the store holds the change. */
export const editHistory = (change: Edit): Promise<void> => (editor ? editor(change) : rewriteStops(change));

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
