// src/data/settingsCopy.ts — one read of the settings table for a whole run (mw-qtu3zvz.296, .298). It is here, in the data layer, and not in src/settings/store.ts, because the repositories
// (study resources, the shelf's old keys) read the table through it and the data layer may not import the settings code; store.ts re-exports it.
import Dexie from 'dexie';
import { db } from './db';

// While readTogether runs, a setting is read from one copy of the settings table, taken once, instead of a db.settings.get each (mw-qtu3zvz.296). The copy belongs to the run's own Dexie
// zone (what Dexie keeps for an async chain, as it does a transaction), not to the module: a live query that runs meanwhile (useSetting) still reads the table itself, which is how Dexie
// sees that it depends on it and runs it again when a row changes.
interface Copy {
  rows?: Promise<Map<string, unknown>>;
}
interface Zone {
  together?: Copy;
}
// Dexie's types leave its zone API out
const zones = Dexie.Promise as unknown as { PSD: Zone; newPSD<R>(run: () => R): R };
const zone = (): Zone => zones.PSD;
const copies = new Set<Copy>();

// Any write to the table ends every copy, whoever makes it (a repository's own db.settings.put too), so a read after a write never sees the table as it was before.
const forget = () => {
  for (const copy of copies) copy.rows = undefined;
};
db.settings.hook('creating', forget);
db.settings.hook('updating', forget);
db.settings.hook('deleting', forget);

/** Runs `read`, whose getSetting calls (and those of what it calls) all take their value from one read of the settings table: Settings has about 150 to make (the tutor's request, the screen's
 *  dependencies). A row written meanwhile ends the copy, so a read after it asks the store again. */
export function readTogether<T>(read: () => Promise<T>): Promise<T> {
  if (zone().together) return read();
  const copy: Copy = {};
  copies.add(copy);
  return zones.newPSD(() => {
    zone().together = copy;
    copy.rows = db.settings.toArray().then((rows) => new Map<string, unknown>(rows.map((r) => [r.key, r.value])));
    return Promise.resolve(read()).finally(() => copies.delete(copy));
  });
}

/** One row of the settings table, from the copy readTogether holds for this run when it holds one, else from the store: what a getter that is no declared setting calls instead of db.settings.get. */
export async function settingRow(key: string): Promise<{ key: string; value: unknown } | undefined> {
  const rows = zone().together?.rows;
  if (!rows) return db.settings.get(key);
  const value = (await rows).get(key);
  return value === undefined ? undefined : { key, value };
}

/** Every row of the settings table, in key order: from the copy readTogether holds for this run when it holds one, else one read of the store. What a getter that wants the whole table calls instead of db.settings.toArray. */
export async function settingRows(): Promise<{ key: string; value: unknown }[]> {
  const rows = zone().together?.rows;
  if (!rows) return db.settings.toArray();
  return [...(await rows)].map(([key, value]) => ({ key, value }));
}
