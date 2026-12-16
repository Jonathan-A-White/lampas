// scripts/xrefs/build.ts — the cross-references a book (mw-fnvjof.17.427; docs/data.md 'Cross-references'; the design: docs/design/cross-references.md).
// Pure over its inputs: CrossReferences.org's tsv/crossreferences_bsb.tsv, OpenBible.info's cross_references.txt and the English of public/data. The
// fetching, the pins and the writing are scripts/xrefs-build.ts's.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CANON } from '../../src/data/canon';
import { foldByRank } from '../../src/kit/peek/fold';
import { atOf, foldForMatch, placesOf, verseEnglish, type At } from './place';
import { XREF_BOOKS, bookIndex, openBibleVerse, parseReference, type Passage } from './refs';

/** A group shows this many passages at most before the fold; the rest are its `more`. */
export const FOLD_LIMIT = 12;

/** A passage as a book's file keeps it: the book's place in CANON, the chapter and the verse, or the first and last verse of a run. */
export type XrefPassage = [book: number, chapter: number, verse: number] | [book: number, chapter: number, from: number, to: number];

/** One phrase of a verse and the passages that bear on it. */
export interface XrefGroup {
  /** the phrase: the verse's own words where it has a place, else the source's; absent when the source gives none */
  p?: string;
  /** where it stands: [run of e[], offset in that run, length in the runs joined by a space]; absent for the verse's one letter */
  at?: At;
  /** the passages, in the source's order */
  r: XrefPassage[];
  /** the places in `r` that stand after the fold, for a group over FOLD_LIMIT */
  more?: number[];
}

/** public/xrefs/<book>.json: chapter, then verse, then the verse's groups in the order their phrases stand (the verse's one letter's first). */
export type XrefBookFile = Record<string, Record<string, XrefGroup[]>>;

/** public/xrefs/index.json */
export interface XrefIndex {
  source: string;
  repo: string;
  tag: string;
  file: string;
  licence: string;
  votes: { source: string; url: string; date: string | null; licence: string };
  /** each book's file, by code in CANON's order: the first 12 hex of the SHA-256 of its bytes */
  books: Record<string, string>;
}

export const XREF_SOURCE = {
  source: 'CrossReferences.org, Berean Standard Bible edition',
  repo: 'https://github.com/CrossReferences-org/bible-cross-references',
  tag: 'v2.3',
  file: 'tsv/crossreferences_bsb.tsv',
  licence: 'CC BY 4.0',
} as const;
export const VOTES_SOURCE = { source: 'OpenBible.info', url: 'https://a.openbible.info/data/cross-references.zip', licence: 'CC BY 4.0' } as const;

/** A verse's English runs, by verse number, of a chapter of public/data; undefined for a chapter Lampas lacks. */
export type ChapterRuns = (code: string, chapter: number) => ReadonlyMap<number, readonly { t: string }[]> | undefined;

/** Reads the English runs of public/data's chapter files, each once. */
export function readChapterRuns(dataDir = 'public/data'): ChapterRuns {
  const cache = new Map<string, Map<number, { t: string }[]> | undefined>();
  return (code, chapter) => {
    const key = `${code}/${chapter}`;
    if (!cache.has(key)) {
      const path = join(dataDir, code, `${chapter}.json`);
      if (!existsSync(path)) cache.set(key, undefined);
      else {
        const file = JSON.parse(readFileSync(path, 'utf8')) as { verses: Array<{ n: number; e?: { t: string }[] }> };
        cache.set(key, new Map(file.verses.map((v) => [v.n, v.e ?? []])));
      }
    }
    return cache.get(key);
  };
}

interface Counts {
  /** phrases found in the verse */
  placed: number;
  /** phrases not found word for word */
  notFound: number;
  /** rows whose phrase is empty */
  empty: number;
}

