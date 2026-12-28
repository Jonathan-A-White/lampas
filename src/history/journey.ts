// src/history/journey.ts — the rules of a journey (mw-fi2wq9i.1, the vault's plans/lampas-history-2026-12-23/design.md): stops joined into a tree, 'here' pointing at one of them, Back and
// Forward, page turns, taps, sittings and a window of time. Pure: every function returns a new journey and leaves the one it was given. It is generic in its place type and imports nothing
// (tests/unit/history-journey.test.ts holds that). It makes no id and reads no clock: the caller gives `id` and `at` (ms since the epoch).

/** A sitting ends after this long away (the design's choice, cheap to change). It ends the sitting, never the trail: 'here' stays on the stop he was on, however long he was away. */
export const AWAY_MS = 30 * 60_000;

export type Means = 'reference' | 'search' | 'picker' | 'plan' | 'talk' | 'go-to' | 'back' | 'other';

/** One time he was on a stop: where, when it began, how long he stayed (ms) and whether it was listened to. */
export interface Visit<P> {
  chapter: P;
  start: number;
  length: number;
  listened: boolean;
  /** heard while he was elsewhere in the app: it is not the visit he is on */
  away?: true;
  /** the first heading of its chapter, kept when that is not the chapter of the stop's place (which the stop's own heading is for) */
  heading?: string;
}

/** Where he was in a stop when he left it: the chapter, the verse at the top of the text and how far below the top it began (px), with Turn pages the page, and the verse he left from when it was in view. */
export interface Left<P> {
  chapter: P;
  verse: number;
  offset: number;
  page?: number;
  pages?: number;
  named?: number;
}

/** A place he jumped to. Coming back to it, and pages turned from it, are visits of it, not new stops. */
export interface Stop<P> {
  id: string;
  place: P;
  heading?: string;
  /** the stop he came from; absent for the first of a sitting */
  parent?: string;
  /** the child Forward goes to: the one he left last */
  ahead?: string;
  /** the verse he left from to come here, where the Reader knew it */
  from?: P;
  /** where he was in it when he last left it: where Back and Forward put him */
  left?: Left<P>;
  means: Means;
  /** in the order made, never empty */
  visits: Visit<P>[];
}

/** The stops, and what belongs to the tab: 'here', the sitting's first stop and when he was last there. */
export interface Journey<P> {
  stops: ReadonlyMap<string, Stop<P>>;
  here?: string;
  first?: string;
  seen?: number;
}

/** A jump as it happened. `chapter` is what the visit records when `place` is finer than that (a verse). */
export interface Arrival<P> {
  id: string;
  place: P;
  chapter?: P;
  heading?: string;
  means: Means;
  at: number;
  listened?: boolean;
  from?: P;
}

const mapOf = <P>(stops: Iterable<Stop<P>>): Map<string, Stop<P>> => new Map([...stops].map((s) => [s.id, s]));

export const emptyJourney = <P>(stops: Iterable<Stop<P>> = []): Journey<P> => ({ stops: mapOf(stops) });

const stopAt = <P>(j: Journey<P>, id: string | undefined): Stop<P> | undefined => (id === undefined ? undefined : j.stops.get(id));

const endOf = <P>(v: Visit<P>): number => v.start + v.length;

/** The visit he is on: the last one of the stop that was not heard from elsewhere. */
export const current = <P>(stop: Stop<P> | undefined): Visit<P> | undefined => stop && ([...stop.visits].reverse().find((v) => !v.away) ?? stop.visits.at(-1));

/** True when `at` is AWAY_MS or more after he was last there. */
const away = <P>(j: Journey<P>, at: number): boolean => j.seen !== undefined && at - j.seen >= AWAY_MS;

/** The journey as it is at `at`: after AWAY_MS away the sitting is over, so the next one has no first stop until he does something; 'here', and the way Back and Forward, stay. */
function awake<P>(j: Journey<P>, at: number): Journey<P> {
  return away(j, at) ? { ...j, first: undefined } : j;
}

/** True when `upper` is `lower` or one of the stops it came from. */
function isOnWayTo<P>(stops: ReadonlyMap<string, Stop<P>>, upper: string, lower: string): boolean {
  for (let id: string | undefined = lower; id !== undefined; id = stops.get(id)?.parent) if (id === upper) return true;
  return false;
}

