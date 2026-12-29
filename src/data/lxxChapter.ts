// src/data/lxxChapter.ts — the Septuagint's chapters (mw-u2w5klk.11, the Septuagint epic's R3; docs/data.md 'The Septuagint data'): public/data-lxx/index.json says which Old Testament books are
// shipped and, for each Greek chapter, the chapter(s) of Lampas's own Old Testament its verses are in; a shipped book's chapter is public/data-lxx/<code>/<n>.json, the Greek chapter's number,
// which is not always Lampas's (Greek Ps 22 is Psalm 23). loadChapter (src/data/chapter.ts) opens them for an Old Testament book while Settings > Old Testament in Greek is On.
import { borrowedLines, septuagintPoetry, type BorrowedLine } from './poetry';
import { within } from './within';
import type { BookInfo, Chapter, GreekWord, LexEntry, Verse } from './chapter';
import type { LemmaLexicon } from './lexicon';

/** One book of public/data-lxx/index.json: a BookInfo of Swete's own book (`code` is Swete's, lower case) with the Lampas book it is and the Lampas chapters of each Greek chapter. */
export interface LxxBook extends BookInfo {
  /** the code of the book in Lampas's own Old Testament (`sng` for Swete's `sol`); absent for a book Lampas has none of */
  lampas?: string;
  /** per Greek chapter, the chapter(s) of Lampas's Old Testament its verses are in, ascending; empty where none is */
  lampasChapters: number[][];
}

export interface LxxIndex {
  sources: Record<string, string>;
  books: LxxBook[];
}

/** The Greek chapter that holds a Lampas chapter, with the address of its file's fingerprint. */
export interface GreekChapter {
  /** Swete's book code, the folder of public/data-lxx */
  code: string;
  /** the Greek chapter's number */
  chapter: number;
  /** the fingerprint of its file; '' when the index has none */
  fingerprint: string;
}

/**
 * A word with Swete's lacuna brackets taken out ('συνετε]λέσθησαν' -> 'συνετελέσθησαν', mw-u2w5klk.280). Swete prints Codex Alexandrinus for Genesis and brackets the letters lost from its damaged
 * leaves; the brackets sit inside a word's `t` in public/data-lxx. loadSeptuagintChapter keeps `t` bare with this and the printed form in `d`.
 */
export const withoutGaps = (text: string): string => text.replace(/[[\]]/g, '');

let index: Promise<LxxIndex> | null = null;

/** Fetches /data-lxx/index.json once. A failure is not kept. */
export function loadLxxIndex(): Promise<LxxIndex> {
  if (index) return index;
  const request = within(async (signal) => {
    const response = await fetch('/data-lxx/index.json', { signal });
    if (!response.ok) throw new Error(`Could not load the Septuagint index: ${response.status}`);
    return (await response.json()) as LxxIndex;
  });
  index = request;
  request.catch(() => {
    if (index === request) index = null;
  });
  return request;
}

type LxxLexiconFile = Record<string, LexEntry & { s?: string }>;
let lexiconFile: Promise<LxxLexiconFile> | null = null;
let lexicon: Promise<Record<string, LexEntry>> | null = null;
let lemmas: Promise<LemmaLexicon> | null = null;

/** Fetches /data-lxx/lexicon-grc-lxx.json once, as the file has it. A failure is not kept. */
function loadLxxLexiconFile(): Promise<LxxLexiconFile> {
  if (lexiconFile) return lexiconFile;
  const request = within(async (signal) => {
    const response = await fetch('/data-lxx/lexicon-grc-lxx.json', { signal });
    if (!response.ok) throw new Error(`Could not load the Septuagint lexicon: ${response.status}`);
    return (await response.json()) as LxxLexiconFile;
  });
  lexiconFile = request;
  request.catch(() => {
    if (lexiconFile === request) lexiconFile = null;
  });
  return request;
}

