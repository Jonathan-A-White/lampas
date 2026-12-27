// features/steps/tutor-aloud.steps.tsx — runs features/tutor-aloud.feature: the tutor's responses (the reading check's verdict, the answer to Ask the
// tutor) read aloud by themselves, and the Settings switch that turns it off. speech synthesis is the honest fake of tests/support/fake-speech.ts,
// the Postern is tests/support/fake-postern.ts and the recorder tests/support/fake-recorder.ts.
import '@testing-library/react/dont-cleanup-after-each';
import { act, render, screen, cleanup, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, expect, vi } from 'vitest';
import { loadFeature, describeFeature } from '@amiceli/vitest-cucumber';
import { readFileSync } from 'node:fs';
import { App } from '../../src/App';
import { DEVICE_KEY_STORAGE_KEY } from '../../src/config';
import { type Chapter } from '../../src/data/chapter';
import { db } from '../../src/data/db';
import * as repositories from '../../src/data/repositories';
import { setReadTutor } from '../../src/data/repositories';
import { clearBus } from '../../src/events/bus';
import { tutorTimings } from '../../src/services/tutor';
import { getReading } from '../../src/speech/readAloud';
import { dropWaiting, waitingAnswer } from '../../src/speech/tutorWaiting';
import * as tutorVoice from '../../src/speech/tutorVoice';
import { afterTurns } from '../../tests/support/turns';
import { stubChapterFetch } from '../../tests/support/chapter-fetch';
import { typeQuestion } from '../../tests/support/composer';
import { ENGLISH_VOICE, GREEK_VOICE, stubSpeech, type FakeSynth } from '../../tests/support/fake-speech';
import { stubRecognizer } from '../../tests/support/fake-recognizer';
import { FakeRecorder, stubRecorder } from '../../tests/support/fake-recorder';
import { makeFakePostern, POSTERN_ORIGIN, READING_ANSWER, SYNERGEI_ANSWER, type FakePostern } from '../../tests/support/fake-postern';
import { expectLatest } from '../../tests/support/published';
import { seedHisWords } from '../../tests/support/his-words';
import { findButton, getButton, isHidden, queryButton } from '../../tests/support/find-button';
import { getDialog, queryDialog } from '../../tests/support/find-dialog';
import { closeDatabase } from './close-database';

const chapter = JSON.parse(readFileSync('public/data/rom/8.json', 'utf8')) as Chapter;
const verse28 = chapter.verses.find((v) => v.n === 28);
if (!verse28) throw new Error('no verse 28');
const ENGLISH_28 = verse28.e.map((c) => c.t.trim()).join(' ');

afterAll(async () => {
  cleanup();
  speakSpy?.mockRestore();
  readSpy?.mockRestore();
  vi.unstubAllGlobals();
  await closeDatabase();
});

const user = userEvent.setup();
const PHONE_KEY = '00'.repeat(31) + '02';
const AT = { clientX: 100, clientY: 700 };
const SWITCH = "Read the tutor's responses aloud";
let fake: FakePostern;
let synth: FakeSynth;
/** everything the phone was asked to say, in order, once a response was heard to the end */
let said: { text: string; lang: string }[] = [];

async function open({ aloud, hash = '', reply }: { aloud: boolean; hash?: string; reply: 'reading' | 'answer' }): Promise<void> {
  cleanup();
  clearBus();
  window.localStorage.clear();
  window.localStorage.setItem(DEVICE_KEY_STORAGE_KEY, PHONE_KEY);
  window.location.hash = hash;
  visibility = 'visible';
  settingDelayTurns = 0;
  dropWaiting();
  stubRecorder();
  stubRecognizer();
  FakeRecorder.denied = false;
  tutorTimings.pollMs = 20;
  watchDecisions();
  fake = makeFakePostern();
  fake.autoReply = { status: 'answered', answer: reply === 'reading' ? READING_ANSWER : SYNERGEI_ANSWER };
  synth = stubSpeech([GREEK_VOICE, ENGLISH_VOICE]);
  said = [];
  stubChapterFetch();
  const chapterFetch = globalThis.fetch;
  vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) =>
    String(input).startsWith(POSTERN_ORIGIN) ? fake.fetch(input, init) : chapterFetch(input, init),
  );
  await db.open();
  await Promise.all([db.words.clear(), db.meta.clear(), db.settings.clear(), db.readings.clear(), db.talks.clear()]);
  if (!aloud) await setReadTutor('off');
  await seedHisWords();
  render(<App />);
  if (hash === '') {
    await waitFor(() => expect(document.querySelectorAll('[data-verse]').length).toBeGreaterThan(0));
    await waitFor(async () => expect(await db.words.count()).toBeGreaterThan(0));
  }
}

