// features/steps/book-order.steps.tsx — runs features/book-order.feature (mw-fnvjof.17.385): Settings > Reading > Book order, the long press on the Reader's title that switches it, and Choose a book that
// has no toggle of its own. fetch is stubbed with the committed public/data; the clipboard is a fake that keeps what was written.
import '@testing-library/react/dont-cleanup-after-each';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, expect, vi } from 'vitest';
import { loadFeature, describeFeature } from '@amiceli/vitest-cucumber';
import { App } from '../../src/App';
import { getOtOrder } from '../../src/data/canonOrder';
import { db } from '../../src/data/db';
import { clearBus } from '../../src/events/bus';
import { forgetTrail } from '../../src/nav/lastRoute';
import { forgetScrolls } from '../../src/nav/scrollMemory';
import { stopReading } from '../../src/speech/readAloud';
import { stubChapterFetch } from '../../tests/support/chapter-fetch';
import { holdOn } from '../../tests/support/long-press';
import { placeLineButton } from '../../tests/support/place-line';
import { sheetEntriesGone } from '../../tests/support/sheet-history';
import { openSettingsGroup } from '../../tests/support/settings-pages';
import { openSettings } from '../../tests/unit/openSettings';
import { holdCopiedTimers } from '../../tests/support/hold-timers';
import { closeDatabase } from './close-database';

afterAll(async () => {
  cleanup();
  stopReading();
  vi.unstubAllGlobals();
  await closeDatabase();
});

const user = userEvent.setup();
let copied: string[] = [];

async function openFresh(settings: Record<string, string> = {}): Promise<void> {
  cleanup();
  stopReading();
  await sheetEntriesGone();
  clearBus();
  forgetTrail();
  forgetScrolls();
  vi.unstubAllGlobals();
  holdCopiedTimers();
  window.localStorage.clear();
  stubChapterFetch();
  copied = [];
  Object.defineProperty(window.navigator, 'share', { configurable: true, value: undefined });
  Object.defineProperty(window.navigator, 'clipboard', { configurable: true, value: { writeText: (text: string) => (copied.push(text), Promise.resolve()) } });
  window.location.hash = '#/?b=rom&c=8';
  await db.open();
  await Promise.all([db.words.clear(), db.meta.clear(), db.settings.clear()]);
  for (const [key, value] of Object.entries(settings)) await db.settings.put({ key, value });
  render(<App />);
  await screen.findByRole('heading', { name: 'Romans 8', level: 1 });
  await waitFor(() => expect(document.querySelectorAll('[data-verse]').length).toBeGreaterThan(0));
}

/** The Reader's title: the whole control, book, chapter and arrow. */
const title = (): HTMLElement => {
  const button = document.querySelector<HTMLElement>('header h1 button');
  if (!button) throw new Error('no Reader title');
  return button;
};
const picker = () => screen.queryByRole('dialog', { name: 'Choose a chapter' });
/** What Choose a book lists, top to bottom: a book's name or a part's heading. */
const listed = (): string[] =>
  [...screen.getByRole('group', { name: 'Books' }).querySelectorAll('[data-book-name], [data-part-heading]')].map((e) => e.getAttribute('data-part-heading') ?? e.textContent ?? '');

const feature = await loadFeature('features/book-order.feature');

