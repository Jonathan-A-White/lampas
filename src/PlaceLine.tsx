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
// where the line's words stand, and takes no pixel of the text's box above it. `nav` is History's Back and Forward (src/history/FootNav.tsx, mw-fi2wq9i.4), at the other end; `hand` is the door's end.
// The row is 44 px tall (mw-fi2wq9i.4), so each control in it is a thumb's own size and none reaches up into the text. The line's box stands between the arrows and the door, so no two controls' boxes meet
// (tests/e2e/split-screen-walk.spec.ts); its words are centred on the glass while they fit so, then in the room between, and when the longest it will say there (`widest`) does not fit, the book goes by its
// `short` name; past that the line takes a second row.
// The row has no swipe of its own (mw-fnvjof.17.446): a swipe up from the foot is Android's way to Home and Recents, and it opened the split here once, so only the `door` button does.
// A hold on it copies the whole chapter (`onCopy`, src/copy/useCopyHold.ts, useLongPress). The row is not clipped once it has slid in, so the name of an arrow's place can stand above it.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { NO_SELECT, useLongPress } from './ui/longPress';

/** How long the row takes to slide: `.place-box` in src/index.css. */
const SLIDE_MS = 200;

/** The room the long name leaves clear beside it (px), or the short one is used: words that fill the line to its ends read as part of the arrows. */
const AIR_PX = 16;

/** True when `text`, on one row, has no room on the line. */
function useTooWide(text: string): [line: (el: HTMLElement | null) => void, ruler: (el: HTMLElement | null) => void, tooWide: boolean] {
  const line = useRef<HTMLElement | null>(null);
  const ruler = useRef<HTMLElement | null>(null);
  const [tooWide, setTooWide] = useState(false);
  useLayoutEffect(() => {
    const measure = () => setTooWide(line.current !== null && ruler.current !== null && ruler.current.offsetWidth + AIR_PX > line.current.clientWidth && line.current.clientWidth > 0);
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    // the window turned, the text size, the font arriving
    const watch = new ResizeObserver(measure);
    for (const el of [line.current, ruler.current]) if (el) watch.observe(el);
    return () => watch.disconnect();
  }, [text]);
  return [(el) => void (line.current = el), (el) => void (ruler.current = el), tooWide];
}

interface PlaceLineProps {
  title: string;
  at: string;
  /** the title with the book's short name, for a line too narrow for the long one */
  short?: string;
  /** the longest `at` this line will say, so the name does not change as he reads on */
  widest?: string;
  visible?: boolean;
  floor?: boolean;
  room?: string;
  door?: ReactNode;
  nav?: ReactNode;
  hand?: 'left' | 'right';
  onOpen?: () => void;
  onCopy?: () => void;
}

export function PlaceLine({ title, at, short = title, widest = at, visible = true, floor = false, room, door, nav, hand = 'right', onOpen, onCopy }: PlaceLineProps) {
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
  const longest = `${title} · ${widest}`;
  const [lineRef, rulerRef, tooWide] = useTooWide(longest);
  if (!drawn) return null;
  const named = tooWide ? short : title;
  return (
    <div className="place-box" style={room ? { minHeight: room } : undefined} data-slides={slides ? '' : undefined} data-closed={visible ? undefined : ''} aria-hidden={visible ? undefined : true} inert={!visible}>
      <div className="place-inner">
        {nav}
        <i ref={rulerRef} aria-hidden="true" className="place-ruler" data-text={longest} />
        {onOpen ? (
          <button ref={lineRef} type="button" {...(onCopy ? press : { onClick: onOpen })} data-place-line data-tap data-floor={floor ? '' : undefined} data-door={door ? hand : undefined} data-nav={nav ? '' : undefined} style={room ? { paddingInline: `max(1rem, ${room})` } : undefined} className={`place-line ${onCopy ? NO_SELECT : ''}`}>
            <span className="underline decoration-dotted underline-offset-2">
              {named} · {at}
            </span>
          </button>
        ) : (
          <p ref={lineRef} data-place-line data-floor={floor ? '' : undefined} data-door={door ? hand : undefined} data-nav={nav ? '' : undefined} style={room ? { paddingInline: `max(1rem, ${room})` } : undefined} className="place-line">
            <span>
              {named} · {at}
            </span>
          </p>
        )}
        {door}
      </div>
    </div>
  );
}
