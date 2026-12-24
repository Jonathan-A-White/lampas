// tests/unit/history-shelf.test.tsx — Lampas History's Shelf (mw-fi2wq9i.16, the vault's plans/lampas-history-2026-12-23/design.md): the spines, their order, how bright they are, touch and keys, what a
// screen reader hears, and shelfTime's sums; and the Shelf on History's screen (mw-fi2wq9i.7): the Book order, the drill into chapters and visits. jsdom has no layout, so a touch is given boxes by
// hand; that the names read at 360 px is tests/e2e/history-shelf.spec.ts's.
import 'fake-indexeddb/auto';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TANAKH_PARTS, booksInOrder, type OtOrder } from '../../src/data/canonOrder';
import { db, type HistoryStop } from '../../src/data/db';
import { keepStops } from '../../src/data/repositories/stops';
import { HistoryScreen } from '../../src/history/HistoryScreen';
import { Shelf, type ShelfBook, type ShelfSection } from '../../src/history/Shelf';
import { arrivalOf, chapterTimes, chapterVisits, shelfBooks, timeByBook, timeByChapter, verseOfVisit, visitsInside } from '../../src/history/shelfTime';
import type { Stop, Visit } from '../../src/history/journey';
import { stayed } from '../../src/history/threadLayout';
import { forgetTrail, saveLastRoute } from '../../src/nav/lastRoute';
import { bookOrderSetting } from '../../src/settings/definitions/bookOrder';
import { setSetting } from '../../src/settings/store';
import { historyHash, historyViewOf, watchAddress } from '../support/routes';
import { go, made, turned } from '../support/history-samples';

afterEach(cleanup);

const MIN = 60_000;
const HOUR = 60 * MIN;

const names = booksInOrder('christian').map((b) => ({ code: b.code, name: b.name, length: b.chapters }));

/** The 66 books in the order asked for, each with the time given for its code. */
const books = (order: OtOrder, times: Record<string, number> = {}): ShelfBook[] =>
  booksInOrder(order).map((b) => ({ code: b.code, name: b.name, length: b.chapters, time: times[b.code] ?? 0 }));

/** The names on the shelf's edges in the Jewish order, as story 7 gives them. */
const jewishSections: ShelfSection[] = [
  ...TANAKH_PARTS.map((p) => ({ name: p.heading, codes: p.codes })),
  { name: 'New Testament', codes: booksInOrder('christian').filter((b) => b.lang === 'grc').map((b) => b.code) },
];

/** A year of reading: a few books read for hours, many for minutes, some never. */
const YEAR: Record<string, number> = {
  psa: 62 * HOUR, jhn: 30 * HOUR, rom: 18 * HOUR, gen: 14 * HOUR, isa: 9 * HOUR, mat: 7 * HOUR, luk: 6 * HOUR, heb: 4 * HOUR, pro: 3 * HOUR, act: 2 * HOUR,
  exo: 90 * MIN, deu: 55 * MIN, php: 40 * MIN, col: 25 * MIN, jas: 18 * MIN, rut: 12 * MIN, jon: 7 * MIN, mal: 3 * MIN, oba: MIN, jud: 20_000,
};

const spines = () => [...document.querySelectorAll<HTMLButtonElement>('button[data-book]')];
const codes = () => spines().map((s) => s.dataset.book);
const spine = (code: string) => document.querySelector<HTMLButtonElement>(`button[data-book="${code}"]`)!;
const levelOf = (code: string) => Number(spine(code).dataset.level);

const draw = (shown: ShelfBook[], props: { sections?: ShelfSection[]; height?: number; open?: string; onPick?: (book: ShelfBook) => void } = {}) => {
  const onPick = props.onPick ?? vi.fn();
  render(<Shelf books={shown} sections={props.sections} height={props.height ?? 570} open={props.open} onPick={onPick} />);
  return onPick;
};

