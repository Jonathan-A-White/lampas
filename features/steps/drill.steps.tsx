// features/steps/drill.steps.tsx — runs features/drill.feature: the Parsing drill on Romans 8 (src/DrillScreen.tsx), its
// steps and choices, the two links to the tutor, and the results kept in Dexie. The chapter comes from disk; the right
// choice of a step is found from the word's RP code with the same builder the app uses.
import '@testing-library/react/dont-cleanup-after-each';
import { act, render, screen, cleanup, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { readFileSync } from 'node:fs';
import { afterAll, expect, vi } from 'vitest';
import { loadFeature, describeFeature } from '@amiceli/vitest-cucumber';
import { App } from '../../src/App';
import { forgetChapters, loadChapter, type Chapter } from '../../src/data/chapter';
import { db, type GrammarLevel } from '../../src/data/db';
import { readDrill } from '../../src/data/drillKeep';
import { buildSteps } from '../../src/data/drill';
import { formPasses } from '../../src/data/grammar/formLevel';
import { ideasOf } from '../../src/data/grammar/ladder';
import { splitParse } from '../../src/data/parseCode';
import { ideaOfAny, ladderFor } from '../../src/data/grammar/ladders';
import { storedId } from '../../src/data/grammar/soundScope';
import { getWeave, getWeaveGrammar, setWeaveGrammar, getGreekPronunciation } from '../../src/data/repositories';
import { mulberry32 } from '../../src/data/quiz';
import { listDrillResults } from '../../src/data/repositories';
import { clearBus } from '../../src/events/bus';
import { stopReading } from '../../src/speech/readAloud';
import { stubChapterFetch } from '../../tests/support/chapter-fetch';
import { getButton, queryButton } from '../../tests/support/find-button';
import { findDialog, getDialog, queryDialog } from '../../tests/support/find-dialog';
import { seedHisWords } from '../../tests/support/his-words';
import { oneTurn } from '../../tests/support/turns';
import { findMenuButton, openTool } from '../../tests/unit/openSettings';
import { closeDatabase } from './close-database';

const rom8 = JSON.parse(readFileSync('public/data/rom/8.json', 'utf8')) as Chapter;

afterAll(async () => {
  cleanup();
  stopReading();
  await closeDatabase();
  vi.unstubAllGlobals();
});

const user = userEvent.setup();

interface Asked {
  lemma: string;
  /** the step ids asked, in order */
  steps: string[];
}

/** The questions answered so far in the scenario, and the steps answered in the one on screen. */
let asked: Asked[] = [];
let answeredSteps = 0;
/** the code of the first word of the round, whose first step (its part of speech) the round misses */
let firstCode = '';
/** how many rounds have been drawn: each takes one random source */
let draws = 0;
const newRandom = () => {
  draws += 1;
  return mulberry32(7);
};

async function openLampasFresh(): Promise<void> {
  cleanup();
  stopReading();
  clearBus();
  stubChapterFetch();
  await db.open();
  await Promise.all([db.words.clear(), db.meta.clear(), db.settings.clear(), db.results.clear(), db.drills.clear()]);
  window.localStorage.clear();
  window.location.hash = '';
  asked = [];
  answeredSteps = 0;
  await seedHisWords();
  render(<App newRandom={newRandom} />);
}

async function openDrill(): Promise<void> {
  // The Test button is in the Words header, which the Reader's Settings opens.
  if (!queryButton('Test')) {
    await openTool(user, 'Words');
  }
  await user.click(await waitFor(() => getButton('Test')));
  await user.click(await waitFor(() => getButton('Parsing drill: Romans 8')));
  await screen.findByRole('heading', { name: 'Parsing drill' });
  await screen.findByTestId('drill-word');
}

const options = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('[data-option]')];
const wordOnScreen = () => screen.getByTestId('drill-word');
const codeOnScreen = (): string => {
  const verse = rom8.verses.find((v) => v.n === Number(wordOnScreen().dataset.verse));
  const word = verse?.g[Number(wordOnScreen().dataset.at)];
  if (!word) throw new Error('the word on screen is not in Romans 8');
  return word.p;
};
const stepOnScreen = (): string => screen.getByTestId('drill-step').dataset.stepId ?? '';
const rightOf = (stepId: string): string => {
  const step = buildSteps(codeOnScreen(), mulberry32(0)).find((s) => s.id === stepId);
  if (!step) throw new Error(`no step ${stepId} for ${codeOnScreen()}`);
  return step.right;
};

