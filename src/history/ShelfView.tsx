// src/history/ShelfView.tsx — the Shelf on History's screen (mw-fi2wq9i.7; the design is the vault's plans/lampas-history-2026-12-23/design.md): the books in his Book order, glowing with the time spent
// in each over the days shown (Shelf.tsx draws them). A tapped book brings out the chapters he read, most time first; a tapped chapter lists its visits, newest first, and each opens in the Reader at its
// verse. The address keeps the book and the chapter (src/nav/route.ts historyViewOf), so the first book and a chapter are each a step the phone's Back undoes, and Back from the Reader finds them again.
// Another book takes the open one's entry, however many he tries.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { booksInOrder, TANAKH_PARTS } from '../data/canonOrder';
import { bookOf, NT_BOOKS } from '../data/books';
import type { HistoryPlace, HistoryStop } from '../data/db';
import { openAtVerse } from '../nav/readerRequest';
import { historyHash, historyViewOf, openHash, openReader, showHistory, type HistoryView } from '../nav/route';
import { useSetting } from '../settings/store';
import { verseNumbersSetting } from '../settings/definitions/verseNumbers';
import { useBookOrder } from '../settings/useBookOrder';
import { useDoorRoom } from '../tutor/doorRoom';
import { focusQuietly } from '../ui/focus';
import type { Means } from './journey';
import { Shelf, type ShelfBook, type ShelfSection } from './Shelf';
import { arrivalOf, chapterTimes, chapterVisits, shelfBooks, timeByBook, verseOfVisit, visitsInside, type HowReached } from './shelfTime';
import { stayed } from './threadLayout';
import { placeName } from './useJourney';
import type { Shown } from './window';

/** The names on the shelf's edges in the Jewish order; the Christian order has none, and its shelves break where Shelf.tsx does. */
const JEWISH_SECTIONS: readonly ShelfSection[] = [
  ...TANAKH_PARTS.map((part) => ({ name: part.heading, codes: part.codes })),
  { name: 'New Testament', codes: NT_BOOKS.map((b) => b.code) },
];

const MEANS_SAID: Record<Means, string> = {
  reference: 'By a reference',
  search: 'By a search',
  picker: 'From Choose a chapter',
  plan: 'From the reading plan',
  talk: 'From a talk',
  'go-to': 'By Go to',
  back: 'By the phone’s Back',
  other: 'Opened',
};

const bookName = (code: string): string => bookOf(code)?.name ?? code;

interface Props {
  shown: Shown;
  view: HistoryView;
  from: number;
  to: number;
  /** the stops kept since `from`, with this tab's own */
  stops: readonly HistoryStop[];
}

export function ShelfView({ shown, view, from, to, stops }: Props) {
  const order = useBookOrder();
  const inside = useMemo(() => visitsInside(stops, from, to), [stops, from, to]);
  const books = useMemo(
    () => shelfBooks(inside, booksInOrder(order).map((b) => ({ code: b.code, name: b.name, length: b.chapters }))),
    [inside, order],
  );
  if (view.book !== undefined && view.chapter !== undefined) return <Visits book={view.book} chapter={view.chapter} inside={inside} stops={stops} />;
  return <Books shown={shown} open={view.book} books={books} sections={order === 'jewish' ? JEWISH_SECTIONS : undefined} inside={inside} />;
}

/** The shelf, with the open book's chapters under it. */
function Books({ shown, open, books, sections, inside }: { shown: Shown; open?: string; books: ShelfBook[]; sections?: readonly ShelfSection[]; inside: HistoryStop[] }) {
  const box = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(0);
  const finger = useRef(false);

  useLayoutEffect(() => {
    const el = box.current!;
    const look = () => setHeight(el.clientHeight);
    look();
    const watch = typeof ResizeObserver === 'function' ? new ResizeObserver(look) : undefined;
    watch?.observe(el);
    return () => watch?.disconnect();
  }, []);

  /** The open book in sight: the chapters under the shelf take some of its room. Never while a finger is on it, or the spines would slide from under it. */
  const bring = useCallback(() => {
    if (!finger.current) box.current?.querySelector('button[aria-current]')?.scrollIntoView?.({ block: 'nearest' });
  }, []);
  useEffect(bring, [bring, open, height]);
  const lift = () => {
    finger.current = false;
    requestAnimationFrame(bring);
  };

  function pick({ code }: ShelfBook) {
    const now = historyViewOf(window.location.hash);
    if (now.book === code) return;
    const next = { shelf: true, book: code };
    if (now.book === undefined) openHash(historyHash(shown, next));
    else showHistory(shown, next);
  }

  return (
    <main className="flex min-h-0 flex-1 flex-col">
      <div ref={box} className="min-h-24 flex-1 overflow-hidden" onPointerDownCapture={() => (finger.current = true)} onPointerUp={lift} onPointerCancel={lift} onPointerLeave={() => (finger.current = false)}>
        <Shelf books={books} sections={sections} height={height} open={open} onPick={pick} />
      </div>
      {open === undefined ? null : <Chapters shown={shown} book={open} time={timeByBook(inside).get(open) ?? 0} chapters={chapterTimes(inside, open)} />}
    </main>
  );
}

