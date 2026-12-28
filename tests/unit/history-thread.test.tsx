// tests/unit/history-thread.test.tsx — Lampas History's thread (mw-fi2wq9i.15): src/history/threadLayout.ts (where everything is drawn), src/history/Thread.tsx (the drawing, its buttons and what a
// screen reader hears) and src/history/window.ts (the stops of a day, a week, a month). The journeys are tests/support/history-samples.ts's.
import { readFileSync } from 'node:fs';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Journey, Stop, Visit } from '../../src/history/journey';
import { Thread } from '../../src/history/Thread';
import { layoutThread, PULL, type Box, type ThreadLayout, type ThreadOptions } from '../../src/history/threadLayout';
import { spanOf, stopsIn } from '../../src/history/window';
import {
  aDay, aFullDay, aMonth, away, back, DAY, forward, go, HOUR, made, MIN, MORNING, placeName, SEC, theWalk, turned, type SamplePlace,
} from '../support/history-samples';

const words: ThreadOptions<SamplePlace>['words'] = (row) => ({
  title: placeName(row.stop.place), heading: row.stop.heading, time: '10:45 AM · 12 min',
});
const lay = (j: Journey<SamplePlace>, more: Partial<ThreadOptions<SamplePlace>> = {}) => layoutThread(j.stops.values(), { width: 360, here: j.here, words, ...more });
const rowOf = (t: ThreadLayout<SamplePlace>, id: string) => t.rows.find((r) => r.stop.id === id)!;
const hit = (a: Box, b: Box) => a.x < b.x + b.w - 0.01 && b.x < a.x + a.w - 0.01 && a.y < b.y + b.h - 0.01 && b.y < a.y + a.h - 0.01;

/** Every box drawn: no two may touch. The buttons' own boxes are checked apart, since a row's words and pill lie inside its button. */
function expectClear(t: ThreadLayout<SamplePlace>, width: number) {
  const drawn = [...t.rows.flatMap((r) => [r.pill, r.text]), ...t.headings.map((h) => h.box)];
  for (const boxes of [drawn, [...t.rows.map((r) => r.box), ...t.headings.map((h) => h.box)]]) {
    const over = boxes.flatMap((a, i) => boxes.slice(i + 1).filter((b) => hit(a, b)).map((b) => [a, b]));
    expect(over).toEqual([]);
  }
  for (const b of [...drawn, ...t.rows.map((r) => r.box)]) {
    expect(b.x).toBeGreaterThanOrEqual(0);
    expect(b.x + b.w).toBeLessThanOrEqual(width);
    expect(b.y + b.h).toBeLessThanOrEqual(t.height);
  }
  // No line runs through words, or through the pill of a stop it does not belong to.
  for (const line of t.lines) {
    expect(line.bend).toBeGreaterThanOrEqual(line.from.y);
    const high = line.to.y - line.bend;
    const ink: Box[] = [{ x: line.from.x - 1, y: line.from.y, w: 2, h: line.bend - line.from.y }];
    for (let t = 0; t <= 1; t += 0.05) {
      const [a, b, c] = [3 * (1 - t) ** 2 * t, 3 * (1 - t) * t ** 2, t ** 3];
      ink.push({ x: line.from.x + (line.to.x - line.from.x) * (b + c) - 1, y: line.bend + high * (a * PULL + b * (1 - PULL) + c) - 1, w: 2, h: 1 });
    }
    const struck = drawn.find((b) => ink.some((part) => hit(part, b)));
    expect(struck, `line ${JSON.stringify(line)} through ${JSON.stringify(struck)}`).toBeUndefined();
  }
}

