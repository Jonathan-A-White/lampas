// The headings' changes (mw-fnvjof.17.382). The section headings of the Old Testament are the Berean Standard Bible tables' (column 13, bereanTable.ts); we started from them and
// every change we make to one is a row of data/headings/changes.tsv, with its why, so the stock headings stay the BSB's and each tweak is in one place, readable, and shareable.
// The build applies the file after it reads the table (data-build-ot.ts) and stops, naming the row, when a row's `from` is no longer the stock heading (the source moved under it).
import { readFileSync } from 'node:fs';
import type { TableVerse } from './bereanTable';

export const HEADING_CHANGES_FILE = 'data/headings/changes.tsv';
export const HEADING_CHANGE_KINDS = ['move', 'rename', 'add', 'remove'] as const;
export type HeadingChangeKind = (typeof HEADING_CHANGE_KINDS)[number];

/**
 * One change. `ref` is the verse the stock heading stands before ('Isaiah 4:1'; for an add, the verse the new heading goes before); `from` is the stock heading's text ('' for an add);
 * `to` is the new place for a move ('Isaiah 4:2', the same chapter), the new text for a rename or an add, and '' for a remove; `why` is a sentence, never empty.
 */
export interface HeadingChange {
  ref: string;
  change: HeadingChangeKind;
  from: string;
  to: string;
  why: string;
}

const REF = /^(.+) (\d+):(\d+)$/;
const COLUMNS = ['ref', 'change', 'from', 'to', 'why'] as const;

/** The rows of a changes file: lines that begin with '#' and blank lines are left, the first other line is the header. `books` names the books the build serves; a row for another book stops it. */
export function parseHeadingChanges(text: string, options: { books?: readonly string[] } = {}): HeadingChange[] {
  const rows: HeadingChange[] = [];
  let header = true;
  for (const raw of text.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    if (raw.trim() === '' || raw.startsWith('#')) continue;
    const f = raw.split('\t').map((s) => s.trim());
    if (header) {
      if (f.join('\t') !== COLUMNS.join('\t')) throw new Error(`Heading changes: the header is ${JSON.stringify(f.join('\t'))}, not ${COLUMNS.join(' ')}`);
      header = false;
      continue;
    }
    if (f.length !== COLUMNS.length) throw new Error(`Heading changes: ${JSON.stringify(f[0])} has ${f.length} columns, not ${COLUMNS.length}`);
    const [ref, change, from, to, why] = f;
    const m = REF.exec(ref);
    if (!m) throw new Error(`Heading changes: ${JSON.stringify(ref)} is not a reference like 'Isaiah 4:1'`);
    if (!(HEADING_CHANGE_KINDS as readonly string[]).includes(change)) throw new Error(`Heading changes: ${ref} has the change ${JSON.stringify(change)}, not one of ${HEADING_CHANGE_KINDS.join(', ')}`);
    if (why === '') throw new Error(`Heading changes: ${ref} has no why; every change says why`);
    if (options.books && !options.books.includes(m[1])) throw new Error(`Heading changes: ${ref} is in ${m[1]}, which this build does not serve`);
    if (change === 'move') {
      const t = REF.exec(to);
      if (!t || t[1] !== m[1] || t[2] !== m[2]) throw new Error(`Heading changes: ${ref} moves to ${JSON.stringify(to)}, which is not a verse of the same chapter`);
    }
    if ((change === 'add') !== (from === '')) throw new Error(`Heading changes: ${ref} (${change}) ${change === 'add' ? 'adds a heading, so its from is empty' : 'needs the stock heading as its from'}`);
    if (change === 'remove' ? to !== '' : to === '') throw new Error(`Heading changes: ${ref} (${change}) ${change === 'remove' ? 'removes a heading, so its to is empty' : 'has no to'}`);
    rows.push({ ref, change: change as HeadingChangeKind, from, to, why });
  }
  return rows;
}

/** The file on disk, read against the books the build serves. */
export const loadHeadingChanges = (books: readonly string[], file = HEADING_CHANGES_FILE): HeadingChange[] => parseHeadingChanges(readFileSync(file, 'utf8'), { books });

/** Applies the rows that name this chapter to its verses' headings, in file order; a row whose `from` is not the stock heading at its place, or whose new place already has a heading, stops the build, naming it. */
export function applyHeadingChanges(rows: readonly HeadingChange[], book: string, chapter: number, verses: TableVerse[]): void {
  for (const row of rows) {
    const m = REF.exec(row.ref)!;
    if (m[1] !== book || Number(m[2]) !== chapter) continue;
    const at = (n: number): TableVerse => {
      const found = verses.find((v) => v.n === n);
      if (!found) throw new Error(`Heading changes: ${row.ref} (${row.change}): ${book} ${chapter}:${n} is not in the table`);
      return found;
    };
    const here = at(Number(m[3]));
    if (row.change !== 'add' && here.heading !== row.from) {
      throw new Error(`Heading changes: ${row.ref} (${row.change}) expects the stock heading ${JSON.stringify(row.from)} and the table has ${JSON.stringify(here.heading)}; the source changed under this row, so review it`);
    }
    if (row.change === 'add' && here.heading !== '') throw new Error(`Heading changes: ${row.ref} (add) finds the heading ${JSON.stringify(here.heading)} already there`);
    if (row.change === 'move') {
      const target = at(Number(REF.exec(row.to)![3]));
      if (target.heading !== '') throw new Error(`Heading changes: ${row.ref} (move) goes to ${row.to}, which already has the heading ${JSON.stringify(target.heading)}`);
      target.heading = here.heading;
      here.heading = '';
    } else {
      here.heading = row.change === 'remove' ? '' : row.to;
    }
  }
}
