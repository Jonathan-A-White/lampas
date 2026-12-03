// scripts/data/bereanTable.ts — the reader of the Majority Standard Bible and Berean Standard Bible word tables (msb_nt_tables.tsv, bsb_tables.tsv),
// shared by the New Testament build (scripts/data-build.ts) and the Old Testament build (scripts/data-build-ot.ts). Both tables are tab separated,
// one row per source word, the same columns; a row carries the word, its parsing and Strong's number, and the English words aligned to it.
// The table is read line by line (readLines): the Old Testament's is 85 MB and is never held whole.
import { createReadStream } from 'node:fs';
import { createInterface } from 'node:readline';

/** Where each cell of a row is. The same in both tables; the Strong's number and the parsing differ (the NT build reads columns 8 and 11, the OT build 8, 9 and 10). */
export const COLUMNS = {
  sourceSort: 1, // 'Greek Sort' in the NT table; the OT table's 'Heb Sort' is column 0
  hebSort: 0,
  englishSort: 2,
  group: 3,
  language: 4,
  text: 6,
  translit: 7,
  parse: 8,
  parseLong: 9,
  strongsHeb: 10,
  strongsGrk: 11,
  verseId: 12,
  heading: 13,
  paragraph: 15,
  begQ: 17,
  english: 18,
  pnc: 19,
  endQ: 20,
  footnotes: 21, // the MSB's footnote on this word (HTML: <i>…</i>); the Old Testament build does not read it
  endText: 22,
} as const;

/** One word of the source text with the English aligned to it, as a row has it (the NT build and the OT build each fill `strongs` their way). */
export interface TableWord {
  sourceSort: number;
  englishSort: number;
  /** the word as the table has it, NFC */
  text: string;
  translit: string;
  parse: string;
  strongs: string; // 'G686' or 'H7225', or '' when the table lost it
  english: string;
  begQ: string;
  tail: string; // pnc + endQ + endText
  par: string; // the table's paragraph markup on this word, '' when none
  note: string; // the table's footnote on this word as the cell has it (HTML), '' when none
  /** a '. . .' word whose English the table put in the chunk AFTER it (a build's pairing fix sets it; the chunk writer then never joins it to the chunk before) */
  waits?: boolean;
}

export interface TableVerse {
  book: string;
  chapter: number;
  n: number;
  words: TableWord[];
  heading: string; // the section heading that comes before this verse, '' when none
}

// ---------------------------------------------------------------- heading changes (mw-fnvjof.17.382)

/** The ways data/headings/changes.tsv may change a heading. */
export const HEADING_CHANGES = ['move', 'rename', 'add', 'remove'] as const;
export const HEADING_CHANGES_FILE = 'data/headings/changes.tsv';
const HEADING_CHANGES_HEADER = 'ref\tchange\tfrom\tto\twhy';

/** One row of data/headings/changes.tsv: a change to a stock heading, with its why. `where` is 'file line N', for the message of a row that fails. */
export interface HeadingChange {
  /** the verse the stock heading stands before: 'Isaiah 4:1' */
  ref: string;
  change: (typeof HEADING_CHANGES)[number];
  /** the stock heading at `ref`, word for word; '' for an add */
  from: string;
  /** move: the verse it goes before ('Isaiah 4:2'); rename and add: the new heading; remove: '' */
  to: string;
  why: string;
  where: string;
}

const REFERENCE = /^(.+) (\d+):(\d+)$/;

/** The rows of the heading changes file. A line that starts with # and a blank line are skipped; the first other line is the header; a row that is not whole is an error naming its line. */
export function parseHeadingChanges(text: string, source = HEADING_CHANGES_FILE): HeadingChange[] {
  const out: HeadingChange[] = [];
  let header = true;
  text.split(/\r?\n/).forEach((line, i) => {
    if (line.trim() === '' || line.startsWith('#')) return;
    const where = `${source} line ${i + 1}`;
    if (header) {
      if (line !== HEADING_CHANGES_HEADER) throw new Error(`${where}: the header is ${JSON.stringify(line)}, not ${JSON.stringify(HEADING_CHANGES_HEADER)}`);
      header = false;
      return;
    }
    const f = line.split('\t');
    if (f.length !== 5) throw new Error(`${where}: a row has 5 columns (ref, change, from, to, why), this has ${f.length}`);
    const [ref, change, from, to, why] = f.map((c) => c.trim());
    if (!REFERENCE.test(ref)) throw new Error(`${where}: ${JSON.stringify(ref)} is not a reference like 'Isaiah 4:1'`);
    if (!(HEADING_CHANGES as readonly string[]).includes(change)) throw new Error(`${where}: the change ${JSON.stringify(change)} is none of ${HEADING_CHANGES.join(', ')}`);
    if (why === '') throw new Error(`${where}: a row needs its why`);
    out.push({ ref, change: change as HeadingChange['change'], from: from.normalize('NFC'), to: change === 'move' ? to : to.normalize('NFC'), why, where });
  });
  if (header) throw new Error(`${source}: no header row (${JSON.stringify(HEADING_CHANGES_HEADER)})`);
  return out;
}

