// features/steps/history.steps.tsx — runs features/history.feature (mw-fi2wq9i.2, mw-fi2wq9i.3, mw-fi2wq9i.4): the real App, its picker, chapter buttons, cross-reference list, the arrows at the foot, Verse view and Settings, read aloud over the
// fake phone voice, and the stops the recorder writes; and the menu that downloads, brings in, pauses and deletes them (mw-fi2wq9i.12).
import '@testing-library/react/dont-cleanup-after-each';
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Dexie from 'dexie';
import { afterAll, expect, vi } from 'vitest';
import { loadFeature, describeFeature } from '@amiceli/vitest-cucumber';
import { App } from '../../src/App';
import { downloadSeam } from '../../src/audio/clip';
import { DEVICE_KEY_STORAGE_KEY } from '../../src/config';
import { db, type HistoryStop } from '../../src/data/db';
import { addTurn } from '../../src/data/repositories';
import { keepStops, listStops } from '../../src/data/repositories/stops';
import { clearBus } from '../../src/events/bus';
import { resume } from '../../src/history/journey';
import { setHistoryPaused } from '../../src/history/paused';
import { historyWritesSettled } from '../../src/history/recorder';
import { forgetTrail } from '../../src/nav/lastRoute';
import { openedByTutor } from '../../src/nav/readerRequest';
import { readText } from '../../src/ui/readText';
import { getReading, planOf, startReading, stopReading } from '../../src/speech/readAloud';
import { loadChapter } from '../../src/data/chapter';
import { chapterWait } from '../../src/data/chapterWait';
import { ENGLISH_VOICE, GREEK_VOICE, stubSpeech, type FakeSynth } from '../../tests/support/fake-speech';
import { navigate } from '../../tests/support/routes';
import { stubChapterFetch } from '../../tests/support/chapter-fetch';
import { getButton } from '../../tests/support/find-button';
import { allDialogs, findDialog, queryDialog } from '../../tests/support/find-dialog';
import { seedHisWords } from '../../tests/support/his-words';
import { sheetEntriesGone } from '../../tests/support/sheet-history';
import { findVerseNumber } from '../../tests/support/verse-number';
import { openTool } from '../../tests/unit/openSettings';
import { startOfDay } from '../../src/data/startOfDay';
import { tutorTimings } from '../../src/services/tutor';
import { makeFakePostern, POSTERN_ORIGIN, type FakePostern } from '../../tests/support/fake-postern';
import { showSettingsGroup } from '../../tests/support/settings-pages';
import { openTutor, queryTalkSheet } from './open-tutor';
import { closeDatabase } from './close-database';

afterAll(async () => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  await closeDatabase();
});

const user = userEvent.setup();
let synth: FakeSynth;
/** How far a step has moved the recorder's clock on. */
let skew = 0;

/** What was on screen at each write of a stop of John 1: the heading of the page, and how many verses it drew. */
const writes: Array<{ title: string; verses: number }> = [];

async function open(hash = '/', title = 'Romans 8', crossRefs = false, before: HistoryStop[] = [], mill?: FakePostern): Promise<void> {
  cleanup();
  stopReading();
  await sheetEntriesGone();
  clearBus();
  forgetTrail();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  // the chapter the app opens on is a stop after ten seconds: the clock of a scenario runs a hundred times slower, so a loaded host never crosses them
  const real = Date.now;
  const began = real();
  let last = began;
  skew = 0;
  vi.spyOn(Date, 'now').mockImplementation(() => (last = Math.max(last + 1, began + skew + Math.floor((real() - began) / 100))));
  window.localStorage.clear();
  window.localStorage.setItem(DEVICE_KEY_STORAGE_KEY, '00'.repeat(31) + '02');
  window.history.replaceState(null, '', hash);
  stubChapterFetch();
  if (mill) {
    const chapterFetch = globalThis.fetch;
    vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) => (String(input).startsWith(POSTERN_ORIGIN) ? mill.fetch(input, init) : chapterFetch(input, init)));
  }
  synth = stubSpeech([ENGLISH_VOICE, GREEK_VOICE]);
  await db.open();
  await Promise.all([db.words.clear(), db.meta.clear(), db.settings.clear(), db.talks.clear(), db.grammarKnown.clear(), db.stops.clear()]);
  await seedHisWords();
  await keepStops(before);
  if (crossRefs) await db.settings.put({ key: 'crossRefs', value: 'on' });
  writes.length = 0;
  const bulkPut = db.stops.bulkPut.bind(db.stops);
  vi.spyOn(db.stops, 'bulkPut').mockImplementation(((rows: HistoryStop[]) => {
    if (rows.some((r) => r.place.book === 'jhn')) writes.push({ title: document.querySelector('h1')?.textContent ?? '', verses: document.querySelectorAll('[data-verse]').length });
    return bulkPut(rows as Parameters<typeof bulkPut>[0]);
  }) as typeof db.stops.bulkPut);
  render(<App />);
  await onChapter(title);
}

async function onChapter(title: string): Promise<void> {
  await screen.findByRole('heading', { level: 1, name: title });
  await waitFor(() => expect(document.querySelectorAll('[data-verse]').length).toBeGreaterThan(0));
}

/** A write of John 1 was made, once the heading was there, and every one with its verses on screen. */
async function writtenAfterTheVerses(): Promise<void> {
  await historyWritesSettled();
  expect(writes.length).toBeGreaterThan(0);
  for (const written of writes) expect(written).toEqual({ title: expect.stringContaining('John 1'), verses: expect.any(Number) });
  for (const written of writes) expect(written.verses).toBeGreaterThan(0);
}

/** The Reader's next reads of Section headings are not answered until the returned function is called, as on a loaded phone: its chapter's data is here and its verses are not drawn. */
function holdSectionHeadings(): () => void {
  let release = (): void => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  const get = db.settings.get.bind(db.settings) as (key: string) => PromiseLike<unknown>;
  vi.spyOn(db.settings, 'get').mockImplementation(((key: string) => (key === 'sectionHeadings' ? Dexie.Promise.resolve(held.then(() => get(key))) : get(key))) as typeof db.settings.get);
  // the default is not drawn in its place (src/reader/useReaderSettings.ts)
  const late = chapterWait.settingMs;
  chapterWait.settingMs = 10 * 60_000;
  return () => {
    chapterWait.settingMs = late;
    release();
  };
}

/** As many frames as the recorder waits for, and more: its own clock, so no host is too slow for this wait. */
async function frames(count: number): Promise<void> {
  // a real-time wait: the window in which nothing must be written, measured in the recorder's own frames
  for (let i = 0; i < count; i += 1) await new Promise<void>((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0))); // clock: one frame as the recorder counts it
}

const dialog = () => findDialog('Choose a chapter');
const openPicker = async (): Promise<HTMLElement> => {
  await user.click(getButton(/./, screen.getByRole('heading', { level: 1 })));
  return dialog();
};

async function chooseGenesis(): Promise<void> {
  const picker = await openPicker();
  await user.click(getButton('Genesis', picker));
  await user.click(getButton('Chapter 1', picker));
  await onChapter('Genesis 1');
}

/** The Talk sheet's go to a place (src/talk/go.ts, src/Talk.tsx): a talk link. */
async function talkLink(): Promise<void> {
  act(() => openedByTutor('jhn', 1));
  await onChapter('John 1');
}

/** The same, with the verses held back: the title and the chapter's data are here, and every frame the recorder waits for has gone by. */
async function talkLinkUndrawn(): Promise<void> {
  act(() => openedByTutor('jhn', 1));
  await screen.findByRole('heading', { level: 1, name: 'John 1' });
  await loadChapter('jhn', 1);
  await act(() => frames(10));
}

/** The phone's Back, and the page settling after it. */
async function back(): Promise<void> {
  const popped = new Promise<void>((resolve) => window.addEventListener('popstate', () => resolve(), { once: true }));
  await act(async () => {
    window.history.back();
    await popped;
  });
}

async function stops(): Promise<HistoryStop[]> {
  return (await listStops()).sort((a, b) => a.visits[0].start - b.visits[0].start);
}

