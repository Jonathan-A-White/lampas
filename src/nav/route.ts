// src/nav/route.ts — the screens (ROUTES, gathered from the files of src/screens/, src/nav/screen.ts), told apart by the address hash, so the phone's Back button walks them.
// The reader's own state rides in the same hash after a '?': book (b, its code as public/data/index.json has it), chapter (c),
// view, weave and the selected verse (v), e.g. '#/?b=rom&c=8&view=greek&weave=off&v=28'. An address with a chapter and no book
// is Romans (every address kept before the picker, mw-5r3p30.60, was). src/nav/lastRoute.ts keeps these addresses across a close.
// A link from outside rides in the same hash on the reader's path: '#/?ref=Rom.8.28' (a reference, also 'Rom 8:28', 'Romans 8:28', '1John.1.9', 'Rom 8') or
// '#/?word=G3551' (a Strong's number or a lemma); readerOf does not read them. src/nav/links.ts reads and resolves them (docs/links.md), and
// src/nav/LinkOpener.tsx replaces them by the plain reader address above before the Reader opens, so they are never kept.
import { useSyncExternalStore } from 'react';
import { bookOf } from '../data/books';
import { paradigmById } from '../data/paradigms';
import type { ReaderView, Weave } from '../data/repositories';
import { saying, type Said } from '../history/means';
import type { Shown } from '../history/window';
import { withoutMarks } from '../reader/septuagint';
import type { CourseLanguage } from '../ipa/course';
import type { MemorizeLang } from '../memorize/languages';
import { previousAddress } from './lastRoute';
import { pathOf } from './path';
import { hashIn, routeIn, routeTableOf, type Route, type ScreenAddress } from './screen';
import { SCREEN_FILES } from './screenFiles';

export type { Route };

/** Every screen of the app by name, gathered from the names of the files of src/screens/ (src/nav/screen.ts): a new screen is one new file there. A Route has an entry in it or its file fails typecheck. */
export const ROUTE_TABLE: Readonly<Record<Route, ScreenAddress>> = routeTableOf(SCREEN_FILES);

/** Every screen of the app, once: the list the tutor's places are checked against (src/tutor/registry.ts, tests/unit/tutor-registry.test.ts). */
export const ROUTES = Object.keys(ROUTE_TABLE) as Route[];

/** What the history entry of a place the tutor took him to carries (mw-t3xu9a.4): a pushed entry, so Back returns to where he was; the Talk sheet beneath it comes back with Back (src/ui/sheetBack.ts leaveSheetForTutor). */
export type TutorGoEntry = { tutorGo: true };

/** True when the entry he is on is one the tutor took him to. */
export const isTutorGo = (): boolean => (window.history.state as Partial<TutorGoEntry> | null)?.tutorGo === true;

/** What the address says about the reader; a key is missing when the address does not say. */
export interface ReaderAddress {
  /** the book's code: 'rom', '1jn' */
  book?: string;
  chapter?: number;
  view?: ReaderView;
  weave?: Weave;
  verse?: number;
  /** the first verse of the passage under a section heading, when the Verse view shows that passage (src/data/passage.ts) */
  passage?: number;
  /** the last verse, when the Verse view shows any range of the chapter (a lesson's, src/data/passage.ts rangeOf) rather than the passage under a heading */
  passageTo?: number;
}

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

/** Calls `listener` on every change of the address: a move of the app's own (navigate, openVerse, replaceHash) and the phone's Back or Forward. */
export function watchAddress(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener('hashchange', listener);
  window.addEventListener('popstate', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('hashchange', listener);
    window.removeEventListener('popstate', listener);
  };
}

export { pathOf };

export const routeOf = (hash: string): Route => routeIn(ROUTE_TABLE, hash);

/** The Verse lists screen (src/lists/); one list is `#/lists/<id>`. */
export const LISTS_PATH = '#/lists';

/** The Memorize screen (src/memorize/); one session is `#/memorize/<canonical reference>/<en|el|he|weave>`, and the bare address opens the next verse that is due. */
export const MEMORIZE_PATH = '#/memorize';

/** The in-app copy of Robinson's essay (src/Essay.tsx), a page under the Preface. */
export const ESSAY_PATH = '#/preface/robinson';

/** The lessons on variant readings (src/lessons/VariantLessons.tsx): the list, and one page is `#/lessons/variants/<n>`, n from 1. */
export const LESSONS_PATH = '#/lessons/variants';

const pageOpenedOnReader = typeof window === 'undefined' || routeOf(window.location.hash) === 'home';

