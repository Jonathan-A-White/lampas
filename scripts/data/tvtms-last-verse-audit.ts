// scripts/data/tvtms-last-verse-audit.ts — npx tsx scripts/data/tvtms-last-verse-audit.ts [--raw <dir>] [--out <file>] (story mw-u2w5klk.547; docs/lxx-tvtms-last-verse-audit.md)
// The Joel and Hosea fault (mw-u2w5klk.518) was a section of STEPBible's TVTMS whose Greek column numbers a chapter as the Hebrew (Rahlfs) does, where Swete's Greek follows another column: a Greek verse
// then maps to a Lampas verse that exists but is the wrong one, which the sweep for Greek verses with no Lampas verse (mw-u2w5klk.529) cannot see. A section tells its Greek column's last verse of a chapter
// in a `TEST: If...` line (`Jol.3:5=Last`); Swete's own last verse of that chapter is in 00-Swete_versification.csv. This lists each section where the two differ, one row to a chapter, in the file's order, and
// writes docs/lxx-tvtms-last-verse-audit.md. It only lists: no mapping is changed here, and no section is read against Brenton (each book found is a story of its own). A second run on the same files writes the same bytes.
// The raw downloads are the build's (data/raw/lxx, git-ignored, fetched when absent); no paid API is called.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { SWETE, SWETE_VERSIFICATION, fetchPinned, pinnedPath } from '../lxx/sources';
import { ensureTvtms } from './tvtms';

export const AUDIT_DOC = join('docs', 'lxx-tvtms-last-verse-audit.md');

/** TVTMS's book codes that Swete's file writes otherwise (Greek Esther is `Esg` in the table, Greek Ezra `2Es`, the Letter of Jeremiah `LJe`). Any other code is the same in both. */
export const SWETE_BOOK: Readonly<Record<string, string>> = { Jol: 'Joe', Ezk: 'Eze', Nam: 'Nah', Sng: 'Sol', Esg: 'Est', '2Es': 'Ezr', LJe: 'Epj' };

export interface AuditRow {
  /** the book as the table codes it (Jol) */
  book: string;
  chapter: number;
  /** the Greek column's last verse as the test writes it (`27`, or `3.6` for a verse part) */
  greekLast: string;
  /** Swete's last verse of the chapter */
  sweteLast: number;
  /** the section's name in the table (`Joe.2:28--3:21`) */
  section: string;
  /** the section's line in the table's file, from 1 */
  line: number;
}

export interface Audit {
  rows: AuditRow[];
  /** the sections with a `TEST: If...` line */
  sections: number;
  /** of them, the sections with a row */
  listed: number;
  /** of them, the sections with no row: `compared` had a Greek last-verse test Swete's chapter answered, and all agreed; `nothing` had none to compare (no Greek column, no `=Last` test in it, or a chapter or book Swete's file lacks) */
  matching: number;
  compared: number;
  nothing: number;
}

/** Swete's last verse of each chapter, keyed `<code> <chapter>` (`Joe 3`): the greatest verse number the versification file gives it. */
export function sweteLastVerses(csv: string): Map<string, number> {
  const last = new Map<string, number>();
  for (const line of csv.split(/\r?\n/)) {
    const m = /^\s*\d+\t(\S+?)\.(\d+):(\d+)/.exec(line);
    if (!m) continue;
    const key = `${m[1]} ${Number(m[2])}`;
    last.set(key, Math.max(last.get(key) ?? 0, Number(m[3])));
  }
  return last;
}

interface Section {
  name: string;
  line: number;
  header: string[];
  /** the cells of each TEST line, after its label */
  tests: string[][];
  /** a `TEST: If...` line is there (a `TEST: & if...` alone does not make a section counted) */
  hasIf: boolean;
}

const cleanName = (name: string | undefined): string => (name ?? '').replace(/\*/g, '').trim();

