// src/xrefs/print.ts (mw-fnvjof.17.430; docs/design/cross-references.md 'The list'): a passage of a group as a chip says it, in the source's short book names ('1 Chr', 'Ps', 'Matt') and as the Reader numbers
// the verses (Verse numbers: Jewish prints an Old Testament verse by its Hebrew place, as copyReference does); and the card the chip opens, named in full ('Psalm 106:1').
import { describe, expect, it } from 'vitest';
import { XREF_BOOKS } from '../../scripts/xrefs/refs';
import { CANON } from '../../src/data/canon';
import { passageCard, passageKey, passageName, shortBooks } from '../../src/xrefs/print';
import type { XrefPassage } from '../../src/xrefs/load';

const at = (abbr: string): number => XREF_BOOKS.indexOf(abbr);

describe('passageName', () => {
  it('prints a verse and a run in the source’s short book names', () => {
    expect(passageName([at('1 Chr'), 16, 34])).toBe('1 Chr 16:34');
    expect(passageName([at('Ps'), 136, 1, 26])).toBe('Ps 136:1-26');
    expect(passageName([at('Matt'), 5, 3])).toBe('Matt 5:3');
    expect(passageName([at('Gen'), 1, 1])).toBe('Gen 1:1');
    expect(passageName([at('Luke'), 1, 50])).toBe('Luke 1:50');
  });

  it('a run that is one verse is that verse', () => {
    expect(passageName([at('Ps'), 106, 1, 1])).toBe('Ps 106:1');
  });

  it('keeps the same short names as the build (scripts/xrefs/refs.ts) for all 66 books, in CANON’s order', () => {
    expect(shortBooks).toEqual(XREF_BOOKS);
    expect(shortBooks.length).toBe(CANON.length);
  });

  it('numbers an Old Testament verse as the Reader does with Verse numbers: Jewish, and leaves the New Testament and the Christian numbering alone', () => {
    // English Psalm 51:1 is Hebrew 51:3; English Malachi 4:1-3 is Hebrew 3:19-21; English Joel 2:28-32 is Hebrew 3:1-5
    expect(passageName([at('Ps'), 51, 1], 'jewish')).toBe('Ps 51:3');
    expect(passageName([at('Ps'), 51, 1], 'christian')).toBe('Ps 51:1');
    expect(passageName([at('Ps'), 51, 1])).toBe('Ps 51:1');
    expect(passageName([at('Mal'), 4, 1, 3], 'jewish')).toBe('Mal 3:19-21');
    expect(passageName([at('Joel'), 2, 27, 29], 'jewish')).toBe('Joel 2:27-3:2');
    expect(passageName([at('Ps'), 106, 1], 'jewish')).toBe('Ps 106:1');
    expect(passageName([at('Matt'), 5, 3], 'jewish')).toBe('Matt 5:3');
  });
});

describe('passageKey', () => {
  it('tells passages apart, and the same passage twice the same', () => {
    const a: XrefPassage = [18, 106, 1];
    expect(passageKey(a)).toBe(passageKey([18, 106, 1]));
    expect(passageKey(a)).not.toBe(passageKey([18, 106, 1, 3]));
    expect(passageKey([18, 106, 1])).not.toBe(passageKey([18, 107, 1]));
  });
});

describe('passageCard', () => {
  it('names the passage in full, as the reference card heads it, and holds where it is in Lampas’s own numbering', () => {
    expect(passageCard([at('Ps'), 106, 1])).toEqual({ heading: 'Psalm 106:1', held: { book: 'psa', chapter: 106, first: 1, last: 1 } });
    expect(passageCard([at('Ps'), 136, 1, 26])).toEqual({ heading: 'Psalm 136:1-26', held: { book: 'psa', chapter: 136, first: 1, last: 26 } });
    expect(passageCard([at('1 Chr'), 16, 34])).toEqual({ heading: '1 Chronicles 16:34', held: { book: '1ch', chapter: 16, first: 34, last: 34 } });
    expect(passageCard([at('Song'), 2, 1])?.heading).toBe('Song of Solomon 2:1');
    expect(passageCard([at('Luke'), 1, 50])?.heading).toBe('Luke 1:50');
  });

  it('names a Jewish-numbered chip’s card in Lampas’s numbers all the same: the card reads Lampas’s verses', () => {
    expect(passageCard([at('Ps'), 51, 1])?.held).toEqual({ book: 'psa', chapter: 51, first: 1, last: 1 });
  });
});
