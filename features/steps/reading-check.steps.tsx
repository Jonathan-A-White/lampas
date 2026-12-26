// features/steps/reading-check.steps.tsx — runs features/reading-check.feature: the Verse view's Read it aloud bar, held to record and let go to send; the verse-read grist through a fake Postern
// (tests/support/fake-postern.ts) that opens its audio attachment; the answer marked in the verse; the walk through the
// marked words. The recorder is a fake (tests/support/fake-recorder.ts); the press is user-event pointer input.
import '@testing-library/react/dont-cleanup-after-each';
import { render, screen, cleanup, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, expect, vi } from 'vitest';
import { loadFeature, describeFeature } from '@amiceli/vitest-cucumber';
import { readFileSync } from 'node:fs';
import { App } from '../../src/App';
import { DEVICE_KEY_STORAGE_KEY } from '../../src/config';
import { type Chapter } from '../../src/data/chapter';
import { db } from '../../src/data/db';
import { getMissTally, getVerseReading, setReaderView, setWeave } from '../../src/data/repositories';
import { clearBus } from '../../src/events/bus';
import { tutorTimings } from '../../src/services/tutor';
import { stubChapterFetch } from '../../tests/support/chapter-fetch';
import { findButton, queryButton } from '../../tests/support/find-button';
import { ENGLISH_VOICE, GREEK_VOICE, stubSpeech, type FakeSynth } from '../../tests/support/fake-speech';
import { FakeRecorder, stubRecorder } from '../../tests/support/fake-recorder';
import { GREEK_READING_ANSWER, INCOMPLETE_ANSWER, makeFakePostern, PARTIAL_ANSWER, PARTIAL_FURTHER_ANSWER, POSTERN_ORIGIN, READING_ANSWER, WELL_READ_ANSWER, type FakePostern } from '../../tests/support/fake-postern';
import { normalWord, wordsOfText } from '../../src/services/reading';
import { seedHisWords } from '../../tests/support/his-words';
import { asSpoken } from '../../tests/support/lone-word';
import { closeDatabase } from './close-database';

const chapter = JSON.parse(readFileSync('public/data/rom/8.json', 'utf8')) as Chapter;
const verse28 = chapter.verses.find((v) => v.n === 28);
if (!verse28) throw new Error('no verse 28');
const ENGLISH_28 = verse28.e.map((c) => c.t.trim()).join(' ');
const GREEK_28 = verse28.g.map((w) => w.t).join(' ');

/** A reading that marks the second 'who' of 8:28 (word 16 of the English), not the first (word 13). */
const SECOND_WHO_ANSWER = {
  verdict: 'some-to-fix',
  focus_words: [{ word: 'who', index: 16, chunks: ['who'], tip: 'Say it as in who are called.' }],
  note: 'Nearly there: one word to say again.',
};

/** A word whose tip spells the sound in capitals and gives no `say` (mw-5r3p30.140): the speaker must say the tip's respelling. */
const LEVITES_ANSWER = {
  verdict: 'some-to-fix',
  focus_words: [
    { word: 'together', index: 7, chunks: ['to', 'geth', 'er'], tip: 'Stress the second part: say it as tuh-GETH-er.' },
    READING_ANSWER.focus_words[1],
  ],
  note: 'Nearly there: two words to say again.',
};

/** The same, but the tip names the wrong sound first: 'Not TOG-ether; say tuh-GETH-er.' (mw-5r3p30.166): the speaker must skip the run after 'Not'. */
const NOT_FIRST_ANSWER = {
  ...LEVITES_ANSWER,
  focus_words: [
    { word: 'together', index: 7, chunks: ['to', 'geth', 'er'], tip: 'Not TOG-ether; say tuh-GETH-er.' },
    READING_ANSWER.focus_words[1],
  ],
};

/** The grind's model once escaped quotes inside a string the JSON already escapes: the note and tip arrive with backslash-quote (mw-5r3p30.110). */
const ESCAPED_ANSWER = {
  verdict: 'some-to-fix',
  focus_words: [{ word: 'who', index: 16, chunks: ['who'], tip: 'Say it as in \\"who\\" are called.' }],
  note: 'It sounded like \\"laff\\" ... \\"to us\\".',
};

/** A partial reading that stopped before a word of three chunks: the Next word box shows the word and its chunks. */
const PARTIAL_TOGETHER_ANSWER = {
  verdict: 'partial',
  focus_words: [],
  note: 'Good start: I heard "and we know that all things work", then you stopped.',
  reached: 6,
  next_word: { word: 'together', index: 7, chunks: ['to', 'geth', 'er'], tip: 'Stress the second part: tuh-GETH-er.' },
};

afterAll(async () => {
  cleanup();
  vi.unstubAllGlobals();
  await closeDatabase();
});

const user = userEvent.setup();
const PHONE_KEY = '00'.repeat(31) + '02';
const AT = { clientX: 100, clientY: 700 };
const AWAY = { clientX: 100, clientY: 500 };
let fake: FakePostern;
let synth: FakeSynth;

interface Options {
  reply?: 'reading' | 'well-read' | 'incomplete' | 'partial' | 'held' | 'second-who' | 'escaped' | 'tip-respelling' | 'tip-not-first' | 'partial-together';
  view?: 'english' | 'greek';
  denied?: boolean;
  down?: boolean;
  weave?: 'off' | 'solid';
  /** the grist's POST: the first one is held until the scenario lets it go, after the door gave up on it ('late'), or taken while no reply reaches the phone until `dead` is cleared ('dead') */
  send?: 'late' | 'dead';
}

/** the door's time for a call, and how long no call may succeed, as a scenario shortens them (mw-5r3p30.302): restored by open() */
const TIMINGS = { ...tutorTimings };
/** a 'dead' link: the backend takes every send, and its reply never comes back while this is true */
let dead = false;
const DOOR_MS = 2000;
/** the 'late' scenario's door: its sign-in calls run under it too, and one given up on fails the whole send, so a slow host is given more room than the 'dead' one */
const LATE_DOOR_MS = 5000;
/** a 'late' link: the first send is held (the door's abort of it is how it is seen to give up) until the scenario lets it land */
let late: { gaveUp: Promise<void>; land: () => void } | undefined;
/** Every send the fake Postern took, so a step can wait for the late one to land instead of for a time. */
const sendsMade = new Set<Promise<unknown>>();
const trackSend = (send: Promise<Response>): Promise<Response> => {
  sendsMade.add(send);
  return send;
};
const CONTACT_MS = 3000;
/** every 'Could not reach' the reading check showed, so a scenario can say it never did */
let alerts: string[] = [];
let watching: MutationObserver | undefined;

