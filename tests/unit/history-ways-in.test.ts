// tests/unit/history-ways-in.test.ts — every way into the Reader (the vault's plans/lampas-history-2026-12-23/design.md, 'The code it meets', and every mover of src/nav/route.ts) and what
// History records for it (mw-fi2wq9i.3): the stop and the means it makes, or why it makes none. Each row drives the real function the screen calls, with what the screen passes; a second test
// holds the screens to passing it, and a third fails when route.ts exports a function that no row and no reader claims.
import 'fake-indexeddb/auto';
import { readdirSync, readFileSync } from 'node:fs';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement } from 'react';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Chapter } from '../../src/data/chapter';
import { setOpenChapter } from '../../src/data/readerChapter';
import { db, type HistoryPlace, type HistoryStop } from '../../src/data/db';
import { keepStops, listStops } from '../../src/data/repositories/stops';
import { clearBus } from '../../src/events/bus';
import { historyWritesSettled, startHistoryRecorder } from '../../src/history/recorder';
import { ReferenceLink } from '../../src/markdown/ReferenceCard';
import { forgetTrail, saveLastRoute } from '../../src/nav/lastRoute';
import { LinkOpener } from '../../src/nav/LinkOpener';
import { linkOf } from '../../src/nav/links';
import { askAboutWord, askInReader, bringVerse, forgetRead, openAtVerse, openedByTutor, readPassage, talkInReader } from '../../src/nav/readerRequest';
import { crossChapter } from '../../src/reader/crossChapter';
import { stubChapterFetch } from '../support/chapter-fetch';
import { routeModule as route, watchAddress } from '../support/routes';
import { ASYNC_WAIT_MS } from '../support/timeouts';

const MIN = 60_000;
const T0 = 1_800_000_000_000;
const timeout = ASYNC_WAIT_MS;

let clock = T0;
let stopRecorder: (() => Promise<void>) | undefined;
let unkeep: () => void = () => undefined;

const chapterWith = (): Chapter => ({ book: 'x', chapter: 1, verses: [{ n: 1, g: [], e: [], h: 'A heading' }] }) as unknown as Chapter;

/** The stop he is on when a row begins: John 1, a minute old, so the recorder has a 'here'. */
const SEED: HistoryStop = { id: 'seed', place: { book: 'jhn', chapter: 1 }, means: 'other', visits: [{ chapter: { book: 'jhn', chapter: 1 }, start: T0 - MIN, length: MIN, listened: false }] };

const START = '#/?b=jhn&c=1';

const idle = historyWritesSettled;

async function start(): Promise<void> {
  await keepStops([SEED]);
  window.history.replaceState(null, '', `/${START}`);
  // the chapter the Reader has open, as it tells it (a word link opens it)
  setOpenChapter('jhn', 1);
  stopRecorder = startHistoryRecorder({ now: () => clock, load: () => Promise.resolve(chapterWith()), painted: () => Promise.resolve() });
  saveLastRoute(window.location.hash);
  unkeep = watchAddress(() => saveLastRoute(window.location.hash));
  await idle();
}

async function move(action: () => unknown): Promise<void> {
  clock += MIN;
  await action();
  await idle();
}

const back = async (steps?: number): Promise<void> => {
  const popped = new Promise<void>((resolve) => window.addEventListener('popstate', () => resolve(), { once: true }));
  if (steps === undefined) window.history.back();
  else window.history.go(steps);
  await popped;
};

/** The link a reference in an answer, or an address from outside, carries: pushed, and resolved by the screen that stands in for the Reader. */
async function followLink(ref: string): Promise<void> {
  route.openHash(`#/?ref=${ref}`);
  const link = linkOf(window.location.hash)!;
  render(createElement(LinkOpener, { link }));
  await vi.waitFor(() => expect(linkOf(window.location.hash)).toBeNull(), { timeout });
}

async function wordLink(word: string): Promise<void> {
  route.openHash(`#/?word=${word}`);
  render(createElement(LinkOpener, { link: linkOf(window.location.hash)! }));
  await vi.waitFor(() => expect(linkOf(window.location.hash)).toBeNull(), { timeout });
}