describe('threadLayout: the walk of the design', () => {
  it('draws two branches off John, the way to Colossians strong and Hebrews quiet, and ends at "You are here"', () => {
    const t = lay(theWalk());
    expect(t.rows.map((r) => r.stop.id)).toEqual(['gen 1:1', 'jhn 1:1', 'heb 11:3', 'col 1:16']);
    const off = t.lines.filter((l) => l.parent === 'jhn 1:1');
    expect(off.map((l) => [l.child, l.tone])).toEqual([['heb 11:3', 'quiet'], ['col 1:16', 'on']]);
    const john = rowOf(t, 'jhn 1:1').pill;
    for (const l of off) expect(l.from).toEqual({ x: john.x + john.w / 2, y: john.y + john.h });
    expect(t.rows.map((r) => r.lane)).toEqual([0, 1, 2, 2]);
    expect(t.rows.map((r) => r.here)).toEqual([false, false, false, true]);
    expect([rowOf(t, 'heb 11:3').branch, rowOf(t, 'col 1:16').branch]).toEqual([{ n: 1, of: 2 }, { n: 2, of: 2 }]);
    expectClear(t, 360);
  });

  it('draws a return he stayed on with its own time, and the trip out as a loop closed on the line it left', () => {
    const t = lay(theWalk(2 * MIN));
    expect(t.rows.map((r) => r.stop.id)).toEqual(['gen 1:1', 'jhn 1:1', 'heb 11:3', 'jhn 1:1', 'col 1:16']);
    const again = t.rows[3];
    expect([again.back, again.length, again.lane]).toEqual([true, 2 * MIN, 1]);
    expect(t.bays).toHaveLength(1);
    expect(rowOf(t, 'heb 11:3').tone).toBe('on');
    expect(t.lines.filter((l) => l.dotted)).toHaveLength(1);
    expect(t.lines.filter((l) => l.parent === 'jhn 1:1' && !l.dotted)).toHaveLength(2);
    expectClear(t, 360);
  });

  it('closes the loop of a trip that had a peek on it, and leaves the peek out of it', () => {
    const t = lay(aDay());
    expect(t.bays.map((b) => b.lines.map((l) => l.child))).toEqual([['psa 33:6', 'heb 11:3', undefined], ['jhn 1:1', 'col 1:16', undefined]]);
    expect([rowOf(t, 'psa 33:6').tone, rowOf(t, '1pe 3:20').tone, rowOf(t, 'heb 11:3').tone]).toEqual(['on', 'quiet', 'on']);
    expectClear(t, 360);
  });

  it('draws a trip no stronger than the stop he came home to', () => {
    const t = lay(aFullDay());
    expect(t.bays.some((b) => b.tone === 'quiet')).toBe(true);
    for (const bay of t.bays) for (const line of bay.lines) if (bay.tone === 'on') expect(line.tone).toBe('on');
  });

  it('marks the stop he has just come back to, however short the stay', () => {
    const t = lay(made(MORNING, [go('gen 1:1', MIN), go('jhn 1:1', MIN), back(0)]));
    expect(t.rows.map((r) => [r.stop.id, r.here])).toEqual([['gen 1:1', false], ['jhn 1:1', false], ['gen 1:1', true]]);
    expect(t.rows[2].peek).toBe(false);
  });

  it('keeps one row for a stop whose pages he turned, and for one he left and came back to in a moment', () => {
    const t = lay(made(MORNING, [go('gen 1:1', MIN), go('jhn 1:1', MIN), turned('jhn 2', MIN), back(2 * SEC), forward(MIN)]));
    expect(t.rows.map((r) => [r.stop.id, r.length])).toEqual([['gen 1:1', MIN], ['jhn 1:1', 3 * MIN]]);
  });
});

