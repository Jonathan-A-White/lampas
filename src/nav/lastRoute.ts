// src/nav/lastRoute.ts — Lampas reopens where he left it, even after the app was closed (mw-5r3p30.20), as
// Postern does (its src/nav/lastRoute.ts). The address he is at (the hash, src/nav/route.ts: the screen, and in
// the reader the chapter, view, weave and selected verse) is kept on every move, and a bare open (the home-screen
// icon, start_url '/') goes back to it. An open that names a place (a shared link) wins over it. Kept in
// localStorage, not Dexie: the router reads the address synchronously before the first render.
//
// The last 20 addresses he visited (the trail) are kept, and a cold open rebuilds the browser's own history from
// them, so Back walks them as if he never closed the app (and, past the oldest, lands on Home). Every history
// entry carries its place in the trail (history.state.i); the trail is kept up to the entry he is on. Each address
// also keeps its own scroll offsets (src/nav/scrollMemory.ts).
import { pathOf, readerOf, routeOf, sameScreenAddress, variantLessonOf, verseListOf } from './route';

const ROUTE_KEY = 'lampas.lastRoute';
const TRAIL_KEY = 'lampas.trail';
const SCROLL_KEY = 'lampas.scrolls';

/** How many addresses are kept across a close, and how many have their scroll offsets kept. */
export const KEPT_ADDRESSES = 20;
/** How many entries one page life holds in memory before the oldest are let go. */
const TRAIL_IN_MEMORY = 100;

/** The paths that are somewhere to come back to. Anything else (the Unlock screen and the licence screen, if they
 * ever had an address) is not kept. */
const KEPT_PATHS = ['#/', '#/words', '#/import', '#/test', '#/drill', '#/review', '#/today', '#/paradigms', '#/placement', '#/goal', '#/path', '#/ipa', '#/sounds', '#/studyway', '#/aboutyou', '#/memory', '#/requests', '#/conversations', '#/history', '#/askmore', '#/help', '#/library', '#/lists', '#/about', '#/preface', '#/preface/robinson', '#/lessons/variants', '#/settings', '#/tools', '#/share'];

/** The offsets of each address that has any, least recently written first. */
type StoredScrolls = Record<string, Record<string, number>>;

/** What the app puts in history.state: `i` is the entry's place in the trail. */
type EntryState = { app?: boolean; i?: number } | null;

function store(): Storage | undefined {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage;
  } catch {
    return undefined;
  }
}

/** Whether an address is somewhere to come back to. */
export function isKeptHash(hash: string): boolean {
  return KEPT_PATHS.includes(pathOf(hash)) || verseListOf(hash) !== undefined || variantLessonOf(hash) !== undefined;
}

/** Keeps `hash` as where he is, unless it is a place not worth returning to. */
export function saveLastRoute(hash: string): void {
  recordEntry(hash);
  if (!isKeptHash(hash)) return;
  try {
    store()?.setItem(ROUTE_KEY, hash);
  } catch {
    // Storage full or refused: he opens on Home, as before.
  }
}

export function readLastRoute(): string | null {
  const saved = store()?.getItem(ROUTE_KEY) ?? null;
  return saved && isKeptHash(saved) ? saved : null;
}

// The trail: the addresses of this app's history entries, oldest first. `trail[i - base]` is the entry
// whose history.state.i is `i`; `cursor` is the entry he is on.
let trail: string[] = [];
let base = 0;
let cursor = -1;

function entryState(): EntryState {
  return window.history.state as EntryState;
}

/** The kept addresses of the trail up to the entry he is on, in order, no two alike in a row. */
function keptTrail(): string[] {
  const kept: string[] = [];
  for (const hash of trail.slice(0, cursor - base + 1)) {
    if (isKeptHash(hash) && hash !== kept[kept.length - 1]) kept.push(hash);
  }
  return kept.slice(-KEPT_ADDRESSES);
}