/** The condensed data's sections with their column names and TEST lines; a line starting `#` is a comment, so is `#TEST: If...`. The Psalms' header comes on a `BIBLES` line after the tests, so a section's columns are read at its end. */
function sectionsOf(text: string): Section[] {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/);
  const start = lines.findIndex((l) => l.startsWith('#DataStart(Condensed)'));
  const end = lines.findIndex((l) => l.startsWith('#DataEnd(Condensed)'));
  if (start < 0 || end < start) throw new Error('TVTMS: no #DataStart(Condensed) .. #DataEnd(Condensed) in the file');
  const sections: Section[] = [];
  let current: Section | undefined;
  for (let at = start + 1; at < end; at++) {
    const cells = lines[at].split('\t');
    const first = cells[0].trim();
    if (first.startsWith('$')) {
      const header = cells.slice(1).map(cleanName);
      current = { name: first.slice(1).trim(), line: at + 1, header: header.every((h) => h === '') ? [] : header, tests: [], hasIf: false };
      sections.push(current);
    } else if (current && first === 'BIBLES') {
      current.header = cells.slice(1).map(cleanName);
    } else if (current && /^TEST:/i.test(first)) {
      if (/^TEST:\s*if/i.test(first)) current.hasIf = true;
      current.tests.push(cells.slice(1).map((c) => c.trim()));
    }
  }
  return sections;
}

/** The index of the section's Greek column among its cells: the one named `Greek`, else the first named `Greek ...` (`Greek (NETS)`); -1 when it has none. */
const greekColumn = (header: readonly string[]): number => {
  const exact = header.indexOf('Greek');
  return exact >= 0 ? exact : header.findIndex((h) => /^Greek\b/.test(h));
};

const LAST = /^([A-Za-z0-9]+)\.(\d+):(\d+)(?:\.(\d+))?=Last$/i;

/** Lists each section with a `TEST: If...` line whose Greek column's last verse of a chapter (`Jol.3:5=Last`) is not Swete's last verse of that chapter (a verse part `3.6` counts as its verse 3). */
export function auditLastVerses(tvtms: string, sweteVersification: string): Audit {
  const swete = sweteLastVerses(sweteVersification);
  const audit: Audit = { rows: [], sections: 0, listed: 0, matching: 0, compared: 0, nothing: 0 };
  for (const section of sectionsOf(tvtms)) {
    if (!section.hasIf) continue;
    audit.sections++;
    const col = greekColumn(section.header);
    const seen = new Set<string>();
    let compared = 0;
    let listed = 0;
    for (const test of col < 0 ? [] : section.tests) {
      const m = LAST.exec(test[col] ?? '');
      if (!m || seen.has(`${m[1]} ${m[2]} ${m[3]}.${m[4]}`)) continue;
      seen.add(`${m[1]} ${m[2]} ${m[3]}.${m[4]}`);
      const sweteLast = swete.get(`${SWETE_BOOK[m[1]] ?? m[1]} ${Number(m[2])}`);
      if (sweteLast === undefined) continue;
      compared++;
      if (sweteLast === Number(m[3])) continue;
      listed++;
      audit.rows.push({ book: m[1], chapter: Number(m[2]), greekLast: m[4] === undefined ? m[3] : `${m[3]}.${m[4]}`, sweteLast, section: section.name, line: section.line });
    }
    if (listed > 0) {
      audit.listed++;
      const mine = audit.rows.slice(-listed).sort((a, b) => a.chapter - b.chapter);
      audit.rows.splice(audit.rows.length - listed, listed, ...mine);
    } else {
      audit.matching++;
      if (compared > 0) audit.compared++;
      else audit.nothing++;
    }
  }
  return audit;
}

/** Each book with a row: its chapters (in the file's order, each once) and its row count, by the table's code, in the order the rows first name them. */
export function booksOf(rows: readonly AuditRow[]): Array<{ book: string; chapters: number[]; rows: number }> {
  const books = new Map<string, { book: string; chapters: number[]; rows: number }>();
  for (const r of rows) {
    const b = books.get(r.book) ?? { book: r.book, chapters: [], rows: 0 };
    if (!b.chapters.includes(r.chapter)) b.chapters.push(r.chapter);
    b.rows++;
    books.set(r.book, b);
  }
  return [...books.values()];
}