/** Taps the right choice of the step on screen, or a wrong one. */
async function answer(right: boolean): Promise<void> {
  const correct = rightOf(stepOnScreen());
  const target = options().find((o) => (o.textContent === correct) === right);
  if (!target) throw new Error('no such choice');
  await user.click(target);
  answeredSteps += 1;
}

const nextButton = () => screen.findByTestId('next');

/** Answers the question on screen step by step; `rightAt(step)` says whether a step is answered rightly. */
async function answerQuestion(rightAt: (stepIndex: number) => boolean): Promise<void> {
  const lemma = wordOnScreen().dataset.lemma ?? '';
  if (asked.length === 0) firstCode = codeOnScreen();
  const steps: string[] = [];
  for (let i = 0; ; i += 1) {
    steps.push(stepOnScreen());
    await answer(rightAt(i));
    const next = await nextButton();
    const label = next.textContent;
    await user.click(next);
    if (label !== 'Next step') break;
  }
  asked.push({ lemma, steps });
}

async function playRound(rightAt: (questionIndex: number, stepIndex: number) => boolean): Promise<void> {
  for (let q = 0; ; q += 1) {
    if (screen.queryByTestId('score')) return;
    await screen.findByTestId('drill-word');
    await answerQuestion((s) => rightAt(q, s));
    await waitFor(() => expect(screen.queryByTestId('score') ?? screen.queryByTestId('drill-word')).not.toBeNull());
  }
}

/** Answers questions rightly until the word on screen has a code starting with `head`; stops on that question. */
async function goOnTo(head: string): Promise<void> {
  for (let i = 0; i < 10; i += 1) {
    await screen.findByTestId('drill-word');
    if (codeOnScreen().startsWith(`${head}-`)) return;
    await answerQuestion(() => true);
  }
  throw new Error(`no ${head} word in the round`);
}

async function answerRightlyAndGoOn(): Promise<void> {
  await answer(true);
  await user.click(await nextButton());
}

const expectStep = (id: string) => expect(stepOnScreen()).toBe(id);
const parsingOf = (): string => {
  const code = codeOnScreen();
  const words = rom8.parse[code];
  if (!words) throw new Error(`no parsing for ${code}`);
  return words;
};

/** Every idea of the ladder solid except `frontier`, which is at the frontier; no other row (the tables' ids are the plain ids; a sound idea's carries the scheme). */
async function putLevels(frontier: string[]): Promise<void> {
  const scheme = await getGreekPronunciation();
  const rows = ladderFor('grc').ideas.map((idea): GrammarLevel => ({ id: storedId(idea.id, scheme), level: frontier.includes(idea.id) ? 'frontier' : 'solid', since: 0, how: 'sheet' }));
  await db.grammarLevels.bulkPut(rows);
}

async function openWithLevels(frontier: string[]): Promise<void> {
  await db.open();
  await db.grammarLevels.clear();
  await db.meta.put({ key: 'grammarLevelsSeeded', value: '1' });
  await openLampasFresh();
  await db.grammarLevels.clear();
  await db.meta.put({ key: 'grammarLevelsSeeded', value: '1' });
  await putLevels(frontier);
}

const levelsNow = async () => new Map((await db.grammarLevels.toArray()).map((row): [string, GrammarLevel] => [row.id, row]));

/** The 'Study this' row under a wrong step, and the lesson its mood teaches (the idea of the right mood of the word on screen). */
const studyRow = (): HTMLElement => screen.getByRole('group', { name: 'Study this' });
const moodLesson = (): string => {
  const mood = splitParse(codeOnScreen()).features.find((f) => f.id === 'mood');
  const idea = mood ? ladderFor('grc').ideaOfTerm(mood.value) : undefined;
  if (!idea) throw new Error(`the mood of ${codeOnScreen()} has no idea`);
  return `Lesson: ${ideaOfAny(idea).title}`;
};
// a pronoun has no term of its own on the ladder: the idea is 'pronoun' (review/studyThis.ts ideaOfStep)
const posLesson = (word: string): string => {
  const pos = splitParse(word).pos;
  return `Lesson: ${ideaOfAny(ladderFor('grc').ideaOfTerm(pos) ?? (pos === 'pronoun' ? 'pronoun' : '')).title}`;
};

