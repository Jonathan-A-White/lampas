// src/history/search.ts — the search of History's List (mw-fi2wq9i.8, the vault's plans/lampas-history-2026-12-23/design.md): one box for the heading, the book and reference, and plain words for time.
// Every word typed must be found, each on its own, so a slip in one costs nothing to the others (src/ui/listFilter.ts measures from the start of a whole name, which is not what is wanted here). It
// imports nothing: the calendar of his zone, the books' names and their short forms are handed to it. Which words are time, and how far a slip goes, are choices cheap to change.

/** What the search reads of a stop: its heading, and each visit's chapter, start, length (ms) and the heading of a chapter turned to. */
export interface Searched {
  heading?: string;
  visits: readonly { chapter: { book: string; chapter: number }; start: number; length: number; heading?: string }[];
}

/** His calendar: `today` is today's date as the ms of that date's midnight in UTC, and `opens` the first moment of a date written so, in his zone. */
export interface Calendar {
  today: number;
  opens: (date: number) => number;
}

/** The book a short form names ('jn', 'ps', '1 cor'), by its code; undefined for none. */
export type BookNamed = (phrase: string) => string | undefined;

/** One thing asked for. A `time` with a `word` is met by either: a word for time with a slip in it, or one that is an English word too ('may'). A `text` is met by the heading or the book; `number` is the
 * '1' of '1 cor', `chapter` the chapter typed after it. */
export type Term =
  | { kind: 'time'; from: number; to: number; word?: string }
  | { kind: 'text'; word: string; number?: string; chapter?: number }
  | { kind: 'number'; n: string };

const DAY_MS = 86_400_000;
const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
/** The short names of the months, read only beside a day of the month. 'Mar' is Mark's, so March has none. */
const SHORT_MONTHS: Readonly<Record<string, number>> = { jan: 0, feb: 1, apr: 3, jun: 5, jul: 6, aug: 7, sep: 8, sept: 8, oct: 9, nov: 10, dec: 11 };
/** Words for time that are words of a heading too. */
const ALSO_WORDS = new Set(['march', 'may']);
/** A slip is forgiven in a word for time of this many letters or more, when its first letter is right: shorter ones are too near other words. */
const SLIPPED_TIME_FROM = 6;

