// features/steps/word-help.steps.tsx — runs features/word-help.feature: the word sheet's Help with this word row (Grammar,
// Sound it out), the Talk sheet it opens on the word's verse with a first turn already sent, the focus the bible-talk grist
// carries, the word and its syllables said in Greek (a fake engine, tests/support/fake-speech.ts) and the fake Postern
// (tests/support/fake-postern.ts) that opens the grist and answers it.
import '@testing-library/react/dont-cleanup-after-each';
import { act, render, screen, cleanup, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, expect, vi } from 'vitest';
import { loadFeature, describeFeature } from '@amiceli/vitest-cucumber';
import { readFileSync } from 'node:fs';
import { App } from '../../src/App';
import { DEVICE_KEY_STORAGE_KEY } from '../../src/config';
import { type Chapter, markSupplied } from '../../src/data/chapter';
import { db } from '../../src/data/db';
import { clearBus, subscribe, type EventOf } from '../../src/events/bus';
import { expectPublished } from '../../tests/support/published';
import { stopReading } from '../../src/speech/readAloud';
import { respellModern } from '../../src/speech/schemes/modern';
import { greekSyllables, stressedSyllable } from '../../src/speech/greekSyllables';
import { tutorTimings } from '../../src/services/tutor';
import { stubChapterFetch } from '../../tests/support/chapter-fetch';
import { GRAMMAR_HELP_ANSWER, makeFakePostern, POSTERN_ORIGIN, SOUND_HELP_ANSWER, type FakePostern } from '../../tests/support/fake-postern';
import { ENGLISH_VOICE, GREEK_VOICE, HEBREW_VOICE, type FakeSynth, stubSpeech } from '../../tests/support/fake-speech';
import { seedHisWords } from '../../tests/support/his-words';
import { asSpoken } from '../../tests/support/lone-word';
import { settingsAtLevels } from './levels';
import { talksStored } from '../../tests/support/talk-stored';
import { closeDatabase } from './close-database';

const chapter = JSON.parse(readFileSync('public/data/rom/8.json', 'utf8')) as Chapter;
const verse28 = chapter.verses.find((v) => v.n === 28);
if (!verse28) throw new Error('no verse 28');
const greekOf28 = verse28.g.map((w) => w.t).join(' ');
const englishOf28 = verse28.e.map(markSupplied).join(' ');

afterAll(async () => {
  cleanup();
  stopReading();
  vi.unstubAllGlobals();
  await closeDatabase();
});

const user = userEvent.setup();
const PHONE_KEY = '00'.repeat(31) + '02';
const FORM = 'συνεργεῖ';
const LEMMA = 'συνεργέω';
const PARSE = 'verb, present active indicative, 3rd person singular';
let fake: FakePostern;
let synth: FakeSynth | undefined;
let heard: EventOf<'word-help'>[] = [];

/** `place` is the address to open on ('' for Romans 8), `settings` are saved before the app opens; `speaks` 'hebrew' is a phone with a Hebrew voice too. */
async function open(configure: (f: FakePostern) => void, speaks: boolean | 'hebrew' = false, place = '', settings: Record<string, string> = {}): Promise<void> {
  cleanup();
  await talksStored();
  stopReading();
  clearBus();
  vi.unstubAllGlobals();
  synth = speaks ? stubSpeech(speaks === 'hebrew' ? [GREEK_VOICE, ENGLISH_VOICE, HEBREW_VOICE] : [GREEK_VOICE, ENGLISH_VOICE]) : undefined;
  heard = [];
  window.localStorage.clear();
  window.localStorage.setItem(DEVICE_KEY_STORAGE_KEY, PHONE_KEY);
  window.location.hash = place;
  tutorTimings.pollMs = 20;
  fake = makeFakePostern();
  configure(fake);
  stubChapterFetch();
  const chapterFetch = globalThis.fetch;
  vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) =>
    String(input).startsWith(POSTERN_ORIGIN) ? fake.fetch(input, init) : chapterFetch(input, init),
  );
  await db.open();
  await Promise.all([db.words.clear(), db.meta.clear(), db.settings.clear(), db.talks.clear()]);
  await seedHisWords();
  for (const [key, value] of Object.entries(settings)) await db.settings.put({ key, value });
  render(<App />);
  await waitFor(() => expect(document.querySelectorAll('[data-verse]').length).toBeGreaterThan(0));
  await waitFor(async () => expect(await db.words.count()).toBeGreaterThan(0));
  subscribe('word-help', (event) => heard.push(event));
}

