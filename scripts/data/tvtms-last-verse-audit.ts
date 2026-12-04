// scripts/data/tvtms-last-verse-audit.ts — npx tsx scripts/data/tvtms-last-verse-audit.ts (mw-u2w5klk.547, step 1 of the audit that mw-u2w5klk.529 and .518 call for).
// Swete numbers some chapters after another column of STEPBible's TVTMS than its Greek column (Joel and Hosea the English way, mw-u2w5klk.518; Job 16, Exo 36 and 39 and others, mw-u2w5klk.529), and then a Greek verse
// maps to a Lampas verse that exists but is the wrong one: a sweep for the ref `none` cannot see it. Every section of the table has `TEST: If...` lines of the form `Ref=Last` per column, the last verse of a chapter in
// that tradition; this lists each section whose Greek column's last verse of a chapter differs from Swete's own last verse of that chapter (00-Swete_versification.csv), one row per section and chapter, and writes
// docs/lxx-tvtms-last-verse-audit.md. It only lists: nothing is mapped or read against Brenton here (each book listed is a story of its own).
// Reads the git-ignored sources (data/raw/lxx, or the Laptop's checkout when this one has none; `--raw <dir>` names another); writes the same bytes on a second run.
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { writeIfChanged } from './chapterWriter';
import { TVTMS_RAW } from './tvtms';
import { SWETE, SWETE_VERSIFICATION, pinnedPath, RAW_DIR } from '../lxx/sources';
import { SOURCE_CHECKOUT } from '../lxx/link';

/** Where the listing is written. */
export const AUDIT_FILE = 'docs/lxx-tvtms-last-verse-audit.md';

/** One section and chapter whose Greek column's last verse is not Swete's. `sweteLast` is undefined when Swete has no such chapter (the listing says `none`). `line` is the section's `$` line in the table, from 1. */
export interface AuditRow {
  book: string;
  chapter: number;
  greekLast: number;
  sweteLast: number | undefined;
  section: string;
  line: number;
}

export interface Audit {
  rows: AuditRow[];
  /** the sections with a `TEST: If...` line */
  sections: number;
  /** of those, the sections with a row */
  listed: number;
  /** the rest: the sum of the three below */
  matching: number;
  /** every Greek Last test of the section is Swete's last verse */
  matchingEqual: number;
  /** the section's tests give no `Ref=Last` for the Greek column (Exist and order tests only, or no Greek column): there is nothing to compare */
  matchingNoGreekTest: number;
  /** the section's book is none Swete has (the table's Apocrypha): there is nothing to compare */
  matchingNoSweteBook: number;
  /** sections whose only tests are `TEST: & if...` lines, no `TEST: If...` line: not among the sections counted, named so that none is missed (Dan.3:23--4:3) */
  andOnly: Array<{ section: string; line: number }>;
}

/** The table's book codes that Swete writes otherwise (Swete's code, lower case; scripts/data/lxxChapter.ts AS_LAMPAS the other way). Every other code is the same lower-cased. */
const SWETE_CODE: Readonly<Record<string, string>> = { sng: 'sol', jol: 'joe', ezk: 'eze', nam: 'nah' };
const sweteBook = (tvtmsBook: string): string => SWETE_CODE[tvtmsBook.toLowerCase()] ?? tvtmsBook.toLowerCase();

/** Swete's last verse of each chapter, by the lower-case book and chapter (`joe 3`): the greatest verse number 00-Swete_versification.csv lists for it. */
export function sweteLastVerses(versification: string): Map<string, number> {
  const last = new Map<string, number>();
  for (const line of versification.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const m = /^\d+\t([\dA-Za-z]+)\.(\d+):(\d+)\s*$/.exec(line);
    if (!m) continue;
    const key = `${m[1].toLowerCase()} ${Number(m[2])}`;
    last.set(key, Math.max(last.get(key) ?? 0, Number(m[3])));
  }
  return last;
}

const cleanName = (name: string | undefined): string => (name ?? '').replace(/\*/g, '').trim();
const LAST_TEST = /^([\dA-Za-z]{2,3})\.(\d+):(\d+)=Last$/i;
const IS_IF = /^TEST:\s*if/i;
const IS_AND_IF = /^TEST:\s*&\s*if/i;