async function openVerse28(action: 'Read it aloud' | 'Ask the tutor'): Promise<void> {
  const number = await findButton('Verse 28');
  if (number.getAttribute('aria-pressed') !== 'true') await user.click(number);
  const view = await screen.findByRole('region', { name: 'Verse view' });
  // the Verse view's Ask the tutor action is gone (mw-5r3p30.882): a question goes to the Talk sheet the floating ? opens (typeQuestion)
  if (action === 'Read it aloud') {
    await user.click(await findButton(action, view));
    await screen.findByRole('region', { name: 'Reading check' });
  }
}

async function holdAndLetGo(): Promise<void> {
  FakeRecorder.durationMs = 2000;
  watchDecisions();
  const bar = getButton('Hold to read verse 28');
  await user.pointer([
    { keys: '[MouseLeft>]', target: bar, coords: AT },
    { keys: '[/MouseLeft]', target: bar, coords: AT },
  ]);
}

/** The button of that name once it is drawn and not hidden, found from the markup: a role query over the whole App reads every button's style and outruns a loaded host (mw-fi2wq9i.69). */
const shown = (name: string | RegExp, root: ParentNode = document): Promise<HTMLElement> => waitFor(() => getButton(name, root));
/** Every button under `root` that is not hidden, in the order of the page. */
const buttonsIn = (root: Element): HTMLElement[] => [...root.querySelectorAll<HTMLElement>('button, [role="button"]')].filter((b) => !isHidden(b));
/** The phone's Back, done when the browser's popstate has come and the app has taken it in: a second Back waits for the first one's landing, not only for what it closed to leave the page. */
async function pressBack(): Promise<void> {
  const popped = new Promise<void>((resolve) => window.addEventListener('popstate', () => resolve(), { once: true }));
  act(() => window.history.back());
  await popped;
  await act(async () => {});
}

const viewEl = () => screen.getByRole('region', { name: 'Verse view' });
async function ask(question: string): Promise<void> {
  await typeQuestion(user, viewEl(), question);
}

/** Asks a second question that the tutor does not answer, and waits until it has reached the Postern. A question is sent only after its request is
 * built from several reads of the database, so the scenario must not end before it is sent: the next scenario's fake Postern (the fetch stub is
 * replaced by its open) would take the late send, answer it, and the answer would be stored as that scenario's first (mw-5r3p30.656). */
async function askUnanswered(question: string): Promise<void> {
  fake.autoReply = undefined;
  const sent = fake.received.length;
  await ask(question);
  await waitFor(() => expect(fake.received.length).toBe(sent + 1));
}

/** Waits for the speech to begin and lets every utterance run to its end, noting each as it was asked of the engine. */
async function hearAll(): Promise<void> {
  await waitFor(() => expect(synth.spoken.length).toBeGreaterThan(0));
  for (let i = 0; i < 60; i++) {
    // the next utterance is queued once the one before has ended: the reading is over when the engine is silent and the reading idle, so wait for one or the other
    await waitFor(() => expect(synth.speaking || getReading().status === 'idle').toBe(true));
    if (!synth.speaking) break;
    await act(async () => synth.finish());
  }
  said = synth.spoken.map((u) => ({ text: u.text, lang: u.lang }));
}

const everything = () => said.map((s) => s.text).join(' ');
const stopped = async () => {
  await waitFor(() => expect(getReading().status).toBe('idle'));
  expect(synth.speaking).toBe(false);
  expect(synth.calls[synth.calls.length - 1]).toBe('cancel');
};
const speaking = async () => {
  await waitFor(() => expect(synth.speaking).toBe(true));
  expect(getReading().status).toBe('reading');
};
const groupSwitch = async () => screen.findByRole('group', { name: SWITCH });


