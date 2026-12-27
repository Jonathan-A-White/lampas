// scripts/data/lxxChapter.ts — the Septuagint's chapters in the chapter shape (src/data/chapter.ts, docs/data.md 'The Septuagint data'; story mw-u2w5klk.10, the epic's R2).
// The pure parts of scripts/data-build-lxx.ts: they take the sources as text and return the chapters, so the tests read fixtures and never the network.
// A book's Greek is Swete's (scripts/lxx/swete.ts: each token as he prints it, brackets and capitals kept), joined by reference with the rows of the MIT annotation file
// (data/lxx/annotations/<book>.tsv: lemma, parsing, layer, confidence) and by line number with the SBL transliteration. The English is Brenton's (LXX2012), which is not
// word-aligned: a Greek verse's English is ONE chunk, and each Greek verse says which verse of Lampas's own Old Testament it is (`ref`, from STEPBible's TVTMS).
import { decodeParse } from '../../src/data/parseCode';
import { LAMPAS_VERSES_LACKING } from '../../src/data/lastVerse';
import type { BookInfo, Chapter, EnglishChunk, GreekWord, Verse, VerseRef } from '../../src/data/chapter';
import { bookOf, sweteTokens, type SweteWord } from '../lxx/swete';
import type { UsfmBook } from './lxx2012';
import { carriedAsGreek } from './lxx2012';
import { chapterFingerprint } from './chapterWriter';
import { LXX2012_SPLITS, OT_BOOKS, refOf, type TvtmsMaps } from './tvtms';

// ---------------------------------------------------------------- the books

/** Swete's book codes (lower case, as data/lxx/annotations names a file) of the books Lampas names; the rest of his sixty have no name here until one is shipped. */
const NAMES: ReadonlyArray<readonly [code: string, name: string]> = [
  ['gen', 'Genesis'], ['exo', 'Exodus'], ['lev', 'Leviticus'], ['num', 'Numbers'], ['deu', 'Deuteronomy'], ['jos', 'Joshua'], ['jdg', 'Judges'], ['rut', 'Ruth'],
  ['1sa', '1 Samuel'], ['2sa', '2 Samuel'], ['1ki', '1 Kings'], ['2ki', '2 Kings'], ['1ch', '1 Chronicles'], ['2ch', '2 Chronicles'], ['ezr', 'Ezra'], ['neh', 'Nehemiah'],
  ['est', 'Esther'], ['job', 'Job'], ['psa', 'Psalms'], ['pro', 'Proverbs'], ['ecc', 'Ecclesiastes'], ['sol', 'Song of Solomon'], ['isa', 'Isaiah'], ['jer', 'Jeremiah'],
  ['lam', 'Lamentations'], ['eze', 'Ezekiel'], ['dan', 'Daniel'], ['hos', 'Hosea'], ['joe', 'Joel'], ['amo', 'Amos'], ['oba', 'Obadiah'], ['jon', 'Jonah'],
  ['mic', 'Micah'], ['nah', 'Nahum'], ['hab', 'Habakkuk'], ['zep', 'Zephaniah'], ['hag', 'Haggai'], ['zec', 'Zechariah'], ['mal', 'Malachi'],
  ['1es', '1 Esdras'], ['wis', 'Wisdom of Solomon'], ['sir', 'Sirach'], ['jdt', 'Judith'], ['bar', 'Baruch'], ['epj', 'Epistle of Jeremiah'],
  ['1ma', '1 Maccabees'], ['2ma', '2 Maccabees'], ['3ma', '3 Maccabees'], ['4ma', '4 Maccabees'],
];
const NAME_OF = new Map(NAMES);

/** Where Swete's code for a book is not the code Lampas, TVTMS and LXX2012 use (four books of the Old Testament). */
const AS_LAMPAS: Readonly<Record<string, string>> = { sol: 'sng', joe: 'jol', eze: 'ezk', nah: 'nam' };

/** The code of a Swete book in Lampas's Old Testament, TVTMS and the LXX2012 USFM (`sol` is `sng`); undefined for a book outside the 39 (the Apocrypha, which Lampas has no verse for). */
export function lampasCodeOf(sweteCode: string): string | undefined {
  const code = AS_LAMPAS[sweteCode] ?? sweteCode;
  return OT_BOOKS.includes(code) ? code : undefined;
}

