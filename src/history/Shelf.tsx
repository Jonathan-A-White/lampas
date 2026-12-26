// src/history/Shelf.tsx — Lampas History's Shelf (mw-fi2wq9i.16, the vault's plans/lampas-history-2026-12-23: heat/b.png and split/shelf-jewish.png): each book a spine, wider if the book is longer,
// brighter the more time he has spent in it. A lego piece: it is given the books in their order, the names for the shelf's edges and a height, and calls back with the book touched; it reads nothing
// of the app. Its colours and type are its own style sheet below (the themes are read from <html data-theme>, src/index.css). The view is called Shelf.

import { useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react';

export interface ShelfBook {
  code: string;
  name: string;
  /** how long the book is, in chapters: its spine's width */
  length: number;
  /** the time spent in it, ms */
  time: number;
}

/** A name on the shelf's edge and the codes of the books that stand over it. */
export interface ShelfSection {
  name: string;
  codes: readonly string[];
}

export interface ShelfProps {
  books: readonly ShelfBook[];
  sections?: readonly ShelfSection[];
  /** the box's height in px; taller shelves scroll in it */
  height: number;
  /** lower spines and closer shelves, for a short box (the Reader's dock) */
  short?: boolean;
  /** the code of the book pulled out */
  open?: string;
  onPick: (book: ShelfBook) => void;
}

/** How many brightnesses a book that was read can have. */
const LEVELS = 5;
/** A spine over this wide is pulled from the shelf far enough to read its name across. */
const ACROSS_PX = 70;
/** A touch takes the nearest spine within this far of it, half a thumb. */
const REACH_PX = 22;
/** What a lit spine is worth over an unlit one, in px of nearness: under half a thin spine, so an unlit one is still had at its middle. */
const LIT_PX = 4;
/** A finger that has gone this far along the shelf is sliding, not tapping. */
const SLIDE_PX = 8;

/** 0 for a book never read, else 1 to LEVELS by its time against the most read, on the design's curve (^0.6), which lifts the lesser books of a long history. More time is never a lower level. */
function levelOf(time: number, most: number): number {
  return time <= 0 ? 0 : Math.ceil(LEVELS * (time / most) ** 0.6);
}

/** A time as a screen reader says it. */
function spoken(time: number): string {
  if (time <= 0) return 'not read';
  const minutes = Math.floor(time / 60_000);
  if (minutes === 0) return 'under a minute';
  const part = (n: number, unit: string) => (n === 0 ? [] : [`${n} ${unit}${n === 1 ? '' : 's'}`]);
  return [...part(Math.floor(minutes / 60), 'hour'), ...part(minutes % 60, 'minute')].join(' ');
}

/** The books a shelf begins at when no edge is named, as heat/b.png stands them: after Kings, the Song, Malachi and Philemon. */
const SHELF_STARTS = ['1ch', 'isa', 'mat', 'heb'];

/** The books in shelves, the order untouched: runs of one edge name, or, with no names, broken where the Bible does. */
function runsOf(books: readonly ShelfBook[], sections: readonly ShelfSection[]) {
  const runs: { name?: string; books: ShelfBook[] }[] = [];
  for (const book of books) {
    const name = sections.find((s) => s.codes.includes(book.code))?.name;
    const last = runs.at(-1);
    const breaks = sections.length === 0 && SHELF_STARTS.includes(book.code);
    if (last && last.name === name && !breaks) last.books.push(book);
    else runs.push({ name, books: [book] });
  }
  return runs;
}

/** The dark and the light palettes are the design's ramps; high contrast's holds 7 to 1. Each level's ink is chosen to read on it (tests/unit/history-shelf.test.tsx). */
const DARK = '--shelf-1:#30291f;--shelf-2:#5f4720;--shelf-3:#a87a28;--shelf-4:#f2b544;--shelf-5:#ffe6ad;--shelf-ink-1:#fff3d6;--shelf-ink-2:#fff3d6;--shelf-ink-3:#1a1204;--shelf-ink-4:#1a1204;--shelf-ink-5:#1a1204';
const LIGHT = '--shelf-1:#efe4cb;--shelf-2:#f3d391;--shelf-3:#f2b544;--shelf-4:#c4811a;--shelf-5:#8a5706;--shelf-ink-1:#1a1204;--shelf-ink-2:#1a1204;--shelf-ink-3:#1a1204;--shelf-ink-4:#1a1204;--shelf-ink-5:#ffffff';
const CONTRAST = '--shelf-1:#2b2300;--shelf-2:#5a4a00;--shelf-3:#b89a00;--shelf-4:#ffd60a;--shelf-5:#fff3b0;--shelf-ink-1:#ffffff;--shelf-ink-2:#ffffff;--shelf-ink-3:#000000;--shelf-ink-4:#000000;--shelf-ink-5:#000000';

const STYLE = `
.lp-shelf{--shelf-thin:1.2em;${DARK}}
@media (prefers-color-scheme: light){:root:not([data-theme="dark"]):not([data-theme="contrast"]) .lp-shelf{${LIGHT}}}
:root[data-theme="light"] .lp-shelf,:root[data-theme="sepia"] .lp-shelf{${LIGHT}}
:root[data-theme="contrast"] .lp-shelf{--shelf-thin:1.5em;${CONTRAST}}
.lp-shelf{overscroll-behavior:contain;touch-action:pan-y;padding:16px 10px 8px;box-sizing:border-box}
.lp-shelf-run{display:flex;flex-wrap:wrap;row-gap:14px;margin-bottom:14px}
.lp-shelf[data-short]{padding-top:10px}
.lp-shelf[data-short] .lp-shelf-run{row-gap:10px;margin-bottom:10px}
.lp-shelf-place{display:flex;align-items:flex-end;padding-right:1px;border-bottom:4px solid var(--lp-line)}
.lp-shelf-place:first-child{padding-left:4px}
.lp-shelf button{position:relative;display:flex;align-items:center;justify-content:center;box-sizing:border-box;margin:0;padding:.6em 0;border:1px solid var(--lp-line);border-radius:3px 3px 1px 1px;background:var(--lp-surface);color:var(--lp-muted);font-family:inherit;font-size:.75rem;line-height:1;cursor:pointer}
.lp-shelf button::before,.lp-shelf button::after{content:"";position:absolute;left:0;right:0;height:1px;background:currentColor;opacity:.3}
.lp-shelf button::before{top:3px}
.lp-shelf button::after{bottom:3px}
.lp-shelf-name{writing-mode:vertical-rl;white-space:nowrap}
.lp-shelf button[data-across] .lp-shelf-name{writing-mode:horizontal-tb;font-size:1.125rem;font-weight:700;padding:0 6px}
.lp-shelf button[data-level="1"]{background:var(--shelf-1);border-color:var(--shelf-2);color:var(--shelf-ink-1)}
.lp-shelf button[data-level="2"]{background:var(--shelf-2);border-color:var(--shelf-2);color:var(--shelf-ink-2)}
.lp-shelf button[data-level="3"]{background:var(--shelf-3);border-color:var(--shelf-3);color:var(--shelf-ink-3);box-shadow:0 0 8px rgb(242 181 68/.3);z-index:1}
.lp-shelf button[data-level="4"]{background:var(--shelf-4);border-color:var(--shelf-4);color:var(--shelf-ink-4);box-shadow:0 0 14px rgb(242 181 68/.45);z-index:1}
.lp-shelf button[data-level="5"]{background:var(--shelf-5);border-color:var(--shelf-4);color:var(--shelf-ink-5);box-shadow:0 0 22px rgb(242 181 68/.55);z-index:1}
.lp-shelf button[aria-current]{transform:translateY(-7px);z-index:2;scroll-margin-block:24px}
.lp-shelf button[aria-current] .lp-shelf-ribbon{position:absolute;right:2px;top:100%;width:9px;height:19px;background:var(--lp-fg);clip-path:polygon(0 0,100% 0,100% 100%,50% 74%,0 100%);z-index:3}
.lp-shelf button:focus-visible{outline:2px solid var(--lp-fg);outline-offset:2px;z-index:4}
.lp-shelf-edge{margin:-14px 0 14px;border:1px solid var(--lp-line);border-radius:3px;background:var(--lp-surface);color:var(--lp-fg);font-size:.8125rem;line-height:1.3;text-align:center}
.lp-shelf[data-short] .lp-shelf-edge{margin:-10px 0 10px}
.lp-shelf-key{margin:0 6px;color:var(--lp-muted);font-size:.875rem;line-height:1.5;text-align:right}
`;

export function Shelf({ books, sections = [], height, short = false, open, onPick }: ShelfProps) {
  const box = useRef<HTMLDivElement>(null);
  /** the finger that is down: where it landed, whether it has slid, and the book it last took */
  const finger = useRef<{ x: number; slid: boolean; took?: string } | undefined>(undefined);
  /** a finger has already answered for the click about to come */
  const answered = useRef(false);
  const [walked, setWalked] = useState<string>();
  const most = books.reduce((top, b) => Math.max(top, b.time), 0);
  const stop = [walked, open].find((code) => books.some((b) => b.code === code)) ?? books[0]?.code;

  const spines = () => [...(box.current?.querySelectorAll<HTMLButtonElement>('button[data-book]') ?? [])];
  const bookAt = (code: string | undefined) => books.find((b) => b.code === code);

  /** The spine nearest a point, a lit one first; none when every spine is out of reach. */
  function nearest(x: number, y: number): ShelfBook | undefined {
    let found: { code?: string; score: number } | undefined;
    for (const spine of spines()) {
      const r = spine.getBoundingClientRect();
      const away = Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom));
      if (away > REACH_PX) continue;
      const score = away - (spine.dataset.level === '0' ? 0 : LIT_PX);
      if (!found || score < found.score) found = { code: spine.dataset.book, score };
    }
    return bookAt(found?.code);
  }

  function take(x: number, y: number) {
    const book = nearest(x, y);
    if (!book || !finger.current || finger.current.took === book.code) return;
    finger.current.took = book.code;
    answered.current = true;
    onPick(book);
  }

  function down(e: PointerEvent) {
    if (e.button > 0) return;
    answered.current = false;
    finger.current = { x: e.clientX, slid: false };
  }

  function move(e: PointerEvent) {
    if (!finger.current) return;
    finger.current.slid ||= Math.abs(e.clientX - finger.current.x) > SLIDE_PX;
    if (finger.current.slid) take(e.clientX, e.clientY);
  }

  function up(e: PointerEvent) {
    take(e.clientX, e.clientY);
    lift();
  }

  /** The finger is gone: lifted, taken by the browser to scroll, or (a mouse) dragged off the shelf. */
  function lift() {
    finger.current = undefined;
  }

  /** A click with no finger behind it: a key, or a screen reader's double tap. */
  function click(e: MouseEvent, book: ShelfBook) {
    if (e.detail !== 0 && answered.current) return;
    onPick(book);
  }

  function walk(e: KeyboardEvent) {
    const all = spines();
    const at = all.indexOf(e.target as HTMLButtonElement);
    const to = { ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: all.length - 1 }[e.key];
    if (at < 0 || to === undefined) return;
    e.preventDefault();
    all[Math.max(0, Math.min(all.length - 1, to))].focus();
  }

  const spine = (book: ShelfBook) => {
    const width = 13 + book.length * 0.45;
    const across = width > ACROSS_PX;
    return (
      <span key={book.code} className="lp-shelf-place">
        <button
          type="button"
          data-book={book.code}
          data-level={levelOf(book.time, most)}
          data-across={across || undefined}
          aria-current={book.code === open ? 'true' : undefined}
          aria-label={`${book.name}, ${spoken(book.time)}`}
          tabIndex={book.code === stop ? 0 : -1}
          // a spine is never thinner than its own name (and high contrast's ring round it), nor shorter than the longest book name, at any Text size
          style={{ width: `${width.toFixed(1)}px`, minWidth: across ? 'max-content' : 'var(--shelf-thin)', minHeight: `${(short ? 6.5 : 8.5) + (book.name.length % 3) * 0.25}em` }}
          onClick={(e) => click(e, book)}
          onFocus={() => setWalked(book.code)}
        >
          <span className="lp-shelf-name">{book.name}</span>
          {book.code === open ? <span className="lp-shelf-ribbon" aria-hidden="true" /> : null}
        </button>
      </span>
    );
  };

  return (
    <div
      ref={box}
      role="group"
      aria-label="Shelf"
      className="lp-shelf"
      data-short={short || undefined}
      style={{ height, overflowY: 'auto' }}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={lift}
      onPointerLeave={lift}
      onKeyDown={walk}
    >
      <style>{STYLE}</style>
      {runsOf(books, sections).map((run) => (
        <div key={run.books[0].code} role={run.name ? 'group' : undefined} aria-label={run.name}>
          <div className="lp-shelf-run">{run.books.map(spine)}</div>
          {run.name ? (
            <div className="lp-shelf-edge" aria-hidden="true">
              {run.name}
            </div>
          ) : null}
        </div>
      ))}
      <p className="lp-shelf-key">
        <span className="block">Wider, a longer book</span>
        <span className="block">Brighter, more time</span>
      </p>
    </div>
  );
}
