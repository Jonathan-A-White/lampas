// src/history/HistoryScreen.tsx — History (#/history, mw-fi2wq9i.5, a row of Tools; the design is the vault's plans/lampas-history-2026-12-23/design.md): Places and Talks at the top, and Places opens on
// the journey, the thread of where he has been (src/history/Thread.tsx), at 'You are here'. He looks at a day, a week, a month, all of it, or any day; the address keeps which (src/nav/route.ts historyOf),
// so Back from a place he opened finds the same days. The stops are those kept and this tab's own (useStops.ts); a tap opens one (live.ts openStop). A time he talked with the tutor about its passage
// carries a mark that opens that talk (talkMarks.ts).
// Talks (mw-fi2wq9i.9, Talks.tsx) is every conversation kept, at the address #/conversations. The two share one history entry, as the views do, and a side once shown stays drawn, unseen, while the other
// is up: each keeps its search and its scroll. The menu at the top of Places (YourHistory.tsx, mw-fi2wq9i.12) downloads, brings in, pauses and deletes.
// Places has three views, chosen at the foot: the Journey (the thread), the List with its search (PlacesList.tsx, mw-fi2wq9i.8) and the Shelf (ShelfView.tsx, mw-fi2wq9i.7), which the address keeps too.
import { useLiveQuery } from 'dexie-react-hooks';
import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
import type { HistoryStop } from '../data/db';
import { backTo, historyOf, historyViewOf, navigate, replaceHash, routeOf, showHistory, useAddress, type HistoryView } from '../nav/route';
import { previousAddress } from '../nav/lastRoute';
import { HeaderButton, ScreenHeader } from '../ScreenHeader';
import { bookOf } from '../data/books';
import { listTurnTimes } from '../data/repositories/talks';
import { historyTutorSetting } from '../settings/definitions/historyTutor';
import { verseNumbersSetting } from '../settings/definitions/verseNumbers';
import { useHandAtOnce } from '../settings/hand';
import { talkLabel } from '../share/talkPlace';
import { useSetting } from '../settings/store';
import { ToolBack } from '../ToolBack';
import { useReportScreen } from '../tutor/screenContext';
import { leaveSheetsThen } from '../ui/sheetBack';
import { openStop } from './live';
import { useHistoryPaused } from './paused';
import { PlacesList } from './PlacesList';
import { ShelfView } from './ShelfView';
import { talkMarks } from './talkMarks';
import { OpenConversation, Talks } from './Talks';
import { Thread, type ThreadPlace } from './Thread';
import { placeName } from './useJourney';
import { useStops, useToday } from './useStops';
import { spanOf, stopsIn, type Shown } from './window';
import { ChoosingNote, PausedNote, PickedSheet, YourHistory, type Picked } from './YourHistory';

const RANGES = [['day', 'Day'], ['week', 'Week'], ['month', 'Month'], ['all', 'All']] as const;