/**
 * Fetches /data-lxx/lexicon-grc-lxx.json once: every lemma of the shipped books -> TBESG's gloss and definition (and its Strong's number, which a word of this text does not show: it has none of its own).
 * A lexicon that cannot be fetched is `{}`, not a failure: the word's card then has no Meaning, and the next chapter asks again. `onFailure` is told of that, for a caller that would keep what it makes of the `{}`.
 */
export function loadLxxLexicon(onFailure?: () => void): Promise<Record<string, LexEntry>> {
  lexicon ??= loadLxxLexiconFile().then((all) => Object.fromEntries(Object.entries(all).map(([lemma, { g, d }]) => [lemma, { g, d }])));
  const held = lexicon;
  held.catch(() => {
    if (lexicon === held) lexicon = null;
  });
  return held.catch(() => {
    onFailure?.();
    return {};
  });
}

/**
 * The same lexicon as the word-by-lemma paths read the New Testament's (src/data/lexicon.ts LemmaLexicon): every lemma of the shipped books -> gloss, Strong's number and, which the file lacks, no part of speech ('').
 * One object for as long as the page lives, so findWord's index (src/nav/links.ts) is built once. A lexicon that cannot be fetched is `{}`.
 */
export function loadLxxLemmas(): Promise<LemmaLexicon> {
  lemmas ??= loadLxxLexiconFile().then((all) => Object.fromEntries(Object.entries(all).map(([lemma, { g, s }]) => [lemma, { g, s: s ?? '', c: '' }])));
  const held = lemmas;
  held.catch(() => {
    if (lemmas === held) lemmas = null;
  });
  return held.catch(() => ({}));
}

/** Forgets the index and the lexicon held in memory (tests). */
export const forgetLxxIndex = (): void => {
  index = null;
  lexiconFile = null;
  lexicon = null;
  lemmas = null;
};

/**
 * Every Greek chapter that holds verses of Lampas's chapter `n` of the Old Testament book `book`, ascending, with the address of its file's fingerprint; empty when the Septuagint of the book is not shipped (the book is
 * not in the index, or the index names no Greek chapter for it). Psalm 116 is Greek Psalms 114 and 115; Psalms 9 and 10 are both in Greek 9.
 */
export function greekChaptersOf(from: LxxIndex, book: string, n: number): GreekChapter[] {
  const shipped = from.books.find((b) => b.lampas === book);
  if (!shipped) return [];
  return shipped.lampasChapters.flatMap((chapters, at) => (chapters.includes(n) ? [{ code: shipped.code, chapter: at + 1, fingerprint: shipped.fingerprints[at] ?? '' }] : []));
}

/** The first Greek chapter that holds a Lampas chapter (see greekChaptersOf), or null when the Septuagint of the book is not shipped. */
export function greekChapterOf(from: LxxIndex, book: string, n: number): GreekChapter | null {
  return greekChaptersOf(from, book, n)[0] ?? null;
}

/**
 * The reverse of greekChapterOf: the Lampas chapter a Septuagint chapter is opened as (Greek Psalm 22 is Psalm 23), that of its first verse with a Lampas verse (loadSeptuagintChapter keeps only the verses of its own Lampas chapter),
 * else its own number. A chapter's `chapter` is the Greek number, so anything that names the chapter to Lampas (a reference, a Copy line, a kept diagram) asks this. Only a Septuagint verse has a `ref`: any other chapter is its own number.
 */
export function lampasChapterOf(chapter: Pick<Chapter, 'chapter' | 'verses'>): number {
  const ref = chapter.verses.map((v) => v.ref).find((r) => r !== undefined && r !== 'none');
  return ref ? ref.chapter : chapter.chapter;
}

/**
 * What the Reader's notice says when an Old Testament chapter is the Hebrew while the Septuagint is On (mw-u2w5klk.18). 'Not ready yet' is true only when the index was reached (`from`) and the book, or this chapter of it, is
 * not in it. An index that could not be reached is told as it is: the phone is offline (on the browser's word, as the Reader's other fetch notices say it), or it could not be fetched. `name` is the book's name as the Reader writes it.
 */