/** The card of a reference, as the cross-reference list draws it, and its Open. */
async function openCard(written: string, from?: string): Promise<void> {
  render(createElement(ReferenceLink, { written, ...(from && { from: { verse: from } }), children: written }));
  await userEvent.click(screen.getByRole('link', { name: written }));
  await userEvent.click(await screen.findByRole('button', { name: /^Open/ }, { timeout }));
}

interface Row {
  /** the way in, and the file of src/ whose call this is */
  way: string;
  /** done before the row is measured */
  before?: () => unknown;
  act: () => unknown;
  /** what History does: a new stop, or no stop (a visit of a chapter, or nothing), with why */
  want: { stop: HistoryPlace; means: string; from?: HistoryPlace } | { visit: string; why: string } | { none: string };
  /** the mover of src/nav/route.ts this row is the claim of */
  opener?: string;
}

const at = (book: string, chapter: number, verse?: number): HistoryPlace => ({ book, chapter, ...(verse !== undefined && { verse }) });

const ROWS: Row[] = [
  // ——— The phone and the address
  { way: 'the phone’s Back (watchAddress: popstate, then hashchange)', before: () => route.openReader({ book: 'gen', chapter: 1 }, { means: 'picker' }), act: () => back(), want: { visit: 'jhn 1', why: '‘here’ moves back to the stop the entry carries' } },
  { way: 'the back chip (src/Reader.tsx, src/kit/peek/react.tsx: history.go to the entry he left)', before: () => route.openReader({ book: 'gen', chapter: 1 }, { means: 'reference' }), act: () => back(-1), want: { visit: 'jhn 1', why: 'it lands on an entry that carries its stop, as the phone’s Back does' } },
  { way: 'the address rewritten with the view (src/nav/readerAddress.ts)', act: () => route.replaceHash('#/?b=jhn&c=1&view=greek'), want: { none: 'the same chapter' }, opener: 'replaceHash' },

  // ——— Page turns and read-aloud running on
  { way: 'a page swipe (src/reader/useChapterSwipe.ts)', act: () => route.openReader({ book: 'jhn', chapter: 2 }), want: { visit: 'jhn 2', why: 'a page turned' } },
  { way: 'a chapter button (src/ChapterNav.tsx)', act: () => route.openReader({ book: 'jhn', chapter: 2 }), want: { visit: 'jhn 2', why: 'a page turned' } },
  { way: 'Turn pages past a chapter’s edge (src/reader/crossChapter.ts)', act: () => crossChapter('jhn', 1, 1), want: { visit: 'jhn 2', why: 'a page turned' } },
  { way: 'read aloud running on (src/speech/readAloud.ts)', act: () => route.openReader({ book: 'jhn', chapter: 2 }, { running: true }), want: { visit: 'jhn 2', why: 'the voice running on is no jump' } },
  { way: 'follow-along going on to its next reference (src/speech/passagePlayer.ts replaceReader)', act: () => route.replaceReader({ book: 'gen', chapter: 1 }, { running: true }), want: { visit: 'gen 1', why: 'the voice running on is no jump' }, opener: 'replaceReader' },
  { way: 'the Verse view’s arrow into the next chapter (src/reader/steps.ts replaceHash)', act: () => route.replaceHash('#/?b=jhn&c=2&p=1'), want: { visit: 'jhn 2', why: 'a page turned' } },
  { way: 'the Reading ladder’s next verse in the Verse view (src/ReadingLadder.tsx moveVerse)', act: () => route.moveVerse({ book: 'jhn', chapter: 2, verse: 3 }), want: { visit: 'jhn 2', why: 'beside the chapter he was on' }, opener: 'moveVerse' },

  // ——— Jumps that say their means
  { way: 'the chapter picker’s grid (src/ChapterPicker.tsx)', act: () => route.openReader({ book: 'gen', chapter: 1 }, { means: 'picker' }), want: { stop: at('gen', 1), means: 'picker' }, opener: 'openReader' },
  { way: 'the chapter picker choosing the chapter beside (src/ChapterPicker.tsx)', act: () => route.openReader({ book: 'jhn', chapter: 2 }, { means: 'picker' }), want: { stop: at('jhn', 2), means: 'picker' } },
  { way: 'Go to a chapter typed in the picker (src/ChapterPicker.tsx)', act: () => route.openReader({ book: 'col', chapter: 1 }, { means: 'go-to' }), want: { stop: at('col', 1), means: 'go-to' } },
  { way: 'Go to a verse of the chapter on screen (src/ChapterPicker.tsx bringVerse)', act: () => bringVerse('jhn', 1, 18, { means: 'go-to' }), want: { stop: at('jhn', 1, 18), means: 'go-to' } },
  { way: 'Go to the verse he is already at', before: () => bringVerse('jhn', 1, 18, { means: 'go-to' }), act: () => bringVerse('jhn', 1, 18, { means: 'go-to' }), want: { none: 'he is there already' } },
  { way: 'a timeline card’s verse in the chapter on screen (src/Reader.tsx bringVerse)', act: () => bringVerse('jhn', 1, 6, { means: 'reference' }), want: { stop: at('jhn', 1, 6), means: 'reference' } },
  { way: 'Go to a verse of another chapter (src/ChapterPicker.tsx openAtVerse)', act: () => openAtVerse('jhn', 18, 2, false, { means: 'go-to' }), want: { stop: at('jhn', 18, 2), means: 'go-to' } },
  { way: 'a Paradigms word’s own verse (src/ParadigmsScreen.tsx openAtVerse)', act: () => openAtVerse('mat', 3, 16, false, { means: 'reference' }), want: { stop: at('mat', 3, 16), means: 'reference' } },
  { way: 'a reference card’s Open (src/markdown/ReferenceCard.tsx)', act: () => openCard('Hebrews 11:3'), want: { stop: at('heb', 11, 3), means: 'reference' } },
  { way: 'a cross-reference’s card’s Open, from John 1:1', act: () => openCard('Hebrews 11:3', 'John 1:1'), want: { stop: at('heb', 11, 3), means: 'reference', from: at('jhn', 1, 1) } },
  { way: 'a reference card of a whole chapter', act: () => openCard('Hebrews 11'), want: { stop: at('heb', 11), means: 'reference' } },
  { way: 'a reference card from Share to Lampas, in its place (openAtVerse replacing)', act: () => openAtVerse('rom', 8, 28, true, { means: 'reference' }), want: { stop: at('rom', 8, 28), means: 'reference' } },
  { way: 'a reference link to a verse (src/nav/LinkOpener.tsx)', act: () => followLink('Heb.11.3'), want: { stop: at('heb', 11, 3), means: 'reference' }, opener: 'openHash' },
  { way: 'a reference link to a verse of the chapter on screen', act: () => followLink('John.1.14'), want: { stop: at('jhn', 1, 14), means: 'reference' } },
  { way: 'a reference link to another chapter', act: () => followLink('Col.1'), want: { stop: at('col', 1), means: 'reference' } },
  { way: 'a word link (src/nav/LinkOpener.tsx)', act: () => wordLink('G3056'), want: { none: 'it opens the chapter he is on' } },
  { way: 'the Reader’s own passage view (src/Reader.tsx openVerseRange)', act: () => route.openVerseRange({ book: 'jhn', chapter: 1, from: 1, to: 5 }), want: { none: 'the Verse view of the chapter on screen' } },
  { way: 'follow-along’s first move (src/speech/passagePlayer.ts)', act: () => route.openReader({ book: 'gen', chapter: 1 }, { means: 'reference' }), want: { stop: at('gen', 1), means: 'reference' } },
  { way: 'the tutor’s go (src/Talk.tsx, src/tutor/registry.ts openedByTutor)', act: () => openedByTutor('col', 1), want: { stop: at('col', 1), means: 'talk' } },
  { way: 'the Parsing drill’s Ask the tutor (src/DrillScreen.tsx askInReader)', act: () => askInReader('gen', 1, 2, 'why?'), want: { stop: at('gen', 1, 2), means: 'talk' } },
  { way: 'the Parsing drill’s Talk (src/DrillScreen.tsx talkInReader)', act: () => talkInReader('gen', 1, 3), want: { stop: at('gen', 1, 3), means: 'talk' } },
  { way: 'the Quick test’s Ask the tutor (src/QuizScreen.tsx askAboutWord)', act: () => askAboutWord('gen', 1, 4, 'why?', {} as Parameters<typeof askAboutWord>[4]), want: { stop: at('gen', 1, 4), means: 'talk' } },
  { way: 'a tutor’s answer’s Reader chip (src/TutorLinks.tsx)', act: () => route.openReader({ book: 'gen', chapter: 1, verse: 5 }, { means: 'talk' }), want: { stop: at('gen', 1, 5), means: 'talk' } },
  { way: 'the reading plan’s Read (src/today/Today.tsx)', act: () => route.openReader({ book: 'gen', chapter: 1 }, { means: 'plan' }), want: { stop: at('gen', 1), means: 'plan' } },
  { way: 'the Goal’s chapter (src/GoalScreen.tsx openReader)', act: () => route.openReader({ book: 'gen', chapter: 1 }, { means: 'plan' }), want: { stop: at('gen', 1), means: 'plan' } },
  { way: 'the Goal’s next passage (src/GoalScreen.tsx openVerseRange)', act: () => route.openVerseRange({ book: 'gen', chapter: 1, from: 1, to: 3 }, { means: 'plan' }), want: { stop: at('gen', 1, 1), means: 'plan' }, opener: 'openVerseRange' },
  { way: 'a Reading ladder verse (src/ReadingLadder.tsx openVerseAt)', act: () => route.openVerseAt({ book: 'gen', chapter: 1, verse: 3 }, { means: 'other' }), want: { stop: at('gen', 1, 3), means: 'other' }, opener: 'openVerseAt' },
  { way: 'Hands-free ‘listen in Audible’ (src/handsFree/audible.ts)', act: () => route.openReader({ book: 'gen', chapter: 1 }, { means: 'go-to' }), want: { stop: at('gen', 1), means: 'go-to' } },
  { way: 'Hands-free ‘read John 18:2’ (src/nav/readerRequest.ts readPassage)', act: () => readPassage('jhn', 18, 2), want: { stop: at('jhn', 18, 2), means: 'go-to' } },
  { way: 'Hands-free ‘read Genesis 1’', act: () => readPassage('gen', 1, 1), want: { stop: at('gen', 1), means: 'go-to' } },
  { way: 'Hands-free ‘next chapter’ (src/handsFree/commands.ts)', act: () => readPassage('jhn', 2, 1, () => crossChapter('jhn', 1, 1)), want: { visit: 'jhn 2', why: 'a page turned' } },

  // ——— Moves within the chapter, and screens that are not the Reader
  { way: 'a verse number tapped (src/Reader.tsx openVerse)', act: () => route.openVerse(5), want: { none: 'the Verse view of the chapter on screen' }, opener: 'openVerse' },
  { way: 'a held verse’s range (src/copy/useCopyHold.ts openVerseRange)', act: () => route.openVerseRange({ book: 'jhn', chapter: 1, from: 2, to: 4 }), want: { none: 'the Verse view of the chapter on screen' } },
  { way: 'the passage under a heading (openPassage)', act: () => route.openPassage(1), want: { none: 'the Verse view of the chapter on screen' }, opener: 'openPassage' },
  { way: 'the Verse view’s arrow to another passage (movePassage)', act: () => route.movePassage(6), want: { none: 'the chapter on screen' }, opener: 'movePassage' },
  { way: 'closing the Verse view (closeVerse)', before: () => route.openVerse(5), act: () => route.closeVerse(), want: { none: 'closing is no move' }, opener: 'closeVerse' },
  { way: 'a screen (navigate)', act: () => route.navigate('words'), want: { none: 'another screen' }, opener: 'navigate' },
  { way: 'a header’s back button (backTo)', before: () => route.navigate('words'), act: () => route.backTo('home'), want: { none: 'the Reader he left' }, opener: 'backTo' },
  { way: 'the IPA course', act: () => route.openIpaCourse(), want: { none: 'another screen' }, opener: 'openIpaCourse' },
  { way: 'a page of Help', act: () => route.openHelpPage('licence'), want: { none: 'another screen' }, opener: 'openHelpPage' },
  { way: 'the Library', act: () => route.openLibrary(), want: { none: 'another screen' }, opener: 'openLibrary' },
  { way: 'a lesson on variants', act: () => route.openVariantLesson(2), want: { none: 'another screen' }, opener: 'openVariantLesson' },
  { way: 'another page of the lessons', before: () => route.openVariantLesson(2), act: () => route.showVariantLesson(3), want: { none: 'another screen' }, opener: 'showVariantLesson' },
  { way: 'leaving the lessons’ list', before: () => route.openVariantLesson(), act: () => route.leaveVariantLessons(), want: { none: 'back to where he was' }, opener: 'leaveVariantLessons' },
  { way: 'leaving a lesson for the list', before: () => route.openVariantLesson(2), act: () => route.backToVariantLessons(), want: { none: 'another screen' }, opener: 'backToVariantLessons' },
  { way: 'a Memorize session', act: () => route.openMemorizeSession('Rom.8.28', 'en'), want: { none: 'another screen' }, opener: 'openMemorizeSession' },
  { way: 'leaving Memorize', before: () => route.openMemorizeSession('Rom.8.28', 'en'), act: () => route.closeMemorize(), want: { none: 'back to where he was' }, opener: 'closeMemorize' },
  { way: 'a verse list', act: () => route.openVerseList(3), want: { none: 'another screen' }, opener: 'openVerseList' },
  { way: 'Your requests', act: () => route.openRequests('about'), want: { none: 'another screen' }, opener: 'openRequests' },
  { way: 'the Licence page', act: () => route.openLicence('reader'), want: { none: 'another screen' }, opener: 'openLicence' },
  { way: 'leaving the Licence page', before: () => route.openLicence('reader'), act: () => route.closeLicence('reader'), want: { none: 'back to where he was' }, opener: 'closeLicence' },
  { way: 'the placement', act: () => route.openPlacement('goal'), want: { none: 'another screen' }, opener: 'openPlacement' },
  { way: 'the placement’s end card', before: () => route.openPlacement('goal'), act: () => route.showPlacementCard('k'), want: { none: 'another screen' }, opener: 'showPlacementCard' },
  { way: 'a Hard sounds lesson', act: () => route.openSoundLesson('theta'), want: { none: 'another screen' }, opener: 'openSoundLesson' },
  { way: 'a step of a Hard sounds lesson', before: () => route.openSoundLesson('theta'), act: () => route.showSoundStep(2), want: { none: 'another screen' }, opener: 'showSoundStep' },
  { way: 'other days of History', before: () => route.navigate('history'), act: () => route.showHistory('week'), want: { none: 'another screen' }, opener: 'showHistory' },
  { way: 'a Paradigms table', act: () => route.openParadigm({ table: 'article' }), want: { none: 'another screen' }, opener: 'openParadigm' },
  { way: 'a sheet opened over the Reader (src/ui/sheetBack.ts)', act: () => window.history.pushState({ ...(window.history.state as object | null), sheet: 1 }, '', window.location.href), want: { none: 'a sheet is no move' } },
];