/** The cross-reference letter of verse 10 that lists Hebrews 11:3 ('made through Him'), its chip, and the card's Open. */
async function openCrossReference(): Promise<void> {
  const verse = () => document.querySelector<HTMLElement>('[data-reader] [data-verse="10"]');
  await waitFor(() => expect(verse()?.querySelector('[data-xref]')).toBeTruthy());
  const letters = () => Array.from(verse()!.querySelectorAll<HTMLElement>('[data-xref]'));
  let chip: HTMLElement | undefined;
  for (const letter of letters()) {
    await user.click(letter);
    await waitFor(() => expect(document.querySelector('a[data-xref-chip]')).not.toBeNull());
    chip = Array.from(document.querySelectorAll<HTMLElement>('a[data-xref-chip]')).find((c) => c.textContent?.replace(/\s+/g, ' ').includes('Heb') && c.textContent.includes('11:3'));
    if (chip) break;
  }
  expect(chip, 'the chip of Hebrews 11:3').toBeDefined();
  await user.click(chip!);
  const card = await waitFor(() => {
    const found = document.querySelector<HTMLElement>('[data-reference-card]');
    expect(found).not.toBeNull();
    return found!;
  });
  await user.click(Array.from(card.querySelectorAll('button')).find((b) => b.textContent?.replace(/\s+/g, ' ').trim() === 'Open ›')!);
  await onChapter('Hebrews 11');
}

async function goToTyped(place: string): Promise<void> {
  const picker = await openPicker();
  await user.type(within(picker).getByRole('searchbox', { name: 'Search books' }), place);
  await user.click(await waitFor(() => getButton(`Go to ${place}`, picker)));
  await waitFor(() => expect(allDialogs()).toHaveLength(0));
  await sheetEntriesGone();
}

/** The voice starts at John 1's last verse, to go on to the end of the book, and runs into John 2. */
async function readsOn(): Promise<void> {
  const chapter = await loadChapter('jhn', 1);
  const plan = planOf(chapter.verses, 'english', null);
  act(() => startReading({ chapter: 1, plan, from: plan[plan.length - 1].n, continuous: true, book: 'jhn', span: 'book' }));
  // time passes on the verse, then the voice finishes it and the Reader opens John 2
  skew += 5000;
  await act(async () => synth.finish());
  await onChapter('John 2');
  await waitFor(() => expect(getReading()).toMatchObject({ status: 'reading', crossing: null }));
  skew += 5000;
  act(() => stopReading());
}

const arrow = (name: string) => waitFor(() => {
  const found = Array.from(document.querySelectorAll<HTMLElement>('[data-foot-nav] button')).find((b) => b.getAttribute('aria-label') === name);
  expect(found, `the arrow ${name}`).toBeDefined();
  return found!;
});
const tapsArrow = async (_: unknown, name: string): Promise<void> => user.click(await arrow(name));
/** The verse that glows as he lands on it. */
const glows = (verse: number) => waitFor(() => expect(document.querySelector('[data-reader] [data-landed]')).toHaveAttribute('data-verse', String(verse)));

const recent = () => queryDialog('Recent places');
const tapsClock = async (): Promise<void> => {
  // the foot is drawn after the chapter, once the reading mode is read (src/Reader.tsx placeDrawn): wait for it
  await user.click(await waitFor(() => getButton('Recent places')));
  await waitFor(() => expect(recent()?.querySelector('[data-stop]')).toBeTruthy());
};
const recentNames = (): string[] => Array.from(recent()?.querySelectorAll('[data-stop]') ?? []).map((b) => b.getAttribute('aria-label')!.split(',')[0]);
const recentClosed = async (): Promise<void> => {
  await waitFor(() => expect(recent()).toBeNull());
  await sheetEntriesGone();
};
/** A finger kept on the arrow until the hold has taken him somewhere, then lifted. */
const holdsArrow = async (_: unknown, name: string): Promise<void> => {
  const target = await arrow(name);
  const was = window.history.state?.historyStop;
  await user.pointer({ keys: '[TouchA>]', target });
  await waitFor(() => expect(window.history.state?.historyStop).not.toBe(was));
  await user.pointer({ keys: '[/TouchA]' });
};
const pressesShiftEnter = async (_: unknown, name: string): Promise<void> => {
  (await arrow(name)).focus();
  await user.keyboard('{Shift>}{Enter}{/Shift}');
};
const hereIs = async (place: HistoryStop['place']): Promise<void> => {
  await waitFor(async () => {
    await historyWritesSettled();
    const j = resume(await stops(), Date.now());
    expect(j.stops.get(j.here!)!.place).toMatchObject(place);
    expect((window.history.state as { historyStop?: string }).historyStop).toBe(j.here);
  });
};
const firstIsGenesis = () => hereIs({ book: 'gen', chapter: 1 });
const endIsVerse14 = () => hereIs({ book: 'gen', chapter: 1, verse: 14 });

const chip = (): string | null => document.querySelector('[data-trail-chip]')?.getAttribute('aria-label') ?? null;
const chipAndArrowAre = async (_: unknown, name: string): Promise<void> => {
  await arrow(name);
  await waitFor(() => expect(chip()).toBe(name));
};
const shownWithItsList = async (): Promise<void> => {
  await onChapter('John 1');
  await glows(10);
  await waitFor(() => expect(document.querySelector('[data-xref-sheet]')).not.toBeNull());
};

const holds = (count: number) => waitFor(async () => expect(await stops()).toHaveLength(count));
const nameOf = (stop: HistoryStop) => `${stop.place.book} ${stop.place.chapter}`;

async function openHistory(): Promise<void> {
  await openTool(user, 'History');
  await screen.findByRole('heading', { level: 1, name: 'History' });
}
/** The stops on the thread, each by its place. */
const threadNames = (): string[] => Array.from(document.querySelectorAll('[data-stop]')).map((b) => b.getAttribute('aria-label')!.split(',')[0]);
const hereOnThread = (): string | undefined => document.querySelector('[data-stop][aria-current]')?.getAttribute('aria-label')?.split(',')[0];

/** The List of places (mw-fi2wq9i.8): its search, and the places it shows, each by its place. */
const searchBox = () => screen.getByRole('searchbox', { name: 'Search places' });
const listNames = (): string[] => Array.from(document.querySelectorAll('[data-place] [data-title]')).map((t) => t.textContent!.trim());
const lists = (...want: string[]) => waitFor(() => expect(listNames()).toEqual(want));
const choosesList = async (): Promise<void> => user.click(getButton('List', screen.getByRole('navigation', { name: 'Places view' })));
const typesInList = async (_: unknown, text: string): Promise<void> => user.type(await screen.findByRole('searchbox', { name: 'Search places' }), text);

/** Talks beside Places (mw-fi2wq9i.9). */
const askedOn = (when: number) => addTurn('jhn.1', 'What was in the beginning?', 'The Word was there already.', [], when);
const choosesView = (name: 'Places' | 'Talks') => async (): Promise<void> => user.click(getButton(name, await screen.findByRole('navigation', { name: 'History' })));
const talksSearch = () => screen.findByRole('searchbox', { name: 'Search conversations' });
const talkRows = (): string[] => Array.from(document.querySelectorAll('[data-recent-talk]')).map((row) => row.getAttribute('data-recent-talk')!);
const listsTheTalk = () => waitFor(() => expect(talkRows()).toEqual(['jhn.1']));
const showsTalks = async (): Promise<void> => {
  await screen.findByRole('heading', { level: 1, name: 'History' });
  expect(getButton('Talks', screen.getByRole('navigation', { name: 'History' }))).toHaveAttribute('aria-current', 'page');
  await listsTheTalk();
};
const talkIsOpen = async (): Promise<void> => {
  const sheet = await findDialog('Talk about John 1');
  expect(await within(sheet).findByText('What was in the beginning?')).toBeVisible();
};
const marks = (): string[] => Array.from(document.querySelectorAll('[data-talk]')).map((b) => b.getAttribute('aria-label')!);