export function notReadyNotice(from: LxxIndex | null, online: boolean, book: string, n: number, name: string): string {
  if (from) return `The Septuagint of ${notReadyName(from, book, n, name)} is not ready yet; this is the Hebrew.`;
  return online ? 'The Septuagint could not be fetched; this is the Hebrew.' : 'You are offline, and a Septuagint chapter needs the network; this is the Hebrew.';
}

/**
 * What a "not ready" notice names (mw-u2w5klk.298): the book alone (`Genesis`) when the Septuagint of the book is not shipped, or the index could not be read; the chapter (`Genesis 14`) when the book is shipped and this
 * chapter is the one held back. `name` is the book's name as the Reader writes it.
 */
export const notReadyName = (from: LxxIndex | null, book: string, n: number, name: string): string => (from?.books.some((b) => b.lampas === book) ? `${name} ${n}` : name);

/** The address of a Greek chapter's file: /data-lxx/<code>/<n>.json?v=<fingerprint>, plain when the index has no fingerprint for it. */
export const lxxChapterUrl = (at: GreekChapter): string => `/data-lxx/${at.code}/${at.chapter}.json${at.fingerprint ? `?v=${at.fingerprint}` : ''}`;

/** The Septuagint's index and its Greek lexicon: plain addresses (no fingerprint), which the worker answers network first so they stay current and are read offline (src/sw.ts, mw-lcv9z3g.6). */
export const LXX_INDEX_URL = '/data-lxx/index.json';
export const LXX_LEXICON_URL = '/data-lxx/lexicon-grc-lxx.json';

/** What the offline copy reads of the Septuagint's index: each book's chapters, verses and fingerprints. */
export interface LxxShipped {
  books: Pick<LxxBook, 'code' | 'chapters' | 'verses' | 'fingerprints'>[];
}

/**
 * The address of every Greek chapter the index ships, in its order (the offline copy keeps these, mw-lcv9z3g.6). A chapter is shipped when the index gives it a fingerprint or verses; the gaps
 * (a Greek chapter number Swete lacks, a chapter not shipped yet) have neither.
 */
export const lxxChapterUrls = (from: LxxShipped): string[] =>
  from.books.flatMap((b) =>
    Array.from({ length: b.chapters }, (_, i) => ({ code: b.code, chapter: i + 1, fingerprint: b.fingerprints[i] ?? '' }))
      .filter((at, i) => at.fingerprint !== '' || (b.verses[i] ?? 0) > 0)
      .map(lxxChapterUrl),
  );

/** Whether verse `verse` of a Greek chapter belongs to Lampas's chapter `n` of `book`: one of the Lampas verses it answers is in that chapter (a verse with no `ref` at all is the file's, so it stays). A verse Lampas has no verse
 * for ('none': an Addition, a Psalm's extra title) belongs to the first Lampas chapter its file serves (`owner`). */
function belongsTo(verse: Verse, book: string, n: number, owner: boolean): boolean {
  if (verse.ref === undefined) return true;
  if (verse.ref === 'none') return owner;
  return [verse.ref, ...(verse.refs ?? [])].some((r) => r.book === book && r.chapter === n);
}

/** The Lampas verse a verse of Lampas's chapter `n` answers (the first, in that chapter), or null for one with none. */
const lampasVerseIn = (verse: Verse, book: string, n: number): number | null => {
  if (verse.ref === undefined || verse.ref === 'none') return null;
  return [verse.ref, ...(verse.refs ?? [])].find((r) => r.book === book && r.chapter === n)?.verse ?? null;
};