/** A moment's date as a date input writes it, '2026-12-21', in his zone. */
function dateOf(at: number): string {
  const d = new Date(at);
  const two = (n: number): string => String(n).padStart(2, '0');
  return `${String(d.getFullYear()).padStart(4, '0')}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

/** 'Monday, December 21', as his phone writes it, with the year when it is not this one. */
function dayName(date: string, today: string, length: 'long' | 'short'): string {
  const year = date.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric';
  return new Intl.DateTimeFormat(undefined, { ...(length === 'long' && { weekday: 'long' }), day: 'numeric', month: length, year, timeZone: 'UTC' }).format(Date.parse(`${date}T00:00:00Z`));
}

/** What is said of days with no place in them. */
function nothingIn(shown: Shown, today: string): string {
  if (typeof shown === 'object') return `You opened no place on ${dayName(shown.on, today, 'long')}.`;
  return shown === 'day' ? 'You have opened no place today yet.' : `You opened no place in the last ${shown === 'week' ? 'seven' : 'thirty'} days.`;
}

const tab = (on: boolean): string => `min-h-12 min-w-12 border-b-2 px-2 text-base ${on ? 'border-accent font-bold text-fg' : 'border-transparent text-muted active:bg-line'}`;

/** Places | Talks. Choosing one changes the entry he is on, so one Back leaves History from either. */
function Views({ talks, places }: { talks: boolean; places: string }) {
  const view = (on: boolean): string => `min-h-12 min-w-12 flex-1 px-2 text-lg font-medium ${on ? 'bg-accent text-accent-fg' : 'text-fg active:bg-line'}`;
  return (
    <nav aria-label="History" className="mx-4 mt-3 flex shrink-0 overflow-hidden rounded-xl border border-line">
      <button type="button" aria-current={talks ? undefined : 'page'} onClick={() => talks && replaceHash(places)} className={view(!talks)}>
        Places
      </button>
      <button type="button" aria-current={talks ? 'page' : undefined} onClick={() => talks || navigate('conversations', { replace: true })} className={view(talks)}>
        Talks
      </button>
    </nav>
  );
}

/** Any day: the phone's own calendar, opened by a tap anywhere on the button that is drawn under it. */
function DayPicker({ day, today }: { day?: string; today: string }) {
  // by the finger, the day once chosen has done with the box; the ring of the keyboard's place would stay round it
  const tapped = useRef(false);
  return (
    <span className={`relative ml-auto inline-flex items-center justify-center gap-1.5 rounded-t-md has-focus-visible:outline-2 has-focus-visible:outline-accent ${tab(day !== undefined)}`}>
      <svg aria-hidden="true" viewBox="0 0 24 24" width={24} height={24} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
        <rect x={3.5} y={5} width={17} height={15.5} rx={2.5} />
        <path d="M3.5 10h17M8 3v4M16 3v4" />
      </svg>
      {day === undefined ? null : <span aria-hidden="true">{dayName(day, today, 'short')}</span>}
      <input
        type="date" aria-label={day === undefined ? 'Choose a day' : `Choose a day, now ${dayName(day, today, 'long')}`} value={day ?? ''} max={today}
        onChange={(event) => {
          if (tapped.current) event.target.blur();
          showHistory(event.target.value === '' || event.target.value >= today ? 'day' : { on: event.target.value });
        }}
        onKeyDown={() => (tapped.current = false)}
        onClick={(event) => {
          tapped.current = true;
          // a desktop browser opens its calendar only from the little mark at the end; where one is refused or is open already, the box is typed in
          try {
            event.currentTarget.showPicker();
          } catch {
            /* as above */
          }
        }}
        className="absolute inset-0 h-full w-full cursor-pointer text-base opacity-0"
      />
    </span>
  );
}

/** The days with no place in them: the last day before them that has one, one tap away; with nothing kept at all, what will be here. */
function Nothing({ shown, today, earlier, never }: { shown: Shown; today: string; earlier?: HistoryStop; never: boolean }) {
  if (never) return <p className="px-8 pt-10 text-center text-lg text-balance text-muted">As you read, every place you open is drawn here, with the way you went from one to the next.</p>;
  const visit = earlier?.visits.at(-1);
  const last = visit && dateOf(visit.start);
  return (
    <div className="px-8 pt-10 text-center text-lg">
      <p className="text-balance text-muted">{nothingIn(shown, today)}</p>
      {last === undefined ? null : (
        <button type="button" onClick={() => showHistory({ on: last })} className="mt-4 min-h-12 rounded-xl border border-line bg-surface px-4 font-medium text-accent active:bg-line">
          See {dayName(last, today, 'long')}
        </button>
      )}
    </div>
  );
}

function Places({ shown, midnight, today, onTalk, onPick }: { shown: Shown; midnight: number; today: string; onTalk: (ref: string) => void; onPick?: (stop: HistoryStop, at: number) => void }) {
  const { from, to } = useMemo(() => spanOf(shown, midnight), [shown, midnight]);
  const read = useStops(from);
  const stops = useMemo(() => read && stopsIn(read.stops, shown, midnight), [read, shown, midnight]);
  const numbering = useSetting(verseNumbersSetting);
  const nameOf = useCallback((place: ThreadPlace) => placeName(place, numbering), [numbering]);
  // read before the thread is drawn, so no mark moves it afterwards
  const turns = useLiveQuery(() => listTurnTimes().catch(() => []), []);
  const talkOf = useMemo(() => turns && talkMarks(turns), [turns]);
  const hand = useHandAtOnce();
  if (!read || !stops || !talkOf) return null;
  if (stops.length === 0) return <Nothing shown={shown} today={today} earlier={read.earlier} never={read.stops.length === 0 && !read.earlier} />;
  return <Thread stops={stops} here={read.here} from={from} to={to} placeName={nameOf} onOpen={openStop} onPick={onPick} talkOf={talkOf} onTalk={onTalk} talkName={talkLabel} doorLeft={hand === 'left'} />;
}

/** Journey | List | Shelf, the three views of Places, at the foot. Each is as wide as its word at least: at large text what does not fit the row goes to the next (mw-fnvjof.17.551). */
function PlaceViews({ open, shown }: { open: HistoryView; shown: Shown }) {
  const views = [
    ['Journey', !open.shelf && !open.list, { shelf: false }],
    ['List', open.list === true, { shelf: false, list: true }],
    ['Shelf', open.shelf, { shelf: true }],
  ] as const;
  return (
    <nav aria-label="Places view" className="flex shrink-0 flex-wrap gap-2 border-t border-line px-3 pt-2 pb-[calc(0.5rem+var(--lp-bar-inset))]">
      {views.map(([label, on, view]) => (
        // the view he is on is not asked for again: in the Shelf that would shut the book he has open
        <button key={label} type="button" aria-current={on ? 'page' : undefined} onClick={() => on || showHistory(shown, view)} className={`min-h-12 min-w-fit flex-1 rounded-xl px-2 text-base ${on ? 'bg-surface font-bold text-accent' : 'text-muted active:bg-line'}`}>
          {label}
        </button>
      ))}
    </nav>
  );
}

/** Back up one level of the Shelf: a step Back when the entry behind is that level, else (a reload left nothing behind) the level in this entry's place. */
function stepUp(shown: Shown, to: HistoryView): void {
  const behind = previousAddress();
  const there = behind !== null && routeOf(behind) === 'history' ? historyViewOf(behind) : undefined;
  if (there && there.shelf === to.shelf && there.book === to.book && there.chapter === to.chapter) window.history.back();
  else showHistory(shown, to);
}

/** Back to where History was opened from: Settings (its Conversations row), Tools, else the Reader. */
function Leave() {
  const behind = previousAddress();
  if (behind !== null && routeOf(behind) === 'settings') return <HeaderButton onClick={() => backTo('settings')}>‹ Settings</HeaderButton>;
  return <ToolBack fallback="home" label="‹ Reader" />;
}

/** The header's back button: in a book or a chapter of the Shelf, the step up; else back to where History was opened from. */
function Up({ view, shown }: { view: HistoryView; shown: Shown }) {
  if (view.book === undefined) return <Leave />;
  const to = view.chapter === undefined ? { shelf: true } : { shelf: true, book: view.book };
  return <HeaderButton onClick={() => stepUp(shown, to)}>‹ {view.chapter === undefined ? 'Shelf' : (bookOf(view.book)?.name ?? view.book)}</HeaderButton>;
}

/** The Shelf over the days shown. */
function ShelfPlaces({ shown, view, midnight }: { shown: Shown; view: HistoryView; midnight: number }) {
  const { from, to } = useMemo(() => spanOf(shown, midnight), [shown, midnight]);
  const read = useStops(from);
  if (!read) return <main className="min-h-0 flex-1" />;
  return <ShelfView shown={shown} view={view} from={from} to={to} stops={read.stops} />;
}

/** What the tutor is told of Places: what he looks at, and nothing of where he has been, which it reads only when it asks (the fact `visited`) and while Settings > Tutor may see History is On. Off, the days
 * he picked are left out too, being a time of his (mw-fi2wq9i.11). On Talks the screen is Conversations, as it was. */
function PlacesReport({ shown, view, today }: { shown: Shown; view: HistoryView; today: string }) {
  const seen = useSetting(historyTutorSetting);
  // the List is of every day: its search takes the time
  const days = { label: 'Days shown', value: view.list ? 'All' : typeof shown === 'object' ? dayName(shown.on, today, 'long') : RANGES.find(([value]) => value === shown)![1] };
  useReportScreen({ name: 'History', facts: [...(seen === 'on' ? [days] : []), { label: 'View', value: view.shelf ? 'Shelf' : view.list ? 'List' : 'Journey' }] });
  return null;
}

/** One side of History, the whole of the room under Places | Talks; unseen, it keeps its size, so its scroll. */
function Side({ on, children }: { on: boolean; children: ReactNode }) {
  return (
    <div className="absolute inset-0 flex flex-col" style={on ? undefined : { visibility: 'hidden' }}>
      {children}
    </div>
  );
}

export function HistoryScreen() {
  const address = useAddress();
  const talks = routeOf(address) === 'conversations';
  // the address Places last had: the days and the view it goes on showing while Talks is up
  const [places, setPlaces] = useState(talks ? '#/history' : address);
  if (!talks && places !== address) setPlaces(address);
  const [seen, setSeen] = useState({ places: !talks, talks });
  if (talks ? !seen.talks : !seen.places) setSeen({ places: true, talks: true });
  const [talk, setTalk] = useState<string | null>(null);
  const midnight = useToday();
  const today = dateOf(midnight);
  const key = JSON.stringify(historyOf(places));
  const shown = useMemo(() => JSON.parse(key) as Shown, [key]);
  const view = historyViewOf(places);
  const day = typeof shown === 'object' ? shown.on : undefined;
  const paused = useHistoryPaused();
  const numbering = useSetting(verseNumbersSetting);
  const [choosing, setChoosing] = useState(false);
  const [picked, setPicked] = useState<Picked | null>(null);
  const onPick = choosing ? (stop: HistoryStop, at: number) => setPicked({ stop, at }) : undefined;
  // a place is picked on the Journey or the List: from the Shelf he is taken to the Journey, once the menu's own entry has gone
  const choose = (): void => {
    setChoosing(true);
    if (view.shelf) leaveSheetsThen(() => showHistory(shown, { shelf: false }));
  };
  return (
    <>
      {talks ? null : <PlacesReport shown={shown} view={view} today={today} />}
      <ScreenHeader title="History" back={talks ? <Leave /> : <Up view={view} shown={shown} />} action={talks ? undefined : <YourHistory onChoose={choose} />} />
      <Views talks={talks} places={places} />
      <div className="relative min-h-0 flex-1">
        {seen.places ? (
          <Side on={!talks}>
            {paused ? <PausedNote /> : null}
            {choosing && !view.shelf ? <ChoosingNote onDone={() => setChoosing(false)} /> : null}
            {view.list ? null : (
              <div role="group" aria-label="Days shown" className="flex shrink-0 flex-wrap gap-x-1 border-b border-line px-3 pt-1">
                {RANGES.map(([value, label]) => (
                  <button key={value} type="button" aria-pressed={shown === value} onClick={() => showHistory(value)} className={tab(shown === value)}>
                    {label}
                  </button>
                ))}
                <DayPicker day={day} today={today} />
              </div>
            )}
            {view.list ? (
              <PlacesList midnight={midnight} onPick={onPick} />
            ) : view.shelf ? (
              <ShelfPlaces shown={shown} view={view} midnight={midnight} />
            ) : (
              // a box of its own for each choice of days: it opens at 'You are here', or at the top where that is not among them, and draws itself in
              <main key={key} className="screen min-h-0 flex-1">
                <div className="pt-3">
                  <Places shown={shown} midnight={midnight} today={today} onTalk={setTalk} onPick={onPick} />
                </div>
              </main>
            )}
            <PlaceViews open={view} shown={shown} />
          </Side>
        ) : null}
        {seen.talks ? (
          <Side on={talks}>
            <Talks />
          </Side>
        ) : null}
      </div>
      {talk ? <OpenConversation open={talk} onClose={() => setTalk(null)} /> : null}
      {picked ? <PickedSheet picked={picked} numbering={numbering} onClose={() => setPicked(null)} /> : null}
    </>
  );
}
