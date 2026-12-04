// @vitest-environment node
// tests/unit/lxx-tvtms-last-verse-audit.test.ts — the audit that lists each TVTMS section whose Greek column's last verse of a chapter differs from Swete's (mw-u2w5klk.547).
// Swete follows another column in places (Joel and Hosea, mw-u2w5klk.518; Job 16, Exo 36 and 39, mw-u2w5klk.529), and a Greek verse then maps to a Lampas verse that exists but is the wrong one:
// no sweep for the ref `none` can see it, but the section's `TEST: If... X=Last` line for the Greek column, set against Swete's own last verse of the chapter, can.
// The small cases run on a fixture; the last describe reads the real, git-ignored files (the table and Swete's versification) and is skipped, with the gate's line, where they are not on the disk.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { lxxRawData } from '../support/lxx-real-data';
import { SWETE, SWETE_VERSIFICATION, pinnedPath } from '../../scripts/lxx/sources';
import { TVTMS_RAW } from '../../scripts/data/tvtms';
import { auditTvtms, renderAudit, sweteLastVerses, type Audit } from '../../scripts/data/tvtms-last-verse-audit';

/** Swete's versification: the line number of each verse's first token. Joe 3 has 21 verses, Gen 2 has 25, Hos 2 has 23, Zec 1 has 21 (all as the real file); the last verse of a chapter is the greatest listed. */
const versification = (chapters: ReadonlyArray<readonly [string, number, number]>): string => {
  let n = 1;
  const lines: string[] = [];
  for (const [book, chapter, verses] of chapters) for (let v = 1; v <= verses; v++) lines.push(`${(n += 7)}\t${book}.${chapter}:${v}`);
  return lines.join('\n') + '\n';
};
const SWETE_FIXTURE = versification([['Gen', 2, 25], ['Joe', 2, 32], ['Joe', 3, 21], ['Hos', 2, 23], ['Eze', 20, 49]]);

const row = (...cells: string[]): string => cells.join('\t');
const TABLE_FIXTURE = [
  'Some header the audit ignores',
  row('TEST:', 'outside the condensed data'),
  '#DataStart(Condensed)',
  row('$Section (in Eng refs)', 'English KJV', 'Hebrew', 'Latin', 'Greek'),
  '',
  // Gen 2: the Greek column's last verse is Swete's: matching
  row('$Gen.2:24--3:1', 'English KJV', 'Hebrew', 'Latin', 'Greek*', 'Greek2 (eg NETS)'),
  row('TEST: If...', 'Gen.2:25=Last', 'Gen.2:25=Last', 'Gen.2:25=Last', 'Gen.2:25=Last', 'Gen.2:24=Last'),
  row('MergedPrevVerse', 'Gen.2:25', 'Gen.2:25', 'Gen.2:25', 'Gen.2:25', 'Absent [=Gen.3:1]'),
  '',
  // Joel: the Greek column (Rahlfs) ends chapter 3 at 5, Swete's Joe 3 at 21: listed
  row('$Jol.2:28--3:21', 'English KJV', 'Hebrew', 'Latin', 'Greek'),
  row('TEST: If...', 'Jol.3:21=Last', 'Jol.3:5=Last', 'Jol.3:21=Last', 'Jol.3:5=Last'),
  row('OneToOne', 'Jol.2:28-32', 'Jol.3:1-5', 'Jol.2:28-32', 'Jol.3:1-5'),
  '',
  // Ezekiel: Swete's book is `Eze`, the table's `Ezk`; the first test is equal, the second (a `& if` line) is not: one row, for chapter 21's... 20
  row('$Ezk.20:45--21:32', 'English KJV', 'Hebrew', 'Latin', 'Greek'),
  row('TEST: If...', 'Ezk.20:49=Last', 'Ezk.21:5=Last', 'Ezk.20:49=Last', 'Ezk.20:49=Last'),
  row('TEST: & if...', 'Ezk.21:32=Last', 'Ezk.21:32=Last', 'Ezk.21:32=Last', 'Ezk.21:32=Last'),
  row('OneToOne', 'Ezk.20:45-49', 'Ezk.21:1-5', 'Ezk.20:45-49', 'Ezk.20:45-49'),
  '',
  // a section whose tests say nothing of the Greek's last verse: counted as matching, as not compared
  row('$Exo.35:8-35:27', 'English KJV', 'Hebrew', 'Latin', 'Greek'),
  row('TEST: If...', 'Exo.35:8=Exist', 'Exo.35:8=Exist', 'Exo.35:8=Exist', 'Exo.35:8=NotExist'),
  row('OneToOne', 'Exo.35:8', 'Exo.35:8', 'Exo.35:8', 'Exo.35:8'),
  '',
  // a section with no TEST: If... line at all is not one of the sections counted
  row('$Gen.9:1-9:2', 'English KJV', 'Hebrew', 'Latin', 'Greek'),
  row('OneToOne', 'Gen.9:1-2', 'Gen.9:1-2', 'Gen.9:1-2', 'Gen.9:1-2'),
  '',
  // a section with only `& if` tests has no TEST: If... line: not counted, but named
  row('$Dan.3:23--4:3', 'English KJV', 'Hebrew', 'Latin', 'Greek'),
  row('TEST: & if...', 'Dan.3:30=Last', 'Dan.3:33=Last', 'Dan.3:100=Last', 'Dan.3:97=Last'),
  row('OneToOne', 'Dan.3:23', 'Dan.3:23', 'Dan.3:23', 'Dan.3:23'),
  '',
  // a book Swete has no code for (the table's Apocrypha): not compared
  row('$Man.1:1-1:15', 'English KJV', 'Hebrew', 'Latin', 'Greek'),
  row('TEST: If...', 'Man.1:15=Last', 'Man.1:15=Last', 'Man.1:15=Last', 'Man.1:15=Last'),
  row('OneToOne', 'Man.1:1-15', 'Man.1:1-15', 'Man.1:1-15', 'Man.1:1-15'),
  '#DataEnd(Condensed)',
  '',
].join('\n');

