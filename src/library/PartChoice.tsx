// src/library/PartChoice.tsx — "which part?": the question that follows choosing a Bible on Library > Bibles (the list's rows and the typed Resource ID, TypedBible.tsx). One button for each part
// the Bible can be set for (the catalogue's `parts`: bibleHolds, the Septuagint's too) and one for all the canon's parts it holds (allLabelFor: 'Both' or 'All three' where they are the whole list, their names where the Septuagint is among the buttons; none when it holds one, its own button doing it); a tap writes that part's Bible in Logos alone (setLogosBibleFor), or all three (setLogosBible). It is the
// same fact Settings > Study resources sets, so nothing here is kept apart.
import { LOGOS_PARTS, type LogosBibles, type LogosPart } from '../resources/logosBible';
import { oneTap } from '../ui/settle';
import { allLabelFor, canonPartsFor, partsFor, partsOf, setBibleFor } from './bibleParts';

const BUTTON = 'min-h-12 rounded-lg border border-line px-4 text-base font-medium';
/** The button of a part the Bible is already set for: filled and aria-pressed, so the line 'Set for NT' above it is not the only sign. */
const SET = 'min-h-12 rounded-lg border border-accent bg-accent px-4 text-base font-medium text-accent-fg';

export function PartChoice({ name, resourceId, bibles, onChosen }: { name: string; resourceId: string; bibles?: Partial<LogosBibles>; onChosen?: () => void }) {
  const choose = (part: LogosPart | 'all'): void => {
    void setBibleFor(part, resourceId).then(onChosen);
  };
  const parts = partsFor(resourceId);
  const all = allLabelFor(resourceId);
  const set = bibles === undefined ? [] : partsOf(resourceId, bibles);
  const allSet = canonPartsFor(resourceId).every((part) => set.includes(part));
  return (
    <div role="group" aria-label={`Set ${name} for`} className="flex flex-wrap gap-2">
      {LOGOS_PARTS.filter((p) => parts.includes(p.part)).map((p) => (
        <button key={p.part} type="button" aria-pressed={set.includes(p.part)} className={set.includes(p.part) ? SET : BUTTON} onClick={() => oneTap(`part-choice:${name}`, () => choose(p.part))}>
          {p.label}
        </button>
      ))}
      {all !== null ? (
        <button type="button" aria-pressed={allSet} className={allSet ? SET : BUTTON} onClick={() => oneTap(`part-choice:${name}`, () => choose('all'))}>
          {all}
        </button>
      ) : null}
    </div>
  );
}
