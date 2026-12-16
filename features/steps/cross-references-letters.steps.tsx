// features/steps/cross-references-letters.steps.tsx — runs features/cross-references-letters.feature: the letters of cross-references in the Reader's passage (src/reader/XrefLetter.tsx, drawn by
// VerseText from src/xrefs/letters.ts), the book's file fetched once by its fingerprint while Settings > Reading > Cross-references is On (src/xrefs/load.ts), a word's own tap kept, a letter's tap
// filling it and marking its phrase ([data-xref-wash], what the page's highlight washes), and no letter in the Verse view's text, the split's dock or a reference card.
import '@testing-library/react/dont-cleanup-after-each';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, expect, vi } from 'vitest';
import { loadFeature, describeFeature } from '@amiceli/vitest-cucumber';
import { App } from '../../src/App';
import { db } from '../../src/data/db';
import { clearBus } from '../../src/events/bus';
import { Markdown } from '../../src/markdown/Markdown';
import { forgetTrail } from '../../src/nav/lastRoute';
import { forgetSplitChapters } from '../../src/reader/split/useDockedText';
import { stopReading } from '../../src/speech/readAloud';
import { XREF_INDEX } from '../../src/xrefs/load';
import { stubChapterFetch, type ChapterFetch } from '../../tests/support/chapter-fetch';
import { ENGLISH_VOICE, GREEK_VOICE, stubSpeech } from '../../tests/support/fake-speech';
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
let fetches: ChapterFetch = { requests: [] };