describe('the order of the spines', () => {
  it('stands the books in the order given', () => {
    const shown = books('christian').reverse();
    draw(shown);
    expect(codes()).toEqual(shown.map((b) => b.code));
  });

  it('has each of the 66 once in the Christian order, with no names on the edges', () => {
    draw(books('christian'));
    expect(codes()).toEqual(booksInOrder('christian').map((b) => b.code));
    expect(new Set(codes()).size).toBe(66);
    expect(screen.queryByRole('group', { name: 'New Testament' })).toBeNull();
  });

  it('breaks the shelves where the Bible does when no edge is named', () => {
    draw(books('christian'));
    const firsts = [...document.querySelectorAll('.lp-shelf-run')].map((run) => run.querySelector<HTMLElement>('button[data-book]')!.dataset.book);
    expect(firsts).toEqual(['gen', '1ch', 'isa', 'mat', 'heb']);
  });

  it('has each of the 66 once in the Jewish order, under Torah, Prophets, Writings and New Testament', () => {
    draw(books('jewish'), { sections: jewishSections });
    expect(codes()).toEqual(booksInOrder('jewish').map((b) => b.code));
    expect(new Set(codes()).size).toBe(66);
    const held = ['Torah (Law)', "Nevi'im (Prophets)", 'Ketuvim (Writings)', 'New Testament'].map(
      (name) => [...screen.getByRole('group', { name }).querySelectorAll<HTMLElement>('button[data-book]')].map((s) => s.dataset.book),
    );
    expect(held.map((h) => h.length)).toEqual([5, 21, 13, 27]);
    expect(held.flat()).toEqual(codes());
    for (const name of ['Torah (Law)', 'New Testament']) expect(screen.getByText(name)).toBeTruthy();
  });

  it('keeps a book in no section, at its place after the others', () => {
    draw([...books('jewish'), { code: 'tob', name: 'Tobit', length: 14, time: HOUR }], { sections: jewishSections });
    expect(codes().at(-1)).toBe('tob');
    expect(codes()).toHaveLength(67);
  });
});

describe('brightness', () => {
  it('is never darker for more time, whatever the spread', () => {
    const spreads = [
      (i: number) => i * MIN,
      (i: number) => i ** 4 * 1000,
      (i: number) => (i < 65 ? i * 1000 : 400 * HOUR),
    ];
    for (const spread of spreads) {
      draw(books('christian').map((b, i) => ({ ...b, time: spread(i) })));
      const levels = codes().map((c) => levelOf(c!));
      expect([...levels].sort((a, b) => a - b)).toEqual(levels);
      cleanup();
    }
  });

  it('leaves a book never read unlit and lights every book read, equal times alike', () => {
    draw(books('christian', { gen: 1000, exo: HOUR, lev: HOUR }));
    expect(levelOf('num')).toBe(0);
    expect(levelOf('gen')).toBeGreaterThan(0);
    expect(levelOf('exo')).toBe(levelOf('lev'));
    expect(levelOf('exo')).toBeGreaterThan(levelOf('gen'));
  });

  it('shows at least four levels over a year of sample reading', () => {
    draw(books('christian', YEAR));
    expect(new Set(Object.keys(YEAR).map(levelOf)).size).toBeGreaterThanOrEqual(4);
  });

  it("writes each lit spine's name in an ink that reads on it, in every theme (7 to 1 in high contrast)", () => {
    draw(books('christian', YEAR));
    const sheet = [...document.querySelectorAll('style')].map((s) => s.textContent).join('\n');
    const palettes = [...sheet.matchAll(/\{([^{}]*--shelf-1:[^{}]*)\}/g)].map((m) => m[1]);
    expect(palettes.length).toBeGreaterThanOrEqual(3);
    const light = (hex: string) => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    for (const palette of palettes) {
      const least = sheet.slice(0, sheet.indexOf(palette)).split('}').at(-1)!.includes(':root[data-theme="contrast"]') ? 7 : 4.5;
      for (const level of [1, 2, 3, 4, 5]) {
        const colour = (name: string) => palette.match(new RegExp(`--${name}-${level}:\\s*(#[0-9a-f]{6})`))![1];
        const [hi, lo] = [light(colour('shelf')), light(colour('shelf-ink'))].sort((a, b) => b - a);
        expect((hi + 0.05) / (lo + 0.05), `level ${level} of ${palette}`).toBeGreaterThanOrEqual(least);
      }
    }
  });
});