/** Points Forward down the way from `upper` to `lower`; changes nothing when `upper` is not above `lower`. */
function pointDown<P>(stops: Map<string, Stop<P>>, upper: string, lower: string): void {
  if (!isOnWayTo(stops, upper, lower)) return;
  let child = lower;
  while (child !== upper) {
    const parent = stops.get(stops.get(child)!.parent!)!;
    if (parent.ahead !== child) stops.set(parent.id, { ...parent, ahead: child });
    child = parent.id;
  }
}

/** A jump: a new stop whose parent is 'here', which moves to it. After a Back that grows a branch, and the old one stays. */
export function jump<P>(j: Journey<P>, arrival: Arrival<P>): Journey<P> {
  const now = awake(j, arrival.at);
  const { id, place, chapter = place, heading, means, at, listened = false, from } = arrival;
  const parent = stopAt(now, now.here);
  const stops = new Map(now.stops);
  stops.set(id, { id, place, ...(heading !== undefined && { heading }), ...(parent && { parent: parent.id }), ...(from !== undefined && { from }), means, visits: [{ chapter, start: at, length: 0, listened }] });
  if (parent) stops.set(parent.id, { ...parent, ahead: id });
  return { stops, here: id, first: now.first ?? id, seen: at };
}

/** A page turned, or the voice running on: not a jump, another visit of the stop he is on. With no 'here' (nothing kept yet) the chapter is a stop of its own, `id`. */
export function turn<P>(j: Journey<P>, move: { id: string; chapter: P; at: number; listened?: boolean }): Journey<P> {
  const now = awake(j, move.at);
  const { id, chapter, at, listened = false } = move;
  const here = stopAt(now, now.here);
  if (!here) return jump(now, { id, place: chapter, means: 'other', at, listened });
  const stops = new Map(now.stops).set(here.id, { ...here, visits: [...here.visits, { chapter, start: at, length: 0, listened }] });
  return { ...now, stops, first: now.first ?? here.id, seen: at };
}

/** `ms` more on the visit he is on, counted up to `at`. When that stretch began AWAY_MS after he was last there, it is a new visit of the same stop and chapter, never a longer old one. */
export function stay<P>(j: Journey<P>, time: { id: string; ms: number; at: number; listened?: boolean }): Journey<P> {
  const { id, ms, at, listened = false } = time;
  const last = current(stopAt(j, j.here));
  if (!last) return j;
  const now = away(j, at - ms) ? turn(j, { id, chapter: last.chapter, at: at - ms }) : j;
  const here = stopAt(now, now.here)!;
  const visit = current(here)!;
  const visits = here.visits.map((v) => (v === visit ? { ...v, length: v.length + ms, listened: v.listened || listened } : v));
  return { ...now, stops: new Map(now.stops).set(here.id, { ...here, visits }), seen: at };
}

/** `ms` of `chapter` listened to, up to `at`, while he was elsewhere in the app: a visit of the stop he is on, marked `away`, so 'here' does not move and his own visit of it goes on. `same` says whether
 * two places are one chapter: a stretch of the chapter last heard lengthens its visit. With no 'here' (nothing kept yet) the chapter is a stop of its own, `id`. */
export function heard<P>(j: Journey<P>, time: { id: string; chapter: P; ms: number; at: number; same: (a: P, b: P) => boolean }): Journey<P> {
  const { id, chapter, ms, at, same } = time;
  const start = at - ms;
  if (!stopAt(j, j.here)) return stay(jump(j, { id, place: chapter, means: 'other', at: start, listened: true }), { id, ms, at, listened: true });
  const now = awake(j, start);
  const here = stopAt(now, now.here)!;
  const last = here.visits[here.visits.length - 1];
  const goesOn = last.away === true && same(last.chapter, chapter) && start - endOf(last) < AWAY_MS;
  const visits = goesOn ? [...here.visits.slice(0, -1), { ...last, length: last.length + ms }] : [...here.visits, { chapter, start, length: ms, listened: true, away: true as const }];
  return { ...now, stops: new Map(now.stops).set(here.id, { ...here, visits }), first: now.first ?? here.id, seen: at };
}

/** The heading of a stop, once its chapter has loaded. */
export function headed<P>(j: Journey<P>, id: string, heading: string): Journey<P> {
  const stop = stopAt(j, id);
  return stop ? { ...j, stops: new Map(j.stops).set(id, { ...stop, heading }) } : j;
}

