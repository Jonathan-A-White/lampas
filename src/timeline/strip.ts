// src/timeline/strip.ts — the timeline strip itself (mw-fnvjof.17.317.2, docs/timeline-design.md; the second half of prototypes/timeline/timeline.js): one 2D canvas for the picture, drawn only
// while something moves, and the gestures that move it. It owns the view (where the strip stands and how far it is zoomed), the lanes and the frames; what is read, pressed and announced
// is real DOM that TimelineStrip.tsx lays over the picture from what this says at rest (`onRest`), so nothing here writes to the page while a finger is down. Time on the page's own clock
// (performance.now) times the finger's speed and every motion. The card (mw-fnvjof.17.317.3, EventCard.tsx) is the page's too: the strip is told the mark it is open on and the room it
// takes at the foot (`choose`), deals its lanes for the height left above it, keeps that mark in a lane and rings it; and it says what a card says of a mark (`cardOf`, card.ts). A strip
// made after a chapter turn begins where the last chapter's stood (`from`, follow.ts) and flies to its own chapter's time.
import { K_MAX, T0, T1, boundView, clamp, fitView, kMin, tAt, ticks, wholeView, xOf, yearLabel, yearOf, type View } from './axis';
import { eventCard, listCard, personCard, type Card } from './card';
import { LABEL, LAYOUT, MOTION, TYPE_SCALE_MAX } from './design';
import { dealLanes, packLanes, type Deal, type LaneMark } from './lanes';
import { chapterYears, marksOf, newTold, take, type Mark } from './marks';
import { easeInOut, easeOut, flyAt, flyMs, glideAt, glideRest, snapRest } from './motion';
import type { BookTimeline } from './types';
import { lifeWords, standsWords, whenOf } from './words';

/** A button over the picture, at rest: a mark in its lane, or the ruler where the ribbon holds what found no lane. Px from the strip's own corner. */
export interface StripHit {
  key: string;
  /** the mark's id ('e217', 'phezekiah_1512'), or 'ribbon' */
  mark: string;
  /** its name: 'Prophecies of Isaiah, about 759 to 697 BC', '8 near 770 BC' */
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** what is under it, each by name and years: one for a mark, several for a busy place on the ruler */
  names: string[];
  /** and each by its mark's id, in the same order: what its card or its list is of */
  ids: string[];
}

/** Where the strip stands, said each time it comes to rest. */
export interface StripRest {
  hits: StripHit[];
  /** the chapter's years are out of view, at this side */
  away: '' | 'left' | 'right';
  /** the top of the ruler, px: where the zoom buttons stand */
  spine: number;
  /** the whole Bible is in the width */
  whole: boolean;
  /** the strip stands on the chapter */
  home: boolean;
  canZoomIn: boolean;
  canZoomOut: boolean;
  /** what a screen reader hears of it: '778 to 678 BC, Isaiah 1' */
  stands: string;
  /** the year in the middle, as the data counts it (negative BC): what Bible Mapper's timeline opens at */
  year: number;
  /** the open book has a dated event (one with none opens on the whole Bible, with no column) */
  dated: boolean;
}

export interface StripOptions {
  book: string;
  chapter: number;
  /** the chapter as the Reader names it: 'Isaiah 1' */
  chapterName: string;
  /** every book's code, in canon order: the open book's file is read first, the rest after the first picture */
  books: readonly string[];
  load(book: string): Promise<BookTimeline>;
  /** a book's name as a verse chip writes it ('2 Kings'); its code where none is given */
  bookName?(code: string): string;
  /** where the last chapter's strip stood when he turned to this chapter: this strip begins there and flies to its own chapter's time */
  from?: View | null;
  onRest(rest: StripRest): void;
  /** the strip has begun to move: the buttons over the picture are hidden until it rests */
  onMoving(): void;
  /** every book's file is read and drawn */
  onLoaded?(): void;
  /** draw every event this many times: the budget's headroom, never the app */
  stress?: number;
}

/**
 * One thing the strip draws, in px from the strip's own corner, as a test reads it (`Strip.shapes`): the picture is a canvas, so what stands where is otherwise unseen. They come in the
 * order they are painted, so the chapter's highlight (`highlight`) is first and every `label` after it is painted over it.
 */
