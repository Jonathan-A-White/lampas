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

/** Changes what is kept, in one transaction (mw-fi2wq9i.12: a delete, a file brought in): `change` is given every stop and gives back those to keep. A stop it leaves as the same object is not written
 * again, and one it leaves out is deleted. `change` must be synchronous. */
export async function rewriteStops(change: (stops: HistoryStop[]) => HistoryStop[]): Promise<void> {
  await db.transaction('rw', db.stops, async () => {
    const before = (await db.stops.toArray()).map(stopOf);
    const after = change(before);
    const stays = new Set(after.map((s) => s.id));
    const same = new Set(before);
    await db.stops.bulkDelete(before.flatMap((s) => (stays.has(s.id) ? [] : [s.id])));
    await db.stops.bulkPut(after.filter((s) => !same.has(s)).map(rowOf));
  });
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