/**
 * The Septuagint chapter for Lampas's chapter `n` of `book`: null when the book is not shipped (the caller reads the Hebrew), a failure when a chapter's file cannot be fetched.
 * A Greek file can hold the verses of two Lampas chapters (Psalms 9 and 10 are Greek 9): the chapter keeps only the verses that answer a verse of its own chapter, so no chapter is shown whole under two titles. And a Lampas
 * chapter can be in two Greek files (Psalm 116 is Greek 114 and 115): both are fetched and their verses joined, every verse numbered as Lampas numbers it (the Greek verse numbers would collide) with its Greek chapter and verse
 * kept in `greek`; a Greek verse Lampas has no verse for has no place in such a chapter and is left out of it. The chapter's own number is the first Greek chapter's.
 * A lexicon that cannot be fetched leaves `lex` empty and calls `onShort`: a caller that keeps the chapter lets this one go (mw-mr4xgrw.267).
 */
export async function loadSeptuagintChapter(book: string, n: number, onShort?: () => void): Promise<Chapter | null> {
  // an index that cannot be fetched is answered as a book not shipped; a caller that keeps the answer asks loadLxxIndex itself first, to tell the two apart (mw-mr4xgrw.217)
  const from = await loadLxxIndex().catch(() => null);
  const ats = from ? greekChaptersOf(from, book, n) : [];
  if (!from || ats.length === 0) return null;
  const [files, all] = await Promise.all([
    Promise.all(
      ats.map((at) =>
        within(async (signal) => {
          const response = await fetch(lxxChapterUrl(at), { signal });
          if (!response.ok) throw new Error(`Could not load ${at.code}/${at.chapter} of the Septuagint: ${response.status}`);
          return (await response.json()) as Chapter;
        }),
      ),
    ),
    loadLxxLexicon(onShort),
  ]);
  const shipped = from.books.find((b) => b.lampas === book);
  const joined = files.length > 1;
  const ownVerses = files.map((file, i) => {
    const owner = shipped?.lampasChapters[ats[i].chapter - 1]?.[0] === n;
    const mine = file.verses.filter((v) => belongsTo(v, book, n, owner));
    // a file none of whose verses answers this chapter is the index and the file disagreeing: show the file, as before, rather than an empty chapter
    return mine.length > 0 || joined ? mine : file.verses;
  });
  const verses: Verse[] = joined
    ? ownVerses
        .flatMap((mine, i) => mine.flatMap((v) => (lampasVerseIn(v, book, n) === null ? [] : [{ ...v, n: lampasVerseIn(v, book, n)!, greek: { chapter: ats[i].chapter, verse: v.n } }])))
        .sort((a, b) => a.n - b.n)
    : ownVerses[0];
  const chapter: Chapter = joined ? { ...files[0], parse: Object.assign({}, ...files.map((f) => f.parse)) as Chapter['parse'] } : files[0];
  // the code is Lampas's own for the book (`sng`, where Swete's file is `sol`); `chapter` stays the Greek number, which the Reader's title names beside Lampas's.
  // The words have no Strong's number: the chapter's `lex` is the lexicon's entry for each lemma the chapter uses, keyed by the lemma (wordGloss, wordDefinition).
  const lex: Record<string, LexEntry> = {};
  for (const verse of verses) for (const word of verse.g) if (Object.hasOwn(all, word.l)) lex[word.l] = all[word.l];
  // Swete's lacuna brackets are inside a word's `t` ('συνετε]λέσθησαν'): `t` is made bare so lookup, speech, copy and search never see one, and the printed form stays in `d` for the Greek view to draw when asked
  // (mw-u2w5klk.280). The file is not changed.
  const bare = (word: GreekWord): GreekWord => (withoutGaps(word.t) === word.t ? word : { ...word, t: withoutGaps(word.t), d: word.t });
  return { ...chapter, code: book, lex, verses: verses.map((verse) => (verse.g.some((w) => withoutGaps(w.t) !== w.t) ? { ...verse, g: verse.g.map(bare) } : verse)) };
}

