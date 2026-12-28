// src/history/threadLayout.ts — where everything of History's thread is drawn (mw-fi2wq9i.15; the design is the vault's plans/lampas-history-2026-12-23/design.md): the stops down the page in the
// order he was on them, a lane further right for each step deeper, with the lines between. Pure: it is given the width, the size of the type and a way to measure words, and gives back boxes, lines
// and words already cut into lines, so what is drawn cannot overlap (tests/unit/history-thread.test.tsx). It is generic in the place, as journey.ts is; src/history/Thread.tsx draws it.
//
// A row is one time on a stop: pages turned from it are the same row, and coming back to it is another, with its own time. A return of under ten seconds (Back, and at once somewhere else) is no
// row, only the line going on from the stop. Every row owns the page's whole width from the curve that leads to it down to the next row's, so a tap on a link opens the stop it leads to.
//
// The small piece the clock opens (`small`, mw-fi2wq9i.6) is the same drawing of the few rows about 'You are here': each 56 px (more only where the type is large or the phone very narrow), no headings over
// them, the place whole and its heading cut to one line, and at the right the time, or 'You are here'.
import { AWAY_MS, type Stop, type Visit } from './journey';

/** A stop he stayed on for less than this is a peek: drawn small and faint. */
export const PEEK_MS = 10_000;

/** How long he stayed, short: '4 s', '9 min', '1 h 12 min'; and as it is said. */
export function stayed(ms: number): { short: string; said: string } {
  const say = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'}`;
  const seconds = Math.floor(ms / 1000);
  if (seconds < 60) return { short: `${seconds} s`, said: say(seconds, 'second') };
  const minutes = Math.round(ms / 60_000);
  if (minutes < 60) return { short: `${minutes} min`, said: say(minutes, 'minute') };
  const [h, m] = [Math.floor(minutes / 60), minutes % 60];
  return m === 0 ? { short: `${h} h`, said: say(h, 'hour') } : { short: `${h} h ${m} min`, said: `${say(h, 'hour')} ${say(m, 'minute')}` };
}

const chapterOf = (p: { book: string; chapter: number }): string => `${p.book} ${p.chapter}`;

/** The chapters of these visits in the order their title names them: by number inside a book. */
const readOf = <P extends { book: string; chapter: number }>(visits: readonly { chapter: P }[]): { book: string; chapter: number }[] =>
  visits.map((v) => ({ book: v.chapter.book, chapter: v.chapter.chapter })).sort((a, b) => (a.book === b.book ? a.chapter - b.chapter : 0));

/** The heading that goes with titleOfVisits: the one of the chapter the title begins with. That is the stop's own heading for the chapter of its place, else what a visit of that chapter kept (none for a visit
 * kept before visits had headings), and never the stop's. */
export function headingOfVisits<P extends { book: string; chapter: number }>(stop: { place: P; heading?: string }, visits: readonly { chapter: P; heading?: string }[]): string | undefined {
  const [first] = readOf(visits);
  if (chapterOf(first) === chapterOf(stop.place)) return stop.heading;
  return visits.find((v) => v.heading !== undefined && chapterOf(v.chapter) === chapterOf(first))?.heading;
}

