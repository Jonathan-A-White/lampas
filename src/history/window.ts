// src/history/window.ts — the days of History shown (mw-fi2wq9i.15): a day, a week, a month, all, or a day he picks, each from midnight to midnight in his zone. Pure: `now` is given, and so is the
// zone (an IANA name) where it is not the phone's own.
import { within, type Stop } from './journey';

/** Today, the last seven days, the last thirty (both cheap to change), everything, or one day ('2026-12-21', as a date input gives it). */
export type Shown = 'day' | 'week' | 'month' | 'all' | { on: string };

/** [from, to), ms since the epoch. */
export interface Span {
  from: number;
  to: number;
}

const DAYS: Record<'day' | 'week' | 'month', number> = { day: 1, week: 7, month: 30 };
const DAY_MS = 86_400_000;

const clocks = new Map<string | undefined, Intl.DateTimeFormat>();

/** The wall clock of `zone` at `at`, written as the ms of the same date and time in UTC. */
function wall(at: number, zone?: string): number {
  let clock = clocks.get(zone);
  if (!clock) {
    clock = new Intl.DateTimeFormat('en-US', { timeZone: zone, calendar: 'gregory', hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
    clocks.set(zone, clock);
  }
  const part: Record<string, number> = {};
  for (const { type, value } of clock.formatToParts(at)) part[type] = Number(value);
  return Date.UTC(part.year, part.month - 1, part.day, part.hour, part.minute, part.second);
}

/** The first moment of a date in `zone`; `date` is that date's midnight in UTC. Where the clocks jump over midnight the day begins when they land; where they go back over it, at the first of the two. */
function opens(date: number, zone?: string): number {
  const tries = [date - DAY_MS, date + DAY_MS].map((near) => date - (wall(near, zone) - near));
  return Math.min(...tries.filter((t) => wall(t, zone) >= date));
}

/** The calendar of `zone` as the List's search is handed it (search.ts): today's date as the ms of its midnight in UTC, and the first moment of a date written so. */
export function calendarOf(now: number, zone?: string): { today: number; opens: (date: number) => number } {
  return { today: Math.floor(wall(now, zone) / DAY_MS) * DAY_MS, opens: (date) => opens(date, zone) };
}

/** The span of what is shown, `now` being the moment he looks. */
export function spanOf(shown: Shown, now: number, zone?: string): Span {
  if (shown === 'all') return { from: -Infinity, to: Infinity };
  const last = typeof shown === 'object' ? Date.parse(`${shown.on}T00:00:00Z`) : Math.floor(wall(now, zone) / DAY_MS) * DAY_MS;
  const days = typeof shown === 'object' ? 1 : DAYS[shown];
  return { from: opens(last - (days - 1) * DAY_MS, zone), to: opens(last + DAY_MS, zone) };
}

/** The stops with a visit inside it, in the order of the first such visit. A stay that ran over midnight is in both days. */
export function stopsIn<P>(stops: Iterable<Stop<P>>, shown: Shown, now: number, zone?: string): Stop<P>[] {
  const { from, to } = spanOf(shown, now, zone);
  return within(stops, from, to);
}
