// features/steps/cross-references-back.steps.tsx — runs features/cross-references-back.feature: 'Open ›' on a passage's card in the list of cross-references (src/xrefs/XrefSheet.tsx) opens the Reader on it,
// Back comes home to the verse with the list open again on its group (src/ui/sheetBack.ts leaveSheetToReturn, src/xrefs/trail.ts), and the chip '‹ Ezra 3:11' (src/kit/peek/react.tsx TrailChip) is that
// same step on the screen and among the Reading controls (src/ReaderControls.tsx).
import '@testing-library/react/dont-cleanup-after-each';
import { cleanup, render, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, expect, vi } from 'vitest';
import { loadFeature, describeFeature } from '@amiceli/vitest-cucumber';
import { App } from '../../src/App';
import { db } from '../../src/data/db';
import { clearBus } from '../../src/events/bus';
import { forgetTrail } from '../../src/nav/lastRoute';
import { readerOf } from '../../src/nav/route';
import { forgetSplitChapters } from '../../src/reader/split/useDockedText';
import { stopReading } from '../../src/speech/readAloud';
import { forgetXrefTrail } from '../../src/xrefs/trail';
import { stubChapterFetch } from '../../tests/support/chapter-fetch';
import { ENGLISH_VOICE, GREEK_VOICE, stubSpeech } from '../../tests/support/fake-speech';
import { expectLatest } from '../../tests/support/published';
import { sheetEntriesGone } from '../../tests/support/sheet-history';
import { closeDatabase } from './close-database';

// jsdom has no scrollIntoView
Element.prototype.scrollIntoView = function scrollIntoView() {};

afterAll(async () => {
  cleanup();
  forgetXrefTrail();
  stopReading();
  clearBus();
  vi.unstubAllGlobals();
  await closeDatabase();
});

const user = userEvent.setup();