function persistTrail(): void {
  try {
    store()?.setItem(TRAIL_KEY, JSON.stringify(keptTrail()));
  } catch {
    // Storage full or refused: Back after a reopen has fewer screens to walk.
  }
}

function readTrail(): string[] {
  try {
    const stored = JSON.parse(store()?.getItem(TRAIL_KEY) ?? 'null') as unknown;
    if (!Array.isArray(stored)) return [];
    return stored.filter((entry): entry is string => typeof entry === 'string' && isKeptHash(entry)).slice(-KEPT_ADDRESSES);
  } catch {
    return [];
  }
}

/** Notes that the entry he is on shows `hash` (App calls it on every move): a new entry (one the router just
 * pushed, which nothing has numbered yet) joins the trail and cuts any forward entries; one already numbered
 * (Back, Forward, a replace) only moves the cursor and the address. */
function recordEntry(hash: string): void {
  const state = entryState();
  let i: number;
  if (typeof state?.i === 'number') {
    i = state.i;
    if (trail.length === 0 || i < base || i - base >= trail.length) {
      // an entry from before this page's trail: it becomes the trail's start
      trail = [];
      base = i;
    }
  } else {
    i = cursor + 1;
    window.history.replaceState({ ...(state ?? {}), i }, '');
    if (i - base < trail.length) trail.length = i - base;
  }
  trail[i - base] = hash;
  cursor = i;
  if (trail.length > TRAIL_IN_MEMORY) {
    trail.shift();
    base += 1;
  }
  persistTrail();
}

/** The address of the entry just behind the one he is on, when the trail has it (the entry he came from by the app's own move), else null. A screen asks as it first draws, before App has noted the
 * move that opened it (saveLastRoute is an effect): an entry not numbered yet is the one after the last noted. */
export function previousAddress(): string | null {
  const i = entryState()?.i;
  const at = (typeof i === 'number' ? i : cursor + 1) - 1 - base;
  return at >= 0 && at < trail.length ? trail[at] : null;
}

/** Starts the trail again (a test's fresh page life). */
export function forgetTrail(): void {
  trail = [];
  base = 0;
  cursor = -1;
}

/**
 * The trail with the address he opened at (`here`) as its newest place. The reader writes its own view, weave and verse into the address of the entry it is on (src/nav/readerAddress.ts), so
 * the trail's last address and a link or a reload's can be one screen, the same chapter, differing in those alone: that is no second place to come back to, and a second entry for it would
 * make the Back from it change nothing he can see (mw-fnvjof.17.499). The last address is then given up for the one he opened at.
 */
function endingAt(entries: string[], here: string): string[] {
  const last = entries[entries.length - 1];
  if (last === here) return entries;
  return last !== undefined && sameScreenAddress(last, here) ? [...entries.slice(0, -1), here] : [...entries, here];
}

/** Home: the reader with nothing selected. What Back lands on past the oldest kept screen. */
const HOME_HASH = '#/';

const isHome = (hash: string) => routeOf(hash) === 'home' && readerOf(hash).verse === undefined && readerOf(hash).passage === undefined;

/**
 * Called once before the first render. A bare address (no hash) is replaced by the last one he was at, and the
 * browser's history is rebuilt from the kept trail so Back walks it; an address that names a place (a link) is
 * shown as it is, on top of that same rebuilt history. A reload (the history is still there) only re-learns where
 * in the trail he is.
 */
