// src/history/useJourney.ts — the two arrows as the foot row draws them (src/history/FootNav.tsx, mw-fi2wq9i.4): what each place is called, as a verse or a chapter is named everywhere (a psalm is
// 'Psalm 23:1', a Jewish verse number where he has chosen those), and the step it takes.
import { useMemo, useSyncExternalStore } from 'react';
import { isHebrewBook, referenceName, titleOf } from '../data/books';
import type { HistoryPlace } from '../data/db';
import { hebrewVerse } from '../data/hebrewVerse';
import type { VerseNumbers } from '../settings/definitions/verseNumbers';
import { arrowsNow, stepAlong, watchArrows, type ArrowPlace, type Way } from './arrows';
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
}

export function useJourney(numbering?: VerseNumbers): FootSteps {
  const arrows = useSyncExternalStore(watchArrows, arrowsNow);
  return useMemo(() => {
    const step = (way: Way, to: ArrowPlace | undefined): FootStep | null => (to ? { label: placeName(to.place, numbering), go: () => stepAlong(way) } : null);
    return { back: step('back', arrows.back), forward: step('forward', arrows.forward), backEntry: arrows.back?.entry };
  }, [arrows, numbering]);
}