/** Stands in for the page being in front or in another app (document.visibilityState), and tells the page so. */
let visibility: DocumentVisibilityState = 'visible';
Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visibility });
Object.defineProperty(document, 'hidden', { configurable: true, get: () => visibility === 'hidden' });
/** How long a loaded phone takes to read the 'Read the tutor's responses aloud' setting, which the app does after an answer is stored and before it decides to
 * speak it or hold it for his return (speakTutor): counted in turns of the task queue (tests/support/turns.ts), not milliseconds, and many more than a step that waits on a pause would give it, so a step that goes by a timer fails. */
const SLOW_SETTING_TURNS = 200;
let settingDelayTurns = 0;
const slowSettingRead = () => {
  settingDelayTurns = SLOW_SETTING_TURNS;
};
/** What the app decides about speaking a response is seen here: speakTutor is asked once per response, and reads the saved setting (a promise noted here)
 * before it speaks or does not. A step that says nothing is spoken waits for that decision to be taken (decided), not for a pause (mw-qtu3zvz.273). */
let speakCalls = 0;
let settingReads: Promise<unknown>[] = [];
let speakSpy: { mockRestore: () => void } | null = null;
let readSpy: { mockRestore: () => void } | null = null;
function watchDecisions(): void {
  speakCalls = 0;
  settingReads = [];
  if (speakSpy) return;
  const speak = tutorVoice.speakTutor;
  speakSpy = vi.spyOn(tutorVoice, 'speakTutor').mockImplementation((...args: Parameters<typeof speak>) => {
    speakCalls++;
    speak(...args);
  });
  const real = repositories.getReadTutor;
  readSpy = vi.spyOn(repositories, 'getReadTutor').mockImplementation(() => {
    const read = (async () => {
      if (settingDelayTurns > 0) await afterTurns(settingDelayTurns);
      return real();
    })();
    settingReads.push(read);
    return read;
  });
}
/** Waits until a response has been put to speakTutor since watchDecisions and its read of the setting has come back, and the app has acted on it. */
async function decided(): Promise<void> {
  await waitFor(() => expect(speakCalls).toBeGreaterThan(0));
  await Promise.all(settingReads);
  await act(async () => {});
}
const setVisibility = (next: DocumentVisibilityState) => {
  visibility = next;
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
};
const WAITING_BAR = 'The tutor answered: tap to play';
const waitingBar = () => queryButton(WAITING_BAR);

const feature = await loadFeature('features/tutor-aloud.feature');