/** A stop by what was read of it, as the thread and the List name it: 'John 1:14', or the pages he turned: 'John 1–4', 'Matthew 28 – Mark 1'. */
export function titleOfVisits<P extends { book: string; chapter: number; verse?: number }>(place: P, visits: readonly { chapter: P }[], placeName: (place: P | { book: string; chapter: number }) => string): string {
  const read = readOf(visits);
  const first = read[0];
  const last = read[read.length - 1];
  if (read.every((c) => chapterOf(c) === chapterOf(first))) return placeName(chapterOf(first) === chapterOf(place) ? place : first);
  return read.every((c) => c.book === first.book) ? `${placeName(first)}–${last.chapter}` : `${placeName(first)} – ${placeName(last)}`;
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** What a row draws of a stop: these visits, one after another. */
export interface Stay<P> {
  stop: Stop<P>;
  visits: Visit<P>[];
  start: number;
  /** ms, all its visits together */
  length: number;
  peek: boolean;
}

/** 'on': the way to where he is, and the trips he came home from. 'quiet': a branch he left. */
export type Tone = 'on' | 'quiet';

export interface Row<P> extends Stay<P> {
  key: string;
  here: boolean;
  /** he had been on this stop before, in what is shown */
  back: boolean;
  tone: Tone;
  /** 0 is the left edge */
  lane: number;
  /** the stop he came from, when it is shown above; absent at the top of a thread */
  from?: string;
  /** which of the stops he went to from there, when there were several */
  branch?: { n: number; of: number };
  /** the button */
  box: Box;
  pill: Box;
  /** the words: `title`, then `heading`, each cut into lines */
  text: Box;
  title: string[];
  heading: string[];
  time: string;
  /** the talk he had on this time's passage (src/history/talkMarks.ts), and where its mark is: 44 px under the words, clear of the floating ? */
  talk?: string;
  mark?: Box;
  /** the time stands at the right of the title's line, else on a line of its own under the heading */
  timeBeside: boolean;
  /** the small piece's row he is on: 'You are here' stands at the right, where another row has its time, and no time is drawn. `chipAbove` lines of the words stand above it: none when it shares the title's line, more where the title leaves it no room there. */
  chipAbove?: number;
}

/** Down from `from` to `bend`, then a curve to `to`. */
export interface Line {
  from: { x: number; y: number };
  bend: number;
  to: { x: number; y: number };
  tone: Tone;
  /** the line of a stop he was away from, waiting for him */
  dotted: boolean;
  /** a link's two stops; a return and the line of one stop have none */
  parent?: string;
  child?: string;
}

/** A trip out and home, closed on the line it left: from `x`, along these lines. */
export interface Bay {
  x: number;
  tone: Tone;
  lines: Line[];
}

export interface Heading {
  label: string;
  lines: string[];
  box: Box;
  /** the first row under it */
  row: number;
}

export interface ThreadLayout<P> {
  width: number;
  height: number;
  rows: Row<P>[];
  headings: Heading[];
  lines: Line[];
  bays: Bay[];
}

export type Measure = (text: string, px: number, bold: boolean) => number;

export interface ThreadOptions<P> {
  width: number;
  /** the stop he is on */
  here?: string;
  /** the time shown, [from, to): visits outside it are not drawn. Absent: all. */
  from?: number;
  to?: number;
  /** the size of the type, px (the page's root size); what is not type keeps its size */
  em?: number;
  measure?: Measure;
  /** the floating ? stands on the left (Settings > Hand), else on the right: a talk's mark keeps out from under it */
  doorLeft?: boolean;
  words: (stay: Stay<P>) => { title: string; heading?: string; time: string; talk?: string };
  /** the heading a moment falls under ('Morning', a date): a new one is drawn where it changes */
  section?: (at: number) => string;
  /** the small piece: at most `rows` rows about 'You are here', and the last row of each stop of `keep` wherever it is */
  small?: { rows: number; keep?: readonly string[] };
}

/** The type, in ems of the root size: Thread.tsx sets these same sizes. */
export const TYPE = { title: 1, peek: 0.875, time: 0.9375, line: 1.3125, peekLine: 1.1875, chip: 0.9375, chipLine: 1.5625 } as const;
/** How far a line's curve holds straight at each end, of its height: Thread.tsx draws it so, and so late a bend keeps clear of the words beside the pill it lands on. */
export const PULL = 0.57;
/** Between the words and the chip 'You are here', px. */
export const CHIP_GAP = 8;

const LEFT = 36;
const RIGHT = 16;
const HEAD_LEFT = 20;
const STEP = 38;
/** Lanes a chain steps right into; past them it goes straight down. */
const LANES = 8;
/** What the lanes may take of the width, and the least that is left for words, in ems. */
const LANES_WIDE = 114;
const WORDS_EM = 8.5;
const PILL = 15;
const CURVE = 40;
const STRAIGHT = 28;
const TOUCH = 44;
/** What the floating ? takes of its side, in ems (src/tutor/doorRoom.ts), and how far into its button the talk's icon stands. */
const DOOR = 4.5;
const ICON_IN = 10;
/** The least height of the pill he is on, which the mark of 'You are here' stands on. */
const HERE_HIGH = 42;
/** Under a row's words, before the next row's button. */
const UNDER = 4;
/** The small piece's row, its pill and how far below the row's top the pill begins, the most a curve takes of the height, and the chip's padding at its two sides. */
const SMALL_ROW = 56;
const SMALL_PILL = 32;
const SMALL_PILL_TOP = 12;
const SMALL_BEND = 24;
/** Its lanes step less, to leave the words their room. */
const SMALL_STEP = 30;
export const CHIP_PAD = 12;
const MIN_MS = 60_000;

/** A guess on the wide side, for where nothing can measure. */
const guess: Measure = (text, px, bold) => text.length * px * (bold ? 0.6 : 0.55);

/** How much longer than it is wide a stop's pill is: a pixel or four a minute, then ever slower, so an hour is long and three are not a page. */
const grown = (ms: number): number => {
  const minutes = ms / MIN_MS;
  return minutes <= 12 ? minutes * 3.8 : Math.min(96, 45.6 + 16 * Math.log2(minutes / 12));
};

/** The visits inside the time shown, joined into rows. */
function staysOf<P>(stops: Iterable<Stop<P>>, from: number, to: number, here?: string): Stay<P>[] {
  const visits: Array<{ stop: Stop<P>; visit: Visit<P> }> = [];
  for (const stop of stops) for (const visit of stop.visits) if (visit.start < to && (visit.start >= from || visit.start + visit.length > from)) visits.push({ stop, visit });
  visits.sort((a, b) => a.visit.start - b.visit.start);

  type Run = Stay<P> & { end: number };
  const join = (runs: Run[], next: Run): void => {
    const last = runs.at(-1);
    if (last?.stop !== next.stop || next.start - last.end >= AWAY_MS) runs.push(next);
    else runs[runs.length - 1] = { ...last, visits: [...last.visits, ...next.visits], length: last.length + next.length, end: Math.max(last.end, next.end) };
  };
  const runs: Run[] = [];
  for (const { stop, visit } of visits) join(runs, { stop, visits: [visit], start: visit.start, length: visit.length, end: visit.start + visit.length, peek: false });

  const lastHere = runs.findLastIndex((r) => r.stop.id === here);
  const seen = new Set<string>();
  const kept: Run[] = [];
  runs.forEach((run, i) => {
    if (seen.has(run.stop.id) && run.length < PEEK_MS && i !== lastHere) return;
    seen.add(run.stop.id);
    join(kept, run);
  });
  const nowHere = kept.findLastIndex((r) => r.stop.id === here);
  return kept.map(({ stop, visits: own, start, length }, i) => ({ stop, visits: own, start, length, peek: length < PEEK_MS && i !== nowHere }));
}

/** The small piece's rows: the last `rows`, or the ones from just above where he is when that is further back, with the last row of each stop of `keep`. */
function pick<P>(stays: Stay<P>[], here: string | undefined, { rows, keep = [] }: NonNullable<ThreadOptions<P>['small']>): Stay<P>[] {
  const lastOf = (id: string | undefined): number => stays.findLastIndex((s) => s.stop.id === id);
  const at = lastOf(here);
  const start = Math.max(0, Math.min(stays.length - rows, at < 0 ? Infinity : Math.max(0, at - 1)));
  const kept = new Set(keep.map(lastOf));
  return stays.filter((_, i) => (i >= start && i < start + rows) || kept.has(i));
}

/** `text` on one line of at most `room`, ended with … where it is cut. */
function cut(text: string, room: number, widthOf: (s: string) => number): string {
  if (widthOf(text) <= room) return text;
  let n = text.length - 1;
  while (n > 1 && widthOf(`${text.slice(0, n).trimEnd()}…`) > room) n -= 1;
  return `${text.slice(0, n).trimEnd()}…`;
}

/** `text` cut into lines of at most `room`; a word wider than that is cut itself, as the last resort. */
function wrap(text: string, room: number, widthOf: (s: string) => number): string[] {
  const lines: string[] = [];
  let line = '';
  for (let word of text.split(/\s+/).filter(Boolean)) {
    if (line && widthOf(`${line} ${word}`) <= room) {
      line = `${line} ${word}`;
      continue;
    }
    if (line) lines.push(line);
    while (word.length > 1 && widthOf(word) > room) {
      let n = word.length - 1;
      while (n > 1 && widthOf(word.slice(0, n)) > room) n -= 1;
      lines.push(word.slice(0, n));
      word = word.slice(n);
    }
    line = word;
  }
  if (line) lines.push(line);
  return lines;
}

/** How a row is joined to what is above it. */
interface Joint {
  /** the row its link leaves: the last of its parent's before it */
  link?: number;
  /** the stop's own row before this one */
  again?: number;
  /** he came back here from the row just above, along the thread */
  turned: boolean;
}

export function layoutThread<P>(stops: Iterable<Stop<P>>, options: ThreadOptions<P>): ThreadLayout<P> {
  const { width, here, from = -Infinity, to = Infinity, em = 16, measure = guess, words, section, small } = options;
  const all = staysOf(stops, from, to, here);
  const stays = small ? pick(all, here, small) : all;

  // The tree of what is shown: who joins whom, and which row is the last that needs a stop's line.
  const latest = new Map<string, number>();
  const parentOf = new Map<string, string>();
  const rootOf = new Map<string, string>();
  const children = new Map<string, string[]>();
  const lastNeed = new Map<string, number>();
  const isAbove = (upper: string, lower: string): boolean => {
    for (let id = parentOf.get(lower); id !== undefined; id = parentOf.get(id)) if (id === upper) return true;
    return false;
  };
  const joints = stays.map(({ stop }, i): Joint => {
    const again = latest.get(stop.id);
    let link: number | undefined;
    if (again === undefined) {
      link = stop.parent === undefined ? undefined : latest.get(stop.parent);
      if (link !== undefined) {
        parentOf.set(stop.id, stop.parent!);
        const siblings = children.get(stop.parent!);
        if (siblings) siblings.push(stop.id);
        else children.set(stop.parent!, [stop.id]);
        lastNeed.set(stop.parent!, i);
      }
      rootOf.set(stop.id, link === undefined ? stop.id : rootOf.get(stop.parent!)!);
    }
    latest.set(stop.id, i);
    lastNeed.set(stop.id, i);
    const above = i > 0 ? stays[i - 1].stop.id : undefined;
    return { link, again, turned: again !== undefined && above !== undefined && above !== stop.id && (isAbove(stop.id, above) || isAbove(above, stop.id)) };
  });

  // The way to where he is, in each thread; one he is not on ends at its last row.
  const tips = new Map<string, string>();
  for (const { stop } of stays) if (tips.get(rootOf.get(stop.id)!) !== here || here === undefined) tips.set(rootOf.get(stop.id)!, stop.id);
  const on = new Set<string>();
  for (const tip of tips.values()) for (let id: string | undefined = tip; id !== undefined; id = parentOf.get(id)) on.add(id);
  const tones = stays.map(({ stop }): Tone => (on.has(stop.id) ? 'on' : 'quiet'));

  // Trips out and home: the rows from the one he went to first to the one he came home from, each joined to the one before. A trip is as strong as its home, so the last homes are settled first.
  const trips: Array<{ home: number; rows: number[] }> = [];
  for (let home = joints.length - 1; home > 0; home--) {
    const { again, turned } = joints[home];
    if (again === undefined || !turned || !isAbove(stays[home].stop.id, stays[home - 1].stop.id)) continue;
    const out: number[] = [];
    let i: number | undefined = home - 1;
    while (i !== undefined && i > again) {
      out.unshift(i);
      i = joints[i].link ?? (joints[i].turned ? i - 1 : undefined);
    }
    if (i !== again) continue;
    trips.push({ home, rows: out });
    if (tones[home] === 'on') for (const row of out) tones[row] = 'on';
  }

  // Lanes. A stop's lane is its own until the last row that needs its line; then another may have it.
  const until: number[] = [];
  const laneOf = new Map<string, number>();
  /** the rightmost lane with a line running past the row's words; and, above the row, past a heading */
  const past: number[] = [];
  const pastHeading: number[] = [];
  let count = 0;
  stays.forEach(({ stop, start }, i) => {
    const joint = joints[i];
    const passing = until.findLastIndex((last) => last >= i);
    pastHeading.push(joint.turned ? Math.max(passing, laneOf.get(stays[i - 1].stop.id)!) : passing);
    if (joint.again === undefined) {
      const free = (lane: number): boolean => lane >= count || until[lane] <= i;
      const above = joint.link === undefined ? undefined : laneOf.get(stays[joint.link].stop.id)!;
      let lane = 0;
      const before = i > 0 ? stays[i - 1] : undefined;
      const lastVisit = before?.visits.at(-1);
      // A thread's top, and the first stop after a break, begin at the left again.
      const fresh = above === undefined || (lastVisit !== undefined && start - (lastVisit.start + lastVisit.length) >= AWAY_MS);
      if (fresh) while (!free(lane)) lane += 1;
      else {
        lane = above + 1;
        while (lane < LANES && !free(lane)) lane += 1;
        if (lane >= LANES) lane = above;
        while (lane >= 0 && !free(lane)) lane -= 1;
        if (lane < 0) lane = count;
      }
      laneOf.set(stop.id, lane);
      count = Math.max(count, lane + 1);
      until[lane] = lastNeed.get(stop.id)!;
    }
    past.push(until.findLastIndex((last) => last > i));
  });

  // The lanes close up when there are many, and when the type is large, to leave the words their room.
  const gaps = Math.max(1, count - 1);
  const spare = width - LEFT - 20 - RIGHT - WORDS_EM * em;
  const least = gaps * Math.max(8, Math.min(14, 56 / gaps));
  const step = Math.min(small ? SMALL_STEP : STEP, Math.min(LANES_WIDE, Math.max(spare, least)) / gaps);
  const xOf = (lane: number): number => LEFT + lane * step;
  const pillWide = Math.min(PILL, Math.max(6, step * 0.72));

  const widths = new Map<string, number>();
  const sized = (size: number, bold: boolean) => (text: string): number => {
    const key = `${size}${bold ? 'b' : ''}|${text}`;
    let w = widths.get(key);
    if (w === undefined) widths.set(key, (w = measure(text, size * em, bold)));
    return w;
  };

  const rows: Row<P>[] = [];
  const headings: Heading[] = [];
  let y = 0;
  let label: string | undefined;
  stays.forEach((stay, i) => {
    const { stop, start, length, peek } = stay;
    const joint = joints[i];
    const lane = laneOf.get(stop.id)!;
    const isHere = stop.id === here && latest.get(stop.id) === i;
    const tone = tones[i];

    const next = section?.(Math.max(start, from));
    const headed = next !== undefined && next !== label;
    if (headed) {
      label = next;
      const x = pastHeading[i] < 0 ? HEAD_LEFT : xOf(pastHeading[i]) + 14;
      const lines = wrap(label, width - RIGHT - x, sized(TYPE.time, false));
      const top = y + (i === 0 ? 6 : 28);
      const h = lines.length * TYPE.line * em;
      headings.push({ label, lines, box: { x, y: top, w: width - RIGHT - x, h }, row: i });
      y = top + h;
    }

    const joined = joint.link ?? joint.again;
    const bends = joint.turned || (joint.link !== undefined && laneOf.get(stays[joint.link].stop.id) !== lane);
    const gap = bends ? CURVE : joined !== undefined || (i > 0 && !headed) ? STRAIGHT : 12;

    const { title, heading, time, talk } = words(stay);
    const x = Math.max(xOf(lane) + (isHere ? 26 : 20), xOf(past[i]) + 14);
    const room = width - RIGHT - x;
    const titleWide = sized(peek ? TYPE.peek : TYPE.title, !peek && tone === 'on');
    const timeWide = sized(peek ? TYPE.peek : TYPE.time, false)(time);
    const lineHigh = (peek ? TYPE.peekLine : TYPE.line) * em;
    let timeBeside = titleWide(title) + 10 + timeWide <= room;
    let titleLines = timeBeside ? [title] : wrap(title, room, titleWide);
    let headingLines = heading && !peek ? wrap(heading, room, sized(TYPE.title, false)) : [];
    let textHigh = (titleLines.length + headingLines.length + (timeBeside ? 0 : 1)) * lineHigh + (isHere ? CHIP_GAP + TYPE.chipLine * em : 0);
    let chipAbove: number | undefined;
    if (small) {
      // the time or the chip keeps the right of a line; the place is never cut, and takes the heading's line when it needs two
      const chipWide = sized(TYPE.chip, true)('You are here') + 2 * CHIP_PAD;
      const beside = room - 10 - (isHere ? chipWide : timeWide);
      const low = isHere && titleWide(title) > beside;
      timeBeside = true;
      titleLines = wrap(title, low ? room : beside, titleWide);
      // a chip with no room beside the title goes on the title's last line where that is short enough, else under it
      if (isHere) chipAbove = !low ? 0 : titleLines.length - (titleLines.length > 1 && titleWide(titleLines.at(-1)!) <= beside ? 1 : 0);
      const headingRoom = low ? beside : room;
      // beside a chip there is room for a few letters and no more: better none than those
      headingLines = heading && !peek && titleLines.length === 1 && headingRoom >= 5 * em ? [cut(heading, headingRoom, sized(TYPE.title, false))] : [];
      textHigh = (titleLines.length + headingLines.length - (low ? headingLines.length : 0)) * lineHigh;
      if (chipAbove !== undefined) textHigh = Math.max(textHigh, chipAbove * lineHigh + TYPE.chipLine * em);
    }

    const w = peek ? pillWide * 0.6 : pillWide;
    const long = w + (peek ? 0 : grown(length));
    const h = small ? (isHere ? SMALL_PILL : Math.min(SMALL_PILL, long)) : Math.max(isHere ? HERE_HIGH : 0, long);
    const high = small ? Math.max(SMALL_ROW, textHigh + 2 * UNDER) : 0;
    const top = small ? y + (high - textHigh) / 2 : y + gap;
    const pillTop = small ? y + SMALL_PILL_TOP : top + (peek ? (lineHigh - w) / 2 : 0.22 * em);
    const full = small ? high : Math.max(TOUCH, gap + textHigh + UNDER + (talk === undefined ? 0 : TOUCH), pillTop + h + 2 - y);
    const siblings = parentOf.has(stop.id) ? children.get(parentOf.get(stop.id)!)! : [];
    // the mark stands under the words, its icon at their left edge, moved aside where the floating ? would stand over it
    const door = DOOR * em;
    const mark = talk === undefined ? undefined : { x: Math.min(Math.max(x - ICON_IN, options.doorLeft ? door : 0), width - TOUCH - (options.doorLeft ? 0 : door)), y: top + textHigh, w: TOUCH, h: TOUCH };
    rows.push({
      ...(mark && { talk, mark }),
      ...stay, key: `${stop.id}@${start}`, here: isHere, back: joint.again !== undefined, tone, lane, from: parentOf.get(stop.id),
      ...(siblings.length > 1 && { branch: { n: siblings.indexOf(stop.id) + 1, of: siblings.length } }),
      box: { x: 0, y, w: width, h: full }, pill: { x: xOf(lane) - w / 2, y: pillTop, w, h }, text: { x, y: top, w: room, h: textHigh },
      title: titleLines, heading: headingLines, time, timeBeside, ...(chipAbove !== undefined && { chipAbove }),
    });
    y += full;
  });

  // Lines: each leaves the foot of one pill and lands on the head of another, and bends only in the empty gap above the row it lands on.
  const lineTo = (a: number, b: number, more: { tone: Tone; dotted?: boolean; parent?: string; child?: string }): Line => ({
    dotted: false, ...more,
    from: { x: xOf(rows[a].lane), y: rows[a].pill.y + rows[a].pill.h },
    // the small piece's rows leave little above a row: its curve takes the gap between the two pills
    bend: small ? Math.max(rows[a].pill.y + rows[a].pill.h + 2, rows[b].pill.y - SMALL_BEND) : rows[b].box.y, to: { x: xOf(rows[b].lane), y: rows[b].pill.y },
  });
  const lines: Line[] = [];
  /** the line each row was reached by */
  const reached: Array<Line | undefined> = joints.map(({ link, again, turned }, i) => {
    const tone = tones[i];
    if (again !== undefined) lines.push(lineTo(again, i, { tone, dotted: again !== i - 1 }));
    const line = link !== undefined ? lineTo(link, i, { tone, parent: stays[link].stop.id, child: stays[i].stop.id }) : turned ? lineTo(i - 1, i, { tone: tones[i - 1] }) : undefined;
    if (line) lines.push(line);
    return line;
  });
  const rank = (line: Line): number => (line.dotted ? 0 : line.tone === 'quiet' ? 1 : 2);
  lines.sort((a, b) => rank(a) - rank(b));
  const bays = trips.map(({ home, rows: out }) => ({ x: xOf(rows[home].lane), tone: tones[home], lines: [...out, home].map((i) => reached[i]!) }));

  return { width, height: rows.length === 0 ? 0 : y + (small ? UNDER : 16), rows, headings, lines, bays };
}