/** The heading of the visits of the stop `id` that `which` picks, once their chapter has loaded. */
export function headedVisits<P>(j: Journey<P>, id: string, which: (visit: Visit<P>) => boolean, heading: string): Journey<P> {
  const stop = stopAt(j, id);
  if (!stop?.visits.some(which)) return j;
  return { ...j, stops: new Map(j.stops).set(id, { ...stop, visits: stop.visits.map((v) => (which(v) ? { ...v, heading } : v)) }) };
}

/** He left the stop `id` from this place in it. */
export function leftAt<P>(j: Journey<P>, id: string, left: Left<P>): Journey<P> {
  const stop = stopAt(j, id);
  return stop ? { ...j, stops: new Map(j.stops).set(id, { ...stop, left }) } : j;
}

/** 'Here' moves to a stop he already has, which gains a visit of `chapter`, else of the chapter he left it in (the phone's own Back lands so, by the id its entry carries). No stop is added. */
export function land<P>(j: Journey<P>, id: string, at: number, chapter?: P): Journey<P> {
  const now = awake(j, at);
  const target = stopAt(now, id);
  if (!target || id === now.here) return now;
  const stops = new Map(now.stops);
  if (now.here !== undefined) {
    pointDown(stops, id, now.here);
    pointDown(stops, now.here, id);
  }
  const moved = stops.get(id)!;
  const shown = chapter ?? current(moved)!.chapter;
  stops.set(id, { ...moved, visits: [...moved.visits, { chapter: shown, start: at, length: 0, listened: false }] });
  return { stops, here: id, first: now.first ?? id, seen: at };
}

/** Where Back would go: the stop he came to this one from. */
export const behind = <P>(j: Journey<P>): Stop<P> | undefined => stopAt(j, stopAt(j, j.here)?.parent);

/** Where Forward would go: the child he left last. */
export const onward = <P>(j: Journey<P>): Stop<P> | undefined => stopAt(j, stopAt(j, j.here)?.ahead);

export function back<P>(j: Journey<P>, at: number): Journey<P> {
  const now = awake(j, at);
  const to = behind(now);
  return to ? land(now, to.id, at) : now;
}

export function forward<P>(j: Journey<P>, at: number): Journey<P> {
  const now = awake(j, at);
  const to = onward(now);
  return to ? land(now, to.id, at) : now;
}

/** True for a stop on the line he is on: 'here', the stops above it and those below it. */
export const isOnLine = <P>({ stops, here }: Journey<P>, target: string): boolean => here !== undefined && stops.has(target) && (isOnWayTo(stops, target, here) || isOnWayTo(stops, here, target));

/** A tap on a stop. On the line he is on (the stops above 'here' and below it) 'here' moves there; any other stop is jumped to as a new stop, `id`, so a tap never moves him across branches unseen (the design's choice, cheap to change). */
export function tap<P>(j: Journey<P>, target: string, move: { id: string; means: Means; at: number }): Journey<P> {
  const now = awake(j, move.at);
  const stop = stopAt(now, target);
  if (!stop || target === now.here) return now;
  if (isOnLine(now, target)) return land(now, target, move.at);
  const [first] = stop.visits;
  const jumped = jump(now, { ...move, place: stop.place, chapter: first.chapter, heading: stop.heading });
  // its first visit may be of another chapter than the place (a day of it deleted): the heading of that chapter goes with it
  return first.heading === undefined ? jumped : headedVisits(jumped, move.id, () => true, first.heading);
}

/** The sitting's first stop: where holding Back goes. With `at`, as it is then: after AWAY_MS away there is none yet. */
export const firstOfSitting = <P>(j: Journey<P>, at?: number): Stop<P> | undefined => stopAt(j, at === undefined ? j.first : awake(j, at).first);

/** The end of the branch 'here' is on, as Forward would walk it: where holding Forward goes. */
export function endOfBranch<P>(j: Journey<P>): Stop<P> | undefined {
  let end = stopAt(j, j.here);
  while (end && stopAt(j, end.ahead)) end = stopAt(j, end.ahead);
  return end;
}

