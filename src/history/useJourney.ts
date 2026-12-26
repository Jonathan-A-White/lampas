// src/history/useJourney.ts — the two arrows as the foot row draws them (src/history/FootNav.tsx, mw-fi2wq9i.4): what each place is called, as a verse or a chapter is named everywhere (a psalm is
// 'Psalm 23:1', a Jewish verse number where he has chosen those), and the step it takes. An arrow held, by the app's own long press, or pressed with Shift+Enter goes all the way (mw-fi2wq9i.6).
import { useMemo, useSyncExternalStore } from 'react';
import { isHebrewBook, referenceName, titleOf } from '../data/books';
import type { HistoryPlace } from '../data/db';
import { hebrewVerse } from '../data/hebrewVerse';
import type { VerseNumbers } from '../settings/definitions/verseNumbers';
import { useLongPress, type LongPressHandlers } from '../ui/longPress';
import { arrowsNow, holdAlong, stepAlong, watchArrows, type ArrowPlace, type Way } from './arrows';
import type { FootStep } from './FootNav';

/** 'John 1', 'John 1:10'. */
export function placeName({ book, chapter, verse }: HistoryPlace, numbering?: VerseNumbers): string {
  if (verse === undefined) return titleOf(book, chapter);
  const at = numbering === 'jewish' && isHebrewBook(book) ? hebrewVerse(book, chapter, verse) : { chapter, verse };
  return `${referenceName(titleOf(book, at.chapter))}:${at.verse}`;
}

export interface FootSteps {
  back: FootStep | null;
  forward: FootStep | null;
  /** the history entry Back lands on, when it is a step back in the browser */
  backEntry: number | undefined;
  /** each arrow's tap and hold, for its button */
  press: Record<Way, LongPressHandlers>;
}

/** A hold opens another chapter with the finger still down, and the Reader is made anew: a click that ends on the new arrow had no press on it, and is no tap. */
let held = false;

function useArrowPress(way: Way, step: FootStep | null): LongPressHandlers {
  const press = useLongPress(
    (event) => {
      // one click at most; a click of the keyboard has no detail, and is never that one
      if (held && event.detail > 0) {
        held = false;
        return;
      }
      if (event.shiftKey) holdAlong(way);
      else step?.go();
    },
    () => {
      held = true;
      holdAlong(way);
    },
  );
  return {
    ...press,
    onPointerDown: (event) => {
      held = false;
      press.onPointerDown(event);
    },
  };
}

export function useJourney(numbering?: VerseNumbers): FootSteps {
  const arrows = useSyncExternalStore(watchArrows, arrowsNow);
  const steps = useMemo(() => {
    const step = (way: Way, to: ArrowPlace | undefined): FootStep | null => (to ? { label: placeName(to.place, numbering), go: () => stepAlong(way) } : null);
    return { back: step('back', arrows.back), forward: step('forward', arrows.forward), backEntry: arrows.back?.entry };
  }, [arrows, numbering]);
  const back = useArrowPress('back', steps.back);
  const forward = useArrowPress('forward', steps.forward);
  return { ...steps, press: { back, forward } };
}