/** The page was loaded on the Reader (a reopen, a link, a reload there), not on another screen. A page loaded on Settings and reloaded there
 * reaches the Reader later by Back, to an entry whose address holds the weave from before he chose another: that older address must not win
 * over the saved setting (src/reader/useReaderSettings.ts, mw-5r3p30.658). */
export const openedOnReader = (): boolean => pageOpenedOnReader;

export const hashFor = (route: Route): string => hashIn(ROUTE_TABLE, route);

const wholeNumber = (text: string | null): number | undefined => (text !== null && /^[1-9]\d{0,3}$/.test(text) ? Number(text) : undefined);

/** The reader state an address carries; anything it does not say clearly is left out. */
export function readerOf(hash: string): ReaderAddress {
  const q = hash.indexOf('?');
  const params = new URLSearchParams(q < 0 ? '' : hash.slice(q + 1));
  const address: ReaderAddress = {};
  const book = params.get('b');
  if (book !== null && bookOf(book)) address.book = book;
  const chapter = wholeNumber(params.get('c'));
  if (chapter !== undefined) address.chapter = chapter;
  const view = params.get('view');
  if (view === 'english' || view === 'greek') address.view = view;
  const weave = params.get('weave');
  if (weave === 'off' || weave === 'solid' || weave === 'solid+learning') address.weave = weave;
  const verse = wholeNumber(params.get('v'));
  if (verse !== undefined) address.verse = verse;
  const passage = wholeNumber(params.get('p'));
  if (passage !== undefined) address.passage = passage;
  const passageTo = wholeNumber(params.get('pt'));
  if (passage !== undefined && passageTo !== undefined && passageTo >= passage) address.passageTo = passageTo;
  return address;
}

/** The reader's address, always in the same order so the same state is the same string. */
export function readerHash({ book, chapter, view, weave, verse, passage, passageTo }: ReaderAddress): string {
  const params = new URLSearchParams();
  if (book !== undefined) params.set('b', book);
  if (chapter !== undefined) params.set('c', String(chapter));
  if (view) params.set('view', view);
  if (weave) params.set('weave', weave);
  if (verse !== undefined) params.set('v', String(verse));
  if (passage !== undefined) params.set('p', String(passage));
  if (passage !== undefined && passageTo !== undefined) params.set('pt', String(passageTo));
  const query = params.toString();
  return query ? `#/?${query}` : '#/';
}

/**
 * Whether two addresses are the same screen as a held sheet means it (src/wordReturn.ts, src/ideaReturn.ts): equal, or both the Reader on the same book and chapter. The Reader writes
 * its own view, weave and verse into the entry he is on (src/nav/readerAddress.ts), so the address a sheet was held at and the one Back lands on can differ in those alone
 * (#/?b=rom&c=8 and #/?b=rom&c=8&view=english&weave=off) and still be the one screen (mw-fnvjof.17.15).
 */
export function sameScreenAddress(a: string, b: string): boolean {
  if (a === b) return true;
  if (routeOf(a) !== 'home' || routeOf(b) !== 'home') return false;
  const x = readerOf(a);
  const y = readerOf(b);
  return x.book === y.book && x.chapter === y.chapter && x.passage === y.passage && x.passageTo === y.passageTo;
}

/** The two views of a paradigm table (mw-irpgqi.2): Learn (every form shown) and Drill (each cell blank until tapped, then Had it or Missed). */
export type ParadigmMode = 'learn' | 'drill';

/** The names the modes had before mw-irpgqi.2 (Study hid the cells, Review showed them): an address kept or linked then still opens the same view. */
const OLD_PARADIGM_MODES: Readonly<Record<string, ParadigmMode>> = { study: 'drill', review: 'learn' };

/** What the address says about the Paradigms screen: no table is the list; a table opens in a mode (Drill when it is not said). */
export interface ParadigmAddress {
  /** the table's id: 'article', 'eimi' */
  table?: string;
  mode?: ParadigmMode;
  /** the cell of the table that is a tapped word's own, by its name (paradigms cellName): it is lit and brought into view (mw-irpgqi.1) */
  cell?: string;
  /** the word whose cell it is, as the text has it ('ἀγαπῶ'), and its RP parsing code ('V-PAI-1S'): the screen says them beside the table's name */
  word?: string;
  parse?: string;
  /** the word's lemma ('ἀγαπάω'): the table can then show its own forms, This word (mw-irpgqi.4) */
  lemma?: string;
  /** the table shows the lemma's own forms (This word) and not the pattern's */
  own?: boolean;
  /** the word is a word of the Septuagint (`text=lxx`): its own forms are the Septuagint's laid with the New Testament's (mw-u2w5klk.289); absent, the New Testament's alone */
  septuagint?: boolean;
}