async function open({ reply = 'reading', view = 'english', denied = false, down = false, weave = 'off', send }: Options = {}): Promise<void> {
  cleanup();
  clearBus();
  window.localStorage.clear();
  window.localStorage.setItem(DEVICE_KEY_STORAGE_KEY, PHONE_KEY);
  window.location.hash = '';
  stubRecorder();
  FakeRecorder.denied = denied;
  Object.assign(tutorTimings, TIMINGS);
  tutorTimings.pollMs = 20;
  fake = makeFakePostern();
  sendsMade.clear();
  dead = send === 'dead';
  watching?.disconnect();
  alerts = [];
  late = undefined;
  // the door gives up on a call after DOOR_MS here (30 s on the phone; room for a loaded host's sign-in), and the wait after CONTACT_MS with no call succeeding (90 s)
  if (send === 'dead') {
    tutorTimings.doorTimeoutMs = DOOR_MS;
    tutorTimings.contactLostMs = CONTACT_MS;
  }
  // 'late' keeps the phone's own 90 s before contact counts as lost: that scenario is not about losing it, and a slow host outruns a short window
  if (send === 'late') tutorTimings.doorTimeoutMs = LATE_DOOR_MS;
  // the first send is taken only after the door gave up on it, as the Tester's stalled link did 35 s after a 30 s door: the scenario lets it land, not a clock
  let holdNext = send === 'late';
  const heldSend = (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    holdNext = false;
    let land = (): void => undefined;
    const landed = new Promise<void>((resolve) => (land = resolve));
    const gaveUp = new Promise<void>((resolve) => init?.signal?.addEventListener('abort', () => resolve(), { once: true }));
    late = { gaveUp, land };
    return landed.then(() => fake.fetch(input, init));
  };
  if (reply !== 'held') fake.autoReply = { status: 'answered', answer: reply === 'reading' ? READING_ANSWER : reply === 'second-who' ? SECOND_WHO_ANSWER : reply === 'escaped' ? ESCAPED_ANSWER : reply === 'tip-respelling' ? LEVITES_ANSWER : reply === 'tip-not-first' ? NOT_FIRST_ANSWER : reply === 'incomplete' ? INCOMPLETE_ANSWER : reply === 'partial' ? PARTIAL_ANSWER : reply === 'partial-together' ? PARTIAL_TOGETHER_ANSWER : WELL_READ_ANSWER };
  fake.greekReply = { status: 'answered', answer: GREEK_READING_ANSWER };
  fake.down = down;
  synth = stubSpeech([GREEK_VOICE, ENGLISH_VOICE]);
  stubChapterFetch();
  const chapterFetch = globalThis.fetch;
  const sending = (input: RequestInfo | URL, init?: RequestInit) => String(input).endsWith('/api/messages') && (init?.method ?? 'GET').toUpperCase() === 'POST';
  vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) =>
    !String(input).startsWith(POSTERN_ORIGIN)
      ? chapterFetch(input, init)
      : dead && sending(input, init)
        ? fake.fetch(input, init).then(() => new Promise<Response>(() => undefined))
        : sending(input, init)
          ? trackSend(holdNext ? heldSend(input, init) : fake.fetch(input, init))
          : fake.fetch(input, init),
  );
  await db.open();
  await Promise.all([db.words.clear(), db.meta.clear(), db.settings.clear(), db.readings.clear(), db.readingHistory.clear(), db.missTally.clear()]);
  await setReaderView(view);
  await setWeave(weave);
  await seedHisWords();
  render(<App />);
  await waitFor(() => expect(document.querySelectorAll('[data-verse]').length).toBeGreaterThan(0));
  await waitFor(async () => expect(await db.words.count()).toBeGreaterThan(0));
  if (weave !== 'off') await waitFor(() => expect(document.querySelectorAll('[data-reader] [data-woven]').length).toBeGreaterThan(0));
}

async function selectVerse28(): Promise<void> {
  const number = await findButton('Verse 28');
  if (number.getAttribute('aria-pressed') !== 'true') await user.click(number);
  const view = await screen.findByRole('region', { name: 'Verse view' });
  await user.click(await findButton('Read it aloud', view));
  await waitFor(() => panel());
}

/**
 * Closes the Verse view and taps the Reader's Greek / English switch, then waits for it to read pressed. On the full app a role query for a
 * button costs about 2 s (it computes the accessible name of every button in the chapter, a button to a word), so each button is looked up
 * inside the one small region or group that holds it (mw-5r3p30.554); the checks are the same.
 */
async function backToReaderAndSwitchTo(name: 'Greek' | 'English'): Promise<void> {
  const verseView = screen.getByRole('region', { name: 'Verse view' });
  await user.click(within(verseView).getByRole('button', { name: '‹ Reader' }));
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Verse view' })).toBeNull());
  const choice = () => within(screen.getByRole('group', { name: 'Language' })).getByRole('button', { name, exact: true });
  await user.click(choice());
  await waitFor(() => expect(choice()).toHaveAttribute('aria-pressed', 'true'));
}

/**
 * The reading check's box, found by its label: nearly every wait here looks inside it, and a role query on `screen` computes the style of the page behind it
 * on each look (~1 s a look with style reads at 50 ms), so the wait was what starved the app's own timers and the answer (mw-fi2wq9i.44).
 */
const panel = (): HTMLElement => {
  const found = document.querySelector<HTMLElement>('section[aria-label="Reading check"]');
  if (!found) throw new Error('no region named Reading check');
  return found;
};
/** A marked word of the result or the walk: the verse above them (the sheet's own text) has tappable words of the same names. */
const markedWord = async (name: string) =>
  (await within(panel()).findAllByRole('button', { name, exact: true })).filter((b) => !b.closest('[data-sheet-verse]'))[0];
/**
 * The Verse view's one hold bar, while it is the Read it aloud one. Found by its label: a role query on `screen` names every word button of the Reader behind
 * (~900 style reads a look), and on a loaded host the step that holds the bar outran 40 s (mw-fi2wq9i.41; tests/unit/step-reading-check-queries.test.ts).
 */
const readButton = (): HTMLElement => {
  const bar = queryButton('Hold to read verse 28');
  if (!bar) throw new Error('no button named Hold to read verse 28');
  return bar;
};

/** Presses a button and lets go; the clip says it lasted `ms` (the app's 500 ms rule reads that). */
async function holdAndLetGo(el: HTMLElement, ms: number): Promise<void> {
  FakeRecorder.durationMs = ms;
  await user.pointer([
    { keys: '[MouseLeft>]', target: el, coords: AT },
    { keys: '[/MouseLeft]', target: el, coords: AT },
  ]);
}