/**
 * A Septuagint chapter with the MSB's section headings laid on it (mw-u2w5klk.302). Swete's Greek and Brenton's English carry no headings, so the headings are the MSB's own English, read at run time from the Lampas
 * chapter's file (`msb`, public/data/<book>/<n>.json: the chapter loadChapter reads for the Hebrew), and each goes on the Greek verse that BEGINS at the Lampas verse it heads, by the verse's `ref` (from STEPBible's
 * TVTMS, scripts/data/tvtms.ts): the Greek chapter and verse numbers are not Lampas's (Psalms from 10, Jeremiah, Exodus 35-40). A heading goes on one verse only, the first that answers its Lampas verse. It is left out,
 * never put on another verse, when no Greek verse begins at its Lampas verse (the Greek has none, or the verse it is in began earlier, `refs`), or the verse has no `ref` or one in another Lampas chapter. A chapter
 * with nothing to lay is returned as it is.
 */
export function withHeadings(chapter: Chapter, msb: Pick<Chapter, 'verses'> | null, book: string, n: number): Chapter {
  const headings = new Map((msb?.verses ?? []).flatMap((v) => (v.h ? [[v.n, v.h] as const] : [])));
  if (headings.size === 0) return chapter;
  const placed = new Set<number>();
  const verses = chapter.verses.map((verse) => {
    const { ref } = verse;
    if (ref === undefined || ref === 'none' || ref.book !== book || ref.chapter !== n || placed.has(ref.verse)) return verse;
    const h = headings.get(ref.verse);
    if (h === undefined) return verse;
    placed.add(ref.verse);
    return { ...verse, h };
  });
  return placed.size === 0 ? chapter : { ...chapter, verses };
}

/**
 * A Septuagint chapter with the poetry lines of the English (BSB) verses beside it laid on it (mw-5r3p30.1166, mw-u2w5klk.508), the one function for its English, Greek and Weave: a Greek verse that answers Lampas's verse
 * (by its `ref`, and `refs` when it answers several) whose English is set in lines (`l`, from the Berean table) is set in lines of its own, borrowed by proportion of the letters (septuagintPoetry, src/data/poetry.ts; docs/data.md
 * 'Poetry lines'): `l` at Brenton's chunks (the English tab, and a Weave in the English order) and `hl` at Swete's words (the Greek tab, and a Weave in the Greek order). Neither Swete nor Brenton marks poetry. Approximate:
 * Lampas has no link between a Septuagint word and a BSB one. A verse is left as running text when its English verse is prose, when no English chapter is there (`hebrew` null, a chapter that could not be fetched), when it has no
 * `ref`, or when another Greek verse answers the same Lampas verse along with another (the Greek and the English divide it differently, so no proportion is right); two Greek verses that are each the whole of a Lampas verse give its lines to the nearer in length (repeats). A chapter with nothing to lay is returned as it is. (`hebrew` is Lampas's own chapter,
 * the Hebrew with the BSB's English.)
 */
export function withSeptuagintLines(chapter: Chapter, hebrew: Pick<Chapter, 'verses'> | null, book: string, n: number): Chapter {
  if (!hebrew) return chapter;
  const own = (verse: Verse): number[] =>
    verse.ref === undefined || verse.ref === 'none' ? [] : [...new Set([verse.ref, ...(verse.refs ?? [])].filter((r) => r.book === book && r.chapter === n).map((r) => r.verse))];
  const answered = new Map<number, Verse[]>();
  for (const verse of chapter.verses) for (const at of own(verse)) answered.set(at, [...(answered.get(at) ?? []), verse]);
  const englishOf = (at: number): Verse | undefined => hebrew.verses.find((v) => v.n === at);
  // Greek verses that answer ONE Lampas verse between them (a Psalm's title is a verse of its own in the Greek, and the verse after it Lampas's verse 1 with it) share its lines: see sharedLines
  const shared = new Map<Verse, BorrowedLine[]>();
  for (const [at, group] of answered) {
    const english = englishOf(at);
    const lines = group.length > 1 && english ? borrowedLines([english]) : null;
    if (lines && group.every((v) => own(v).length === 1)) (repeats(group, lines) ?? sharedLines(group, lines)).forEach((l, k) => shared.set(group[k], l));
  }
  const verses = chapter.verses.map((verse) => {
    const answers = own(verse);
    if (answers.length === 0) return verse;
    let lines: BorrowedLine[] | null;
    if (shared.has(verse)) lines = shared.get(verse)!.length > 1 ? shared.get(verse)! : null;
    else {
      if (answers.some((at) => answered.get(at)!.length !== 1)) return verse;
      const source = answers.map(englishOf);
      lines = source.some((v) => v === undefined) ? null : borrowedLines(source as Verse[]);
    }
    const laid = lines ? septuagintPoetry(verse, lines) : null;
    return laid ? { ...verse, ...laid } : verse;
  });
  return verses.some((v, i) => v !== chapter.verses[i]) ? { ...chapter, verses } : chapter;
}