/**
 * Applies the rows of one chapter to its verses' headings (the table's own, as read) and returns how many it applied; a row of another book or chapter is left alone.
 * A row whose `from` is not the stock heading at its verse stops the build, naming the row: the source changed under it, and the row's why may no longer hold.
 */
export function applyHeadingChanges(changes: readonly HeadingChange[], book: string, chapter: number, verses: TableVerse[]): number {
  let applied = 0;
  for (const row of changes) {
    const at = REFERENCE.exec(row.ref)!;
    if (at[1] !== book || Number(at[2]) !== chapter) continue;
    const verse = verses.find((v) => v.n === Number(at[3]));
    if (!verse) throw new Error(`${row.where}: ${row.ref} is not a verse of the table`);
    if (row.change === 'add') {
      if (verse.heading !== '') throw new Error(`${row.where}: ${row.ref} is an add, and the table already has the heading ${JSON.stringify(verse.heading)} there`);
    } else if (verse.heading !== row.from) {
      throw new Error(`${row.where}: ${row.ref} ${row.change} expects the heading ${JSON.stringify(row.from)}, and the table has ${JSON.stringify(verse.heading)}`);
    }
    if (row.change === 'move') {
      const target = REFERENCE.exec(row.to);
      if (!target || target[1] !== book || Number(target[2]) !== chapter) throw new Error(`${row.where}: a move stays in its chapter; ${JSON.stringify(row.to)} is not a verse of ${book} ${chapter}`);
      const into = verses.find((v) => v.n === Number(target[3]));
      if (!into) throw new Error(`${row.where}: ${row.to} is not a verse of the table`);
      if (into.heading !== '') throw new Error(`${row.where}: ${row.to} already has the heading ${JSON.stringify(into.heading)}`);
      into.heading = verse.heading;
      verse.heading = '';
    } else {
      verse.heading = row.change === 'remove' ? '' : row.to;
    }
    applied++;
  }
  return applied;
}

/** The rows of one verse group: the table puts the words of a verse under one group number. */
export interface TableGroup {
  id: string;
  ref: string;
  heading: string;
  rows: string[][];
}

/** Stops the build when a column is not named as it was when the build was written: the column, the name expected and the name found. */
export function checkHeader(header: readonly string[], expected: Readonly<Record<number, string>>, table: string): void {
  for (const [col, name] of Object.entries(expected)) {
    if (header[Number(col)] !== name) throw new Error(`${table}: column ${col} should be ${JSON.stringify(name)}, is ${JSON.stringify(header[Number(col)])}`);
  }
}

/** The lines of a file, one at a time, without the byte-order mark and the line ending. The file is never held whole. */
export async function* readLines(path: string): AsyncGenerator<string> {
  const lines = createInterface({ input: createReadStream(path, { encoding: 'utf8' }), crlfDelay: Infinity });
  let first = true;
  for await (const line of lines) {
    yield first ? line.replace(/^\uFEFF/, '') : line;
    first = false;
  }
}