describe('threadLayout: the mark of a talk (mw-fi2wq9i.9)', () => {
  const day = aFullDay();
  const talked: ThreadOptions<SamplePlace>['words'] = (row) => ({ ...words(row), talk: `${row.stop.place.book}.${row.stop.place.chapter}` });

  it.each([
    [360, 16, false], [360, 16, true], [320, 16, false], [320, 16, true], [360, 32, false], [412, 16, true],
  ])('at %i px, %f px type, the ? on the left %s: 44 px, under the words, in its own row and never where the floating ? stands', (width, em, doorLeft) => {
    const t = lay(day, { width, em, doorLeft, words: talked });
    const door = 4.5 * em;
    expectClear(t, width);
    for (const { talk, mark, text, box } of t.rows) {
      expect(talk).toBeDefined();
      expect([mark!.w, mark!.h]).toEqual([44, 44]);
      expect(mark!.y).toBeGreaterThanOrEqual(text.y + text.h - 0.01);
      expect(mark!.y + mark!.h).toBeLessThanOrEqual(box.y + box.h);
      expect(mark!.x).toBeGreaterThanOrEqual(doorLeft ? door : 0);
      expect(mark!.x + mark!.w).toBeLessThanOrEqual(doorLeft ? width : width - door);
      expect(t.lines.filter((line) => hit({ x: line.from.x - 1, y: line.from.y, w: 2, h: line.bend - line.from.y }, mark!))).toEqual([]);
    }
  });

  it('draws none, and takes no room, where there was no talk', () => {
    const t = lay(theWalk(), { words: (row) => ({ ...words(row), talk: row.stop.id === 'jhn 1:1' ? 'jhn.1' : undefined }) });
    expect(t.rows.filter((r) => r.mark).map((r) => r.stop.id)).toEqual(['jhn 1:1']);
    expect(rowOf(t, 'gen 1:1').box.h).toBe(rowOf(lay(theWalk()), 'gen 1:1').box.h);
  });
});

describe('threadLayout: room', () => {
  const day = aFullDay();
  const depth = (id: string): number => (day.stops.get(id)?.parent === undefined ? 1 : 1 + depth(day.stops.get(id)!.parent!));

  it.each([
    [360, 16], [412, 16], [320, 16], [360, 25.6], [360, 32],
  ])('lays 40 stops with a chain 8 deep at %i px and %f px type with no two boxes overlapping and nothing past the width', (width, em) => {
    expect(day.stops.size).toBe(40);
    expect(Math.max(...[...day.stops.keys()].map(depth))).toBe(8);
    const t = lay(day, { width, em, section: () => 'Wednesday 23 December' });
    expect(new Set(t.rows.map((r) => r.stop.id)).size).toBe(40);
    expectClear(t, width);
    for (const r of t.rows) expect(r.box.h).toBeGreaterThanOrEqual(44);
  });

  it('cuts no word: every word of a title and a heading is on one of its lines', () => {
    const t = lay(day, { em: 32 });
    for (const r of t.rows) {
      expect(r.title.join('').replace(/\s/g, '')).toBe(words(r).title.replace(/\s/g, ''));
      if (!r.peek) expect(r.heading.join('').replace(/\s/g, '')).toBe((r.stop.heading ?? '').replace(/\s/g, ''));
    }
  });

  it('keeps a chain of 60 inside the width', () => {
    const t = lay(made(MORNING, Array.from({ length: 60 }, (_, i) => go('1th 5:16', MIN, 'Christian Living', { id: `c${i}` }))));
    expect(t.rows).toHaveLength(60);
    expectClear(t, 360);
  });

  it('lays out 1,000 stops with work that grows with the stops and not with their square: counted reads of what it was given, no time', () => {
    const readsToLay = (count: number): number => {
      let reads = 0;
      const watched = <T extends object>(o: T): T => new Proxy(o, { get: (target, key) => ((reads += 1), Reflect.get(target, key) as unknown) });
      const month = aMonth(count);
      const stops = [...month.stops.values()].map((stop) => watched({ ...stop, visits: stop.visits.map((visit) => watched(visit)) }));
      expect(stops).toHaveLength(count);
      const t = layoutThread(stops, { width: 360, here: month.here, words, section: (at) => new Date(at).toDateString() });
      expect(t.rows.length).toBeGreaterThanOrEqual(count);
      return reads;
    };
    // four times the stops: a layout that goes once over them reads about four times as much, one that scans the others for each about sixteen
    expect(readsToLay(1000) / readsToLay(250)).toBeLessThan(6);
  });
});

