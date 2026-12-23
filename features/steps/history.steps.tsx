// features/steps/history.steps.tsx — runs features/history.feature (mw-fi2wq9i.2): the real App, its picker, chapter buttons, Verse view and Settings, and the stops the recorder writes.
import '@testing-library/react/dont-cleanup-after-each';
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, expect, vi } from 'vitest';
import { loadFeature, describeFeature } from '@amiceli/vitest-cucumber';
import { App } from '../../src/App';
import { DEVICE_KEY_STORAGE_KEY } from '../../src/config';
import { db, type HistoryStop } from '../../src/data/db';
import { listStops } from '../../src/data/repositories/stops';
import { clearBus } from '../../src/events/bus';
import { resume } from '../../src/history/journey';
import { forgetTrail } from '../../src/nav/lastRoute';
import { openedByTutor } from '../../src/nav/readerRequest';
import { navigate } from '../../tests/support/routes';
import { stubChapterFetch } from '../../tests/support/chapter-fetch';
import { seedHisWords } from '../../tests/support/his-words';
import { sheetEntriesGone } from '../../tests/support/sheet-history';
import { findVerseNumber } from '../../tests/support/verse-number';
import { closeDatabase } from './close-database';

afterAll(async () => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  await closeDatabase();
});

const user = userEvent.setup();

/** What was on screen at each write of a stop of John 1: the heading of the page, and how many verses it drew. */
const writes: Array<{ title: string; verses: number }> = [];

async function open(): Promise<void> {
  cleanup();
  await sheetEntriesGone();
  clearBus();
  forgetTrail();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.localStorage.clear();
  window.localStorage.setItem(DEVICE_KEY_STORAGE_KEY, '00'.repeat(31) + '02');
  window.history.replaceState(null, '', '/');
  stubChapterFetch();
  await db.open();
  await Promise.all([db.words.clear(), db.meta.clear(), db.settings.clear(), db.talks.clear(), db.grammarKnown.clear(), db.stops.clear()]);
  await seedHisWords();
  writes.length = 0;
  const bulkPut = db.stops.bulkPut.bind(db.stops);
  vi.spyOn(db.stops, 'bulkPut').mockImplementation(((rows: HistoryStop[]) => {
    if (rows.some((r) => r.place.book === 'jhn')) writes.push({ title: document.querySelector('h1')?.textContent ?? '', verses: document.querySelectorAll('[data-verse]').length });
    return bulkPut(rows as Parameters<typeof bulkPut>[0]);
  }) as typeof db.stops.bulkPut);
  render(<App />);
  await onChapter('Romans 8');
}

async function onChapter(title: string): Promise<void> {
  await screen.findByRole('heading', { level: 1, name: title });
  await waitFor(() => expect(document.querySelectorAll('[data-verse]').length).toBeGreaterThan(0));
}

const dialog = () => screen.findByRole('dialog', { name: 'Choose a chapter' });
const openPicker = async (): Promise<HTMLElement> => {
  await user.click(within(screen.getByRole('heading', { level: 1 })).getByRole('button'));
  return dialog();
};

async function chooseGenesis(): Promise<void> {
  const picker = await openPicker();
  await user.click(within(picker).getByRole('button', { name: 'Genesis' }));
  await user.click(within(picker).getByRole('button', { name: 'Chapter 1' }));
  await onChapter('Genesis 1');
}

/** The Talk sheet's go to a place (src/talk/go.ts, src/Talk.tsx): a talk link. */
async function talkLink(): Promise<void> {
  act(() => openedByTutor('jhn', 1));
  await onChapter('John 1');
}

/** The phone's Back, and the page settling after it. */
async function back(): Promise<void> {
  const popped = new Promise<void>((resolve) => window.addEventListener('popstate', () => resolve(), { once: true }));
  await act(async () => {
    window.history.back();
    await popped;
  });
}