/** The code the LXX2012 file of a Swete book is named by (`gen`, `sng`). */
export const usfmCodeOf = (sweteCode: string): string => AS_LAMPAS[sweteCode] ?? sweteCode;

// ---------------------------------------------------------------- the annotation file

export interface AnnotationRow {
  ref: string;
  lemma: string;
  parsing: string;
  /** '1', '2', '2a' or '3' */
  layer: string;
  confidence: number;
}

const ANNOTATION_COLUMNS = ['ref', 'lemma', 'parsing', 'layer', 'confidence'];

/** A book's annotation file (docs/lxx-derivation.md 'The annotation file'): comment lines (`# shipped chapters: 1-6 of 50`), a header row, then `ref lemma parsing layer confidence notes`. A row given twice, or a header that is not the file's, stops the build. */
export function parseAnnotations(text: string, book: string): Map<string, AnnotationRow> {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l !== '' && !l.startsWith('#'));
  const header = (lines.shift() ?? '').split('\t');
  if (ANNOTATION_COLUMNS.some((name, i) => header[i] !== name)) throw new Error(`${book}: the annotation file's header row is not ${ANNOTATION_COLUMNS.join(', ')}, ...`);
  const rows = new Map<string, AnnotationRow>();
  lines.forEach((line, i) => {
    const [ref, lemma, parsing, layer, confidence] = line.split('\t');
    const where = `${book}: annotation line ${i + 2}`;
    if (!ref || !lemma || !parsing || !layer) throw new Error(`${where} lacks a column`);
    if (!/^(1|2|2a|3)$/.test(layer)) throw new Error(`${where}: ${ref} has the layer ${JSON.stringify(layer)}`);
    const c = Number(confidence);
    if (!Number.isFinite(c) || c < 0 || c > 1) throw new Error(`${where}: ${ref} has the confidence ${JSON.stringify(confidence)}`);
    if (rows.has(ref)) throw new Error(`${book}: the annotation file has ${ref} twice`);
    rows.set(ref, { ref, lemma: lemma.normalize('NFC'), parsing, layer, confidence: c });
  });
  return rows;
}

const SHIPPED_LINE = /^# shipped chapters: (?:all (\d+)|(\d+(?:-\d+)?(?:, \d+(?:-\d+)?)*) of (\d+))$/m;

/** Chapter numbers as ranges: [1, 2, 3, 5] is '1-3, 5' (ascending numbers). */
export function chapterRanges(chapters: readonly number[]): string {
  const out: string[] = [];
  for (let i = 0; i < chapters.length; ) {
    let j = i;
    while (j + 1 < chapters.length && chapters[j + 1] === chapters[j] + 1) j++;
    out.push(j > i ? `${chapters[i]}-${chapters[j]}` : String(chapters[i]));
    i = j + 1;
  }
  return out.join(', ');
}

/** The Greek chapters a partly shipped book's file names in its `# shipped chapters:` line (`1-2, 4-6 of 50` is 1, 2, 4, 5, 6; `all 50` is 'all') and the book's chapter count; undefined where the file has no such line. */
export function shippedChaptersLine(text: string): { chapters: number[] | 'all'; of: number } | undefined {
  const m = SHIPPED_LINE.exec(text);
  if (!m) return undefined;
  if (m[1]) return { chapters: 'all', of: Number(m[1]) };
  const chapters = m[2].split(', ').flatMap((part) => {
    const [from, to = from] = part.split('-').map(Number);
    return Array.from({ length: to - from + 1 }, (_, i) => from + i);
  });
  return { chapters, of: Number(m[3]) };
}

/** Below this confidence the word is a guess, whatever layer found it. */
export const GUESS_BELOW = 0.5;

/** The `y` a word carries: its layer, or 'g' for a guess. */
export const layerKey = (row: AnnotationRow): string => (row.confidence < GUESS_BELOW ? 'g' : row.layer);

// ---------------------------------------------------------------- the transliteration

/** The SBL transliteration file: 'line\ttext', the line of the word file it belongs to (an editor's sign has an empty one). */
export function parseTranslit(text: string): Map<number, string> {
  const out = new Map<number, string>();
  for (const line of text.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const tab = line.indexOf('\t');
    if (tab < 0) continue;
    const n = Number(line.slice(0, tab));
    if (Number.isInteger(n) && n > 0) out.set(n, line.slice(tab + 1).trim());
  }
  return out;
}

// ---------------------------------------------------------------- the English