/** History in the split (mw-fi2wq9i.10). */
const dock = () => document.querySelector<HTMLElement>('[data-dock]');
const dockStops = (): string[] => Array.from(dock()?.querySelectorAll('[data-stop]') ?? []).map((b) => b.getAttribute('aria-label')!.split(',')[0]);
const tapsSplit = async (): Promise<void> => user.click(await waitFor(() => getButton('Split')));
const docksHistory = async (): Promise<void> => {
  await tapsSplit();
  const sheet = await findDialog(/^Beside /);
  await user.click(getButton(/^History/, sheet));
  await waitFor(() => expect(queryDialog(/^Beside /)).toBeNull());
  await sheetEntriesGone();
  await waitFor(() => expect(dockStops().length).toBeGreaterThan(0));
};
const dockIsHistoryOn = async (_: unknown, place: string): Promise<void> => {
  await waitFor(() => {
    expect(dock()?.querySelector('[data-dock-title]')).toHaveTextContent('History');
    expect(dock()!.querySelector('[data-stop][aria-current="location"]')?.getAttribute('aria-label')).toMatch(new RegExp(`^${place}(?!\\d)`));
    expect(dock()!.querySelector('[data-stop][aria-current]')).toHaveTextContent('You are here');
  });
};
const tapsShelf = async (): Promise<void> => user.click(getButton('Shelf', dock()!));
/** What was asked into view, by its accessible name. */
const broughtIntoView: string[] = [];

/** The tutor and History (mw-fi2wq9i.11): the fake mill keeps every request it is sent, so a step reads what went out. */
let mill: FakePostern;
/** Yesterday noon (the tests run in UTC) and the words the fact writes it in. */
let faithAt = 0;
const written = (at: number): string => `${new Intl.DateTimeFormat('en-US', { weekday: 'short' }).format(at)} ${new Date(at).toISOString().slice(0, 16).replace('T', ' ')}`;
const tutorSheet = () => queryTalkSheet()!;

async function openWithFaith(): Promise<void> {
  tutorTimings.pollMs = 20;
  mill = makeFakePostern();
  mill.autoReply = undefined;
  faithAt = startOfDay(Date.now()) - 12 * 3_600_000;
  const stop: HistoryStop = { id: 'faith', place: { book: 'heb', chapter: 11 }, heading: 'By Faith', means: 'other', visits: [{ chapter: { book: 'heb', chapter: 11 }, start: faithAt, length: 9 * 60_000, listened: false }] };
  await open('/', 'Romans 8', false, [stop], mill);
}

/** Asks on the floating ?; the mill answers the first request with `asks: [fact]` and the follow-up with its words. */
async function asksTheTutor(_: unknown, question: string, fact: string): Promise<void> {
  mill.replyFor = (input) => ({ status: 'answered', answer: { answer: 'asked' in input ? 'Here it is.' : 'One moment.', words: [], ...('asked' in input ? {} : { asks: [fact] }) } });
  await openTutor();
  // pasted, not typed: a key at a time redraws the sheet fifty times, which a loaded host is slow at
  await user.click(within(tutorSheet()).getByRole('textbox', { name: 'Your message' }));
  await user.paste(question);
  await user.click(getButton('Send', tutorSheet()));
  await waitFor(() => expect(tutorSheet()).toHaveTextContent('Here it is.'));
}

const requests = () => mill.received.map((grist) => grist.input as Record<string, unknown>);

async function turnsTheSwitchOff(_: unknown, name: string): Promise<void> {
  await showSettingsGroupFromReader('tutor');
  const group = await screen.findByRole('group', { name });
  await user.click(await waitFor(() => getButton('Off', group)));
  await waitFor(async () => expect((await db.settings.get('historyTutor'))?.value).toBe('off'));
  await act(async () => void (window.location.hash = '#/?b=rom&c=8'));
  await onChapter('Romans 8');
}

async function showSettingsGroupFromReader(id: 'tutor'): Promise<void> {
  act(() => navigate('settings'));
  await showSettingsGroup(id);
}

/** His history is his (mw-fi2wq9i.12): the menu at the top of History, its sheets, and what the store holds after. */
const sheetNamed = (name: string) => document.querySelector<HTMLElement>(`[role="dialog"][aria-label="${name}"]`);
const press = async (where: HTMLElement, name: RegExp | string): Promise<void> => user.click(getButton(name, where));
const menu = async (): Promise<HTMLElement> => {
  if (!sheetNamed('Your history')) await user.click(document.querySelector<HTMLElement>('button[aria-label="Your history"]')!);
  return sheetNamed('Your history')!;
};
const closeSheet = async (): Promise<void> => {
  await press(await menu(), 'Close');
  await waitFor(() => expect(sheetNamed('Your history')).toBeNull());
  await sheetEntriesGone();
};

/** The file he downloaded: its name and what is in it. */
let saved: { name: string; text: string };
let kept: unknown;
const keptNow = async () => {
  await historyWritesSettled();
  return (await db.stops.toArray()).sort((a, b) => a.id.localeCompare(b.id));
};

async function downloads(): Promise<void> {
  const save = vi.spyOn(downloadSeam, 'save').mockImplementation(() => {});
  await press(await menu(), /^Download/);
  await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
  const [name, blob] = save.mock.calls[0];
  saved = { name, text: await readText(blob as File) };
  save.mockRestore();
}
const bringsIn = async (content: string, says: string): Promise<void> => {
  const sheet = await menu();
  await user.upload(within(sheet).getByLabelText('History file'), new File([content], 'history.json', { type: 'application/json' }));
  await waitFor(() => expect(sheet).toHaveTextContent(says));
};
const holdsTheFile = async (): Promise<void> => {
  const stops = (JSON.parse(saved.text) as { stops: HistoryStop[] }).stops.sort((a, b) => a.id.localeCompare(b.id));
  expect((await keptNow()).map((row) => ({ ...row, last: undefined }))).toEqual(stops.map((stop) => ({ ...stop, last: undefined })));
};
async function deletesEverything(): Promise<void> {
  await press(await menu(), /^Delete everything/);
  await waitFor(async () => expect((await menu()).textContent).toContain('This deletes'));
  await press(await menu(), 'Delete everything');
  await waitFor(async () => expect((await menu()).textContent).toContain('Your history is deleted.'));
}
async function refuses(content: string, says: string): Promise<void> {
  const before = await keptNow();
  await bringsIn(content, says);
  expect(within(await menu()).getByRole('alert')).toHaveTextContent(says);
  expect(await keptNow()).toEqual(before);
  await closeSheet();
}

async function choosesToDelete(): Promise<void> {
  await press(await menu(), /^Delete a stop or a day/);
  await waitFor(() => expect(sheetNamed('Your history')).toBeNull());
  await sheetEntriesGone();
  expect(document.body).toHaveTextContent('Tap a place to delete it, or its day.');
}
const stopOnThread = (place: string) => Array.from(document.querySelectorAll<HTMLElement>('[data-stop]')).find((b) => b.getAttribute('aria-label')!.split(',')[0] === place)!;
async function deletes(place: string, what: 'stop' | 'day'): Promise<void> {
  await waitFor(() => expect(stopOnThread(place)).toBeDefined());
  await user.click(stopOnThread(place));
  await waitFor(() => expect(sheetNamed(place)).not.toBeNull());
  await press(sheetNamed(place)!, new RegExp(`^Delete this ${what}`));
  await waitFor(() => expect(sheetNamed(place)).toBeNull());
  await sheetEntriesGone();
  await historyWritesSettled();
}

async function backToReader(title: string): Promise<void> {
  // History came from Tools, and Tools from the Reader
  await back();
  await back();
  await onChapter(title);
}

const feature = await loadFeature('features/history.feature');