const rowOf = (name: 'Words' | 'Grammar'): HTMLElement => within(screen.getByTestId('drill-settings')).getByRole('group', { name });
const findRow = async (name: 'Words' | 'Grammar'): Promise<HTMLElement> => within(await screen.findByTestId('drill-settings')).findByRole('group', { name });
const pressed = (name: 'Words' | 'Grammar') => rowOf(name).querySelector('[aria-pressed="true"]');
const settingsButtons = (): Element[] => [...screen.getByTestId('drill-settings').querySelectorAll('button')];

/** Holds every read of Romans 8 from here on until `letGo`; `reads()` is how many are waiting on it. */
function holdChapterRead(): { reads: () => number; letGo: () => Promise<void> } {
  const answer = globalThis.fetch;
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  let reads = 0;
  forgetChapters();
  vi.stubGlobal('fetch', async (input: RequestInfo | URL) => {
    if (String(input).startsWith('/data/rom/8.json')) {
      reads += 1;
      await held;
    }
    return answer(input);
  });
  return {
    reads: () => reads,
    // the draws that waited run on in the same act as the read that answers them
    letGo: () =>
      act(async () => {
        release();
        await loadChapter('rom', 8);
        await oneTurn();
      }),
  };
}

const feature = await loadFeature('features/drill.feature');

