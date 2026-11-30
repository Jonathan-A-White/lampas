// src/reader/VariantFilterSheet.tsx — the small sheet a long press on the Reader's variants chip opens (mw-9ji6ek0.5, src/reader/VariantChip.tsx): the two filters of
// Settings > Reading > Variants, which variants (Those that change the English | All; choosing one turns Variants on), whose readings count (Witnesses), each
// written to its setting at once, and Read as (the reading set in force, src/reader/ReadingSetSheet.tsx), and a link to the Variants row of Settings. Done, Back, Escape, a swipe down or a tap outside close it.
import { createPortal } from 'react-dom';
import { variantsSetting, variantWitnessesSetting } from '../settings/definitions/variants';
import { ChipRow } from '../settings/controls/SettingRow';
import { openSetting } from '../settings/link';
import { useSetting } from '../settings/store';
import { focusOnMount } from '../ui/focus';
import { DialogAskTutor } from '../AskTutor';
import { useSheetTalk } from '../tutor/sheetTalk';
import { useSheetBack } from '../ui/sheetBack';
import { useEscapeToClose, useSheetDrag } from '../ui/sheetDrag';
import { ReadAs } from './ReadingSetSheet';

/** Labels of the setting's own choices, so the sheet says what Settings says. */
const labelsOf = (def: typeof variantsSetting | typeof variantWitnessesSetting, values: readonly string[]): [string, string][] =>
  def.allowed.kind === 'choice' ? def.allowed.values.filter((v) => values.includes(v.value)).map((v) => [v.value, v.label]) : [];

/** The label the setting's own choices give `value`, else the value as it is. */
const labelOf = (def: typeof variantsSetting | typeof variantWitnessesSetting, value: string): string =>
  (def.allowed.kind === 'choice' ? def.allowed.values.find((v) => v.value === value)?.label : undefined) ?? value;

/** How long the link waits for the sheet's own Back entry to be taken off before it opens Settings (jsdom and a phone both answer well within it). */
const LEAVE_WAIT_MS = 400;

function Sheet({ onClose, variants, witnesses }: { onClose: () => void; variants: string; witnesses: string }) {
  const { drag, handle } = useSheetDrag(onClose);
  useEscapeToClose(onClose);
  useSheetBack(onClose);
  // z-30, above the Talk sheet (z-10): the ? asks about the two filters as they stand now, in a Talk drawn inside this layer so it stands in front (mw-5r3p30.1124)
  const ask = useSheetTalk({
    name: 'Variants',
    facts: [
      { label: 'Variants shown', value: labelOf(variantsSetting, variants) },
      { label: 'Witnesses', value: labelOf(variantWitnessesSetting, witnesses) },
    ],
    suggestions: ['What is the difference between the two filters?', 'Which witnesses should I count?'],
  });
  // the sheet's history entry is taken off as it closes (src/ui/sheetBack.ts): Settings opens once that Back has landed, so it is not undone by it
  const toSettings = () => {
    let gone = false;
    const go = () => {
      if (gone) return;
      gone = true;
      window.removeEventListener('popstate', go);
      openSetting(variantsSetting.key);
    };
    window.addEventListener('popstate', go);
    setTimeout(go, LEAVE_WAIT_MS);
    onClose();
  };
  return (
    <div className="fixed inset-0 z-30 flex flex-col justify-end">
      <div data-testid="sheet-backdrop" aria-hidden="true" onClick={onClose} className="lp-fade-in absolute inset-0 bg-black/60" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Variants"
        style={{ transform: drag ? `translateY(${drag}px)` : undefined }}
        className="lp-sheet-in relative max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-t-2xl border-t border-line bg-surface px-4 pb-[calc(1rem+var(--lp-bar-inset))]"
      >
        <div data-testid="sheet-handle" {...handle} className="flex touch-none flex-col items-center pt-2">
          <span aria-hidden="true" className="h-1.5 w-10 rounded-full bg-line" />
          <div className="flex min-h-12 w-full items-center gap-2">
            <h2 className="min-w-0 flex-1 text-xl font-semibold">Variants</h2>
            <button type="button" ref={focusOnMount} onClick={onClose} className="min-h-11 min-w-11 shrink-0 rounded-lg px-3 text-base font-medium text-accent">
              Done
            </button>
          </div>
        </div>
        <p className="pb-2 text-base text-muted">Which places where the manuscripts differ the Reader marks.</p>
        <div className="pb-3">
          <ChipRow name="Variants" current={variants} options={labelsOf(variantsSetting, ['english', 'all'])} settingKey="variants" />
        </div>
        <h3 className="pb-1 text-base font-medium">Witnesses</h3>
        <div className="pb-3">
          <ChipRow name="Witnesses" current={witnesses} options={labelsOf(variantWitnessesSetting, ['byz', 'na', 'ecm'])} settingKey="variantWitnesses" />
        </div>
        <h3 className="pb-1 text-base font-medium">Read as</h3>
        <div className="pb-3">
          <ReadAs />
        </div>
        <button type="button" onClick={toSettings} className="flex min-h-12 w-full items-center rounded-xl px-1 text-left text-lg font-medium text-accent">
          Variants in Settings
        </button>
      </div>
      <DialogAskTutor {...ask} />
    </div>
  );
}

/** The sheet, drawn over everything (the chip that opens it is in the Reader's header, which slides). It is drawn once both filters are read, so it never shows a filter as off for a moment that is on. */
export function VariantFilterSheet(props: { onClose: () => void }) {
  const variants = useSetting(variantsSetting);
  const witnesses = useSetting(variantWitnessesSetting);
  if (variants === undefined || witnesses === undefined) return null;
  return createPortal(<Sheet {...props} variants={variants} witnesses={witnesses} />, document.body);
}