describe('threadLayout: the days shown', () => {
  it('draws a stop whose parent lies before them as the top of its own thread, with no line to it', () => {
    const j = made(MORNING, [go('gen 1:1', MIN), go('jhn 1:1', MIN), away(DAY), go('heb 11:3', MIN), go('col 1:16', MIN)]);
    const joined = new Map(j.stops).set('heb 11:3', { ...j.stops.get('heb 11:3')!, parent: 'jhn 1:1' });
    const { from, to } = spanOf('day', MORNING + DAY + HOUR, 'UTC');
    for (const stops of [joined.values(), stopsIn(joined.values(), 'day', MORNING + DAY + HOUR, 'UTC')]) {
      const t = layoutThread(stops, { width: 360, here: j.here, words, from, to });
      expect(t.rows.map((r) => [r.stop.id, r.lane, r.from])).toEqual([['heb 11:3', 0, undefined], ['col 1:16', 1, 'heb 11:3']]);
      expect(t.lines.map((l) => [l.parent, l.child])).toEqual([['heb 11:3', 'col 1:16']]);
    }
  });

  it('shows only the visits of the days shown', () => {
    const j = made(MORNING, [go('gen 1:1', MIN), go('jhn 1:1', MIN), back(5 * MIN)]);
    const t = lay(j, { from: MORNING + 2 * MIN, to: MORNING + DAY });
    expect(t.rows.map((r) => [r.stop.id, r.length, r.back])).toEqual([['gen 1:1', 5 * MIN, false]]);
    expect(t.lines).toEqual([]);
  });

  it('begins at the left again after a break, still joined to the stop he was on', () => {
    const j = made(MORNING, [go('gen 1:1', MIN), go('jhn 1:1', MIN), away(DAY), go('heb 11:3', MIN)]);
    const joined = new Map(j.stops).set('heb 11:3', { ...j.stops.get('heb 11:3')!, parent: 'jhn 1:1' });
    const t = layoutThread(joined.values(), { width: 360, here: j.here, words, section: (at) => new Date(at).toDateString() });
    expect(t.rows.map((r) => r.lane)).toEqual([0, 1, 0]);
    expect(t.lines.map((l) => [l.parent, l.child])).toEqual([['gen 1:1', 'jhn 1:1'], ['jhn 1:1', 'heb 11:3']]);
    expectClear(t, 360);
  });

  it('is empty for no stops', () => {
    expect(layoutThread([], { width: 360, words })).toMatchObject({ rows: [], lines: [], headings: [], bays: [] });
  });
});

