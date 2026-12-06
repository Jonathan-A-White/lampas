// tests/unit/lxx-swete-columns.test.ts — Swete's Greek Job 16:23, 39:31-35, Ecc 7:30, Jos 9:28-33, Exo 36:39-40 and 38:18 have a Lampas verse (mw-u2w5klk.529).
// The build gave each of them the ref `none`: TVTMS's Greek column (Rahlfs) numbers those chapters otherwise than Swete does, so Swete's last verses were numbers Lampas's chapter has not, or the table's English side was a sub-verse.
// Swete numbers Job 16 and Ecc 7 as the table's Latin column, Job 39-41 as its Brenton column, Exo 36 and 39 as its Greek2 (NETS) column, Jos 9 with the altar at 9:3-8 (the table's Rahlfs sub-verses 9:2.1-6),
// and Exo 38:18 is the table's English `Exo.37:28.1`. The fixture is the real sections of the table (tests/fixtures/lxx/tvtms-swete-columns.txt); the counts are Lampas's shipped verse counts of those chapters.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildMaps, parseTvtms } from '../../scripts/data/tvtms';
import { lampasRefs, type LampasVerses } from '../../scripts/data/lxxChapter';

const maps = buildMaps(parseTvtms(readFileSync('tests/fixtures/lxx/tvtms-swete-columns.txt', 'utf8')));
const chapters = (size: number, set: Record<number, number>): number[] => Array.from({ length: size }, (_, i) => set[i + 1] ?? 10);
const COUNTS: LampasVerses = {
  exo: chapters(40, { 36: 38, 37: 29, 38: 31, 39: 43 }),
  job: chapters(42, { 16: 22, 39: 30, 40: 24, 41: 34 }),
  ecc: chapters(12, { 6: 12, 7: 29 }),
  jos: chapters(24, { 8: 35, 9: 27 }),
  dan: chapters(12, { 3: 30, 4: 37 }),
};
const refs = (code: string, chapter: number, verse: number): string[] => lampasRefs(code, chapter, verse, maps, COUNTS).map((r) => `${r.book} ${r.chapter}:${r.verse}`);