/** How many times the BSB verse's letters the Greek verses of a group may have between them (in Brenton's English) before they are taken to be the verse said more than once, not one verse cut in two. */
const REPEAT_RATIO = 1.5;

/**
 * Greek verses that each answer the whole of one Lampas verse (mw-u2w5klk.514): Joel 2:29-32 are Greek 2:29-32 and 3:2-5, Micah 5:15 is Greek 5:14 and 5:15, and the Greek and Lampas number them differently. A Psalm's title and the
 * verse after it are one verse cut in two, their English about the BSB verse's length between them (sharedLines); here the Greek verses have more than REPEAT_RATIO times the BSB verse's letters between them, so each is taken for the
 * verse and the one whose Brenton English is nearest the BSB verse's length (the first of two as near) carries its lines, the others none. One list of lines per verse of `group`; null when the group is not this (a verse
 * with no English of Brenton's, or no more than the BSB's length between them), and sharedLines shares it.
 */
function repeats(group: readonly Verse[], lines: readonly BorrowedLine[]): BorrowedLine[][] | null {
  if (!group.every((v) => v.e.length > 0)) return null;
  const letters = (text: string): number => text.match(/\p{L}/gu)?.length ?? 0;
  const size = group.map((v) => v.e.reduce((sum, c) => sum + letters(c.t), 0));
  const whole = lines.reduce((sum, l) => sum + l.letters, 0);
  if (size.reduce((a, b) => a + b, 0) <= REPEAT_RATIO * whole) return null;
  const nearest = size.reduce((best, s, k) => (Math.abs(s - whole) < Math.abs(size[best] - whole) ? k : best), 0);
  return group.map((_, k) => (k === nearest ? [...lines] : []));
}

/**
 * The lines of one Lampas verse shared out among the Greek verses that answer it (mw-u2w5klk.508): each line goes to the Greek verse its middle falls in, by the share of the letters the verses have among them (Brenton's English where
 * they all have some, else Swete's Greek), in order, so a Psalm's title ('A Psalm of David, when he fled ...', the BSB's lead-in) and the lines after it fall to the two Greek verses. One list of lines per verse of `group`; a verse that
 * is given fewer than two lines is not set in lines.
 */
function sharedLines(group: readonly Verse[], lines: readonly BorrowedLine[]): BorrowedLine[][] {
  const letters = (text: string): number => text.match(/\p{L}/gu)?.length ?? 0;
  const english = group.every((v) => v.e.length > 0);
  const size = group.map((v) => (english ? v.e.reduce((sum, c) => sum + letters(c.t), 0) : v.g.reduce((sum, w) => sum + letters(w.t), 0)));
  const total = size.reduce((a, b) => a + b, 0);
  const whole = lines.reduce((sum, l) => sum + l.letters, 0);
  const out: BorrowedLine[][] = group.map(() => []);
  if (total === 0) return out;
  let seen = 0;
  for (const line of lines) {
    const middle = ((seen + line.letters / 2) / whole) * total;
    seen += line.letters;
    let edge = 0;
    const k = size.findIndex((s) => middle < (edge += s));
    out[k < 0 ? group.length - 1 : k].push(line);
  }
  return out;
}
