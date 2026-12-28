// src/history/Thread.tsx — History's thread (mw-fi2wq9i.15; the design is the vault's plans/lampas-history-2026-12-23/design.md): where he has been, drawn down the page from the stops it is given,
// with its branches, and 'You are here' on the stop he is on. It reads no database, route or setting: the stops, the days shown, what a place is called and what a tap does are props, so the History
// screen, the clock's small piece and the split can each show it. src/history/threadLayout.ts says where everything goes; this file draws it, as one picture (hidden from a screen reader) with an
// ordered list of buttons over it, one for each time on a stop.
//
// With `small` it is the few rows the clock of the Reader's foot opens (src/history/SmallThread.tsx, mw-fi2wq9i.6).
//
// On opening it goes to 'You are here' and draws itself in down to it, once; a new `key` opens it again (another day). With less motion asked for, it is still.
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Stop, Visit } from './journey';
import { CHIP_GAP, CHIP_PAD, headingOfVisits, layoutThread, PULL, stayed, titleOfVisits, TYPE, type Line, type Measure, type Row, type Stay, type ThreadOptions } from './threadLayout';

/** A place as the thread names it. */
export interface ThreadPlace {
  book: string;
  chapter: number;
  verse?: number;
}

export interface ThreadProps<P extends ThreadPlace> {
  stops: readonly Stop<P>[];
  /** the stop he is on */
  here?: string;
  /** the time shown, [from, to) (src/history/window.ts spanOf): a stop's visits outside it are not drawn. Absent: all. */
  from?: number;
  to?: number;
  /** a place as the app names it (through src/data/books.ts referenceName): 'Psalm 33:6', or 'John 2' for one with no verse */
  placeName: (place: ThreadPlace) => string;
  /** a tap on a stop, on its verse or on the link that led to it */
  onOpen: (stop: Stop<P>) => void;
  /** given, a tap on a stop picks it, with when the time on it that he tapped began, and opens nothing (History's delete, mw-fi2wq9i.12) */
  onPick?: (stop: Stop<P>, at: number) => void;
  /** the talk he had on these visits' passage, if any: its row then carries a mark (src/history/talkMarks.ts) */
  talkOf?: (visits: readonly Visit<P>[]) => string | undefined;
  /** a tap on that mark */
  onTalk?: (ref: string) => void;
  /** what the mark calls a talk */
  talkName?: (ref: string) => string;
  /** the floating ? stands on the left: the mark keeps out from under it */
  doorLeft?: boolean;
  /** an IANA zone, where it is not the phone's own */
  zone?: string;
  /** it opens at 'You are here' without drawing itself in: beside the passage, which is made again at every chapter */
  still?: boolean;
  /** the clock's small piece: the rows it keeps to (src/history/threadLayout.ts), and what stands where the time does */
  small?: NonNullable<ThreadOptions<P>['small']> & { when: (start: number) => string };
}

/** The width it is drawn at until its own is known. */
const PHONE = 360;
const DRAW_MS = 900;
/** The app's gold, made from each theme's own accent: where that is already gold it is the accent itself, and a dark one is lifted to it, a little less red as it goes. */
const FLAME = 'oklch(from var(--lp-accent) 0.81 0.145 calc(h + (0.81 - l) * 30))';
const QUIET = 'color-mix(in srgb, var(--lp-accent) 45%, var(--lp-canvas))';

const partOfDay = (hour: number): string => (hour < 5 ? 'Night' : hour < 12 ? 'Morning' : hour < 17 ? 'Afternoon' : 'Evening');

/** The clock and the headings: the parts of the day when all of it is one day, else the days. */
function calendar<P>(stops: readonly Stop<P>[], from: number, to: number, zone?: string) {
  const clock = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', timeZone: zone });
  const hour = new Intl.DateTimeFormat('en-US', { hour: 'numeric', hourCycle: 'h23', timeZone: zone });
  const year = new Intl.DateTimeFormat('en-US', { year: 'numeric', timeZone: zone });
  const date = (withYear: boolean) => new Intl.DateTimeFormat(undefined, { weekday: 'long', day: 'numeric', month: 'long', ...(withYear && { year: 'numeric' }), timeZone: zone });
  const full = date(true);

  let first = Infinity;
  let last = -Infinity;
  for (const { visits } of stops) {
    for (const v of visits) {
      if (v.start >= to || (v.start < from && v.start + v.length <= from)) continue;
      first = Math.min(first, Math.max(v.start, from));
      last = Math.max(last, Math.max(v.start, from));
    }
  }
  const oneDay = first > last || full.format(first) === full.format(last);
  const day = oneDay || year.format(first) !== year.format(last) ? full : date(false);
  return {
    section: (at: number): string => (oneDay ? partOfDay(Number(hour.format(at))) : day.format(at)),
    said: (at: number): string => clock.format(at),
    /** the clock as it is drawn: 'Morning' stands over it, so it needs no AM */
    drawn: (at: number): string => (oneDay ? clock.formatToParts(at).filter((p) => p.type !== 'dayPeriod').map((p) => p.value).join('').trim() : clock.format(at)),
  };
}

