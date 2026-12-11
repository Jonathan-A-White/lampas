// src/copy/useCopyDrag.ts — drag to copy (mw-fnvjof.17.418, docs/design/drag-to-copy.md): Lampas's side of pwa-kit/drag-select. The kit knows a list of items, a hold, a drag and a
// box that scrolls; this file says what they are here: the items are the verses the Reader draws ('7:25', keyed by chapter and verse), a hold begins on a verse's number, and the range
// is copied by the one copy there is (src/copy/useCopyHold.ts: verse at the hold, as ever; range at the release).
//   the hold takes        the verse is copied and the row comes up, as before the drag was built; the verse is marked in the text ([data-held])
//   the finger moves      the range from the held verse to the verse under the finger is marked and named in a label ('Ezra 7:25-8:3', LiveRange) kept out from under the finger
//   the finger rests at the foot of the text   the page scrolls; at the chapter's end the next chapter of the book is drawn on under it (`onward`, src/copy/Onward.tsx) and the scroll goes on
//   the finger lifts      the range is copied and the row says so
// The chapters drawn on stay while a range holds them and go once they are out of sight; the chapter shown is the one chapter throughout.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { loadChapter, type Chapter } from '../data/chapter';
import { neighbours } from '../data/neighbours';
import type { Place } from '../data/passage';
import { markItems, useDragSelect, type PickedRange } from 'pwa-kit/drag-select';
import { LONG_PRESS_MS, LONG_PRESS_SLOP_PX } from '../ui/longPress';
import type { ReadView } from './format';
import { readerReadOf } from './rangeText';
import type { CopyHold } from './useCopyHold';

/** Where a hold begins, and what a range is made of: the verses of the chapter shown and of the chapters drawn on after it. */
const HANDLE = '[data-verse-number]';
const ITEM = '[data-verse], [data-onward] [data-passage-verse]';
/** The mark on a verse of the held range, and the name of the highlight that washes its words (src/index.css ::highlight(copy-held)). */
export const HELD_ATTRIBUTE = 'data-held';
export const HELD_HIGHLIGHT = 'copy-held';

interface HighlightApi {
  highlights?: Map<string, unknown>;
}

/** Washes the words of every verse that carries the mark: one highlight over them all (the CSS Custom Highlight API), which paints behind the text and moves nothing. No mark, no highlight. */
function washHeld(root: HTMLElement): void {
  const registry = (globalThis as unknown as { CSS?: HighlightApi }).CSS?.highlights;
  if (!registry || typeof Highlight === 'undefined') return;
  const ranges = Array.from(root.querySelectorAll(`[${HELD_ATTRIBUTE}]`), (el) => {
    const range = root.ownerDocument.createRange();
    range.selectNodeContents(el);
    return range;
  });
  if (ranges.length) registry.set(HELD_HIGHLIGHT, new Highlight(...ranges));
  else registry.delete(HELD_HIGHLIGHT);
}

/** A chapter drawn on under the one shown, as the Reader reads it (its view and weave). */
export interface OnwardChapter {
  chapter: Chapter;
  read: ReadView;
}

export interface CopyDrag {
  /** the range of a drag still going on, named; the label stands at the `side` of the screen his finger is not on */
  live: { name: string; side: 'top' | 'bottom' } | null;
  /** a finger is down in a hold (dragging or not): the chapter swipe is off meanwhile */
  pressing: boolean;
  /** the chapters drawn on under the one shown, in order */
  onward: OnwardChapter[];
}

const placeOf = (key: string): Place => {
  const [chapter, verse] = key.split(':');
  return { chapter: Number(chapter), verse: Number(verse) };
};
const NONE: OnwardChapter[] = [];
const before = (a: Place, b: Place): boolean => a.chapter < b.chapter || (a.chapter === b.chapter && a.verse < b.verse);

/**
 * `root` is the Reader's text box (it holds the verses and scrolls them); `chapter` the chapter shown; `hold` the copy; `paged` says the Reader turns pages (no box to scroll, so nothing
 * is drawn on).
 */
