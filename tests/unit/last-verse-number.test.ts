// tests/unit/last-verse-number.test.ts — a chapter's last verse number is not the index's count of its verses (mw-u2w5klk.567): Nehemiah 7 has 72 verses and no 7:68, so it ends at 7:73.
// The passage player, the reference card, the spoken place and the verse neighbours read the end of a chapter through src/data/lastVerse.ts.
import { describe, expect, it } from 'vitest';
import { hasVerse, lastVerseOf } from '../../src/data/lastVerse';
import { verseNeighbours } from '../../src/data/neighbours';
import { placeOfWords } from '../../src/handsFree/passage';
import { playableOf } from '../../src/lists/passageOf';
import { cardOf } from '../../src/markdown/verseLinks';
import { listedOf } from '../../src/lists/canonical';

describe('the last verse of a chapter whose Hebrew leaves a verse out', () => {
  it('Nehemiah 7 ends at 7:73, and has no 7:68', () => {
    expect(lastVerseOf('neh', 7)).toBe(73);
    expect(hasVerse('neh', 7, 73)).toBe(true);
    expect(hasVerse('neh', 7, 68)).toBe(false);
    expect(hasVerse('neh', 7, 74)).toBe(false);
    expect(lastVerseOf('neh', 6)).toBe(19);
    expect(lastVerseOf('neh', 99)).toBe(0);
  });

  it('the passage player is handed Nehemiah 7 to 7:73', () => {
    const neh = listedOf('Neh.7')!;
    expect(playableOf(neh)).toMatchObject({ held: { book: 'neh', chapter: 7, first: 1, last: 73 }, through: 7 });
  });

  it("the reference card of 'Nehemiah 7' holds it to 7:73, and of 7:73 holds that verse", () => {
    expect(cardOf('Nehemiah 7', true)?.held).toMatchObject({ first: 1, last: 73 });
    expect(cardOf('Nehemiah 7:73', true)?.held).toMatchObject({ first: 73, last: 73 });
    expect(cardOf('Nehemiah 7:74', true)).toBeNull();
  });

  it('the verse after 7:67 is 7:69, and the verse before 8:1 is 7:73', () => {
    expect(verseNeighbours('neh', 7, 67).next).toEqual({ book: 'neh', chapter: 7, verse: 69 });
    expect(verseNeighbours('neh', 7, 69).previous).toEqual({ book: 'neh', chapter: 7, verse: 67 });
    expect(verseNeighbours('neh', 8, 1).previous).toEqual({ book: 'neh', chapter: 7, verse: 73 });
    expect(verseNeighbours('neh', 7, 73).next).toEqual({ book: 'neh', chapter: 8, verse: 1 });
  });

  it("'nehemiah 7 73' is a place", () => {
    expect(placeOfWords('nehemiah 7 73')).toEqual({ kind: 'place', book: 'neh', chapter: 7, verse: 73 });
  });
});