describeFeature(feature, ({ Scenario }) => {
  Scenario("A place picked and one a talk link opens make two stops, and the phone's Back goes back along them", ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Romans 8', () => open());
    When('he chooses Genesis 1 in the chapter picker', chooseGenesis);
    And('a talk link takes him to John 1', talkLink);
    And('he goes back with the phone', async () => {
      await holds(2);
      await back();
      await onChapter('Genesis 1');
    });
    Then('History holds 2 stops', () => holds(2));
    And('here is Genesis 1', async () => {
      await waitFor(async () => {
        const j = resume(await stops(), Date.now());
        expect(nameOf(j.stops.get(j.here!)!)).toBe('gen 1');
      });
      expect(await stops()).toHaveLength(2);
    });
  });

  Scenario("Closing a sheet, the Verse view or Settings with the phone's Back adds no stop", ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Romans 8', () => open());
    And('he chooses Genesis 1 in the chapter picker', chooseGenesis);
    And('a talk link takes him to John 1', async () => {
      await talkLink();
      await holds(2);
    });
    When('he opens the chapter picker and goes back with the phone', async () => {
      await openPicker();
      await back();
      await waitFor(() => expect(allDialogs()).toHaveLength(0));
    });
    And('he opens the Verse view of verse 2 and goes back with the phone', async () => {
      await user.click(await findVerseNumber(2));
      await waitFor(() => expect(window.location.hash).toContain('v=2'));
      await back();
      await waitFor(() => expect(window.location.hash).not.toContain('v=2'));
    });
    And('he opens Settings and goes back with the phone', async () => {
      act(() => navigate('settings'));
      await waitFor(() => expect(window.location.hash).toBe('#/settings'));
      await back();
      await onChapter('John 1');
    });
    Then('History holds 2 stops', () => holds(2));
    And('here is John 1', async () => {
      const j = resume(await stops(), Date.now());
      expect(nameOf(j.stops.get(j.here!)!)).toBe('jhn 1');
      expect((window.history.state as { historyStop?: string }).historyStop).toBe(j.here);
    });
    And('each stop has 1 visit', async () => {
      expect((await stops()).map((s) => s.visits.length)).toEqual([1, 1]);
    });
  });

  Scenario('Turning through three chapters is one stop with three visits', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Romans 8', () => open());
    And('he chooses Genesis 1 in the chapter picker', chooseGenesis);
    When('he turns to the next chapter twice', async () => {
      for (const next of ['Genesis 2', 'Genesis 3']) {
        await user.click(await waitFor(() => getButton(`${next} ›`)));
        await onChapter(next);
      }
    });
    Then('History holds 1 stop', () => holds(1));
    And('its visits are of Genesis 1, 2 and 3', async () => {
      await waitFor(async () => expect((await stops())[0].visits.map((v) => `${v.chapter.book} ${v.chapter.chapter}`)).toEqual(['gen 1', 'gen 2', 'gen 3']));
    });
  });

  Scenario('A stop carries the heading of its chapter, written after the chapter is drawn', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Romans 8', () => open());
    When('a talk link takes him to John 1', talkLink);
    Then('History holds 1 stop', () => holds(1));
    And('its heading is "The Beginning"', async () => {
      await waitFor(async () => expect((await stops())[0].heading).toBe('The Beginning'));
    });
    And('nothing was written about John 1 before it was drawn', writtenAfterTheVerses);
  });

  Scenario('A stop waits for the verses, however late the Reader draws them', ({ Given, When, Then, And }) => {
    let readHeadings = (): void => {};
    Given('Lampas is opened on Romans 8', () => open());
    And('the Reader is slow to read its section headings', () => {
      readHeadings = holdSectionHeadings();
    });
    When('a talk link takes him to John 1 and the frames go by', talkLinkUndrawn);
    Then('nothing was written about John 1', () => {
      expect(document.querySelectorAll('[data-verse]')).toHaveLength(0);
      expect(writes).toEqual([]);
    });
    When('the section headings are read', async () => {
      readHeadings();
      await onChapter('John 1');
    });
    Then('History holds 1 stop', () => holds(1));
    And('its heading is "The Beginning"', async () => {
      await waitFor(async () => expect((await stops())[0].heading).toBe('The Beginning'));
    });
    And('nothing was written about John 1 before it was drawn', writtenAfterTheVerses);
  });

  Scenario('Leaving the Reader before its verses are drawn still writes the stop', ({ Given, When, Then, And }) => {
    let readHeadings = (): void => {};
    Given('Lampas is opened on Romans 8', () => open());
    And('the Reader is slow to read its section headings', () => {
      readHeadings = holdSectionHeadings();
    });
    When('a talk link takes him to John 1 and the frames go by', talkLinkUndrawn);
    And('he opens Settings', async () => {
      act(() => navigate('settings'));
      await waitFor(() => expect(window.location.hash).toBe('#/settings'));
    });
    Then('History holds 1 stop', async () => {
      await historyWritesSettled();
      expect((await stops()).map(nameOf)).toEqual(['jhn 1']);
    });
    And('the section headings are read', () => readHeadings());
  });

  Scenario('A cross-reference records the verse it goes to and the verse he left from', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on John 1 with cross-references on', () => open('/#/?b=jhn&c=1&view=english&weave=off', 'John 1', true));
    When('he opens Hebrews 11:3 from the cross-references of verse 10', openCrossReference);
    Then('History holds 1 stop', () => holds(1));
    And('it is Hebrews 11:3, reached by a reference from John 1:10', async () => {
      await waitFor(async () => expect((await stops())[0]).toMatchObject({ place: { book: 'heb', chapter: 11, verse: 3 }, means: 'reference', from: { book: 'jhn', chapter: 1, verse: 10 } }));
    });
  });

  Scenario("Go to a verse of the chapter on screen is a stop, and stays 'here' when the picker's sheet has closed", ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Romans 8', () => open());
    And('he chooses Genesis 1 in the chapter picker', chooseGenesis);
    When('he types Genesis 1:14 in the chapter picker and goes to it', () => goToTyped('Genesis 1:14'));
    Then('History holds 2 stops', () => holds(2));
    And('here is verse 14 of Genesis 1', async () => {
      await historyWritesSettled();
      const j = resume(await stops(), Date.now());
      expect(j.stops.get(j.here!)!.place).toEqual({ book: 'gen', chapter: 1, verse: 14 });
      expect(j.stops.get(j.here!)!.means).toBe('go-to');
      expect((window.history.state as { historyStop?: string }).historyStop).toBe(j.here);
      expect((await stops()).map((s) => s.visits.length)).toEqual([1, 1]);
    });
  });

  Scenario('Read aloud that runs into the next chapter is one stop, marked listened', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Romans 8', () => open());
    And('a talk link takes him to John 1', async () => {
      await talkLink();
      await holds(1);
    });
    When('the voice reads the last verse of John 1 on into John 2', readsOn);
    Then('History holds 1 stop', () => holds(1));
    And('its visits are of John 1 and 2, both listened', async () => {
      await historyWritesSettled();
      const [jhn] = await stops();
      expect(jhn.visits.map((v) => `${v.chapter.book} ${v.chapter.chapter} ${v.listened}`)).toEqual(['jhn 1 true', 'jhn 2 true']);
    });
  });

  Scenario('The arrows at the foot go back to the verse he left and forward again, and add no stop', ({ Given, When, Then, And }) => {
    const list = () => document.querySelector('[data-xref-sheet]');
    Given('Lampas is opened on John 1 with cross-references on', () => open('/#/?b=jhn&c=1&view=english&weave=off', 'John 1', true));
    And('he has read there for 11 seconds', () => {
      skew += 11_000;
    });
    When('he opens Hebrews 11:3 from the cross-references of verse 10', openCrossReference);
    And('he taps the arrow {string}', tapsArrow);
    Then('the Reader shows John 1 with verse 10 glowing and its list of cross-references open again', shownWithItsList);
    When('he closes the list and taps the arrow {string}', async (_, name: string) => {
      await user.keyboard('{Escape}');
      await waitFor(() => expect(list()).toBeNull());
      await sheetEntriesGone();
      await tapsArrow(_, name);
    });
    Then('the Reader shows Hebrews 11 with verse 3 glowing', async () => {
      await onChapter('Hebrews 11');
      await glows(3);
    });
    And('History holds 2 stops', () => holds(2));
  });

  Scenario('An arrow with nowhere to go is there, and says so', ({ Given, When, Then }) => {
    Given('Lampas is opened on Romans 8', () => open());
    Then('the foot has the arrows {string} and {string}, both dim', async (_, back: string, forward: string) => {
      for (const name of [back, forward]) expect(await arrow(name)).toHaveAttribute('aria-disabled', 'true');
    });
    When('he taps the arrow {string}', tapsArrow);
    Then('the Reader still shows Romans 8', () => onChapter('Romans 8'));
  });

  Scenario('Forward still works after a sheet has been opened and closed', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Romans 8', () => open());
    And('he chooses Genesis 1 in the chapter picker', chooseGenesis);
    And('a talk link takes him to John 1', talkLink);
    When('he taps the arrow {string}', async (_, name: string) => {
      await tapsArrow(_, name);
      await onChapter('Genesis 1');
    });
    And('he opens the chapter picker and goes back with the phone', async () => {
      await openPicker();
      await back();
      await waitFor(() => expect(allDialogs()).toHaveLength(0));
    });
    And('he taps the arrow {string}', tapsArrow);
    Then('the Reader shows John 1', () => onChapter('John 1'));
    And('History holds 2 stops', () => holds(2));
    And('here is John 1', async () => {
      await historyWritesSettled();
      const j = resume(await stops(), Date.now());
      expect(nameOf(j.stops.get(j.here!)!)).toBe('jhn 1');
    });
  });

  Scenario('The chip back to a cross-reference and the arrow never lead to different places', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on John 1 with cross-references on', () => open('/#/?b=jhn&c=1&view=english&weave=off', 'John 1', true));
    And('he has read there for 11 seconds', () => {
      skew += 11_000;
    });
    When('he opens Hebrews 11:3 from the cross-references of verse 10', openCrossReference);
    Then('the chip and the arrow are both {string}', chipAndArrowAre);
    When('he chooses Genesis 1 in the chapter picker', chooseGenesis);
    Then('the arrow is {string} and there is no chip', async (_, name: string) => {
      await arrow(name);
      expect(chip()).toBeNull();
    });
    When('he taps the arrow {string}', async (_, name: string) => {
      await tapsArrow(_, name);
      await onChapter('Hebrews 11');
    });
    Then('both are {string} again', chipAndArrowAre);
  });

  Scenario('Left before ten seconds by a cross-reference, the chapter the app opened on is still where Back goes', ({ Given, When, Then }) => {
    Given('Lampas is opened on John 1 with cross-references on, his last stop being Genesis 1', () =>
      open('/#/?b=jhn&c=1&view=english&weave=off', 'John 1', true, [{ id: 'gen', place: { book: 'gen', chapter: 1 }, means: 'picker', visits: [{ chapter: { book: 'gen', chapter: 1 }, start: Date.now() - 86_400_000, length: 60_000, listened: false }] }]),
    );
    When('he opens Hebrews 11:3 from the cross-references of verse 10', openCrossReference);
    Then('the chip and the arrow are both {string}', chipAndArrowAre);
    When('he taps the arrow {string}', tapsArrow);
    Then('the Reader shows John 1 with verse 10 glowing and its list of cross-references open again', shownWithItsList);
  });

  Scenario("History in Tools draws where he has been and ends at 'You are here', and one tap opens a place", ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Romans 8', () => open());
    And('he chooses Genesis 1 in the chapter picker', chooseGenesis);
    And('a talk link takes him to John 1', talkLink);
    When('he opens History from Tools', openHistory);
    Then('the thread shows Genesis 1 and then John 1, where he is', async () => {
      await waitFor(() => expect(threadNames()).toEqual(['Genesis 1', 'John 1']));
      expect(hereOnThread()).toBe('John 1');
    });
    When('he taps Genesis 1 on the thread', async () => user.click(document.querySelectorAll('[data-stop]')[0]));
    Then('the Reader shows Genesis 1', () => onChapter('Genesis 1'));
    And('History holds 2 stops', () => holds(2));
    And('here is Genesis 1', () =>
      waitFor(async () => {
        const j = resume(await stops(), Date.now());
        expect(nameOf(j.stops.get(j.here!)!)).toBe('gen 1');
      }));
    When('he goes back with the phone', back);
    Then("the thread shows 'You are here' on Genesis 1", () => waitFor(() => expect(hereOnThread()).toBe('Genesis 1')));
  });

  Scenario('With nothing kept, History says in one sentence what will be here', ({ Given, When, Then }) => {
    Given('Lampas is opened on Romans 8', () => open());
    When('he opens History from Tools', openHistory);
    Then('it says that every place he opens will be drawn here', async () => {
      expect(await screen.findByText(/^As you read, every place you open is drawn here/)).toBeVisible();
      expect(threadNames()).toEqual([]);
    });
  });

  Scenario("The Shelf drills from a book to a chapter's visits, opens one in the Reader, and the phone's Back goes back up", ({ Given, When, Then, And }) => {
    const listed = async (): Promise<void> => {
      const list = await screen.findByRole('list', { name: 'Visits to John 1' });
      expect(within(list).getAllByRole('listitem')).toHaveLength(1);
      expect(list.textContent).toContain('From a talk');
    };
    Given('Lampas is opened on Romans 8', () => open());
    And('he chooses Genesis 1 in the chapter picker', chooseGenesis);
    And('a talk link takes him to John 1', talkLink);
    When('he opens History from Tools', async () => {
      // the stay on John 1: a minute of the recorder's clock
      skew += 60_000;
      await openHistory();
    });
    And('he chooses the Shelf at the foot', async () => user.click(getButton('Shelf', screen.getByRole('navigation', { name: 'Places view' }))));
    And('he taps the book "John" on the Shelf', async () => {
      await waitFor(() => expect(document.querySelector('button[data-book="jhn"]')?.getAttribute('aria-label')).not.toContain('not read'));
      await user.click(document.querySelector<HTMLElement>('button[data-book="jhn"]')!);
    });
    And('he taps its chapter 1', async () => user.click(await waitFor(() => getButton(/^John 1,/))));
    Then('History lists 1 visit to John 1, reached from a talk', listed);
    When('he opens that visit', async () => user.click(getButton(/^Open John 1/)));
    Then('the Reader shows John 1', () => onChapter('John 1'));
    When('he goes back with the phone', back);
    Then('History lists that visit again', listed);
    When('he goes back with the phone again', back);
    Then('the chapters read of "John" are shown', async () => {
      expect(await screen.findByRole('region', { name: 'John, chapters read' })).toBeVisible();
    });
    When('he goes back with the phone once more', back);
    Then('the Shelf is shown with no book open', () =>
      waitFor(() => {
        expect(screen.getByRole('group', { name: 'Shelf' })).toBeVisible();
        expect(screen.queryByRole('region', { name: /chapters read/ })).toBeNull();
      }));
  });

  Scenario('The List finds a place by its heading with a letter missed, and one tap goes there', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Romans 8', () => open());
    And('he chooses Genesis 1 in the chapter picker', chooseGenesis);
    And('a talk link takes him to John 1', talkLink);
    When('he opens History from Tools', openHistory);
    And('he chooses the List at the foot', choosesList);
    Then('the List shows John 1 and then Genesis 1', () => lists('John 1', 'Genesis 1'));
    When('he types {string} in the search of the List', typesInList);
    Then('the List shows John 1 alone', () => lists('John 1'));
    When('he taps John 1 on the List', async () => user.click(document.querySelector<HTMLElement>('[data-place]')!));
    Then('the Reader shows John 1', () => onChapter('John 1'));
    When('he goes back with the phone', back);
    Then('the search of the List still says {string}', async (_, text: string) => {
      await waitFor(() => expect(searchBox()).toHaveValue(text));
    });
  });

  Scenario('A search that finds nothing says so and offers to clear it', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Romans 8', () => open());
    And('he chooses Genesis 1 in the chapter picker', chooseGenesis);
    When('he opens History from Tools', openHistory);
    And('he chooses the List at the foot', choosesList);
    And('he types {string} in the search of the List', typesInList);
    Then('the List says no place matches {string}', async (_, text: string) => {
      expect(await screen.findByText(`No place matches “${text}”.`)).toBeVisible();
      expect(listNames()).toEqual([]);
    });
    When('he taps "Clear the search"', async () => user.click(getButton('Clear the search')));
    Then('the List shows Genesis 1 alone', () => lists('Genesis 1'));
  });

  Scenario("The clock between the arrows shows the last places around 'You are here', and a tap on one goes there", ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Romans 8', () => open());
    And('he chooses Genesis 1 in the chapter picker', chooseGenesis);
    And('a talk link takes him to John 1', talkLink);
    When('he taps the clock', tapsClock);
    Then('the recent places are Genesis 1 and then John 1, where he is', async () => {
      await waitFor(() => expect(recentNames()).toEqual(['Genesis 1', 'John 1']));
      expect(recent()!.querySelector('[data-stop][aria-current]')?.getAttribute('aria-label')).toContain('John 1');
    });
    When('he taps Genesis 1 among them', async () => user.click(recent()!.querySelector<HTMLElement>('[data-stop]')!));
    Then('the Reader shows Genesis 1', () => onChapter('Genesis 1'));
    And('the recent places are closed', recentClosed);
    And('History holds 2 stops', () => holds(2));
    And('here is Genesis 1', () => hereIs({ book: 'gen', chapter: 1 }));
  });

  Scenario("History › under the recent places opens History, and the phone's Back returns to the Reader", ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Romans 8', () => open());
    And('a talk link takes him to John 1', talkLink);
    When('he taps the clock', tapsClock);
    And('he taps "History ›"', async () => user.click(getButton(/^History›$/, recent()!)));
    Then('History is shown', async () => {
      expect(await screen.findByRole('heading', { level: 1, name: 'History' })).toBeVisible();
    });
    When('he goes back with the phone', back);
    Then('the Reader shows John 1', () => onChapter('John 1'));
    And('the recent places are closed', recentClosed);
  });

  Scenario("Escape, the phone's Back and a tap outside each close the recent places", ({ Given, Then, And }) => {
    Given('Lampas is opened on Romans 8', () => open());
    And('a talk link takes him to John 1', talkLink);
    Then("each of Escape, the phone's Back and a tap outside closes the recent places, leaving him on John 1", async () => {
      for (const close of [() => user.keyboard('{Escape}'), back, () => user.click(document.querySelector<HTMLElement>('[data-recent-backdrop]')!)]) {
        await tapsClock();
        await close();
        await recentClosed();
        await onChapter('John 1');
      }
    });
    And('History holds 1 stop', () => holds(1));
  });

  Scenario('Holding Back goes to where the sitting started, holding Forward to the end of the branch, and neither adds a stop', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Romans 8', () => open());
    And('he chooses Genesis 1 in the chapter picker', chooseGenesis);
    And('a talk link takes him to John 1', talkLink);
    And('he types Genesis 1:14 in the chapter picker and goes to it', () => goToTyped('Genesis 1:14'));
    When('he holds the arrow "Back to John 1"', (ctx) => holdsArrow(ctx, 'Back to John 1'));
    Then('the Reader shows Genesis 1', () => onChapter('Genesis 1'));
    And('History holds 3 stops', () => holds(3));
    And('here is the first stop, Genesis 1', async () => {
      await firstIsGenesis();
      const j = resume(await stops(), Date.now());
      expect(j.stops.get(j.here!)!.parent).toBeUndefined();
    });
    When('he holds the arrow "Forward to John 1"', (ctx) => holdsArrow(ctx, 'Forward to John 1'));
    Then('here is verse 14 of Genesis 1, the end of the branch', endIsVerse14);
    And('History still holds 3 stops', () => holds(3));
  });

  Scenario('Shift and Enter on an arrow does what holding it does', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Romans 8', () => open());
    And('he chooses Genesis 1 in the chapter picker', chooseGenesis);
    And('a talk link takes him to John 1', talkLink);
    And('he types Genesis 1:14 in the chapter picker and goes to it', () => goToTyped('Genesis 1:14'));
    When('he presses Shift and Enter on the arrow "Back to John 1"', (ctx) => pressesShiftEnter(ctx, 'Back to John 1'));
    Then('here is the first stop, Genesis 1', firstIsGenesis);
    When('he presses Shift and Enter on the arrow "Forward to John 1"', (ctx) => pressesShiftEnter(ctx, 'Forward to John 1'));
    Then('here is verse 14 of Genesis 1, the end of the branch', endIsVerse14);
    And('History holds 3 stops', () => holds(3));
  });

  Scenario('Talks beside Places lists his past talks, and a tap opens one', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Romans 8', () => open());
    And('he asked the tutor about John 1 last week', () => askedOn(Date.now() - 7 * 86_400_000));
    When('he opens History from Tools', openHistory);
    And('he chooses Talks at the top of History', choosesView('Talks'));
    Then('Talks lists the talk on John 1', listsTheTalk);
    When('he taps that talk in Talks', async () => user.click(document.querySelector<HTMLElement>('[data-recent-talk="jhn.1"]')!));
    Then('the talk on John 1 is open with what he asked', talkIsOpen);
  });

  Scenario('A stop where he talked carries a mark that opens the talk, and a stop where he did not carries none', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Romans 8', () => open());
    And('he chooses Genesis 1 in the chapter picker', chooseGenesis);
    And('a talk link takes him to John 1', talkLink);
    And('he asks the tutor about John 1 while he is there', async () => {
      await holds(2);
      skew += 5000;
      await askedOn(Date.now());
    });
    When('he opens History from Tools', openHistory);
    Then('the thread marks John 1 as talked about, and Genesis 1 not', async () => {
      await waitFor(() => expect(threadNames()).toEqual(['Genesis 1', 'John 1']));
      await waitFor(() => expect(marks()).toEqual(['Open your talk: John 1']));
    });
    When('he taps the mark on the thread', async () => user.click(getButton('Open your talk: John 1')));
    Then('the talk on John 1 is open with what he asked', talkIsOpen);
  });

  Scenario('Places and Talks each keep their search when he switches between them', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Romans 8', () => open());
    And('he chooses Genesis 1 in the chapter picker', chooseGenesis);
    And('a talk link takes him to John 1', talkLink);
    And('he asked the tutor about John 1 last week', () => askedOn(Date.now() - 7 * 86_400_000));
    When('he opens History from Tools', openHistory);
    And('he chooses the List at the foot', choosesList);
    And('he types {string} in the search of the List', typesInList);
    And('he chooses Talks at the top of History', choosesView('Talks'));
    And('he types {string} in the search of Talks', async (_, text: string) => user.type(await talksSearch(), text));
    And('he chooses Places at the top of History', choosesView('Places'));
    Then('the search of the List still says {string}', async (_, text: string) => {
      await waitFor(() => expect(searchBox()).toHaveValue(text));
    });
    And('the List shows Genesis 1 alone', () => lists('Genesis 1'));
    When('he chooses Talks at the top of History', choosesView('Talks'));
    Then('the search of Talks still says {string}', async (_, text: string) => {
      expect(await talksSearch()).toHaveValue(text);
      await listsTheTalk();
    });
  });

  Scenario('The address of Conversations opens History on Talks', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Romans 8', () => open());
    And('he asked the tutor about John 1 last week', () => askedOn(Date.now() - 7 * 86_400_000));
    When('he follows the address of Conversations', () => {
      act(() => navigate('conversations'));
    });
    Then('History shows Talks with the talk on John 1', showsTalks);
  });

  Scenario('The Conversations row in Settings opens History on Talks, and its back button returns to Settings', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Romans 8', () => open());
    And('he asked the tutor about John 1 last week', () => askedOn(Date.now() - 7 * 86_400_000));
    When('he taps Conversations in Settings', async () => {
      act(() => {
        window.history.pushState(null, '', '/#/settings?group=account');
        window.dispatchEvent(new HashChangeEvent('hashchange'));
      });
      await user.click(await waitFor(() => getButton(/^Conversations/)));
    });
    Then('History shows Talks with the talk on John 1', showsTalks);
    When('he taps the back button to Settings', async () => user.click(getButton('‹ Settings')));
    Then('Settings is shown again', async () => {
      await waitFor(() => expect(window.location.hash).toBe('#/settings?group=account'));
    });
  });

  Scenario('The split offers History, docks the thread, and remembers it', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Romans 8', () => open());
    And('he chooses Genesis 1 in the chapter picker', chooseGenesis);
    And('a talk link takes him to John 1', talkLink);
    When('he taps Split at the foot and chooses History', docksHistory);
    Then('the dock is History, with John 1 marked {string}', (_) => dockIsHistoryOn(_, 'John 1'));
    When('he closes the dock and taps Split at the foot', async () => {
      await user.click(getButton('Close', dock()!));
      await waitFor(() => expect(dock()).toBeNull());
      await tapsSplit();
    });
    Then('the dock comes back as History, with John 1 marked {string}', (_) => dockIsHistoryOn(_, 'John 1'));
  });

  Scenario("A tap on a docked stop moves the passage, keeps the dock open and moves 'You are here'", ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Romans 8', () => open());
    And('he chooses Genesis 1 in the chapter picker', chooseGenesis);
    And('a talk link takes him to John 1', talkLink);
    When('he taps Split at the foot and chooses History', docksHistory);
    And('he taps the docked stop of Genesis 1', async () => {
      await user.click(getButton(/^Genesis 1,/, dock()!));
    });
    Then('the Reader shows Genesis 1', () => onChapter('Genesis 1'));
    And('the dock is History, with Genesis 1 marked {string}', (_) => dockIsHistoryOn(_, 'Genesis 1'));
    And('History holds 2 stops', () => holds(2));
  });

  Scenario('A cross-reference followed in the passage adds its stop to the docked thread', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Romans 8 with cross-references on', () => open('/', 'Romans 8', true));
    And('a talk link takes him to John 1', talkLink);
    And('he taps Split at the foot and chooses History', docksHistory);
    When('he opens the cross-reference of Hebrews 11 from John 1', openCrossReference);
    Then('the dock is History, with Hebrews 11 marked {string}', (_) => dockIsHistoryOn(_, 'Hebrews 11'));
    And('the docked thread shows John 1 and Hebrews 11', async () => {
      await waitFor(() => expect(dockStops().map((n) => n.split(':')[0])).toEqual(['John 1', 'Hebrews 11']));
    });
  });

  Scenario('Shelf and Thread switch in one tap, and a book and a chapter on the docked shelf open the chapter', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Romans 8', () => open());
    And('he chooses Genesis 1 in the chapter picker', chooseGenesis);
    And('a talk link takes him to John 1', talkLink);
    And('he taps Split at the foot and chooses History', docksHistory);
    When('he taps Shelf in the dock', tapsShelf);
    Then('the dock shows the shelf of 66 books', async () => {
      await waitFor(() => expect(dock()!.querySelectorAll('button[data-book]')).toHaveLength(66));
      expect(getButton('Shelf', dock()!)).toHaveAttribute('aria-pressed', 'true');
      expect(dockStops()).toEqual([]);
    });
    When('he taps Thread in the dock by the same button', tapsShelf);
    Then('the dock is History, with John 1 marked {string}', (_) => dockIsHistoryOn(_, 'John 1'));
    When('he taps Shelf in the dock again', tapsShelf);
    And('he taps the spine of Genesis and then chapter 1', async () => {
      await user.click(await waitFor(() => getButton(/^Genesis, /, dock()!)));
      await user.click(await waitFor(() => getButton(/^Genesis 1,/, dock()!)));
    });
    Then('the Reader shows Genesis 1', () => onChapter('Genesis 1'));
    And('the dock is still History', async () => {
      await waitFor(() => expect(dock()?.querySelector('[data-dock-title]')).toHaveTextContent('History'));
    });
  });

  Scenario("With History docked the clock goes to 'You are here' and opens nothing", ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Romans 8', () => open());
    And('he chooses Genesis 1 in the chapter picker', chooseGenesis);
    And('a talk link takes him to John 1', talkLink);
    And('he taps Split at the foot and chooses History', docksHistory);
    And('he taps Shelf in the dock', async () => {
      await tapsShelf();
      await waitFor(() => expect(dock()!.querySelectorAll('button[data-book]')).toHaveLength(66));
    });
    When('he taps the clock at the foot', async () => {
      broughtIntoView.length = 0;
      Element.prototype.scrollIntoView = function (this: Element) {
        broughtIntoView.push(this.getAttribute('aria-label') ?? '');
      };
      await user.click(getButton('Show where you are'));
    });
    Then('the dock is History, with John 1 marked {string}', (_) => dockIsHistoryOn(_, 'John 1'));
    And("'You are here' is brought into view and no recent places open", async () => {
      await waitFor(() => expect(broughtIntoView.some((name) => name.startsWith('John 1,'))).toBe(true));
      expect(recent()).toBeNull();
      delete (Element.prototype as Partial<Element>).scrollIntoView;
    });
  });

  Scenario('Asked where he read about faith, the tutor reads History only when it asks, and finds it', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Romans 8 with a stop on Hebrews 11 "By Faith" yesterday', openWithFaith);
    When('he asks the tutor {string} and it asks for {string}', asksTheTutor as never);
    Then('the question goes without any of History', () => {
      const first = JSON.stringify(requests()[0]);
      expect(requests()).toHaveLength(2);
      for (const kept of ['By Faith', 'Hebrews 11', written(faithAt)]) expect(first).not.toContain(kept);
    });
    And('the follow-up tells it Hebrews 11 "By Faith" and when he was there', () => {
      const asked = requests()[1].asked as Record<string, { places: unknown[]; more: number }>;
      expect(asked['visited: faith yesterday']).toMatchObject({ places: [{ place: 'Hebrews 11', heading: 'By Faith', when: written(faithAt), stayed: '9 min' }], more: 0 });
    });
  });

  const opensWith = ({ Given, And }: { Given: (text: string, fn: () => Promise<void>) => void; And: (text: string, fn: () => Promise<void>) => void }) => {
    Given('Lampas is opened on Romans 8', async () => {
      setHistoryPaused(false);
      await open();
    });
    And('he chooses Genesis 1 in the chapter picker', chooseGenesis);
    And('a talk link takes him to John 1', async () => {
      await talkLink();
      await holds(2);
    });
  };

  Scenario('Downloaded and brought in on an empty phone it is the same history, and bringing it in twice adds nothing', ({ Given, When, Then, And }) => {
    opensWith({ Given, And });
    When('he opens History from Tools', openHistory);
    And('he downloads his history from the menu', downloads);
    Then("the file is named by today's date and carries format version 1", () => {
      expect(saved.name).toMatch(/^lampas-history-\d{4}-\d{2}-\d{2}\.json$/);
      expect(saved.name).toContain(new Date(Date.now()).toISOString().slice(0, 10));
      expect(JSON.parse(saved.text)).toMatchObject({ app: 'lampas', kind: 'history', version: 1 });
    });
    When('the phone is left with no history and he brings that file in', async () => {
      await deletesEverything();
      expect(await db.stops.count()).toBe(0);
      await bringsIn(saved.text, 'Brought in');
    });
    Then('History says {string} and holds the stops of the file', async (_, says: string) => {
      expect(await menu()).toHaveTextContent(says);
      await holdsTheFile();
    });
    When('he brings the same file in again', () => bringsIn(saved.text, 'Nothing new'));
    Then('it says {string} and still holds the stops of the file', async (_, says: string) => {
      expect(await menu()).toHaveTextContent(says);
      await holdsTheFile();
      await closeSheet();
    });
  });

  Scenario('A newer file, a broken one and one of something else are each refused in a sentence, and nothing changes', ({ Given, When, Then, And }) => {
    opensWith({ Given, And });
    When('he opens History from Tools', openHistory);
    Then('bringing in a file of a newer Lampas says {string} and changes nothing', (_, says: string) => refuses(JSON.stringify({ app: 'lampas', kind: 'history', version: 2, stops: [] }), says));
    And('bringing in a broken file says {string} and changes nothing', (_, says: string) => refuses('{"app":"lampas","kind":"history","version":1,"stops":[{"id":', says));
    And('bringing in a file of something else says {string} and changes nothing', (_, says: string) => refuses(JSON.stringify({ app: 'lampas', version: 3, notes: [] }), says));
  });

  Scenario("Deleting a stop in the middle joins the thread, and deleting 'here' moves it to the stop before", ({ Given, When, Then, And }) => {
    opensWith({ Given, And });
    And('he types Genesis 1:14 in the chapter picker and goes to it', async () => {
      await goToTyped('Genesis 1:14');
      await holds(3);
    });
    When('he opens History from Tools', openHistory);
    And('he chooses to delete a stop or a day from the menu', choosesToDelete);
    And('he taps John 1 on the thread and deletes that stop', () => deletes('John 1', 'stop'));
    Then('the thread shows Genesis 1 and then Genesis 1:14, where he is, one come from the other', async () => {
      await waitFor(() => expect(threadNames()).toEqual(['Genesis 1', 'Genesis 1:14']));
      expect(hereOnThread()).toBe('Genesis 1:14');
      const [first, second] = await stops();
      expect(second.parent).toBe(first.id);
    });
    When('he taps Genesis 1:14 on the thread and deletes that stop', () => deletes('Genesis 1:14', 'stop'));
    Then("the thread shows 'You are here' on Genesis 1", async () => {
      await waitFor(() => expect(threadNames()).toEqual(['Genesis 1']));
      expect(hereOnThread()).toBe('Genesis 1');
    });
    And('History holds 1 stop', () => holds(1));
  });

  Scenario('Deleting a day takes every place of that day and leaves the others', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Romans 8 with a stop on Hebrews 11 "By Faith" yesterday', async () => {
      setHistoryPaused(false);
      await openWithFaith();
    });
    And('he chooses Genesis 1 in the chapter picker', chooseGenesis);
    And('a talk link takes him to John 1', async () => {
      await talkLink();
      await holds(3);
    });
    When('he opens History from Tools', openHistory);
    And('he chooses to delete a stop or a day from the menu', choosesToDelete);
    And('he taps John 1 on the thread and deletes that day', () => deletes('John 1', 'day'));
    Then('History holds 1 stop', () => holds(1));
    And('the one left is Hebrews 11', async () => expect((await stops())[0].id).toBe('faith'));
  });

  Scenario('Delete everything asks once, says what goes, and leaves no row', ({ Given, When, Then, And }) => {
    opensWith({ Given, And });
    When('he opens History from Tools', openHistory);
    And('he chooses Delete everything from the menu', async () => press(await menu(), /^Delete everything/));
    Then('he is asked, and told that all 2 places go and his talks, words and settings stay', async () => {
      await waitFor(async () => expect((await menu()).textContent).toContain('This deletes all 2 places'));
      expect(await menu()).toHaveTextContent('Your talks, words and settings stay.');
    });
    And('History holds 2 stops', () => holds(2));
    When('he confirms Delete everything', async () => press(await menu(), 'Delete everything'));
    Then('History says it is deleted and keeps no row', async () => {
      await waitFor(async () => expect((await menu()).textContent).toContain('Your history is deleted.'));
      await historyWritesSettled();
      expect(await db.stops.count()).toBe(0);
      expect(threadNames()).toEqual([]);
      await closeSheet();
    });
  });

  Scenario('Paused, no place is written, the arrows still work, and History says so with a way to go on', ({ Given, When, Then, And }) => {
    opensWith({ Given, And });
    When('he opens History from Tools', openHistory);
    And('he pauses History from the menu', async () => {
      kept = await keptNow();
      await press(await menu(), /^Pause/);
      await closeSheet();
    });
    Then('History says it is paused', () => expect(document.body).toHaveTextContent('History is paused: no place is being kept.'));
    When('he goes back to the Reader', () => backToReader('John 1'));
    And('he types Genesis 1:14 in the chapter picker and goes to it', () => goToTyped('Genesis 1:14'));
    Then('what is kept has not changed', async () => expect(await keptNow()).toEqual(kept));
    When('he taps the arrow {string}', tapsArrow);
    Then('the Reader shows John 1', () => onChapter('John 1'));
    And('nothing more is kept either', async () => expect(await keptNow()).toEqual(kept));
    When('he opens History a second time', openHistory);
    And('he taps Go on', () => user.click(getButton('Go on')));
    Then('History is no longer paused', () => expect(document.body).not.toHaveTextContent('History is paused'));
  });

  Scenario('A chapter turned to is headed by its own heading, not that of the place he jumped to', ({ Given, When, Then, And }) => {
    const hide = (state: 'visible' | 'hidden'): void => {
      vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(state);
      act(() => void document.dispatchEvent(new Event('visibilitychange')));
    };
    Given('Lampas is opened on Romans 8', () => open());
    And('he chooses Genesis 1 in the chapter picker', chooseGenesis);
    And('he turns to Genesis 2', async () => {
      await user.click(await waitFor(() => getButton('Genesis 2 ›')));
      await onChapter('Genesis 2');
    });
    When('he leaves Lampas for more than 30 minutes and comes back', () => {
      hide('hidden');
      skew += 31 * 60_000;
      hide('visible');
    });
    And('he stays on Genesis 2 a minute', () => {
      skew += 60_000;
    });
    And('he opens History from Tools', openHistory);
    Then("the thread's Genesis 2 row is headed {string}", async (_, heading: string) => {
      await waitFor(() => {
        const row = Array.from(document.querySelectorAll('[data-stop]')).find((b) => b.getAttribute('aria-label')!.startsWith('Genesis 2, '));
        expect(row?.getAttribute('aria-label')).toContain(`Genesis 2, ${heading}, `);
        expect(within(row as HTMLElement).getByText(heading, { exact: false })).toBeInTheDocument();
      });
    });
  });

  // mw-mr4xgrw.269
  const headedJohn = async (_: unknown, heading: string): Promise<void> => {
    await waitFor(async () => expect((await stops()).find((s) => nameOf(s) === 'jhn 1')?.heading).toBe(heading));
  };

  Scenario('A stop whose chapter could not be loaded has its heading once he comes back to it', ({ Given, When, Then, And }) => {
    let offline = false;
    Given('Lampas is opened on Romans 8', () => open());
    And('John 1 cannot be fetched', () => {
      offline = true;
      const base = globalThis.fetch;
      vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) => (offline && String(input).startsWith('/data/jhn/1.json') ? Promise.reject(new TypeError('Failed to fetch')) : base(input, init)));
    });
    When('a talk link takes him to John 1 and it cannot be shown', async () => {
      act(() => openedByTutor('jhn', 1));
      await waitFor(() => getButton('Try again'));
      await act(() => frames(10));
      await historyWritesSettled();
    });
    Then('History holds 1 stop', () => holds(1));
    And('the stop has no heading', async () => {
      expect((await stops())[0].heading).toBeUndefined();
    });
    When('John 1 can be fetched again', () => {
      offline = false;
    });
    And('he chooses Genesis 1 in the chapter picker', chooseGenesis);
    And("he presses the phone's Back to John 1", async () => {
      await sheetEntriesGone();
      await back();
      await onChapter('John 1');
    });
    Then("the John 1 stop's heading is {string}", headedJohn);
  });

  Scenario('A stop with no heading has one once Lampas is opened on it again', ({ Given, Then }) => {
    Given('Lampas is opened on John 1 where a stop with no heading was kept', () => {
      const stop: HistoryStop = { id: 'bare', place: { book: 'jhn', chapter: 1 }, means: 'other', visits: [{ chapter: { book: 'jhn', chapter: 1 }, start: Date.now() - 60_000, length: 30_000, listened: false }] };
      return open('#/?b=jhn&c=1', 'John 1', false, [stop]);
    });
    Then("the John 1 stop's heading is {string}", headedJohn);
  });

  Scenario('With the switch off the tutor is told only that his history is off', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Romans 8 with a stop on Hebrews 11 "By Faith" yesterday', openWithFaith);
    And('the switch {string} is turned Off in Settings', turnsTheSwitchOff as never);
    When('he asks the tutor {string} and it asks for {string}', asksTheTutor as never);
    Then('nothing of History is in any request', () => {
      expect(requests()).toHaveLength(2);
      for (const request of requests()) for (const kept of ['By Faith', 'Hebrews 11', written(faithAt)]) expect(JSON.stringify(request)).not.toContain(kept);
    });
    And('the follow-up tells it only that his history is off', () => {
      expect(requests()[1].asked).toEqual({ visited: { history: 'off' } });
    });
  });
});