/** route.ts's other exports: they read an address or make one, and move nothing. */
const READERS = [
  'entryNumber', 'hashFor', 'helpPageOf', 'historyHash', 'historyOf', 'historyViewOf', 'ipaHash', 'ipaLanguageOf', 'isTutorGo', 'libraryHash', 'libraryOf', 'licenceOriginOf', 'memorizeSessionHash', 'memorizeSessionOf', 'openedOnReader',
  'paradigmHash', 'paradigmOf', 'pathOf', 'placementCardHash', 'placementCardOf', 'placementOriginOf', 'readerHash', 'readerOf', 'requestsOf', 'routeOf', 'sameScreenAddress', 'soundLessonOf',
  'startEntryNumbers', 'useAddress', 'useRoute', 'variantLessonHash', 'variantLessonOf', 'verseListHash', 'verseListOf', 'watchAddress',
];

const stops = async (): Promise<HistoryStop[]> => (await listStops()).sort((a, b) => a.visits[0].start - b.visits[0].start);
const chapterName = (p: HistoryPlace) => `${p.book} ${p.chapter}`;

beforeEach(async () => {
  clock = T0;
  window.localStorage.clear();
  forgetTrail();
  clearBus();
  forgetRead();
  stubChapterFetch();
  await db.open();
  await db.stops.clear();
});