async function fresh(saved: Record<string, string> = {}): Promise<void> {
  cleanup();
  stopReading();
  clearBus();
  forgetTrail();
  forgetSplitChapters();
  vi.unstubAllGlobals();
  window.localStorage.clear();
  fetches = stubChapterFetch();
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

/** Opens Ezra 3 in the view named, Cross-references at `crossRefs`, and waits for verse 11 (and, with it On, its letters). */
async function openEzra3(view: 'english' | 'greek', crossRefs: 'on' | 'off', more: Record<string, string> = {}): Promise<void> {
  await fresh({ crossRefs, ...more });
  window.history.replaceState(null, '', `/#/?b=ezr&c=3&view=${view}&weave=off`);
  render(<App />);
  await waitFor(() => expect(verseEl(11)).not.toBeNull());
  if (crossRefs === 'on') await waitFor(() => expect(lettersOf(verseEl(11)).length).toBeGreaterThan(0));
}

/** The words a letter's tap marks: each [data-xref-wash] of the verse, cut to its data-xref-to where it has one. */
const markedIn = (n: number): string =>
  Array.from(verseEl(n).querySelectorAll<HTMLElement>('[data-xref-wash]'))
    .map((el) => {
      const text = squash(el.textContent);
      const to = el.dataset.xrefTo;
      return to === undefined ? text : text.slice(0, Number(to));
    })
    .join(' ');

const sheetOpensOn = async (_: unknown, chunk: string): Promise<void> => {
  await waitFor(() => expect(squash(wordSheet()?.querySelector('[data-testid="sheet-heading"]')?.textContent)).toContain(chunk));
};

/** The part of a chunk of verse `n` drawn with `text` at its start. */
const partOf = (n: number, text: string): HTMLElement => {
  const found = Array.from(verseEl(n).querySelectorAll<HTMLElement>('[data-chunk]')).find((el) => squash(el.textContent).startsWith(text));
  expect(found, `a part of verse ${n} that starts "${text}"`).toBeDefined();
  return found as HTMLElement;
};

// The Reader draws hundreds of word buttons: a role query over the whole page takes seconds in jsdom and runs past a step's limit under the gate's load (mw-5r3p30.555), so the sheet, the chip
// and the Verse view are found by their own attributes
const wordSheet = (): HTMLElement | null => document.querySelector<HTMLElement>('[role="dialog"][aria-label="Word"]');
const refsChip = (): HTMLElement => document.querySelector<HTMLElement>('[data-testid="xref-chip"]')!;

const noLetter = () => expect(document.querySelectorAll('[data-xref]').length).toBe(0);

const feature = await loadFeature('features/cross-references-letters.feature');

describeFeature(feature, ({ Scenario }) => {
  Scenario('With the setting Off no letter is drawn and no book\'s file is asked for', ({ Given, Then, And }) => {
    Given('Lampas is opened on Ezra 3 in English with Cross-references Off', async () => {
      await openEzra3('english', 'off');
    });
    Then('no letter of cross-references is drawn', noLetter);
    And('no request was made to {string}', (_, path: string) => {
      expect(fetches.requests.filter((url) => url.includes(path))).toEqual([]);
    });
  });

  Scenario('With it On, Ezra 3 asks for its book\'s file once and verse 11 has four letters', ({ Given, Then, And }) => {
    Given('Lampas is opened on Ezra 3 in English with Cross-references On', async () => {
      await openEzra3('english', 'on');
    });
    Then('the file {string} was asked for once, by its fingerprint', (_, path: string) => {
      expect(fetches.requests.filter((url) => url.startsWith('/xrefs/'))).toEqual([`${path}?v=${XREF_INDEX.books.ezr}`]);
    });
    And('verse 11 has the letters {string}', (_, names: string) => {
      expect(lettersOf(verseEl(11)).map((el) => squash(el.textContent))).toEqual(names.split(', '));
      for (const el of lettersOf(verseEl(11))) expect(el).toHaveAttribute('role', 'button');
    });
    And('the first letter of verse 11 is named {string}', (_, name: string) => {
      expect(within(verseEl(11)).getAllByRole('button', { name: /^Cross-references:/ })[0]).toHaveAccessibleName(name);
    });
  });

  Scenario('With the chip unpressed there is no letter', ({ Given, When, Then }) => {
    Given('Lampas is opened on Ezra 3 in English with Cross-references On', async () => {
      await openEzra3('english', 'on');
    });
    When('he taps the chip {string}', async (_, name: string) => {
      expect(refsChip()).toHaveAccessibleName(name);
      await user.click(refsChip());
      await waitFor(() => expect(refsChip()).toHaveAttribute('aria-pressed', 'false'));
    });
    Then('no letter of cross-references is drawn', async () => {
      await waitFor(noLetter);
    });
  });

  Scenario('A word keeps its tap, and both parts of a cut run open the same sheet', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Ezra 3 in English with Cross-references On', async () => {
      await openEzra3('english', 'on');
    });
    When('he taps the word {string} of verse 11', async (_, word: string) => {
      await user.click(partOf(11, word));
    });
    Then('the word sheet opens on {string}', sheetOpensOn);
    When('he closes the word sheet', async () => {
      await user.keyboard('{Escape}');
      await waitFor(() => expect(wordSheet()).toBeNull());
    });
    And('he taps the first part of the cut run of verse 11, before the letter', async () => {
      const el = partOf(11, 'And they');
      // the part is the run's first part only: the letter and the rest of the run stand after it
      expect(squash(el.textContent)).toBe('And they');
      expect(el.nextElementSibling?.querySelector('[data-xref]')).toHaveTextContent('a');
      await user.click(el);
    });
    Then('the same word sheet opens on {string}', sheetOpensOn);
  });

  Scenario('A tap on a letter fills it and marks its phrase, and a tap on another moves both', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Ezra 3 in English with Cross-references On', async () => {
      await openEzra3('english', 'on');
    });
    When('he taps the letter {string} of verse 11', async (_, name: string) => {
      await user.click(letter(name, 11));
    });
    Then('the letter {string} of verse 11 is filled and the phrase marked is {string}', async (_, name: string, phrase: string) => {
      await waitFor(() => expect(letter(name, 11)).toHaveAttribute('aria-pressed', 'true'));
      expect(markedIn(11)).toBe(phrase);
      expect(wordSheet()).toBeNull();
    });
    When('he then taps the letter {string} of verse 11', async (_, name: string) => {
      await user.click(letter(name, 11));
    });
    Then('the letter {string} of verse 11 is filled now and the phrase marked is {string}', async (_, name: string, phrase: string) => {
      await waitFor(() => expect(letter(name, 11)).toHaveAttribute('aria-pressed', 'true'));
      expect(markedIn(11)).toBe(phrase);
    });
    And('the letter {string} of verse 11 is not filled', (_, name: string) => {
      expect(letter(name, 11)).toHaveAttribute('aria-pressed', 'false');
      expect(lettersOf(document).filter((el) => el.getAttribute('aria-pressed') === 'true').length).toBe(1);
    });
  });

  Scenario('The Verse view\'s text draws no letter', ({ Given, When, Then }) => {
    Given('Lampas is opened on Ezra 3 in English with Cross-references On', async () => {
      await openEzra3('english', 'on');
    });
    When('he taps the number of verse 11', async () => {
      await user.click(verseEl(11).querySelector<HTMLElement>('[data-verse-number]')!);
    });
    Then('the Verse view\'s text draws no letter', async () => {
      const view = await waitFor(() => {
        const found = document.querySelector<HTMLElement>('section[aria-label="Verse view"]');
        expect(found).not.toBeNull();
        return found as HTMLElement;
      });
      await waitFor(() => expect(squash(view.textContent)).toContain('sang responsively'));
      expect(lettersOf(view)).toEqual([]);
    });
  });

  Scenario('The split\'s dock draws no letter', ({ Given, Then }) => {
    Given('Lampas is opened on Ezra 3 in Hebrew with Cross-references On and the split open on the English', async () => {
      await openEzra3('greek', 'on', { readerSplit: 'on', splitText: 'english' });
      await waitFor(() => expect(document.querySelector('[data-dock-text="english"] [data-dock-verse="11"]')).not.toBeNull());
    });
    Then('the passage has letters and the dock has none', () => {
      expect(lettersOf(verseEl(11)).length).toBe(4);
      const dock = document.querySelector<HTMLElement>('[data-dock-text]')!;
      expect(squash(dock.textContent)).toContain('sang responsively');
      expect(lettersOf(dock)).toEqual([]);
    });
  });

  Scenario('A reference card draws no letter', ({ Given, When, Then }) => {
    Given('Cross-references is On and a tutor answer says {string}', async (_, text: string) => {
      await fresh({ crossRefs: 'on' });
      window.history.replaceState(null, '', '/#/?b=rom&c=8');
      render(<Markdown text={text} />);
    });
    When('he taps the link {string}', async (_, name: string) => {
      await user.click(screen.getByRole('link', { name }));
    });
    Then('the card\'s text draws no letter', async () => {
      const card = await waitFor(() => {
        const found = document.querySelector<HTMLElement>('[data-reference-text]');
        expect(found).not.toBeNull();
        return found as HTMLElement;
      });
      await waitFor(() => expect(squash(card.textContent)).toContain('sang responsively'));
      expect(lettersOf(document)).toEqual([]);
    });
  });
});
