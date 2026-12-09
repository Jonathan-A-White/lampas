// features/steps/tutor-go.steps.tsx — runs features/tutor-go.feature: the Bible talk answer's `go` (mw-5r3p30.172), which takes him to a chapter.
// Postern is the fake (tests/support/fake-postern.ts) whose mill answers every grist with the answer a scenario sets; fetch serves the chapter
// files and the lexicon from disk.
import '@testing-library/react/dont-cleanup-after-each';
import { act, render, screen, cleanup, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, expect, vi } from 'vitest';
import { loadFeature, describeFeature } from '@amiceli/vitest-cucumber';
import { App } from '../../src/App';
import { DEVICE_KEY_STORAGE_KEY } from '../../src/config';
import { db } from '../../src/data/db';
import { setReaderView, setWeave } from '../../src/data/repositories';
import { clearBus } from '../../src/events/bus';
import { readerOf } from '../../tests/support/routes';
import { stopReading } from '../../src/speech/readAloud';
import { tutorTimings } from '../../src/services/tutor';
import { stubChapterFetch } from '../../tests/support/chapter-fetch';
import { makeFakePostern, POSTERN_ORIGIN, type FakePostern } from '../../tests/support/fake-postern';
import { seedHisWords } from '../../tests/support/his-words';
import { findStatusLine } from '../../tests/support/status';
import { openTutor } from './open-tutor';
import { findSettingsHeading } from '../../tests/unit/openSettings';
import { closeDatabase } from './close-database';

afterAll(async () => {
  cleanup();
  stopReading();
  vi.unstubAllGlobals();
  await closeDatabase();
});

const user = userEvent.setup();
const PHONE_KEY = '00'.repeat(31) + '02';
const ANSWER = 'Taking you there now.';
let fake: FakePostern;

/** Opens the app on Romans 8; the mill answers with `go` (whatever shape a scenario wants) or, with `hold`, waits for the scenario to answer. */
async function open(go: unknown, hold = false): Promise<void> {
  cleanup();
  stopReading();
  clearBus();
  vi.unstubAllGlobals();
  window.localStorage.clear();
  window.localStorage.setItem(DEVICE_KEY_STORAGE_KEY, PHONE_KEY);
  window.history.replaceState(null, '', '/#/');
  tutorTimings.pollMs = 20;
  fake = makeFakePostern();
  if (!hold) fake.autoReply = { status: 'answered', answer: { answer: ANSWER, words: [], go } };
  holding = hold ? go : undefined;
  stubChapterFetch();
  const chapterFetch = globalThis.fetch;
  vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) =>
    String(input).startsWith(POSTERN_ORIGIN) ? fake.fetch(input, init) : chapterFetch(input, init),
  );
  await db.open();
  await Promise.all([db.words.clear(), db.meta.clear(), db.settings.clear(), db.talks.clear(), db.answers.clear()]);
  await setReaderView('english');
  await setWeave('off');
  await seedHisWords();
  render(<App />);
  await waitFor(() => expect(document.querySelectorAll('[data-verse]').length).toBeGreaterThan(0));
  await waitFor(async () => expect(await db.words.count()).toBeGreaterThan(0));
}

let holding: unknown;
/** the number of history entries when the message was sent (the open sheet's own entry included) */
let stepsBefore = 0;

const sheet = () => screen.getByRole('dialog', { name: /^Talk about / });
const sheetGone = () => waitFor(() => expect(screen.queryByRole('dialog', { name: /^Talk about / })).toBeNull());
const here = () => readerOf(window.location.hash);

async function openTalk(): Promise<void> {
  await openTutor();
  await screen.findByRole('dialog', { name: /^Talk about / });
}

async function send(question: string): Promise<void> {
  await user.type(within(sheet()).getByRole('textbox', { name: 'Your message' }), question);
  await user.click(within(sheet()).getByRole('button', { name: 'Send' }));
}

/** Back from the chapter lands on the sheet's old entry, and the app steps back over it (src/ui/sheetBack.ts skipStale): that step lands late, and the next scenario's address would be
 * taken back to this screen by it, so a scenario that ends there waits for it. */
const backLanded = () => waitFor(() => expect((window.history.state as { sheet?: number } | null)?.sheet ?? 0).toBe(0));
const readerIsOn = (book: string, chapter: number) => waitFor(() => expect(here()).toMatchObject({ book, chapter }));
const PLACES: Record<string, { book: string; chapter: number }> = { 'Colossians 1': { book: 'col', chapter: 1 }, 'Romans 8': { book: 'rom', chapter: 8 }, 'Psalms 23': { book: 'psa', chapter: 23 } };

const feature = await loadFeature('features/tutor-go.feature');