/** The listing as the doc writes it. */
export function renderAudit(audit: Audit): string {
  const books = booksOf(audit.rows);
  const out: string[] = [
    '# The TVTMS sections whose Greek last verse is not Swete\'s',
    '',
    'GENERATED by `npx tsx scripts/data/tvtms-last-verse-audit.ts` (mw-u2w5klk.547); do not edit by hand. A section of STEPBible\'s TVTMS tells its Greek column\'s last verse of a chapter in a `TEST: If...` line',
    '(`Jol.3:5=Last`); Swete\'s last verse of that chapter is the greatest verse number `00-Swete_versification.csv` gives it. Each row is a section where the two differ. Joel and Hosea (mw-u2w5klk.518) were',
    'this class: the table\'s Greek column numbered a chapter as the Hebrew does and Swete\'s Greek followed another column, so a Greek verse mapped to a Lampas verse that exists but is the wrong one.',
    '',
    'This is a listing, not a verdict: a section already corrected (`SWETE_ENGLISH_SECTIONS`, `SWETE_COLUMN_SECTIONS` and the rows beside them in `scripts/data/tvtms.ts`) is still here, since the table\'s own column is what is',
    'read, and a section that is here is not yet known to be wrong: each book is to be read against Brenton\'s English, and any Greek verse mapped to the wrong Lampas verse corrected, in a story of its own.',
    'A TVTMS book code that Swete writes otherwise is read as he does (Jol is Joe, Ezk Eze, Nam Nah, Sng Sol, Esg Est, 2Es Ezr, LJe Epj); a verse part (`3.6`) counts as its verse.',
    '',
    '| Book | Chapter | Greek last | Swete last | Section | Line |',
    '| --- | --- | --- | --- | --- | --- |',
    ...audit.rows.map((r) => `| ${r.book} | ${r.chapter} | ${r.greekLast} | ${r.sweteLast} | ${r.section} | ${r.line} |`),
    '',
    '## By book',
    '',
    ...(books.length === 0 ? ['None.'] : books.map((b) => `- ${b.book}: chapters ${b.chapters.join(', ')} (${b.rows} row${b.rows === 1 ? '' : 's'})`)),
    '',
    '## Counts',
    '',
    `${audit.sections} sections with a \`TEST: If...\` line: ${audit.listed} listed + ${audit.matching} matching = ${audit.sections} sections.`,
    `${audit.rows.length} rows in ${books.length} book${books.length === 1 ? '' : 's'}. Of the ${audit.matching} matching, ${audit.compared} had a Greek last-verse test that Swete's chapter agreed with, and ${audit.nothing} had nothing to compare (no Greek column, no \`=Last\` test in it, or a book or chapter Swete's file lacks).`,
    '',
  ];
  return out.join('\n');
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const option = (name: string, fallback: string): string => {
    const at = args.indexOf(name);
    return at >= 0 && args[at + 1] ? args[at + 1] : fallback;
  };
  const rawDir = option('--raw', join('data', 'raw'));
  const out = option('--out', AUDIT_DOC);
  const tvtms = await ensureTvtms(rawDir);
  await fetchPinned(join(rawDir, 'lxx'), SWETE);
  const audit = auditLastVerses(readFileSync(tvtms, 'utf8'), readFileSync(pinnedPath(join(rawDir, 'lxx'), SWETE, SWETE_VERSIFICATION), 'utf8'));
  writeFileSync(resolve(out), renderAudit(audit));
  console.log(`${out}: ${audit.rows.length} rows in ${booksOf(audit.rows).length} books; ${audit.listed} sections listed + ${audit.matching} matching = ${audit.sections}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
