// src/history/useStops.ts — the stops a screen of History draws (mw-fi2wq9i.5): those kept since a moment, with this tab's own as they are now laid over them (src/history/live.ts), and where he is.
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import type { HistoryStop } from '../data/db';
import { lastStopBefore, stopsSince } from '../data/repositories/stops';
import { startOfDay } from '../data/startOfDay';
import { setVisibleInterval } from '../ui/visibleInterval';
import { resume } from './journey';
import { journeyNow, watchJourney } from './live';

export interface Stops {
  stops: HistoryStop[];
  /** the stop he is on */
  here?: string;
  /** the last stop he was on before the moment, if any */
  earlier?: HistoryStop;
}

/** The stops since `from`; undefined while they are being read. */
export function useStops(from: number): Stops | undefined {
  const journey = useSyncExternalStore(watchJourney, journeyNow);
  // a store that cannot be read leaves what this tab holds
  const read = useLiveQuery(async () => ({ from, stops: await stopsSince(from).catch(() => []), earlier: await lastStopBefore(from).catch(() => undefined) }), [from]);
  // for a moment after `from` changes the answer is still the last one's
  const kept = read?.from === from ? read : undefined;
  return useMemo(() => {
    if (!kept) return undefined;
    const stops = new Map(kept.stops.map((s) => [s.id, s]));
    for (const stop of journey?.stops.values() ?? []) stops.set(stop.id, stop);
    const all = [...stops.values()];
    return { stops: all, here: journey?.here ?? resume(all, 0).here, earlier: kept.earlier };
  }, [kept, journey]);
}

/** The first moment of today, his time, which moves on when midnight passes with the app open. */
export function useToday(): number {
  const [today, setToday] = useState(() => startOfDay(Date.now()));
  useEffect(() => setVisibleInterval(() => setToday(startOfDay(Date.now())), 30_000), []);
  return today;
}