/** The audit of the table's condensed data (the text of the whole file) against Swete's last verses (sweteLastVerses). */
export function auditTvtms(tvtmsText: string, swete: ReadonlyMap<string, number>): Audit {
  const lines = tvtmsText.replace(/^\uFEFF/, '').split(/\r?\n/);
  const start = lines.findIndex((l) => l.startsWith('#DataStart(Condensed)'));
  const end = lines.findIndex((l) => l.startsWith('#DataEnd(Condensed)'));
  if (start < 0 || end < start) throw new Error('TVTMS: no #DataStart(Condensed) .. #DataEnd(Condensed) in the file');
  const swetebooks = new Set([...swete.keys()].map((k) => k.split(' ')[0]));

  interface Section {
    name: string;
    line: number;
    ifLine: boolean;
    andLine: boolean;
    /** the Greek column's Last tests, in file order */
    lasts: Array<{ book: string; chapter: number; verse: number }>;
  }
  const sections: Section[] = [];
  let header: string[] = [];
  let current: Section | undefined;
  for (let i = start + 1; i < end; i++) {
    const cells = lines[i].split('\t');
    const first = cells[0].replace(/^\uFEFF/, '').trim();
    if (first.startsWith('$')) {
      current = { name: first.slice(1).trim(), line: i + 1, ifLine: false, andLine: false, lasts: [] };
      sections.push(current);
      header = cells.slice(1).map(cleanName);
      continue;
    }
    if (first === 'BIBLES') {
      header = cells.slice(1).map(cleanName);
      continue;
    }
    if (!current || !(IS_IF.test(first) || IS_AND_IF.test(first))) continue;
    if (IS_IF.test(first)) current.ifLine = true;
    else current.andLine = true;
    const greek = header.indexOf('Greek');
    const m = greek < 0 ? null : LAST_TEST.exec((cells[greek + 1] ?? '').trim());
    if (m) current.lasts.push({ book: m[1], chapter: Number(m[2]), verse: Number(m[3]) });
  }

  const audit: Audit = { rows: [], sections: 0, listed: 0, matching: 0, matchingEqual: 0, matchingNoGreekTest: 0, matchingNoSweteBook: 0, andOnly: [] };
  for (const section of sections) {
    if (!section.ifLine) {
      if (section.andLine) audit.andOnly.push({ section: section.name, line: section.line });
      continue;
    }
    audit.sections++;
    const rows: AuditRow[] = [];
    const seen = new Set<string>();
    let compared = 0;
    for (const t of section.lasts) {
      const book = sweteBook(t.book);
      if (!swetebooks.has(book)) continue;
      const key = `${book} ${t.chapter}`;
      if (seen.has(key)) continue;
      seen.add(key);
      compared++;
      const sweteLast = swete.get(key);
      if (sweteLast !== t.verse) rows.push({ book: t.book, chapter: t.chapter, greekLast: t.verse, sweteLast, section: section.name, line: section.line });
    }
    if (rows.length > 0) {
      audit.rows.push(...rows);
      audit.listed++;
    } else {
      audit.matching++;
      if (compared > 0) audit.matchingEqual++;
      else if (section.lasts.length === 0) audit.matchingNoGreekTest++;
      else audit.matchingNoSweteBook++;
    }
  }
  return audit;
}

