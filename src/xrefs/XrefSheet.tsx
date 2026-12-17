// src/xrefs/XrefSheet.tsx — the list of a verse's cross-references (mw-fnvjof.17.430; docs/design/cross-references.md 'The list', 'The peek', 'Too many'): a bottom sheet named 'Cross-references for Ezra 3:11',
// headed by the verse, with all the verse's groups in the verse's order through PeekList (src/kit/peek). The tapped group is open: its phrase in full, then its passages as chips that wrap, in the source's
// order; the others are one line each (letter, phrase cut short, how many). A tap on another opens it and closes the one that was open; `open` is kept by the Reader, which fills the letter and washes the phrase
// with it. A chip is a ReferenceLink (src/markdown/ReferenceCard.tsx): a tap opens the card every reference in Lampas opens, over the sheet, and Back or Close closes the card and leaves the sheet. A group over 12
// passages ends with '+ <n> more', which shows the rest in place (the build's `more` says which stand behind it, public/xrefs). The sheet is at most six tenths of the screen's height and its list scrolls inside
// it; its foot gives the credit. Close, Back, Escape, a drag down on its handle and a tap outside close it (src/ui/sheetBack.ts, src/ui/sheetDrag.ts). The Reader moves its text to keep the tapped phrase in sight
// above the sheet, from the height the sheet reports (`onHeight`). A chip's card is told the verse and the open group's phrase (`from`), so its ? offers 'How does Psalm 106:1 bear on Ezra 3:11?' (mw-fnvjof.17.433). The sheet's backdrop is clear, not dimmed, so the washed phrase stays as it reads.
// 'Open ›' on a chip's card closes the card and the sheet and opens the Reader on the passage (mw-fnvjof.17.431): the sheet's entry is left beneath, marked, and the Back that comes to it opens the
// sheet again (src/ui/sheetBack.ts leaveSheetToReturn) with what `onLeave` gives, the Reader's way to draw it again on the same group at the list's scroll (`listTop`; src/xrefs/trail.ts).
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { PeekList, type PeekGroup } from '../kit/peek/PeekList';
import { ReferenceLink } from '../markdown/ReferenceCard';
import { referenceUrl } from '../nav/links';
import type { VerseNumbers } from '../settings/definitions/verseNumbers';
import { useNoDoor } from '../tutor/door';
import { leaveSheetToReturn, useSheetBack } from '../ui/sheetBack';
import { useEscapeToClose, useSheetDrag } from '../ui/sheetDrag';
import type { XrefGroup, XrefPassage } from './load';
import { passageCard, passageKey, passageName } from './print';
import { XREF_RETURN_MS } from './trail';

/** The credit of the data, at the sheet's foot (ATTRIBUTION.md names its licence). */
export const XREF_CREDIT = 'Treasury of Scripture Knowledge · CrossReferences.org';
/** The site the credit names, and where its name links (mw-fnvjof.17.459). */
const XREF_CREDIT_SITE = 'CrossReferences.org';
const XREF_CREDIT_HOME = 'https://crossreferences.org';
/** What a group with no phrase of the verse's is called. */
const WHOLE_VERSE = 'The verse as a whole';

const CHIP = 'inline-flex min-h-11 items-center rounded-lg border border-line bg-surface px-3 text-base font-medium text-accent active:bg-line';

/** The passages of a group: those before the fold, the folded ones (the build's `more`: places in `r`) and the whole in the source's order. */
function peekOf(group: XrefGroup, index: number): PeekGroup<XrefPassage> {
  const behind = new Set(group.more ?? []);
  return {
    key: String(index),
    label: group.p ?? WHOLE_VERSE,
    items: group.r.filter((_, i) => !behind.has(i)),
    ...(behind.size ? { folded: group.r.filter((_, i) => behind.has(i)), whole: group.r } : {}),
  };
}

/** A group's header: the letter as the text draws it (filled while the group is open), then its phrase (whole while open, cut short with its count while closed). */
function Header({ letter, phrase, count, open }: { letter: string; phrase: string; count: number; open: boolean }) {
  return (
    <span data-xref-group={letter} className="flex min-w-0 flex-1 items-start gap-2 text-base">
      <span aria-hidden="true" className={`mt-0.5 inline-flex h-7 min-w-7 shrink-0 items-center justify-center rounded-md px-1 font-sans text-sm font-semibold ${open ? 'bg-accent text-accent-fg' : 'text-accent'}`}>
        {letter}
      </span>
      <span data-xref-phrase="" className={`min-w-0 flex-1 self-center ${open ? 'font-medium text-fg' : 'truncate text-muted'}`}>
        {`“${phrase}”`}
      </span>
      {open ? null : (
        <span data-xref-count="" className="shrink-0 self-center text-sm text-muted">
          {count}
          <span className="sr-only"> passages</span>
        </span>
      )}
    </span>
  );
}

