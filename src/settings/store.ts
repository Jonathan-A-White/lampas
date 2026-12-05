// src/settings/store.ts — reads and saves a setting declared once (src/settings/define.ts) in the settings store, and tells the bus. Saving
// is setSetting: the value is kept (as text, like every setting), then { kind: 'setting-changed', key, value } is published, once. The old
// getX/setX pairs of src/data/repositories/settings.ts are one-line wrappers over these for the settings declared so (docs/module-map.md R2).
import Dexie from 'dexie';
import { useLiveQuery } from 'dexie-react-hooks';
import type { SettingsStore } from 'pwa-kit/settings';
import { db } from '../data/db';
import { latestSetting, publish, subscribe } from '../events/bus';
import type { SettingDef, SettingValue } from './define';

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

/** The saved value; the default when nothing is saved or the saved value is not one the setting allows. */
export async function getSetting<T extends SettingValue>(def: SettingDef<T>): Promise<T> {
  if (def.store) return def.parse(await def.store.read());
  return def.parse((await settingRow(def.key))?.value);
}

/** Saves `value`, then publishes setting-changed. */
export async function setSetting<T extends SettingValue>(def: SettingDef<T>, value: T): Promise<void> {
  if (def.store) await def.store.write(String(value));
  else await db.settings.put({ key: def.key, value: String(value) });
  announceSetting(def, value);
}

/** The saved value, following every change (undefined until it has been read). */
export function useSetting<T extends SettingValue>(def: SettingDef<T>): T | undefined {
  return useLiveQuery(() => getSetting(def), [def]);
}

/** Tells the bus what the setting holds without saving it: for whoever loads a saved value at start and hands it on. */
export function announceSetting<T extends SettingValue>(def: SettingDef<T>, value: T): void {
  publish({ kind: 'setting-changed', key: def.key, value });
}

/** Calls `listener` with the value of each later setting-changed of this setting; returns the unsubscribe. */
export function onSetting<T extends SettingValue>(def: SettingDef<T>, listener: (value: T) => void): () => void {
  return subscribe('setting-changed', (event) => {
    if (event.key === def.key) listener(def.parse(event.value));
  });
}

/** The value the bus last told of this setting, or undefined when it has told none. */
export function toldSetting<T extends SettingValue>(def: SettingDef<T>): T | undefined {
  const event = latestSetting(def.key);
  return event ? def.parse(event.value) : undefined;
}

/** Lampas's settings store in the shape the kit's registry takes (entryOf, pwa-kit/settings): the same reads, saves and bus events as the functions above. */
export const settingsStore: SettingsStore = {
  get: getSetting,
  set: setSetting,
  subscribe: (listener) => subscribe('setting-changed', (event) => listener(event.key, String(event.value))),
  onSetting,
};
