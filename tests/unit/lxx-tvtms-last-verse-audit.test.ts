// @vitest-environment node
// tests/unit/lxx-tvtms-last-verse-audit.test.ts — the audit that lists the TVTMS sections whose Greek column's last verse of a chapter is not Swete's
// (scripts/data/tvtms-last-verse-audit.ts, mw-u2w5klk.547): the class Joel and Hosea were of (mw-u2w5klk.518, the table's Greek at one number, Swete's at another).
// The logic runs on a fixture (tests/fixtures/lxx/tvtms-last-verse-audit.txt and a Swete versification written here); the committed listing is read for Joel and Hosea, and,
// where the git-ignored sources are, the listing is made again from them and must be the committed one.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { auditLastVerses, AUDIT_DOC, renderAudit, sweteLastVerses } from '../../scripts/data/tvtms-last-verse-audit';
import { SWETE, SWETE_VERSIFICATION, pinnedPath } from '../../scripts/lxx/sources';
import { lxxRawData } from '../support/lxx-real-data';

// Swete's file: a line number and the verse's first token; Joel has 3 chapters of 20, 32 and 21 verses here cut short to the ends, Genesis 2 ends at 25
const SWETE_CSV = ['1\tGen.2:24', '9\tGen.2:25', '15\tGen.3:1', '20\tJoe.2:27', '25\tJoe.2:28', '30\tJoe.3:1', '31\tJoe.3:21'].join('\n');
const fixture = (): string => readFileSync('tests/fixtures/lxx/tvtms-last-verse-audit.txt', 'utf8');

describe("Swete's last verse of a chapter", () => {
  it('is the greatest verse number the file gives the chapter', () => {
    const last = sweteLastVerses(SWETE_CSV);
    expect(last.get('Gen 2')).toBe(25);
    expect(last.get('Joe 2')).toBe(28);
    expect(last.get('Joe 3')).toBe(21);
    expect(last.get('Gen 9')).toBeUndefined();
  });
});

describe('the sections whose Greek last verse is not Swete\'s', () => {
  const audit = auditLastVerses(fixture(), SWETE_CSV);

  it('lists the mismatched section, once for each chapter whose last verse differs, and not the matching one', () => {
    // Joel's test line also says Greek 4:21 is a last verse: Swete has no Joel 4, so there is nothing to compare it with
    expect(audit.rows.map((r) => `${r.book} ${r.chapter}:${r.greekLast} swete ${r.sweteLast} ${r.section}`)).toEqual(['Jol 2:27 swete 28 Joe.2:28--3:21']);
    expect(audit.rows.some((r) => r.section.startsWith('Gen.'))).toBe(false);
  });

  it('puts in each row the section\'s line of the file', () => {
    expect(audit.rows[0].line).toBe(2);
  });

  it('counts every section with a TEST: If... line as listed or matching, and the two sum', () => {
    // Joe (listed), Gen (matching), Exo (a > test, nothing to compare), Mat (no Swete chapter: nothing to compare); Lev's test is a comment
    expect(audit.sections).toBe(4);
    expect(audit.listed).toBe(1);
    expect(audit.matching).toBe(3);
    expect(audit.listed + audit.matching).toBe(audit.sections);
  });

  it('writes the listing with its row, its counts and a footer that sums', () => {
    const doc = renderAudit(audit);
    expect(doc).toContain('| Jol | 2 | 27 | 28 | Joe.2:28--3:21 | 2 |');
    expect(doc).not.toContain('Gen.2:24--3:1 |');
    expect(doc).toMatch(/1 listed \+ 3 matching = 4 sections/);
  });
});

describe('the real listing', () => {
  const doc = (): string => readFileSync(AUDIT_DOC, 'utf8');

  it('lists the Joel and Hosea sections of mw-u2w5klk.518, whose Greek column numbers them as the Hebrew does', () => {
    const rows = doc().split('\n').filter((l) => l.startsWith('| '));
    expect(rows.some((l) => l.startsWith('| Jol |') && l.includes('Jol.2:28--3:21'))).toBe(true);
    expect(rows.some((l) => l.startsWith('| Hos |') && l.includes('Hos.1:10--2:23'))).toBe(true);
  });

  it('is what the sources make now, where they are', async () => {
    const { run, rawDir } = lxxRawData();
    const tvtms = rawDir ? join(rawDir, 'tvtms.txt') : '';
    const swete = rawDir ? pinnedPath(rawDir, SWETE, SWETE_VERSIFICATION) : '';
    if (!run || !existsSync(tvtms) || !existsSync(swete)) return;
    expect(renderAudit(auditLastVerses(readFileSync(tvtms, 'utf8'), readFileSync(swete, 'utf8')))).toBe(doc());
  });
});