export function XrefSheet({ heading, groups, letters, open, onOpen, onClose, numbering, onHeight, onLeave, listTop }: {
  /** the verse as the Reader names it: 'Ezra 3:11' */
  heading: string;
  /** the verse's groups, in the book file's order */
  groups: readonly XrefGroup[];
  /** the letter the text gives each group (src/xrefs/letters.ts lettersOf); the groups of the verse's one letter share it */
  letters: readonly string[];
  /** the place in `groups` of the group that is open */
  open: number;
  onOpen: (group: number) => void;
  onClose: () => void;
  /** Settings > Reading > Verse numbers: how a chip numbers a passage */
  numbering?: VerseNumbers;
  /** the sheet's height now, in px, and 0 when it goes: the Reader keeps the tapped phrase above it */
  onHeight?: (height: number) => void;
  /** 'Open ›' on a chip's card is leaving for the passage, the list scrolled to `top`: what opens the sheet again when Back comes to its entry, or nothing to let it go */
  onLeave?: (top: number) => (() => void) | undefined;
  /** where the list was scrolled when it was left, for the list opened again by Back */
  listTop?: number;
}) {
  const { drag, handle } = useSheetDrag(onClose);
  useEscapeToClose(onClose);
  const level = useSheetBack(onClose);
  const list = useRef<HTMLDivElement>(null);
  const leave = (): void => {
    const reopen = onLeave?.(list.current?.scrollTop ?? 0);
    if (reopen) leaveSheetToReturn(reopen, level(), XREF_RETURN_MS);
    onClose();
  };
  const firstTop = useRef(listTop);
  useLayoutEffect(() => {
    if (list.current && firstTop.current) list.current.scrollTop = firstTop.current;
  }, []);
  // the floating ? is put away while the list is up: it asks about the screen under a sheet it cannot reach, and it would stand over the chips (src/tutor/door.ts, tests/unit/door-guard.test.ts); a chip's card has its own
  useNoDoor();
  const peeks = useMemo(() => groups.map(peekOf), [groups]);
  const box = useRef<HTMLDivElement>(null);
  const tell = useRef(onHeight);
  useEffect(() => {
    tell.current = onHeight;
  });
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const report = (): void => tell.current?.(el.getBoundingClientRect().height);
    report();
    const watch = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(report);
    watch?.observe(el);
    return () => {
      watch?.disconnect();
      tell.current?.(0);
    };
  }, []);
  return createPortal(
    <div data-xref-layer="" className="fixed inset-0 z-30 flex flex-col justify-end">
      {/* clear, not dimmed: the phrase stays washed above the sheet; a tap on it is a tap outside */}
      <div data-testid="sheet-backdrop" aria-hidden="true" onClick={onClose} className="absolute inset-0" />
      <div
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-label={`Cross-references for ${heading}`}
        data-xref-sheet=""
        style={{ transform: drag ? `translateY(${drag}px)` : undefined }}
        className="lp-sheet-in relative flex [--lp-panel-max:60dvh] flex-col rounded-t-2xl border-t border-line bg-surface px-4 pb-[calc(0.5rem+var(--lp-bar-inset))] shadow-lg"
      >
        <div data-testid="sheet-handle" {...handle} className="flex touch-none flex-col items-center pt-2">
          <span aria-hidden="true" className="h-1.5 w-10 rounded-full bg-line" />
          <div className="flex min-h-12 w-full items-center gap-2">
            <h2 className="min-w-0 flex-1 title-wrap text-xl font-semibold">{heading}</h2>
            <button type="button" onClick={onClose} className="min-h-11 min-w-11 shrink-0 rounded-lg px-3 text-base font-medium text-accent">
              Close
            </button>
          </div>
        </div>
        <div ref={list} data-xref-list="" className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <PeekList
            groups={peeks}
            open={String(open)}
            onOpen={(key) => onOpen(Number(key))}
            keyOf={(p) => passageKey(p)}
            renderHeader={(peek, isOpen) => {
              const i = Number(peek.key);
              return <Header letter={letters[i] ?? ''} phrase={groups[i]?.p ?? WHOLE_VERSE} count={groups[i]?.r.length ?? 0} open={isOpen} />;
            }}
            renderItem={(passage) => {
              const card = passageCard(passage);
              const name = passageName(passage, numbering);
              if (!card) return <span className={CHIP}>{name}</span>;
              return (
                <ReferenceLink written={card.heading} found={card} from={{ verse: heading, phrase: groups[open]?.p }} onLeave={leave} href={card.held ? referenceUrl(card.held.book, card.held.chapter, card.held.first) : undefined} className={CHIP} data={{ 'data-xref-chip': name }}>
                  {name}
                </ReferenceLink>
              );
            }}
            moreLabel={(n) => `+ ${n} more`}
          />
        </div>
        <p data-xref-credit="" className="pt-2 text-sm text-muted">
          {XREF_CREDIT.slice(0, XREF_CREDIT.lastIndexOf(XREF_CREDIT_SITE))}
          <a href={XREF_CREDIT_HOME} target="_blank" rel="noopener noreferrer" className="text-accent underline underline-offset-4">
            {XREF_CREDIT_SITE}
          </a>
        </p>
      </div>
    </div>,
    document.body,
  );
}
