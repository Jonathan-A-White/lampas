// features/steps/reference-card.steps.tsx — runs features/reference-card.feature: a Bible reference in the tutor's answer opens a card (src/markdown/ReferenceCard.tsx)
// with the passage's text before it opens anything. The answer is drawn by Markdown on its own, with the chapter files read from disk.
import '@testing-library/react/dont-cleanup-after-each';
import { render, screen, cleanup, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, expect, vi } from 'vitest';
import { loadFeature, describeFeature } from '@amiceli/vitest-cucumber';
import { setLogosBible, setResourceOn } from '../../src/data/repositories';
import { DEFAULT_LOGOS_BIBLE } from '../../src/resources/logosBible';
import { Markdown } from '../../src/markdown/Markdown';
import { pendingRequest } from '../../src/nav/readerRequest';
import { readerOf } from '../../tests/support/routes';
import { stubChapterFetch } from '../../tests/support/chapter-fetch';
import { EVERY_BOOK_IDS, keepImport } from '../../tests/support/logos-import';

const user = userEvent.setup();
let answer: HTMLElement;
let hashBefore = '';

afterAll(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const card = (): HTMLElement | null => document.querySelector<HTMLElement>('[data-reference-card]');

async function answerSays(text: string): Promise<void> {
  cleanup();
  vi.unstubAllGlobals();
  stubChapterFetch();
  window.history.replaceState(null, '', '/#/?b=rom&c=8');
  hashBefore = window.location.hash;
  const { container } = render(<Markdown text={text} />);
  answer = container;
}

async function linkLogos(): Promise<void> {
  await setResourceOn('logos', true);
  await setLogosBible(DEFAULT_LOGOS_BIBLE);
  // the Bibles he set are in his import (mw-qtu3zvz.208)
  await keepImport(EVERY_BOOK_IDS);
}

const feature = await loadFeature('features/reference-card.feature');

describeFeature(feature, ({ Scenario }) => {
  Scenario('Each reference in an answer is a link and the words around them are unchanged', ({ Given, Then, And }) => {
    Given('a tutor answer says {string}', async (_, text: string) => answerSays(text));
    Then("the answer's links are {string}, {string} and {string}", (_, a: string, b: string, c: string) => {
      expect(screen.getAllByRole('link').map((l) => l.textContent)).toEqual([a, b, c]);
    });
    And('the answer reads {string}', (_, text: string) => {
      expect(answer.textContent).toBe(text);
    });
  });

  Scenario('A tap on Heb 7:1-3 opens a card with the passage, its translation and Open, and the address has not moved', ({ Given, When, Then, And }) => {
    Given('a tutor answer says {string}', async (_, text: string) => answerSays(text));
    When('he taps the link {string}', async (_, name: string) => {
      await user.click(screen.getByRole('link', { name }));
    });
    Then('a card headed {string} shows the text {string}', async (_, heading: string, text: string) => {
      const dialog = await screen.findByRole('dialog', { name: heading });
      expect(within(dialog).getByRole('heading', { name: heading })).toBeInTheDocument();
      await waitFor(() => expect(dialog.querySelector('[data-reference-text]')).toHaveTextContent(text));
    });
    And('the card names the translation {string}', (_, name: string) => {
      expect(within(card() as HTMLElement).getByText(name)).toBeInTheDocument();
    });
    And('the card has an Open button', () => {
      expect(within(card() as HTMLElement).getByRole('button', { name: 'Open' })).toBeInTheDocument();
    });
    And('the address is still where it was', () => {
      expect(window.location.hash).toBe(hashBefore);
    });
  });

  Scenario('Open opens the reader on Hebrews 7 with verse 1 at the top, not the Verse view, and the card is gone', ({ Given, When, Then, And }) => {
    Given('a tutor answer says {string}', async (_, text: string) => answerSays(text));
    When('he taps the link {string}', async (_, name: string) => {
      await user.click(screen.getByRole('link', { name }));
    });
    And('he taps Open on the card', async () => {
      await user.click(await within(await screen.findByRole('dialog')).findByRole('button', { name: 'Open' }));
    });
    Then('the reader is opened on Hebrews 7 with verse 1 brought to the top', () => {
      const at = readerOf(window.location.hash);
      expect(at).toMatchObject({ book: 'heb', chapter: 7 });
      expect(at.verse).toBeUndefined();
      expect(pendingRequest()).toMatchObject({ action: 'verse', book: 'heb', chapter: 7, verse: 1 });
    });
    And('no card is showing', async () => {
      await waitFor(() => expect(card()).toBeNull());
    });
  });

  Scenario('A tap outside the card closes it and nothing moves', ({ Given, When, Then, And }) => {
    Given('a tutor answer says {string}', async (_, text: string) => answerSays(text));
    When('he taps the link {string}', async (_, name: string) => {
      await user.click(screen.getByRole('link', { name }));
    });
    And('he taps outside the card', async () => {
      await screen.findByRole('dialog');
      await user.click(document.querySelector('[data-reference-backdrop]') as HTMLElement);
    });
    Then('no card is showing', async () => {
      await waitFor(() => expect(card()).toBeNull());
    });
    And('the address is still where it was', () => {
      expect(window.location.hash).toBe(hashBefore);
    });
  });

  Scenario('Back closes the card and nothing moves', ({ Given, When, Then, And }) => {
    Given('a tutor answer says {string}', async (_, text: string) => answerSays(text));
    When('he taps the link {string}', async (_, name: string) => {
      await user.click(screen.getByRole('link', { name }));
    });
    And('he goes back', async () => {
      await screen.findByRole('dialog');
      window.history.back();
    });
    Then('no card is showing', async () => {
      await waitFor(() => expect(card()).toBeNull());
    });
    And('the address is still where it was', () => {
      expect(window.location.hash).toBe(hashBefore);
    });
  });

  Scenario('A whole chapter shows every verse of it', ({ Given, When, Then }) => {
    Given('a tutor answer says {string}', async (_, text: string) => answerSays(text));
    When('he taps the link {string}', async (_, name: string) => {
      await user.click(screen.getByRole('link', { name }));
    });
    Then('a card headed {string} shows the text {string}', async (_, heading: string, text: string) => {
      const dialog = await screen.findByRole('dialog', { name: heading });
      await waitFor(() => expect(dialog.querySelector('[data-reference-text]')).toHaveTextContent(text));
    });
  });

  Scenario('An Old Testament passage Lampas holds has Open, not "Not in Lampas yet"', ({ Given, When, Then, And }) => {
    Given('a tutor answer says {string}', async (_, text: string) => answerSays(text));
    And('no Bible app is linked', () => setResourceOn('logos', false));
    When('he taps the link {string}', async (_, name: string) => {
      await user.click(screen.getByRole('link', { name }));
    });
    Then('a card headed {string} shows the text {string}', async (_, heading: string, text: string) => {
      const dialog = await screen.findByRole('dialog', { name: heading });
      await waitFor(() => expect(dialog.querySelector('[data-reference-text]')).toHaveTextContent(text));
    });
    And('the card has an Open button', () => {
      expect(within(card() as HTMLElement).getByRole('button', { name: 'Open' })).toBeInTheDocument();
    });
    And('the card does not say {string}', (_, text: string) => {
      expect(within(card() as HTMLElement).queryByText(text, { exact: false })).toBeNull();
    });
    And('the card has no Open in Logos link', () => {
      expect(within(card() as HTMLElement).queryByRole('link', { name: 'Open in Logos' })).toBeNull();
    });
  });

  Scenario('Open on an Old Testament card opens the reader on Daniel 2 with verse 28 at the top', ({ Given, When, Then, And }) => {
    Given('a tutor answer says {string}', async (_, text: string) => answerSays(text));
    When('he taps the link {string}', async (_, name: string) => {
      await user.click(screen.getByRole('link', { name }));
    });
    And('he taps Open on the card', async () => {
      await user.click(await within(await screen.findByRole('dialog')).findByRole('button', { name: 'Open' }));
    });
    Then('the reader is opened on Daniel 2 with verse 28 brought to the top', () => {
      const at = readerOf(window.location.hash);
      expect(at).toMatchObject({ book: 'dan', chapter: 2 });
      expect(at.verse).toBeUndefined();
      expect(pendingRequest()).toMatchObject({ action: 'verse', book: 'dan', chapter: 2, verse: 28 });
    });
    And('no card is showing', async () => {
      await waitFor(() => expect(card()).toBeNull());
    });
  });

  Scenario('With Logos linked an Old Testament card has Open in Logos second to Open', ({ Given, When, Then, And }) => {
    Given('a tutor answer says {string}', async (_, text: string) => answerSays(text));
    And('Logos is linked and his Bible is the LSB', linkLogos);
    When('he taps the link {string}', async (_, name: string) => {
      await user.click(screen.getByRole('link', { name }));
    });
    Then('the card has an Open button', async () => {
      await within(await screen.findByRole('dialog')).findByRole('button', { name: 'Open' });
    });
    And('the card has an Open in Logos link to {string} after Open', async (_, url: string) => {
      const dialog = card() as HTMLElement;
      const link = await within(dialog).findByRole('link', { name: 'Open in Logos' });
      expect(link.getAttribute('href')).toBe(url);
      const open = within(dialog).getByRole('button', { name: 'Open' });
      expect(open.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });
    And('the card does not say {string}', (_, text: string) => {
      expect(within(card() as HTMLElement).queryByText(text, { exact: false })).toBeNull();
    });
  });

  Scenario('A whole Old Testament chapter opens in Logos at its first verse', ({ Given, When, Then, And }) => {
    Given('a tutor answer says {string}', async (_, text: string) => answerSays(text));
    And('Logos is linked and his Bible is the LSB', linkLogos);
    When('he taps the link {string}', async (_, name: string) => {
      await user.click(screen.getByRole('link', { name }));
    });
    Then('the card has an Open in Logos link to {string}', async (_, url: string) => {
      const link = await within(await screen.findByRole('dialog')).findByRole('link', { name: 'Open in Logos' });
      expect(link.getAttribute('href')).toBe(url);
    });
  });

  Scenario('A New Testament passage still has no Open in Logos', ({ Given, When, Then, And }) => {
    Given('a tutor answer says {string}', async (_, text: string) => answerSays(text));
    And('Logos is linked and his Bible is the LSB', linkLogos);
    When('he taps the link {string}', async (_, name: string) => {
      await user.click(screen.getByRole('link', { name }));
    });
    Then('the card has an Open button', async () => {
      await within(await screen.findByRole('dialog')).findByRole('button', { name: 'Open' });
    });
    And('the card has no Open in Logos link', () => {
      expect(within(card() as HTMLElement).queryByRole('link', { name: 'Open in Logos' })).toBeNull();
    });
  });

  Scenario('A book of the Apocrypha has no Open, only Open in Logos in his Apocrypha Bible', ({ Given, When, Then, And }) => {
    Given('a tutor answer says {string}', async (_, text: string) => answerSays(text));
    And('Logos is linked and his Bible is the LSB', linkLogos);
    When('he taps the link {string}', async (_, name: string) => {
      await user.click(screen.getByRole('link', { name }));
    });
    Then('the card says {string}', async (_, text: string) => {
      expect(await within(await screen.findByRole('dialog')).findByText(text, { exact: false })).toBeInTheDocument();
    });
    And('the card has an Open in Logos link to {string}', async (_, url: string) => {
      const link = await within(card() as HTMLElement).findByRole('link', { name: 'Open in Logos' });
      expect(link.getAttribute('href')).toBe(url);
    });
    And('the card has no Open button', () => {
      expect(within(card() as HTMLElement).queryByRole('button', { name: 'Open' })).toBeNull();
    });
  });

  Scenario('A word that only looks like an Apocrypha book is not a link', ({ Given, Then }) => {
    Given('a tutor answer says {string}', async (_, text: string) => answerSays(text));
    Then('the answer has no links', () => {
      expect(screen.queryAllByRole('link')).toEqual([]);
    });
  });
});