/** A heading, a name or a query as words and numbers: lower case, an apostrophe no break ('Jonah’s' is 'jonahs'). */
const tokens = (text: string): string[] => text.toLowerCase().replace(/['’]/g, '').match(/\d+|\p{L}+/gu) ?? [];

/** The fewest slips (a letter wrong, missing, extra, or two swapped) that turn `typed` into the whole of `word` (`whole`) or into some start of it; more than `most` is told as `most + 1`. */
function slips(typed: string, word: string, most: number, whole = false): number {
  if (typed.length - word.length > most || (whole && word.length - typed.length > most)) return most + 1;
  const width = Math.min(word.length, typed.length + most);
  let older: number[] = [];
  let above = Array.from({ length: width + 1 }, (_, j) => j);
  for (let i = 1; i <= typed.length; i++) {
    const row = [i];
    let least = i;
    for (let j = 1; j <= width; j++) {
      let best = Math.min(above[j - 1] + (typed[i - 1] === word[j - 1] ? 0 : 1), above[j] + 1, row[j - 1] + 1);
      if (i > 1 && j > 1 && typed[i - 1] === word[j - 2] && typed[i - 2] === word[j - 1]) best = Math.min(best, older[j - 2] + 1);
      row.push(best);
      if (best < least) least = best;
    }
    if (least > most) return most + 1;
    older = above;
    above = row;
  }
  return Math.min(most + 1, whole ? above[word.length] : Math.min(...above));
}

const weekStart = (date: number): number => date - new Date(date).getUTCDay() * DAY_MS;

const span = ({ opens }: Calendar, first: number, after: number): { from: number; to: number } => ({ from: opens(first), to: opens(after) });
const day = (calendar: Calendar, date: number): { from: number; to: number } => span(calendar, date, date + DAY_MS);

/** The latest such month that has begun, or that month of the year given. */
function month(calendar: Calendar, m: number, year?: number): { from: number; to: number } {
  const now = new Date(calendar.today);
  const y = year ?? now.getUTCFullYear() - (m > now.getUTCMonth() ? 1 : 0);
  return span(calendar, Date.UTC(y, m, 1), Date.UTC(y, m + 1, 1));
}

/** The latest such date that is not after today, or that date of the year given; undefined for a day the month never has. */
function date(calendar: Calendar, m: number, d: number, year?: number): { from: number; to: number } | undefined {
  const thisYear = new Date(calendar.today).getUTCFullYear();
  // eight years back reaches a 29 February
  for (let back = 0; back <= 8; back++) {
    const y = year ?? thisYear - back;
    const at = Date.UTC(y, m, d);
    if (new Date(at).getUTCDate() === d && (year !== undefined || at <= calendar.today)) return day(calendar, at);
    if (year !== undefined) break;
  }
  return undefined;
}

/** The latest such weekday, today among them; 'last' leaves today out. */
function weekday(calendar: Calendar, wd: number, last: boolean): { from: number; to: number } {
  const back = (new Date(calendar.today).getUTCDay() - wd + 7) % 7;
  return day(calendar, calendar.today - (last && back === 0 ? 7 : back) * DAY_MS);
}

const yearOf = (token: string | undefined): number | undefined => (token !== undefined && /^(19|20|21)\d\d$/.test(token) ? Number(token) : undefined);
const dayOf = (token: string | undefined): number | undefined => (token !== undefined && /^\d{1,2}$/.test(token) && Number(token) >= 1 && Number(token) <= 31 ? Number(token) : undefined);
/** The name among `names` that a long word is one slip from. */
const slipped = (token: string, names: readonly string[]): string | undefined =>
  token.length < SLIPPED_TIME_FROM ? undefined : names.find((name) => name.length >= SLIPPED_TIME_FROM && name[0] === token[0] && slips(token, name, 1, true) <= 1);

/** The month a token beside a day of the month names. */
const monthOf = (token: string | undefined): number | undefined => {
  if (token === undefined) return undefined;
  const full = MONTHS.indexOf(token);
  if (full >= 0) return full;
  const near = slipped(token, MONTHS);
  return SHORT_MONTHS[token] ?? (near === undefined ? undefined : MONTHS.indexOf(near));
};

/** The words for time at `at`, as a term and how many tokens it took; undefined for none. */
function timeAt(all: readonly string[], at: number, calendar: Calendar): { term: Term; took: number } | undefined {
  const [first, second, third, fourth] = all.slice(at, at + 4);
  const found = (range: { from: number; to: number }, took: number, word?: string): { term: Term; took: number } => ({ term: { kind: 'time', ...range, ...(word !== undefined && { word }) }, took });
  // '12 december', '12th of december 2025', 'december 12'
  const d = dayOf(first);
  const of = second === 'of' ? 1 : 0;
  const m = monthOf(of ? third : second);
  if (d !== undefined && m !== undefined) {
    const year = yearOf(of ? fourth : third);
    const range = date(calendar, m, d, year);
    if (range) return found(range, 2 + of + (year === undefined ? 0 : 1));
  }
  const lead = monthOf(first);
  const after = dayOf(second);
  if (lead !== undefined && after !== undefined) {
    const year = yearOf(third);
    const range = date(calendar, lead, after, year);
    if (range) return found(range, year === undefined ? 2 : 3);
  }
  if (first === 'today') return found(day(calendar, calendar.today), 1);
  if (first === 'yesterday') return found(day(calendar, calendar.today - DAY_MS), 1);
  if (first === 'last' && second === 'week') {
    const start = weekStart(calendar.today);
    return found(span(calendar, start - 7 * DAY_MS, start), 2);
  }
  if (first === 'last' && WEEKDAYS.includes(second)) return found(weekday(calendar, WEEKDAYS.indexOf(second), true), 2);
  if (WEEKDAYS.includes(first)) return found(weekday(calendar, WEEKDAYS.indexOf(first), false), 1);
  const named = MONTHS.indexOf(first);
  if (named >= 0) {
    const year = yearOf(second);
    return found(month(calendar, named, year), year === undefined ? 1 : 2, year === undefined && ALSO_WORDS.has(first) ? first : undefined);
  }
  const near = slipped(first, ['yesterday', ...WEEKDAYS, ...MONTHS]);
  const meant = near === undefined ? undefined : timeAt([near], 0, calendar)?.term;
  if (meant?.kind === 'time') return { term: { ...meant, word: first }, took: 1 };
  return undefined;
}

/** What he typed, as the things asked for. `bookNamed` tells a numbered book's short form ('1 cor'); `numbered` whether a book with that number has such a word in its name. */
export function readQuery(query: string, calendar: Calendar, bookNamed?: BookNamed, numbered?: (number: string, word: string) => boolean): Term[] {
  // '12th' is 12, and the verse of '11:3' is left out: a stop is found by its chapter
  const all = tokens(query.replace(/(\d)(st|nd|rd|th)\b/gi, '$1').replace(/(\d)\s*[:.]\s*\d+/g, '$1'));
  const terms: Term[] = [];
  for (let at = 0; at < all.length; ) {
    const time = timeAt(all, at, calendar);
    if (time) {
      terms.push(time.term);
      at += time.took;
      continue;
    }
    const [first, next] = [all[at], all[at + 1]];
    at += 1;
    let term: Extract<Term, { kind: 'text' }>;
    if (!/^\d/.test(first)) term = { kind: 'text', word: first };
    else if (/^[123]$/.test(first) && next !== undefined && !/^\d/.test(next) && (bookNamed?.(`${first} ${next}`) !== undefined || numbered?.(first, next))) {
      term = { kind: 'text', word: next, number: first };
      at += 1;
    } else {
      terms.push({ kind: 'number', n: first });
      continue;
    }
    if (/^\d+$/.test(all[at] ?? '') && !timeAt(all, at, calendar)) {
      term.chapter = Number(all[at]);
      at += 1;
    }
    terms.push(term);
  }
  return terms;
}

interface Entry<S> {
  stop: S;
  /** the words of the stop's heading and of those of its visits */
  heading: readonly string[];
  /** the last moment he began a visit */
  latest: number;
}

export interface StopIndex<S> {
  /** the newest first */
  entries: readonly Entry<S>[];
  /** every word of a heading, and of the name of a book visited */
  headings: ReadonlySet<string>;
  names: ReadonlyMap<string, readonly string[]>;
  books: ReadonlySet<string>;
}

/** The stops made ready to be searched: done once, not at each key. */
export function indexStops<S extends Searched>(stops: Iterable<S>, bookName: (code: string) => string): StopIndex<S> {
  const headings = new Set<string>();
  const names = new Map<string, readonly string[]>();
  const entries: Entry<S>[] = [];
  for (const stop of stops) {
    const heading = tokens([stop.heading, ...stop.visits.map((v) => v.heading)].join(' '));
    for (const word of heading) headings.add(word);
    let latest = -Infinity;
    for (const { chapter, start } of stop.visits) {
      if (start > latest) latest = start;
      if (!names.has(chapter.book)) names.set(chapter.book, tokens(bookName(chapter.book)));
    }
    entries.push({ stop, heading, latest });
  }
  entries.sort((a, b) => b.latest - a.latest);
  return { entries, headings, names, books: new Set([...names.values()].flat()) };
}

/** A stop that was found: the visits inside the time asked for (all of them when none was), when the last of them began and how long they were together. */
export interface Found<S extends Searched> {
  stop: S;
  visits: S['visits'][number][];
  last: number;
  length: number;
}

/** The words of `vocabulary` that `typed` stands for: those that start with it, and, unless it is one of the words as spelled, those within its slips. A word of 6 letters or more is forgiven two, a shorter one
 * of `from` letters or more one. */
function meant(typed: string, vocabulary: ReadonlySet<string>, from: number, spelled: boolean): Set<string> {
  const most = spelled ? 0 : typed.length >= 6 ? 2 : typed.length >= from ? 1 : 0;
  const found = new Set<string>();
  for (const word of vocabulary) if (word.startsWith(typed) || (most > 0 && slips(typed, word, most) <= most)) found.add(word);
  return found;
}

type Visit<S extends Searched> = S['visits'][number];
/** What one term asks of a stop, given the visits of it that are left: false, or true. */
type Test<S extends Searched> = (entry: Entry<S>, visits: readonly Visit<S>[]) => boolean;

function testOf<S extends Searched>(term: Exclude<Term, { kind: 'time' }>, index: StopIndex<S>, bookNamed?: BookNamed): Test<S> {
  if (term.kind === 'number') return (entry, visits) => visits.some((v) => v.chapter.chapter === Number(term.n)) || entry.heading.includes(term.n);
  const { word, number, chapter } = term;
  const spelled = index.headings.has(word) || index.books.has(word);
  const inHeading = meant(word, index.headings, 4, spelled);
  // a book's name is forgiven a slip from 3 letters, as the app's lists of books are ('jon' is John too)
  const inName = meant(word, index.books, 3, spelled);
  const short = bookNamed?.(number === undefined ? word : `${number} ${word}`);
  const codes = new Set([...index.names].filter(([code, name]) => code === short || ((number === undefined || name[0] === number) && name.some((w) => inName.has(w)))).map(([code]) => code));
  return (entry, visits) => {
    const headed = number === undefined && entry.heading.some((w) => inHeading.has(w));
    if (chapter === undefined) return headed || visits.some((v) => codes.has(v.chapter.book));
    return visits.some((v) => v.chapter.chapter === chapter && (headed || codes.has(v.chapter.book)));
  };
}

/** The stops that have everything he typed, the last visited first; all of them for an empty search. */
export function searchStops<S extends Searched>(index: StopIndex<S>, query: string, calendar: Calendar, bookNamed?: BookNamed): Found<S>[] {
  const terms = readQuery(query, calendar, bookNamed, (number, word) => [...index.names.values()].some((name) => name[0] === number && name.some((w) => w.startsWith(word) || slips(word, w, 2) <= (word.length >= 6 ? 2 : 1))));
  const times = terms.flatMap((term) => {
    if (term.kind !== 'time') return [];
    const or = term.word === undefined ? undefined : testOf<S>({ kind: 'text', word: term.word }, index, bookNamed);
    return [{ ...term, or }];
  });
  const tests = terms.flatMap((term) => (term.kind === 'time' ? [] : [testOf<S>(term, index, bookNamed)]));
  const found: Found<S>[] = [];
  for (const entry of index.entries) {
    let visits: readonly Visit<S>[] = entry.stop.visits;
    let met = true;
    for (const { from, to, or } of times) {
      // a visit that began before the time and was still going counts (journey.ts `within`)
      const inside = visits.filter((v) => v.start < to && (v.start >= from || v.start + v.length > from));
      if (inside.length > 0) visits = inside;
      else if (!or?.(entry, visits)) met = false;
      if (!met) break;
    }
    if (!met || !tests.every((test) => test(entry, visits))) continue;
    let last = -Infinity;
    let length = 0;
    for (const v of visits) {
      if (v.start > last) last = v.start;
      length += v.length;
    }
    found.push({ stop: entry.stop, visits: [...visits], last, length });
  }
  // in the order of the index already, unless a time left some stop's later visits out
  return times.length === 0 ? found : found.sort((a, b) => b.last - a.last);
}
