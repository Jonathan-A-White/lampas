// features/steps/septuagint.steps.tsx — runs features/septuagint.feature: the Reader reads an Old Testament book in the Septuagint (mw-u2w5klk.11). The chapters are the fixtures in
// tests/fixtures/data-lxx (Genesis 1 and Greek Psalm 22, built by scripts/data-build-lxx.ts); Genesis 1 in the Hebrew is tests/fixtures/data/gen/1.json; Isaiah is not in the Septuagint's index.
import '@testing-library/react/dont-cleanup-after-each';
import { render, screen, cleanup, waitFor, within } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import userEvent from '@testing-library/user-event';
import { afterAll, expect, vi } from 'vitest';
import { loadFeature, describeFeature } from '@amiceli/vitest-cucumber';
import { App } from '../../src/App';
import { DEVICE_KEY_STORAGE_KEY } from '../../src/config';
import { BOOKS } from '../../src/data/books';
import { db } from '../../src/data/db';
import { ENGLISH_READER, putAtLevels, settingsAtLevels } from './levels';
import { loadChapter, type Chapter } from '../../src/data/chapter';
import { alignChapter } from '../../scripts/lxx/align';
import { LADDER } from '../../src/data/grammar/ladder';
import { buildTapForm } from '../../src/data/grammar/questions';
import { mulberry32 } from '../../src/data/quiz';
import { setResourceOn } from '../../src/data/repositories';
import { clearBus } from '../../src/events/bus';
import { forgetTrail } from '../../src/nav/lastRoute';
import { stopReading } from '../../src/speech/readAloud';
import { tutorTimings } from '../../src/services/tutor';
import { stubChapterFetch } from '../../tests/support/chapter-fetch';
import { findButton } from '../../tests/support/find-button';
import { stayDownPastLongPress } from '../../tests/support/finger-down';
import { asSpoken } from '../../tests/support/lone-word';
import { GRAMMAR_HELP_ANSWER, makeFakePostern, POSTERN_ORIGIN, type FakePostern } from '../../tests/support/fake-postern';
import { ENGLISH_VOICE, GREEK_VOICE, stubSpeech, type FakeSynth } from '../../tests/support/fake-speech';
import { closeDatabase } from './close-database';
import { DEFAULT_SEPTUAGINT_BIBLE } from '../../src/resources/logosBible';
import { keepImport } from '../../tests/support/logos-import';

const GENESIS_GREEK_DIAGRAM = (JSON.parse(readFileSync('tests/fixtures/diagrams/gen-1-1-septuagint.json', 'utf8')) as { diagram: unknown }).diagram;
const user = userEvent.setup();
const PHONE_KEY = '00'.repeat(31) + '02';
let fake: FakePostern | undefined;
let synth: FakeSynth | undefined;

afterAll(async () => {
  cleanup();
  stopReading();
  clearBus();
  vi.unstubAllGlobals();
  await closeDatabase();
});

const squash = (s: string | null | undefined): string => (s ?? '').replace(/\s+/g, ' ').trim();

/** What else a scenario's phone has: the Strong's study resource on, a Greek voice, a tutor behind a fake Postern (a licensed phone). */
interface Extras {
  strongs?: boolean;
  speech?: boolean;
  tutor?: boolean;
  /** the tutor answers the sentence-diagram grind with Genesis 1:1 drawn from Swete's Greek (tests/fixtures/diagrams/gen-1-1-septuagint.json) */
  diagram?: boolean;
  /** open the app at this hash route instead of the chapter, and seed the schedule row of a memorized verse first: its id, step */
  memorize?: { id: string; step: number };
  /** the Septuagint's Genesis 1 is the one `lxx:ship` writes, its English cut into chunks aligned to the Greek words (scripts/lxx/align.ts), where the fixture holds one chunk a verse */
  aligned?: boolean;
  /** Logos is linked (Settings > Study resources), so the door of a chapter not shipped opens in his Septuagint there */
  logos?: boolean;
  /** the index ships Genesis 1 to 6 (each file is the fixture's Genesis 1 numbered as that chapter) and no other book, as `lxx:ship` writes it (mw-u2w5klk.265) */
  genesisOneToSix?: boolean;
  /** lemmas he has solid */
  solid?: string[];
  /** a tutor behind the fake Postern that explains these words (a TalkAnswer's `words`) in answer to whatever is asked */
  explains?: { greek: string; lemma: string; note: string }[];
  /** every word of Genesis 1 with this lemma is a guess (y 'g'), so the chapter has the lemma only as guessed words */
  guessed?: string;
  /** the phone is offline: navigator.onLine is false and every fetch of the Septuagint (its index too) fails; 'file' keeps the index and fails Genesis 1's file (mw-u2w5klk.18) */
  network?: 'off' | 'file';
}