const verseEl = (n: number): HTMLElement => {
  const el = document.querySelector<HTMLElement>(`[data-verse="${n}"]`);
  if (!el) throw new Error(`no verse ${n} on screen`);
  return el;
};
const wordSheet = () => screen.getByRole('dialog', { name: 'Word' });
const talkSheet = () => screen.getByRole('dialog', { name: /^Talk about / });
const turns = () => Array.from(talkSheet().querySelectorAll<HTMLElement>('[data-turn]'));
const received = (i: number) => {
  const got = fake.received[i];
  if (!got) throw new Error(`the mill received no grist number ${i + 1}`);
  return got;
};
type Focus = { form: string; lemma: string; parse: string; kind: string };
const focusOf = (i: number) => received(i).input.focus as Focus | undefined;

async function tapsWord(text: string, verse: number): Promise<void> {
  await user.click(within(verseEl(verse)).getByRole('button', { name: text }));
  await screen.findByRole('dialog', { name: 'Word' });
}
const tapsHelp = (name: 'Grammar' | 'Sound it out' | 'Syllables and sounds') => async (): Promise<void> => {
  await user.click(within(wordSheet()).getByRole('button', { name }));
};
const grists = (count: number) => async (): Promise<void> => {
  await waitFor(() => expect(fake.received).toHaveLength(count));
  for (const got of fake.received) expect(got.grist).toMatchObject({ app: 'lampas', kind: 'bible-talk', v: '1' });
};
const hasFocus = (kind: 'grammar' | 'sound') => async (_: unknown, form: string, lemma: string, parse: string): Promise<void> => {
  await waitFor(() => expect(fake.received.length).toBeGreaterThan(0));
  // a sound question also carries the app's respelling of the word (mw-5r3p30.241) and its syllables and stress (mw-5r3p30.274), a grammar one does not
  const syllables = greekSyllables(form);
  expect(focusOf(0)).toEqual(kind === 'sound' ? { form, lemma, parse, kind, respelling: respellModern(form), syllables, stress: stressedSyllable(syllables) } : { form, lemma, parse, kind });
};
const answerShows = async (): Promise<void> => {
  await waitFor(() => expect(turns()).toHaveLength(1));
  expect(turns()[0].querySelector('[data-talk-q]')).toHaveTextContent(String(received(0).input.question));
  expect(turns()[0]).toHaveTextContent(GRAMMAR_HELP_ANSWER.answer);
};
const grammarAnswer = (f: FakePostern): void => void (f.autoReply = { status: 'answered', answer: GRAMMAR_HELP_ANSWER });

const feature = await loadFeature('features/word-help.feature');