describe('window.ts', () => {
  const NY = 'America/New_York';
  /** 23:50 on 21 December in New York, already the 22nd in UTC. */
  const LATE = Date.UTC(2026, 11, 22, 4, 50);
  const at = (id: string, when: number, stayed = MIN) => made(when, [go('gen 1:1', stayed, undefined, { id })]).stops.values().next().value!;
  const ids = (stops: Iterable<{ id: string }>) => [...stops].map((s) => s.id);

  it('puts a stop just before midnight in his zone in the day before, and one just after in the day', () => {
    const stops = [at('late', LATE, 5 * MIN), at('early', LATE + 15 * MIN)];
    const now = LATE + 10 * HOUR;
    expect(ids(stopsIn(stops, 'day', now, NY))).toEqual(['early']);
    expect(ids(stopsIn(stops, { on: '2026-12-21' }, now, NY))).toEqual(['late']);
    expect(ids(stopsIn(stops, 'day', now, 'UTC'))).toEqual(['late', 'early']);
  });

  it('shows a stay that ran over midnight in both days', () => {
    const stops = [at('over', LATE, 20 * MIN)];
    expect(ids(stopsIn(stops, 'day', LATE + 10 * HOUR, NY))).toEqual(['over']);
    expect(ids(stopsIn(stops, { on: '2026-12-21' }, LATE, NY))).toEqual(['over']);
  });

  it('gives today and the six days before for a week, the twenty-nine before for a month, and everything for all', () => {
    const now = LATE + 10 * HOUR;
    const midnight = LATE + 10 * MIN;
    const stops = [0, 5, 6, 7, 28, 29, 30, 400].map((d) => at(`d${d}`, midnight - d * DAY + (d > 40 ? 0 : 2 * MIN)));
    expect(ids(stopsIn(stops, 'week', now, NY))).toEqual(['d6', 'd5', 'd0']);
    expect(ids(stopsIn(stops, 'month', now, NY))).toEqual(['d29', 'd28', 'd7', 'd6', 'd5', 'd0']);
    expect(ids(stopsIn(stops, 'all', now, NY))).toHaveLength(8);
    expect(ids(stopsIn(stops, { on: '2026-12-15' }, now, NY))).toEqual(['d7']);
  });

  it('opens and closes a day at his midnight when the clocks change, and when there is no midnight', () => {
    expect(spanOf({ on: '2026-03-08' }, 0, NY)).toEqual({ from: Date.UTC(2026, 2, 8, 5), to: Date.UTC(2026, 2, 9, 4) });
    expect(spanOf({ on: '2026-11-01' }, 0, NY)).toEqual({ from: Date.UTC(2026, 10, 1, 4), to: Date.UTC(2026, 10, 2, 5) });
    // Santiago goes from 23:59:59 on 5 September 2026 to 1:00 on the 6th: that day begins at 1:00.
    expect(spanOf({ on: '2026-09-06' }, 0, 'America/Santiago')).toEqual({ from: Date.UTC(2026, 8, 6, 4), to: Date.UTC(2026, 8, 7, 3) });
  });

  it("takes the phone's own zone when none is given", () => {
    const start = new Date(2026, 11, 21).getTime();
    expect(spanOf('day', start + HOUR)).toEqual({ from: start, to: new Date(2026, 11, 22).getTime() });
  });
});

