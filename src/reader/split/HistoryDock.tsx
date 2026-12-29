// src/reader/split/HistoryDock.tsx — History beside the passage (mw-fi2wq9i.10; the vault's plans/lampas-history-2026-12-23, split/split.png): the dock's body while it holds History. The thread
// (src/history/Thread.tsx) of the last seven days, reaching further back when the stop he is on is older; a tap on a stop takes the passage there and the thread stays, with 'You are here' on it.
// Or the Shelf (src/history/Shelf.tsx), with lower spines, over all he has read: a tapped spine brings out the book's chapters he read, most time first, and a tapped chapter opens in the passage.
// The dock's handle row holds the switch between the two ('Shelf', Dock.tsx); the clock of the foot row asks for 'You are here' by counting `seek` up.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { bookOf } from '../../data/books';
import { booksInOrder } from '../../data/canonOrder';
import type { HistoryStop } from '../../data/db';
import { startOfDay } from '../../data/startOfDay';
import { current, within } from '../../history/journey';
import { journeyNow, openStop, watchJourney } from '../../history/live';
import { Shelf } from '../../history/Shelf';
import { chapterTimes, JEWISH_SECTIONS, shelfBooks, timeByBook } from '../../history/shelfTime';
import { Thread, type ThreadPlace } from '../../history/Thread';
import { stayed } from '../../history/threadLayout';
import { placeName } from '../../history/useJourney';
import { useStops, useToday } from '../../history/useStops';
import { spanOf } from '../../history/window';
import { openReader } from '../../nav/route';
import type { VerseNumbers } from '../../settings/definitions/verseNumbers';
import { useBookOrder } from '../../settings/useBookOrder';
import { useDoorRoom } from '../../tutor/doorRoom';

interface Props {
  face: 'thread' | 'shelf';
  /** the dock's scroll box, whose height the Shelf takes */
  box: HTMLElement | null;
  numbering?: VerseNumbers;
  /** counted up each time the clock asks for 'You are here' */
  seek: number;
}

export function HistoryDock({ face, ...props }: Props) {
  return face === 'shelf' ? <DockedShelf box={props.box} /> : <DockedThread {...props} />;
}

/** The book whose chapters are out on the docked Shelf: kept here, for the Reader is made again with each chapter he opens. */
let pulled: string | undefined;

function DockedThread({ numbering, seek }: Omit<Props, 'face' | 'box'>) {
  const midnight = useToday();
  const journey = useSyncExternalStore(watchJourney, journeyNow);
  const since = current(journey?.here === undefined ? undefined : journey.stops.get(journey.here))?.start;
  const from = Math.min(spanOf('week', midnight).from, since === undefined ? Infinity : startOfDay(since));
  const read = useStops(from);
  const stops = useMemo(() => read && within(read.stops, from, Infinity), [read, from]);
  const nameOf = useCallback((place: ThreadPlace) => placeName(place, numbering), [numbering]);
  const root = useRef<HTMLDivElement>(null);
  const here = read?.here;
  const bring = (block: ScrollLogicalPosition) => root.current?.querySelector('[data-stop][aria-current]')?.scrollIntoView?.({ block });
  // the thread again: the Shelf opens on its books next time, not on the chapters of one
  useEffect(() => void (pulled = undefined), []);
  // a new 'You are here' is kept in sight; the thread itself goes to it as it opens
  useEffect(() => void bring('nearest'), [here]);
  useEffect(() => void (seek > 0 && bring('center')), [seek]);
  if (!stops) return null;
  return (
    <div ref={root} className="pt-2">
      {stops.length === 0 ? (
        <p className="px-4 py-1 text-base text-muted">The places you open are drawn here.</p>
      ) : (
        <Thread stops={stops} here={here} from={from} placeName={nameOf} onOpen={openStop} still />
      )}
    </div>
  );
}

/** The height of the dock's scroll box, as it is now. */
function useHeight(box: HTMLElement | null): number {
  const [height, setHeight] = useState(0);
  useLayoutEffect(() => {
    if (!box) return;
    const look = () => setHeight(box.clientHeight);
    look();
    if (typeof ResizeObserver !== 'function') return;
    const watch = new ResizeObserver(look);
    watch.observe(box);
    return () => watch.disconnect();
  }, [box]);
  return height;
}

function DockedShelf({ box }: { box: HTMLElement | null }) {
  const read = useStops(0);
  const order = useBookOrder();
  const height = useHeight(box);
  const [open, setOpen] = useState(pulled);
  const books = useMemo(() => read && shelfBooks(read.stops, booksInOrder(order).map((b) => ({ code: b.code, name: b.name, length: b.chapters }))), [read, order]);
  const pull = (book: string | undefined) => {
    pulled = book;
    setOpen(book);
  };
  if (!read || !books) return null;
  if (open !== undefined) return <Chapters book={open} stops={read.stops} onShelf={() => pull(undefined)} />;
  return <Shelf books={books} sections={order === 'jewish' ? JEWISH_SECTIONS : undefined} height={height} short onPick={(book) => pull(book.code)} />;
}

function Chapters({ book, stops, onShelf }: { book: string; stops: readonly HistoryStop[]; onShelf: () => void }) {
  const name = bookOf(book)?.name ?? book;
  const room = useDoorRoom();
  const time = timeByBook(stops).get(book) ?? 0;
  const chapters = chapterTimes(stops, book);
  const back = useRef<HTMLButtonElement>(null);
  useEffect(() => back.current?.focus({ preventScroll: true }), []);
  return (
    <section aria-label={`${name}, chapters read`} className="px-3 pb-3">
      {/* large text: the name goes to a line of its own when it does not fit beside the button, and is never cut (mw-fnvjof.17.553) */}
      <div data-door-clear className="flex flex-wrap items-center gap-x-3">
        <button ref={back} type="button" onClick={onShelf} className="min-h-11 min-w-11 shrink-0 rounded-xl px-2 text-base font-medium text-accent active:bg-line">
          ‹ All books
        </button>
        <h2 className="min-w-0 grow break-words text-lg font-bold">
          {name} {chapters.length === 0 ? null : <span className="pl-1 text-base font-normal text-muted">{stayed(time).short}</span>}
        </h2>
      </div>
      {chapters.length === 0 ? (
        <p className="py-2 text-muted">You have read nothing of {name}.</p>
      ) : (
        <ul className={`flex flex-wrap gap-2 pt-1 ${room}`}>
          {chapters.map((c) => (
            <li key={c.chapter}>
              <button
                type="button"
                aria-label={`${placeName({ book, chapter: c.chapter })}, ${stayed(c.time).short}`}
                onClick={() => openReader({ book, chapter: c.chapter }, { means: 'other' })}
                className="flex min-h-14 min-w-16 flex-col items-center justify-center rounded-xl border border-line bg-canvas px-2 active:bg-line"
              >
                <span className="text-lg font-bold">{c.chapter}</span> <span className="text-xs text-muted">{stayed(c.time).short}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