const received = () => {
  expect(fake.received).toHaveLength(1);
  return fake.received[0];
};

const marked = () => Array.from(panel().querySelectorAll<HTMLElement>('[data-fix]'));
/** The Next word box of a partial reading, once it is drawn. */
const nextWordBlock = () =>
  waitFor(() => {
    const found = panel().querySelector<HTMLElement>('[data-next-word]');
    expect(found).not.toBeNull();
    return found as HTMLElement;
  });
const markedShow = async () => {
  await waitFor(() => expect(marked().map((m) => m.textContent)).toEqual(['together', 'purpose']));
};
const greekMarkedSteps = async () => {
  await waitFor(() => expect(marked().map((m) => m.textContent)).toEqual(['συνεργεῖ', 'πρόθεσιν']));
};
const noGrist = async () => {
  // a send puts the bar to Waiting (disabled) in the handler that starts it, so a bar that is up again with the mill still unasked is a reading that was not sent
  await waitFor(() => expect(readButton()).toBeEnabled());
  expect(fake.received).toHaveLength(0);
};
const says = (text: string) => async () => {
  await waitFor(() => expect(panel()).toHaveTextContent(text));
};
const walk = () => within(panel()).getByRole('group', { name: 'Read these again' });

/** The speaker beside a marked word (named for the word it is beside), tapped. */
const tapSpeakerBeside = async (_: unknown, word: string) => {
  const button = marked().find((m) => m.textContent === word);
  expect(button, `a marked word ${word}`).toBeDefined();
  await user.click(within(panel()).getByRole('button', { name: `Hear ${word}`, exact: true }));
};
/** The last thing the engine was asked to say is exactly `text`, in `lang`; neither the tip nor the note was spoken. */
const saysOnly = (lang: string) => (_: unknown, text: string) => {
  // the verdict read before the tap was cut off by it: what is asked of the engine since its last cancel is the word alone
  expect(synth.since.map((u) => u.text)).toEqual([lang.startsWith('el') ? asSpoken(text) : text]);
  expect(synth.since[0].lang).toBe(lang);
};

/** The Greek words that stand for the English chunk `english` of 8:28. */
const greekOfChunk = (english: string): string[] => {
  const chunk = verse28?.e.find((c) => c.t.trim() === english);
  if (!chunk) throw new Error(`no chunk ${english}`);
  return chunk.g.map((i) => verse28?.g[i]?.t ?? '');
};

const feature = await loadFeature('features/reading-check.feature');

