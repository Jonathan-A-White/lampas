// features/steps/cross-references-list.steps.tsx — runs features/cross-references-list.feature: the list of a verse's cross-references (src/xrefs/XrefSheet.tsx over PeekList, src/kit/peek) a tap on a letter opens, its
// chips (ReferenceLinks that open the reference card), the Verse view's 'References · N' door (src/xrefs/XrefDoor.tsx), and the Back that closes the card and then the sheet.
import '@testing-library/react/dont-cleanup-after-each';
import { cleanup, render, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, expect, vi } from 'vitest';
import { loadFeature, describeFeature } from '@amiceli/vitest-cucumber';
import { App } from '../../src/App';
import { db } from '../../src/data/db';
import { clearBus } from '../../src/events/bus';
import { forgetTrail } from '../../src/nav/lastRoute';
import { forgetSplitChapters } from '../../src/reader/split/useDockedText';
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

async function fresh(saved: Record<string, string> = {}): Promise<void> {
  cleanup();
  await sheetEntriesGone();
  stopReading();
  clearBus();
  forgetTrail();
  forgetSplitChapters();
  vi.unstubAllGlobals();
  window.localStorage.clear();
  stubChapterFetch();
  stubSpeech([ENGLISH_VOICE, GREEK_VOICE]);
  await db.open();
  await Promise.all(db.tables.map((table) => table.clear()));
  for (const [key, value] of Object.entries(saved)) await db.settings.put({ key, value });
}

const squash = (s: string | null | undefined): string => (s ?? '').replace(/[\s⁠]+/g, ' ').trim();
const verseEl = (n: number): HTMLElement => document.querySelector<HTMLElement>(`[data-reader] [data-verse="${n}"]`)!;
const lettersOf = (root: ParentNode): HTMLElement[] => Array.from(root.querySelectorAll<HTMLElement>('[data-xref]'));
const letter = (name: string, n: number): HTMLElement => {
  const found = lettersOf(verseEl(n)).find((el) => squash(el.textContent) === name);
  expect(found, `the letter ${name} of verse ${n}`).toBeDefined();
  return found as HTMLElement;
};

/** Opens `book` `chapter` in English, Cross-references at `crossRefs`, and waits for `verse` (and, with it On, its letters). */
async function openAt(book: string, chapter: number, verse: number, crossRefs: 'on' | 'off', more: Record<string, string> = {}): Promise<void> {
  await fresh({ crossRefs, ...more });
  window.history.replaceState(null, '', `/#/?b=${book}&c=${chapter}&view=english&weave=off`);
  render(<App />);
  await waitFor(() => expect(verseEl(verse)).not.toBeNull());
  if (crossRefs === 'on') await waitFor(() => expect(lettersOf(verseEl(verse)).length).toBeGreaterThan(0));
}

// The Reader draws hundreds of word buttons: a role query over the whole page takes seconds in jsdom (mw-5r3p30.555), so the sheet, the card and the Verse view are found by their own attributes
const sheet = (): HTMLElement | null => document.querySelector<HTMLElement>('[data-xref-sheet]');
const theSheet = (): HTMLElement => {
  const found = sheet();
  expect(found, 'the cross-references sheet').not.toBeNull();
  return found as HTMLElement;
};
const card = (): HTMLElement | null => document.querySelector<HTMLElement>('[data-reference-card]');
const refsChip = (): HTMLElement => document.querySelector<HTMLElement>('[data-testid="xref-chip"]')!;

/** The header button of the group whose letter is `name`. */
const headerOf = (name: string): HTMLElement => {
  const found = theSheet().querySelector<HTMLElement>(`[data-xref-group="${name}"]`)?.closest<HTMLElement>('button');
  expect(found, `the header of group ${name}`).toBeTruthy();
  return found as HTMLElement;
};
const chipsOf = (name: string): HTMLElement[] => {
  const panel = document.getElementById(headerOf(name).getAttribute('aria-controls') ?? '');
  expect(panel, `the open panel of group ${name}`).not.toBeNull();
  return Array.from((panel as HTMLElement).querySelectorAll<HTMLElement>('a[data-xref-chip]'));
};

