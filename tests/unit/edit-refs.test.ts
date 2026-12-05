// tests/unit/edit-refs.test.ts — the references typed text names (src/lists/editRefs.ts, mw-u2w5klk.612): a reference typed whole in OSIS's dotted form keeps its verse.
import { describe, expect, it } from 'vitest';
import { addedFrom, referencesTyped } from '../../src/lists/editRefs';

describe('referencesTyped', () => {
  it("reads a dotted OSIS reference with its verse ('Rom.8.28')", () => {
    expect(referencesTyped('Rom.8.28')).toMatchObject([{ book: 'rom', chapter: 8, verse: 28, ref: 'Rom.8.28' }]);
  });

  it("reads Nehemiah's last verse, 'Neh.7.73', as 7:73", () => {
    expect(referencesTyped('Neh.7.73')).toMatchObject([{ book: 'neh', chapter: 7, verse: 73, ref: 'Neh.7.73' }]);
  });

  it('keeps the range of a dotted reference', () => {
    expect(referencesTyped('Rom.8.28-30')).toMatchObject([{ book: 'rom', chapter: 8, verse: 28, lastVerse: 30 }]);
  });

  it('reads a space-separated chapter and verse whole too', () => {
    expect(referencesTyped('Rom 8 28')).toMatchObject([{ book: 'rom', chapter: 8, verse: 28 }]);
  });

  it('does not read a verse the chapter lacks as a verse', () => {
    expect(referencesTyped('Neh.7.68')).toMatchObject([{ chapter: 7 }]);
    expect(referencesTyped('Neh.7.74').every((r) => r.verse === undefined)).toBe(true);
  });

  it('still reads the forms it read before', () => {
    expect(referencesTyped('Rom 8:28')).toMatchObject([{ chapter: 8, verse: 28 }]);
    expect(referencesTyped('Psalm 23')).toMatchObject([{ book: 'psa', chapter: 23 }]);
    expect(referencesTyped('see Rom 8:28 and John 3:16')).toHaveLength(2);
    expect(referencesTyped('no place here')).toEqual([]);
  });

  it('adds the dotted reference to a list with its verse', () => {
    expect(addedFrom([], 'Rom.8.28').refs).toHaveLength(1);
    expect(addedFrom([], 'Rom.8.28').refs).toEqual(addedFrom([], 'Rom 8:28').refs);
  });
});