function Chapters({ shown, book, time, chapters }: { shown: Shown; book: string; time: number; chapters: Array<{ chapter: number; time: number }> }) {
  const name = bookName(book);
  const room = useDoorRoom();
  return (
    <section aria-label={`${name}, chapters read`} className="max-h-1/2 shrink-0 overflow-y-auto overscroll-contain border-t border-line px-3 py-2">
      {chapters.length === 0 ? (
        <p className="py-2 text-muted">You read nothing of {name} in the days shown.</p>
      ) : (
        <>
          <h2 className="pb-2 text-lg font-bold">
            {name} <span className="pl-1 text-base font-normal text-muted">{stayed(time).short}</span>
          </h2>
          <ul className={`flex flex-wrap gap-2 ${room}`}>
            {chapters.map((c) => (
              <li key={c.chapter}>
                <button
                  type="button"
                  aria-label={`${placeName({ book, chapter: c.chapter })}, ${stayed(c.time).short}`}
                  onClick={() => openHash(historyHash(shown, { shelf: true, book, chapter: c.chapter }))}
                  className="flex min-h-14 min-w-16 flex-col items-center justify-center rounded-xl border border-line bg-surface px-2 active:bg-line"
                >
                  <span className="text-lg font-bold">{c.chapter}</span>{' '}
                  <span className="text-xs text-muted">{stayed(c.time).short}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

const openVisit = (book: string, chapter: number, verse: number | undefined): void => {
  if (verse === undefined) openReader({ book, chapter }, { means: 'other' });
  else openAtVerse(book, chapter, verse, false, { means: 'other' });
};

/** A moment as his phone writes it: 'Monday, December 21 · 7:10 AM', with the year when it is not this one. */
function when(at: number): string {
  const year = new Date(at).getFullYear() === new Date(Date.now()).getFullYear() ? undefined : 'numeric';
  const day = new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric', year }).format(at);
  return `${day} · ${new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(at)}`;
}

/** One chapter's visits, newest first. `inside` are the visits of the days shown; `stops` all there are, which say how he got to each. */
function Visits({ book, chapter, inside, stops }: { book: string; chapter: number; inside: HistoryStop[]; stops: readonly HistoryStop[] }) {
  const numbering = useSetting(verseNumbersSetting);
  const heading = useRef<HTMLHeadingElement>(null);
  // each row ends in a button, which the floating ? would stand over
  const room = useDoorRoom();
  useEffect(() => focusQuietly(heading.current), []);
  const whole = useMemo(() => new Map(stops.map((s) => [s.id, s])), [stops]);
  const found = chapterVisits<HistoryPlace>(inside, book, chapter);
  const title = placeName({ book, chapter });
  const total = found.reduce((sum, { visit }) => sum + visit.length, 0);
  const said = (how: HowReached<HistoryPlace>): string => {
    if (how.by === 'away') return 'Heard while you were elsewhere in the app';
    if (how.by === 'again') return 'Came back to it';
    if (how.by === 'turn') return `Turned from ${placeName(how.from, numbering)}`;
    return how.from ? `${MEANS_SAID[how.means]} from ${placeName(how.from, numbering)}` : MEANS_SAID[how.means];
  };
  return (
    <main className="screen min-h-0 flex-1 px-4">
      <h2 ref={heading} tabIndex={-1} className="pt-3 pb-1 text-lg font-bold">
        {title} {found.length === 0 ? null : <span className="pl-1 text-base font-normal text-muted">{stayed(total).short}</span>}
      </h2>
      {found.length === 0 ? (
        <p className="py-2 text-muted">You read nothing of {title} in the days shown.</p>
      ) : (
        <ol aria-label={`Visits to ${title}`}>
          {found.map(({ stop, visit }) => {
            // the stop with all its visits: what came before this one says how he got to it
            const all = whole.get(stop.id)!;
            const verse = verseOfVisit(all, visit);
            const place = placeName({ book, chapter, ...(verse !== undefined && { verse }) }, numbering);
            const date = when(visit.start);
            return (
              <li key={`${stop.id} ${visit.start}`} className={`flex items-center gap-3 border-b border-line py-3 ${room}`}>
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{date}</p>
                  <p>
                    {stayed(visit.length).short} · {visit.listened ? 'Listened' : 'Read'} · {place}
                  </p>
                  <p className="text-muted">{said(arrivalOf(all, visit))}</p>
                </div>
                <button
                  type="button"
                  aria-label={`Open ${place}, ${date}`}
                  onClick={() => openVisit(book, chapter, verse)}
                  className="min-h-12 min-w-16 shrink-0 rounded-xl border border-line bg-surface px-3 font-medium text-accent active:bg-line"
                >
                  Open
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </main>
  );
}
