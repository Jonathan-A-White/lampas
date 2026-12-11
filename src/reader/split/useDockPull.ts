// src/reader/split/useDockPull.ts — a pull up on the Reader's foot row raises the dock (mw-fnvjof.17.417, docs/reach-timeline-split.md 'The gesture'): the reverse of the drag that closes it, on the row the
// dock went into, doing what the Split button does (the dock with what it held, or the sheet 'Beside <chapter>'). With touch (or a pen), a finger put down on the row and moved up SWIPE_MIN_PX or more within
// SWIPE_MAX_MS, more up than across (isSwipeUp, src/ui/swipeAway.ts: the measure of the chapter swipe and of the swipe that puts a bar away), and not begun within PULL_EDGE_PX of a side edge (Android's back
// swipe owns those, as the chapter swipe's EDGE_PX does). A second finger landing ends it. It is judged at the lift, as the swipe away is. It does nothing while `enabled` is false: the dock is open (its
// row is the dock's handle then), it stands at the side (there is no down to reverse), or a sheet is open. The row takes `touch-action: none` (PlaceLine) so the browser keeps the drag; a drag that starts in
// the text's box is the text's scroll and never reaches this. The button is the pull's twin and always there (docs/accessibility.md 'Gesture-only actions').
import { type PointerEvent as ReactPointerEvent, useCallback, useEffect, useRef } from 'react';
import { EDGE_PX } from '../useChapterSwipe';
import { isSwipeUp } from '../../ui/swipeAway';

export const PULL_EDGE_PX = EDGE_PX;

export interface PullPoint {
  x: number;
  y: number;
  /** Date.now() at that point */
  at: number;
}

/** Whether a finger that came down at `from` and lifted at `to` in a window `width` px wide made the pull: not from the side edges, and a swipe up. Pure. */
export function dockPulled(from: PullPoint, to: PullPoint, width: number): boolean {
  if (from.x < PULL_EDGE_PX || from.x > width - PULL_EDGE_PX) return false;
  return isSwipeUp(to.x - from.x, to.y - from.y, to.at - from.at);
}

/** Spread `bind` onto the foot row; `onPull` runs once for each pull, and never while `enabled` is false. */
export function useDockPull(onPull: () => void, enabled: boolean): { onPointerDown: (e: ReactPointerEvent) => void } {
  const stop = useRef<(() => void) | null>(null);
  const latest = useRef({ onPull, enabled });
  useEffect(() => {
    latest.current = { onPull, enabled };
  });
  useEffect(() => () => stop.current?.(), []);
  const onPointerDown = useCallback((e: ReactPointerEvent) => {
    stop.current?.();
    if (e.pointerType === 'mouse' || !e.isPrimary || !latest.current.enabled) return;
    const press = { id: e.pointerId, x: e.clientX, y: e.clientY, at: Date.now() };
    const end = () => {
      window.removeEventListener('pointerdown', onAnother, true);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', end);
      stop.current = null;
    };
    // a second finger landing ends the pull
    function onAnother(other: PointerEvent) {
      if (other.pointerId !== press.id) end();
    }
    function onUp(up: PointerEvent) {
      if (up.pointerId !== press.id) return;
      end();
      if (latest.current.enabled && dockPulled(press, { x: up.clientX, y: up.clientY, at: Date.now() }, window.innerWidth)) latest.current.onPull();
    }
    window.addEventListener('pointerdown', onAnother, true);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', end);
    stop.current = end;
  }, []);
  return { onPointerDown };
}
