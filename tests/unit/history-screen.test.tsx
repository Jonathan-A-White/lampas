// tests/unit/history-screen.test.tsx — History's screen (mw-fi2wq9i.5, src/history/HistoryScreen.tsx) over stops in the store: what it says with none, the days shown, across midnight, the address that
// holds them, what a tap opens, and Talks. The thread itself is tests/unit/history-thread.test.tsx; the look, the sizes and the walk are tests/e2e/history.spec.ts. (Here the zone is UTC; the e2e's is not.)
import 'fake-indexeddb/auto';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { db, type HistoryStop } from '../../src/data/db';
import { keepStops } from '../../src/data/repositories/stops';
import { HistoryScreen } from '../../src/history/HistoryScreen';
import { tellJourney } from '../../src/history/live';
import { forgetTrail, saveLastRoute } from '../../src/nav/lastRoute';
import { historyHash, historyOf } from '../support/routes';
import { DAY, go, made, MIN, theWalk } from '../support/history-samples';

/** Wednesday 23 December 2026, half past nine in the morning. */
const NOW = Date.UTC(2026, 11, 23, 9, 30);

const keep = (...journeys: ReturnType<typeof made>[]) => keepStops(journeys.flatMap((j) => [...j.stops.values()]) as HistoryStop[]);
const names = () => Array.from(document.querySelectorAll('[data-stop]')).map((b) => b.getAttribute('aria-label')!.split(',')[0]);
const shows = (...want: string[]) => waitFor(() => expect(names()).toEqual(want));
const range = (name: string) => within(screen.getByRole('group', { name: 'Days shown' })).getByRole('button', { name });
const pickDay = (value: string) => fireEvent.change(screen.getByLabelText(/^Choose a day/), { target: { value } });

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: NOW });
  forgetTrail();
  window.localStorage.clear();
  window.history.replaceState(null, '', '/#/history');
  await db.open();
  await db.stops.clear();
});
afterEach(() => {
  cleanup();
  tellJourney(undefined);
  vi.useRealTimers();
});
afterAll(() => db.close());

describe('with nothing kept', () => {
  it('says in one sentence what will be here, on every range', async () => {
    render(<HistoryScreen />);
    const sentence = await screen.findByText(/^As you read, every place you open is drawn here/);
    expect(sentence.textContent).toMatch(/^[^.]+\.$/);
    fireEvent.click(range('Month'));
    expect(await screen.findByText(/^As you read, every place you open is drawn here/)).toBeVisible();
    expect(names()).toEqual([]);
  });
});

describe('the days shown', () => {
  /** 23:58 the night before and 0:03 this morning, one from the other; one six days ago, one seven; one twenty-nine days ago, one thirty. */
  const seed = async () =>
    keep(
      made(Date.UTC(2026, 11, 22, 23, 50), [go('gen 1:1', 8 * MIN), go('jhn 1:1', 2 * MIN), go('heb 11:3', 3 * MIN, 'Faith', { id: 'morning' })]),
      made(NOW - 6 * DAY, [go('psa 8:1', MIN)]),
      made(NOW - 7 * DAY, [go('psa 33:6', MIN)]),
      made(NOW - 29 * DAY, [go('rom 4:17', MIN)]),
      made(NOW - 30 * DAY, [go('eph 2:10', MIN)]),
    );

  it('are today, the week, the month and all, each from midnight to midnight', async () => {
    await seed();
    render(<HistoryScreen />);
    await shows('Hebrews 11:3');
    expect(range('Day').getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(range('Week'));
    await shows('Psalm 8:1', 'Genesis 1:1', 'John 1:1', 'Hebrews 11:3');
    fireEvent.click(range('Month'));
    await shows('Romans 4:17', 'Psalm 33:6', 'Psalm 8:1', 'Genesis 1:1', 'John 1:1', 'Hebrews 11:3');
    fireEvent.click(range('All'));
    await shows('Ephesians 2:10', 'Romans 4:17', 'Psalm 33:6', 'Psalm 8:1', 'Genesis 1:1', 'John 1:1', 'Hebrews 11:3');
    expect(range('All').getAttribute('aria-pressed')).toBe('true');
    expect(range('Day').getAttribute('aria-pressed')).toBe('false');
  });

  it('are one day he chooses, up to today; today chosen is Day', async () => {
    await seed();
    render(<HistoryScreen />);
    await shows('Hebrews 11:3');
    expect(screen.getByLabelText(/^Choose a day/).getAttribute('max')).toBe('2026-12-23');
    pickDay('2026-12-22');
    await shows('Genesis 1:1', 'John 1:1');
    expect(screen.getByLabelText(/^Choose a day, .*22/)).toBeTruthy();
    for (const name of ['Day', 'Week', 'Month', 'All']) expect(range(name).getAttribute('aria-pressed')).toBe('false');
    pickDay('2026-12-23');
    await shows('Hebrews 11:3');
    expect(range('Day').getAttribute('aria-pressed')).toBe('true');
  });

  it('draws a stop whose parent was the night before as the top of its own thread, with no line', async () => {
    await seed();
    render(<HistoryScreen />);
    await shows('Hebrews 11:3');
    expect(document.querySelectorAll('path[data-parent]')).toHaveLength(0);
    expect(screen.getByRole('button', { name: /^Hebrews 11:3/ }).getAttribute('aria-label')).not.toContain('from');
    fireEvent.click(range('Week'));
    await waitFor(() => expect(document.querySelectorAll('path[data-parent="jhn 1:1"]')).toHaveLength(1));
  });

  it('with no place in them say so, and one tap goes to the last day that has some', async () => {
    await keep(made(Date.UTC(2026, 11, 21, 7, 10), [go('gen 1:1', 9 * MIN)]));
    render(<HistoryScreen />);
    expect(await screen.findByText('You have opened no place today yet.')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: /21/ }));
    await shows('Genesis 1:1');
    expect(window.location.hash).toBe('#/history?day=2026-12-21');
  });

  it('are kept in the address, in the entry he is on, so Back from a place finds them again', async () => {
    await seed();
    const length = window.history.length;
    render(<HistoryScreen />);
    await shows('Hebrews 11:3');
    fireEvent.click(range('Week'));
    await waitFor(() => expect(window.location.hash).toBe('#/history?show=week'));
    pickDay('2026-12-22');
    await waitFor(() => expect(window.location.hash).toBe('#/history?day=2026-12-22'));
    expect(window.history.length).toBe(length);
  });

  it('read from an address, one that says nothing clear being today', () => {
    for (const shown of ['day', 'week', 'month', 'all', { on: '2026-12-22' }] as const) expect(historyOf(historyHash(shown))).toEqual(shown);
    for (const hash of ['#/history', '#/history?show=year', '#/history?day=2026-02-31', '#/history?day=yesterday']) expect(historyOf(hash), hash).toBe('day');
  });
});

