// src/settings/useSettledQuery.ts — a live query for a screen that reads many settings at once (the Settings home's values and the tutor's list), which lets a burst of writes end before it reads again.
// A dial move or a choice of languages is a run of writes, one after the other, and a query that reads a hundred settings runs again after each: the reads queue ahead of the next write, which is then
// slower, which is one more run, so 'English only' took 14 s and 'Greek and Hebrew' again 30 s in jsdom over fake-indexeddb (mw-qtu3zvz.294). The first run is at once; a run a write started waits until
// the settings store has been quiet for `quietMs` (at most MAX_WAIT_MS from the first write it waits for), and of the runs that wait together only the last one reads, so a burst is read once, after it.
// What it reads is what the store holds then, never older than the burst.
import Dexie from 'dexie';
import { useLiveQuery } from 'dexie-react-hooks';
import { useRef } from 'react';
import { db } from '../data/db';

/** The longest a run waits for the writes to end, counted from the first write it waits for, so a store that is never quiet is still read. */
export const MAX_WAIT_MS = 2000;

/** The time these waits are measured by: the page's monotonic clock, not Date.now(), which a phone's clock change moves and a test holds still (Playwright's page.clock.setFixedTime), so a wait measured by it never ended (mw-fnvjof.17.398). */
export const now = (): number => performance.now();

let lastWrite = -Infinity;
let watching = false;

/** Notes the time of every write to the settings store (a put, bulk put, update or delete), once for the page. */
function watchWrites(): void {
  if (watching) return;
  watching = true;
  db.settings.hook('creating', noteWrite);
  db.settings.hook('updating', noteWrite);
  db.settings.hook('deleting', noteWrite);
}

/** Notes that the settings store was written to now (the hooks above call it; a test calls it to stand for a write). */
export function noteWrite(): void {
  lastWrite = now();
}

/** Resolves when the settings store has gone `quietMs` without a write, or MAX_WAIT_MS after `since`. A Dexie.Promise: a wait on a native promise before a live query's first read leaves it watching no table. */
export function untilQuiet(quietMs: number, since: number): Promise<void> {
  return new Dexie.Promise<void>((resolve) => {
    const look = (): void => {
      const at = now();
      const wait = Math.min(quietMs - (at - lastWrite), MAX_WAIT_MS - (at - since));
      if (wait <= 0) resolve();
      else setTimeout(look, wait);
    };
    look();
  });
}

/**
 * useLiveQuery(querier, deps), whose runs after the first wait for the settings store to be quiet for `quietMs` before they read. Each write starts a run and a newer run makes the older one's
 * answer unused (Dexie ignores it), so a run that finds a newer one started while it waited reads nothing.
 */
export function useSettledQuery<T>(querier: () => Promise<T>, deps: readonly unknown[], quietMs: number): T | undefined {
  const first = useRef(true);
  const latest = useRef(0);
  const waitingSince = useRef<number | null>(null);
  watchWrites();
  return useLiveQuery(async () => {
    const mine = ++latest.current;
    if (!first.current) {
      waitingSince.current ??= now();
      await untilQuiet(quietMs, waitingSince.current);
      if (mine !== latest.current) return undefined;
    }
    first.current = false;
    waitingSince.current = null;
    return querier();
  }, deps as unknown[]);
}