export interface Shape {
  kind: 'highlight' | 'rule' | 'tick' | 'bar' | 'dot' | 'cap' | 'life' | 'label';
  /** a label's kind: the name of an event or of a person, a year of the ruler, the chapter's name */
  of?: 'event' | 'person' | 'year' | 'chapter';
  /** the mark's id, for what belongs to a mark */
  mark?: string;
  /** a label's words as drawn (cut, when it did not fit) */
  text?: string;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

interface Timing {
  mean: number;
  p95: number;
  worst: number;
}

export interface Strip {
  readonly view: View;
  readonly home: View | null;
  readonly width: number;
  readonly deal: Deal;
  readonly stats: { frames: number; last: number; marks: number };
  /** the mark a card is open on: ringed, and kept in a lane whatever the crowd */
  readonly chosen: string | null;
  /**
   * A card stands at the strip's foot, `tray` px tall, open on the mark `id` (null for the ruler's list; null and 0 when it shuts): the lanes are dealt for the height left above it, and a
   * mark out of view is flown to.
   */
  choose(id: string | null, tray: number): void;
  /** What a card says of these marks: of one, its own card; of several, the ruler's list, headed `title`. Null when the strip has none of them. */
  cardOf(ids: readonly string[], title?: string): Card | null;
  earlier(): void;
  later(): void;
  zoomIn(): void;
  zoomOut(): void;
  /** flies out to the whole Bible; pressed again, back to where he was */
  toggleWhole(): void;
  /** flies back to the chapter */
  goHome(): void;
  /**
   * What the strip draws at its view, or at `at` (a view the strip is put at for one frame, at once, and brought back from): every label, bar, dot, life and piece of the ruler, with its
   * box. For tests (tests/e2e/timeline-labels.spec.ts): nothing in the app reads it.
   */
  shapes(at?: View): Shape[];
  /** The budget's run (docs/timeline-design.md 'The budget check'): `frames` frames of a pan across six widths at the chapter's zoom, then `frames` of a zoom out to the whole Bible and in to a day. */
  bench(frames?: number): { marks: number; width: number; height: number; ratio: number; pan: Timing; zoom: Timing } | null;
  destroy(): void;
}

/** The strip's root as a test finds it: the mounted strip is on the element (tests/e2e/timeline-dock.spec.ts, timeline-budget.spec.ts). */
export type StripRoot = HTMLElement & { timeline?: Strip };

const TOKENS = ['surface', 'line', 'fg', 'muted', 'accent', 'accent-fg'] as const;
type Token = (typeof TOKENS)[number];
/** Dark's own, for a page with no stylesheet (jsdom). */
const FALLBACK: Record<Token, string> = { surface: '#111725', line: '#232c40', fg: '#e7ebf3', muted: '#9aa5ba', accent: '#f2b544', 'accent-fg': '#1a1204' };

/** A token as six-digit hex: the build writes #ffffff as #fff. Any other form is given back as it is. */
const sixDigits = (colour: string): string => colour.replace(/^#([0-9a-f])([0-9a-f])([0-9a-f])$/i, '#$1$1$2$2$3$3');

/** A token's colour at an alpha. The tokens are hex (src/index.css); any other form is given back as it is. */
function rgba(colour: string, alpha: number): string {
  const hex = /^#([0-9a-f]{6})$/i.exec(sixDigits(colour))?.[1];
  if (!hex) return colour;
  return `rgba(${parseInt(hex.slice(0, 2), 16)}, ${parseInt(hex.slice(2, 4), 16)}, ${parseInt(hex.slice(4, 6), 16)}, ${alpha})`;
}

interface Reach {
  x0: number;
  x1: number;
  label: { shown: string; w: number };
  inside: boolean;
  bar: boolean;
  flip: boolean;
}
interface Packed {
  k: number;
  events: number;
  people: number;
  selected: string | null;
  reaches: Map<string, Reach>;
  lanes: Map<string, { id: string; lane: number }>;
  ribbons: { event: string[]; person: string[] };
}
interface Pan {
  id: number;
  x: number;
  y: number;
  c: number;
  moved: boolean;
  trail: [number, number][];
}

/** How far a life with no known birth or death runs on, fading, at that end. */
const OPEN_END = 56;
/** A wheel's last turn is this long ago before the strip counts as at rest. */
const WHEEL_REST_MS = 120;

export function mountStrip(root: StripRoot, canvas: HTMLCanvasElement, options: StripOptions): Strip {
  const { book, chapter, chapterName, stress = 1 } = options;
  // no matchMedia (jsdom) is read as reduced motion: every move lands at once
  const motion = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const reduced = (): boolean => motion === null || motion.matches;
  // jsdom has no canvas: the lanes and the buttons are still worked out, and nothing is drawn
  const ctx = typeof CanvasRenderingContext2D === 'undefined' ? null : canvas.getContext('2d', { alpha: false });
  const gone = new AbortController();
  const on = { signal: gone.signal };
  let dead = false;

  // ── the data: the open book at once, the rest of the Bible when the strip has drawn
  const told = newTold();
  let marks: Mark[] = [];
  const byId = new Map<string, Mark>();
  let chapterSpan: { a: number; b: number } | null = null;
  let begun = false;
  function build(): void {
    marks = marksOf(told, stress);
    byId.clear();
    for (const mark of marks) byId.set(mark.id, mark);
    labels.clear();
    laid = null;
    packed = null;
  }

  // ── size, colours, type
  let width = 0;
  let height = 0;
  let ratio = 1;
  const colours: Record<Token, string> = { ...FALLBACK };
  let face = 'sans-serif';
  let titlePx: number = LAYOUT.TITLE_PX;
  let smallPx: number = LAYOUT.SMALL_PX;
  const font = (px: number, weight = 500): string => `${weight} ${px}px ${face}`;
  // the tints a frame draws with, made when the look is read and never in a frame
  const tint = { column: '', book: '', rest: '', restEdge: '', clear: '', ground: '' };
  const fonts = { title: '', strong: '', small: '', smallStrong: '' };
  /** A mark's label, cut and measured once for this look. */
  const labels = new Map<string, { shown: string; w: number }>();
  function readLook(): void {
    const style = getComputedStyle(root);
    for (const name of TOKENS) colours[name] = sixDigits(style.getPropertyValue(`--lp-${name}`).trim()) || FALLBACK[name];
    face = style.fontFamily || 'sans-serif';
    // Settings > Appearance > Text size scales the root's font size: the picture's type follows it as far as a title still fits its bar
    const scale = Math.min(TYPE_SCALE_MAX, (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16) / 16);
    titlePx = LAYOUT.TITLE_PX * scale;
    smallPx = LAYOUT.SMALL_PX * scale;
    tint.column = rgba(colours.accent, 0.1);
    tint.book = rgba(colours.fg, 0.1);
    tint.rest = rgba(colours.muted, 0.08);
    tint.restEdge = rgba(colours.muted, 0.6);
    tint.clear = rgba(colours.surface, 0);
    tint.ground = rgba(colours.surface, 1);
    fonts.title = font(titlePx, 500);
    fonts.strong = font(titlePx, 600);
    fonts.small = font(smallPx, 500);
    fonts.smallStrong = font(smallPx, 600);
    labels.clear();
    laid = null;
    packed = null;
  }
  const measure = (text: string, px: number, weight: number): number => {
    if (!ctx) return text.length * px * 0.55;
    ctx.font = font(px, weight);
    return ctx.measureText(text).width;
  };
  /** A mark's label cut to LABEL_MAX, and its width: measured once. */
  function labelOf(mark: Mark): { shown: string; w: number } {
    let known = labels.get(mark.id);
    if (!known) {
      const weight = mark.rank < 1 ? 600 : 500;
      let shown = mark.text;
      let w = measure(shown, titlePx, weight);
      while (w > LAYOUT.LABEL_MAX && shown.length > 4) {
        shown = `${shown.slice(0, -2).trimEnd()}…`;
        w = measure(shown, titlePx, weight);
      }
      known = { shown, w: Math.ceil(w) };
      labels.set(mark.id, known);
    }
    return known;
  }

  // ── the view, the home, the lanes
  let view: View = { c: 0, k: 1 };
  let home: View | null = null;
  let whole: View = { c: 0, k: 1 };
  let before: View | null = null; // where he was when he pressed Whole Bible
  let aim: View | null = null; // where a move under way is going: a second press steps from there
  let deal: Deal = { events: 1, people: 0 };
  let packed: Packed | null = null; // the lanes of the marks at this zoom, in px from the axis's 0: a pan reuses it
  let laid: { k: number; selected: string | null; reaches: Map<string, Reach>; lists: { event: LaneMark[]; person: LaneMark[] } } | null = null; // every mark's reach and rank at this zoom, worked out once for the lanes and for what the lanes are dealt from
  let selected: string | null = null; // the mark a card is open on
  let tray = 0; // the height the card takes at the strip's foot, px
  let cameFrom = options.from ?? null; // where the last chapter's strip stood, until this one has opened
  const drawn = new Map<string, { y: number; in: number; label: number }>(); // per mark: where it is drawn now, eased toward where it belongs
  const stats = { frames: 0, last: 0, marks: 0 };

  /** The height the picture is laid out in: the strip's, less the card at its foot, never under the least strip. */
  const layoutHeight = (): number => Math.max(LAYOUT.STRIP_MIN, height - tray);
  const laneCount = (): number => Math.max(1, Math.floor((layoutHeight() - LAYOUT.FLAG - LAYOUT.SPINE) / LAYOUT.LANE));
  // in whole px: a card is as tall as its words need, and the ruler's hairlines must stay sharp above it
  const top = (): number => LAYOUT.FLAG + Math.floor(Math.max(0, layoutHeight() - LAYOUT.FLAG - LAYOUT.SPINE - laneCount() * LAYOUT.LANE) / 2);
  const spineY = (): number => top() + deal.events * LAYOUT.LANE;

  /** A mark's reach at this zoom, in px from the axis's 0: itself and its name. Never narrower than a thumb. */
  function reach(mark: Mark, k: number): Reach {
    const label = labelOf(mark);
    if (mark.kind === 'person') {
      const x0 = mark.a * k - (mark.openStart ? OPEN_END : 0);
      const end = mark.b * k + (mark.openEnd ? OPEN_END : 0);
      return { x0, x1: Math.max(end, x0 + label.w + 4, x0 + LAYOUT.TARGET) + LAYOUT.GAP, label, inside: true, bar: true, flip: false };
    }
    // an event of one day is a dot at every zoom: a day is the data's smallest grain
    const bar = mark.event.duration !== '1D' && (mark.b - mark.a) * k >= LAYOUT.DOT;
    const start = bar ? mark.a * k : mark.a * k - LAYOUT.DOT / 2;
    const end = bar ? mark.b * k : start + LAYOUT.DOT;
    const inside = bar && end - start >= label.w + 20;
    // a title that would run past the end of the Bible's time, where the widest view stops, stands before its mark instead: the New Testament's titles are never cut by the edge
    const flip = !inside && end + 6 + label.w > T1 * k + LAYOUT.ZOOM_BOX - 8 && start - 6 - label.w >= T0 * k + 8;
    const x0 = flip ? start - 6 - label.w : start;
    // a bar that holds its title needs no room after it: a reign that ends the year the next begins stands in the same lane, a hair between them
    const x1 = Math.max(inside || flip ? end : end + 6 + label.w, x0 + LAYOUT.TARGET) + (inside ? 0 : LAYOUT.GAP);
    return { x0, x1, label, inside, bar, flip };
  }

  /** Who chooses a lane first at this zoom: the chosen mark (its card is open), the chapter's, the book's, then the rest, those whose length suits the zoom before the far longer and the far shorter. */
  function rankAt(mark: Mark, k: number, r: Reach): number {
    if (mark.id === selected) return -1;
    if (mark.rank < 2) return mark.rank;
    // a day's dot suits no zoom more than another, so the spans go first; and a bar that holds its own title before one whose title must stand beside it, where the next bar wants to be
    if (!r.bar) return 2.25;
    const px = Math.max(8, (mark.b - mark.a) * k);
    return 2 + Math.min(0.24, Math.abs(Math.log(px / (mark.kind === 'event' ? LAYOUT.SUIT_EVENT : LAYOUT.SUIT_LIFE))) / 16) + (r.inside ? 0 : 0.1);
  }

  function lay(): NonNullable<typeof laid> {
    if (laid && laid.k === view.k && laid.selected === selected) return laid;
    const reaches = new Map<string, Reach>();
    const lists: { event: LaneMark[]; person: LaneMark[] } = { event: [], person: [] };
    for (const mark of marks) {
      const r = reach(mark, view.k);
      reaches.set(mark.id, r);
      lists[mark.kind].push({ id: mark.id, x0: r.x0, x1: r.x1, rank: rankAt(mark, view.k, r) });
    }
    laid = { k: view.k, selected, reaches, lists };
    return laid;
  }

  function pack(): Packed {
    if (packed && packed.k === view.k && packed.events === deal.events && packed.people === deal.people && packed.selected === selected) return packed;
    const { reaches, lists } = lay();
    const lanes = new Map<string, { id: string; lane: number }>();
    const ribbons: Packed['ribbons'] = { event: [], person: [] };
    for (const [kind, count] of [['event', deal.events], ['person', deal.people]] as const) {
      const { placed, ribbon } = packLanes(lists[kind], count);
      for (const place of placed) lanes.set(place.id, place);
      ribbons[kind] = ribbon;
    }
    packed = { k: view.k, events: deal.events, people: deal.people, selected, reaches, lanes, ribbons };
    return packed;
  }

  /** How many lanes the marks in view would fill, were there no limit: what the lanes are dealt from, at rest. */
  function need(): Deal {
    const { lists } = lay();
    const left = (view.c - width / 2 / view.k) * view.k;
    const inView = { event: lists.event.filter((m) => m.x1 > left && m.x0 < left + width), person: lists.person.filter((m) => m.x1 > left && m.x0 < left + width) };
    const used = (list: LaneMark[]): number => new Set(packLanes(list, 12).placed.map((p) => p.lane)).size;
    return { events: used(inView.event), people: used(inView.person) };
  }

  function dealAgain(): void {
    let next = dealLanes(layoutHeight(), need());
    // a life's card keeps a lane for the life, whatever the room
    if (selected?.startsWith('p') && next.people === 0) next = { events: Math.max(0, next.events - 1), people: 1 };
    if (next.events !== deal.events || next.people !== deal.people) {
      deal = next;
      packed = null;
    }
  }

  // ── drawing: one pass over the marks; nothing here reads the page's layout
  let lastDraw = 0;
  function roundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, radius: number): void {
    c.beginPath();
    const r = Math.max(0, Math.min(radius, w / 2));
    if (typeof c.roundRect === 'function') c.roundRect(x, y, Math.max(0, w), h, r);
    else c.rect(x, y, Math.max(0, w), h);
  }

  /** While `shapes` runs, every frame's shapes are put here. */
  let trace: Shape[] | null = null;
  /** `shapes` has the eases land at once, so its frames show where every mark belongs and the strip is left there. */
  let snap = false;
  const note = (shape: Shape): void => {
    trace?.push(shape);
  };

  function draw(now: number = performance.now()): boolean {
    if (!ctx || !width) return false;
    const began = performance.now();
    const dt = lastDraw ? Math.min(64, now - lastDraw) : 16.7;
    lastDraw = now;
    const ease = reduced() || snap ? 1 : 1 - Math.exp(-dt / MOTION.EASE_MS);
    const { reaches, lanes } = pack();
    const k = view.k;
    const origin = width / 2 - view.c * k; // a mark at px X from the axis's 0 is drawn at origin + X
    const spine = spineY();
    let moving = false;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = colours.surface;
    ctx.fillRect(0, 0, width, height);

    // the chapter's years: a soft column through the whole strip
    if (chapterSpan) {
      const a = Math.max(-4, origin + chapterSpan.a * k);
      const b = Math.min(width + 4, Math.max(origin + chapterSpan.b * k, origin + chapterSpan.a * k + 3));
      if (b > 0 && a < width) {
        ctx.fillStyle = tint.column;
        ctx.fillRect(a, 0, b - a, height);
        if (trace) note({ kind: 'highlight', x0: a, y0: 0, x1: b, y1: height });
        ctx.fillStyle = colours.accent;
        ctx.fillRect(a, 0, b - a, 2);
      }
    }

    // the ruler: a hairline down the strip at each written year, the line, the ticks, the years
    // the ruler stops where the zoom buttons' group begins, so no year or tick of it is ever under them (docs/timeline-design.md 'Labels at the sides')
    const rulerEnd = width - LAYOUT.ZOOM_BOX;
    const rule = ticks(view, width);
    ctx.fillStyle = colours.line;
    for (const tick of rule.major) if (Math.round(origin + tick.t * k) < rulerEnd) ctx.fillRect(Math.round(origin + tick.t * k), LAYOUT.FLAG, 1, height - LAYOUT.FLAG);
    ctx.fillRect(0, spine + 12, rulerEnd, 1);
    if (trace) note({ kind: 'rule', x0: 0, y0: spine + 12, x1: rulerEnd, y1: spine + 13 });
    ctx.fillStyle = colours.muted;
    for (const t of rule.minor) {
      if (Math.round(origin + t * k) >= rulerEnd) continue;
      ctx.fillRect(Math.round(origin + t * k), spine + 12, 1, 4);
      if (trace) note({ kind: 'tick', x0: Math.round(origin + t * k), y0: spine + 12, x1: Math.round(origin + t * k) + 1, y1: spine + 16 });
    }
    ctx.font = fonts.small;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    // months and days carry no year: the year at the left edge stays written there, and no tick is written under it
    const year = k >= 2 * LAYOUT.TICK_GAP ? yearLabel(tAt(0, view, width)) : '';
    const kept = year ? LABEL.EDGE + ctx.measureText(year).width + 36 : 0;
    // the ruler starts at Creation, at the left edge: a year written there is kept whole (a hair in from the edge) unless that would run into the year written before it
    let lastRight = -Infinity;
    for (const tick of rule.major) {
      const x = Math.round(origin + tick.t * k);
      if (x >= rulerEnd) continue;
      ctx.fillRect(x, spine + 12, 1, 7);
      if (trace) note({ kind: 'tick', x0: x, y0: spine + 12, x1: x + 1, y1: spine + 19 });
      const half = ctx.measureText(tick.label).width / 2;
      // a year stays whole between the left side's room and the ruler's end, a little off its tick where it must
      const at = clamp(x, LABEL.EDGE + half, Math.max(LABEL.EDGE + half, rulerEnd - half));
      if (x >= kept && at - half >= lastRight + 4 && at + half <= rulerEnd) {
        ctx.fillText(tick.label, at, spine + 30);
        if (trace) note({ kind: 'label', of: 'year', text: tick.label, x0: at - half, y0: spine + 30 - smallPx / 2, x1: at + half, y1: spine + 30 + smallPx / 2 });
        lastRight = at + half;
      }
    }
    ctx.textAlign = 'left';
    if (year) {
      ctx.fillStyle = colours.fg;
      ctx.font = fonts.smallStrong;
      ctx.fillText(year, LABEL.EDGE, spine + 30);
      if (trace) note({ kind: 'label', of: 'year', text: year, x0: LABEL.EDGE, y0: spine + 30 - smallPx / 2, x1: LABEL.EDGE + ctx.measureText(year).width, y1: spine + 30 + smallPx / 2 });
    }

    // the marks
    fontNow = '';
    let count = 0;
    for (const mark of marks) {
      const r = reaches.get(mark.id);
      if (!r) continue;
      const sx0 = origin + r.x0;
      const sx1 = origin + r.x1;
      const place = lanes.get(mark.id);
      const event = mark.kind === 'event';
      const lane = place ? (event ? spine - (place.lane + 0.5) * LAYOUT.LANE : spine + LAYOUT.SPINE + (place.lane + 0.5) * LAYOUT.LANE) : event ? spine + 6 : spine + LAYOUT.SPINE - 3;
      let state = drawn.get(mark.id);
      if (!state) {
        state = { y: lane, in: 0, label: 0 };
        drawn.set(mark.id, state);
      }
      const want = place ? 1 : 0;
      // a mark with no lane keeps the height it left from while it fades to the ribbon: only one with a lane has somewhere to go
      if ((place && Math.abs(state.y - lane) > 0.5) || Math.abs(state.in - want) > 0.02 || Math.abs(state.label - want) > 0.02) {
        if (place) state.y += (lane - state.y) * ease;
        state.in += (want - state.in) * ease;
        state.label += (want - state.label) * ease;
        if (sx1 > -40 && sx0 < width + 40) moving = true;
      } else {
        state.y = place ? lane : state.y;
        state.in = want;
        state.label = want;
      }
      if (sx1 < 0 || sx0 > width) continue;
      count++;
      const tone = mark.rank === 0 ? colours.accent : mark.rank === 1 ? colours.fg : colours.muted;
      const a = origin + mark.a * k;
      const b = origin + mark.b * k;

      // crowded out of the lanes: a quiet mark on the ruler's ribbon, so nothing is ever missing
      if (state.in < 0.98) {
        ctx.globalAlpha = (1 - state.in) * (mark.rank < 2 ? 0.9 : 0.55);
        ctx.fillStyle = tone;
        // the ribbon stops where the ruler does: the zoom buttons stand over what is right of it
        if (a <= rulerEnd) {
          if (event) {
            if (b - a >= 4) ctx.fillRect(a, spine + 5, Math.min(b, rulerEnd) - a, 2);
            else {
              ctx.beginPath();
              ctx.arc(a, spine + 6, 2, 0, 7);
              ctx.fill();
            }
          } else {
            ctx.globalAlpha = (1 - state.in) * 0.35;
            ctx.fillRect(Math.max(a, -2), spine + LAYOUT.SPINE - 5 + (mark.person.key.length % 2) * 3, Math.max(3, Math.min(b, rulerEnd) - Math.max(a, -2)), 1);
          }
        }
        ctx.globalAlpha = 1;
      }
      if (state.in < 0.02) continue;
      ctx.globalAlpha = state.in;
      if (mark.kind === 'event') drawEvent(ctx, mark, r, a, b, state.y, tone, state.label);
      else drawLife(ctx, mark, r, a, b, state.y, tone, state.label);
      ctx.globalAlpha = 1;
    }
    stats.marks = count;

    // the chapter's name, at the top of its column, held in view while any of the column is
    if (chapterSpan) {
      const a = origin + chapterSpan.a * k;
      const b = Math.max(origin + chapterSpan.b * k, a + 3);
      if (b > 0 && a < width) {
        ctx.font = fonts.smallStrong;
        const w = ctx.measureText(chapterName).width;
        ctx.fillStyle = colours.accent;
        const at = clamp(Math.max(a + 6, 8), 8, Math.max(8, Math.min(width - w - 8, Math.max(b - w - 6, a + 6))));
        ctx.fillText(chapterName, at, LAYOUT.FLAG / 2 + 3);
        if (trace) note({ kind: 'label', of: 'chapter', text: chapterName, x0: at, y0: LAYOUT.FLAG / 2 + 3 - smallPx / 2, x1: at + w, y1: LAYOUT.FLAG / 2 + 3 + smallPx / 2 });
      }
    }

    // time goes on past both sides; at Creation it does not, so the left side fades only as far as time lies beyond it
    const beyond = clamp(-(origin + T0 * k) / LAYOUT.EDGE_FADE, 0, 1);
    for (const [x, from, to, share] of [[0, 1, 0, beyond], [width - LAYOUT.EDGE_FADE, 0, 1, 1]] as const) {
      if (share <= 0) continue;
      const fade = ctx.createLinearGradient(x, 0, x + LAYOUT.EDGE_FADE, 0);
      fade.addColorStop(0, from ? tint.ground : tint.clear);
      fade.addColorStop(1, to ? tint.ground : tint.clear);
      ctx.fillStyle = fade;
      ctx.globalAlpha = share;
      ctx.fillRect(x, LAYOUT.FLAG, LAYOUT.EDGE_FADE, height - LAYOUT.FLAG);
      ctx.globalAlpha = 1;
    }
    stats.frames++;
    stats.last = performance.now() - began;
    return moving;
  }

  /** The canvas's font is set only when it changes: most marks of a frame share one. */
  let fontNow = '';
  function setFont(c: CanvasRenderingContext2D, to: string): void {
    if (fontNow === to) return;
    fontNow = to;
    c.font = to;
  }

  /** A name cut to `room` px with an ellipsis, keeping its `start` (its end is cut) or its `end` (its start is cut); null where not a letter of it fits. Measured with the canvas's font as it is set. */
  function cut(c: CanvasRenderingContext2D, text: string, room: number, keep: 'start' | 'end'): { shown: string; w: number } | null {
    const base = text.replace(/…$/, '');
    const made = (n: number): string => (keep === 'start' ? `${base.slice(0, n).trimEnd()}…` : `…${base.slice(base.length - n).trimStart()}`);
    let low = 0;
    let high = base.length - 1;
    while (low < high) {
      const mid = (low + high + 1) >> 1;
      if (c.measureText(made(mid)).width <= room) low = mid;
      else high = mid - 1;
    }
    return low > 0 ? { shown: made(low), w: Math.ceil(c.measureText(made(low)).width) } : null;
  }

  /**
   * Where a name that wants to stand at `x` stands within `lo` to `hi` (docs/timeline-design.md 'Labels at the sides'): where it is, when it is whole in there; else cut with an ellipsis to the
   * room it has (its end, when its start is in view; its start, when the side cuts that), and left out (null) when that room is under LABEL.MIN px. A name is never cut mid-word by the side.
   * The canvas's font is the name's.
   */
  function fit(c: CanvasRenderingContext2D, label: { shown: string; w: number }, x: number, lo: number, hi: number): { x: number; shown: string; w: number } | null {
    if (x >= lo && x + label.w <= hi) return { x, shown: label.shown, w: label.w };
    const from = Math.max(x, lo);
    const to = Math.min(x + label.w, hi);
    if (to - from < LABEL.MIN) return null;
    // its start is cut off at the left and its end is in view: the start is what is cut; otherwise the end is
    const made = cut(c, label.shown, to - from, x < lo && x + label.w <= hi ? 'end' : 'start');
    return made && { x: from, ...made };
  }

  function drawEvent(c: CanvasRenderingContext2D, mark: Mark, r: Reach, a: number, b: number, y: number, tone: string, labelShare: number): void {
    setFont(c, mark.rank === 0 ? fonts.strong : fonts.title);
    const lo = LABEL.EDGE;
    const hi = width - LABEL.EDGE;
    let textTone = tone;
    let put: { x: number; shown: string; w: number } | null;
    if (r.bar) {
      const x = Math.max(a + 1, -12);
      const w = Math.min(b - 1, width + 12) - x;
      roundRect(c, x, y - LAYOUT.BAR / 2, w, LAYOUT.BAR, 8);
      if (trace) note({ kind: 'bar', mark: mark.id, x0: Math.max(0, x), y0: y - LAYOUT.BAR / 2, x1: Math.min(width, x + w), y1: y + LAYOUT.BAR / 2 });
      if (mark.rank === 0) {
        c.fillStyle = tone;
        c.fill();
        textTone = r.inside ? colours['accent-fg'] : tone;
      } else if (mark.rank === 1) {
        c.fillStyle = tint.book;
        c.fill();
        c.fillStyle = colours.fg;
        c.fillRect(Math.max(a, 0), y - LAYOUT.BAR / 2 + 4, 3, LAYOUT.BAR - 8);
      } else {
        c.fillStyle = tint.rest;
        c.fill();
        c.strokeStyle = tint.restEdge;
        c.lineWidth = 1;
        c.stroke();
      }
      if (r.inside) {
        // a title inside its bar keeps in view while the bar is: it slides along as the bar leaves by the left, and is cut where the bar's end or the side leaves it less room
        const at = clamp(Math.max(a + 10, lo), a + 10, Math.max(a + 10, b - r.label.w - 10));
        put = fit(c, r.label, at, lo, Math.min(hi, b - 10));
      } else {
        // beside its bar, whole or cut by the side; with no room there, a cut name inside the bar when enough of the bar is in view; else none (the rule the spec names)
        put = fit(c, r.label, r.flip ? a - 6 - r.label.w : b + 6, lo, hi);
        const seen = Math.min(b, hi) - Math.max(a, lo);
        if (!put && seen >= LABEL.MIN + LABEL.INSIDE) {
          put = fit(c, r.label, Math.max(a, lo) + 10, Math.max(a, lo) + 10, Math.min(b, hi) - 10);
          if (mark.rank === 0) textTone = colours['accent-fg'];
        }
      }
    } else {
      // a day's dot: not nearer the start of time than its own radius, so one at Creation is whole
      const at = Math.max(a, xOf(T0, view, width) + LAYOUT.DOT / 2);
      c.beginPath();
      c.arc(at, y, LAYOUT.DOT / 2, 0, 7);
      if (trace) note({ kind: 'dot', mark: mark.id, x0: at - LAYOUT.DOT / 2, y0: y - LAYOUT.DOT / 2, x1: at + LAYOUT.DOT / 2, y1: y + LAYOUT.DOT / 2 });
      if (mark.rank < 2) {
        c.fillStyle = tone;
        c.fill();
      } else {
        c.strokeStyle = tone; // another book's day: a ring, not a dot, so colour is never the only sign
        c.lineWidth = 1.5;
        c.stroke();
      }
      put = fit(c, r.label, r.flip ? at - LAYOUT.DOT / 2 - 6 - r.label.w : at + LAYOUT.DOT / 2 + 6, lo, hi);
    }
    // the mark its card is open on: a ring of the accent round it
    if (mark.id === selected) {
      const x = r.bar ? Math.max(a, -12) - 3 : a - LAYOUT.DOT / 2 - 3;
      const w = r.bar ? Math.min(b, width + 12) - Math.max(a, -12) + 6 : LAYOUT.DOT + 6;
      roundRect(c, x, y - LAYOUT.BAR / 2 - 3, w, LAYOUT.BAR + 6, 11);
      c.strokeStyle = colours.accent;
      c.lineWidth = 2;
      c.stroke();
    }
    if (labelShare > 0.02 && put) {
      c.globalAlpha *= labelShare;
      c.fillStyle = textTone;
      c.fillText(put.shown, put.x, y + 1);
      if (trace) note({ kind: 'label', of: 'event', mark: mark.id, text: put.shown, x0: put.x, y0: y + 1 - titlePx / 2, x1: put.x + put.w, y1: y + 1 + titlePx / 2 });
    }
  }

  function drawLife(c: CanvasRenderingContext2D, mark: Mark & { kind: 'person' }, r: Reach, a0: number, b0: number, y: number, tone: string, labelShare: number): void {
    const line = y + 11;
    // a life starts no nearer the start of time than its dot's radius, and is never shorter than its dot and its cap side by side: Abel's, at the whole Bible, is whole
    const a = mark.openStart ? a0 : Math.max(a0, xOf(T0, view, width) + 5);
    const b = mark.openEnd || mark.openStart ? b0 : Math.max(b0, a + LABEL.LIFE_MIN);
    const from = mark.openStart ? a - OPEN_END : a;
    const to = mark.openEnd ? b + OPEN_END : b;
    // a life with no known birth or death fades out at that end
    if (mark.openStart || mark.openEnd) {
      const stroke = c.createLinearGradient(from, 0, to, 0);
      const span = Math.max(1, to - from);
      stroke.addColorStop(0, rgba(tone, mark.openStart ? 0 : 1));
      if (mark.openStart) stroke.addColorStop(Math.min(1, OPEN_END / span), tone);
      if (mark.openEnd) stroke.addColorStop(Math.max(0, 1 - OPEN_END / span), tone);
      stroke.addColorStop(1, rgba(tone, mark.openEnd ? 0 : 1));
      c.fillStyle = stroke;
    } else c.fillStyle = tone;
    const x = Math.max(from, -8);
    roundRect(c, x, line - LAYOUT.LIFE / 2, Math.max(2, Math.min(to, width + 8) - x), LAYOUT.LIFE, 2);
    c.fill();
    if (trace) note({ kind: 'life', mark: mark.id, x0: Math.max(0, x), y0: line - LAYOUT.LIFE / 2, x1: Math.min(width, to), y1: line + LAYOUT.LIFE / 2 });
    c.fillStyle = tone;
    if (!mark.openStart) {
      c.beginPath();
      c.arc(a, line, 5, 0, 7);
      c.fill();
      if (trace) note({ kind: 'dot', mark: mark.id, x0: a - 5, y0: line - 5, x1: a + 5, y1: line + 5 });
    }
    if (!mark.openEnd) {
      c.fillRect(b - 1, line - 6, 2, 12);
      if (trace) note({ kind: 'cap', mark: mark.id, x0: b - 1, y0: line - 6, x1: b + 1, y1: line + 6 });
    }
    if (mark.id === selected) {
      roundRect(c, x - 4, y - 20, Math.min(to, width + 8) - x + 8, 40, 10);
      c.strokeStyle = colours.accent;
      c.lineWidth = 2;
      c.stroke();
    }
    if (labelShare > 0.02) {
      setFont(c, mark.rank === 0 ? fonts.strong : fonts.title);
      // the name rides its line: at the line's start, or at the strip's left side while the start is out of view; cut or left out where a side leaves it too little room
      const put = fit(c, r.label, clamp(Math.max(from, LABEL.EDGE), from, Math.max(from, to - r.label.w)), LABEL.EDGE, width - LABEL.EDGE);
      if (!put) return;
      c.globalAlpha *= labelShare;
      c.fillText(put.shown, put.x, y - 7);
      if (trace) note({ kind: 'label', of: 'person', mark: mark.id, text: put.shown, x0: put.x, y0: y - 7 - titlePx / 2, x1: put.x + put.w, y1: y - 7 + titlePx / 2 });
    }
  }

  // ── frames: asked for only while something moves; at rest the strip runs no frame at all
  let frame = 0;
  let anim: ((now: number) => boolean) | null = null;
  function ask(): void {
    if (!frame && !dead) frame = requestAnimationFrame(step);
  }
  function step(now: number): void {
    frame = 0;
    if (dead) return;
    if (anim) {
      const done = anim(performance.now());
      if (done) {
        anim = null;
        rest();
      }
    }
    const moving = draw(now);
    if (anim || moving) ask();
    else lastDraw = 0;
  }

  const bounded = (next: View): View => boundView(next, width);
  let hidden = false;
  /** The strip moves: the buttons over the picture go until it rests. Said once a move. */
  function moves(): void {
    if (hidden) return;
    hidden = true;
    options.onMoving();
  }

  /** Go to a view over `ms`: a flight when `fly`, else a plain ease. At once when motion is reduced. */
  function go(target: View, ms: number, fly = false): void {
    const to = bounded(target);
    if (reduced() || ms <= 0) {
      view = to;
      anim = null;
      rest();
      ask();
      return;
    }
    moves();
    aim = to;
    const from = { ...view };
    const began = performance.now();
    anim = (now) => {
      const p = clamp((now - began) / ms, 0, 1);
      view = fly ? bounded(flyAt(from, to, width, easeInOut(p))) : { c: from.c + (to.c - from.c) * easeOut(p), k: Math.exp(Math.log(from.k) + (Math.log(to.k) - Math.log(from.k)) * easeOut(p)) };
      if (p >= 1) view = to;
      return p >= 1;
    };
    ask();
  }
  const flyTo = (to: View): void => go(to, flyMs(view, bounded(to), width), true);
  /** One step of the zoom buttons or keys, about the middle; a second press before the first has landed steps on from where that one is going. */
  const zoomStep = (factor: number): void => {
    const base = aim ?? view;
    go({ c: base.c, k: base.k * factor }, MOTION.ZOOM_MS);
  };
  /** One step of Earlier, Later or an arrow key. */
  const panStep = (by: 1 | -1): void => {
    const base = aim ?? view;
    go({ c: base.c + (by * MOTION.PAN_STEP * width) / base.k, k: base.k }, MOTION.SPRING_MS);
  };

  const atHome = (): boolean => home !== null && Math.abs((view.c - home.c) * view.k) < 1 && Math.abs(Math.log(view.k / home.k)) < 0.01;
  const atWhole = (): boolean => Math.abs(Math.log(view.k / whole.k)) < 0.01 && Math.abs((view.c - whole.c) * view.k) < 1;

  // ── at rest: the lanes are dealt again from what is in view, and the page is told what stands where, for the real buttons over the picture
  function rest(): void {
    aim = null;
    hidden = false;
    if (!begun || !width) return;
    dealAgain();
    const { reaches, lanes, ribbons } = pack();
    const origin = width / 2 - view.c * view.k;
    const spine = spineY();
    const hits: StripHit[] = [];
    const nameOf = (mark: Mark): string => `${mark.kind === 'event' ? mark.event.title : mark.person.name}, ${mark.kind === 'event' ? whenOf(mark.event) : lifeWords(mark.person)}`;
    for (const mark of marks) {
      const place = lanes.get(mark.id);
      const r = reaches.get(mark.id);
      if (!place || !r) continue;
      const x0 = Math.max(0, origin + r.x0);
      const x1 = Math.min(width, origin + r.x1 - (r.inside ? 0 : LAYOUT.GAP));
      if (x1 - x0 < 12) continue;
      const event = mark.kind === 'event';
      const y = event ? spine - (place.lane + 1) * LAYOUT.LANE : spine + LAYOUT.SPINE + place.lane * LAYOUT.LANE;
      hits.push({ key: mark.id, mark: mark.id, label: nameOf(mark), x: Math.round(x0), y: Math.round(y), w: Math.round(Math.max(x1 - x0, Math.min(LAYOUT.TARGET, width - x0))), h: LAYOUT.LANE, names: [nameOf(mark)], ids: [mark.id] });
    }
    // the ribbon: what found no lane, a thumb's width at a time; it stops where the ruler does, the zoom buttons standing right of that
    const rulerEnd = width - LAYOUT.ZOOM_BOX;
    const crowd = [...ribbons.event, ...ribbons.person]
      .map((id) => byId.get(id))
      .filter((mark): mark is Mark => mark !== undefined)
      .map((mark) => ({ mark, x0: Math.max(0, origin + mark.a * view.k), x1: Math.min(rulerEnd, Math.max(origin + mark.b * view.k, origin + mark.a * view.k + 1)) }))
      .filter((m) => m.x1 >= 0 && m.x0 <= rulerEnd)
      .sort((a, b) => a.x0 - b.x0);
    for (let i = 0; i < crowd.length; ) {
      let j = i;
      let end = Math.min(crowd[i].x1, crowd[i].x0 + LAYOUT.TARGET);
      while (j + 1 < crowd.length && crowd[j + 1].x0 <= Math.max(end, crowd[i].x0 + LAYOUT.TARGET)) {
        j++;
        end = Math.max(end, Math.min(crowd[j].x1, crowd[j].x0 + LAYOUT.TARGET));
      }
      // in the order they would have chosen lanes: the chapter's, the book's, the rest, each by year
      const group = crowd.slice(i, j + 1).map((m) => m.mark).sort((a, b) => a.rank - b.rank || a.a - b.a);
      const x0 = crowd[i].x0;
      const w = Math.max(LAYOUT.TARGET, end - x0);
      const x = clamp(x0 - (w - (end - x0)) / 2, 0, Math.max(0, rulerEnd - w));
      const near = yearLabel(tAt(x + w / 2, view, width));
      hits.push({ key: `ribbon${i}`, mark: 'ribbon', label: group.length === 1 ? nameOf(group[0]) : `${group.length} near ${near}`, x: Math.round(x), y: Math.round(spine), w: Math.round(w), h: LAYOUT.SPINE, names: group.map(nameOf), ids: group.map((mark) => mark.id) });
      i = j + 1;
    }
    // the way back to the chapter, at the side it lies on, when its years are out of view
    let away: StripRest['away'] = '';
    if (chapterSpan) {
      const a = origin + chapterSpan.a * view.k;
      const b = origin + chapterSpan.b * view.k;
      away = b < 0 ? 'left' : a > width ? 'right' : '';
    }
    const left = tAt(0, view, width);
    const right = tAt(width, view, width);
    options.onRest({
      hits,
      away,
      spine: Math.round(spine),
      whole: atWhole(),
      home: atHome(),
      canZoomIn: view.k < K_MAX * 0.999,
      canZoomOut: view.k > kMin(width) * 1.001,
      stands: `${standsWords(Math.max(left, T0), Math.min(right, T1))}${atHome() ? `, ${chapterName}` : ''}`,
      year: yearOf(view.c),
      dated: chapterSpan !== null,
    });
  }

  // ── gestures: one finger pans, and lets go into a glide; two zoom about the place between them. Up and down are the page's (the dock's body scrolls): touch-action is pan-y.
  const fingers = new Map<number, { x: number; y: number }>();
  let pan: Pan | null = null;
  let pinch: { span: number; k: number; t: number } | null = null;
  let dragged = false;
  // where the strip's left edge is on the screen: read when a finger comes down or the wheel turns, never while a finger moves
  let edge = 0;
  const local = (event: { clientX: number }): number => event.clientX - edge;

  root.addEventListener(
    'pointerdown',
    (event) => {
      // a new press is a new tap: a finger's drag ends with no click to swallow, and must not cost the next tap (on a zoom button, on the chapter's name) its own
      dragged = false;
      if ((event.target as Element).closest('[data-nopan]') || (event.pointerType === 'mouse' && event.button !== 0) || !begun) return;
      if (event.pointerType === 'touch' && (event.clientX < MOTION.EDGE_PX || event.clientX > window.innerWidth - MOTION.EDGE_PX)) return;
      edge = root.getBoundingClientRect().left;
      fingers.set(event.pointerId, { x: local(event), y: event.clientY });
      // a finger on a gliding strip catches it
      if (anim) {
        anim = null;
        aim = null;
        dragged = true;
      }
      if (fingers.size === 1) pan = { id: event.pointerId, x: local(event), y: event.clientY, c: view.c, moved: false, trail: [[performance.now(), local(event)]] };
      else if (fingers.size === 2) beginPinch();
    },
    on,
  );

  function beginPinch(): void {
    const [a, b] = [...fingers.values()];
    const mid = (a.x + b.x) / 2;
    pinch = { span: Math.max(24, Math.hypot(a.x - b.x, a.y - b.y)), k: view.k, t: tAt(mid, view, width) };
    pan = null;
    dragged = true;
    moves();
  }

  root.addEventListener(
    'pointermove',
    (event) => {
      const finger = fingers.get(event.pointerId);
      if (!finger) return;
      finger.x = local(event);
      finger.y = event.clientY;
      if (pinch && fingers.size >= 2) {
        const [a, b] = [...fingers.values()];
        const mid = (a.x + b.x) / 2;
        // a hard stop at Creation, AD 100 and the two ends of the zoom: the strip never shows a year before the first
        const k = clamp(pinch.k * (Math.max(24, Math.hypot(a.x - b.x, a.y - b.y)) / pinch.span), kMin(width), K_MAX);
        view = bounded({ c: pinch.t - (mid - width / 2) / k, k });
        ask();
        return;
      }
      if (!pan || pan.id !== event.pointerId) return;
      let dx = finger.x - pan.x;
      if (!pan.moved) {
        if (Math.abs(dx) < MOTION.TAP_SLOP || Math.abs(dx) <= Math.abs(finger.y - pan.y)) return;
        pan.moved = true;
        dragged = true;
        // time moves one to one from the 8th px: the slop is taken off where the pan takes hold, so there is no jump
        pan.x += Math.sign(dx) * MOTION.TAP_SLOP;
        dx = finger.x - pan.x;
        try {
          root.setPointerCapture(event.pointerId);
        } catch {
          // a pointer that has already gone: the pan ends with its lift
        }
        moves();
      }
      view = bounded({ c: pan.c - dx / view.k, k: view.k });
      const now = performance.now();
      pan.trail.push([now, finger.x]);
      while (pan.trail.length > 2 && now - pan.trail[0][0] > MOTION.SPEED_WINDOW_MS) pan.trail.shift();
      ask();
    },
    on,
  );

  function lift(event: PointerEvent): void {
    if (!fingers.delete(event.pointerId)) return;
    if (pinch) {
      pinch = null;
      const [last] = [...fingers];
      if (last) {
        // one finger left of the two: it goes on as a pan from where it is
        pan = { id: last[0], x: last[1].x, y: last[1].y, c: view.c, moved: true, trail: [[performance.now(), last[1].x]] };
        return;
      }
      settle(0);
      return;
    }
    if (!pan || pan.id !== event.pointerId) return;
    const { moved, trail } = pan;
    pan = null;
    if (!moved) {
      // a tap that caught a glide leaves the strip where it was caught
      if (dragged) settle(0);
      return;
    }
    const [t0, x0] = trail[0];
    const [t1, x1] = trail[trail.length - 1];
    const quiet = performance.now() - t1 > MOTION.SPEED_WINDOW_MS; // a finger that stopped before lifting throws nothing
    settle(event.type === 'pointercancel' || quiet || t1 === t0 ? 0 : clamp((x1 - x0) / (t1 - t0), -MOTION.FLING_MAX, MOTION.FLING_MAX));
  }
  root.addEventListener('pointerup', lift, on);
  root.addEventListener('pointercancel', lift, on);
  // a tap that became a drag, or that caught a glide, presses nothing
  root.addEventListener(
    'click',
    (event) => {
      if (!dragged) return;
      dragged = false;
      event.stopPropagation();
      event.preventDefault();
    },
    { capture: true, signal: gone.signal },
  );
  // a pan or a pinch under way is ours: the page must not take the fingers back for a scroll (docs/pwa-best-practices.md: pan-y and a touchmove that is not passive)
  root.addEventListener(
    'touchmove',
    (event) => {
      if ((pinch || pan?.moved) && event.cancelable) event.preventDefault();
    },
    { passive: false, signal: gone.signal },
  );

  /** A finger let go at `velocity` px/ms: glide to rest (on the chapter when it would rest near it), or come back from past an end. */
  function settle(velocity: number): void {
    const k = clamp(view.k, kMin(width), K_MAX);
    const inside = bounded(view);
    if (inside.k !== view.k || inside.c !== view.c) return go(inside, MOTION.SPRING_MS);
    const fling = Math.abs(velocity) >= MOTION.FLING_MIN && !reduced();
    // in px: the strip's middle now is 0, the chapter's middle is where the snap looks
    let restPx = fling ? glideRest(0, -velocity) : 0;
    const snaps = home !== null && chapterSpan !== null && (chapterSpan.b - chapterSpan.a) * k < width && Math.abs(Math.log(k / home.k)) < Math.log(1.5);
    if (snaps && home) restPx = snapRest(restPx, (home.c - view.c) * k);
    const to = bounded({ c: view.c + restPx / k, k }).c;
    if (Math.abs(to - view.c) * k < 0.5) {
      rest();
      ask();
      return;
    }
    if (!fling) return go({ c: to, k }, MOTION.SPRING_MS);
    const from = view.c;
    const began = performance.now();
    const lands = snaps && home !== null && to === home.c;
    moves();
    anim = (now) => {
      view = { c: glideAt(from, to, now - began), k };
      if (Math.abs(to - view.c) * k >= 0.5) return false;
      view = { c: to, k };
      // the hold's own tick (src/ui/longPress.ts), as the strip settles on the chapter
      if (lands && typeof navigator.vibrate === 'function') navigator.vibrate(10);
      return true;
    };
    ask();
  }

  // a mouse and a trackpad: sideways moves time, a pinch (ctrl and the wheel) zooms about the pointer; up and down stay the page's
  let wheelRest = 0;
  root.addEventListener(
    'wheel',
    (event) => {
      if (!begun) return;
      const sideways = Math.abs(event.deltaX) > Math.abs(event.deltaY) || event.shiftKey;
      if (!event.ctrlKey && !sideways) return;
      event.preventDefault();
      edge = root.getBoundingClientRect().left;
      anim = null;
      aim = null;
      if (event.ctrlKey) {
        const x = local(event);
        const k = clamp(view.k * Math.exp(-event.deltaY * 0.01), kMin(width), K_MAX);
        view = bounded({ c: tAt(x, view, width) - (x - width / 2) / k, k });
      } else view = bounded({ c: view.c + (event.deltaX || event.deltaY) / view.k, k: view.k });
      moves();
      ask();
      // the wheel has no lift: the strip is at rest when it has not turned for a moment
      window.clearTimeout(wheelRest);
      wheelRest = window.setTimeout(() => {
        if (dead || anim) return;
        rest();
        ask();
      }, WHEEL_REST_MS);
    },
    { passive: false, signal: gone.signal },
  );

  const goHome = (): void => {
    if (home) flyTo(home);
  };
  root.addEventListener(
    'keydown',
    (event) => {
      if (event.target !== root || !begun || event.ctrlKey || event.metaKey || event.altKey) return;
      const acts: Record<string, () => void> = {
        ArrowLeft: () => panStep(-1),
        ArrowRight: () => panStep(1),
        '+': () => zoomStep(MOTION.ZOOM_STEP),
        '=': () => zoomStep(MOTION.ZOOM_STEP),
        '-': () => zoomStep(1 / MOTION.ZOOM_STEP),
        Home: goHome,
      };
      const act = acts[event.key];
      if (!act) return;
      event.preventDefault();
      act();
    },
    on,
  );

  // ── the box: the canvas is the strip's size at up to two device px to one; the views are worked out again from the width
  function size(): void {
    const box = root.getBoundingClientRect();
    if (!box.width || !box.height || (box.width === width && box.height === height)) return;
    const wasHome = home !== null && atHome();
    const wasWhole = width > 0 && atWhole();
    const first = width === 0;
    width = box.width;
    height = box.height;
    ratio = Math.min(LAYOUT.DPR_MAX, Math.max(1, window.devicePixelRatio || 1));
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    whole = wholeView(width);
    home = chapterSpan ? bounded(fitView(chapterSpan.a, chapterSpan.b, width)) : null;
    if (first) view = cameFrom ?? whole;
    else if (wasWhole) view = whole;
    if (begun && first) firstPicture();
    else if (begun && wasHome && !wasWhole) view = home ?? whole;
    view = bounded(view);
    packed = null;
    if (anim) return ask();
    rest();
    draw();
  }

  /**
   * The strip's first picture with its data: on the chapter's time (a book with no date: the whole Bible). After a chapter turn it begins where the last chapter's strip stood and flies
   * there, so the eye keeps its place as the column and its name move; under reduced motion it is there at once.
   */
  function firstPicture(): void {
    home = chapterSpan ? bounded(fitView(chapterSpan.a, chapterSpan.b, width)) : null;
    const to = bounded(home ?? whole);
    const came = cameFrom ? bounded(cameFrom) : null;
    cameFrom = null;
    view = to;
    if (!came || reduced() || (Math.abs((came.c - to.c) * to.k) < 1 && Math.abs(Math.log(came.k / to.k)) < 0.01)) return;
    view = came;
    flyTo(to);
  }

  /** The chosen mark is brought into view when it is out of it: a life whole in the width; an event by a move at this zoom, or drawn back to when it is too long for that. */
  function bring(mark: Mark): void {
    const person = mark.kind === 'person';
    const a = person && mark.openStart ? mark.a - 30 : mark.a;
    const b = person && mark.openEnd ? mark.b + 30 : mark.b;
    if (xOf(b, view, width) >= 40 && xOf(a, view, width) <= width - 40) return;
    if (person) flyTo(fitView(a, b, width, 0.7));
    else if ((b - a) * view.k <= width * 0.7) flyTo({ c: (a + b) / 2, k: view.k });
    else flyTo(fitView(a, b, width, 0.4));
  }

  readLook();
  const sized = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(size);
  sized?.observe(root);
  size();
  const looked = typeof MutationObserver === 'undefined' ? null : new MutationObserver(() => {
    readLook();
    if (begun && !anim) rest();
    ask();
  });
  looked?.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'style', 'class'] });
  void document.fonts?.ready.then(() => {
    if (dead) return;
    readLook();
    if (begun && !anim) rest();
    ask();
  });

  // the open book first: the strip opens on the chapter's years; then the rest of the Bible, whose events stand quiet round the chapter's
  void options
    .load(book)
    .catch((): BookTimeline => ({ book, credit: '', events: [], people: {}, places: {} }))
    .then((own) => {
      if (dead) return;
      take(told, own, true, chapter);
      chapterSpan = chapterYears(told);
      build();
      begun = true;
      if (width) {
        firstPicture();
        if (anim) ask();
        else {
          rest();
          draw();
        }
      }
      return Promise.all(options.books.filter((code) => code !== book).map((code) => options.load(code).then((file) => !dead && take(told, file, false, chapter), () => undefined)));
    })
    .then(() => {
      if (dead) return;
      build();
      if (!anim && !pan && !pinch) rest();
      ask();
      options.onLoaded?.();
    });

  const api: Strip = {
    get view() {
      return view;
    },
    get home() {
      return home;
    },
    get width() {
      return width;
    },
    get deal() {
      return deal;
    },
    stats,
    get chosen() {
      return selected;
    },
    choose(id, px) {
      const room = Math.max(0, px);
      if (id === selected && room === tray) return;
      const fresh = id !== null && id !== selected;
      selected = id;
      tray = room;
      laid = null;
      packed = null;
      if (!begun || !width) return;
      // a move under way lays the lanes out itself when it lands
      if (anim || pan || pinch) return ask();
      rest();
      ask();
      const mark = fresh ? byId.get(id) : undefined;
      if (mark) bring(mark);
    },
    cardOf(ids, title = '') {
      const found = ids.map((id) => byId.get(id)).filter((mark): mark is Mark => mark !== undefined);
      if (found.length === 0) return null;
      if (ids.length > 1) return listCard(found, title);
      const [mark] = found;
      if (mark.kind === 'person') return personCard(mark, { has: (id) => byId.has(id) });
      return eventCard(mark, { book, chapter, books: options.books, bookName: options.bookName ?? ((code) => code), person: (key) => told.people.get(key), has: (id) => byId.has(id) });
    },
    earlier: () => panStep(-1),
    later: () => panStep(1),
    zoomIn: () => zoomStep(MOTION.ZOOM_STEP),
    zoomOut: () => zoomStep(1 / MOTION.ZOOM_STEP),
    toggleWhole() {
      if (!begun || !width) return;
      if (atWhole()) return flyTo(before ?? home ?? whole);
      before = { ...view };
      flyTo(whole);
    },
    goHome,
    shapes(at) {
      if (!ctx || !width) return [];
      const kept = { ...view };
      const out: Shape[] = [];
      if (at) {
        view = bounded(at);
        packed = null;
        dealAgain();
      }
      snap = true;
      trace = out;
      try {
        draw();
        trace = null;
        view = kept;
        packed = null;
        lastDraw = 0;
        dealAgain();
        draw();
      } finally {
        trace = null;
        snap = false;
      }
      return out;
    },
    bench(frames = 240) {
      if (!ctx || !width) return null;
      const kept = { ...view };
      const start = home ?? whole;
      const time = (views: View[]): Timing => {
        const ms: number[] = [];
        let clock = 0;
        for (const next of views) {
          view = next;
          const began = performance.now();
          dealAgain();
          draw((clock += 16.7));
          // the drawing is done inside the time: a pixel is read back
          ctx.getImageData(0, 0, 1, 1);
          ms.push(performance.now() - began);
        }
        ms.sort((a, b) => a - b);
        return { mean: ms.reduce((a, b) => a + b, 0) / ms.length, p95: ms[Math.floor(ms.length * 0.95)], worst: ms[ms.length - 1] };
      };
      const pans = Array.from({ length: frames }, (_, i) => ({ c: start.c + ((i / frames) * 6 - 3) * (width / start.k), k: start.k }));
      const low = kMin(width);
      const zooms = Array.from({ length: frames }, (_, i) => {
        const p = i / (frames - 1);
        const k = p < 0.5 ? Math.exp(Math.log(start.k) + (Math.log(low) - Math.log(start.k)) * (p * 2)) : Math.exp(Math.log(low) + (Math.log(K_MAX) - Math.log(low)) * (p * 2 - 1));
        return { c: start.c, k };
      });
      const result = { marks: marks.length, width, height, ratio, pan: time(pans), zoom: time(zooms) };
      view = kept;
      packed = null;
      lastDraw = 0;
      rest();
      draw();
      return result;
    },
    destroy() {
      dead = true;
      gone.abort();
      sized?.disconnect();
      looked?.disconnect();
      window.clearTimeout(wheelRest);
      if (frame) cancelAnimationFrame(frame);
      delete root.timeline;
    },
  };
  root.timeline = api;
  return api;
}
