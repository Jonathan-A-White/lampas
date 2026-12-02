// The Hebrew-to-English half of the verse map and its use in what he types and what he copies (mw-fnvjof.17.375).
import { describe, expect, it } from 'vitest';
import { englishVerse, hebrewVerse } from '../../src/data/hebrewVerse';
import { readPlace } from '../../src/nav/parseReference';
import { copyLink, copyReference, copyText, type CopyFormat, type CopyUnit } from '../../src/copy/format';
import { shownVerseNumber } from '../../src/reader/verseNumbering';

describe('englishVerse (the Hebrew place back to Lampas\'s)', () => {
  it.each([
    ['mal', 3, 19, 4, 1],
    ['mal', 3, 24, 4, 6],
    ['jol', 3, 1, 2, 28],
    ['jol', 4, 1, 3, 1],
    ['psa', 51, 3, 51, 1],
    ['deu', 13, 1, 12, 32],
    ['gen', 32, 1, 31, 55],
    ['gen', 1, 1, 1, 1],
    ['mal', 3, 1, 3, 1],
    ['mat', 1, 1, 1, 1],
  ])('%s %i:%i is Lampas %i:%i', (book, hc, hv, c, v) => {
    expect(englishVerse(book, hc, hv)).toEqual({ chapter: c, verse: v });
  });

  it('is the inverse of hebrewVerse for every verse of the map', () => {
    for (const [book, c, v] of [['mal', 4, 3], ['jol', 2, 30], ['jol', 3, 21], ['psa', 3, 1], ['psa', 51, 2], ['gen', 32, 2], ['neh', 7, 68]] as const) {
      const h = hebrewVerse(book, c, v);
      expect(englishVerse(book, h.chapter, h.verse)).toEqual({ chapter: c, verse: v });
    }
  });
});

describe('shownVerseNumber', () => {
  it('is the verse alone, the chapter and verse where the Hebrew chapter differs, and Lampas\'s when Christian', () => {
    expect(shownVerseNumber('mal', 4, 1, 'jewish')).toBe('3:19');
    expect(shownVerseNumber('psa', 51, 1, 'jewish')).toBe('3');
    expect(shownVerseNumber('gen', 1, 1, 'jewish')).toBe('1');
    expect(shownVerseNumber('mat', 5, 3, 'jewish')).toBe('3');
    expect(shownVerseNumber('mal', 4, 1, 'christian')).toBe('1');
  });
});

describe('readPlace with Jewish numbers', () => {
  it('Malachi 3:19 is Malachi 4:1', () => {
    expect(readPlace('Malachi 3:19', 'jewish')).toMatchObject({ kind: 'place', book: 'mal', chapter: 4, verse: 1 });
  });
  it('Joel 4:1 is Joel 3:1, though Joel has three chapters', () => {
    expect(readPlace('Joel 4:1', 'jewish')).toMatchObject({ kind: 'place', book: 'jol', chapter: 3, verse: 1 });
    expect(readPlace('Joel 4:1').kind).toBe('bad');
  });
  it('a range moves with its first verse', () => {
    expect(readPlace('Malachi 3:19-24', 'jewish')).toMatchObject({ kind: 'place', book: 'mal', chapter: 4, verse: 1, to: 6 });
  });
  it('Joel 4 alone is Joel 3, and the New Testament is as typed', () => {
    expect(readPlace('Joel 4', 'jewish')).toMatchObject({ kind: 'place', book: 'jol', chapter: 3 });
    expect(readPlace('John 18:36', 'jewish')).toMatchObject({ kind: 'place', book: 'jhn', chapter: 18, verse: 36 });
  });
  it('with Christian numbers Malachi 3:19 is a verse of Malachi 3 as ever', () => {
    expect(readPlace('Malachi 3:19')).toMatchObject({ kind: 'place', book: 'mal', chapter: 3, verse: 19 });
  });
});

describe('copy in the chosen numbering', () => {
  const unit = (over: Partial<CopyUnit>, ...ns: number[]): CopyUnit => ({
    kind: ns.length > 1 ? 'passage' : 'verse',
    book: 'Malachi',
    code: 'mal',
    chapter: 4,
    language: 'hbo',
    verses: ns.map((n) => ({ n, english: `v${n}` })),
    ...over,
  });
  const format: CopyFormat = { reference: 'after', numbers: 'on', link: 'on' };
  const jewish: CopyFormat = { ...format, numbering: 'jewish' };

  it('names a verse by its Hebrew number, and the link stays English (Logos and Lampas links are Lampas\'s numbers)', () => {
    expect(copyText(unit({}, 1), jewish)).toBe(`v1\n— Malachi 3:19 (MSB)\n${copyLink(unit({}, 1))}`);
    expect(copyLink(unit({}, 1))).toBe('https://lampas.allmymind.org/#/?ref=Mal.4.1');
  });

  it('names a passage and numbers its verses in Hebrew', () => {
    expect(copyText(unit({}, 1, 2, 3), { ...jewish, link: 'off' })).toBe('3:19 v1 3:20 v2 3:21 v3\n— Malachi 3:19-21 (MSB)');
  });

  it('a Psalm\'s first verse is 3, a passage across a Hebrew chapter says both chapters', () => {
    expect(copyReference(unit({ book: 'Psalms', code: 'psa', chapter: 51 }, 1), 'jewish')).toBe('Psalms 51:3');
    expect(copyReference(unit({ book: 'Joel', code: 'jol', chapter: 2, kind: 'passage' }, 27, 28), 'jewish')).toBe('Joel 2:27-3:1');
  });

  it('a whole chapter keeps the chapter\'s own name', () => {
    expect(copyReference(unit({ kind: 'chapter' }, 1, 2, 3, 4, 5, 6), 'jewish')).toBe('Malachi 4');
  });

  it('with Christian numbers, or the Septuagint, or the New Testament, nothing changes', () => {
    expect(copyText(unit({}, 1), format)).toBe(`v1\n— Malachi 4:1 (MSB)\n${copyLink(unit({}, 1))}`);
    expect(copyReference(unit({ book: 'Matthew', code: 'mat', chapter: 5 }, 3), 'jewish')).toBe('Matthew 5:3');
    expect(copyReference(unit({ septuagint: { greek: '' } }, 1), 'jewish')).toBe('Malachi 4:1');
  });
});
