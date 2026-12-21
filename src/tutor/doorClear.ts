// src/tutor/doorClear.ts — the one rule for where the floating ? stands while a sheet or a dock is open (mw-fnvjof.17.497, docs/tutor-doors.md). The ? is fixed at the Hand side's edge, 17 rem above the
// phone's bar (src/index.css), and a sheet's or a dock's handle row (Close, Done, Split, Whole Bible, Link) or the timeline strip's Zoom buttons are drawn wherever the sheet or the dock
// is tall enough to put them: at some heights the ? stood over one and a tap on the button opened the tutor. Rather than every sheet and dock leaving the ? room by hand, the ? keeps clear of the buttons of
// every row that matches KEEP_CLEAR: where its place meets one it stands just above that row, or just below it where there is no room above. A new sheet or dock needs nothing, as long as its handle row is a
// `[data-testid$="-handle"]` or a `[data-dock-handle]`; a row of other buttons that stays put while the screen scrolls (the Zoom buttons) carries `data-door-clear`.
import { useEffect } from 'react';

/** The rows whose buttons the ? keeps clear of: a sheet's handle row (sheet-handle, maps-handle), the dock's, and any row that says so. */
export const KEEP_CLEAR = '[data-testid$="-handle"], [data-dock-handle], [data-door-clear]';
/** What in such a row is a thing to tap or to drag. */
const CONTROLS = 'button, a[href], [role="separator"], [role="button"]';
/** The air between the ? and a button, and the least height the ? is lifted to (the shell's bars are above it). */
const GAP = 8;
const TOP_LEAST = 64;

interface Span {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

const apart = (a: Span, b: Span): boolean => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;

/** Whether the row is drawn (not display: none, not visibility: hidden: the bars that are away); a browser without checkVisibility takes every row as drawn. */
const drawn = (row: Element): boolean => (typeof row.checkVisibility === 'function' ? row.checkVisibility({ visibilityProperty: true }) : true);

/** The boxes of the buttons the ? must keep clear of: drawn, not under a modal layer, and topmost where they stand (a dock under a sheet's backdrop is not one). */
function obstacles(door: HTMLElement): Span[] {
  const found: Span[] = [];
  for (const row of document.querySelectorAll(KEEP_CLEAR)) {
    if (row.closest('[inert]') || !drawn(row)) continue;
    for (const control of row.querySelectorAll(CONTROLS)) {
      const r = control.getBoundingClientRect();
      if (r.width === 0 || r.height === 0 || r.right <= 0 || r.bottom <= 0 || r.left >= window.innerWidth || r.top >= window.innerHeight) continue;
      const on = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      // the ? is a button holding an svg: a point at the middle of a button under it answers the svg, so the ? is `door` or anything in it
      if (!(on && door.contains(on)) && !(on && control.contains(on)) && !(on && row.contains(on))) continue;
      found.push({ left: r.left, right: r.right, top: r.top, bottom: r.bottom });
    }
  }
  return found;
}

/** Puts `door` where it keeps clear of the buttons in rows (inline `bottom`), or back where its stylesheet puts it when it is clear already. */
export function keepDoorClear(door: HTMLElement): void {
  door.style.bottom = '';
  const rest = door.getBoundingClientRect();
  if (rest.width === 0) return;
  const here: Span = { left: rest.left, right: rest.right, top: rest.top, bottom: rest.bottom };
  const near = obstacles(door).filter((o) => !(o.right <= here.left || here.right <= o.left));
  if (near.length === 0) return;
  // the lowest the ? may stand: the phone's bar is under it
  door.style.bottom = 'var(--lp-bar-inset)';
  const floor = door.getBoundingClientRect().bottom - GAP;
  door.style.bottom = '';
  const height = rest.height;
  const fits = (top: number) => top >= TOP_LEAST && top + height <= floor && near.every((o) => apart({ ...here, top, bottom: top + height }, o));
  const above = near.map((o) => o.top - GAP - height).sort((a, b) => b - a);
  const below = near.map((o) => o.bottom + GAP).sort((a, b) => a - b);
  const top = [rest.top, ...above, ...below].find(fits);
  if (top === undefined || top === rest.top) return;
  door.style.bottom = `${window.innerHeight - top - height}px`;
}

/** While `door` is drawn (null when the ? is not), keeps it clear of the handle rows and the marked buttons, as they open, move, slide in and close. */
export function useDoorClear(door: HTMLElement | null): void {
  useEffect(() => {
    if (!door) return;
    let frame = 0;
    const settle = () => {
      frame = 0;
      keepDoorClear(door);
    };
    const soon = () => {
      if (frame === 0) frame = requestAnimationFrame(settle);
    };
    const watch = new MutationObserver((records) => {
      // the ? moving itself is no news
      if (records.some((r) => r.target !== door)) soon();
    });
    watch.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['style', 'class', 'hidden', 'inert', 'aria-hidden', 'data-axis', 'data-dragging'] });
    window.addEventListener('resize', soon);
    // a sheet slides in and a strip eases without a change the observer sees
    document.addEventListener('animationend', soon, true);
    document.addEventListener('transitionend', soon, true);
    soon();
    return () => {
      watch.disconnect();
      window.removeEventListener('resize', soon);
      document.removeEventListener('animationend', soon, true);
      document.removeEventListener('transitionend', soon, true);
      if (frame !== 0) cancelAnimationFrame(frame);
    };
  }, [door]);
}