describeFeature(feature, ({ Scenario }) => {
  const nothingSaved = () => openFresh();
  const tapTitle = async () => {
    await user.click(title());
    await screen.findByRole('dialog', { name: 'Choose a chapter' });
  };
  const longPressTitle = () => holdOn(user, title());
  const toastSays = async (_: unknown, words: string) => {
    expect(await screen.findByText(words, { selector: '[role="status"]' })).toBeInTheDocument();
  };
  const pickerClosed = () => expect(picker()).toBeNull();
  const noToggle = () => {
    expect(screen.queryByRole('button', { name: 'Christian' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Jewish' })).toBeNull();
    expect(screen.queryByRole('button', { name: /About the two orders/ })).toBeNull();
  };
  const openReadingPage = async () => {
    await openSettings(user);
    await openSettingsGroup(user, 'reading');
  };
  const isSet = async (_: unknown, name: string, value: string) => {
    const group = await screen.findByRole('group', { name });
    expect(within(group).getByRole('button', { name: value })).toHaveAttribute('aria-pressed', 'true');
  };

  Scenario('A fresh install shows Christian for Book order and for Verse numbers', ({ Given, When, Then, And }) => {
    Given('Lampas is opened with nothing saved', nothingSaved);
    When('he opens Settings > Reading', openReadingPage);
    Then('{string} is set to {string}', isSet);
    And('{string} is set to {string}', isSet);
  });

  Scenario('Choose a book has no Christian | Jewish toggle and lists the books in Christian order', ({ Given, When, Then, And }) => {
    Given('Lampas is opened with nothing saved', nothingSaved);
    When("he taps the Reader's title", tapTitle);
    Then('Choose a book is open', () => expect(picker()).not.toBeNull());
    And('Choose a book has no Christian or Jewish toggle', noToggle);
    And('Choose a book lists Genesis first and Malachi before Matthew', () => {
      const books = listed();
      expect(books[0]).toBe('Genesis');
      expect(books.indexOf('Malachi')).toBe(books.indexOf('Matthew') - 1);
    });
  });

  Scenario("A long press on the Reader's title switches the book order without opening Choose a book", ({ Given, When, Then, And }) => {
    Given('Lampas is opened with nothing saved', nothingSaved);
    When("he long presses the Reader's title", longPressTitle);
    Then('a toast says {string}', toastSays);
    And('Choose a book is not open', pickerClosed);
    When('he opens Settings > Reading', openReadingPage);
    Then('{string} is set to {string}', isSet);
    And('{string} is set to {string}', isSet);
  });

  Scenario("Choose a book lists the Tanakh's parts when the book order is Jewish", ({ Given, And, When, Then }) => {
    Given('Lampas is opened with nothing saved', nothingSaved);
    And("he has long pressed the Reader's title", longPressTitle);
    When("he taps the Reader's title", tapTitle);
    Then('Choose a book lists the headings {string}, {string}, {string} and {string}, and Chronicles before Matthew', (_, a: string, b: string, c: string, d: string) => {
      const books = listed();
      for (const heading of [a, b, c, d]) expect(books).toContain(heading);
      expect(books.indexOf(a)).toBeLessThan(books.indexOf(b));
      expect(books.indexOf(b)).toBeLessThan(books.indexOf(c));
      expect(books.indexOf(c)).toBeLessThan(books.indexOf(d));
      expect(books.indexOf('2 Chronicles')).toBeLessThan(books.indexOf('Matthew'));
      expect(books.indexOf(d)).toBe(books.indexOf('Matthew') - 1);
    });
    And('Choose a book has no Christian or Jewish toggle', noToggle);
  });

  Scenario("A second long press on the Reader's title switches back to Christian", ({ Given, And, When, Then }) => {
    Given('Lampas is opened with nothing saved', nothingSaved);
    And("he has long pressed the Reader's title", longPressTitle);
    When("he long presses the Reader's title", longPressTitle);
    Then('a toast says {string}', toastSays);
    And('Choose a book is not open', pickerClosed);
  });

  Scenario('A hold on the place line still copies the whole chapter', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Romans 8 with Turn pages', () => openFresh({ readingMode: 'pages' }));
    When('he holds the place line', async () => {
      await holdOn(user, await placeLineButton());
      await waitFor(() => expect(copied).toHaveLength(1));
    });
    Then("the phone's clipboard holds the line {string}", (_, line: string) => expect(copied[0].split('\n')).toContain(line));
    And('a toast says {string}', toastSays);
    And('the book order is still Christian', () => expect(getOtOrder()).toBe('christian'));
  });
});
