// src/ui/swipeAway.ts — a swipe up on a small bar puts it away (mw-fnvjof.17.390): the Reader's 'Resume · <place>' bar, the Play all row of a verse list and the
// Resume of a reference card share this one piece. By itself putting it away is for this visit only: the bar is offered again the next time its screen opens, or when its
// `key` (the place it offers) changes. A bar that offers a saved place passes `onAway`, which runs once the bar has gone and forgets that place for good (mw-fnvjof.17.399:
// the Reader's chapter bar, Play all and the reference card's Resume all do, mw-fnvjof.17.402). The bar goes with a slide up and a fade (EXIT_MS; none under prefers-reduced-motion):
// `leaving` is true while it does, and the bar takes `SWIPE_LEAVING_CLASS` then. `SWIPE_HINT_CLASS` draws a small grab handle on the bar, the hint that it can be swiped. Pointer events, as the chapter swipe (src/reader/useChapterSwipe.ts)
// has them, with that swipe's length and time: at least SWIPE_MIN_PX up, more up than across, finished within SWIPE_MAX_MS. A tap on a button of the bar is not
// one (isSwipeUp, which the pull up on the Reader's foot row shares), and the bar takes `SWIPE_AWAY_CLASS` so the browser leaves a drag on it to the page (no scrolling starts on it).
import { type PointerEvent as ReactPointerEvent, useCallback, useEffect, useRef, useState } from 'react';

/** A swipe is at least this far (px) and finished within this long (ms): the one measure of the chapter swipe (src/reader/useChapterSwipe.ts re-exports them) and of the swipe away. */
export const SWIPE_MIN_PX = 60;
export const SWIPE_MAX_MS = 600;

/** Whether a move of (dx, dy) px that took `ms` is a swipe up: at least SWIPE_MIN_PX up, more up than across, within SWIPE_MAX_MS. The one measure of the swipe that puts a bar away and of the pull up on the Reader's foot row (src/reader/split/useDockPull.ts). */
export const isSwipeUp = (dx: number, dy: number, ms: number): boolean => dy <= -SWIPE_MIN_PX && Math.abs(dy) > Math.abs(dx) && ms <= SWIPE_MAX_MS;

/** Put on the bar: a vertical drag on it is the page's, not the browser's scroll. */
export const SWIPE_AWAY_CLASS = 'touch-none';

/** Put on the bar while it goes: it slides up and fades over EXIT_MS (a transition of the bar's own; the hook, not the class, ends the wait). */
export const SWIPE_LEAVING_CLASS = '-translate-y-4 opacity-0 transition-[transform,opacity] duration-200 ease-out pointer-events-none';
/** How long the bar takes to go (ms): the slide and fade of SWIPE_LEAVING_CLASS. */
export const SWIPE_EXIT_MS = 200;
/** A small grab handle at the top edge of the bar, the hint that it can be swiped away: `<span aria-hidden="true" data-swipe-hint className={SWIPE_HINT_CLASS} />` in a `relative` bar. */
export const SWIPE_HINT_CLASS = 'pointer-events-none absolute left-1/2 top-0.5 h-1 w-8 -translate-x-1/2 rounded-full bg-muted/40';

const reducedMotion = (): boolean => typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export interface SwipeAway {
  /** True once the bar was swiped away for `key`: draw nothing (or the plain button the bar made room for). */
  away: boolean;
  /** True from the swipe until the bar has gone (`away`): the bar takes SWIPE_LEAVING_CLASS. Never true under prefers-reduced-motion. */
  leaving: boolean;
  /** Spread onto the bar's element. */
  bind: { onPointerDown: (e: ReactPointerEvent) => void };
}

/** `key` names what the bar offers (the place's label): a new key is a new offer, and it is drawn again. `onAway` runs once, when the bar has gone. */
export function useSwipeAway(key: string, onAway?: () => void): SwipeAway {
  const [awayKey, setAwayKey] = useState<string | null>(null);
  const [leavingKey, setLeavingKey] = useState<string | null>(null);
  const stop = useRef<(() => void) | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const gone = useRef(onAway);
  useEffect(() => {
    gone.current = onAway;
  });
  useEffect(
    () => () => {
      stop.current?.();
      // leaving the screen while the bar goes: the swipe was made, so what it forgets is forgotten
      if (timer.current !== undefined) {
        clearTimeout(timer.current);
        gone.current?.();
      }
    },
    [],
  );
  const away = useCallback(
    (forKey: string) => {
      if (timer.current !== undefined) return;
      const done = () => {
        timer.current = undefined;
        setAwayKey(forKey);
        setLeavingKey(null);
        gone.current?.();
      };
      if (reducedMotion()) {
        done();
        return;
      }
      setLeavingKey(forKey);
      timer.current = setTimeout(done, SWIPE_EXIT_MS);
    },
    [],
  );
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
        if (isSwipeUp(dx, dy, Date.now() - press.at)) away(key);
      }
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', end);
      stop.current = end;
    },
    [key, away],
  );
  return { away: awayKey === key, leaving: leavingKey === key && awayKey !== key, bind: { onPointerDown } };
}