describe("the Greek verses at the end of Swete's chapters have the Lampas verse they are", () => {
  it('puts Job 16:23 at the English 16:22 and the rest of the chapter one verse back', () => {
    expect(refs('job', 16, 23)).toEqual(['job 16:22']);
    expect(refs('job', 16, 22)).toEqual(['job 16:21']);
    expect(refs('job', 16, 6)).toEqual(['job 16:5']);
    expect(refs('job', 16, 4)).toEqual(['job 16:4']);
    expect(refs('job', 16, 5)).toEqual(['job 16:4']);
  });

  it('puts Ecc 7:30 at the English 7:29, and Swete 7:1 at the English 6:12', () => {
    expect(refs('ecc', 7, 30)).toEqual(['ecc 7:29']);
    expect(refs('ecc', 7, 29)).toEqual(['ecc 7:28']);
    expect(refs('ecc', 7, 1)).toEqual(['ecc 6:12']);
  });

  it('puts Job 39:31-35 at the English 40:1-5 and Swete 40 and 41 at the English 40:6-41:34', () => {
    for (let v = 31; v <= 35; v++) expect(refs('job', 39, v), `Job 39:${v}`).toEqual([`job 40:${v - 30}`]);
    expect(refs('job', 40, 1)).toEqual(['job 40:6']);
    expect(refs('job', 40, 19)).toEqual(['job 40:24']);
    expect(refs('job', 40, 20)).toEqual(['job 41:1']);
    expect(refs('job', 40, 27)).toEqual(['job 41:8']);
    expect(refs('job', 41, 1)).toEqual(['job 41:10']);
    expect(refs('job', 41, 25)).toEqual(['job 41:34']);
  });

  it("puts Exo 36:39-40 at the English 39:30-31, the high priest's plate, and Exo 39:14 at 39:33", () => {
    expect(refs('exo', 36, 39)).toEqual(['exo 39:30']);
    expect(refs('exo', 36, 40)).toEqual(['exo 39:31']);
    expect(refs('exo', 36, 37)).toEqual(['exo 39:29']);
    expect(refs('exo', 39, 14)).toEqual(['exo 39:33']);
  });

  it('puts Exo 38:18 at the English 37:28', () => {
    expect(refs('exo', 38, 18)).toEqual(['exo 37:28']);
  });

  it("puts Jos 9:28-33 at the English 9:22-27: Swete's altar at 9:3-8 is the English 8:30-35", () => {
    expect(refs('jos', 9, 1)).toEqual(['jos 9:1']);
    expect(refs('jos', 9, 2)).toEqual(['jos 9:2']);
    for (let v = 3; v <= 8; v++) expect(refs('jos', 9, v), `Jos 9:${v}`).toEqual([`jos 8:${v + 27}`]);
    expect(refs('jos', 9, 9)).toEqual(['jos 9:3']);
    for (let v = 28; v <= 33; v++) expect(refs('jos', 9, v), `Jos 9:${v}`).toEqual([`jos 9:${v - 6}`]);
  });

  it("keeps Brenton's English where it stood: LXX2012's Job 39:31 and Jos 9:3 do not move", () => {
    expect(maps.lxx2012ToGreek('job 39:31').refs).toEqual(['job 39:31']);
    expect(maps.lxx2012ToGreek('job 40:1').refs).toEqual(['job 40:1']);
    expect(maps.lxx2012ToGreek('jos 9:3').refs).toEqual(['jos 9:9']);
    expect(maps.lxx2012ToGreek('jos 8:30').refs).toEqual(['jos 9:3']);
  });

  it("leaves Swete's Daniel 3:24-90, the Prayer of Azariah and the Song of the Three, with none, and 3:91-97 at the English 3:24-30", () => {
    for (let v = 24; v <= 90; v++) expect(refs('dan', 3, v), `Dan 3:${v}`).toEqual([]);
    for (let v = 91; v <= 97; v++) expect(refs('dan', 3, v), `Dan 3:${v}`).toEqual([`dan 3:${v - 67}`]);
    expect(refs('dan', 3, 98)).toEqual(['dan 4:1']);
  });

  // mw-u2w5klk.601: the table's Greek column ends Daniel 3 at 97 (its Greek 3:98-100 are `Absent`), but Swete's Daniel 3 ends at 100: his 3:98-100 ('Ναβουχοδονόσορ ὁ βασιλεύς ...') are the English 4:1-3 (SUPPLEMENT_ROWS),
  // and his Daniel 4 has 34 verses, its 4:1 the English 4:4 and its 4:34 the English 4:37.
  it("puts Swete's Daniel 3:98-100 at the English 4:1-3, and his 4:1-34 at the English 4:4-37 (4:30-34 at 4:33-37)", () => {
    expect(refs('dan', 3, 97)).toEqual(['dan 3:30']);
    expect(refs('dan', 3, 98)).toEqual(['dan 4:1']);
    expect(refs('dan', 3, 99)).toEqual(['dan 4:2']);
    expect(refs('dan', 3, 100)).toEqual(['dan 4:3']);
    expect(refs('dan', 3, 101)).toEqual([]);
    for (let v = 1; v <= 34; v++) expect(refs('dan', 4, v), `Dan 4:${v}`).toEqual([`dan 4:${v + 3}`]);
  });

  it('answers the Greek verse of the English 4:1-3 as Swete 3:98-100 and of the English 4:4 and 4:37 as Swete 4:1 and 4:34', () => {
    expect(maps.toGreek('dan 4:1').refs).toEqual(['dan 3:98']);
    expect(maps.toGreek('dan 4:2').refs).toEqual(['dan 3:99']);
    expect(maps.toGreek('dan 4:3').refs).toEqual(['dan 3:100']);
    expect(maps.toGreek('dan 4:4').refs).toEqual(['dan 4:1']);
    expect(maps.toGreek('dan 4:37').refs).toContain('dan 4:34');
  });
});

describe('every Greek verse with no Lampas verse is one Lampas lacks', () => {
  // [book, Greek chapter, Swete's last verse]; the Prayer and the Song (Dan 3:24-51) are the only verses of a chapter Lampas has that are not Lampas's
  const CHAPTERS: Array<[string, number, number]> = [['exo', 36, 40], ['exo', 38, 18], ['exo', 39, 23], ['job', 16, 23], ['job', 39, 35], ['job', 40, 27], ['job', 41, 25], ['ecc', 6, 11], ['ecc', 7, 30], ['jos', 9, 33], ['dan', 3, 100]];

  it('has no verse of these chapters with no ref that is within the Lampas chapter, but the Song of the Three', () => {
    const inside: string[] = [];
    for (const [code, chapter, last] of CHAPTERS) {
      for (let v = 1; v <= last; v++) {
        if (refs(code, chapter, v).length === 0 && v <= (COUNTS[code]?.[chapter - 1] ?? 0)) inside.push(`${code} ${chapter}:${v}`);
      }
    }
    expect(inside).toEqual(Array.from({ length: 7 }, (_, i) => `dan 3:${24 + i}`));
  });
});
