// tests/unit/lxx-pro-edges.test.ts — Brenton's Proverbs 1 to 9 where a verse's English stands a verse before or after Swete's Greek (story mw-u2w5klk.349.244, found by mw-u2w5klk.349.180's model pass).
// The fixture is the real chapters 1, 3, 4, 5, 7 and 8 of LXX2012 (tests/fixtures/lxx/lxx2012-pro-1-3-4-5-7-8.usfm), read against Swete's verses:
// - the end of Brenton's 1:22, 4:4, 5:2, 7:6, 7:8 and 7:22 is the start of Swete's next verse, and the start of his 3:4 the end of Swete's 3:3 (LXX2012_SPLITS);
// - Brenton's 7:7 is Swete's 7:8 whole (his 'and speaking,' at the end of 7:8 is Swete's 7:8 too: LXX2012_ROWS);
// - the last words of Brenton's 8:32 ('blessed is the man ... my ways;') are Swete's 8:34 (Swete has no 8:33: Brenton's 'Hear wisdom' of 8:33 has no Greek verse).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { englishByGreekVerse } from '../../scripts/data/lxxChapter';
import { parseUsfm } from '../../scripts/data/lxx2012';
import { buildMaps } from '../../scripts/data/tvtms';

const book = parseUsfm(readFileSync('tests/fixtures/lxx/lxx2012-pro-1-3-4-5-7-8.usfm', 'utf8'));
const { byGreek } = englishByGreekVerse(book, buildMaps([]));
const text = (ref: string): string => (byGreek.get(ref) ?? []).map((s) => s.text).join(' ');

describe("Brenton's Proverbs 1 to 9 stands the English of a Swete verse at that verse (mw-u2w5klk.349.244)", () => {
  it("gives Swete's 1:23, 4:5, 5:3, 7:23 the closing words of Brenton's 1:22, 4:4, 5:2, 7:22, before their own", () => {
    expect(text('pro 1:22').endsWith('hated knowledge,')).toBe(true);
    expect(text('pro 1:23').startsWith('and are become subject to reproofs. Behold')).toBe(true);
    expect(text('pro 4:4').endsWith('keep our commandments,')).toBe(true);
    expect(text('pro 4:5').startsWith('forget them not: and do not neglect')).toBe(true);
    expect(text('pro 5:2').endsWith('gives you a charge.')).toBe(true);
    expect(text('pro 5:3').startsWith('Give no heed to a worthless woman; for honey')).toBe(true);
    expect(text('pro 7:22').endsWith('to bonds,')).toBe(true);
    expect(text('pro 7:23').startsWith('or as a hart shot in the liver with an arrow: and he hastens')).toBe(true);
  });

  it("gives Swete's 3:3 the start of Brenton's 3:4, after its own", () => {
    expect(text('pro 3:3').endsWith('bind them about your neck: so shall you find favor:')).toBe(true);
    expect(text('pro 3:4').startsWith('and do you provide things honest')).toBe(true);
  });

  it("gives Swete's 7:7, 7:8 and 7:9 the words of Brenton's 7:6, 7:7 and 7:8 that render them", () => {
    expect(text('pro 7:7')).toBe('at one whom she may see of the senseless ones, a young man void of understanding,');
    expect(text('pro 7:8')).toBe('passing by the corner in the passages near her house, and speaking,');
    expect(text('pro 7:9')).toBe('in the dark of the evening, when there happens to be the stillness of night and of darkness:');
    expect(text('pro 7:6').endsWith('into the streets,')).toBe(true);
  });

  it("gives Swete's 8:34 the last words of Brenton's 8:32, and leaves Brenton's 8:33 at Swete's empty 8:33", () => {
    expect(text('pro 8:32')).toBe('Now then, my son, hear me:');
    expect(text('pro 8:34')).toBe('blessed is the man who shall listen to me, and the mortal who shall keep my ways; watching daily at my doors, waiting at the posts of my entrances.');
    expect(text('pro 8:33')).toContain('Hear wisdom and be wise');
  });
});