/** Opens the app on a chapter (the address names it) with the Septuagint set as given and these settings saved. */
let offlineSpy: { mockRestore(): void } | undefined;
async function openOn(title: string, septuagint: 'on' | 'off', settings: Record<string, string> = {}, extras: Extras = {}): Promise<void> {
  offlineSpy?.mockRestore();
  offlineSpy = undefined;
  cleanup();
  stopReading();
  clearBus();
  forgetTrail();
  localStorage.clear();
  vi.unstubAllGlobals();
  document.documentElement.removeAttribute('data-theme');
  synth = extras.speech ? stubSpeech([GREEK_VOICE, ENGLISH_VOICE]) : undefined;
  fake = undefined;
  stubChapterFetch();
  if (extras.tutor) {
    localStorage.setItem(DEVICE_KEY_STORAGE_KEY, PHONE_KEY);
    tutorTimings.pollMs = 20;
    const postern = makeFakePostern();
    postern.autoReply = { status: 'answered', answer: extras.explains ? { answer: 'These are the words.', words: extras.explains } : GRAMMAR_HELP_ANSWER };
    if (extras.diagram) postern.replyFor = (_input, kind) => (kind === 'sentence-diagram' ? { status: 'answered', answer: GENESIS_GREEK_DIAGRAM } : undefined);
    fake = postern;
    const chapterFetch = globalThis.fetch;
    vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) => (String(input).startsWith(POSTERN_ORIGIN) ? postern.fetch(input, init) : chapterFetch(input, init)));
  }
  if (extras.aligned) {
    const chapterFetch = globalThis.fetch;
    const lexicon = JSON.parse(readFileSync('tests/fixtures/data-lxx/lexicon-grc-lxx.json', 'utf8')) as Record<string, { g?: string }>;
    const gen1 = alignChapter(JSON.parse(readFileSync('tests/fixtures/data-lxx/gen/1.json', 'utf8')) as Chapter, (lemma) => lexicon[lemma]?.g ?? '').chapter;
    vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) =>
      String(input).startsWith('/data-lxx/gen/1.json') ? Promise.resolve(new Response(JSON.stringify(gen1), { status: 200, headers: { 'Content-Type': 'application/json' } })) : chapterFetch(input, init),
    );
  }
  if (extras.network) {
    const chapterFetch = globalThis.fetch;
    const failing = extras.network === 'off' ? (url: string) => url.startsWith('/data-lxx/') : (url: string) => url.startsWith('/data-lxx/gen/1.json');
    vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) => (failing(String(input)) ? Promise.reject(new TypeError('Failed to fetch')) : chapterFetch(input, init)));
    if (extras.network === 'off') offlineSpy = vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false);
  }
  if (extras.genesisOneToSix) {
    const chapterFetch = globalThis.fetch;
    const fill = <T,>(n: number, v: T): T[] => Array.from({ length: n }, () => v);
    const fixture = JSON.parse(readFileSync('tests/fixtures/data-lxx/gen/1.json', 'utf8')) as Chapter;
    const shipped = {
      sources: {},
      books: [{ code: 'gen', name: 'Genesis', lampas: 'gen', lang: 'grc', chapters: 50, shipped: [1, 2, 3, 4, 5, 6], verses: [31, 31, 31, 31, 31, 31, ...fill(44, 0)], fingerprints: fill(50, ''), lampasChapters: [[1], [2], [3], [4], [5], [6], ...fill<number[]>(44, [])] }],
    };
    const json = (body: unknown): Response => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
    vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === '/data-lxx/index.json') return Promise.resolve(json(shipped));
      const at = /^\/data-lxx\/gen\/([2-6])\.json/.exec(url);
      if (!at) return chapterFetch(input, init);
      const n = Number(at[1]);
      return Promise.resolve(json({ ...fixture, chapter: n, verses: fixture.verses.map((v) => ({ ...v, ref: { ...v.ref, chapter: n } })) }));
    });
  }
  if (extras.guessed) {
    const chapterFetch = globalThis.fetch;
    const lemma = extras.guessed;
    vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
      const response = await chapterFetch(input, init);
      if (!String(input).startsWith('/data-lxx/gen/1.json')) return response;
      const gen1 = (await response.json()) as Chapter;
      const guess = { ...gen1, verses: gen1.verses.map((v) => ({ ...v, g: v.g.map((w) => (w.l === lemma ? { ...w, y: 'g', c: 0.4 } : w)) })) };
      return new Response(JSON.stringify(guess), { status: 200, headers: { 'Content-Type': 'application/json' } });
    });
  }
  const at = title.lastIndexOf(' ');
  const book = BOOKS.find((b) => b.name === title.slice(0, at));
  if (!book) throw new Error(`no book ${title}`);
  window.history.replaceState(null, '', `/#/?b=${book.code}&c=${title.slice(at + 1)}`);
  await db.open();
  await Promise.all([db.words.clear(), db.meta.clear(), db.settings.clear()]);
  // the Hebrew view of a chapter needs the Hebrew dial (mw-gdcyf98.3): these scenarios are of a phone with Hebrew All in, and the Greek dial unplaced (All in)
  await putAtLevels({ hebrew: 5 }, ENGLISH_READER);
  await db.settings.put({ key: 'septuagint', value: septuagint });
  for (const [key, value] of Object.entries(settings)) await db.settings.put({ key, value });
  if (extras.strongs) await setResourceOn('strongs', true);
  if (extras.logos) {
    await setResourceOn('logos', true);
    // the Septuagint he chose in Logos is in his import: the door names and opens it only then (mw-qtu3zvz.208)
    await keepImport([DEFAULT_SEPTUAGINT_BIBLE, ...(settings.logosBibleSeptuagint ? [String(settings.logosBibleSeptuagint)] : [])]);
  }
  if (extras.diagram) window.localStorage.setItem('lampas.welcome', 'done');
  if (extras.memorize) {
    await db.reviews.put({ kind: 'verse', id: extras.memorize.id, step: extras.memorize.step, due: Date.now() - 1000, lastWhen: Date.now() - 86_400_000, lapses: 0, rights: 0 });
    window.history.replaceState(null, '', `/#/memorize/${extras.memorize.id.replace(/^[a-z]+:/, '')}/${extras.memorize.id.split(':')[0]}`);
  }
  for (const lemma of extras.solid ?? []) await db.words.put({ lemma, lang: 'grc', lemmas: [lemma], gloss: lemma, lesson: 0, source: 'frontier', state: 'solid', since: Date.now() });
  render(<App />);
  if (!extras.memorize && extras.network !== 'file') await waitFor(() => expect(document.querySelectorAll('[data-verse]').length).toBeGreaterThan(0));
}

const verseEl = (n: number): HTMLElement => {
  const el = document.querySelector<HTMLElement>(`[data-verse="${n}"]`);
  if (!el) throw new Error(`no verse ${n} on screen`);
  return el;
};
const switchEl = (): HTMLElement => screen.getByRole('group', { name: 'Language' });

const feature = await loadFeature('features/septuagint.feature');

/** The Verse view that is open */
const verseView = (): HTMLElement => screen.getByRole('region', { name: 'Verse view' });