export function paradigmOf(hash: string): ParadigmAddress {
  const q = hash.indexOf('?');
  const params = new URLSearchParams(q < 0 ? '' : hash.slice(q + 1));
  const address: ParadigmAddress = {};
  const table = params.get('t');
  if (table !== null && paradigmById(table)) address.table = table;
  const mode = params.get('mode');
  const read = mode === 'learn' || mode === 'drill' ? mode : mode !== null ? OLD_PARADIGM_MODES[mode] : undefined;
  if (address.table !== undefined && read !== undefined) address.mode = read;
  const cell = params.get('cell');
  if (address.table !== undefined && cell) address.cell = cell;
  const word = params.get('w');
  const parse = params.get('p');
  if (address.table !== undefined && word && parse) {
    address.word = word;
    address.parse = parse;
  }
  const lemma = params.get('l');
  if (address.table !== undefined && lemma) {
    address.lemma = lemma;
    if (params.get('own') === '1') address.own = true;
    // a link made before the word was cleaned (or by hand) may carry Swete's punctuation: the word is without it (mw-u2w5klk.306)
    if (params.get('text') === 'lxx') {
      address.septuagint = true;
      if (address.word) address.word = withoutMarks(address.word);
    }
  }
  return address;
}

/** The Paradigms address, always in the same order. */
export function paradigmHash({ table, mode, cell, word, parse, lemma, own, septuagint }: ParadigmAddress): string {
  const params = new URLSearchParams();
  if (table !== undefined) params.set('t', table);
  if (table !== undefined && mode) params.set('mode', mode);
  if (table !== undefined && cell) params.set('cell', cell);
  if (table !== undefined && word && parse) {
    params.set('w', septuagint ? withoutMarks(word) : word);
    params.set('p', parse);
  }
  if (table !== undefined && lemma) {
    params.set('l', lemma);
    if (own) params.set('own', '1');
    if (septuagint) params.set('text', 'lxx');
  }
  const query = params.toString();
  return query ? `#/paradigms?${query}` : '#/paradigms';
}

/** The IPA course's address: `#/ipa` is Greek's, `#/ipa?lang=he` Hebrew's (mw-gdcyf98.24: one route, a language on it, so no screen of the app gains a place). */
export const ipaHash = (language: CourseLanguage = 'grc'): string => (language === 'he' ? '#/ipa?lang=he' : '#/ipa');

/** The language of the course an address opens: Hebrew when it says `lang=he`, else Greek. */
export function ipaLanguageOf(hash: string): CourseLanguage {
  const q = hash.indexOf('?');
  return new URLSearchParams(q < 0 ? '' : hash.slice(q + 1)).get('lang') === 'he' ? 'he' : 'grc';
}

const urlFor = (hash: string) => `${window.location.pathname}${window.location.search}${hash}`;

/**
 * The running number of the history entries (mw-fnvjof.17.431): while a Reader is on screen (startEntryNumbers), each entry the app pushes carries in history.state.entryNo one more than
 * the entry it was pushed from, and a sheet's entry, which copies the state beneath it (src/ui/sheetBack.ts), counts its depth on top. So the difference of two numbers is how many steps
 * of Back lie between their entries, which the way back to a verse left for a cross-reference counts on (src/xrefs/trail.ts). An entry with no number (a typed address, a cold open, one
 * pushed while no Reader was mounted) is given 0 when a Reader sees it, the start of a new count: nothing behind it is counted from there. With no Reader mounted (a test of one screen)
 * nothing is numbered and every entry's state is what its opener gives.
 */
type Numbered = { entryNo?: number; sheet?: number } | null;
let numbering = 0;

/** The number of the entry he is on, or null for one with none. */
export function entryNumber(): number | null {
  const state = window.history.state as Numbered;
  return typeof state?.entryNo === 'number' ? state.entryNo + (state.sheet ?? 0) : null;
}

/** Gives the entry he is on the number 0 when it has none (see entryNumber); true when it did. */
function numberHere(): boolean {
  if (numbering === 0 || entryNumber() !== null) return false;
  const state = window.history.state as Numbered;
  window.history.replaceState({ ...(state ?? {}), entryNo: -(state?.sheet ?? 0) }, '', window.location.href);
  return true;
}

/** The state of an entry about to be pushed from the one he is on: numbered one more than it while numbering is on, else `state` as given. */
function numbered<S extends object | null>(state: S): S | (S & { entryNo: number }) {
  if (numbering === 0) return state;
  return { ...(state ?? ({} as S)), entryNo: (entryNumber() ?? -1) + 1 } as S & { entryNo: number };
}

