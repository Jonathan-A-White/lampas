// src/xrefs/XrefSheet.tsx — the list of a verse's cross-references (mw-fnvjof.17.430; docs/design/cross-references.md 'The list', 'The peek', 'Too many'): a bottom sheet with all the verse's groups through
// PeekList (src/kit/peek/), one open at a time, its passages as chips. A chip is a ReferenceLink, so a tap opens the reference card over the list; Back closes the card first, then the list. It is drawn by
// the Reader for a letter that was tapped (which group is open is the Reader's state, so the filled letter and the wash follow) and by the Verse view for its door (src/xrefs/XrefDoor.tsx).
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { DialogAskTutor } from '../AskTutor';
import { useAiAllowed } from '../gate/licenceContext';
import { useDoorRoom } from '../tutor/doorRoom';
import { useSheetTalk } from '../tutor/sheetTalk';
import { createPortal } from 'react-dom';
import type { Verse } from '../data/chapter';
import { PeekList, type PeekGroup } from '../kit/peek/PeekList';
import { ReferenceLink } from '../markdown/ReferenceCard';
import { verseNumbersSetting } from '../settings/definitions/verseNumbers';
import { useSetting } from '../settings/store';
import { focusOnMount } from '../ui/focus';
import { sheetsAbove, useSheetBack } from '../ui/sheetBack';
import { useSheetDrag } from '../ui/sheetDrag';
import { answeredVerses, lettersOf } from './letters';
import type { XrefGroup, XrefPassage } from './load';
import { passageCard, printPassage, verseReference } from './print';

export const XREF_CREDIT = 'Treasury of Scripture Knowledge · CrossReferences.org';

/** A passage of a group, with its place in the group (two groups' passages, or one group's twice, can name the same verses). */
interface Item {
  at: number;
  passage: XrefPassage;
}

const keyOf = (item: Item): string => String(item.at);

const CHIP = 'inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-line px-3 text-base font-medium text-accent active:bg-line';

export interface XrefSheetProps {
  /** the chapter's book and number, Lampas's */
  book: string;
  chapter: number;
  verse: Verse;
  /** the verse's groups, in the book file's order (src/xrefs/letters.ts groupsOf, septuagintGroups) */
  groups: readonly XrefGroup[];
  septuagint?: boolean;
  /** the text the letters stand in: Greek and Hebrew place them by their words */
  greek?: boolean;
  /** the place in `groups` of the group that is open */
  open: number;
  onOpen: (group: number) => void;
  onClose: () => void;
}

function Sheet({ book, chapter, verse, groups, septuagint, greek, open, onOpen, onClose }: XrefSheetProps) {
  const numbering = useSetting(verseNumbersSetting) ?? verseNumbersSetting.default;
  const { drag, handle } = useSheetDrag(onClose);
  // the floating ? is over the list while the AI is allowed: the chips end where it begins (src/tutor/doorRoom.ts)
  const ai = useAiAllowed();
  const room = useDoorRoom();
  const level = useSheetBack(onClose);
  // Escape is the card's while a card is open over the list
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && sheetsAbove(level()) === 0) onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [level, onClose]);

  // a Septuagint verse is named by the first Lampas verse it answers
  const place = (septuagint ? answeredVerses(verse)[0] : undefined) ?? { book, chapter, verse: verse.n };
  const reference = verseReference(place.book, place.chapter, place.verse, septuagint ? 'christian' : numbering);
  // the floating ? asks about the list, in a Talk drawn inside this layer so it stands in front of it (src/tutor/door.ts)
  const phrase = groups[open]?.p;
  const ask = useSheetTalk({
    name: 'Cross-references',
    facts: [{ label: 'Verse', value: reference }, phrase ? { label: 'Phrase', value: phrase } : null],
    suggestions: [`How do these passages bear on ${reference}?`],
  });
  const peek = useMemo<PeekGroup<Item>[]>(() => {
    const letters = lettersOf(verse, groups, greek ? 'greek' : 'english', { septuagint });
    return groups.map((group, i) => {
      const items = group.r.map((passage, at) => ({ at, passage }));
      return {
        key: String(i),
        mark: letters.find((l) => l.groups.includes(i))?.letter,
        label: group.p ? `“${group.p}”` : 'The whole verse',
        items,
        folded: group.more ? items.filter((item) => group.more?.includes(item.at)) : undefined,
      };
    });
  }, [verse, groups, greek, septuagint]);
  const renderItem = useCallback(
    (item: Item) => {
      const card = passageCard(item.passage);
      return (
        <ReferenceLink written={card.heading} found={card} onLeave={onClose} className={CHIP} data={{ 'data-xref-ref': card.heading }}>
          {printPassage(item.passage, numbering)}
        </ReferenceLink>
      );
    },
    [numbering, onClose],
  );

  // the group that opens is brought into the list's box, its header first
  const list = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const box = list.current;
    const group = box?.querySelector<HTMLElement>(`[data-peek-group="${open}"]`);
    if (!box || !group) return;
    const inBox = box.getBoundingClientRect();
    const at = group.getBoundingClientRect();
    if (at.top < inBox.top) box.scrollTop -= inBox.top - at.top;
    else if (at.bottom > inBox.bottom) box.scrollTop += Math.min(at.bottom - inBox.bottom, at.top - inBox.top);
  }, [open]);

  const openKey = useCallback((key: string) => onOpen(Number(key)), [onOpen]);
  return (
    <div className="fixed inset-0 z-30 flex flex-col justify-end">
      {/* lighter than other sheets' backdrop: the washed phrase above the list is read with it */}
      <div data-testid="sheet-backdrop" aria-hidden="true" onClick={onClose} className="lp-fade-in absolute inset-0 bg-black/20" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Cross-references for ${reference}`}
        data-xref-sheet
        style={{ transform: drag ? `translateY(${drag}px)` : undefined }}
        className="lp-sheet-in relative flex [--lp-panel-max:60dvh] flex-col rounded-t-2xl border-t border-line bg-surface px-4 pb-[calc(0.5rem+var(--lp-bar-inset))] shadow-lg"
      >
        <div data-testid="sheet-handle" {...handle} className="flex touch-none flex-col items-center pt-2">
          <span aria-hidden="true" className="h-1.5 w-10 rounded-full bg-line" />
          <div className="flex min-h-12 w-full items-center gap-2">
            <h2 className="min-w-0 flex-1 title-wrap text-xl font-semibold">{reference}</h2>
            <button type="button" ref={focusOnMount} onClick={onClose} className="min-h-11 min-w-11 shrink-0 rounded-lg px-3 text-base font-medium text-accent">
              Close
            </button>
          </div>
        </div>
        <div ref={list} data-xref-list className={`min-h-0 flex-1 overflow-y-auto overscroll-contain ${ai ? room : ''}`}>
          <PeekList groups={peek} open={String(open)} onOpen={openKey} keyOf={keyOf} renderItem={renderItem} />
        </div>
        <p data-xref-credit className="shrink-0 border-t border-line pt-2 text-sm text-muted">
          {XREF_CREDIT}
        </p>
      </div>
      <DialogAskTutor {...ask} />
    </div>
  );
}

/** The list, drawn over everything. */
export function XrefSheet(props: XrefSheetProps) {
  return createPortal(<Sheet {...props} />, document.body);
}