describe('the spines', () => {
  it('draws a longer book wider, and every name in full, in type that grows with the Text size', () => {
    draw(books('christian', YEAR));
    const px = (code: string) => Number(spine(code).style.width.match(/[\d.]+/)![0]);
    expect(px('isa')).toBeGreaterThan(px('rut'));
    expect(px('rut')).toBeGreaterThan(px('oba'));
    for (const b of books('christian')) {
      const s = spine(b.code);
      expect(s.textContent).toBe(b.name);
      expect(s.style.minWidth).not.toMatch(/px/);
      expect(s.style.minHeight).toMatch(/em$/);
      expect(s.style.height).toBe('');
    }
    const sheet = document.querySelector('style')!.textContent!;
    expect(sheet).toMatch(/font-size:\s*0?\.75rem/);
    expect(sheet).not.toMatch(/ellipsis|line-clamp/);
  });

  it('is as tall as it is told, and scrolls when the shelves are taller', () => {
    draw(books('christian'), { height: 310 });
    const shelf = screen.getByRole('group', { name: 'Shelf' });
    expect(shelf.style.height).toBe('310px');
    expect(shelf.style.overflowY).toBe('auto');
  });

  it('marks the book that is open, and calls nothing by itself', () => {
    const onPick = draw(books('christian', YEAR), { open: 'psa' });
    expect(spine('psa').getAttribute('aria-current')).toBe('true');
    expect(spine('gen').getAttribute('aria-current')).toBeNull();
    expect(onPick).not.toHaveBeenCalled();
  });

  it('says what the width and the brightness mean', () => {
    draw(books('christian'));
    expect(screen.getByText('Wider, a longer book')).toBeTruthy();
    expect(screen.getByText('Brighter, more time')).toBeTruthy();
  });
});

describe('a screen reader', () => {
  it("hears each book with its time, in the shelf's order", () => {
    draw(books('jewish', { gen: 2 * HOUR + 47 * MIN, exo: HOUR + MIN, lev: MIN, num: 20_000, psa: 3 * HOUR }), { sections: jewishSections });
    const shelf = screen.getByRole('group', { name: 'Shelf' });
    const said = within(shelf).getAllByRole('button').map((b) => b.getAttribute('aria-label'));
    expect(said.slice(0, 5)).toEqual(['Genesis, 2 hours 47 minutes', 'Exodus, 1 hour 1 minute', 'Leviticus, 1 minute', 'Numbers, under a minute', 'Deuteronomy, not read']);
    expect(said).toContain('Psalms, 3 hours');
    expect(said).toHaveLength(66);
    expect(said.map((l) => l!.split(', ')[0])).toEqual(booksInOrder('jewish').map((b) => b.name));
  });
});

