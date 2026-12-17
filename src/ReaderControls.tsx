// src/ReaderControls.tsx — the Reader's actions that are otherwise a gesture, each as a button with a name (mw-cwf538.4, the epic 'Lampas for every age and every
// ability'; docs/accessibility.md 'Gesture-only actions'): the two-finger tap that shows or puts away the Immersive reader's bars, going in and out of the
// Immersive reader (Settings > Immersive reader), and with Turn pages the tap on the outer thirds and the swipe that turn a page; with the split open the drag of its divider (Larger split, Smaller split)
// and its Close (Close the split); with the timeline in the dock the drag that moves it through time (Earlier, Later; mw-fnvjof.17.317.2). Previous page, Next page, Larger split, Smaller split, Earlier and Later carry `data-repeat`: they are meant to be tapped twice quickly, and the app-wide
// guard (src/ui/tapGuard.ts) drops the second quick tap on any other control. They are out of sight (one
// pixel, clipped: `.reveal-on-focus` in src/index.css) until the keyboard or a screen reader's focus reaches one, and then the row shows at the top of the
// screen: a sighted reader on a touch screen sees nothing new, and TalkBack finds them as buttons. A button that changes what it is (Leave / Start immersive
// reading) stays the same element, so focus stays on it. While a verse left for a cross-reference is behind him, 'Back to Ezra 3:11' is the row's first: the chip '‹ Ezra 3:11' (mw-fnvjof.17.431).
import { setImmersive } from './data/repositories';
import { announce } from './ui/live';

const BUTTON = 'min-h-11 rounded-xl border border-line bg-surface px-4 text-base font-medium text-accent active:bg-line aria-disabled:text-muted';

export interface PageControls {
  /** the page shown, from 1 */
  page: number;
  count: number;
  /** a chapter stands before this one, and one after it: the first page turns back, and the last forward, into it (mw-5r3p30.620) */
  chapterBefore: boolean;
  chapterAfter: boolean;
  turn(by: 1 | -1): void;
}

/** The split's divider as buttons: the drag of its handle row, which moves it by a tenth of the box, and the close that is otherwise a Close at the row's end (src/reader/split/). */
export interface SplitControls {
  larger(): void;
  smaller(): void;
  close(): void;
}

/** The timeline strip's drag left and right as buttons: each moves it by 40% of its width (src/timeline/). Its zoom has its own buttons at the ruler's end. */
export interface TimelineControls {
  earlier(): void;
  later(): void;
}

export function ReaderControls({ immersive, away, onBars, pages, inert, split, timeline, back }: {
  immersive: boolean;
  /** the Immersive reader's bars are out of view */
  away: boolean;
  /** shows the bars if away, puts them away if shown (the two-finger tap) */
  onBars(): void;
  /** with Turn pages: the page and its turning */
  pages: PageControls | null;
  /** a sheet is open over the Reader: nothing here is reachable */
  inert: boolean;
  /** with the split open: its divider and its close */
  split?: SplitControls | null;
  /** with the timeline in the dock: the move through time */
  timeline?: TimelineControls | null;
  /** with a verse left for a cross-reference behind him: its name ('Ezra 3:11') and the step back to it (the chip's) */
  back?: { label: string; go(): void } | null;
}) {
  const bars = () => {
    announce(away ? 'The bars are back' : 'The bars are away');
    onBars();
  };
  const mode = () => {
    announce(immersive ? 'Immersive reading is off' : 'Immersive reading is on');
    void setImmersive(immersive ? 'off' : 'on');
  };
  const turn = (by: 1 | -1) => {
    if (pages) pages.turn(by);
  };
  return (
    <div role="group" aria-label="Reading controls" inert={inert} data-reader-controls className="reveal-on-focus">
      {back ? (
        <button type="button" onClick={back.go} className={BUTTON}>
          {`Back to ${back.label}`}
        </button>
      ) : null}
      {pages ? (
        <>
          <button type="button" aria-disabled={pages.page <= 1 && !pages.chapterBefore ? true : undefined} onClick={() => turn(-1)} data-repeat className={BUTTON}>
            Previous page
          </button>
          <button type="button" aria-disabled={pages.page >= pages.count && !pages.chapterAfter ? true : undefined} onClick={() => turn(1)} data-repeat className={BUTTON}>
            Next page
          </button>
        </>
      ) : null}
      {immersive ? (
        <button type="button" onClick={bars} className={BUTTON}>
          {away ? 'Show the bars' : 'Put the bars away'}
        </button>
      ) : null}
      {split ? (
        <>
          <button type="button" onClick={split.larger} data-repeat className={BUTTON}>
            Larger split
          </button>
          <button type="button" onClick={split.smaller} data-repeat className={BUTTON}>
            Smaller split
          </button>
          <button type="button" onClick={split.close} className={BUTTON}>
            Close the split
          </button>
        </>
      ) : null}
      {timeline ? (
        <>
          <button type="button" onClick={timeline.earlier} data-repeat className={BUTTON}>
            Earlier
          </button>
          <button type="button" onClick={timeline.later} data-repeat className={BUTTON}>
            Later
          </button>
        </>
      ) : null}
      <button type="button" onClick={mode} className={BUTTON}>
        {immersive ? 'Leave immersive reading' : 'Start immersive reading'}
      </button>
    </div>
  );
}