describeFeature(feature, ({ Scenario }) => {
  Scenario('Grammar on the word sheet of a verb in 8:28 opens the Talk sheet and sends a bible-talk grist whose input carries a grammar focus and the verse', ({ Given, And, When, Then }) => {
    Given('Lampas is opened on Romans 8 with word help behind a fake Postern', () => open(grammarAnswer));
    And('he taps {string} in verse {int}', (_, text: string, verse: number) => tapsWord(text, verse));
    Then('the word sheet shows a Help with this word row with Grammar and Sound it out', () => {
      const row = within(wordSheet()).getByRole('group', { name: 'Help with this word' });
      expect(within(row).getByRole('button', { name: 'Grammar' })).toBeInTheDocument();
      expect(within(row).getByRole('button', { name: 'Sound it out' })).toBeInTheDocument();
    });
    When('he taps Grammar on the word sheet', tapsHelp('Grammar'));
    Then('the word sheet is gone and the sheet is titled {string}', async (_, title: string) => {
      await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Word' })).toBeNull());
      expect(talkSheet()).toHaveAccessibleName(title);
    });
    And('the mill received {int} grist for the lampas app, kind bible-talk', (_, count: number) => grists(count)());
    And('the grist carries the focus form {string}, lemma {string}, parse {string} and kind grammar', hasFocus('grammar'));
    And('the grist carries the reference {string} and the Greek and the English of verse 28', (_, reference: string) => {
      const { input } = received(0);
      expect(input.reference).toBe(reference);
      expect(input.greek).toBe(greekOf28);
      expect(input.english).toBe(englishOf28);
    });
    And('the grist question names the word, its lemma, its parsing and the reference and asks to explain the grammar', () => {
      const question = String(received(0).input.question);
      for (const part of [FORM, LEMMA, PARSE, 'Romans 8:28', 'Explain the grammar of this form and what I need to know to read it']) expect(question).toContain(part);
    });
    And('a word-help event for grammar on {string} in verse {int} was published', async (_, form: string, verse: number) => {
      await expectPublished(() => heard, [{ kind: 'word-help', help: 'grammar', form, lemma: LEMMA, parse: PARSE, chapter: 8, verse }]);
    });
  });

  Scenario('Sound it out sends kind sound, and the word is spoken in Greek before the answer and once per syllable after it', ({ Given, And, When, Then }) => {
    Given('Lampas is opened on Romans 8 with word help behind a fake Postern that holds its answers and a phone that speaks Greek', () => open((f) => void (f.autoReply = undefined), true));
    And('he taps {string} in verse {int}', (_, text: string, verse: number) => tapsWord(text, verse));
    When('he taps Sound it out on the word sheet', tapsHelp('Sound it out'));
    Then('the mill received {int} grist for the lampas app, kind bible-talk', (_, count: number) => grists(count)());
    And('the grist carries the focus form {string}, lemma {string}, parse {string} and kind sound', hasFocus('sound'));
    And('the grist carries the pronunciation {string} and the respelling {string}', (_, pronunciation: string, respelling: string) => {
      expect(received(0).input.pronunciation).toBe(pronunciation);
      expect(focusOf(0)).toMatchObject({ respelling });
    });
    And('the grist question asks to pronounce the word, its syllables and how each sounds', () => {
      const question = String(received(0).input.question);
      for (const part of [FORM, LEMMA, PARSE, 'Romans 8:28', 'Help me pronounce this word: its syllables and how each sounds']) expect(question).toContain(part);
    });
    And('the word {string} was spoken in Greek, slowly, before any answer', (_, word: string) => {
      const engine = synth as FakeSynth;
      expect(engine.spoken).toHaveLength(1);
      expect(engine.spoken[0].text).toBe(asSpoken(word));
      expect(engine.spoken[0].lang).toBe('el-GR');
      expect(engine.spoken[0].rate).toBeLessThan(1);
    });
    When('the tutor answers', () => fake.answer({ status: 'answered', answer: SOUND_HELP_ANSWER }));
    Then('the Greek syllables {string}, {string} and {string} are spoken one after another in Greek, slowly', async (_, a: string, b: string, c: string) => {
      const engine = synth as FakeSynth;
      // the package queues the syllables at once, one sentence each; the phone says them one after another
      await waitFor(() => expect(engine.spoken).toHaveLength(4));
      for (const [i, syllable] of [a, b, c].entries()) {
        const spoken = engine.spoken[i + 1];
        expect(spoken.text).toBe(syllable);
        expect(spoken.lang).toBe('el-GR');
        expect(spoken.rate).toBeLessThan(1);
        expect(engine.speaking).toBe(true);
        act(() => engine.finish());
      }
      expect(engine.spoken).toHaveLength(4);
      expect(engine.speaking).toBe(false);
    });
  });

  Scenario('Sound it out reads the app\'s own syllables when the tutor\'s cut a diphthong in two', ({ Given, And, When, Then }) => {
    Given('Lampas is opened on Romans 8 with word help behind a fake Postern that holds its answers and a phone that speaks Greek', () => open((f) => void (f.autoReply = undefined), true));
    And('he taps {string} in verse {int}', (_, text: string, verse: number) => tapsWord(text, verse));
    When('he taps Sound it out on the word sheet', tapsHelp('Sound it out'));
    Then('the mill received {int} grist for the lampas app, kind bible-talk', (_, count: number) => grists(count)());
    When('the tutor answers with the syllables {string}, {string}, {string} and {string}', (_, a: string, b: string, c: string, d: string) =>
      fake.answer({ status: 'answered', answer: { ...SOUND_HELP_ANSWER, syllables: [a, b, c, d] } }),
    );
    Then('the Greek syllables {string}, {string} and {string} are spoken one after another in Greek, slowly', async (_, a: string, b: string, c: string) => {
      const engine = synth as FakeSynth;
      await waitFor(() => expect(engine.spoken).toHaveLength(4));
      expect(engine.spoken.slice(1).map((u) => u.text.normalize('NFC'))).toEqual([a, b, c].map((s) => s.normalize('NFC')));
    });
  });

  Scenario('The answer shows in the Talk sheet and the conversation continues by text', ({ Given, And, When, Then }) => {
    Given('Lampas is opened on Romans 8 with word help behind a fake Postern', () => open(grammarAnswer));
    And('he taps {string} in verse {int}', (_, text: string, verse: number) => tapsWord(text, verse));
    And('he taps Grammar on the word sheet', tapsHelp('Grammar'));
    Then('the answer shows in the Talk sheet under the question about the word', answerShows);
    When('he sends {string}', async (_, question: string) => {
      await user.type(within(talkSheet()).getByRole('textbox', { name: 'Your message' }), question);
      await user.click(within(talkSheet()).getByRole('button', { name: 'Send' }));
    });
    Then('the mill received {int} grists for the lampas app, kind bible-talk', (_, count: number) => grists(count)());
    And('the second grist carries no focus and the first turn as the earlier turn', () => {
      expect(focusOf(1)).toBeUndefined();
      expect(received(1).input.question).toBe('What does the subject do?');
      expect(received(1).input.history).toEqual([{ q: received(0).input.question, a: GRAMMAR_HELP_ANSWER.answer }]);
    });
  });

  Scenario('An unreachable backend shows Could not reach with Retry', ({ Given, And, When, Then }) => {
    Given('Lampas is opened on Romans 8 with word help behind a fake Postern that cannot be reached', () =>
      open((f) => {
        grammarAnswer(f);
        f.down = true;
      }),
    );
    And('he taps {string} in verse {int}', (_, text: string, verse: number) => tapsWord(text, verse));
    When('he taps Grammar on the word sheet', tapsHelp('Grammar'));
    Then('the sheet says {string} with a Retry button', async (_, title: string) => {
      const alert = await within(talkSheet()).findByRole('alert');
      expect(alert).toHaveTextContent(title);
      expect(within(alert).getByRole('button', { name: 'Retry' })).toBeInTheDocument();
    });
    When('the backend comes back and he taps Retry', async () => {
      fake.down = false;
      await user.click(within(talkSheet()).getByRole('button', { name: 'Retry' }));
    });
    Then('the answer shows in the Talk sheet under the question about the word', answerShows);
    And('the retried grist carries the same grammar focus', () => {
      expect(focusOf(0)).toEqual({ form: FORM, lemma: LEMMA, parse: PARSE, kind: 'grammar' });
    });
  });

  // a Hebrew word of Jonah 1 (the copy of the built chapter in tests/fixtures/data), in the Hebrew view, with the Hebrew dial at All
  const HEBREW = { ...settingsAtLevels({ hebrew: 5 }), readerView: 'greek' };
  const HE_FORM = 'נִינְוֵה';
  const HE_PARSE = 'Noun - proper - feminine singular';
  const tapsHebrewWord = async (_: unknown, text: string, verse: number): Promise<void> => {
    await user.click(await within(verseEl(verse)).findByText((_c, el) => el?.hasAttribute('data-word') === true && (el.textContent ?? '').replace(/\s+/g, ' ').trim() === text));
    await screen.findByRole('dialog', { name: 'Word' });
  };
  const hasHebrewFocus = (kind: 'grammar' | 'sound') => async (_: unknown, form: string, lemma: string, parse: string): Promise<void> => {
    await waitFor(() => expect(fake.received.length).toBeGreaterThan(0));
    expect(focusOf(0)).toEqual({ form, lemma, parse, kind, language: 'he' });
    expect(HE_FORM).toBe(form);
    expect(parse).toBe(HE_PARSE);
  };

  Scenario('Grammar on the word sheet of a Hebrew word sends a grammar focus in Hebrew', ({ Given, And, When, Then }) => {
    Given('Lampas is opened on Jonah 1 with word help behind a fake Postern, in the Hebrew view', () => open(grammarAnswer, false, '#/?b=jon&c=1', HEBREW));
    And('he taps the Hebrew word {string} in verse {int}', tapsHebrewWord);
    When('he taps Grammar on the word sheet', tapsHelp('Grammar'));
    Then('the word sheet is gone and the sheet is titled {string}', async (_, title: string) => {
      await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Word' })).toBeNull());
      expect(talkSheet()).toHaveAccessibleName(title);
    });
    And('the mill received {int} grist for the lampas app, kind bible-talk', (_, count: number) => grists(count)());
    And('the grist carries the Hebrew focus form {string}, lemma {string}, parse {string} and kind grammar', hasHebrewFocus('grammar'));
    And('the grist carries the Hebrew of the verse and the reference {string}', (_, reference: string) => {
      const { input } = received(0);
      expect(input.reference).toBe(reference);
      expect(String(input.hebrew)).toContain(HE_FORM);
      expect('greek' in input).toBe(false);
    });
    And('the grist question names the word, its lemma, its parsing and the reference and asks to explain the grammar', () => {
      const question = String(received(0).input.question);
      for (const part of [HE_FORM, HE_PARSE, 'Jonah 1:2', 'Explain the grammar of this form and what I need to know to read it']) expect(question).toContain(part);
    });
  });

  Scenario('Syllables and sounds on a Hebrew word sends a sound focus in Hebrew, and the word is said in Hebrew before the answer', ({ Given, And, When, Then }) => {
    Given('Lampas is opened on Jonah 1 with word help behind a fake Postern that holds its answers and a phone that speaks Hebrew', () =>
      open((f) => void (f.autoReply = undefined), 'hebrew', '#/?b=jon&c=1', HEBREW),
    );
    And('he taps the Hebrew word {string} in verse {int}', tapsHebrewWord);
    When('he taps Syllables and sounds on the word sheet', tapsHelp('Syllables and sounds'));
    Then('the mill received {int} grist for the lampas app, kind bible-talk', (_, count: number) => grists(count)());
    And('the grist carries the Hebrew focus form {string}, lemma {string}, parse {string} and kind sound', hasHebrewFocus('sound'));
    And('that focus carries no Greek respelling or syllables', () => {
      expect(focusOf(0)).not.toHaveProperty('respelling');
      expect(focusOf(0)).not.toHaveProperty('syllables');
    });
    And('the grist question asks to pronounce the Hebrew word, its syllables in Hebrew letters and how each sounds', () => {
      const question = String(received(0).input.question);
      for (const part of [HE_FORM, 'Jonah 1:2', 'Help me pronounce the Hebrew word', 'its syllables in Hebrew letters and how each sounds']) expect(question).toContain(part);
    });
    And('the word {string} was spoken in Hebrew, slowly, before any answer', (_, word: string) => {
      const engine = synth as FakeSynth;
      expect(engine.spoken).toHaveLength(1);
      expect(engine.spoken[0].text).toBe(word);
      expect(engine.spoken[0].lang).toBe('he-IL');
      expect(engine.spoken[0].rate).toBeLessThan(1);
    });
  });
});