afterEach(async () => {
  cleanup();
  unkeep();
  await stopRecorder?.();
  stopRecorder = undefined;
  vi.unstubAllGlobals();
});

afterAll(() => db.close());

describe('every way into the Reader', () => {
  it.each(ROWS)('$way', async ({ before, act, want }) => {
    await start();
    if (before) await move(before);
    const had = await stops();
    await move(act);
    const now = await stops();
    const made = now.filter((s) => !had.some((h) => h.id === s.id));
    const visits = now.flatMap((s) => s.visits.slice(had.find((h) => h.id === s.id)?.visits.length ?? 0)).map((v) => chapterName(v.chapter));
    if ('stop' in want) {
      expect(made.map((s) => ({ place: s.place, means: s.means, from: s.from }))).toEqual([{ place: want.stop, means: want.means, from: want.from }]);
    } else {
      expect(made, 'why' in want ? want.why : want.none).toEqual([]);
      expect(visits).toEqual('visit' in want ? [want.visit] : []);
    }
  });
});

describe('the table', () => {
  it('has a row for every function of route.ts that moves the address: a new export goes into a row, or into READERS if it moves nothing', () => {
    const exported = Object.entries(route)
      .filter(([, value]) => typeof value === 'function')
      .map(([name]) => name);
    const claimed = [...new Set(ROWS.flatMap((r) => (r.opener ? [r.opener] : [])))];
    expect(exported.filter((name) => !READERS.includes(name)).sort()).toEqual(claimed.sort());
  });

  /** The functions whose call takes him to a place of the Bible. */
  const WAYS = /\b(openReader|openAtVerse|bringVerse|openVerseAt|openVerseRange|replaceReader)\(/g;

  /** Calls that say no means, with why. */
  const SAYS_NONE: Record<string, string> = {
    'src/Reader.tsx: openVerseRange({ book: BOOK, chapter: CHAPTER, from: verses[0].n, to: verses[verses.length - 1].n, view: v, weave: w })': 'the Verse view of the chapter on screen',
    'src/ChapterNav.tsx: openReader({ book: to.book, chapter: to.chapter })': 'a page turned',
    'src/reader/crossChapter.ts: openReader({ book: to.book, chapter: to.chapter })': 'a page turned',
    'src/reader/useChapterSwipe.ts: openReader({ book: to.book, chapter: to.chapter })': 'a page turned',
    'src/reader/steps.ts: openReader({ book, chapter })': 'a page turned: the Verse view’s arrow into another chapter',
    'src/copy/useCopyHold.ts: openVerseRange({ book: chapter.code, chapter: chapter.chapter, from: first, to, view: here.view, weave: here.weave })': 'the Verse view of the chapter on screen',
    'src/history/recorder.ts: openReader({ book: place.book, chapter: place.chapter })': 'the Forward arrow: the recorder that asks knows the stop',
    'src/history/recorder.ts: replaceReader({ book: place.book, chapter: place.chapter })': 'the Back arrow, where the browser has no step back to it: the same',
  };

  /** The whole call that begins at `from` in `source`: up to the parenthesis that closes it. */
  function callAt(source: string, from: number): string {
    let depth = 0;
    for (let i = source.indexOf('(', from); i < source.length; i++) {
      if (source[i] === '(') depth += 1;
      else if (source[i] === ')' && (depth -= 1) === 0) return source.slice(from, i + 1);
    }
    return source.slice(from);
  }

  it('holds every screen’s call to saying its means, or to being listed with why it says none', () => {
    const files = readdirSync('src', { recursive: true, encoding: 'utf8' })
      .map((f) => `src/${f}`)
      .filter((f) => /\.tsx?$/.test(f) && f !== 'src/nav/route.ts');
    const silent: string[] = [];
    for (const file of files) {
      const source = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '');
      for (const found of source.matchAll(WAYS)) {
        if (/function\s+$/.test(source.slice(0, found.index))) continue;
        const call = callAt(source, found.index);
        if (!/\b(means|running|moving)\b|\bsaid\b/.test(call)) silent.push(`${file}: ${call}`);
      }
    }
    expect(silent.filter((s) => !SAYS_NONE[s])).toEqual([]);
    expect(Object.keys(SAYS_NONE).filter((s) => !silent.includes(s))).toEqual([]);
  });
});