/** Numbers the entries from now on (a Reader calls it as it mounts); the function returned stops it. The entry he is on, and each one Back or Forward reaches, is numbered if it was not. */
export function startEntryNumbers(): () => void {
  numbering += 1;
  const stop = watchAddress(numberHere);
  if (numberHere()) notify();
  return () => {
    numbering -= 1;
    stop();
  };
}

/** Opens a screen; `replace` swaps the current history entry instead of adding one. Opening the screen he is already on adds nothing (a double tap). */
export function navigate(route: Route, options: { replace?: boolean; tutor?: boolean } = {}): void {
  if (options.replace) replaceHash(hashFor(route));
  else {
    if (window.location.hash === hashFor(route)) return;
    window.history.pushState(numbered(options.tutor ? ({ tutorGo: true } satisfies TutorGoEntry) : null), '', urlFor(hashFor(route)));
    notify();
  }
}

/** Opens the IPA course of a language, as a new Back step. */
export function openIpaCourse(language: CourseLanguage = 'grc'): void {
  const hash = ipaHash(language);
  if (window.location.hash === hash) return;
  window.history.pushState(numbered(null), '', urlFor(hash));
  notify();
}

/** A header back button's way to `route`: a step Back when the entry behind this one is that screen (the phone's Back after it then leaves this screen's
 * parent rather than returning to the screen he has just left, mw-5r3p30.458), else (a reload or a link left nothing behind) that screen opened afresh.
 * The Reader counts only as the plain Reader: behind an open verse or passage is a Verse view, which Back would reopen. */
export function backTo(route: Route): void {
  const behind = previousAddress();
  const plainReader = behind !== null && readerOf(behind).verse === undefined && readerOf(behind).passage === undefined;
  if (behind !== null && routeOf(behind) === route && (route !== 'home' || plainReader)) {
    window.history.back();
    return;
  }
  navigate(route);
}

/** The page of Help an address opens (`#/help?page=licence`), or undefined for the list; the screen checks the id against its pages (src/help.ts). */
export function helpPageOf(hash: string): string | undefined {
  const q = hash.indexOf('?');
  return (new URLSearchParams(q < 0 ? '' : hash.slice(q + 1)).get('page') ?? undefined) || undefined;
}

/** Opens a page of Help as a new Back step; Back returns to the list. */
export function openHelpPage(id: string): void {
  const hash = `#/help?page=${encodeURIComponent(id)}`;
  if (window.location.hash === hash) return;
  window.history.pushState(numbered(null), '', urlFor(hash));
  notify();
}

/** What the address says about the Library screen (src/library/): no kind is the home; a kind (`kind=lexicon`) is that kind's page, and a book (`book=<Resource ID>`) is the one the page opens at. Both are raw text:
 *  the screen checks them against the catalogue. `import` (`#/library?import`) is the page where he imports his Logos list, and wins over a kind; `import=<id>` (a CSV shared to Lampas,
 *  src/share/target.ts) names the parked share the page reads the list from. */
export interface LibraryAddress {
  kind?: string;
  book?: string;
  import?: true;
  /** the parked share holding the list, when the import was opened by Share to Lampas */
  share?: string;
  /** the text the Library home's search starts with: the Settings search opens the Library filtered to what he typed there (mw-qtu3zvz.281) */
  search?: string;
}

export function libraryOf(hash: string): LibraryAddress {
  const q = hash.indexOf('?');
  const params = new URLSearchParams(q < 0 ? '' : hash.slice(q + 1));
  const address: LibraryAddress = {};
  const kind = params.get('kind');
  if (kind) address.kind = kind;
  const book = params.get('book');
  if (kind && book) address.book = book;
  if (params.has('import')) address.import = true;
  const share = params.get('import');
  if (share) address.share = share;
  const search = params.get('q');
  if (search && !kind && !params.has('import')) address.search = search;
  return address;
}

/** The Library address, always in the same order. */
export function libraryHash({ kind, book, import: importing, share, search }: LibraryAddress): string {
  const params = new URLSearchParams();
  if (kind) params.set('kind', kind);
  if (kind && book) params.set('book', book);
  if (!kind && !importing && search) params.set('q', search);
  const query = params.toString();
  if (importing) {
    const flag = share ? `import=${encodeURIComponent(share)}` : 'import';
    return query ? `#/library?${query}&${flag}` : `#/library?${flag}`;
  }
  return query ? `#/library?${query}` : '#/library';
}

