// features/steps/cross-references-tutor.steps.tsx — runs features/cross-references-tutor.feature: the card a chip of the cross-references list opens tells the tutor the verse and the phrase
// it came from (src/markdown/ReferenceCard.tsx `from`, src/xrefs/XrefSheet.tsx) and offers 'How does Psalm 106:1 bear on Ezra 3:11?'; a card of a tutor's answer is as before; with no licence there is no ?.
// What the ? sends is read from the fake Postern's mill (tests/support/fake-postern.ts).
import '@testing-library/react/dont-cleanup-after-each';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement, ReactNode } from 'react';
import { afterAll, expect, vi } from 'vitest';
import { loadFeature, describeFeature } from '@amiceli/vitest-cucumber';
import { App } from '../../src/App';
import { FloatingTutor } from '../../src/AskTutor';
import { DEVICE_KEY_STORAGE_KEY } from '../../src/config';
import { db } from '../../src/data/db';
import { clearBus } from '../../src/events/bus';
import { LicenceContext, type LicenceDetail } from '../../src/gate/licenceContext';
import { ReferenceLink } from '../../src/markdown/ReferenceCard';
import { forgetTrail } from '../../src/nav/lastRoute';
import { forgetSplitChapters } from '../../src/reader/split/useDockedText';
import { setCurrentLicence } from '../../src/services/licenceNow';
import { tutorTimings } from '../../src/services/tutor';
import { stopReading } from '../../src/speech/readAloud';
import { composerIn, messageBox } from '../../tests/support/composer';
import { stubChapterFetch } from '../../tests/support/chapter-fetch';
import { makeFakePostern, POSTERN_ORIGIN, type FakePostern } from '../../tests/support/fake-postern';
import { ENGLISH_VOICE, GREEK_VOICE, stubSpeech } from '../../tests/support/fake-speech';
import { sheetEntriesGone } from '../../tests/support/sheet-history';
import { talksStored } from '../../tests/support/talk-stored';
import { closeDatabase } from './close-database';

// jsdom has no scrollIntoView
Element.prototype.scrollIntoView = function scrollIntoView() {};

afterAll(async () => {
  cleanup();
  stopReading();
  clearBus();
  setCurrentLicence('licensed');
  vi.unstubAllGlobals();
  await closeDatabase();
});

const user = userEvent.setup();
const PHONE_KEY = '00'.repeat(31) + '02';
const FLOATING = 'Ask the tutor about what is on screen';
let fake: FakePostern;

/** `children` on a phone with or without a licence, as LicenceProvider tells the app (and the mill client). */
const onPhone = (licensed: boolean, children: ReactNode): ReactElement => {
  setCurrentLicence(licensed ? 'licensed' : 'not-licensed');
  const value: LicenceDetail = { licence: licensed ? 'licensed' : 'not-licensed', locked: null, publicKeyHex: '', checkAgain: () => undefined, siteIssued: false, removed: () => undefined };
  return <LicenceContext.Provider value={value}>{children}</LicenceContext.Provider>;
};

async function fresh(saved: Record<string, string> = {}): Promise<void> {
  cleanup();
  await talksStored();
  await sheetEntriesGone();
  stopReading();
  clearBus();
  forgetTrail();
  forgetSplitChapters();
  vi.unstubAllGlobals();
  window.localStorage.clear();
  window.localStorage.setItem(DEVICE_KEY_STORAGE_KEY, PHONE_KEY);
  stubChapterFetch();
  stubSpeech([ENGLISH_VOICE, GREEK_VOICE]);
  tutorTimings.pollMs = 20;
  fake = makeFakePostern();
  fake.autoReply = { status: 'answered', answer: { answer: 'Here is what I know.', words: [] } };
  const chapterFetch = globalThis.fetch;
  vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) => (String(input).startsWith(POSTERN_ORIGIN) ? fake.fetch(input, init) : chapterFetch(input, init)));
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

/** Ezra 3 in English with Cross-references On, under a phone that has a licence or has none. */
async function openEzra(licensed: boolean): Promise<void> {
  await fresh({ crossRefs: 'on' });
  window.history.replaceState(null, '', '/#/?b=ezr&c=3&view=english&weave=off');
  render(onPhone(licensed, <App />));
  await waitFor(() => expect(verseEl(11)).not.toBeNull());
  await waitFor(() => expect(lettersOf(verseEl(11)).length).toBeGreaterThan(0));
}

const card = (): HTMLElement | null => document.querySelector<HTMLElement>('[data-reference-card]');
const talks = () => fake.received.filter((g) => g.grist.kind === 'bible-talk');