describeFeature(feature, ({ Scenario }) => {
  const noEnglishUnder = (): void => {
    expect(verseEl(1).querySelector('[data-lxx-english]')).toBeNull();
    expect(squash(verseEl(1).textContent)).not.toContain('In the beginning God made');
  };
  const switchOffers = async (_: unknown, a: string, b: string): Promise<void> => {
    await waitFor(() => expect(within(switchEl()).getAllByRole('button').map((x) => x.textContent)).toEqual([a, b]));
  };
  const subtitleReads = async (_: unknown, text: string): Promise<void> => {
    await waitFor(() => expect(squash(document.querySelector('[data-reader-subtitle]')?.textContent)).toBe(text));
  };
  const noSubtitle = (): void => {
    expect(document.querySelector('[data-reader-subtitle]')).toBeNull();
  };
  const titleReads = async (_: unknown, text: string): Promise<void> => {
    await waitFor(() => expect(squash(screen.getByRole('heading', { level: 1 }).textContent)).toBe(text));
  };

  Scenario('With the setting off Genesis 1 is the Hebrew', ({ Given, Then, And }) => {
    Given('Lampas is opened on Genesis 1 with the Septuagint off', () => openOn('Genesis 1', 'off'));
    Then('the language switch offers {string} and {string}', switchOffers);
    And('no header subtitle is shown', noSubtitle);
  });

  Scenario("With the setting on Genesis 1 in the Greek view is Swete's Greek alone", ({ Given, Then, And }) => {
    Given('Lampas is opened on Genesis 1 with the Septuagint on and the saved view {string}', (_: unknown, view: string) => openOn('Genesis 1', 'on', { readerView: view }));
    Then('the language switch offers {string} and {string}', switchOffers);
    And('verse 1 begins with the Greek {string}', async (_: unknown, word: string) => {
      await waitFor(() => expect(squash(verseEl(1).querySelector('[data-word="0"]')?.textContent)).toBe(word));
    });
    And('no English is under verse 1', noEnglishUnder);
    And('the header subtitle reads {string}', subtitleReads);
    And('the title reads {string}', titleReads);
  });

  Scenario('A tap on the header line opens the sheet of whose texts these are', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Genesis 1 with the Septuagint on and the saved view {string}', (_: unknown, view: string) => openOn('Genesis 1', 'on', { readerView: view }));
    When('the header subtitle is tapped', async () => {
      await user.click(await waitFor(() => document.querySelector('[data-reader-subtitle]') as HTMLElement));
    });
    Then("the sheet {string} shows the Greek, the English, the words' lemma and parsing, and the versification", async (_: unknown, title: string) => {
      const sheet = await screen.findByRole('dialog', { name: title });
      expect([...sheet.querySelectorAll('[data-lxx-source]')].map((s) => s.getAttribute('data-lxx-source'))).toEqual(['Greek', 'English', "The words' lemma and parsing", 'Versification']);
      expect(within(sheet).getByRole('link', { name: 'docs/lxx-derivation.md' })).toHaveAttribute('href', 'https://github.com/Jonathan-A-White/lampas/blob/main/docs/lxx-derivation.md');
    });
    And('Done closes the sheet', async () => {
      await user.click(screen.getByRole('button', { name: 'Done' }));
      await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Whose texts these are' })).toBeNull());
    });
  });

  Scenario("In the English view the verse is Brenton's English", ({ Given, Then }) => {
    Given('Lampas is opened on Genesis 1 with the Septuagint on and the saved view {string}', (_: unknown, view: string) => openOn('Genesis 1', 'on', { readerView: view }));
    Then('verse 1 reads {string}', async (_: unknown, text: string) => {
      await waitFor(() => expect(squash(verseEl(1).querySelector('[data-text]')?.textContent)).toBe(text));
    });
  });

  Scenario('Psalms 23 is Greek Psalm 22 and its first verse says both numbers', ({ Given, Then, And }) => {
    Given('Lampas is opened on Psalms 23 with the Septuagint on and the saved view {string}', (_: unknown, view: string) => openOn('Psalms 23', 'on', { readerView: view }));
    Then('the title reads {string}', titleReads);
    And('the number of the first verse reads {string}', (_: unknown, text: string) => {
      expect(squash(verseEl(1).querySelector('[data-verse-number]')?.textContent)).toBe(text);
    });
    And('the header subtitle reads {string}', subtitleReads);
  });

  const notReady = (): HTMLElement | null => document.querySelector<HTMLElement>('[data-septuagint-not-ready]');
  const door = (): HTMLElement | null => document.querySelector<HTMLElement>('[data-septuagint-door]');
  const openedWith = (title: string, septuagint: string, logos: string, bible?: string) =>
    openOn(title, septuagint === 'on' ? 'on' : 'off', bible ? { logosBibleSeptuagint: bible } : {}, { logos: logos === 'linked', genesisOneToSix: true });
  const theNoteReads = async (_: unknown, text: string): Promise<void> => {
    await waitFor(() => expect(squash(notReady()?.textContent)).toBe(text));
  };
  const theDoorReads = async (_: unknown, text: string): Promise<void> => {
    await waitFor(() => expect(squash(door()?.textContent)).toBe(text));
  };
  const theDoorOpens = async (_: unknown, url: string, fallback: string): Promise<void> => {
    await waitFor(() => expect(door()?.getAttribute('href')).toBe(url));
    expect(door()?.getAttribute('data-fallback')).toBe(fallback);
  };
  const noNote = async (): Promise<void> => {
    // the chapter has drawn before the absence of its note means anything
    await waitFor(() => expect(document.querySelectorAll('[data-verse]').length).toBeGreaterThan(0));
    expect(notReady()).toBeNull();
  };
  const noDoor = async (): Promise<void> => {
    await waitFor(() => expect(document.querySelectorAll('[data-verse]').length).toBeGreaterThan(0));
    // the door's reading of the index is asynchronous: wait for the note when it should be there, else give it a moment
    // a real-time wait: nothing must happen in this window (no door is drawn; the door's read of the index ends with no event when there is none)
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(door()).toBeNull();
  };

  Scenario('A shipped chapter of a partly shipped book opens in Greek as ever, with no line and no door', ({ Given, Then, And }) => {
    Given('Lampas is opened on {string} with the Septuagint {string}, Logos {string} and Genesis 1 to 6 shipped', (_: unknown, title: string, septuagint: string, logos: string) => openedWith(title, septuagint, logos));
    Then('the language switch offers {string} and {string}', switchOffers);
    And('the header subtitle reads {string}', subtitleReads);
    And('no note says the Septuagint is not ready', noNote);
    And('no door reads in the Septuagint', noDoor);
  });

  Scenario('A chapter not yet shipped is the Hebrew, says so by chapter and opens in his Septuagint in Logos', ({ Given, Then, And }) => {
    Given('Lampas is opened on {string} with the Septuagint {string}, Logos {string} and Genesis 1 to 6 shipped', (_: unknown, title: string, septuagint: string, logos: string) => openedWith(title, septuagint, logos));
    Then('the language switch offers {string} and {string}', switchOffers);
    And('the note reads {string}', theNoteReads);
    And('the door reads {string}', theDoorReads);
    And('the door opens {string} and falls back to {string}', theDoorOpens);
  });

  Scenario('A book not yet shipped says so by book and has the same door', ({ Given, Then, And }) => {
    Given('Lampas is opened on {string} with the Septuagint {string}, Logos {string} and Genesis 1 to 6 shipped', (_: unknown, title: string, septuagint: string, logos: string) => openedWith(title, septuagint, logos));
    Then('the note reads {string}', theNoteReads);
    And('the door reads {string}', theDoorReads);
    And('the door opens {string} and falls back to {string}', theDoorOpens);
  });

  Scenario('The door opens in the Septuagint he chose in Settings', ({ Given, Then, And }) => {
    Given('Lampas is opened on {string} with the Septuagint {string}, Logos {string}, the Septuagint {string} chosen and Genesis 1 to 6 shipped', (_: unknown, title: string, septuagint: string, logos: string, bible: string) =>
      openedWith(title, septuagint, logos, bible),
    );
    Then('the door reads {string}', theDoorReads);
    And('the door opens {string} and falls back to {string}', theDoorOpens);
  });

  Scenario('With Logos not linked the line stands and the door says where to link it', ({ Given, Then, And }) => {
    Given('Lampas is opened on {string} with the Septuagint {string}, Logos {string} and Genesis 1 to 6 shipped', (_: unknown, title: string, septuagint: string, logos: string) => openedWith(title, septuagint, logos));
    Then('the note reads {string}', theNoteReads);
    And('no door reads in the Septuagint', noDoor);
    And('Link Logos in Settings is offered under the note', async () => {
      await waitFor(() => expect(within(notReady()?.parentElement as HTMLElement).getByRole('link', { name: 'Link Logos in Settings' })).toBeTruthy());
    });
  });

  Scenario('With the Septuagint off neither the line nor the door shows', ({ Given, Then, And }) => {
    Given('Lampas is opened on {string} with the Septuagint {string}, Logos {string} and Genesis 1 to 6 shipped', (_: unknown, title: string, septuagint: string, logos: string) => openedWith(title, septuagint, logos));
    Then('no note says the Septuagint is not ready', noNote);
    And('no door reads in the Septuagint', noDoor);
  });

  Scenario('A book whose Septuagint is not shipped stays Hebrew and says so', ({ Given, Then, And }) => {
    Given('Lampas is opened on Isaiah 1 with the Septuagint on and the saved view {string}', (_: unknown, view: string) => openOn('Isaiah 1', 'on', { readerView: view }));
    Then('the language switch offers {string} and {string}', switchOffers);
    And('the note reads {string}', async (_: unknown, text: string) => {
      await waitFor(() => expect(squash(document.querySelector('[data-septuagint-not-ready]')?.textContent)).toBe(text));
    });
    And('no header subtitle is shown', noSubtitle);
  });

  Scenario('A chapter not shipped in a book that is shipped says the chapter, not the book', ({ Given, Then, And }) => {
    Given('Lampas is opened on Genesis 2 with the Septuagint on and the saved view {string}', (_: unknown, view: string) => openOn('Genesis 2', 'on', { readerView: view }));
    Then('the language switch offers {string} and {string}', switchOffers);
    And('the note reads {string}', async (_: unknown, text: string) => {
      await waitFor(() => expect(squash(document.querySelector('[data-septuagint-not-ready]')?.textContent)).toBe(text));
    });
    And('no header subtitle is shown', noSubtitle);
  });

  const switchOffers3 = async (_: unknown, a: string, b: string, c: string): Promise<void> => {
    await waitFor(() => expect(within(switchEl()).getAllByRole('button').map((x) => x.textContent)).toEqual([a, b, c]));
  };
  const chosenIs = (name: string) => async (): Promise<void> => {
    await waitFor(() => expect(within(switchEl()).getByRole('button', { name }).getAttribute('aria-pressed')).toBe('true'));
  };
  const noTip = (): void => {
    expect(document.querySelector('[data-hint-card="septuagint-weave"]')).toBeNull();
  };
  const versesBegin = async (_: unknown, word: string): Promise<void> => {
    await waitFor(() => expect(squash(verseEl(1).querySelector('[data-word="0"]')?.textContent)).toBe(word));
  };
  const versesRead = async (_: unknown, text: string): Promise<void> => {
    await waitFor(() => expect(squash(verseEl(1).querySelector('[data-text]')?.textContent)).toBe(text));
  };

  Scenario('With the Weave on the switch has a Weave position that draws the Greek alone and says why once', ({ Given, Then, And }) => {
    Given('Lampas is opened on Genesis 1 with the Septuagint on and the Weave {string}', (_: unknown, weave: string) => openOn('Genesis 1', 'on', { weave }));
    Then('the language switch offers {string}, {string} and {string}', switchOffers3);
    And('the Weave position is chosen', chosenIs('Weave'));
    And('verse 1 begins with the Greek {string}', versesBegin);
    And('no English is under verse 1', noEnglishUnder);
    And('the tip reads {string}', async (_: unknown, text: string) => {
      await waitFor(() => expect(squash(document.querySelector('[data-hint-card="septuagint-weave"]')?.textContent)).toContain(text));
    });
  });

  Scenario("With the Weave on the English position is Brenton's prose and the tip is not shown", ({ Given, Then, And }) => {
    Given('Lampas is opened on Genesis 1 with the Septuagint on, the Weave {string} and plain English under it', (_: unknown, weave: string) =>
      openOn('Genesis 1', 'on', { weave, readerPlain: weave }),
    );
    Then('the language switch offers {string}, {string} and {string}', switchOffers3);
    And('the English position is chosen', chosenIs('English'));
    And('verse 1 reads {string}', versesRead);
    And('no tip is shown', noTip);
  });

  Scenario('With the Weave on the Greek position is the Greek alone and the tip is not shown', ({ Given, Then, And }) => {
    Given('Lampas is opened on Genesis 1 with the Septuagint on, the Weave {string} and the saved view {string}', (_: unknown, weave: string, view: string) =>
      openOn('Genesis 1', 'on', { weave, readerView: view }),
    );
    Then('the Greek position is chosen', chosenIs('Greek'));
    And('verse 1 begins with the Greek {string}', versesBegin);
    And('no English is under verse 1', noEnglishUnder);
    And('no tip is shown', noTip);
  });

  // the Weave on a chapter whose verses carry aligned chunks (mw-u2w5klk.274.3): woven as the New Testament is, with no tip
  Scenario('With aligned chunks the Weave position weaves his solid lemmas in Greek and the tip is not shown', ({ Given, Then, And }) => {
    Given('Lampas is opened on Genesis 1 with the Septuagint on, aligned English and the Weave {string} with the lemma {string} solid', (_: unknown, weave: string, lemma: string) =>
      openOn('Genesis 1', 'on', { weave }, { aligned: true, solid: [lemma] }),
    );
    Then('the language switch offers {string}, {string} and {string}', switchOffers3);
    And('the Weave position is chosen', chosenIs('Weave'));
    And('verse 1 shows the Greek {string} woven into its English', async (_: unknown, word: string) => {
      await waitFor(() => expect(squash(verseEl(1).querySelector('[data-woven]')?.textContent)).toBe(word));
      expect(squash(verseEl(1).textContent)).toContain('In the beginning');
    });
    And('no tip is shown', noTip);
  });

  Scenario('With aligned chunks and plain English under the Weave the verse is Brenton\'s prose', ({ Given, Then, And }) => {
    Given('Lampas is opened on Genesis 1 with the Septuagint on, aligned English, the Weave {string} with the lemma {string} solid and plain English under it', (_: unknown, weave: string, lemma: string) =>
      openOn('Genesis 1', 'on', { weave, readerPlain: weave }, { aligned: true, solid: [lemma] }),
    );
    Then('the English position is chosen', chosenIs('English'));
    And('verse 1 has no Greek woven into its English', () => {
      expect(verseEl(1).querySelector('[data-woven]')).toBeNull();
    });
    And('no tip is shown', noTip);
  });

  // ---- a hold on the header's Greek / Hebrew button (mw-u2w5klk.293)
  const holds = async (_: unknown, name: string): Promise<void> => {
    const target = await waitFor(() => within(switchEl()).getByRole('button', { name }));
    await stayDownPastLongPress(() => user.pointer({ keys: '[MouseLeft>]', target }));
    await user.pointer({ keys: '[/MouseLeft]', target });
  };
  const settingIs = async (_: unknown, value: string): Promise<void> => {
    await waitFor(async () => expect((await db.settings.get('septuagint'))?.value).toBe(value));
  };
  const statusReads = async (_: unknown, text: string): Promise<void> => {
    await waitFor(() => expect(screen.getAllByRole('status').map((el) => squash(el.textContent))).toContain(text));
  };
  const opensWithOff = (title: string) => (): Promise<void> => openOn(title, 'off');

  Scenario('A hold on Hebrew in Genesis 1 turns the Septuagint on and the button reads Greek', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Genesis 1 with the Septuagint off', () => openOn('Genesis 1', 'off'));
    When('he holds {string} on the language switch', holds);
    Then('the language switch offers {string} and {string}', switchOffers);
    And('the Septuagint setting is {string}', settingIs);
    And('the status reads {string}', statusReads);
    And('the title reads {string}', titleReads);
  });

  Scenario('A hold on Greek in Genesis 1 turns the Septuagint off, keeping the source view', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Genesis 1 with the Septuagint on and the saved view {string}', (_: unknown, view: string) => openOn('Genesis 1', 'on', { readerView: view }));
    When('he holds {string} on the language switch', holds);
    Then('the language switch offers {string} and {string}', switchOffers);
    And('the Septuagint setting is {string}', settingIs);
    And('the status reads {string}', statusReads);
    And('the Hebrew position is chosen', chosenIs('Hebrew'));
  });

  Scenario('A hold on Hebrew in Psalm 23 opens Greek Psalm 22 at the same chapter', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on {string} with the Septuagint off', (_: unknown, title: string) => opensWithOff(title)());
    When('he holds {string} on the language switch', holds);
    Then('the title reads {string}', titleReads);
    And('the Septuagint setting is {string}', settingIs);
  });

  Scenario('A hold in Matthew changes nothing and says why', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on {string} with the Septuagint off', (_: unknown, title: string) => opensWithOff(title)());
    When('he holds {string} on the language switch', holds);
    Then('the Septuagint setting is {string}', settingIs);
    And('the status reads {string}', statusReads);
  });

  Scenario('A hold in a book whose Septuagint is not shipped changes nothing and says why', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on {string} with the Septuagint off', (_: unknown, title: string) => opensWithOff(title)());
    When('he holds {string} on the language switch', holds);
    Then('the Septuagint setting is {string}', settingIs);
    And('the status reads {string}', statusReads);
  });

  // ---- the word card of a Septuagint word (mw-u2w5klk.12)
  const sheet = (): HTMLElement => screen.getByRole('dialog', { name: 'Word' });
  // the card is drawn a moment after its dialog (under load, rows later still): every read of it waits and reads the dialog afresh each try (mw-fnvjof.17.317.19)
  const inCard = <T,>(read: (card: HTMLElement) => T): Promise<T> => waitFor(() => read(sheet()));
  const taps = async (_: unknown, text: string, verse: number): Promise<void> => {
    await user.click(within(verseEl(verse)).getByRole('button', { name: new RegExp(`^${text}`) }));
    await screen.findByRole('dialog', { name: 'Word' });
    await inCard((card) => within(card).getByTestId('sheet-word'));
  };
  const shows = (testId: string) => async (_: unknown, text: string): Promise<void> => {
    await inCard((card) => expect(squash(within(card).getByTestId(testId).textContent)).toBe(text));
  };
  const cardHas = async (_: unknown, name: string): Promise<void> => {
    await inCard((card) => expect(within(card).getByRole('button', { name })).toBeInTheDocument());
  };
  const cardReads = async (_: unknown, text: string): Promise<void> => {
    await inCard((card) => expect(squash(within(card).getByRole('group', { name: 'How Lampas read this word' }).querySelector('[data-reading-line]')?.textContent)).toBe(text));
  };
  const tapsOnCard = async (_: unknown, name: string): Promise<void> => {
    await user.click(await inCard((card) => within(card).getByRole('button', { name })));
  };

  Scenario('A tap on ἐποίησεν opens its card from the lemma lexicon, with no Strong\'s row and no empty Study tile', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Genesis 1 with the Septuagint on and the saved view {string} and the Strong\'s resource on', (_: unknown, view: string) => openOn('Genesis 1', 'on', { readerView: view }, { strongs: true }));
    When('he taps the word {string} in verse {int}', taps);
    Then('the card shows the Lemma {string}', shows('sheet-lemma'));
    And('the card shows the Parsing {string}', shows('sheet-parse'));
    And('the card shows the Meaning {string}', shows('sheet-gloss'));
    And('the card has {string}', cardHas);
    And('the card has no Strong\'s row and no Study tile without a link', async () => {
      // an absence is only proof once the card is drawn: wait for its last fact first
      await inCard((card) => within(card).getByTestId('sheet-gloss'));
      expect(within(sheet()).queryByTestId('sheet-strongs')).toBeNull();
      expect(within(sheet()).queryByText(/^Strong's$/)).toBeNull();
      const study = within(sheet()).queryByRole('group', { name: 'Study', exact: true });
      for (const tile of study ? within(study).queryAllByRole('link') : []) {
        expect(squash(tile.textContent), 'a Study tile with no words').not.toBe('');
        expect(tile.getAttribute('href') ?? '', 'a Study tile with no address').not.toBe('');
      }
      // the Strong's resource has nothing to link for a word with no number, so it draws no tile at all
      expect(study).toBeNull();
    });
    And('the card reads {string}', cardReads);
  });

  Scenario('Hear it on a Septuagint word says the Greek word', ({ Given, When, And, Then }) => {
    Given('Lampas is opened on Genesis 1 with the Septuagint on and the saved view {string} on a phone with a Greek voice', (_: unknown, view: string) => openOn('Genesis 1', 'on', { readerView: view }, { speech: true }));
    When('he taps the word {string} in verse {int}', taps);
    And('he taps {string} on the card', tapsOnCard);
    Then('the phone is told to speak {string} in Greek', async (_: unknown, text: string) => {
      await waitFor(() => expect(synth?.spoken.length).toBeGreaterThan(0));
      const last = synth!.spoken[synth!.spoken.length - 1];
      expect(last.text).toBe(asSpoken(text));
      expect(last.lang).toMatch(/^el/);
    });
  });

  Scenario('A guessed word is drawn with a mark, its card says it is a guess and the shared Add to my words says why it adds nothing', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Genesis 1 with the Septuagint on, every γίνομαι read only as a guess and the saved view {string}', (_: unknown, view: string) => openOn('Genesis 1', 'on', { readerView: view }, { guessed: 'γίνομαι' }));
    Then('the word {string} in verse {int} is drawn with the mark {string}', async (_: unknown, text: string, verse: number, label: string) => {
      await waitFor(() => expect(within(verseEl(verse)).getByRole('button', { name: new RegExp(`^${text}`) }).querySelector(`[role="img"][aria-label="${label}"]`)).not.toBeNull());
    });
    And('the word {string} in verse {int} is drawn without it', (_: unknown, text: string, verse: number) => {
      expect(within(verseEl(verse)).getByRole('button', { name: new RegExp(`^${text}`) }).querySelector('[role="img"]')).toBeNull();
    });
    When('he taps the word {string} in verse {int}', taps);
    Then('the card begins {string}', async (_: unknown, text: string) => {
      const first = await inCard((card) => within(card).getByTestId('sheet-guess'));
      expect(first.parentElement?.firstElementChild).toBe(first);
      expect(squash(first?.textContent)).toBe(text);
    });
    And('the card reads {string}', cardReads);
    And('the card has {string}', cardHas);
    When('he taps {string} on the card', async (_: unknown, name: string) => {
      // the control draws once it knows whether the lemma is listed
      await user.click(await within(sheet()).findByRole('button', { name }));
    });
    Then('the card says {string}', async (_: unknown, text: string) => {
      await inCard((card) => expect(squash(within(card).getByRole('status').textContent)).toBe(text));
    });
    And('the word {string} is not on his list', async (_: unknown, lemma: string) => {
      expect((await db.words.toArray()).filter((w) => w.lemma === lemma)).toEqual([]);
    });
  });

  // Swete's lacuna brackets (mw-u2w5klk.280)
  const greekOf = (n: number): string => squash(verseEl(n).querySelector('[data-text]')?.textContent);
  Scenario("Swete's lacuna brackets are not drawn in the Greek view, and a word under one opens its card", ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Genesis 1 with the Septuagint on and the saved view {string}', (_: unknown, view: string) => openOn('Genesis 1', 'on', { readerView: view }));
    Then('verse {int} shows no square bracket', (_: unknown, n: number) => {
      expect(verseEl(n).textContent).not.toMatch(/[[\]]/);
    });
    And('verse {int} reads in Greek {string}', (_: unknown, n: number, text: string) => {
      expect(greekOf(n)).toBe(text);
    });
    When('he taps the word {string} in verse {int}', taps);
    Then('the card shows the Lemma {string}', shows('sheet-lemma'));
  });

  Scenario('With Show manuscript gaps on the Greek view prints the brackets as Swete did', ({ Given, When, Then }) => {
    Given('Lampas is opened on Genesis 1 with the Septuagint on, the saved view {string} and Show manuscript gaps {string}', (_: unknown, view: string, gaps: string) => openOn('Genesis 1', 'on', { readerView: view, septuagintGaps: gaps }));
    Then('verse {int} reads in Greek {string}', (_: unknown, n: number, text: string) => {
      expect(greekOf(n)).toBe(text);
    });
    When('he taps the word {string} in verse {int}', taps);
    Then('the card shows the Lemma {string}', shows('sheet-lemma'));
  });

  Scenario('Report this reading asks the tutor about the word in its verse', ({ Given, When, And, Then }) => {
    Given('Lampas is opened on Genesis 1 with the Septuagint on and the saved view {string} and a tutor behind a fake Postern', (_: unknown, view: string) => openOn('Genesis 1', 'on', { readerView: view }, { tutor: true }));
    When('he taps the word {string} in verse {int}', taps);
    And('he taps {string} on the card', tapsOnCard);
    Then('the Talk sheet opens on Genesis 1:14 with the question {string}', async (_: unknown, question: string) => {
      const talk = await screen.findByRole('dialog', { name: 'Talk about Genesis 1:14' });
      await waitFor(() => expect(squash(talk.querySelector('[data-talk-q]')?.textContent)).toBe(question));
    });
    And('the mill received one bible-talk grist about the word as for any word question', async () => {
      await waitFor(() => expect(fake?.received).toHaveLength(1));
      const got = fake!.received[0];
      expect(got.grist).toMatchObject({ app: 'lampas', kind: 'bible-talk', v: '1' });
      expect(got.input.focus).toMatchObject({ form: 'Γενηθήτωσαν', lemma: 'γίνομαι', parse: 'verb, aorist passive imperative, 3rd person plural', kind: 'word' });
      expect(got.input.reference).toBe('Genesis 1:14');
    });
    And('the tutor\'s answer shows under the question', async () => {
      const talk = screen.getByRole('dialog', { name: 'Talk about Genesis 1:14' });
      await waitFor(() => expect(talk.querySelectorAll('[data-turn]')).toHaveLength(1));
      expect(talk.querySelector('[data-turn]')).toHaveTextContent(GRAMMAR_HELP_ANSWER.answer);
    });
  });

  // R7 (mw-u2w5klk.17)
  Scenario('Tapping a punctuated word shows its heading without the mark', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Genesis 1 with the Septuagint on and the saved view {string}', (_: unknown, view: string) => openOn('Genesis 1', 'on', { readerView: view }));
    When('he taps the word {string} in verse {int}', taps);
    Then('the card heading reads {string}', async (_: unknown, text: string) => {
      await inCard((card) => expect(squash(within(card).getByTestId('sheet-word').textContent)).toBe(text));
    });
    And('verse {int} still ends with {string}', (_: unknown, n: number, text: string) => {
      expect(greekOf(n).endsWith(text)).toBe(true);
    });
  });

  Scenario('About this reading explains the five layers and Back returns to the same card', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Genesis 1 with the Septuagint on and the saved view {string}', (_: unknown, view: string) => openOn('Genesis 1', 'on', { readerView: view }));
    When('he taps the word {string} in verse {int}', taps);
    And('he taps {string} on the card', tapsOnCard);
    Then('Help opens at the page {string}', async (_: unknown, title: string) => {
      expect(await screen.findByRole('heading', { name: title, level: 2 })).toBeInTheDocument();
      expect(window.location.hash).toBe('#/help?page=words');
    });
    And('the page names the five layers and the three confidences', () => {
      const page = squash(screen.getByRole('main').textContent);
      for (const layer of [/New Testament.s forms/, /paradigm parser/, /agreement with (its )?neighbours/, /model.s reading/, /\ba guess\b/, /\bsure\b/i, /\blikely\b/i, /\bunsure\b/i]) expect(page).toMatch(layer);
    });
    When('he taps {string} on the Help page', async (_: unknown, name: string) => {
      await user.click(screen.getByRole('button', { name }));
    });
    Then('the card of {string} is open again over the chapter', async (_: unknown, text: string) => {
      const card = await screen.findByRole('dialog', { name: 'Word' });
      expect(squash(within(card).getByTestId('sheet-word').textContent)).toBe(text);
      expect(window.location.hash).toMatch(/^#\/\?b=gen&c=1/);
    });
    And('the card reads {string}', cardReads);
  });

  // R4's 'never quizzed' (mw-5r3p30.963): the grammar questions Review and Drill it build over a passage, here over the chapter as the app loads it with the Septuagint on
  Scenario('A grammar question over the Septuagint chapter never asks for a guessed word', ({ Given, Then, And }) => {
    let rights: string[] = [];
    Given("Lampas is opened on Genesis 1 with the Septuagint on and the saved view {string} and the chapter's grammar questions built for every idea", async (_: unknown, view: string) => {
      await openOn('Genesis 1', 'on', { readerView: view });
      const chapter: Chapter = await loadChapter('gen', 1);
      rights = [];
      for (const idea of LADDER) {
        for (let seed = 1; seed <= 20; seed += 1) {
          const q = buildTapForm(idea, [chapter], mulberry32(seed));
          if (q) rights.push(q.right);
        }
      }
    });
    Then('no question has {string}, {string} or {string} as its right answer', (_: unknown, a: string, b: string, c: string) => {
      for (const guess of [a, b, c]) expect(rights, guess).not.toContain(guess);
    });
    And('a read word of Genesis 1 is the right answer of some question', () => {
      expect(rights.length).toBeGreaterThan(0);
      expect(rights).toContain('ἐποίησεν');
    });
  });

  // R5 (mw-u2w5klk.15): Memorize and the Diagram follow the chapter's language
  Scenario('With the setting on Memorize learns Genesis 1:1 in the Greek', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Genesis 1 with the Septuagint on and Genesis 1:1 memorized in Greek at step {int}', (_: unknown, step: number) =>
      openOn('Genesis 1', 'on', settingsAtLevels({ greek: 5 }), { memorize: { id: 'el:Gen.1.1', step } }),
    );
    When('he opens its Memorize session', async () => {
      await screen.findByTestId('memorize-verse');
    });
    Then('the session says {string}', async (_: unknown, text: string) => {
      await waitFor(() => expect(squash(document.body.textContent)).toContain(text));
    });
    And('the verse is drawn left to right in Greek with {int} of its {int} words blank', async (_: unknown, blank: number, all: number) => {
      const verse = screen.getByTestId('memorize-verse');
      await waitFor(() => expect(verse.querySelectorAll('[data-token]')).toHaveLength(all));
      expect(verse).not.toHaveAttribute('dir', 'rtl');
      expect(verse.querySelectorAll('[data-blank]')).toHaveLength(blank);
      const shown = [...verse.querySelectorAll('[data-token]:not([data-blank])')].map((t) => t.getAttribute('lang'));
      expect(shown.every((lang) => lang === 'el'), 'the words shown are Greek').toBe(true);
    });
  });

  Scenario("With the setting on the Diagram of Genesis 1:1 is drawn from Swete's Greek", ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Genesis 1 with the Septuagint on and a tutor that draws Genesis 1:1', () => openOn('Genesis 1', 'on', { readerView: 'greek', ...settingsAtLevels({ greek: 5 }) }, { tutor: true, diagram: true }));
    When('he opens the Verse view of verse 1 and taps Diagram', async () => {
      await user.click(await findButton('Verse 1'));
      const view = await screen.findByRole('region', { name: 'Verse view' });
      await user.click(await findButton('Diagram', view));
    });
    Then('the pane draws the Greek diagram of Genesis 1:1', async () => {
      const pane = within(await screen.findByRole('region', { name: 'Verse view' })).getByRole('region', { name: 'Diagram' });
      expect(await within(pane).findByRole('img', { name: 'Sentence diagram of Genesis 1:1, Greek' })).toBeInTheDocument();
    });
    And('the tutor was asked once, in Greek, for the {int} words of the verse beginning {string}', (_: unknown, count: number, start: string) => {
      const asked = fake!.received.filter((r) => r.grist.kind === 'sentence-diagram');
      expect(asked).toHaveLength(1);
      expect(asked[0].input.lang).toBe('greek');
      expect(asked[0].input.ref).toBe('Genesis 1:1');
      const words = asked[0].input.words as { text: string }[];
      expect(words).toHaveLength(count);
      expect(words.map((w) => w.text).join(' ')).toMatch(new RegExp(`^${start}`));
    });
  });

  // R6 (mw-u2w5klk.16): Add to my words under a tutor's explained word
  const talkSheet = (): HTMLElement => screen.getByRole('dialog', { name: 'Talk about Genesis 1:14' });
  const answerWord = (lemma: string): HTMLElement => {
    const row = Array.from(talkSheet().querySelectorAll<HTMLElement>('[data-talk-words] > div')).find((r) => r.querySelector('dd [lang="el"]')?.textContent === lemma);
    if (!row) throw new Error(`no answer word ${lemma}`);
    return row;
  };
  const EXPLAINED = [
    { greek: 'Γενηθήτωσαν', lemma: 'γίνομαι', note: 'verb, aorist passive imperative, 3rd person plural' },
    { greek: 'κάρπιμον', lemma: 'κάρπιμος', note: 'adjective, accusative singular neuter' },
  ];
  Scenario('Add to my words on a guess-only lemma says why it did nothing, and on a read lemma that only the Septuagint has it adds it', ({ Given, When, And, Then }) => {
    Given('Lampas is opened on Genesis 1 with the Septuagint on, every γίνομαι read only as a guess and a tutor that explains the words Γενηθήτωσαν and κάρπιμον', () =>
      openOn('Genesis 1', 'on', { readerView: 'greek' }, { tutor: true, explains: EXPLAINED, guessed: 'γίνομαι' }),
    );
    When('he taps the word {string} in verse {int}', taps);
    And('he taps {string} on the card', tapsOnCard);
    And('the tutor has explained the words', async () => {
      await waitFor(() => {
        answerWord('γίνομαι');
        answerWord('κάρπιμος');
      });
    });
    And('he taps {string} on the answer word {string}', async (_: unknown, label: string, lemma: string) => {
      await user.click(await within(answerWord(lemma)).findByRole('button', { name: label }));
    });
    Then('the answer word {string} says {string}', async (_: unknown, lemma: string, text: string) => {
      await waitFor(() => expect(squash(within(answerWord(lemma)).getByRole('status').textContent)).toBe(text));
    });
    And('the answer word {string} still offers {string}', async (_: unknown, lemma: string, label: string) => {
      expect(within(answerWord(lemma)).getByRole('button', { name: label })).toBeEnabled();
    });
    And('the word {string} is not on his list', async (_: unknown, lemma: string) => {
      expect((await db.words.toArray()).filter((w) => w.lemma === lemma)).toEqual([]);
    });
    When('he adds the answer word {string} to his words', async (_: unknown, lemma: string) => {
      await user.click(await within(answerWord(lemma)).findByRole('button', { name: 'Add to my words' }));
    });
    Then('the answer word {string} shows {string}', async (_: unknown, lemma: string, label: string) => {
      await waitFor(() => expect(within(answerWord(lemma)).getByRole('button', { name: label })).toBeDisabled());
    });
    And('the word {string} is on his list once, with the gloss {string}', async (_: unknown, lemma: string, gloss: string) => {
      expect((await db.words.toArray()).filter((w) => w.lemma === lemma)).toMatchObject([{ lemma, gloss, state: 'learning' }]);
    });
  });
  Scenario("The Verse view of Psalms 23:1 is headed with Lampas's reference and the Greek address beside it, and copies with the edition named", ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Psalms 23 with the Septuagint on and the saved view {string}', (_: unknown, view: string) => openOn('Psalms 23', 'on', { readerView: view }));
    When('he opens the Verse view of verse {int}', async (_: unknown, n: number) => {
      await user.click(await screen.findByRole('button', { name: new RegExp(`^Verse ${n}\\b`) }));
      await screen.findByRole('region', { name: 'Verse view' });
    });
    Then('the Verse view is headed {string}', async (_: unknown, text: string) => {
      await waitFor(() => expect(squash(within(verseView()).getByRole('heading', { level: 2 }).textContent)).toBe(text));
    });
    And('the Verse view shows the Greek {string}', async (_: unknown, word: string) => {
      await waitFor(() => expect(squash(verseView().querySelector('[data-word="0"]')?.textContent)).toBe(word));
    });
    And('Copy puts {string} after the verse', async (_: unknown, line: string) => {
      const written: string[] = [];
      Object.defineProperty(window.navigator, 'clipboard', { configurable: true, value: { writeText: (t: string) => (written.push(t), Promise.resolve()) } });
      await user.click(await findButton('Copy', verseView));
      await waitFor(() => expect(written).toHaveLength(1));
      expect(written[0]).toContain(`\u2014 ${line}`);
    });
  });

  Scenario("The Verse view of Psalms 10 names the verse as Lampas does, though Greek 9 numbers it 22", ({ Given, When, Then }) => {
    Given('Lampas is opened on Psalms 10 with the Septuagint on and the saved view {string}', (_: unknown, view: string) => openOn('Psalms 10', 'on', { readerView: view }));
    When('he opens the Verse view of verse {int}', async (_: unknown, n: number) => {
      await user.click(await screen.findByRole('button', { name: new RegExp(`^Verse ${n}\\b`) }));
      await screen.findByRole('region', { name: 'Verse view' });
    });
    Then('the Verse view is headed {string}', async (_: unknown, text: string) => {
      await waitFor(() => expect(squash(within(verseView()).getByRole('heading', { level: 2 }).textContent)).toBe(text));
    });
  });

  Scenario('With the network off the Reader says the phone is offline and shows the Hebrew', ({ Given, Then, And }) => {
    Given('Lampas is opened on Genesis 1 with the Septuagint on, the saved view {string} and the network off', (_: unknown, view: string) => openOn('Genesis 1', 'on', { readerView: view }, { network: 'off' }));
    Then('the language switch offers {string} and {string}', switchOffers);
    And('the note reads {string}', async (_: unknown, text: string) => {
      await waitFor(() => expect(squash(document.querySelector('[data-septuagint-not-ready]')?.textContent)).toBe(text));
    });
  });

  Scenario("With the index reached and the chapter's file failing the Reader keeps the plain retry", ({ Given, Then, And }) => {
    Given("Lampas is opened on Genesis 1 with the Septuagint on, the saved view {string} and the chapter's file failing", (_: unknown, view: string) => openOn('Genesis 1', 'on', { readerView: view }, { network: 'file' }));
    Then('the Reader says {string} and offers {string}', async (_: unknown, line: string, button: string) => {
      const alert = await screen.findByRole('alert');
      expect(squash(alert.textContent)).toContain(line);
      expect(within(alert).getByRole('button', { name: button })).toBeInTheDocument();
    });
    And('no note says the Septuagint is not ready', () => {
      expect(document.querySelector('[data-septuagint-not-ready]')).toBeNull();
    });
  });
});