/** Opens the Library home, a kind's page, a kind's page at a book, or the import, as a new Back step. */
export function openLibrary(address: LibraryAddress = {}): void {
  const hash = libraryHash(address);
  if (window.location.hash === hash) return;
  window.history.pushState(numbered(null), '', urlFor(hash));
  notify();
}

/** The days History shows (src/history/HistoryScreen.tsx) at an address: `#/history` is today, `?show=week` (or month, or all) more, `?day=2026-12-21` that day. One that says nothing clear is today. */
export function historyOf(hash: string): Shown {
  const q = hash.indexOf('?');
  const params = new URLSearchParams(q < 0 ? '' : hash.slice(q + 1));
  const show = params.get('show');
  if (show === 'week' || show === 'month' || show === 'all') return show;
  const day = params.get('day') ?? '';
  const at = /^\d{4}-\d{2}-\d{2}$/.test(day) ? Date.parse(`${day}T00:00:00Z`) : NaN;
  // a day the month does not have is no day, however the browser reads it
  return Number.isFinite(at) && new Date(at).toISOString().startsWith(day) ? { on: day } : 'day';
}

/** Which view of Places History shows: the thread, or the Shelf (`view=shelf`), with the book drilled into (`book=jhn`) and its chapter (`chapter=1`), mw-fi2wq9i.7; or the List of places (`view=list`, mw-fi2wq9i.8). */
export interface HistoryView {
  shelf: boolean;
  list?: true;
  book?: string;
  chapter?: number;
}

export function historyViewOf(hash: string): HistoryView {
  const q = hash.indexOf('?');
  const params = new URLSearchParams(q < 0 ? '' : hash.slice(q + 1));
  if (params.get('view') === 'list') return { shelf: false, list: true };
  if (params.get('view') !== 'shelf') return { shelf: false };
  const book = params.get('book') ?? '';
  if (!/^[0-9a-z]{3}$/.test(book)) return { shelf: true };
  const chapter = wholeNumber(params.get('chapter'));
  return { shelf: true, book, ...(chapter !== undefined && { chapter }) };
}

export function historyHash(shown: Shown, { shelf, list, book, chapter }: HistoryView = { shelf: false }): string {
  const params = new URLSearchParams();
  if (typeof shown === 'object') params.set('day', shown.on);
  else if (shown !== 'day') params.set('show', shown);
  if (list) params.set('view', 'list');
  if (shelf) {
    params.set('view', 'shelf');
    if (book !== undefined) params.set('book', book);
    if (book !== undefined && chapter !== undefined) params.set('chapter', String(chapter));
  }
  const query = params.toString();
  return query ? `#/history?${query}` : '#/history';
}

/** History shows other days, or another view, on the entry he is on: one Back leaves it, and Back from a place he opened finds the same. */
export function showHistory(shown: Shown, view: HistoryView = historyViewOf(window.location.hash)): void {
  replaceHash(historyHash(shown, view));
}

/** The id of the verse list an address opens (`#/lists/7`), or undefined for the lists screen and any address that is no list's. */
export function verseListOf(hash: string): number | undefined {
  const m = /^#\/lists\/([1-9]\d{0,9})$/.exec(pathOf(hash));
  return m ? Number(m[1]) : undefined;
}

export const verseListHash = (id: number): string => `${LISTS_PATH}/${id}`;

/** The page of the lessons on variant readings an address opens (`#/lessons/variants/3`), or undefined for the list and any address that is no page's; the screen checks the number against its five pages. */
export function variantLessonOf(hash: string): number | undefined {
  const m = /^#\/lessons\/variants\/([1-9]\d{0,3})$/.exec(pathOf(hash));
  return m ? Number(m[1]) : undefined;
}

/** The address of the lessons' list, or of its page `n`. */
export const variantLessonHash = (n?: number): string => (n === undefined ? LESSONS_PATH : `${LESSONS_PATH}/${n}`);

/** Opens the lessons' list, or its page `n`, as a new Back step; Back returns to where he was. */
export function openVariantLesson(n?: number): void {
  const hash = variantLessonHash(n);
  if (window.location.hash === hash) return;
  window.history.pushState(numbered(null), '', urlFor(hash));
  notify();
}

/** Moves to another page of the lessons, or to its list, in place: the entry he is on is replaced, so one Back leaves the lessons however many pages he has read. */
export function showVariantLesson(n?: number): void {
  replaceHash(variantLessonHash(n));
}

/** The back arrow of the list: a step Back to where he came from (Help, a link), else Help opened afresh (a reload left nothing behind). */
export function leaveVariantLessons(): void {
  if (previousAddress() !== null) window.history.back();
  else navigate('help', { replace: true });
}

