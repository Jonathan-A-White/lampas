// src/reader/split/Dock.tsx — the Reader's dock (docs/design/reader-split.md): a pane that stands below the passage (side by side sideways and wide), whose handle row is the divider. The row is
// 44 px, the sheets' own: the dock's name at the left (it takes the room the pill and Close leave, so "No map for Genesis 15" reads whole), the pill (the divider, a separator he can focus and move with the arrow keys, Home and End), Close at the right. The whole
// row is the drag surface, so a finger or a mouse drags the dock to any height and it rests where he lets go (useSplit.ts); pulled down past the smallest size by 80 px the name says
// 'Let go to close' and the body fades. The body is a slot: a map (mw-5r3p30.1129.2) or a second text (mw-5r3p30.1130) goes in it, and scrolls in its own box, so a scroll in it never moves the divider.
// Upright the name is never cut: it wraps, and the buttons go to a line below it when they would leave it under 5rem (mw-fi2wq9i.40); side by side it is cut short, the buttons go below it when they would leave it under 44 px, and the
// dock's least width holds their line (mw-fi2wq9i.68).
// The name of every kind the dock holds (a text, the timeline, a map, and the muted 'No map for…' row) is a button that opens the chooser (`onTitle`, with a small arrow after it; mw-fnvjof.17.415, .519); a text's row has the Link (`link`) before Close, a map's has none. A drag may start on the name: the name only answers a tap.
// History (mw-fi2wq9i.10) has Shelf where a text has Link, pressed while the dock shows the Shelf.
// The timeline (mw-fnvjof.17.317.2) has the name as a text has, and Whole Bible where a text has Link: the same pressed button with its own words (`link.label`).
import type { ReactNode } from 'react';
import { HANDLE_ROW } from './splitSize';
import type { Split } from './useSplit';

export interface DockLink {
  on: boolean;
  toggle(): void;
  /** the button's words: 'Link' for a text, 'Whole Bible' for the timeline, 'Shelf' for History */
  label?: string;
}

export function Dock({ split, footRef, handleRef, floor, bodyRef, title, onTitle, link, quiet = false, faint = false, inert, children }: {
  split: Split;
  footRef: (el: HTMLElement | null) => void;
  /** the handle row, measured for the dock's smallest size */
  handleRef: (el: HTMLElement | null) => void;
  /** the dock is the lowest thing on the screen, so its foot keeps the room the phone's bar covers; false while a row under the Reader's box stands on that floor (the place line, the speaking bar) */
  floor: boolean;
  /** the dock's scroll box (the body), for the Link */
  bodyRef?: (el: HTMLElement | null) => void;
  title: string;
  /** a tap on the name opens the chooser of what the dock holds */
  onTitle?: () => void;
  /** the Link button of a text: kept on the same verse as the passage */
  link?: DockLink;
  /** the row says there is nothing to show (No map for Genesis 15): muted, not the dock's name */
  quiet?: boolean;
  /** the same, of a name that is a button (No dates for 3 John): it stays a way to the chooser, drawn muted */
  faint?: boolean;
  inert: boolean;
  children: ReactNode;
}) {
  const { axis, size, bounds, closing, dragging } = split;
  const column = axis === 'column';
  // pulled to a width too narrow for the pill and Close beside the words, the row gives them up and says only what letting go does
  const bare = closing && !column;
  const nameRoom = column ? `grow ${link ? 'basis-[5rem]' : 'basis-[11rem]'}` : 'grow basis-11';
  const nameWords = column ? 'min-w-0 break-words leading-tight' : 'min-w-0 truncate';
  return (
    <aside
      data-dock
      data-axis={axis}
      data-dragging={dragging ? '' : undefined}
      aria-label="Split"
      inert={inert}
      style={size === null ? { flex: '0 0 50%' } : { flex: `0 0 ${size}px` }}
      className={`flex min-h-0 min-w-0 flex-col overflow-hidden border-line bg-surface ${column ? 'border-t' : 'border-l'}`}
    >
      {/* upright the name is never cut: it wraps in its place, and when the buttons would leave it less than 5rem (text at 160%, spacing being px and the 5rem not) they stand on a line below it,
          the row growing to hold both (mw-fi2wq9i.40). Side by side it is cut short and keeps 44 px: the same wrap when the buttons would leave it less, and the dock's least width holds their line
          (splitSize.ts `boundsOf`, mw-fi2wq9i.68) */}
      <div
        ref={handleRef}
        data-dock-handle
        style={{ minHeight: HANDLE_ROW }}
        onPointerDown={split.handle.onPointerDown}
        onPointerMove={split.handle.onPointerMove}
        onPointerUp={split.handle.onPointerUp}
        onPointerCancel={split.handle.onPointerCancel}
        className={`flex shrink-0 touch-none select-none flex-wrap items-center gap-x-2 px-3 ${dragging ? 'cursor-grabbing' : 'cursor-grab'}`}
      >
        {onTitle && !closing ? (
          <button type="button" data-drag-through onClick={onTitle} aria-haspopup="dialog" className={`flex min-h-11 min-w-0 items-center gap-1 rounded-xl text-start text-base font-medium ${nameRoom} ${faint ? 'text-muted' : 'text-fg'} active:bg-line`}>
            <span data-dock-title className={nameWords}>
              {title}
            </span>
            <span aria-hidden="true" className="shrink-0 text-muted">
              ▾
            </span>
          </button>
        ) : (
          <span data-dock-title className={`${nameRoom} ${nameWords} text-base font-medium ${closing ? 'text-accent' : quiet ? 'text-muted' : 'text-fg'}`}>
            {closing ? 'Let go to close' : title}
          </span>
        )}
        <div data-dock-buttons className={`${bare ? 'hidden' : 'flex'} ms-auto shrink-0 items-center gap-2`}>
          <div
            role="separator"
            tabIndex={0}
            aria-label="Split size"
            aria-orientation={column ? 'horizontal' : 'vertical'}
            aria-valuemin={Math.round(bounds.min)}
            aria-valuemax={Math.round(bounds.max)}
            aria-valuenow={size === null ? undefined : Math.round(size)}
            onKeyDown={split.onKeyDown}
            className="flex h-11 w-16 items-center justify-center rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
          >
            <span className="h-1.5 w-10 rounded-full bg-line" />
          </div>
          {link ? (
            <button
              type="button"
              aria-pressed={link.on}
              onClick={link.toggle}
              className={`min-h-11 min-w-11 whitespace-nowrap rounded-xl px-2 text-base font-medium active:bg-line ${link.on ? 'bg-accent/15 text-accent' : 'text-muted'}`}
            >
              {link.label ?? 'Link'}
            </button>
          ) : null}
          <button type="button" onClick={split.close} className="min-h-11 rounded-xl px-2 text-base font-medium text-accent active:bg-line">
            Close
          </button>
        </div>
      </div>
      <div ref={bodyRef} data-dock-body style={{ opacity: closing ? 0.35 : 1 }} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {children}
      </div>
      {/* the room the phone's bar keeps clear at the dock's foot (--lp-bar-inset): its height is part of the dock's smallest size. Only while the dock is the lowest thing on the screen (`floor`):
          with the place line or the speaking bar under the Reader's box that row stands on the floor, and a foot here cleared the bar a second time, 48 px off the body (mw-fnvjof.17.317.18) */}
      <div ref={footRef} data-dock-foot data-floor={floor ? '' : undefined} aria-hidden="true" style={{ height: floor ? 'var(--lp-bar-inset)' : 0 }} className="shrink-0" />
    </aside>
  );
}