describeFeature(feature, ({ Scenario }) => {
  const goTo = (_: unknown, book: string, chapter: string) => open({ book, chapter: Number(chapter) });
  const goText = (_: unknown, text: string) => open(text);
  const onThe = async (_: unknown, title: string) => {
    const { book, chapter } = PLACES[title];
    await readerIsOn(book, chapter);
  };
  const shows = async () => {
    await waitFor(() => expect(sheet()).toHaveTextContent(ANSWER));
  };
  const saysNothingOpened = async (_: unknown, line: string) => {
    await waitFor(() => expect(within(sheet()).getByText(line)).toBeInTheDocument());
    expect(sheet()).not.toHaveTextContent('Opened ');
  };

  Scenario('Switching to Colossians 1 opens the Reader there, and Back returns to Romans 8', ({ Given, And, When, Then }) => {
    Given('Lampas is opened on Romans 8 and the tutor answers with go {string} {int}', goTo as never);
    And('he opens Talk', openTalk);
    When('he sends {string}', (_, question: string) => send(question));
    Then('the Reader is open on {string}', onThe);
    And('the Talk sheet is closed', sheetGone);
    And('the Reader says {string}', async (_, line: string) => {
      expect(await findStatusLine()).toHaveTextContent(line);
      // the chapter's button in the header, not the place line ('Colossians 1 · 0%') under the text
      expect(await screen.findByRole('button', { name: /Colossians 1(?! ·)/ })).toBeInTheDocument();
    });
    When("he taps the phone's Back", async () => {
      window.history.back();
    });
    Then('the Reader is back on {string}', onThe);
    And('the Reader does not say {string}', async (_, line: string) => {
      await waitFor(() => expect(screen.queryByText(line)).toBeNull());
    });
    And('the Talk sheet is open again', async () => {
      await screen.findByRole('dialog', { name: /^Talk about / });
    });
    And('the talk shows the answer and the line {string}', async (_, line: string) => {
      await waitFor(() => expect(sheet()).toHaveTextContent(ANSWER));
      expect(within(sheet()).getByText(line)).toBeInTheDocument();
    });
  });

  Scenario('A chapter the book does not have is not opened and the talk says so', ({ Given, And, When, Then }) => {
    Given('Lampas is opened on Romans 8 and the tutor answers with go {string} {int}', goTo as never);
    And('he opens Talk', openTalk);
    When('he sends {string}', (_, question: string) => send(question));
    Then('the answer shows in the sheet', shows);
    And('the sheet says {string} and nothing was opened', saysNothingOpened);
    And('the Reader is open on {string}', onThe);
  });

  Scenario('A book the app does not have is not opened and the talk says so', ({ Given, And, When, Then }) => {
    Given('Lampas is opened on Romans 8 and the tutor answers with go {string} {int}', goTo as never);
    And('he opens Talk', openTalk);
    When('he sends {string}', (_, question: string) => send(question));
    Then('the answer shows in the sheet', shows);
    And('the sheet says {string} and nothing was opened', saysNothingOpened);
    And('the Reader is open on {string}', onThe);
  });

  Scenario('Taking him to an Old Testament chapter opens the Reader there', ({ Given, And, When, Then }) => {
    Given('Lampas is opened on Romans 8 and the tutor answers with go {string} {int}', goTo as never);
    And('he opens Talk', openTalk);
    When('he sends {string}', (_, question: string) => send(question));
    Then('the Reader is open on {string}', onThe);
    And('the Talk sheet is closed', sheetGone);
  });

  Scenario('A go in a shape the app refuses is ignored and the answer is still shown', ({ Given, And, When, Then }) => {
    Given('Lampas is opened on Romans 8 and the tutor answers with the go text {string}', goText);
    And('he opens Talk', openTalk);
    When('he sends {string}', (_, question: string) => send(question));
    Then('the answer shows in the sheet', shows);
    And('the sheet says {string} and nothing was opened', saysNothingOpened);
    And('the Reader is open on {string}', onThe);
  });

  Scenario('An answer that comes after he closed the sheet does not move him', ({ Given, And, When, Then }) => {
    Given('Lampas is opened on Romans 8 and the tutor holds its answer with go {string} {int}', ((_: unknown, book: string, chapter: string) =>
      open({ book, chapter: Number(chapter) }, true)) as never);
    And('he opens Talk', openTalk);
    When('he sends {string}', (_, question: string) => send(question));
    And('he taps Done on the Talk sheet', async () => {
      await user.click(within(sheet()).getByRole('button', { name: 'Done' }));
      await sheetGone();
    });
    And('the tutor answers', async () => {
      await waitFor(() => expect(fake.received.length).toBe(1));
      await fake.answer({ status: 'answered', answer: { answer: ANSWER, words: [], go: holding } });
      await waitFor(async () => expect(await db.talks.count()).toBe(1));
    });
    And('he opens Talk again', openTalk);
    Then('the answer shows in the sheet', shows);
    And('the sheet says {string} and nothing was opened', saysNothingOpened);
    And('the Reader is open on {string}', onThe);
    When('he taps {string} in the sheet', async (_, name: string) => {
      await user.click(await within(sheet()).findByRole('button', { name }));
    });
    Then('the Reader is open on {string}', onThe);
    And('the Talk sheet is closed', sheetGone);
    And('the Reader says {string}', async (_, line: string) => {
      expect(await findStatusLine()).toHaveTextContent(line);
    });
  });

  Scenario('Once he has tapped Open, the talk says it was opened and offers nothing more', ({ Given, And, When, Then }) => {
    Given('Lampas is opened on Romans 8 and the tutor holds its answer with go {string} {int}', ((_: unknown, book: string, chapter: string) =>
      open({ book, chapter: Number(chapter) }, true)) as never);
    And('he opens Talk', openTalk);
    When('he sends {string}', (_, question: string) => send(question));
    And('he taps Done on the Talk sheet', async () => {
      await user.click(within(sheet()).getByRole('button', { name: 'Done' }));
      await sheetGone();
    });
    And('the tutor answers', async () => {
      await waitFor(() => expect(fake.received.length).toBe(1));
      await fake.answer({ status: 'answered', answer: { answer: ANSWER, words: [], go: holding } });
      await waitFor(async () => expect(await db.talks.count()).toBe(1));
    });
    And('he opens Talk again', openTalk);
    And('he taps {string} in the sheet', async (_, name: string) => {
      await user.click(await within(sheet()).findByRole('button', { name }));
    });
    Then('the Reader is open on {string}', onThe);
    When("he taps the phone's Back", async () => {
      window.history.back();
    });
    Then('the Reader is back on {string}', onThe);
    When('he opens Talk again', openTalk);
    Then('the answer shows in the sheet', shows);
    And('the sheet says {string} and has no {string} button', async (_, line: string, name: string) => {
      expect(await within(sheet()).findByText(line)).toBeInTheDocument();
      expect(within(sheet()).queryByRole('button', { name })).toBeNull();
    });
    And('the sheet does not say {string}', (_, text: string) => {
      expect(sheet()).not.toHaveTextContent(text);
    });
  });

  Scenario('A go to the chapter he is already on moves nothing and the talk says so', ({ Given, And, When, Then }) => {
    Given('Lampas is opened on Romans 8 and the tutor answers with go {string} {int}', goTo as never);
    And('he opens Talk', openTalk);
    When('he sends {string}', async (_, question: string) => {
      stepsBefore = window.history.length;
      await send(question);
    });
    Then('the answer shows in the sheet', shows);
    And('the sheet says {string} and nothing was opened', saysNothingOpened);
    And('the Reader is open on {string}', onThe);
    And("the phone's Back has no extra step", () => {
      expect(window.history.length).toBe(stepsBefore);
    });
  });
  Scenario("Asked from Settings, the tutor opens the chapter there and Back returns to Settings", ({ Given, And, When, Then }) => {
    Given('Lampas is opened on Romans 8 and the tutor answers with go {string} {int}', goTo as never);
    And('he opens Settings and the round Ask button', async () => {
      await act(async () => {
        window.location.hash = '#/settings';
      });
      await findSettingsHeading();
      await openTutor();
      await screen.findByRole('dialog', { name: 'Ask the tutor: Settings' });
    });
    When('he sends {string} from the screen', async (_, question: string) => {
      const dialog = screen.getByRole('dialog', { name: 'Ask the tutor: Settings' });
      await user.type(within(dialog).getByRole('textbox', { name: 'Your message' }), question);
      await user.click(within(dialog).getByRole('button', { name: 'Send' }));
    });
    Then('the Reader is open on {string}', onThe);
    And('the Reader says {string}', async (_, line: string) => {
      expect(await findStatusLine()).toHaveTextContent(line);
    });
    When("he taps the phone's Back", async () => {
      window.history.back();
    });
    Then('Settings is open', async () => {
      expect(await findSettingsHeading()).toBeInTheDocument();
      await backLanded();
    });
  });

  Scenario('Asked from Today, the tutor opens the chapter there and Back returns to Today', ({ Given, And, When, Then }) => {
    const todayHeading = () => screen.findByRole('heading', { name: 'Today', level: 1 });
    Given('Lampas is opened on Romans 8 and the tutor answers with go {string} {int}', goTo as never);
    And('he opens Today and the round Ask button', async () => {
      await act(async () => {
        window.location.hash = '#/today';
      });
      await todayHeading();
      await openTutor();
      await screen.findByRole('dialog', { name: 'Ask the tutor: Today' });
    });
    When('he sends {string} from Today', async (_, question: string) => {
      const dialog = screen.getByRole('dialog', { name: 'Ask the tutor: Today' });
      await user.type(within(dialog).getByRole('textbox', { name: 'Your message' }), question);
      await user.click(within(dialog).getByRole('button', { name: 'Send' }));
    });
    Then('the Reader is open on {string}', onThe);
    And('the Reader says {string}', async (_, line: string) => {
      expect(await findStatusLine()).toHaveTextContent(line);
    });
    When("he taps the phone's Back", async () => {
      window.history.back();
    });
    Then('Today is open', async () => {
      expect(await todayHeading()).toBeInTheDocument();
      await backLanded();
    });
  });
});
