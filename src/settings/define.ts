// src/settings/define.ts — a setting declared once (docs/module-map.md R2): its key, default, the values it allows and how a saved value
// is read back, and where it sits on the Settings screen (section, name, hint, help, what it depends on). The declaration itself, its checks and
// its types are @pwa-kit/settings' (pwa-kit/settings); this file is Lampas's section ids and the one field the kit does not know, `store`.
// src/settings/store.ts reads and saves it and tells the bus; src/settings/registry.ts and src/settings/rows.ts make its entry and its row from it.
// A setting declared so is one file in src/settings/definitions/, gathered by glob (src/settings/gather.ts): no list to edit (mw-6ww.175.105).
import { defineSetting as declareSetting, type SettingDef as KitSettingDef, type SettingSpec as KitSettingSpec, type SettingValue } from 'pwa-kit/settings';

export type { Allowed, Dependency, SettingValue } from 'pwa-kit/settings';

/** The sections of the Settings screen, in the order it draws them (src/settings/rows.ts SECTIONS has their titles). */
export type SectionId =
  | 'dial'
  | 'appearance'
  | 'layout'
  | 'reading'
  | 'headings'
  | 'immersive'
  | 'weave'
  | 'variants'
  | 'crossRefs'
  | 'newWords'
  | 'paradigms'
  | 'goal'
  | 'approach'
  | 'handwriting'
  | 'keyboards'
  | 'readAloud'
  | 'readTutor'
  | 'talk'
  | 'hebrew'
  | 'voices'
  | 'speed'
  | 'pronunciation'
  | 'resources'
  | 'maps'
  | 'themes'
  | 'sermons'
  | 'daily'
  | 'devotionalSources'
  | 'tips'
  | 'developer'
  | 'aboutYou'
  | 'memory'
  | 'studyWay'
  | 'tutorHistory'
  | 'more'
  | 'tools';

/** The pages of Settings (the groups of its home), in the order the home lists them (src/settings/rows.ts GROUPS has their titles). */
export type GroupId = 'reading' | 'greek' | 'tutor' | 'listening' | 'daily' | 'study' | 'account' | 'developer';

export interface SettingStore {
  /** the page (group) its section is on: a setting in a section no group holds yet names it, and the section's `sectionTitle` (mw-6ww.175.107); for a section already on a page it may be left out, and says the same if given */
  page?: GroupId;
  /** the title (and `sectionHint`, a line under it) of a section this setting brings with it: read only when no group holds the section yet; the section comes after those listed in rows.ts SECTIONS, on its `page` */
  sectionTitle?: string;
  sectionHint?: string;
  /** the setting sets how the tutor works (the AI): with no licence its row is drawn off and greyed, with 'Needs a licence' (mw-8m9dyu.3) */
  ai?: boolean;
  /** where it sits in DEFINITIONS (src/settings/definitions/index.ts): lowest first, then by key; a new setting leaves it out and comes last */
  order?: number;
  /** where its registry entry sits in SETTINGS (the order the tutor is told them in): lowest first, then by key; a new setting leaves it out and comes last. A setting whose entry is made by hand in src/settings/entries/ has no slot, that entry has it */
  slot?: number;
  /** the reason a setting declared here is kept out of DEFINITIONS and SETTINGS (a row of its own in rows.ts, as Hand is) */
  outside?: string;
  /** where the value is kept when it is not a row of the settings store (the devotional draw is on his shelf, src/data/repositories/library.ts): read gives the text, write keeps it */
  store?: { read(): Promise<string>; write(value: string): Promise<void> };
}

export type SettingDef<T extends SettingValue> = KitSettingDef<T, SectionId> & SettingStore;

/** A definition as it is written: a choice may leave out `parse` (the saved value when it is one of the choices, else the default). */
export type SettingSpec<T extends SettingValue> = KitSettingSpec<T, SectionId> & SettingStore;

/** Declares a setting (the kit's defineSetting, over Lampas's sections): it throws at start-up for a declaration that cannot work. `store` is kept as written. */
export const defineSetting = <T extends SettingValue>(spec: SettingSpec<T>): SettingDef<T> => declareSetting<T, SectionId>(spec) as SettingDef<T>;
