// src/xrefs/letters.ts — where each letter of cross-references stands in a verse (mw-fnvjof.17.429; docs/design/cross-references.md 'The letters in the text', 'A verse, or a phrase'). Pure: from a
// verse, its groups (src/xrefs/load.ts XrefGroup) and the view, each letter's name, the groups it opens, its accessible name, its place and the words its phrase covers (the wash a tap paints).
// English and the Weave: before the phrase's first word, in its run of the verse's English (`e[]`), the run cut in two where the phrase begins inside it (cutChunk). Greek and Hebrew: before the first
// word, in that text's order, under the runs the phrase covers. The groups with no place (the source gave no phrase, or the English words it otherwise) share one letter straight after the verse
// number; standing first, it is the a. A Septuagint chapter has that one letter alone, a verse, with the groups of the Lampas verses it answers (`ref`, `refs`).
import type { EnglishChunk, Verse, VerseRef } from '../data/chapter';
import type { XrefBookFile, XrefGroup } from './load';

/** The text the letters stand in: the English, the Weave (placed as the English is) or the chapter's own Greek or Hebrew ('greek', as ReaderView names it). */
export type XrefView = 'english' | 'weave' | 'greek';

/** Where a letter stands: after the verse number; before a run of the English, `offset` characters into it (0: before the run, else the run is cut there); before a Greek or Hebrew word. */
export type XrefPlace = { kind: 'number' } | { kind: 'chunk'; chunk: number; offset: number } | { kind: 'word'; word: number };

/** What a letter's phrase covers: in the English, each run with the characters of it in the phrase; in the Greek or Hebrew, the words under it; null for the verse's one letter. */
export type XrefWash = { chunks: Array<{ chunk: number; from: number; to: number }> } | { words: number[] } | null;

export interface XrefLetterAt {
  /** 'a', 'b', …: in the order the letters stand in the English, the one letter first */
  letter: string;
  /** the places in the verse's groups this letter opens: one, or every group of the one letter */
  groups: number[];
  /** what a screen reader says: 'Cross-references: sang responsively, 5 passages' */
  label: string;
  at: XrefPlace;
  wash: XrefWash;
}

/** A verse's groups in a book's file; none where the file has none. */
export function groupsOf(file: XrefBookFile | null | undefined, chapter: number, verse: number): XrefGroup[] {
  return file?.[String(chapter)]?.[String(verse)] ?? [];
}