/** A Psalm's title as LXX2012 has it, "(23) A Psalm of David." ("(11 in KJV) For the end..." for Ps 10): without the number of the Psalm in the numbering it is not in (the chunk is the title's words). */
const titleWords = (title: string): string => title.replace(/^\(\d+(?: in KJV)?\)\s*/, '');

interface Segment {
  text: string;
  supplied: number[];
  /** English of a verse the pairing pass has not had (the Song of the Three, from Brenton's book S3Y): it ships as one chunk, `y` 'whole', which the aligner leaves alone */
  whole?: boolean;
}

/**
 * The Brenton verses with words that stand at no Greek verse of Swete's, each with why (mw-u2w5klk.349.477): tests/unit/lxx-english.test.ts fails on any other. By USFM reference (a bridge by its first verse).
 */
export const LXX2012_NO_GREEK: Readonly<Record<string, string>> = {
  'jos 9:30': "Brenton's 9:30-33 ('Then Joshua built an altar') repeat 8:30-35, an addition of the Alexandrian codex that Swete's text does not print",
  'jos 9:31': "as jos 9:30",
  'jos 9:33': "as jos 9:30",
  '1sa 17:55': "Swete's 1 Samuel 17 ends at 17:54: the Septuagint omits David's presentation to Saul (17:55-18:5)",
  '1sa 17:56': 'as 1sa 17:55',
  '1sa 17:57': 'as 1sa 17:55',
  '1sa 17:58': 'as 1sa 17:55',
  '1sa 18:30': "Swete's 1 Samuel 18 ends at 18:29",
};

/**
 * The English of each Greek verse of a book, by the Greek reference ('psa 22:2'): LXX2012's verses (and a Psalm's title, which the Greek counts as verse 1) walked through
 * TVTMS from the USFM's numbers to the Greek's. A Brenton verse that answers several Greek verses stands at the first; one that answers a Greek verse of no
 * Swete book (its reference is not one of the Greek's verses) is in `unplaced`, and one with words that the maps give no Greek verse at all is in `dropped`: the ship's log names both, none is left out in silence.
 * `song` is Brenton's book S3Y (the Prayer of Azariah and the Song of the Three, which eBible takes out of Daniel 3): its verses stand at the Greek's Daniel 3:25-90 (LXX2012_ROWS).
 */