/** The listing as the document: what it is, the findings by book, the rows, and a footer whose two counts sum to the sections with a `TEST: If...` line. Deterministic. */
export function renderAudit(audit: Audit): string {
  const books = new Map<string, { chapters: Set<number>; rows: number; sections: Set<string> }>();
  for (const r of audit.rows) {
    const b = books.get(r.book) ?? { chapters: new Set<number>(), rows: 0, sections: new Set<string>() };
    b.chapters.add(r.chapter);
    b.rows++;
    b.sections.add(r.section);
    books.set(r.book, b);
  }
  const out: string[] = [
    '# TVTMS sections whose Greek column ends a chapter at another verse than Swete',
    '',
    "GENERATED by `npx tsx scripts/data/tvtms-last-verse-audit.ts` (mw-u2w5klk.547); do not edit by hand. STEPBible's TVTMS gives each section `TEST: If...` lines, and a cell `Ref=Last` of the Greek column says",
    "which verse the Greek column (Rahlfs' numbering) ends that chapter at. Swete's own last verse of the chapter comes from `00-Swete_versification.csv`. Where they differ, Swete follows another column there",
    '(Joel and Hosea were found so, mw-u2w5klk.518; Job 16 and Exo 36 and 39, mw-u2w5klk.529), and a Greek verse may map to a Lampas verse that exists but is the wrong one, which a sweep for the ref `none` cannot see.',
    'This is a listing only: no section is read against Brenton here, and a row is not yet a fault (Joel and Hosea are listed though they are corrected). Each book below is a story: read its sections against',
    "Brenton's English and correct any Greek verse mapped to the wrong Lampas verse. A `none` for Swete's last verse is a chapter Swete's book has no verse for. Sections are as the table calls them (its English references); the line is the section's `$` line in the table file.",
    '',
    '## By book',
    '',
    '| Book | Chapters | Rows | Sections |',
    '| --- | --- | --- | --- |',
  ];
  for (const [book, b] of books) out.push(`| ${book} | ${[...b.chapters].sort((x, y) => x - y).join(', ')} | ${b.rows} | ${[...b.sections].join('; ')} |`);
  out.push('', '## Sections', '', "| Book | Chapter | Greek column's last verse | Swete's last verse | Section | Line |", '| --- | --- | --- | --- | --- | --- |');
  for (const r of audit.rows) out.push(`| ${r.book} | ${r.chapter} | ${r.greekLast} | ${r.sweteLast ?? 'none'} | ${r.section} | ${r.line} |`);
  out.push(
    '',
    '## Counts',
    '',
    `Listed: ${audit.listed} sections (${audit.rows.length} rows, ${books.size} books).`,
    '',
    `Matching: ${audit.matching} sections: ${audit.matchingEqual} whose Greek Last tests are all Swete's last verse, ${audit.matchingNoGreekTest} with no \`Ref=Last\` test for the Greek column (nothing to compare), ${audit.matchingNoSweteBook} in a book Swete has no code for (nothing to compare).`,
    '',
    `${audit.listed} + ${audit.matching} = ${audit.listed + audit.matching} of ${audit.sections} sections with a TEST: If... line.`,
    '',
  );
  if (audit.andOnly.length > 0) {
    out.push(`Not counted: ${audit.andOnly.length} section${audit.andOnly.length === 1 ? ' has' : 's have'} only \`TEST: & if...\` lines and no \`TEST: If...\` line: ${audit.andOnly.map((a) => `${a.section} (line ${a.line})`).join('; ')}.`, '');
  }
  return out.join('\n');
}

/** The directory of the git-ignored Septuagint sources: this checkout's, or the Laptop's when this has none. */
function rawDirOf(argv: readonly string[]): string {
  const i = argv.indexOf('--raw');
  if (i >= 0 && argv[i + 1]) return resolve(argv[i + 1]);
  for (const dir of [resolve(RAW_DIR), join(SOURCE_CHECKOUT, RAW_DIR)]) if (existsSync(join(dir, TVTMS_RAW))) return dir;
  throw new Error(`no Septuagint sources (${join(RAW_DIR, TVTMS_RAW)} is not here or in ${SOURCE_CHECKOUT}): run npm run lxx:link`);
}

export function runAudit(rawDir: string, log: (line: string) => void): Audit {
  const table = readFileSync(join(rawDir, TVTMS_RAW), 'utf8');
  const swete = readFileSync(pinnedPath(rawDir, SWETE, SWETE_VERSIFICATION), 'utf8');
  const audit = auditTvtms(table, sweteLastVerses(swete));
  const changed = writeIfChanged(AUDIT_FILE, renderAudit(audit));
  log(`${AUDIT_FILE}: ${audit.listed} sections listed (${audit.rows.length} rows), ${audit.matching} matching, of ${audit.sections} sections with a TEST: If... line${changed ? '' : ' (unchanged)'}`);
  return audit;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    runAudit(rawDirOf(process.argv.slice(2)), console.log);
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}