async function stops(): Promise<HistoryStop[]> {
  return (await listStops()).sort((a, b) => a.visits[0].start - b.visits[0].start);
}

const holds = (count: number) => waitFor(async () => expect(await stops()).toHaveLength(count));
const nameOf = (stop: HistoryStop) => `${stop.place.book} ${stop.place.chapter}`;

const feature = await loadFeature('features/history.feature');

describeFeature(feature, ({ Scenario }) => {
  Scenario("A place picked and one a talk link opens make two stops, and the phone's Back goes back along them", ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Romans 8', open);
    When('he chooses Genesis 1 in the chapter picker', chooseGenesis);
    And('a talk link takes him to John 1', talkLink);
    And('he goes back with the phone', async () => {
      await holds(2);
      await back();
      await onChapter('Genesis 1');
    });
    Then('History holds 2 stops', () => holds(2));
    And('here is Genesis 1', async () => {
      await waitFor(async () => {
        const j = resume(await stops(), Date.now());
        expect(nameOf(j.stops.get(j.here!)!)).toBe('gen 1');
      });
      expect(await stops()).toHaveLength(2);
    });
  });

  Scenario("Closing a sheet, the Verse view or Settings with the phone's Back adds no stop", ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Romans 8', open);
    And('he chooses Genesis 1 in the chapter picker', chooseGenesis);
    And('a talk link takes him to John 1', async () => {
      await talkLink();
      await holds(2);
    });
    When('he opens the chapter picker and goes back with the phone', async () => {
      await openPicker();
      await back();
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    });
    And('he opens the Verse view of verse 2 and goes back with the phone', async () => {
      await user.click(await findVerseNumber(2));
      await waitFor(() => expect(window.location.hash).toContain('v=2'));
      await back();
      await waitFor(() => expect(window.location.hash).not.toContain('v=2'));
    });
    And('he opens Settings and goes back with the phone', async () => {
      act(() => navigate('settings'));
      await waitFor(() => expect(window.location.hash).toBe('#/settings'));
      await back();
      await onChapter('John 1');
    });
    Then('History holds 2 stops', () => holds(2));
    And('here is John 1', async () => {
      const j = resume(await stops(), Date.now());
      expect(nameOf(j.stops.get(j.here!)!)).toBe('jhn 1');
      expect((window.history.state as { historyStop?: string }).historyStop).toBe(j.here);
    });
    And('each stop has 1 visit', async () => {
      expect((await stops()).map((s) => s.visits.length)).toEqual([1, 1]);
    });
  });

  Scenario('Turning through three chapters is one stop with three visits', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Romans 8', open);
    And('he chooses Genesis 1 in the chapter picker', chooseGenesis);
    When('he turns to the next chapter twice', async () => {
      for (const next of ['Genesis 2', 'Genesis 3']) {
        await user.click(await screen.findByRole('button', { name: `${next} ›` }));
        await onChapter(next);
      }
    });
    Then('History holds 1 stop', () => holds(1));
    And('its visits are of Genesis 1, 2 and 3', async () => {
      await waitFor(async () => expect((await stops())[0].visits.map((v) => `${v.chapter.book} ${v.chapter.chapter}`)).toEqual(['gen 1', 'gen 2', 'gen 3']));
    });
  });

  Scenario('A stop carries the heading of its chapter, written after the chapter is drawn', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Romans 8', open);
    When('a talk link takes him to John 1', talkLink);
    Then('History holds 1 stop', () => holds(1));
    And('its heading is "The Beginning"', async () => {
      await waitFor(async () => expect((await stops())[0].heading).toBe('The Beginning'));
    });
    And('nothing was written about John 1 before it was drawn', () => {
      expect(writes.length).toBeGreaterThan(0);
      for (const written of writes) expect(written).toEqual({ title: expect.stringContaining('John 1'), verses: expect.any(Number) });
      for (const written of writes) expect(written.verses).toBeGreaterThan(0);
    });
  });
});