describe('Thread', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    delete (Element.prototype as { animate?: unknown }).animate;
  });

  const show = (j: Journey<SamplePlace>, more: Partial<Parameters<typeof Thread<SamplePlace>>[0]> = {}) => {
    const onOpen = vi.fn();
    const view = render(<Thread stops={[...j.stops.values()]} here={j.here} placeName={placeName} onOpen={onOpen} zone="UTC" {...more} />);
    return { onOpen, ...view };
  };
  const buttons = () => screen.getAllByRole('button');
  const nameOf = (el: HTMLElement) => el.getAttribute('aria-label') ?? '';

  it('draws the walk with two branches off John and "You are here" on Colossians', () => {
    const { container } = show(theWalk());
    expect(container.querySelectorAll('path[data-parent="jhn 1:1"]')).toHaveLength(2);
    expect(screen.getAllByText('You are here')).toHaveLength(1);
    const here = screen.getByText('You are here').closest('button')!;
    expect(within(here).getByText('Colossians 1:16')).toBeTruthy();
    expect(here.getAttribute('aria-current')).toBe('location');
  });

  it('opens the right stop in one tap from every row, each a button at least 44 px high', () => {
    const j = aFullDay();
    const { onOpen, container } = show(j);
    const rows = [...container.querySelectorAll<HTMLButtonElement>('button[data-stop]')];
    expect(rows).toEqual(buttons());
    expect(new Set(rows.map((b) => b.dataset.stop)).size).toBe(40);
    rows.forEach((button, i) => {
      expect(parseFloat(button.style.height)).toBeGreaterThanOrEqual(44);
      fireEvent.click(button);
      expect(onOpen).toHaveBeenCalledTimes(i + 1);
      expect(onOpen).toHaveBeenLastCalledWith(j.stops.get(button.dataset.stop!));
    });
  });

  it('draws a stop under ten seconds smaller and fainter, its button still 44 px', () => {
    const { container } = show(made(MORNING, [go('gen 1:1', 4 * MIN), go('jhn 1:1', 9 * SEC), go('heb 11:3', 10 * SEC), go('col 1:16', MIN)]));
    const peeks = buttons().filter((b) => b.dataset.peek !== undefined);
    expect(peeks.map((b) => b.dataset.stop)).toEqual(['jhn 1:1']);
    expect(parseFloat(peeks[0].style.height)).toBeGreaterThanOrEqual(44);
    const pill = (id: string) => container.querySelector(`rect[data-pill="${id}"]`)!;
    const size = (id: string) => Number(pill(id).getAttribute('width')) * Number(pill(id).getAttribute('height'));
    expect(size('jhn 1:1')).toBeLessThan(size('heb 11:3') / 2);
    expect(Number(pill('jhn 1:1').getAttribute('opacity'))).toBeLessThan(1);
    expect(pill('heb 11:3').getAttribute('opacity')).toBeNull();
    const type = (text: string) => parseFloat(screen.getByText(text).style.fontSize);
    expect(type('John 1:1')).toBeLessThan(type('Hebrews 11:3'));
    expect(screen.getByText('John 1:1').className).toContain('text-muted');
    expect(screen.getByText('9 s', { exact: false })).toBeTruthy();
  });

  it('names a stop by the pages he turned from it, its verse, and the time and stay of each', () => {
    show(aDay());
    expect(buttons().map((b) => nameOf(b).split(',')[0])).toEqual([
      'Genesis 1:1', 'John 1–3', 'Colossians 1:16', 'Genesis 1:1', 'Psalm 33:6', '1 Peter 3:20', 'Hebrews 11:3', 'Genesis 1:1', 'Psalm 8:1',
    ]);
    expect(nameOf(buttons()[1])).toContain('15 minutes');
    expect(screen.getByText('John 1–3')).toBeTruthy();
    expect(screen.getAllByRole('heading').map((h) => h.textContent)).toEqual(['Morning', 'Afternoon']);
  });

  it('names pages turned back, pages turned into another book, and a chapter that is not the one he jumped to', () => {
    show(made(MORNING, [
      go('jhn 4:1', MIN), turned('jhn 3', MIN), go('mat 28', MIN), turned('mrk 1', MIN), go('rom 8:28', MIN), turned('rom 9', MIN), go('gen 1', MIN), back(MIN),
    ]));
    expect(buttons().map((b) => nameOf(b).split(',')[0])).toEqual(['John 3–4', 'Matthew 28 – Mark 1', 'Romans 8–9', 'Genesis 1', 'Romans 9']);
  });

  it('heads each day with its date when more than one is shown', () => {
    show(made(MORNING, [go('gen 1:1', MIN), away(DAY), go('jhn 1:1', MIN)]));
    expect(screen.getAllByRole('heading').map((h) => h.textContent)).toEqual([expect.stringMatching(/Monday.*21/), expect.stringMatching(/Tuesday.*22/)]);
  });

  /** A visit of Matthew, with the heading kept of its chapter. */
  const visitOf = (chapter: number, start: number, heading?: string): Visit<SamplePlace> => ({ chapter: { book: 'mat', chapter }, start, length: 5 * MIN, listened: false, ...(heading !== undefined && { heading }) });
  const MAGI = 'The Pilgrimage of the Magi';
  const BAPTIST = 'The Mission of John the Baptist';
  const SERMON = 'The Sermon on the Mount';
  const matthew = (visits: Visit<SamplePlace>[]): Stop<SamplePlace> => ({ id: 'mat', place: { book: 'mat', chapter: 2 }, heading: MAGI, means: 'picker', visits });
  /** Matthew 2, then 3 to 5 hours later, then 5 again: one stop, three rows. */
  const morning = () => matthew([
    visitOf(2, MORNING), visitOf(3, MORNING + 2 * HOUR, BAPTIST), visitOf(4, MORNING + 2 * HOUR + 5 * MIN, 'The Temptation of Jesus'), visitOf(5, MORNING + 2 * HOUR + 10 * MIN, SERMON), visitOf(5, MORNING + 4 * HOUR, SERMON),
  ]);
  const drawnHeading = (button: HTMLElement, heading: string) => within(button).queryByText(heading);

  it('heads each row with the chapter its name begins with, drawn and heard (mw-fi2wq9i.103)', () => {
    render(<Thread stops={[morning()]} placeName={placeName} onOpen={vi.fn()} zone="UTC" />);
    const [two, run, five] = buttons();
    expect([two, run, five].map((b) => nameOf(b).split(', ').slice(0, 2))).toEqual([['Matthew 2', MAGI], ['Matthew 3–5', BAPTIST], ['Matthew 5', SERMON]]);
    expect([drawnHeading(two, MAGI), drawnHeading(run, BAPTIST), drawnHeading(five, SERMON)].every(Boolean)).toBe(true);
    expect([drawnHeading(run, MAGI), drawnHeading(five, MAGI)]).toEqual([null, null]);
  });

  it('shows no heading, never the stop’s, on a turned-to visit that kept none', () => {
    render(<Thread stops={[matthew([visitOf(2, MORNING), visitOf(3, MORNING + 2 * HOUR)])]} placeName={placeName} onOpen={vi.fn()} zone="UTC" />);
    const [, three] = buttons();
    expect(nameOf(three).startsWith('Matthew 3, ')).toBe(true);
    expect(nameOf(three)).not.toContain(MAGI);
    expect(drawnHeading(three, MAGI)).toBeNull();
  });

  it('keeps the heading over the verse he opened at', () => {
    const stop: Stop<SamplePlace> = { id: 'mat', place: { book: 'mat', chapter: 4, verse: 12 }, heading: 'Jesus Begins His Ministry', means: 'reference', visits: [visitOf(4, MORNING)] };
    render(<Thread stops={[stop]} placeName={placeName} onOpen={vi.fn()} zone="UTC" />);
    expect(nameOf(buttons()[0]).split(', ').slice(0, 2)).toEqual(['Matthew 4:12', 'Jesus Begins His Ministry']);
  });

  it('is heard as a list in order, with its branches named', () => {
    show(theWalk(MIN));
    const list = screen.getByRole('list');
    expect(list.tagName).toBe('OL');
    expect(within(list).getAllByRole('listitem')).toHaveLength(5);
    const names = buttons().map(nameOf);
    expect(names[0]).toMatch(/^Genesis 1:1, The Creation, 7:10.*, 9 minutes$/);
    expect(names[1]).toMatch(/^John 1:1, The Beginning, 7:19.*, 6 minutes, from Genesis 1:1$/);
    expect(names[2]).toMatch(/^Hebrews 11:3, .*, 3 minutes, branch 1 of 2 from John 1:1$/);
    expect(names[3]).toMatch(/^John 1:1, .*, 1 minute, back again$/);
    expect(names[4]).toMatch(/^Colossians 1:16, The Supremacy of the Son, you are here, 7:29.*, 4 minutes, branch 2 of 2 from John 1:1$/);
    expect(document.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true');
  });

  it('shows on each button only words its name has as they stand, the clock being drawn beside it', () => {
    show(aFullDay());
    for (const button of buttons()) {
      const plain = (text: string) => text.replace(/,/g, '').replace(/\s+/g, ' ').trim();
      expect(plain(nameOf(button)).toLowerCase()).toContain(plain(button.textContent!).toLowerCase());
      expect(button.parentElement!.lastElementChild!.textContent).toMatch(/^\d+:\d\d · \d+ (s|min)$/);
    }
  });

  const motion = (reduced: boolean) => {
    const animate = vi.fn(() => ({ cancel: vi.fn() }));
    Object.defineProperty(Element.prototype, 'animate', { configurable: true, value: animate });
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: reduced && query.includes('reduce'), addEventListener: vi.fn(), removeEventListener: vi.fn() }));
    return animate;
  };

  it('draws itself in once on opening', () => {
    const animate = motion(false);
    const j = theWalk();
    const { rerender } = show(j);
    const drawn = animate.mock.calls.length;
    expect(drawn).toBeGreaterThan(0);
    rerender(<Thread stops={[...j.stops.values()]} here={j.here} placeName={placeName} onOpen={vi.fn()} zone="UTC" />);
    expect(animate).toHaveBeenCalledTimes(drawn);
  });

  it('is still when the phone asks for less motion', () => {
    const animate = motion(true);
    show(theWalk());
    expect(buttons()).toHaveLength(4);
    expect(animate).not.toHaveBeenCalled();
  });

  it('imports nothing of the app but journey.ts and its own two files', () => {
    for (const file of ['Thread.tsx', 'threadLayout.ts', 'window.ts']) {
      const from = [...readFileSync(`src/history/${file}`, 'utf8').matchAll(/from '([^']+)'/g)].map((m) => m[1]);
      expect(from.filter((f) => !['react', './journey', './threadLayout'].includes(f)), file).toEqual([]);
    }
  });
});

