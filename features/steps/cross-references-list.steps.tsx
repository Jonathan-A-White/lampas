// features/steps/cross-references-list.steps.tsx — runs features/cross-references-list.feature: the list of cross-references a letter opens (src/xrefs/XrefSheet.tsx over src/kit/peek/PeekList.tsx), its chips
// opening the reference card, Back closing the card and then the list, and the Verse view's door (src/xrefs/XrefDoor.tsx).
import '@testing-library/react/dont-cleanup-after-each';
import { cleanup, render, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, expect, vi } from 'vitest';
import { loadFeature, describeFeature } from '@amiceli/vitest-cucumber';
import { App } from '../../src/App';
import { db } from '../../src/data/db';
import { clearBus } from '../../src/events/bus';
import { forgetTrail } from '../../src/nav/lastRoute';
import { stopReading } from '../../src/speech/readAloud';
import { stubChapterFetch } from '../../tests/support/chapter-fetch';
import { ENGLISH_VOICE, GREEK_VOICE, stubSpeech } from '../../tests/support/fake-speech';
import { sheetEntriesGone } from '../../tests/support/sheet-history';
import { closeDatabase } from './close-database';

// jsdom has no scrollIntoView
Element.prototype.scrollIntoView = function scrollIntoView() {};

afterAll(async () => {
  cleanup();
  stopReading();
  clearBus();
  vi.unstubAllGlobals();
  await closeDatabase();
});

const user = userEvent.setup();

const squash = (s: string | null | undefined): string => (s ?? '').replace(/[\s⁠]+/g, ' ').trim();
const verseEl = (n: number): HTMLElement => document.querySelector<HTMLElement>(`[data-reader] [data-verse="${n}"]`)!;
const letters = (root: ParentNode): HTMLElement[] => Array.from(root.querySelectorAll<HTMLElement>('[data-xref]'));
const letter = (name: string, n: number): HTMLElement => {
  const found = letters(verseEl(n)).find((el) => squash(el.textContent) === name);
  expect(found, `the letter ${name} of verse ${n}`).toBeDefined();
  return found as HTMLElement;
};

/** Opens the chapter with the settings kept, and waits for the verse (and, with the letters shown, its letters). */
async function open(book: string, chapter: number, verse: number, saved: Record<string, string>): Promise<void> {
  cleanup();
  await sheetEntriesGone();
  stopReading();
  clearBus();
  forgetTrail();
  vi.unstubAllGlobals();
  window.localStorage.clear();
  stubChapterFetch();
  stubSpeech([ENGLISH_VOICE, GREEK_VOICE]);
  await db.open();
  await Promise.all(db.tables.map((table) => table.clear()));
  for (const [key, value] of Object.entries(saved)) await db.settings.put({ key, value });
  window.history.replaceState(null, '', `/#/?b=${book}&c=${chapter}&view=english&weave=off`);
  render(<App />);
  await waitFor(() => expect(verseEl(verse)).not.toBeNull());
  if (saved.crossRefs === 'on' && saved.crossRefsShown !== 'hidden') await waitFor(() => expect(letters(verseEl(verse)).length).toBeGreaterThan(0));
}

// The Reader draws hundreds of word buttons: a role query over the whole page is slow in jsdom (mw-5r3p30.555), so the sheet and the doors are found by their own attributes
const list = (): HTMLElement | null => document.querySelector<HTMLElement>('[role="dialog"][data-xref-sheet]');
const card = (): HTMLElement | null => document.querySelector<HTMLElement>('[role="dialog"][data-reference-card]');
const header = (mark: string): HTMLElement => {
  const found = Array.from(list()?.querySelectorAll<HTMLElement>('[data-peek-header]') ?? []).find((el) => squash(el.querySelector('[data-peek-mark]')?.textContent) === mark);
  expect(found, `the header of group ${mark}`).toBeDefined();
  return found as HTMLElement;
};
const chips = (): HTMLElement[] => Array.from(list()?.querySelectorAll<HTMLElement>('[data-xref-ref]') ?? []);
const door = (): HTMLElement | null => document.querySelector<HTMLElement>('[data-verse-tools] [data-xref-door]');

