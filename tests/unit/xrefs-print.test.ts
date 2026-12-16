// src/xrefs/print.ts (mw-fnvjof.17.430; docs/design/cross-references.md 'The list'): a passage as a chip prints it (the source's short book names, numbered as the Reader numbers), the card it opens, and a verse's own name.
import { describe, expect, it } from 'vitest';
import { XREF_BOOKS } from '../../scripts/xrefs/refs';
import { CANON } from '../../src/data/canon';
import { passageCard, printPassage, verseReference, XREF_BOOK_NAMES } from '../../src/xrefs/print';

const book = (code: string): number => CANON.findIndex((b) => b.code === code);

describe('printPassage', () => {
  it('has the source’s own abbreviations, in CANON’s order', () => {
    expect(XREF_BOOK_NAMES).toEqual(XREF_BOOKS);
  });

  it.each([
    ['gen', [1, 1], 'Gen 1:1'],
    ['1ch', [16, 34], '1 Chr 16:34'],
    ['2ch', [7, 3], '2 Chr 7:3'],
    ['psa', [106, 1], 'Ps 106:1'],
    ['psa', [136, 1, 26], 'Ps 136:1-26'],
    ['jer', [33, 11], 'Jer 33:11'],
    ['mat', [6, 12], 'Matt 6:12'],
    ['luk', [1, 50], 'Luke 1:50'],
  ] as const)('%s %j is %s', (code, rest, expected) => {
    expect(printPassage([book(code), ...rest] as never, 'christian')).toBe(expected);
  });

  it('a run of one verse prints as that verse', () => {
    expect(printPassage([book('psa'), 106, 1, 1], 'christian')).toBe('Ps 106:1');
  });

  it('with Verse numbers Jewish an Old Testament passage is numbered as the Hebrew Bible numbers it', () => {
    expect(printPassage([book('psa'), 47, 1], 'jewish')).toBe('Ps 47:2');
    expect(printPassage([book('mal'), 4, 1], 'jewish')).toBe('Mal 3:19');
    expect(printPassage([book('jol'), 2, 27, 28], 'jewish')).toBe('Joel 2:27-3:1');
    expect(printPassage([book('psa'), 47, 1, 3], 'jewish')).toBe('Ps 47:2-4');
  });

  it('a New Testament passage and a verse with the same number are unchanged by Jewish', () => {
    expect(printPassage([book('luk'), 1, 50], 'jewish')).toBe('Luke 1:50');
    expect(printPassage([book('jer'), 33, 11], 'jewish')).toBe('Jer 33:11');
  });
});

describe('passageCard', () => {
  it('is headed by the reference in full, in Lampas’s numbers, and holds the passage', () => {
    expect(passageCard([book('psa'), 106, 1])).toEqual({ heading: 'Psalm 106:1', held: { book: 'psa', chapter: 106, first: 1, last: 1 } });
    expect(passageCard([book('psa'), 136, 1, 26])).toEqual({ heading: 'Psalm 136:1-26', held: { book: 'psa', chapter: 136, first: 1, last: 26 } });
    expect(passageCard([book('1ch'), 16, 34])).toEqual({ heading: '1 Chronicles 16:34', held: { book: '1ch', chapter: 16, first: 34, last: 34 } });
  });
});

describe('verseReference', () => {
  it('names a verse as the Reader does', () => {
    expect(verseReference('ezr', 3, 11, 'christian')).toBe('Ezra 3:11');
    expect(verseReference('psa', 47, 1, 'christian')).toBe('Psalm 47:1');
    expect(verseReference('psa', 47, 1, 'jewish')).toBe('Psalm 47:2');
    expect(verseReference('mal', 4, 1, 'jewish')).toBe('Malachi 3:19');
  });
});
