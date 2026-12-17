// tests/unit/copy-reference-psalm.test.ts — mw-fnvjof.17.461: one psalm is named in the singular wherever copyReference names it (the cross-reference list's heading,
// the chip '‹ Psalm 106:1', Copy and Share), as the reference card heads it (src/xrefs/print.ts passageCard); the book stays 'Psalms' (the picker's and the title's name).
import { describe, expect, it } from 'vitest';
import type { Chapter } from '../../src/data/chapter';
import { copyReference, copyReferenceLine, copyUnitOf } from '../../src/copy/format';

function chapterOf(book: string, code: string, chapter: number, count: number): Chapter {
  const verses = Array.from({ length: count }, (_, i) => ({
    n: i + 1,
    ref: { book: code, chapter, verse: i + 1 },
    g: [{ t: 'λόγος', tr: 'logos', s: '', l: 'λόγος', p: 'N-NSM' }],
    e: [{ t: `verse ${i + 1}`, g: [0] }],
  }));
  return { book, code, chapter, lang: 'hbo', translation: 'msb', lex: {}, parse: {}, verses } as unknown as Chapter;
}

describe('copyReference names one psalm in the singular', () => {
  const psalm = chapterOf('Psalms', 'psa', 106, 48);
  it('a verse: Psalm 106:1', () => {
    expect(copyReference(copyUnitOf(psalm, { n: 1 }))).toBe('Psalm 106:1');
    expect(copyReference(copyUnitOf(psalm, { n: 1 }), 'jewish')).toBe('Psalm 106:1');
  });
  it('a passage: Psalm 106:1-3', () => {
    expect(copyReference(copyUnitOf(psalm, { n: 1, to: 3 }))).toBe('Psalm 106:1-3');
  });
  it('the whole chapter: Psalm 106', () => {
    expect(copyReference(copyUnitOf(psalm, { n: 1, to: 48 }))).toBe('Psalm 106');
  });
  it('the Copy reference line: Psalm 106:1 (MSB)', () => {
    expect(copyReferenceLine(copyUnitOf(psalm, { n: 1 }))).toBe('Psalm 106:1 (MSB)');
  });
  it('another book keeps its name', () => {
    expect(copyReference(copyUnitOf(chapterOf('Ezra', 'ezr', 3, 13), { n: 11 }))).toBe('Ezra 3:11');
  });
});