const reducedMotion = (): boolean => typeof window.matchMedia !== 'function' || window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The page's type as it is now: what the words are measured with. */
interface Frame {
  width: number;
  em: number;
  family: string;
  /** counts the times fonts came in after the first drawing */
  fonts: number;
}

const measurerOf = (family: string): Measure | undefined => {
  const pen = 'CanvasRenderingContext2D' in window ? document.createElement('canvas').getContext('2d') : null;
  if (!pen) return undefined;
  return (text, px, bold) => {
    const font = `${bold ? 700 : 400} ${px}px ${family}`;
    if (pen.font !== font) pen.font = font;
    return Math.ceil(pen.measureText(text).width) + 1;
  };
};

const curve = ({ from, bend, to }: Line): string => {
  const pull = (to.y - bend) * PULL;
  return `L${from.x} ${bend}C${from.x} ${bend + pull} ${to.x} ${to.y - pull} ${to.x} ${to.y}`;
};
const pathOf = (line: Line): string => `M${line.from.x} ${line.from.y}${curve(line)}`;

const rem = (size: number): string => `${size}rem`;

export function Thread<P extends ThreadPlace>({ stops, here, from = -Infinity, to = Infinity, placeName, onOpen, onPick, talkOf, onTalk, talkName = String, doorLeft, zone, small, still = false }: ThreadProps<P>) {
  const box = useRef<HTMLDivElement>(null);
  const picture = useRef<SVGSVGElement>(null);
  const bayFill = useId();
  const [frame, setFrame] = useState<Frame>();

  useLayoutEffect(() => {
    const el = box.current!;
    const look = (fonts: number) =>
      setFrame((was) => {
        const now = { width: el.clientWidth || PHONE, em: parseFloat(getComputedStyle(document.documentElement).fontSize) || 16, family: getComputedStyle(el).fontFamily || 'sans-serif', fonts: (was?.fonts ?? 0) + fonts };
        return was && was.width === now.width && was.em === now.em && was.family === now.family && was.fonts === now.fonts ? was : now;
      });
    look(0);
    const watch = typeof ResizeObserver === 'function' ? new ResizeObserver(() => look(0)) : undefined;
    watch?.observe(el);
    const loaded = () => look(1);
    document.fonts?.addEventListener?.('loadingdone', loaded);
    return () => {
      watch?.disconnect();
      document.fonts?.removeEventListener?.('loadingdone', loaded);
    };
  }, []);

  const cal = useMemo(() => calendar(stops, from, to, zone), [stops, from, to, zone]);
  const thread = useMemo(() => {
    if (!frame) return undefined;
    const words = ({ stop, visits, start, length }: Stay<P>) => ({ title: titleOfVisits(stop.place, visits, placeName), heading: headingOfVisits(stop, visits), time: small ? small.when(start) : `${cal.drawn(start)} · ${stayed(length).short}`, talk: talkOf?.(visits) });
    return layoutThread(stops, { width: frame.width, em: frame.em, measure: measurerOf(frame.family), here, from, to, words, doorLeft, ...(small ? { small } : { section: cal.section }) });
  }, [frame, stops, here, from, to, placeName, cal, small, talkOf, doorLeft]);

  const opened = thread !== undefined;
  useEffect(() => {
    if (!opened) return;
    const el = box.current!;
    el.querySelector('[aria-current]')?.scrollIntoView?.({ block: 'center' });
    if (still || reducedMotion() || typeof el.animate !== 'function') return;
    // Only what is on the screen draws itself in: the picture is uncovered from the top of the screen down, and each stop's words come as the line reaches them.
    const { top, height } = el.getBoundingClientRect();
    const first = Math.max(0, -top);
    const last = Math.min(height, window.innerHeight - top);
    const drawing = [
      picture.current!.animate([{ clipPath: `inset(0 0 ${height - first}px 0)` }, { clipPath: `inset(0 0 ${height - last}px 0)` }], { duration: DRAW_MS, easing: 'cubic-bezier(0.3, 0, 0.3, 1)' }),
    ];
    for (const words of el.querySelectorAll<HTMLElement>('[data-words]')) {
      const y = Number(words.dataset.words);
      if (y < first || y > last) continue;
      drawing.push(words.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 260, delay: (DRAW_MS * 0.8 * (y - first)) / Math.max(1, last - first), easing: 'ease-out', fill: 'backwards' }));
    }
    return () => drawing.forEach((a) => a.cancel());
  }, [opened, still]);

  if (!thread) return <div ref={box} className="relative w-full" />;

  const titles = new Map(thread.rows.map((r) => [r.stop.id, placeName(r.stop.place)]));
  /** What a screen reader hears of a row. */
  const nameOf = (row: Row<P>): string =>
    [
      titleOfVisits(row.stop.place, row.visits, placeName),
      headingOfVisits(row.stop, row.visits),
      row.here && 'you are here',
      cal.said(row.start),
      // what the small piece draws in the time's place is in the name too, when the clock's words do not already hold it
      small && !cal.said(row.start).includes(row.time) && row.time,
      stayed(row.length).said,
      row.back ? 'back again' : row.from !== undefined && `${row.branch ? `branch ${row.branch.n} of ${row.branch.of} ` : ''}from ${titles.get(row.from)}`,
    ].filter(Boolean).join(', ');

  const at = thread.rows.find((r) => r.here);
  const middle = at && at.pill.y + at.pill.h / 2;
  return (
    <div ref={box} className="relative w-full" style={{ height: thread.height }}>
      <svg ref={picture} aria-hidden="true" className="pointer-events-none absolute left-0 top-0" width={thread.width} height={thread.height}>
        <defs>
          <linearGradient id={bayFill} gradientUnits="userSpaceOnUse" x1={36} x2={150} y1={0} y2={0}>
            <stop offset={0} stopColor="var(--lp-accent)" style={{ stopColor: FLAME }} stopOpacity={0.34} />
            <stop offset={1} stopColor="var(--lp-accent)" style={{ stopColor: FLAME }} stopOpacity={0.08} />
          </linearGradient>
        </defs>
        {thread.bays.map((bay, i) => (
          <path key={i} d={`M${bay.x} ${bay.lines[0].bend}${bay.lines.map(curve).join('')}Z`} fill={`url(#${bayFill})`} opacity={bay.tone === 'quiet' ? 0.45 : undefined} />
        ))}
        {thread.lines.map((line, i) => (
          <path
            key={i} d={pathOf(line)} data-parent={line.parent} data-child={line.child} fill="none" stroke={line.tone === 'on' ? 'var(--lp-accent)' : QUIET} strokeLinecap="round"
            strokeWidth={line.tone === 'on' ? 2.5 : 2} {...(line.dotted && { strokeDasharray: '0.1 6', opacity: 0.6 })}
          />
        ))}
        {thread.rows.map(({ key, stop, pill, tone, peek, lane }) => (
          <rect
            key={key} data-pill={stop.id} x={pill.x} y={pill.y} width={pill.w} height={pill.h} rx={pill.w / 2} strokeWidth={peek ? 1.5 : 2.25} opacity={peek ? 0.65 : undefined}
            stroke={tone === 'on' ? 'var(--lp-accent)' : QUIET} fill={lane === 0 ? 'var(--lp-accent)' : tone === 'on' ? 'var(--lp-surface)' : 'var(--lp-canvas)'}
            style={lane === 0 ? { fill: tone === 'on' ? FLAME : QUIET } : undefined}
          />
        ))}
        {at && (
          <g>
            <circle cx={at.pill.x + at.pill.w / 2} cy={middle} r={19} fill="var(--lp-accent)" style={{ fill: FLAME }} fillOpacity={0.38} />
            <circle cx={at.pill.x + at.pill.w / 2} cy={middle} r={11} fill="var(--lp-accent)" stroke="var(--lp-surface)" strokeWidth={2.5} />
          </g>
        )}
      </svg>
      {/* the small piece has no headings: one list of its rows */}
      {small ? <ol>{thread.rows.map((row) => <Place key={row.key} row={row} name={nameOf(row)} onOpen={onOpen} talkName={talkName} />)}</ol> : null}
      {thread.headings.map((heading, n) => (
        <div key={heading.row}>
          <h2 className="absolute whitespace-nowrap text-muted" style={{ left: heading.box.x, top: heading.box.y, fontSize: rem(TYPE.time), lineHeight: rem(TYPE.line) }}>
            {heading.lines.map((line, i) => <span key={i} className="block">{line}</span>)}
          </h2>
          <ol>
            {thread.rows.slice(heading.row, thread.headings[n + 1]?.row).map((row) => <Place key={row.key} row={row} name={nameOf(row)} onOpen={onPick ? (stop) => onPick(stop, row.start) : onOpen} onTalk={onTalk} talkName={talkName} />)}
          </ol>
        </div>
      ))}
    </div>
  );
}