export function useCopyDrag(root: HTMLElement | null, chapter: Chapter | null, hold: CopyHold, paged: boolean): CopyDrag {
  const [live, setLive] = useState<{ first: Place; last: Place; name: string; side: 'top' | 'bottom' } | null>(null);
  const [pressing, setPressing] = useState(false);
  const shown = chapter?.chapter ?? 0;
  // the chapters drawn on are a chapter's own: under another chapter shown they are not there
  const here = `${chapter?.code ?? ''}/${shown}`;
  const [drawnOn, setDrawnOn] = useState<{ under: string; chapters: OnwardChapter[] }>({ under: here, chapters: NONE });
  const onward = drawnOn.under === here ? drawnOn.chapters : NONE;
  const keyOf = useCallback(
    (el: Element): string | null => {
      if (!(el instanceof HTMLElement)) return null;
      if (el.dataset.verse !== undefined) return `${shown}:${el.dataset.verse}`;
      const at = el.closest<HTMLElement>('[data-onward]')?.dataset.onward;
      return at !== undefined && el.dataset.passageVerse !== undefined ? `${at}:${el.dataset.passageVerse}` : null;
    },
    [shown],
  );
  // the names asked for, counted: a name that comes back after a later one was asked is dropped
  const asked = useRef(0);
  const held = useRef<number | null>(null);
  const loading = useRef(false);
  const reads = useRef<Promise<(chapter: Chapter) => ReadView> | null>(null);
  const sideOf = (y: number): 'top' | 'bottom' => (y > window.innerHeight / 2 ? 'top' : 'bottom');
  const onChange = (range: PickedRange<string>) => {
    if (held.current === null) return;
    const first = placeOf(range.first);
    const last = placeOf(range.last);
    // a range that would begin before the chapter shown is not one a hold here makes (nothing is drawn above it)
    if (first.chapter !== shown) return;
    setLive((now) => ({ first, last, name: now?.name ?? '', side: now?.side ?? 'top' }));
    const mine = ++asked.current;
    void hold.nameOf(first, last).then((name) => {
      if (name !== null && mine === asked.current) setLive((now) => (now ? { ...now, name } : now));
    });
  };
  const end = () => {
    asked.current += 1;
    held.current = null;
    setLive(null);
    setPressing(false);
    hold.press(false);
  };
  /** The next chapter of the book is drawn on under the last one drawn, once: the scroll then goes on into it. */
  const drawOn = () => {
    if (!chapter || paged || loading.current) return;
    const lastDrawn = onward[onward.length - 1]?.chapter.chapter ?? chapter.chapter;
    const next = neighbours(chapter.code, lastDrawn).next;
    if (!next || next.book !== chapter.code) return;
    loading.current = true;
    reads.current ??= readerReadOf();
    void Promise.all([loadChapter(chapter.code, next.chapter), reads.current])
      .then(([loaded, read]) => {
        setDrawnOn((now) => {
          const under = now.under === here ? now.chapters : NONE;
          return { under: here, chapters: under.some((o) => o.chapter.chapter === loaded.chapter) ? under : [...under, { chapter: loaded, read: read(loaded) }] };
        });
      })
      .catch(() => undefined)
      .finally(() => {
        loading.current = false;
      });
  };
  useDragSelect<string>(
    root,
    chapter
      ? {
          handle: HANDLE,
          item: ITEM,
          keyOf,
          holdMs: LONG_PRESS_MS,
          slopPx: LONG_PRESS_SLOP_PX,
          onHold: (anchor) => {
            const at = placeOf(anchor);
            held.current = at.verse;
            setPressing(true);
            hold.press(true);
            // the hold copies the verse at once, as it always has; a drag after it copies the range when the finger lifts
            hold.verse(at.verse);
          },
          onChange,
          onPoint: (at) => setLive((now) => (now && now.side !== sideOf(at.y) ? { ...now, side: sideOf(at.y) } : now)),
          onRelease: (range, moved) => {
            const n = held.current;
            end();
            // the range as the gesture leaves it (the label's state may be a move behind)
            const first = placeOf(range.first);
            if (moved && n !== null && first.chapter === shown) hold.range(n, first.verse, placeOf(range.last));
          },
          onDrop: end,
          onLimit: (edge) => {
            if (edge === 'end') drawOn();
          },
        }
      : null,
  );
  // The mark in the text: the range of the drag while the finger is down, else the range the row holds while it is up. Set after every render, as a verse drawn again has lost it.
  const range = hold.held;
  const markFirst: Place | null = live ? live.first : range ? { chapter: shown, verse: range.first } : null;
  const markLast: Place | null = live ? live.last : range ? (range.across ? { chapter: range.across.chapter, verse: range.across.to } : { chapter: shown, verse: range.last }) : null;
  const wasMarked = useRef(false);
  useLayoutEffect(() => {
    if (!root) return;
    if (!markFirst || !markLast) {
      // nothing held now and nothing was: the common render, which touches no verse
      if (!wasMarked.current) return;
      wasMarked.current = false;
      markItems<string>(root, ITEM, keyOf, null, HELD_ATTRIBUTE);
      return washHeld(root);
    }
    wasMarked.current = true;
    const keys = new Set<string>();
    for (const el of root.querySelectorAll(ITEM)) {
      const key = keyOf(el);
      if (key === null) continue;
      const at = placeOf(key);
      if (!before(at, markFirst) && !before(markLast, at)) keys.add(key);
    }
    markItems<string>(root, ITEM, keyOf, keys, HELD_ATTRIBUTE);
    washHeld(root);
  });
  // the Reader gone, its highlight goes with it
  useEffect(() => () => void (globalThis as unknown as { CSS?: HighlightApi }).CSS?.highlights?.delete(HELD_HIGHLIGHT), []);
  // The chapters drawn on go when nothing holds them (no finger down, no row up) and they are out of sight below the box: taking them away then moves nothing he can see.
  const idle = !pressing && !live && hold.row === null;
  const drawn = onward.length > 0;
  useEffect(() => {
    if (!root || !idle || !drawn) return;
    const check = () => {
      const first = root.querySelector('[data-onward]');
      if (!first || first.getBoundingClientRect().top >= root.getBoundingClientRect().bottom) setDrawnOn({ under: here, chapters: NONE });
    };
    check();
    root.addEventListener('scroll', check, { passive: true });
    return () => root.removeEventListener('scroll', check);
  }, [root, idle, drawn, here]);
  // While the row is up, scrolling the text keeps it: he may be looking for the verse to tap as the other end (CopyHold.extend).
  const rowUp = hold.row !== null && !pressing;
  const touch = hold.touch;
  useEffect(() => {
    if (!root || !rowUp) return;
    root.addEventListener('scroll', touch, { passive: true });
    return () => root.removeEventListener('scroll', touch);
  }, [root, rowUp, touch]);
  return { live: live && live.name ? { name: live.name, side: live.side } : null, pressing, onward };
}