export interface XrefReport {
  ot: Counts;
  nt: Counts;
  /** rows read */
  rows: number;
  /** references kept, and the passages they make */
  references: number;
  passages: number;
  /** references with a vote at OpenBible.info */
  voted: number;
  /** groups over FOLD_LIMIT */
  folded: number;
  /** references none of whose verses Lampas has, by the verse named */
  droppedReferences: Record<string, number>;
  /** passages whose first or last verse Lampas lacks, kept to the verses it has */
  trimmed: number;
  /** rows on a verse Lampas lacks, by verse */
  droppedRows: Record<string, number>;
  /** rows and references moved from Romans 16:25-27 to 14:24-26 */
  movedRomans: number;
}

const ROM = 44;

/** Romans 16:25-27, the doxology, stands at 14:24-26 in the Byzantine text Lampas reads. */
function moveDoxology(p: Passage): { passage: Passage; moved: boolean } {
  if (p.book === ROM && p.chapter === 16 && p.from >= 25 && p.to <= 27) return { passage: { ...p, chapter: 14, from: p.from - 1, to: p.to - 1 }, moved: true };
  return { passage: p, moved: false };
}

const nameOf = (p: Passage): string => `${XREF_BOOKS[p.book]} ${p.chapter}:${p.from}${p.to !== p.from ? `-${p.to}` : ''}`;

interface Pending {
  phrase: string;
  passages: XrefPassage[];
  votes: number[];
}