describe('threadLayout: the small piece the clock opens (mw-fi2wq9i.6)', () => {
  const small = (j: Journey<SamplePlace>, more: Partial<NonNullable<ThreadOptions<SamplePlace>['small']>> = {}) => lay(j, { small: { rows: 4, ...more } });
  const chain = (n: number) => made(MORNING, Array.from({ length: n }, (_, i) => go('1th 5:16', MIN, 'Christian Living', { id: `c${i}` })));

  it('draws the walk of the design as rows of 56 px with no headings, nothing touching', () => {
    const t = small(theWalk());
    expect(t.rows.map((r) => r.stop.id)).toEqual(['gen 1:1', 'jhn 1:1', 'heb 11:3', 'col 1:16']);
    expect(t.rows.map((r) => r.box.h)).toEqual([56, 56, 56, 56]);
    expect(t.headings).toEqual([]);
    expectClear(t, 360);
  });

  it('keeps to the last rows, and to the rows about where he is when he went back far', () => {
    expect(small(chain(9)).rows.map((r) => r.stop.id)).toEqual(['c5', 'c6', 'c7', 'c8']);
    const behindJ = made(MORNING, [...Array.from({ length: 9 }, (_, i) => go('1th 5:16', MIN, 'Christian Living', { id: `c${i}` })), ...Array.from({ length: 6 }, () => back(1 * SEC))]);
    const t = small(behindJ);
    expect(t.rows.map((r) => r.stop.id)).toContain(behindJ.here);
    expect(t.rows.filter((r) => r.here)).toHaveLength(1);
    expect(t.rows).toHaveLength(4);
  });

  it('adds the stops it is told to keep, the first of the sitting and the end of the branch', () => {
    const t = small(chain(9), { keep: ['c0'] });
    expect(t.rows.map((r) => r.stop.id)).toEqual(['c0', 'c5', 'c6', 'c7', 'c8']);
    expectClear(t, 360);
  });

  it('cuts a long heading to one line, whatever the width', () => {
    const t = small(made(MORNING, [go('jhn 1:1', MIN, 'A heading so long that it could never stand on one line of a phone beside the pill of its stop')]), {});
    expect(t.rows[0].heading).toHaveLength(1);
    expect(t.rows[0].heading[0]).toMatch(/…$/);
    expectClear(t, 360);
  });

  it('never cuts a place: where the title has no room beside "You are here" the chip goes down a line, and only a phone narrower than 360 px grows the row', () => {
    const j = made(MORNING, [go('gen 1:1', MIN, 'The Creation'), go('jhn 1:1', MIN, 'The Beginning'), go('1th 5:16', MIN, 'Christian Living')]);
    // the panel's width on phones of 390, 360 and 320 px
    for (const width of [364, 334, 294]) {
      const t = lay(j, { width, small: { rows: 4 } });
      for (const row of t.rows) expect(row.title.join(' ')).toBe(placeName(row.stop.place));
      if (width >= 334) expect(t.rows.map((r) => r.box.h)).toEqual([56, 56, 56]);
      expectClear(t, width);
    }
  });
});