export function englishByGreekVerse(book: UsfmBook, maps: TvtmsMaps, song?: UsfmBook): { byGreek: Map<string, Segment[]>; placedAt: Map<string, string>; dropped: string[] } {
  const byGreek = new Map<string, Segment[]>();
  const placedAt = new Map<string, string>();
  const dropped: string[] = [];
  const put = (usfm: string, greek: readonly string[], segment: Segment): void => {
    if (greek.length === 0) {
      // a verse with no words (1 Kings 7:1-12, a title that is only its number) has nothing to lose
      if (segment.text !== '') dropped.push(usfm);
      return;
    }
    placedAt.set(usfm, greek[0]);
    const list = byGreek.get(greek[0]);
    if (list) list.push(segment);
    else byGreek.set(greek[0], [segment]);
  };
  // a verse, or a Psalm's title, stands where the map puts it, but for the words LXX2012_SPLITS names
  const place = (usfm: string, greek: readonly string[], segment: Segment): void => {
    const splits = LXX2012_SPLITS.filter((s) => s.usfm === usfm);
    if (splits.length === 0) {
      put(usfm, greek, segment);
      return;
    }
    // the verse's edge or middle words that render another Greek verse stand there, the rest where the map puts the verse (LXX2012_SPLITS)
    let words = segment.text.split(/\s+/).filter(Boolean);
    let supplied = segment.supplied;
    for (const split of splits) {
      const cut = (split.head ?? split.tail ?? split.mid)!.split(/\s+/).filter(Boolean);
      const kind = split.head !== undefined ? 'begin' : split.tail !== undefined ? 'end' : 'hold';
      let from = -1;
      if (kind === 'begin') from = cut.every((w, i) => words[i] === w) ? 0 : -1;
      else if (kind === 'end') from = cut.every((w, i) => words[words.length - cut.length + i] === w) ? words.length - cut.length : -1;
      else {
        const at: number[] = [];
        for (let i = 0; i + cut.length <= words.length; i++) if (cut.every((w, j) => words[i + j] === w)) at.push(i);
        if (at.length > 1) throw new Error(`${usfm}: LXX2012_SPLITS names ${JSON.stringify(split.mid)} which the verse holds ${at.length} times`);
        from = at.length === 1 ? at[0] : -1;
      }
      if (from < 0) {
        const where = kind === 'begin' ? `begin ${JSON.stringify(split.head)}, it begins ${JSON.stringify(segment.text.slice(0, 60))}` : kind === 'end' ? `end ${JSON.stringify(split.tail)}, it ends ${JSON.stringify(segment.text.slice(-60))}` : `hold ${JSON.stringify(split.mid)}, it does not`;
        throw new Error(`${usfm}: LXX2012_SPLITS expects the verse to ${where}`);
      }
      const piece: Segment = { text: cut.join(' '), supplied: supplied.filter((i) => i >= from && i < from + cut.length).map((i) => i - from) };
      supplied = supplied.filter((i) => i < from || i >= from + cut.length).map((i) => (i >= from + cut.length ? i - cut.length : i));
      words = [...words.slice(0, from), ...words.slice(from + cut.length)];
      // the words stand at the end of the Greek verse's English when it is before the verse's own, at its start when it is after
      const after = kind === 'end' || (kind === 'hold' && split.at === 'start');
      const list = byGreek.get(split.greek);
      if (after) {
        if (list) list.unshift(piece);
        else byGreek.set(split.greek, [piece]);
      } else if (list) list.push(piece);
      else byGreek.set(split.greek, [piece]);
    }
    put(usfm, greek, { text: words.join(' '), supplied });
  };
  for (const chapter of book.chapters) {
    if (chapter.title !== undefined) {
      const ref = refOf(book.code, chapter.chapter, 'T');
      place(ref, maps.lxx2012ToGreek(ref).refs, { text: titleWords(chapter.title), supplied: [] });
    }
    for (const verse of chapter.verses) {
      const last = verse.through ?? verse.verse;
      const greek: string[] = [];
      for (let v = verse.verse; v <= last; v++) {
        const g = carriedAsGreek(book.code, verse.chapter, v);
        for (const ref of maps.lxx2012ToGreek(refOf(book.code, g.chapter, g.verse)).refs) if (!greek.includes(ref)) greek.push(ref);
      }
      place(refOf(book.code, verse.chapter, verse.verse), greek, { text: verse.text, supplied: verse.supplied });
    }
  }
  for (const chapter of song?.chapters ?? []) {
    for (const verse of chapter.verses) {
      const usfm = refOf(song!.code, verse.chapter, verse.verse);
      put(usfm, maps.lxx2012ToGreek(usfm).refs, { text: verse.text, supplied: verse.supplied, whole: true });
    }
  }
  return { byGreek, placedAt, dropped };
}

/** The Brenton verses (`placedAt`: USFM reference to Greek reference) whose Greek verse is not one of Swete's `swete` verses (`gen 31:51`, a number Swete's file has with no word under it, is not). */
export function unplacedVerses(placedAt: ReadonlyMap<string, string>, swete: ReadonlySet<string> | readonly string[]): string[] {
  const has = swete instanceof Set ? swete : new Set(swete);
  return [...placedAt].filter(([, greek]) => !has.has(greek)).map(([usfmRef]) => usfmRef);
}

/** The Greek verses of `swete` (references like `psa 149:9`, in the order given) that no Brenton verse stands at: their words carry no English chunk. */
export function versesWithoutEnglish(byGreek: ReadonlyMap<string, unknown>, swete: Iterable<string>): string[] {
  return [...swete].filter((ref) => !byGreek.has(ref));
}

/**
 * The log line naming a book's Greek verses with no English that the Reader's English view draws as one row with the verse before (englishRows, src/reader/septuagint.ts, mw-u2w5klk.307): a verse of Brenton's that answers two
 * Greek verses stands at the first, so the second is named here, and its text is in the first's English.
 */
export function withoutEnglishNote(code: string, refs: readonly string[]): string {
  return `${code}: Greek verses with no English (each is drawn in the English view as one row with the verse before it, whose English holds its text if Brenton has it): ${refs.join(', ')}`;
}

/** The log line naming the Greek verses with no English and no verse before them with English to join: the English view has only their Greek to draw. */
export function aloneNote(code: string, refs: readonly string[]): string {
  return `${code}: Verses with nothing to join in the English view (no English, and no verse before them with English; the Greek is drawn alone): ${refs.join(', ')}`;
}

