// One chapter of the Bible as public/data/<book>/<chapter>.json holds it (docs/data.md): the Greek New Testament, and the Old Testament
// with its Hebrew words kept. A chapter says its source language (`lang`) and its translation (`translation`); the word and chunk keys
// are the same for every source language. Screens read a chapter through loadChapter and the word helpers below, never through the short keys.

import { CANON_INDEX, greekBooks } from './bookIndex';
import { isHebrewBook } from './books';
import { forgetLxxIndex, loadLxxIndex, loadSeptuagintChapter, withHeadings, withSeptuagintLines } from './lxxChapter';
import { chapterWait } from './chapterWait';
import { hebrewLineStarts, withGreekLines } from './poetry';
import { within } from './within';
import type { VersionedList } from './versionedLists';
import { getSetting } from '../settings/store';
import { septuagintSetting } from '../settings/definitions/septuagint';

/** The language a chapter's words are in: Koine Greek ('grc') or Biblical Hebrew ('hbo', whose Aramaic verses are words of the same chapter). */
export type SourceLanguage = 'grc' | 'hbo';

/**
 * A word of the source text. The name is the Greek one it was born with; the same keys hold a Hebrew word (docs/data.md has each key's meaning for it).
 * For a Hebrew word: `t` is the pointed word as the table's WLC column has it, `tr` the table's transliteration, `s` the Strong's number with
 * no padding ('H7225'; '' where the table gives none), `l` the TBESH headword, `p` the table's short parsing code ('V-Qal-Perf-3ms'), `gl` the word's own gloss.
 */
/** Where a variant word's Strong's number came from (GreekWord.src). */
export type StrongsSource = 'lexicon' | 'tagnt' | 'guess';

export interface GreekWord {
  /** the word as the Byzantine text has it */
  t: string;
  /** transliteration */
  tr: string;
  /** Strong's number, no padding: 'G686' */
  s: string;
  /** lemma, NFC */
  l: string;
  /** RP parsing code: 'V-PAP-DPM' */
  p: string;
  /**
   * Only a word of a variant reading (VariantReading.g), where it says where the Strong's number `s` came from: 'lexicon' (the form is one the text or the lexicon has,
   * so its lemma and number are the lexicon's), 'tagnt' (STEPBible's TAGNT reads the form with that number) or 'guess' (the nearest lemma: the word sheet marks it).
   * Absent on a word of the text, whose numbers are the table's own.
   */
  src?: StrongsSource;
  /** Hebrew only: this word's gloss where it differs from its lemma's (`lex[s].g`): a verb in a stem whose sense has its own gloss ('to appoint' for the Piel of מָנָה, 'to count'); absent otherwise */
  gl?: string;
  /** position in this verse's `e` array of the English chunk this word is part of; absent: no English */
  e?: number;
  /**
   * PROVISIONAL, the Septuagint only (public/data-lxx, docs/data.md 'The Septuagint data'; src/data/lxxChapter.ts, src/reader/septuagint.ts): the layer of Lampas's derivation that gave this word its lemma
   * and parsing: '1' (the word's form in the New Testament), '2' (the parser), '2a' (the agreement check), '3' (a model session's choice), or 'g' when the confidence is below 0.5
   * (a guess). Absent in the New Testament and the Old Testament.
   */
  y?: string;
  /** PROVISIONAL, the Septuagint only: the derivation's confidence in `l` and `p`, 0 to 1 with two decimals. Absent elsewhere. */
  c?: number;
  /**
   * The Septuagint only (loadSeptuagintChapter): the word as Swete printed it, with his lacuna brackets ('συνετε]λέσθησαν'), present only where that differs from `t`, which is bare ('συνετελέσθησαν').
   * The Greek view draws it while Settings > Show manuscript gaps is On; lookup, speech, copy and search read `t`.
   */
  d?: string;
}