/** The journey of a tab opened at `at` on the stops kept: 'here' is the stop visited last, however old; with the sitting it ends when that is under AWAY_MS old. */
export function resume<P>(stops: Iterable<Stop<P>>, at: number): Journey<P> {
  const j = emptyJourney(stops);
  const visits = [...j.stops.values()].flatMap((s) => s.visits.map((v) => ({ id: s.id, start: v.start, end: endOf(v) }))).sort((a, b) => b.start - a.start);
  if (visits.length === 0) return j;
  const seen = visits.reduce((latest, v) => Math.max(latest, v.end), 0);
  if (at - seen >= AWAY_MS) return { ...j, here: visits[0].id, seen };
  let began = visits[0];
  for (const v of visits.slice(1)) {
    if (began.start - v.end >= AWAY_MS) break;
    began = v;
  }
  return { ...j, here: visits[0].id, first: began.id, seen };
}

/** Every stop with a visit inside [from, to), in the order of the first such visit. A visit that began before `from` and was still going counts. */
export function within<P>(stops: Iterable<Stop<P>>, from: number, to: number): Stop<P>[] {
  const found: Array<{ stop: Stop<P>; start: number }> = [];
  for (const stop of stops) {
    const inside = stop.visits.filter((v) => v.start < to && (v.start >= from || endOf(v) > from));
    if (inside.length > 0) found.push({ stop, start: Math.min(...inside.map((v) => v.start)) });
  }
  return found.sort((a, b) => a.start - b.start).map((f) => f.stop);
}

/** The stops without those in `gone` (mw-fi2wq9i.12): the children of each join the nearest stop above it that stays (none: they top a thread of their own), and Forward, when it led to one that goes,
 * goes on down what it led to. The verse a child was left from goes with the stop it was in. A stop nothing touched is the same object. */
export function withoutStops<P>(stops: readonly Stop<P>[], gone: ReadonlySet<string>): Stop<P>[] {
  const all = mapOf(stops);
  /** the nearest of `id` and the stops `step` leads to from it that stays */
  const staying = (id: string | undefined, step: (stop: Stop<P>) => string | undefined): string | undefined => {
    const passed = new Set<string>();
    while (id !== undefined && gone.has(id) && !passed.has(id)) {
      passed.add(id);
      const stop = all.get(id);
      id = stop && step(stop);
    }
    return id === undefined || gone.has(id) ? undefined : id;
  };
  return stops.flatMap((stop) => {
    if (gone.has(stop.id)) return [];
    const parentGone = stop.parent !== undefined && gone.has(stop.parent);
    const aheadGone = stop.ahead !== undefined && gone.has(stop.ahead);
    if (!parentGone && !aheadGone) return [stop];
    const next: Stop<P> = { ...stop };
    if (parentGone) {
      const parent = staying(stop.parent, (s) => s.parent);
      delete next.from;
      if (parent === undefined) delete next.parent;
      else next.parent = parent;
    }
    if (aheadGone) {
      const ahead = staying(stop.ahead, (s) => s.ahead);
      if (ahead === undefined) delete next.ahead;
      else next.ahead = ahead;
    }
    return [next];
  });
}

/** The stops without the visits `gone` picks (a day of them), and without the stops that has left with none. */
export function withoutVisits<P>(stops: readonly Stop<P>[], gone: (visit: Visit<P>) => boolean): Stop<P>[] {
  const emptied = new Set<string>();
  const thinned = stops.map((stop) => {
    const visits = stop.visits.filter((v) => !gone(v));
    if (visits.length === stop.visits.length) return stop;
    if (visits.length === 0) emptied.add(stop.id);
    return { ...stop, visits };
  });
  return withoutStops(thinned, emptied);
}

/** The journey on the stops as an edit left them (a delete, a file brought in): 'here' stays, or moves up to the nearest stop above it that is still there; the sitting's first stop stays if it is. */
export function edited<P>(j: Journey<P>, stops: readonly Stop<P>[]): Journey<P> {
  const next = mapOf(stops);
  let here = j.here;
  const passed = new Set<string>();
  while (here !== undefined && !next.has(here) && !passed.has(here)) {
    passed.add(here);
    here = j.stops.get(here)?.parent;
  }
  return {
    stops: next,
    ...(here !== undefined && next.has(here) && { here }),
    ...(j.first !== undefined && next.has(j.first) && { first: j.first }),
    ...(j.seen !== undefined && { seen: j.seen }),
  };
}

/** The stops of `after` that are new or changed since `before`: what a store has to write. */
export function changedStops<P>(before: Journey<P>, after: Journey<P>): Stop<P>[] {
  return [...after.stops.values()].filter((stop) => before.stops.get(stop.id) !== stop);
}
