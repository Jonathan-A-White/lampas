// Cross-references (Settings > Reading > Cross-references, mw-fnvjof.17.428; docs/design/cross-references.md 'The setting, and the quick switch'): whether Lampas has small letters
// where other passages bear on a phrase at all. While it is On the Reader's chips row has the 'Refs' chip (src/reader/XrefChip.tsx), which hides and shows the letters: that second value,
// `crossRefsShown`, is kept out of the registry as Hand is (it is flipped in place, and the tutor is told the setting, not the chip). Turning the setting On always shows the letters
// (src/settings/crossRefs.ts setCrossRefs), whatever the chip was left at. PROVISIONAL: the Governor confirms where it sits.
import { defineSetting } from '../define';

export type CrossRefs = 'off' | 'on';

export const crossRefsSetting = defineSetting<CrossRefs>({
  order: 495,
  slot: 305,
  key: 'crossRefs',
  default: 'off',
  allowed: {
    kind: 'choice',
    values: [
      { value: 'off', label: 'Off' },
      { value: 'on', label: 'On' },
    ],
  },
  section: 'crossRefs',
  label: 'Cross-references',
  hint: 'Small letters where other passages bear on a phrase.',
  help: 'On puts small letters before the phrases other passages bear on, and a **Refs** chip in the Reader’s row of chips. A tap on a letter opens its passages; the chip hides the letters, and shows them again.',
});

export type CrossRefsShown = 'shown' | 'hidden';

/** Whether the letters are on the page now (the Refs chip): shown until he hides them. Kept out of the registry and DEFINITIONS like Hand (src/settings/hand.ts). */
export const crossRefsShownSetting = defineSetting<CrossRefsShown>({
  outside: 'kept out like Hand (src/settings/hand.ts): the chip flips it in place; the setting Cross-references is what the tutor is told',
  key: 'crossRefsShown',
  default: 'shown',
  allowed: {
    kind: 'choice',
    values: [
      { value: 'shown', label: 'Shown' },
      { value: 'hidden', label: 'Hidden' },
    ],
  },
  section: 'crossRefs',
  label: 'Cross-reference letters',
  hint: 'Whether the letters are on the page now.',
});
