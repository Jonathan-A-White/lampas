// src/data/repositories/stops.ts — History's stops (mw-fi2wq9i.1) in the Dexie `stops` table: the ONLY file that reads or writes it. The rules of a journey are src/history/journey.ts,
// which this file, a lower layer, does not import; a row is a stop plus `last`, the end of its latest visit, so a window of time is read without reading every stop.
import { db, type HistoryStop, type StopRow } from '../db';

export type { HistoryStop };

const rowOf = (stop: HistoryStop): StopRow => ({ ...stop, last: Math.max(...stop.visits.map((v) => v.start + v.length)) });

const stopOf = (row: StopRow): HistoryStop => {
  const stop: HistoryStop & { last?: number } = { ...row };
  delete stop.last;
  return stop;
};

/** Writes these stops, each over the one of its id. */
export async function keepStops(stops: readonly HistoryStop[]): Promise<void> {
  await db.stops.bulkPut(stops.map(rowOf));
}

/** Every stop kept. */
export const listStops = async (): Promise<HistoryStop[]> => (await db.stops.toArray()).map(stopOf);

/** The stops he was on at `from` or later: all a window that opens at `from` can hold (journey.ts `within` picks the window's own). */
export const stopsSince = async (from: number): Promise<HistoryStop[]> => (await db.stops.where('last').aboveOrEqual(from).toArray()).map(stopOf);

/** The last stop he was on that he had left before `at`, or undefined for none. */
export const lastStopBefore = async (at: number): Promise<HistoryStop | undefined> => {
  const row = await db.stops.where('last').below(at).last();
  return row && stopOf(row);
};
