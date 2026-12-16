// src/reader/XrefChip.tsx — the cross-references chip of the Reader's chips row (mw-fnvjof.17.428, docs/design/cross-references.md 'The setting, and the quick switch'), after the variants chip:
// a small raised a and 'Refs'. It is in the row only while Settings > Reading > Cross-references is On (src/ReaderChips.tsx). A tap hides the letters or shows them again (aria-pressed while they
// are shown; src/settings/crossRefs.ts toggleCrossRefsShown); a hold opens Settings at the section Cross-references (openSettingsSection), as a hold on the variants chip opens its sheet. It is hidden with the
// other chips while a chapter is read aloud. The letters themselves are the next story's.
import { toggleCrossRefsShown } from '../settings/crossRefs';
import { CHIP, CHIP_ACCENT, CHIP_PLAIN } from '../chipStyle';
import { openSettingsSection } from '../settings/link';
import { NO_SELECT, useLongPress } from '../ui/longPress';

export function XrefChip({ shown }: { shown: boolean }) {
  const press = useLongPress(() => void toggleCrossRefsShown(), () => openSettingsSection('crossRefs'));
  return (
    <button
      type="button"
      aria-pressed={shown}
      aria-label="Refs, cross-references"
      {...press}
      data-testid="xref-chip"
      className={`${CHIP} ${NO_SELECT} min-w-11 justify-center ${shown ? CHIP_ACCENT : `${CHIP_PLAIN} font-medium text-muted`}`}
    >
      {/* the raised a is a picture of a letter, drawn by the stylesheet: the chip's visible word is Refs, which its name starts with (WCAG 2.5.3, tests/e2e/accessibility.spec.ts) */}
      <span aria-hidden="true" className="relative -top-[0.35em] mr-0.5 text-[0.75em] before:content-['a']" />
      <span aria-hidden="true">Refs</span>
    </button>
  );
}