export function restoreLastRoute(): void {
  forgetTrail();
  const here = window.location.hash;
  const named = here !== '';
  let entries = readTrail();
  const legacy = readLastRoute();
  if (entries.length === 0 && legacy) entries = [legacy];

  const state = entryState();
  if (named && typeof state?.i === 'number') {
    // A reload: the browser still has its entries around this one.
    const kept = endingAt(entries, here);
    trail = kept;
    cursor = state.i;
    base = cursor - (kept.length - 1);
    return;
  }

  if (!named && entries.length === 0) return;
  if (named) {
    if (entries.length === 0) return;
    entries = endingAt(entries, here);
  }
  // Past the oldest kept screen Back lands on Home.
  if (!isHome(entries[0])) entries = [HOME_HASH, ...entries];
  const base0 = `${window.location.pathname}${window.location.search}`;
  window.history.replaceState({ i: 0 }, '', `${base0}${entries[0]}`);
  for (let i = 1; i < entries.length; i++) window.history.pushState({ app: true, i }, '', `${base0}${entries[i]}`);
  trail = entries;
  base = 0;
  cursor = entries.length - 1;
}

function readScrollStore(): StoredScrolls {
  try {
    const stored = JSON.parse(store()?.getItem(SCROLL_KEY) ?? 'null') as unknown;
    return stored && typeof stored === 'object' && !Array.isArray(stored) ? (stored as StoredScrolls) : {};
  } catch {
    return {};
  }
}

/** Writes the scroll offsets kept for the address `hash` (the keys of `offsets` are `address#slot`). The last 20
 * addresses to be written keep theirs. */
export function saveScrolls(offsets: ReadonlyMap<string, number>, hash: string): void {
  if (!isKeptHash(hash)) return;
  const own: Record<string, number> = {};
  for (const [key, top] of offsets) {
    if (key.startsWith(`${hash}#`)) own[key] = top;
  }
  const all = readScrollStore();
  delete all[hash];
  if (Object.keys(own).length > 0) all[hash] = own;
  for (const old of Object.keys(all).slice(0, -KEPT_ADDRESSES)) delete all[old];
  try {
    store()?.setItem(SCROLL_KEY, JSON.stringify(all));
  } catch {
    // As above.
  }
}

function numbers(offsets: Record<string, number> | undefined): [string, number][] {
  return Object.entries(offsets ?? {}).filter((entry): entry is [string, number] => Number.isFinite(entry[1]));
}

/** The page he was on in each chapter he read in pages (Turn pages, src/reader/usePages.ts), by the chapter's key, least recently written first. */
export interface StoredPage {
  page: number;
  count: number;
  verse: string | null;
}

const PAGES_KEY = 'lampas.pages';

function readPageStore(): Record<string, StoredPage> {
  try {
    const stored = JSON.parse(store()?.getItem(PAGES_KEY) ?? 'null') as unknown;
    return stored && typeof stored === 'object' && !Array.isArray(stored) ? (stored as Record<string, StoredPage>) : {};
  } catch {
    return {};
  }
}

/** Keeps the page he is on in `chapter`; the last 20 chapters keep theirs. */
export function savePage(chapter: string, kept: StoredPage): void {
  const all = readPageStore();
  delete all[chapter];
  all[chapter] = kept;
  for (const old of Object.keys(all).slice(0, -KEPT_ADDRESSES)) delete all[old];
  try {
    store()?.setItem(PAGES_KEY, JSON.stringify(all));
  } catch {
    // As above.
  }
}

/** Every page kept, a damaged entry left out (a phone that holds none, or one from before the pages were kept, gives none). */
export function readAllPages(): [string, StoredPage][] {
  return Object.entries(readPageStore()).filter(
    (entry): entry is [string, StoredPage] =>
      Number.isInteger(entry[1]?.page) && entry[1].page >= 0 && Number.isInteger(entry[1].count) && entry[1].count >= 1 && (entry[1].verse === null || typeof entry[1].verse === 'string'),
  );
}

/** The offsets saved for `hash`. */
export function readScrolls(hash: string): [string, number][] {
  return numbers(readScrollStore()[hash]);
}

/** Every kept offset, those of the address `current` last so its own win. */
export function readAllScrolls(current: string): [string, number][] {
  const all = readScrollStore();
  return [...Object.keys(all).filter((hash) => hash !== current).flatMap((hash) => numbers(all[hash])), ...numbers(all[current])];
}