describe('the last verses of Swete\'s chapters', () => {
  it('gives the greatest verse of each chapter, under the lower-case book and chapter', () => {
    const last = sweteLastVerses(SWETE_FIXTURE);
    expect(last.get('joe 3')).toBe(21);
    expect(last.get('joe 2')).toBe(32);
    expect(last.get('gen 2')).toBe(25);
    expect(last.get('gen 3')).toBeUndefined();
  });
});

describe('the audit of the Greek column against Swete', () => {
  const audit = auditTvtms(TABLE_FIXTURE, sweteLastVerses(SWETE_FIXTURE));

  it('lists a mismatched section with its book, chapter, both last verses and its line in the file, and does not list a matching one', () => {
    const joel = audit.rows.filter((r) => r.section === 'Jol.2:28--3:21');
    expect(joel).toEqual([{ book: 'Jol', chapter: 3, greekLast: 5, sweteLast: 21, section: 'Jol.2:28--3:21', line: 10 }]);
    expect(audit.rows.some((r) => r.section === 'Gen.2:24--3:1')).toBe(false);
  });

  it("reads a Swete book by the code Lampas has it (Ezk is Swete's Eze), and an `& if` line's Last test too", () => {
    expect(audit.rows.filter((r) => r.section === 'Ezk.20:45--21:32')).toEqual([{ book: 'Ezk', chapter: 21, greekLast: 32, sweteLast: undefined, section: 'Ezk.20:45--21:32', line: 14 }]);
  });

  it('counts a section with no Greek Last test, and one whose book Swete lacks, as matching but not compared, and counts only sections with a TEST: If... line', () => {
    expect(audit.sections).toBe(5);
    expect(audit.listed).toBe(2);
    expect(audit.matching).toBe(3);
    expect(audit.matchingEqual).toBe(1);
    expect(audit.matchingNoGreekTest).toBe(1);
    expect(audit.matchingNoSweteBook).toBe(1);
    expect(audit.listed + audit.matching).toBe(audit.sections);
  });

  it('names a section that has only `TEST: & if...` lines, and does not count it', () => {
    expect(audit.andOnly).toEqual([{ section: 'Dan.3:23--4:3', line: 26 }]);
    expect(audit.rows.some((r) => r.section === 'Dan.3:23--4:3')).toBe(false);
  });

  it('writes a document with a row a mismatch, the by-book findings and a footer whose two counts sum to the sections', () => {
    const doc = renderAudit(audit);
    expect(doc).toContain('| Jol | 3 | 5 | 21 | Jol.2:28--3:21 | 10 |');
    expect(doc).toContain('| Ezk | 21 | 32 | none | Ezk.20:45--21:32 | 14 |');
    expect(doc).not.toContain('Gen.2:24--3:1');
    expect(doc).toContain('Listed: 2 sections');
    expect(doc).toContain('Matching: 3 sections');
    expect(doc).toContain('Not counted: 1 section has only `TEST: & if...` lines and no `TEST: If...` line: Dan.3:23--4:3 (line 26).');
    expect(doc).toContain('of 5 sections with a TEST: If... line');
    expect(renderAudit(audit)).toBe(doc);
  });
});

const real = lxxRawData();
describe.skipIf(!real.run)('the audit of the real table against the real Swete', () => {
  let audit: Audit;
  beforeAll(() => {
    const table = join(real.rawDir, TVTMS_RAW);
    const swete = pinnedPath(real.rawDir, SWETE, SWETE_VERSIFICATION);
    expect(existsSync(table), table).toBe(true);
    expect(existsSync(swete), swete).toBe(true);
    audit = auditTvtms(readFileSync(table, 'utf8'), sweteLastVerses(readFileSync(swete, 'utf8')));
  });

  it("still lists Joel and Hosea, the sections mw-u2w5klk.518 found by hand: the table's Greek column is Rahlfs', Swete's is the English numbering", () => {
    // mw-u2w5klk.518 mapped these sections' Greek verses at Swete's own numbers (SWETE_ENGLISH_SECTIONS); the table's Greek column is as it was, so the listing still shows them
    const joel = audit.rows.find((r) => r.section === 'Jol.2:28--3:21');
    expect(joel).toMatchObject({ book: 'Jol', chapter: 3, greekLast: 5, sweteLast: 21 });
    const hosea = audit.rows.filter((r) => r.book === 'Hos');
    expect(hosea.length).toBeGreaterThan(0);
    expect(hosea.every((r) => r.greekLast !== r.sweteLast)).toBe(true);
  });

  it('counts every section with a TEST: If... line as listed or matching', () => {
    expect(audit.sections).toBeGreaterThan(250);
    expect(audit.listed + audit.matching).toBe(audit.sections);
    expect(audit.matching).toBe(audit.matchingEqual + audit.matchingNoGreekTest + audit.matchingNoSweteBook);
    expect(new Set(audit.rows.map((r) => r.section)).size).toBe(audit.listed);
  });
});
