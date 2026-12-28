// src/history/tutorFact.ts — what the tutor may read of History (mw-fi2wq9i.11, the vault's plans/lampas-history-2026-12-23/design.md): the fact `visited` of src/tutor/registry.ts. It is read only when an
// answer asks for it, never sent with a question, and while Settings > Tutor may see History is Off it says only that. Asked plain it gives the places he was last on; asked with words
// ('visited: faith yesterday') those that have them, by the search of History's List (search.ts: heading, book, plain words for time). Newest first, at most PLACES_MAX, with how many more there are.
import { bookOf } from '../data/books';
import type { HistoryPlace, HistoryStop } from '../data/db';
import { listStops } from '../data/repositories/stops';
import { parseTypedReference } from '../nav/links';
import { historyTutorSetting } from '../settings/definitions/historyTutor';
import { verseNumbersSetting, type VerseNumbers } from '../settings/definitions/verseNumbers';
import { getSetting } from '../settings/store';
import { journeyNow } from './live';
import { historyPaused } from './paused';
import { indexStops, searchStops } from './search';
import { headingOfVisits, stayed, titleOfVisits } from './threadLayout';
import { placeName } from './useJourney';
import { calendarOf } from './window';

/** The most places one read gives: the request has little room (src/services/requestBudget.ts). */
export const PLACES_MAX = 30;

/** The fact's name, and how an answer asks for it with words. */
export const VISITED = 'visited';
const ASK = /^visited\s*(?::(.*))?$/i;

/** The words asked for in a name of the fact ('' for none), or undefined for a name of something else. */
export const visitedQuery = (name: string): string | undefined => {
  const asked = ASK.exec(name.trim());
  return asked ? (asked[1] ?? '').trim() : undefined;
};

export interface ReadPlace {
  place: string;
  heading?: string;
  /** when he was last there, his time: 'Wed 2026-12-23 07:10' */
  when: string;
  stayed: string;
  listened?: true;
}

export interface Read {
  /** his time now, so 'yesterday' can be told apart */
  now: string;
  places: ReadPlace[];
  more: number;
  /** he has paused History (mw-fi2wq9i.12): what he opens now is not in it */
  paused?: true;
}

const two = (n: number): string => String(n).padStart(2, '0');

/** A moment in his zone: 'Wed 2026-12-23 07:10'. */
function written(at: number): string {
  const d = new Date(at);
  const day = new Intl.DateTimeFormat('en-US', { weekday: 'short' }).format(d);
  return `${day} ${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}`;
}

/** The stops that have what was asked for, as the tutor reads them. */
export function placesOf(stops: Iterable<HistoryStop>, query: string, now: number, numbering?: VerseNumbers): Read {
  const index = indexStops(stops, (code) => bookOf(code)?.name ?? code);
  const found = searchStops(index, query, calendarOf(now), (phrase) => parseTypedReference(phrase)?.book);
  const nameOf = (place: HistoryPlace): string => placeName(place, numbering);
  return {
    now: written(now),
    places: found.slice(0, PLACES_MAX).map(({ stop, visits, last, length }) => {
      const heading = headingOfVisits(stop, visits);
      return {
        place: titleOfVisits(stop.place, visits, nameOf),
        ...(heading !== undefined && { heading }),
        when: written(last),
        stayed: stayed(length).short,
        ...(visits.some((v) => v.listened) && { listened: true as const }),
      };
    }),
    more: Math.max(0, found.length - PLACES_MAX),
  };
}

/** Whether the facts read for an answer (`asked`) gave it places from History: a read with the switch Off says only that it is off (mw-fi2wq9i.50). */
export const readHistory = (asked: Record<string, unknown>): boolean =>
  Object.entries(asked).some(([name, value]) => visitedQuery(name) !== undefined && typeof value === 'object' && value !== null && 'places' in value);

/** What the fact holds now: `{history: 'off'}` and nothing more while the switch is Off; else the places, with this tab's own stops as they are now laid over those kept. */
export async function visitedNow(query = ''): Promise<Read | { history: 'off' }> {
  if ((await getSetting(historyTutorSetting)) === 'off') return { history: 'off' };
  const stops = new Map((await listStops()).map((stop) => [stop.id, stop]));
  for (const stop of journeyNow()?.stops.values() ?? []) stops.set(stop.id, stop);
  return { ...placesOf(stops.values(), query, Date.now(), await getSetting(verseNumbersSetting)), ...(historyPaused() && { paused: true as const }) };
}