/** The log line naming the verse numbers Swete's text has with no Greek word under them, where Brenton has no verse either: there is no Greek and no English in them to draw (Lam 3:29, mw-u2w5klk.862). */
export function emptyVersesNote(code: string, refs: readonly string[]): string {
  return `${code}: Verse numbers Swete's text has with no Greek word under them, and Brenton has no English for (nothing to draw; they are not Greek verses with no English): ${refs.join(', ')}`;
}

/**
 * The Greek verses of the chapters (verses in order) with no English chunk, split: those with a verse before them that has English, which the English view folds into its row (`joined`),
 * those with none (`alone`), and those with no Greek word either (`empty`: a verse number Swete's file has with nothing under it; a verse given without `g` has words).
 */
export function noEnglishSplit(chapters: ReadonlyArray<{ chapter: number; verses: ReadonlyArray<{ n: number; e: readonly unknown[]; g?: readonly unknown[] }> }>, code: string): { joined: string[]; alone: string[]; empty: string[] } {
  const joined: string[] = [];
  const alone: string[] = [];
  const empty: string[] = [];
  for (const chapter of chapters) {
    let open = false;
    for (const v of chapter.verses) {
      if (v.e.length > 0) open = true;
      else if (v.g?.length === 0) empty.push(refOf(code, chapter.chapter, v.n));
      else (open ? joined : alone).push(refOf(code, chapter.chapter, v.n));
    }
  }
  return { joined, alone, empty };
}

/** The segments of one Greek verse as one chunk: their texts joined by a space, the supplied positions moved on by the words before. */
function oneChunk(segments: readonly Segment[], wordCount: number): EnglishChunk | undefined {
  const parts = segments.filter((s) => s.text !== '');
  if (parts.length === 0) return undefined;
  const supplied: number[] = [];
  let offset = 0;
  for (const part of parts) {
    for (const i of part.supplied) supplied.push(i + offset);
    offset += part.text.split(/\s+/).filter(Boolean).length;
  }
  const chunk: EnglishChunk = { t: parts.map((s) => s.text).join(' '), g: Array.from({ length: wordCount }, (_, i) => i) };
  if (supplied.length) chunk.s = supplied;
  if (parts.every((p) => p.whole)) chunk.y = 'whole';
  return chunk;
}

// ---------------------------------------------------------------- the verse map

/** Lampas's verse counts by book code (public/data/index.json): a Greek verse is a Lampas verse only where Lampas has one. */
export type LampasVerses = Readonly<Record<string, readonly number[]>>;

const parseRef = (ref: string): VerseRef | undefined => {
  const m = /^(\S+) (\d+):(\d+)$/.exec(ref);
  return m ? { book: m[1], chapter: Number(m[2]), verse: Number(m[3]) } : undefined;
};

// The verses a Lampas chapter lacks inside its run (Nehemiah 7 has no 7:68, mw-u2w5klk.544, .550) are src/data/lastVerse.ts's LAMPAS_VERSES_LACKING, which the app reads too: the index's counts are the number of verses,
// so read them through lastVerseOf, lampasHasVerse and lampasVerseNumbers here, never as the last verse number.

/** The last verse number of a Lampas chapter: the index's count (the number of its verses) plus the verses it lacks. 0 for a chapter the counts lack. */
export function lastVerseOf(counts: LampasVerses, book: string, chapter: number): number {
  const count = counts[book]?.[chapter - 1] ?? 0;
  return count === 0 ? 0 : count + (LAMPAS_VERSES_LACKING[book]?.[chapter]?.length ?? 0);
}

/** Whether the counts have a Lampas verse `chapter:verse` in `book`: within the chapter's last verse number and not one it lacks. */
export function lampasHasVerse(counts: LampasVerses, book: string, chapter: number, verse: number): boolean {
  return verse >= 1 && verse <= lastVerseOf(counts, book, chapter) && !LAMPAS_VERSES_LACKING[book]?.[chapter]?.includes(verse);
}

/** The verse numbers of a Lampas chapter, ascending: 1 to its last verse, less the verses it lacks. */
export function lampasVerseNumbers(counts: LampasVerses, book: string, chapter: number): number[] {
  return Array.from({ length: lastVerseOf(counts, book, chapter) }, (_, k) => k + 1).filter((v) => lampasHasVerse(counts, book, chapter, v));
}

