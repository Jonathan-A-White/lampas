// src/reader/split/DockDoor.tsx — the dock's door on the chapter line (mw-fnvjof.17.414, docs/reach-timeline-split.md 'The way in: the dock's door at the foot'): one quiet button at the Hand's end of the Reader's foot row,
// named Split, pressed while the dock is open. A tap brings the dock back with what it held (the timeline, a text or a map, at the size it had), or opens the sheet 'Beside <chapter>' while it has held nothing,
// and closes it while it is open (the Reader decides which: Reader.tsx). Its picture is a page with a line across it, the lower part filled while the dock is up: the sign for a panel at the bottom.
// It is drawn by PlaceLine (its `door`), inside the row and no taller than it: with Turn pages every point of the text's outer thirds turns the page down to the last pixel, so the button's box takes none of it
// (tests/e2e/turn-pages.spec.ts). The CSS is `.dock-door` in src/index.css.
import type { Hand } from '../../settings/hand';

export function DockDoor({ open, hand, covered = false, onPress }: { open: boolean; hand: Hand; covered?: boolean; onPress: () => void }) {
  return (
    <button type="button" data-dock-door="" aria-label="Split" aria-pressed={open} data-hand={hand} inert={covered} onClick={onPress} className="dock-door">
      <svg aria-hidden="true" focusable="false" viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round">
        {open ? <rect x="2.75" y="8.5" width="10.5" height="4.75" fill="currentColor" stroke="none" /> : null}
        <rect x="2.75" y="2.75" width="10.5" height="10.5" rx="1.5" />
        <path d="M2.75 8.5h10.5" />
      </svg>
    </button>
  );
}
