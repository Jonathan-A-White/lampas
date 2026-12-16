// src/settings/crossRefs.ts — what changes the two values of cross-references (mw-fnvjof.17.428, src/settings/definitions/crossRefs.ts): Settings' Cross-references row and the Reader's Refs chip
// (src/reader/XrefChip.tsx). The functions are here, not in src/data/repositories/settings.ts: the data layer may not import a definition (eslint-rules/layers.js).
import { crossRefsSetting, crossRefsShownSetting, type CrossRefs } from './definitions/crossRefs';
import { getSetting, setSetting } from './store';

/** Saves Cross-references (Settings > Reading). Turning it On always shows the letters, whatever the Reader's Refs chip was left at. */
export async function setCrossRefs(value: CrossRefs): Promise<void> {
  if (value === 'on') await setSetting(crossRefsShownSetting, 'shown');
  await setSetting(crossRefsSetting, value);
}

/** The Reader's Refs chip: hides the letters while they show, shows them again when they are hidden. Kept as it was left, so a reload brings it back. */
export async function toggleCrossRefsShown(): Promise<void> {
  const now = await getSetting(crossRefsShownSetting);
  await setSetting(crossRefsShownSetting, now === 'shown' ? 'hidden' : 'shown');
}