/** The Lampas verse(s) of a Greek verse: `none` for a book Lampas lacks, a verse TVTMS gives no counterpart, or (when the counts are given) a verse beyond the chapter's end. */
export function lampasRefs(sweteCode: string, chapter: number, verse: number, maps: TvtmsMaps, counts?: LampasVerses): VerseRef[] {
  const code = lampasCodeOf(sweteCode);
  if (!code) return [];
  const mapped = maps.toLampas(refOf(code, chapter, verse));
  if (mapped.state === 'none') return [];
  return mapped.refs.flatMap((r) => {
    const ref = parseRef(r);
    if (!ref || !OT_BOOKS.includes(ref.book)) return [];
    if (counts && lastVerseOf(counts, ref.book, ref.chapter) < ref.verse) return [];
    return [ref];
  });
}

// ---------------------------------------------------------------- a book

/** What the build holds of one Swete book. */
export interface LxxBookSource {
  /** Swete's code, lower case: `gen` */
  code: string;
  words: readonly SweteWord[];
  /** the verses Swete's file numbers and puts no word under (`Gen.31:51`, the `verse` of a SweteWord): each is a Greek verse row with no words, so Brenton's English for it has a verse to stand at (mw-u2w5klk.282) */
  emptyVerses?: readonly string[];
  /** the SBL transliteration by line of the word file */
  translit: ReadonlyMap<number, string>;
  annotations: ReadonlyMap<string, AnnotationRow>;
  /** the LXX2012 book, when there is one */
  english?: UsfmBook;
  /** Brenton's S3Y, the Prayer of Azariah and the Song of the Three, for Daniel */
  song?: UsfmBook;
}

export interface BuiltLxxChapter {
  /** `gen/1.json` */
  path: string;
  chapter: Chapter;
}

/** One book of public/data-lxx/index.json. */
export interface LxxBookInfo extends BookInfo {
  /** the code of the book in Lampas's own Old Testament (`sng` for Swete's `sol`); absent for a book Lampas has none of */
  lampas?: string;
  /** per Greek chapter, the chapter(s) of Lampas's Old Testament its verses are in, ascending; empty where none of them is a Lampas verse, and for a chapter not shipped, and for a Lampas chapter some of whose verses are in a Greek chapter not shipped */
  lampasChapters: number[][];
  /** the Greek chapters shipped, ascending (mw-u2w5klk.265: a book ships chapter by chapter); `chapters` is the book's count, shipped or not */
  shipped: number[];
}

export interface BuiltLxxBook {
  chapters: BuiltLxxChapter[];
  info: LxxBookInfo;
  /** every distinct lemma of the book, in order of first use */
  lemmas: string[];
  /** the verses of LXX2012 with no Greek verse of the book to stand at, and the Greek references LXX2012_SPLITS sent words to that the book has no verse of */
  unplaced: string[];
  /** the verses of LXX2012 whose words the maps give no Greek verse at all, so that they ship nowhere (LXX2012_NO_GREEK names the known ones) */
  dropped: string[];
  /** the Greek verses of the shipped chapters that no Brenton verse stands at and that have a verse before them with English: the English view draws each as one row with that verse (mw-u2w5klk.286, .307) */
  noEnglish: string[];
  /** the Greek verses of the shipped chapters with no English and no verse before them with English: nothing to join in the English view */
  alone: string[];
  /** the verse numbers of the shipped chapters that Swete's file has with no Greek word and that no Brenton verse stands at: no Greek and no English to draw (mw-u2w5klk.862) */
  empty: string[];
}

/**
 * One book as chapters. It stops, naming the reference, at an annotation row for a word Swete's text lacks and at a word with no row; a word with no
 * transliteration, or a parsing code Lampas cannot put in words, stops it too.
 */