describeFeature(feature, ({ Scenario }) => {
  const given = 'Lampas is opened on Romans 8 in English with a reading check behind a fake Postern';
  const greekGiven = 'Lampas is opened on Romans 8 in Greek with a reading check behind a fake Postern';
  const holdRead = 'he holds the bar for 2 seconds and lets go';
  const millOne = 'the mill received one grist for the lampas app, kind verse-read';
  const millOneSteps = async () => {
    await waitFor(() => expect(fake.received).toHaveLength(1));
    expect(fake.received[0].grist).toMatchObject({ app: 'lampas', kind: 'verse-read', v: '1' });
  };
  const verseMarked = 'the verse in the reading check shows {string} and {string} marked to fix';
  const verseMarkedSteps = async () => markedShow();

  Scenario("Holding the bar on 8:28 and releasing sends a verse-read grist with the verse's English and one audio attachment", ({ Given, And, When, Then }) => {
    Given(given, () => open());
    And('he opens the reading check of verse 28', selectVerse28);
    When(holdRead, async () => holdAndLetGo(readButton(), 2000));
    Then(millOne, millOneSteps);
    And('its input carries the reference {string}, the English of verse 28 as target_text, and the language {string}', (_, reference: string, lang: string) => {
      expect(received().input).toMatchObject({ reference, target_text: ENGLISH_28, lang });
      // mw-1vuvq6.2: the reading is sent where his words and grammar stand, as the talk is
      expect(received().input).toHaveProperty('learner', expect.any(String));
      expect(received().input).toHaveProperty('learner_grammar');
      // mw-5r3p30.242: and the Greek pronunciation the app speaks, so a tip on a sound is in it
      expect(received().input).toHaveProperty('pronunciation', 'modern');
    });
    And('the grist carries one audio attachment of type {string}', (_, mime: string) => {
      const { attachments } = received();
      expect(attachments).toHaveLength(1);
      expect(attachments[0].mime).toBe(mime);
    });
    And('the fake Postern was sent that recording', () => {
      expect(fake.blobs).toHaveLength(1);
      expect(received().attachments[0]).toMatchObject(fake.blobs[0]);
      expect(FakeRecorder.last().started && FakeRecorder.last().stopped).toBe(true);
    });
  });

  Scenario('The answer marks the focus words in the verse and a tap shows their chunks', ({ Given, And, When, Then }) => {
    Given(given, () => open());
    And('he opens the reading check of verse 28', selectVerse28);
    When(holdRead, async () => holdAndLetGo(readButton(), 2000));
    Then(verseMarked, verseMarkedSteps);
    And('the other words of the verse are not marked', () => {
      expect(panel().querySelector('[data-reading-verse]')).toHaveTextContent(ENGLISH_28);
      expect(marked()).toHaveLength(2);
    });
    When('he taps the marked word {string}', async (_, word: string) => {
      await user.click(await markedWord(word));
    });
    Then('its chunks show as {string} with a speaker to hear it', (_, chunks: string) => {
      const detail = panel().querySelector<HTMLElement>('[data-fix-detail]');
      expect(detail).not.toBeNull();
      expect(detail?.querySelector('[data-chunks]')).toHaveTextContent(chunks);
      expect(within(detail as HTMLElement).getByRole('button', { name: 'Hear it' })).toBeInTheDocument();
    });
  });

  Scenario('A note and a tip that arrive with backslash-quote show plain quote marks', ({ Given, And, When, Then }) => {
    Given('Lampas is opened on Romans 8 in English with a reading check whose note and tip carry backslash-quote', () => open({ reply: 'escaped' }));
    And('he opens the reading check of verse 28', selectVerse28);
    When(holdRead, async () => holdAndLetGo(readButton(), 2000));
    Then('the note shows plain quote marks and no backslash', async () => {
      await waitFor(() => expect(panel()).toHaveTextContent('It sounded like "laff" ... "to us".'));
      expect(panel().textContent).not.toContain('\\');
    });
    When('he taps the marked word "who"', async () => {
      await user.click(marked()[0]);
    });
    Then('the tip shows plain quote marks and no backslash', () => {
      const detail = panel().querySelector('[data-fix-detail]');
      expect(detail).toHaveTextContent('Say it as in "who" are called.');
      expect(detail?.textContent).not.toContain('\\');
    });
  });

  Scenario('Each flagged word has a speaker right beside it that says only how the word should sound', ({ Given, And, When, Then }) => {
    Given(given, () => open());
    And('he opens the reading check of verse 28', selectVerse28);
    And(holdRead, async () => holdAndLetGo(readButton(), 2000));
    And(verseMarked, verseMarkedSteps);
    Then('each marked word has a speaker right beside it', () => {
      for (const word of marked()) {
        const beside = word.nextElementSibling;
        expect(beside).toBeInstanceOf(HTMLButtonElement);
        expect(beside).toHaveAccessibleName(`Hear ${word.textContent}`);
      }
    });
    When('he taps the speaker beside {string}', tapSpeakerBeside);
    Then('the phone says only {string}, the respelling the answer gave, in the English voice', saysOnly('en-US'));
    When('he then taps the speaker beside {string}', tapSpeakerBeside);
    Then('the phone says only {string}, the word itself, in the English voice', saysOnly('en-US'));
  });

  Scenario("A flagged word whose tip spells the sound in capitals is spoken as the tip spells it, without a say", ({ Given, And, When, Then }) => {
    Given('Lampas is opened on Romans 8 in English with a reading check whose tip spells the sound and gives no say', () => open({ reply: 'tip-respelling' }));
    And('he opens the reading check of verse 28', selectVerse28);
    And(holdRead, async () => holdAndLetGo(readButton(), 2000));
    And(verseMarked, verseMarkedSteps);
    When('he taps the speaker beside {string}', tapSpeakerBeside);
    Then('the phone says only {string}, the respelling its tip spelled in capitals, in the English voice', saysOnly('en-US'));
  });

  Scenario("A tip that names the wrong sound first is spoken as the right one", ({ Given, And, When, Then }) => {
    Given('Lampas is opened on Romans 8 in English with a reading check whose tip says "Not TOG-ether; say tuh-GETH-er." and gives no say', () => open({ reply: 'tip-not-first' }));
    And('he opens the reading check of verse 28', selectVerse28);
    And(holdRead, async () => holdAndLetGo(readButton(), 2000));
    And(verseMarked, verseMarkedSteps);
    When('he taps the speaker beside {string}', tapSpeakerBeside);
    Then('the phone says only {string}, the right respelling and not the wrong one the tip names first, in the English voice', saysOnly('en-US'));
  });

  Scenario("A flagged Greek word's speaker says the Greek word in the Greek voice", ({ Given, And, When, Then }) => {
    Given(greekGiven, () => open({ view: 'greek' }));
    And('he opens the reading check of verse 28', selectVerse28);
    And(holdRead, async () => holdAndLetGo(readButton(), 2000));
    And(verseMarked, greekMarkedSteps);
    When('he taps the speaker beside {string}', tapSpeakerBeside);
    Then('the phone says only {string}, the Greek word itself, in the Greek voice', saysOnly('el-GR'));
  });

  Scenario('Only the instance of a word that he misread is marked, not every word spelled the same', ({ Given, And, When, Then }) => {
    Given('Lampas is opened on Romans 8 in English with a reading check whose answer marks the second "who"', () => open({ reply: 'second-who' }));
    And('he opens the reading check of verse 28', selectVerse28);
    When(holdRead, async () => holdAndLetGo(readButton(), 2000));
    Then('one word is marked to fix, the "who" of "who are called"', async () => {
      await waitFor(() => expect(marked()).toHaveLength(1));
      const button = marked()[0];
      expect(button).toHaveTextContent('who');
      const before = document.createRange();
      before.setStart(panel().querySelector('[data-reading-verse]') as HTMLElement, 0);
      before.setEndBefore(button);
      expect(before.toString()).toContain('those who love Him, ');
      expect(panel().querySelector('[data-reading-verse]')).toHaveTextContent(ENGLISH_28);
    });
    When('he taps the marked word "who"', async () => {
      await user.click(marked()[0]);
    });
    Then('its chunks show as "who" with a speaker to hear it', () => {
      expect(panel().querySelector('[data-fix-detail] [data-chunks]')).toHaveTextContent('who');
    });
  });

  Scenario('Read these again walks the marked words and then the whole verse', ({ Given, And, When, Then }) => {
    Given(given, () => open());
    And('he opens the reading check of verse 28', selectVerse28);
    And(holdRead, async () => holdAndLetGo(readButton(), 2000));
    When('he taps {string}', async (_, name: string) => {
      await user.click(await markedWord(name));
    });
    Then('the walk shows the word {string} as word 1 of 2 in chunks {string}', async (_, word: string, chunks: string) => {
      await waitFor(() => expect(walk()).toHaveTextContent('Word 1 of 2'));
      expect(walk().querySelector('[data-walk-word]')).toHaveTextContent(word);
      expect(walk().querySelector('[data-chunks]')).toHaveTextContent(chunks);
    });
    When('he taps {string} again', async (_, name: string) => {
      await user.click(within(walk()).getByRole('button', { name, exact: true }));
    });
    Then('the walk shows the word {string} as word 2 of 2 in chunks {string}', async (_, word: string, chunks: string) => {
      await waitFor(() => expect(walk()).toHaveTextContent('Word 2 of 2'));
      expect(walk().querySelector('[data-walk-word]')).toHaveTextContent(word);
      expect(walk().querySelector('[data-chunks]')).toHaveTextContent(chunks);
    });
    When('he goes on with {string}', async (_, name: string) => {
      await user.click(within(walk()).getByRole('button', { name, exact: true }));
    });
    Then('the walk shows the whole verse with the bar {string}', async (_, name: string) => {
      await waitFor(() => expect(walk()).toHaveTextContent(ENGLISH_28));
      expect(await findButton(name)).toBeInTheDocument();
      expect(document.querySelectorAll('.lp-bar')).toHaveLength(1);
    });
    When('he holds the bar {string} for 2 seconds and lets go', async (_, name: string) => {
      await holdAndLetGo(await findButton(name), 2000);
    });
    Then('the mill received {int} grists for the lampas app, kind verse-read', async (_, count: number) => {
      await waitFor(() => expect(fake.received).toHaveLength(count));
      for (const got of fake.received) expect(got.grist).toMatchObject({ app: 'lampas', kind: 'verse-read' });
      expect(fake.received[1].input).toMatchObject({ target_text: ENGLISH_28 });
    });
  });

  Scenario('A reading with nothing to fix says it is well read', ({ Given, And, When, Then }) => {
    Given('Lampas is opened on Romans 8 in English with a reading check that finds nothing to fix', () => open({ reply: 'well-read' }));
    And('he opens the reading check of verse 28', selectVerse28);
    When(holdRead, async () => holdAndLetGo(readButton(), 2000));
    Then('the reading check says {string}', (_, text: string) => says(text)());
    And('there is no Read these again button', () => {
      expect(within(panel()).queryByRole('button', { name: 'Read these again' })).toBeNull();
      expect(marked()).toHaveLength(0);
    });
  });

  Scenario('A reading that covers only part of the verse is headed Read the whole verse, not Well read', ({ Given, And, When, Then }) => {
    Given('Lampas is opened on Romans 8 in English with a reading check that heard only part of the verse', () => open({ reply: 'incomplete' }));
    And('he opens the reading check of verse 28', selectVerse28);
    When(holdRead, async () => holdAndLetGo(readButton(), 2000));
    Then('the reading check says {string}', (_, text: string) => says(text)());
    And('the reading check says {string}', (_, text: string) => says(text)());
    And('the reading check does not say {string}', async (_, text: string) => {
      // the lines above are the result drawn whole: what it does not say is not on its way
      expect(panel()).not.toHaveTextContent(text);
    });
    And('there is no Read these again button', () => {
      expect(within(panel()).queryByRole('button', { name: 'Read these again' })).toBeNull();
      expect(marked()).toHaveLength(0);
    });
  });

  Scenario('A partial reading is graded as far as he went and offers the next word', ({ Given, And, When, Then }) => {
    Given('Lampas is opened on Romans 8 in English with a reading check that heard the first words of the verse', () => open({ reply: 'partial' }));
    And('he opens the reading check of verse 28', selectVerse28);
    When(holdRead, async () => holdAndLetGo(readButton(), 2000));
    Then('the reading check says {string}', (_, text: string) => says(text)());
    And('the reading check says {string}', (_, text: string) => says(text)());
    And('the reading check does not say {string}', async (_, text: string) => {
      // the lines above are the result drawn whole: what it does not say is not on its way
      expect(panel()).not.toHaveTextContent(text);
    });
    And('the marked words are {string}', async (_, names: string) => {
      await waitFor(() => expect(marked().map((m) => m.textContent)).toEqual(names.split(', ')));
    });
    And('the Next word shows {string} once, with no chunks under it, with its tip and a speaker', async (_, word: string) => {
      const block = await nextWordBlock();
      // the word is drawn once: one big line, no line of chunks repeating it (mw-neuq78.13)
      const lines = [...block.querySelectorAll('p')].filter((p) => p.textContent === word);
      expect(lines).toHaveLength(1);
      expect(block.querySelector('[data-chunks]')).toBeNull();
      expect(block).toHaveTextContent('It rhymes with jerk');
      expect(within(block).getByRole('button', { name: 'Hear it' })).toBeInTheDocument();
    });
  });

  Scenario('The word he stopped at is marked in the verse and a tap on it brings the Next word box into view', ({ Given, And, When, Then }) => {
    Given('Lampas is opened on Romans 8 in English with a reading check that heard the first words of the verse', () => open({ reply: 'partial' }));
    And('he opens the reading check of verse 28', selectVerse28);
    When(holdRead, async () => holdAndLetGo(readButton(), 2000));
    Then('the verse marks {string} as the word he stopped at', async (_, word: string) => {
      const stopped = await waitFor(() => {
        const found = panel().querySelector<HTMLElement>('[data-reading-verse] [data-stopped]');
        expect(found).not.toBeNull();
        return found as HTMLElement;
      });
      expect(stopped).toHaveTextContent(word);
      // it is a button like a word to fix, and it is the only one: 'know' was read and 'work' is where he stopped
      expect(stopped.tagName).toBe('BUTTON');
    });
    And('the words after it are still set in the muted colour', () => {
      const unread = panel().querySelectorAll('[data-reading-verse] [data-unread]');
      expect(unread.length).toBeGreaterThan(0);
      // the stopped word ('work') is the first unread one and carries the mark; the words after it follow, plain and grey
      expect(unread[0]).toContainElement(panel().querySelector<HTMLElement>('[data-stopped]'));
      expect(unread[1]).toHaveTextContent('together');
      expect(unread[1].querySelector('button')).toBeNull();
    });
    When('he taps the word he stopped at', async () => {
      await user.click(panel().querySelector<HTMLElement>('[data-reading-verse] [data-stopped]') as HTMLElement);
    });
    Then('the Next word box is brought into view', async () => {
      const block = await nextWordBlock();
      // jsdom has no layout, so the proof of the move is where focus went: the box takes it quietly, and the scroll follows it (tests/e2e holds the layout)
      await waitFor(() => expect(document.activeElement).toBe(block));
    });
  });

  Scenario('A Next word of more than one chunk shows the word and its chunks', ({ Given, And, When, Then }) => {
    Given('Lampas is opened on Romans 8 in English with a reading check that stopped before "together"', () => open({ reply: 'partial-together' }));
    And('he opens the reading check of verse 28', selectVerse28);
    When(holdRead, async () => holdAndLetGo(readButton(), 2000));
    Then('the reading check says {string}', (_, text: string) => says(text)());
    And('the Next word shows {string} and its chunks {string} with its tip and a speaker', async (_, word: string, chunks: string) => {
      const block = await nextWordBlock();
      expect([...block.querySelectorAll('p')].some((p) => p.textContent === word)).toBe(true);
      expect(block.querySelector('[data-chunks]')).toHaveTextContent(chunks);
      expect(block).toHaveTextContent('Stress the second part');
      expect(within(block).getByRole('button', { name: 'Hear it' })).toBeInTheDocument();
    });
  });

  Scenario('Reading further than last time says so', ({ Given, And, When, Then }) => {
    Given('Lampas is opened on Romans 8 in English with a reading check that heard the first words of the verse', () => open({ reply: 'partial' }));
    And('he opens the reading check of verse 28', selectVerse28);
    And(holdRead, async () => holdAndLetGo(readButton(), 2000));
    And('the reading check shows {string}', (_, text: string) => says(text)());
    When('he reads again and the mill hears two words more', async () => {
      fake.autoReply = { status: 'answered', answer: PARTIAL_FURTHER_ANSWER };
      await holdAndLetGo(readButton(), 2000);
    });
    Then('the reading check says {string}', (_, text: string) => says(text)());
    And('the reading check says {string}', (_, text: string) => says(text)());
  });

  Scenario('A reading with words to fix is headed Words to fix', ({ Given, And, When, Then }) => {
    Given(given, () => open());
    And('he opens the reading check of verse 28', selectVerse28);
    When(holdRead, async () => holdAndLetGo(readButton(), 2000));
    Then('the reading check says {string}', (_, text: string) => says(text)());
    And('the reading check does not say {string}', async (_, text: string) => {
      // the lines above are the result drawn whole: what it does not say is not on its way
      expect(panel()).not.toHaveTextContent(text);
    });
  });

  Scenario('A hold under about one second sends nothing and says Hold the bar for the whole verse', ({ Given, And, When, Then }) => {
    Given(given, () => open());
    And('he opens the reading check of verse 28', selectVerse28);
    When('he holds the bar for 800 milliseconds and lets go', async () => holdAndLetGo(readButton(), 800));
    Then('the reading check says {string}', (_, text: string) => says(text)());
    And('the mill received no grist', noGrist);
  });

  Scenario('A press under 500 ms sends nothing and says Hold while you read', ({ Given, And, When, Then }) => {
    Given(given, () => open());
    And('he opens the reading check of verse 28', selectVerse28);
    When('he presses the bar for a fifth of a second and lets go', async () => holdAndLetGo(readButton(), 200));
    Then('the reading check says {string}', (_, text: string) => says(text)());
    And('the mill received no grist', noGrist);
  });

  Scenario('Sliding off the bar drops the reading', ({ Given, And, When, Then }) => {
    Given(given, () => open());
    And('he opens the reading check of verse 28', selectVerse28);
    When('he holds the bar and slides off the button', async () => {
      FakeRecorder.durationMs = 2000;
      await user.pointer([
        { keys: '[MouseLeft>]', target: readButton(), coords: AT },
        { target: readButton(), coords: AWAY },
        { keys: '[/MouseLeft]', target: readButton(), coords: AWAY },
      ]);
    });
    Then('the reading check says {string}', (_, text: string) => says(text)());
    And('the mill received no grist', async () => {
      await noGrist();
      expect(FakeRecorder.last().cancelled).toBe(true);
    });
  });

  Scenario('While the mill has not answered the box says Waiting with the seconds', ({ Given, And, When, Then }) => {
    Given('Lampas is opened on Romans 8 in English with a reading check behind a fake Postern that holds its answers', () => open({ reply: 'held' }));
    And('he opens the reading check of verse 28', selectVerse28);
    When(holdRead, async () => holdAndLetGo(readButton(), 2000));
    Then('the reading check says it is waiting, with seconds', async () => {
      await waitFor(() => expect(panel()).toHaveTextContent(/Waiting for the tutor… \d+ s/));
    });
    And('the bar cannot be held while it waits', () => expect(readButton()).toBeDisabled());
    When('the mill answers', async () => {
      await waitFor(() => expect(fake.received).toHaveLength(1));
      await fake.answer({ status: 'answered', answer: READING_ANSWER });
    });
    Then(verseMarked, verseMarkedSteps);
  });

  Scenario('A microphone that is turned off says so', ({ Given, And, When, Then }) => {
    Given('Lampas is opened on Romans 8 in English with a reading check and the microphone turned off', () => open({ denied: true }));
    And('he opens the reading check of verse 28', selectVerse28);
    When(holdRead, async () => holdAndLetGo(readButton(), 2000));
    Then('the reading check says {string}', (_, text: string) => says(text)());
    And('the mill received no grist', noGrist);
  });

  Scenario('A backend that cannot be reached shows Could not reach with Retry, and Retry sends the same recording', ({ Given, And, When, Then }) => {
    Given('Lampas is opened on Romans 8 in English with a reading check behind a fake Postern that cannot be reached', () => open({ down: true }));
    And('he opens the reading check of verse 28', selectVerse28);
    When(holdRead, async () => holdAndLetGo(readButton(), 2000));
    Then('the reading check says {string} with a Retry button', async (_, title: string) => {
      await waitFor(() => expect(within(panel()).getByRole('alert')).toHaveTextContent(title));
      expect(within(panel()).getByRole('button', { name: 'Retry', exact: true })).toBeInTheDocument();
    });
    When('the backend comes back and he taps Retry', async () => {
      fake.down = false;
      await user.click(within(panel()).getByRole('button', { name: 'Retry', exact: true }));
    });
    Then(verseMarked, verseMarkedSteps);
  });

  /** notes every alert the reading check shows while the reading goes */
  const watchAlerts = (): void => {
    watching = new MutationObserver(() => {
      for (const alert of document.querySelectorAll('[role="alert"]')) if (alert.textContent) alerts.push(alert.textContent);
    });
    watching.observe(document.body, { subtree: true, childList: true, characterData: true });
  };
  const millOnce = async () => {
    await waitFor(() => expect(fake.received).toHaveLength(1));
    expect(fake.received[0].grist).toMatchObject({ app: 'lampas', kind: 'verse-read' });
  };

  Scenario("A reading whose send is taken late, past the door's time for a call, is answered and not failed, and the mill has it once", ({ Given, And, When, Then }) => {
    Given('Lampas is opened on Romans 8 in English with a reading check behind a fake Postern that takes the send only after the door has given up on it', () => open({ send: 'late' }));
    And('he opens the reading check of verse 28', selectVerse28);
    When(holdRead, async () => {
      watchAlerts();
      await holdAndLetGo(readButton(), 2000);
    });
    Then(verseMarked, async () => {
      // the door's own time is waited out before the answer's wait begins, so it is not taken out of it
      await waitFor(() => expect(late).toBeDefined());
      await late?.gaveUp;
      await verseMarkedSteps();
    });
    And('the late send has landed and the mill received the reading once', async () => {
      // the phone sent the same bytes again after the door gave up; the first send, landing late, is the same record
      // the held send has not reached the fake yet, so this one is the phone's second
      await waitFor(() => expect(fake.calls).toContain('POST /api/messages'));
      late?.land();
      await Promise.allSettled([...sendsMade]);
      expect(fake.calls.filter((c) => c === 'POST /api/messages').length).toBeGreaterThanOrEqual(2);
      await millOnce();
    });
    And('the reading check never said {string}', (_, text: string) => {
      expect(alerts.filter((a) => a.includes(text))).toEqual([]);
    });
  });

  Scenario('A reading taken by a backend whose replies stop coming fails with Retry, and Retry finds that reading instead of sending a second', ({ Given, And, When, Then }) => {
    Given('Lampas is opened on Romans 8 in English with a reading check behind a fake Postern that takes the send but whose replies never reach the phone', () => open({ send: 'dead' }));
    And('he opens the reading check of verse 28', selectVerse28);
    When(holdRead, async () => holdAndLetGo(readButton(), 2000));
    Then('the reading check says {string} with a Retry button', async (_, title: string) => {
      await waitFor(() => expect(within(panel()).getByRole('alert')).toHaveTextContent(title));
      expect(within(panel()).getByRole('button', { name: 'Retry', exact: true })).toBeInTheDocument();
      expect(fake.received).toHaveLength(1);
    });
    When('the link comes back and he taps Retry', async () => {
      dead = false;
      await user.click(within(panel()).getByRole('button', { name: 'Retry', exact: true }));
    });
    Then(verseMarked, verseMarkedSteps);
    And('the mill received the reading once', millOnce);
  });

  Scenario('A reading that fails does not leave the reading before it on show as its result', ({ Given, And, When, Then }) => {
    Given(given, () => open());
    And('he opens the reading check of verse 28', selectVerse28);
    And(holdRead, async () => holdAndLetGo(readButton(), 2000));
    And(verseMarked, verseMarkedSteps);
    When('the backend goes away and he reads verse 28 again', async () => {
      fake.down = true;
      await holdAndLetGo(readButton(), 2000);
    });
    Then('the reading check says {string} with a Retry button', async (_, title: string) => {
      await waitFor(() => expect(within(panel()).getByRole('alert')).toHaveTextContent(title));
      expect(within(panel()).getByRole('button', { name: 'Retry', exact: true })).toBeInTheDocument();
    });
    And('the reading check shows no result', () => {
      expect(panel().querySelector('[data-reading-result]')).toBeNull();
      expect(panel().querySelector('[data-reading-verse]')).toBeNull();
    });
  });

  Scenario('The result is still there after reopening', ({ Given, And, When, Then }) => {
    Given(given, () => open());
    And('he opens the reading check of verse 28', selectVerse28);
    And(holdRead, async () => holdAndLetGo(readButton(), 2000));
    And('the reading of verse 28 has arrived', async () => {
      await waitFor(async () => expect(await db.readings.count()).toBe(1));
    });
    When('he reopens Lampas and opens the reading check of verse 28', async () => {
      cleanup();
      clearBus();
      await seedHisWords();
      render(<App />);
      await waitFor(() => expect(document.querySelectorAll('[data-verse]').length).toBeGreaterThan(0));
      await selectVerse28();
    });
    Then(verseMarked, verseMarkedSteps);
    And(millOne, millOneSteps);
  });

  Scenario("Holding the bar on 8:28 in the Greek view sends a verse-read grist with the verse's Greek as target_text and lang el", ({ Given, And, When, Then }) => {
    Given(greekGiven, () => open({ view: 'greek' }));
    And('he opens the reading check of verse 28', selectVerse28);
    When(holdRead, async () => holdAndLetGo(readButton(), 2000));
    Then(millOne, millOneSteps);
    And('its input carries the reference {string}, the Greek of verse 28 as target_text, and the language {string}', (_, reference: string, lang: string) => {
      expect(received().input).toMatchObject({ reference, target_text: GREEK_28, lang });
      // mw-1vuvq6.2: the reading is sent where his words and grammar stand, as the talk is
      expect(received().input).toHaveProperty('learner', expect.any(String));
      expect(received().input).toHaveProperty('learner_grammar');
      // mw-5r3p30.242: and the Greek pronunciation the app speaks, so a tip on a sound is in it
      expect(received().input).toHaveProperty('pronunciation', 'modern');
    });
    And('the grist carries one audio attachment of type {string}', (_, mime: string) => {
      expect(received().attachments).toHaveLength(1);
      expect(received().attachments[0].mime).toBe(mime);
    });
  });

  Scenario('A Greek answer marks the Greek words and a tap shows their syllables with a Greek speaker', ({ Given, And, When, Then }) => {
    Given(greekGiven, () => open({ view: 'greek' }));
    And('he opens the reading check of verse 28', selectVerse28);
    When(holdRead, async () => holdAndLetGo(readButton(), 2000));
    Then(verseMarked, greekMarkedSteps);
    And('the other words of the Greek verse are not marked', () => {
      expect(panel().querySelector('[data-reading-verse]')).toHaveTextContent(GREEK_28);
      expect(marked()).toHaveLength(2);
    });
    When('he taps the marked word {string}', async (_, word: string) => {
      await user.click(await markedWord(word));
    });
    Then('its chunks show as {string} with a Greek speaker to hear it', (_, chunks: string) => {
      const detail = panel().querySelector<HTMLElement>('[data-fix-detail]');
      expect(detail).not.toBeNull();
      expect(detail?.querySelector('[data-chunks]')).toHaveTextContent(chunks);
      expect(detail?.querySelector('[data-chunks]')).toHaveAttribute('lang', 'el');
      expect(within(detail as HTMLElement).getByRole('button', { name: 'Hear it' })).toBeInTheDocument();
    });
    And('the speaker says the word in Greek, el-GR', async () => {
      const detail = panel().querySelector<HTMLElement>('[data-fix-detail]') as HTMLElement;
      await user.click(within(detail).getByRole('button', { name: 'Hear it' }));
      const last = synth.spoken[synth.spoken.length - 1];
      expect(last.text).toBe(asSpoken('συνεργεῖ'));
      expect(last.lang).toBe('el-GR');
    });
  });

  Scenario('Read these again works in the Greek view', ({ Given, And, When, Then }) => {
    Given(greekGiven, () => open({ view: 'greek' }));
    And('he opens the reading check of verse 28', selectVerse28);
    And(holdRead, async () => holdAndLetGo(readButton(), 2000));
    When('he taps {string}', async (_, name: string) => {
      await user.click(await markedWord(name));
    });
    Then('the walk shows the word {string} as word 1 of 2 in chunks {string}', async (_, word: string, chunks: string) => {
      await waitFor(() => expect(walk()).toHaveTextContent('Word 1 of 2'));
      expect(walk().querySelector('[data-walk-word]')).toHaveTextContent(word);
      expect(walk().querySelector('[data-chunks]')).toHaveTextContent(chunks);
    });
    When('he taps {string} again', async (_, name: string) => {
      await user.click(within(walk()).getByRole('button', { name, exact: true }));
    });
    Then('the walk shows the word {string} as word 2 of 2 in chunks {string}', async (_, word: string, chunks: string) => {
      await waitFor(() => expect(walk()).toHaveTextContent('Word 2 of 2'));
      expect(walk().querySelector('[data-walk-word]')).toHaveTextContent(word);
      expect(walk().querySelector('[data-chunks]')).toHaveTextContent(chunks);
    });
    When('he goes on with {string}', async (_, name: string) => {
      await user.click(within(walk()).getByRole('button', { name, exact: true }));
    });
    Then('the walk shows the whole Greek verse with the bar {string}', async (_, name: string) => {
      await waitFor(() => expect(walk()).toHaveTextContent(GREEK_28));
      expect(walk().querySelector('[data-walk-verse]')).toHaveAttribute('lang', 'el');
      expect(await findButton(name)).toBeInTheDocument();
    });
    When('he holds the bar {string} for 2 seconds and lets go', async (_, name: string) => {
      await holdAndLetGo(await findButton(name), 2000);
    });
    Then('the mill received {int} grists for the lampas app, kind verse-read', async (_, count: number) => {
      await waitFor(() => expect(fake.received).toHaveLength(count));
      for (const got of fake.received) expect(got.grist).toMatchObject({ app: 'lampas', kind: 'verse-read' });
    });
    And('the second grist is in Greek with lang {string}', (_, lang: string) => {
      expect(fake.received[1].input).toMatchObject({ target_text: GREEK_28, lang });
    });
  });

  Scenario('The English and Greek results of a verse are kept apart', ({ Given, And, When, Then }) => {
    Given(given, () => open());
    And('he opens the reading check of verse 28', selectVerse28);
    And(holdRead, async () => holdAndLetGo(readButton(), 2000));
    And(verseMarked, verseMarkedSteps);
    When('he closes the Verse view, switches to the Greek view and opens the reading check again', async () => {
      await backToReaderAndSwitchTo('Greek');
      await selectVerse28();
    });
    Then('the reading check has no result yet', async () => {
      // the bar of the Greek reading check is drawn; the Greek verse has no reading kept, the English one has: kept apart
      await waitFor(() => expect(readButton()).toBeEnabled());
      expect(await getVerseReading('rom.8.28', 'el')).toBeUndefined();
      expect(await getVerseReading('rom.8.28', 'en')).toBeDefined();
      expect(panel().querySelector('[data-reading-result]')).toBeNull();
    });
    When('he holds the bar again in Greek for 2 seconds and lets go', async () => holdAndLetGo(readButton(), 2000));
    Then(verseMarked, greekMarkedSteps);
    When('he closes the Verse view, switches to the English view and opens the reading check again', async () => {
      await backToReaderAndSwitchTo('English');
      await selectVerse28();
    });
    Then('the English result is still there with {string} and {string} marked to fix', verseMarkedSteps);
  });
  Scenario('With the weave on he reads the verse as shown and the mill is sent its pieces, each in its own language', ({ Given, And, When, Then }) => {
    Given('Lampas is opened on Romans 8 in English with the weave on Solid words and a reading check behind a fake Postern that holds its answers', () => open({ reply: 'held', weave: 'solid' }));
    And('he opens the reading check of verse 28', selectVerse28);
    And('the verse shows {string} and {string} in Greek', async (_, first: string, second: string) => {
      const shown = () => Array.from(document.querySelectorAll('[data-sheet-verse] [data-woven]')).map((w) => w.textContent ?? '').join(' ');
      for (const english of [first, second]) for (const greek of greekOfChunk(english)) await waitFor(() => expect(shown()).toContain(greek));
    });
    Then('the reading check says {string} above the hold bar', async (_, line: string) => {
      const said = await within(panel()).findByText(line);
      const bar = readButton();
      expect(said.compareDocumentPosition(bar) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });
    When(holdRead, async () => holdAndLetGo(readButton(), 2000));
    Then('the mill is sent the verse in pieces, {string} and {string} in Greek and the rest in English, and target_text is the pieces end to end', async (_, first: string, second: string) => {
      await waitFor(() => expect(fake.received).toHaveLength(1));
      const { segments, target_text: text, lang } = received().input as { segments: { text: string; lang: string }[]; target_text: string; lang: string };
      expect(lang).toBe('en');
      expect(text).toBe(segments.map((s) => s.text).join(' '));
      const inGreek = segments.filter((s) => s.lang === 'el').map((s) => s.text).join(' ');
      for (const english of [first, second]) for (const greek of greekOfChunk(english)) expect(inGreek).toContain(greek);
      expect(segments.filter((s) => s.lang === 'en').map((s) => s.text).join(' ')).toContain('purpose');
      expect(segments.filter((s) => s.lang === 'en').some((s) => /\p{Script=Greek}/u.test(s.text))).toBe(false);
      // the two languages alternate: neighbours of one language are one piece
      segments.forEach((s, i) => expect(s.lang).not.toBe(segments[i - 1]?.lang));
    });
    When('the mill answers that it heard the Greek of {string} and the word {string} wrong', async (_, english: string, word: string) => {
      const tokens = wordsOfText((received().input as { target_text: string }).target_text);
      const at = (token: string) => {
        const index = tokens.findIndex((t) => normalWord(t) === normalWord(token));
        expect(index, `${token} in what he read`).toBeGreaterThanOrEqual(0);
        return { word: token, index };
      };
      const greek = greekOfChunk(english)[0];
      await fake.answer({
        status: 'answered',
        answer: {
          verdict: 'some-to-fix',
          focus_words: [
            { ...at(greek), chunks: [greek], tip: 'Say the whole word.' },
            { ...at(word), chunks: ['pur', 'pose'], tip: 'The first part sounds like per.' },
          ],
          note: 'Two words to say again.',
        },
      });
    });
    Then('the result is headed {string}', async (_, heading: string) => {
      await waitFor(() => expect(panel().querySelector('[data-reading-result] h3')).toHaveTextContent(heading));
    });
    And('the verse in the reading check shows the Greek of {string} in Greek letters and {string} marked to fix', async (_, english: string, word: string) => {
      await waitFor(() => expect(marked().map((m) => m.textContent)).toEqual([greekOfChunk(english)[0], word]));
      const [greek, plain] = marked();
      expect(greek).toHaveAttribute('lang', 'el');
      expect(plain).toHaveAttribute('lang', 'en');
    });
    And('the speaker beside the Greek of {string} speaks Greek', async (_, english: string) => {
      await user.click(within(panel()).getByRole('button', { name: `Hear ${greekOfChunk(english)[0]}`, exact: true }));
      expect(synth.since.at(-1)?.lang.startsWith('el')).toBe(true);
    });
    And('the misses kept for a drill are none', async () => {
      expect(await getMissTally('en')).toEqual([]);
      expect(await getMissTally('weave')).toEqual([]);
    });
  });

  Scenario('With the weave off the reading check says nothing about the weave', ({ Given, And, Then }) => {
    Given(given, () => open());
    And('he opens the reading check of verse 28', selectVerse28);
    Then('the reading check says nothing about the weave', async () => {
      await within(panel()).findByText(/Hold the bar below/);
      expect(panel()).not.toHaveTextContent(/weave/i);
    });
  });
});
