// src/ReaderChips.tsx — the Reader's one slim row under the header (mw-5r3p30.119): Today, Goal, Tip and New words as compact chips, so the reading
// text starts high. The row is one line, 40 px, and scrolls sideways if the chips outgrow the phone; a chip with nothing to show is not drawn. Each chip does what its strip did and keeps the strip's text as its accessible name.
// The Today chip (src/today/TodayChip.tsx, mw-1fwagb.6) replaced the Due and Plan chips: 'Today · 2 of 6' with Tick boxes On, 'Today' with them Off, and a tap opens Today, where Review and
// the reading plan's chapter now are. It is drawn while any Daily piece is On (all are to start), so the row is there then; with every piece Off it has no chip, and a reader with no Greek activity
// has no Goal or Tip chip beside it (the 'New' words chip is the chapter's own and was always drawn).
// The variants chip of a chapter that has variants ('⁑ 3', src/reader/VariantChip.tsx, mw-9ji6ek0.5) follows the chips, so it stays in view where the row scrolls.
// The cross-references chip ('ᵃ Refs', src/reader/XrefChip.tsx, mw-fnvjof.17.428) follows the variants chip while Settings > Cross-references is On; it hides and shows the letters.
// The chip back to a verse left for a cross-reference ('‹ Ezra 3:11', src/kit/peek/react.tsx TrailChip, mw-fnvjof.17.431) is the row's first while such a verse is behind him; it is the Reader's to draw (`back`).
// The count of words woven into Greek ('<n> words in Greek', a status, not a control) sits at the row's right end. A chapter being read aloud
// hides the chips (the variants and Refs chips too), as it hid the strips; the count stays.
import type { ReactNode } from 'react';
import type { SourceLanguage } from './data/chapter';
import { GoalChip } from './GoalStrip';
import { VariantChip } from './reader/VariantChip';
import { XrefChip } from './reader/XrefChip';
import { VariantLessonsOffer } from './reader/VariantLessonsOffer';
import { NewWordsChip } from './NewWordsStrip';
import { TipChip } from './tips/TipCard';
import { useOpenTip } from './tips/useOpenTip';
import { TodayChip } from './today/TodayChip';
import { ScrollFades } from './ScrollMore';
import { useScrollMore } from './useScrollMore';
import { useGoalProgress } from './useGoalProgress';

export function ReaderChips({
  hidden,
  newWords,
  onTeach,
  tipOpen,
  onTip,
  wovenCount,
  source = 'grc',
  variants = null,
  crossRefs = null,
  back = null,
}: {
  hidden: boolean;
  newWords: number;
  onTeach: () => void;
  tipOpen: boolean;
  onTip: () => void;
  /** words shown in Greek by the weave, or null when the text is not woven */
  wovenCount: number | null;
  /** the language the woven words are in: 'Greek', or 'Hebrew' on an Old Testament chapter */
  source?: SourceLanguage;
  /** the variants chip (src/reader/VariantChip.tsx): how many units the filter shows and whether Variants is on; null on a chapter with no variants (the Immersive reader has it too: it slides away with the row, src/Away.tsx) */
  variants?: { count: number; on: boolean } | null;
  /** the Refs chip (src/reader/XrefChip.tsx): whether the letters are shown; null while Settings > Cross-references is Off, when there is no chip */
  crossRefs?: { shown: boolean } | null;
  /** the chip back to a verse left for a cross-reference, drawn first (null when none is behind him) */
  back?: ReactNode;
}) {
  const [attachMore, more] = useScrollMore<HTMLDivElement>();
  const goal = useGoalProgress();
  const tip = useOpenTip();
  const any = !hidden;
  if (!any && wovenCount === null) return null;
  return (
    <>
    <div data-reader-chips-wrap className="relative shrink-0">
    <div
      ref={attachMore}
      data-testid="reader-chips"
      data-reader-chips
      className="flex h-10 items-stretch gap-[calc(0.375rem+var(--scroll-more-extra,0px))] overflow-x-auto overflow-y-hidden border-b border-line px-2 scroll-px-6 [scrollbar-width:none]"
    >
      {hidden ? null : (
        <>
          {back}
          <TodayChip />
          <GoalChip progress={goal} />
          <TipChip tip={tip} open={tipOpen} onToggle={onTip} />
          <NewWordsChip count={newWords} onOpen={onTeach} />
        </>
      )}
      {variants && !hidden ? <VariantChip count={variants.count} on={variants.on} /> : null}
      {crossRefs && !hidden ? <XrefChip shown={crossRefs.shown} /> : null}
      {wovenCount === null ? null : (
        <p data-testid="weave-count" className="ml-auto flex shrink-0 items-center whitespace-nowrap pl-2 text-sm text-muted">
          {wovenCount} {wovenCount === 1 ? 'word' : 'words'} in {source === 'hbo' ? 'Hebrew' : 'Greek'}
        </p>
      )}
    </div>
    <ScrollFades start={more.start} end={more.end} />
    </div>
    {variants && !hidden ? <VariantLessonsOffer variantsOn={variants.on} /> : null}
    </>
  );
}