export interface EnglishChunk {
  /** the MSB words with their punctuation, supplied-word brackets removed */
  t: string;
  /** positions in this verse's `g` array of the Greek words it renders (1 or more) */
  g: number[];
  /**
   * Which words of the chunk the translators supplied (they are in [square brackets] in the MSB): the positions among
   * `t` split on white space, so 'was king' with `s: [0]` has 'was' supplied and 'king' not. Absent when none is. A chapter kept on a
   * phone from before mw-5r3p30.102 says `s: 1`, the whole chunk; englishRuns reads that too.
   */
  s?: number[];
  /**
   * Set only by layRp2026English (src/data/rp2026English.ts, mw-9ji6ek0.33), never in a file: the key of the RP 2026 entry whose Lampas English this chunk
   * holds in place of the MSB's. The Reader marks the chunk and a tap on the mark opens the entry's sheet.
   */
  rp?: string;
  /**
   * PROVISIONAL, the Septuagint only (scripts/lxx/align.ts, docs/lxx-align.md): the aligner's confidence that this chunk renders the Greek words in `g`, 0 to 1 with two decimals; absent on a chunk the aligner did not pair
   * and in the New Testament and the Old Testament.
   */
  c?: number;
  /**
   * PROVISIONAL, the Septuagint only: what cut this chunk, 'align' (the aligner paired it to the Greek words of `g`) or 'align?' (English the aligner could not pair: `g` is empty, and the chunk waits for the model pass), or 'model' (the model pass cut and paired it: `g` may be empty for English with no Greek of its own; `c` is its confidence), or 'whole' (a verse's English the pairing has not had yet, the Song of the Three: `g` names every word of the verse and a tap treats it as unpaired).
   * Absent in the New Testament and the Old Testament.
   */
  y?: 'align' | 'align?' | 'model' | 'whole';
}

/** A run of a chunk's words that are all supplied, or all not. */
export interface EnglishRun {
  text: string;
  supplied: boolean;
}

/** The chunk cut into runs of supplied and of other words, in order: 'was king' with `s: [0]` is 'was' (supplied), 'king'. */
export function englishRuns(chunk: EnglishChunk): EnglishRun[] {
  // The old shape (`s: 1`, or any value that is not a list) means the whole chunk is supplied; it must never throw.
  const all = !Array.isArray(chunk.s) && Boolean(chunk.s);
  const marked = new Set(Array.isArray(chunk.s) ? chunk.s : []);
  const runs: EnglishRun[] = [];
  chunk.t.split(/\s+/).filter(Boolean).forEach((word, i) => {
    const supplied = all || marked.has(i);
    const last = runs[runs.length - 1];
    if (last && last.supplied === supplied) last.text += ` ${word}`;
    else runs.push({ text: word, supplied });
  });
  return runs;
}