/** One time on a stop: its button, from the curve that leads to it down to the next one's, and its words. `data-mark` keeps High contrast's ring off it (src/index.css): the picture draws each
 *  stop itself, and rings would box the thread into a table. The clock is drawn over the button and is no part of it, for the button's name says the time in full, and what a button shows has to be
 *  in its name as it stands, for a voice that calls it by what it shows (the space that ends each line, which draws nothing, keeps two lines' words apart there). */
function Place<P>({ row, name, onOpen, onTalk, talkName }: { row: Row<P>; name: string; onOpen: (stop: Stop<P>) => void; onTalk?: (ref: string) => void; talkName: (ref: string) => string }) {
  const { stop, box, text, title, heading, time, timeBeside, chipAbove, peek, here, tone, talk, mark } = row;
  const strong = tone === 'on' && !peek;
  const line = peek ? TYPE.peekLine : TYPE.line;
  const lineHeight = rem(line);
  const words = { fontSize: rem(peek ? TYPE.peek : TYPE.title), lineHeight };
  return (
    <li>
      <button
        type="button" data-mark="stop" data-stop={stop.id} data-peek={peek ? '' : undefined} aria-label={name} aria-current={here ? 'location' : undefined} onClick={() => onOpen(stop)}
        className="absolute left-0 rounded-xl text-left active:bg-accent/10" style={{ top: box.y, width: box.w, height: box.h }}
      >
        <span data-words={text.y} className="absolute block whitespace-nowrap" style={{ left: text.x, top: text.y - box.y, width: text.w }}>
          {title.map((part, i) => <span key={i} className={`block ${strong ? 'font-bold text-fg' : 'text-muted'}`} style={words}>{part} </span>)}
          {heading.map((part, i) => <span key={i} className="block text-muted" style={words}>{part} </span>)}
          {here && (
            <span className={chipAbove === undefined ? 'block' : 'absolute right-0 block'} style={chipAbove !== undefined ? { top: `calc(${chipAbove} * ${lineHeight})` } : { marginTop: timeBeside ? CHIP_GAP : `calc(${lineHeight} + ${CHIP_GAP}px)` }}>
              <span className="inline-block rounded-full bg-accent align-top font-bold text-accent-fg" style={{ paddingInline: CHIP_PAD, fontSize: rem(TYPE.chip), lineHeight: rem(TYPE.chipLine) }}>You are here</span>
            </span>
          )}
        </span>
      </button>
      {chipAbove !== undefined ? null : <span
        aria-hidden="true" data-words={text.y} className={`pointer-events-none absolute whitespace-nowrap tabular-nums text-muted ${timeBeside ? 'text-right' : ''}`}
        style={{ left: text.x, top: timeBeside ? text.y : `calc(${text.y}px + ${rem((title.length + heading.length) * line)})`, width: text.w, fontSize: rem(peek ? TYPE.peek : TYPE.time), lineHeight }}
      >
        {time}
      </span>}
      {/* over the stop's button, in room under its words */}
      {talk === undefined || !mark ? null : (
        <button
          type="button" data-talk={talk} data-words={text.y} aria-label={`Open your talk: ${talkName(talk)}`} onClick={() => onTalk?.(talk)}
          className="absolute flex items-center justify-center rounded-full text-accent active:bg-accent/10" style={{ left: mark.x, top: mark.y, width: mark.w, height: mark.h }}
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" width={24} height={24} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 4.5h16v12h-9.5L5.5 20.5v-4H4z" />
            <path d="M8 9h8M8 12.5h5" />
          </svg>
        </button>
      )}
    </li>
  );
}