/** The Lampas verses a Septuagint verse answers: `refs`, or its `ref`, and a folded row's last verse (`through`); none for 'none'. */
export function answeredVerses(verse: Pick<Verse, 'ref' | 'refs' | 'through'>): VerseRef[] {
  const own = verse.refs ?? (verse.ref && verse.ref !== 'none' ? [verse.ref] : []);
  const folded = verse.through?.ref && verse.through.ref !== 'none' ? [verse.through.ref] : [];
  const seen = new Set<string>();
  return [...own, ...folded].filter((r) => {
    const key = `${r.book}.${r.chapter}.${r.verse}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** The groups of a Septuagint verse: those of each Lampas verse it answers, in order, from that book's file (`fileOf`, undefined while it is not at hand). */
export function septuagintGroups(verse: Pick<Verse, 'ref' | 'refs' | 'through'>, fileOf: (book: string) => XrefBookFile | null | undefined): XrefGroup[] {
  return answeredVerses(verse).flatMap((r) => groupsOf(fileOf(r.book), r.chapter, r.verse));
}

/** A run of the English cut in two at `offset`, both parts the run's (its Greek or Hebrew words, its other marks), the words supplied in each counted afresh; null where `offset` is not the start of a
 * word inside it. */
export function cutChunk(chunk: EnglishChunk, offset: number): [EnglishChunk, EnglishChunk] | null {
  const { t } = chunk;
  if (offset <= 0 || offset >= t.length || !/\s/.test(t[offset - 1]) || /\s/.test(t[offset])) return null;
  const head = t.slice(0, offset).trimEnd();
  const tail = t.slice(offset);
  if (head === '') return null;
  const before = head.split(/\s+/).filter(Boolean).length;
  const supplied = (keep: (i: number) => boolean, shift: number): Pick<EnglishChunk, 's'> => {
    if (chunk.s === undefined) return {};
    if (!Array.isArray(chunk.s)) return { s: chunk.s };
    const s = chunk.s.filter(keep).map((i) => i - shift);
    return s.length ? { s } : {};
  };
  const rest: EnglishChunk = { ...chunk };
  delete rest.s;
  return [
    { ...rest, t: head, ...supplied((i) => i < before, 0) },
    { ...rest, t: tail, ...supplied((i) => i >= before, before) },
  ];
}

/** Where a group's phrase is in the verse's English: its start, the runs it covers and how much of each; null where the place is not in the verse as drawn. */
function spanOf(verse: Verse, at: XrefGroup['at']): { run: number; offset: number; chunks: Array<{ chunk: number; from: number; to: number }> } | null {
  if (!at) return null;
  const [run, offset, length] = at;
  const runs = verse.e;
  if (run < 0 || run >= runs.length || offset < 0 || offset >= runs[run].t.length || length <= 0) return null;
  const starts: number[] = [];
  let next = 0;
  for (const r of runs) {
    starts.push(next);
    next += r.t.length + 1;
  }
  const start = starts[run] + offset;
  const end = start + length;
  const chunks: Array<{ chunk: number; from: number; to: number }> = [];
  runs.forEach((r, k) => {
    const from = Math.max(0, start - starts[k]);
    const to = Math.min(r.t.length, end - starts[k]);
    if (to > from) chunks.push({ chunk: k, from, to });
  });
  return chunks.length ? { run, offset, chunks } : null;
}

const NAMES = 'abcdefghijklmnopqrstuvwxyz';
const nameAt = (i: number): string => NAMES[i % NAMES.length].repeat(Math.floor(i / NAMES.length) + 1);
const passages = (n: number): string => `${n} ${n === 1 ? 'passage' : 'passages'}`;

/** The letters of a verse in the view: the one letter of the groups with no place first, if any, then a letter a group with a place, in the groups' order. `septuagint`: every group under the one letter. */
export function lettersOf(verse: Verse, groups: readonly XrefGroup[], view: XrefView, options: { septuagint?: boolean } = {}): XrefLetterAt[] {
  const placed: Array<{ group: number; at: XrefPlace; wash: XrefWash }> = [];
  const loose: number[] = [];
  groups.forEach((group, i) => {
    const span = options.septuagint ? null : spanOf(verse, group.at);
    if (!span) return void loose.push(i);
    if (view !== 'greek') {
      placed.push({ group: i, at: { kind: 'chunk', chunk: span.run, offset: span.offset }, wash: { chunks: span.chunks } });
      return;
    }
    const words = [...new Set(span.chunks.flatMap(({ chunk }) => verse.e[chunk].g))].filter((w) => w >= 0 && w < verse.g.length).sort((a, b) => a - b);
    if (!words.length) return void loose.push(i);
    placed.push({ group: i, at: { kind: 'word', word: words[0] }, wash: { words } });
  });
  const out: XrefLetterAt[] = [];
  if (loose.length) {
    const phrases = loose.map((i) => groups[i].p).filter((p): p is string => !!p);
    const count = loose.reduce((sum, i) => sum + groups[i].r.length, 0);
    out.push({ letter: nameAt(0), groups: loose, label: `Cross-references: ${phrases.length ? phrases.join('; ') : `verse ${verse.n}`}, ${passages(count)}`, at: { kind: 'number' }, wash: null });
  }
  for (const { group, at, wash } of placed) {
    const { p, r } = groups[group];
    out.push({ letter: nameAt(out.length), groups: [group], label: `Cross-references: ${p ?? `verse ${verse.n}`}, ${passages(r.length)}`, at, wash });
  }
  return out;
}

/** The letter each of a verse's `count` groups stands under: names[i] is group i's (the groups of the verse's one letter share it); the list's sheet heads each group with it. */
export function letterNames(letters: readonly XrefLetterAt[], count: number): string[] {
  const names = Array.from({ length: count }, () => '');
  for (const l of letters) for (const g of l.groups) names[g] = l.letter;
  return names;
}