const sheetOpensFor = async (_: unknown, name: string, heading: string): Promise<void> => {
  const dialog = await waitFor(() => {
    const found = document.querySelector<HTMLElement>(`[role="dialog"][aria-label="${name}"]`);
    expect(found).not.toBeNull();
    return found as HTMLElement;
  });
  expect(within(dialog).getByRole('heading', { level: 2 })).toHaveTextContent(heading);
  expect(dialog).toHaveAttribute('data-xref-sheet');
};
const groupOpenWith = async (_: unknown, name: string, phrase: string): Promise<void> => {
  await waitFor(() => expect(headerOf(name)).toHaveAttribute('aria-expanded', 'true'));
  expect(squash(headerOf(name).querySelector('[data-xref-phrase]')?.textContent)).toBe(`“${phrase}”`);
};
const chipsAre = (_: unknown, name: string, chips: string): void => {
  expect(chipsOf(name).map((c) => squash(c.textContent))).toEqual(chips.split(', '));
};
const groupClosed = async (_: unknown, name: string): Promise<void> => {
  await waitFor(() => expect(headerOf(name)).toHaveAttribute('aria-expanded', 'false'));
};
const letterFilled = async (_: unknown, name: string, n: number): Promise<void> => {
  await waitFor(() => expect(letter(name, n)).toHaveAttribute('aria-pressed', 'true'));
};
const tapsLetter = async (_: unknown, name: string, n: number): Promise<void> => {
  await user.click(letter(name, n));
};
const tapsVerseNumber = async (_: unknown, n: number): Promise<void> => {
  await user.click(verseEl(n).querySelector<HTMLElement>('[data-verse-number]')!);
};
const toolsLine = async (): Promise<HTMLElement> =>
  waitFor(() => {
    const found = document.querySelector<HTMLElement>('section[aria-label="Verse view"] [data-verse-tools]');
    expect(found).not.toBeNull();
    return found as HTMLElement;
  });
const goesBack = async (): Promise<void> => {
  window.history.back();
};

const feature = await loadFeature('features/cross-references-list.feature');

