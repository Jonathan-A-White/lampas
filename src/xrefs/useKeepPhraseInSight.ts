// src/xrefs/useKeepPhraseInSight.ts — the Reader's part of the list of cross-references (mw-fnvjof.17.430; docs/design/cross-references.md 'The list'): the verse stays in sight above the sheet (src/xrefs/XrefSheet.tsx).
import { useLayoutEffect, useRef } from 'react';

const readerBox = (): HTMLElement | null => document.querySelector<HTMLElement>('[data-reader]');

/** Room left between the phrase's first line and the sheet's top edge, in px. */
const CLEAR = 8;

/**
 * Keeps the phrase of the open letter in sight while the list is up: when the sheet would cover the letter or the first line of its phrase, the text moves up by just that much. A chapter read by
 * scrolling is scrolled (with room under its end while the list is up, for a verse near the end of the chapter); a chapter read in pages has its page lifted and set down again when the list goes.
 */
export function useKeepPhraseInSight(open: { verse: number; group: number } | null, paging: boolean): void {
  const up = open !== null;
  const lift = useRef(0);
  useLayoutEffect(() => {
    if (!up) return;
    const inner = readerBox()?.querySelector<HTMLElement>('[data-reader-text]');
    return () => {
      lift.current = 0;
      inner?.style.removeProperty('padding-bottom');
      inner?.style.removeProperty('translate');
    };
  }, [up]);
  useLayoutEffect(() => {
    const box = readerBox();
    if (!open || !box) return;
    const inner = box.querySelector<HTMLElement>('[data-reader-text]');
    const sheet = document.querySelector<HTMLElement>('[data-xref-sheet]');
    if (!inner || !sheet) return;
    const keep = (): void => {
      const glyph = box.querySelector<HTMLElement>(`[data-verse="${open.verse}"] [data-xref][aria-pressed="true"] [data-xref-glyph]`);
      if (!glyph) return;
      const letter = glyph.getBoundingClientRect();
      const phrase = box.querySelector<HTMLElement>(`[data-verse="${open.verse}"] [data-xref-wash]`)?.getClientRects()[0];
      const top = Math.min(letter.top, phrase?.top ?? letter.top);
      const bottom = Math.max(letter.bottom, phrase?.bottom ?? letter.bottom);
      // the sheet's own height, not its box: it slides in by a transform
      const edge = window.innerHeight - sheet.offsetHeight;
      const head = box.getBoundingClientRect().top;
      let by = 0;
      if (bottom + CLEAR > edge) by = bottom + CLEAR - edge;
      else if (top < head + CLEAR) by = top - head - CLEAR;
      if (Math.abs(by) < 1) return;
      if (paging) {
        lift.current += by;
        inner.style.translate = `0 ${-lift.current}px`;
      } else {
        inner.style.paddingBottom = `${sheet.offsetHeight}px`;
        box.scrollTop += by;
      }
    };
    keep();
    // the sheet's height changes as a group opens or its fold is opened
    const watch = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(keep);
    watch?.observe(sheet);
    return () => watch?.disconnect();
  }, [open, paging]);
}