export function buildXrefs(input: { tsv: string; votes: ReadonlyMap<string, number>; chapter: ChapterRuns }): { books: Map<string, XrefBookFile>; report: XrefReport } {
  const report: XrefReport = {
    ot: { placed: 0, notFound: 0, empty: 0 },
    nt: { placed: 0, notFound: 0, empty: 0 },
    rows: 0,
    references: 0,
    passages: 0,
    voted: 0,
    folded: 0,
    droppedReferences: {},
    trimmed: 0,
    droppedRows: {},
    movedRomans: 0,
  };
  const count = (into: Record<string, number>, key: string): void => {
    into[key] = (into[key] ?? 0) + 1;
  };

  /** The passage kept to the verses Lampas has, or null when it has none of them. */
  const keep = (p: Passage): Passage | null => {
    const verses = input.chapter(CANON[p.book].code, p.chapter);
    if (!verses) return null;
    let from = p.from;
    let to = p.to;
    while (from <= to && !verses.has(from)) from++;
    while (to >= from && !verses.has(to)) to--;
    if (from > to) return null;
    if (from !== p.from || to !== p.to) report.trimmed++;
    return { ...p, from, to };
  };

  // the rows by verse, in the source's order
  const verses = new Map<string, { book: number; chapter: number; verse: number; groups: Pending[] }>();
  const lines = input.tsv.split('\n');
  if (!/^book\tchapter\tverse\tanchor\treferences\s*$/.test(lines[0] ?? '')) throw new Error(`crossreferences_bsb.tsv: the first line is not 'book chapter verse anchor references'`);
  for (const [i, line] of lines.entries()) {
    if (i === 0 || line.trim() === '') continue;
    const cols = line.replace(/\r$/, '').split('\t');
    if (cols.length !== 5) throw new Error(`crossreferences_bsb.tsv:${i + 1}: ${cols.length} columns, not 5`);
    report.rows++;
    const [bookName, ch, v, phrase, refs] = cols;
    const source: Passage = { book: bookIndex(bookName), chapter: Number(ch), from: Number(v), to: Number(v) };
    const { passage: anchor, moved } = moveDoxology(source);
    if (moved) report.movedRomans++;
    if (!input.chapter(CANON[anchor.book].code, anchor.chapter)?.has(anchor.from)) {
      count(report.droppedRows, nameOf(source));
      continue;
    }
    const group: Pending = { phrase: phrase.trim(), passages: [], votes: [] };
    for (const ref of refs.split('|')) {
      if (ref.trim() === '') continue;
      const parts = parseReference(ref);
      const vote = input.votes.get(`${openBibleVerse(source.book, source.chapter, source.from)}>${openBibleVerse(parts[0].book, parts[0].chapter, parts[0].from)}`);
      const kept: Passage[] = [];
      for (const part of parts) {
        const { passage, moved: movedRef } = moveDoxology(part);
        if (movedRef) report.movedRomans++;
        const k = keep(passage);
        if (k) kept.push(k);
      }
      if (kept.length === 0) {
        count(report.droppedReferences, ref.trim());
        continue;
      }
      report.references++;
      if (vote !== undefined) report.voted++;
      for (const p of kept) {
        group.passages.push(p.from === p.to ? [p.book, p.chapter, p.from] : [p.book, p.chapter, p.from, p.to]);
        group.votes.push(vote ?? Number.NEGATIVE_INFINITY);
      }
    }
    if (group.passages.length === 0) continue;
    report.passages += group.passages.length;
    const key = `${anchor.book}/${anchor.chapter}/${anchor.from}`;
    const entry = verses.get(key) ?? { book: anchor.book, chapter: anchor.chapter, verse: anchor.from, groups: [] };
    entry.groups.push(group);
    verses.set(key, entry);
  }

  const books = new Map<string, XrefBookFile>(CANON.map((b) => [b.code, {}]));
  for (const { book, chapter, verse, groups } of verses.values()) {
    const runs = input.chapter(CANON[book].code, chapter)?.get(verse) ?? [];
    const { text, starts } = verseEnglish(runs);
    const counts = book < 39 ? report.ot : report.nt;
    const seen = new Map<string, number>();
    const made = groups.map((g, order) => {
      const out = {} as XrefGroup;
      let start = -1;
      if (g.phrase === '') counts.empty++;
      else {
        const like = foldForMatch(g.phrase).folded;
        const nth = seen.get(like) ?? 0;
        seen.set(like, nth + 1);
        const places = placesOf(text, g.phrase);
        if (places.length === 0) {
          counts.notFound++;
          out.p = g.phrase;
        } else {
          counts.placed++;
          const place = places[nth] ?? places[0];
          start = place.start;
          out.p = text.slice(start, start + place.length);
          out.at = atOf(starts, start, place.length);
        }
      }
      out.r = g.passages;
      if (g.passages.length > FOLD_LIMIT) {
        report.folded++;
        const { folded } = foldByRank(g.passages.map((_, i) => i), (i) => g.votes[i], FOLD_LIMIT);
        out.more = folded;
      }
      return { out, start, order };
    });
    // the verse's one letter first (no place, in the source's order), then the phrases in the order they stand
    made.sort((a, b) => a.start - b.start || a.order - b.order);
    const file = books.get(CANON[book].code)!;
    const ch = (file[chapter] ??= {});
    ch[verse] = made.map((m) => m.out);
  }
  return { books, report };
}

/** The first 12 hex of the SHA-256 of a file's bytes: index.json keeps it, and the app asks for the file by it. */
export const fingerprintOf = (body: string): string => createHash('sha256').update(body).digest('hex').slice(0, 12);

/** The 67 files, path under public/xrefs to its text: a book's file and index.json, the same bytes for the same input. */
export function xrefFiles(books: ReadonlyMap<string, XrefBookFile>, votesDate: string | null): Map<string, string> {
  const files = new Map<string, string>();
  const prints: Record<string, string> = {};
  for (const b of CANON) {
    const body = JSON.stringify(books.get(b.code) ?? {});
    files.set(`${b.code}.json`, body);
    prints[b.code] = fingerprintOf(body);
  }
  const index: XrefIndex = { ...XREF_SOURCE, votes: { ...VOTES_SOURCE, date: votesDate }, books: prints };
  files.set('index.json', `${JSON.stringify(index, null, 1)}\n`);
  return files;
}
