// src/ui/swipeAway.ts — a swipe up on a small bar puts it away (mw-fnvjof.17.390): the Reader's 'Resume · <place>' bar, the Play all row of a verse list and the
// Resume of a reference card share this one piece. Putting it away is for this visit only: what the bar offers (the saved place) is not touched, and the bar is
// offered again the next time its screen opens, or when its `key` (the place it offers) changes. Pointer events, as the chapter swipe (src/reader/useChapterSwipe.ts)
// has them, with that swipe's length and time: at least SWIPE_MIN_PX up, more up than across, finished within SWIPE_MAX_MS. A tap on a button of the bar is not
// one, and the bar takes `SWIPE_AWAY_CLASS` so the browser leaves a drag on it to the page (no scrolling starts on it).
import { type PointerEvent as ReactPointerEvent, useCallback, useEffect, useRef, useState } from 'react';

/** A swipe is at least this far (px) and finished within this long (ms): the one measure of the chapter swipe (src/reader/useChapterSwipe.ts re-exports them) and of the swipe away. PROVISIONAL. */
export const SWIPE_MIN_PX = 60;
export const SWIPE_MAX_MS = 600;

/** Put on the bar: a vertical drag on it is the page's, not the browser's scroll. */
export const SWIPE_AWAY_CLASS = 'touch-none';

export interface SwipeAway {
  /** True once the bar was swiped away for `key`: draw nothing (or the plain button the bar made room for). */
  away: boolean;
  /** Spread onto the bar's element. */
  bind: { onPointerDown: (e: ReactPointerEvent) => void };
}

/** `key` names what the bar offers (the place's label): a new key is a new offer, and it is drawn again. */
export function useSwipeAway(key: string): SwipeAway {
  const [awayKey, setAwayKey] = useState<string | null>(null);
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(), []);
  const onPointerDown = useCallback(
    (e: ReactPointerEvent) => {
      stop.current?.();
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const press = { id: e.pointerId, x: e.clientX, y: e.clientY, at: Date.now() };
      const end = () => {
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', end);
        stop.current = null;
      };
      function onUp(up: PointerEvent) {
        if (up.pointerId !== press.id) return;
        end();
        const dx = up.clientX - press.x;
        const dy = up.clientY - press.y;
        if (dy <= -SWIPE_MIN_PX && Math.abs(dy) > Math.abs(dx) && Date.now() - press.at <= SWIPE_MAX_MS) setAwayKey(key);
      }
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', end);
      stop.current = end;
    },
    [key],
  );
  return { away: awayKey === key, bind: { onPointerDown } };
}
