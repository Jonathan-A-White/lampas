// src/settings/store.ts — reads and saves a setting declared once (src/settings/define.ts) in the settings store, and tells the bus. Saving
// is setSetting: the value is kept (as text, like every setting), then { kind: 'setting-changed', key, value } is published, once. The old
// getX/setX pairs of src/data/repositories/settings.ts are one-line wrappers over these for the settings declared so (docs/module-map.md R2).
import { useLiveQuery } from 'dexie-react-hooks';
import type { SettingsStore } from 'pwa-kit/settings';
import { db } from '../data/db';
import { readTogether, settingRow, settingRows } from '../data/settingsCopy';
import { without } from '../data/without';
import { latestSetting, publish, subscribe } from '../events/bus';
import type { SettingDef, SettingValue } from './define';

// readTogether, settingRow and settingRows live in src/data/settingsCopy.ts (the repositories read the settings table through them too, and the data layer may not import this file);
// they are re-exported here, where the settings code has always found them.
export { readTogether, settingRow, settingRows };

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

/**
 * The saved value, following every change (undefined until it has been read). A read that fails gives the default, not a screen taken down (mw-fi2wq9i.87), and not
 * undefined, which would keep a screen waiting for ever. getSetting itself goes on rejecting, for a caller that saves or acts on what it read.
 */
export function useSetting<T extends SettingValue>(def: SettingDef<T>): T | undefined {
  return useLiveQuery(async () => (await without(`the setting ${def.key}`, () => getSetting(def))) ?? def.parse(undefined), [def]);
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
