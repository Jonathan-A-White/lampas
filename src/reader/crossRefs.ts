// src/reader/crossRefs.ts — what the Reader knows of cross-references (mw-fnvjof.17.428): whether Settings > Reading > Cross-references is On, and whether the letters are shown (the Refs chip,
// src/reader/XrefChip.tsx). `shown` is true only while the setting is On and the chip has not hidden them: it is what the Reader passes down for the letters (the next story's).
import { crossRefsSetting, crossRefsShownSetting } from '../settings/definitions/crossRefs';
import { useSetting } from '../settings/store';

export interface CrossRefsState {
  /** the setting is On: the chip is in the row */
  on: boolean;
  /** the letters are on the page: the setting is On and the chip has not hidden them */
  shown: boolean;
}

export function useCrossRefs(): CrossRefsState {
  const setting = useSetting(crossRefsSetting);
  const kept = useSetting(crossRefsShownSetting);
  const on = setting === 'on';
  return { on, shown: on && kept !== 'hidden' };
}
