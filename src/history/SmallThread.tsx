// src/history/SmallThread.tsx — the last few places, risen from the Reader's foot when the clock between the arrows is tapped (mw-fi2wq9i.6; the vault's plans/lampas-history-2026-12-23,
// back-forward/foot-open.png): a small piece of the thread (Thread.tsx) about 'You are here', and 'History ›' under it. The sitting's first stop and the end of the branch are always among its rows,
// so what holding an arrow does can be reached from here. A tap on a row goes there and closes it; Escape, the phone's Back and a tap outside close it.
import { useCallback, useEffect, useId, useMemo, useState, useSyncExternalStore } from 'react';
import type { HistoryStop } from '../data/db';
import { startOfDay } from '../data/startOfDay';
import { navigate } from '../nav/route';
import type { VerseNumbers } from '../settings/definitions/verseNumbers';
import { useNoDoor } from '../tutor/door';
import { focusQuietly } from '../ui/focus';
import { leaveSheetsThen, useSheetBack } from '../ui/sheetBack';
import { useEscapeToClose } from '../ui/sheetDrag';
import { endOfBranch, firstOfSitting } from './journey';
import { journeyNow, openStop, watchJourney } from './live';
import { Thread, type ThreadPlace } from './Thread';
import { placeName } from './useJourney';

/** How many rows about 'You are here' it keeps to. */
const ROWS = 4;

/** The clock's time on the day it was opened ('7:10'), else the day ('Dec 21'). */
function whenFrom(today: number): (start: number) => string {
  const clock = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
  const day = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' });
  return (start) =>
    startOfDay(start) === today
      ? clock.formatToParts(start).filter((p) => p.type !== 'dayPeriod').map((p) => p.value).join('').trim()
      : day.format(start);
}

/** `bottom` is how far above the foot of the glass the row that opened it begins (px). */
export function SmallThread({ bottom, numbering, onClose }: { bottom: number; numbering?: VerseNumbers; onClose: () => void }) {
  useSheetBack(onClose);
  useEscapeToClose(onClose);
  useNoDoor(); // keeps no door (mw-fi2wq9i.6): a menu of places to go to, with nothing on it to ask about
  const heading = useId();
  // the clock, to give the keyboard back to: the row it stands in is inert while this is up, so the sheet's own return of focus finds nothing to take it
  const [opener] = useState(() => document.activeElement);
  useEffect(
    () => () => {
      setTimeout(() => {
        if (opener instanceof HTMLElement && opener.isConnected && document.activeElement === document.body) focusQuietly(opener);
      }, 0);
    },
    [opener],
  );
  const journey = useSyncExternalStore(watchJourney, journeyNow);
  const [openedAt] = useState(() => Date.now());
  const stops = useMemo(() => [...(journey?.stops.values() ?? [])], [journey]);
  const small = useMemo(() => {
    const keep = journey ? [firstOfSitting(journey, openedAt)?.id, endOfBranch(journey)?.id].flatMap((id) => id ?? []) : [];
    return { rows: ROWS, keep, when: whenFrom(startOfDay(openedAt)) };
  }, [journey, openedAt]);
  const nameOf = useCallback((place: ThreadPlace) => placeName(place, numbering), [numbering]);
  const open = (stop: HistoryStop) => leaveSheetsThen(() => openStop(stop));
  return (
    <>
      <div data-recent-backdrop aria-hidden="true" onClick={onClose} className="fixed inset-0 z-30 bg-black/20" />
      <div
        role="dialog"
        aria-labelledby={heading}
        className="recent-places fixed inset-x-3 z-40 mx-auto flex max-w-md flex-col overflow-hidden rounded-3xl border border-line bg-surface shadow-lg"
        style={{ bottom: bottom + 4, maxHeight: `calc(100dvh - ${bottom + 16}px)` }}
      >
        <h2 id={heading} className="sr-only">
          Recent places
        </h2>
        <div className="min-h-0 overflow-y-auto overscroll-contain pt-1">
          {stops.length > 0 ? (
            <Thread stops={stops} here={journey?.here} placeName={nameOf} onOpen={open} small={small} />
          ) : (
            <p className="px-4 py-3 text-base text-muted">The places you open are drawn here.</p>
          )}
        </div>
        <button type="button" onClick={() => leaveSheetsThen(() => navigate('history'))} className="flex min-h-12 shrink-0 items-center justify-between border-t border-line px-5 text-left text-lg text-accent active:bg-line">
          History
          <span aria-hidden="true">›</span>
        </button>
      </div>
    </>
  );
}