async function fresh(saved: Record<string, string> = {}): Promise<void> {
  cleanup();
  await sheetEntriesGone();
  forgetXrefTrail();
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
const verseEl = (n: number): HTMLElement | null => document.querySelector<HTMLElement>(`[data-reader] [data-verse="${n}"]`);
const lettersOf = (root: ParentNode | null): HTMLElement[] => (root ? Array.from(root.querySelectorAll<HTMLElement>('[data-xref]')) : []);
const letter = (name: string, n: number): HTMLElement => {
  const found = lettersOf(verseEl(n)).find((el) => squash(el.textContent) === name);
  expect(found, `the letter ${name} of verse ${n}`).toBeDefined();
  return found as HTMLElement;
};

async function openAt(book: string, chapter: number, verse: number): Promise<void> {
  await fresh({ crossRefs: 'on' });
  window.history.replaceState(null, '', `/#/?b=${book}&c=${chapter}&view=english&weave=off`);
  render(<App />);
  await waitFor(() => expect(lettersOf(verseEl(verse)).length).toBeGreaterThan(0));
}

// The Reader draws hundreds of word buttons: a role query over the whole page takes seconds in jsdom (mw-5r3p30.555), so the sheet, the card and the row are found by their own attributes
const sheet = (): HTMLElement | null => document.querySelector<HTMLElement>('[data-xref-sheet]');
const card = (): HTMLElement | null => document.querySelector<HTMLElement>('[data-reference-card]');
const row = (): HTMLElement | null => document.querySelector<HTMLElement>('[data-reader-chips]');
const controls = (): HTMLElement => document.querySelector<HTMLElement>('[data-reader-controls]')!;
const trailChip = (name: string): HTMLElement | null => row()?.querySelector<HTMLElement>(`[aria-label="${name}"]`) ?? null;
const headerOf = (name: string): HTMLElement | null => sheet()?.querySelector<HTMLElement>(`[data-xref-group="${name}"]`)?.closest<HTMLElement>('button') ?? null;
const chipsOf = (name: string): HTMLElement[] => {
  const panel = document.getElementById(headerOf(name)?.getAttribute('aria-controls') ?? '');
  expect(panel, `the open panel of group ${name}`).not.toBeNull();
  return Array.from((panel as HTMLElement).querySelectorAll<HTMLElement>('a[data-xref-chip]'));
};
const openGroup = (): string | null => sheet()?.querySelector('button[aria-expanded="true"] [data-xref-group]')?.getAttribute('data-xref-group') ?? null;

const tapsLetter = async (_: unknown, name: string, n: number): Promise<void> => {
  await waitFor(() => expect(lettersOf(verseEl(n)).length).toBeGreaterThan(0));
  await user.click(letter(name, n));
  await waitFor(() => expect(sheet()).not.toBeNull());
};

/** Taps `chip` in the open group, then 'Open ›' on its card, and waits for the Reader to leave the chapter. */
async function opensFromCard(chip: HTMLElement): Promise<void> {
  const from = window.location.hash;
  await user.click(chip);
  const found = await waitFor(() => {
    expect(card()).not.toBeNull();
    return card() as HTMLElement;
  });
  const open = Array.from(found.querySelectorAll('button')).find((b) => squash(b.textContent) === 'Open ›');
  expect(open, "the card's 'Open ›'").toBeDefined();
  await user.click(open as HTMLElement);
  await waitFor(() => expect(window.location.hash).not.toBe(from));
  await waitFor(() => expect(sheet()).toBeNull());
}

const opensNamed = async (_: unknown, name: string): Promise<void> => {
  const group = openGroup();
  expect(group, 'a group open in the sheet').not.toBeNull();
  const chip = chipsOf(group as string).find((c) => squash(c.textContent) === name);
  expect(chip, `the chip ${name}`).toBeDefined();
  await opensFromCard(chip as HTMLElement);
};

const readerShows = (book: string, chapter: number): void => {
  expect(readerOf(window.location.hash)).toMatchObject({ book, chapter });
  expect(document.querySelector('[data-reader]')).not.toBeNull();
};

const BOOKS: Record<string, string> = { Ezra: 'ezr', Psalms: 'psa' };

const homeWithSheet = async (_: unknown, place: string, name: string, group: string): Promise<void> => {
  const [book, chapter] = place.split(' ');
  // one wait over all of it, so every look is of the same moment: Back steps down over the card's entry to the list's, the Reader draws its chapter again and opens the list on its group,
  // and the entry's depth settles after; separate waits looked at the later ones with one look once the earlier had passed (mw-fnvjof.17.466)
  await waitFor(() => {
    readerShows(BOOKS[book], Number(chapter));
    expect(sheet()).toHaveAttribute('aria-label', name);
    expect(openGroup()).toBe(group);
    // the entry beneath the place he came from is the list's own: no card's entry is left above it
    expect((window.history.state as { sheet?: number } | null)?.sheet).toBe(1);
  });
};

const firstChipReads = async (_: unknown, text: string, name: string): Promise<void> => {
  const first = await waitFor(() => {
    const el = row()?.firstElementChild as HTMLElement | null | undefined;
    expect(el).toBeTruthy();
    expect(el).toHaveAccessibleName(name);
    return el as HTMLElement;
  });
  expect(squash(first.textContent)).toBe(text);
};

const noChip = async (_: unknown, name: string): Promise<void> => {
  await waitFor(() => expect(trailChip(name)).toBeNull());
};

const tapsChip = async (_: unknown, name: string): Promise<void> => {
  const chip = await waitFor(() => {
    expect(trailChip(name)).not.toBeNull();
    return trailChip(name) as HTMLElement;
  });
  const length = window.history.length;
  await user.click(chip);
  // a step back, never a new entry
  expect(window.history.length).toBe(length);
};

const goesBack = async (): Promise<void> => {
  window.history.back();
};

const noSheetStillEzra = async (): Promise<void> => {
  await waitFor(() => expect(sheet()).toBeNull());
  readerShows('ezr', 3);
  await waitFor(() => expect((window.history.state as { sheet?: number } | null)?.sheet ?? 0).toBe(0));
  readerShows('ezr', 3);
};

const feature = await loadFeature('features/cross-references-back.feature');

describeFeature(feature, ({ Scenario }) => {
  Scenario('Open goes to the passage with the chip back, and Back comes home to the list, then closes it', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Ezra 3 in English with Cross-references On', async () => openAt('ezr', 3, 11));
    When('he taps the letter {string} of verse {int}', tapsLetter);
    And('he opens {string} from its card', opensNamed);
    Then('the Reader shows Psalm 106 with verse 1 at the top and no sheet', async () => {
      readerShows('psa', 106);
      expect(readerOf(window.location.hash).verse).toBeUndefined();
      await expectLatest('reader-requested', (event) => expect(event).toMatchObject({ action: 'verse', book: 'psa', chapter: 106, verse: 1 }));
      await waitFor(() => expect(verseEl(1)).not.toBeNull());
      expect(sheet()).toBeNull();
      expect(card()).toBeNull();
    });
    And('the first chip of the row reads {string}, named {string}', firstChipReads);
    When('he goes back', goesBack);
    Then('the Reader shows {string} with the dialog {string} open on group {string}', homeWithSheet);
    And('there is no chip {string}', noChip);
    When('he goes back again', goesBack);
    Then('no sheet is open and the Reader still shows Ezra 3', noSheetStillEzra);
  });

  Scenario('A tap on the chip does what Back does', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Ezra 3 in English with Cross-references On', async () => openAt('ezr', 3, 11));
    When('he taps the letter {string} of verse {int}', tapsLetter);
    And('he opens {string} from its card', opensNamed);
    Then('the first chip of the row reads {string}, named {string}', firstChipReads);
    When('he taps the chip {string}', tapsChip);
    Then('the Reader shows {string} with the dialog {string} open on group {string}', homeWithSheet);
    And('there is no chip {string}', noChip);
    When('he goes back', goesBack);
    Then('no sheet is open and the Reader still shows Ezra 3', noSheetStillEzra);
  });

  Scenario('The chip stays as he reads on, and one tap comes home over the chapters read since', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Ezra 3 in English with Cross-references On', async () => openAt('ezr', 3, 11));
    When('he taps the letter {string} of verse {int}', tapsLetter);
    And('he opens {string} from its card', opensNamed);
    And('he goes on to the next chapter', async () => {
      await waitFor(() => expect(verseEl(1)).not.toBeNull());
      const chapters = await waitFor(() => {
        const found = document.querySelector<HTMLElement>('nav[aria-label="Chapters"]');
        expect(found, 'the Chapters navigation').not.toBeNull();
        return found as HTMLElement;
      });
      await user.click(within(chapters).getByRole('button', { name: /Psalms 107/ }));
    });
    Then('the Reader shows Psalms 107', async () => {
      await waitFor(() => readerShows('psa', 107));
    });
    And('the first chip of the row reads {string}, named {string}', firstChipReads);
    When('he taps the chip {string}', tapsChip);
    Then('the Reader shows {string} with the dialog {string} open on group {string}', homeWithSheet);
  });

  Scenario('A chain unwinds one place at a time', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Ezra 3 in English with Cross-references On', async () => openAt('ezr', 3, 11));
    When('he taps the letter {string} of verse {int}', tapsLetter);
    And('he opens {string} from its card', opensNamed);
    And('he taps the letter {string} of verse {int}', tapsLetter);
    And('he opens the first passage of group {string} from its card', async (_, name: string) => {
      await waitFor(() => expect(openGroup()).toBe(name));
      await opensFromCard(chipsOf(name)[0]);
    });
    Then('the first chip of the row reads {string}, named {string}', firstChipReads);
    When('he taps the chip {string}', tapsChip);
    Then('the Reader shows {string} with the dialog {string} open on group {string}', homeWithSheet);
    When('he taps the next chip {string}', tapsChip);
    Then('he is home on {string} with the dialog {string} open on group {string}', homeWithSheet);
    And('there is no chip {string}', noChip);
  });

  Scenario('The keyboard and TalkBack have the same step among the Reader\'s controls', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Ezra 3 in English with Cross-references On', async () => openAt('ezr', 3, 11));
    When('he taps the letter {string} of verse {int}', tapsLetter);
    And('he opens {string} from its card', opensNamed);
    Then('the Reading controls have the button {string}', async (_, name: string) => {
      await waitFor(() => expect(within(controls()).getByRole('button', { name })).toBeInTheDocument());
    });
    When('he presses the button {string} of the Reading controls', async (_, name: string) => {
      const length = window.history.length;
      await user.click(within(controls()).getByRole('button', { name }));
      expect(window.history.length).toBe(length);
    });
    Then('the Reader shows {string} with the dialog {string} open on group {string}', homeWithSheet);
  });
});