describeFeature(feature, ({ Scenario }) => {
  const readOn = "Lampas is opened on Romans 8 with the tutor's responses read aloud";
  const readOpen = 'he opens the reading check of verse 28';
  const holdRead = 'he holds the bar for 2 seconds and lets go';
  const askFirst = 'he asks the tutor {string} about verse 28';
  const askIt = async (_: unknown, question: string) => {
    await openVerse28('Ask the tutor');
    await ask(question);
  };

  Scenario("The reading check's verdict is read aloud, every instruction in it, and not the verse", ({ Given, And, When, Then }) => {
    Given(readOn, () => open({ aloud: true, reply: 'reading' }));
    And(readOpen, () => openVerse28('Read it aloud'));
    When(holdRead, holdAndLetGo);
    Then('the phone says {string}', async (_, text: string) => {
      await hearAll();
      expect(everything()).toContain(text);
    });
    And('it says {string}', (_, text: string) => expect(everything()).toContain(text));
    And('it also says {string}', (_, text: string) => expect(everything()).toContain(text));
    And('it goes on to say {string}', (_, text: string) => expect(everything()).toContain(text));
    And('it says nothing of the verse or the chunks', () => {
      expect(everything()).not.toContain(ENGLISH_28.slice(0, 40));
      expect(everything()).not.toContain('to · geth');
      expect(everything()).not.toContain('pur · pose');
    });
  });

  Scenario("The tutor's answer to a question is read aloud, its Greek in the Greek voice", ({ Given, And, Then }) => {
    Given(readOn, () => open({ aloud: true, reply: 'answer' }));
    And(askFirst, askIt);
    Then("the phone says the answer's English in the English voice and {string} in the Greek voice", async (_, greek: string) => {
      await hearAll();
      expect(said.filter((s) => s.lang === 'el-GR').map((s) => s.text)).toContain(greek);
      expect(said.filter((s) => s.lang === 'en-US').map((s) => s.text).join(' ')).toContain('present active indicative');
    });
  });

  Scenario('With the switch Off nothing is read aloud by itself', ({ Given, And, When, Then }) => {
    Given("Lampas is opened on Romans 8 with the tutor's responses not read aloud", () => open({ aloud: false, reply: 'reading' }));
    And(readOpen, () => openVerse28('Read it aloud'));
    When(holdRead, holdAndLetGo);
    Then('the verdict {string} is shown and nothing is spoken', async (_, heading: string) => {
      await waitFor(() => expect(screen.getByRole('region', { name: 'Reading check' })).toHaveTextContent(heading));
      await decided();
      expect(synth.spoken).toHaveLength(0);
    });
    When('he asks the tutor {string} about verse 28 instead', async (_, question: string) => {
      fake.autoReply = { status: 'answered', answer: SYNERGEI_ANSWER };
      await screen.findByRole('region', { name: 'Verse view' });
      watchDecisions();
      await ask(question);
    });
    Then('the answer is shown and nothing is spoken', async () => {
      await waitFor(() => expect(document.querySelectorAll('[data-talk-a]').length).toBe(1));
      await decided();
      expect(synth.spoken).toHaveLength(0);
    });
  });

  Scenario('A new question stops the speech at once', ({ Given, And, When, Then }) => {
    Given(readOn, () => open({ aloud: true, reply: 'answer' }));
    And(askFirst, askIt);
    And('the phone is speaking the answer', speaking);
    When('he asks the tutor {string} a second question', (_, question: string) => askUnanswered(question));
    Then('the speech has stopped', stopped);
  });

  Scenario('Leaving the screen stops the speech at once', ({ Given, And, When, Then }) => {
    Given(readOn, () => open({ aloud: true, reply: 'reading' }));
    And(readOpen, () => openVerse28('Read it aloud'));
    And(holdRead, holdAndLetGo);
    And('the phone is speaking the verdict', speaking);
    When("he presses the phone's Back", pressBack);
    Then('the speech has stopped', stopped);
  });

  Scenario('A tap on the response stops the speech at once', ({ Given, And, When, Then }) => {
    Given(readOn, () => open({ aloud: true, reply: 'answer' }));
    And(askFirst, askIt);
    And('the phone is speaking the answer', speaking);
    When('he taps the answer', async () => {
      await user.click(document.querySelector('[data-talk-a]') as HTMLElement);
    });
    Then('the speech has stopped', stopped);
  });

  Scenario('A tap on the verdict stops the speech at once', ({ Given, And, When, Then }) => {
    Given(readOn, () => open({ aloud: true, reply: 'reading' }));
    And(readOpen, () => openVerse28('Read it aloud'));
    And(holdRead, holdAndLetGo);
    And('the phone is speaking the verdict', speaking);
    When('he taps the verdict', async () => {
      await user.click(document.querySelector('[data-reading-result]') as HTMLElement);
    });
    Then('the speech has stopped', stopped);
  });

  Scenario("A tap on a flagged word's speaker while the verdict is read pauses the reading and says only the word", ({ Given, And, When, Then }) => {
    Given(readOn, () => open({ aloud: true, reply: 'reading' }));
    And(readOpen, () => openVerse28('Read it aloud'));
    And(holdRead, holdAndLetGo);
    And('the phone is speaking the verdict', speaking);
    When('he taps the speaker beside the flagged word {string}', async (_, word: string) => {
      const region = await screen.findByRole('region', { name: 'Reading check' });
      await user.click(getButton(`Hear ${word}`, region));
    });
    Then("the verdict's reading is paused, not ended", async () => {
      await waitFor(() => expect(getReading().status).toBe('paused'));
      expect(getReading().answer).not.toBeNull();
    });
    And('the phone says only {string} and not the tip or the note', (_, text: string) => {
      const last = synth.spoken[synth.spoken.length - 1];
      expect(last.text).toBe(text);
      expect(synth.speaking).toBe(true);
      expect(synth.since.map((u) => u.text)).toEqual([text]);
    });
  });

  Scenario('The tutor\'s answer read aloud shows the same bar as every reading', ({ Given, And, When, Then }) => {
    const speakingBar = () => screen.queryByRole('region', { name: 'Speaking' });
    const buttons = () => buttonsIn(speakingBar() as HTMLElement).map((b) => b.textContent);
    const onBar = (name: string) => user.click(getButton(name, speakingBar() as HTMLElement));
    Given(readOn, () => open({ aloud: true, reply: 'answer' }));
    And(askFirst, askIt);
    And('the phone is speaking the answer', speaking);
    Then('the speaking bar shows Pause, Restart and Stop', () => expect(buttons()).toEqual(['Pause', 'Restart', 'Stop']));
    When('he taps Pause on the speaking bar', () => onBar('Pause'));
    Then('the speaking bar shows Resume, Restart and Stop', () => expect(buttons()).toEqual(['Resume', 'Restart', 'Stop']));
    When('he taps Stop on the speaking bar', () => onBar('Stop'));
    Then('the speech has stopped', stopped);
    And('there is no speaking bar', async () => {
      await waitFor(() => expect(speakingBar()).toBeNull());
    });
  });

  const sayAnswer = async (_: unknown, greek: string) => {
    await hearAll();
    expect(said.filter((s) => s.lang === 'el-GR').map((s) => s.text)).toContain(greek);
    expect(said.filter((s) => s.lang === 'en-US').map((s) => s.text).join(' ')).toContain('present active indicative');
  };
  /** The answer is on the screen, and the app has decided what to do with it: the page is hidden, so it is held for his return (tutorWaiting.ts), not
   * spoken. The decision comes after a read of the setting, so the step waits for the held answer, not for a pause (mw-5r3p30.735). */
  const answerShownSilent = async () => {
    await waitFor(() => expect(document.querySelectorAll('[data-talk-a]').length).toBe(1));
    await waitFor(() => expect(waitingAnswer()).not.toBeNull());
    expect(synth.spoken).toHaveLength(0);
  };
  const barIsGone = async () => {
    await waitFor(() => expect(waitingBar()).toBeNull());
  };
  const barSays = async (_: unknown, text: string) => {
    expect(text).toBe(WAITING_BAR);
    expect(await shown(text)).toBeVisible();
  };

  Scenario('An answer that comes while he is in another app waits for him: a bar says so and a tap plays it', ({ Given, And, When, Then }) => {
    Given(readOn, () => open({ aloud: true, reply: 'answer' }));
    And('he is in another app', () => {
      slowSettingRead();
      setVisibility('hidden');
    });
    And(askFirst, askIt);
    Then('the answer is shown and nothing is spoken', answerShownSilent);
    When('he comes back to Lampas', () => setVisibility('visible'));
    Then('the bar at the top says {string}', barSays);
    And('nothing is spoken yet', () => expect(synth.spoken).toHaveLength(0));
    When('he taps the bar at the top', async () => {
      await user.click(await shown(WAITING_BAR));
    });
    Then("the phone says the answer's English in the English voice and {string} in the Greek voice", sayAnswer);
    And('the bar at the top is gone', barIsGone);
  });

  Scenario('A new question while the answer waits drops the bar', ({ Given, And, When, Then }) => {
    Given(readOn, () => open({ aloud: true, reply: 'answer' }));
    And('he is in another app', () => {
      slowSettingRead();
      setVisibility('hidden');
    });
    And(askFirst, askIt);
    And('the answer is shown and nothing is spoken', answerShownSilent);
    And('he comes back to Lampas', () => setVisibility('visible'));
    And('the bar at the top says {string}', barSays);
    When('he asks the tutor {string} a second question', (_, question: string) => askUnanswered(question));
    Then('the bar at the top is gone', barIsGone);
  });

  Scenario('Closing the Verse view while the answer waits leaves the bar for the Reader, and a tap plays it', ({ Given, And, When, Then }) => {
    Given(readOn, () => open({ aloud: true, reply: 'answer' }));
    And('he is in another app', () => {
      slowSettingRead();
      setVisibility('hidden');
    });
    And(askFirst, askIt);
    And('the answer is shown and nothing is spoken', answerShownSilent);
    And('he comes back to Lampas', () => setVisibility('visible'));
    And('the bar at the top says {string}', barSays);
    When('he closes the Verse view', async () => {
      // the answer is the Talk sheet's (mw-5r3p30.842), open over the Verse view: Done closes it, then the view
      await user.click(getButton('Done', getDialog(/^Talk about /)));
      await user.click(await findButton('‹ Reader', viewEl));
      await waitFor(() => expect(screen.queryByRole('region', { name: 'Verse view' })).toBeNull());
    });
    Then('the bar at the top says {string}', barSays);
    And('nothing is spoken yet', () => expect(synth.spoken).toHaveLength(0));
    When('he taps the bar at the top', async () => {
      await user.click(await shown(WAITING_BAR));
    });
    Then("the phone says the answer's English in the English voice and {string} in the Greek voice", sayAnswer);
    And('the bar at the top is gone', barIsGone);
  });

  Scenario("The phone's Back out of the Verse view while the answer waits leaves the bar too", ({ Given, And, When, Then }) => {
    Given(readOn, () => open({ aloud: true, reply: 'answer' }));
    And('he is in another app', () => {
      slowSettingRead();
      setVisibility('hidden');
    });
    And(askFirst, askIt);
    And('the answer is shown and nothing is spoken', answerShownSilent);
    And('he comes back to Lampas', () => setVisibility('visible'));
    When("he presses the phone's Back", async () => {
      // the first Back closes the Talk sheet the answer is in (mw-5r3p30.842), the second the Verse view under it
      await pressBack();
      await waitFor(() => expect(queryDialog(/^Talk about /)).toBeNull());
      await pressBack();
      await waitFor(() => expect(screen.queryByRole('region', { name: 'Verse view' })).toBeNull());
    });
    Then('the bar at the top says {string}', barSays);
    And('nothing is spoken yet', () => expect(synth.spoken).toHaveLength(0));
  });

  Scenario('With the page in front the whole time there is no bar and the answer is read at once', ({ Given, And, Then }) => {
    Given(readOn, () => open({ aloud: true, reply: 'answer' }));
    And(askFirst, askIt);
    Then("the phone says the answer's English in the English voice and {string} in the Greek voice", sayAnswer);
    And('the bar at the top is gone', barIsGone);
  });

  Scenario('Settings has the switch, On until he turns it Off, and it is kept', ({ Given, When, Then, And }) => {
    const settings = () => open({ aloud: true, hash: '#/settings?group=tutor', reply: 'answer' });
    Given('Lampas is opened on its Settings screen', settings);
    Then('{string} is On', async (_, name: string) => {
      expect(name).toBe(SWITCH);
      expect(getButton('On', await groupSwitch())).toHaveAttribute('aria-pressed', 'true');
    });
    When('he turns {string} Off', async () => {
      await user.click(getButton('Off', await groupSwitch()));
    });
    Then('{string} is Off', async () => {
      await waitFor(async () => expect(getButton('Off', await groupSwitch())).toHaveAttribute('aria-pressed', 'true'));
    });
    And('the bus has heard the tutor is not read aloud', () => expectLatest('read-tutor-changed', (e) => expect(e?.readTutor).toBe('off')));
    When('he reopens Lampas on its Settings screen', async () => {
      cleanup();
      clearBus();
      await seedHisWords();
      render(<App />);
    });
    Then('{string} is still Off', async () => {
      await waitFor(async () => expect(getButton('Off', await groupSwitch())).toHaveAttribute('aria-pressed', 'true'));
    });
  });
});