/** The marks the verse's punctuation leaves at a chunk's ends: stops, commas, dashes, brackets, an ellipsis, double quotes, an opening single quote. */
const EDGE_MARK = /[\s.,;:!?…—–\-"“”‘()[\]]/u;
const APOSTROPHE = /[’']/u;
const WORDLIKE = /[\p{L}\p{N}]/u;

/**
 * A chunk's English as the words alone, for a sheet that shows it out of its verse (mw-5r3p30.265): 'at all times.' is 'at all times',
 * '“super-apostles,”' is 'super-apostles'. Only the ends lose marks; an apostrophe or a hyphen inside stays ('Lord’s,' is 'Lord’s'). A ’ at the
 * end is a closing quote after a mark ('going?’') or when a ‘ opened the chunk ('‘Yes’'), and a possessive after a letter ('Jesus’'), which
 * stays. A chunk of nothing but marks ('(-') is given back as it stands. The Reader's own text never goes through this.
 */
export function bareEnglish(text: string): string {
  let start = 0;
  let end = text.length;
  while (start < end && (EDGE_MARK.test(text[start]) || APOSTROPHE.test(text[start]))) start++;
  const quoted = text.slice(0, start).includes('‘');
  while (end > start) {
    const mark = text[end - 1];
    if (EDGE_MARK.test(mark)) end--;
    else if (APOSTROPHE.test(mark) && (!WORDLIKE.test(text[end - 2] ?? '') || (quoted && !text.slice(start, end - 1).includes('’')))) end--;
    else break;
  }
  const words = text.slice(start, end);
  return WORDLIKE.test(words) ? words : text.trim();
}

/** Words a translator may supply in front of a noun without them being a neighbour's: 'the beginning' stays whole. */
const ARTICLES = new Set(['the', 'a', 'an']);

/**
 * What a chunk that renders ONE Greek word says of that word (mw-5r3p30.360). The MSB aligns the words it supplies to the Greek word beside them,
 * so the chunk of ἐψηλάφησαν is 'touched [with]' (the 'with' is for 'our hands') and the chunk of περί is '[this is]' (nothing of its own): the
 * supplied words at either edge are dropped, except an article in front ('[the] beginning'); a chunk with no word of its own left gives ''.
 * Supplied words in the middle stay. The old shape (`s: 1`, no word named) is not trimmed.
 */
export function ownEnglish(chunk: EnglishChunk): string {
  const words = englishRuns(Array.isArray(chunk.s) ? chunk : { ...chunk, s: undefined })
    .flatMap((run) => run.text.split(' ').map((text) => ({ text, supplied: run.supplied })))
    // a mark on its own ('—', ',') is no word: it is not a word of the chunk's, so it neither keeps nor ends a supplied word
    .filter((w) => /[\p{L}\p{N}]/u.test(w.text));
  let end = words.length;
  while (end > 0 && words[end - 1].supplied) end--;
  let start = 0;
  while (start < end && words[start].supplied && !(ARTICLES.has(words[start].text.toLowerCase()) && words.slice(start, end).some((w) => !w.supplied))) start++;
  return bareEnglish(words.slice(start, end).map((w) => w.text).join(' '));
}

/** The chunk's English with each run of supplied words between asterisks, as Markdown italics: '*was* king'. What the tutor is sent. */
export const markSupplied = (chunk: EnglishChunk): string =>
  chunk.s && (!Array.isArray(chunk.s) || chunk.s.length) ? englishRuns(chunk).map((r) => (r.supplied ? `*${r.text}*` : r.text)).join(' ') : chunk.t.trim();

/** A verse of Lampas's own Old Testament (public/data), by the numbers the Berean tables use. */
export interface VerseRef {
  book: string;
  chapter: number;
  verse: number;
}

/**
 * Where a poetry line starts in a verse's English (docs/data.md 'Poetry lines'): the index of the English chunk it starts at, how deep it stands (1, or 2 for the deeper lines), and a third `1` when it opens a block
 * (the Berean table's `indent1stline`), where the stanza breaks.
 */
export type PoetryLine = readonly [chunk: number, indent: 1 | 2] | readonly [chunk: number, indent: 1 | 2, stanza: 1];

export interface Verse {
  n: number;
  /**
   * PROVISIONAL, the Septuagint only (the Reader's verse number, src/reader/septuagint.ts): the verse of Lampas's Old Testament this Greek verse is, from STEPBible's TVTMS, since the Septuagint's chapters and verses
   * are not always the Hebrew's (the Psalms one number lower from Ps 10). 'none' when Lampas has no verse for it (an Addition, a Psalm's extra title). When it is several Lampas
   * verses this is the first and `refs` lists them all. Absent in the New Testament and the Old Testament.
   */
  ref?: VerseRef | 'none';
  /** PROVISIONAL, the Septuagint only: every Lampas verse the Greek verse answers, when that is more than one (`ref` is the first); absent otherwise */
  refs?: VerseRef[];
  /**
   * PROVISIONAL, the Septuagint only (loadSeptuagintChapter): set on every verse of a Lampas chapter whose verses are in more than one Greek chapter (Psalm 116 is Greek 114 and 115), where the Greek verse numbers
   * collide and `n` is therefore Lampas's own verse; the Greek chapter and verse it is. Absent everywhere else (`n` is then the Greek verse, as the file has it).
   */
  greek?: { chapter: number; verse: number };
  /** the MSB's section heading that comes before this verse (English); absent when none */
  h?: string;
  /**
   * Never in a file: set by passageVerse on a passage that runs on into the chapters after this one (a pericope across a chapter end, Isaiah 3:16-4:1, src/data/passage.ts pericopeAt): `to` is then the
   * last verse of this chapter's part, and this is where it ends, the chapter and the verse of it. Its Greek (or Hebrew) words `g` and English `e` hold every verse of the passage in order.
   */
  across?: { chapter: number; to: number };
  /** 1 when the MSB starts a paragraph at this verse; absent otherwise */
  p?: 1;
  /** the lines of a verse of poetry, in English order, each where it starts (PoetryLine); absent in a prose verse. The English tab and a Weave in the English order set the verse in them (src/data/poetry.ts); the Hebrew tab has `hl`. A Septuagint verse's are laid at run time, at Brenton's chunks, from the BSB's (withSeptuagintLines, mw-u2w5klk.508). */
  l?: PoetryLine[];
  /**
   * The source tab's lines of a verse of poetry, never in a file (fillChapter sets it; the Septuagint's, loadChapter: withSeptuagintLines, which also lays `l`): the indexes into `g` where each line starts, the first 0. The Hebrew tab's are broken at the
   * Masoretic accents (mw-5r3p30.1165, hebrewLineStarts, src/data/poetry.ts), the New Testament Greek's at the words its English lines start at (mw-5r3p30.1166, greekLineStarts), the Septuagint's where the English (BSB) verse's lines break, by
   * proportion (septuagintPoetry). Set only where the verse has lines to break at, so a verse with none is drawn as running text.
   */
  hl?: number[];
  /** with `hl`: the first line is the verse's lead-in ('Then Mary said:'), set apart as in the English; New Testament only */
  hlead?: true;
  /** Greek words in Greek order */
  g: GreekWord[];
  /** English chunks in English order */
  e: EnglishChunk[];
  /**
   * PROVISIONAL, the Septuagint only (englishRows, src/reader/septuagint.ts): set on a row the Reader draws in the English view for several Greek verses, where Brenton's English holds the verses after the first inside the first
   * (Genesis 37:32-33): the last of those verses (its Greek number, Lampas's `ref` and `greek`); `to` is its number and `g` holds the Greek words of them all. Never in a file.
   */
  through?: { n: number; ref?: VerseRef | 'none'; greek?: { chapter: number; verse: number } };
  /** only on a passage made by src/data/passage.ts, or a Septuagint row englishRows folded (`through`): the number of its last verse (`n` is its first). The chunks' `g` indices point into
   * the verse they came from, so a passage's text is for reading, asking and sending, never for the weave. */
  to?: number;
}

export interface LexEntry {
  /** TBESG gloss: 'therefore' */
  g: string;
  /** TBESG definition, plain text, cut at about 300 characters */
  d: string;
}

export interface Chapter {
  book: string;
  code: string;
  chapter: number;
  /** the language the words of `verses` are in; absent means 'grc': the New Testament's files carry neither this nor `translation`, and loadChapter fills them (sourceLanguage reads it) */
  lang?: SourceLanguage;
  /** the translation the English chunks are from: 'msb', the Majority Standard Bible (its Old Testament is the Berean Standard Bible's); absent means 'msb'; 'lxx2012' in the Septuagint (Brenton's, one chunk a verse) */
  translation?: string;
  /** PROVISIONAL, the Septuagint only (isSeptuagint reads it, src/reader/septuagint.ts): the edition of the Greek the words are from, 'swete' (Swete's The Old Testament in Greek); absent in the New Testament and the Old Testament */
  edition?: string;
  /** every Strong's number used in this file -> its gloss and definition, once; in the Septuagint (`edition` 'swete', whose words have no number) every lemma used -> the same, from public/data-lxx/lexicon-grc-lxx.json */
  lex: Record<string, LexEntry>;
  /** every parsing code used in this file -> plain words, once */
  parse: Record<string, string>;
  verses: Verse[];
  /** the New Testament's variant readings, the Robinson-Pierpont 2018 apparatus laid on the words of `verses` (docs/data.md 'Variants'); absent in the Old Testament */
  variants?: VariantUnit[];
}

/** Whose reading an apparatus reading is: B the other reading where the Byzantine manuscripts divide, N the Nestle-Aland text (27th and 28th editions),
 *  C NA27 and NA28 together, S NA27 only, E NA28 only, M the Editio Critica Maior (docs/data.md 'Variants'). */
export type VariantCode = 'B' | 'N' | 'C' | 'S' | 'E' | 'M';
export interface VariantReading {
  code: VariantCode;
  /** the reading's words as the apparatus writes them; '' when it leaves the base out */
  text: string;
  /** the reading's words one by one, tagged by their letters against every form of the New Testament text (docs/data.md 'Variants'): a form the text never has carries `t` alone (`s: ''`). Empty for a reading that leaves the base out */
  g?: GreekWord[];
  /** true when the reading is in pieces ('ὁ μὲν... ὁ δὲ'): it cannot be laid over the text word for word; absent otherwise */
  apart?: true;
}
/** One place of the apparatus: the words of verse `v` it is about (indexes into the verse's `g`), the text's own words there, and the other readings. */
export interface VariantPlace {
  v: number;
  w: number[];
  base: string;
  alts: VariantReading[];
}
/** A place with its English, its witness and whether it changes the English: what a chapter file keeps. */
export interface VariantUnit extends VariantPlace {
  /** the unit in English: the base and each of `alts` (the same order), 0 to 6 words each, '' for a reading that leaves words out (docs/data.md 'Variant English') */
  english: VariantEnglish;
  /** true when the English of the base and of any alternative differ after case, punctuation and white space are set aside; a reading that is the base's Greek words in another order never counts */
  changesEnglish: boolean;
  /** whose reading the first of its codes names: `byz` (B), `na` (N, C, S, E) or `ecm` (M); several codes take the first class in that order */
  witness: VariantWitness;
}
/** `msb`: the MSB's own footnote ('CT ...') gave it; `lampas`: made at build time by the tutor's model (data/variant-english.json). */
export type VariantEnglishSource = 'msb' | 'lampas';
export interface VariantEnglish {
  source: VariantEnglishSource;
  base: string;
  alts: string[];
  /** on a unit whose one reading leaves the words out: the MSB's own English of the critical text's sentence there, from its 'CT <i>…</i>' footnote ('they all' at Acts 18:17), which reads more than the left-out words; absent otherwise (mw-9ji6ek0.36) */
  ctReads?: string;
  /** per reading of `alts` (the same order), for each English word of it (split at white space, as the brace draws them) the index of the Greek word of that reading's `g` it is, or null: the Weave draws a word of the chip in Greek by it (scripts/data/variantAlign.ts, mw-9ji6ek0.37). Absent on a unit built before it, and `[]` for a reading with no words or no tagged Greek */
  align?: Array<Array<number | null>>;
}
export type VariantWitness = 'byz' | 'na' | 'ecm';

/** A chapter with no text: the stand-in where a talk is about a screen, not a text (src/tutor/screen.ts), or a word is added with no chapter open. */
export const NO_CHAPTER: Chapter = { book: '', code: '', chapter: 0, lang: 'grc', translation: 'msb', lex: {}, parse: {}, verses: [] };

/** The language a chapter's words are in: 'grc' for a chapter that does not say. */
export const sourceLanguage = (chapter: Pick<Chapter, 'lang'>): SourceLanguage => chapter.lang ?? 'grc';

/** A chapter as its file has it, with the language and translation an older file leaves out filled in ('grc', 'msb'), so a chapter kept on a phone still reads. */
export const fillChapter = (file: Chapter): Chapter => {
  const chapter = { ...file, lang: file.lang ?? 'grc', translation: file.translation ?? 'msb' };
  if (chapter.lang === 'hbo') return { ...chapter, verses: chapter.verses.map((verse) => withHebrewLines(verse, chapter.code)) };
  // the New Testament's Greek (not the Septuagint's, whose lines come from the Hebrew beside it) is broken where its English lines start
  return chapter.edition === undefined && chapter.verses.some((verse) => verse.l?.length) ? { ...chapter, verses: chapter.verses.map(withGreekLines) } : chapter;
};

/** A verse of Hebrew poetry (it has English lines, `l`) with the lines of its own, `hl`, broken at the accents of its book (hebrewLineStarts); any other verse as it is. */
function withHebrewLines(verse: Verse, code: string): Verse {
  if (!verse.l?.length) return verse;
  const starts = hebrewLineStarts(verse.g, code);
  return starts.length > 1 ? { ...verse, hl: starts } : verse;
}

export interface BookInfo {
  code: string;
  name: string;
  chapters: number;
  /** verse count of each chapter, in order */
  verses: number[];
  /** each chapter's fingerprint, in order: the first 12 hex of the SHA-256 of its file ('' for a chapter a test slice lacks). The app asks for
   * /data/<book>/<n>.json?v=<fingerprint>, so the phone keeps a chapter until its data changes (mw-5r3p30.276) */
  fingerprints: string[];
  /** the language the book is read in; absent in an index from before the Old Testament means 'grc' */
  lang?: SourceLanguage;
}

export interface BookIndex {
  books: BookInfo[];
  /** The fingerprint of each reading ladder list (public/data/ladder/<lang>.json), written by `npm run ladder`: a list is asked for as ?v=<fingerprint>, so a rescored one is fetched again (mw-9ji6ek0.10). */
  ladders?: Partial<Record<'el' | 'en' | 'he', string>>;
  /** The fingerprint of each Hebrew word list the worker does not precache (public/data/<list>.json), written by `npm run data:build:ot`: a list is asked for as ?v=<fingerprint>, so a changed one reaches a phone that kept the old (mw-fnvjof.17.41). */
  lists?: Partial<Record<VersionedList, string>>;
}

export const wordLemma = (w: GreekWord): string => w.l;
/** The key of a word's entry in its chapter's `lex`: the Strong's number, or in the Septuagint (Swete's words have none) the lemma, which loadSeptuagintChapter lays the lemma lexicon in by. */
const lexKey = (chapter: Pick<Chapter, 'edition'>, w: GreekWord): string => (chapter.edition === 'swete' ? w.l : w.s);
export const wordGloss = (chapter: Chapter, w: GreekWord): string => w.gl ?? chapter.lex[lexKey(chapter, w)]?.g ?? '';
/** The lexicon's definition of a word ('' when the chapter has none). */
export const wordDefinition = (chapter: Chapter, w: GreekWord): string => chapter.lex[lexKey(chapter, w)]?.d ?? '';
/** Whether the Septuagint's derivation only guessed this word's lemma and parsing (`y` 'g', docs/lxx-derivation.md): such a word is drawn with a mark, told as a guess, and never offered to learn, quizzed or drilled. */
export const isGuess = (w: Pick<GreekWord, 'y'>): boolean => w.y === 'g';
export const wordParse = (chapter: Chapter, w: GreekWord): string => chapter.parse[w.p] ?? '';

const chapters = new Map<string, Promise<Chapter>>();

/** The address of a chapter's file: /data/<book>/<n>.json?v=<fingerprint>, the fingerprint from the index in the bundle (src/data/bookIndex.ts).
 * The worker keeps a chapter under that address until its fingerprint changes (src/dataCache.ts), so an unchanged chapter is never fetched
 * again. A chapter the index has no fingerprint for is asked for plain. The offline copy (offlineCopy.ts) asks for the same address, from the index it is given. */
export function chapterUrl(book: string, n: number, from: BookIndex = CANON_INDEX): string {
  const fingerprint = from.books.find((b) => b.code === book)?.fingerprints[n - 1];
  return `/data/${book}/${n}.json${fingerprint ? `?v=${fingerprint}` : ''}`;
}

/** The address of a Hebrew word list: /data/<list>.json?v=<fingerprint>, the fingerprint from `lists` in the index (the bundle's unless one is given); plain when the index has none. The worker keeps it under that address until the fingerprint changes (src/dataCache.ts). */
export function listUrl(list: VersionedList, from: BookIndex = CANON_INDEX): string {
  const fingerprint = from.lists?.[list];
  return `/data/${list}.json${fingerprint ? `?v=${fingerprint}` : ''}`;
}

/** The address of a reading ladder's list: /data/ladder/<lang>.json?v=<fingerprint>, the fingerprint from the index in the bundle; plain when the index has none. */
export function ladderUrl(lang: 'el' | 'en' | 'he'): string {
  const fingerprint = CANON_INDEX.ladders?.[lang];
  return `/data/ladder/${lang}.json${fingerprint ? `?v=${fingerprint}` : ''}`;
}

/** The key a chapter is kept under in memory: the Septuagint's is its own, since the same book and chapter is the Hebrew or the Greek by the setting. */
const keyOf = (book: string, n: number, septuagint: boolean): string => `${septuagint ? 'lxx:' : ''}${book}/${n}`;

/** Whether Settings > Old Testament in Greek (Septuagint) is On. The chapter's fetch must not wait on the settings database for ever (an older Lampas tab can hold it, mw-5r3p30.1040): past
 * chapterWait.settingMs it is taken as Off, the Hebrew is asked for, and useChapter asks again when the setting does arrive and says On. */
function septuagintIsOn(): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<boolean>((resolve) => {
    timer = setTimeout(() => resolve(false), chapterWait.settingMs);
  });
  const read = getSetting(septuagintSetting).then(
    (value) => value === 'on',
    () => false,
  );
  return Promise.race([read, late]).finally(() => clearTimeout(timer));
}

/** Fetches /data/<book>/<n>.json: Lampas's own chapter (the Hebrew of an Old Testament book, the Greek of a New Testament one). A fetch the worker never answers (a half-written cache entry) is given up on, so the Reader can say so rather than load for ever (mw-5r3p30.846). */
const fetchOwnChapter = (book: string, n: number): Promise<Chapter> =>
  within(async (signal) => {
    const response = await fetch(chapterUrl(book, n), { signal });
    if (!response.ok) throw new Error(`Could not load ${keyOf(book, n, false)}: ${response.status}`);
    return fillChapter((await response.json()) as Chapter);
  });

/**
 * Lampas's own chapter, whatever Settings > Old Testament in Greek says: the Hebrew of an Old Testament book, never the Septuagint's (the Reader's dock holds either beside the passage, mw-5r3p30.1130).
 * Kept under the same key as loadChapter's Hebrew, so a chapter read one way is not fetched again the other.
 */
export function loadOwnChapter(book: string, n: number): Promise<Chapter> {
  const key = keyOf(book, n, false);
  const known = chapters.get(key);
  if (known) return known;
  const request = fetchOwnChapter(book, n);
  chapters.set(key, request);
  request.catch(() => {
    if (chapters.get(key) === request) chapters.delete(key);
  });
  return request;
}

/**
 * Fetches /data/<book>/<n>.json once; later and concurrent callers share the one request. An Old Testament book while Settings > Old Testament in Greek (Septuagint) is On is the Septuagint's chapter
 * of public/data-lxx that holds Lampas's chapter `n` (src/data/lxxChapter.ts; its `chapter` is the Greek number, `lang` 'grc'), when the book is shipped there, else the Hebrew as ever.
 * `septuagintKnown` is the setting as the caller already has it (true is On); absent, the settings database is asked (and taken as Off past chapterWait.settingMs).
 */
export async function loadChapter(book: string, n: number, septuagintKnown?: boolean): Promise<Chapter> {
  // A caller that already holds the setting (useChapter reads it live) passes it: the database is not asked again, so a late answer is not taken as Off and the chapter on screen turned to the Hebrew (mw-fnvjof.17.525)
  const septuagint = isHebrewBook(book) && (septuagintKnown ?? (await septuagintIsOn()));
  const key = keyOf(book, n, septuagint);
  const known = chapters.get(key);
  if (known) return known;
  const hebrew = (): Promise<Chapter> => fetchOwnChapter(book, n);
  // The Septuagint has no section headings of its own: the MSB's, from the Lampas chapter's file, are laid on the Greek verses they head (withHeadings, mw-u2w5klk.302). That file is asked for beside the Greek one; a
  // chapter that cannot be fetched gives no headings and the Greek is shown as before. The worker keeps it under its fingerprint, so a chapter read before is not fetched again.
  const msb = septuagint ? hebrew() : null;
  msb?.catch(() => undefined);
  // A failure is not kept: the next call asks again.
  const forget = (): void => {
    if (chapters.get(key) === request) chapters.delete(key);
  };
  // Nor is what a passing failure left: the Hebrew for want of the Septuagint's index, or the Greek without its word meanings, headings or lines, is answered this once (mw-mr4xgrw.217, mw-mr4xgrw.267).
  const request: Promise<Chapter> = septuagint
    ? loadLxxIndex().then(
        async () => {
          const greek = await loadSeptuagintChapter(book, n, forget);
          if (!greek) return msb!;
          const own = await msb!.catch(() => {
            forget();
            return null;
          });
          // the headings and the lines of the Hebrew verses beside it are laid on the Greek (mw-u2w5klk.302, mw-5r3p30.1166)
          return fillChapter(withSeptuagintLines(withHeadings(greek, own, book, n), own, book, n));
        },
        () => {
          forget();
          return msb!;
        },
      )
    : hebrew();
  chapters.set(key, request);
  request.catch(forget);
  return request;
}

/**
 * The language the study tools (Memorize, Diagram, the Quick test, the Parsing drill, Review) read chapter `n` of `book` in (mw-u2w5klk.15): the language of the chapter loadChapter gives, not the book's name. A New
 * Testament book is 'grc'; an Old Testament book is 'hbo' unless Settings > Old Testament in Greek (Septuagint) is On and the book is shipped there, when its chapter is Swete's Greek ('grc'). A chapter that cannot be
 * loaded is the book's own language, as before.
 */
export async function chapterLanguage(book: string, n: number): Promise<SourceLanguage> {
  if (!isHebrewBook(book) || !(await septuagintIsOn())) return isHebrewBook(book) ? 'hbo' : 'grc';
  return loadChapter(book, n).then(sourceLanguage, () => 'hbo');
}

/** Forgets a chapter's request still in flight, so the next loadChapter asks afresh (the Reader's Try again). */
export function forgetChapter(book: string, n: number): void {
  chapters.delete(keyOf(book, n, false));
  chapters.delete(keyOf(book, n, true));
}

let index: Promise<BookIndex> | null = null;

/** Fetches /data/index.json (precached) once: the 66 books of the canon and how many chapters each has. A failure is not kept. */
export function loadCanonIndex(): Promise<BookIndex> {
  if (index) return index;
  const request = within(async (signal) => {
    const response = await fetch('/data/index.json', { signal });
    if (!response.ok) throw new Error(`Could not load the book index: ${response.status}`);
    return (await response.json()) as BookIndex;
  });
  index = request;
  request.catch(() => {
    if (index === request) index = null;
  });
  return request;
}

/** The books of the New Testament and how many chapters each has, from the same file: what the pickers and goals read until the Old Testament opens (mw-uqlxea.2). */
export const loadIndex = (): Promise<BookIndex> => loadCanonIndex().then(greekBooks);

/** Forgets the index request still in flight, so the next loadCanonIndex asks afresh (a picker's Try again). */
export function forgetCanonIndex(): void {
  index = null;
}

/** Drops every chapter and the index held in memory (tests). */
export function forgetChapters(): void {
  chapters.clear();
  index = null;
  forgetLxxIndex();
}