// In the table's English [square brackets] mark words supplied for the English, and {curly braces} words moved
// here from another place; the marks come off, and the chunk's `s` keeps which of its words were in [square brackets].
// A <span class="reftext"> is the number of a verse in the middle of a group (a Psalm's title is part of verse 1: the 1 stands before the verse's own first word): it is not text.
const stripTags = (s: string): string => s.replace(/<span class=\|reftext\|>.*?<\/span>/g, '').replace(/<[^>]*>/g, '');
export const spaced = (s: string): string => stripTags(s).replace(/[[\]{}]/g, '');
// While a chunk is put together its supplied words stay marked, by two private-use characters in place of [ and ].
const OPEN = '';
const CLOSE = '';
export const marked = (s: string): string => stripTags(s).replace(/\[/g, OPEN).replace(/\]/g, CLOSE).replace(/[{}]/g, '');
export const unmarked = (s: string): string => s.replace(/[]/g, '');
// A verse starts a paragraph when the table puts a paragraph tag that opens one (prose, or the first line of an
// indented block) on its first word. The indented lines inside a poetry block (indent1, indent2) do not.
export const PARAGRAPH_OPENER = /^<p class=\|(?:reg|red|(?:indent|tab|list)1stline(?:red)?)\|>/;
// A poetry line starts on the word whose paragraph tag is an indent one: `indent1stline` opens a block (a stanza), `indent1` and `indent2` are the lines inside it (the second set deeper), and the red
// forms (`indent1stlinered`, `indentred1`, `indentred2`) are the same lines in the words of Jesus. A tab, a list, a selah and the prose tags are not poetry. docs/data.md 'Poetry lines'.
const POETRY_TAG = /^\s*<p class=\|indent(?:red)?(1stline|1|2)(?:red)?\|>/;
export interface PoetryMark {
  /** how deep the line stands: 1, or 2 for the deeper lines */
  indent: 1 | 2;
  /** true when the tag opens a block (`indent1stline`): the stanza breaks here */
  stanza: boolean;
}
/** The poetry line a paragraph tag starts, or undefined when the tag is not an indent one. */
export function poetryOfPar(par: string): PoetryMark | undefined {
  const found = POETRY_TAG.exec(par);
  if (!found) return undefined;
  return { indent: found[1] === '2' ? 2 : 1, stanza: found[1] === '1stline' };
}
/** A heading cell as text: the tags off (a paragraph tag or a line break is a space: 'Your Word Is a Lamp' and the letter after it are two words), a numeric character reference (the Hebrew letter that heads a section of Psalm 119) written out. */
export const headingOf = (cell: string): string =>
  stripTags(cell.replace(/<(?:p|br)\b[^>]*>/gi, ' '))
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/\s+/g, ' ')
    .trim()
    .normalize('NFC');
export const tidy = (s: string): string => spaced(s).replace(/\s+/g, ' ').replace(/\(\s+/g, '(').replace(/\s+\)/g, ')').trim();

/**
 * The positions, among the white-space separated words of a chunk's English, of the words the table put in [brackets].
 * `text` is the chunk with OPEN and CLOSE where the brackets were. A word counts as supplied when it has a letter or digit
 * and every one of them is inside the brackets; punctuation alone is never supplied.
 */
export function suppliedWords(text: string): number[] {
  const out: number[] = [];
  let inside = false;
  let index = 0;
  for (const token of text.split(/\s+/)) {
    let inner = 0;
    let outer = 0;
    for (const ch of token) {
      if (ch === OPEN) inside = true;
      else if (ch === CLOSE) inside = false;
      else if (/[\p{L}\p{N}]/u.test(ch)) {
        if (inside) inner++;
        else outer++;
      }
    }
    if (unmarked(token) === '') continue;
    if (inner > 0 && outer === 0) out.push(index);
    index++;
  }
  return out;
}

/** Takes one row into its verse group: the reference (on one row of the group), the first heading, and the rows that have a word. */
export function addRow(group: TableGroup, f: readonly string[]): void {
  if (f[COLUMNS.verseId]) {
    if (group.ref) throw new Error(`Table: verse group ${group.id} has two references`);
    group.ref = f[COLUMNS.verseId];
  }
  if (f[COLUMNS.heading] && !group.heading) group.heading = headingOf(f[COLUMNS.heading]);
  if (f[COLUMNS.text]) group.rows.push([...f]);
}

/** 'Genesis 1:1' -> its book name, chapter and verse. */
export function splitReference(group: TableGroup): { book: string; chapter: number; n: number } {
  const m = /^(.+) (\d+):(\d+)$/.exec(group.ref);
  if (!m) throw new Error(`Table: verse group ${group.id} has no usable reference (${JSON.stringify(group.ref)})`);
  return { book: m[1], chapter: Number(m[2]), n: Number(m[3]) };
}

/** The English side of a row as a TableWord field set; `strongs`, `translit` and `text` are the caller's, as the two tables differ in them. */
export function wordOf(f: readonly string[], sourceSort: number, fields: Pick<TableWord, 'text' | 'translit' | 'strongs'>): TableWord {
  return {
    sourceSort,
    englishSort: Number(f[COLUMNS.englishSort]),
    text: fields.text,
    translit: fields.translit,
    parse: f[COLUMNS.parse],
    strongs: fields.strongs,
    english: f[COLUMNS.english],
    begQ: f[COLUMNS.begQ],
    tail: f[COLUMNS.pnc] + f[COLUMNS.endQ] + f[COLUMNS.endText],
    par: f[COLUMNS.paragraph],
    note: f[COLUMNS.footnotes] ?? '',
  };
}
