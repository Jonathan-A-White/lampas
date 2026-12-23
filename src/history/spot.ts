// src/history/spot.ts — where in a chapter he is (mw-fi2wq9i.4): the verse at the top of the reading box and how far its top stands from the box's, which survives another text size or the bars coming
// and going, and with Turn pages the page. The Reader on screen answers for its chapter (reportSpot) and leaves its last answer as it goes away; History's recorder asks as he leaves a stop, so Back
// puts him where he was. It reads the page he sees and moves nothing.
import { useLayoutEffect, type RefObject } from 'react';
import { keptPage } from '../nav/scrollMemory';

export interface Spot {
  /** the verse at the top of the box, its first lines perhaps above it */
  verse: number;
  /** how far below the top of the box that verse begins (px; less than 0 when it began above) */
  offset: number;
  /** the last verse with a line in the box: a verse between the two is in view */
  last: number;
  /** with Turn pages: the page, from 0, and how many there were */
  page?: number;
  pages?: number;
}

type Probe = () => Spot | undefined;
const live = new Map<string, Probe>();
const left = new Map<string, Spot>();
const keyOf = (book: string, chapter: number): string => `${book}/${chapter}`;

/** Where he is in the chapter on screen, or where he was in it when its Reader went away; undefined for one this page has not drawn. */
export function spotIn(book: string, chapter: number): Spot | undefined {
  const key = keyOf(book, chapter);
  return live.get(key)?.() ?? left.get(key);
}

/** The verses with a line inside `box`, by their boxes; undefined where nothing is laid out. */
export function readSpot(box: HTMLElement): Spot | undefined {
  const view = box.getBoundingClientRect();
  let first: { verse: number; offset: number } | undefined;
  let last: number | undefined;
  for (const el of box.querySelectorAll<HTMLElement>('[data-verse]')) {
    const verse = Number(el.dataset.verse);
    if (!Number.isInteger(verse)) continue;
    // with Turn pages a verse has a box on each page it stands on, and only the page shown is inside the view
    const lines = [...el.getClientRects()].filter((r) => r.width > 0 && r.bottom > view.top + 1 && r.top < view.bottom - 1 && r.right > view.left + 1 && r.left < view.right - 1);
    if (lines.length === 0) continue;
    first ??= { verse, offset: el.getBoundingClientRect().top - view.top };
    last = verse;
  }
  return first && last !== undefined ? { ...first, last } : undefined;
}

/** The Reader of this chapter answers `spotIn` while it is on screen, and its last answer stays after it. `paging` is null until the Reading mode is known. */
export function useReportSpot(main: RefObject<HTMLElement | null>, book: string, chapter: number, paging: boolean | null): void {
  useLayoutEffect(() => {
    const box = main.current;
    if (!box || paging === null) return undefined;
    const key = keyOf(book, chapter);
    const probe: Probe = () => {
      const spot = readSpot(box);
      const page = paging ? keptPage(key) : undefined;
      return spot && page ? { ...spot, page: page.page, pages: page.count } : spot;
    };
    live.set(key, probe);
    return () => {
      // the text is still in the page here: a layout effect ends before its screen is taken out
      const spot = probe();
      if (spot) left.set(key, spot);
      if (live.get(key) === probe) live.delete(key);
    };
  }, [main, book, chapter, paging]);
}