describe('touch', () => {
  /** Gives the spines of one shelf the boxes of a phone: thin spines 13 px wide, 1 px apart, 100 px tall. */
  const lay = (list: string[]) => {
    list.forEach((code, i) => {
      const left = 20 + i * 14;
      spine(code).getBoundingClientRect = () => ({ left, right: left + 13, top: 0, bottom: 100, width: 13, height: 100 }) as DOMRect;
    });
    for (const s of spines()) if (!list.includes(s.dataset.book!)) s.getBoundingClientRect = () => ({ left: 900, right: 913, top: 900, bottom: 1000, width: 13, height: 100 }) as DOMRect;
  };
  const pointer = (type: string, x: number, y = 50) => fireEvent(screen.getByRole('group', { name: 'Shelf' }), new MouseEvent(type, { bubbles: true, clientX: x, clientY: y }));
  const touch = (x: number, y?: number) => {
    pointer('pointerdown', x, y);
    pointer('pointerup', x, y);
  };
  const picked = (onPick: (book: ShelfBook) => void) => vi.mocked(onPick).mock.calls.map(([b]) => b.code);
  // hos 20-33 (unlit), jol 34-47 (lit), amo 48-61 (unlit), oba 62-75 (unlit)
  const SHELF = ['hos', 'jol', 'amo', 'oba'];
  const shown = () => draw(books('christian', { jol: HOUR }));

  it('takes the nearest spine when the finger lands beside them', () => {
    const onPick = shown();
    lay(SHELF);
    touch(85);
    touch(68, 110);
    expect(picked(onPick)).toEqual(['oba', 'oba']);
  });

  it('takes a lit spine first at the edge of an unlit one, and the unlit one at its middle', () => {
    const onPick = shown();
    lay(SHELF);
    touch(32);
    touch(49);
    touch(26);
    touch(55);
    expect(picked(onPick)).toEqual(['jol', 'jol', 'hos', 'amo']);
  });

  it('takes nothing far from every spine', () => {
    const onPick = shown();
    lay(SHELF);
    touch(300);
    touch(40, 400);
    expect(onPick).not.toHaveBeenCalled();
  });

  it('changes the book as the finger slides along the shelf, once for each', () => {
    const onPick = shown();
    lay(SHELF);
    pointer('pointerdown', 26);
    for (const x of [27, 40, 42, 55, 58, 68]) pointer('pointermove', x);
    pointer('pointerup', 68);
    expect(picked(onPick)).toEqual(['jol', 'amo', 'oba']);
  });

  it('takes nothing when the browser takes the finger to scroll', () => {
    const onPick = shown();
    lay(SHELF);
    pointer('pointerdown', 26);
    pointer('pointercancel', 26, 20);
    pointer('pointermove', 60);
    expect(onPick).not.toHaveBeenCalled();
  });

  it('forgets a mouse dragged off the shelf, and takes nothing from the other button', () => {
    const onPick = shown();
    lay(SHELF);
    pointer('pointerdown', 26);
    fireEvent.pointerLeave(screen.getByRole('group', { name: 'Shelf' }));
    pointer('pointermove', 60);
    fireEvent(screen.getByRole('group', { name: 'Shelf' }), new MouseEvent('pointerdown', { bubbles: true, button: 2, clientX: 26, clientY: 50 }));
    pointer('pointerup', 26);
    expect(onPick).not.toHaveBeenCalled();
  });

  it('does not take the book twice when the click follows the finger', () => {
    const onPick = shown();
    lay(SHELF);
    touch(32);
    fireEvent.click(spine('hos'), { detail: 1 });
    expect(picked(onPick)).toEqual(['jol']);
  });

  it('takes a click that no finger made (a screen reader, a key)', () => {
    const onPick = shown();
    lay(SHELF);
    fireEvent.click(spine('amo'), { detail: 1 });
    touch(300);
    fireEvent.click(spine('oba'), { detail: 0 });
    expect(picked(onPick)).toEqual(['amo', 'oba']);
  });
});

describe('the keyboard', () => {
  it('is one tab stop, walked with the arrows, Home and End', () => {
    draw(books('christian'));
    const stops = () => spines().filter((s) => s.tabIndex === 0).map((s) => s.dataset.book);
    expect(stops()).toEqual(['gen']);
    act(() => spine('gen').focus());
    fireEvent.keyDown(spine('gen'), { key: 'ArrowRight' });
    expect(document.activeElement).toBe(spine('exo'));
    expect(stops()).toEqual(['exo']);
    fireEvent.keyDown(spine('exo'), { key: 'End' });
    expect(document.activeElement).toBe(spine('rev'));
    fireEvent.keyDown(spine('rev'), { key: 'ArrowRight' });
    expect(document.activeElement).toBe(spine('rev'));
    fireEvent.keyDown(spine('rev'), { key: 'ArrowLeft' });
    expect(document.activeElement).toBe(spine('jud'));
    fireEvent.keyDown(spine('jud'), { key: 'Home' });
    expect(document.activeElement).toBe(spine('gen'));
  });

  it('starts at the open book', () => {
    draw(books('christian'), { open: 'jhn' });
    expect(spines().filter((s) => s.tabIndex === 0).map((s) => s.dataset.book)).toEqual(['jhn']);
  });

  it("presses a spine as any button: a click with no finger calls back with the book", () => {
    const onPick = draw(books('christian', { jhn: HOUR }));
    fireEvent.click(spine('jhn'));
    expect(onPick).toHaveBeenCalledWith({ code: 'jhn', name: 'John', length: 21, time: HOUR });
  });
});