const openedWith = (book: string, chapter: number, verse: number, saved: Record<string, string>) => async () => {
  await open(book, chapter, verse, saved);
};
const tapLetter = async (_: unknown, name: string, n: number | string) => {
  await user.click(letter(name, Number(n)));
  await waitFor(() => expect(list()).not.toBeNull());
};
const dialogIsOpen = async (_: unknown, name: string, heading: string) => {
  await waitFor(() => expect(list()).not.toBeNull());
  expect(list()).toHaveAttribute('aria-label', name);
  expect(squash(list()!.querySelector('h2')?.textContent)).toBe(heading);
  expect(list()!.textContent).toContain('Close');
};
const groupOpenWithPhrase = async (_: unknown, mark: string, phrase: string) => {
  await waitFor(() => expect(header(mark)).toHaveAttribute('aria-expanded', 'true'));
  expect(squash(header(mark).querySelector('[data-peek-label]')?.textContent)).toBe(`“${phrase}”`);
};
const chipsAre = async (_: unknown, names: string) => {
  await waitFor(() => expect(chips().map((el) => squash(el.textContent))).toEqual(names.split(', ')));
};
const tapNumber = async () => {
  await user.click(verseEl(11).querySelector<HTMLElement>('[data-verse-number]')!);
  await waitFor(() => expect(document.querySelector('[data-verse-tools]')).not.toBeNull());
};
const hasDoor = async (_: unknown, words: string) => {
  await waitFor(() => expect(squash(door()?.textContent)).toBe(words));
};
const tapDoor = async () => {
  await user.click(door()!);
  await waitFor(() => expect(list()).not.toBeNull());
};
const closedNothingFilled = async () => {
  await waitFor(() => expect(list()).toBeNull());
  await waitFor(() => expect(letters(document).filter((el) => el.getAttribute('aria-pressed') === 'true')).toEqual([]));
};
const back = async () => {
  window.history.back();
};

const feature = await loadFeature('features/cross-references-list.feature');