describe('a tap on a stop', () => {
  it('opens its chapter with its verse brought up, as a new Back step', async () => {
    await keep(made(NOW - 40 * MIN, [go('gen 1:1', 9 * MIN), go('jhn 1:14', 6 * MIN)]));
    render(<HistoryScreen />);
    await shows('Genesis 1:1', 'John 1:14');
    const length = window.history.length;
    fireEvent.click(screen.getByRole('button', { name: /^Genesis 1:1/ }));
    expect(window.location.hash).toBe('#/?b=gen&c=1');
    expect(window.history.length).toBe(length + 1);
  });
});

describe('the journey of this tab', () => {
  it('is drawn before it is written: a stop the recorder holds, and where he is', async () => {
    const walk = theWalk();
    vi.setSystemTime(Date.UTC(2026, 11, 21, 9));
    tellJourney(walk);
    render(<HistoryScreen />);
    await shows('Genesis 1:1', 'John 1:1', 'Hebrews 11:3', 'Colossians 1:16');
    expect(screen.getByText('You are here').closest('button')!.dataset.stop).toBe('col 1:16');
    act(() => tellJourney({ ...walk, here: 'jhn 1:1' }));
    expect(screen.getByText('You are here').closest('button')!.dataset.stop).toBe('jhn 1:1');
  });
});

describe('Talks', () => {
  const views = () => within(screen.getByRole('navigation', { name: 'History' }));
  const current = () => views().getAllByRole('button').filter((b) => b.getAttribute('aria-current') === 'page').map((b) => b.textContent);

  it('beside Places, shows the conversations on the same entry, and Places again as it was', async () => {
    saveLastRoute('#/history');
    window.history.replaceState(null, '', historyHash('week'));
    render(<HistoryScreen />);
    expect(current()).toEqual(['Places']);
    const length = window.history.length;
    fireEvent.click(views().getByRole('button', { name: 'Talks' }));
    expect(window.location.hash).toBe('#/conversations');
    expect(current()).toEqual(['Talks']);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('History');
    expect(await screen.findByRole('searchbox', { name: 'Search conversations' })).toBeVisible();
    fireEvent.click(views().getByRole('button', { name: 'Places' }));
    expect(historyOf(window.location.hash)).toBe('week');
    expect(range('Week').getAttribute('aria-pressed')).toBe('true');
    expect(screen.queryByRole('searchbox', { name: 'Search conversations' })).toBeNull();
    expect(window.history.length).toBe(length);
  });

  it('opened at its own address, goes to Places of today', async () => {
    window.history.replaceState(null, '', '/#/conversations');
    render(<HistoryScreen />);
    expect(current()).toEqual(['Talks']);
    expect(screen.queryByRole('group', { name: 'Days shown' })).toBeNull();
    fireEvent.click(views().getByRole('button', { name: 'Places' }));
    expect(window.location.hash).toBe('#/history');
    expect(range('Day').getAttribute('aria-pressed')).toBe('true');
  });
});