/** The back arrow of a page: a step Back when the entry behind it is the list, else the list in this page's place. */
export function backToVariantLessons(): void {
  const behind = previousAddress();
  if (behind !== null && pathOf(behind) === LESSONS_PATH) window.history.back();
  else replaceHash(LESSONS_PATH);
}

/** The session an address opens (`#/memorize/Rom.8.28/en`): the canonical reference and the language, or undefined for the Memorize home and any address that is no session's. */
export function memorizeSessionOf(hash: string): { ref: string; lang: MemorizeLang } | undefined {
  const m = /^#\/memorize\/([^/]+)\/([^/]+)$/.exec(pathOf(hash));
  if (!m) return undefined;
  const lang = m[2];
  const ref = decodeURIComponent(m[1]);
  return (lang === 'en' || lang === 'el' || lang === 'he' || lang === 'weave') && /^[0-9A-Za-z]+\.\d+(?:\.\d+(?:-\d+)?)?$/.test(ref) ? { ref, lang } : undefined;
}

export const memorizeSessionHash = (ref: string, lang: MemorizeLang): string => `${MEMORIZE_PATH}/${encodeURIComponent(ref)}/${lang}`;

/** Opens a Memorize session, as a new Back step; `replace` puts it in the place of the one he is on (Next verse), so the run is one entry and Back leaves it; `tutor` marks the entry as one the tutor took him to. */
export function openMemorizeSession(ref: string, lang: MemorizeLang, options: { replace?: boolean; tutor?: boolean } = {}): void {
  const hash = memorizeSessionHash(ref, lang);
  if (options.replace) return replaceHash(hash);
  if (window.location.hash === hash) return;
  window.history.pushState(numbered(options.tutor ? ({ tutorGo: true } satisfies TutorGoEntry) : null), '', urlFor(hash));
  notify();
}

/** Leaves Memorize for where he came from: a step Back when the entry behind this one is the app's own, else Today. */
export function closeMemorize(): void {
  if (previousAddress() !== null) window.history.back();
  else navigate('today', { replace: true });
}

/** Opens one verse list, as a new Back step; `tutor` marks the entry as one the tutor took him to. */
export function openVerseList(id: number, options: { tutor?: boolean } = {}): void {
  const hash = verseListHash(id);
  if (window.location.hash === hash) return;
  window.history.pushState(numbered(options.tutor ? ({ tutorGo: true } satisfies TutorGoEntry) : null), '', urlFor(hash));
  notify();
}

/** The screen Your requests was opened from, which its back button returns to: About says so in the address ('#/requests?from=about'); Settings is the rest. */
export type RequestsOrigin = 'about' | 'settings';

export function requestsOf(hash: string): RequestsOrigin {
  const q = hash.indexOf('?');
  return q >= 0 && new URLSearchParams(hash.slice(q + 1)).get('from') === 'about' ? 'about' : 'settings';
}

/** Opens Your requests from `from`, as a new Back step (not a second one when it is already open). */
export function openRequests(from: RequestsOrigin): void {
  const hash = from === 'about' ? '#/requests?from=about' : '#/requests';
  if (window.location.hash === hash) return;
  window.history.pushState(numbered(null), '', urlFor(hash));
  notify();
}

/** Where the Licence page was opened from, which its back button returns to: the tip at the foot of the Reader says so in the address ('#/unlock?from=reader');
 * Settings (a 'Needs a licence' row) is the rest. */
export type LicenceOrigin = 'reader' | 'settings';

export function licenceOriginOf(hash: string): LicenceOrigin {
  const q = hash.indexOf('?');
  return q >= 0 && new URLSearchParams(hash.slice(q + 1)).get('from') === 'reader' ? 'reader' : 'settings';
}

/** What the history entry of the Licence page carries, so closing it can step Back to the screen it was opened from (as the Verse view's). */
type LicenceEntry = { licencePage?: boolean } | null;

/** Opens the Licence page from `from`, as a new Back step: Back returns to that screen, which has not moved. */
export function openLicence(from: LicenceOrigin): void {
  const hash = from === 'reader' ? '#/unlock?from=reader' : '#/unlock';
  if (window.location.hash === hash) return;
  window.history.pushState(numbered({ licencePage: true } satisfies LicenceEntry), '', urlFor(hash));
  notify();
}

/** Leaves the Licence page for the screen it was opened from: a step Back when openLicence opened it (the screen is as he left it, scroll and all), else (a reopen or a link) that screen opened afresh. */
export function closeLicence(origin: LicenceOrigin): void {
  if ((window.history.state as LicenceEntry)?.licencePage) {
    window.history.back();
    return;
  }
  navigate(origin === 'reader' ? 'home' : 'settings');
}