const tapsLetter = async (_: unknown, name: string, n: number): Promise<void> => {
  await user.click(letter(name, n));
};
const tapsChip = async (_: unknown, name: string): Promise<void> => {
  const panel = await waitFor(() => {
    const found = document.querySelector<HTMLElement>('[data-xref-sheet] [data-peek-panel]');
    expect(found).not.toBeNull();
    return found as HTMLElement;
  });
  const link = Array.from(panel.querySelectorAll<HTMLElement>('a[data-xref-chip]')).find((c) => squash(c.textContent) === name);
  expect(link, `the chip ${name}`).toBeDefined();
  await user.click(link as HTMLElement);
  await waitFor(() => expect(card()).not.toBeNull());
};
const tapsTheQuestionMark = async (): Promise<void> => {
  await user.click(await screen.findByRole('button', { name: FLOATING }));
};
const theTalk = (): Promise<HTMLElement> => screen.findByRole('dialog', { name: 'Ask the tutor: Reference card' });
const firstSuggestion = async (_: unknown, question: string): Promise<void> => {
  const talk = await theTalk();
  const first = await waitFor(() => {
    const found = talk.querySelector<HTMLElement>('[data-suggestion]');
    expect(found).not.toBeNull();
    return found as HTMLElement;
  });
  expect(squash(first.textContent)).toBe(question);
};
const asks = async (_: unknown, question: string): Promise<void> => {
  const talk = await theTalk();
  await user.click(await messageBox(user, talk));
  await user.paste(question);
  await user.click(within(composerIn(talk)).getByRole('button', { name: 'Send' }));
  await waitFor(() => expect(talks()).toHaveLength(1));
};
const sentFacts = (): { label: string; value: string }[] => (talks()[0].input as { screen?: { facts: { label: string; value: string }[] } }).screen?.facts ?? [];
const toldFacts = (_: unknown, ...facts: string[]): void => {
  for (const fact of facts) {
    const at = fact.indexOf(': ');
    const found = sentFacts().find((f) => f.label === fact.slice(0, at));
    expect(found, `a fact labelled ${fact.slice(0, at)}`).toBeDefined();
    expect(found?.value).toBe(fact.slice(at + 2));
  }
};
const toldNoFacts = (_: unknown, ...labels: string[]): void => {
  for (const label of labels) expect(sentFacts().find((f) => f.label === label), `no fact labelled ${label}`).toBeUndefined();
};

const feature = await loadFeature('features/cross-references-tutor.feature');

describeFeature(feature, ({ Scenario }) => {
  Scenario('The card of Ps 106:1 opened from group b of Ezra 3:11 offers the question first and sends where it came from', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Ezra 3 in English with Cross-references On and a licence', () => openEzra(true));
    When('he taps the letter {string} of verse {int}', tapsLetter);
    And('he taps the chip {string}', tapsChip);
    And('he taps the ? of the reference card', tapsTheQuestionMark);
    Then('the first suggestion is {string}', firstSuggestion);
    When('he asks {string}', asks);
    Then('the tutor was told the facts {string} and {string} and {string}', toldFacts);
  });

  Scenario('A card opened from a tutor\'s answer sends neither fact and offers what it offered before', ({ Given, When, Then, And }) => {
    Given('a tutor\'s answer holds the reference {string} and the phone has a licence', async (_, written: string) => {
      await fresh();
      window.history.replaceState(null, '', '/#/');
      render(
        onPhone(
          true,
          <>
            <FloatingTutor />
            <p>
              See <ReferenceLink written={written}>{written}</ReferenceLink>.
            </p>
          </>,
        ),
      );
    });
    When('he taps the reference {string}', async (_, name: string) => {
      await user.click(await screen.findByRole('link', { name }));
      await waitFor(() => expect(card()).not.toBeNull());
    });
    And('he taps the ? of the reference card', tapsTheQuestionMark);
    Then('the first suggestion is {string}', firstSuggestion);
    When('he asks {string}', asks);
    Then('the tutor was told neither {string} nor {string}', toldNoFacts);
  });

  Scenario('Without a licence the card of a chip has no ?', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Ezra 3 in English with Cross-references On and no licence', () => openEzra(false));
    When('he taps the letter {string} of verse {int}', tapsLetter);
    And('he taps the chip {string}', tapsChip);
    Then('the reference card is showing and has no ?', async () => {
      expect(card()).not.toBeNull();
      expect(screen.queryByRole('button', { name: FLOATING })).toBeNull();
      expect(document.querySelector('[data-floating-tutor]')).toBeNull();
    });
  });
});