describe('shelfTime', () => {
  interface Place {
    book: string;
    chapter: number;
    verse?: number;
  }
  const visit = (book: string, chapter: number, start: number, length: number, listened = false): Visit<Place> => ({ chapter: { book, chapter }, start, length, listened });
  const stop = (id: string, visits: Visit<Place>[]): Stop<Place> => ({ id, place: visits[0].chapter, means: 'reference', visits });

  const STOPS = [
    stop('a', [visit('jhn', 1, 1000, 5 * MIN), visit('jhn', 2, 400_000, 2 * MIN)]),
    stop('b', [visit('gen', 1, 900_000, 3 * MIN)]),
    stop('c', [visit('jhn', 1, 2_000_000, MIN, true)]),
    stop('d', [visit('jhn', 1, 3_000_000, 4 * MIN)]),
    stop('t', [visit('tob', 2, 4_000_000, 6 * MIN), visit('tob', 3, 4_500_000, MIN)]),
  ];

  it('adds the time of each book and of each of its chapters', () => {
    expect(timeByBook(STOPS)).toEqual(new Map([['jhn', 12 * MIN], ['gen', 3 * MIN], ['tob', 7 * MIN]]));
    expect(timeByChapter(STOPS, 'jhn')).toEqual(new Map([[1, 10 * MIN], [2, 2 * MIN]]));
    expect(timeByChapter(STOPS, 'exo')).toEqual(new Map());
  });

  it("gives a chapter's three visits, newest first, each with its stop", () => {
    const found = chapterVisits(STOPS, 'jhn', 1);
    expect(found.map((f) => [f.stop.id, f.visit.start, f.visit.listened])).toEqual([['d', 3_000_000, false], ['c', 2_000_000, true], ['a', 1000, false]]);
    expect(chapterVisits(STOPS, 'jhn', 3)).toEqual([]);
  });

  it('gives the books their times in the order given, and keeps a book outside the 66 at the end', () => {
    const shown = shelfBooks(new Map(STOPS.map((s) => [s.id, s])).values(), names);
    expect(shown).toHaveLength(67);
    expect(shown.slice(0, 66).map((b) => b.code)).toEqual(names.map((b) => b.code));
    expect(shown.find((b) => b.code === 'jhn')!.time).toBe(12 * MIN);
    expect(shown.find((b) => b.code === 'exo')!.time).toBe(0);
    expect(shown[66]).toEqual({ code: 'tob', name: 'tob', length: 2, time: 7 * MIN });
  });

  it('names a book outside the 66 as it is told to', () => {
    const shown = shelfBooks(STOPS, names, (code) => (code === 'tob' ? { code, name: 'Tobit', length: 14 } : undefined));
    expect(shown.at(-1)).toEqual({ code: 'tob', name: 'Tobit', length: 14, time: 7 * MIN });
  });
});

describe("the shelfTime sums the screen draws with", () => {
  interface Place {
    book: string;
    chapter: number;
    verse?: number;
  }
  const visit = (chapter: number, start: number, length: number, extra: Partial<Visit<Place>> = {}): Visit<Place> => ({ chapter: { book: 'jhn', chapter }, start, length, listened: false, ...extra });
  const stop: Stop<Place> = {
    id: 's',
    place: { book: 'jhn', chapter: 1, verse: 14 },
    means: 'reference',
    from: { book: 'gen', chapter: 1, verse: 1 },
    left: { chapter: { book: 'jhn', chapter: 2 }, verse: 9, offset: 0 },
    visits: [visit(1, 0, MIN), visit(2, MIN, 2 * MIN), visit(2, 10 * HOUR, MIN), visit(3, 11 * HOUR, MIN, { listened: true, away: true })],
  };

  it('keeps of each stop the visits inside the days, a stay that ran over the edge among them', () => {
    const inside = visitsInside([stop], 90_000, HOUR);
    expect(inside).toHaveLength(1);
    expect(inside[0].visits.map((v) => v.start)).toEqual([MIN]);
    expect(visitsInside([stop], 100 * HOUR, 200 * HOUR)).toEqual([]);
  });

  it('gives the chapters read of a book, most time first', () => {
    expect(chapterTimes([stop], 'jhn')).toEqual([{ chapter: 2, time: 3 * MIN }, { chapter: 1, time: MIN }, { chapter: 3, time: MIN }]);
    expect(chapterTimes([stop], 'gen')).toEqual([]);
  });

  it('names the verse of a visit where the stop knows it: the verse jumped to, or where he left that chapter', () => {
    expect(verseOfVisit(stop, stop.visits[0])).toBe(14);
    expect(verseOfVisit(stop, stop.visits[1])).toBeUndefined();
    expect(verseOfVisit(stop, stop.visits[2])).toBe(9);
    expect(verseOfVisit(stop, stop.visits[3])).toBeUndefined();
  });

  it('says how he got to each visit', () => {
    expect(stop.visits.map((v) => arrivalOf(stop, v))).toEqual([
      { by: 'means', means: 'reference', from: stop.from },
      { by: 'turn', from: { book: 'jhn', chapter: 1 } },
      { by: 'again' },
      { by: 'away' },
    ]);
  });

  it('writes a stay short', () => {
    expect([4000, 9 * MIN, HOUR, HOUR + 12 * MIN].map((ms) => stayed(ms).short)).toEqual(['4 s', '9 min', '1 h', '1 h 12 min']);
  });
});