/** Opens the reader at a chapter and verse, as a new Back step; `tutor` marks the entry as one the tutor took him to. The rest of `options` says how he got there (src/history/means.ts). */
export function openReader(address: Pick<ReaderAddress, 'book' | 'chapter' | 'verse'>, options: Said & { tutor?: boolean } = {}): void {
  const { tutor, ...said } = options;
  window.history.pushState(numbered(tutor ? ({ tutorGo: true } satisfies TutorGoEntry) : null), '', urlFor(readerHash(address)));
  saying(said, notify);
}

/** Opens the reader at a chapter in the place of the entry he is on, which was a screen that a sheet had pushed an entry for (Share to Lampas): the entry keeps its place in the trail
 * but not the sheet's mark, so Back from the Reader returns to the entry beneath, the screen with no sheet, and the screen draws its sheet afresh (src/ui/sheetBack.ts skipStale
 * would otherwise step over the sheet's entry at the moment the screen mounts a new one). */
export function replaceReader(address: Pick<ReaderAddress, 'book' | 'chapter'>, said?: Said): void {
  const kept = { ...(window.history.state as Record<string, unknown> | null) };
  // the entry keeps its place in the count of entries (entryNumber), which counted the sheet's depth
  const at = entryNumber();
  if (at !== null) kept.entryNo = at;
  delete kept.sheet;
  window.history.replaceState(kept, '', urlFor(readerHash(address)));
  saying(said, notify);
}

/** Opens an address of the app that is not a screen's own (a link, '#/?ref=Rom.8.28', src/nav/links.ts), as a new Back step. A change of `location.hash` would fire a
 * popstate, which an open sheet takes for Back. */
export function openHash(hash: string): void {
  window.history.pushState(numbered(null), '', urlFor(hash));
  notify();
}

/** What the history entry of a Verse view carries, so closing it can step Back to the Reader it was opened from. */
type VerseEntry = { verseView?: boolean } | null;

/** Opens the Verse view (src/VerseView.tsx) on `verse` of the chapter the address names, as a new Back step: Back returns to the Reader,
 * which has not moved. */
export function openVerse(verse: number): void {
  const here = readerOf(window.location.hash);
  delete here.passage;
  delete here.passageTo;
  window.history.pushState(numbered({ verseView: true } satisfies VerseEntry), '', urlFor(readerHash({ ...here, verse })));
  notify();
}

/** Opens the Verse view on a verse of any New Testament chapter (a verse the tutor named, mw-5r3p30.123), as a new Back step: the Reader opens that chapter at the verse and
 * Back returns to where he was. */
export function openVerseAt(place: Pick<ReaderAddress, 'book' | 'chapter' | 'verse' | 'view' | 'weave'>, said?: Said): void {
  window.history.pushState(numbered({ verseView: true } satisfies VerseEntry), '', urlFor(readerHash(place)));
  saying(said, notify);
}

/** Opens the same view on the passage under a section heading, which starts at verse `first` (mw-5r3p30.73), as a new Back step. */
export function openPassage(first: number): void {
  const here = readerOf(window.location.hash);
  delete here.verse;
  delete here.passageTo;
  window.history.pushState(numbered({ verseView: true } satisfies VerseEntry), '', urlFor(readerHash({ ...here, passage: first })));
  notify();
}

/** Opens the same view on any run of verses of a chapter (a passage lesson's range, '1jn.1.1-4'), as a new Back step: the Reader opens that chapter and Back returns to where he was. */
export function openVerseRange(range: { book: string; chapter: number; from: number; to: number } & Pick<ReaderAddress, 'view' | 'weave'>, said?: Said): void {
  window.history.pushState(numbered({ verseView: true } satisfies VerseEntry), '', urlFor(readerHash({ view: range.view, weave: range.weave, book: range.book, chapter: range.chapter, passage: range.from, passageTo: range.to })));
  saying(said, notify);
}

/** Closes the Verse view: a step Back when it was opened by openVerse, else (a reopen or a link opened it) the address loses its verse. */
export function closeVerse(): void {
  if ((window.history.state as VerseEntry)?.verseView) {
    window.history.back();
    return;
  }
  const without = readerOf(window.location.hash);
  delete without.verse;
  delete without.passage;
  delete without.passageTo;
  replaceHash(readerHash(without));
}

