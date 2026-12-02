// src/copy/useCopyFormat.ts — the three rows of Settings > Reading > When you copy as one CopyFormat (src/copy/format.ts), following every change;
// undefined until they have been read. Used by the Verse view's Copy and Share and by the settings preview.
import { useMemo } from 'react';
import { verseNumbersSetting } from '../settings/definitions/verseNumbers';
import { copyLinkSetting, copyNumbersSetting, copyReferenceSetting } from '../settings/definitions/copyFormat';
import { useSetting } from '../settings/store';
import type { CopyFormat } from './format';

export function useCopyFormat(): CopyFormat | undefined {
  const reference = useSetting(copyReferenceSetting);
  const numbers = useSetting(copyNumbersSetting);
  const link = useSetting(copyLinkSetting);
  const numbering = useSetting(verseNumbersSetting);
  // Verse numbers: Jewish names an Old Testament verse by its Hebrew number (mw-fnvjof.17.375); Christian leaves the format as it was
  return useMemo(() => (reference && numbers && link ? { reference, numbers, link, ...(numbering === 'jewish' ? { numbering } : {}) } : undefined), [reference, numbers, link, numbering]);
}