export function buildLxxBook(src: LxxBookSource, maps: TvtmsMaps, counts?: LampasVerses): BuiltLxxBook {
  const name = NAME_OF.get(src.code);
  if (!name) throw new Error(`${src.code}: no book name for this Swete book in scripts/data/lxxChapter.ts`);
  const here = new Set(src.words.map((w) => w.ref));
  for (const ref of src.annotations.keys()) if (!here.has(ref)) throw new Error(`${src.code}: the annotation file has a row for ${ref}, which Swete's text lacks`);

  const emptyVerses = src.emptyVerses ?? [];
  const english = src.english ? englishByGreekVerse(src.english, maps, src.song) : undefined;
  const usfm = usfmCodeOf(src.code);
  const lemmas = new Set<string>();

  // chapter -> verse -> words, in Swete's order
  const chapters = new Map<number, Map<number, SweteWord[]>>();
  for (const w of src.words) {
    const m = /^[^.]+\.(\d+):(\d+)$/.exec(w.verse);
    if (!m) throw new Error(`${src.code}: ${w.ref} is not a reference like Gen.1:20#13`);
    const chapter = chapters.get(Number(m[1])) ?? new Map<number, SweteWord[]>();
    chapters.set(Number(m[1]), chapter);
    chapter.set(Number(m[2]), [...(chapter.get(Number(m[2])) ?? []), w]);
  }

  // a numbered verse with no word is a verse of a chapter that has words, with none of its own (a chapter of nothing but such verses is not a chapter)
  for (const verse of emptyVerses) {
    const m = /^[^.]+\.(\d+):(\d+)$/.exec(verse);
    if (!m) throw new Error(`${src.code}: ${verse} is not a reference like Gen.1:20`);
    const chapter = chapters.get(Number(m[1]));
    if (chapter && !chapter.has(Number(m[2]))) chapter.set(Number(m[2]), []);
  }

  // A Greek chapter ships when the annotation file has rows for it (lxx:release writes the rows of the shippable chapters only, mw-u2w5klk.265); a chapter with some of its rows only stops the build
  const rowChapters = new Set([...src.annotations.keys()].map((ref) => Number(/^[^.]+\.(\d+):/.exec(ref)![1])));
  const shipped = new Set([...chapters.keys()].filter((n) => rowChapters.has(n)));
  for (const w of src.words) {
    if (shipped.has(Number(/^[^.]+\.(\d+):/.exec(w.ref)![1])) && !src.annotations.has(w.ref)) throw new Error(`${src.code}: ${w.ref} has no row in the annotation file`);
  }
  if (shipped.size === 0) throw new Error(`${src.code}: ${src.words[0]?.ref} has no row in the annotation file`);

  const lampas = lampasCodeOf(src.code);
  const refsOf = new Map<string, VerseRef[]>();
  // which Greek chapters each Lampas chapter's verses are in, over the whole book: a Lampas chapter is opened from the Septuagint only when every one of them is shipped
  const insideGreek = new Map<number, Set<number>>();
  for (const [n, verseMap] of chapters) {
    for (const v of verseMap.keys()) {
      const refs = lampasRefs(src.code, n, v, maps, counts);
      refsOf.set(`${n}:${v}`, refs);
      for (const r of refs) {
        if (r.book !== lampas) continue;
        const set = insideGreek.get(r.chapter) ?? new Set<number>();
        insideGreek.set(r.chapter, set.add(n));
      }
    }
  }
  const ready = (lampasChapter: number): boolean => [...(insideGreek.get(lampasChapter) ?? [])].every((n) => shipped.has(n));

  const built: BuiltLxxChapter[] = [];
  const info: LxxBookInfo = { code: src.code, name, chapters: Math.max(...chapters.keys()), verses: [], fingerprints: [], lang: 'grc', lampasChapters: [], shipped: [...shipped].sort((a, b) => a - b) };
  if (lampas) info.lampas = lampas;

  for (const [n, verseMap] of [...chapters].sort(([a], [b]) => a - b)) {
    if (!shipped.has(n)) continue;
    const parses = new Map<string, string>();
    const verses: Verse[] = [];
    const lampasHere = new Set<number>();
    for (const [v, words] of [...verseMap].sort(([a], [b]) => a - b)) {
      const greekRef = refOf(usfm, n, v);
      const chunk = english ? oneChunk(english.byGreek.get(greekRef) ?? [], words.length) : undefined;
      const g: GreekWord[] = words.map((w) => {
        const row = src.annotations.get(w.ref)!;
        const translit = src.translit.get(w.line);
        if (translit === undefined || translit === '') throw new Error(`${src.code}: ${w.ref} has no transliteration (line ${w.line})`);
        if (!parses.has(row.parsing)) {
          try {
            parses.set(row.parsing, decodeParse(row.parsing));
          } catch {
            throw new Error(`${src.code}: ${w.ref} has the parsing ${JSON.stringify(row.parsing)}, which Lampas cannot put in words`);
          }
        }
        lemmas.add(row.lemma);
        return { t: w.display.normalize('NFC'), tr: translit.normalize('NFC'), s: '', l: row.lemma, p: row.parsing, y: layerKey(row), c: row.confidence, ...(chunk ? { e: 0 } : {}) };
      });
      const refs = refsOf.get(`${n}:${v}`) ?? [];
      refs.forEach((r) => r.book === lampas && ready(r.chapter) && lampasHere.add(r.chapter));
      verses.push({
        n: v,
        ref: refs.length === 0 ? 'none' : refs[0],
        ...(refs.length > 1 ? { refs } : {}),
        g,
        e: chunk ? [chunk] : [],
      });
    }
    const chapter: Chapter = {
      book: name,
      code: src.code,
      chapter: n,
      lang: 'grc',
      translation: 'lxx2012',
      edition: 'swete',
      lex: {},
      parse: Object.fromEntries([...parses].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))),
      verses,
    };
    built.push({ path: `${src.code}/${n}.json`, chapter });
    info.verses[n - 1] = verses.length;
    info.fingerprints[n - 1] = chapterFingerprint(chapter);
    info.lampasChapters[n - 1] = [...lampasHere].sort((a, b) => a - b);
  }
  // a chapter number Swete's text does not have (a gap), and a chapter not shipped (yet), is 0 verses with no fingerprint and no Lampas chapter
  for (let i = 0; i < info.chapters; i++) {
    info.verses[i] ??= 0;
    info.fingerprints[i] ??= '';
    info.lampasChapters[i] ??= [];
  }
  // unplaced is a Brenton verse whose Greek verse is in no chapter of Swete's book; one in a chapter not shipped (yet) is placed, and its English is woven in when the chapter ships (mw-u2w5klk.273)
  const swete = new Set([...src.words.map((w) => w.verse), ...emptyVerses].map((verse) => { const m = /^[^.]+\.(\d+):(\d+)$/.exec(verse)!; return refOf(usfm, Number(m[1]), Number(m[2])); }));
  const unplaced = english ? unplacedVerses(english.placedAt, swete) : [];
  // words a split sent to a verse the book does not have would be shipped nowhere, so they are named too
  const placed = new Set(english?.placedAt.values());
  for (const ref of english?.byGreek.keys() ?? []) if (!swete.has(ref) && !placed.has(ref)) unplaced.push(`split words to ${ref}`);
  // a Greek verse of a chapter shipped that no Brenton verse stands at (mw-u2w5klk.286): the Greek verse has no English chunk, which the note names
  const shippedVerses = [...swete].filter((ref) => shipped.has(Number(/^[^ ]+ (\d+):/.exec(ref)![1])));
  const without = new Set(english ? versesWithoutEnglish(english.byGreek, shippedVerses) : []);
  // told apart by the chapters as built: a verse with no chunk after a verse with one is a row in the English view with that verse (englishRows)
  const split = noEnglishSplit(built.map((b) => b.chapter), usfm);
  const noEnglish = split.joined.filter((ref) => without.has(ref));
  const alone = split.alone.filter((ref) => without.has(ref));
  const empty = split.empty.filter((ref) => without.has(ref));
  return { chapters: built, info, lemmas: [...lemmas], unplaced, dropped: english?.dropped ?? [], noEnglish, alone, empty };
}

/** The verses Swete's versification numbers that have no word under them in the word file, by book code (lower case): `Gen.31:51`, in the form of a SweteWord's `verse` (mw-u2w5klk.282). */
export function sweteEmptyVerses(versification: string, wordFile: string): Map<string, string[]> {
  const withWords = new Set(sweteTokens(versification, wordFile).words.map((w) => w.verse));
  const out = new Map<string, string[]>();
  for (const line of versification.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const m = /^\d+\t(\S+)$/.exec(line.trim());
    if (!m || withWords.has(m[1])) continue;
    const code = bookOf(m[1]).toLowerCase();
    out.set(code, [...(out.get(code) ?? []), m[1]]);
  }
  return out;
}

/** The books of Swete's file by code (lower case), each with its tokens; the text a run reads is all of it once. */
export function sweteBooks(versification: string, wordFile: string): Map<string, SweteWord[]> {
  const books = new Map<string, SweteWord[]>();
  for (const w of sweteTokens(versification, wordFile).words) {
    const code = bookOf(w.verse).toLowerCase();
    const list = books.get(code);
    if (list) list.push(w);
    else books.set(code, [w]);
  }
  return books;
}