describe("the shelf on History's screen", () => {
  /** Wednesday 23 December 2026, half past nine in the morning (the zone here is UTC). */
  const NOW = Date.UTC(2026, 11, 23, 9, 30);
  const at = (hour: number, minute = 0) => Date.UTC(2026, 11, 23, hour, minute);

  const keep = (...journeys: ReturnType<typeof made>[]) => keepStops(journeys.flatMap((j) => [...j.stops.values()]) as HistoryStop[]);
  const open = async (hash = '#/history?view=shelf') => {
    window.history.replaceState(null, '', `/${hash}`);
    saveLastRoute(hash);
    render(<HistoryScreen />);
    await screen.findByRole('group', { name: 'Shelf' });
  };
  const drawnSpine = (code: string) => waitFor(() => expect(spine(code)).toBeTruthy());
  /** The trail of addresses, as App keeps it: a header step back reads it. */
  let unkeep: () => void = () => undefined;

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: NOW });
    forgetTrail();
    window.localStorage.clear();
    await db.open();
    await db.stops.clear();
    unkeep = watchAddress(() => saveLastRoute(window.location.hash));
  });
  afterEach(() => {
    cleanup();
    unkeep();
    vi.useRealTimers();
  });
  afterAll(() => db.close());

  /** John 1 three times (jumped to verse 14, and twice more), Genesis 1, and Tobit, a book outside the 66. */
  const seed = () =>
    keep(
      made(at(6), [go('jhn 1:14', 9 * MIN, 'The Beginning', { id: 'a', means: 'reference' })]),
      made(at(7), [go('gen 1', 3 * MIN, 'The Creation', { id: 'b', means: 'picker' }), go('jhn 1', 2 * MIN, 'The Beginning', { id: 'c', means: 'search' })]),
      made(at(8), [go('jhn 1:1', MIN, 'The Beginning', { id: 'd', means: 'talk' }), turned('jhn 2', 4 * MIN)]),
      made(at(9), [go('tob 2', 6 * MIN, undefined, { id: 'e' })]),
    );

  it('is one of the views of Places, chosen at the foot, and the thread is the other', async () => {
    window.history.replaceState(null, '', '/#/history');
    render(<HistoryScreen />);
    const views = screen.getByRole('navigation', { name: 'Places view' });
    expect(within(views).getByRole('button', { name: 'Journey' }).getAttribute('aria-current')).toBe('page');
    expect(screen.queryByRole('group', { name: 'Shelf' })).toBeNull();
    fireEvent.click(within(views).getByRole('button', { name: 'Shelf' }));
    expect(await screen.findByRole('group', { name: 'Shelf' })).toBeTruthy();
    expect(historyViewOf(window.location.hash)).toEqual({ shelf: true });
    fireEvent.click(within(views).getByRole('button', { name: 'Journey' }));
    expect(screen.queryByRole('group', { name: 'Shelf' })).toBeNull();
  });

  it('keeps the days shown when the view changes, and the view when the days change', async () => {
    await open('#/history?show=week&view=shelf');
    fireEvent.click(within(screen.getByRole('group', { name: 'Days shown' })).getByRole('button', { name: 'Month' }));
    expect(historyViewOf(window.location.hash)).toEqual({ shelf: true });
    expect(window.location.hash).toBe(historyHash('month', { shelf: true }));
  });

  it('follows the Book order, Christian then Jewish, and redraws while it is open, each of the 66 once', async () => {
    await seed();
    await open();
    await drawnSpine('tob');
    expect(codes()).toEqual([...booksInOrder('christian').map((b) => b.code), 'tob']);
    await act(() => setSetting(bookOrderSetting, 'jewish'));
    await waitFor(() => expect(codes()).toEqual([...booksInOrder('jewish').map((b) => b.code), 'tob']));
    for (const name of ['Torah (Law)', "Nevi'im (Prophets)", 'Ketuvim (Writings)', 'New Testament']) expect(screen.getByRole('group', { name })).toBeTruthy();
    expect(new Set(codes()).size).toBe(67);
  });

  it("is heard book by book with its time in the days shown, in the shelf's order", async () => {
    await seed();
    await open();
    await drawnSpine('tob');
    await waitFor(() => expect(spine('jhn').getAttribute('aria-label')).toBe('John, 16 minutes'));
    expect(spine('gen').getAttribute('aria-label')).toBe('Genesis, 3 minutes');
    expect(spine('exo').getAttribute('aria-label')).toBe('Exodus, not read');
    expect(spine('tob').getAttribute('aria-label')).toBe('tob, 6 minutes');
  });

  it('brings out the chapters read of a tapped book, most time first, and then a chapter\'s visits newest first', async () => {
    await seed();
    await open();
    await waitFor(() => expect(spine('jhn').getAttribute('aria-label')).toBe('John, 16 minutes'));
    fireEvent.click(spine('jhn'));
    const drawer = await screen.findByRole('region', { name: 'John, chapters read' });
    expect(within(drawer).getByText('16 min')).toBeTruthy();
    expect(within(drawer).getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual(['John 1, 12 min', 'John 2, 4 min']);
    fireEvent.click(within(drawer).getByRole('button', { name: /^John 1,/ }));
    const list = await screen.findByRole('list', { name: 'Visits to John 1' });
    const rows = within(list).getAllByRole('listitem').map((li) => li.textContent!);
    expect(rows).toHaveLength(3);
    expect(rows[0]).toContain('1 min');
    expect(rows[0]).toContain('John 1:1');
    expect(rows[0]).toContain('From a talk');
    expect(rows[1]).toContain('2 min');
    expect(rows[1]).toContain('By a search');
    expect(rows[2]).toContain('9 min');
    expect(rows[2]).toContain('John 1:14');
    expect(rows[2]).toContain('By a reference');
    for (const row of rows) expect(row).toMatch(/December 23.*Read/);
    expect(within(list).getAllByRole('button', { name: /^Open John 1/ })).toHaveLength(3);
    expect(screen.queryByRole('group', { name: 'Shelf' })).toBeNull();
  });

  it('steps back up with the header, a level at a time', async () => {
    await seed();
    await open();
    await drawnSpine('tob');
    fireEvent.click(spine('jhn'));
    fireEvent.click(await screen.findByRole('button', { name: /^John 1,/ }));
    fireEvent.click(await screen.findByRole('button', { name: '‹ John' }));
    await screen.findByRole('region', { name: 'John, chapters read' });
    fireEvent.click(screen.getByRole('button', { name: '‹ Shelf' }));
    await waitFor(() => expect(screen.queryByRole('region', { name: /chapters read/ })).toBeNull());
    expect(screen.getByRole('button', { name: '‹ Reader' })).toBeTruthy();
  });

  it('says so of a book he has not read', async () => {
    await seed();
    await open();
    await drawnSpine('tob');
    fireEvent.click(spine('oba'));
    const drawer = await screen.findByRole('region', { name: 'Obadiah, chapters read' });
    expect(within(drawer).getByText(/You read nothing of Obadiah/)).toBeTruthy();
    expect(within(drawer).queryAllByRole('button')).toEqual([]);
  });
});
