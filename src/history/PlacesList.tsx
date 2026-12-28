// src/history/PlacesList.tsx — the List of History's Places (mw-fi2wq9i.8, the vault's plans/lampas-history-2026-12-23/design.md): every stop kept, the last visited first, with one search box over them
// (search.ts: the heading, the book and reference, and the plain words for time). Each row says the place, its heading, when and how long, and a tap goes there (live.ts openStop). The List is of every
// day, so the Journey's Day, Week and Month are not drawn over it. What he typed stays on this history entry, so Back from a place he opened finds it.
import { useCallback, useMemo, useRef, useState } from 'react';
import { bookOf } from '../data/books';
import type { HistoryPlace, HistoryStop } from '../data/db';
import { parseTypedReference } from '../nav/links';
import { verseNumbersSetting } from '../settings/definitions/verseNumbers';
import { useSetting } from '../settings/store';
import { useDoorRoom } from '../tutor/doorRoom';
import { focusQuietly } from '../ui/focus';
import { openStop } from './live';
import { indexStops, searchStops, type Found } from './search';
import { headingOfVisits, stayed, titleOfVisits } from './threadLayout';
import { placeName } from './useJourney';
import { useStops } from './useStops';
import { calendarOf } from './window';

/** The rows drawn at once: a year of reading is thousands, and drawing them all would hold up each key. */
const PAGE = 100;

const DAY_MS = 86_400_000;

const bookName = (code: string): string => bookOf(code)?.name ?? code;
const bookNamed = (phrase: string): string | undefined => parseTypedReference(phrase)?.book;

interface Kept {
  historyQuery?: string;
}

/** 'Today 7:10 AM', 'Yesterday 9:02 PM', else 'Tue, Dec 22, 7:10 AM', with the year when it is not this one. */
function when(at: number, today: number): string {
  const clock = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(at);
  const then = calendarOf(at).today;
  if (then === today) return `Today ${clock}`;
  if (then === today - DAY_MS) return `Yesterday ${clock}`;
  const year = new Date(then).getUTCFullYear() === new Date(today).getUTCFullYear() ? undefined : 'numeric';
  return `${new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric', year }).format(at)}, ${clock}`;
}

/** `onPick`: given, a tap on a row picks its place, with when he was last there, and opens nothing (History's delete, mw-fi2wq9i.12). */
export function PlacesList({ midnight, onPick }: { midnight: number; onPick?: (stop: HistoryStop, at: number) => void }) {
  const read = useStops(-Infinity);
  const numbering = useSetting(verseNumbersSetting);
  const room = useDoorRoom();
  const box = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState(() => (window.history.state as Kept | null)?.historyQuery ?? '');
  const [count, setCount] = useState(PAGE);
  const calendar = useMemo(() => calendarOf(midnight), [midnight]);
  const index = useMemo(() => read && indexStops(read.stops, bookName), [read]);
  const found = useMemo(() => index && searchStops(index, query, calendar, bookNamed), [index, query, calendar]);
  const nameOf = useCallback((place: HistoryPlace) => placeName(place, numbering), [numbering]);

  const type = (text: string): void => {
    setQuery(text);
    setCount(PAGE);
    window.history.replaceState({ ...(window.history.state as object | null), historyQuery: text }, '');
  };

  if (!found || !read) return <main className="min-h-0 flex-1" />;
  if (read.stops.length === 0) {
    return (
      <main className="screen min-h-0 flex-1">
        <p className="px-8 pt-10 text-center text-lg text-balance text-muted">As you read, every place you open is listed here, the last one first.</p>
      </main>
    );
  }
  const searching = query.trim() !== '';
  return (
    <main className="flex min-h-0 flex-1 flex-col">
      <div className="shrink-0 px-3 pt-3 pb-1">
        <input
          ref={box}
          type="search"
          value={query}
          placeholder="Heading, book or time"
          aria-label="Search places"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="search"
          onChange={(event) => type(event.target.value)}
          // the phone's keyboard off the places it found
          onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
          className="min-h-12 w-full rounded-lg border border-line bg-surface px-3 text-base text-fg"
        />
        <p className="pt-1 text-sm text-muted" aria-live="polite">
          {found.length === 1 ? '1 place' : `${found.length} places`}
        </p>
      </div>
      {/* a new box for each search: it starts at the top */}
      <div key={query} className="screen min-h-0 flex-1">
        {searching && found.length === 0 ? (
          <div className="px-8 pt-8 text-center text-lg">
            <p className="text-balance text-muted">No place matches “{query.trim()}”.</p>
            <button
              type="button"
              onClick={() => {
                type('');
                focusQuietly(box.current);
              }}
              className="mt-4 min-h-12 rounded-xl border border-line bg-surface px-4 font-medium text-accent active:bg-line"
            >
              Clear the search
            </button>
          </div>
        ) : (
          <ul aria-label="Places">
            {found.slice(0, count).map((place) => (
              <Row key={place.stop.id} place={place} today={calendar.today} nameOf={nameOf} room={room} onPick={onPick} />
            ))}
          </ul>
        )}
        {found.length > count ? (
          <div className={`px-4 py-3 ${room}`}>
            <button type="button" onClick={() => setCount(count + PAGE)} className="min-h-12 w-full rounded-xl border border-line bg-surface font-medium text-accent active:bg-line">
              Show more
            </button>
          </div>
        ) : null}
      </div>
    </main>
  );
}

/** The button's name is what it shows, in the order it shows it. One column: with large text on a narrow phone a time beside the place would stand over it. */
function Row({ place: { stop, visits, last, length }, today, nameOf, room, onPick }: { place: Found<HistoryStop>; today: number; nameOf: (place: HistoryPlace) => string; room: string; onPick?: (stop: HistoryStop, at: number) => void }) {
  const heading = headingOfVisits(stop, visits);
  return (
    <li className="border-b border-line">
      <button type="button" data-place={stop.id} onClick={() => (onPick ? onPick(stop, last) : openStop(stop))} className={`block min-h-14 w-full py-2 pl-4 text-left wrap-break-word active:bg-line ${room}`}>
        <span data-title className="block font-bold">
          {titleOfVisits(stop.place, visits, nameOf)}{' '}
        </span>
        {heading === undefined ? null : <span className="block text-muted">{heading} </span>}
        <span className="block text-sm text-muted">
          {when(last, today)} · {stayed(length).short}
        </span>
      </button>
    </li>
  );
}