describeFeature(feature, ({ Scenario }) => {
  Scenario('A tap on the letter b of Ezra 3:11 opens its group, with the chips in the source\'s order', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Ezra 3 in English with Cross-references On', async () => openAt('ezr', 3, 11, 'on'));
    When('he taps the letter {string} of verse {int}', tapsLetter);
    Then('the dialog {string} is headed {string}', sheetOpensFor);
    And('group {string} is open with its phrase {string}', groupOpenWith);
    And('the chips of group {string} are {string}', chipsAre);
    And('the groups {string} are closed, showing {string}', (_, names: string, counts: string) => {
      const letters = names.split(', ');
      const shown = counts.split(', ');
      letters.forEach((name, i) => {
        expect(headerOf(name)).toHaveAttribute('aria-expanded', 'false');
        expect(Number.parseInt(headerOf(name).querySelector('[data-xref-count]')?.textContent ?? '', 10)).toBe(Number(shown[i]));
      });
    });
    And('the sheet\'s foot reads {string}', (_, foot: string) => {
      expect(squash(theSheet().querySelector('[data-xref-credit]')?.textContent)).toBe(foot);
    });
  });

  Scenario('A tap on another group opens it and closes the one that was open', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Ezra 3 in English with Cross-references On', async () => openAt('ezr', 3, 11, 'on'));
    When('he taps the letter {string} of verse {int}', tapsLetter);
    And('he taps the group {string} of the sheet', async (_, name: string) => {
      await user.click(headerOf(name));
    });
    Then('group {string} is open with its phrase {string}', groupOpenWith);
    And('group {string} is closed', groupClosed);
    And('the letter {string} of verse {int} is filled and the phrase marked is {string}', async (_, name: string, n: number, phrase: string) => {
      await letterFilled(_, name, n);
      const marked = Array.from(verseEl(n).querySelectorAll<HTMLElement>('[data-xref-wash]'))
        .map((el) => {
          const text = squash(el.textContent);
          const to = el.dataset.xrefTo;
          return to === undefined ? text : text.slice(0, Number(to));
        })
        .join(' ');
      expect(marked).toBe(phrase);
    });
  });

  Scenario('A group of more than 12 shows 12 and ends with a button that shows the rest in place', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Genesis 1 in English with Cross-references On', async () => openAt('gen', 1, 1, 'on'));
    When('he taps the letter {string} of verse {int}', tapsLetter);
    Then('the dialog {string} is headed {string}', sheetOpensFor);
    And('group {string} is open with {int} chips and the button {string}', async (_, name: string, n: number, more: string) => {
      await waitFor(() => expect(headerOf(name)).toHaveAttribute('aria-expanded', 'true'));
      expect(chipsOf(name).length).toBe(n);
      expect(within(theSheet()).getByRole('button', { name: more })).toBeInTheDocument();
    });
    When('he taps the button {string}', async (_, name: string) => {
      await user.click(within(theSheet()).getByRole('button', { name }));
    });
    Then('group {string} is open with {int} chips and no button {string}', async (_, name: string, n: number, more: string) => {
      await waitFor(() => expect(chipsOf(name).length).toBe(n));
      expect(within(theSheet()).queryByRole('button', { name: more })).toBeNull();
    });
  });

  Scenario('With Verse numbers Jewish a chip is numbered as the Reader numbers that verse', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Acts 2 in English with Cross-references On and Verse numbers Jewish', async () => openAt('act', 2, 16, 'on', { verseNumbers: 'jewish' }));
    When('he taps the letter {string} of verse {int}', tapsLetter);
    Then('the chips of group {string} are {string}', chipsAre);
    And('the chip {string} opens a card headed {string}', async (_, chip: string, heading: string) => {
      const link = chipsOf('a').find((c) => squash(c.textContent) === chip);
      expect(link).toBeDefined();
      await user.click(link as HTMLElement);
      await waitFor(() => expect(card()?.getAttribute('aria-label')).toBe(heading));
    });
  });

  Scenario('A tap on a chip opens the reference card, Back closes it and leaves the sheet, Back again closes the sheet', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Ezra 3 in English with Cross-references On', async () => openAt('ezr', 3, 11, 'on'));
    When('he taps the letter {string} of verse {int}', tapsLetter);
    And('he taps the chip {string}', async (_, name: string) => {
      const link = chipsOf('b').find((c) => squash(c.textContent) === name);
      expect(link, `the chip ${name}`).toBeDefined();
      await user.click(link as HTMLElement);
    });
    Then('the reference card is headed {string} with its words and the button {string}', async (_, heading: string, open: string) => {
      const found = await waitFor(() => {
        expect(card()).not.toBeNull();
        return card() as HTMLElement;
      });
      expect(found).toHaveAttribute('aria-label', heading);
      expect(within(found).getByRole('heading', { level: 2 })).toHaveTextContent(heading);
      await waitFor(() => expect(found.querySelector('[data-reference-text]')).toHaveTextContent('Give thanks to the LORD'));
      expect(Array.from(found.querySelectorAll('button')).some((b) => squash(b.textContent) === open)).toBe(true);
    });
    When('he goes back', goesBack);
    Then('no reference card is showing and the sheet {string} is still open', async (_, name: string) => {
      await waitFor(() => expect(card()).toBeNull());
      expect(sheet()).toHaveAttribute('aria-label', name);
    });
    And('the letter {string} of verse {int} is filled', letterFilled);
    When('he goes back again', goesBack);
    Then('no sheet is open and the letter {string} of verse {int} is not filled', async (_, name: string, n: number) => {
      await waitFor(() => expect(sheet()).toBeNull());
      expect(letter(name, n)).toHaveAttribute('aria-pressed', 'false');
      expect(document.querySelectorAll('[data-xref-wash]').length).toBe(0);
    });
  });

  Scenario('Close closes the sheet and the letter is no longer filled', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Ezra 3 in English with Cross-references On', async () => openAt('ezr', 3, 11, 'on'));
    When('he taps the letter {string} of verse {int}', tapsLetter);
    And('he closes the sheet', async () => {
      await user.click(within(theSheet()).getByRole('button', { name: 'Close' }));
    });
    Then('no sheet is open and the letter {string} of verse {int} is not filled', async (_, name: string, n: number) => {
      await waitFor(() => expect(sheet()).toBeNull());
      expect(letter(name, n)).toHaveAttribute('aria-pressed', 'false');
      expect(document.querySelectorAll('[data-xref-wash]').length).toBe(0);
    });
  });

  Scenario('The Verse view\'s Tools line has References, which opens the same sheet with the first group open, also with the chip unpressed', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Ezra 3 in English with Cross-references On', async () => openAt('ezr', 3, 11, 'on'));
    When('he hides the letters with the chip {string}', async (_, name: string) => {
      expect(refsChip()).toHaveAccessibleName(name);
      await user.click(refsChip());
      await waitFor(() => expect(refsChip()).toHaveAttribute('aria-pressed', 'false'));
    });
    And('he taps the number of verse {int}', tapsVerseNumber);
    Then('the Tools line has the door {string}', async (_, name: string) => {
      const tools = await toolsLine();
      await waitFor(() => expect(within(tools).getByRole('button', { name })).toBeInTheDocument());
    });
    When('he taps the door {string}', async (_, name: string) => {
      await user.click(within(await toolsLine()).getByRole('button', { name }));
    });
    Then('the dialog {string} is headed {string}', sheetOpensFor);
    And('group {string} is open with its phrase {string}', groupOpenWith);
    And('the groups {string} are closed, showing {string}', (_, names: string, counts: string) => {
      const shown = counts.split(', ');
      names.split(', ').forEach((name, i) => {
        expect(headerOf(name)).toHaveAttribute('aria-expanded', 'false');
        expect(Number.parseInt(headerOf(name).querySelector('[data-xref-count]')?.textContent ?? '', 10)).toBe(Number(shown[i]));
      });
    });
  });

  Scenario('With Cross-references Off the Tools line has no such door', ({ Given, When, Then }) => {
    Given('Lampas is opened on Ezra 3 in English with Cross-references Off', async () => openAt('ezr', 3, 11, 'off'));
    When('he taps the number of verse {int}', tapsVerseNumber);
    Then('the Tools line has no door {string}', async (_, name: string) => {
      const tools = await toolsLine();
      expect(within(tools).queryByRole('button', { name: new RegExp(`^${name}`) })).toBeNull();
      expect(within(tools).getByRole('button', { name: 'Timeline' })).toBeInTheDocument();
    });
  });
});