describeFeature(feature, ({ Scenario }) => {
  Scenario('The Parsing drill on Romans 8 asks ten words he knows, part of speech first', ({ Given, When, Then }) => {
    Given('Lampas is opened for the first time', openLampasFresh);
    When('he opens the Parsing drill from the Test screen', openDrill);
    Then('the first question shows a word of Romans 8 in its verse and asks its part of speech with 4 choices', () => {
      const verse = rom8.verses.find((v) => v.n === Number(wordOnScreen().dataset.verse));
      expect(verse).toBeDefined();
      expect(screen.getByTestId('drill-verse')).toHaveTextContent(verse?.g[0].t ?? '');
      expect(wordOnScreen()).toHaveTextContent(verse?.g[Number(wordOnScreen().dataset.at)].t ?? '');
      expectStep('pos');
      expect(options()).toHaveLength(4);
      expect(getButton('Ask the tutor')).toBeInTheDocument();
      expect(getButton('Talk about it')).toBeInTheDocument();
    });
    When('he answers every step of every question rightly', () => playRound(() => true));
    Then('ten different words he knows were asked, each beginning with its part of speech', async () => {
      expect(asked).toHaveLength(10);
      expect(new Set(asked.map((a) => a.lemma)).size).toBe(10);
      for (const a of asked) {
        expect(a.steps[0]).toBe('pos');
        const word = await db.words.get(a.lemma);
        expect(word).toBeDefined();
        expect(word?.state).not.toBe('dropped');
      }
      expect(screen.getByTestId('score')).toHaveTextContent('10 of 10');
    });
  });

  Scenario('A verb asks tense, voice and mood in steps and a wrong step shows the right one and the full parsing', ({ Given, When, And, Then }) => {
    Given('Lampas is opened for the first time', openLampasFresh);
    When('he opens the Parsing drill from the Test screen', openDrill);
    And('he goes on to a verb', () => goOnTo('V'));
    And('he answers the part of speech rightly and goes on', answerRightlyAndGoOn);
    Then('the verb is asked its tense', () => expectStep('tense'));
    When('he taps a wrong choice for the tense', () => answer(false));
    Then('the tapped choice is red, the right tense is green and the full parsing of the word is shown', () => {
      const red = document.querySelectorAll('[data-option][data-result="wrong"]');
      const green = document.querySelectorAll('[data-option][data-result="right"]');
      expect(red).toHaveLength(1);
      expect(green).toHaveLength(1);
      expect(green[0]).toHaveTextContent(rightOf('tense'));
      expect(screen.getByTestId('drill-parsing')).toHaveTextContent(parsingOf());
    });
    When('he goes on to the next step', async () => {
      await user.click(await nextButton());
    });
    Then('the verb is asked its voice', () => expectStep('voice'));
    When('he answers the voice rightly and goes on', answerRightlyAndGoOn);
    Then('the verb is asked its mood', () => expectStep('mood'));
  });

  Scenario('A noun asks case, number and gender', ({ Given, When, And, Then }) => {
    Given('Lampas is opened for the first time', openLampasFresh);
    When('he opens the Parsing drill from the Test screen', openDrill);
    And('he goes on to a noun', () => goOnTo('N'));
    And('he answers the part of speech rightly and goes on', answerRightlyAndGoOn);
    Then('the noun is asked its case', () => expectStep('case'));
    When('he answers the case rightly and goes on', answerRightlyAndGoOn);
    Then('the noun is asked its number and gender', () => expectStep('number+gender'));
  });

  Scenario('Talk about it opens the Talk sheet on that verse', ({ Given, When, And, Then }) => {
    let verse = 0;
    Given('Lampas is opened for the first time', openLampasFresh);
    When('he opens the Parsing drill from the Test screen', openDrill);
    And('he taps Talk about it', async () => {
      verse = Number(wordOnScreen().dataset.verse);
      await user.click(getButton('Talk about it'));
    });
    Then('the Talk sheet opens on the verse of that word', async () => {
      const sheet = await findDialog(`Talk about Romans 8:${verse}`);
      expect(sheet).toBeInTheDocument();
    });
  });

  Scenario('A wrong step links to what teaches it, through the same mapping as Review', ({ Given, When, And, Then }) => {
    Given('Lampas is opened for the first time', openLampasFresh);
    When('he opens the Parsing drill from the Test screen', openDrill);
    And('he goes on to a verb', () => goOnTo('V'));
    And('he answers the part of speech rightly and goes on', answerRightlyAndGoOn);
    And('he answers the tense rightly and goes on', answerRightlyAndGoOn);
    And('he answers the voice rightly and goes on', answerRightlyAndGoOn);
    Then('the verb is asked its mood', () => expectStep('mood'));
    When('he taps a wrong choice for the mood', () => answer(false));
    Then('a {string} row is under the answer', (_, name: string) => {
      expect(screen.getByRole('group', { name })).toBeInTheDocument();
    });
    And('the row has the lesson of the idea of the mood', () => {
      expect(getButton(moodLesson(), studyRow())).toBeInTheDocument();
    });
    And('the row has a table of the word with its cell lit', () => {
      expect(studyRow().querySelector('[data-study="paradigm"]')).not.toBeNull();
    });
    When('he taps the lesson of the idea of the mood', async () => {
      await user.click(getButton(moodLesson(), studyRow()));
    });
    Then('the lesson of the idea of the mood is open over the drill', async () => {
      const sheet = await findDialog('Idea');
      expect(within(sheet).getByRole('heading', { name: moodLesson().replace('Lesson: ', '') })).toBeInTheDocument();
    });
    When('he closes the lesson', async () => {
      await user.click(getButton('Done', getDialog('Idea')));
      await waitFor(() => expect(queryDialog('Idea')).toBeNull());
    });
    Then('the drill is on the same step with its {string} row', (_, name: string) => {
      expectStep('mood');
      expect(screen.getByRole('group', { name })).toBeInTheDocument();
    });
  });

  Scenario('A right step shows no Study this row', ({ Given, When, And, Then }) => {
    Given('Lampas is opened for the first time', openLampasFresh);
    When('he opens the Parsing drill from the Test screen', openDrill);
    And('he answers the step on screen rightly', () => answer(true));
    Then('there is no {string} row', (_, name: string) => {
      expect(screen.queryByRole('group', { name })).toBeNull();
    });
  });

  Scenario('The end of the round has the Study list of the steps he missed', ({ Given, When, And, Then }) => {
    Given('Lampas is opened for the first time', openLampasFresh);
    When('he opens the Parsing drill from the Test screen', openDrill);
    And('he answers every step rightly except the first step of the first word', () => playRound((q, s) => !(q === 0 && s === 0)));
    Then('the score reads one word short of the round', async () => {
      expect(await screen.findByTestId('score')).toHaveTextContent('9 of 10');
    });
    And('the {string} has the lesson of the idea of the part of speech missed', (_, name: string) => {
      const list = screen.getByRole('group', { name });
      expect(getButton(posLesson(firstCode), list)).toBeInTheDocument();
    });
  });

  Scenario('The score shows at the end and results survive a reload', ({ Given, When, And, Then }) => {
    Given('Lampas is opened for the first time', openLampasFresh);
    When('he opens the Parsing drill from the Test screen', openDrill);
    And('he answers every step rightly except the first step of the first word', () => playRound((q, s) => !(q === 0 && s === 0)));
    Then('the score reads one word short of the round', async () => {
      expect(await screen.findByTestId('score')).toHaveTextContent('9 of 10');
    });
    And('every step he answered is kept for its word', async () => {
      const kept = await db.drills.toArray();
      expect(kept).toHaveLength(answeredSteps);
      const first = kept.filter((r) => r.lemma === asked[0].lemma);
      expect(first.map((r) => r.step)).toEqual(asked[0].steps);
      expect(first[0].right).toBe(false);
      expect(first.slice(1).every((r) => r.right)).toBe(true);
      expect((await listDrillResults(asked[0].lemma, 'pos'))[0].right).toBe(false);
    });
    When('Lampas is opened again without clearing anything', async () => {
      cleanup();
      stopReading();
      clearBus();
      window.location.hash = '';
      await seedHisWords();
      render(<App newRandom={() => mulberry32(7)} />);
      await findMenuButton();
    });
    Then('the steps he answered are still kept for their words', async () => {
      expect(await db.drills.count()).toBe(answeredSteps);
    });
  });

  Scenario('The Grammar row on the drill shows and changes the extent, and an empty round offers the widest setting', ({ Given, When, Then, And }) => {
    Given('Lampas is opened for the first time with no grammar level', async () => {
      await openLampasFresh();
      await db.grammarLevels.clear();
      await db.meta.put({ key: 'grammarLevelsSeeded', value: '1' });
    });
    When('he opens the Parsing drill from the Test screen', openDrill);
    Then('the drill\'s Grammar row has Any chosen', async () => {
      const row = await within(screen.getByTestId('drill-settings')).findByRole('group', { name: 'Grammar' });
      expect(getButton('Any', row)).toHaveAttribute('aria-pressed', 'true');
    });
    When('he taps Solid on the drill\'s Grammar row', async () => {
      const row = await within(screen.getByTestId('drill-settings')).findByRole('group', { name: 'Grammar' });
      await user.click(getButton('Solid', row));
    });
    Then('the Weave\'s Grammar setting is solid', async () => {
      await waitFor(async () => expect(await getWeaveGrammar()).toBe('solid'));
    });
    And('the drill says no form fits his settings and offers Use Any grammar', async () => {
      expect(await screen.findByTestId('drill-none')).toHaveTextContent('No form of Romans 8 fits your settings.');
      expect(getButton('Use Any grammar')).toBeInTheDocument();
    });
    When('he taps Use Any grammar', async () => {
      await user.click(getButton('Use Any grammar'));
    });
    Then('the Weave\'s Grammar setting is any', async () => {
      await waitFor(async () => expect(await getWeaveGrammar()).toBe('any'));
    });
    And('the first question shows a word of Romans 8 in its verse and asks its part of speech with 4 choices', async () => {
      await screen.findByTestId('drill-word');
      expectStep('pos');
      expect(options()).toHaveLength(4);
    });
  });

  Scenario('Off and + Learning on the drill\'s Words row are one choice and the screen says so', ({ Given, When, Then, And }) => {
    const SAME = 'Off and + Learning ask the same words here';
    const wordsRow = async () => within(await screen.findByTestId('drill-settings')).findByRole('group', { name: 'Words' });
    Given('Lampas is opened for the first time', openLampasFresh);
    When('he opens the Parsing drill from the Test screen', openDrill);
    Then('the drill\'s Words row has Off chosen', async () => {
      expect(getButton('Off', await wordsRow())).toHaveAttribute('aria-pressed', 'true');
    });
    And('the drill says Off and + Learning ask the same words here', () => {
      expect(screen.getByTestId('drill-settings')).toHaveTextContent(SAME);
    });
    When('he taps + Learning on the drill\'s Words row', async () => {
      await user.click(getButton('+ Learning', await wordsRow()));
      await screen.findByTestId('drill-word');
    });
    Then('the drill says Off and + Learning ask the same words here', async () => {
      await waitFor(() => expect(within(screen.getByTestId('drill-settings')).getByRole('group', { name: 'Words' }).querySelector('[aria-pressed="true"]')).toHaveTextContent('+ Learning'));
      await waitFor(() => expect(screen.getByTestId('drill-settings')).toHaveTextContent(SAME));
    });
    When('he taps Solid on the drill\'s Words row', async () => {
      await user.click(getButton('Solid', await wordsRow()));
    });
    Then('the drill does not say Off and + Learning ask the same words here', async () => {
      await waitFor(() => expect(screen.getByTestId('drill-settings')).not.toHaveTextContent(SAME));
    });
  });

  Scenario('A second tap on the settings row is taken while the round is being drawn again', ({ Given, When, And, Then }) => {
    let chapter: ReturnType<typeof holdChapterRead>;
    let before: Element[] = [];
    Given('Lampas is opened for the first time', openLampasFresh);
    When('he opens the Parsing drill from the Test screen', openDrill);
    And('the chapter\'s read is held and he taps Solid on the drill\'s Words row', async () => {
      await findRow('Words');
      await findRow('Grammar');
      before = settingsButtons();
      chapter = holdChapterRead();
      await user.click(getButton('Solid', rowOf('Words')));
      await waitFor(() => expect(chapter.reads()).toBeGreaterThan(0));
    });
    Then('the settings row is still there with the same buttons', () => {
      const now = settingsButtons();
      expect(now).toHaveLength(before.length);
      now.forEach((button, i) => expect(button).toBe(before[i]));
    });
    When('he taps + Learning on the drill\'s Words row while the round is being drawn', async () => {
      await user.click(getButton('+ Learning', rowOf('Words')));
      await waitFor(() => expect(pressed('Words')).toHaveTextContent('+ Learning'));
    });
    And('the chapter\'s read is let go', () => chapter.letGo());
    Then('the Weave\'s Words setting is solid and learning', async () => {
      expect(await getWeave()).toBe('solid+learning');
    });
    And('the round on the screen is drawn by solid and learning words', async () => {
      // a round with the learning words asks them first; one of solid words only has none
      await waitFor(async () => expect((await db.words.get(wordOnScreen().dataset.lemma ?? ''))?.state).toBe('learning'));
      expect(pressed('Words')).toHaveTextContent('+ Learning');
    });
  });

  Scenario('Off to + Learning and back at the start of a round draws nothing', ({ Given, When, And, Then }) => {
    let word: HTMLElement;
    let questions = '';
    let drawn = 0;
    Given('Lampas is opened for the first time', openLampasFresh);
    When('he opens the Parsing drill from the Test screen', openDrill);
    And('he taps + Learning and then Off on the drill\'s Words row', async () => {
      await findRow('Words');
      word = wordOnScreen();
      questions = JSON.stringify(readDrill()?.questions);
      drawn = draws;
      for (const name of ['+ Learning', 'Off']) {
        await user.click(getButton(name, rowOf('Words')));
        await waitFor(() => expect(pressed('Words')).toHaveTextContent(name));
      }
    });
    Then('the same questions are on the screen and no round was drawn', () => {
      expect(draws).toBe(drawn);
      expect(wordOnScreen()).toBe(word);
      expect(JSON.stringify(readDrill()?.questions)).toBe(questions);
    });
  });

  Scenario('An answer given while a new round is being drawn stands', ({ Given, When, And, Then }) => {
    let chapter: ReturnType<typeof holdChapterRead>;
    let word: HTMLElement;
    let lemma = '';
    Given('Lampas is opened for the first time', openLampasFresh);
    When('he opens the Parsing drill from the Test screen', openDrill);
    And('the chapter\'s read is held and he taps Solid on the drill\'s Words row', async () => {
      await findRow('Words');
      word = wordOnScreen();
      lemma = word.dataset.lemma ?? '';
      chapter = holdChapterRead();
      await user.click(getButton('Solid', rowOf('Words')));
      await waitFor(() => expect(chapter.reads()).toBeGreaterThan(0));
    });
    And('he answers the step on screen rightly', () => answer(true));
    And('the chapter\'s read is let go', () => chapter.letGo());
    Then('his question and his answer are still on the screen', () => {
      expect(wordOnScreen()).toBe(word);
      expect(wordOnScreen().dataset.lemma).toBe(lemma);
      expect(screen.getByTestId('feedback')).toHaveTextContent('Right.');
      expect(screen.getByTestId('next')).toBeInTheDocument();
      expect(readDrill()?.picked).not.toBeNull();
    });
  });

  Scenario('With Grammar on Solid every form uses only grammar he has solid', ({ Given, And, When, Then }) => {
    Given('Lampas is opened for the first time with every idea solid but the participle, which is at the frontier', () => openWithLevels(['mood-participle']));
    And('the Weave\'s Grammar is Solid', () => setWeaveGrammar('solid'));
    When('he opens the Parsing drill from the Test screen', openDrill);
    Then('no form asked in the whole round needs the participle', async () => {
      const levels = await levelsNow();
      const plain = new Map([...levels].map(([id, row]): [string, GrammarLevel] => [id.slice(id.lastIndexOf(':') + 1), row]));
      let seen = 0;
      for (let q = 0; q < 10 && !screen.queryByTestId('score'); q += 1) {
        await screen.findByTestId('drill-word');
        const code = codeOnScreen();
        expect(ideasOf(code), code).not.toContain('mood-participle');
        expect(formPasses(code, plain, 'solid'), code).toBe(true);
        seen += 1;
        await answerQuestion(() => true);
        await waitFor(() => expect(screen.queryByTestId('score') ?? screen.queryByTestId('drill-word')).not.toBeNull());
      }
      expect(seen).toBe(10);
    });
  });

  Scenario('The idea he is learning now comes first when Grammar takes the frontier', ({ Given, And, When, Then }) => {
    Given('Lampas is opened for the first time with every idea solid but the aorist, which he is learning now', () => openWithLevels(['tense-aorist']));
    And('the Weave\'s Grammar is Solid and frontier', () => setWeaveGrammar('solid+frontier'));
    When('he opens the Parsing drill from the Test screen', openDrill);
    Then('the first form asked uses the aorist', () => {
      expect(ideasOf(codeOnScreen())).toContain('tense-aorist');
    });
  });
  Scenario('Changing Grammar on the round left unfinished draws the round again by the new setting', ({ Given, When, And, Then }) => {
    Given('Lampas is opened for the first time with every idea solid but the participle, which is at the frontier', () => openWithLevels(['mood-participle']));
    When('he opens the Parsing drill from the Test screen', openDrill);
    And('he answers one step and goes back to Test', async () => {
      await answer(true);
      await user.click(await waitFor(() => getButton('‹ Test')));
    });
    And('he opens the Parsing drill from the Test screen again', async () => {
      await user.click(await waitFor(() => getButton('Parsing drill: Romans 8')));
      await screen.findByRole('heading', { name: 'Parsing drill' });
    });
    Then('the drill offers Resume and New round', async () => {
      expect(await screen.findByText('Round left unfinished')).toBeInTheDocument();
      expect(getButton('Resume')).toBeInTheDocument();
      expect(getButton('New round')).toBeInTheDocument();
    });
    When('he taps Solid on the drill\'s Grammar row', async () => {
      const row = await within(screen.getByTestId('drill-settings')).findByRole('group', { name: 'Grammar' });
      await user.click(getButton('Solid', row));
    });
    Then('the drill no longer offers Resume', async () => {
      await screen.findByTestId('drill-word');
      expect(queryButton('Resume')).toBeNull();
      expect(screen.queryByText('Round left unfinished')).toBeNull();
    });
    And('no form asked in the whole round needs the participle', async () => {
      for (let q = 0; q < 10 && !screen.queryByTestId('score'); q += 1) {
        await screen.findByTestId('drill-word');
        expect(ideasOf(codeOnScreen()), codeOnScreen()).not.toContain('mood-participle');
        await answerQuestion(() => true);
        await waitFor(() => expect(screen.queryByTestId('score') ?? screen.queryByTestId('drill-word')).not.toBeNull());
      }
    });
  });
});