/** The Verse view moves to another verse, in this chapter or another, on the entry it is on (no new Back step). */
export function moveVerse(to: { book: string; chapter: number; verse: number }): void {
  const here = readerOf(window.location.hash);
  delete here.passage;
  delete here.passageTo;
  const sameChapter = (here.book ?? 'rom') === to.book && here.chapter === to.chapter;
  replaceHash(readerHash(sameChapter ? { ...here, verse: to.verse } : { book: to.book, chapter: to.chapter, verse: to.verse }));
}

/** The Verse view moves to another passage of the chapter, on the entry it is on (no new Back step). */
export function movePassage(first: number): void {
  const here = readerOf(window.location.hash);
  delete here.verse;
  delete here.passageTo;
  replaceHash(readerHash({ ...here, passage: first }));
}

/** Where the placement was started from: its address says so ('#/placement?from=goal'), and no word means Settings, where Place me was first. */
export type PlacementOrigin = 'goal' | 'settings';

export function placementOriginOf(hash: string): PlacementOrigin {
  const q = hash.indexOf('?');
  return new URLSearchParams(q < 0 ? '' : hash.slice(q + 1)).get('from') === 'goal' ? 'goal' : 'settings';
}

/** The end card the placement's entry reached, when it reached one: its address names it ('#/placement?from=goal&card=k3x9'), so a reload, or
 * Back to the entry, shows the card again, while a new Place me (no card) opens the intro (mw-86e9r1.23). */
export function placementCardOf(hash: string): string | null {
  const q = hash.indexOf('?');
  return new URLSearchParams(q < 0 ? '' : hash.slice(q + 1)).get('card') || null;
}

export function placementCardHash(from: PlacementOrigin, card: string): string {
  const params = new URLSearchParams();
  if (from === 'goal') params.set('from', 'goal');
  params.set('card', card);
  return `#/placement?${params.toString()}`;
}

/** The placement reached its end card `card`: the entry he is on says so, with no new Back step (nothing, once he has left the placement). */
export function showPlacementCard(card: string): void {
  const here = window.location.hash;
  if (routeOf(here) === 'placement') replaceHash(placementCardHash(placementOriginOf(here), card));
}

/** Opens the placement as a new Back step, remembering where it was started from so its way out returns there. */
export function openPlacement(from: PlacementOrigin): void {
  window.history.pushState(numbered(null), '', urlFor(from === 'goal' ? '#/placement?from=goal' : '#/placement'));
  notify();
}

/** Where a Hard sounds lesson is (src/hardSounds/, mw-5r3p30.361): its id and the step on screen, from 0: '#/sounds?l=tapped-r&s=2'. */
export interface SoundLessonAddress {
  lesson?: string;
  step: number;
}

export function soundLessonOf(hash: string): SoundLessonAddress {
  const q = hash.indexOf('?');
  const params = new URLSearchParams(q < 0 ? '' : hash.slice(q + 1));
  const step = params.get('s');
  return { lesson: params.get('l') ?? undefined, step: step !== null && /^\d{1,2}$/.test(step) ? Number(step) : 0 };
}

const soundLessonHash = ({ lesson, step }: SoundLessonAddress): string => `#/sounds?${new URLSearchParams({ l: lesson ?? '', s: String(step) }).toString()}`;

/** Opens a Hard sounds lesson at its first step, as a new Back step. */
export function openSoundLesson(lesson: string): void {
  window.history.pushState(numbered(null), '', urlFor(soundLessonHash({ lesson, step: 0 })));
  notify();
}

/** The lesson moved to step `step`: the entry he is on says so, with no new Back step, so Back from a verse it opened comes back to the step. */
export function showSoundStep(step: number): void {
  const here = window.location.hash;
  if (routeOf(here) === 'sounds') replaceHash(soundLessonHash({ lesson: soundLessonOf(here).lesson, step }));
}

/** Opens a Paradigms table (or the list, with none) as a new Back step. */
export function openParadigm(address: ParadigmAddress): void {
  window.history.pushState(numbered(null), '', urlFor(paradigmHash(address)));
  notify();
}

/** Changes the address of the entry he is on (the reader's verse, view or weave moved): no new Back step, and the
 * entry keeps its place in the trail (history.state). */
export function replaceHash(hash: string, said?: Said): void {
  if (hash === window.location.hash) return;
  window.history.replaceState(window.history.state, '', urlFor(hash));
  saying(said, notify);
}

/** The whole address, reactive: the reader's state changes it without changing the screen. */
export function useAddress(): string {
  return useSyncExternalStore(watchAddress, () => window.location.hash);
}

export function useRoute(): Route {
  return routeOf(useAddress());
}
