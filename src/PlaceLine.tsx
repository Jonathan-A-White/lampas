// src/PlaceLine.tsx — the one quiet line at the foot of the Reader's text (mw-5r3p30.298): the book and chapter and where he is in it, like a Kindle's
// "Page 9 of 187 · 12%". In Scroll it says how far through the chapter's text he has scrolled ('Mark 12 · 45%'): all the time, with the Immersive reader Off or On, its bars up or away (mw-5r3p30.1028, mw-5r3p30.1247); with
// Turn pages (Settings > Reading, mw-5r3p30.299) it is always there, right under the text, and says the page ('Mark 12 · Page 2 of 7'). It is a row
// of its own under the text's box, so it covers no text; small and dim. The CSS is `.place-line` in src/index.css.
//
// The row slides in and out with the bars, in the same 200 ms (the bars' own, src/Away.tsx): it must not vanish at once when the bars come back, or the text's box grows by
// the row for a moment before the bars shrink it, and a text scrolled to its end is clamped back by the row's height (mw-5r3p30.472). It is drawn from
// the moment it is wanted until it has slid out, and then it is not in the page at all.
//
// Its foot keeps the phone's bottom floor (`floor`, --lp-bar-inset) when it is the lowest thing on the screen, because Android Chrome does not always report
// the navigation bar (mw-5r3p30.473); the speaking bar keeps the floor itself when it is.
//
// With Turn pages the row also holds the room the Reader keeps for the floating ? (`room`, mw-5r3p30.610): the line is at its top, right under the
// text, and the button sits beside it in the rest, so a page ends a line or less above the line and not above a blank band of the button's room. The
// line keeps the room's width clear at each side (the button's 12 px, 56 px and 4 px of air), so a long title wraps rather than runs under the button. A
// room of 0px (the bars away) slides shut with the bars, as the box's margin does with Scroll.
//
// A tap on the line opens the whole chapter in the view a section heading opens (`onOpen`, mw-5r3p30.699). The line is then a button with the row's own
// type, padding and place, so it is no bigger than it was; an underline is all that says it can be tapped, as a heading's active tint does.
// `door` is the dock's door (src/reader/split/DockDoor.tsx, mw-fnvjof.17.414): a button at the Hand's end of the row, drawn over the row's end and no taller than the row, so it changes neither the row's height nor
// where the line's words stand, and takes no pixel of the text's box above it.
// With a door the line's own box stands clear of the door's (`.place-line[data-door]`: 4 rem of margin at each side, so the words stay centred and no two controls' boxes meet, tests/e2e/split-screen-walk.spec.ts).
// `pull` is the pull up on the row that raises the dock (src/reader/split/useDockPull.ts, mw-fnvjof.17.417): its pointer handler is on the whole row, which takes `touch-action: none` (`.place-box`) so the browser leaves a drag up from it
// to the page; a tap on the line and a hold on it are the line's own and stay (a pull moves past the hold's 10 px, and a drag drops the tap's click).
// A hold on it copies the whole chapter (`onCopy`, src/copy/useCopyHold.ts, useLongPress). Its tap area is 44 px tall (--lp-tap, mw-5r3p30.703), a hit box that paints nothing and reaches above the row, so the row is not clipped once it has slid in.
import { useEffect, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { NO_SELECT, useLongPress } from './ui/longPress';

/** How long the row takes to slide: `.place-box` in src/index.css. */
const SLIDE_MS = 200;

export function PlaceLine({ title, at, visible = true, floor = false, room, door, pull, onOpen, onCopy }: { title: string; at: string; visible?: boolean; floor?: boolean; room?: string; door?: ReactNode; pull?: { onPointerDown: (e: ReactPointerEvent) => void }; onOpen?: () => void; onCopy?: () => void }) {
  const press = useLongPress(() => onOpen?.(), () => onCopy?.());
  // `drawn`: in the page, from the moment it is wanted until it has slid out. A row wanted while the page is up slides in (`slides`, a CSS animation that
  // starts with the bars' own slide, so the box never grows past its end); one drawn with the Reader is at full height from the start.
  const [drawn, setDrawn] = useState(visible);
  const [slides, setSlides] = useState(false);
  // adjusting state while rendering: the row is in the page as soon as it is wanted
  if (visible && !drawn) {
    setDrawn(true);
    setSlides(true);
  }
  useEffect(() => {
    if (visible) return undefined;
    const gone = setTimeout(() => setDrawn(false), SLIDE_MS);
    return () => clearTimeout(gone);
  }, [visible]);
  // the slide is over after SLIDE_MS: the row is then no longer clipped, so the line's tap area can reach above it (`.place-box` in src/index.css)
  useEffect(() => {
    if (!slides) return undefined;
    const over = setTimeout(() => setSlides(false), SLIDE_MS);
    return () => clearTimeout(over);
  }, [slides]);
  if (!drawn) return null;
  return (
    <div className="place-box" style={room ? { minHeight: room } : undefined} data-slides={slides ? '' : undefined} data-closed={visible ? undefined : ''} aria-hidden={visible ? undefined : true} inert={!visible} {...pull}>
      <div className="place-inner">
        {onOpen ? (
          <button type="button" {...(onCopy ? press : { onClick: onOpen })} data-place-line data-tap data-floor={floor ? '' : undefined} data-door={door ? '' : undefined} style={room ? { paddingInline: `max(1rem, ${room})` } : undefined} className={`place-line block ${door ? '' : 'w-full'} ${onCopy ? NO_SELECT : ''}`}>
            <span className="underline decoration-dotted underline-offset-2">
              {title} · {at}
            </span>
          </button>
        ) : (
          <p data-place-line data-floor={floor ? '' : undefined} data-door={door ? '' : undefined} style={room ? { paddingInline: `max(1rem, ${room})` } : undefined} className="place-line">
            {title} · {at}
          </p>
        )}
        {door}
      </div>
    </div>
  );
}