describeFeature(feature, ({ Scenario }) => {
  Scenario('A tap on the letter b opens the list with that group open', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Ezra 3 with Cross-references On', openedWith('ezr', 3, 11, { crossRefs: 'on' }));
    When('he taps the letter {string} of verse 11', (ctx, name: string) => tapLetter(ctx, name, 11));
    Then('a dialog {string} is open, headed {string}', dialogIsOpen);
    And('the group {string} is open and its phrase reads {string}', groupOpenWithPhrase);
    And('the chips are {string}', chipsAre);
    And('the groups {string}, {string} and {string} are closed, showing {int}, {int} and {int}', (_, a: string, c: string, d: string, na: number, nc: number, nd: number) => {
      for (const [mark, count] of [[a, na], [c, nc], [d, nd]] as const) {
        expect(header(mark)).toHaveAttribute('aria-expanded', 'false');
        expect(squash(header(mark).querySelector('[data-peek-count]')?.textContent)).toBe(String(count));
      }
    });
    And('the sheet\'s foot reads {string}', (_, words: string) => {
      expect(squash(list()!.querySelector('[data-xref-credit]')?.textContent)).toBe(words);
    });
  });

  Scenario('A tap on another group opens it, closes the open one, and the filled letter follows', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Ezra 3 with Cross-references On', openedWith('ezr', 3, 11, { crossRefs: 'on' }));
    When('he taps the letter {string} of verse 11', (ctx, name: string) => tapLetter(ctx, name, 11));
    And('he taps the group {string}', async (_, mark: string) => {
      await user.click(header(mark));
    });
    Then('the group {string} is open and the group {string} is closed', async (_, a: string, b: string) => {
      await waitFor(() => expect(header(a)).toHaveAttribute('aria-expanded', 'true'));
      expect(header(b)).toHaveAttribute('aria-expanded', 'false');
    });
    And('the letter {string} of verse 11 is filled and the letter {string} is not', async (_, a: string, b: string) => {
      await waitFor(() => expect(letter(a, 11)).toHaveAttribute('aria-pressed', 'true'));
      expect(letter(b, 11)).toHaveAttribute('aria-pressed', 'false');
    });
  });

  Scenario('A group over 12 shows 12 chips and a fold', ({ Given, When, Then }) => {
    Given('Lampas is opened on Genesis 1 with Cross-references On', openedWith('gen', 1, 1, { crossRefs: 'on' }));
    When('he taps the letter {string} of verse 1', (ctx, name: string) => tapLetter(ctx, name, 1));
    Then('{int} chips are shown, then the button {string}', async (_, n: number, words: string) => {
      await waitFor(() => expect(chips()).toHaveLength(n));
      const more = list()!.querySelector<HTMLElement>('[data-peek-more]');
      expect(squash(more?.textContent)).toBe(words);
    });
    When('he taps the button {string}', async () => {
      await user.click(list()!.querySelector<HTMLElement>('[data-peek-more]')!);
    });
    Then('{int} chips are shown and no fold', async (_, n: number) => {
      await waitFor(() => expect(chips()).toHaveLength(n));
      expect(list()!.querySelector('[data-peek-more]')).toBeNull();
    });
  });

  Scenario('With Verse numbers at Jewish a chip is numbered as the Reader numbers', ({ Given, When, Then }) => {
    Given('Lampas is opened on Ezra 3 with Cross-references On and Verse numbers Jewish', openedWith('ezr', 3, 11, { crossRefs: 'on', verseNumbers: 'jewish' }));
    When('he taps the letter {string} of verse 11', (ctx, name: string) => tapLetter(ctx, name, 11));
    Then('the chips are {string}', chipsAre);
  });

  Scenario('A chip opens the reference card, and Back closes the card first and then the list', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Ezra 3 with Cross-references On', openedWith('ezr', 3, 11, { crossRefs: 'on' }));
    When('he taps the letter {string} of verse 11', (ctx, name: string) => tapLetter(ctx, name, 11));
    And('he taps the chip {string}', async (_, name: string) => {
      const chip = chips().find((el) => squash(el.textContent) === name);
      expect(chip, name).toBeDefined();
      await user.click(chip!);
    });
    Then('the reference card {string} is open with its words and {string}', async (_, heading: string, button: string) => {
      await waitFor(() => expect(card()).toHaveAttribute('aria-label', heading));
      expect(squash(card()!.querySelector('h2')?.textContent)).toBe(heading);
      await waitFor(() => expect(squash(card()!.querySelector('[data-reference-text]')?.textContent)).toContain('Give thanks to the LORD'));
      expect(Array.from(card()!.querySelectorAll('button'), (b) => squash(b.textContent))).toContain(button);
    });
    When('he presses Back', back);
    Then('the reference card is gone and the list is still open', async () => {
      await waitFor(() => expect(card()).toBeNull());
      expect(list()).not.toBeNull();
      expect(letter('b', 11)).toHaveAttribute('aria-pressed', 'true');
    });
    When('he presses Back again', back);
    Then('the list is closed and no letter is filled', closedNothingFilled);
  });

  Scenario('Close closes the list and the letter is no longer filled', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Ezra 3 with Cross-references On', openedWith('ezr', 3, 11, { crossRefs: 'on' }));
    When('he taps the letter {string} of verse 11', (ctx, name: string) => tapLetter(ctx, name, 11));
    And('he taps {string} on the list', async (_, words: string) => {
      const button = Array.from(list()!.querySelectorAll('button')).find((b) => squash(b.textContent) === words);
      await user.click(button!);
    });
    Then('the list is closed and no letter is filled', closedNothingFilled);
  });

  Scenario('The Verse view\'s Tools line opens the same list, with the first group open', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Ezra 3 with Cross-references On', openedWith('ezr', 3, 11, { crossRefs: 'on' }));
    When('he taps the number of verse 11', tapNumber);
    Then('the Tools line has the door {string}', hasDoor);
    When('he taps the door {string}', tapDoor);
    Then('a dialog {string} is open, headed {string}', dialogIsOpen);
    And('the group {string} is open and its phrase reads {string}', groupOpenWithPhrase);
  });

  Scenario('The door is there while the chip is unpressed', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Ezra 3 with Cross-references On and the letters hidden', openedWith('ezr', 3, 11, { crossRefs: 'on', crossRefsShown: 'hidden' }));
    When('he taps the number of verse 11', tapNumber);
    Then('the Tools line has the door {string}', hasDoor);
    When('he taps the door {string}', tapDoor);
    Then('a dialog {string} is open, headed {string}', dialogIsOpen);
    And('the group {string} is open and its phrase reads {string}', groupOpenWithPhrase);
  });

  Scenario('With the setting Off the Tools line has no such door', ({ Given, When, Then }) => {
    Given('Lampas is opened on Ezra 3 with Cross-references Off', openedWith('ezr', 3, 11, { crossRefs: 'off' }));
    When('he taps the number of verse 11', tapNumber);
    Then('the Tools line has no door to the references', () => {
      expect(door()).toBeNull();
    });
  });
});
